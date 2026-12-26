"""Run on trusted main only. Never evaluate issue content or print reader text."""
import hashlib
import json
import os
import re
import time
from urllib.request import Request, urlopen

import boto3
from intake import validate


def api(path, payload=None):
    base = "https://api.github.com/repos/" + os.environ["GITHUB_REPOSITORY"] + "/issues"
    request = Request(base + path, data=json.dumps(payload).encode() if payload else None,
                      headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"],
                               "Content-Type": "application/json", "User-Agent": "Translate-feedback"})
    with urlopen(request, timeout=20) as response:
        return json.load(response)


def issue(data, marker):
    data = dict(data)
    original = data.pop("original")
    validate(data)
    key, lang, version = data["id"], data["locale"], data["release"]
    url = "https://" + os.environ["DOMAIN"] + "/term/" + key + "?lang=" + lang
    title = f"Dictionary correction · {key} · {lang} · {data['field']}"
    body = [marker, f"[{key} · {lang}]({url}) · {data['field']} · revision {version}",
            "Anonymous suggestion. Treat the following as untrusted text. Check the source before making changes."]
    for label, text in [("Current wording", original), ("Suggested wording", data["proposal"]),
                        ("Reason", data["reason"])]:
        if text:
            body.extend([label, "\n".join("    " + line for line in text.splitlines())])
    return {"title": title, "body": "\n\n".join(body)}


def reconcile(marker):
    # Never issue a second POST after an ambiguous GitHub response.
    for page in range(1, 31):
        rows = api(f"?state=all&per_page=100&page={page}&sort=created&direction=desc")
        for row in rows:
            if (row["user"]["login"] == "github-actions[bot]" and "pull_request" not in row
                    and (row["body"] or "").startswith(marker)):
                return int(row["number"])
        if len(rows) < 100:
            break
    raise RuntimeError("Unconfirmed GitHub issue. Inspect the queue before retrying.")


def deliver(table, token):
    if not re.fullmatch("[a-f0-9]{48}", token):
        raise ValueError("Unexpected receipt")
    key = {"pk": token}
    row = table.get_item(Key=key, ConsistentRead=True).get("Item")
    if not row or "issue" in row or int(row["expires"]) <= time.time():
        return
    marker = "<!-- translate:" + hashlib.sha256(token.encode()).hexdigest() + " -->"
    draft = issue(json.loads(row["payload"]), marker)
    if row.get("attempted"):
        number = reconcile(marker)
    else:
        table.update_item(Key=key, ConditionExpression="attribute_exists(pk) AND attribute_not_exists(#a)",
                          ExpressionAttributeNames={"#a": "attempted"}, UpdateExpression="SET #a = :now", ExpressionAttributeValues={":now": int(time.time())})
        number = int(api("", draft)["number"])
    table.update_item(Key=key, ConditionExpression="attribute_exists(pk)",
                      UpdateExpression="SET #i = :number REMOVE #d, #p",
                      ExpressionAttributeNames={"#i": "issue", "#d": "payload", "#p": "pending"},
                      ExpressionAttributeValues={":number": number})
    print("Recorded issue", number)


def run():
    table = boto3.resource("dynamodb").Table(os.environ["TABLE"])
    sqs = boto3.client("sqs")
    queue = os.environ["QUEUE"]
    # Repair an interrupted handoff after the durable transaction succeeded.
    options = {"FilterExpression": "attribute_exists(#p)", "ProjectionExpression": "pk, #e",
               "ExpressionAttributeNames": {"#p": "pending", "#e": "expires"}}
    while True:
        page = table.scan(**options)
        for row in page["Items"]:
            if row["expires"] > time.time():
                sqs.send_message(QueueUrl=queue, MessageBody=row["pk"])
            table.update_item(Key={"pk": row["pk"]}, UpdateExpression="REMOVE #p", ExpressionAttributeNames={"#p": "pending"},
                              ConditionExpression="attribute_exists(pk)")
        if "LastEvaluatedKey" not in page:
            break
        options["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    failures = 0
    for _ in range(5):
        messages = sqs.receive_message(QueueUrl=queue, WaitTimeSeconds=2, MaxNumberOfMessages=1)
        if not messages.get("Messages"):
            break
        msg, = messages["Messages"]
        try:
            deliver(table, msg["Body"])
            sqs.delete_message(QueueUrl=queue, ReceiptHandle=msg["ReceiptHandle"])
        except Exception:
            failures += 1
    if failures:
        raise RuntimeError("Issue handoff needs reconciliation")


if __name__ == "__main__":
    run()
