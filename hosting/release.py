"""Publish a clean dictionary build to one explicitly selected stack."""
import argparse
import base64
import concurrent.futures
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import uuid

import boto3
from botocore.config import Config

ROOT = Path(__file__).resolve().parents[1]
TYPES = {
    ".css": "text/css", ".html": "text/html", ".json": "application/json",
    ".mjs": "application/javascript", ".svg": "image/svg+xml",
    ".txt": "text/plain", ".woff2": "font/woff2", ".xml": "application/xml",
}


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def read(file):
    return json.loads(file.read_text("utf8"))


def files(commit, domain):
    require(git("rev-parse", "HEAD") == commit and not git("status", "--porcelain"),
            "Use a clean checkout of the full commit")
    root = ROOT / "dist" / commit
    assets = f"assets/{commit}/"
    release = f"releases/{commit}/"
    require(not linked(root) and not linked(root.parent), "Unexpected build link")
    version = read(root / "version.json")
    index = read(root / assets / "index.json")
    require(index["commit"] == version["commit"] == commit and
            len(index["languages"]) == version["locales"] and
            index["count"] == version["count"], "Mismatched version")
    info = read(root / "agents.json")
    require(info["site"] == "https://" + domain and not info["sample"]
            and info["commit"] == commit, "Rebuild with the correct DICTIONARY_ORIGIN")
    expected = names(index, assets)
    paths = {}
    for file in root.rglob("*"):
        require(not linked(file), "Unexpected link in output")
        if file.is_dir():
            continue
        name = file.relative_to(root).as_posix()
        require(name in expected and re.fullmatch(r"[A-Za-z0-9_./-]+", name)
                and file.is_file() and 0 < file.stat().st_size < 8_000_000, "Unexpected file " + name)
        paths[name if name.startswith(assets) else release + name] = file
    require(len(paths) == len(expected), "Incomplete dictionary build")
    return paths


def names(index, assets):
    expected = {
        "index.html", "search/index.html", "404.html", "version.json",
        "agents.json", "tasks.json", "llms.txt", "llms-full.txt",
        "robots.txt", "sitemap.xml",
        *(x + ".html" for x in ("about", "languages", "protocols", "review", "search", "topics")),
        *(assets + x for x in ("style.css", "6529.svg", "montserrat.woff2", "OFL.txt",
                               "app.mjs", "views.mjs", "contribute.mjs", "index.json")),
    }
    if index.get("reader")==1:
        expected.update("reader/"+file for file in ("app.mjs","style.css","6529.svg","montserrat.woff2"))
    if index.get("flags"):
        expected.add(assets + "language-flags.svg")
        expected.add("reader/language-flags.svg")
    if index.get("publications"):
        expected.add("updates.html")
    if "guides" in index:
        expected.update({"docs.html", "license.html"})
        for page in index["guides"]:
            require(re.fullmatch(r"[a-z-]+", page), "Unexpected guide path")
            expected.add("docs/" + page + ".html")
        expected.update(assets + "manual/" + tag + ".json" for tag in index["languages"])
    if "messages" in index:
        expected.update(assets + "messages/" + tag + ".json" for tag in index["languages"])
    for group in ("languages", "topics", "protocols"):
        expected.update(group[:-1] + "/" + key + ".html" for key in index[group])
    for tag in index["languages"]:
        expected.update(assets + path + "/" + tag + ".json" for path in ("names", "strings"))
    for i in range(index["count"]):
        key = f"g{i+1:05d}"
        expected.add("term/" + key + ".html")
        if i % index["partSize"] == 0:
            expected.add(assets + "sources/" + key + ".json")
            expected.update(assets + "data/" + key + "/" + tag + ".json" for tag in index["languages"])
    return expected


def linked(path):
    return path.is_symlink() or path.is_junction()


TERM = re.compile(r"term/g([0-9]{5})\.html")
ROUTES = r"none|[a-f0-9]{40}(?:;[a-f0-9]{40}:(?:[0-9]{5},)*[0-9]{5})*"


