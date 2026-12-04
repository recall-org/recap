export const CLIENT_DECK_SLIDES_B = String.raw`  function renderRecapSlideB(cur, vp) {
    if (state.index === 3) {
      const top1 = (cur.top_catchphrases || [])[0];
      const rest = (cur.top_catchphrases || []).slice(1, 4);
      const cs = cur.commit_night_stat || { night: 0, total: 0, pct: 0 };
      if (!top1) {
        vp.innerHTML =
          "<div>" +
            '<div class="kicker">' + t("04 / 人类原声口头禅", "04 / HUMAN VOICEPRINT") + "</div>" +
            '<h1 class="slide-h1">' + t("需要本机会话索引解锁原声", "Session archive unlocks voiceprint") + "</h1>" +
            '<p class="lead-copy">' + t(
              "<code>usage.json</code> 仅包含 Token、模型与 Agent 汇总统计，不含你的提问原话。在本地终端运行以下命令即可离线生成完整口头禅与午夜习惯。",
              "<code>usage.json</code> contains token, model, and agent rollups without verbatim prompts. Run the local CLI to unlock catchphrases and after-midnight stats."
            ) + "</p>" +
          "</div>" +
          '<div class="callout-chip">' +
            '<span class="mono" style="font-size:11px; color:var(--accent); font-weight:700;">' + CLI_CMD + "</span>" +
            '<button type="button" class="tap-btn is-primary" data-copy-cli="1" style="margin-top:6px;">' + t("复制本地生成命令", "Copy local CLI command") + "</button>" +
          "</div>";
        wireDemoControls(vp);
        return true;
      }
      vp.innerHTML =
        "<div>" +
          '<div class="kicker">' + t("04 / 人类原声口头禅", "04 / HUMAN VOICEPRINT") + "</div>" +
          '<h1 class="slide-h1">' + t("你对 AI 敲得最多的一句话", "Your most typed phrase to AI") + "</h1>" +
          '<div class="voice-giant-card">' +
            '<span class="mono" style="font-size:10.5px; color:var(--accent-soft); font-weight:700;">#01 MOST TYPED IN ' + cur.year + "</span>" +
            '<div class="voice-giant-word">“' + esc(top1.text) + "”</div>" +
            '<span class="mono" style="font-size:12.5px;">' + t(
              top1.count + " 次 · 凌晨 00–05 点敲下 " + top1.night_count + " 次",
              top1.count + "x total · " + top1.night_count + "x between 00:00–05:00"
            ) + "</span>" +
          "</div>" +
          '<div class="voice-sub-list">' +
            rest.map((r, i) => (
              '<div class="voice-mini">' +
                "<strong>#" + (i + 2) + " " + esc(clip(r.text, 8)) + "</strong>" +
                "<span>" + r.count + "× · " + esc(clip(r.top_source, 9)) + "</span>" +
              "</div>"
            )).join("") +
          "</div>" +
        "</div>" +
        '<div class="callout-chip">' +
          '<span class="mono" style="font-size:10.5px; color:var(--accent); font-weight:700;">' + t("午夜习惯发现", "AFTER-MIDNIGHT PATTERN") + "</span>" +
          '<p style="font-size:13px; line-height:1.48;">' + t(
            "你直接敲下 <code>commit</code> 的时刻里，有 <strong>" + cs.pct + "%（" + cs.night + "/" + cs.total + "）</strong> 发生在凌晨 0 点之后。",
            "<strong>" + cs.pct + "% (" + cs.night + "/" + cs.total + ")</strong> of your bare <code>commit</code> prompts happened after midnight."
          ) + "</p>" +
        "</div>";
      return true;
    }

    if (state.index === 4) {
      const fp = cur.first_prompt || {};
      const lp = cur.latest_prompt || {};
      if (!fp.text && !lp.text) {
        vp.innerHTML =
          "<div>" +
            '<div class="kicker">' + t("05 / 首尾两句话", "05 / THE BOOKENDS") + "</div>" +
            '<h1 class="slide-h1">' + t("首尾原话仅在本机模式可用", "Bookend prompts require local CLI") + "</h1>" +
            '<p class="lead-copy">' + t(
              "浏览器导入的 <code>usage.json</code> 不包含提问正文，保护隐私同时只保留用量统计。运行本机 CLI 可查看年度首尾两句。",
              "Browser-imported <code>usage.json</code> omits prompt text by design. Run the local CLI to inspect your opening and latest prompts."
            ) + "</p>" +
          "</div>" +
          '<div class="callout-chip">' +
            '<span class="mono" style="font-size:11px; color:var(--accent); font-weight:700;">' + CLI_CMD + "</span>" +
            '<button type="button" class="tap-btn is-primary" data-copy-cli="1" style="margin-top:6px;">' + t("复制本地生成命令", "Copy local CLI command") + "</button>" +
          "</div>";
        wireDemoControls(vp);
        return true;
      }
      let spanNoteZh = "同一台机器，从年初第一问到岁末收官，完整记录都在本机。";
      let spanNoteEn = "Same local archive from opening question to year-end wrap-up.";
      if (fp.date && lp.date) {
        const diffDays = Math.max(0, Math.round((Date.parse(lp.date + "T00:00:00Z") - Date.parse(fp.date + "T00:00:00Z")) / 86400000));
        spanNoteZh = "同一台机器，跨越 " + diffDays + " 天，记录下你的提问风格演进。";
        spanNoteEn = diffDays + " days apart on the same local archive — showing how your prompting evolved.";
      }
      vp.innerHTML =
        "<div>" +
          '<div class="kicker">' + t("05 / 首尾两句话", "05 / THE BOOKENDS") + "</div>" +
          '<h1 class="slide-h1">' + t("一年之间，你问 AI 的方式", "First prompt vs. latest prompt") + "</h1>" +
          '<div class="quote-stack">' +
            '<article class="quote-card is-start">' +
              '<div class="quote-meta">' +
                "<span>" + t("开篇", "OPENING") + " · " + esc(fp.date) + " " + esc(fp.time) + "</span>" +
                "<span>" + esc(fp.source) + "</span>" +
              "</div>" +
              '<p class="quote-prose">“' + esc(clip(fp.text, 115)) + "”</p>" +
            "</article>" +
            '<article class="quote-card is-end">' +
              '<div class="quote-meta">' +
                "<span>" + t("最新", "LATEST") + " · " + esc(lp.date) + " " + esc(lp.time) + "</span>" +
                "<span>" + esc(lp.source) + "</span>" +
              "</div>" +
              '<p class="quote-prose">“' + esc(clip(lp.text, 115)) + "”</p>" +
            "</article>" +
          "</div>" +
        "</div>" +
        '<div class="callout-chip">' +
          '<span class="mono" style="font-size:10.5px; color:var(--muted);">' + t("从单兵写作到多 Agent 编队", "FROM SOLO PROMPT TO MULTI-AGENT FLEET") + "</span>" +
          '<span style="font-size:12.5px; color:var(--ink-soft);">' + t(spanNoteZh, spanNoteEn) + "</span>" +
        "</div>";
      return true;
    }

    if (state.index === 5) {
      const ln = cur.longest_night || {};
      const hf = cur.hardest_file || {};
      if (!ln.sessions) {
        vp.innerHTML =
          "<div>" +
            '<div class="kicker">' + t("06 / 最漫长的一夜", "06 / THE LONGEST NIGHT") + "</div>" +
            '<div class="hero-number">—</div>' +
            '<p class="lead-copy">' + t(
              "<code>usage.json</code> 不记录小时级会话时间线。运行 <code>" + CLI_CMD + "</code> 可在本机重建最漫长通宵与最硬核文件。",
              "<code>usage.json</code> has daily totals without hourly session timelines. Run <code>" + CLI_CMD + "</code> locally to reveal your longest night and hardest file."
            ) + "</p>" +
          "</div>" +
          '<div class="night-file-card">' +
            '<span class="mono" style="font-size:10.5px; color:var(--accent-soft); font-weight:700;">' + t("本机完整模式", "FULL LOCAL MODE") + "</span>" +
            '<strong class="mono" style="font-size:14px;">' + CLI_CMD + "</strong>" +
          "</div>";
        return true;
      }
      const repoHtml = renderRedactStrip("project", ln.project, "████████");
      const nightAgents = ln.agents || [];
      const nightCopyZh = nightAgents.length > 1
        ? "那个晚上，你在 " + repoHtml + " 里连续切换了 " + nightAgents.length + " 个 AI 工具，一路干到凌晨。"
        : (nightAgents.length === 1
            ? "那个晚上，你在 " + repoHtml + " 里带着 <strong>" + esc(nightAgents[0]) + "</strong> 一路干到凌晨。"
            : "那个晚上，你在 " + repoHtml + " 里一路干到凌晨。");
      const nightCopyEn = nightAgents.length > 1
        ? "In " + repoHtml + ", you worked across " + nightAgents.length + " AI CLIs straight into the early hours."
        : (nightAgents.length === 1
            ? "In " + repoHtml + ", you worked with <strong>" + esc(nightAgents[0]) + "</strong> straight into the early hours."
            : "In " + repoHtml + ", you worked straight into the early hours.");
      const fileHtml = hf.file
        ? renderRedactStrip("project", hf.repo + " / " + hf.file, "████████") + (!state.revealProject && hf.ext ? " (" + esc(hf.ext) + ")" : "")
        : "";
      vp.innerHTML =
        "<div>" +
          '<div class="kicker">' + t("06 / 最漫长的一夜", "06 / THE LONGEST NIGHT") + "</div>" +
          '<div class="hero-number">' + esc(ln.duration_label) + "</div>" +
          '<div class="hero-unit mono">' + esc(ln.date) + " · " + esc(ln.window) + "</div>" +
          '<p class="lead-copy">' + t(nightCopyZh, nightCopyEn) + "</p>" +
          '<div class="night-meta-grid">' +
            '<div class="night-tile"><div class="stat-val mono">' + ln.sessions + '</div><div class="stat-lbl" style="color:var(--dark-muted)">' + t("连续会话", "Sessions") + "</div></div>" +
            '<div class="night-tile"><div class="stat-val mono">' + ln.messages.toLocaleString() + '</div><div class="stat-lbl" style="color:var(--dark-muted)">' + t("往返消息", "Messages") + "</div></div>" +
          "</div>" +
        "</div>" +
        (hf.file
          ? '<div class="night-file-card">' +
              '<span class="mono" style="font-size:10.5px; color:var(--accent-soft); font-weight:700;">' + t("全年交锋最狠代码文件", "MOST CONTESTED FILE") + "</span>" +
              '<strong class="mono" style="font-size:15.5px;">' + fileHtml + "</strong>" +
              '<span class="mono" style="font-size:11.5px; color:var(--dark-muted);">' + hf.agents + " " + t("个 Agent", hf.agents === 1 ? "agent" : "agents") + " · " + hf.sessions + " " + t("个会话", "sessions") + " · " + esc(hf.span) + "</span>" +
            "</div>"
          : "");
      return true;
    }
    return false;
  }`;
