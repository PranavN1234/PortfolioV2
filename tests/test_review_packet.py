"""Offline tests for the trusted review workflow. No service credentials."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".github/scripts"))
import claude_packet as adapter
import prepare_review as runner
import review_packet as packet


class PacketTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.repo = Path(temp.name)
        self.git("init", "-q")
        self.git("config", "user.name", "Fixture")
        self.git("config", "user.email", "tests@example.invalid")
        self.git("config", "commit.gpgsign", "false")
        self.git("config", "core.autocrlf", "false")
        self.base = self.commit({"app.py": "keep\nold\nend\n", "old.txt": "delete this"})

    def git(self, *args):
        return subprocess.check_output(["git", "-C", self.repo, *args]).decode().strip()

    def commit(self, files):
        for path, data in files.items():
            dest = self.repo / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            if data is None:
                dest.unlink()
            elif isinstance(data, bytes):
                dest.write_bytes(data)
            else:
                dest.write_text(data)
        self.git("add", "-A")
        self.git("commit", "-qm", "snapshot")
        return self.git("rev-parse", "HEAD")

    def build(self, head):
        return packet.compile_packet(self.repo, self.base, head, guidance="trusted",
                                     task={"task_ref": "demo", "description": "untrusted"})

    def test_claude_consumes_all_parts_without_a_raw_diff_gate(self):
        workflow = (ROOT / ".github/workflows/claude-review.yml").read_text()
        self.assertNotIn("review-input.patch", workflow)
        self.assertIn("claude_packet.py pack", workflow)
        self.assertIn("claude_packet.py unpack", workflow)
        schema = json.loads(workflow.split("--json-schema '")[1].split("'")[0])
        self.assertIn("part_receipts", schema["required"])
        self.assertIn("EXPECTED_RECEIPTS:", workflow)
        for i in range(1, packet.MAX_PARTS + 1):
            self.assertIn(f"PART_{i}: " + "${{ needs.prepare.outputs.part" + str(i) + " }}", workflow)
        preparation = workflow.split("  review:\n")[0]
        self.assertNotIn("secrets.", preparation)
        self.assertNotIn("write", preparation)

    def test_claude_transport_preserves_every_byte_and_binds_inputs(self):
        head = self.commit({"large.txt": ("+ αβ shell $(false)" + "x"*120 + "\n") * 900})
        review = self.build(head)
        encoded = adapter.pack(review)
        context = [self.base, head, review["guidance"], review["task"]]
        chunks = adapter.unpack(encoded, *context)
        self.assertEqual(len(chunks), 3)
        self.assertEqual(chunks, packet.parts(review))
        staged = adapter.stage(self.repo, chunks)
        receipts = json.loads(staged["receipts"])
        self.assertEqual(len(set(receipts)), 3)
        for i, name in enumerate(staged["names"].split(", ")):
            self.assertEqual(name, f"review-part-{i+1:02d}.txt")
            suffix = f"\nEnd of {name} · receipt {receipts[i]}\n".encode()
            self.assertEqual((self.repo / name).read_bytes(), chunks[i] + suffix)
        self.assertLess(sum(len(value) for value in encoded.values()), 250000)
        for change in [dict(part1=""), dict(part2=""), dict(part3=""), dict(binding=""),
                       dict(part2="!"), dict(part1=encoded["part2"], part2=encoded["part1"])]:
            with self.subTest(field=list(change)), self.assertRaises(ValueError):
                adapter.unpack({**encoded, **change}, *context)
        for i, stale in enumerate([head, self.base, "other guidance", {"task_ref": "changed"}]):
            with self.subTest(index=i), self.assertRaises(ValueError):
                adapter.unpack(encoded, *context[:i], stale, *context[i+1:])

    def test_claude_long_lines_preserve_task_and_diff_tails(self):
        body = '  one\r\n|two\n' + ('x"\t🙂' * 2500) + ' last  '
        snapshot = {"title": "sample", "description": body, "task_ref": "a" * 16}
        display = adapter.task_view(snapshot)
        self.assertLessEqual(max(map(len, display.splitlines())), 1500)
        self.assertEqual("".join(json.loads(display)["description"]), body)
        self.assertEqual(json.loads(display)["task_ref"], snapshot["task_ref"])
        self.assertEqual(snapshot["description"], body)
        patch = ("@@ -1 +1 @@\n-|old\n+" + "🙂 text " * 4000 + "tail\r\n+|actual pipe\n").encode()
        staged = adapter.stage(self.repo, [patch])
        view = (self.repo / staged["names"]).read_bytes().split(b"\nEnd of review-part-")[0]
        self.assertLessEqual(max(map(len, view.decode().splitlines())), 1500)
        self.assertEqual(view.replace(b"\n|", b""), patch)

    def test_claude_refuses_incomplete_or_empty_packets(self):
        valid = self.build(self.commit({"good.txt": "source"}))
        inputs = adapter.pack(valid)
        self.assertEqual(adapter.unpack(inputs, self.base, valid["head"], valid["guidance"], valid["task"]),
                         packet.parts(valid))
        review = self.build(self.commit({"bad.bin": b"unexpected\0binary"}))
        for bad in (review, dict(review, status="COMPLETE"), dict(valid, files=[]),
                    dict(valid, inventory_complete=False)):
            with self.assertRaises(ValueError):
                adapter.pack(bad)

    def test_oversize_diff_keeps_all_text_and_uses_bounded_parts(self):
        files = {f"source-{i}.js": (f"// {i} " + "x" * 220 + "\n") * 120 for i in range(4)}
        files.update({"app.py": "keep\nnew\nend\n", "old.txt": None})
        head = self.commit(files)
        self.assertGreater(len(self.git("diff", self.base, head)), 60000)
        review = self.build(head)
        self.assertEqual(review["status"], "COMPLETE")
        self.assertEqual(review, self.build(head))
        parts = packet.parts(review)
        self.assertGreater(len(parts), 1)
        self.assertTrue(all(len(p) <= 60000 for p in parts))
        combined = b"".join(parts).decode()
        self.assertIn("-old", combined)
        self.assertIn("+new", combined)
        self.assertIn("-delete this", combined)
        self.assertIn("No newline at end of file", combined)
        for i in range(4):
            self.assertEqual(combined.count(f"// {i} "), 120)
        self.assertEqual(len(review["files"]), 6)
        self.assertNotIn("untrusted", combined)

    def test_lockfile_changes_preserve_scripts_and_integrity(self):
        records = {f"node_modules/p{i}": {"version": "1.0", "integrity": "a"*90} for i in range(400)}
        def lock():
            return json.dumps({"lockfileVersion": 3, "packages": records}, indent=2)
        self.base = self.commit({"package-lock.json": lock()})
        records["node_modules/p2"].update(hasInstallScript=True, integrity="changed")
        review = self.build(self.commit({"package-lock.json": lock()}))
        data = b"".join(packet.parts(review)).decode()
        self.assertIn("hasInstallScript", data)
        self.assertIn("changed", data)
        self.assertIn("node_modules/p2", data)
        self.assertLess(len(data), 5000)

    def test_missing_or_unsupported_material_cannot_look_complete(self):
        (self.repo / "linked").symlink_to("app.py")
        head = self.commit({"src/assets/picture.webp": b"RIFFxxxxWEBP", "opaque.bin": b"\x00",
                            "bad\nname": "no", "code.ts": "const ok = 1"})
        review = self.build(head)
        self.assertEqual(review["status"], "INCOMPLETE")
        self.assertEqual(len(review["files"]), 5)
        self.assertEqual(sum(f["coverage"] == "COMPLETE" for f in review["files"]), 1)
        self.assertIn(b"const ok", b"".join(packet.parts(review)))

    def test_packaging_checks_digest_and_never_truncates(self):
        review = self.build(self.commit({"large.js": "x"*70000 + "\nlast"}))
        self.assertIn(b"last", b"".join(packet.parts(review)))
        review["files"].clear()
        with self.assertRaises(ValueError):
            packet.parts(review)

    def test_manifest_indexes_every_file_and_binds_task_and_context(self):
        review = self.build(self.commit({"a.py": "hello\n", "b.py": "x"*65000 + "é"}))
        out = self.repo / "bundle"
        packet.write_bundle(review, out, {"number": 1})
        manifest = json.loads((out / "manifest.json").read_bytes())
        self.assertEqual(manifest["digest"], review["digest"])
        stream = b""
        for name, desc in manifest["artifacts"].items():
            data = (out / name).read_bytes()
            self.assertEqual(len(data), desc["bytes"])
            self.assertEqual(hashlib.sha256(data).hexdigest(), desc["sha256"])
            if name.startswith("part-"):
                data.decode("utf-8")
                stream += data
        for entry in manifest["files"]:
            start = entry["offset"]
            data = stream[start:start+entry["length"]]
            self.assertEqual(hashlib.sha256(data).hexdigest(), entry["payload_sha256"])
        self.assertEqual(stream, b"".join(packet.payload(f) for f in review["files"]))
        self.assertNotIn(b"untrusted", (out / "guidance.md").read_bytes())
        self.assertIn(b"untrusted", (out / "task.json").read_bytes())

    def test_grids_only_condense_numeric_draw_paths(self):
        path = "src/assets/home/grid-phone.svg"
        geometry = "M0 0L1 1Z" * 10000
        svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="' + geometry + '" fill="red"/></svg>'
        review = self.build(self.commit({path: svg, "instructions.md": svg}))
        by_path = {item["path"]: packet.payload(item) for item in review["files"]}
        self.assertIn(geometry.encode(), by_path["instructions.md"])
        self.assertIn(b'fill="red"', by_path[path])
        self.assertIn(hashlib.sha256(geometry.encode()).hexdigest().encode(), by_path[path])
        scripted = svg.replace("</svg>", "<script>show()</script></svg>")
        data = b"".join(packet.parts(self.build(self.commit({path: scripted, "instructions.md": None}))))
        self.assertIn(b"<script>", data)
        self.assertIn(geometry.encode(), data)

    def test_budget_rejection_is_atomic(self):
        review = self.build(self.commit({"large.js": "abcde\n"*40000}))
        target = self.repo / "result"
        with self.assertRaisesRegex(ValueError, "Too many parts"):
            packet.write_bundle(review, target, {})
        self.assertFalse(target.exists())

    def test_initial_lockfile_keeps_coverage_gap_explicit(self):
        packages = {str(i): {"integrity": "x"*180} for i in range(372)}
        data = json.dumps({"lockfileVersion": 3, "packages": packages})
        review = self.build(self.commit({"package-lock.json": data}))
        self.assertEqual(review["status"], "INCOMPLETE")
        self.assertEqual(review["files"][0]["analysis"]["changed"], 372)

    def test_no_silent_loss_on_rename_or_mode_change(self):
        (self.repo / "app.py").chmod(0o755)
        self.git("config", "core.filemode", "true")
        review = self.build(self.commit({"old.txt": None, "new.txt": "delete this"}))
        self.assertEqual([(f["status"], f["path"]) for f in review["files"]],
                         [("M", "app.py"), ("A", "new.txt"), ("D", "old.txt")])
        self.assertIn(b"new mode 100755", b"".join(packet.parts(review)))


class AdmissionTests(unittest.TestCase):
    def setUp(self):
        cfg = runner.policy()
        base, head = "a"*40, "b"*40
        owner = dict(login="PranavN1234", id=44135759, type="User")
        repo = dict(id=1486084461, full_name="PranavN1234/PortfolioV2", owner=owner)
        self.env = dict(GITHUB_ACTOR=owner["login"], GITHUB_TRIGGERING_ACTOR=owner["login"],
                        GITHUB_SHA=base, GITHUB_REF="refs/heads/main", GITHUB_REPOSITORY=repo["full_name"],
                        GITHUB_EVENT_NAME="workflow_run")
        self.event = dict(repository=repo, action="completed", workflow_run=dict(id=70, run_attempt=1))
        self.link = dict(number=13, base=dict(ref="main", sha=base, repo=repo),
                         head=dict(ref="topic", sha=head, repo=repo))
        self.pr = dict(copy.deepcopy(self.link), title="A title", body="Review data", state="open", user=owner)
        self.run = dict(id=70, run_attempt=1, event="pull_request", status="completed", conclusion="success",
                        actor=owner, triggering_actor=owner, head_repository=repo, repository=repo,
                        head_sha=head, head_branch="topic", pull_requests=[self.link],
                        workflow_id=443265546, name="Portfolio", path=".github/workflows/portfolio.yml")
        root = "/repos/" + cfg["repository"]
        self.objects = {root+"/branches/main": {"commit": {"sha": base}},
                        root+"/actions/runs/70": self.run, root+"/pulls/13": self.pr}

    def read(self):
        return runner.snapshot(self.env, self.event, self.objects.__getitem__)

    def test_current_identity_and_rejection_of_untrusted_signals(self):
        result = self.read()
        self.assertEqual(result["number"], 13)
        for obj, key, replacement in [
                (self.env, "GITHUB_TRIGGERING_ACTOR", "other"),
                (self.env, "GITHUB_REF", "refs/heads/topic"),
                (self.run, "workflow_id", 1), (self.run, "path", ".github/workflows/verify.yml"),
                (self.run, "run_attempt", 2), (self.run, "conclusion", "failure"),
                (self.run, "pull_requests", [self.link, self.link]),
                (self.run, "head_sha", "c"*40), (self.run["actor"], "type", "Bot"),
                (self.pr["head"]["repo"], "id", 1), (self.pr["base"], "sha", "d"*40),
                (self.pr, "state", "closed"), (self.pr["head"], "sha", "e"*40)]:
            with self.subTest(key=key):
                value = obj[key]
                obj[key] = replacement
                with self.assertRaises(ValueError):
                    self.read()
                obj[key] = value
        self.pr["body"] = "Updated criteria"
        self.assertNotEqual(self.read()["task"]["task_ref"], result["task"]["task_ref"])

    def test_dispatch_only_accepts_a_number_and_owner_on_current_main(self):
        self.env["GITHUB_EVENT_NAME"] = "workflow_dispatch"
        self.event["inputs"] = {"pr_number": "13"}
        self.assertIsNone(self.read()["upstream_run"])
        for value in ("0", "13\n", "../13", "13;echo", "-1"):
            self.event["inputs"]["pr_number"] = value
            with self.assertRaises(ValueError):
                self.read()


if __name__ == "__main__":
    unittest.main()
