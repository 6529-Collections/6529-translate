"""Publish a write-once history receipt only after a verified promotion."""
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.request

from botocore.exceptions import ClientError

SHA = re.compile("[0-9a-f]{40}")
LIMIT = 25


def change_titles(commits):
    # A merge body starts with the reviewed PR title. Never render the commit
    # body, branch names, usernames, HTML or Markdown in the reader.
    titles = []
    for item in commits:
        lines = item["commit"]["message"].strip().splitlines()
        if not lines:
            continue
        match = re.match(r"Merge pull request #(\d+) from ", lines[0])
        if not match:
            continue
        title = next((s.strip() for s in lines[1:] if s.strip()), "")
        titles.append((title[:220] + " (#" + match[1] + ")").strip())
    if not titles:
        titles = [item["commit"]["message"].strip().splitlines()[0][:220]
                  for item in commits if item["commit"]["message"].strip()]
    if not titles:
        raise ValueError("No public change summary")
    return list(reversed(titles))[:20]


def get_json(url):
    with urllib.request.urlopen(url, timeout=15) as response:
        if response.status != 200 or response.url != url:
            raise ValueError("Unexpected publication response")
        return json.loads(response.read(1_000_000))


def prepare(domain, previous, target):
    if not SHA.fullmatch(previous) or not SHA.fullmatch(target):
        raise ValueError("Invalid commit")
    repo = os.environ["GITHUB_REPOSITORY"]
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo):
        raise ValueError("Invalid repository")
    comparison = json.loads(subprocess.check_output(
        ["gh", "api", f"repos/{repo}/compare/{previous}...{target}",
         "--jq", "{commits: [.commits[]|{commit:{message:.commit.message}}]}"], text=True))
    changes = change_titles(comparison["commits"])
    index = get_json(f"https://{domain}/assets/{previous}/index.json")
    if index["commit"] != previous:
        raise ValueError("Invalid prior release")
    if index.get("historyEnabled"):
        prior = get_json(f"https://{domain}/assets/publications/{previous}.json")
        if prior["entries"][0]["commit"] != previous:
            raise ValueError("Prior history mismatch")
    else:
        prior = json.loads(Path(__file__).with_name("prior.json").read_text("utf8"))
        if repo != "6529-Collections/6529-translate" or prior["entries"][0]["commit"] != previous:
            prior = {"entries": []}
    return {"commit": target, "previous": previous, "repository": repo, "changes": changes}, prior


def record(s3, bucket, entry, prior):
    commit = entry["commit"]
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    previous = prior["entries"]
    older = prior.get("older")
    if len(previous) >= LIMIT:
        # Historical releases before this feature have no receipt to fetch.
        seed = json.loads(Path(__file__).with_name("prior.json").read_text("utf8"))
        candidate = previous[LIMIT-1]["commit"]
        if candidate not in {x["commit"] for x in seed["entries"]}:
            previous, older = previous[:LIMIT-1], candidate
    value = {"entries": [dict(entry, published=stamp), *previous], "older": older}
    raw = json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()
    if len(raw) >= 1_000_000:
        raise ValueError("Publication page too large")
    try:
        response = s3.put_object(Bucket=bucket, Key=f"assets/publications/{commit}.json",
            IfNoneMatch="*", ServerSideEncryption="AES256", Body=raw,
            ContentType="application/json; charset=utf-8", CacheControl="public, max-age=31536000, immutable")
    except ClientError as error:
        if error.response["Error"]["Code"] != "PreconditionFailed":
            raise
        return  # A retry cannot replace a previously verified publication.
    if response["ETag"].strip('"') != hashlib.md5(raw, usedforsecurity=False).hexdigest():
        raise ValueError("Publication receipt mismatch")
