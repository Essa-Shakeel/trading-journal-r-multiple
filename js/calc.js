// Trade journal stats in R-multiples. Pure math, no DOM.
// R is the result measured in units of the risk taken at entry: |entry - stop| per share.

/** Parse 'breakout, earnings' or ['breakout'] into lowercase tags. */
export function parseTags(v) {
  const list = Array.isArray(v) ? v : String(v || '').split(',');
  return list.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
}

/**
 * One trade's R and dollar result. Returns null when the row cannot be scored
 * (no entry, no size, stop equal to entry, or a missing exit).
 */
export function tradeResult(t) {
  const entry = Number(t.entry), stop = Number(t.stop), exit = Number(t.exit), size = Number(t.size);
  if (!(entry > 0) || !(size > 0) || !Number.isFinite(stop) || !Number.isFinite(exit) || stop === entry) return null;
  const dir = String(t.side).toLowerCase() === 'short' ? -1 : 1; // short profits when price falls
  const perShare = dir * (exit - entry);
  const risk = Math.abs(entry - stop);
  return { r: perShare / risk, pl: size * perShare, dollarRisk: size * risk };
}

const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

/** Stats per tag. A trade with two tags counts in both. */
function tagStats(rows) {
  const map = new Map();
  for (const x of rows) {
    for (const tag of x.tags) {
      const g = map.get(tag) || { tag, count: 0, wins: 0, sumR: 0 };
      g.count++;
      if (x.r > 0) g.wins++;
      g.sumR += x.r;
      map.set(tag, g);
    }
  }
  return [...map.values()]
    .map((g) => ({ tag: g.tag, count: g.count, winRate: g.wins / g.count, expectancyR: g.sumR / g.count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/**
 * Journal statistics for a list of trades. Rows are sorted by date (YYYY-MM-DD strings).
 * Expectancy is the mean R over all scored trades. Profit factor is gross win / gross loss in dollars.
 */
export function journal(trades) {
  const rows = [];
  let skipped = 0;
  for (const t of trades || []) {
    const res = tradeResult(t);
    if (!res) { skipped++; continue; }
    rows.push({ ...t, tags: parseTags(t.tags), ...res });
  }
  rows.sort((a, b) => ((a.date || '') < (b.date || '') ? -1 : (a.date || '') > (b.date || '') ? 1 : 0));

  const n = rows.length;
  const wins = rows.filter((x) => x.r > 0);
  const losses = rows.filter((x) => x.r < 0);
  const grossWin = sum(wins, (x) => x.pl);
  const grossLoss = -sum(losses, (x) => x.pl);

  let streak = 0, maxLossStreak = 0, cumR = 0, cumPL = 0;
  const equityR = [], equityPL = [];
  for (const x of rows) {
    streak = x.r < 0 ? streak + 1 : 0;
    maxLossStreak = Math.max(maxLossStreak, streak);
    cumR += x.r;
    cumPL += x.pl;
    equityR.push(cumR);
    equityPL.push(cumPL);
  }

  return {
    count: n,
    skipped,
    wins: wins.length,
    losses: losses.length,
    winRate: n ? wins.length / n : 0,
    avgWinR: wins.length ? sum(wins, (x) => x.r) / wins.length : 0,
    avgLossR: losses.length ? sum(losses, (x) => x.r) / losses.length : 0,
    expectancyR: n ? cumR / n : 0,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0,
    maxLossStreak,
    netPL: cumPL,
    netR: cumR,
    equityR,
    equityPL,
    rows,
    byTag: tagStats(rows),
  };
}
