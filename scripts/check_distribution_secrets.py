"""Scan generated distributions for common credentials without printing values."""

import argparse
from pathlib import Path
import sys

from check_committed_secrets import scan_line

CHUNK_SIZE = 1024 * 1024
OVERLAP = 256


def scan_stream(stream, chunk_size=CHUNK_SIZE):
    """Retain enough bytes to detect supported credential prefixes across chunks."""
    found = set()
    tail = b""
    for chunk in iter(lambda: stream.read(chunk_size), b""):
        data = tail + chunk
        found.update(scan_line(data))
        tail = data[-OVERLAP:]
    return sorted(found)


def scan_distribution(root):
    if not (root / "index.html").is_file() or not (root / "panel/index.html").is_file():
        raise ValueError("Missing web or panel build output")
    findings = []
    count = 0
    for file in sorted(root.rglob("*")):
        if file.is_symlink():
            raise ValueError("Distribution contains a symbolic link")
        if not file.is_file():
            continue
        count += 1
        with file.open("rb") as stream:
            types = scan_stream(stream)
        if types:
            relative = file.relative_to(root).as_posix()
            if scan_line(relative.encode("utf-8", errors="replace")):
                relative = "[redacted path]"
            findings.append((relative, types))
    return count, findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, nargs="?", default=Path("dist"))
    args = parser.parse_args()
    try:
        count, findings = scan_distribution(args.directory)
    except OSError:
        print("Distribution scan failed: unable to read build output", file=sys.stderr)
        return 1
    except ValueError as error:
        print(f"Distribution scan failed: {error}", file=sys.stderr)
        return 1
    for path, types in findings:
        print(f"{path}: possible {', '.join(types)}", file=sys.stderr)
    if findings:
        return 1
    print(f"No common credential formats found in {count} distribution files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
