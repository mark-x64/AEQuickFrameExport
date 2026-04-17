// Dev-only auto-reload. Active when `.debug` exists at the extension root.
// Watches client/ and reloads the panel, watches host/ and re-evals JSX
// without reloading. Safe no-op in production builds.
(function setupDevReload() {
  const cep = window.__adobe_cep__;
  if (!cep) return;

  const fs = require("fs");
  const path = require("path");

  let extRoot = cep.getSystemPath("extension");
  if (extRoot.startsWith("file://")) extRoot = decodeURIComponent(extRoot.slice(7));
  else if (extRoot.startsWith("file:")) extRoot = decodeURIComponent(extRoot.slice(5));
  const debugFlag = path.join(extRoot, ".debug");
  if (!fs.existsSync(debugFlag)) return;

  const clientDir = path.join(extRoot, "client");
  const hostDir = path.join(extRoot, "host");

  const debounce = (fn, ms = 150) => {
    let t;
    return () => {
      clearTimeout(t);
      t = setTimeout(fn, ms);
    };
  };

  const reloadPanel = debounce(() => {
    console.log("[dev-reload] client change → reload panel");
    location.reload();
  });

  const reloadHost = debounce(() => {
    const hostFile = path.join(hostDir, "index.jsx").replace(/\\/g, "\\\\");
    const script = `$.evalFile(File("${hostFile}"))`;
    cep.evalScript(script, () => console.log("[dev-reload] host → re-evaluated"));
  });

  const shouldIgnore = (filename) =>
    !filename || filename.startsWith(".") || filename.endsWith("~");

  try {
    fs.watch(clientDir, { recursive: true }, (_evt, filename) => {
      if (shouldIgnore(filename)) return;
      reloadPanel();
    });
    fs.watch(hostDir, { recursive: true }, (_evt, filename) => {
      if (shouldIgnore(filename)) return;
      reloadHost();
    });
    console.log("[dev-reload] watching", clientDir, "and", hostDir);
  } catch (err) {
    console.warn("[dev-reload] setup failed:", err);
  }
})();
