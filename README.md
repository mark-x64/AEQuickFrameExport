# AE Quick Frame Export

A minimal After Effects panel that exports the currently-previewed frame
of the active composition and drops it straight onto the system clipboard.
No Save dialogs, no temp files to manage — one click, then paste.

## Features

- One-button export of the active comp's current frame.
- Output goes directly to the clipboard (paste into Figma, Slack, etc.).
- Settings view (gear icon, bottom-left) for:
  - **Format** — PNG with alpha, or JPG with an adjustable quality slider.
  - **Size** — Original, 75%, 50%, or 25% (aspect-preserving).
- Modern HTML/CSS UI built on CEP with Node.js enabled, so the panel can
  drive system tools (`sips`, `osascript`, PowerShell) without extra
  dependencies.

## Requirements

- After Effects **22.0 (2022)** or newer.
- macOS or Windows. The clipboard / image-conversion paths use
  OS-native tools only — no `npm install` required.

## Install (dev)

```sh
./install-dev.sh
```

That script:

1. Symlinks this folder into `~/Library/Application Support/Adobe/CEP/extensions/`.
2. Enables `PlayerDebugMode` for CSXS 11 and 12 (so After Effects will
   load the unsigned extension).

After that, restart AE and open the panel from **Window → Extensions →
Quick Frame Export**.

You only need to run the install script **once**. Source changes are
picked up automatically — see *Dev workflow* below.

## Dev workflow

The panel watches its own source when `.debug` is present at the
extension root:

- Edits under `client/` → the panel reloads itself (`location.reload`).
- Edits to `host/index.jsx` → the host is re-evaluated in place via
  `$.evalFile`, no panel reload needed.

To inspect the running panel, open [`http://localhost:8088`](http://localhost:8088)
in a Chromium-based browser and click the panel's entry.

Remove `.debug` to turn off the watcher when packaging for release.

## Project layout

```
AEQuickFrameExport/
├── CSXS/manifest.xml      # CEP 11 manifest, Node.js enabled
├── .debug                 # remote-debug port (dev only)
├── client/                # panel UI (loaded by CEP in Chromium)
│   ├── index.html
│   ├── styles.css
│   ├── settings.js        # localStorage-backed prefs
│   ├── export.js          # render → convert → clipboard pipeline
│   ├── main.js            # view switching + wiring
│   └── dev-reload.js      # fs.watch → auto-reload (dev only)
├── host/index.jsx         # ExtendScript: renders the frame in AE
├── install-dev.sh         # one-time dev install
├── package.json           # version source of truth
├── CHANGELOG.md           # release notes + versioning rules
└── ROADMAP.md             # planned work / design notes
```

## How it works

1. The panel calls `exportActiveFrame(hintPath)` in `host/index.jsx` via
   CEP's `evalScript` bridge.
2. The host adds the active comp to the Render Queue as a one-frame
   TIFF Sequence (or PNG if your AE has that template) inside a temp
   subfolder, renders synchronously, and returns the produced file path.
3. The client reads the file, uses `sips` / `System.Drawing` to apply
   the chosen format + resize, then copies the result to the clipboard
   using `osascript` / `System.Windows.Forms.Clipboard`.
4. The temp folder is removed.

Rendering goes through the Render Queue (not `CompItem.saveFrameToPng`)
because `saveFrameToPng` reads from the preview cache — which produces
partial/gray output when the cache isn't full, and silently returns
0-byte files on repeat invocations.

## Versioning

Semver-style, documented in `CHANGELOG.md`. Bump both `package.json`
and `CSXS/manifest.xml` together, then add an entry to the changelog.
