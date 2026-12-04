export const CLIENT_BOOTSTRAP = String.raw`  function renderApp() {
    const recapEl = document.getElementById("recap-shell");
    const reportEl = document.getElementById("report-shell");
    if (state.view === "report") {
      recapEl.classList.add("is-hidden");
      reportEl.classList.remove("is-hidden");
      renderReport();
    } else {
      reportEl.classList.add("is-hidden");
      recapEl.classList.remove("is-hidden");
      renderRecap();
    }
  }

  const fileInput = document.getElementById("usage-file-input");
  if (fileInput) {
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) handleUsageFile(file);
    });
  }

  document.getElementById("btn-prev").addEventListener("click", () => go(state.index - 1));
  document.getElementById("btn-next").addEventListener("click", () => go(state.index + 1));
  document.getElementById("desk-prev").addEventListener("click", () => go(state.index - 1));
  document.getElementById("desk-next").addEventListener("click", () => go(state.index + 1));
  document.getElementById("btn-jump-x").addEventListener("click", () => go(TOTAL - 1));
  document.getElementById("btn-open-report").addEventListener("click", () => setView("report"));
  document.getElementById("desk-report-cta").addEventListener("click", () => setView("report"));
  document.getElementById("btn-lang").addEventListener("click", toggleLang);
  document.getElementById("btn-theme").addEventListener("click", toggleTheme);

  document.getElementById("rep-sw-recap").addEventListener("click", () => setView("recap"));
  document.getElementById("rep-sw-report").addEventListener("click", () => setView("report"));
  document.getElementById("rep-lang-btn").addEventListener("click", toggleLang);
  document.getElementById("rep-theme-btn").addEventListener("click", toggleTheme);
  document.getElementById("rep-share-btn").addEventListener("click", () => setView("report", "sec-share"));

  const deckEl = document.getElementById("phone-deck");
  deckEl.addEventListener("touchstart", e => {
    if (!e.touches[0]) return;
    state.touchStartX = e.touches[0].clientX;
    state.touchStartY = e.touches[0].clientY;
  }, { passive: true });

  deckEl.addEventListener("touchend", e => {
    if (!e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - state.touchStartX;
    const dy = e.changedTouches[0].clientY - state.touchStartY;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && state.index < TOTAL - 1) go(state.index + 1);
      else if (dx > 0 && state.index > 0) go(state.index - 1);
    }
  }, { passive: true });

  window.addEventListener("keydown", e => {
    if (state.view !== "recap" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " " && e.target && e.target.closest && e.target.closest("button, a, input, label")) return;
    if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      go(state.index + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (state.index > 0) go(state.index - 1);
    }
  });

  window.addEventListener("hashchange", () => {
    if (location.hash === "#report" && state.view !== "report") {
      state.view = "report";
      renderApp();
    } else if (location.hash === "#recap" && state.view !== "recap") {
      state.view = "recap";
      renderApp();
    }
  });

  resetSelectedOps();
  syncDocMeta();
  renderApp();`;