def decode(routes, commit, count):
    require(len(routes) <= 3400 and re.fullmatch(ROUTES, routes), "Invalid term routes")
    base, *groups = routes.split(";")
    by_id = {f"{i:05d}": commit if base == "none" else base for i in range(1, count + 1)}
    seen = set()
    for group in groups:
        sha, ids = group.split(":")
        for number in ids.split(","):
            require(number in by_id and number not in seen, "Invalid or duplicate term ID")
            seen.add(number)
            by_id[number] = sha
    require(len(set(by_id.values())) <= 16, "Too many term releases")
    return by_id


def encode(by_id):
    groups = {}
    for number, sha in sorted(by_id.items()):
        groups.setdefault(sha, []).append(number)
    base = max(groups, key=lambda sha: len(groups[sha]))
    if len(groups) > 16:
        return "none"
    value = base + "".join(";" + sha + ":" + ",".join(ids)
                           for sha, ids in groups.items() if sha != base)
    return value if len(value) <= 3400 else "none"


def path_for(number, sha):
    return f"releases/{sha}/term/g{number}.html"


def terms_at(s3, bucket, releases):
    pages = s3.get_paginator("list_objects_v2")
    return {obj["Key"]: obj["ETag"].strip('"')
            for sha in sorted(set(releases))
            for page in pages.paginate(Bucket=bucket, Prefix=f"releases/{sha}/term/")
            for obj in page.get("Contents", []) if obj["Size"] > 0}


def plan(s3, bucket, commit, previous, routes, paths, etags=None):
    prefix = "releases/" + commit + "/"
    terms = {m[1]: path for key, path in paths.items()
             if (m := TERM.fullmatch(key.removeprefix(prefix)))}
    count = len(terms)
    if routes == "none":
        return "none"
    try:
        old = decode(routes, previous, count)
    except ValueError:
        # A shorter dictionary may no longer contain an old override.
        return "none"
    known = terms_at(s3, bucket, old.values())
    if any(int(key[-10:-5]) > count for key in known if TERM.fullmatch(key.split("/",2)[2])):
        # Reusing the old base could keep a removed term publicly addressable.
        return "none"
    choice = {}
    for number, path in terms.items():
        digest = etags[number] if etags is not None else hashlib.md5(
            path.read_bytes(), usedforsecurity=False).hexdigest()
        choice[number] = old[number] if known.get(path_for(number, old[number])) == digest else commit
    value = encode(choice)
    if value != "none":
        require(decode(value, commit, count) == choice, "Inconsistent term routes")
        for number, sha in choice.items():
            if sha != commit:
                del paths[path_for(number, commit)]
    print("Uploading", sum(sha == commit for sha in choice.values()) if value != "none" else count,
          "of", count, "term pages", flush=True)
    return value

def upload(client, bucket, commit, paths, workers):
    def inventory():
        pages = client.get_paginator("list_objects_v2")
        return {obj["Key"]: obj["ETag"].strip('"')
                for folder in ("assets", "releases")
                for page in pages.paginate(Bucket=bucket, Prefix=f"{folder}/{commit}/")
                for obj in page.get("Contents", [])}

    prior = inventory()
    require(not prior.keys() - paths.keys(), "Unexpected keys under this release")

    def send(key):
        file = paths[key]
        raw = file.read_bytes()
        if file.suffix == ".html":
            stamp = "reader" if "/term/" in key and b'src="/reader/app.mjs"' in raw else commit
            require(f'name="release" content="{stamp}"'.encode() in raw, "Stale page " + key)
        # CloudFront negotiates gzip or Brotli with the reader. Keep identity available.
        body = raw
        digest = hashlib.md5(body, usedforsecurity=False).digest()
        if key in prior:
            require(prior[key] == digest.hex(), "Conflicting object " + key)
        else:
            kind = TYPES[file.suffix]
            if file.suffix != ".woff2":
                kind += "; charset=utf-8"
            cache = ("public, max-age=31536000, immutable" if key.startswith("assets/")
                     else "public, max-age=0, s-maxage=3600, must-revalidate")
            reply = client.put_object(Bucket=bucket, Key=key, Body=body, ContentType=kind,
                                      ServerSideEncryption="AES256",
                                      ContentMD5=base64.b64encode(digest).decode(),
                                      CacheControl=cache, IfNoneMatch="*")
            require(reply["ETag"].strip('"') == digest.hex() and
                    reply["ServerSideEncryption"] == "AES256", "Upload failed " + key)
        return key, digest.hex()

    with concurrent.futures.ThreadPoolExecutor(workers) as pool:
        checked = {}
        for item, digest in pool.map(send, sorted(paths)):
            checked[item] = digest
            if len(checked) % 2000 == 0:
                print("Verified", len(checked), flush=True)
    require(inventory() == checked, "Uploaded inventory differs")
    print("Complete", commit, len(checked), "objects")


