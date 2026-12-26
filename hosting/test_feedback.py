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
