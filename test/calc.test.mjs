import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tradeResult, journal, parseTags } from '../js/calc.js';

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

// Hand-worked: risk = 100 - 95 = 5, gain = 110 - 100 = 10, so R = 10 / 5 = 2.
test('long from 100 with stop 95 and exit 110 is 2R', () => {
  const t = tradeResult({ side: 'long', entry: 100, stop: 95, exit: 110, size: 10 });
  near(t.r, 2, 0.0001);
  near(t.pl, 100);
  near(t.dollarRisk, 50);
});

// Hand-worked: short risk = 105 - 100 = 5. Price falls 100 to 90 is +10, so R = 2.
// Price rises 100 to 103 is -3, so R = -0.6.
test('short mirrors the long: falling price wins, rising price loses', () => {
  near(tradeResult({ side: 'short', entry: 100, stop: 105, exit: 90, size: 4 }).r, 2, 0.0001);
  near(tradeResult({ side: 'short', entry: 100, stop: 105, exit: 103, size: 4 }).r, -0.6, 0.0001);
});

// Five trades in date order: R = +2, -1, +3, -1, -1. Hand-worked:
// wins 2 of 5 = 0.4. Average win = (2 + 3) / 2 = 2.5. Average loss = -1.
// Expectancy = (2 - 1 + 3 - 1 - 1) / 5 = 0.4R. Profit factor = (100 + 150) / (50 + 50 + 50) = 1.6667.
// Losing streak is at most 2. Net P&L = 250 - 150 = 100. Breakout: 3 trades, expectancy 0. Pullback: 2 trades, expectancy 1R.
test('five-trade journal: win rate, expectancy, profit factor, streaks and tags', () => {
  const base = { symbol: 'SHOP', side: 'long', stop: 95, size: 10 };
  const r = journal([
    { ...base, date: '2026-01-05', entry: 100, exit: 110, tags: 'breakout' },
    { ...base, date: '2026-01-06', entry: 100, exit: 95, tags: 'breakout' },
    { ...base, date: '2026-01-07', entry: 100, exit: 115, tags: 'pullback' },
    { ...base, date: '2026-01-08', entry: 100, exit: 95, tags: 'pullback' },
    { ...base, date: '2026-01-09', entry: 100, exit: 95, tags: 'breakout' },
  ]);
  near(r.winRate, 0.4, 0.0001);
  near(r.avgWinR, 2.5, 0.0001);
  near(r.avgLossR, -1, 0.0001);
  near(r.expectancyR, 0.4, 0.0001);
  near(r.profitFactor, 1.6667, 0.0001);
  assert.equal(r.maxLossStreak, 2);
  near(r.netPL, 100);
  assert.deepEqual(r.equityR, [2, 1, 4, 3, 2]);
  assert.deepEqual(r.byTag.map((x) => [x.tag, x.count]), [['breakout', 3], ['pullback', 2]]);
  near(r.byTag[0].expectancyR, 0, 0.0001);
  near(r.byTag[1].expectancyR, 1, 0.0001);
});

// Twelve TSX trades. Each R and dollar result is hand-worked from entry, stop, exit and size.
// Dollars: 372, -312, 280, 330, -88, -144, 340, -99, -228, 245, -203, 399.
// Gross win 1966, gross loss 1074, profit factor 1.8305, net 892.
// Sum of R = 12.2308 - 5.9859 = 6.2450, so expectancy = 6.2450 / 12 = 0.5204R. Six wins, six losses. Longest losing run is 2.
test('twelve-trade sample: expectancy, profit factor and net dollars', () => {
  const T = [
    ['2026-01-08', 'SHOP', 'long', 142.5, 136.0, 151.8, 40],
    ['2026-01-13', 'CNR', 'long', 152.1, 148.4, 146.9, 60],
    ['2026-01-20', 'TD', 'long', 98.4, 96.9, 101.2, 100],
    ['2026-01-27', 'SU', 'short', 57.3, 58.6, 55.1, 150],
    ['2026-02-03', 'ATD', 'long', 79.2, 77.6, 78.1, 80],
    ['2026-02-10', 'SHOP', 'long', 149.0, 144.2, 144.2, 30],
    ['2026-02-17', 'CNR', 'long', 149.6, 146.8, 156.4, 50],
    ['2026-02-24', 'TD', 'long', 101.5, 99.7, 100.4, 90],
    ['2026-03-03', 'SU', 'long', 55.8, 54.2, 53.9, 120],
    ['2026-03-10', 'ATD', 'short', 81.4, 83.0, 77.9, 70],
    ['2026-03-17', 'SHOP', 'long', 153.2, 147.9, 147.4, 35],
    ['2026-03-24', 'TD', 'long', 100.2, 98.6, 104.4, 95],
  ].map(([date, symbol, side, entry, stop, exit, size]) => ({ date, symbol, side, entry, stop, exit, size, tags: '' }));
  const r = journal(T);
  near(r.expectancyR, 0.5204, 0.0001);
  near(r.profitFactor, 1.8305, 0.0001);
  near(r.netPL, 892, 0.01);
  assert.equal(r.wins, 6);
  assert.equal(r.maxLossStreak, 2);
});

test('empty list and incomplete rows give zeros, never NaN', () => {
  const empty = journal([]);
  assert.equal(empty.count, 0);
  assert.equal(empty.expectancyR, 0);
  assert.equal(empty.profitFactor, 0);
  const r = journal([{ symbol: 'X', side: 'long', entry: 50, stop: 50, exit: 55, size: 10 }]);
  assert.equal(r.skipped, 1);
  for (const v of [r.winRate, r.expectancyR, r.avgWinR, r.avgLossR, r.netPL]) assert.ok(!Number.isNaN(v));
});

test('tags are lowercased and blanks dropped', () => {
  assert.deepEqual(parseTags(' Breakout, ,Earnings '), ['breakout', 'earnings']);
});
