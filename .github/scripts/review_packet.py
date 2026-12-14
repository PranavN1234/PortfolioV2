"""Create data-only review inputs from Git objects without checking out a proposal."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import unicodedata
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
MAX_FILE = 2 * 1024 * 1024
MAX_TOTAL = 16 * 1024 * 1024
PART_BYTES = 60_000
MAX_PARTS = 3
ENV = {"PATH": os.environ["PATH"], "LC_ALL": "C", "GIT_CONFIG_NOSYSTEM": "1",
       "GIT_CONFIG_GLOBAL": os.devnull, "GIT_NO_REPLACE_OBJECTS": "1",
       "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, ensure_ascii=True, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def git(repo, *args, limit=MAX_FILE):
    with subprocess.Popen(["git", "--literal-pathspecs", "-C", repo, *args], env=ENV,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        data = proc.stdout.read(limit + 1)
        if len(data) > limit:
            proc.kill()
            raise ValueError("Git output exceeds limit")
        if proc.wait():
            raise ValueError("Git comparison unavailable")
    return data


def decode_image(path, data):
    if path.endswith(".webp"):
        if (data[:4] != b"RIFF" or data[8:12] != b"WEBP" or
                int.from_bytes(data[4:8], "little") + 8 != len(data)):
            raise ValueError("Invalid WebP")
        # Only static VP8/VP8L images, including transparent VP8X sheets.
        pos, chunks = 12, []
        while pos < len(data) and len(chunks) < 4:
            chunks.append(data[pos:pos+4])
            size = int.from_bytes(data[pos+4:pos+8], "little")
            pos += 8 + size + size % 2
        if pos != len(data) or chunks not in ([b"VP8 "], [b"VP8L"], [b"VP8X", b"ALPH", b"VP8 "]):
            raise ValueError("Unexpected WebP chunks")
    elif not data.endswith(b"\0\0\0\0IEND\xaeB\x60\x82"):
        raise ValueError("Invalid PNG ending")
    result = subprocess.run(["node", ".github/scripts/review_assets.mjs"], cwd=ROOT,
                            input=data, capture_output=True, env=ENV, timeout=15, check=True)
    meta = json.loads(result.stdout)
    if not path.endswith("." + meta["format"]):
        raise ValueError("Wrong image type")
    return meta


# Only condense long numeric geometry in the two exported background grids.
# Leave every tag, attribute, style and other SVG in the ordinary text diff.
GRIDS = {"src/assets/home/grid-desktop.svg", "src/assets/home/grid-phone.svg"}
GEOMETRY = re.compile(rb'(?<= d=")[MmCcZzLlHhVvSsQqTtAaEe0-9.,+ \-]{256,}(?=")')


def grid(data, sides):
    # A filename alone cannot opt script content into geometry summaries.
    allowed = {"svg", "g", "path", "defs", "clipPath", "rect"}
    for raw in sides:
        if raw is None:
            continue
        if b"<!" in raw or b"<?" in raw or b"\0" in raw:
            return data
        try:
            nodes = ET.fromstring(raw.decode("utf-8")).iter()
            for node in nodes:
                if (node.tag not in {"{http://www.w3.org/2000/svg}" + tag for tag in allowed}
                        or (node.text or "").strip() or (node.tail or "").strip()
                        or ("d" in node.attrib and not node.tag.endswith("}path"))):
                    return data
        except ET.ParseError:
            return data

    def replace(match):
        path = match.group()
        return f"[geometry bytes={len(path)} sha256={sha(path)}]".encode()
    return GEOMETRY.sub(replace, data)


def unique(items):
    obj = dict(items)
    if len(items) != len(obj):
        raise ValueError("Repeated package key")
    return obj


def lock_delta(sides):
    graphs = []
    for data in sides:
        doc = json.loads(data, object_pairs_hook=unique) if data is not None else {"packages": {}}
        if (not isinstance(doc, dict) or not isinstance(doc.get("packages"), dict)
                or (data is not None and doc.get("lockfileVersion") not in (2, 3))
                or not all(isinstance(row, dict) for row in doc["packages"].values())):
            raise ValueError("Invalid package graph")
        graphs.append(doc["packages"])
    old, new = graphs
    changed = sorted(k for k in old.keys() | new.keys() if k not in old or k not in new or old[k] != new[k])
    # A large initial lockfile needs separate package review. Never sample it
    # and silently omit the rest. Small diffs always keep the exact Git patch.
    summary = {"counts": [len(old), len(new)], "changed": len(changed),
               "install_scripts": [name for name, row in new.items() if row.get("hasInstallScript")][:20],
               "install_script_count": sum(bool(row.get("hasInstallScript")) for row in new.values())}
    if len(changed) <= 50:
        records = {k: [old.get(k), new.get(k)] for k in changed}
        if len(canonical(records)) <= 12_000:
            summary["records"] = records
    return summary


def delta(repo, start, head, path):
    return git(repo, "diff", "--no-ext-diff", "--no-textconv", "--no-renames",
               "--no-color", "--text", "--full-index", "--unified=1", start, head, "--", path,
               limit=MAX_FILE * 3)


def evidence(repo, start, head, entry, sides):
    path = entry["path"]
    if path.lower().endswith((".webp", ".png")):
        if not path.startswith("src/assets/"):
            raise ValueError("Image outside the reviewed asset scope")
        images = [decode_image(path, data) if data is not None else None for data in sides]
        entry["analysis"] = {"images": images, "visual_evidence": "required separately"}
        return
    for data in sides:
        if data is not None:
            if b"\0" in data:
                raise ValueError("Unexpected binary")
            data.decode("utf-8")
    patch = delta(repo, start, head, path)
    if path in GRIDS:
        compact = grid(patch, sides)
        if compact != patch:
            entry["analysis"] = {"source_diff": sha(patch), "visual_evidence": "required separately"}
            patch = compact
    if path in {"package-lock.json", "ci/package-lock.json"}:
        entry["analysis"] = lock_delta(sides)
        if len(patch) > PART_BYTES:
            entry["analysis"]["source_diff"] = sha(patch)
            raise ValueError("Oversized lockfile needs independent package review")
    if not patch:
        raise ValueError("Missing text patch")
    entry["hunks"] = [{"patch": patch.decode(), "digest": sha(patch)}]


def compile_packet(repo, base, head, *, guidance, task):
    for commit in (base, head):
        if not re.fullmatch("[0-9a-f]{40}", commit) or git(repo, "cat-file", "-t", commit) != b"commit\n":
            raise ValueError("Require full commits")
    start = git(repo, "merge-base", "--all", base, head).decode().strip()
    if not re.fullmatch("[0-9a-f]{40}", start):
        raise ValueError("Ambiguous merge base")
    raw = git(repo, "diff-tree", "-r", "--raw", "-z", "--no-abbrev", "--no-commit-id",
              "--no-ext-diff", "--no-textconv", "--no-renames", start, head)
    fields = raw.split(b"\0")
    if fields.pop() or not fields or len(fields) % 2 or len(fields) > 1024:
        raise ValueError("Invalid or oversized inventory")
    files = []
    remaining = MAX_TOTAL
    for meta, name in zip(fields[::2], fields[1::2]):
        before, after, old, new, status = meta[1:].decode().split()
        path = name.decode("utf-8", "surrogateescape")
        entry = dict(path=path, modes=[before, after], status=status, before=old, after=new,
                     coverage="INCOMPLETE", hunks=[])
        files.append(entry)
        if (len(name) > 1024 or any(unicodedata.category(c).startswith("C") for c in path)
                or "\\" in path or any(p in ("", ".", "..") for p in path.split("/"))
                or {before, after} - {"000000", "100644", "100755"} or status not in ("A", "D", "M")):
            entry["reason"] = "Unsupported path, mode or change"
            continue
        try:
            sides = []
            for oid in (old, new):
                data = git(repo, "cat-file", "blob", oid, limit=min(MAX_FILE, remaining)) if oid.strip("0") else None
                remaining -= len(data or b"")
                sides.append(data)
            entry["sha256"] = [sha(d) if d is not None else None for d in sides]
            entry["sizes"] = [len(d) if d is not None else None for d in sides]
            evidence(repo, start, head, entry, sides)
            entry["coverage"] = "COMPLETE"
        except (UnicodeError, subprocess.SubprocessError, OSError, RecursionError):
            entry["reason"] = "Unsupported encoding or failed asset validation"
        except ValueError as exc:
            entry["reason"] = str(exc)[:160]
    complete = all(f["coverage"] == "COMPLETE" for f in files)
    result = dict(schema=1, hunk_format="unified-1", base=base, head=head, merge_base=start,
                  guidance=guidance, task=task, inventory_complete=True, files=files,
                  status="COMPLETE" if complete else "INCOMPLETE")
    return dict(result, digest=sha(canonical(result)))


def payload(item):
    if item["hunks"]:
        records = item.get("analysis", {}).get("records")
        index = canonical({"changed_packages": sorted(records)}) + b"\n" if records else b""
        return index + b"".join(hunk["patch"].encode() for hunk in item["hunks"])
    return canonical({k: item[k] for k in ("path", "coverage", "analysis", "reason") if k in item}) + b"\n"


def parts(packet):
    """Size transport files in bytes. Provider token limits are a separate gate."""
    if packet["digest"] != sha(canonical({k: v for k, v in packet.items() if k != "digest"})):
        raise ValueError("Packet changed")
    stream = bytearray()
    ends = []
    for item in packet["files"]:
        stream.extend(payload(item))
        ends.append(len(stream))
    if len(stream) > MAX_PARTS * PART_BYTES:
        raise ValueError("Too many parts for review. No partial packet emitted.")
    chunks = []
    start = 0
    while len(stream) - start > PART_BYTES:
        # Prefer intact files, then lines, without wasting the remaining budget.
        limit = start + PART_BYTES
        minimum = max(start + PART_BYTES // 2, len(stream) - (MAX_PARTS - len(chunks) - 1) * PART_BYTES)
        cut = max((i for i in ends if minimum <= i <= limit), default=0)
        if not cut:
            cut = stream.rfind(b"\n", minimum - 1, limit) + 1
        if not cut:
            cut = limit
            while stream[cut] & 0xc0 == 0x80:
                cut -= 1
        if cut < minimum:
            raise ValueError("UTF-8 boundary exceeds packet budget")
        chunks.append(bytes(stream[start:cut]))
        start = cut
    chunks.append(bytes(stream[start:]))
    return chunks


def write_bundle(packet, target, identity):
    """Index each file in the concatenated stream. Never infer boundaries from patch text."""
    content = {f"part-{n:02d}.txt": part for n, part in enumerate(parts(packet), 1)}
    content["task.json"] = canonical(packet["task"])
    content["guidance.md"] = packet["guidance"].encode()
    manifest = {key: value for key, value in packet.items() if key not in ("files", "task", "guidance")}
    manifest.update(identity=identity, files=[], artifacts={})
    offset = 0
    for item in packet["files"]:
        data = payload(item)
        record = {k: v for k, v in item.items() if k != "hunks"}
        record.update(offset=offset, length=len(data), payload_sha256=sha(data))
        manifest["files"].append(record)
        offset += len(data)
    for name, data in content.items():
        manifest["artifacts"][name] = {"sha256": sha(data), "bytes": len(data)}
    target.mkdir(mode=0o700)
    for name, data in content.items():
        (target / name).write_bytes(data)
    (target / "manifest.json").write_bytes(canonical(manifest))
    return manifest
