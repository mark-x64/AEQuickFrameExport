// Export pipeline: AE render → format/resize convert → clipboard.
(function () {
  const { execFile } = require("child_process");
  const { promisify } = require("util");
  const path = require("path");
  const os = require("os");
  const fs = require("fs");

  const execFileAsync = promisify(execFile);
  const bridge = window.__adobe_cep__;

  function toJsxLiteral(p) {
    return p.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  function evalScript(script) {
    return new Promise((resolve, reject) => {
      bridge.evalScript(script, (result) => {
        console.log("[evalScript] →", JSON.stringify(result));
        if (result === "EvalScript error.") reject(new Error("ExtendScript threw (EvalScript error.)"));
        else if (!result || result === "undefined") reject(new Error("ExtendScript returned undefined — host/index.jsx didn't load"));
        else resolve(result);
      });
    });
  }

  async function getImageDims(imgPath) {
    if (process.platform === "darwin") {
      const { stdout } = await execFileAsync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", imgPath]);
      const w = parseInt(stdout.match(/pixelWidth:\s*(\d+)/)[1], 10);
      const h = parseInt(stdout.match(/pixelHeight:\s*(\d+)/)[1], 10);
      return { width: w, height: h };
    }
    if (process.platform === "win32") {
      const ps = [
        "Add-Type -AssemblyName System.Drawing;",
        `$i = [System.Drawing.Image]::FromFile('${imgPath.replace(/'/g, "''")}');`,
        'Write-Output "$($i.Width)x$($i.Height)";',
        "$i.Dispose();",
      ].join(" ");
      const { stdout } = await execFileAsync("powershell", ["-NoProfile", "-Command", ps]);
      const [w, h] = stdout.trim().split("x").map(Number);
      return { width: w, height: h };
    }
    throw new Error(`Unsupported platform: ${process.platform}`);
  }

  // Snap to even pixels — odd dimensions can upset downstream encoders.
  function toEven(n) { return Math.max(2, Math.round(n / 2) * 2); }

  // Decide output dimensions. `null` means "leave at original".
  function computeTargetSize(orig, settings) {
    if (settings.sizeMode === "original") return null;
    if (settings.sizeMode === "custom") {
      const maxW = Math.max(1, settings.maxWidth);
      const maxH = Math.max(1, settings.maxHeight);
      // Scale to fit inside both limits, preserving aspect. Don't upscale.
      const scale = Math.min(maxW / orig.width, maxH / orig.height, 1);
      if (scale >= 0.999) return null;
      return { width: toEven(orig.width * scale), height: toEven(orig.height * scale) };
    }
    const pct = Number(settings.sizeMode);
    if (!pct || pct === 100) return null;
    return {
      width: toEven(orig.width * pct / 100),
      height: toEven(orig.height * pct / 100),
    };
  }

  async function convertImage(src, dst, { format, jpgQuality, size }) {
    if (process.platform === "darwin") {
      const args = ["-s", "format", format === "jpg" ? "jpeg" : "png"];
      if (format === "jpg") args.push("-s", "formatOptions", String(jpgQuality));
      if (size) args.push("-z", String(size.height), String(size.width));
      args.push(src, "--out", dst);
      await execFileAsync("sips", args);
      return;
    }
    if (process.platform === "win32") {
      const q = Math.round(jpgQuality);
      const w = size ? size.width : 0;
      const h = size ? size.height : 0;
      const ps = [
        "Add-Type -AssemblyName System.Drawing;",
        `$src = [System.Drawing.Image]::FromFile('${src.replace(/'/g, "''")}');`,
        w && h
          ? `$bmp = New-Object System.Drawing.Bitmap(${w}, ${h}); $g = [System.Drawing.Graphics]::FromImage($bmp); $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic; $g.DrawImage($src, 0, 0, ${w}, ${h}); $g.Dispose(); $src.Dispose(); $img = $bmp;`
          : "$img = $src;",
        format === "jpg"
          ? `$ep = New-Object System.Drawing.Imaging.EncoderParameters(1); $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]${q}); $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }; $img.Save('${dst.replace(/'/g, "''")}', $codec, $ep);`
          : `$img.Save('${dst.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png);`,
        "$img.Dispose();",
      ].join(" ");
      await execFileAsync("powershell", ["-NoProfile", "-Command", ps]);
      return;
    }
    throw new Error(`Unsupported platform: ${process.platform}`);
  }

  async function copyToClipboard(imgPath, format) {
    console.log("[clipboard] " + format + " → " + imgPath);
    if (process.platform === "darwin") {
      const klass = format === "jpg" ? "«class JPEG»" : "«class PNGf»";
      const script = `set the clipboard to (read (POSIX file "${imgPath}") as ${klass})`;
      await execFileAsync("osascript", ["-e", script]);
      return;
    }
    if (process.platform === "win32") {
      // Clipboard.SetImage always stores a DIB — format of the source file
      // doesn't matter for the paste target.
      const ps = [
        "Add-Type -AssemblyName System.Windows.Forms, System.Drawing;",
        `$i = [System.Drawing.Image]::FromFile('${imgPath.replace(/'/g, "''")}');`,
        "[System.Windows.Forms.Clipboard]::SetImage($i);",
        "$i.Dispose();",
      ].join(" ");
      await execFileAsync("powershell", ["-NoProfile", "-Command", ps]);
      return;
    }
    throw new Error(`Unsupported platform: ${process.platform}`);
  }

  async function exportCurrentFrame(settings) {
    const hintPath = path.join(os.tmpdir(), `ae-frame-${Date.now()}.png`);
    console.log("[export] settings", settings, "hint", hintPath);

    const actualPath = await evalScript(`exportActiveFrame('${toJsxLiteral(hintPath)}')`);
    if (typeof actualPath !== "string" || actualPath.startsWith("ERROR:")) {
      throw new Error(String(actualPath).replace(/^ERROR:/, ""));
    }
    if (!fs.existsSync(actualPath)) throw new Error(`Output not found at ${actualPath}`);
    if (fs.statSync(actualPath).size === 0) throw new Error("Rendered file is empty (0 bytes)");

    const tempDir = path.dirname(actualPath);
    const ext = settings.format === "jpg" ? ".jpg" : ".png";
    const finalPath = path.join(tempDir, "frame-final" + ext);

    try {
      let size = null;
      if (settings.sizeMode !== "original") {
        const orig = await getImageDims(actualPath);
        size = computeTargetSize(orig, settings);
        if (size) {
          console.log("[export] resize", `${orig.width}×${orig.height} → ${size.width}×${size.height}`);
        } else {
          console.log("[export] size within limits, no resize");
        }
      }
      await convertImage(actualPath, finalPath, {
        format: settings.format,
        jpgQuality: settings.jpgQuality,
        size,
      });
      await copyToClipboard(finalPath, settings.format);
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); }
      catch (err) { console.warn("[cleanup]", err); }
    }
    return finalPath;
  }

  window.QFE = window.QFE || {};
  window.QFE.Export = { exportCurrentFrame };
})();
