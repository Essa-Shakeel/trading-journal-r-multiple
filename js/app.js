// UI wiring for Trading Journal (R-Multiples).
import { $, money, num, pct, kpis, table, rowEditor, store, ready, toCSV, download, parseCSV, toNumber, readFile } from './ui.js';
import { lineChart } from './chart.js';
import { journal } from './calc.js';

const COLS = ['date', 'symbol', 'side', 'entry', 'stop', 'exit', 'size', 'tags'];
const DEFAULTS = [
  ['2026-01-08', 'SHOP', 'long', 142.5, 136.0, 151.8, 40, 'breakout'],
  ['2026-01-13', 'CNR', 'long', 152.1, 148.4, 146.9, 60, 'pullback'],
  ['2026-01-20', 'TD', 'long', 98.4, 96.9, 101.2, 100, 'breakout'],
  ['2026-01-27', 'SU', 'short', 57.3, 58.6, 55.1, 150, 'reversal'],
  ['2026-02-03', 'ATD', 'long', 79.2, 77.6, 78.1, 80, 'pullback'],
  ['2026-02-10', 'SHOP', 'long', 149.0, 144.2, 144.2, 30, 'breakout, earnings'],
  ['2026-02-17', 'CNR', 'long', 149.6, 146.8, 156.4, 50, 'breakout'],
  ['2026-02-24', 'TD', 'long', 101.5, 99.7, 100.4, 90, 'pullback'],
  ['2026-03-03', 'SU', 'long', 55.8, 54.2, 53.9, 120, 'reversal'],
  ['2026-03-10', 'ATD', 'short', 81.4, 83.0, 77.9, 70, 'reversal'],
  ['2026-03-17', 'SHOP', 'long', 153.2, 147.9, 147.4, 35, 'breakout'],
  ['2026-03-24', 'TD', 'long', 100.2, 98.6, 104.4, 95, 'breakout, gap'],
].map((r) => Object.fromEntries(COLS.map((c, i) => [c, r[i]])));

const saved = store('trading-journal-r-multiple');
const editor = rowEditor($('#trades'), {
  columns: [
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'symbol', label: 'Symbol', type: 'text', placeholder: 'SHOP' },
    { key: 'side', label: 'Side', type: 'select', options: [['long', 'Long'], ['short', 'Short']] },
    { key: 'entry', label: 'Entry', type: 'number', min: 0 },
    { key: 'stop', label: 'Stop', type: 'number', min: 0 },
    { key: 'exit', label: 'Exit', type: 'number', min: 0 },
    { key: 'size', label: 'Shares', type: 'number', min: 0 },
    { key: 'tags', label: 'Tags', type: 'text', placeholder: 'breakout, earnings' },
  ],
  rows: saved.get(DEFAULTS),
  blank: { date: '2026-03-31', symbol: '', side: 'long', entry: 0, stop: 0, exit: 0, size: 0, tags: '' },
  addLabel: '+ Add trade',
  onChange: () => render(),
});

function render() {
  const trades = editor.get();
  saved.set(trades);
  const j = journal(trades);

  kpis($('#kpis'), [
    { label: 'Win rate', value: pct(j.winRate, 0), tone: 'main' },
    { label: 'Expectancy per trade', value: `${num(j.expectancyR, 2)} R`, tone: j.expectancyR > 0 ? 'good' : j.count ? 'bad' : '' },
    { label: 'Profit factor', value: num(j.profitFactor, 2) },
    { label: 'Longest losing run', value: num(j.maxLossStreak) },
    { label: 'Net P&L', value: money(j.netPL), tone: j.netPL >= 0 ? 'good' : 'bad' },
  ]);

  const incomplete = j.skipped ? ` ${num(j.skipped)} incomplete row${j.skipped > 1 ? 's are' : ' is'} not counted.` : '';
  $('#verdict').textContent = !j.count
    ? 'Add a closed trade with an entry, stop and exit to see your numbers.'
    : `${j.expectancyR > 0 ? 'Positive' : 'Negative'} expectancy of ${num(j.expectancyR, 2)} R per trade across ${num(j.count)} trades.${incomplete}`;

  const labels = j.rows.map((x) => x.date.slice(5));
  lineChart($('#chart-r'), { labels, series: [{ name: 'Cumulative R', data: j.equityR }], y: (v) => `${num(v, 1)} R` });
  lineChart($('#chart-pl'), { labels, series: [{ name: 'Cumulative $', data: j.equityPL }], y: (v) => num(v, 0) });

  table($('#tags'), ['Tag', 'Trades', 'Win rate', 'Expectancy'],
    j.byTag.map((g) => [g.tag, num(g.count), pct(g.winRate, 0), `${num(g.expectancyR, 2)} R`]),
    { num: [1, 2, 3] });
}

// Column names are matched case-insensitively; a missing column becomes blank or zero.
$('#import').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const [head, ...body] = parseCSV(await readFile(file));
  const at = Object.fromEntries(COLS.map((c) => [c, head.findIndex((x) => x.trim().toLowerCase() === c)]));
  const cell = (r, c) => (at[c] < 0 ? '' : r[at[c]] ?? '');
  const n = (r, c) => { const v = toNumber(cell(r, c)); return Number.isFinite(v) ? v : 0; };
  editor.set(body.map((r) => ({
    date: cell(r, 'date'), symbol: cell(r, 'symbol'),
    side: /short/i.test(cell(r, 'side')) ? 'short' : 'long',
    entry: n(r, 'entry'), stop: n(r, 'stop'), exit: n(r, 'exit'), size: n(r, 'size'), tags: cell(r, 'tags'),
  })));
  e.target.value = '';
});

$('#export').addEventListener('click', () => {
  const j = journal(editor.get());
  download('trade-journal.csv', toCSV([
    ['Date', 'Symbol', 'Side', 'Entry', 'Stop', 'Exit', 'Shares', 'Tags', 'R', 'P&L'],
    ...j.rows.map((x) => [x.date, x.symbol, x.side, x.entry, x.stop, x.exit, x.size, x.tags.join(', '), x.r.toFixed(2), x.pl.toFixed(2)]),
  ]));
});
$('#reset').addEventListener('click', () => { saved.clear(); editor.set(DEFAULTS); });

render();
ready();
