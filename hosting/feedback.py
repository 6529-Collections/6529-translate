"""Optional feedback stack and additions to the existing site template."""
from automation import HERE, ISSUER, arn, github_trust, grant, resource, role, worker
import re


def template(site, account, subject):
    name = site["StackName"]
    assert re.fullmatch(r"repo:[\w.-]+(?:@\d+)?/[\w.-]+(?:@\d+)?", subject)
    assert site["StackId"].startswith(f"arn:aws:cloudformation:us-east-1:{account}:stack/{name}/")
    out = {o["OutputKey"]: o["OutputValue"] for o in site["Outputs"]}
    domain = site["Description"].removeprefix("Dedicated static dictionary for ")
    provider = f"arn:aws:iam::{account}:oidc-provider/{ISSUER}"
    distribution = f"arn:aws:cloudfront::{account}:distribution/{out['DistributionId']}"
    r = {}
    r["Receipts"] = resource("DynamoDB::Table", BillingMode="PAY_PER_REQUEST",
        AttributeDefinitions=[dict(AttributeName="pk", AttributeType="S")],
        KeySchema=[dict(AttributeName="pk", KeyType="HASH")],
        TimeToLiveSpecification=dict(AttributeName="expires", Enabled=True),
        SSESpecification=dict(SSEEnabled=True))
    r["Dead"] = resource("SQS::Queue", SqsManagedSseEnabled=True, MessageRetentionPeriod=1209600)
    r["Inbox"] = resource("SQS::Queue", SqsManagedSseEnabled=True, MessageRetentionPeriod=1209600,
        VisibilityTimeout=600, RedrivePolicy=dict(deadLetterTargetArn=arn("Dead"), maxReceiveCount=5))
    r["Log"] = resource("Logs::LogGroup", LogGroupName="/aws/lambda/" + name + "-Intake", RetentionInDays=14)
    r["IntakeRole"] = worker([
        grant("cloudformation:DescribeStacks", site["StackId"]),
        grant("s3:GetObject", "arn:aws:s3:::" + out["Bucket"] + "/assets/*"),
        grant("dynamodb:GetItem dynamodb:PutItem dynamodb:UpdateItem", arn("Receipts")),
        grant("sqs:SendMessage", arn("Inbox"))], "Log")
    r["Intake"] = resource("Lambda::Function", FunctionName=name + "-Intake", Runtime="python3.12",
        Handler="index.handler", Role=arn("IntakeRole"), MemorySize=256, Timeout=12,
        ReservedConcurrentExecutions=3, Environment={"Variables": {
            "DOMAIN": domain, "BUCKET": out["Bucket"], "SITE_STACK": name,
            "TABLE": {"Ref": "Receipts"}, "QUEUE": {"Ref": "Inbox"}, "ENABLED": {"Ref": "Accept"}}},
        Code={"ZipFile": (HERE / "intake.py").read_text("utf8")})
    r["Origin"] = resource("Lambda::Url", AuthType="AWS_IAM", TargetFunctionArn=arn("Intake"))
    for action, flags in [("InvokeFunctionUrl", {"FunctionUrlAuthType": "AWS_IAM"}),
                          ("InvokeFunction", {"InvokedViaFunctionUrl": True})]:
        r[action] = resource("Lambda::Permission", Action="lambda:" + action, FunctionName=arn("Intake"),
                             Principal="cloudfront.amazonaws.com", SourceArn=distribution, **flags)
    r["Access"] = resource("CloudFront::OriginAccessControl", OriginAccessControlConfig={
        "Name": name + "-Intake", "OriginAccessControlOriginType": "lambda",
        "SigningBehavior": "always", "SigningProtocol": "sigv4"})
    r["Forward"] = resource("CloudFront::OriginRequestPolicy", OriginRequestPolicyConfig={
        "Name": name + "-Intake", "CookiesConfig": {"CookieBehavior": "none"},
        "QueryStringsConfig": {"QueryStringBehavior": "none"},
        "HeadersConfig": {"HeaderBehavior": "allExcept",
                          "Headers": ["Host"]}})
    r["Viewer"] = resource("CloudFront::Function", Name=name+"-Quota", AutoPublish=True,
        FunctionConfig=dict(Comment="Set the per-network quota input", Runtime="cloudfront-js-2.0"),
        FunctionCode="function handler(e){e.request.headers['x-translate-client']={value:e.viewer.ip};return e.request;}")
    r["Broker"] = role(github_trust(provider, subject + ":environment:translate-corrections"), [
        grant("dynamodb:GetItem dynamodb:UpdateItem dynamodb:Scan", arn("Receipts")),
        grant("sqs:ReceiveMessage sqs:SendMessage sqs:DeleteMessage", arn("Inbox"))])
    outputs = {"Endpoint": {"Fn::GetAtt": ["Origin", "FunctionUrl"]}, "Role": arn("Broker"),
               "Viewer": {"Fn::GetAtt": ["Viewer", "FunctionARN"]},
               **{k: {"Ref": k} for k in ("Access", "Forward", "Inbox", "Receipts")}}
    return {"Resources": r, "Outputs": {k: {"Value": v} for k, v in outputs.items()},
            "Parameters": {"Accept": {"Type": "String", "AllowedValues": ["yes", "no"], "Default": "no"}}}


def attach(site_template, settings):
    origin = settings["Endpoint"].removeprefix("https://").rstrip("/")
    assert re.fullmatch(r"[0-9a-z]+\.lambda-url\.us-east-1\.on\.aws", origin)
    resources = site_template["Resources"]
    config = resources["Distribution"]["Properties"]["DistributionConfig"]
    assert len(config["Origins"]) == 1 and not config.get("CacheBehaviors")
    config["Origins"].append(dict(Id="Intake", DomainName=origin, OriginAccessControlId=settings["Access"],
        CustomOriginConfig=dict(OriginProtocolPolicy="https-only", OriginSSLProtocols=["TLSv1.2"])))
    config["CacheBehaviors"] = [dict(PathPattern="/api/corrections", TargetOriginId="Intake",
        AllowedMethods=["GET", "HEAD", "OPTIONS", "PUT", "PATCH", "POST", "DELETE"],
        FunctionAssociations=[dict(EventType="viewer-request", FunctionARN=settings["Viewer"])],
        CachedMethods=["GET", "HEAD"], ViewerProtocolPolicy="https-only",
        CachePolicyId="4135ea2d-6df8-44a3-9df3-4b5a84be39ad", OriginRequestPolicyId=settings["Forward"],
        ResponseHeadersPolicyId=config["DefaultCacheBehavior"]["ResponseHeadersPolicyId"])]
    rules = resources["WebAcl"]["Properties"]["Rules"]
    match = {"ByteMatchStatement": {"FieldToMatch": {"UriPath": {}}, "SearchString": "/api/corrections",
             "PositionalConstraint": "EXACTLY", "TextTransformations": [{"Priority": 0, "Type": "NONE"}]}}
    for label, key, limit in [("FormRate", "IP", 20), ("FormLimit", "CONSTANT", 300)]:
        rules.append(dict(Name=label, Priority=len(rules), Action={"Block": {}},
            Statement={"RateBasedStatement": dict(AggregateKeyType=key, Limit=limit, EvaluationWindowSec=300,
                                                   ScopeDownStatement=match)},
            VisibilityConfig=dict(CloudWatchMetricsEnabled=True, SampledRequestsEnabled=False, MetricName=label)))
    return site_template
