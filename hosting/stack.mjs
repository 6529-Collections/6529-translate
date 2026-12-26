import { edge } from "./edge.mjs";
import {
  App,
  Stack,
  CfnResource,
  CfnParameter,
  CfnOutput,
  BootstraplessSynthesizer,
  Token,
} from "aws-cdk-lib";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
export function synth({
  name = "TranslateClone",
  domain = "",
  logs = "",
  protection = "disabled",
  outdir = "cdk.out",
} = {}) {
  if (!/^[a-zA-Z][a-zA-Z0-9-]{0,48}$/.test(name))
    throw Error("Choose a short stack name");
  if (
    domain &&
    (!/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/.test(domain) ||
      domain.length > 253)
  )
    throw Error("Use a DNS name without a protocol or path");
  if (logs && !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(logs))
    throw Error("Use a compatible log bucket name");
  const app = new App({
    outdir,
    autoSynth: false,
    analyticsReporting: false,
    treeMetadata: false,
  });
  const label = domain || name;
  const stack = new Stack(app, name, {
    stackName: name,
    description: "Dedicated static dictionary for " + label,
    synthesizer: new BootstraplessSynthesizer(),
  });
  stack.templateOptions.templateFormatVersion = "2010-09-09";
  new CfnParameter(stack, "ReleaseId", {
    type: "String",
    allowedPattern: "[A-Za-z0-9_-]{1,96}",
    default: "preview",
  });
  new CfnParameter(stack, "TermRoutes", {
    type: "String",
    default: "none",
    maxLength: 3400,
    allowedPattern:
      "none|[a-f0-9]{40}(?:;[a-f0-9]{40}:(?:[0-9]{5},)*[0-9]{5})*",
  });
  // Keep resource names and relationships stable when importing an existing release.
  const resources = JSON.parse(read("resources.json"));
  const distribution = resources.Distribution.Properties.DistributionConfig;
  const viewer = resources.ViewerRequest.Properties;
  viewer.Name = name + "-Selector";
  viewer.FunctionConfig.Comment = label + " release selector and clean URLs";
  viewer.FunctionCode = {
    "Fn::Sub": read("viewer.js").replaceAll("\r\n", "\n"),
  };
  const headers = resources.Headers.Properties.ResponseHeadersPolicyConfig;
  headers.Name = name + "-Headers";
  headers.Comment = label + " site policy";
  resources.OAC.Properties.OriginAccessControlConfig.Name = name + "-S3";
  distribution.Comment = label;
  if (!["enabled", "disabled"].includes(protection))
    throw Error("Use enabled or disabled for EDGE_PROTECTION");
  if (protection === "enabled") {
    Object.assign(resources, edge(name));
    distribution.WebACLId = { "Fn::GetAtt": ["WebAcl", "Arn"] };
  }
  if (domain) {
    resources.Certificate.Properties.DomainName = domain;
    distribution.Aliases = [domain];
  } else {
    delete resources.Certificate;
    delete distribution.Aliases;
    distribution.ViewerCertificate = { CloudFrontDefaultCertificate: true };
  }
  if (logs) {
    resources.Content.Properties.LoggingConfiguration = {
      DestinationBucketName: logs,
      LogFilePrefix: "s3/" + label + "/",
    };
    distribution.Logging = {
      Bucket: logs + ".s3.amazonaws.com",
      Prefix: "cloudfront/" + label + "/",
      IncludeCookies: false,
    };
  }
  for (const [id, { Type, Properties, ...policies }] of Object.entries(
    resources,
  )) {
    const item = new CfnResource(stack, id, {
      type: Type,
      properties: Properties,
    });
    item.overrideLogicalId(id);
    for (const [key, value] of Object.entries(policies))
      item.addOverride(key, value);
  }
  for (const [id, { Value }] of Object.entries(
    JSON.parse(read("outputs.json")),
  )) {
    const output = new CfnOutput(stack, "Output" + id, {
      value: Token.asString(Value),
    });
    output.overrideLogicalId(id);
  }
  return app.synth().getStackArtifact(stack.artifactId).template;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const {
    STACK_NAME: name,
    DOMAIN_NAME: domain,
    ACCESS_LOG_BUCKET: logs,
    EDGE_PROTECTION: protection,
  } = process.env;
  synth({ name, domain, logs, protection });
}
