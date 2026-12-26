"""Called only on main after the full build job has completed."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path
import urllib.request

import boto3
from botocore.config import Config
from release import require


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
    def live():
        info, = boto3.client("cloudformation").describe_stacks(StackName=stack)["Stacks"]
        require(info["StackStatus"] in ("UPDATE_COMPLETE", "CREATE_COMPLETE", "UPDATE_ROLLBACK_COMPLETE"),
                "Inspect the stack before proceeding")
        return next(o["OutputValue"] for o in info["Outputs"] if o["OutputKey"] == "ReleaseId")

    previous = live()
    require(re.fullmatch("[0-9a-f]{40}", previous), "First deployment must be manual")
    if sha != previous:
        subprocess.run([sys.executable, "-B", "hosting/release.py", "upload", sha,
                        "--domain", domain, "--stack", stack, "--account", account, "--workers", "24"],
                       check=True)
    if head() != sha:
        print("Superseded before promotion")
        return
    print("Promoting", sha, "from", previous, flush=True)
    fn = boto3.client("lambda", config=Config(read_timeout=915, retries={"total_max_attempts": 1}))
    def invoke(target, old):
        reply = fn.invoke(FunctionName=stack + "-Promote",
                          Payload=json.dumps(dict(commit=target, expected=old)).encode())
        require("FunctionError" not in reply, "Promotion failed. Inspect the dedicated Lambda log.")
        require(json.load(reply["Payload"]) == dict(commit=target, previous=old, verified=True), "Bad receipt")
        with urllib.request.urlopen(f"https://{domain}/version.json", timeout=15) as response:
            require(json.load(response)["commit"] == target, "Check public version")

    deploy(sha, previous, invoke, live)
    Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf8").write(
        f"Verified [production](https://{domain}/version.json) at `{sha}`. Previous release `{previous}`.\n")


if __name__ == "__main__":
    publish()
