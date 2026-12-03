export const WEB_STYLES_SLIDES = `.seg-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 10px;
  background-color: var(--card-soft);
  padding: 3px;
  border-radius: 11px;
  border: 1px solid var(--rule);
}
.seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--ink-soft);
  border-radius: 8px;
  padding: 7px 8px;
  font-size: 12px;
  font-weight: 700;
  transition: background-color 140ms ease, color 140ms ease;
}
.seg-btn[aria-pressed="true"] {
  background-color: var(--ink);
  color: var(--card);
}

.fleet-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}
.fleet-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fleet-meta {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 12.5px;
}
.fleet-meta-right {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
}
.fleet-sub {
  font-size: 10.5px;
  color: var(--muted);
}
.fleet-track {
  height: 8px;
  background-color: var(--card-soft);
  border-radius: 99px;
  overflow: hidden;
}
.fleet-fill {
  height: 100%;
  background-color: var(--ink);
  border-radius: 99px;
  transition: width 220ms ease;
}
.fleet-row:first-child .fleet-fill { background-color: var(--accent); }

.crown-card {
  margin-top: 10px;
  background-color: var(--ink);
  color: var(--card);
  border-radius: 16px;
  padding: 13px 15px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.crown-tag {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--accent-soft);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.crown-name {
  font-family: var(--font-mono);
  font-size: 21px;
  font-weight: 800;
  letter-spacing: -0.02em;
  word-break: break-all;
}
.crown-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: #c7c1b5;
}

.callout-chip {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 13px;
  padding: 10px 13px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.voice-giant-card {
  background-color: var(--ink);
  color: var(--card);
  border-radius: 18px;
  padding: 16px 16px;
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.voice-giant-word {
  font-size: 48px;
  font-weight: 800;
  line-height: 1.04;
  letter-spacing: -0.03em;
}
.voice-sub-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 7px;
  margin-top: 10px;
}
.voice-mini {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 12px;
  padding: 9px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.voice-mini strong { font-size: 13px; }
.voice-mini span { font-family: var(--font-mono); font-size: 10.5px; color: var(--muted); }

.quote-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}
.quote-card {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 14px;
  padding: 12px 13px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.quote-card.is-start { border-left: 3px solid var(--muted); }
.quote-card.is-end { border-left: 3px solid var(--accent); }
.quote-meta {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--muted);
}
.quote-prose {
  font-size: 13px;
  line-height: 1.5;
  color: var(--ink);
}

.night-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 9px;
  margin-top: 12px;
}
.night-tile {
  background-color: var(--dark-elev);
  border: 1px solid #302e2a;
  border-radius: 13px;
  padding: 11px 12px;
}
.night-file-card {
  background-color: var(--dark-elev);
  border: 1px solid #35322d;
  border-radius: 14px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.gift-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}
.gift-item {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 12px;
  padding: 9px 11px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.gift-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.gift-name {
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gift-sub {
  font-size: 11px;
  color: var(--muted);
}
.tap-btn {
  appearance: none;
  border: 1px solid var(--rule-strong);
  background-color: var(--card-soft);
  color: var(--ink);
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 11.5px;
  font-weight: 700;
  flex-shrink: 0;
}
.tap-btn.is-primary {
  background-color: var(--accent);
  color: #ffffff;
  border-color: var(--accent);
}

.ratio-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
  margin-top: 8px;
}
.ratio-btn {
  appearance: none;
  border: 1px solid var(--rule-strong);
  background-color: var(--card-elev);
  color: var(--ink);
  border-radius: 10px;
  padding: 7px 9px;
  font-size: 11.5px;
  font-weight: 700;
}
.ratio-btn[aria-pressed="true"] {
  background-color: var(--ink);
  color: var(--card);
  border-color: var(--ink);
}

.canvas-frame {
  margin-top: 8px;
  background-color: var(--card-elev);
  border: 1px solid var(--rule-strong);
  border-radius: 13px;
  padding: 7px;
  display: flex;
  justify-content: center;
  align-items: center;
}
.canvas-frame canvas {
  display: block;
  max-width: 100%;
  max-height: 240px;
  width: auto;
  height: auto;
  border-radius: 7px;
}

.privacy-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}
.priv-chip {
  appearance: none;
  border: 1px solid var(--rule-strong);
  border-radius: 99px;
  padding: 4px 9px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 600;
  background-color: var(--ink);
  color: var(--card);
}
.priv-chip[aria-pressed="true"] {
  background-color: var(--card-elev);
  color: var(--ink);
  border-color: var(--accent);
}

.x-actions {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.x-btn-main {
  appearance: none;
  width: 100%;
  background-color: var(--ink);
  color: var(--card);
  border: none;
  border-radius: 11px;
  padding: 11px 13px;
  font-size: 13.5px;
  font-weight: 700;
}
.x-btn-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}
.x-btn-sub {
  appearance: none;
  width: 100%;
  background-color: var(--card-elev);
  color: var(--ink);
  border: 1px solid var(--rule-strong);
  border-radius: 11px;
  padding: 9px 10px;
  font-size: 12px;
  font-weight: 600;
}

.toast-msg {
  position: fixed;
  left: 50%;
  transform: translate(-50%, 10px);
  bottom: 26px;
  z-index: 90;
  background-color: var(--ink);
  color: var(--card);
  border-radius: 10px;
  padding: 10px 16px;
  font-size: 12.5px;
  font-weight: 600;
  text-align: center;
  box-shadow: 0 10px 26px rgb(0 0 0 / 0.25);
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease, transform 180ms ease;
  max-width: min(92vw, 420px);
}
.toast-msg.is-shown {
  opacity: 1;
  transform: translate(-50%, 0);
}

.deck-bottom {
  padding: 9px 16px calc(12px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--rule);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.phone-deck.is-dark-slide .deck-bottom { border-top-color: #2b2926; }
.nav-btn {
  appearance: none;
  border: 1px solid var(--rule-strong);
  background-color: var(--card-elev);
  color: var(--ink);
  border-radius: 11px;
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 700;
}
.nav-btn:disabled { opacity: 0.35; cursor: default; }
.nav-btn.is-next {
  background-color: var(--accent);
  color: #ffffff;
  border-color: var(--accent);
}
.phone-deck.is-dark-slide .nav-btn:not(.is-next) {
  background-color: var(--dark-elev);
  color: var(--dark-ink);
  border-color: #3a3732;
}
.page-counter {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--muted);
  text-align: center;
}
.phone-deck.is-dark-slide .page-counter { color: var(--dark-muted); }

.desk-dock {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  max-width: 560px;
}
.desk-report-cta {
  appearance: none;
  border: 1px solid var(--rule-strong);
  background-color: var(--card-elev);
  color: var(--ink);
  border-radius: 99px;
  padding: 7px 16px;
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: border-color 140ms ease, transform 140ms ease;
}
.desk-report-cta:hover { border-color: var(--accent); transform: translateY(-1px); }

.edge-switcher {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}
.edge-pill {
  appearance: none;
  background: transparent;
  border: 1px solid var(--rule-strong);
  border-radius: 99px;
  padding: 3px 9px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}
.edge-pill[aria-pressed="true"] {
  background-color: var(--ink);
  color: var(--card);
  border-color: var(--ink);
}

@media (max-height: 700px) {
  .slide-viewport { padding: 6px 16px 8px; gap: 9px; }
  .slide-h1 { font-size: 21px; }
  .hero-number { font-size: 46px; margin: 5px 0 2px; }
  .token-hero-pill { margin-top: 6px; padding: 5px 10px; font-size: 11.5px; }
  .stat-trio { margin-top: 8px; }
  .stat-tile { padding: 7px 8px; }
  .stat-val { font-size: 16px; }
  .spark-box { margin-top: 7px; padding: 8px 10px; }
  .spark-bars { height: 28px; }
  .fleet-list { gap: 7px; margin-top: 8px; }
  .crown-card { padding: 10px 12px; margin-top: 7px; }
  .crown-name { font-size: 18px; }
  .canvas-frame canvas { max-height: 170px; }
  .x-btn-main { padding: 9px 12px; font-size: 13px; }
  .x-btn-sub { padding: 7px 8px; font-size: 11.5px; }
  .deck-bottom { padding: 7px 14px calc(10px + env(safe-area-inset-bottom, 0px)); }
  .nav-btn { padding: 8px 10px; font-size: 12.5px; }
}

@media (max-width: 560px) {
  .stage-shell { padding: 0; gap: 0; justify-content: flex-start; }
  .deck-row { max-width: 100%; height: 100dvh; }
  .side-arrow, .desk-dock { display: none; }
  .mobile-demo-bar:not(.is-hidden) { display: flex; }
  .phone-deck {
    max-width: 100%;
    height: 100dvh;
    min-height: 100dvh;
    border: none;
    border-radius: 0;
    box-shadow: none;
  }
}`;
