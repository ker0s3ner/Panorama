import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from publish_desktop_release import expected_assets, publish, release_notes


class ReleasePublisherTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        package = self.directory / "installer.deb"
        package.write_bytes(b"installer")
        checksum = hashlib.sha256(package.read_bytes()).hexdigest()
        (self.directory / "SHA256SUMS").write_text(f"{checksum}  installer.deb\n")
        self.assets = [
            {"name": name, "digest": checksum}
            for name, checksum in expected_assets(self.directory).items()
        ]
        self.calls = []

    def runner(self, *, draft=True, corrupt=False, missing=False, extra=None):
        state = {"exists": not missing, "draft": draft, "uploaded": False}

        def run(args, **kwargs):
            self.calls.append(args[2])
            operation = args[2]
            if operation == "view":
                if not state["exists"]:
                    return subprocess.CompletedProcess(args, 1, "", "not found")
                assets = self.assets if state["uploaded"] or not draft else []
                if extra == "before" or (extra == "after" and state["uploaded"]):
                    assets = [*assets, {"name": "unexpected.zip", "digest": "sha256:unused"}]
                if corrupt:
                    assets = []
                return subprocess.CompletedProcess(
                    args, 0, json.dumps({"isDraft": state["draft"], "assets": assets}), ""
                )
            if operation == "create":
                state["exists"] = True
            if operation == "upload":
                state["uploaded"] = True
            if operation == "edit":
                state["draft"] = False
            return subprocess.CompletedProcess(args, 0, "", "")

        return run

    def test_create_upload_verify_then_publish(self):
        publish(self.directory, "v1", self.runner(missing=True))
        self.assertEqual(self.calls, ["view", "create", "view", "upload", "view", "edit"])

    def test_release_notes_identify_platforms_and_signing(self):
        unsigned = release_notes("v1")
        signed = release_notes("v1", signed=True)
        for text in (unsigned, signed):
            for name in ("Apple Silicon", "Windows x64", "Ubuntu", "Arch Linux", "SHA256SUMS"):
                self.assertIn(name, text)
        self.assertIn("unsigned", unsigned)
        self.assertIn("notarized", signed)
        self.assertNotIn("unsigned", signed)

    def test_unverified_upload_stays_draft(self):
        with self.assertRaises(RuntimeError):
            publish(self.directory, "v1", self.runner(corrupt=True))
        self.assertNotIn("edit", self.calls)

    def test_unexpected_draft_assets_require_review_before_upload(self):
        with self.assertRaisesRegex(RuntimeError, "unexpected assets"):
            publish(self.directory, "v1", self.runner(extra="before"))
        self.assertEqual(self.calls, ["view"])

    def test_unexpected_assets_after_upload_prevent_publication(self):
        with self.assertRaisesRegex(RuntimeError, "could not be verified"):
            publish(self.directory, "v1", self.runner(extra="after"))
        self.assertNotIn("edit", self.calls)

    def test_published_release_with_extra_assets_is_rejected(self):
        with self.assertRaisesRegex(RuntimeError, "Published release differs"):
            publish(self.directory, "v1", self.runner(draft=False, extra="before"))
        self.assertEqual(self.calls, ["view"])

    def test_published_release_is_never_overwritten(self):
        publish(self.directory, "v1", self.runner(draft=False))
        self.assertEqual(self.calls, ["view"])
        self.calls.clear()
        with self.assertRaises(RuntimeError):
            publish(self.directory, "v1", self.runner(draft=False, corrupt=True))
        self.assertEqual(self.calls, ["view"])

    def test_bad_local_checksum_never_contacts_github(self):
        (self.directory / "installer.deb").write_bytes(b"changed")
        with self.assertRaises(ValueError):
            publish(self.directory, "v1", self.runner())
        self.assertEqual(self.calls, [])


if __name__ == "__main__":
    unittest.main()
