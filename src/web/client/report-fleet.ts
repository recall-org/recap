export const CLIENT_REPORT_FLEET = String.raw`  function renderReportFleetHtml(r) {
    const { cur, agents, isAgentTok, maxAgent, models, isModelTok, maxModel, favModel } = r;
    return (
      '<section class="rep-section" id="sec-fleet">' +
        '<div class="rep-sec-head"><div>' +
          '<div class="kicker">02 / ' + t("CODING AGENTS 编队 & 最喜欢的模型", "CODING AGENTS & FAVORITE MODELS") + "</div>" +
          '<h2 class="rep-title">' + t("按会话数看频率，切到 Token 看重度消耗", "Toggle Sessions vs. Token Volume across Agents & Models") + "</h2>" +
        "</div></div>" +
        '<div class="rep-grid-2">' +
          '<div class="rep-panel">' +
            '<div class="rep-panel-head">' +
              '<span class="rep-panel-title">' + t("主力 Coding Agents (Top 10)", "Top Coding Agents (Top 10)") + "</span>" +
              '<span class="mini-seg">' +
                '<button type="button" data-rametric="sessions" aria-pressed="' + (!isAgentTok) + '">' + t("会话数", "Sessions") + "</button>" +
                '<button type="button" data-rametric="tokens" aria-pressed="' + isAgentTok + '">' + t("Token 用量", "Tokens") + "</button>" +
              "</span>" +
            "</div>" +
            '<div class="fleet-list" style="margin-top:4px;">' +
              agents.map((s, idx) => {
                const primary = isAgentTok
                  ? (s.tokens > 0 ? fmtTokens(s.tokens) : t("未上报 Token", "No telemetry"))
                  : s.sessions.toLocaleString() + t(" 次", "");
                const secondary = isAgentTok
                  ? s.sessions.toLocaleString() + t(" 次会话", " sess")
                  : (s.tokens > 0 ? fmtTokens(s.tokens) + " tok" : t("无 Token", "no tok"));
                const val = isAgentTok ? s.tokens : s.sessions;
                const pct = val > 0 ? Math.max(4, Math.round(val / maxAgent * 100)) : 2;
                return (
                  '<div class="fleet-row">' +
                    '<div class="fleet-meta">' +
                      "<strong>#" + (idx + 1) + " " + esc(s.source) + "</strong>" +
                      '<span class="fleet-meta-right"><span>' + primary + '</span><span class="fleet-sub">' + secondary + "</span></span>" +
                    "</div>" +
                    '<div class="fleet-track"><div class="fleet-fill" style="width:' + pct + "%;" + (idx > 0 ? "background-color:var(--ink);" : "") + '"></div></div>' +
                  "</div>"
                );
              }).join("") +
            "</div>" +
            '<div style="margin-top:8px;">' +
              '<div class="mono" style="font-size:11px; color:var(--accent); font-weight:700; margin-bottom:6px;">' + t("四季度主力演变", "QUARTERLY FLEET EVOLUTION") + "</div>" +
              '<table class="q-table"><thead><tr><th>' + t("季度", "Qtr") + "</th><th>" + t("会话", "Sess") + "</th><th>" + t("前三主力", "Top 3 Agents") + "</th></tr></thead><tbody>" +
                (cur.quarterly_mix || []).map(q => (
                  "<tr><td><strong>" + esc(q.quarter) + "</strong></td><td>" + q.total_sessions.toLocaleString() + "</td><td>" + q.top.map(x => esc(x.source) + " " + x.pct + "%").join(" · ") + "</td></tr>"
                )).join("") +
              "</tbody></table>" +
            "</div>" +
          "</div>" +
          '<div class="rep-panel">' +
            '<div class="rep-panel-head">' +
              '<span class="rep-panel-title">' + t("最喜欢的模型 (Top 10)", "Favorite Models (Top 10)") + "</span>" +
              '<span class="mini-seg">' +
                '<button type="button" data-rmdmetric="tokens" aria-pressed="' + isModelTok + '">' + t("Token 用量", "Tokens") + "</button>" +
                '<button type="button" data-rmdmetric="sessions" aria-pressed="' + (!isModelTok) + '">' + t("会话数", "Sessions") + "</button>" +
              "</span>" +
            "</div>" +
            '<div class="crown-card" style="margin-top:2px;">' +
              '<span class="crown-tag">★ #1 ' + t("最喜欢的模型", "FAVORITE MODEL") + (favModel.provider ? " · " + esc(favModel.provider) : "") + "</span>" +
              '<div class="crown-name">' + esc(favModel.model) + "</div>" +
              '<div class="crown-metrics">' +
                "<span>" + fmtTokens(favModel.tokens) + " Tokens</span>" +
                "<span>" + favModel.sessions.toLocaleString() + " " + t("次会话", "sessions") + "</span>" +
                "<span>" + esc((favModel.sources || []).join(", ")) + "</span>" +
              "</div>" +
            "</div>" +
            '<div class="fleet-list" style="margin-top:4px;">' +
              models.slice(1).map((m, idx) => {
                const primary = isModelTok ? fmtTokens(m.tokens) : m.sessions.toLocaleString() + t(" 次", "");
                const secondary = isModelTok
                  ? m.sessions.toLocaleString() + t(" 次", " sess") + " · " + esc(m.provider)
                  : fmtTokens(m.tokens) + " tok · " + esc(m.provider);
                const val = isModelTok ? m.tokens : m.sessions;
                const pct = Math.max(5, Math.round(val / maxModel * 100));
                return (
                  '<div class="fleet-row">' +
                    '<div class="fleet-meta">' +
                      "<strong>#" + (idx + 2) + " " + esc(m.model) + "</strong>" +
                      '<span class="fleet-meta-right"><span>' + primary + '</span><span class="fleet-sub">' + secondary + "</span></span>" +
                    "</div>" +
                    '<div class="fleet-track"><div class="fleet-fill" style="width:' + pct + '%; background-color:var(--ink);"></div></div>' +
                  "</div>"
                );
              }).join("") +
            "</div>" +
            '<div style="margin-top:6px;">' +
              '<div class="mono" style="font-size:11px; color:var(--muted); font-weight:700; margin-bottom:6px;">' + t("最常协作的代码仓库", "TOP WORKSPACE REPOS") + "</div>" +
              '<div class="repo-chips">' +
                ((cur.top_repos || []).length > 0
                  ? cur.top_repos.map(r => '<span class="repo-chip"><strong>' + (state.revealProject ? esc(r.repo) : "██████") + '</strong><span style="color:var(--muted);">' + r.sessions.toLocaleString() + " · " + r.agents + " CLI</span></span>").join("")
                  : '<span class="mono" style="font-size:11.5px; color:var(--muted);">' + t("运行本机 CLI 解锁仓库分布", "Run local CLI for workspace repo stats") + "</span>") +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }`;
