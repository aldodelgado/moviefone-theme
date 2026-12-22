"""Offline checks for the read-only visual baseline loader."""

from base64 import b64decode
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

import baselines


PNG = b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")
KEY = "chromium-151.0.7922.34/tv/dark/home.png"
SHA = hashlib.sha256(PNG).hexdigest()


class BaselineTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.source = Path(tmp.name) / "baselines"
        self.results = Path(tmp.name) / "test-results"
        self.manifest = self.source / "approved.json"
        self.archive = (self.source / KEY).parent.with_suffix(".zip")

    def store(self, name="home.png", data=PNG):
        self.archive.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(self.archive, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr(name, data)
        self.manifest.write_text(json.dumps({KEY: hashlib.sha256(data).hexdigest()}))

    def reject(self, reason):
        with self.assertRaisesRegex(ValueError, reason):
            baselines.prepare(self.source, self.results)
        self.assertEqual(list(self.results.iterdir()), [])

    def test_empty_and_approved_runs_are_isolated(self):
        empty = baselines.prepare(self.source, self.results)
        self.store()
        out = baselines.prepare(self.source, self.results)
        self.assertEqual(list(empty.iterdir()), [])
        self.assertEqual((out / KEY).read_bytes(), PNG)
        self.assertFalse((self.source / KEY).exists())

    def test_manifest_and_archives_must_match_exactly(self):
        self.store()
        self.manifest.unlink()
        self.reject("unapproved")
        self.manifest.write_text(json.dumps({KEY: "0" * 64}))
        self.reject("hash mismatch")
        self.manifest.write_text(json.dumps({KEY: SHA, KEY.replace("home", "movie"): SHA}))
        self.reject("missing")
        self.manifest.write_text(json.dumps({KEY: SHA}))
        with zipfile.ZipFile(self.archive, "a") as archive:
            archive.writestr("movie.png", PNG)
        self.reject("unapproved")

    def test_duplicate_or_malformed_approvals(self):
        self.store()
        self.manifest.write_text(f'{{"{KEY}":"{SHA}","{KEY}":"{SHA}"}}')
        self.reject("duplicate")
        self.manifest.write_text(json.dumps({KEY: SHA.upper()}))
        self.reject("SHA-256")
        self.manifest.write_text("[]")
        self.reject("approval map")
        self.store()
        with zipfile.ZipFile(self.archive, "a") as archive, self.assertWarns(UserWarning):
            archive.writestr("home.png", PNG)
        self.reject("duplicate")

    def test_only_known_regular_png_members(self):
        link = zipfile.ZipInfo("home.png")
        link.external_attr = 0o120777 << 16
        for name in ("../home.png", "/home.png", "sub/home.png", r"..\home.png", "home-diff.png", "x", link):
            with self.subTest(name=name):
                self.store(name)
                self.reject("invalid baseline member")
        self.store(data=b"not an image")
        self.reject("invalid baseline PNG")
        self.store()
        self.archive.rename(self.archive.with_name("rc2.zip"))
        self.reject("unexpected baseline archive")

    def test_limits_and_corrupt_archive_cleanup(self):
        self.store()
        for limit in ("MAX_IMAGE", "MAX_TOTAL"):
            with patch.object(baselines, limit, len(PNG) - 1):
                self.reject("invalid baseline member")
        self.archive.write_bytes(b"broken ZIP")
        with self.assertRaises(zipfile.BadZipFile):
            baselines.prepare(self.source, self.results)
        self.assertEqual(list(self.results.iterdir()), [])


if __name__ == "__main__":
    unittest.main()
