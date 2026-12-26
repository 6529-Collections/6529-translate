"""Trusted Lambda entry point, packaged together with release.py by automation.py."""
from release import boto3, json, main, re, require
import os
import time
import urllib.request


def public(domain, commit):
    for path in ("version.json", "agents.json", "protocol/conflux", "docs", "license",
                 "term/g00124", f"assets/{commit}/manual/ar.json"):
        with urllib.request.urlopen(f"https://{domain}/{path}", timeout=7) as response:
            require(response.status == 200 and response.url == f"https://{domain}/{path}", "Unexpected route")
            body = response.read(2_000_000)
        if path.endswith(".json"):
            data = json.loads(body)
            if path.startswith("assets/"):
                require(data["missing"] == 0 and data["html"], "Incomplete guide")
            else:
                require(data["commit"] == commit, "Served a different release")
        else:
            if path.startswith("term/") and b'name="release" content="reader"' in body:
                require(b'src="/reader/app.mjs"' in body, "Missing active reader")
                with urllib.request.urlopen(f"https://{domain}/reader/app.mjs",timeout=7) as script:
                    require(script.read(300)==f'import "/assets/{commit}/app.mjs";'.encode(), "Stale reader")
            else:
                require(f'name="release" content="{commit}"'.encode() in body, "Stale HTML")


def verify_public(domain, commit):
    for attempt in range(3):
        try:
            public(domain, commit)
            return
        except Exception:
            if attempt == 2:
                raise
            time.sleep(8)


def switch(target, previous):
    main(["select", target, "--expected", previous, "--stack", os.environ["SITE_STACK"],
          "--account", os.environ["ACCOUNT"], "--domain", os.environ["DOMAIN"]])


def active():
    data = boto3.client("cloudformation").describe_stacks(StackName=os.environ["SITE_STACK"])
    stack, = data["Stacks"]
    require(stack["StackStatus"] in ("UPDATE_COMPLETE", "CREATE_COMPLETE", "UPDATE_ROLLBACK_COMPLETE"),
            "Inspect the deployment before continuing")
    return next(o["OutputValue"] for o in stack["Outputs"] if o["OutputKey"] == "ReleaseId")


def handler(event, context):
    target, previous = event["commit"], event["expected"]
    require(all(re.fullmatch("[a-f0-9]{40}", c) for c in (target, previous)), "Bad release ID")
    domain = os.environ["DOMAIN"]
    require(active() == previous, "Release changed")
    if target != previous:
        switch(target, previous)
    verify_public(domain, target)
    return {"commit": target, "previous": previous, "verified": True}
