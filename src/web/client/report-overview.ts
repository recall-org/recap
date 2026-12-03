export const CLIENT_REPORT_OVERVIEW = String.raw`  function renderReportOverviewHtml(r) {
    const { cur, tb, mArr, maxM, peakM, mNames, segs, totSafe, keys } = r;
    return (
      (isDemoMode() ? renderDemoCalloutHtml(true) : "") +
      '<div class="report-subbar">' +
        '<div class="mono" style="font-size:12px; color:var(--muted);">' +
          esc(cur.date_window) + " · " + cur.hosts_count + " " + t("台本机设备", "local hosts") + " · " + t("只读提取耗时", "read-only extract") + " " + payload.extracted_seconds + "s" +
        "</div>" +
        (keys.length > 1
          ? '<div class="edge-switcher"><span>' + t("视角:", "Persona:") + "</span>" +
              keys.map(p => '<button type="button" class="edge-pill" data-rpersona="' + esc(p) + '" aria-pressed="' + (state.persona === p) + '">' + esc(personaLabel(p)) + "</button>").join("") +
            "</div>"
          : "") +
      "</div>" +
      (cur.coverage_warning ? '<div class="notice-banner" style="margin-top:0;">' + esc(cur.coverage_warning) + "</div>" : "") +

      '<section class="rep-section" id="sec-overview">' +
        '<div class="rep-sec-head"><div>' +
          '<div class="kicker">01 / ' + t("年度全景 & TOKEN 解剖", "YEAR OVERVIEW & TOKEN ANATOMY") + "</div>" +
          '<h1 class="rep-title">' + t(cur.year + " 年，你和 " + cur.agents_count + " 个 AI 并肩写下了这些真实记录", cur.year + " across " + cur.agents_count + " local AI coding agents") + "</h1>" +
          '<p class="rep-sub">' + t("所有数字来自本机 Recall 真实记录，按 Recall TokenTotals 口径统计，0 字节上传云端。", "Computed locally from Recall using Recall's exact TokenTotals rollup formula. Zero cloud uploads.") + "</p>" +
        "</div></div>" +
        '<div class="kpi-grid-6">' +
          '<div class="kpi-card"><span class="kpi-num">' + cur.total_sessions.toLocaleString() + '</span><span class="kpi-lbl">' + t("总会话数", "Total Sessions") + "</span></div>" +
          '<div class="kpi-card is-highlight"><span class="kpi-num">' + fmtTokens(tb.total_tokens) + '</span><span class="kpi-lbl">' + t("总 Token 用量", "Total Tokens") + "</span></div>" +
          '<div class="kpi-card"><span class="kpi-num">' + cur.active_days + '</span><span class="kpi-lbl">' + t("活跃天数", "Active Days") + "</span></div>" +
          '<div class="kpi-card"><span class="kpi-num">' + cur.longest_streak + 'd</span><span class="kpi-lbl">' + t("最长连续", "Longest Streak") + "</span></div>" +
          '<div class="kpi-card"><span class="kpi-num">' + cur.agents_count + " / " + tb.models_count + '</span><span class="kpi-lbl">' + t("Agent / 模型数", "Agents / Models") + "</span></div>" +
          '<div class="kpi-card"><span class="kpi-num">' + cur.cache_reuse_pct + '%</span><span class="kpi-lbl">' + t("缓存复用率", "Cache Reuse") + "</span></div>" +
        "</div>" +
        '<div class="anatomy-box">' +
          '<div class="rep-panel-head">' +
            '<strong style="font-size:13.5px;">' + t("Token 构成拆解（输入 / 缓存 / 输出 / 推理）", "Token Breakdown (Input / Cache / Output / Reasoning)") + "</strong>" +
            '<span class="mono" style="font-size:11.5px; color:var(--muted);">' + t("不编造虚假美元账单 · $0.00 synthetic USD", "Zero synthetic USD guessing") + "</span>" +
          "</div>" +
          '<div class="anatomy-bar">' +
            segs.map(s => '<span class="anatomy-seg" style="width:' + Math.max(s.val > 0 ? 1 : 0, (s.val / totSafe * 100)).toFixed(2) + "%; background-color:" + s.color + ';" title="' + s.key + ": " + fmtTokens(s.val) + '"></span>').join("") +
          "</div>" +
          '<div class="anatomy-legend">' +
            segs.map(s => '<span class="legend-item"><span class="legend-swatch" style="background-color:' + s.color + ';"></span><span>' + s.key + ": <strong>" + fmtTokens(s.val) + "</strong> (" + (s.val / totSafe * 100).toFixed(1) + "%)</span></span>").join("") +
          "</div>" +
        "</div>" +
        '<div class="rep-grid-2">' +
          '<div class="rep-panel">' +
            '<div class="rep-panel-head">' +
              '<span class="rep-panel-title">' + t("12 个月趋势", "12-Month Trend") + "</span>" +
              '<span class="mini-seg">' +
                '<button type="button" data-rmmetric="sessions" aria-pressed="' + (state.monthMetric === "sessions") + '">' + t("按会话数", "Sessions") + "</button>" +
                '<button type="button" data-rmmetric="tokens" aria-pressed="' + (state.monthMetric === "tokens") + '">' + t("按 Token", "Tokens") + "</button>" +
              "</span>" +
            "</div>" +
            '<div class="month-bars-lg">' +
              mArr.map((v, i) => (
                '<div class="mbar-col">' +
                  '<span class="mbar-val">' + (v > 0 ? (state.monthMetric === "tokens" ? fmtTokensCompact(v) : (v >= 1000 ? (v / 1000).toFixed(1) + "k" : v)) : "") + "</span>" +
                  '<div class="mbar-fill ' + (i === peakM ? "is-peak" : "") + '" style="height:' + (v > 0 ? Math.max(6, Math.round(v / maxM * 96)) : 3) + 'px"></div>' +
                  '<span class="mbar-lbl">' + mNames[i] + "</span>" +
                "</div>"
              )).join("") +
            "</div>" +
          "</div>" +
          '<div class="rep-panel">' +
            '<div class="rep-panel-head">' +
              '<span class="rep-panel-title">' + t("365 天活跃热力日历", "365-Day Activity Heatmap") + "</span>" +
              '<span class="mono" style="font-size:11px; color:var(--muted);">' + cur.active_days + " / 365</span>" +
            "</div>" +
            '<div class="heatmap-wrap"><div class="heatmap-grid" id="heatmap-grid">' + buildHeatmapHtml(cur) + "</div></div>" +
            '<div class="heatmap-readout" id="heatmap-readout">' + t("悬停任意方格查看当天会话数与 Token 量", "Hover any day cell to inspect sessions & tokens") + "</div>" +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }`;
