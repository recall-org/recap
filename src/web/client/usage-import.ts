export const CLIENT_USAGE_IMPORT = String.raw`  function toNum(v) {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function extractTokens(obj) {
    const src = obj && typeof obj === "object" ? obj : {};
    const input = toNum(src.input_tokens);
    const output = toNum(src.output_tokens);
    const cacheRead = toNum(src.cache_read_tokens);
    const cacheWrite = toNum(src.cache_write_tokens);
    const reasoning = toNum(src.reasoning_tokens);
    const explicitTotal = toNum(src.total_tokens);
    const summed = input + output + cacheRead + cacheWrite + reasoning;
    return {
      input_tokens: input,
      output_tokens: output,
      cache_read_tokens: cacheRead,
      cache_write_tokens: cacheWrite,
      reasoning_tokens: reasoning,
      total_tokens: explicitTotal > 0 ? explicitTotal : summed
    };
  }

  function formatShortDate(iso) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const parts = String(iso).split("-");
    if (parts.length !== 3) return String(iso);
    const m = Number(parts[1]) - 1;
    const day = parts[2];
    return (months[m] || parts[1]) + " " + day;
  }

  function usageJsonToPersona(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("Expected a recall usage --json object");
    }
    const hasSummary = Boolean(raw.summary && typeof raw.summary === "object");
    const hasBySource = Array.isArray(raw.by_source);
    const hasByModel = Array.isArray(raw.by_model);
    const hasDaily = Array.isArray(raw.daily);
    const hasMonthly = Array.isArray(raw.monthly);
    if (!hasSummary && !hasBySource && !hasByModel && !hasDaily && !hasMonthly) {
      throw new Error("Unrecognized usage.json structure");
    }

    const bySourceRaw = hasBySource ? raw.by_source : [];
    const byModelRaw = hasByModel ? raw.by_model : [];
    const dailyRaw = hasDaily ? raw.daily : [];
    const monthlyRaw = hasMonthly ? raw.monthly : [];

    const sourceMap = new Map();
    for (let i = 0; i < bySourceRaw.length; i++) {
      const item = bySourceRaw[i];
      if (!item || typeof item !== "object") continue;
      const name = String(item.source || "").trim();
      if (!name) continue;
      const tk = extractTokens(item.tokens || item);
      const prev = sourceMap.get(name) || {
        source: name,
        sessions: 0,
        messages: 0,
        tokens: 0,
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0
      };
      prev.sessions += toNum(item.sessions);
      prev.messages += toNum(item.events || item.messages);
      prev.tokens += tk.total_tokens;
      prev.input_tokens += tk.input_tokens;
      prev.output_tokens += tk.output_tokens;
      prev.cache_read_tokens += tk.cache_read_tokens;
      sourceMap.set(name, prev);
    }
    const topSources = Array.from(sourceMap.values()).sort(
      (a, b) => (b.sessions - a.sessions) || (b.tokens - a.tokens) || a.source.localeCompare(b.source)
    );

    const modelMap = new Map();
    for (let i = 0; i < byModelRaw.length; i++) {
      const item = byModelRaw[i];
      if (!item || typeof item !== "object") continue;
      const modelName = String(item.model || "").trim();
      if (!modelName || modelName === "<synthetic>") continue;
      const providerName = String(item.provider || "").trim() || "unknown";
      const sourceName = String(item.source || "").trim();
      const tk = extractTokens(item.tokens || item);
      const sess = toNum(item.sessions);
      const ev = toNum(item.events);
      let entry = modelMap.get(modelName);
      if (!entry) {
        entry = {
          model: modelName,
          tokens: 0,
          input_tokens: 0,
          output_tokens: 0,
          cache_read_tokens: 0,
          sessions: 0,
          events: 0,
          sourcesSet: new Set(),
          providerTokens: new Map(),
          providerSessions: new Map()
        };
        modelMap.set(modelName, entry);
      }
      entry.tokens += tk.total_tokens;
      entry.input_tokens += tk.input_tokens;
      entry.output_tokens += tk.output_tokens;
      entry.cache_read_tokens += tk.cache_read_tokens;
      entry.sessions += sess;
      entry.events += ev;
      if (sourceName) entry.sourcesSet.add(sourceName);
      entry.providerTokens.set(providerName, (entry.providerTokens.get(providerName) || 0) + tk.total_tokens);
      entry.providerSessions.set(providerName, (entry.providerSessions.get(providerName) || 0) + sess);
    }

    const allModels = Array.from(modelMap.values()).map(entry => {
      const providers = Array.from(entry.providerTokens.keys());
      providers.sort((a, b) => {
        const diffTok = (entry.providerTokens.get(b) || 0) - (entry.providerTokens.get(a) || 0);
        if (diffTok !== 0) return diffTok;
        const diffSess = (entry.providerSessions.get(b) || 0) - (entry.providerSessions.get(a) || 0);
        if (diffSess !== 0) return diffSess;
        return a.localeCompare(b);
      });
      return {
        model: entry.model,
        provider: providers[0] || "unknown",
        tokens: entry.tokens,
        input_tokens: entry.input_tokens,
        output_tokens: entry.output_tokens,
        cache_read_tokens: entry.cache_read_tokens,
        sessions: entry.sessions,
        events: entry.events,
        sources: Array.from(entry.sourcesSet).sort()
      };
    });

    const top10ByTok = allModels.slice().sort(
      (a, b) => (b.tokens - a.tokens) || (b.sessions - a.sessions)
    ).slice(0, 10);
    const top10BySess = allModels.slice().sort(
      (a, b) => (b.sessions - a.sessions) || (b.tokens - a.tokens)
    ).slice(0, 10);
    const unionModelMap = new Map();
    top10ByTok.forEach(m => unionModelMap.set(m.model, m));
    top10BySess.forEach(m => unionModelMap.set(m.model, m));
    const favoriteModels = Array.from(unionModelMap.values()).sort(
      (a, b) => (b.tokens - a.tokens) || (b.sessions - a.sessions) || a.model.localeCompare(b.model)
    );

    const yearsFound = [];
    for (let i = 0; i < dailyRaw.length; i++) {
      const p = String((dailyRaw[i] && (dailyRaw[i].period || dailyRaw[i].date)) || "");
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p);
      if (m) yearsFound.push(Number(m[1]));
    }
    for (let i = 0; i < monthlyRaw.length; i++) {
      const p = String((monthlyRaw[i] && monthlyRaw[i].period) || "");
      const m = /^(\d{4})-(\d{2})$/.exec(p);
      if (m) yearsFound.push(Number(m[1]));
    }
    const year = yearsFound.length > 0 ? Math.max.apply(null, yearsFound) : new Date().getFullYear();

    const dailyHeatmap = {};
    const activeDateKeys = [];
    for (let i = 0; i < dailyRaw.length; i++) {
      const item = dailyRaw[i];
      if (!item || typeof item !== "object") continue;
      const p = String(item.period || item.date || "");
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p);
      if (!m || Number(m[1]) !== year) continue;
      const sess = toNum(item.sessions);
      const tk = extractTokens(item.tokens || item).total_tokens;
      const prev = dailyHeatmap[p] || [0, 0];
      dailyHeatmap[p] = [prev[0] + sess, prev[1] + tk];
    }
    Object.keys(dailyHeatmap).sort().forEach(k => {
      const pair = dailyHeatmap[k];
      if (pair[0] > 0 || pair[1] > 0) activeDateKeys.push(k);
    });

    let longestStreak = 0;
    let curStreak = 0;
    let prevDayMs = -1;
    for (let i = 0; i < activeDateKeys.length; i++) {
      const ms = Date.parse(activeDateKeys[i] + "T00:00:00Z");
      if (prevDayMs >= 0 && ms - prevDayMs === 86400000) {
        curStreak += 1;
      } else {
        curStreak = 1;
      }
      if (curStreak > longestStreak) longestStreak = curStreak;
      prevDayMs = ms;
    }

    const monthlySessions = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const monthlyTokens = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let hasYearMonthly = false;
    for (let i = 0; i < monthlyRaw.length; i++) {
      const item = monthlyRaw[i];
      if (!item || typeof item !== "object") continue;
      const m = /^(\d{4})-(\d{2})$/.exec(String(item.period || ""));
      if (!m || Number(m[1]) !== year) continue;
      const idx = Number(m[2]) - 1;
      if (idx >= 0 && idx < 12) {
        monthlySessions[idx] += toNum(item.sessions);
        monthlyTokens[idx] += extractTokens(item.tokens || item).total_tokens;
        hasYearMonthly = true;
      }
    }
    if (!hasYearMonthly) {
      Object.keys(dailyHeatmap).forEach(k => {
        const idx = Number(k.slice(5, 7)) - 1;
        if (idx >= 0 && idx < 12) {
          monthlySessions[idx] += dailyHeatmap[k][0];
          monthlyTokens[idx] += dailyHeatmap[k][1];
        }
      });
    }

    let summaryTokens = hasSummary && raw.summary.tokens ? extractTokens(raw.summary.tokens) : null;
    if (!summaryTokens || summaryTokens.total_tokens === 0) {
      const acc = {
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
        reasoning_tokens: 0,
        total_tokens: 0
      };
      const rows = bySourceRaw.length > 0 ? bySourceRaw : dailyRaw;
      for (let i = 0; i < rows.length; i++) {
        const tk = extractTokens((rows[i] && rows[i].tokens) || rows[i]);
        acc.input_tokens += tk.input_tokens;
        acc.output_tokens += tk.output_tokens;
        acc.cache_read_tokens += tk.cache_read_tokens;
        acc.cache_write_tokens += tk.cache_write_tokens;
        acc.reasoning_tokens += tk.reasoning_tokens;
        acc.total_tokens += tk.total_tokens;
      }
      summaryTokens = acc;
    }

    const totalSessionsFromSources = topSources.reduce((s, x) => s + x.sessions, 0);
    const totalSessionsFromMonths = monthlySessions.reduce((s, x) => s + x, 0);
    const totalSessions = hasSummary && toNum(raw.summary.sessions) > 0
      ? toNum(raw.summary.sessions)
      : (totalSessionsFromSources || totalSessionsFromMonths);

    const totalTokens = summaryTokens.total_tokens;
    const cacheReusePct = totalTokens > 0
      ? Math.min(100, Math.round((summaryTokens.cache_read_tokens / totalTokens) * 1000) / 10)
      : 0;

    const firstDate = activeDateKeys[0] || "";
    const lastDate = activeDateKeys[activeDateKeys.length - 1] || "";
    const dateWindow = firstDate && lastDate
      ? formatShortDate(firstDate) + " - " + formatShortDate(lastDate) + ", " + year + " (usage.json)"
      : year + " (usage.json)";

    let spanDays = 0;
    if (firstDate && lastDate) {
      spanDays = Math.floor((Date.parse(lastDate + "T00:00:00Z") - Date.parse(firstDate + "T00:00:00Z")) / 86400000) + 1;
    }
    const coverageWarning = spanDays < 45
      ? "Observed " + Math.max(activeDateKeys.length, spanDays) + "d window (< 45 days) from local usage.json. Prompt voiceprint, longest night, and lost prototypes require running npx @recall-org/recap locally."
      : null;

    const agentsCount = topSources.length > 0 ? topSources.length : (hasSummary ? toNum(raw.summary.sources) : 0);
    const modelsCount = allModels.length > 0 ? allModels.length : (hasSummary ? toNum(raw.summary.models) : 0);
    const denom = Math.max(1, totalSessionsFromSources || totalSessions);
    const quarterlyMix = topSources.length > 0
      ? [{
          quarter: String(year) + " (All)",
          total_sessions: totalSessions,
          top: topSources.slice(0, 3).map(s => ({
            source: s.source,
            sessions: s.sessions,
            pct: Math.round((s.sessions / denom) * 1000) / 10
          }))
        }]
      : [];

    return {
      label: "Local usage.json",
      year: year,
      date_window: dateWindow,
      coverage_warning: coverageWarning,
      total_sessions: totalSessions,
      active_days: activeDateKeys.length,
      longest_streak: longestStreak,
      agents_count: agentsCount,
      hosts_count: 1,
      parent_links: 0,
      night_share_pct: 0,
      cache_reuse_pct: cacheReusePct,
      total_tokens: totalTokens,
      core_skills: 0,
      occasional_skills: 0,
      token_breakdown: {
        total_tokens: totalTokens,
        input_tokens: summaryTokens.input_tokens,
        output_tokens: summaryTokens.output_tokens,
        cache_read_tokens: summaryTokens.cache_read_tokens,
        cache_write_tokens: summaryTokens.cache_write_tokens,
        reasoning_tokens: summaryTokens.reasoning_tokens,
        models_count: modelsCount
      },
      top_sources: topSources,
      favorite_models: favoriteModels,
      quarterly_mix: quarterlyMix,
      first_prompt: { date: "", time: "", source: "", text: "", session_id: "", project: "" },
      latest_prompt: { date: "", time: "", source: "", text: "", session_id: "", project: "" },
      prompt_compression: [],
      top_catchphrases: [],
      night_catchphrases: [],
      longest_night: {
        date: "",
        window: "",
        duration_label: "—",
        duration_min: 0,
        project: "",
        agents: [],
        sessions: 0,
        messages: 0,
        beats: []
      },
      lost_prototypes: [],
      operator_corrections: [],
      unfinished_q4: [],
      hardest_file: { repo: "", file: "", ext: "", agents: 0, sessions: 0, span: "" },
      monthly_sessions: monthlySessions,
      monthly_tokens: monthlyTokens,
      hourly_sessions: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      daily_heatmap: dailyHeatmap,
      top_repos: [],
      commit_night_stat: { night: 0, total: 0, pct: 0 }
    };
  }

  if (typeof globalThis !== "undefined") {
    globalThis.__RECALL_RECAP_USAGE_CONVERTER__ = usageJsonToPersona;
  }
  if (typeof document === "undefined") return;`;
