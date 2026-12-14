"""Transport a complete compact diff between trusted jobs of the same run."""
import base64
import json
import os
from pathlib import Path
import secrets
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".github/scripts"))
sys.path.insert(0, str(ROOT / ".agents/skills/capture-knowledge"))
import knowledge
from pr_context import task
from review_packet import MAX_PARTS, PART_BYTES, canonical, compile_packet, git, parts, sha


def binding(chunks, base, head, guidance, snapshot):
    return sha(canonical([base, head, guidance, snapshot, [sha(chunk) for chunk in chunks]]))


def pack(packet):
    if (packet["status"] != "COMPLETE" or not packet["inventory_complete"] or not packet["files"]
            or any(item["coverage"] != "COMPLETE" for item in packet["files"])):
        raise ValueError("Incomplete review coverage. Inspect the separate review packet manually.")
    chunks = parts(packet)
    # Each 60 KB part fits in one 80 KB ASCII environment value on the next runner.
    outputs = {f"part{i}": base64.b64encode(chunk).decode("ascii")
               for i, chunk in enumerate(chunks, 1)}
    outputs["binding"] = binding(chunks, packet["base"], packet["head"], packet["guidance"], packet["task"])
    return outputs


def unpack(outputs, base, head, guidance, snapshot):
    chunks = []
    for i in range(1, MAX_PARTS + 1):
        value = outputs.get(f"part{i}", "")
        if not value:
            continue
        chunk = base64.b64decode(value, validate=True)
        if i != len(chunks) + 1 or not 0 < len(chunk) <= PART_BYTES:
            raise ValueError("Invalid review part")
        chunks.append(chunk)
    if not chunks or outputs["binding"] != binding(chunks, base, head, guidance, snapshot):
        raise ValueError("Missing, stale or altered review packet")
    return chunks


def task_view(snapshot):
    # Keep the fingerprint on the original strings. Even JSON control escapes
    # take at most six characters each with ensure_ascii=False.
    description = [line[i:i+200] for line in snapshot["description"].splitlines(keepends=True)
                   for i in range(0, len(line), 200)]
    return json.dumps(dict(snapshot, description=description), ensure_ascii=False, indent=2)


def diff_view(chunk):
    # A unified diff prefixes source lines with +, - or space. Reserve a pipe in
    # column one for a display continuation. Keep CRLF and all original bytes.
    if b"\n|" in chunk:
        raise ValueError("Ambiguous continuation in review input")
    lines = chunk.decode().split("\n")
    return "\n".join("\n|".join(line[i:i+960] for i in range(0, len(line), 960))
                     for line in lines).encode()


def stage(folder, chunks):
    names, receipts = [], []
    for i, chunk in enumerate(chunks, 1):
        name = f"review-part-{i:02d}.txt"
        receipt = secrets.token_hex(8)
        (folder / name).write_bytes(diff_view(chunk) + f"\nEnd of {name} · receipt {receipt}\n".encode())
        names.append(name)
        receipts.append(receipt)
    return {"names": ", ".join(names), "receipts": json.dumps(receipts)}


def main(mode):
    base, head = os.environ["BASE_SHA"], os.environ["HEAD_SHA"]
    if git(ROOT, "rev-parse", "HEAD").decode().strip() != base:
        raise ValueError("Expected the trusted base checkout")
    snapshot = task(json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())["pull_request"])
    # Independently derive trusted instructions on both runners. Pass only diff data between them.
    names = git(ROOT, "diff", "--no-ext-diff", "--no-textconv", "--no-renames",
                "--name-only", "-z", base + "..." + head)
    guidance, sources = knowledge.review(set(names.decode().split("\0")) - {""})
    if mode == "pack":
        packet = compile_packet(ROOT, base, head, guidance=guidance, task=snapshot)
        outputs = pack(packet)
        print(f"Complete packet for {len(packet['files'])} paths in {len(outputs) - 1} part(s).")
    elif mode == "unpack":
        inputs = {f"part{i}": os.environ[f"PART_{i}"] for i in range(1, MAX_PARTS + 1)}
        inputs["binding"] = os.environ["PACKET_BINDING"]
        chunks = unpack(inputs, base, head, guidance, snapshot)
        (ROOT / "review-context.md").write_text(guidance, encoding="utf-8")
        (ROOT / "review-task.json").write_text(task_view(snapshot), encoding="utf-8")
        outputs = stage(ROOT, chunks)
        outputs.update(sources=json.dumps(sources), task_ref=snapshot["task_ref"])
    else:
        raise ValueError("Expected pack or unpack")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
        for key, value in outputs.items():
            print(f"{key}={value}", file=out)


if __name__ == "__main__":
    main(sys.argv[1])
