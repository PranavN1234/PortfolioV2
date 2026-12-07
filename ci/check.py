"""Check the Git index and the self-contained avatar review bundle."""
import hashlib
import json
import re
import struct
import subprocess
from pathlib import Path

BUNDLE = Path("assets/avatar/B02")
FILES = {"hover.html", "rest.webp", "wave.webp", "wave.mp4", "wave.glb"}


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


def validate_model(blob):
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
    clips = [a for a in doc.get("animations", []) if a.get("name") == "Greet"]
    if len(clips) != 1:
        raise ValueError("Expected one Greet clip")
    clip = clips[0]
    for channel in clip["channels"]:
        target = channel["target"]
        node = reference(doc["nodes"], target.get("node"), "node")
        if target["path"] == "rotation" and node.get("name", "").startswith("Wrist.R"):
            track = validate_channel(doc, clip, channel)
            if track["count"] > 1 and track["min"] == [0] and abs(track["max"][0] - 2.5) < .001:
                return
    raise ValueError("Missing the 2.5-second wrist rotation")


def validate_bundle(folder):
    if ({p.name for p in folder.iterdir()} != FILES | {"SHA256SUMS"}
            or any(p.is_symlink() or not p.is_file() for p in folder.iterdir())):
        raise ValueError("Unexpected or incomplete B02 file set")
    lines = (folder / "SHA256SUMS").read_text().splitlines()
    contents = {name: (folder / name).read_bytes() for name in sorted(FILES)}
    for name, data in contents.items():
        if not data or len(lines) != len(FILES) or f"{hashlib.sha256(data).hexdigest()}  {name}" not in lines:
            raise ValueError(f"Invalid checksum for {name}")
    for name, data in contents.items():
        if any(marker in data for marker in (b"file://", b"/Users/", b"/home/", b"private/references/")):
            raise ValueError(f"Local reference in {name}")
        if name.endswith(".webp") and (data[:4] != b"RIFF" or data[8:12] != b"WEBP" or len(data) >= 150_000):
            raise ValueError(f"Expected WebP under 150 KB: {name}")
        if name.endswith(".mp4") and data[4:8] != b"ftyp":
            raise ValueError("Missing MP4 header")
    validate_model(contents["wave.glb"])


def main():
    raw = subprocess.check_output(["git", "ls-files", "--stage", "-z"]).decode()
    entries = [(line.split(" ", 1)[0], line.split("\t", 1)[1]) for line in raw.split("\0") if line]
    check_paths(entries)
    tracked = {Path(path) for _, path in entries}
    if BUNDLE.exists() or any(BUNDLE in p.parents for p in tracked):
        validate_bundle(BUNDLE)
        if not set(BUNDLE.iterdir()) <= tracked:
            raise ValueError("Review assets must all be tracked")
        print("Verified B02 inventory, checksums and Greet animation")
    else:
        print("Tooling-only checkout. No B02 package to deliver.")


if __name__ == "__main__":
    main()
