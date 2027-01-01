"""Called only on main after the full build job has completed."""
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
import urllib.request

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from release import require
import history


def head():
    command = ["gh", "api", "repos/" + os.environ["GITHUB_REPOSITORY"] + "/git/ref/heads/main",
               "--jq", ".object.sha"]
    return subprocess.check_output(command, text=True).strip()


def deploy(target, old, invoke, active):
    try:
        invoke(target, old)
    except Exception:
        print("Could not verify", target, flush=True)
        if old != target and active() == target:
            print("Restoring", old, flush=True)
            invoke(old, target)
        raise


def publish():
    sha = os.environ["GITHUB_SHA"]
    require(os.environ["GITHUB_REF"] == "refs/heads/main" and re.fullmatch("[0-9a-f]{40}", sha),
            "Expected protected branch")
    if head() != sha:
        print("Superseded before upload")
        return
    stack, domain = os.environ["SITE_STACK"], os.environ["DOMAIN"]
    account = os.environ["ACCOUNT"]
    def outputs():
        info, = boto3.client("cloudformation").describe_stacks(StackName=stack)["Stacks"]
        require(info["StackStatus"] in ("UPDATE_COMPLETE", "CREATE_COMPLETE", "UPDATE_ROLLBACK_COMPLETE"),
                "Inspect the stack before proceeding")
        return {o["OutputKey"]: o["OutputValue"] for o in info["Outputs"]}

    def live():
        return outputs()["ReleaseId"]

    previous = live()
    require(re.fullmatch("[0-9a-f]{40}", previous), "First deployment must be manual")
    publication = None
    if sha != previous:
        publication = history.prepare(domain, previous, sha, boto3.client("s3"), outputs()["Bucket"])
        subprocess.run([sys.executable, "-B", "hosting/release.py", "upload", sha,
                        "--domain", domain, "--stack", stack, "--account", account, "--workers", "24"],
                       check=True)
    if head() != sha:
        print("Superseded before promotion")
        return
    if publication:
        current = outputs()
        require(current["ReleaseId"] == previous, "Release changed before promotion")
        history.remember(boto3.client("s3"), current["Bucket"], *publication)
    print("Promoting", sha, "from", previous, flush=True)
    fn = boto3.client("lambda", config=Config(read_timeout=915, retries={"total_max_attempts": 1}))
    def invoke(target, old):
        reply = fn.invoke(FunctionName=stack + "-Promote",
                          Payload=json.dumps(dict(commit=target, expected=old)).encode())
        require("FunctionError" not in reply, "Promotion failed. Inspect the dedicated Lambda log.")
        require(json.load(reply["Payload"]) == dict(commit=target, previous=old, verified=True), "Bad receipt")
        with urllib.request.urlopen(f"https://{domain}/version.json", timeout=15) as response:
            require(json.load(response)["commit"] == target, "Check public version")

    receipt_status = "ok"
    recovered_from = None

    def publish_and_record(target, old):
        nonlocal receipt_status, recovered_from
        invoke(target, old)
        if publication and target == sha:
            current = outputs()
            require(current["ReleaseId"] == sha, "Release changed before recording publication")
            history.record(boto3.client("s3"), current["Bucket"], *publication)
        elif target == sha and old == sha:
            receipt_status = history.check_receipt(domain, sha)
            if receipt_status in ("missing", "unavailable"):
                try:
                    s3 = boto3.client("s3")
                    bucket = outputs()["Bucket"]
                    page = history.retry_page(domain, sha, s3, bucket)
                    if page:
                        current = outputs()
                        latest = head()
                except (BotoCoreError, ClientError, OSError, subprocess.CalledProcessError,
                        ValueError, KeyError, IndexError, TypeError) as error:
                    print(f"::warning::Cannot reconstruct publication ({type(error).__name__}).", flush=True)
                    page = None
                if page:
                    require(current["ReleaseId"] == sha and current["Bucket"] == bucket and latest == sha,
                            "Release changed before receipt recovery")
                    try:
                        history.record(s3, bucket, *page)
                        recovered_from = page[0]["previous"]
                        # CloudFront may still have a cached negative response.
                        for delay in (1, 3, 8):
                            time.sleep(delay)
                            receipt_status = history.check_receipt(domain, sha, expected=page[0])
                            if receipt_status == "ok":
                                break
                    except (BotoCoreError, ClientError, OSError) as error:
                        print(f"::warning::Cannot confirm receipt write ({type(error).__name__}).", flush=True)
            if receipt_status == "missing":
                print(
                    f"::warning::Publication receipt assets/publications/{sha}.json is missing (HTTP 404). "
                    "Readers on /updates will see an error until a receipt is written or a new release publishes.",
                    flush=True,
                )
            elif receipt_status == "unavailable":
                print(
                    f"::warning::Publication receipt assets/publications/{sha}.json is unavailable (HTTP 403). "
                    "Check bucket permissions or whether the receipt object exists; readers on /updates will see an error.",
                    flush=True,
                )

    deploy(sha, previous, publish_and_record, live)
    summary = f"Verified [production](https://{domain}/version.json) at `{sha}`. Previous release `{previous}`.\n"
    if recovered_from:
        summary = (f"Verified [production](https://{domain}/version.json) at `{sha}`. "
                   f"Retried receipt creation from `{recovered_from}` using the retry verification time.\n")
    if receipt_status == "missing":
        summary += (
            f"\nWarning: publication receipt `assets/publications/{sha}.json` is missing (HTTP 404) for this "
            "history-enabled release. Readers on `/updates` will see an error until a receipt is "
            "written or a new release publishes.\n"
        )
    elif receipt_status == "unavailable":
        summary += (
            f"\nWarning: publication receipt `assets/publications/{sha}.json` is unavailable (HTTP 403) for this "
            "history-enabled release. Check bucket permissions or whether the receipt object exists; "
            "readers on `/updates` will see an error.\n"
        )
    with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf8") as handle:
        handle.write(summary)


if __name__ == "__main__":
    publish()
