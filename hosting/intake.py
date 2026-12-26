"""Public endpoint. No GitHub access, wallet access or model calls."""
import base64
import hashlib
import ipaddress
import json
import os
import re
import secrets
import time
import unicodedata

import boto3
from botocore.exceptions import ClientError

FIELDS = {"term", "definition", "example", "distinction"}
KEYS = {"id", "locale", "field", "release", "proposal", "reason", "consent"}


def reject(condition):
    if condition:
        raise ValueError("Invalid suggestion")


def wording(value, maximum):
    reject(not isinstance(value, str) or len(value) > maximum)
    check = unicodedata.normalize("NFKC", value)
    reject(any(unicodedata.category(ch) in {"Cs", "Cc", "Cf"} and ch not in "\n\u200c\u200d"
               for ch in check))
    reject(re.search(r"[<>@\x60\\{}]|://|www\.|[\w-]+\.[a-z]{2,}\b|0x[a-f0-9]{12,}"
                     r"|(?:\d[ .()+-]*){9}|[a-z0-9_/-]{40,}|-----BEGIN |javascript:|data:"
                     r"|(?:seed phrase|private key|secret recovery phrase)\s*[:=]", check, re.I))
    return value.strip()


def validate(data):
    reject(not isinstance(data, dict) or set(data) != KEYS or data["consent"] is not True)
    reject(not all(type(v) is str for k, v in data.items() if k != "consent"))
    reject(not re.fullmatch(r"g[0-9]{5}", data["id"]) or data["id"] == "g00000")
    reject(not re.fullmatch("[a-f0-9]{40}", data["release"]) or data["field"] not in FIELDS)
    reject(not re.fullmatch(r"[a-z]{2,3}(-[a-zA-Z0-9]{2,8})*", data["locale"]))
    data["proposal"] = wording(data["proposal"], 1000)
    data["reason"] = wording(data["reason"], 400)
    reject(not data["proposal"])
    return data


def asset(key):
    return json.load(boto3.client("s3").get_object(Bucket=os.environ["BUCKET"], Key=key)["Body"])


def original(data):
    site, = boto3.client("cloudformation").describe_stacks(StackName=os.environ["SITE_STACK"])["Stacks"]
    release = next(o["OutputValue"] for o in site["Outputs"] if o["OutputKey"] == "ReleaseId")
    if release != data["release"]:
        return None
    prefix = "assets/" + release + "/"
    index = asset(prefix + "index.json")
    tag, key = data["locale"], data["id"]
    reject(tag not in index["languages"] or key in index["holds"] or int(key[1:]) > index["count"])
    reject(any(p["id"] == key and tag in p["locales"] for p in index["pending"]))
    size = index["partSize"]
    start = 1 + (int(key[1:]) - 1) // size * size
    record = asset(prefix + f"data/g{start:05d}/{tag}.json")[key]
    result = record.get(data["field"])
    reject(not result or result.strip() == data["proposal"])
    return result


def response(status, **body):
    return {"statusCode": status, "headers": {"content-type": "application/json",
            "cache-control": "no-store", "x-content-type-options": "nosniff"}, "body": json.dumps(body)}


def quota_key(forwarded, now):
    # The viewer-request function overwrites this header on every request.
    addr = ipaddress.ip_address(forwarded)
    subnet = ipaddress.ip_network((addr, 64 if addr.version == 6 else 32), strict=False)
    return "client-" + hashlib.sha256(f"{now // 86400}:{subnet}".encode()).hexdigest()


def submit(data, now, forwarded):
    table = os.environ["TABLE"]
    db = boto3.client("dynamodb")
    if isinstance(data, dict) and set(data) == {"receipt"}:
        token = data["receipt"]
        reject(not isinstance(token, str) or not re.fullmatch("[a-f0-9]{48}", token))
        item = db.get_item(TableName=table, Key={"pk": {"S": token}}, ConsistentRead=True).get("Item")
        if not item or int(item["expires"]["N"]) <= now:
            return response(404)
        return response(200, issue=int(item.get("issue", {}).get("N", "0")))
    data = validate(data)
    if os.environ.get("ENABLED") != "yes":
        return response(503)
    client_key = quota_key(forwarded, now)
    old = original(data)
    if old is None:
        return response(409)
    canonical = json.dumps([data[k] for k in ("id", "locale", "field", "proposal")] + [old])
    digest = "duplicate-" + hashlib.sha256(canonical.encode()).hexdigest()
    token = secrets.token_hex(24)
    ttl = {"N": str(now + 21 * 86400)}
    data["original"] = old
    row = {"pk": {"S": token}, "expires": ttl, "payload": {"S": json.dumps(data)},
           "pending": {"S": "yes"}, "created": {"N": str(now)}}
    dedup = {"pk": {"S": digest}, "receipt": {"S": token}, "expires": ttl}
    try:
        db.transact_write_items(TransactItems=[
            {"Put": dict(TableName=table, Item=item, ConditionExpression="attribute_not_exists(pk) OR #e <= :now",
                         ExpressionAttributeNames={"#e": "expires"}, ExpressionAttributeValues={":now": {"N": str(now)}})}
            for item in (row, dedup)
        ] + [{"Update": dict(TableName=table, Key={"pk": {"S": key}},
               UpdateExpression="SET #expires = :end ADD #total :one",
               ConditionExpression="attribute_not_exists(#total) OR #total < :limit",
               ExpressionAttributeNames={"#total": "total", "#expires": "expires"},
               ExpressionAttributeValues={":one": {"N": "1"}, ":limit": {"N": limit}, ":end": {"N": str(now + 86400)}})}
              for key, limit in [(client_key, "3"), ("day-" + str(now // 86400), "40")]])
    except db.exceptions.TransactionCanceledException:
        match = db.get_item(TableName=table, Key={"pk": dedup["pk"]}, ConsistentRead=True).get("Item")
        if match and int(match["expires"]["N"]) > now:
            return response(202, receipt=match["receipt"]["S"])
        return response(429)
    try:
        boto3.client("sqs").send_message(QueueUrl=os.environ["QUEUE"], MessageBody=token)
        db.update_item(TableName=table, Key={"pk": row["pk"]}, UpdateExpression="REMOVE #p", ExpressionAttributeNames={"#p": "pending"},
                       ConditionExpression="attribute_exists(pk)")
    except ClientError:
        print("Delivery deferred to outbox")
    return response(202, receipt=token)


def handler(event, context):
    try:
        headers = event["headers"]
        if (event["requestContext"]["http"]["method"] != "POST" or
                event["rawPath"] != "/api/corrections" or event.get("rawQueryString") or
                headers.get("origin") != "https://" + os.environ["DOMAIN"] or
                headers.get("content-type") != "application/json"):
            return response(403)
        raw = event.get("body") or ""
        if len(raw) > 12000:
            return response(413)
        if event.get("isBase64Encoded"):
            raw = base64.b64decode(raw, validate=True)
        if len(raw if isinstance(raw, bytes) else raw.encode()) > 8192:
            return response(413)
        if not headers.get("x-translate-client"):
            return response(503)
        return submit(json.loads(raw), int(time.time()), headers["x-translate-client"])
    except (ValueError, RecursionError):
        return response(400)
    except Exception:
        print("Internal submission failure")
        return response(503)
