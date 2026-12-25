// The sums both scripts share. Every comparison is a ratio (changed / normal), averaged over pairs of runs.
const T99 = [63.657, 9.925, 5.841, 4.604, 4.032, 3.707, 3.499, 3.355, 3.25, 3.169, 3.106, 3.055, 3.012, 2.977, 2.947, 2.921, 2.898, 2.878, 2.861, 2.845];
export const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
export const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// m is the average, m - half to m + half holds the true value 99 times out of 100.
export function sure(logs) {
  const m = mean(logs), n = logs.length; if (n < 2) return { m, half: Infinity };
  const sd = Math.sqrt(logs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1));
  return { m, half: (n <= 21 ? T99[n - 2] : 2.576 + 5.4 / (n - 1)) * sd / Math.sqrt(n) };
}
export const percent = x => (Math.exp(x) - 1) * 100;
export const meaning = t => JSON.stringify([t.kind, t.normal ?? null, t.changed ?? null, t.leaveOut ?? null]);
