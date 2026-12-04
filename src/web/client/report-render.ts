export const CLIENT_REPORT_RENDER = String.raw`  function renderReport() {
    const cur = d();
    const nextYear = cur.year + 1;
    const isDark = document.documentElement.dataset.theme === "dark";
    const tb = cur.token_breakdown || {
      total_tokens: cur.total_tokens,
      input_tokens: 0,
      output_tokens: 0,
      cache_read_tokens: 0,
      cache_write_tokens: 0,
      reasoning_tokens: 0,
      models_count: (cur.favorite_models || []).length
    };

    const repBrand = document.getElementById("rep-brand-title");
    if (repBrand) repBrand.textContent = "RECALL RECAP '" + String(cur.year).slice(-2);
    document.getElementById("rep-lang-btn").textContent = state.lang === "zh" ? "EN" : "中文";
    document.getElementById("rep-theme-btn").textContent = isDark ? t("亮色", "Light") : t("暗色", "Dark");
    document.getElementById("rep-share-btn").textContent = t("分享到 X", "Share to X");
    document.getElementById("rep-sw-recap").textContent = t("▣ Recap 卡片", "▣ Recap Cards");
    document.getElementById("rep-sw-report").textContent = t("☷ 完整网页版", "☷ Full Web Report");

    const navEl = document.getElementById("rep-nav-links");
    const chapters = [
      ["sec-overview", t("01 总览", "01 Overview")],
      ["sec-fleet", t("02 Agent & 模型", "02 Fleet & Models")],
      ["sec-bookends", t("03 首尾", "03 Bookends")],
      ["sec-voice", t("04 原声", "04 Voice")],
      ["sec-night", t("05 通宵", "05 Night")],
      ["sec-gifts", t("06 礼物", "06 Gifts")],
      ["sec-share", t("07 分享 & 小票", "07 Share & Receipt")]
    ];
    navEl.innerHTML = chapters.map(pair => '<a href="#' + pair[0] + '">' + pair[1] + "</a>").join("");

    const mArr = (state.monthMetric === "tokens" ? cur.monthly_tokens : cur.monthly_sessions) || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const maxM = Math.max.apply(null, [1].concat(mArr));
    const peakM = mArr.indexOf(maxM);
    const mNames = state.lang === "zh"
      ? ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"]
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const agents = sortedAgents(cur).slice(0, 10);
    const isAgentTok = state.agentMetric === "tokens";
    const maxAgent = Math.max(1, isAgentTok ? ((agents[0] && agents[0].tokens) || 1) : ((agents[0] && agents[0].sessions) || 1));

    const models = sortedModels(cur).slice(0, 10);
    const isModelTok = state.modelMetric === "tokens";
    const maxModel = Math.max(1, isModelTok ? ((models[0] && models[0].tokens) || 1) : ((models[0] && models[0].sessions) || 1));
    const favModel = models[0] || { model: "—", provider: "", tokens: 0, sessions: 0, sources: [] };

    const totSafe = Math.max(1, tb.total_tokens);
    const segs = [
      { key: t("缓存读取", "Cache Read"), val: tb.cache_read_tokens, color: "#d9480f" },
      { key: t("常规输入", "Input"), val: tb.input_tokens, color: "#161615" },
      { key: t("缓存写入", "Cache Write"), val: tb.cache_write_tokens, color: "#78746b" },
      { key: t("输出", "Output"), val: tb.output_tokens, color: "#2b7a57" },
      { key: t("推理", "Reasoning"), val: tb.reasoning_tokens, color: "#4a6fa5" }
    ];

    const voiceList = state.voiceFilter === "night"
      ? (cur.night_catchphrases || []).map(x => ({ text: x.text, count: x.count, top_source: x.top_source, extra: Math.round(x.count / Math.max(1, x.total_count) * 100) + "% " + t("在凌晨", "at night") }))
      : (cur.top_catchphrases || []).map(x => ({ text: x.text, count: x.count, top_source: x.top_source, extra: x.night_count + " " + t("次凌晨", "night") }));

    const hArr = cur.hourly_sessions || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const maxH = Math.max.apply(null, [1].concat(hArr));
    const cs = cur.commit_night_stat || { night: 0, total: 0, pct: 0 };
    const ln = cur.longest_night || { date: "", window: "", duration_label: "—", project: "", agents: [], sessions: 0, messages: 0, beats: [] };
    const hf = cur.hardest_file || { repo: "", file: "", ext: "", agents: 0, sessions: 0, span: "" };
    const keys = Object.keys(payload.personas || {});

    const fp = cur.first_prompt || {};
    const lp = cur.latest_prompt || {};
    const hasPrompts = Boolean(fp.text || lp.text);
    const hasNight = Boolean(ln.sessions > 0);
    const lostAll = cur.lost_prototypes || [];
    const opsAll = cur.operator_corrections || [];
    const q4All = cur.unfinished_q4 || [];
    const r = { cur, nextYear, tb, mArr, maxM, peakM, mNames, agents, isAgentTok, maxAgent, models, isModelTok, maxModel, favModel, segs, totSafe, voiceList, hArr, maxH, cs, ln, hf, keys, fp, lp, hasPrompts, hasNight, lostAll, opsAll, q4All };
    const main = document.getElementById("report-main");
    main.innerHTML =
      renderReportOverviewHtml(r) +
      renderReportFleetHtml(r) +
      renderReportStoryHtml(r) +
      renderReportGiftsShareHtml(r);

    wireDemoControls(main);
    wireShareActions("report-share-canvas", "rep-share-x", "rep-save-png");

    main.querySelectorAll("[data-rpersona]").forEach(btn => {
      btn.addEventListener("click", () => setPersona(btn.dataset.rpersona));
    });
    main.querySelectorAll("[data-rmmetric]").forEach(btn => {
      btn.addEventListener("click", () => { state.monthMetric = btn.dataset.rmmetric; renderReport(); });
    });
    main.querySelectorAll("[data-rametric]").forEach(btn => {
      btn.addEventListener("click", () => { state.agentMetric = btn.dataset.rametric; renderReport(); });
    });
    main.querySelectorAll("[data-rmdmetric]").forEach(btn => {
      btn.addEventListener("click", () => { state.modelMetric = btn.dataset.rmdmetric; renderReport(); });
    });
    main.querySelectorAll("[data-vfilter]").forEach(btn => {
      btn.addEventListener("click", () => { state.voiceFilter = btn.dataset.vfilter; renderReport(); });
    });
    main.querySelectorAll("[data-hcli]").forEach(btn => {
      btn.addEventListener("click", () => { state.handoffCli = btn.dataset.hcli; renderReport(); });
    });
    main.querySelectorAll("[data-rratio]").forEach(btn => {
      btn.addEventListener("click", () => { state.ratio = btn.dataset.rratio; renderReport(); });
    });
    main.querySelectorAll("[data-rpriv]").forEach(el => {
      el.addEventListener("click", () => {
        const k = el.dataset.rpriv;
        if (k === "voice") state.revealVoice = !state.revealVoice;
        if (k === "project") state.revealProject = !state.revealProject;
        if (k === "tokens") state.revealTokens = !state.revealTokens;
        renderReport();
      });
    });
    main.querySelectorAll("[data-rrevive]").forEach(btn => {
      btn.addEventListener("click", () => {
        const lpItem = lostAll[Number(btn.dataset.rrevive)];
        const label = state.revealProject ? lpItem.project : t("该沉睡原型", "dormant prototype");
        copyText(
          "recall session handoff --id " + lpItem.last_session_id + " --to " + state.handoffCli,
          t("已复制 " + label + " 的 handoff 命令", "Copied handoff command for " + label)
        );
      });
    });
    main.querySelectorAll("[data-opidx]").forEach(cb => {
      cb.addEventListener("change", () => {
        const idx = Number(cb.dataset.opidx);
        if (cb.checked) state.selectedOps.add(idx);
        else state.selectedOps.delete(idx);
      });
    });

    const hmGrid = document.getElementById("heatmap-grid");
    const hmReadout = document.getElementById("heatmap-readout");
    if (hmGrid && hmReadout) {
      hmGrid.addEventListener("mouseover", e => {
        const cell = e.target.closest("[data-hdate]");
        if (!cell) return;
        const hd = cell.dataset.hdate;
        const hs = Number(cell.dataset.hs || 0);
        const ht = Number(cell.dataset.ht || 0);
        hmReadout.textContent = hd + " · " + hs + " " + t("次会话", "sessions") + " · " + fmtTokens(ht) + " Tokens";
      });
    }

    const typeBtn = document.getElementById("btn-type-replay");
    if (typeBtn) {
      typeBtn.addEventListener("click", () => {
        if (state.typingTimer) clearInterval(state.typingTimer);
        const el1 = document.getElementById("bookend-first");
        const el2 = document.getElementById("bookend-latest");
        const s1 = "“" + fp.text + "”";
        const s2 = "“" + lp.text + "”";
        let i = 0;
        el1.textContent = "";
        el2.textContent = "";
        state.typingTimer = setInterval(() => {
          i += 3;
          el1.textContent = s1.slice(0, i);
          el2.textContent = s2.slice(0, i);
          if (i >= Math.max(s1.length, s2.length)) {
            clearInterval(state.typingTimer);
            state.typingTimer = null;
          }
        }, 16);
      });
    }

    const dlBtn = document.getElementById("rep-dl-md");
    if (dlBtn) dlBtn.addEventListener("click", downloadOpsMarkdown);

    const rcBtn = document.getElementById("btn-copy-receipt");
    if (rcBtn) {
      rcBtn.addEventListener("click", () => {
        copyText(buildAsciiReceipt(cur), t("已复制纯文本热敏小票！", "Copied plain-text receipt!"));
      });
    }
  }`;
