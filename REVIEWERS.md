# Build instructions for AMO reviewers

Ebutia 3.0.0, Firefox build.

## Environment used to produce the submitted package

- Operating system: macOS 27 (Darwin, arm64). Any OS with the same Node version works.
- Node.js: v22.24.0
- npm: 10.9.9

## Steps

```
npm ci
npm run build:firefox
```

The build output is written to `dist_firefox/`. That directory's contents, zipped from
inside the directory (so `manifest.json` sits at the root of the archive), are exactly
the submitted package. To produce the archive:

```
npm run package:firefox
```

That runs the same build and writes `releases/firefox-v3.0.0.zip` from inside `dist_firefox/`, excluding source maps.

## What the build does

`npm run build:firefox` runs three steps, defined in `package.json`:

1. `scripts/update-version.js` copies the version from `package.json` into
   `manifest.firefox.json` (a pre-hook, runs automatically).
2. `tsc` type-checks the project, then `vite build` bundles the popup and background
   scripts. Configuration is in `vite.config.ts`; the `copyStaticFiles` plugin copies
   `manifest.firefox.json` to `dist_firefox/manifest.json` along with the icons, fonts
   and locales.
3. `scripts/build-content.js --browser=firefox` bundles the two content scripts
   separately in IIFE format, because content scripts cannot use ES modules.

## Notes

- No code is minified beyond Vite's default production output, and no obfuscation is used.
- No remote code is loaded. The content security policy in the manifest is
  `script-src 'self'; object-src 'none'`, and all fonts are bundled in `public/fonts/`.
- The third-party runtime dependencies are `react` and `react-dom`, installed from npm.
- `public/media/` (marketing videos and screenshots) is excluded from this archive. It is
  not read by the build and none of it ships in the package.

## How it reaches YouTube's AI

Ebutia drives the same "Ask" feature YouTube shows on its watch pages. To make those requests it needs what the YouTube page itself uses:

- The page's public client configuration (client version and visitor data).
- Your **YouTube session**: Ebutia reads the `SAPISID` cookie inside a youtube.com tab and uses it to sign each request with the same `SAPISIDHASH` header YouTube's own page sends. The value is read for each request, is never stored, and is only ever sent to youtube.com.

This is why YouTube's AI needs you to be signed in to YouTube, and why it is missing when YouTube does not offer Ask for an account, a video or a region. In those cases, or whenever you prefer, Ebutia sends the video's transcript to Gemini, which works without an account.

Ask is an internal YouTube feature, not a public API. YouTube can change or remove it at any time, and when it changes, Ebutia has to catch up.

