export const CLIENT_DECK_CHROME = String.raw`  function renderDemoCalloutHtml(isReport) {
    return (
      '<div class="demo-callout ' + (isReport ? "is-report" : "") + '" data-demo-drop="1">' +
        '<div class="demo-callout-copy">' +
          '<span class="demo-badge-line">● ' + t("示例模式 · 100% 本地预览（0 字节上传）", "DEMO MODE · 100% LOCAL PREVIEW (0 BYTES UPLOADED)") + "</span>" +
          '<span class="demo-sub-line">' + t(
            "本地 CLI 生成完整 8 页；或点下方命令复制导出后拖入：",
            "Run local CLI for all 8 cards, or copy command to export &amp; drop:"
          ) + "</span>" +
          '<button type="button" class="demo-export-bar" data-copy-usage="1" title="' + esc(USAGE_EXPORT_CMD) + '">' +
            '<span class="demo-export-code">' + esc(USAGE_EXPORT_CMD) + "</span>" +
            '<span class="demo-export-tag">' + t("复制", "Copy") + "</span>" +
          "</button>" +
        "</div>" +
        '<div class="demo-actions">' +
          '<button type="button" class="demo-cmd-btn" data-copy-cli="1">⌘ ' + CLI_CMD + "</button>" +
          '<button type="button" class="demo-drop-btn" data-pick-usage="1">' + t("导入本地 usage.json 预览", "Drop local usage.json") + "</button>" +
        "</div>" +
      "</div>"
    );
  }

  function wireDemoControls(root) {
    if (!root) return;
    root.querySelectorAll("[data-copy-cli]").forEach(btn => {
      btn.addEventListener("click", () => {
        copyText(CLI_CMD, t("已复制：" + CLI_CMD, "Copied: " + CLI_CMD));
      });
    });
    root.querySelectorAll("[data-copy-usage]").forEach(btn => {
      btn.addEventListener("click", () => {
        copyText(USAGE_EXPORT_CMD, t("已复制：" + USAGE_EXPORT_CMD, "Copied: " + USAGE_EXPORT_CMD));
      });
    });
    root.querySelectorAll("[data-pick-usage]").forEach(btn => {
      btn.addEventListener("click", triggerFilePicker);
    });
    root.querySelectorAll("[data-demo-drop]").forEach(el => {
      bindDropTarget(el);
    });
  }

  function renderRecapChrome() {
    const cur = d();
    const isDark = document.documentElement.dataset.theme === "dark";
    const bars = document.getElementById("progress-bars");
    bars.innerHTML = Array.from({ length: TOTAL }, (_, i) => {
      const cls = i < state.index ? "prog-seg is-done" : i === state.index ? "prog-seg is-active" : "prog-seg";
      return '<button type="button" class="' + cls + '" data-goto="' + i + '" role="tab" aria-selected="' + (i === state.index) + '" aria-label="' + t("第 " + (i + 1) + " 页", "Card " + (i + 1)) + '"><span class="prog-track"><span class="prog-fill"></span></span></button>';
    }).join("");
    bars.querySelectorAll("[data-goto]").forEach(btn => {
      btn.addEventListener("click", () => go(Number(btn.dataset.goto)));
    });

    const mobileDemoBar = document.getElementById("mobile-demo-bar");
    if (mobileDemoBar) {
      mobileDemoBar.classList.toggle("is-hidden", !isDemoMode());
      if (isDemoMode()) {
        mobileDemoBar.innerHTML =
          '<span>DEMO</span>' +
          '<span class="mobile-demo-actions">' +
            '<button type="button" class="mobile-demo-btn" data-copy-cli="1" title="' + esc(CLI_CMD) + '">⌘ npx</button>' +
            '<button type="button" class="mobile-demo-btn" data-copy-usage="1" title="' + esc(USAGE_EXPORT_CMD) + '">' + t("⌘ 导出命令", "⌘ Export cmd") + "</button>" +
            '<button type="button" class="mobile-demo-btn is-accent" data-pick-usage="1">' + t("导入 usage.json", "Drop usage.json") + "</button>" +
          "</span>";
        wireDemoControls(mobileDemoBar);
      }
    }

    document.getElementById("brand-title").textContent = "RECALL '" + String(cur.year).slice(-2);
    const brandLink = document.getElementById("deck-brand-link");
    if (brandLink) brandLink.title = t("在 GitHub 给 Recall 点 Star", "Star recall-org/Recall on GitHub");
    document.getElementById("btn-open-report").textContent = t("完整版", "Web");
    document.getElementById("btn-lang").textContent = state.lang === "zh" ? "EN" : "中文";
    document.getElementById("btn-theme").textContent = isDark ? t("亮", "Light") : t("暗", "Dark");
    document.getElementById("btn-jump-x").textContent = t("发 X", "Share X");

    document.getElementById("page-counter").textContent = (state.index + 1) + " / " + TOTAL;
    document.getElementById("btn-prev").textContent = t("← 上一页", "← Prev");
    document.getElementById("btn-prev").disabled = state.index === 0;
    document.getElementById("desk-prev").disabled = state.index === 0;
    document.getElementById("btn-next").textContent = state.index === TOTAL - 1
      ? t("↺ 重播", "↺ Replay")
      : t("下一页 →", "Next →");
    document.getElementById("desk-report-cta").textContent = t(
      "☷ 切换到完整网页年度报告（7 章全景数据 · 365天热力图 · 热敏小票）→",
      "☷ Open Full Web Report (7 Chapters · 365d Heatmap · Receipt) →"
    );

    const demoSlot = document.getElementById("recap-demo-slot");
    if (demoSlot) {
      demoSlot.classList.toggle("is-hidden", !isDemoMode());
      if (isDemoMode()) {
        demoSlot.innerHTML = renderDemoCalloutHtml(false);
        wireDemoControls(demoSlot);
      } else {
        demoSlot.innerHTML = "";
      }
    }

    const keys = Object.keys(payload.personas || {});
    const edgeEl = document.getElementById("edge-switcher");
    if (edgeEl) {
      if (keys.length <= 1) {
        edgeEl.classList.add("is-hidden");
        edgeEl.innerHTML = "";
      } else {
        edgeEl.classList.remove("is-hidden");
        edgeEl.innerHTML =
          '<span id="edge-label">' + t("视角:", "View:") + "</span>" +
          keys.map(k => '<button type="button" class="edge-pill" data-persona="' + esc(k) + '" aria-pressed="' + (k === state.persona) + '">' + esc(personaLabel(k)) + "</button>").join("");
        edgeEl.querySelectorAll("[data-persona]").forEach(btn => {
          btn.addEventListener("click", () => setPersona(btn.dataset.persona));
        });
      }
    }

    const colophonEl = document.getElementById("deck-colophon");
    if (colophonEl) {
      colophonEl.innerHTML =
        t("由开源 Recall 驱动 · ", "Powered by open-source Recall · ") +
        '<a class="colophon-star" href="' + RECALL_REPO_URL + '" target="_blank" rel="noopener noreferrer">★ Star on GitHub ↗</a>';
    }
  }`;
