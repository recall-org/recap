export function buildDeterministicHeatmap(
  year: number,
  startMonth: number,
  startDay: number,
  endMonth: number,
  endDay: number,
  monthlySessions: number[],
  monthlyTokens: number[],
  stride: number,
  skipMod: number
): { heatmap: Record<string, [number, number]>; activeDays: number; longestStreak: number } {
  const heatmap: Record<string, [number, number]> = {};
  const start = new Date(Date.UTC(year, startMonth - 1, startDay));
  const end = new Date(Date.UTC(year, endMonth - 1, endDay));
  const byMonthDates: Record<number, string[]> = {};
  let dayIdx = 0;

  for (let dt = new Date(start); dt <= end; dt.setUTCDate(dt.getUTCDate() + 1)) {
    const key = dt.toISOString().slice(0, 10);
    const m = dt.getUTCMonth();
    const keep = stride <= 1 ? (skipMod === 0 || dayIdx % skipMod !== 0) : dayIdx % stride === 0;
    if (keep && (monthlySessions[m] || 0) > 0) {
      if (!byMonthDates[m]) byMonthDates[m] = [];
      byMonthDates[m].push(key);
    }
    dayIdx += 1;
  }

  for (let m = 0; m < 12; m++) {
    const dates = byMonthDates[m] || [];
    if (dates.length === 0) continue;
    const totalS = monthlySessions[m] || 0;
    const totalT = monthlyTokens[m] || 0;
    let remS = totalS;
    let remT = totalT;
    for (let i = 0; i < dates.length; i++) {
      const left = dates.length - i;
      const weight = 0.7 + ((i * 7 + m * 3) % 7) * 0.1;
      const s = i === dates.length - 1 ? Math.max(1, remS) : Math.max(1, Math.min(remS - (left - 1), Math.round((remS / left) * weight)));
      const t = i === dates.length - 1 ? Math.max(0, remT) : Math.max(0, Math.min(remT, Math.round((remT / left) * weight)));
      remS -= s;
      remT -= t;
      heatmap[dates[i]] = [s, t];
    }
  }

  const keys = Object.keys(heatmap).sort();
  let longestStreak = 0;
  let curStreak = 0;
  let prevMs = -1;
  for (const key of keys) {
    const ms = Date.parse(key + "T00:00:00Z");
    if (prevMs >= 0 && ms - prevMs === 86400000) {
      curStreak += 1;
    } else {
      curStreak = 1;
    }
    if (curStreak > longestStreak) longestStreak = curStreak;
    prevMs = ms;
  }

  return { heatmap, activeDays: keys.length, longestStreak };
}
