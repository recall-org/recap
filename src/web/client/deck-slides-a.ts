export const CLIENT_DECK_SLIDES_A = String.raw`  function renderRecapSlideA(cur, vp) {

    if (state.index === 0) {
      const mArr = (state.monthMetric === "tokens" ? cur.monthly_tokens : cur.monthly_sessions) || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      const maxM = Math.max.apply(null, [1].concat(mArr));
      const peakI = mArr.indexOf(maxM);
      const mNames = state.lang === "zh"
        ? ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"]
        : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const peakLabel = state.monthMetric === "tokens" ? fmtTokens(maxM) : maxM.toLocaleString() + t(" 次", "");
      vp.innerHTML =
        "<div>" +
          '<div class="kicker">' + esc(cur.date_window) + " · " + cur.hosts_count + " " + t("台设备", "hosts") + "</div>" +
          '<div class="hero-number">' + cur.total_sessions.toLocaleString() + "</div>" +
          '<div class="hero-unit">' + t("次真实人机对话", "real AI coding sessions") + "</div>" +
          '<div class="token-hero-pill">' +
            '<span class="tok-dot"></span>' +
            (state.revealTokens
              ? "<span>" + fmtTokens(cur.total_tokens) + " Tokens</span>"
              : renderRedactStrip("tokens", fmtTokens(cur.total_tokens) + " Tokens", "████████")) +
            '<span class="tok-sub">' + t("缓存复用 " + cur.cache_reuse_pct + "%", cur.cache_reuse_pct + "% cache hit") + "</span>" +
          "</div>" +
          '<p class="lead-copy">' + t(
            "单家厂商只看见你的一面；只有本机的 Recall 记得全部 " + cur.agents_count + " 个 AI 陪你走过的 " + cur.year + "。",
            "Each vendor sees a slice; only local Recall remembers all " + cur.agents_count + " coding agents across " + cur.year + "."
          ) + "</p>" +
          (cur.coverage_warning ? '<div class="notice-banner">' + esc(cur.coverage_warning) + "</div>" : "") +
        "</div>" +
        "<div>" +
          '<div class="stat-trio">' +
            '<div class="stat-tile"><span class="stat-val">' + cur.active_days + '</span><span class="stat-lbl">' + t("活跃天数", "Active Days") + "</span></div>" +
            '<div class="stat-tile"><span class="stat-val">' + cur.longest_streak + 'd</span><span class="stat-lbl">' + t("最长连续", "Max Streak") + "</span></div>" +
            '<div class="stat-tile"><span class="stat-val">' + cur.agents_count + '</span><span class="stat-lbl">' + t("AI 工具", "AI Agents") + "</span></div>" +
          "</div>" +
          '<div class="spark-box">' +
            '<div class="spark-head">' +
              "<span>" + t("12 个月节奏", "12-Month Rhythm") + " · " + t("峰值 ", "Peak ") + mNames[peakI] + " (" + peakLabel + ")</span>" +
              '<span class="mini-seg">' +
                '<button type="button" data-mmetric="sessions" aria-pressed="' + (state.monthMetric === "sessions") + '">' + t("会话", "Sess") + "</button>" +
                '<button type="button" data-mmetric="tokens" aria-pressed="' + (state.monthMetric === "tokens") + '">Tok</button>' +
              "</span>" +
            "</div>" +
            '<div class="spark-bars">' +
              mArr.map((v, i) => '<span class="spark-bar ' + (i === peakI ? "is-peak" : "") + '" style="height:' + (v > 0 ? Math.max(5, Math.round(v / maxM * 36)) : 3) + 'px"></span>').join("") +
            "</div>" +
          "</div>" +
        "</div>";
      vp.querySelectorAll("[data-mmetric]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.monthMetric = btn.dataset.mmetric;
          renderRecapSlide();
        });
      });
      return true;
    }

    if (state.index === 1) {
      const list = sortedAgents(cur).slice(0, 5);
      const isTok = state.agentMetric === "tokens";
      const maxV = Math.max(1, isTok ? ((list[0] && list[0].tokens) || 1) : ((list[0] && list[0].sessions) || 1));
      const totalDenom = Math.max(1, isTok ? cur.total_tokens : cur.total_sessions);
      const topSum = list.reduce((a, b) => a + (isTok ? b.tokens : b.sessions), 0);
      const sharePct = Math.min(100, Math.round(topSum / totalDenom * 100));
      const qMix = cur.quarterly_mix || [];
      const qShift = qMix.length >= 2
        ? qMix.map(q => q.quarter + " " + ((q.top[0] && q.top[0].source) || "-")).join(" → ")
        : ((qMix[0] && qMix[0].quarter) || "Observed") + " · " + list.slice(0, 3).map(x => x.source).join(" / ");
      vp.innerHTML =
        "<div>" +
          '<div class="kicker">' + t("02 / CODING AGENTS 编队", "02 / CODING AGENTS") + "</div>" +
          '<h1 class="slide-h1">' + t(
            "前 " + list.length + " 名主力占全年 " + sharePct + "% " + (isTok ? "Token" : "会话"),
            "Top " + list.length + " agents drove " + sharePct + "% of " + (isTok ? "tokens" : "sessions")
          ) + "</h1>" +
          '<div class="seg-switch" role="group" aria-label="' + t("切换指标", "Metric") + '">' +
            '<button type="button" class="seg-btn" data-ametric="sessions" aria-pressed="' + (!isTok) + '">' + t("按会话数", "By Sessions") + " (" + cur.total_sessions.toLocaleString() + ")</button>" +
            '<button type="button" class="seg-btn" data-ametric="tokens" aria-pressed="' + isTok + '">' + t("按 Token 用量", "By Tokens") + " (" + fmtTokensCompact(cur.total_tokens) + ")</button>" +
          "</div>" +
          '<div class="fleet-list">' +
            list.map(s => {
              const primary = isTok
                ? (s.tokens > 0 ? fmtTokens(s.tokens) : t("未上报", "n/a"))
                : s.sessions.toLocaleString() + t(" 次", "");
              const secondary = isTok
                ? s.sessions.toLocaleString() + t(" 次", " sess")
                : (s.tokens > 0 ? fmtTokensCompact(s.tokens) + " tok" : t("无 Token", "no tok"));
              const val = isTok ? s.tokens : s.sessions;
              const pct = val > 0 ? Math.max(6, Math.round(val / maxV * 100)) : 2;
              return (
                '<div class="fleet-row">' +
                  '<div class="fleet-meta">' +
                    "<strong>" + esc(s.source) + "</strong>" +
                    '<span class="fleet-meta-right"><span>' + primary + '</span><span class="fleet-sub">' + secondary + "</span></span>" +
                  "</div>" +
                  '<div class="fleet-track"><div class="fleet-fill" style="width:' + pct + '%"></div></div>' +
                "</div>"
              );
            }).join("") +
          "</div>" +
        "</div>" +
        '<div class="callout-chip">' +
          '<span class="mono" style="font-size:10.5px; color:var(--accent); font-weight:700;">' + t("季度主力迁移", "QUARTERLY LEADER SHIFT") + "</span>" +
          '<span class="mono" style="font-size:11.5px;">' + esc(qShift) + "</span>" +
        "</div>";
      vp.querySelectorAll("[data-ametric]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.agentMetric = btn.dataset.ametric;
          renderRecapSlide();
        });
      });
      return true;
    }

    if (state.index === 2) {
      const models = sortedModels(cur);
      const isTok = state.modelMetric === "tokens";
      const fav = models[0] || { model: "—", provider: "", tokens: 0, sessions: 0, sources: [] };
      const rest = models.slice(1, 5);
      const maxV = Math.max(1, isTok ? (fav.tokens || 1) : (fav.sessions || 1));
      const tb = cur.token_breakdown || {};
      vp.innerHTML =
        "<div>" +
          '<div class="kicker">' + t("03 / 最喜欢的模型", "03 / FAVORITE MODELS") + "</div>" +
          '<h1 class="slide-h1">' + t(
            "今年共调用 " + (tb.models_count || models.length) + " 个模型",
            (tb.models_count || models.length) + " distinct models used in " + cur.year
          ) + "</h1>" +
          '<div class="seg-switch" role="group" aria-label="' + t("模型排序", "Model sort") + '">' +
            '<button type="button" class="seg-btn" data-mdmetric="tokens" aria-pressed="' + isTok + '">' + t("按 Token 用量", "By Tokens") + "</button>" +
            '<button type="button" class="seg-btn" data-mdmetric="sessions" aria-pressed="' + (!isTok) + '">' + t("按会话数", "By Sessions") + "</button>" +
          "</div>" +
          '<div class="crown-card">' +
            '<span class="crown-tag">★ #1 ' + t("年度最爱模型", "FAVORITE MODEL") + (fav.provider ? " · " + esc(fav.provider) : "") + "</span>" +
            '<div class="crown-name">' + esc(fav.model) + "</div>" +
            '<div class="crown-metrics">' +
              "<span>" + fmtTokens(fav.tokens) + " Tokens</span>" +
              "<span>" + fav.sessions.toLocaleString() + " " + t("次会话", "sessions") + "</span>" +
              "<span>" + esc((fav.sources || []).slice(0, 3).join(", ")) + "</span>" +
            "</div>" +
          "</div>" +
          '<div class="fleet-list">' +
            rest.map((m, idx) => {
              const primary = isTok ? fmtTokens(m.tokens) : m.sessions.toLocaleString() + t(" 次", "");
              const secondary = isTok ? m.sessions.toLocaleString() + t(" 次", " sess") : fmtTokensCompact(m.tokens) + " tok";
              const val = isTok ? m.tokens : m.sessions;
              const pct = Math.max(8, Math.round(val / maxV * 100));
              return (
                '<div class="fleet-row">' +
                  '<div class="fleet-meta">' +
                    "<strong>#" + (idx + 2) + " " + esc(clip(m.model, 20)) + "</strong>" +
                    '<span class="fleet-meta-right"><span>' + primary + '</span><span class="fleet-sub">' + secondary + "</span></span>" +
                  "</div>" +
                  '<div class="fleet-track"><div class="fleet-fill" style="width:' + pct + '%; background-color:var(--ink);"></div></div>' +
                "</div>"
              );
            }).join("") +
          "</div>" +
        "</div>";
      vp.querySelectorAll("[data-mdmetric]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.modelMetric = btn.dataset.mdmetric;
          renderRecapSlide();
        });
      });
      return true;
    }
    return false;
  }`;
