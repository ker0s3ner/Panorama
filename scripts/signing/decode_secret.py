"""Write a base64-encoded CI secret to a new, owner-readable file."""
import base64
import os
from pathlib import Path
import sys


def decode_secret(name, destination):
    value = os.environ.get(name, "")
    if not value:
        raise ValueError(f"Missing required secret {name}")
    data = base64.b64decode(value, validate=True)
    if not data:
        raise ValueError(f"Empty required secret {name}")
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0)
    fd = os.open(destination, flags, 0o600)
    with os.fdopen(fd, "wb") as stream:
        stream.write(data)


if __name__ == "__main__":
    try:
        decode_secret(sys.argv[1], Path(sys.argv[2]))
    except (IndexError, ValueError, OSError):
        sys.exit("Could not decode the required signing secret")
