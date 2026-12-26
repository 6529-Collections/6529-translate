"""Render the full Translate deployment from the plain CDK template and stack outputs."""
import argparse
import copy
import json
from pathlib import Path
import re

import automation
import feedback
import notifications


def templates(base, site, account, subject, create_provider=False, intake=None, topic=None, queue_records=None):
    name = site["StackName"]
    if base["Description"] != site["Description"] or "WebAcl" not in base["Resources"]:
        raise ValueError("Use the protected site template for this domain")
    if base["Resources"]["ViewerRequest"]["Properties"]["Name"] != name + "-Selector":
        raise ValueError("Site stack name mismatch")
    if "TermRoutes" not in base["Parameters"]:
        raise ValueError("Missing incremental release selector")
    result = {
        "publishing": automation.template(site, account, subject, create_provider),
        "feedback": feedback.template(site, account, subject),
    }
    if intake is None:
        if topic:
            raise ValueError("Deploy feedback before attaching its alarms")
        return result
    if not intake["StackId"].startswith(f"arn:aws:cloudformation:us-east-1:{account}:stack/{name}-Feedback/"):
        raise ValueError("Feedback stack mismatch")
    outputs = {o["OutputKey"]: o["OutputValue"] for o in intake["Outputs"]}
    full = feedback.attach(copy.deepcopy(base), outputs)
    if topic:
        resources = {item["LogicalResourceId"]: item["PhysicalResourceId"]
                     for item in (queue_records or []) if item["ResourceType"] == "AWS::SQS::Queue"}
        if resources.get("Inbox") != outputs["Inbox"] or "Dead" not in resources:
            raise ValueError("Check the feedback queue records")
        queues = {}
        for key in ["Inbox", "Dead"]:
            queue = resources[key]
            if not re.fullmatch(f"https://sqs.us-east-1.amazonaws.com/{account}/[A-Za-z0-9_-]+", queue):
                raise ValueError("Use the queue URLs from this account")
            queues[key] = queue.rsplit("/", 1)[1]
        full = notifications.alarms(full, name, topic, queues)
    result["site"] = full
    return result


def stack(path):
    record, = json.loads(path.read_text("utf-8-sig"))["Stacks"]
    return record


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("site", type=Path)
    parser.add_argument("account")
    parser.add_argument("subject")
    parser.add_argument("output", type=Path)
    parser.add_argument("--create-provider", action="store_true")
    parser.add_argument("--feedback", type=Path)
    parser.add_argument("--topic")
    parser.add_argument("--queues", type=Path)
    args = parser.parse_args()
    result = templates(json.loads(args.base.read_text("utf-8-sig")), stack(args.site),
                       args.account, args.subject, args.create_provider,
                       stack(args.feedback) if args.feedback else None, args.topic,
                       json.loads(args.queues.read_text("utf-8-sig"))["StackResourceSummaries"]
                       if args.queues else None)
    args.output.mkdir(exist_ok=False, parents=True)
    for key, data in result.items():
        (args.output / (key + ".json")).write_text(json.dumps(data, indent=2) + "\n", "utf8")
