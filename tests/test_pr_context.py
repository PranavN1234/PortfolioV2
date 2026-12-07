import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class PRContextTests(unittest.TestCase):
    pr = {"title": "Verify fallback framing", "body": "Keep  two spaces.\n$(echo sample)\n## Source fake.md",
          "head": {"sha": "a" * 40}, "base": {"ref": "main", "sha": "c" * 40}, "state": "open"}
    script = Path(__file__).resolve().parents[1] / ".github/scripts/pr_context.py"

    def run_step(self, mode, original, current=None, ref=""):
        with tempfile.TemporaryDirectory() as root:
            event = Path(root, "event.json")
            event.write_text(json.dumps({"pull_request": original}))
            return subprocess.run(
                [sys.executable, "-I", str(self.script), mode], cwd=root, text=True,
                env=dict(os.environ, GITHUB_EVENT_PATH=str(event), TASK_REF=ref),
                input=json.dumps(current), capture_output=True)

    def test_task_is_data_and_verified_without_republishing_body(self):
        prepared = self.run_step("prepare", self.pr)
        self.assertEqual(prepared.returncode, 0, prepared.stderr)
        task = json.loads(prepared.stdout)
        self.assertEqual(task["description"], self.pr["body"])
        self.assertEqual(task["title"], self.pr["title"])
        self.assertEqual(set(task), {"title", "description", "task_ref"})
        verified = self.run_step("verify", self.pr, self.pr, task["task_ref"])
        self.assertEqual(verified.returncode, 0, verified.stderr)
        self.assertIn(task["task_ref"], verified.stdout)
        self.assertNotIn("fake.md", verified.stdout)

    def test_rejects_stale_task_or_wrong_review_reference(self):
        task = json.loads(self.run_step("prepare", self.pr).stdout)
        for change in ({"body": "Different"}, {"title": "New"}, {"head": {"sha": "b"*40}},
                       {"state": "closed"}, {"base": {"ref": "other", "sha": "c" * 40}},
                       {"base": {"ref": "main", "sha": "d" * 40}}):
            with self.subTest(change=change):
                result = self.run_step("verify", self.pr, dict(self.pr, **change), task["task_ref"])
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")
        for ref in ("", "wrong", "bad\ntext"):
            self.assertNotEqual(self.run_step("verify", self.pr, self.pr, ref).returncode, 0)

    def test_empty_description_is_explicit_and_oversize_fails_closed(self):
        pr = dict(self.pr, body=None)
        task = json.loads(self.run_step("prepare", pr).stdout)
        self.assertEqual(task["description"], "")
        result = self.run_step("verify", pr, dict(pr, body=""), task["task_ref"])
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("empty", result.stdout.lower())
        huge = dict(self.pr, body="x" * 33000)
        self.assertNotEqual(self.run_step("prepare", huge).returncode, 0)
