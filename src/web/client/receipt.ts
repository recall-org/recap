export const CLIENT_RECEIPT = String.raw`  function buildHeatmapHtml(cur) {
    const map = cur.daily_heatmap || {};
    const vals = Object.values(map).map(x => x[0] || 0);
    const maxS = Math.max.apply(null, [1].concat(vals));
    const start = new Date(Date.UTC(cur.year, 0, 1));
    const end = new Date(Date.UTC(cur.year, 11, 31));
    const padBefore = start.getUTCDay();
    const cells = [];
    for (let i = 0; i < padBefore; i++) {
      cells.push('<span class="hm-cell" style="opacity:0;pointer-events:none;"></span>');
    }
    for (let dt = new Date(start); dt <= end; dt.setUTCDate(dt.getUTCDate() + 1)) {
      const key = dt.toISOString().slice(0, 10);
      const entry = map[key];
      const s = entry ? entry[0] : 0;
      const tk = entry ? entry[1] : 0;
      let lvl = "";
      if (s > 0) {
        const r = s / maxS;
        lvl = r > 0.55 ? "l4" : r > 0.25 ? "l3" : r > 0.08 ? "l2" : "l1";
      }
      cells.push('<span class="hm-cell ' + lvl + '" data-hdate="' + key + '" data-hs="' + s + '" data-ht="' + tk + '" title="' + key + ": " + s + " sessions, " + fmtTokens(tk) + ' tokens"></span>');
    }
    return cells.join("");
  }

  function buildAsciiReceipt(cur) {
    const isZh = state.lang === "zh";
    const agents = sortedAgents(cur);
    const models = sortedModels(cur);
    const top1 = (cur.top_catchphrases || [])[0];
    const topAgent = agents[0] || { source: "-", sessions: 0, tokens: 0 };
    const topModel = models[0] || { model: "-", tokens: 0, sessions: 0 };
    const vText = top1 ? (state.revealVoice ? "\"" + top1.text + "\" (" + top1.count + "x)" : "████████") : "—";
    const hasNight = Boolean(cur.longest_night && cur.longest_night.sessions > 0);
    const pText = hasNight ? (state.revealProject ? cur.longest_night.project : "████████") : "—";
    const tText = state.revealTokens ? fmtTokens(cur.total_tokens) : "████████";
    return [
      "========================================",
      isZh ? "       RECALL " + cur.year + " 本机年度小票" : "     RECALL " + cur.year + " LOCAL RECEIPT",
      "     " + cur.date_window,
      "----------------------------------------",
      (isZh ? "总会话数" : "TOTAL SESSIONS") + ": " + cur.total_sessions.toLocaleString(),
      (isZh ? "总 Token" : "TOTAL TOKENS") + ":   " + tText,
      (isZh ? "缓存复用" : "CACHE REUSE") + ":    " + cur.cache_reuse_pct + "%",
      (isZh ? "活跃天数" : "ACTIVE DAYS") + ":    " + cur.active_days + "d (" + cur.longest_streak + "d streak)",
      (isZh ? "主力 Agent" : "TOP AGENT") + ":      " + topAgent.source + " (" + topAgent.sessions.toLocaleString() + ")",
      (isZh ? "最爱模型" : "TOP MODEL") + ":      " + topModel.model,
      (isZh ? "年度口头禅" : "TOP PHRASE") + ":     " + vText,
      (isZh ? "最长通宵" : "LONGEST NIGHT") + ":  " + (cur.longest_night.duration_label || "—") + (hasNight ? " @ " + pText : ""),
      "----------------------------------------",
      (isZh ? "虚假账单估算" : "SYNTHETIC USD") + ":  $0.00",
      (isZh ? "上传云端字节" : "BYTES UPLOADED") + ": 0 B",
      "========================================"
    ].join("\n");
  }`;
