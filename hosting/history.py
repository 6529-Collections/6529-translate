"""Publish a write-once history receipt only after a verified promotion."""
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.request
from urllib.error import HTTPError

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


def recover(domain, previous, repo, s3, bucket):
    # A cancelled run may have changed the public version before writing the
    # receipt. Keep earlier verified history without inventing a publication time.
    print("::warning::Prior publication receipt missing. Check the previous run.", flush=True)
    pages = s3.get_paginator("list_objects_v2").paginate(Bucket=bucket, Prefix="assets/publications/")
    records = (item for page in pages for item in page.get("Contents", [])
               if re.fullmatch(r"assets/publications/[0-9a-f]{40}\.json", item["Key"])
               and not item["Key"].endswith("/" + previous + ".json"))
    latest = max(records, default=None, key=lambda row: row["LastModified"])
    if latest:
        prior = get_json(f"https://{domain}/" + latest["Key"])
        first = prior["entries"][0]
        if first["repository"] != repo or latest["Key"] != "assets/publications/" + first["commit"] + ".json":
            raise ValueError("Invalid recovery receipt")
        return prior
    if repo == "6529-Collections/6529-translate":
        return json.loads(Path(__file__).with_name("prior.json").read_text("utf8"))
    return {"entries": []}


def prepare(domain, previous, target, s3=None, bucket=None):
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
        try:
            prior = get_json(f"https://{domain}/assets/publications/{previous}.json")
            if prior["entries"][0]["commit"] != previous:
                raise ValueError("Prior history mismatch")
        except HTTPError as error:
            if error.code not in (403, 404) or s3 is None:
                raise
            prior = recover(domain, previous, repo, s3, bucket)
    else:
        prior = json.loads(Path(__file__).with_name("prior.json").read_text("utf8"))
        if repo != "6529-Collections/6529-translate" or prior["entries"][0]["commit"] != previous:
            prior = {"entries": []}
    return {"commit": target, "previous": previous, "repository": repo, "changes": changes}, prior


def _intent_key(entry, prior):
    # The publisher can list keys but cannot read object bodies. Bind the
    # predecessor to the entire prepared page without exposing it as a receipt.
    data = json.dumps([entry, prior], sort_keys=True, separators=(",", ":")).encode()
    digest = hashlib.sha256(data).hexdigest()
    return f"releases/publication-intents/{entry['commit']}/{entry['previous']}/{digest}"


def remember(s3, bucket, entry, prior):
    try:
        s3.put_object(Bucket=bucket, Key=_intent_key(entry, prior), Body=b"",
                      IfNoneMatch="*", ServerSideEncryption="AES256")
    except ClientError as error:
        if error.response["Error"]["Code"] != "PreconditionFailed":
            raise


def retry_page(domain, commit, s3, bucket):
    # A CloudFront 403/404 alone does not establish that the object is absent.
    key = f"assets/publications/{commit}.json"
    if s3.list_objects_v2(Bucket=bucket, Prefix=key, MaxKeys=1).get("KeyCount") != 0:
        return None
    prefix = f"releases/publication-intents/{commit}/"
    page = s3.list_objects_v2(Bucket=bucket, Prefix=prefix, MaxKeys=2)
    if page.get("IsTruncated") or len(page.get("Contents", [])) != 1:
        return None
    intent = page["Contents"][0]["Key"]
    match = re.fullmatch(re.escape(prefix) + r"([0-9a-f]{40})/[0-9a-f]{64}", intent)
    if not match or match[1] == commit:
        return None
    try:
        # No latest-by-date fallback when reconstructing a particular page.
        entry, prior = prepare(domain, match[1], commit)
    except HTTPError as error:
        if error.code in (403, 404):
            return None
        raise
    if _intent_key(entry, prior) != intent:
        return None
    if prior["entries"]:
        _validate_receipt(prior, match[1])
        if any(item["commit"] == commit for item in prior["entries"]) or prior.get("older") == commit:
            raise ValueError("Circular publication history")
    return entry, prior


def _validate_receipt(receipt, commit):
    if not isinstance(receipt, dict):
        raise ValueError("Malformed publication receipt")
    entries = receipt.get("entries")
    if not isinstance(entries, list) or not entries:
        raise ValueError("Malformed publication receipt")
    older = receipt.get("older")
    if older is not None and (not isinstance(older, str) or not SHA.fullmatch(older)):
        raise ValueError("Malformed publication receipt")
    for idx, item in enumerate(entries):
        if not isinstance(item, dict):
            raise ValueError("Malformed publication receipt")
        item_commit = item.get("commit")
        previous = item.get("previous")
        repo = item.get("repository")
        published = item.get("published")
        changes = item.get("changes")
        if (
            not isinstance(item_commit, str) or not SHA.fullmatch(item_commit)
            or not isinstance(previous, str) or not SHA.fullmatch(previous)
            or previous == item_commit
            or not isinstance(repo, str) or not re.fullmatch(r"[\w.-]+/[\w.-]+", repo)
            or not isinstance(published, str)
            or not isinstance(changes, list) or not changes
            or not all(isinstance(c, str) and c.strip() for c in changes)
        ):
            raise ValueError("Malformed publication receipt")
        try:
            datetime.fromisoformat(published.replace("Z", "+00:00"))
        except ValueError as error:
            raise ValueError("Malformed publication receipt") from error
        if idx == 0 and item_commit != commit:
            raise ValueError("Publication history mismatch")


def check_receipt(domain, commit, expected=None):
    if not SHA.fullmatch(commit):
        raise ValueError("Invalid commit")
    index = get_json(f"https://{domain}/assets/{commit}/index.json")
    if index.get("commit") != commit:
        raise ValueError("Invalid release index")
    if not index.get("historyEnabled"):
        if expected:
            raise ValueError("Publication history disabled during recovery")
        return "ok"
    try:
        receipt = get_json(f"https://{domain}/assets/publications/{commit}.json")
    except HTTPError as error:
        if error.code == 404:
            return "missing"
        if error.code == 403:
            return "unavailable"
        raise
    _validate_receipt(receipt, commit)
    if expected and any(receipt["entries"][0].get(k) != v for k, v in expected.items()):
        raise ValueError("Conflicting publication receipt")
    return "ok"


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
