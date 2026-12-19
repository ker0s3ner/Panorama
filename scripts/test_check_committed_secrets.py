import unittest

from check_committed_secrets import scan_line


class SecretScannerTest(unittest.TestCase):
    def test_detects_common_formats(self):
        for value, name in [
            (b"sk-" + b"A" * 40, "OpenAI key"),
            (b"ghp_" + b"A" * 36, "GitHub token"),
            (b"AIza" + b"A" * 35, "Google API key"),
            (b"AKIA" + b"A" * 16, "AWS access key ID"),
            (b"xoxb-" + b"A" * 25, "Slack token"),
            (b"-----BEGIN " + b"PRIVATE KEY-----", "Private key"),
        ]:
            with self.subTest(name=name):
                self.assertIn(name, scan_line(value))

    def test_variable_names_and_placeholders_are_allowed(self):
        self.assertEqual(scan_line(b"OPENAI_API_KEY=<your-key>"), [])


if __name__ == "__main__":
    unittest.main()
