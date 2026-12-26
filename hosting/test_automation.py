import unittest
from unittest.mock import patch, call

import automation
import promote
import publish


class Publishing(unittest.TestCase):
    def test_scoped_roles(self):
        account = "123456789012"
        site = {"StackId": f"arn:aws:cloudformation:us-east-1:{account}:stack/Site/abc",
                "StackName": "Site", "Description": "Dedicated static dictionary for example.org",
                "Outputs": [{"OutputKey": k, "OutputValue": k} for k in ("Bucket", "DistributionId", "Selector")]}
        r = automation.template(site, account, "repo:Org@1/Test@2", True)["Resources"]
        p = r["Publisher"]["Properties"]
        sub = p["AssumeRolePolicyDocument"]["Statement"][0]["Condition"]["StringEquals"]
        self.assertEqual(sub[automation.ISSUER + ":sub"], "repo:Org@1/Test@2:environment:translate-production")
        rights = p["Policies"][0]["PolicyDocument"]["Statement"]
        self.assertTrue(all(s["Resource"] != "*" for s in rights))
        self.assertEqual({a for s in rights for a in s["Action"]},
                         {"s3:ListBucket", "s3:PutObject", "cloudfront:GetDistribution",
                          "lambda:InvokeFunction", "cloudformation:DescribeStacks"})
        ns = {"__file__": __file__, "__name__": "index"}
        self.assertNotIn("from release import", r["Promote"]["Properties"]["Code"]["ZipFile"])
        exec(r["Promote"]["Properties"]["Code"]["ZipFile"], ns)
        self.assertTrue(callable(ns["handler"]))

    def test_selection(self):
        old, new, changed = "1" * 40, "2" * 40, "3" * 40
        request = {"commit": new, "expected": old}
        with patch.dict("os.environ", DOMAIN="example.org"), patch.object(promote, "active") as active, \
                patch.object(promote, "switch") as switch, patch.object(promote, "verify_public") as check:
            active.return_value = changed
            with self.assertRaises(ValueError):
                promote.handler(request, None)
            switch.assert_not_called()
            active.return_value = old
            self.assertTrue(promote.handler(request, None)["verified"])
            switch.assert_called_once_with(new, old)
            def invoke(t, prev):
                return promote.handler({"commit": t, "expected": prev}, None)

            switch.reset_mock()
            check.side_effect = [ValueError(), None]
            active.side_effect = [old, new, new]
            with self.assertRaises(ValueError):
                publish.deploy(new, old, invoke, active)
            self.assertEqual(switch.call_args_list, [call(new, old), call(old, new)])
            switch.reset_mock()
            check.side_effect = ValueError()
            active.side_effect = [old, changed]
            with self.assertRaises(ValueError):
                publish.deploy(new, old, invoke, active)
            switch.assert_called_once_with(new, old)
