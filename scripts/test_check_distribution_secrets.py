import io
from pathlib import Path
import tempfile
import unittest

from check_distribution_secrets import scan_distribution, scan_stream


class DistributionSecretTest(unittest.TestCase):
    def test_detects_binary_credentials_across_chunk_boundaries(self):
        credential = b"sk-" + b"A" * 40
        self.assertEqual(scan_stream(io.BytesIO(b"\x00" * 19 + credential), 20), ["OpenAI key"])
        self.assertEqual(scan_stream(io.BytesIO(b"OPENAI_API_KEY=<your-key>"), 8), [])

    def test_requires_both_builds_and_reports_types_without_values(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with self.assertRaises(ValueError):
                scan_distribution(root)
            (root / "panel").mkdir()
            (root / "index.html").write_text("web")
            (root / "panel/index.html").write_text("panel")
            (root / "panel/asset.bin").write_bytes(b"ghp_" + b"A" * 36)
            count, findings = scan_distribution(root)
            self.assertEqual(count, 3)
            self.assertEqual(findings, [("panel/asset.bin", ["GitHub token"])])


if __name__ == "__main__":
    unittest.main()
