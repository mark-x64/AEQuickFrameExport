# Changelog

All notable changes to this project are recorded here.
The single source of truth for the current version is `package.json`.
Keep `CSXS/manifest.xml` in sync whenever you bump `package.json`.

## Versioning rules

This project follows a lightweight SemVer-style scheme:

- `MAJOR.MINOR.PATCH`
- **Pre-1.0 (current phase)** — the shape of the panel is still evolving:
  - `0.MINOR.0` — new feature, workflow change, or any breaking change
  - `0.MINOR.PATCH` — bug fix, copy tweak, cosmetic polish
- **1.0.0** — first release considered stable enough to rely on
- **Post-1.0** — classic SemVer:
  - `MAJOR` — breaking change to UX or public behavior
  - `MINOR` — backwards-compatible new feature
  - `PATCH` — backwards-compatible fix

When bumping, update both files and add a new entry to this changelog.

---

## [0.3.0] — 2026-04-18

### Added
- **Custom size** option in the Size field, with a `Max dimensions` input
  row (`≤ W × H`) that appears only when Custom is selected. The image is
  scaled down proportionally to fit *both* limits, aspect preserved. Never
  upscales.

### Changed
- Settings schema key bumped to `qfe.settings.v2`; `sizePercent` is now
  `sizeMode` (`"original" | "75" | "50" | "25" | "custom"`). Existing
  users' prefs reset to defaults — acceptable during pre-1.0.

### Fixed
- Selected radio chips now highlight correctly. The previous styling used
  the CSS `:has()` selector, which isn't supported by the Chromium 88
  engine inside CEP 11. Restructured inputs as siblings of labels so the
  classic `input:checked + label` selector does the job.
- Panel bottom padding increased so the last settings field no longer
  runs into the gear / version chrome.

## [0.2.0] — 2026-04-18

### Added
- **Settings view**, reachable via the gear icon in the bottom-left of the
  panel. Preferences persist in CEP's `localStorage`.
  - **Format**: `PNG (alpha)` or `JPG` (with a 10–100 quality slider).
  - **Size**: `Original`, `75%`, `50%`, or `25%`. Percentage scaling
    preserves aspect ratio and snaps to even pixels.
- Post-render pipeline now supports format conversion + resize in one pass
  (`sips` on macOS, `System.Drawing` on Windows with `HighQualityBicubic`
  interpolation).
- Client code split into `settings.js` / `export.js` / `main.js` so each
  script has a single responsibility.

## [0.1.3] — 2026-04-17

### Fixed
- Some AE installs ship without any PNG Output Module template and also
  reject `setSettings({ Format: "PNG Sequence" })`. Added a TIFF fallback:
  render via the universally-available **TIFF Sequence with Alpha** template,
  then convert TIFF → PNG on the client side (`sips` on macOS, `System.Drawing`
  via PowerShell on Windows) before putting it on the clipboard.
- Host now returns the actual rendered filename (could be `.png` or `.tif`);
  client detects the extension and converts only when needed.
- Temp folder cleanup now uses `fs.rmSync` recursively so it handles both
  the rendered file and its sibling PNG in one shot.

## [0.1.2] — 2026-04-17

### Fixed
- `No PNG output template available` on AE installs whose Output Module
  templates don't include one named "PNG". We now fall back to
  `OutputModule.setSettings({ Format: "PNG Sequence", ... })` (AE 22+) and
  try a couple of localized format names before giving up. If everything
  fails, the full list of available templates is surfaced in the error.

## [0.1.1] — 2026-04-17

### Fixed
- Frame export now uses the **Render Queue** (PNG Sequence) instead of
  `CompItem.saveFrameToPng`. The old API read from the preview cache, which
  caused partial/gray output and silently produced 0-byte files on repeated
  invocations. Render Queue renders every frame from scratch at full quality.
- `SyntaxError: Identifier 'cep' has already been declared` — the CEP
  runtime injects a global `cep` object; renamed our local reference to
  `bridge` to avoid the clash.
- `loadVersion` ENOENT — `bridge.getSystemPath('extension')` returns a
  `file:/...` URL on macOS; we now strip the prefix before passing to `fs`.
  Same fix applied in `dev-reload.js`.

## [0.1.0] — 2026-04-17

### Added
- CEP 11 panel scaffold for After Effects 22+ with Node.js enabled.
- Single **Export Current Frame** button that writes the active comp's current
  frame via `CompItem.saveFrameToPng` and copies the PNG to the system
  clipboard (macOS `osascript`, Windows PowerShell).
- Dev auto-reload: when `.debug` is present the panel watches `client/` and
  reloads itself on change, and re-evaluates `host/index.jsx` via
  `$.evalFile` without a full reload.
- `install-dev.sh` — symlinks the project into Adobe's CEP extensions folder
  and enables `PlayerDebugMode` for CSXS 11/12.
- Faint version indicator in the bottom-right of the panel, sourced from
  `package.json`.
