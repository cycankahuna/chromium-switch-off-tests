# Results

Counted: 20 of 20 tests, 370 pairs of runs, last updated 2026-12-25T21:04 UTC, from all-runs.json. Made by run-test.mjs and collect.mjs. Left out: nothing.

Every row compares normal Helium with the change named in the row, on the same machine. The sure range holds the true value 99 times out of 100.

## How fast web apps run

| What was changed | Speed | Sure range | Processor time | Memory | Pairs | Verdict |
|---|---|---|---|---|---|---|
| Drawing switched off (pages stay invisible, 19 of 20 apps) | +75.5% | +53.0% to +101.3% | -27.7% | -20.3% | 5 | faster. |
| Engine's top-speed compiler off (TurboFan) | +2.5% | -0.4% to +5.6% | -6.6% | +1.4% | 20 | no clear difference, at most +5.6%. |
| Memory clearing made rare (64 MB of room) | +2.5% | -1.2% to +6.3% | -3.1% | +14.8% | 20 | no clear difference, at most +6.3%. |
| Nothing changed (checks the test itself) | +2.4% | -0.6% to +5.5% | -1.2% | -0.8% | 20 | should be about 0%. |
| Engine speeds code up 3 times later | +2.1% | -0.7% to +5.1% | -4.2% | -1.2% | 20 | no clear difference, at most +5.1%. |
| Quick compiler used from the first moment (Sparkplug) | +0.8% | -3.0% to +4.9% | +0.8% | +5.6% | 20 | no clear difference, at most +4.9%. |
| Engine starts learning from the first call | +0.8% | -1.6% to +3.3% | -0.5% | +0.2% | 20 | no clear difference, at most +3.3%. |
| Helium's built-in ad blocker off | +0.3% | -2.7% to +3.5% | -11.9% | -25.4% | 20 | no clear difference, at most +3.5%. |
| Google's coming-soon engine features on | +0.3% | -3.6% to +4.4% | +0.4% | +8.0% | 20 | no clear difference, at most +4.4%. |
| Google's next top compiler instead of today's (Turbolev) | -1.0% | -5.0% to +3.1% | +1.0% | +1.9% | 20 | no clear difference, at most +3.1%. |
| Engine's middle compiler off (Maglev) | -3.7% | -6.9% to -0.3% | +6.6% | -0.8% | 20 | slower. |
| Google's own build of the same version | -6.2% | -8.8% to -3.4% | -0.3% | -1.5% | 20 | slower. |
| Engine speeds code up 3 times sooner | -7.1% | -9.9% to -4.3% | +24.9% | +1.4% | 20 | slower. |
| Engine's remembered shortcuts off (inline caches) | -59.7% | -63.5% to -55.5% | +61.6% | -3.5% | 5 | slower. |

## What a person waits for, with 20 tabs

| What was changed | Browser opens (ms) | All tabs loaded (ms) | Processor time (s) | Memory, tabs awake (MB) | Memory, tabs asleep (MB) | Back to a sleeping tab (ms) | Ad blocker ready (ms) | Pairs |
|---|---|---|---|---|---|---|---|---|
| Nothing changed (checks the test itself) | 2,098 to 1,818 (-12.2%) | 2,646 to 2,530 (-2.5%) | 6.4 to 6.4 (+0.7%) | 809 to 812 (+0.5%) | 320 to 325 (+1.3%) | 74 to 73 (-1.4%) | 1,332 to 1,285 (+1.5%) | 20 |
| Helium's built-in ad blocker off | 1,590 to 1,018 (-29.6%) | 2,089 to 1,079 (-46.5%) | 4.9 to 3.4 (-30.6%) | 811 to 611 (-24.6%) | 326 to not measured | 60 to not measured | 1,143 to not measured | 20 |
| Ad blocker on, but pages don't wait for its lists | 1,930 to 2,927 (+21.7%, not clear) | 2,753 to 3,425 (+6.2%, not clear) | 6.6 to 6.8 (+2.1%, not clear) | 778 to 812 (+4.4%) | 295 to 324 (+9.9%) | 75 to 78 (+3.7%, not clear) | 1,253 to 1,806 (+26.4%, not clear) | 20 |
| Google's own build of the same version | 2,114 to 1,237 (-41.9%) | 2,979 to 1,985 (-33.0%) | 8.3 to 7.5 (-9.8%) | 792 to 722 (-8.8%) | 305 to not measured | 87 to not measured | 1,517 to not measured | 20 |
| Engine in memory-saving mode | 2,006 to 1,557 (-19.0%, not clear) | 2,690 to 2,150 (-17.3%) | 6.2 to 6.2 (-0.1%, not clear) | 812 to 792 (-2.4%) | 326 to 304 (-6.5%) | 69 to 70 (+1.9%, not clear) | 1,312 to 1,047 (-20.3%) | 20 |
| Tabs share 4 processes (removes a safety wall, for measuring only) | 1,832 to 1,596 (-17.0%, not clear) | 2,221 to 2,300 (+1.4%, not clear) | 5.2 to 3.9 (-23.9%) | 809 to 469 (-42.0%) | 322 to 332 (+3.1%, not clear) | 63 to 70 (+9.0%, not clear) | 1,184 to 1,258 (+3.7%, not clear) | 20 |

## Where it goes in normal Helium with 20 tabs

| Kind of process | Processor time until calm (s) | Memory (MB) |
|---|---|---|
| The browser itself (main process) | 2.5 | 89 |
| Pages and the ad blocker | 3.3 | 668 |
| Graphics | 0.2 | 20 |
| Network and other helpers | 0.4 | 25 |
