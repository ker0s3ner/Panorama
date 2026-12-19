# Desktop release signing

The desktop workflow builds unsigned packages by default. To enable signing for
version-tag builds, configure the GitHub Actions repository variable
`DESKTOP_SIGNING_ENABLED` to `true`. Pushes and pull requests continue to build
without signing credentials. Protect version tags and restrict access to
repository secrets before enabling signing.

Pushing a matching version tag builds the installers and publishes the release
after verifying their checksums. Newly created releases include installation
instructions and the signing status. An existing draft keeps its release notes.
Review the signing configuration before pushing a version tag.

## macOS

Configure these Actions variables with the exact certificate identity names.

- `MAC_APP_IDENTITY` — Developer ID Application identity
- `MAC_INSTALLER_IDENTITY` — Developer ID Installer identity

Configure these Actions secrets.

- `MAC_APP_P12_BASE64` and `MAC_APP_P12_PASSWORD` — exported application
  certificate and private key, encoded as base64, and its export password
- `MAC_INSTALLER_P12_BASE64` and `MAC_INSTALLER_P12_PASSWORD` — installer
  certificate and private key, encoded as base64, and its export password
- `MAC_NOTARY_KEY_BASE64` — base64-encoded App Store Connect API private key
- `MAC_NOTARY_KEY_ID` and `MAC_NOTARY_ISSUER` — API key ID and issuer ID

The workflow creates a temporary keychain, signs the application and installer,
submits the package to Apple for notarization, then staples and validates the
ticket. It removes the temporary keychain and decoded secret files afterward.
An unsuccessful signing or notarization step fails the build.

## Windows

Configure `WINDOWS_CERT_PFX_BASE64` and `WINDOWS_CERT_PASSWORD` as Actions
secrets. The PFX must contain a code-signing certificate and its private key.
The workflow signs and verifies the application and installer using the Windows
SDK and a timestamp service.

The Windows installer includes Microsoft's signed x64 Visual C++ redistributable
and runs it during setup. Setup stops if runtime installation fails. The Windows
build also tests a silent installation and checks the installed files.
The smoke test launches the installed app with `--check-installation` to verify
that the WebEngine renderer executes a local page without connecting to a server.

Linux packages use distribution packaging conventions and SHA-256 checksums.
The signing option above covers macOS and Windows only.

## Release verification

Signing requires real publisher credentials and access to the relevant
timestamp and notarization services. The unsigned build matrix cannot verify
those credentials. Run a protected version-tag release with signing enabled
only after reviewing the configuration. Verify the resulting installer
signatures and macOS notarization ticket before distributing them.
