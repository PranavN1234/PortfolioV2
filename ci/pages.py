"""Check an extracted portfolio-site artifact before Pages dashboard upload."""
import argparse
from pathlib import Path

REQUIRED = {"index.html", "_headers", "avatar/rest.webp", "avatar/pranav.glb"}
ASSETS = {".css", ".js", ".png", ".svg", ".webp"}


def validate(root):
    files = set()
    if root.is_symlink() or not root.is_dir():
        raise ValueError(f"Expected an extracted site directory: {root}")
    for path in root.rglob("*"):
        name = path.relative_to(root).as_posix()
        if path.is_symlink():
            raise ValueError(f"Linked path: {name}")
        if path.is_dir() and name in {"avatar", "_astro"}:
            continue
        asset = path.parent == root / "_astro" and path.suffix in ASSETS
        if not path.is_file() or path.name.startswith(".") or not (asset or name in REQUIRED):
            raise ValueError(f"Unexpected upload path: {name}")
        if not 0 < path.stat().st_size <= 25 * 1024 * 1024:
            raise ValueError(f"Empty or oversized file: {name}")
        files.add(name)
    if REQUIRED - files:
        raise ValueError(f"Missing files: {sorted(REQUIRED - files)}")
    if len(files) > 1000:
        raise ValueError("Pages dashboard uploads support at most 1,000 files")
    if not all(any(name.endswith(ext) for name in files) for ext in (".js", ".css")):
        raise ValueError("Missing Astro scripts or styles")
    return len(files)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    try:
        print(f"Checked {validate(args.directory)} static files for Pages")
    except (OSError, ValueError) as error:
        parser.error(str(error))
