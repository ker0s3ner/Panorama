import base64
import importlib.util
import os
from pathlib import Path
import plistlib
import subprocess
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("decode_secret", ROOT / "scripts/signing/decode_secret.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class MacMicrophoneConfigurationTest(unittest.TestCase):
    def test_microphone_usage_and_entitlements_are_packaged(self):
        macos = ROOT / "desktop/macos"
        info = plistlib.loads((macos / "Info.plist.in").read_bytes())
        entitlements = plistlib.loads((macos / "panorama.entitlements").read_bytes())
        self.assertTrue(info["NSMicrophoneUsageDescription"])
        self.assertIs(entitlements["com.apple.security.device.microphone"], True)
        self.assertIs(entitlements["com.apple.security.device.audio-input"], True)
        cmake = (ROOT / "desktop/CMakeLists.txt").read_text()
        self.assertIn("macos/panorama.entitlements", cmake)
        self.assertIn("MACOSX_PACKAGE_LOCATION Resources", cmake)


class DecodeSecretTest(unittest.TestCase):
    def test_decodes_to_private_new_file(self):
        with tempfile.TemporaryDirectory() as directory:
            destination = Path(directory) / "key"
            with patch.dict(os.environ, {"TEST_SECRET": base64.b64encode(b"example").decode()}):
                module.decode_secret("TEST_SECRET", destination)
                self.assertEqual(destination.read_bytes(), b"example")
                if os.name == "posix":
                    self.assertEqual(destination.stat().st_mode & 0o777, 0o600)
                with self.assertRaises(FileExistsError):
                    module.decode_secret("TEST_SECRET", destination)

    def test_rejects_missing_or_invalid_secret(self):
        with tempfile.TemporaryDirectory() as directory:
            destination = Path(directory) / "key"
            for value in ("", "not-base64!"):
                with patch.dict(os.environ, {"TEST_SECRET": value}):
                    with self.assertRaises(ValueError):
                        module.decode_secret("TEST_SECRET", destination)
                self.assertFalse(destination.exists())


@unittest.skipUnless(os.name == "posix", "macOS shell scripts require a POSIX shell")
class MacSigningFlowTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        self.log = self.root / "commands"
        commands = {
            "openssl": 'echo test-password',
            "security": 'echo "security $1" >> "$TEST_LOG"',
            "pkgutil": 'echo "pkgutil $1" >> "$TEST_LOG"',
            "xcrun": '''echo "xcrun $1 $2" >> "$TEST_LOG"
if [ "$1" = notarytool ]; then
  printf '{"status":"%s"}\\n' "$TEST_STATUS"
fi''',
        }
        for name, body in commands.items():
            path = self.bin / name
            path.write_text("#!/bin/sh\n" + body + "\n")
            path.chmod(0o755)
        self.env = {
            **os.environ,
            "PATH": str(self.bin) + os.pathsep + os.environ["PATH"],
            "RUNNER_TEMP": str(self.root),
            "TEST_LOG": str(self.log),
            "TEST_STATUS": "Accepted",
            "MAC_APP_P12_BASE64": "YQ==",
            "MAC_INSTALLER_P12_BASE64": "Yg==",
            "MAC_APP_P12_PASSWORD": "test",
            "MAC_INSTALLER_P12_PASSWORD": "test",
            "MAC_NOTARY_KEY_BASE64": "Yw==",
            "MAC_NOTARY_KEY_ID": "test",
            "MAC_NOTARY_ISSUER": "test",
        }

    def run_script(self, script, *args):
        return subprocess.run(
            ["bash", f"scripts/signing/{script}", *args],
            cwd=ROOT, env=self.env, capture_output=True, text=True,
        )

    def test_keychain_and_notarization_cleanup(self):
        self.assertEqual(self.run_script("macos-keychain.sh").returncode, 0)
        self.assertEqual(self.run_script("macos-notarize.sh", "test.pkg").returncode, 0)
        self.assertIn("xcrun stapler staple", self.log.read_text())
        self.assertEqual(list(self.root.glob("panorama-certs.*")), [])
        self.assertEqual(list(self.root.glob("panorama-notary.*")), [])

    def test_rejected_notarization_is_not_stapled(self):
        self.env["TEST_STATUS"] = "Invalid"
        self.assertNotEqual(self.run_script("macos-notarize.sh", "test.pkg").returncode, 0)
        self.assertNotIn("stapler", self.log.read_text())
        self.assertEqual(list(self.root.glob("panorama-notary.*")), [])


if __name__ == "__main__":
    unittest.main()
