# Roadmap

Planned but not yet implemented. Design notes for future-me.

## Ideas / open issues

- **JPG on clipboard.** macOS `«class JPEG»` works, but downstream apps
  (Figma, Slack) don't visibly care — they accept both. Worth considering
  whether "JPG" should also mean "prompt-save a .jpg" instead of / in
  addition to clipboard.
- **Global shortcut** to trigger export without opening the panel (would
  need an AE ScriptUI companion, CEP panels can't register shortcuts).
- **Multi-frame export** (current time + N frames, or the work area) —
  would need a progress indicator, more complex UI.

## Done

- ✅ Custom size (Max W × H, aspect-preserving, no upscale) (0.3.0)
- ✅ Radio highlight fix for CEP 11 / Chromium 88 (0.3.0)
- ✅ Settings view with format + size (0.2.0)
- ✅ Render via Render Queue for reliability (0.1.2 / 0.1.3)
