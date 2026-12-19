"""Check tracked files for common credential formats without printing values."""

import re
import subprocess
import sys
from pathlib import Path

PATTERNS = {
    "OpenAI key": rb"(?<![A-Za-z0-9])sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}",
    "GitHub token": rb"(?<![A-Za-z0-9])(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})",
    "Google API key": rb"(?<![A-Za-z0-9])AIza[0-9A-Za-z_-]{35}(?![0-9A-Za-z_-])",
    "AWS access key ID": rb"(?<![A-Z0-9])(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Z0-9])",
    "Slack token": rb"(?<![A-Za-z0-9])xox[baprs]-[A-Za-z0-9-]{20,}",
    "Private key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----",
}
PATTERNS = {name: re.compile(pattern) for name, pattern in PATTERNS.items()}


def scan_line(line):
    return [name for name, pattern in PATTERNS.items() if pattern.search(line)]


def main():
    tracked = subprocess.check_output(["git", "ls-files", "-z"]).split(b"\0")
    findings = []
    for raw in tracked:
        if not raw:
            continue
        file = Path(raw.decode("utf-8", errors="surrogateescape"))
        if file.is_symlink() or not file.is_file():
            continue
        with file.open("rb") as stream:
            for number, line in enumerate(stream, 1):
                for name in scan_line(line):
                    findings.append(f"{file}:{number}: possible {name}")
    if findings:
        print("\n".join(findings), file=sys.stderr)
        return 1
    print("No common credential formats found in tracked files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
