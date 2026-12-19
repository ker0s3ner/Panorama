#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${RUNNER_TEMP:?}" "${MAC_APP_P12_PASSWORD:?}" "${MAC_INSTALLER_P12_PASSWORD:?}"
keychain="$RUNNER_TEMP/panorama-signing.keychain-db"
work=$(mktemp -d "$RUNNER_TEMP/panorama-certs.XXXXXX")
trap 'rm -f "$work/app.p12" "$work/installer.p12"; rmdir "$work"' EXIT
python3 scripts/signing/decode_secret.py MAC_APP_P12_BASE64 "$work/app.p12"
python3 scripts/signing/decode_secret.py MAC_INSTALLER_P12_BASE64 "$work/installer.p12"
password=$(openssl rand -hex 32)
echo "::add-mask::$password"
security create-keychain -p "$password" "$keychain"
security set-keychain-settings -lut 21600 "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$work/app.p12" -k "$keychain" -P "$MAC_APP_P12_PASSWORD" -T /usr/bin/codesign -T /usr/bin/productbuild
security import "$work/installer.p12" -k "$keychain" -P "$MAC_INSTALLER_P12_PASSWORD" -T /usr/bin/codesign -T /usr/bin/productbuild
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" login.keychain-db
