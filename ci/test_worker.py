import json
import unittest
from pathlib import Path


class WorkerConfigTest(unittest.TestCase):
    def test_connected_static_worker(self):
        config = json.loads((Path(__file__).resolve().parents[1] / "wrangler.json").read_text())
        self.assertEqual(config["name"], "portfoliov2")
        self.assertEqual(config["compatibility_date"], "2026-12-08")
        self.assertEqual(config["assets"]["directory"], "./dist")
        self.assertIsInstance(config["previews"], dict)
