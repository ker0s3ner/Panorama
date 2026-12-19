import hashlib
import tempfile
import unittest
from pathlib import Path

from prepare_desktop_release import prepare, project_version


class ReleasePreparationTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.version = project_version()
        self.names = [
            "Panorama-macos-15.pkg",
            "Panorama-macos-15-intel.pkg",
            f"Panorama-{self.version}-win64.exe",
            f"Panorama-{self.version}-Linux.deb",
            f"panorama-desktop-{self.version}-1-x86_64.pkg.tar.zst",
        ]
        for name in self.names:
            (self.directory / name).write_bytes(name.encode())

    def test_checksums_cover_all_installers(self):
        (self.directory / "panorama-desktop.exe").write_bytes(b"raw binary")
        files = prepare(self.directory, f"v{self.version}")
        self.assertEqual({p.name for p in files}, set(self.names))
        lines = (self.directory / "SHA256SUMS").read_text().splitlines()
        for line in lines:
            digest, name = line.split("  ", 1)
            self.assertEqual(digest, hashlib.sha256(name.encode()).hexdigest())

    def test_missing_installer_is_rejected(self):
        (self.directory / self.names[0]).unlink()
        with self.assertRaises(ValueError):
            prepare(self.directory, f"v{self.version}")
        self.assertFalse((self.directory / "SHA256SUMS").exists())

    def test_wrong_tag_is_rejected(self):
        with self.assertRaises(ValueError):
            prepare(self.directory, "v0.0.0")


if __name__ == "__main__":
    unittest.main()
