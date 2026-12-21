"""Offline tests of fixture isolation and independent Web version detection."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import lab


class FixtureTests(unittest.TestCase):
    def test_web_version_comes_from_served_bootstrap(self):
        api = lab.API(True)
        self.assertEqual(api.url, "http://127.0.0.1:18096/jellyfin")
        chunks = {
            "web/index.html": (
                b'<script src="https://elsewhere.invalid/web.js"></script>'
                b'<script defer="defer" src="./main.jellyfin.bundle.js?rev=abc"></script>'
            ),
            "web/main.jellyfin.bundle.js": (
                rb'console.info("[jellyfin-web]\nversion: 12.4.0\ncommit: 5c1d86\nbuild: Release")'
            ),
        }
        with patch.object(api, "call", side_effect=lambda path, **_: chunks[path]):
            self.assertEqual(api.web_version(), "12.4.0")
            chunks["web/main.jellyfin.bundle.js"] = b"version: 12.4.0"
            with patch.object(lab.subprocess, "check_output", return_value="12.4.0\n") as probe:
                self.assertEqual(api.web_version(), "12.4.0")
                self.assertEqual(probe.call_args.args[0][-1], api.url)
            with patch.object(lab.subprocess, "check_output", return_value="unverified"):
                with self.assertRaisesRegex(RuntimeError, "independently verified"):
                    api.web_version()

    def test_wait_for_complete_info_without_reconfiguring_an_existing_server(self):
        api = lab.API()
        ready = {"Id": "example", "Version": "12.4.0", "StartupWizardCompleted": False}
        with patch.object(api, "call", side_effect=[
            {}, {"StartupWizardCompleted": False}, ready, {"StartupWizardCompleted": True}
        ]):
            self.assertIsNone(api.startup_info())
            self.assertIsNone(api.startup_info())
            self.assertEqual(api.startup_info(), ready)
            with self.assertRaisesRegex(RuntimeError, "existing installation"):
                api.startup_info()

    def test_reject_redirect(self):
        with self.assertRaisesRegex(RuntimeError, "redirect"):
            lab.LocalOnly().redirect_request()

    def test_refuse_unrelated_docker_container(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(lab, "STATE", Path(tmp)):
            cid = "d" * 64
            (Path(tmp) / "owner.json").write_text(json.dumps({"nonce": "1" * 16, "id": cid}))
            with patch.object(lab, "docker", side_effect=["unix:///test", cid, "other-owner"]) as docker:
                with self.assertRaisesRegex(RuntimeError, "outside this lab"):
                    lab.down()
                self.assertEqual(
                    [call.args[0] for call in docker.call_args_list], ["context", "ps", "inspect"]
                )
            self.assertTrue((Path(tmp) / "owner.json").is_file())

    def test_refuse_remote_docker(self):
        with (
            patch.object(lab, "docker", return_value="ssh://elsewhere.invalid"),
            self.assertRaisesRegex(RuntimeError, "local Docker"),
        ):
            lab.require_local_docker()


if __name__ == "__main__":
    unittest.main()
