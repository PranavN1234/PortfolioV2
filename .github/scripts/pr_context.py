"""Keep the task description separate from trusted instructions and bind it to the verdict."""
import hashlib
import json
import os
import sys
from pathlib import Path


def task(pr):
    title = pr["title"]
    body = pr["body"] if pr["body"] is not None else ""
    if not isinstance(title, str) or not isinstance(body, str):
        raise SystemExit("Invalid PR text. Review manually.")
    fields = {"title": title, "description": body}
    encoded = json.dumps(fields, ensure_ascii=False).encode()
    if len(encoded) > 32000:
        raise SystemExit("Task context exceeds 32 KB. Shorten the description or review manually.")
    fields["task_ref"] = hashlib.sha256(encoded).hexdigest()[:16]
    return fields


def main():
    original = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())["pull_request"]
    snapshot = task(original)
    if sys.argv[1] == "prepare":
        print(json.dumps(snapshot, ensure_ascii=False, indent=2))
    elif sys.argv[1] == "verify":
        current = json.load(sys.stdin)
        if (current["state"] != "open"
                or current["base"]["ref"] != original["base"]["ref"]
                or current["base"]["sha"] != original["base"]["sha"]
                or current["head"]["sha"] != original["head"]["sha"]
                or task(current) != snapshot
                or os.environ.get("TASK_REF") != snapshot["task_ref"]):
            raise SystemExit("PR changed or task reference mismatch. No verdict published.")
        label = "PR title and description" if snapshot["description"].strip() else "PR title (empty description)"
        print(f"\n{label} · `{snapshot['task_ref']}`")
    else:
        raise SystemExit("Expected prepare or verify")


if __name__ == "__main__":
    main()
