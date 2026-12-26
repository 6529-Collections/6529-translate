from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from release import decode, encode, plan, path_for
import hashlib


class TermRoutes(unittest.TestCase):
    def test_incremental(self):
        old, new, other = "a"*40, "b"*40, "c"*40
        with TemporaryDirectory() as directory:
            paths, known = {}, {}
            for i in range(1, 101):
                number = f"{i:05d}"
                f = Path(directory) / number
                f.write_bytes(b"new" if i==2 else b"old")
                paths[path_for(number,new)] = f
                known[path_for(number,old if i!=3 else other)] = hashlib.md5(
                    b"old",usedforsecurity=False).hexdigest()
            with patch("release.terms_at",return_value=known):
                routes = plan(None,"bucket",new,old,old+";"+other+":00003",paths)
            self.assertEqual(list(paths),[path_for("00002",new)])
            decoded = decode(routes,new,100)
            self.assertEqual(decoded["00002"],new)
            self.assertEqual(decoded["00003"],other)
            self.assertEqual(decoded["00001"],old)

    def test_bounds(self):
        a,b = "a"*40,"b"*40
        for bad in ["invalid", a+";"+b+":00001,00001",a+";"+b+":00004"]:
            with self.assertRaises(ValueError):
                decode(bad,a,3)
        self.assertEqual(encode({f"{i:05d}":a if i%2 else b for i in range(1,2001)}),"none")
        self.assertEqual(decode("none",a,1),{"00001":a})

    def test_removed_term_resets_baseline(self):
        a,b="1"*40,"2"*40
        paths={path_for("00001",b):None}
        self.assertEqual(plan(None,"test",b,a,a+";"+b+":00003",paths),"none")
        with patch("release.terms_at",return_value={path_for("00002",a):"old"}):
            self.assertEqual(plan(None,"test",b,a,a,paths),"none")
        self.assertEqual(len(paths),1)
