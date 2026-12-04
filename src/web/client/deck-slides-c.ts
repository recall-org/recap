export const CLIENT_DECK_SLIDES_C = String.raw`  function renderRecapSlideC(cur, vp) {
    if (state.index === 6) {
      const nextYear = cur.year + 1;
      const lost = (cur.lost_prototypes || []).slice(0, 3);
      const ops = cur.operator_corrections || [];
      if (lost.length === 0 && ops.length === 0) {
        vp.innerHTML =
          "<div>" +
            '<div class="kicker">' + t("07 / 带进 " + nextYear + " 的真礼物", "07 / GIFTS FOR " + nextYear) + "</div>" +
            '<h1 class="slide-h1">' + t("复活沉睡原型 & 纠偏胶囊", "Dormant prototypes & Operator Voice") + "</h1>" +
            '<p class="lead-copy">' + t(
              "需要本机 Recall 会话列表才能提取沉睡原型 handoff 与纠偏胶囊。运行 <code>" + CLI_CMD + "</code> 一键本地生成。",
              "Lost prototype handoffs and operator rules require local Recall sessions. Run <code>" + CLI_CMD + "</code> locally to generate them."
            ) + "</p>" +
          "</div>" +
          '<div class="callout-chip">' +
            '<span class="mono" style="font-size:11px; color:var(--accent); font-weight:700;">' + CLI_CMD + "</span>" +
            '<button type="button" class="tap-btn is-primary" data-copy-cli="1" style="margin-top:6px;">' + t("复制本地生成命令", "Copy local CLI command") + "</button>" +
          "</div>";
        wireDemoControls(vp);
        return;
      }
      vp.innerHTML =
        "<div>" +
          '<div class="kicker">' + t("07 / 带进 " + nextYear + " 的真礼物", "07 / GIFTS FOR " + nextYear) + "</div>" +
          '<h1 class="slide-h1">' + t("复活被遗忘的脑洞", "Resurrect dormant prototypes") + "</h1>" +
          '<p class="lead-copy">' + t(
            "git log 没留下的周末狂想，Recall 替你存着完整上下文，一键交给 " + nextYear + " 的新模型接棒。",
            "Weekend prototypes that never hit main still live in Recall. Hand one off to a new model in 1 tap."
          ) + "</p>" +
          '<div class="gift-list">' +
            lost.map((lp, i) => (
              '<div class="gift-item">' +
                '<div class="gift-info">' +
                  '<span class="gift-name">' + (state.revealProject ? esc(clip(lp.project, 22)) : "██████") + "</span>" +
                  '<span class="gift-sub">' + t("沉睡 " + lp.days_dormant + " 天 · " + lp.messages.toLocaleString() + " 条消息", lp.days_dormant + "d dormant · " + lp.messages.toLocaleString() + " msgs") + "</span>" +
                "</div>" +
                '<button type="button" class="tap-btn is-primary" data-resurrect="' + i + '">' + t("复活 ↗", "Revive ↗") + "</button>" +
              "</div>"
            )).join("") +
          "</div>" +
        "</div>" +
        '<div class="callout-chip">' +
          '<span class="mono" style="font-size:10.5px; color:var(--accent); font-weight:700;">' + t(cur.year + " 品味纠偏胶囊", "OPERATOR VOICE CAPSULE") + "</span>" +
          '<p style="font-size:12px; color:var(--ink-soft);">' + t(
            "打包今年你踩刹车的 " + ops.length + " 条真实纠偏原话，带进明年的 AGENTS.md。",
            "Export " + ops.length + " real rules where you steered AI back on track."
          ) + "</p>" +
          '<button type="button" class="tap-btn" id="btn-dl-md" style="margin-top:5px; width:100%;">' + t("下载", "Download") + " operator-voice-" + cur.year + ".md</button>" +
        "</div>";
      vp.querySelectorAll("[data-resurrect]").forEach(btn => {
        btn.addEventListener("click", () => {
          const lp = lost[Number(btn.dataset.resurrect)];
          const label = state.revealProject ? lp.project : t("该沉睡原型", "dormant prototype");
          copyText(
            "recall session handoff --id " + lp.last_session_id + " --to " + state.handoffCli,
            t("已复制 " + label + " 的 handoff 命令", "Copied handoff command for " + label)
          );
        });
      });
      const dlMd = document.getElementById("btn-dl-md");
      if (dlMd) dlMd.addEventListener("click", downloadOpsMarkdown);
      return;
    }

    vp.innerHTML =
      "<div>" +
        '<div class="kicker">' + t("08 / 分享到 X", "08 / SHARE TO X") + "</div>" +
        '<h1 class="slide-h1" style="font-size:21px;">' + t("生成高清战报卡并去 X 发帖", "Generate HD PNG Card & Post on X") + "</h1>" +
        '<div class="ratio-row">' +
          '<button type="button" class="ratio-btn" data-ratio="16:9" aria-pressed="' + (state.ratio === "16:9") + '">' + t("X 横图 16:9", "X Wide 16:9") + "</button>" +
          '<button type="button" class="ratio-btn" data-ratio="4:5" aria-pressed="' + (state.ratio === "4:5") + '">' + t("手机竖图 4:5", "Portrait 4:5") + "</button>" +
        "</div>" +
        '<div class="canvas-frame"><canvas id="share-canvas" aria-label="Recall Recap PNG preview"></canvas></div>' +
        '<div class="privacy-chips">' +
          '<button type="button" class="priv-chip" data-priv="voice" aria-pressed="' + state.revealVoice + '">' + (state.revealVoice ? t("✓ 口头禅", "✓ Voice") : t("██ 口头禅", "██ Voice")) + "</button>" +
          '<button type="button" class="priv-chip" data-priv="project" aria-pressed="' + state.revealProject + '">' + (state.revealProject ? t("✓ 项目名", "✓ Repos") : t("██ 项目名", "██ Repos")) + "</button>" +
          '<button type="button" class="priv-chip" data-priv="tokens" aria-pressed="' + state.revealTokens + '">' + (state.revealTokens ? t("✓ Token 量", "✓ Tokens") : t("██ Token 量", "██ Tokens")) + "</button>" +
        "</div>" +
      "</div>" +
      '<div class="x-actions">' +
        '<button type="button" class="x-btn-main" id="btn-share-x">' + t("复制高清 PNG 并去 X 发帖 ↗", "Copy HD PNG & Post on X ↗") + "</button>" +
        '<div class="x-btn-row">' +
          '<button type="button" class="x-btn-sub" id="btn-native-save">' + t("系统分享 / 存图", "Share / Save PNG") + "</button>" +
          '<button type="button" class="x-btn-sub" id="btn-slide-report">' + t("完整网页版 →", "Full Web Report →") + "</button>" +
        "</div>" +
      "</div>";

    wireShareActions("share-canvas", "btn-share-x", "btn-native-save");

    vp.querySelectorAll("[data-ratio]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.ratio = btn.dataset.ratio;
        renderRecapSlide();
      });
    });

    vp.querySelectorAll("[data-priv]").forEach(btn => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.priv;
        if (k === "voice") state.revealVoice = !state.revealVoice;
        if (k === "project") state.revealProject = !state.revealProject;
        if (k === "tokens") state.revealTokens = !state.revealTokens;
        renderRecapSlide();
      });
    });

    document.getElementById("btn-slide-report").addEventListener("click", () => setView("report"));
  }

  function renderRecapSlide() {
    const cur = d();
    const deck = document.getElementById("phone-deck");
    const vp = document.getElementById("slide-viewport");
    deck.classList.toggle("is-dark-slide", state.index === 5);
    if (renderRecapSlideA(cur, vp)) return;
    if (renderRecapSlideB(cur, vp)) return;
    renderRecapSlideC(cur, vp);
  }

  function renderRecap() {
    renderRecapChrome();
    renderRecapSlide();
  }`;
