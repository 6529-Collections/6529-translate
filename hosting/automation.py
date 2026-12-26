"""Render a separate stack for a verified custom-domain site. No AWS writes."""
import argparse
import json
from pathlib import Path
import re

HERE = Path(__file__).parent
ISSUER = "token.actions.githubusercontent.com"


def resource(kind, **fields):
    return {"Type": "AWS::" + kind, "Properties": fields}


def arn(key):
    return {"Fn::GetAtt": [key, "Arn"]}


def grant(actions, target, **extra):
    return dict(Effect="Allow", Action=actions.split(), Resource=target, **extra)


def policy(statements):
    return dict(Version="2012-10-17", Statement=statements)


def role(trust, grants):
    return resource("IAM::Role", AssumeRolePolicyDocument=policy([trust]), Policies=[
        dict(PolicyName="Translate", PolicyDocument=policy(grants))])


def github_trust(provider, subject):
    return dict(Effect="Allow", Principal={"Federated": provider},
                Action="sts:AssumeRoleWithWebIdentity", Condition={"StringEquals": {
                    ISSUER + ":aud": "sts.amazonaws.com", ISSUER + ":sub": subject}})


def worker(trust_grants, log):
    trust = dict(Effect="Allow", Principal={"Service": "lambda.amazonaws.com"}, Action="sts:AssumeRole")
    return role(trust, [*trust_grants, grant("logs:CreateLogStream logs:PutLogEvents", arn(log))])


def template(site, account, subject, create_provider=False):
    assert re.fullmatch(r"repo:[\w.-]+(?:@\d+)?/[\w.-]+(?:@\d+)?", subject)
    assert re.fullmatch(r"\d{12}", account)
    name = site["StackName"]
    assert re.fullmatch("[A-Za-z][A-Za-z0-9-]{0,47}", name)
    assert site["StackId"].startswith(f"arn:aws:cloudformation:us-east-1:{account}:stack/{name}/")
    out = {o["OutputKey"]: o["OutputValue"] for o in site["Outputs"]}
    domain = site["Description"].removeprefix("Dedicated static dictionary for ")
    assert re.fullmatch("[a-z0-9.-]+", domain) and "." in domain
    provider = f"arn:aws:iam::{account}:oidc-provider/{ISSUER}"
    r = {}
    if create_provider:
        r["Github"] = resource("IAM::OIDCProvider", Url="https://" + ISSUER, ClientIdList=["sts.amazonaws.com"])
        r["Github"].update(DeletionPolicy="Retain", UpdateReplacePolicy="Retain")
        provider = {"Ref": "Github"}
    distribution = f"arn:aws:cloudfront::{account}:distribution/{out['DistributionId']}"
    bucket = "arn:aws:s3:::" + out["Bucket"]
    objects = [bucket + "/" + p + "/*" for p in ["assets", "releases"]]
    reads = [grant("cloudformation:DescribeStacks", site["StackId"]),
             grant("cloudfront:GetDistribution", distribution),
             grant("s3:ListBucket", bucket, Condition={"StringLike": {"s3:prefix": ["assets/*", "releases/*"]}})]
    r["PromoteLog"] = resource("Logs::LogGroup", LogGroupName="/aws/lambda/" + name + "-Promote",
                               RetentionInDays=30)
    r["PromoteRole"] = worker([*reads, grant("s3:GetObject", objects),
        grant("cloudformation:UpdateStack", site["StackId"]),
        # CloudFront does not support resource ARNs for these two read-only actions.
        grant("cloudfront:GetOriginAccessControl cloudfront:GetResponseHeadersPolicy", "*"),
        grant("wafv2:GetWebACL wafv2:ListTagsForResource", f"arn:aws:wafv2:us-east-1:{account}:global/webacl/{name}-Web/*"),
        grant("cloudfront:GetDistributionConfig cloudfront:UpdateDistribution cloudfront:CreateInvalidation "
              "cloudfront:GetInvalidation cloudfront:ListTagsForResource", distribution),
        grant("cloudfront:DescribeFunction cloudfront:GetFunction cloudfront:UpdateFunction "
              "cloudfront:PublishFunction cloudfront:ListTagsForResource", out["Selector"])], "PromoteLog")
    marker = "from release import boto3, json, main, re, require"
    source = (HERE / "promote.py").read_text("utf8")
    if source.count(marker) != 1:
        raise ValueError("Check the release module import before packaging")
    source = source.replace(marker, (HERE / "release.py").read_text("utf8"))
    r["Promote"] = resource("Lambda::Function", FunctionName=name + "-Promote", Runtime="python3.12",
        Handler="index.handler", Role=arn("PromoteRole"), MemorySize=512, Timeout=900,
        ReservedConcurrentExecutions=1, Environment={"Variables": {
            "ACCOUNT": account, "DOMAIN": domain, "SITE_STACK": name}}, Code={"ZipFile": source})
    r["Publisher"] = role(github_trust(provider, subject + ":environment:translate-production"), [*reads,
        grant("s3:PutObject", objects, Condition={"Null": {"s3:if-none-match": "false"},
            "StringEquals": {"s3:x-amz-server-side-encryption": "AES256"}}),
        grant("lambda:InvokeFunction", arn("Promote"))])
    return dict(Resources=r, Outputs={"Role": {"Value": arn("Publisher")}})


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("site", type=Path, help="AWS describe-stacks JSON for the site")
    parser.add_argument("account")
    parser.add_argument("subject", help="Repository sub_claim_prefix without branch")
    parser.add_argument("--create-provider", action="store_true")
    args = parser.parse_args()
    site, = json.loads(args.site.read_text("utf8"))["Stacks"]
    print(json.dumps(template(site, args.account, args.subject, args.create_provider)))
