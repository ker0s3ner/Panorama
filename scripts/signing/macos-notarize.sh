#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${RUNNER_TEMP:?}" "${MAC_NOTARY_KEY_ID:?}" "${MAC_NOTARY_ISSUER:?}"
package=${1:?Package path required}
work=$(mktemp -d "$RUNNER_TEMP/panorama-notary.XXXXXX")
trap 'rm -f "$work/key.p8" "$work/result.json"; rmdir "$work"' EXIT
python3 scripts/signing/decode_secret.py MAC_NOTARY_KEY_BASE64 "$work/key.p8"
xcrun notarytool submit "$package" --key "$work/key.p8" --key-id "$MAC_NOTARY_KEY_ID" \
  --issuer "$MAC_NOTARY_ISSUER" --wait --output-format json > "$work/result.json"
python3 - "$work/result.json" <<'PY'
import json, sys
with open(sys.argv[1]) as stream:
    result = json.load(stream)
if result.get("status") != "Accepted":
    sys.exit("Notarization was not accepted. Check the submission in Apple’s developer portal.")
PY
xcrun stapler staple "$package"
xcrun stapler validate "$package"
pkgutil --check-signature "$package" >/dev/null
