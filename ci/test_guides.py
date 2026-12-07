"""Ensure the repository entry points lead to tracked project guidance."""
from pathlib import Path
import re
import subprocess
import unittest


class GuideTests(unittest.TestCase):
    def test_project_guide_links_are_tracked(self):
        tracked = set(subprocess.check_output(["git", "ls-files", "-z"], text=True).split("\0"))
        root = Path.cwd()
        pages = {"AGENTS.md", "CLAUDE.md", "README.md", ".github/pull_request_template.md"}
        pages.update(p for p in tracked if p.startswith("docs/") and p.endswith(".md"))
        for name in sorted(pages):
            with self.subTest(page=name):
                self.assertIn(name, tracked)
                for href in re.findall(r"\]\(([^)]+)\)", Path(name).read_text(encoding="utf-8")):
                    if href.startswith(("https://", "#", "<issue-url>")):
                        continue
                    target = (Path(name).parent / href.split("#")[0]).resolve().relative_to(root)
                    if href.endswith("/"):
                        self.assertTrue(any(p.startswith(f"{target}/") for p in tracked), href)
                    else:
                        self.assertIn(target.as_posix(), tracked, href)
