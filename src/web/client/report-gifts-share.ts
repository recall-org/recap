export const CLIENT_REPORT_GIFTS_SHARE = String.raw`  function renderReportGiftsShareHtml(r) {
    const { cur, nextYear, tb, agents, favModel, ln, hasNight, lostAll, opsAll, q4All } = r;
    return (
      '<section class="rep-section" id="sec-gifts">' +
        '<div class="rep-sec-head">' +
          "<div>" +
            '<div class="kicker">06 / ' + t("带进 " + nextYear + " 的真礼物", "GIFTS TO CARRY INTO " + nextYear) + "</div>" +
            '<h2 class="rep-title">' + t("复活沉睡原型 · 导出品味纠偏胶囊", "Resurrect Lost Prototypes & Export Operator Voice") + "</h2>" +
          "</div>" +
          '<div style="display:flex; align-items:center; gap:6px;">' +
            '<span class="mono" style="font-size:11px; color:var(--muted);">' + t("接棒 CLI:", "Target CLI:") + "</span>" +
            '<span class="mini-seg">' +
              ["codex", "claude", "grok"].map(c => '<button type="button" data-hcli="' + c + '" aria-pressed="' + (state.handoffCli === c) + '">' + c + "</button>").join("") +
            "</span>" +
          "</div>" +
        "</div>" +
        '<div class="rep-grid-2">' +
          '<div class="rep-panel">' +
            '<div class="rep-panel-head">' +
              '<span class="rep-panel-title">' + t("沉睡原型档案（共 " + lostAll.length + " 个）", "Lost Prototypes Archive (" + lostAll.length + ")") + "</span>" +
              '<span class="mono" style="font-size:11px; color:var(--muted);">' + t("一键复制 handoff 命令", "1-click handoff command") + "</span>" +
            "</div>" +
            '<div class="gift-list" style="margin-top:2px;">' +
              (lostAll.length > 0
                ? lostAll.map((lpItem, i) => (
                    '<div class="gift-item" style="align-items:flex-start;">' +
                      '<div class="gift-info">' +
                        '<span class="gift-name">' + renderRedactStrip("project", lpItem.project, "██████") + "</span>" +
                        '<span class="gift-sub">' + esc(lpItem.date_range) + " · " + t("沉睡 " + lpItem.days_dormant + " 天", lpItem.days_dormant + "d dormant") + " · " + lpItem.sessions + " " + t("会话", "sess") + " · " + lpItem.messages.toLocaleString() + " " + t("消息", "msgs") + "</span>" +
                        '<span class="gift-sub" style="margin-top:3px; color:var(--ink-soft);">“' + esc(clip(lpItem.opening_prompt, 72)) + "”</span>" +
                      "</div>" +
                      '<button type="button" class="tap-btn is-primary" data-rrevive="' + i + '">' + t("复活 ↗", "Revive ↗") + "</button>" +
                    "</div>"
                  )).join("")
                : '<span class="mono" style="font-size:12px; color:var(--muted);">' + t("运行本机 CLI 扫描沉睡原型", "Run local CLI to detect dormant prototypes") + "</span>") +
            "</div>" +
            '<div style="margin-top:8px;">' +
              '<div class="mono" style="font-size:11px; color:var(--muted); font-weight:700; margin-bottom:6px;">' + t("Q4 未完待续线程", "UNFINISHED Q4 THREADS") + "</div>" +
              (q4All.length > 0
                ? q4All.map(u => (
                    '<div class="gift-item" style="margin-bottom:6px;">' +
                      '<div class="gift-info">' +
                        '<span class="gift-name">' + renderRedactStrip("project", u.project, "██████") + " · " + esc(u.source) + "</span>" +
                        '<span class="gift-sub">' + esc(clip(u.title, 62)) + "</span>" +
                      "</div>" +
                      '<span class="mono" style="font-size:11px; color:var(--muted);">' + u.messages + " msg</span>" +
                    "</div>"
                  )).join("")
                : '<span class="mono" style="font-size:12px; color:var(--muted);">—</span>') +
            "</div>" +
          "</div>" +
          '<div class="rep-panel">' +
            '<div class="rep-panel-head">' +
              '<span class="rep-panel-title">' + t(cur.year + " 品味纠偏胶囊（勾选导出）", "Operator Voice Capsule") + "</span>" +
              (opsAll.length > 0 ? '<button type="button" class="tap-btn is-primary" id="rep-dl-md">' + t("导出 .md", "Export .md") + "</button>" : "") +
            "</div>" +
            '<div class="op-list">' +
              (opsAll.length > 0
                ? opsAll.map((c, idx) => (
                    '<label class="op-item">' +
                      '<input type="checkbox" data-opidx="' + idx + '" ' + (state.selectedOps.has(idx) ? "checked" : "") + ">" +
                      "<div>" +
                        '<div class="mono" style="font-size:10.5px; color:var(--muted);">' + esc(c.date) + " · " + esc(c.source) + "</div>" +
                        "<div>“" + esc(c.text) + "”</div>" +
                      "</div>" +
                    "</label>"
                  )).join("")
                : '<span class="mono" style="font-size:12px; color:var(--muted);">' + t("运行本机 CLI 提取你的纠偏原话", "Run local CLI to extract operator corrections") + "</span>") +
            "</div>" +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="rep-section" id="sec-share">' +
        '<div class="rep-sec-head"><div>' +
          '<div class="kicker">07 / ' + t("X 高清战报工坊 & 热敏纪念小票", "X SHARE STUDIO & THERMAL RECEIPT") + "</div>" +
          '<h2 class="rep-title">' + t("随当前语言生成高清 PNG 并直达 X", "Language-Synced HD PNG Card & Printable Receipt") + "</h2>" +
        "</div></div>" +
        '<div class="rep-grid-2">' +
          '<div class="rep-panel">' +
            '<div class="ratio-row" style="margin-top:0;">' +
              '<button type="button" class="ratio-btn" data-rratio="16:9" aria-pressed="' + (state.ratio === "16:9") + '">' + t("X 横图 16:9 (2400×1350)", "X Wide 16:9 (2400×1350)") + "</button>" +
              '<button type="button" class="ratio-btn" data-rratio="4:5" aria-pressed="' + (state.ratio === "4:5") + '">' + t("手机竖图 4:5 (2160×2700)", "Portrait 4:5 (2160×2700)") + "</button>" +
            "</div>" +
            '<div class="canvas-frame"><canvas id="report-share-canvas" style="max-height:320px;" aria-label="X Share PNG preview"></canvas></div>' +
            '<div class="privacy-chips">' +
              '<button type="button" class="priv-chip" data-priv="voice" aria-pressed="' + state.revealVoice + '">' + (state.revealVoice ? t("✓ 亮出口头禅", "✓ Reveal Voice") : t("██ 隐藏口头禅", "██ Redact Voice")) + "</button>" +
              '<button type="button" class="priv-chip" data-priv="project" aria-pressed="' + state.revealProject + '">' + (state.revealProject ? t("✓ 亮出项目名", "✓ Reveal Repos") : t("██ 隐藏项目名", "██ Redact Repos")) + "</button>" +
              '<button type="button" class="priv-chip" data-priv="tokens" aria-pressed="' + state.revealTokens + '">' + (state.revealTokens ? t("✓ 显示 Token 量", "✓ Reveal Tokens") : t("██ 隐藏 Token 量", "██ Redact Tokens")) + "</button>" +
            "</div>" +
            '<div class="x-actions" style="margin-top:4px;">' +
              '<button type="button" class="x-btn-main" id="rep-share-x">' + t("复制高清 PNG 并去 X 发帖 ↗", "Copy HD PNG & Post on X ↗") + "</button>" +
              '<button type="button" class="x-btn-sub" id="rep-save-png">' + t("下载高清 PNG / 系统分享", "Download HD PNG / Share") + "</button>" +
            "</div>" +
          "</div>" +
          '<div class="rep-panel" style="justify-content:space-between;">' +
            '<div class="receipt-paper">' +
              '<div style="text-align:center; font-weight:800; letter-spacing:0.06em;">' + t("RECALL " + cur.year + " 本机年度小票", "RECALL " + cur.year + " LOCAL RECEIPT") + "</div>" +
              '<div style="text-align:center; font-size:11px; color:#666;">' + esc(cur.date_window) + " · " + cur.hosts_count + " " + t("台设备", "HOSTS") + "</div>" +
              '<div class="receipt-divider"></div>' +
              '<div class="receipt-row"><span>' + t("总会话数", "TOTAL SESSIONS") + "</span><strong>" + cur.total_sessions.toLocaleString() + "</strong></div>" +
              '<div class="receipt-row"><span>' + t("总 TOKEN 量", "TOTAL TOKENS") + "</span>" + renderRedactStrip("tokens", fmtTokens(tb.total_tokens), "████████") + "</div>" +
              '<div class="receipt-row"><span>' + t("缓存复用率", "CACHE REUSE") + "</span><strong>" + cur.cache_reuse_pct + "%</strong></div>" +
              '<div class="receipt-row"><span>' + t("活跃 / 连续", "ACTIVE / STREAK") + "</span><strong>" + cur.active_days + "d / " + cur.longest_streak + "d</strong></div>" +
              '<div class="receipt-row"><span>' + t("主力 AGENT", "TOP AGENT") + "</span><strong>" + esc((agents[0] && agents[0].source) || "-") + "</strong></div>" +
              '<div class="receipt-row"><span>' + t("最爱模型", "FAVORITE MODEL") + "</span><strong>" + esc(favModel.model) + "</strong></div>" +
              '<div class="receipt-row"><span>' + t("年度口头禅", "TOP PHRASE") + "</span>" + ((cur.top_catchphrases && cur.top_catchphrases[0]) ? renderRedactStrip("voice", "“" + cur.top_catchphrases[0].text + "” (" + cur.top_catchphrases[0].count + "×)", "████████") : "<strong>—</strong>") + "</div>" +
              '<div class="receipt-row"><span>' + t("最长通宵项目", "LONGEST NIGHT") + "</span>" + (hasNight ? renderRedactStrip("project", ln.duration_label + " · " + ln.project, "████████") : "<strong>—</strong>") + "</div>" +
              '<div class="receipt-divider"></div>' +
              '<div class="receipt-row"><span>' + t("虚假美元估算", "SYNTHETIC USD") + "</span><strong>$0.00</strong></div>" +
              '<div class="receipt-row"><span>' + t("云端上传字节", "BYTES UPLOADED") + "</span><strong>0 B</strong></div>" +
              '<div class="receipt-barcode"></div>' +
              '<div style="text-align:center; font-size:10.5px; color:#666;">' + t("点击黑色遮罩条即可实时撕开或打码", "Click any strip above to toggle redaction") + "</div>" +
            "</div>" +
            '<button type="button" class="x-btn-sub" id="btn-copy-receipt">' + t("复制纯文本热敏小票 (ASCII)", "Copy Plain-Text Receipt (ASCII)") + "</button>" +
          "</div>" +
        "</div>" +
      "</section>" +
      '<footer class="report-colophon">' +
        t("本地优先 · 0 字节上传 · 由开源 Recall 驱动 · ", "Local-first · 0 bytes uploaded · Powered by open-source Recall · ") +
        '<a class="colophon-star" href="' + RECALL_REPO_URL + '" target="_blank" rel="noopener noreferrer">★ Star samzong/Recall on GitHub ↗</a>' +
      "</footer>"
    );
  }`;
