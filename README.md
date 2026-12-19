<div align="center">

# Panorama

A map workspace for exploring public geospatial data on the web and in a desktop window.

[Website](https://ker0s3ner.github.io/Panorama/) · [Documentation](https://ker0s3ner.github.io/Panorama/docs.html) · [Desktop guide](https://ker0s3ner.github.io/Panorama/desktop.html) · [Changelog](CHANGELOG.md)

</div>

## Quick start

The web workspace requires Node.js 24.14 or newer within the 24.x line, or 26.x.

```bash
git clone https://github.com/ker0s3ner/Panorama.git
cd Panorama
npm ci
npm run doctor
npm run dev
```

Open <http://localhost:4173>. The startup screen offers several workspace presets and a manual mode.

## Desktop apps

The native Qt desktop client connects to a running Panorama server. Start the server first, then enter its address in the desktop setup wizard. The local default is `http://127.0.0.1:4173`. Use HTTPS for remote connections.

| Platform | Package |
| --- | --- |
| macOS | Universal `.pkg` for Apple Silicon and Intel |
| Windows | x64 `.exe` installer |
| Ubuntu 24.04 | amd64 `.deb` |
| Arch Linux | x86_64 `.pkg.tar.zst` |

Find published installers and `SHA256SUMS` on [GitHub Releases](https://github.com/ker0s3ner/Panorama/releases). Build artifacts are available in the [desktop workflow](https://github.com/ker0s3ner/Panorama/actions/workflows/desktop.yml). Draft releases are visible to maintainers. See the [desktop guide](https://ker0s3ner.github.io/Panorama/desktop.html) for installation and verification instructions.

### Build the desktop client

Install CMake 3.25+, a C++20 compiler and Qt 6.8 with Widgets, WebEngineWidgets and Network. Use a Qt installation matching your compiler and target architecture. Point `CMAKE_PREFIX_PATH` at the Qt installation if CMake cannot find it.

On macOS, use a universal Qt installation and build both CPU architectures:

```bash
cmake -S desktop -B build-desktop -DCMAKE_BUILD_TYPE=Release '-DCMAKE_OSX_ARCHITECTURES=arm64;x86_64'
cmake --build build-desktop --config Release
macdeployqt build-desktop/panorama-desktop.app -always-overwrite -no-strip
python3 scripts/check_macos_universal.py build-desktop/panorama-desktop.app
productbuild --component build-desktop/panorama-desktop.app /Applications Panorama-macos-universal.pkg
```

On Windows, use an x64 Visual Studio C++ toolchain, Qt for MSVC and NSIS. From a developer shell:

```powershell
cmake -S desktop -B build-desktop -A x64
cmake --build build-desktop --config Release
windeployqt --release --dir build-desktop/deploy build-desktop/Release/panorama-desktop.exe
```

The installer workflow also bundles the Microsoft Visual C++ x64 redistributable before running CPack. See [desktop.yml](.github/workflows/desktop.yml) for the complete packaging and installation checks on both platforms. To run the desktop unit tests, use `ctest --test-dir build-desktop -C Release --output-on-failure`.

## Configuration and keys

Configure optional provider keys in the app’s provider settings or in the server’s local `.env` file. Copy `.env.example` as a starting point. Keep `.env` and signing credentials out of Git. Private provider keys stay on the server. Restrict any browser-side keys with the provider’s controls.

Desktop signing and notarization use GitHub Actions secrets and variables. See [desktop signing](docs/DESKTOP-SIGNING.md) for the names and setup instructions.

## Development

```bash
npm run build          # web production build
npm test               # unit tests
npm run format:check   # formatting check
npm run changelog:check
```

Docker users can start the server with `docker compose up`. See [testing](TESTING.md), [contributing](CONTRIBUTING.md) and [security](SECURITY.md) for more details.

## Credits and license

Panorama builds on [God’s Eye View](https://github.com/bilawalsidhu/gods-eye-view) by Bilawal Sidhu and Sameh Khamis. The project is distributed under the [MIT license](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) and [data sources](DATA_SOURCES.md) for additional terms.

Data may be delayed or incomplete. Do not rely on it for navigation, emergency response or other safety-critical decisions.
