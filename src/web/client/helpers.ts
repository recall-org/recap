export const CLIENT_HELPERS = String.raw`  const payloadEl = document.getElementById("rewind-payload");
  if (!payloadEl) return;
  const payload = JSON.parse(payloadEl.textContent || "{}");
  const TOTAL = 8;
  const CLI_CMD = "npx @recall-org/recap";
  const USAGE_EXPORT_CMD = "recall usage --json --project all --time all > usage.json";
  const RECALL_REPO_URL = "https://github.com/recall-org/Recall";
  const initialLang = document.documentElement.dataset.defaultLang === "en" ? "en" : "zh";
  const personaKeys = Object.keys(payload.personas || {});
  const initialPersona = payload.default_persona && payload.personas && payload.personas[payload.default_persona]
    ? payload.default_persona
    : (personaKeys[0] || "demo");

  const state = {
    view: location.hash === "#report" ? "report" : "recap",
    lang: initialLang,
    persona: initialPersona,
    index: 0,
    agentMetric: "sessions",
    modelMetric: "tokens",
    monthMetric: "sessions",
    voiceFilter: "all",
    handoffCli: "codex",
    ratio: "16:9",
    revealVoice: true,
    revealProject: false,
    revealTokens: true,
    selectedOps: new Set(),
    typingTimer: null,
    toastTimer: null,
    touchStartX: 0,
    touchStartY: 0
  };

  function t(zh, en) {
    return state.lang === "zh" ? zh : en;
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clip(str, n) {
    const s = String(str == null ? "" : str);
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }

  function isPrivOpen(kind) {
    if (kind === "voice") return state.revealVoice;
    if (kind === "tokens") return state.revealTokens;
    return state.revealProject;
  }

  function renderRedactStrip(kind, openText, maskText) {
    const open = isPrivOpen(kind);
    const label = open
      ? t("点击打码隐藏", "Click to redact")
      : t("点击显示内容", "Click to reveal");
    return (
      '<button type="button" class="redact-strip' + (open ? " is-open" : "") +
      '" data-priv="' + esc(kind) +
      '" aria-pressed="' + open +
      '" title="' + label + '">' +
      esc(open ? openText : (maskText || "██████")) +
      "</button>"
    );
  }

  function togglePriv(kind) {
    if (kind === "voice") state.revealVoice = !state.revealVoice;
    else if (kind === "project") state.revealProject = !state.revealProject;
    else if (kind === "tokens") state.revealTokens = !state.revealTokens;
  }

  function wirePrivacyControls(root, rerender) {
    if (!root) return;
    root.querySelectorAll("[data-priv]").forEach(el => {
      el.addEventListener("click", () => {
        togglePriv(el.dataset.priv);
        rerender();
      });
    });
  }

  function fmtNumber(value) {
    return value.toLocaleString(state.lang === "zh" ? "zh-CN" : "en-US");
  }

  function fmtTokens(val) {
    const n = Number(val || 0);
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return String(n);
  }

  function fmtTokensCompact(val) {
    const n = Number(val || 0);
    if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(0) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(0) + "K";
    return String(n);
  }

  function d() {
    return payload.personas[state.persona] || payload.personas[Object.keys(payload.personas)[0]];
  }

  function isDemoMode() {
    return payload.mode === "demo";
  }

  function personaLabel(key) {
    const known = {
      demo: t("开源示例 2026", "Showcase 2026"),
      live: t("本机 2026", "Local 2026"),
      local: t("本机数据", "Local Data"),
      cold: t("30天新用户", "30d Cold-Install"),
      single: t("单工具用户", "1-Agent Loyalist"),
      "local-upload": t("我的 usage.json", "My usage.json")
    };
    if (known[key]) return known[key];
    return (payload.personas[key] && payload.personas[key].label) || key;
  }

  function resetSelectedOps() {
    const cur = d();
    state.selectedOps = new Set((cur.operator_corrections || []).map((_, i) => i));
  }

  function sortedAgents(cur) {
    const list = (cur.top_sources || []).slice();
    if (state.agentMetric === "tokens") {
      return list.sort((a, b) => (b.tokens - a.tokens) || (b.sessions - a.sessions));
    }
    return list.sort((a, b) => (b.sessions - a.sessions) || (b.tokens - a.tokens));
  }

  function sortedModels(cur) {
    const list = (cur.favorite_models || []).slice();
    if (state.modelMetric === "sessions") {
      return list.sort((a, b) => (b.sessions - a.sessions) || (b.tokens - a.tokens));
    }
    return list.sort((a, b) => (b.tokens - a.tokens) || (b.sessions - a.sessions));
  }

  function showToast(msg) {
    const el = document.getElementById("toast-msg");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-shown");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.remove("is-shown"), 2600);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(okMsg), () => showToast(okMsg));
    } else {
      showToast(okMsg);
    }
  }

  function handleUsageFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const persona = usageJsonToPersona(parsed);
        payload.personas["local-upload"] = persona;
        state.persona = "local-upload";
        state.index = 0;
        resetSelectedOps();
        renderApp();
        showToast(t(
          "已在浏览器本地解析 usage.json（0 字节上传）",
          "Loaded usage.json locally in browser (0 bytes uploaded)"
        ));
      } catch (_err) {
        showToast(t(
          "无法解析该文件：请先运行 " + USAGE_EXPORT_CMD,
          "Invalid file: run " + USAGE_EXPORT_CMD + " first"
        ));
      }
    };
    reader.onerror = () => {
      showToast(t("读取本地文件失败，请重试", "Failed to read local file"));
    };
    reader.readAsText(file);
  }

  function triggerFilePicker() {
    const input = document.getElementById("usage-file-input");
    if (!input) return;
    input.value = "";
    input.click();
  }

  function bindDropTarget(el) {
    if (!el) return;
    el.addEventListener("dragover", e => {
      e.preventDefault();
      el.classList.add("is-dragover");
    });
    el.addEventListener("dragleave", () => {
      el.classList.remove("is-dragover");
    });
    el.addEventListener("drop", e => {
      e.preventDefault();
      el.classList.remove("is-dragover");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleUsageFile(file);
    });
  }

  function setView(nextView, anchorId) {
    state.view = nextView === "report" ? "report" : "recap";
    const targetHash = state.view === "report" ? "#report" : "#recap";
    if (location.hash !== targetHash) {
      history.replaceState(null, "", targetHash);
    }
    renderApp();
    if (state.view === "report" && anchorId) {
      const target = document.getElementById(anchorId);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  function syncDocMeta() {
    const cur = d();
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
    document.title = t("Recall " + cur.year + " 年度回顾", "Recall Recap '" + String(cur.year).slice(-2));
  }

  function toggleLang() {
    state.lang = state.lang === "zh" ? "en" : "zh";
    syncDocMeta();
    renderApp();
  }

  function toggleTheme() {
    const dark = document.documentElement.dataset.theme !== "dark";
    if (dark) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    renderApp();
  }

  function setPersona(p) {
    if (!payload.personas[p]) return;
    state.persona = p;
    resetSelectedOps();
    syncDocMeta();
    renderApp();
  }

  function go(nextIndex) {
    if (nextIndex < 0) nextIndex = 0;
    if (nextIndex >= TOTAL) nextIndex = 0;
    state.index = nextIndex;
    renderRecap();
  }`;
