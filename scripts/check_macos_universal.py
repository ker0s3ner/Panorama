"""Verify every Mach-O binary in a deployed macOS app has both CPU slices."""

import argparse
import os
from pathlib import Path
import subprocess

MACHO_MAGICS = {
    bytes.fromhex(value) for value in (
        "feedface", "cefaedfe", "feedfacf", "cffaedfe",
        "cafebabe", "bebafeca", "cafebabf", "bfbafeca",
    )
}


def verify(bundle):
    executable = bundle / "Contents/MacOS/panorama-desktop"
    if not executable.is_file():
        raise ValueError(f"Missing application executable: {executable}")
    with executable.open("rb") as stream:
        if stream.read(4) not in MACHO_MAGICS:
            raise ValueError("Application executable is not Mach-O")
    checked = 0
    failures = []
    for directory, _, files in os.walk(bundle):
        for name in files:
            file = Path(directory) / name
            if file.is_symlink():
                continue
            with file.open("rb") as stream:
                if stream.read(4) not in MACHO_MAGICS:
                    continue
            checked += 1
            arches = subprocess.check_output(["lipo", "-archs", str(file)], text=True).split()
            if not {"arm64", "x86_64"}.issubset(arches):
                failures.append(str(file.relative_to(bundle)))
    if not checked or failures:
        raise ValueError(f"Non-universal bundle binaries: {failures or ['none checked']}")
    return checked


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle", type=Path)
    args = parser.parse_args()
    try:
        print(f"Verified {verify(args.bundle)} universal Mach-O binaries")
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Universal verification failed: {error}\n")
