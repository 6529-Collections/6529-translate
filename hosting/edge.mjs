// CloudFront Web ACLs and their metrics live in us-east-1.
// No reader input is written to sampled requests.
export function edge(name) {
  const webAcl = name + "-Web";
  const visibility = (MetricName) => ({
    CloudWatchMetricsEnabled: true,
    MetricName,
    SampledRequestsEnabled: false,
  });
  const managed = (Name, Priority) => ({
    Name,
    Priority,
    Statement: { ManagedRuleGroupStatement: { VendorName: "AWS", Name } },
    OverrideAction: { None: {} },
    VisibilityConfig: visibility(Name),
  });
  const alarm = (
    label,
    Namespace,
    MetricName,
    Dimensions,
    Statistic,
    Threshold,
  ) => ({
    Type: "AWS::CloudWatch::Alarm",
    Properties: {
      AlarmName: name + "-" + label,
      Namespace,
      MetricName,
      Dimensions,
      Statistic,
      Threshold,
      ComparisonOperator: "GreaterThanOrEqualToThreshold",
      Period: 300,
      EvaluationPeriods: 2,
      TreatMissingData: "notBreaching",
    },
  });
  return {
    WebAcl: {
      Type: "AWS::WAFv2::WebACL",
      Properties: {
        Name: webAcl,
        Scope: "CLOUDFRONT",
        DefaultAction: { Allow: {} },
        VisibilityConfig: visibility(webAcl),
        Rules: [
          {
            Name: "ReadRate",
            Priority: 0,
            Statement: {
              RateBasedStatement: {
                AggregateKeyType: "IP",
                Limit: 3000,
                EvaluationWindowSec: 300,
              },
            },
            Action: { Block: {} },
            VisibilityConfig: visibility("ReadRate"),
          },
          managed("AWSManagedRulesAmazonIpReputationList", 1),
          managed("AWSManagedRulesKnownBadInputsRuleSet", 2),
          managed("AWSManagedRulesCommonRuleSet", 3),
        ],
      },
    },
    BlockAlarm: alarm(
      "Blocks",
      "AWS/WAFV2",
      "BlockedRequests",
      [
        { Name: "WebACL", Value: webAcl },
        { Name: "Rule", Value: "ALL" },
      ],
      "Sum",
      500,
    ),
    ErrorAlarm: alarm(
      "OriginErrors",
      "AWS/CloudFront",
      "5xxErrorRate",
      [
        { Name: "DistributionId", Value: { Ref: "Distribution" } },
        { Name: "Region", Value: "Global" },
      ],
      "Average",
      5,
    ),
  };
}
