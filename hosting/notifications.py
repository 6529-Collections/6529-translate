"""Add notifications to a copy of the site template with feedback attached."""
import copy
import re


def alarms(template, name, topic, queues):
    if not re.fullmatch(r"arn:aws:sns:us-east-1:[0-9]{12}:[a-zA-Z0-9_-]+", topic):
        raise ValueError("Expected a standard notification topic in us-east-1")
    result = copy.deepcopy(template)
    resources = result["Resources"]
    for label, service, dimension, value, metric, threshold in [
        ("IntakeErrors", "Lambda", "FunctionName", name + "-Intake", "Errors", 1),
        ("PublisherErrors", "Lambda", "FunctionName", name + "-Promote", "Errors", 1),
        ("FeedbackDelay", "SQS", "QueueName", queues["Inbox"], "ApproximateAgeOfOldestMessage", 3600),
        ("DeadLetters", "SQS", "QueueName", queues["Dead"], "ApproximateNumberOfMessagesVisible", 1),
    ]:
        key = label + "Alarm"
        if key in resources:
            raise ValueError("Alarm already exists")
        resources[key] = {"Type": "AWS::CloudWatch::Alarm", "Properties": dict(
            AlarmName=name + "-" + label, Namespace="AWS/" + service, MetricName=metric,
            Dimensions=[dict(Name=dimension, Value=value)],
            Statistic="Maximum" if service == "SQS" else "Sum", Period=300,
            EvaluationPeriods=1, TreatMissingData="notBreaching", Threshold=threshold,
            ComparisonOperator="GreaterThanOrEqualToThreshold")}
    for key, item in resources.items():
        if item["Type"] != "AWS::CloudWatch::Alarm":
            continue
        alarm = item["Properties"]
        if not alarm["AlarmName"].startswith(name + "-"):
            raise ValueError("Unrelated alarm")
        for state in ["AlarmActions", "OKActions"]:
            actions = alarm.setdefault(state, [])
            if topic not in actions:
                actions.append(topic)
    return result
