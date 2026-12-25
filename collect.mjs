// Puts all results, from this run and earlier ones, into two tables. Usage: node collect.mjs <folder that holds the result.json files>
import fs from 'node:fs';
import path from 'node:path';
import { mean, sure, percent, meaning } from './sums.mjs';
const from = process.argv[2], tests = JSON.parse(fs.readFileSync('tests.json', 'utf8')).tests, store = 'results/all-runs.json';
const runs = fs.existsSync(store) ? JSON.parse(fs.readFileSync(store, 'utf8')) : [];
for (const f of fs.existsSync(from) ? fs.readdirSync(from, { recursive: true }) : []) if (path.basename(f) === 'result.json') runs.push({ run: +(process.env.GITHUB_RUN_NUMBER ?? 0), ...JSON.parse(fs.readFileSync(path.join(from, f), 'utf8')) });
const all = tests.map(t => {
  const mine = runs.filter(r => r.id === t.id && r.what === meaning(t) && r.pairs), logs = {}, side = s => { const o = {}; for (const r of mine) for (const [k, v] of Object.entries(r[s])) (o[k] ??= []).push(v); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, mean(v)])); };
  for (const r of mine) for (const [k, v] of Object.entries(r.logs)) (logs[k] ??= []).push(...v);
  return { id: t.id, kind: t.kind, name: t.name, tells: t.tells, machines: mine.length, pairs: mine.reduce((a, r) => a + r.pairs, 0), problems: [...new Set(mine.flatMap(r => r.problems))],
    stats: Object.fromEntries(Object.entries(logs).map(([k, v]) => [k, sure(v)])), before: side('normal'), after: side('changed') };
});
const signed = x => (x > 0 ? '+' : '') + x.toFixed(1) + '%', done = all.filter(t => t.pairs), missing = all.filter(t => !t.pairs).map(t => t.name + ' (' + t.kind + ')');
const luck = (kind, k) => Math.abs(all.find(t => t.id === 'check-' + kind)?.stats[k]?.m ?? 0), clear = (t, k) => { const s = t.stats[k]; return !!s && Math.abs(s.m) > s.half && Math.abs(s.m) > luck(t.kind, k); };
const note = t => t.problems.length ? ' **Problem:** ' + t.problems.join('; ') : '';
const appRow = t => { const s = t.stats.timeMs, lo = percent(-s.m - s.half), hi = percent(-s.m + s.half), verdict = t.id.startsWith('check') ? 'should be about 0%' : clear(t, 'timeMs') ? (s.m < 0 ? 'faster' : 'slower') : `no clear difference, at most ${signed(hi)}`;
  return `| ${t.name} | ${signed(percent(-s.m))} | ${signed(lo)} to ${signed(hi)} | ${signed(percent(t.stats.processorS.m))} | ${signed(percent(t.stats.memoryMB.m))} | ${t.pairs} | ${verdict}.${note(t)} |`; };
const cell = (t, k, d = 0) => { const s = t.stats[k], n = v => v.toLocaleString('en-US', { maximumFractionDigits: d }); return s ? `${n(t.before[k])} to ${n(t.after[k])} (${signed(percent(s.m))}${clear(t, k) || t.id.startsWith('check') ? '' : ', not clear'})` : t.before[k] ? `${n(t.before[k])} to not measured` : 'not measured'; };
const plain = runs.filter(r => r.detail?.normal?.['main MB']), share = k => mean(plain.map(r => r.detail.normal[k])).toFixed(k.endsWith('MB') ? 0 : 1);
const where = plain.length ? `\n## Where it goes in normal Helium with 20 tabs\n\n| Kind of process | Processor time until calm (s) | Memory (MB) |\n|---|---|---|\n` + [['main', 'The browser itself (main process)'], ['pages', 'Pages and the ad blocker'], ['graphics', 'Graphics'], ['helpers', 'Network and other helpers']].map(([k, n]) => `| ${n} | ${share(k + ' processor s')} | ${share(k + ' MB')} |`).join('\n') + '\n' : '';
const table = `# Results\n\nCounted: ${done.length} of ${all.length} tests, ${done.reduce((a, t) => a + t.pairs, 0)} pairs of runs, last updated ${new Date().toISOString().slice(0, 16)} UTC, from all-runs.json. Made by run-test.mjs and collect.mjs. Left out: ${missing.length ? missing.join('; ') : 'nothing'}.\n\n` +
  `Every row compares normal Helium with the change named in the row, on the same machine. The sure range holds the true value 99 times out of 100.\n\n## How fast web apps run\n\n| What was changed | Speed | Sure range | Processor time | Memory | Pairs | Verdict |\n|---|---|---|---|---|---|---|\n` +
  done.filter(t => t.kind === 'apps').sort((a, b) => a.stats.timeMs.m - b.stats.timeMs.m).map(appRow).join('\n') +
  `\n\n## What a person waits for, with 20 tabs\n\n| What was changed | Browser opens (ms) | All tabs loaded (ms) | Processor time (s) | Memory, tabs awake (MB) | Memory, tabs asleep (MB) | Back to a sleeping tab (ms) | Ad blocker ready (ms) | Pairs |\n|---|---|---|---|---|---|---|---|---|\n` +
  done.filter(t => t.kind === 'tabs').map(t => `| ${t.name}${note(t)} | ${cell(t, 'openMs')} | ${cell(t, 'allTabsMs')} | ${cell(t, 'processorS', 1)} | ${cell(t, 'awakeMB')} | ${cell(t, 'asleepMB')} | ${cell(t, 'wakeMs')} | ${cell(t, 'blockerReadyMs')} | ${t.pairs} |`).join('\n') + '\n' + where;
fs.mkdirSync('results', { recursive: true }); fs.writeFileSync(store, JSON.stringify(runs)); fs.writeFileSync('results/README.md', table); console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, table);
