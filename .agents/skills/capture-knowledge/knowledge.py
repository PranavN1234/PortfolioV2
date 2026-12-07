"""Project hooks and context selection. Never store hook payloads or execute PR code."""
import fnmatch
import json
import os
import re
import subprocess
import sys
from pathlib import Path

CORE = ("docs/engineering.md", "docs/review.md", "docs/requirements.md")
LABELS = ("Applies to", "Decision", "Reason", "Evidence")
SENSITIVE = re.compile(
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-)[\w-]{16,}"
    r"|(?:/Users/|/home/|[A-Z]:[\\/]Users[\\/])|Authorization:\s*Bearer\s+\S+", re.I
)


def read_doc(path):
    if path.resolve() != path.absolute() or not path.is_file() or path.stat().st_size > 16000:
        raise ValueError(f"Expected a small, regular repository file: {path}")
    text = path.read_text(encoding="utf-8")
    if not text.strip() or SENSITIVE.search(text):
        raise ValueError(f"Empty or potentially sensitive content in {path}")
    return text


def decisions():
    folder = Path("docs/decisions")
    if folder.resolve() != folder.absolute() or not folder.is_dir():
        raise ValueError("Missing or linked decision directory")
    for path in sorted(folder.iterdir()):
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*\.md", path.name):
            raise ValueError("Use a lowercase hyphenated filename for each decision")
        text = read_doc(path)
        fields = [line.strip() for line in text.splitlines() if line.strip()]
        if len(fields) != 5 or not re.fullmatch(r"# .+", fields[0]):
            raise ValueError(f"Expected one heading and four fields in {path}")
        for label, line in zip(LABELS, fields[1:]):
            if not line.startswith(f"**{label}** ") or not line.split("** ", 1)[1].strip():
                raise ValueError(f"Missing {label} in {path}")
        patterns = [item.strip() for item in fields[1].split("** ", 1)[1].split(",")]
        if any(not p or p.startswith("/") or ".." in p.split("/") for p in patterns):
            raise ValueError(f"Invalid repository scope in {path}")
        yield path, text, patterns


def review(changes):
    # Change names are selectors only. Never open a path supplied by the patch.
    paths = list(CORE)
    if any(p.startswith((".github/", ".agents/", ".codex/", "tests/", "ci/check.sh",
                         "docs/actions")) for p in changes):
        paths.append("docs/actions.md")
    docs = [(p, read_doc(Path(p))) for p in paths]
    for path, text, patterns in decisions():
        if str(path) in changes or any(fnmatch.fnmatchcase(p, pat) for pat in patterns for p in changes):
            docs.append((str(path), text))
    bundle = "\n".join(f"## Source {name}\n\n{text}\n" for name, text in docs)
    if len(bundle.encode()) > 32000:
        raise ValueError("Review context exceeds 32 KB. Narrow scopes or review manually.")
    return bundle, [name for name, _ in docs]


def hook(event):
    if event.get("hook_event_name") == "SessionStart":
        return {"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext":
                "Read AGENTS.md and applicable project decisions before editing. "
                "Use $capture-knowledge before committing durable changes."}}
    if event.get("hook_event_name") != "Stop" or event.get("stop_hook_active"):
        return {}
    def git(*args):
        return subprocess.check_output(["git", *args], timeout=3).decode(errors="replace")

    changed = (git("diff", "--no-ext-diff", "--name-only", "-z", "HEAD") +
               git("ls-files", "--others", "--exclude-standard", "-z")).split("\0")
    if any(p.startswith("docs/") for p in changed):
        return {}
    if any(p.startswith((".github/", ".agents/", ".codex/", "src/", "ci/", "assets/avatar/",
                         "public/avatar/")) or p.endswith(".py")
           for p in changed):
        return {"decision": "block", "reason":
                "Use $capture-knowledge once for your own changes in this task. "
                "If read-only, unrelated, already assessed or no lasting decision, finish without edits. "
                "Do not extend permissions, push or merge."}
    return {}


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "hook":
        print(json.dumps(hook(json.load(sys.stdin))))
    elif mode == "review":
        changed = set(sys.stdin.buffer.read().decode(errors="replace").split("\0")) - {""}
        bundle, sources = review(changed)
        print(bundle)
        if "--github-output" in sys.argv:
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
                print("sources=" + json.dumps(sources), file=out)
    elif mode == "check":
        list(decisions())
    else:
        raise SystemExit("Expected hook, review or check")
