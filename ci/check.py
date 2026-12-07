"""Check the Git index and the self-contained avatar review bundle."""
import hashlib
import json
import re
import struct
import subprocess
from pathlib import Path

MODEL = Path("public/avatar/pranav.glb")
FALLBACK = Path("public/avatar/rest.webp")
MANIFEST = Path("assets/avatar/manifest.json")
SECTIONS = {
    "home": ("Avatar", "Greet"),
    "projects": ("Headphones", "EquipHeadphones"),
    "publications": ("Glasses", "EquipGlasses"),
    "baking": ("ChefHat", "EquipChefHat"),
    "resume": ("TieAndCollar", "EquipTie"),
    "contact": ("Phone", "AnswerPhone"),
}


def check_paths(entries):
    for mode, name in entries:
        path = Path(name.lower())
        if (mode not in {"100644", "100755"}
                or {"private", "staging", ".superpowers", "node_modules"} & set(path.parts)
                or path.name.startswith(".env") or path.name == ".npmrc"
                or path.suffix in {".pem", ".key", ".pdf"}
                or re.search(r"\.blend(?:\d+|@)?$", path.name)
                or path.as_posix().startswith(("docs/handoffs/", "docs/superpowers/"))):
            raise ValueError(f"Unexpected private or linked path: {name}")


def reference(items, index, label):
    if type(index) is not int or not 0 <= index < len(items):
        raise ValueError(f"Invalid {label} reference")
    return items[index]


def validate_channel(doc, clip, channel):
    sampler = reference(clip["samplers"], channel.get("sampler"), "sampler")
    times = reference(doc["accessors"], sampler.get("input"), "input")
    values = reference(doc["accessors"], sampler.get("output"), "output")
    if times["type"] != "SCALAR" or times["componentType"] != 5126 or times["count"] < 1:
        raise ValueError("Invalid time input")
    path = channel["target"]["path"]
    interpolation = sampler.get("interpolation", "LINEAR")
    if interpolation not in {"LINEAR", "STEP", "CUBICSPLINE"}:
        raise ValueError("Unknown interpolation")
    factor = 3 if interpolation == "CUBICSPLINE" else 1
    if (values["type"] != ("VEC4" if path == "rotation" else "VEC3")
            or values["componentType"] != 5126 or values["count"] != factor * times["count"]):
        raise ValueError(f"Invalid {path} output")
    return times


def read_durations(blob):
    if len(blob) < 32 or len(blob) >= 3_000_000:
        raise ValueError("Expected an avatar GLB under 3 MB")
    magic, version, length, size, kind = struct.unpack_from("<4sIII4s", blob)
    if ((magic, version, length, kind) != (b"glTF", 2, len(blob), b"JSON")
            or size % 4 or size + 28 > length):
        raise ValueError("Invalid GLB header")
    doc = json.loads(blob[20:20 + size])
    n, kind = struct.unpack_from("<I4s", blob, 20 + size)
    if (kind != b"BIN\0" or size + 28 + n != length or not doc.get("meshes")
            or len(doc.get("buffers", [])) != 1 or not 0 <= n - doc["buffers"][0]["byteLength"] <= 3):
        raise ValueError("Missing or inconsistent geometry")
    if any("uri" in item for item in doc["buffers"] + doc.get("images", [])):
        raise ValueError("Only embedded model resources are supported")
    names = [node.get("name") for node in doc["nodes"]]
    clips = doc.get("animations", [])
    if sorted(a.get("name", "") for a in clips) != sorted(c for _, c in SECTIONS.values()):
        raise ValueError("Expected exactly the six avatar clips")
    durations = {}
    for root, action in SECTIONS.values():
        if names.count(root) != 1:
            raise ValueError(f"Expected exactly one {root} node")
        clip = next(a for a in clips if a["name"] == action)
        moving = set()
        duration = 0
        for channel in clip["channels"]:
            target = channel["target"]
            name = reference(names, target.get("node"), "node")
            if target["path"] not in {"rotation", "translation", "scale"}:
                raise ValueError("Expected transform channels")
            track = validate_channel(doc, clip, channel)
            end = track["max"][0]
            if track["count"] > 1 and track["min"] == [0] and end > 0:
                moving.add((name, target["path"]))
                duration = max(duration, end)
        if action == "Greet":
            if ("Wrist.R", "rotation") not in moving or abs(duration - 2.5) >= .001:
                raise ValueError("Missing the 2.5-second greeting or wrist rotation")
        elif not (any(name == root for name, _ in moving)
                  and any(name in {"Wrist.R", "Wrist.L"} for name, _ in moving)):
            raise ValueError(f"Missing wrist or accessory tracks in {action}")
        durations[action] = round(duration, 6)
    return durations


def validate_model(blob):
    read_durations(blob)


def read_asset(folder, path):
    file = folder / path
    if not file.is_file() or file.is_symlink():
        raise ValueError(f"Missing or linked asset: {path}")
    data = file.read_bytes()
    if any(marker in data for marker in (b"file://", b"/Users/", b"/home/", b"private/references/")):
        raise ValueError(f"Local reference in {path}")
    return data


def build_manifest(folder):
    model = read_asset(folder, MODEL)
    fallback = read_asset(folder, FALLBACK)
    if fallback[:4] != b"RIFF" or fallback[8:12] != b"WEBP" or len(fallback) >= 150_000:
        raise ValueError("Expected WebP under 150 KB")
    durations = read_durations(model)

    def describe(path, data):
        return dict(path=path.as_posix(), bytes=len(data), sha256=hashlib.sha256(data).hexdigest())

    return {
        "version": 1,
        "model": describe(MODEL, model),
        "fallback": describe(FALLBACK, fallback),
        "sections": {
            section: dict(root=root, clip=clip, duration=durations[clip], reverse=section != "home")
            for section, (root, clip) in SECTIONS.items()
        },
    }


def validate_bundle(folder):
    manifest = json.loads(read_asset(folder, MANIFEST))
    expected = build_manifest(folder)
    if manifest != expected or type(manifest["version"]) is not int or any(
            type(section["reverse"]) is not bool for section in manifest["sections"].values()):
        raise ValueError("Avatar manifest does not match the reviewed files or inventory")


def main():
    raw = subprocess.check_output(["git", "ls-files", "--stage", "-z"]).decode()
    entries = [(line.split(" ", 1)[0], line.split("\t", 1)[1]) for line in raw.split("\0") if line]
    check_paths(entries)
    tracked = {Path(path) for _, path in entries}
    required = {MODEL, FALLBACK, MANIFEST}
    if not required <= tracked:
        raise ValueError(f"Missing tracked avatar files: {required - tracked}")
    for path in tracked - required - {MANIFEST.with_name("README.md")}:
        if MODEL.parent in path.parents or MANIFEST.parent in path.parents:
            raise ValueError(f"Unexpected avatar file: {path}")
    validate_bundle(Path("."))
    print("Verified avatar inventory, hashes and animation tracks")


if __name__ == "__main__":
    main()
