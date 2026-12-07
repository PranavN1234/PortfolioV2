"""Validate an untrusted Claude result before posting it as a PR comment."""

import json
import os
import re
import sys


SECTIONS = ("summary", "correctness", "architecture", "security", "testing")


def prose(value):
    if not isinstance(value, str) or not value.strip() or len(value) > 1500:
        raise ValueError("Missing or oversized review explanation")
    # Keep model text on one line. Only the publisher supplies Markdown structure.
    value = " ".join(value.split()).replace("@", "＠")
    return re.sub(r"([\\\x60*_{}\[\]()<>#+!|&~:-])", r"\\\1", value)


def render(data, sha, expected):
    if not isinstance(data, dict) or not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("Invalid review or commit")
    sources = data.get("sources")
    if (not isinstance(expected, list) or not expected or not isinstance(sources, list)
            or not all(isinstance(p, str) and re.fullmatch(r"docs/(?:decisions/)?[a-z0-9-]+\.md", p)
                       for p in expected + sources)
            or sorted(sources) != sorted(expected)):
        raise ValueError("Review sources do not match trusted context")
    blockers = data.get("blockers")
    if not isinstance(blockers, list) or data.get("verdict") != ("blocked" if blockers else "clean"):
        raise ValueError("Missing or contradictory review verdict")
    lines = [f"### Claude review · {data['verdict'].upper()}", f"Reviewed commit `{sha}`"]
    lines.append("Review context • " + ", ".join(f"`{p}`" for p in expected))
    for field in SECTIONS:
        lines.extend(["", f"**{field.title()}**", "", prose(data.get(field))])
    advice = data.get("recommendations")
    if not isinstance(advice, list) or len(advice) > 3:
        raise ValueError("Expected up to three optional recommendations")
    lines.extend(["", "**Recommendations (non-blocking)**", ""])
    lines.extend([f"- {prose(value)}" for value in advice] or ["None."])
    if blockers:
        lines.extend(["", "**Blocking findings**"])
    for item in blockers:
        lines.append("")
        for key in ("id", "location", "impact", "reproduce"):
            value = item.get(key) if isinstance(item, dict) else None
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"Missing finding field: {key}")
            # Indented plain text prevents model output from introducing active Markdown.
            value = re.sub(r"[\r\n\t]+", " ", value).replace("@", "＠")
            lines.append(f"    {key}: {value}")
    body = "\n".join(lines)
    if len(body) > 60000:
        raise ValueError("Oversized review")
    return body


if __name__ == "__main__":
    result = json.loads(os.environ["REVIEW_JSON"])
    print(render(result, os.environ["HEAD_SHA"], json.loads(os.environ["EXPECTED_SOURCES"])))
    sys.exit(3 if result["blockers"] else 0)
