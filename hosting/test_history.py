import hashlib
import json
import unittest
from unittest.mock import Mock, patch
from botocore.exceptions import ClientError
import history
import complete


class History(unittest.TestCase):
    def test_prior_chain(self):
        rows = json.loads(history.Path(history.__file__).with_name("prior.json").read_text("utf8"))["entries"]
        for newer, older in zip(rows, rows[1:]):
            self.assertGreater(newer["published"], older["published"])
            self.assertEqual(newer["previous"], older["commit"])

    def test_titles(self):
        self.assertEqual(history.change_titles([{"commit": {"message": s}} for s in (
            "fix detail", "Merge pull request #12 from project/update\n\nImprove search\n\nDetails",
            "Merge pull request #13 from project/edit\n\nUpdate names")]),
            ["Update names (#13)", "Improve search (#12)"])

    @patch.dict("os.environ", GITHUB_REPOSITORY="example/repo")
    @patch("history.subprocess.check_output", return_value='{"commits":[{"commit":{"message":"Change"}}]}')
    @patch("history.get_json")
    def test_stale(self, get, compare):
        get.side_effect = [{"commit": "a"*40, "historyEnabled": True}, {"entries":[{"commit":"c"*40}]}]
        with self.assertRaisesRegex(ValueError, "history mismatch"):
            history.prepare("example.org","a"*40,"b"*40)

    @patch.dict("os.environ", GITHUB_REPOSITORY="example/repo")
    @patch("history.subprocess.check_output", return_value='{"commits":[{"commit":{"message":"Change"}}]}')
    @patch("history.get_json")
    def test_missing_prior(self, get, compare):
        receipt = {"entries":[{"commit":"c"*40, "repository":"example/repo"}]}
        get.side_effect = [{"commit":"a"*40, "historyEnabled":True},
                           history.HTTPError("https://example.org/",404,"Missing",{},None),receipt]
        client = Mock()
        client.get_paginator.return_value.paginate.return_value = [{"Contents":[
            {"Key":"assets/publications/" + "c"*40 + ".json","LastModified":1}]}]
        next_entry, prior = history.prepare("example.org","a"*40,"b"*40,client,"bucket")
        self.assertEqual(next_entry["previous"],"a"*40)
        self.assertEqual(prior,receipt)

    def test_immutable_pages(self):
        client = Mock()
        def put(**args):
            self.assertEqual(args["IfNoneMatch"], "*")
            self.assertEqual(args["ServerSideEncryption"], "AES256")
            return {"ETag": hashlib.md5(args["Body"], usedforsecurity=False).hexdigest()}
        client.put_object.side_effect = put
        entry = dict(commit="b"*40, previous="a"*40)
        history.record(client, "bucket", entry, {"entries":[{"commit":f"{n:040x}"} for n in range(25)]})
        data = json.loads(client.put_object.call_args.kwargs["Body"])
        self.assertEqual(len(data["entries"]), 25)
        self.assertEqual(data["older"], f"{24:040x}")
        self.assertEqual(data["entries"][0]["commit"], entry["commit"])
        seed = json.loads(history.Path(history.__file__).with_name("prior.json").read_text("utf8"))
        history.record(client,"bucket",entry,{"entries":[entry]*24 + seed["entries"]})
        data = json.loads(client.put_object.call_args.kwargs["Body"])
        self.assertIsNone(data["older"])
        self.assertEqual(data["entries"][25:],seed["entries"])
        client.put_object.side_effect = ClientError({"Error":{"Code":"PreconditionFailed"}},"put_object")
        history.record(client,"bucket",entry,{"entries":[]})
        client.put_object.side_effect = ClientError({"Error":{"Code":"AccessDenied"}},"put_object")
        with self.assertRaises(ClientError):
            history.record(client,"bucket",entry,{"entries":[]})

    def test_stack_boundaries(self):
        base = {"Description":"Demo","Resources":{"WebAcl":{},
                "ViewerRequest":{"Properties":{"Name":"Website-Selector"}}},"Parameters":{"TermRoutes":{}}}
        site = {"Description":"Demo","StackName":"Website"}
        with patch("complete.automation.template",return_value={}), patch("complete.feedback.template",return_value={}):
            self.assertEqual(set(complete.templates(base,site,"123","subject")),{"publishing","feedback"})
            with self.assertRaisesRegex(ValueError,"Feedback stack mismatch"):
                complete.templates(base,site,"123","subject",intake={"StackId":"another stack"})
            with self.assertRaisesRegex(ValueError,"Deploy feedback"):
                complete.templates(base,site,"123","subject",topic="some alarm")


