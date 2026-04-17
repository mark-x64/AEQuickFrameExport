// Persisted user preferences. Stored in CEP's localStorage (per-extension).
(function () {
  const STORAGE_KEY = "qfe.settings.v2";

  const DEFAULTS = Object.freeze({
    format: "png",            // "png" | "jpg"
    jpgQuality: 90,           // 10–100
    sizeMode: "original",     // "original" | "75" | "50" | "25" | "custom"
    maxWidth: 2000,           // used when sizeMode === "custom"
    maxHeight: 2000,
  });

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (err) {
      console.warn("[settings] load failed, using defaults:", err);
      return { ...DEFAULTS };
    }
  }

  function save(settings) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  window.QFE = window.QFE || {};
  window.QFE.Settings = { load, save, DEFAULTS };
})();
