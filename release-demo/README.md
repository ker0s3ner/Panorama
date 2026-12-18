# Panorama offline release preview

This is a release-engineering prototype, separate from the main application. It contains a fictional static landscape and sample environmental readings. It does not import the main app, include live surveillance, use remote map imagery or carry any credentials.

## Web preview

Open `site/index.html` in a browser. The site uses only relative asset paths and can run from a GitHub Pages project subdirectory. The manual **Panorama offline demo - Pages** workflow runs the offline checks and uploads only the `site/` directory. Deployment is restricted to the default branch and requires Pages to be configured to use GitHub Actions. No deployment happens on a branch push.

## Desktop preview

From this directory, install the locked dependencies, run the tests, then start the Electron preview:

```sh
npm ci
npm test
npm start
```

The manual **Panorama offline demo - Desktop** workflow packages the isolated preview for Windows (NSIS), macOS (DMG), and Linux (AppImage/DEB). It uploads CI artifacts rather than publishing a release. Desktop outputs are unsigned development artifacts until platform signing/notarization is arranged. The launcher denies network requests, permission prompts, external navigation and pop-up windows.

## Test status

`npm test` verifies that the page uses local assets, declares a network-blocking CSP, and that the desktop build has an explicit package-file allowlist and restrictive web preferences. These are configuration-level smoke checks; real browser, native installer, and platform-specific runtime testing remain separate release gates.
