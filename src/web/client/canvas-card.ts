export const CLIENT_CANVAS_CARD = String.raw`  function buildTweetText() {
    const cur = d();
    const top1 = (cur.top_catchphrases || [])[0];
    const top2 = (cur.top_catchphrases || [])[1];
    const favModel = sortedModels(cur)[0];
    const agents = sortedAgents(cur).slice(0, 3).map(s => s.source);
    const hasNight = Boolean(cur.longest_night && cur.longest_night.sessions > 0);
    const nightAgents = (cur.longest_night && cur.longest_night.agents) || [];

    if (state.lang === "zh") {
      const lines = [
        "我的 " + cur.year + " Recall 本机 AI 编程年度报告（跨 " + cur.agents_count + " 个 Coding Agent）：",
        state.revealTokens
          ? "· " + cur.total_sessions.toLocaleString() + " 次对话 · " + fmtTokens(cur.total_tokens) + " Tokens（缓存复用 " + cur.cache_reuse_pct + "%）"
          : "· " + cur.total_sessions.toLocaleString() + " 次对话 · 活跃 " + cur.active_days + " 天 · 最长连续 " + cur.longest_streak + " 天",
        favModel
          ? "· 最爱模型：" + favModel.model + " · 主力：" + agents.join(" / ")
          : "· 主力工具：" + agents.join(" / "),
        state.revealVoice && top1 && top2
          ? "· 对 AI 说得最多：“" + top1.text + "”(" + top1.count + "次) & “" + top2.text + "”(" + top2.count + "次)"
          : (hasNight
              ? (nightAgents.length === 1
                  ? "· 最长通宵：" + cur.longest_night.duration_label + "（" + nightAgents[0] + "）"
                  : "· 最长通宵：" + cur.longest_night.duration_label + "（跨 " + nightAgents.length + " 个 CLI）")
              : "· 缓存复用率：" + cur.cache_reuse_pct + "% · 跨 " + cur.agents_count + " 个工具"),
        "· 活跃 " + cur.active_days + " 天 · 最长连续 " + cur.longest_streak + " 天" + (hasNight ? " · 最长通宵 " + cur.longest_night.duration_label : ""),
        "",
        "由本机 Recall 生成，0 字节上传云端 #RecallRecap"
      ];
      return lines.join("\n");
    }

    const lines = [
      "My " + cur.year + " Recall Recap across " + cur.agents_count + " local AI coding agents:",
      state.revealTokens
        ? "- " + cur.total_sessions.toLocaleString() + " sessions · " + fmtTokens(cur.total_tokens) + " tokens (" + cur.cache_reuse_pct + "% cache reuse)"
        : "- " + cur.total_sessions.toLocaleString() + " sessions · " + cur.active_days + " active days · " + cur.longest_streak + "d streak",
      favModel
        ? "- Favorite model: " + favModel.model + " · Top fleet: " + agents.join(", ")
        : "- Top fleet: " + agents.join(", "),
      state.revealVoice && top1 && top2
        ? "- Most typed to AI: \"" + top1.text + "\" (" + top1.count + "x) & \"" + top2.text + "\" (" + top2.count + "x)"
        : (hasNight
            ? (nightAgents.length === 1
                ? "- Longest night: " + cur.longest_night.duration_label + " with " + nightAgents[0]
                : "- Longest night: " + cur.longest_night.duration_label + " across " + nightAgents.length + " CLIs")
            : "- Cache reuse: " + cur.cache_reuse_pct + "% across " + cur.agents_count + " agents"),
      "- " + cur.active_days + " active days · " + cur.longest_streak + "d streak" + (hasNight ? " · " + cur.longest_night.duration_label + " longest night" : ""),
      "",
      "Generated locally by Recall — 0 bytes uploaded. #RecallRecap"
    ];
    return lines.join("\n");
  }

  function drawShareCanvasWide(e) {
    const { ctx, cur, isDark, isZh, W, H, tile, tileDark, ink, muted, rule, accent, fontSans, fontMono, rr, v1, v1c, v2, hasVoice, models, favLine, agents, hasNight, nightRepo, hardFile, tokSummary, pad, mArr, maxM, peakI } = e;
      const topY = 172;
      const gap = 34;
      const leftW = Math.round((W - pad * 2 - gap) * 0.56);
      const rightX = pad + leftW + gap;
      const rightW = W - pad - rightX;

      rr(pad, topY, leftW, 515, 34, tile, rule);
      ctx.fillStyle = accent;
      ctx.font = "700 26px " + (isZh ? fontSans : fontMono);
      ctx.fillText(
        isZh ? "本机 AI 记忆库 · 跨 " + cur.agents_count + " 个编程工具" : "LOCAL AI MEMORY · " + cur.agents_count + " CODING AGENTS",
        pad + 50,
        topY + 68
      );
      ctx.fillStyle = ink;
      ctx.font = "800 144px " + fontMono;
      ctx.fillText(cur.total_sessions.toLocaleString(), pad + 46, topY + 228);

      ctx.fillStyle = muted;
      ctx.font = "700 34px " + fontSans;
      ctx.fillText(
        isZh
          ? "次对话  ·  " + cur.active_days + " 活跃天  ·  最长连续 " + cur.longest_streak + " 天"
          : "sessions · " + cur.active_days + " active days · " + cur.longest_streak + "d streak",
        pad + 50,
        topY + 290
      );

      rr(pad + 50, topY + 318, leftW - 100, 62, 16, isDark ? "#282623" : "#171716", null);
      ctx.fillStyle = "#ff7a48";
      ctx.font = "700 28px " + (isZh ? fontSans : fontMono);
      ctx.fillText(tokSummary, pad + 74, topY + 358);

      const bx0 = pad + 50;
      const bw = (leftW - 100 - 11 * 12) / 12;
      mArr.forEach((v, i) => {
        const bh = Math.max(12, Math.round((v / maxM) * 76));
        ctx.fillStyle = i === peakI ? accent : rule;
        ctx.beginPath();
        ctx.roundRect(bx0 + i * (bw + 12), topY + 478 - bh, bw, bh, 5);
        ctx.fill();
      });

      rr(rightX, topY, rightW, 515, 34, tileDark, "#32302c");
      ctx.fillStyle = accent;
      ctx.font = "700 26px " + (isZh ? fontSans : fontMono);
      ctx.fillText(
        isZh ? "年度口头禅 & 最喜欢的模型" : "TOP CATCHPHRASE & #1 MODEL",
        rightX + 48,
        topY + 68
      );
      ctx.fillStyle = "#f4f1ea";
      ctx.font = "800 96px " + fontSans;
      ctx.fillText(clip(v1, 13), rightX + 46, topY + 214);
      ctx.fillStyle = "#ff7a48";
      ctx.font = "700 36px " + (isZh ? fontSans : fontMono);
      ctx.fillText(v1c, rightX + 48, topY + 278);
      ctx.fillStyle = "#a5a096";
      ctx.font = "600 28px " + fontSans;
      ctx.fillText((hasVoice ? "#2 " : "") + v2, rightX + 48, topY + 338);

      rr(rightX + 48, topY + 382, rightW - 96, 92, 18, "#262421", "#3a3732");
      ctx.fillStyle = "#a5a096";
      ctx.font = "700 22px " + (isZh ? fontSans : fontMono);
      ctx.fillText(isZh ? "★ 最喜欢的模型 (#1)" : "★ FAVORITE MODEL (#1)", rightX + 70, topY + 418);
      ctx.fillStyle = "#f4f1ea";
      ctx.font = "800 30px " + fontMono;
      ctx.fillText(clip(favLine, 30), rightX + 70, topY + 458);

      const row2Y = topY + 515 + gap;
      const row2H = 445;
      const card3W = (W - pad * 2 - gap * 2) / 3;

      rr(pad, row2Y, card3W, row2H, 34, tile, rule);
      ctx.fillStyle = muted;
      ctx.font = "700 24px " + (isZh ? fontSans : fontMono);
      ctx.fillText(
        isZh
          ? "主力编程 AGENT（" + (state.agentMetric === "tokens" ? "按 Token" : "按会话") + "）"
          : "TOP AGENTS (" + (state.agentMetric === "tokens" ? "TOKENS" : "SESSIONS") + ")",
        pad + 42,
        row2Y + 64
      );
      agents.forEach((s, i) => {
        const y = row2Y + 136 + i * 70;
        ctx.fillStyle = i === 0 ? accent : ink;
        ctx.font = "700 32px " + fontMono;
        ctx.fillText(clip(s.source, 14), pad + 42, y);
        ctx.fillStyle = muted;
        ctx.textAlign = "right";
        const valStr = state.agentMetric === "tokens" && state.revealTokens
          ? (s.tokens > 0 ? fmtTokens(s.tokens) : "—")
          : (isZh ? s.sessions.toLocaleString() + " 次" : s.sessions.toLocaleString());
        ctx.fillText(valStr, pad + card3W - 42, y);
        ctx.textAlign = "left";
      });

      const c2x = pad + card3W + gap;
      rr(c2x, row2Y, card3W, row2H, 34, tile, rule);
      ctx.fillStyle = muted;
      ctx.font = "700 24px " + (isZh ? fontSans : fontMono);
      ctx.fillText(isZh ? "最喜欢的模型 TOP 3" : "FAVORITE MODELS TOP 3", c2x + 42, row2Y + 64);
      models.slice(0, 3).forEach((m, i) => {
        const y = row2Y + 142 + i * 94;
        ctx.fillStyle = i === 0 ? accent : ink;
        ctx.font = "800 30px " + fontMono;
        ctx.fillText("#" + (i + 1) + " " + clip(m.model, 17), c2x + 42, y);
        ctx.fillStyle = muted;
        ctx.font = "600 24px " + (isZh ? fontSans : fontMono);
        const mSub = state.revealTokens
          ? (isZh ? fmtTokens(m.tokens) + " Tokens · " + m.sessions.toLocaleString() + " 次会话" : fmtTokens(m.tokens) + " tok · " + m.sessions.toLocaleString() + " sessions")
          : (isZh ? m.sessions.toLocaleString() + " 次会话 · " + m.provider : m.sessions.toLocaleString() + " sessions · " + m.provider);
        ctx.fillText(mSub, c2x + 42, y + 36);
      });

      const c3x = c2x + card3W + gap;
      rr(c3x, row2Y, card3W, row2H, 34, tile, rule);
      ctx.fillStyle = muted;
      ctx.font = "700 24px " + (isZh ? fontSans : fontMono);
      ctx.fillText(isZh ? "最漫长的一夜" : "LONGEST NIGHT", c3x + 42, row2Y + 64);
      ctx.fillStyle = ink;
      ctx.font = "800 88px " + fontMono;
      ctx.fillText(cur.longest_night.duration_label || "—", c3x + 42, row2Y + 180);
      ctx.fillStyle = accent;
      ctx.font = "700 28px " + (isZh ? fontSans : fontMono);
      const wideNightAgents = (cur.longest_night && cur.longest_night.agents) || [];
      ctx.fillText(
        hasNight
          ? (wideNightAgents.length === 1
              ? cur.longest_night.date + " · " + wideNightAgents[0]
              : (isZh ? cur.longest_night.date + " · 跨 " + wideNightAgents.length + " 个 CLI" : cur.longest_night.date + " · " + wideNightAgents.length + " AI CLIs"))
          : (isZh ? "需本机 CLI 解锁" : "Run local CLI"),
        c3x + 42,
        row2Y + 240
      );
      ctx.fillStyle = muted;
      ctx.font = "600 26px " + (isZh ? fontSans : fontMono);
      ctx.fillText((isZh ? "项目：" : "Repo: ") + clip(nightRepo, 20), c3x + 42, row2Y + 314);
      ctx.fillText((isZh ? "硬文件：" : "File: ") + clip(hardFile, 20), c3x + 42, row2Y + 368);

      ctx.fillStyle = muted;
      ctx.font = "600 27px " + (isZh ? fontSans : fontMono);
      ctx.fillText(
        isZh
          ? "由本机 RECALL 生成 · 0 字节上传云端 · 单家厂商看不全的 " + cur.year
          : "GENERATED LOCALLY BY RECALL · 0 BYTES UPLOADED · NO VENDOR SEES ALL OF THIS",
        pad,
        H - 64
      );
  }

  function drawShareCanvas(canvas) {
    if (!canvas) return;
    const cur = d();
    const isDark = document.documentElement.dataset.theme === "dark";
    const isWide = state.ratio === "16:9";
    const isZh = state.lang === "zh";
    const W = isWide ? 2400 : 2160;
    const H = isWide ? 1350 : 2700;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const bg = isDark ? "#121211" : "#f5f1e8";
    const tile = isDark ? "#1d1d1b" : "#ffffff";
    const tileDark = isDark ? "#0a0a09" : "#171716";
    const ink = isDark ? "#f4f1ea" : "#161615";
    const muted = isDark ? "#9a958b" : "#6c6962";
    const rule = isDark ? "#312f2b" : "#d8d1c4";
    const accent = isDark ? "#ff5a1f" : "#d9480f";

    const fontSans = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif';
    const fontMono = "ui-monospace, SFMono-Regular, Menlo, monospace";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const rr = (x, y, w, h, r, fill, stroke) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
    };

    const top3 = (cur.top_catchphrases || []).slice(0, 3);
    const hasVoice = top3.length > 0;
    const v1 = hasVoice ? (state.revealVoice ? "“" + top3[0].text + "”" : "██████") : (isZh ? "usage.json 预览" : "usage.json");
    const v1c = hasVoice
      ? (isZh ? top3[0].count + " 次" : top3[0].count + "x")
      : (isZh ? "本地 npx 解锁原声" : "Run npx for voiceprint");
    const v2 = hasVoice && state.revealVoice && top3[1]
      ? "“" + top3[1].text + "” · " + top3[1].count + (isZh ? "次" : "x")
      : (hasVoice ? "██████ · —" : (isZh ? "缓存复用 " + cur.cache_reuse_pct + "%" : cur.cache_reuse_pct + "% cache reuse"));

    const models = sortedModels(cur);
    const favM = models[0];
    const favLine = favM
      ? (state.revealTokens
          ? favM.model + " (" + fmtTokens(favM.tokens) + ")"
          : favM.model + " (" + favM.sessions + (isZh ? "次" : "x") + ")")
      : "—";

    const agents = sortedAgents(cur).slice(0, 4);
    const hasNight = Boolean(cur.longest_night && cur.longest_night.sessions > 0);
    const nightRepo = hasNight ? (state.revealProject ? cur.longest_night.project : "████████") : "—";
    const hasHardFile = Boolean(cur.hardest_file && cur.hardest_file.file);
    const hardFile = hasHardFile
      ? (state.revealProject ? cur.hardest_file.repo + "/" + cur.hardest_file.file : "████████ (" + cur.hardest_file.ext + ")")
      : "—";
    const tokSummary = state.revealTokens
      ? (isZh
          ? fmtTokens(cur.total_tokens) + " Tokens · 缓存复用 " + cur.cache_reuse_pct + "%"
          : fmtTokens(cur.total_tokens) + " tokens · " + cur.cache_reuse_pct + "% cache reuse")
      : (isZh
          ? "Token 已隐藏 · 缓存复用 " + cur.cache_reuse_pct + "%"
          : "Tokens hidden · " + cur.cache_reuse_pct + "% cache reuse");

    const pad = 92;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(pad + 14, pad + 20, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = ink;
    ctx.font = "800 34px " + (isZh ? fontSans : fontMono);
    ctx.fillText(
      isZh ? "RECALL " + cur.year + " 年度回顾" : "RECALL RECAP '" + String(cur.year).slice(-2),
      pad + 44,
      pad + 32
    );

    ctx.fillStyle = muted;
    ctx.font = "600 28px " + (isZh ? fontSans : fontMono);
    ctx.textAlign = "right";
    ctx.fillText(
      isZh ? cur.date_window + " · 本机 " + cur.hosts_count + " 台设备" : cur.date_window.toUpperCase() + " · " + cur.hosts_count + " HOSTS",
      W - pad,
      pad + 32
    );
    ctx.textAlign = "left";

    const mArr = (state.monthMetric === "tokens" && cur.monthly_tokens ? cur.monthly_tokens : cur.monthly_sessions) || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const maxM = Math.max.apply(null, [1].concat(mArr));
    const peakI = mArr.indexOf(maxM);
    const env = { ctx, cur, isDark, isZh, W, H, tile, tileDark, ink, muted, rule, accent, fontSans, fontMono, rr, v1, v1c, v2, hasVoice, models, favLine, agents, hasNight, nightRepo, hardFile, tokSummary, pad, mArr, maxM, peakI };
    if (isWide) {
      drawShareCanvasWide(env);
      return;
    }
    drawShareCanvasPortrait(env);
  }`;
