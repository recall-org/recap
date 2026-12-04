export const CLIENT_CANVAS_PORTRAIT = String.raw`  function drawShareCanvasPortrait(e) {
    const { ctx, cur, isDark, isZh, W, H, tile, tileDark, ink, muted, rule, accent, fontSans, fontMono, rr, v1, v1c, v2, hasVoice, favLine, agents, hasNight, nightRepo, hardFile, tokSummary, pad, mArr, maxM, peakI } = e;
    const gap = 36;
    let y = 180;
    const fullW = W - pad * 2;

    rr(pad, y, fullW, 535, 42, tile, rule);
    ctx.fillStyle = accent;
    ctx.font = "700 30px " + (isZh ? fontSans : fontMono);
    ctx.fillText(
      isZh ? "本机 AI 记忆库 · 跨 " + cur.agents_count + " 个编程工具" : "LOCAL AI MEMORY · " + cur.agents_count + " CODING AGENTS",
      pad + 60,
      y + 80
    );
    ctx.fillStyle = ink;
    ctx.font = "800 184px " + fontMono;
    ctx.fillText(cur.total_sessions.toLocaleString(), pad + 56, y + 278);
    ctx.fillStyle = muted;
    ctx.font = "700 40px " + fontSans;
    ctx.fillText(
      isZh
        ? "次真实对话 · " + cur.active_days + " 活跃天 · 最长连续 " + cur.longest_streak + " 天"
        : "sessions · " + cur.active_days + " active days · " + cur.longest_streak + "d streak",
      pad + 60,
      y + 358
    );
    rr(pad + 60, y + 402, fullW - 120, 84, 22, isDark ? "#282623" : "#171716", null);
    ctx.fillStyle = "#ff7a48";
    ctx.font = "700 34px " + (isZh ? fontSans : fontMono);
    ctx.fillText(tokSummary, pad + 90, y + 456);

    y += 535 + gap;
    rr(pad, y, fullW, 570, 42, tileDark, "#32302c");
    ctx.fillStyle = accent;
    ctx.font = "700 30px " + (isZh ? fontSans : fontMono);
    ctx.fillText(
      isZh ? "年度口头禅 & 最喜欢的模型" : "VOICEPRINT & FAVORITE MODEL",
      pad + 60,
      y + 82
    );
    ctx.fillStyle = "#f4f1ea";
    ctx.font = "800 132px " + fontSans;
    ctx.fillText(clip(v1, 13), pad + 56, y + 260);
    ctx.fillStyle = "#ff7a48";
    ctx.font = "700 44px " + (isZh ? fontSans : fontMono);
    ctx.fillText(v1c + "   ·   " + (hasVoice ? "#2 " : "") + v2, pad + 60, y + 344);

    rr(pad + 60, y + 394, fullW - 120, 122, 24, "#252320", "#3a3732");
    ctx.fillStyle = "#a5a096";
    ctx.font = "700 28px " + (isZh ? fontSans : fontMono);
    ctx.fillText(isZh ? "★ 最喜欢的模型 (#1 FAVORITE)" : "★ #1 FAVORITE MODEL", pad + 92, y + 444);
    ctx.fillStyle = "#f4f1ea";
    ctx.font = "800 42px " + fontMono;
    ctx.fillText(clip(favLine, 34), pad + 92, y + 496);

    y += 570 + gap;
    const halfW = (fullW - gap) / 2;
    rr(pad, y, halfW, 600, 42, tile, rule);
    ctx.fillStyle = muted;
    ctx.font = "700 28px " + (isZh ? fontSans : fontMono);
    ctx.fillText(
      isZh
        ? "主力 AGENT（" + (state.agentMetric === "tokens" ? "Token" : "会话") + "）"
        : "TOP AGENTS (" + (state.agentMetric === "tokens" ? "TOK" : "SESS") + ")",
      pad + 52,
      y + 80
    );
    agents.forEach((s, i) => {
      const ry = y + 182 + i * 100;
      ctx.fillStyle = i === 0 ? accent : ink;
      ctx.font = "700 38px " + fontMono;
      ctx.fillText(clip(s.source, 13), pad + 52, ry);
      ctx.fillStyle = muted;
      ctx.textAlign = "right";
      const valStr = state.agentMetric === "tokens" && state.revealTokens
        ? (s.tokens > 0 ? fmtTokens(s.tokens) : "—")
        : s.sessions.toLocaleString();
      ctx.fillText(valStr, pad + halfW - 52, ry);
      ctx.textAlign = "left";
    });

    const rx = pad + halfW + gap;
    rr(rx, y, halfW, 600, 42, tile, rule);
    ctx.fillStyle = muted;
    ctx.font = "700 28px " + (isZh ? fontSans : fontMono);
    ctx.fillText(isZh ? "最漫长的一夜" : "LONGEST NIGHT", rx + 52, y + 80);
    ctx.fillStyle = ink;
    ctx.font = "800 112px " + fontMono;
    ctx.fillText(cur.longest_night.duration_label || "—", rx + 52, y + 230);
    ctx.fillStyle = accent;
    ctx.font = "700 32px " + (isZh ? fontSans : fontMono);
    const portraitNightAgents = (cur.longest_night && cur.longest_night.agents) || [];
    ctx.fillText(
      hasNight
        ? (portraitNightAgents.length === 1
            ? cur.longest_night.date + " · " + portraitNightAgents[0]
            : (isZh ? cur.longest_night.date + " · 跨 " + portraitNightAgents.length + " CLI" : cur.longest_night.date + " · " + portraitNightAgents.length + " CLIs"))
        : (isZh ? "需本机 CLI 解锁" : "Run local CLI"),
      rx + 52,
      y + 308
    );
    ctx.fillStyle = muted;
    ctx.font = "600 30px " + (isZh ? fontSans : fontMono);
    ctx.fillText((isZh ? "项目：" : "Repo: ") + clip(nightRepo, 18), rx + 52, y + 404);
    ctx.fillText((isZh ? "文件：" : "File: ") + clip(hardFile, 18), rx + 52, y + 474);

    y += 600 + gap;
    rr(pad, y, fullW, 470, 42, tile, rule);
    ctx.fillStyle = muted;
    ctx.font = "700 28px " + (isZh ? fontSans : fontMono);
    ctx.fillText(
      isZh ? "12 个月节奏（1月 → 12月）" : "12-MONTH RHYTHM (JAN -> DEC)",
      pad + 56,
      y + 80
    );
    const bw = (fullW - 112 - 11 * 22) / 12;
    mArr.forEach((v, i) => {
      const bh = Math.max(20, Math.round((v / maxM) * 240));
      ctx.fillStyle = i === peakI ? accent : rule;
      ctx.beginPath();
      ctx.roundRect(pad + 56 + i * (bw + 22), y + 390 - bh, bw, bh, 10);
      ctx.fill();
    });

    ctx.fillStyle = muted;
    ctx.font = "600 31px " + (isZh ? fontSans : fontMono);
    ctx.fillText(
      isZh
        ? "由本机 RECALL 生成 · 0 字节上传云端 · 单家厂商看不全的 " + cur.year
        : "GENERATED LOCALLY BY RECALL · 0 BYTES UPLOADED · NO VENDOR SEES ALL",
      pad,
      H - 82
    );
  }

  function wireShareActions(canvasId, shareBtnId, saveBtnId) {
    const canvas = document.getElementById(canvasId);
    drawShareCanvas(canvas);
    const cur = d();
    const canvasToBlob = () => new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    const fname = "recall-recap-" + cur.year + "-" + state.lang + "-" + state.ratio.replace(":", "x") + ".png";

    const triggerDownload = blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fname;
      a.click();
      URL.revokeObjectURL(url);
    };

    const shareBtn = document.getElementById(shareBtnId);
    if (shareBtn) {
      shareBtn.addEventListener("click", async () => {
        const blob = await canvasToBlob();
        const tweetUrl = "https:" + "//x.com/intent/tweet?text=" + encodeURIComponent(buildTweetText());
        let copied = false;
        if (blob && navigator.clipboard && window.ClipboardItem) {
          try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
            copied = true;
          } catch (_e) {}
        }
        if (!copied && blob) triggerDownload(blob);
        showToast(
          copied
            ? t("高清 PNG 已复制！打开 X 后直接粘贴 (⌘V)", "HD PNG copied! Paste directly (⌘V) in X")
            : t("已保存 PNG！在 X 发帖页附上图片即可", "PNG saved! Attach it to your X post")
        );
        window.open(tweetUrl, "_blank", "noopener,noreferrer");
      });
    }

    const saveBtn = document.getElementById(saveBtnId);
    if (saveBtn) {
      saveBtn.addEventListener("click", async () => {
        const blob = await canvasToBlob();
        if (!blob) return;
        const file = new File([blob], fname, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              text: buildTweetText(),
              title: t("Recall " + cur.year + " 年度回顾", "Recall Recap '" + String(cur.year).slice(-2))
            });
            return;
          } catch (_e) {}
        }
        triggerDownload(blob);
        showToast(t("已保存高清 PNG：", "Saved HD PNG: ") + fname);
      });
    }
  }

  function downloadOpsMarkdown() {
    const cur = d();
    const picked = (cur.operator_corrections || []).filter((_, i) => state.selectedOps.has(i));
    const list = picked.length > 0 ? picked : (cur.operator_corrections || []);
    const lines = [
      "# Operator Voice Capsule — " + cur.year,
      ""
    ].concat(
      list.map((c, i) => (i + 1) + ". [" + c.date + " · " + c.source + "] \"" + c.text + "\" (session " + c.session_id + ")")
    ).join("\n");
    const blob = new Blob([lines], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "operator-voice-" + cur.year + ".md";
    a.click();
    URL.revokeObjectURL(url);
    showToast(t(
      "已下载 operator-voice-" + cur.year + ".md（" + list.length + " 条）",
      "Downloaded operator-voice-" + cur.year + ".md (" + list.length + " rules)"
    ));
  }`;
