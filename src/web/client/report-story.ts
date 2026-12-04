export const CLIENT_REPORT_STORY = String.raw`  function renderReportStoryHtml(r) {
    const { cur, fp, lp, hasPrompts, voiceList, hArr, maxH, cs, ln, hf, hasNight } = r;
    const nightAgents = ln.agents || [];
    const nightRepoHtml = renderRedactStrip("project", ln.project, "████████");
    const nightSubZh = nightAgents.length > 1
      ? "在 " + nightRepoHtml + " 中跨 " + nightAgents.length + " 个 AI CLI（" + esc(nightAgents.join(" / ")) + "），连续 " + ln.sessions + " 个会话、" + ln.messages.toLocaleString() + " 条消息。"
      : (nightAgents.length === 1
          ? "在 " + nightRepoHtml + " 中使用 " + esc(nightAgents[0]) + " 连续 " + ln.sessions + " 个会话、" + ln.messages.toLocaleString() + " 条消息。"
          : "在 " + nightRepoHtml + " 中连续 " + ln.sessions + " 个会话、" + ln.messages.toLocaleString() + " 条消息。");
    const nightSubEn = nightAgents.length > 1
      ? "Across " + nightAgents.length + " AI CLIs (" + esc(nightAgents.join(", ")) + ") in " + nightRepoHtml + " — " + ln.sessions + " sessions, " + ln.messages.toLocaleString() + " messages."
      : (nightAgents.length === 1
          ? "With " + esc(nightAgents[0]) + " in " + nightRepoHtml + " — " + ln.sessions + " sessions, " + ln.messages.toLocaleString() + " messages."
          : "In " + nightRepoHtml + " — " + ln.sessions + " sessions, " + ln.messages.toLocaleString() + " messages.");
    return (
      '<section class="rep-section" id="sec-bookends">' +
        '<div class="rep-sec-head">' +
          "<div>" +
            '<div class="kicker">03 / ' + t("首尾两句话 & 提示词演进", "THE BOOKENDS & PROMPT EVOLUTION") + "</div>" +
            '<h2 class="rep-title">' + t("开年第一句与岁末最新一句", "Opening prompt vs. latest prompt") + "</h2>" +
          "</div>" +
          (hasPrompts ? '<button type="button" class="tap-btn is-primary" id="btn-type-replay">' + t("▶ 打字重放", "▶ Type Out Live") + "</button>" : "") +
        "</div>" +
        (hasPrompts
          ? '<div class="rep-grid-2">' +
              '<article class="quote-card is-start" style="padding:18px;">' +
                '<div class="quote-meta"><span>' + t("开篇", "OPENING") + " · " + esc(fp.date) + " " + esc(fp.time) + "</span><span>" + esc(fp.source) + (fp.project ? " · " + renderRedactStrip("project", fp.project, "██████") : "") + "</span></div>" +
                '<p class="quote-prose" id="bookend-first" style="font-size:15px; line-height:1.65;">“' + esc(fp.text) + "”</p>" +
              "</article>" +
              '<article class="quote-card is-end" style="padding:18px;">' +
                '<div class="quote-meta"><span>' + t("最新", "LATEST") + " · " + esc(lp.date) + " " + esc(lp.time) + "</span><span>" + esc(lp.source) + (lp.project ? " · " + renderRedactStrip("project", lp.project, "██████") : "") + "</span></div>" +
                '<p class="quote-prose" id="bookend-latest" style="font-size:15px; line-height:1.65;">“' + esc(lp.text) + "”</p>" +
              "</article>" +
            "</div>" +
            '<div class="anatomy-box"><div class="rep-panel-head">' +
              '<strong style="font-size:13.5px;">' + t("季度提示词中位字数变化", "Median Prompt Length by Quarter") + "</strong>" +
              '<span class="mono" style="font-size:11.5px; color:var(--muted);">' + (cur.prompt_compression || []).map(p => p.quarter + ": " + p.median_chars + " chars (n=" + p.samples + ")").join(" · ") + "</span>" +
            "</div></div>"
          : '<div class="anatomy-box"><span class="mono" style="font-size:12px; color:var(--muted);">' + t("usage.json 不包含提问文本；运行 " + CLI_CMD + " 在本机生成完整首尾对照。", "usage.json omits prompt text; run " + CLI_CMD + " locally for opening & latest prompts.") + "</span></div>") +
      "</section>" +

      '<section class="rep-section" id="sec-voice">' +
        '<div class="rep-sec-head">' +
          "<div>" +
            '<div class="kicker">04 / ' + t("人类原声口头禅 & 24 小时昼夜节律", "HUMAN VOICEPRINT & 24H CIRCADIAN RHYTHM") + "</div>" +
            '<h2 class="rep-title">' + t("你对 AI 敲得最多的真实指令", "Your most typed verbatim phrases") + "</h2>" +
          "</div>" +
          '<span class="mini-seg">' +
            '<button type="button" data-vfilter="all" aria-pressed="' + (state.voiceFilter === "all") + '">' + t("全天 24h", "All 24h") + "</button>" +
            '<button type="button" data-vfilter="night" aria-pressed="' + (state.voiceFilter === "night") + '">' + t("凌晨 00–05", "Midnight 00–05") + "</button>" +
          "</span>" +
        "</div>" +
        (voiceList.length > 0
          ? '<div class="keycap-grid">' +
              voiceList.map((v, i) => (
                '<div class="keycap ' + (i === 0 ? "is-top" : "") + '">' +
                  '<span class="keycap-meta">#' + (i + 1) + " · " + esc(v.top_source) + "</span>" +
                  '<span class="keycap-word">“' + esc(v.text) + "”</span>" +
                  '<span class="keycap-meta">' + v.count + "× · " + esc(v.extra) + "</span>" +
                "</div>"
              )).join("") +
            "</div>"
          : '<div class="anatomy-box"><span class="mono" style="font-size:12px; color:var(--muted);">' + t("usage.json 预览无原声词频；运行 " + CLI_CMD + " 解锁。", "Voiceprint keycaps require local CLI session indexing (" + CLI_CMD + ").") + "</span></div>") +
        '<div class="rep-panel">' +
          '<div class="rep-panel-head">' +
            '<span class="rep-panel-title">' + t("24 小时会话分布（橙色 = 凌晨 00–05）", "24-Hour Session Rhythm (Orange = Midnight 00–05)") + "</span>" +
            '<span class="mono" style="font-size:12px; color:var(--accent); font-weight:700;">' + t("午夜 commit 占比：" + cs.pct + "%（" + cs.night + "/" + cs.total + "）", "After-midnight commit rate: " + cs.pct + "% (" + cs.night + "/" + cs.total + ")") + "</span>" +
          "</div>" +
          '<div class="hour-bars">' +
            hArr.map((v, hr) => (
              '<div class="hbar-col" title="' + String(hr).padStart(2, "0") + ":00 — " + v.toLocaleString() + '">' +
                '<div class="hbar-fill ' + (hr < 6 ? "is-night" : "") + '" style="height:' + (v > 0 ? Math.max(4, Math.round(v / maxH * 88)) : 2) + 'px"></div>' +
                '<span class="hbar-lbl">' + (hr % 3 === 0 ? String(hr).padStart(2, "0") : "") + "</span>" +
              "</div>"
            )).join("") +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="rep-section is-dark-band" id="sec-night">' +
        '<div class="rep-sec-head">' +
          "<div>" +
            '<div class="kicker">05 / ' + t("最漫长的一夜 & 交锋最狠代码文件", "THE LONGEST NIGHT & HARDEST FILE") + "</div>" +
            '<h2 class="rep-title">' + (hasNight ? esc(ln.duration_label) + " · " + esc(ln.date) + " (" + esc(ln.window) + ")" : t("需本机 CLI 解锁通宵时间线", "Longest Night requires local CLI")) + "</h2>" +
            '<p class="rep-sub">' + (hasNight
              ? t(nightSubZh, nightSubEn)
              : t("usage.json 仅保留按天汇总；本机运行 " + CLI_CMD + " 重建暗房 6 节点时间线。", "usage.json only stores daily rollups; run " + CLI_CMD + " locally for the 6-beat darkroom timeline.")) + "</p>" +
          "</div>" +
          (hf.file
            ? '<div class="night-file-card" style="min-width:250px;">' +
                '<span class="mono" style="font-size:10.5px; color:var(--accent-soft); font-weight:700;">' + t("最硬核代码文件", "MOST CONTESTED FILE") + "</span>" +
                '<strong class="mono" style="font-size:15px;">' + renderRedactStrip("project", hf.repo + " / " + hf.file, "████████") + (!state.revealProject && hf.ext ? " (" + esc(hf.ext) + ")" : "") + "</strong>" +
                '<span class="mono" style="font-size:11.5px; color:var(--dark-muted);">' + hf.agents + " " + (hf.agents === 1 ? "Agent" : "Agents") + " · " + hf.sessions + " " + t("会话", "sessions") + " · " + esc(hf.span) + "</span>" +
              "</div>"
            : "") +
        "</div>" +
        '<div class="beat-list">' +
          (ln.beats || []).map(b => (
            '<article class="beat-card">' +
              '<div class="beat-head"><strong>' + esc(b.time) + "</strong><span>" + esc(b.source) + " · " + b.events + " ev</span></div>" +
              '<div class="beat-body">' + esc(b.snippet) + "</div>" +
            "</article>"
          )).join("") +
        "</div>" +
      "</section>"
    );
  }`;
