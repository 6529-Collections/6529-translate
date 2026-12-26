import json
import io
import unittest
from unittest.mock import MagicMock, patch
import release


class Selection(unittest.TestCase):
    def setUp(self):
        self.old, self.new = "a" * 40, "b" * 40
        self.state = {"ReleaseId": self.old, "TermRoutes": "none"}
        self.cf, self.front, self.s3, self.sts = [MagicMock() for _ in range(4)]
        self.sts.get_caller_identity.return_value = {"Account":"test"}
        self.cf.describe_stacks.side_effect = lambda **kw: {"Stacks":[{
            "StackStatus":"UPDATE_COMPLETE","StackId":"stack",
            "Description":"Dedicated static dictionary for example.org",
            "Parameters":[dict(ParameterKey=k, ParameterValue=v) for k,v in self.state.items()],
            "Outputs":[dict(OutputKey=k, OutputValue=v) for k,v in dict(
                DistributionId="cdn",Bucket="bucket",ReleaseId=self.state["ReleaseId"]).items()]}]}
        self.cf.update_stack.side_effect = lambda **kw: self.state.update(
            {p["ParameterKey"]:p["ParameterValue"] for p in kw["Parameters"]})
        self.front.get_distribution.return_value = {"Distribution":dict(
            DomainName="example.org", Status="Deployed", DistributionConfig=dict(
                Aliases={}, DefaultCacheBehavior={"TargetOriginId":"Dictionary"},
                Origins={"Items":[dict(Id="Dictionary", DomainName="bucket.s3.us-east-1.amazonaws.com")]}))}
        self.routes = self.old+";"+self.new+":00001"
        self.digest = "123"
        self.s3.head_object.return_value = dict(ContentLength=5,ServerSideEncryption="AES256")
        self.s3.get_object.side_effect = self.get
        self.s3.get_paginator.return_value.paginate.side_effect = self.inventory
        self.keys = set()
        for sha in [self.old,self.new]:
            prefix = f"assets/{sha}/"
            self.keys.update(k if k.startswith(prefix) else f"releases/{sha}/"+k
                             for k in release.names(self.index(sha),prefix))
        self.keys.add(f"assets/{self.new}/routes.json")
        for i in range(2,125):
            self.keys.remove(release.path_for(f"{i:05d}",self.new))

    def index(self,sha):
        return dict(commit=sha,count=124,partSize=250,protocols={},languages={},topics={},
                    reader=int(sha==self.new))

    def get(self,Bucket,Key):
        data = self.index(Key.split("/")[1]) if Key.endswith("/index.json") else dict(
            routes=self.routes,terms={f"{i:05d}":self.digest for i in range(1,125)})
        return {"Body":io.BytesIO(json.dumps(data).encode())}

    def inventory(self,Bucket,Prefix):
        return [{"Contents":[dict(Key=k,ETag="123",Size=5) for k in self.keys if k.startswith(Prefix)]}]

    def switch(self,target):
        with patch("release.boto3.Session") as client:
            client.return_value.client.side_effect = lambda name,**kw: {
                "s3":self.s3,"cloudformation":self.cf,"sts":self.sts,"cloudfront":self.front}[name]
            release.main(["select",target,"--expected",self.state["ReleaseId"],
                          "--account","test","--domain","example.org"])

    def test_round_trip(self):
        self.switch(self.new)
        self.assertEqual(self.state,dict(ReleaseId=self.new,TermRoutes=self.routes))
        self.s3.head_object.assert_any_call(Bucket="bucket",Key=release.path_for("00124",self.old))
        self.switch(self.old)
        self.assertEqual(self.state,dict(ReleaseId=self.old,TermRoutes="none"))

    def test_mismatch_never_switches(self):
        self.digest = "456"
        with self.assertRaisesRegex(ValueError,"inventory mismatch"):
            self.switch(self.new)
        self.cf.update_stack.assert_not_called()
