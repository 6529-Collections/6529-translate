# Run a copy of 6529 Translate

The dictionary is a static website. You can run it locally with Git and
Node.js 22. The build reads the glossary in this repository. Search and
language comparisons run in the reader's browser. You do not need a wallet,
an AI subscription, an AWS account or access to the 6529 application.

## Try it locally

```sh
git clone https://github.com/6529-Collections/6529-translate.git
cd 6529-translate
node tools/dictionary.mjs --sample
node hosting/preview.mjs
```

Open the loopback URL the last command prints. Try `/term/g00124?lang=ja-JP&compare=ar`.
Stop the preview with Ctrl+C. The sample contains only a few batches.
It cannot be published with the release tool.

For the whole dictionary, start with a clean checkout. Run the following
commands in a POSIX shell from the repository root.

```sh
SHA=$(git rev-parse HEAD)
node tools/dictionary.mjs
node hosting/preview.mjs "$SHA"
```

Each full build needs a fresh output directory. Use another clean checkout
if you need to build the same commit for a different domain.

## How the public site works

The 6529 deployment has a dedicated CloudFormation stack in the organization's
static sites account, separate from the main application account. The parent
domain's DNS administrator points the hostname at CloudFront. The stack
uses the static sites account's access log bucket.

```text
Reader → CloudFront → signed GET or HEAD → private S3 bucket
              ├── /assets/<commit>/…       immutable files
              └── /releases/<commit>/…     pages for the selected release
```

The base site serves files from a private bucket. CloudFront redirects HTTP
to HTTPS and sends neither cookies nor query strings to S3. The site policy
limits scripts, styles, fonts and network requests to the same origin.

The public deployment adds two dedicated stacks. One publishes verified
updates from GitHub. The other receives corrections at a separate origin
on the same domain. Readers can suggest a public GitHub issue without an
account. A queue stores each suggestion until the forwarding job processes it.
Both stacks run independently of the main 6529 application.

The [publication history](https://translate.6529.io/updates) lists successful
releases, newest first. Each update links to its changes. The footer shows
when the current release passed its public checks.

For the full setup, follow the [stack instructions](complete.txt). They
cover [automatic publishing](automation.txt), [reader corrections](feedback.txt)
and [alarm delivery](notifications.txt). The static version below works on its own.

Set `EDGE_PROTECTION=enabled` before synthesis to add an AWS WAF web ACL and
two CloudWatch alarms. AWS charges apply. The rules limit sustained requests
per IP address and use AWS managed lists for IP reputation, known bad inputs
and common web threats. The alarms track blocked requests and CloudFront
server errors. Route them to your own incident channel. Configure GuardDuty
and its S3 protection in the hosting account.

## Deploy an independent copy on AWS

Use an account you control. AWS charges for hosting, transfers, requests and
invalidations. Start with a new stack name in **us-east-1**. The default
configuration uses a CloudFront hostname and does not configure access logs.
It does not need an existing DNS zone, shared bucket, CDK bootstrap stack or
cross-account permissions. Review the regional restrictions in
[resources.json](resources.json) before deploying. Review the branding,
issue destination and contribution links if you run a separate project.

Use AWS CLI v2 and Python 3.12 with boto3. Keep credentials outside the
repository. Your AWS identity needs permission to create the stack and its
S3, CloudFront and optional certificate resources. For releases it needs
stack read and update access, bucket list, object read and write access,
distribution read access and permission to create and check invalidations.
Use a dedicated deployment identity scoped to your own resources.

### 1. Inspect the infrastructure

```sh
npm ci --prefix hosting --ignore-scripts
npm test --prefix hosting
npm run synth --prefix hosting
aws sts get-caller-identity
```

[stack.mjs](stack.mjs) uses the pinned CDK library directly. Review
`hosting/cdk.out/TranslateClone.template.json` before proceeding. Check
that the AWS account is the one you intend to use. Set `ACCOUNT` to its
12-digit ID. The commands below assume the default stack name.

```sh
export AWS_DEFAULT_REGION=us-east-1
ACCOUNT=YOUR_ACCOUNT_ID
STACK=TranslateClone
test "$(aws sts get-caller-identity --query Account --output text)" = "$ACCOUNT" || exit 1
aws cloudformation deploy --stack-name "$STACK" \
  --template-file hosting/cdk.out/TranslateClone.template.json
aws cloudformation update-termination-protection --enable-termination-protection --stack-name "$STACK"
aws cloudformation describe-stacks --stack-name "$STACK" --query 'Stacks[0].[EnableTerminationProtection,Outputs]'
```

Copy the **DistributionDomainName** output into `DOMAIN` below. The
initial release is `preview` with an empty bucket. The site will return
errors until you upload and select a complete release.

For a custom hostname, set `DOMAIN_NAME` before synthesis and use that
hostname as `DOMAIN`. Complete the ACM DNS validation in your own zone
while the stack is being created. After verification, create DNS aliases
to the distribution for IPv4 and IPv6. Use `STACK_NAME` for a different
stack name. Set `ACCESS_LOG_BUCKET` only for a compatible existing S3 and
CloudFront legacy log destination with the required delivery permissions.
The stack never changes its grants. Keep generated templates private.

### 2. Build and upload

Start in a clean checkout with no previous full build of this commit.
Use Python 3.12 in a virtual environment outside the checkout.

```sh
DOMAIN=YOUR_DISTRIBUTION.cloudfront.net
SHA=$(git rev-parse HEAD)
python -m pip install boto3==1.43.31
node --test
node tools/catalog.mjs
DICTIONARY_ORIGIN="https://$DOMAIN" node tools/dictionary.mjs
python hosting/release.py check "$SHA" --domain "$DOMAIN"
python hosting/release.py upload "$SHA" --domain "$DOMAIN" --stack "$STACK" --account "$ACCOUNT"
```

The tool checks the expected paths and commit, verifies each upload and
compares the remote inventory. CloudFront handles compression for clients
that accept it. The tool refuses conflicting
objects. An interrupted upload can resume from the same build. Never upload
a checkout or a local environment file.

### 3. Select and verify

Keep one operator in charge at a time. On later deployments replace
`preview` with the actual **ReleaseId** from the stack outputs.

```sh
python hosting/release.py select "$SHA" --domain "$DOMAIN" --stack "$STACK" \
  --account "$ACCOUNT" --expected preview
curl -fsS --compressed "https://$DOMAIN/version.json"
curl -fsS --compressed "https://$DOMAIN/agents.json"
```

Compare the commit with `$SHA`. Open the home page, a term, a comparison
and the contribution guide. Check that an unknown path returns HTTP 404.
The selector switches the release and the term page map together. It then
clears the distribution cache. Unchanged term pages can stay in their original
release.
Keep earlier assets available for people who already have a page open.

If a command times out, inspect the stack status, outputs, invalidation
and served version before doing anything else. To roll back, select the
previous verified commit using its matching release tool. Set
`--expected` to the current release. Never roll back to an empty preview.

When retiring a clone, remove custom DNS records first. Check your account,
stack and domain before disabling termination protection. Delete only your own
stack and check for retained resources. The content bucket is retained
after stack deletion and can still incur storage charges.