def current_routes(cf, sid):
    stack, = cf.describe_stacks(StackName=sid)["Stacks"]
    return next((p["ParameterValue"] for p in stack["Parameters"] if p["ParameterKey"] == "TermRoutes"), None)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["check", "upload", "select"])
    parser.add_argument("commit")
    parser.add_argument("--domain", required=True)
    parser.add_argument("--stack", default="TranslateClone")
    parser.add_argument("--account")
    parser.add_argument("--expected")
    parser.add_argument("--workers", type=int, default=12, choices=range(1, 33))
    args = parser.parse_args(argv)
    require(re.fullmatch("[0-9a-f]{40}", args.commit), "Use a full commit ID")
    if args.action == "check":
        print(len(files(args.commit, args.domain)), "files")
        return
    session = boto3.Session(region_name="us-east-1")
    require(args.account and session.client("sts").get_caller_identity()["Account"] == args.account,
            "Confirm the destination account")
    cf = session.client("cloudformation")

    def current():
        stack, = cf.describe_stacks(StackName=args.stack)["Stacks"]
        require(stack["StackStatus"] in ("CREATE_COMPLETE", "UPDATE_COMPLETE", "UPDATE_ROLLBACK_COMPLETE"),
                "Stack is not ready")
        require(stack["Description"] == "Dedicated static dictionary for " +
                (args.stack if args.domain.endswith(".cloudfront.net") else args.domain),
                "Unexpected stack or domain")
        return stack["StackId"], {x["OutputKey"]: x["OutputValue"] for x in stack["Outputs"]}

    sid, outputs = current()
    front = session.client("cloudfront")
    distribution = outputs["DistributionId"]
    config = front.get_distribution(Id=distribution)["Distribution"]
    cdn = config["DistributionConfig"]
    origin, = [o for o in cdn["Origins"]["Items"] if o["Id"] == "Dictionary"]
    require(cdn["DefaultCacheBehavior"]["TargetOriginId"] == "Dictionary", "Check default origin")
    if len(cdn["Origins"]["Items"]) > 1:
        extra, = [o for o in cdn["Origins"]["Items"] if o["Id"] != "Dictionary"]
        route, = cdn["CacheBehaviors"]["Items"]
        require(extra["Id"] == route["TargetOriginId"] == "Intake" and
                route["PathPattern"] == "/api/corrections" and extra["OriginAccessControlId"]
                and re.fullmatch(r"[a-z0-9]+\.lambda-url\.us-east-1\.on\.aws", extra["DomainName"])
                and extra["CustomOriginConfig"]["OriginProtocolPolicy"] == "https-only", "Check feedback path")
    bucket = outputs["Bucket"]
    require(config["Status"] == "Deployed" and
            origin["DomainName"] == bucket + ".s3.us-east-1.amazonaws.com" and
            args.domain in [config["DomainName"], *config["DistributionConfig"]["Aliases"].get("Items", [])],
            "Check the distribution origin, domain and deployment status")
    s3 = session.client("s3", config=Config(max_pool_connections=36, retries={"mode": "standard"}))
    if args.action == "upload":
        require(outputs["ReleaseId"] != args.commit, "Already live")
        paths = files(args.commit, args.domain)
        assets = f"assets/{args.commit}/"
        if read(paths[assets+"index.json"]).get("reader")==1:
            previous = outputs["ReleaseId"]
            routes = current_routes(cf, sid)
            require(routes is not None, "Install the incremental selector first")
            etags = {m[1]: hashlib.md5(path.read_bytes(), usedforsecurity=False).hexdigest()
                     for key, path in paths.items()
                     if (m := TERM.fullmatch(key.removeprefix(f"releases/{args.commit}/")))}
            value = plan(s3, bucket, args.commit, previous, routes, paths, etags)
            if value == "none":
                value = args.commit
            receipt = ROOT / "dist" / (args.commit + ".json")
            require(not linked(receipt), "Unexpected receipt link")
            receipt.write_bytes(json.dumps(dict(routes=value, terms=etags), sort_keys=True).encode())
            paths[assets+"routes.json"] = receipt
        upload(s3, bucket, args.commit, paths, args.workers)
        return
    require(outputs["ReleaseId"] == args.expected and args.expected != args.commit,
            "Check the current release")
    assets = f"assets/{args.commit}/"
    release = f"releases/{args.commit}/"
    response = s3.get_object(Bucket=bucket, Key=assets + "index.json")
    payload = response["Body"].read()
    index = json.loads(gzip.decompress(payload) if response.get("ContentEncoding") == "gzip" else payload)
    require(index["commit"] == args.commit, "Wrong asset release")
    expected = {k if k.startswith(assets) else release + k for k in names(index, assets)}
    parameters = [{"ParameterKey":"ReleaseId","ParameterValue":args.commit}]
    routes = "none"
    sample = release+"term/g00124.html"
    if index.get("reader")==1:
        receipt = json.load(s3.get_object(Bucket=bucket,Key=assets+"routes.json")["Body"])
        expected.add(assets+"routes.json")
        routes = receipt["routes"]
        by_id = decode(routes,args.commit,index["count"])
        known = terms_at(s3,bucket,by_id.values())
        for number, sha in by_id.items():
            target = path_for(number, sha)
            require(known.get(target) == receipt["terms"][number] and target in known,
                    "Term inventory mismatch " + number)
            if sha != args.commit:
                expected.remove(path_for(number,args.commit))
        sample = path_for("00124",by_id["00124"])
    if current_routes(cf,sid) is not None:
        parameters.append({"ParameterKey":"TermRoutes","ParameterValue":routes})
    else:
        require(routes=="none","Missing term selector")
    pages = s3.get_paginator("list_objects_v2")
    present = {obj["Key"] for prefix in (assets, release)
               for page in pages.paginate(Bucket=bucket, Prefix=prefix)
               for obj in page.get("Contents", []) if obj["Size"] > 0}
    require(present == expected, "Verify the complete inventory with the matching release tool")
    for path in (release+"index.html", release+"404.html", sample, release+"version.json"):
        obj = s3.head_object(Bucket=bucket, Key=path)
        require(obj["ContentLength"] and obj["ServerSideEncryption"] == "AES256", "Incomplete release")
    require(current() == (sid, outputs), "Stack changed")
    request = "translate-" + uuid.uuid4().hex
    cf.update_stack(StackName=sid, UsePreviousTemplate=True, ClientRequestToken=request,
                    Parameters=parameters)
    cf.get_waiter("stack_update_complete").wait(StackName=sid)
    require(current()[1]["ReleaseId"] == args.commit and
            (current_routes(cf,sid) or "none")==routes, "Unexpected live release")
    result = front.create_invalidation(DistributionId=distribution, InvalidationBatch={
        "CallerReference": request, "Paths": {"Quantity": 1, "Items": ["/*"]}})
    front.get_waiter("invalidation_completed").wait(
        DistributionId=distribution, Id=result["Invalidation"]["Id"])
    print("Verify https://" + args.domain + "/version.json against", args.commit)


if __name__ == "__main__":
    main()
