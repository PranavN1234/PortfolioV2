import json
import os
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".github/scripts"))
import linear_summary as linear


class DeliveryTests(unittest.TestCase):
    url = "https://github.com/PranavN1234/PortfolioV2/pull/8"
    link = url + "#issuecomment-123"
    pr = {"html_url": url, "number": 8, "title": "Test", "body": "Closes PRA-42",
          "head": {"ref": "test", "sha": "a"*40}}

    def setUp(self):
        self.issue = {"id": "ticket-uuid", "identifier": "PRA-42", "team": {"key": "PRA"},
                      "project": {"id": "21147fdd-c372-4a35-90b3-74c1682f570d"},
                      "comments": {"nodes": []}}
        self.nodes = [{"issue": self.issue}]
        self.sent = []
        self.success = True

    def api(self, query, variables):
        if "attachmentsForURL" in query:
            self.assertIn("project { id }", query)
            self.assertEqual(variables["url"], self.url)
            return {"attachmentsForURL": {"nodes": self.nodes}}
        self.assertIn("commentCreate", query)
        self.sent.append(variables["input"])
        return {"commentCreate": {"success": self.success}}

    def send(self, blockers=0, link=None, pr=None, run="101"):
        return linear.publish(self.api, pr or self.pr, link or self.link, blockers, 2, run)

    def test_clean_and_blocked_have_counts_and_exact_permalink(self):
        for count, verdict in [(0, "CLEAN"), (1, "BLOCKED")]:
            self.send(count)
            payload = self.sent[-1]
            self.assertEqual(payload["issueId"], "ticket-uuid")
            for expected in (verdict, self.link, "aaaaaaaaaaaa", "2 optional", f"{count} blocking"):
                self.assertIn(expected, payload["body"])
            self.assertNotIn("PRA-42", payload["body"])

    def test_only_unique_matching_team_attachment_can_receive_a_comment(self):
        for nodes in [[], self.nodes * 2, [{"issue": None}],
                      [{"issue": dict(self.issue, project=None)}],
                      [{"issue": dict(self.issue, project={"id": "other"})}], [{"issue": dict(self.issue, identifier="PRA-420")}],
                      [{"issue": dict(self.issue, team={"key": "OTHER"})}]]:
            self.nodes = nodes
            self.send()
        self.assertFalse(self.sent)

    def test_wrong_repo_or_pr_number_cannot_receive_a_summary(self):
        for url in [self.url.replace("PortfolioV2", "other"), self.url.replace("/8", "/9")]:
            with self.assertRaises(ValueError):
                self.send(pr=dict(self.pr, html_url=url), link=url + "#issuecomment-123")
        self.assertFalse(self.sent)

    def test_conflicting_issue_in_branch_skips_delivery(self):
        self.send(pr=dict(self.pr, head=dict(self.pr["head"], ref="feature/pra-24-test")))
        self.assertFalse(self.sent)

    def test_wrong_pr_link_and_invalid_count_are_rejected(self):
        for kw in [{"blockers": -1}, {"link": self.link + "\\n@other"},
                   {"link": self.link.replace("/8#", "/9#")}]:
            with self.assertRaises(ValueError):
                self.send(**kw)
        self.assertFalse(self.sent)

    def test_same_run_cannot_double_post_but_later_review_can(self):
        self.send()
        self.issue["comments"]["nodes"].append({"id": self.sent[0]["id"]})
        self.send(link=self.url + "#issuecomment-456")
        self.assertEqual(len(self.sent), 1)
        self.send(run="102")
        self.assertEqual(len(self.sent), 2)
        self.assertNotEqual(self.sent[0]["id"], self.sent[1]["id"])

    def test_failed_mutation_or_graphql_errors_do_not_report_success(self):
        self.success = False
        with self.assertRaises(RuntimeError):
            self.send()
        with patch.object(linear, "HTTPSConnection") as connection:
            response = connection.return_value.getresponse.return_value
            response.status = 200
            response.read.return_value = json.dumps({"errors": [{"message": "sensitive"}],
                                                     "data": {}}).encode()
            with self.assertRaises(RuntimeError) as caught:
                linear.graphql("fake-key", "query", {})
            self.assertNotIn("sensitive", str(caught.exception))

    def test_unconfigured_delivery_does_not_interfere_with_github(self):
        result = subprocess.run([sys.executable, "-I", linear.__file__], env={"LINEAR_API_KEY": ""},
                                text=True, capture_output=True)
        self.assertEqual(result.returncode, 0)
        self.assertIn("skipped", result.stdout.lower())
