"""Publish only verified review metadata to one linked Portfolio V2 ticket."""

import hashlib
from http.client import HTTPSConnection
import json
import os
from pathlib import Path
import re
import sys
import uuid

PROJECT_ID = "21147fdd-c372-4a35-90b3-74c1682f570d"
REPO = "https://github.com/PranavN1234/PortfolioV2"

LOOKUP = """
query LinkedTickets($url: String!) {
  attachmentsForURL(url: $url, first: 2) {
    nodes { issue { id identifier team { key } project { id } comments(first: 20) { nodes { id } } } }
  }
}
"""
CREATE = """
mutation AddReview($input: CommentCreateInput!) {
  commentCreate(input: $input) { success }
}
"""


def graphql(key, query, variables):
    # Fixed host, no redirects. Never echo API responses, headers or PR data.
    conn = HTTPSConnection("api.linear.app", timeout=10)
    try:
        payload = json.dumps({"query": query, "variables": variables})
        conn.request("POST", "/graphql", payload,
                     {"Authorization": key, "Content-Type": "application/json"})
        response = conn.getresponse()
        if response.status != 200:
            raise RuntimeError("Linear HTTP error")
        result = json.loads(response.read())
        if result.get("errors") or not isinstance(result.get("data"), dict):
            raise RuntimeError("Invalid Linear result")
        return result["data"]
    finally:
        conn.close()


def publish(api, pr, link, blockers, advice, run):
    url, sha = pr["html_url"], pr["head"]["sha"]
    if (type(pr["number"]) is not int or pr["number"] < 1
            or url != f"{REPO}/pull/{pr['number']}"
            or not re.fullmatch(re.escape(url) + r"#issuecomment-[0-9]+", link)
            or not re.fullmatch("[0-9a-f]{40}", sha) or blockers < 0 or not 0 <= advice <= 3):
        raise ValueError("Invalid review metadata")

    nodes = api(LOOKUP, {"url": url})["attachmentsForURL"]["nodes"]
    if not nodes:
        return "::warning::No attached Linear ticket. Check the PR link and retry."
    if len(nodes) != 1:
        return "::warning::Multiple attached tickets. Linear summary skipped."
    issue = nodes[0]["issue"]
    metadata = "\n".join([pr["title"], pr.get("body") or "", pr["head"]["ref"]])
    identifiers = set(re.findall(r"\bPRA-[0-9]+\b", metadata.upper()))
    if (not issue or issue["team"]["key"] != "PRA"
            or (issue.get("project") or {}).get("id") != PROJECT_ID
            or identifiers != {issue["identifier"]}):
        return "::warning::Check the Portfolio V2 project, PRA team and unique PR reference. Summary skipped."

    # A rerun has the same run ID. A new review, even on the same SHA, has a new one.
    seed = f"{url}/{issue['id']}/{run}".encode()
    comment_id = str(uuid.UUID(bytes=hashlib.sha256(seed).digest()[:16], version=4))
    if any(item["id"] == comment_id for item in issue["comments"]["nodes"]):
        return "Review summary already posted."
    verdict = "BLOCKED" if blockers else "CLEAN"
    body = (f"**Claude review · {verdict}** for PR #{pr['number']} at `{sha[:12]}`\n\n"
            f"{blockers} blocking finding{'s' if blockers != 1 else ''} · "
            f"{advice} optional recommendation{'s' if advice != 1 else ''}\n\n"
            f"[Read the full GitHub review]({link})")
    comment = {"id": comment_id, "issueId": issue["id"], "body": body,
               "doNotSubscribeToIssue": True}
    if api(CREATE, {"input": comment})["commentCreate"]["success"] is not True:
        raise RuntimeError("Linear rejected comment")
    return "Posted Linear review summary."


def main():
    key = os.environ.get("LINEAR_API_KEY")
    if not key:
        print("::warning::LINEAR_API_KEY is unset. Linear summary skipped.")
        return
    try:
        event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())
        print(publish(lambda query, variables: graphql(key, query, variables),
                      event["pull_request"], os.environ["REVIEW_URL"],
                      int(os.environ["BLOCKERS"]), int(os.environ["ADVICE"]),
                      os.environ["GITHUB_RUN_ID"]))
    except Exception:
        sys.exit("::error::Linear delivery failed. Check the key, team access and attachment. "
                 "The GitHub review was already published.")


if __name__ == "__main__":
    main()
