"""Publish a tagged desktop release after verifying every uploaded asset."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def digest(path):
    checksum = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(chunk)
    return checksum.hexdigest()


def expected_assets(directory):
    manifest = directory / "SHA256SUMS"
    assets = {}
    for line in manifest.read_text().splitlines():
        checksum, separator, name = line.partition("  ")
        if (
            not separator
            or len(checksum) != 64
            or any(c not in "0123456789abcdef" for c in checksum)
            or not name
            or Path(name).name != name
            or name in assets
            or digest(directory / name) != checksum
        ):
            raise ValueError("Invalid or mismatched checksum manifest")
        assets[name] = "sha256:" + checksum
    if not assets:
        raise ValueError("Empty checksum manifest")
    assets[manifest.name] = "sha256:" + digest(manifest)
    return assets


def publish(directory, tag, run=subprocess.run):
    expected = expected_assets(directory)

    def gh(*args, check=True):
        return run(["gh", "release", *args], capture_output=True, text=True, check=check)

    def view():
        return gh("view", tag, "--json", "isDraft,assets", check=False)

    def matches(release):
        remote = {asset["name"]: asset.get("digest") for asset in release["assets"]}
        return all(remote.get(name) == checksum for name, checksum in expected.items())

    current = view()
    if current.returncode != 0:
        gh("create", tag, "--verify-tag", "--draft", "--title", tag,
           "--notes", "Panorama desktop packages")
        current = view()
        if current.returncode != 0:
            raise RuntimeError("Could not read the new draft release")
    release = json.loads(current.stdout)
    if not release["isDraft"]:
        if not matches(release):
            raise RuntimeError("Published release differs; refusing to replace assets")
        return

    gh("upload", tag, *(str(directory / name) for name in expected), "--clobber")
    verified = view()
    if verified.returncode != 0 or not matches(json.loads(verified.stdout)):
        raise RuntimeError("Uploaded assets could not be verified; release remains a draft")
    gh("edit", tag, "--draft=false")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--tag", required=True)
    args = parser.parse_args()
    try:
        publish(args.directory, args.tag)
    except (OSError, ValueError, KeyError, RuntimeError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Desktop release failed: {error}\n")
