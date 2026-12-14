import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".github/scripts"))
from review import render


class ReviewTests(unittest.TestCase):
    sources = ["docs/requirements.md"]
    sha = "a" * 40
    blocker = {"id": "blank", "location": "ci/check.py:2", "impact": "Missing clip",
               "reproduce": "Drop Greet."}

    receipts = ["a" * 16, "b" * 16]
    report = {
        "part_receipts": receipts,
        "summary": "The check now validates one clip.",
        "correctness": "The greeting ends at rest.",
        "architecture": "Only the check changed.",
        "security": "No new input sources.",
        "testing": "Inspected the greeting assertion. Tests were not run by Claude.",
        "recommendations": [],
    }

    def test_clean_is_bound_to_reviewed_commit(self):
        body = render({**self.report, "verdict": "clean", "blockers": [], "sources": self.sources},
                      self.sha, self.sources, self.receipts)
        self.assertIn(self.sha, body)
        self.assertIn("2 of 2", body)
        self.assertIn("CLEAN", body)

    def test_every_verdict_requires_all_part_receipts_in_order(self):
        a, b = self.receipts
        for verdict, blockers in [("clean", []), ("blocked", [self.blocker])]:
            data = dict(self.report, verdict=verdict, blockers=blockers, sources=self.sources)
            for received in (None, [], [a], [b, a], [a, a], [a, b, a], "ab"):
                with self.subTest(received=received), self.assertRaises(ValueError):
                    render(dict(data, part_receipts=received), self.sha, self.sources, self.receipts)
            for expected in ([], [a, a], [a, "bad"], [a, b, "c" * 16, "d" * 16]):
                with self.subTest(expected=expected), self.assertRaises(ValueError):
                    render(dict(data, part_receipts=expected), self.sha, self.sources, expected)

    def test_blocker_has_reproduction_and_no_live_mentions(self):
        finding = dict(self.blocker, reproduce="@owner\n# Heading")
        body = render({**self.report, "verdict": "blocked", "blockers": [finding], "sources": self.sources},
                      self.sha, self.sources, self.receipts)
        self.assertIn("BLOCKED", body)
        self.assertIn("ci/check.py:2", body)
        self.assertNotIn("@owner", body)
        self.assertNotIn("\n# Heading", body)

    def test_reproduction_preserves_meaningful_spaces(self):
        finding = dict(self.blocker, reproduce="Use '  Red   Fox  '.")
        body = render({**self.report, "verdict": "blocked", "blockers": [finding], "sources": self.sources},
                      self.sha, self.sources, self.receipts)
        self.assertIn("'  Red   Fox  '", body)

    def test_context_must_cover_the_trusted_selection(self):
        expected = ["docs/engineering.md", "docs/decisions/review-boundary.md"]
        result = {**self.report, "verdict": "clean", "blockers": [], "sources": expected}
        body = render(result, self.sha, expected, self.receipts)
        self.assertIn("docs/decisions/review-boundary.md", body)
        for sources in [[], expected[:1], expected + ["../secret"], "docs/engineering.md", None]:
            with self.subTest(sources=sources), self.assertRaises(ValueError):
                render(dict(result, sources=sources), self.sha, expected, self.receipts)
        with self.assertRaises(ValueError):
            render(result, self.sha, [], self.receipts)

    def test_missing_inconsistent_or_incomplete_data_fails_closed(self):
        for data in [None, {}, {"verdict": "clean"}, {"verdict": "unknown", "blockers": []},
                     {"verdict": "clean", "blockers": [self.blocker]},
                     {"verdict": "blocked", "blockers": []},
                     {"verdict": "blocked", "blockers": [dict(self.blocker, impact=" ")]}]:
            with self.subTest(data=data), self.assertRaises(ValueError):
                if isinstance(data, dict):
                    data.update(self.report, sources=self.sources)
                render(data, self.sha, self.sources, self.receipts)

    def test_review_explains_clean_and_blocked_verdicts(self):
        for blockers in ([], [self.blocker]):
            result = dict(self.report, sources=self.sources, blockers=blockers,
                          verdict="blocked" if blockers else "clean")
            body = render(result, self.sha, self.sources, self.receipts)
            for key in ("summary", "correctness", "architecture", "security", "testing"):
                self.assertIn(key.title(), body)
                self.assertIn(self.report[key], body)
            self.assertIn("Recommendations", body)
            self.assertIn("None", body)

    def test_advice_is_optional_and_untrusted(self):
        result = dict(self.report, sources=self.sources, verdict="clean", blockers=[],
                      summary="@owner\n## Surprise", recommendations=["[click](https://bad.invalid) @team"])
        body = render(result, self.sha, self.sources, self.receipts)
        self.assertIn("CLEAN", body)
        self.assertIn("click", body)
        for unsafe in ("@owner", "@team", "\n## Surprise", "[click]("):
            self.assertNotIn(unsafe, body)

    def test_incomplete_or_oversize_report_cannot_be_clean(self):
        valid = dict(self.report, sources=self.sources, verdict="clean", blockers=[])
        for key in self.report:
            bad = valid.copy()
            del bad[key]
            with self.subTest(key=key), self.assertRaises(ValueError):
                render(bad, self.sha, self.sources, self.receipts)
        for bad in [dict(testing=" "), dict(summary="x"*60000), dict(security=1),
                    dict(recommendations="ok"), dict(recommendations=[None])]:
            with self.assertRaises(ValueError):
                render({**valid, **bad}, self.sha, self.sources, self.receipts)
