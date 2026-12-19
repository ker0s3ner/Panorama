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


def release_notes(tag, signed=False):
    signing = (
        "macOS installers are signed and notarized. Windows installers are signed."
        if signed else
        "macOS and Windows installers are unsigned. Your operating system may warn before opening them."
    )
    return (
        f"Panorama desktop {tag}\n\n"
        "Choose the installer for your operating system and architecture.\n\n"
        "- macOS Apple Silicon or Intel — open the universal `.pkg`.\n"
        "- Windows x64 — run the `.exe` installer.\n"
        "- Ubuntu 24.04 amd64 — install the `.deb` with your package manager.\n"
        "- Arch Linux x86_64 — install the `.pkg.tar.zst` with `pacman -U`.\n\n"
        "Compare the downloaded file with `SHA256SUMS` before installation. "
        "On first launch, enter the address of your Panorama server.\n\n"
        f"{signing} Linux packages include SHA-256 checksums."
    )


def publish(directory, tag, run=subprocess.run, *, signed=False):
    expected = expected_assets(directory)

    def gh(*args, check=True):
        return run(["gh", "release", *args], capture_output=True, text=True, check=check)

    def view():
        return gh("view", tag, "--json", "isDraft,assets", check=False)

    def matches(release):
        remote = {asset["name"]: asset.get("digest") for asset in release["assets"]}
        return remote == expected and len(release["assets"]) == len(expected)

    current = view()
    if current.returncode != 0:
        gh("create", tag, "--verify-tag", "--draft", "--title", tag,
           "--notes", release_notes(tag, signed))
        current = view()
        if current.returncode != 0:
            raise RuntimeError("Could not read the new draft release")
    release = json.loads(current.stdout)
    if not release["isDraft"]:
        if not matches(release):
            raise RuntimeError("Published release differs; refusing to replace assets")
        return

    unexpected = {asset["name"] for asset in release["assets"]} - expected.keys()
    if unexpected:
        raise RuntimeError("Draft contains unexpected assets; review them before publishing")

    gh("upload", tag, *(str(directory / name) for name in expected), "--clobber")
    verified = view()
    if verified.returncode != 0 or not matches(json.loads(verified.stdout)):
        raise RuntimeError("Uploaded assets could not be verified; release remains a draft")
    gh("edit", tag, "--draft=false")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--signed", action="store_true", help="Packages passed signing and notarization")
    args = parser.parse_args()
    try:
        publish(args.directory, args.tag, signed=args.signed)
    except (OSError, ValueError, KeyError, RuntimeError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Desktop release failed: {error}\n")