class RetryReceiptCheck(unittest.TestCase):
    def _valid_receipt(self, sha):
        return {
            "entries": [{
                "commit": sha,
                "previous": "a" * 40,
                "repository": "6529-Collections/6529-translate",
                "published": "2026-12-31T20:00:00Z",
                "changes": ["Update glossary entry (#1173)"],
            }],
            "older": None,
        }

    def _run_retry(self, receipt_response, history_enabled=True):
        import io
        import tempfile
        from pathlib import Path
        import publish

        sha = "b" * 40
        with tempfile.TemporaryDirectory() as tmpdir:
            summary_path = Path(tmpdir) / "summary.md"
            env = dict(
                GITHUB_SHA=sha,
                GITHUB_REF="refs/heads/main",
                SITE_STACK="Demo",
                DOMAIN="example.org",
                ACCOUNT="demo",
                GITHUB_STEP_SUMMARY=str(summary_path),
            )
            def get_json_side_effect(url):
                if url.endswith(f"/assets/{sha}/index.json"):
                    return {"commit": sha, "historyEnabled": history_enabled}
                if url.endswith(f"/assets/publications/{sha}.json"):
                    if isinstance(receipt_response, Exception):
                        raise receipt_response
                    return receipt_response
                raise AssertionError(f"Unexpected URL: {url}")

            with (
                patch.dict("os.environ", env),
                patch("publish.head", return_value=sha),
                patch("publish.subprocess.run"),
                patch("publish.history.record") as record_mock,
                patch("publish.history.get_json", side_effect=get_json_side_effect),
                patch("publish.urllib.request.urlopen") as url,
                patch("publish.boto3.client") as client,
            ):
                client.return_value.describe_stacks.return_value = {
                    "Stacks": [{
                        "StackStatus": "UPDATE_COMPLETE",
                        "Outputs": [
                            {"OutputKey": "ReleaseId", "OutputValue": sha},
                            {"OutputKey": "Bucket", "OutputValue": "test"},
                        ],
                    }]
                }
                client.return_value.invoke.return_value = {
                    "Payload": io.StringIO(json.dumps(dict(commit=sha, previous=sha, verified=True)))
                }
                url.side_effect = lambda *a, **k: io.StringIO(json.dumps(dict(commit=sha)))
                try:
                    publish.publish()
                finally:
                    # Retries must stay read-only for history and never trigger a second promotion.
                    self.assertEqual(record_mock.call_count, 0)
                    self.assertEqual(client.return_value.invoke.call_count, 1)
            return summary_path.read_text("utf8") if summary_path.exists() else ""

    def test_retry_warns_when_receipt_missing_404(self):
        summary = self._run_retry(
            history.HTTPError("https://example.org/", 404, "Not Found", {}, None),
            history_enabled=True,
        )
        self.assertIn("Verified [production](https://example.org/version.json)", summary)
        self.assertIn("missing (HTTP 404)", summary)

    def test_retry_warns_when_receipt_unavailable_403(self):
        summary = self._run_retry(
            history.HTTPError("https://example.org/", 403, "Forbidden", {}, None),
            history_enabled=True,
        )
        self.assertIn("Verified [production](https://example.org/version.json)", summary)
        self.assertIn("unavailable (HTTP 403)", summary)
        self.assertNotIn("missing (HTTP 404)", summary)

    def test_retry_quiet_when_receipt_present(self):
        summary = self._run_retry(self._valid_receipt("b" * 40), history_enabled=True)
        self.assertIn("Verified [production](https://example.org/version.json)", summary)
        self.assertNotIn("Warning: publication receipt", summary)

    def test_retry_rejects_malformed_receipt(self):
        sha = "b" * 40
        for bad_receipt in (
            {"entries": [{"commit": sha}]},
            {"entries": [{**self._valid_receipt(sha)["entries"][0], "changes": []}]},
            {"entries": [{**self._valid_receipt(sha)["entries"][0], "published": "not-a-date"}]},
            {"entries": [{**self._valid_receipt(sha)["entries"][0], "previous": "short"}]},
            {"entries": [{**self._valid_receipt(sha)["entries"][0], "previous": sha}]},
            {"entries": [{**self._valid_receipt(sha)["entries"][0], "repository": "bad repo"}]},
        ):
            with self.subTest(bad_receipt=bad_receipt):
                with self.assertRaisesRegex(ValueError, "Malformed publication receipt"):
                    self._run_retry(bad_receipt, history_enabled=True)

    def test_retry_quiet_when_history_disabled(self):
        summary = self._run_retry(
            history.HTTPError("https://example.org/", 404, "Not Found", {}, None),
            history_enabled=False,
        )
        self.assertIn("Verified [production](https://example.org/version.json)", summary)
        self.assertNotIn("Warning: publication receipt", summary)
