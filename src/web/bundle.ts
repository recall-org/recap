import type { RewindPayload } from "../contracts/payload.js";
import { WEB_CLIENT_SCRIPT } from "./client-script.js";
import { WEB_STYLES } from "./styles.js";

export interface RenderBundleOptions {
  defaultLang?: "zh" | "en";
}

export function escapeEmbeddedJson(value: unknown): string {
  const raw = JSON.stringify(value);
  return raw
    .replace(/<\//g, "<\\/")
    .replace(/<!--/g, "\\u003c!--")
    .replace(/-->/g, "--\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function renderHtmlBundle(
  payload: RewindPayload,
  options?: RenderBundleOptions
): string {
  const defaultLang: "zh" | "en" = options?.defaultLang === "en" ? "en" : "zh";
  const htmlLang = defaultLang === "en" ? "en" : "zh-CN";
  const defaultPersona =
    payload.personas[payload.default_persona] ??
    Object.values(payload.personas)[0];
  const year = defaultPersona ? defaultPersona.year : new Date().getFullYear();
  const shortYear = String(year).slice(-2);
  const title =
    defaultLang === "en"
      ? `Recall Recap '${shortYear}`
      : `Recall ${year} 年度回顾`;
  const isDemo = payload.mode === "demo";
  const embeddedJson = escapeEmbeddedJson(payload);

  const recallRepoUrl = "https://github.com/recall-org/Recall";
  const escapedUsageCmd = "recall usage --json --project all --time all &gt; usage.json";
  const initialDemoSlot = isDemo
    ? `<div id="recap-demo-slot"><div class="demo-callout" data-demo-drop="1"><div class="demo-callout-copy"><span class="demo-badge-line">● ${
        defaultLang === "en"
          ? "DEMO MODE · 100% LOCAL PREVIEW (0 BYTES UPLOADED)"
          : "示例模式 · 100% 本地预览（0 字节上传）"
      }</span><span class="demo-sub-line">${
        defaultLang === "en"
          ? "Run local CLI for all 8 cards, or copy command to export &amp; drop:"
          : "本地 CLI 生成完整 8 页；或点下方命令复制导出后拖入："
      }</span><button type="button" class="demo-export-bar" data-copy-usage="1" title="${escapedUsageCmd}"><span class="demo-export-code">${escapedUsageCmd}</span><span class="demo-export-tag">${
        defaultLang === "en" ? "Copy" : "复制"
      }</span></button></div><div class="demo-actions"><button type="button" class="demo-cmd-btn" data-copy-cli="1">⌘ npx @recall-org/recap</button><button type="button" class="demo-drop-btn" data-pick-usage="1">${
        defaultLang === "en" ? "Drop local usage.json" : "导入本地 usage.json 预览"
      }</button></div></div></div>`
    : `<div id="recap-demo-slot" class="is-hidden"></div>`;

  const fileInputMarkup = isDemo
    ? `<input type="file" id="usage-file-input" class="is-hidden" accept=".json,application/json">`
    : "";

  return `<!DOCTYPE html>
<html lang="${htmlLang}" data-default-lang="${defaultLang}" data-mode="${payload.mode}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<style>
${WEB_STYLES}
</style>
</head>
<body>
<div class="stage-shell" id="recap-shell" data-mode="${payload.mode}">
  <div class="deck-row">
    <button type="button" class="side-arrow" id="desk-prev" aria-label="Previous card">‹</button>
    <div class="phone-deck" id="phone-deck">
      <div class="deck-top">
        <div class="mobile-demo-bar${isDemo ? "" : " is-hidden"}" id="mobile-demo-bar"></div>
        <div class="progress-bars" id="progress-bars" role="tablist" aria-label="Recap progress"></div>
        <div class="top-bar">
          <a class="brand-pill" id="deck-brand-link" href="${recallRepoUrl}" target="_blank" rel="noopener noreferrer" title="${defaultLang === "en" ? "Star recall-org/Recall on GitHub" : "在 GitHub 给 Recall 点 Star"}">
            <span class="brand-dot"></span>
            <span id="brand-title">RECALL '${shortYear}</span>
          </a>
          <div class="top-actions">
            <button type="button" class="mini-pill" id="btn-open-report">${defaultLang === "en" ? "Web" : "完整版"}</button>
            <button type="button" class="mini-pill" id="btn-lang">${defaultLang === "en" ? "中文" : "EN"}</button>
            <button type="button" class="mini-pill" id="btn-theme">${defaultLang === "en" ? "Dark" : "暗"}</button>
            <button type="button" class="mini-pill is-accent" id="btn-jump-x">${defaultLang === "en" ? "Share X" : "发 X"}</button>
          </div>
        </div>
      </div>

      <main class="slide-viewport" id="slide-viewport" aria-live="polite"></main>

      <div class="deck-bottom">
        <button type="button" class="nav-btn" id="btn-prev">${defaultLang === "en" ? "← Prev" : "← 上一页"}</button>
        <span class="page-counter" id="page-counter">1 / 8</span>
        <button type="button" class="nav-btn is-next" id="btn-next">${defaultLang === "en" ? "Next →" : "下一页 →"}</button>
      </div>
    </div>
    <button type="button" class="side-arrow" id="desk-next" aria-label="Next card">›</button>
  </div>

  <div class="desk-dock">
    ${initialDemoSlot}
    <button type="button" class="desk-report-cta" id="desk-report-cta">${defaultLang === "en" ? "☷ Open Full Web Report →" : "☷ 切换到完整网页年度报告 →"}</button>
    <div class="edge-switcher" id="edge-switcher" aria-label="Persona switcher"></div>
    <div class="deck-colophon" id="deck-colophon">${defaultLang === "en" ? "Powered by open-source Recall · " : "由开源 Recall 驱动 · "}<a class="colophon-star" href="${recallRepoUrl}" target="_blank" rel="noopener noreferrer">★ Star on GitHub ↗</a></div>
  </div>
</div>

<div class="report-shell is-hidden" id="report-shell" data-mode="${payload.mode}">
  <header class="report-header">
    <div class="report-header-inner">
      <div style="display:flex; align-items:center; gap:12px;">
        <a class="brand-pill" id="rep-brand-link" style="font-size:12px; color:var(--ink);" href="${recallRepoUrl}" target="_blank" rel="noopener noreferrer" title="${defaultLang === "en" ? "Star recall-org/Recall on GitHub" : "在 GitHub 给 Recall 点 Star"}">
          <span class="brand-dot"></span>
          <span id="rep-brand-title">RECALL RECAP '${shortYear}</span>
        </a>
        <div class="view-switch" role="group" aria-label="View mode">
          <button type="button" id="rep-sw-recap" aria-pressed="false">${defaultLang === "en" ? "▣ Recap Cards" : "▣ Recap 卡片"}</button>
          <button type="button" id="rep-sw-report" aria-pressed="true">${defaultLang === "en" ? "☷ Full Web Report" : "☷ 完整网页版"}</button>
        </div>
      </div>

      <nav class="report-nav-links" id="rep-nav-links" aria-label="Chapters"></nav>

      <div class="top-actions">
        <button type="button" class="mini-pill" id="rep-lang-btn">${defaultLang === "en" ? "中文" : "EN"}</button>
        <button type="button" class="mini-pill" id="rep-theme-btn">${defaultLang === "en" ? "Dark" : "暗色"}</button>
        <button type="button" class="mini-pill is-accent" id="rep-share-btn">${defaultLang === "en" ? "Share to X" : "分享到 X"}</button>
      </div>
    </div>
  </header>

  <main class="report-main" id="report-main"></main>
</div>

${fileInputMarkup}
<div class="toast-msg" id="toast-msg" role="status" aria-live="polite"></div>

<script id="rewind-payload" type="application/json">${embeddedJson}</script>
<script>
${WEB_CLIENT_SCRIPT}
</script>
</body>
</html>`;
}
