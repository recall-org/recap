export const WEB_STYLES_REPORT = `.report-shell {
  min-height: 100dvh;
  background-color: var(--bg);
  color: var(--ink);
}
.report-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background-color: var(--card);
  border-bottom: 1px solid var(--rule-strong);
  backdrop-filter: blur(10px);
}
.report-header-inner {
  max-width: 1160px;
  margin: 0 auto;
  padding: 11px 20px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.report-nav-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.report-nav-links a {
  text-decoration: none;
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 9px;
  border-radius: 99px;
  border: 1px solid transparent;
}
.report-nav-links a:hover {
  border-color: var(--rule-strong);
  color: var(--ink);
}
.view-switch {
  display: inline-flex;
  background-color: var(--card-soft);
  border: 1px solid var(--rule-strong);
  border-radius: 99px;
  padding: 2px;
  gap: 2px;
}
.view-switch button {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--ink-soft);
  font-size: 11.5px;
  font-weight: 700;
  padding: 5px 11px;
  border-radius: 99px;
}
.view-switch button[aria-pressed="true"] {
  background-color: var(--ink);
  color: var(--card);
}

.report-main {
  max-width: 1160px;
  margin: 0 auto;
  padding: 24px 20px 80px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.report-subbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 4px;
}
.rep-section {
  background-color: var(--card);
  border: 1px solid var(--rule-strong);
  border-radius: 22px;
  padding: 24px 24px 26px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  scroll-margin-top: 76px;
}
.rep-section.is-dark-band {
  background-color: var(--dark-card);
  color: var(--dark-ink);
  border-color: #2f2d29;
}
.rep-sec-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}
.rep-title {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.2;
}
.rep-sub {
  font-size: 13.5px;
  color: var(--ink-soft);
  margin-top: 4px;
}
.rep-section.is-dark-band .rep-sub { color: var(--dark-muted); }

.kpi-grid-6 {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}
.kpi-card {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 14px;
  padding: 14px 13px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.kpi-card.is-highlight {
  background-color: var(--ink);
  color: var(--card);
  border-color: var(--ink);
}
.kpi-num {
  font-family: var(--font-mono);
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.03em;
}
.kpi-lbl {
  font-size: 11.5px;
  color: var(--muted);
}
.kpi-card.is-highlight .kpi-lbl { color: #b7b1a6; }

.anatomy-box {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 14px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.anatomy-bar {
  display: flex;
  height: 14px;
  border-radius: 99px;
  overflow: hidden;
  gap: 2px;
  background-color: var(--card-soft);
}
.anatomy-seg { height: 100%; }
.anatomy-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  font-family: var(--font-mono);
  font-size: 12px;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.legend-swatch {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
}

.rep-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.rep-panel {
  background-color: var(--card-elev);
  border: 1px solid var(--rule);
  border-radius: 16px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rep-panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.rep-panel-title {
  font-size: 16px;
  font-weight: 800;
}

.month-bars-lg {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
  align-items: end;
  height: 148px;
  padding-top: 16px;
}
.mbar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  height: 100%;
  justify-content: flex-end;
}
.mbar-val {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--muted);
}
.mbar-fill {
  width: 100%;
  max-width: 34px;
  border-radius: 5px 5px 2px 2px;
  background-color: var(--rule-strong);
  min-height: 4px;
}
.mbar-fill.is-peak { background-color: var(--accent); }
.mbar-lbl {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--muted);
}

.heatmap-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-x: auto;
}
.heatmap-grid {
  display: grid;
  grid-template-rows: repeat(7, 13px);
  grid-auto-flow: column;
  grid-auto-columns: 13px;
  gap: 3px;
  width: max-content;
}
.hm-cell {
  width: 13px;
  height: 13px;
  border-radius: 3px;
  background-color: var(--card-soft);
  border: 1px solid transparent;
}
.hm-cell.l1 { background-color: #f3c4ab; }
.hm-cell.l2 { background-color: #ea8e62; }
.hm-cell.l3 { background-color: #df5d28; }
.hm-cell.l4 { background-color: #a83307; }
html[data-theme="dark"] .hm-cell.l1 { background-color: #422416; }
html[data-theme="dark"] .hm-cell.l2 { background-color: #7c3618; }
html[data-theme="dark"] .hm-cell.l3 { background-color: #c94814; }
html[data-theme="dark"] .hm-cell.l4 { background-color: #ff6a2e; }
.hm-cell:hover { border-color: var(--ink); }
.heatmap-readout {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-soft);
}

.q-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--font-mono);
  font-size: 12px;
}
.q-table th, .q-table td {
  padding: 7px 6px;
  border-bottom: 1px solid var(--rule);
  text-align: left;
}
.q-table th { color: var(--muted); font-weight: 700; }

.repo-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.repo-chip {
  background-color: var(--card-soft);
  border: 1px solid var(--rule);
  border-radius: 10px;
  padding: 6px 10px;
  font-family: var(--font-mono);
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.keycap-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.keycap {
  background-color: var(--card-elev);
  border: 1px solid var(--rule-strong);
  border-bottom-width: 3px;
  border-radius: 13px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.keycap.is-top {
  background-color: var(--ink);
  color: var(--card);
  border-color: var(--ink);
}
.keycap-word {
  font-size: 20px;
  font-weight: 800;
}
.keycap-meta {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}
.keycap.is-top .keycap-meta { color: #b7b1a6; }

.hour-bars {
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: 4px;
  align-items: end;
  height: 110px;
}
.hbar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  height: 100%;
  justify-content: flex-end;
}
.hbar-fill {
  width: 100%;
  border-radius: 3px 3px 1px 1px;
  background-color: var(--rule-strong);
  min-height: 3px;
}
.hbar-fill.is-night { background-color: var(--accent); }
.hbar-lbl {
  font-family: var(--font-mono);
  font-size: 9.5px;
  color: var(--muted);
}

.beat-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.beat-card {
  background-color: var(--dark-elev);
  border: 1px solid #32302b;
  border-radius: 13px;
  padding: 12px 13px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.beat-head {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--accent-soft);
}
.beat-body {
  font-size: 12.5px;
  color: var(--dark-ink);
  line-height: 1.45;
}

.op-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.op-item {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  background-color: var(--card);
  border: 1px solid var(--rule);
  border-radius: 11px;
  padding: 9px 11px;
  font-size: 12.5px;
  line-height: 1.45;
}
.op-item input { margin-top: 3px; accent-color: var(--accent); }

.receipt-paper {
  background-color: #fffdf8;
  color: #181817;
  border: 1px dashed #b9b09f;
  border-radius: 10px;
  padding: 20px 18px;
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.6;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-shadow: 0 12px 30px rgb(0 0 0 / 0.08);
}
.receipt-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
.receipt-divider {
  border-top: 1px dashed #c4bba9;
}
.redact-strip {
  cursor: pointer;
  background-color: #181817;
  color: #181817;
  padding: 0 5px;
  border-radius: 3px;
  user-select: none;
}
.redact-strip.is-open {
  background-color: #fceae1;
  color: #181817;
}
.receipt-barcode {
  height: 36px;
  background: repeating-linear-gradient(
    90deg,
    #181817 0 2px,
    transparent 2px 4px,
    #181817 4px 7px,
    transparent 7px 10px,
    #181817 10px 11px,
    transparent 11px 14px
  );
  opacity: 0.82;
  margin-top: 4px;
}

@media (max-width: 960px) {
  .kpi-grid-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .rep-grid-2 { grid-template-columns: 1fr; }
  .keycap-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .beat-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .report-nav-links { display: none; }
}
@media (max-width: 560px) {
  .kpi-grid-6 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .beat-list { grid-template-columns: 1fr; }
  .rep-section { padding: 18px 15px; border-radius: 16px; }
  .report-main { padding: 14px 12px 60px; }
}`;
