// Thin orchestration layer: wires the two views and delegates work.
(function () {
  const path = require("path");
  const fs = require("fs");

  const bridge = window.__adobe_cep__;
  const { Settings, Export } = window.QFE;

  // ---------- version ----------

  function extensionRoot() {
    let p = bridge.getSystemPath("extension");
    if (p.startsWith("file://")) p = decodeURIComponent(p.slice(7));
    else if (p.startsWith("file:")) p = decodeURIComponent(p.slice(5));
    return p;
  }

  function renderVersion() {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(extensionRoot(), "package.json"), "utf8"));
      document.getElementById("version").textContent = `v${pkg.version}`;
    } catch (err) {
      console.warn("[version] could not read:", err);
    }
  }

  // ---------- view switching ----------

  function setView(name) {
    document.body.dataset.view = name;
  }

  document.getElementById("gear-btn").addEventListener("click", () => setView("settings"));
  document.getElementById("back-btn").addEventListener("click", () => setView("main"));

  // ---------- settings UI ----------

  const state = Settings.load();

  const $ = (id) => document.getElementById(id);

  function syncSettingsUI() {
    for (const r of document.querySelectorAll('input[name="format"]')) r.checked = r.value === state.format;
    for (const r of document.querySelectorAll('input[name="size"]')) r.checked = r.value === state.sizeMode;
    $("quality-slider").value = state.jpgQuality;
    $("quality-value").textContent = state.jpgQuality;
    $("quality-field").hidden = state.format !== "jpg";
    $("max-dim-field").hidden = state.sizeMode !== "custom";
    $("max-width").value = state.maxWidth;
    $("max-height").value = state.maxHeight;
  }

  function updateSetting(patch) {
    Object.assign(state, patch);
    Settings.save(state);
    syncSettingsUI();
  }

  $("format-group").addEventListener("change", (e) => {
    if (e.target.name === "format") updateSetting({ format: e.target.value });
  });
  $("size-group").addEventListener("change", (e) => {
    if (e.target.name === "size") updateSetting({ sizeMode: e.target.value });
  });
  $("quality-slider").addEventListener("input", (e) => {
    updateSetting({ jpgQuality: Number(e.target.value) });
  });
  $("max-width").addEventListener("input", (e) => {
    const v = Math.max(1, Math.floor(Number(e.target.value) || 0));
    updateSetting({ maxWidth: v });
  });
  $("max-height").addEventListener("input", (e) => {
    const v = Math.max(1, Math.floor(Number(e.target.value) || 0));
    updateSetting({ maxHeight: v });
  });

  // ---------- export ----------

  const btn = $("export-btn");
  const statusEl = $("status");

  function setStatus(msg, kind = "") {
    statusEl.textContent = msg;
    if (kind) statusEl.dataset.kind = kind;
    else delete statusEl.dataset.kind;
  }

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    setStatus("Exporting…");
    try {
      await Export.exportCurrentFrame(state);
      setStatus("Copied to clipboard ✓", "success");
    } catch (err) {
      console.error(err);
      setStatus(err.message || String(err), "error");
    } finally {
      btn.disabled = false;
    }
  });

  // ---------- init ----------

  renderVersion();
  syncSettingsUI();
  setView("main");
})();
