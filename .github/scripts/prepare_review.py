"""Read public PR metadata, prepare a packet, then compare the current snapshot."""
from http.client import HTTPSConnection
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".github/scripts"))
from pr_context import task
from review_packet import ENV, canonical, compile_packet, git, sha, write_bundle


def policy():
    record = json.loads((ROOT / "ENGINEERING-ADOPTION.json").read_bytes())
    raw = json.dumps(record["adoption"], indent=2, sort_keys=True, ensure_ascii=False) + "\n"
    if sha(raw.encode()) != record["digest"]:
        raise ValueError("Adoption record drift")
    return record["adoption"]["profile"]["identities"]


def get(path):
    conn = HTTPSConnection("api.github.com", timeout=15)
    try:
        conn.request("GET", path, headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"],
                                           "User-Agent": "portfolio-review-packet"})
        response = conn.getresponse()
        data = response.read(2_000_001)
        if response.status != 200 or len(data) > 2_000_000:
            raise ValueError("GitHub metadata unavailable")
        return json.loads(data)
    finally:
        conn.close()


def require(ok):
    if not ok:
        raise ValueError("Missing, stale or ineligible review snapshot")


def snapshot(env, event, read):
    cfg = policy()
    repo = cfg["repository"]
    owner = repo.split("/")[0]
    base = env["GITHUB_SHA"]
    api = "/repos/" + repo

    def same(source):
        return source["full_name"] == repo and source["id"] == int(cfg["repo_id"])

    def authorized(actor):
        return actor["login"] == owner and actor["type"] == "User" and actor["id"] == int(cfg["owner_id"])

    require(env["GITHUB_REPOSITORY"] == repo and env["GITHUB_REF"] == "refs/heads/main"
            and env["GITHUB_ACTOR"] == env["GITHUB_TRIGGERING_ACTOR"] == owner
            and same(event["repository"]) and authorized(event["repository"]["owner"]))
    require(read(api + "/branches/main")["commit"]["sha"] == base)
    trigger = env["GITHUB_EVENT_NAME"]
    run = None
    if trigger == "workflow_run":
        signal = event["workflow_run"]
        require(event["action"] == "completed" and type(signal["id"]) is int and signal["id"] > 0)
        run = read(f"{api}/actions/runs/{signal['id']}")
        require(run["id"] == signal["id"] and run["run_attempt"] == signal["run_attempt"]
                and run["workflow_id"] == int(cfg["workflow_id"]) and run["path"] == cfg["workflow_path"]
                and run["name"] == cfg["workflow_name"] and run["event"] == "pull_request"
                and run["status"] == "completed" and run["conclusion"] == "success"
                and same(run["head_repository"]) and same(run["repository"])
                and authorized(run["actor"]) and authorized(run["triggering_actor"])
                and len(run["pull_requests"]) == 1)
        link = run["pull_requests"][0]
        number = link["number"]
    else:
        require(trigger == "workflow_dispatch")
        value = event["inputs"]["pr_number"]
        require(re.fullmatch("[1-9][0-9]{0,9}", value))
        number = int(value)
    require(type(number) is int and number > 0)
    pr = read(f"{api}/pulls/{number}")
    head = pr["head"]["sha"]
    require(pr["number"] == number and pr["state"] == "open" and authorized(pr["user"])
            and same(pr["head"]["repo"]) and same(pr["base"]["repo"])
            and pr["base"]["ref"] == "main" and pr["base"]["sha"] == base
            and re.fullmatch("[0-9a-f]{40}", head))
    if run:
        require(link["base"]["sha"] == base and link["base"]["ref"] == "main"
                and head == link["head"]["sha"] == run["head_sha"]
                and run["head_branch"] == link["head"]["ref"] == pr["head"]["ref"]
                and all(link[k]["repo"]["id"] == int(cfg["repo_id"]) for k in ("head", "base")))
    return {"repository": repo, "number": number, "base": base, "head": head, "task": task(pr),
            "upstream_run": run["id"] if run else None, "upstream_attempt": run["run_attempt"] if run else None,
            "reference": cfg["review_v2_reference"]}


def build(saved, target):
    base, head = saved["base"], saved["head"]
    require(git(ROOT, "rev-parse", "HEAD").decode().strip() == base)
    # The checkout contains only main. Fetch public PR objects into Git,
    # without following a contributor URL or switching the working tree.
    git(ROOT, "fetch", "--no-tags", "--no-recurse-submodules",
        "https://github.com/" + policy()["repository"] + ".git", f"refs/pull/{saved['number']}/head")
    require(git(ROOT, "rev-parse", "FETCH_HEAD").decode().strip() == head)
    names = git(ROOT, "diff", "--no-ext-diff", "--no-textconv", "--no-renames",
                "--name-only", "-z", base + "..." + head)
    guidance = subprocess.check_output([sys.executable, "-I", ".agents/skills/capture-knowledge/knowledge.py",
                                        "review"], input=names, cwd=ROOT, env=ENV).decode()
    packet = compile_packet(ROOT, base, head, guidance=guidance, task=saved["task"])
    manifest = write_bundle(packet, target, {k: v for k, v in saved.items() if k != "task"})
    print(f"Packet coverage {manifest['status']}, {len(packet['files'])} paths. No review verdict.")


def main():
    mode = sys.argv[1]
    temp = Path(os.environ["RUNNER_TEMP"])
    saved = temp / "review-snapshot.json"
    if mode == "build":
        require("GH_TOKEN" not in os.environ)
        build(json.loads(saved.read_bytes()), temp / "review-packet")
        return
    current = snapshot(os.environ, json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes()), get)
    if mode == "admit":
        saved.write_bytes(canonical(current))
    elif mode == "verify":
        require(canonical(current) == saved.read_bytes())
    else:
        raise ValueError("Invalid review operation")


if __name__ == "__main__":
    main()
