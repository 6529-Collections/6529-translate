import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { synth } from "./stack.mjs";

for (const domain of ["", "example.org"])
  test("Private static stack for " + (domain || "a CloudFront URL"), (t) => {
    const outdir = mkdtempSync(join(tmpdir(), "dictionary-synth-"));
    t.after(() => rmSync(outdir, { recursive: true, force: true }));
    const stack = synth({
      outdir,
      domain,
      logs: domain ? "sample-log-bucket" : "",
    });
    const r = stack.Resources;
    const d = r.Distribution.Properties.DistributionConfig;
    assert.equal(d.Origins.length, 1);
    assert.equal(d.Origins[0].OriginAccessControlId["Fn::GetAtt"][0], "OAC");
    assert.equal(
      r.OAC.Properties.OriginAccessControlConfig.SigningBehavior,
      "always",
    );
    assert.equal(
      d.DefaultCacheBehavior.ViewerProtocolPolicy,
      "redirect-to-https",
    );
    assert.deepEqual(d.DefaultCacheBehavior.AllowedMethods, ["GET", "HEAD"]);
    assert.deepEqual(
      Object.values(r.Content.Properties.PublicAccessBlockConfiguration),
      [true, true, true, true],
    );
    const grants = r.ContentPolicy.Properties.PolicyDocument.Statement.filter(
      (s) => s.Effect === "Allow",
    );
    assert.equal(grants.length, 1);
    assert.equal(grants[0].Principal.Service, "cloudfront.amazonaws.com");
    assert.equal(grants[0].Action, "s3:GetObject");
    assert.match(
      grants[0].Condition.StringEquals["AWS:SourceArn"]["Fn::Sub"],
      /distribution\/\$\{Distribution\}$/,
    );
    assert.equal(r.Content.DeletionPolicy, "RetainExceptOnCreate");
    assert.equal(!!r.Certificate, !!domain);
    if (domain) {
      assert.deepEqual(d.Aliases, [domain]);
      assert.equal(d.Logging.IncludeCookies, false);
    } else {
      assert.equal(d.ViewerCertificate.CloudFrontDefaultCertificate, true);
      assert(!d.Logging);
      assert(!d.Aliases);
    }
    assert.doesNotMatch(
      JSON.stringify(stack),
      /6529\.io|AWS::IAM|AWS::Lambda|AWS::EC2/,
    );
  });

test("Clean links select the release while existing versioned assets stay available", () => {
  const code = readFileSync(new URL("viewer.js", import.meta.url), "utf8")
    .replace("${ReleaseId}", "build")
    .replace("${TermRoutes}", "none");
  const handler = runInNewContext(code + ";handler");
  for (const [uri, path] of Object.entries({
    "/": "index.html",
    "/review": "review.html",
    "/term/g00124": "term/g00124.html",
    "/search/": "search/index.html",
    "/agents.json": "agents.json",
    "/tasks.json": "tasks.json",
    "/llms.txt": "llms.txt",
    "/llms-full.txt": "llms-full.txt",
  }))
    assert.equal(handler({ request: { uri } }).uri, "/releases/build/" + path);
  for (const uri of ["/assets/previous/app.mjs", "/releases/build/404.html"])
    assert.equal(handler({ request: { uri } }).uri, uri);
});

test("Protection changes only the distribution ACL and adds scoped metrics and alarms", (t) => {
  const outdir = mkdtempSync(join(tmpdir(), "edge-"));
  t.after(() => rmSync(outdir, { recursive: true, force: true }));
  const baseline = synth({ outdir }).Resources;
  assert(!baseline.WebAcl);
  const { WebAcl, BlockAlarm, ErrorAlarm, ...resources } = synth({
    outdir,
    protection: "enabled",
  }).Resources;
  assert.deepEqual(
    resources.Distribution.Properties.DistributionConfig.WebACLId,
    { "Fn::GetAtt": ["WebAcl", "Arn"] },
  );
  delete resources.Distribution.Properties.DistributionConfig.WebACLId;
  assert.deepEqual(resources, baseline);
  assert.equal(WebAcl.Properties.Scope, "CLOUDFRONT");
  assert.equal(
    WebAcl.Properties.VisibilityConfig.SampledRequestsEnabled,
    false,
  );
  const [rate, ...managed] = WebAcl.Properties.Rules;
  assert.equal(rate.Statement.RateBasedStatement.AggregateKeyType, "IP");
  assert.deepEqual(rate.Action, { Block: {} });
  assert.equal(managed.length, 3);
  for (const rule of managed) {
    assert.equal(rule.Statement.ManagedRuleGroupStatement.VendorName, "AWS");
    assert.equal(rule.VisibilityConfig.SampledRequestsEnabled, false);
    assert.deepEqual(rule.OverrideAction, { None: {} });
  }
  assert.equal(BlockAlarm.Properties.MetricName, "BlockedRequests");
  assert.equal(ErrorAlarm.Properties.MetricName, "5xxErrorRate");
  assert.throws(
    () => synth({ outdir, protection: "invalid" }),
    /EDGE_PROTECTION/,
  );
});

test("The edge selects only the exact changed term IDs", () => {
  const base = "1".repeat(40),
    update = "2".repeat(40),
    current = "3".repeat(40);
  const code = readFileSync(new URL("viewer.js", import.meta.url), "utf8")
    .replace("${ReleaseId}", current)
    .replace(
      "${TermRoutes}",
      base + ";" + update + ":00001,00013;" + current + ":00002",
    );
  const handler = runInNewContext(code + ";handler");
  for (const [path, sha] of [
    ["term/g00001", update],
    ["term/g00013", update],
    ["term/g00002", current],
    ["term/g00003", base],
    ["term/g00010", base],
    ["term/g00130", base],
    ["index", current],
  ]) {
    assert.equal(
      handler({ request: { uri: "/" + path } }).uri,
      "/releases/" + sha + "/" + path + ".html",
    );
  }
});
