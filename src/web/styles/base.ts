export const WEB_STYLES_BASE = `:root {
  --bg: #ece7dc;
  --card: #f7f3ea;
  --card-elev: #ffffff;
  --card-soft: #eee8db;
  --ink: #161615;
  --ink-soft: #4c4943;
  --muted: #78746b;
  --rule: #ddd6c8;
  --rule-strong: #c8bfb0;
  --accent: #d9480f;
  --accent-soft: #ff6b35;
  --accent-bg: #fceae1;
  --dark-card: #141413;
  --dark-elev: #201f1d;
  --dark-ink: #f5f1e8;
  --dark-muted: #a19b90;
  --ok: #1f7a4c;
  --font-sans: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

html[data-theme="dark"] {
  --bg: #0c0c0b;
  --card: #151514;
  --card-elev: #1e1e1c;
  --card-soft: #262522;
  --ink: #f3efe6;
  --ink-soft: #c7c1b5;
  --muted: #8f897e;
  --rule: #2a2926;
  --rule-strong: #3d3b36;
  --accent: #ff5a1f;
  --accent-soft: #ff7a48;
  --accent-bg: #321b11;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  min-height: 100%;
  background-color: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  overscroll-behavior-x: none;
}
button { font: inherit; cursor: pointer; }
.mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.is-hidden { display: none !important; }

.stage-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 14px 14px 16px;
  gap: 10px;
}

.deck-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  width: 100%;
  max-width: 560px;
}

.side-arrow {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--rule-strong);
  background-color: var(--card-elev);
  color: var(--ink);
  display: grid;
  place-items: center;
  font-size: 20px;
  flex-shrink: 0;
  transition: transform 140ms ease, background-color 140ms ease;
}
.side-arrow:hover:not(:disabled) { transform: scale(1.06); background-color: var(--card-soft); }
.side-arrow:disabled { opacity: 0.32; cursor: default; }

.phone-deck {
  width: 100%;
  max-width: 430px;
  height: min(812px, calc(100dvh - 138px));
  min-height: 580px;
  background-color: var(--card);
  border: 1px solid var(--rule-strong);
  border-radius: 28px;
  box-shadow: 0 24px 64px rgb(0 0 0 / 0.14);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
  touch-action: pan-y;
}
.phone-deck.is-dark-slide {
  background-color: var(--dark-card);
  color: var(--dark-ink);
  border-color: #2f2d29;
}

.deck-top {
  padding: calc(12px + env(safe-area-inset-top, 0px)) 16px 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.mobile-demo-bar {
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  background-color: var(--accent-bg);
  border: 1px solid var(--accent);
  border-radius: 10px;
  padding: 4px 8px;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--ink);
}
.phone-deck.is-dark-slide .mobile-demo-bar {
  background-color: #2a1810;
  color: var(--dark-ink);
  border-color: #7c3618;
}
.mobile-demo-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.mobile-demo-btn {
  appearance: none;
  border: 1px solid var(--accent);
  background-color: var(--card-elev);
  color: var(--ink);
  border-radius: 7px;
  padding: 2px 6px;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}
.mobile-demo-btn.is-accent {
  background-color: var(--accent);
  color: #ffffff;
}

.progress-bars {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
}
.prog-seg {
  appearance: none;
  border: none;
  padding: 5px 0;
  background: transparent;
}
.prog-track {
  display: block;
  height: 3px;
  border-radius: 99px;
  background-color: var(--rule-strong);
  overflow: hidden;
}
.phone-deck.is-dark-slide .prog-track { background-color: #35332f; }
.prog-fill {
  display: block;
  height: 100%;
  width: 0%;
  background-color: var(--ink);
  border-radius: 99px;
  transition: width 180ms ease;
}
.phone-deck.is-dark-slide .prog-fill { background-color: var(--dark-ink); }
.prog-seg.is-done .prog-fill { width: 100%; }
.prog-seg.is-active .prog-fill { width: 100%; background-color: var(--accent); }

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.brand-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
  white-space: nowrap;
  text-decoration: none;
  transition: color 120ms ease;
}
.brand-pill:hover { color: var(--ink); }
.phone-deck.is-dark-slide .brand-pill { color: var(--dark-muted); }
.phone-deck.is-dark-slide .brand-pill:hover { color: var(--dark-ink); }
.brand-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background-color: var(--accent);
  flex-shrink: 0;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.mini-pill {
  appearance: none;
  background-color: var(--card-soft);
  color: var(--ink);
  border: 1px solid var(--rule);
  border-radius: 99px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  line-height: 1.2;
}
.mini-pill.is-accent {
  background-color: var(--accent);
  color: #ffffff;
  border-color: var(--accent);
}
.phone-deck.is-dark-slide .mini-pill:not(.is-accent) {
  background-color: var(--dark-elev);
  color: var(--dark-ink);
  border-color: #36342f;
}

.slide-viewport {
  flex: 1;
  min-height: 0;
  padding: 8px 20px 10px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  overflow-y: auto;
  animation: slideEnter 150ms ease-out;
}
@keyframes slideEnter {
  from { transform: translateY(5px); }
  to { transform: translateY(0); }
}

.kicker {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 6px;
}
.slide-h1 {
  font-size: 25px;
  font-weight: 800;
  line-height: 1.16;
  letter-spacing: -0.03em;
}
.hero-number {
  font-family: var(--font-mono);
  font-size: 56px;
  font-weight: 800;
  line-height: 0.96;
  letter-spacing: -0.04em;
  margin: 8px 0 4px;
}
.hero-unit {
  font-size: 14.5px;
  color: var(--ink-soft);
  font-weight: 600;
}
.lead-copy {
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--ink-soft);
  margin-top: 8px;
}
.phone-deck.is-dark-slide .lead-copy,
.phone-deck.is-dark-slide .hero-unit { color: var(--dark-muted); }

.token-hero-pill {
  margin-top: 10px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--ink);
  color: var(--card);
  border-radius: 12px;
  padding: 7px 12px;
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 700;
}
.token-hero-pill .tok-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--accent-soft);
}
.token-hero-pill .tok-sub {
  color: #b7b1a6;
  font-weight: 600;
  font-size: 11px;
}

.stat-trio {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 12px;
}
.stat-tile {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 13px;
  padding: 10px 9px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.stat-val {
  font-family: var(--font-mono);
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.stat-lbl {
  font-size: 11px;
  color: var(--muted);
}

.spark-box {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 13px;
  padding: 10px 12px;
  margin-top: 10px;
}
.spark-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--muted);
  margin-bottom: 7px;
}
.mini-seg {
  display: inline-flex;
  background-color: var(--card-soft);
  border-radius: 99px;
  padding: 2px;
  gap: 2px;
}
.mini-seg button {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 99px;
}
.mini-seg button[aria-pressed="true"] {
  background-color: var(--ink);
  color: var(--card);
}

.spark-bars {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 4px;
  align-items: end;
  height: 38px;
}
.spark-bar {
  background-color: var(--rule-strong);
  border-radius: 2px;
  min-height: 4px;
}
.spark-bar.is-peak { background-color: var(--accent); }

.notice-banner {
  background-color: var(--accent-bg);
  border: 1px solid var(--accent);
  border-radius: 11px;
  padding: 8px 11px;
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--ink);
  margin-top: 8px;
}

#recap-demo-slot {
  width: 100%;
  max-width: 430px;
}
.demo-callout {
  width: 100%;
  max-width: 430px;
  background-color: var(--card);
  border: 1px dashed var(--accent);
  border-radius: 16px;
  padding: 8px 11px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.demo-callout.is-report {
  max-width: none;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 12px 16px;
  border-radius: 16px;
}
.demo-callout.is-dragover {
  background-color: var(--accent-bg);
  border-style: solid;
}
.demo-callout-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.demo-badge-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--accent);
}
.demo-sub-line {
  font-size: 11px;
  line-height: 1.4;
  color: var(--ink-soft);
}
.demo-export-bar {
  appearance: none;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 2px;
  padding: 4px 8px;
  border-radius: 7px;
  border: 1px solid var(--rule-strong);
  background-color: var(--card-soft);
  color: var(--ink);
  cursor: pointer;
  text-align: left;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.demo-export-bar:hover {
  border-color: var(--accent);
  background-color: var(--accent-bg);
}
.demo-callout.is-report .demo-export-bar {
  width: auto;
  align-self: flex-start;
}
.demo-export-code {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.demo-export-tag {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  color: var(--accent);
  white-space: nowrap;
  flex-shrink: 0;
}
.demo-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  width: 100%;
}
.demo-callout.is-report .demo-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  width: auto;
}
.demo-cmd-btn {
  appearance: none;
  border: 1px solid var(--ink);
  background-color: var(--ink);
  color: var(--card);
  border-radius: 9px;
  padding: 6px 10px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-align: center;
  white-space: nowrap;
}
.demo-drop-btn {
  appearance: none;
  border: 1px solid var(--accent);
  background-color: var(--card-elev);
  color: var(--ink);
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 11.5px;
  font-weight: 700;
  text-align: center;
  white-space: nowrap;
}
.demo-drop-btn:hover {
  background-color: var(--accent-bg);
}
.deck-colophon,
.report-colophon {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
  text-align: center;
  line-height: 1.4;
}
.report-colophon {
  padding: 4px 0 12px;
}
.colophon-star {
  color: var(--ink-soft);
  text-decoration: none;
  border-bottom: 1px dashed var(--rule-strong);
  padding-bottom: 1px;
  transition: color 120ms ease, border-color 120ms ease;
}
.colophon-star:hover {
  color: var(--accent);
  border-bottom-color: var(--accent);
}
.slide-star-link {
  display: block;
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--muted);
  text-align: center;
  text-decoration: none;
  transition: color 120ms ease;
}
.slide-star-link:hover {
  color: var(--accent);
}
.redact-strip {
  appearance: none;
  border: 1px solid rgba(22, 22, 21, 0.22);
  background-color: #242320;
  color: transparent;
  padding: 1px 6px;
  border-radius: 4px;
  font: inherit;
  font-weight: 700;
  line-height: 1.25;
  display: inline;
  cursor: pointer;
  user-select: none;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}
.gift-name .redact-strip {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: bottom;
}
.redact-strip:hover {
  background-color: #3b3833;
  border-color: var(--accent);
}
.redact-strip:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.redact-strip.is-open {
  background-color: var(--accent-bg);
  color: var(--ink);
  border-color: var(--accent);
  border-style: dashed;
  user-select: text;
}
.redact-strip.is-open:hover {
  background-color: var(--card-soft);
}
html[data-theme="dark"] .redact-strip,
.phone-deck.is-dark-slide .redact-strip,
.rep-section.is-dark-band .redact-strip,
.token-hero-pill .redact-strip {
  background-color: #46433d;
  border-color: #69645b;
  color: transparent;
}
html[data-theme="dark"] .redact-strip:hover,
.phone-deck.is-dark-slide .redact-strip:hover,
.rep-section.is-dark-band .redact-strip:hover,
.token-hero-pill .redact-strip:hover {
  background-color: #59554d;
  border-color: var(--accent-soft);
}
html[data-theme="dark"] .redact-strip.is-open {
  background-color: var(--accent-bg);
  color: var(--ink);
  border-color: var(--accent-soft);
}
.phone-deck.is-dark-slide .redact-strip.is-open,
.rep-section.is-dark-band .redact-strip.is-open,
.token-hero-pill .redact-strip.is-open {
  background-color: #321b11;
  color: var(--dark-ink);
  border-color: var(--accent-soft);
}
.receipt-paper .redact-strip,
html[data-theme="dark"] .receipt-paper .redact-strip {
  background-color: #181817;
  border-color: #181817;
  color: transparent;
  padding: 0 5px;
  border-radius: 3px;
}
.receipt-paper .redact-strip:hover,
html[data-theme="dark"] .receipt-paper .redact-strip:hover {
  background-color: #353330;
  border-color: #d9480f;
}
.receipt-paper .redact-strip.is-open,
html[data-theme="dark"] .receipt-paper .redact-strip.is-open {
  background-color: #fceae1;
  color: #181817;
  border-color: #d9480f;
  border-style: dashed;
}
.receipt-paper .redact-strip.is-open:hover,
html[data-theme="dark"] .receipt-paper .redact-strip.is-open:hover {
  background-color: #f3dfd3;
}`;
