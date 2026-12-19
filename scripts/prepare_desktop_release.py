"""Validate desktop installers and write their checksums before publishing."""

import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def project_version(root=ROOT):
    version = json.loads((root / "package.json").read_text())["version"]
    cmake = (root / "desktop/CMakeLists.txt").read_text()
    arch = (root / "desktop/packaging/PKGBUILD").read_text()
    if not re.search(rf"project\(PanoramaDesktop VERSION {re.escape(version)}\s", cmake):
        raise ValueError("Desktop CMake version differs from package.json")
    if not re.search(rf"^pkgver={re.escape(version)}$", arch, re.MULTILINE):
        raise ValueError("Arch package version differs from package.json")
    return version


def prepare(directory, tag, root=ROOT):
    version = project_version(root)
    if tag != f"v{version}":
        raise ValueError(f"Release tag must be v{version}")
    escaped = re.escape(version)
    patterns = [
        r"Panorama-macos-15\.pkg",
        r"Panorama-macos-15-intel\.pkg",
        rf"Panorama-{escaped}-win64\.exe",
        rf"Panorama-{escaped}-Linux\.deb",
        rf"panorama-desktop-{escaped}-\d+-x86_64\.pkg\.tar\.zst",
    ]
    files = []
    for pattern in patterns:
        matches = [p for p in directory.iterdir() if p.is_file() and re.fullmatch(pattern, p.name)]
        if len(matches) != 1:
            raise ValueError(f"Expected one installer matching {pattern}, found {len(matches)}")
        files.extend(matches)
    lines = []
    for file in sorted(files):
        digest = hashlib.sha256()
        with file.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        lines.append(f"{digest.hexdigest()}  {file.name}\n")
    (directory / "SHA256SUMS").write_text("".join(lines))
    return sorted(files)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--tag", required=True)
    args = parser.parse_args()
    try:
        prepare(args.directory, args.tag)
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"Release validation failed: {error}\n")
