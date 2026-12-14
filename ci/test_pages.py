import tempfile
import unittest
from pathlib import Path

from pages import validate


class PagesTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        for name in ("index.html", "_headers", "avatar/rest.webp", "avatar/pranav.glb",
                     "_astro/home.hash.js", "_astro/home.hash.css"):
            path = self.root / name
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(b"content")

    def test_static_build(self):
        validate(self.root)

    def test_unexpected_files(self):
        for name in ("_worker.js", ".env", "_astro/client.js.map", "private/notes.txt"):
            with self.subTest(name=name):
                path = self.root / name
                path.parent.mkdir(exist_ok=True)
                path.write_bytes(b"unexpected")
                with self.assertRaises(ValueError):
                    validate(self.root)
                path.unlink()

    def test_missing_headers(self):
        (self.root / "_headers").unlink()
        with self.assertRaises(ValueError):
            validate(self.root)

    def test_linked_asset(self):
        (self.root / "_astro/link.svg").symlink_to(self.root / "index.html")
        with self.assertRaises(ValueError):
            validate(self.root)

    def test_oversized_asset(self):
        with (self.root / "_astro/large.webp").open("wb") as asset:
            asset.truncate(25 * 1024 * 1024 + 1)
        with self.assertRaises(ValueError):
            validate(self.root)

    def test_dashboard_file_limit(self):
        for index in range(994):
            (self.root / f"_astro/{index}.svg").write_bytes(b"svg")
        self.assertEqual(validate(self.root), 1000)
        (self.root / "_astro/extra.svg").write_bytes(b"svg")
        with self.assertRaisesRegex(ValueError, "1,000"):
            validate(self.root)
