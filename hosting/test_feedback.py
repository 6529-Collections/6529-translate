import unittest
from unittest.mock import patch
from intake import validate, handler, original
from issues import issue


class Feedback(unittest.TestCase):
    sample = dict(id="g00011", locale="az-Latn-AZ", field="definition", release="a"*40,
                  proposal="Müqavilə imzalandı.", reason="A clearer example", consent=True)

    def test_fields(self):
        self.assertEqual(validate(dict(self.sample)), self.sample)
        for change in (dict(consent=1), dict(field="title"), dict(proposal=""), dict(reason="@everyone"),
                       dict(id="g00000"), dict(locale="unknown/"), dict(repository="other"),
                       dict(proposal="www.example.org"), dict(reason="x"*401), dict(reason="a\u202eb")):
            with self.assertRaises(ValueError):
                validate({**self.sample, **change})

    def test_read(self):
        with patch("intake.boto3.client") as client, patch("intake.asset") as asset, \
                patch.dict("os.environ", SITE_STACK="fixture"):
            client.return_value.describe_stacks.return_value = {"Stacks": [{"Outputs": [
                {"OutputKey": "ReleaseId", "OutputValue": "a"*40}]}]}
            self.assertIsNone(original({**self.sample, "release": "b"*40}))
            asset.side_effect = [dict(languages=["az-Latn-AZ"], partSize=250, count=80, holds=[], pending=[]),
                                 {"g00011": {"definition": "test"}}]
            self.assertEqual(original(self.sample), "test")
            self.assertTrue(asset.call_args.args[0].endswith("/data/g00001/az-Latn-AZ.json"))

    def test_request(self):
        event = dict(headers={}, requestContext={"http": {"method": "GET"}})
        self.assertEqual(handler(event, None)["statusCode"], 403)

    def test_draft(self):
        with patch.dict("os.environ", DOMAIN="example.org"):
            result = issue({**self.sample, "original": "first", "reason": "line\n* item"}, "marker")
        self.assertIn("    line\n    * item", result["body"])
        self.assertIn("https://example.org/term/g00011?lang=az-Latn-AZ", result["body"])
        self.assertNotIn("Müqavilə", result["title"])

    def test_quotas(self):
        from intake import quota_key, submit
        with self.assertRaises(ValueError):
            quota_key("192.0.2.1, 192.0.2.2", 1)
        event = dict(rawPath="/api/corrections", body="{}", requestContext={"http": {"method": "POST"}},
                     headers={"origin": "https://example.org", "content-type": "application/json",
                              "x-forwarded-for": "192.0.2.1, 192.0.2.2", "x-translate-client": "192.0.2.3"})
        with patch.dict("os.environ", DOMAIN="example.org"), patch("intake.submit") as method:
            handler(event, None)
            self.assertEqual(method.call_args.args[-1], "192.0.2.3")
        self.assertNotEqual(quota_key("192.0.2.2", 1), quota_key("192.0.2.2", 90000))
        self.assertEqual(quota_key("2001:db8::3", 1), quota_key("2001:db8::2", 1))
        with patch.dict("os.environ", TABLE="fixture", QUEUE="fixture", ENABLED="yes"), \
                patch("intake.original", return_value="Original"), patch("intake.boto3.client") as client:
            self.assertEqual(submit(dict(self.sample), 1, "192.0.2.1")["statusCode"], 202)
            rows=client.return_value.transact_write_items.call_args.kwargs["TransactItems"]
            self.assertEqual([r["Update"]["ExpressionAttributeValues"][":limit"]["N"]
                              for r in rows[2:]], ["3","40"])
            self.assertNotIn("192.0.2.1", str(rows))
