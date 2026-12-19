import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from check_macos_universal import verify


class UniversalBundleTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.bundle = Path(self.temp.name) / "Panorama.app"
        self.exe = self.bundle / "Contents/MacOS/panorama-desktop"
        self.exe.parent.mkdir(parents=True)
        self.exe.write_bytes(bytes.fromhex("cafebabe"))

    @patch("check_macos_universal.subprocess.check_output", return_value="x86_64 arm64\n")
    def test_accepts_both_architectures(self, lipo):
        self.assertEqual(verify(self.bundle), 1)
        lipo.assert_called_once()

    @patch("check_macos_universal.subprocess.check_output", return_value="arm64\n")
    def test_rejects_thin_dependencies(self, lipo):
        with self.assertRaisesRegex(ValueError, "Non-universal"):
            verify(self.bundle)

    def test_rejects_non_macho_executable(self):
        self.exe.write_text("not an executable")
        with self.assertRaisesRegex(ValueError, "not Mach-O"):
            verify(self.bundle)


if __name__ == "__main__":
    unittest.main()
