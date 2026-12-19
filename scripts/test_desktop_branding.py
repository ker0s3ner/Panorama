"""Validate the checked-in native icon containers without platform tools."""
from pathlib import Path
import plistlib
import struct
import unittest

ROOT = Path(__file__).resolve().parents[1]
BRANDING = ROOT / "desktop" / "branding"


class DesktopBrandingTest(unittest.TestCase):
    def test_microphone_usage_description_and_entitlement(self):
        macos = ROOT / "desktop/macos"
        with (macos / "Info.plist.in").open("rb") as stream:
            info = plistlib.load(stream)
        with (macos / "panorama.entitlements").open("rb") as stream:
            entitlements = plistlib.load(stream)
        self.assertTrue(info["NSMicrophoneUsageDescription"])
        self.assertIs(entitlements["com.apple.security.device.audio-input"], True)

    def test_png_matches_web_branding(self):
        png = (BRANDING / "panorama.png").read_bytes()
        self.assertEqual(png, (ROOT / "public/icons/icon-512.png").read_bytes())
        self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">II", png[16:24]), (512, 512))

    def test_windows_icon_contains_a_256_pixel_png(self):
        ico = (BRANDING / "panorama.ico").read_bytes()
        self.assertEqual(struct.unpack("<HHH", ico[:6]), (0, 1, 1))
        width, height, _, _, planes, bits, length, offset = struct.unpack("<BBBBHHII", ico[6:22])
        self.assertEqual((width, height, planes, bits), (0, 0, 1, 32))
        self.assertEqual(len(ico), offset + length)
        self.assertEqual(ico[offset:offset + 8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">II", ico[offset + 16:offset + 24]), (256, 256))

    def test_mac_icon_container(self):
        icns = (BRANDING / "panorama.icns").read_bytes()
        self.assertEqual(icns[:4], b"icns")
        self.assertEqual(struct.unpack(">I", icns[4:8])[0], len(icns))
        position = 8
        types = set()
        while position < len(icns):
            kind, length = struct.unpack(">4sI", icns[position:position + 8])
            self.assertGreaterEqual(length, 8)
            types.add(kind)
            position += length
        self.assertEqual(position, len(icns))
        self.assertTrue(types & {b"ic09", b"ic10", b"ic14"})


if __name__ == "__main__":
    unittest.main()
