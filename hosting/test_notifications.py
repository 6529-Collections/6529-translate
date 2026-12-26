import unittest
from notifications import alarms


class Notifications(unittest.TestCase):
    def test_append_without_changing_original(self):
        topic = "arn:aws:sns:us-east-1:123456789012:Alerts"
        queues = {"Inbox": "test", "Dead": "dead"}
        source = {"Resources": {"Block": {"Type": "AWS::CloudWatch::Alarm", "Properties": {
            "AlarmName": "Demo-Blocks", "AlarmActions": ["first"]}}}}
        output = alarms(source, "Demo", topic, queues)["Resources"]
        self.assertEqual(len(output), 5)
        self.assertEqual(output["Block"]["Properties"]["AlarmActions"], ["first", topic])
        for alarm in output.values():
            self.assertIn(topic, alarm["Properties"]["AlarmActions"])
            self.assertEqual([topic], alarm["Properties"]["OKActions"])
        self.assertEqual(source["Resources"]["Block"]["Properties"]["AlarmActions"], ["first"])
        with self.assertRaises(ValueError):
            alarms(source, "Other", topic, queues)
        with self.assertRaises(ValueError):
            alarms(source, "Demo", "wrong", queues)
