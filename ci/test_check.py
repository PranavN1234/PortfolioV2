import hashlib
import json
import struct
import tempfile
import unittest
from pathlib import Path

from check import check_paths, validate_bundle, validate_model


def model(uri=None, clip="Greet"):
    data = {"asset": {"version": "2.0"}, "meshes": [{}],
            "buffers": [{"byteLength": 4}], "nodes": [{"name": "Wrist.R"}],
            "animations": [{"name": clip, "samplers": [{"input": 0, "output": 1}],
                            "channels": [{"sampler": 0, "target": {"node": 0, "path": "rotation"}}]}],
            "accessors": [{"min": [0], "max": [2.5], "count": 61}]}
    if uri:
        data["images"] = [{"uri": uri}]
    doc = json.dumps(data).encode()
    doc += b" " * (-len(doc) % 4)
    return (struct.pack("<4sIII4s", b"glTF", 2, 32 + len(doc), len(doc), b"JSON")
            + doc + struct.pack("<I4s", 4, b"BIN\x00") + bytes(4))


class Checks(unittest.TestCase):
    def test_reject_sensitive_and_linked_paths(self):
        for path in ["private/a.jpg", "staging/draft.glb", "foo/.env.local",
                     "source.blend1", "personal.key", "other/resume.pdf", "docs/handoffs/web.md"]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                check_paths([("100644", path)])
        for mode in ("120000", "160000"):
            with self.assertRaises(ValueError):
                check_paths([(mode, "public/asset")])

    def test_normal_sources(self):
        check_paths([("100644", "README.md"), ("100755", "ci/check.sh")])

    def test_wave_contract(self):
        validate_model(model())
        for bad in [model()[:-1], model("file:///local.png"), model("https://example.org/x"),
                    model(clip="Idle"), b"bad header"]:
            with self.assertRaises(ValueError):
                validate_model(bad)

    def test_missing_and_changed_assets(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            with self.assertRaises(ValueError):
                validate_bundle(folder)
            files = ["wave.glb", "rest.webp", "wave.webp", "wave.mp4", "hover.html"]
            for name in files:
                (folder / name).write_bytes(b"sample")
            digest = hashlib.sha256(b"sample").hexdigest()
            (folder / "SHA256SUMS").write_text("".join(f"{digest}  {n}\n" for n in files))
            (folder / "wave.glb").write_bytes(model())
            with self.assertRaisesRegex(ValueError, "checksum"):
                validate_bundle(folder)
            (folder / "unexpected.txt").touch()
            with self.assertRaisesRegex(ValueError, "file set"):
                validate_bundle(folder)
