import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HELPER = ROOT / ".agents/skills/capture-knowledge/knowledge.py"


class KnowledgeTests(unittest.TestCase):
    def run_helper(self, mode, data="", cwd=ROOT):
        return subprocess.run([sys.executable, "-I", str(HELPER), mode], cwd=cwd,
                              input=data, capture_output=True, text=True)

    def test_context_uses_changed_paths_and_never_reads_a_patch_path(self):
        app = self.run_helper("review", "public/avatar/pranav.glb\0../../private.md\0")
        self.assertEqual(app.returncode, 0, app.stderr)
        self.assertIn("docs/requirements.md", app.stdout)
        self.assertIn("docs/review.md", app.stdout)
        self.assertIn("docs/decisions/avatar-bundle.md", app.stdout)
        self.assertNotIn("review-boundary.md", app.stdout)
        self.assertNotIn("private.md", app.stdout)
        infra = self.run_helper("review", ".github/workflows/portfolio.yml\0")
        self.assertEqual(infra.returncode, 0, infra.stderr)
        self.assertIn("docs/decisions/review-boundary.md", infra.stdout)
        self.assertIn("docs/actions.md", infra.stdout)

    def test_hook_never_echoes_session_data_and_continues_only_once(self):
        with tempfile.TemporaryDirectory() as folder:
            def git(*args):
                subprocess.run(["git", *args], check=True, cwd=folder, capture_output=True)
            git("init", "-b", "main")
            git("-c", "user.email=test@example.org", "-c", "user.name=Test",
                "commit", "--allow-empty", "-m", "base")
            git("checkout", "-b", "test")
            def hook(event, active=False):
                data = json.dumps(dict(hook_event_name=event, stop_hook_active=active,
                                       last_assistant_message="private transcript"))
                result = self.run_helper("hook", data, folder)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertNotIn("private transcript", result.stdout)
                return json.loads(result.stdout)
            self.assertIn("additionalContext", hook("SessionStart")["hookSpecificOutput"])
            self.assertEqual(hook("Stop"), {})
            Path(folder, "ci").mkdir()
            Path(folder, "ci/preview.cjs").write_text("// change")
            self.assertEqual(hook("Stop")["decision"], "block")
            self.assertEqual(hook("Stop", True), {})
            Path(folder, "docs/decisions").mkdir(parents=True)
            Path(folder, "docs/decisions/new.md").write_text("# Draft")
            self.assertEqual(hook("Stop"), {})

    def test_approved_hook_rejects_a_replaced_helper(self):
        hooks = json.loads((ROOT / ".codex/hooks.json").read_text())["hooks"]
        with tempfile.TemporaryDirectory() as folder:
            subprocess.run(["git", "init", "-q"], cwd=folder, check=True)
            copy = Path(folder) / HELPER.relative_to(ROOT)
            copy.parent.mkdir(parents=True)
            for event in ("SessionStart", "Stop"):
                cmd = hooks[event][0]["hooks"][0]["command"]
                payload = json.dumps({"hook_event_name": event, "stop_hook_active": True})
                def run():
                    return subprocess.run(["sh", "-c", cmd], input=payload, cwd=folder,
                                          capture_output=True, text=True)
                copy.write_bytes(HELPER.read_bytes())
                result = run()
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIsInstance(json.loads(result.stdout), dict)
                copy.write_text("print('untrusted script executed')")
                result = run()
                self.assertNotIn("untrusted script executed", result.stdout)
                self.assertNotEqual(result.returncode, 0)

    def test_invalid_or_unsafe_decisions_do_not_pass_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            notes = Path(folder, "docs/decisions")
            notes.mkdir(parents=True)
            note = notes / "example.md"
            sample = (ROOT / "docs/decisions/review-boundary.md").read_text()
            note.write_text(sample)
            self.assertEqual(self.run_helper("check", cwd=folder).returncode, 0)
            for body in ("# Empty", sample + "\n-----BEGIN PRIVATE KEY-----",
                         sample + "\n/Users/someone/Journal", sample + "\nghp_" + "a"*36):
                note.write_text(body)
                result = self.run_helper("check", cwd=folder)
                self.assertNotEqual(result.returncode, 0)
                self.assertNotIn("a"*36, result.stderr)
            note.unlink()
            note.symlink_to(ROOT / "docs/decisions/review-boundary.md")
            self.assertNotEqual(self.run_helper("check", cwd=folder).returncode, 0)
