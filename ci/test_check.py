import json
import struct
import tempfile
import unittest
from pathlib import Path

from check import check_paths, validate_bundle, validate_model


def model(uri=None, clip="Greet", output_index=1, output_type="VEC4", count=2, missing=None, bad_prop=False):
    payload = struct.pack("<10f", 0, 2.5, 0, 0, 0, 1, 0, 1, 0, 0)
    data = {"asset": {"version": "2.0"}, "meshes": [{}],
            "buffers": [{"byteLength": len(payload)}], "nodes": [{"name": "Wrist.R"}],
            "bufferViews": [{"buffer": 0, "byteLength": 8},
                            {"buffer": 0, "byteOffset": 8, "byteLength": 32}],
            "animations": [{"name": clip, "samplers": [{"input": 0, "output": output_index}],
                            "channels": [{"sampler": 0, "target": {"node": 0, "path": "rotation"}}]}],
            "accessors": [{"min": [0], "max": [2.5], "count": 2, "type": "SCALAR",
                           "componentType": 5126, "bufferView": 0},
                          {"type": output_type, "count": count, "componentType": 5126,
                           "bufferView": 1}]}
    data["nodes"].append({"name": "Wrist.L"})
    for root, action in [("Avatar", None), ("Headphones", "EquipHeadphones"),
                         ("Glasses", "EquipGlasses"), ("ChefHat", "EquipChefHat"),
                         ("TieAndCollar", "EquipTie"), ("Phone", "AnswerPhone")]:
        data["nodes"].append({"name": root if root != missing else "Unknown"})
        if action and action != missing:
            data["animations"].append({
                "name": action,
                "samplers": [{"input": 0, "output": 1},
                             {"input": 0, "output": 99 if bad_prop else 1}],
                "channels": [{"sampler": 0, "target": {"node": 0, "path": "rotation"}},
                             {"sampler": 1, "target": {"node": len(data["nodes"]) - 1,
                                                       "path": "rotation"}}]})
    if uri:
        data["images"] = [{"uri": uri}]
    doc = json.dumps(data).encode()
    doc += b" " * (-len(doc) % 4)
    return (struct.pack("<4sIII4s", b"glTF", 2, 28 + len(doc) + len(payload), len(doc), b"JSON")
            + doc + struct.pack("<I4s", len(payload), b"BIN\x00") + payload)


class Checks(unittest.TestCase):
    def test_rotation_output(self):
        for params in [dict(output_index=99), dict(output_index=-1),
                       dict(output_type="VEC3"), dict(count=1)]:
            with self.subTest(params=params), self.assertRaisesRegex(ValueError, "output"):
                validate_model(model(**params))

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

    def test_inventory(self):
        for missing in ("Glasses", "EquipTie", "Avatar"):
            with self.subTest(missing=missing), self.assertRaises(ValueError):
                validate_model(model(missing=missing))

    def test_accessory_output(self):
        with self.assertRaisesRegex(ValueError, "output"):
            validate_model(model(bad_prop=True))

    def test_bundle(self):
        from check import build_manifest
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            with self.assertRaisesRegex(ValueError, "Missing"):
                validate_bundle(folder)
            public = folder / "public/avatar"
            public.mkdir(parents=True)
            (public / "pranav.glb").write_bytes(model())
            (public / "rest.webp").write_bytes(b"RIFF0000WEBP")
            path = folder / "assets/avatar/manifest.json"
            path.parent.mkdir(parents=True)
            manifest = build_manifest(folder)
            path.write_text(json.dumps(manifest))
            validate_bundle(folder)
            self.assertEqual(manifest["sections"]["publications"],
                             dict(root="Glasses", clip="EquipGlasses", duration=2.5, reverse=True))
            for key, field, value in [("model", "sha256", "0" * 64),
                                      ("fallback", "bytes", 0),
                                      ("sections", "home", {})]:
                changed = json.loads(json.dumps(manifest))
                changed[key][field] = value
                path.write_text(json.dumps(changed))
                with self.assertRaisesRegex(ValueError, "manifest"):
                    validate_bundle(folder)
