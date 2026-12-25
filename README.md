# Which parts of Chromium are worth making faster?

Each test compares [Helium](https://github.com/imputnet/helium), a browser built on Chromium, with the same browser after one change. Most changes switch one part off or to another mode. The difference shows how much that part matters, before anyone writes code for it.

- `tests.json`: the list of tests, in plain words
- `run-test.mjs`: runs one test, normal and changed browser taking turns on the same machine
- `collect.mjs` and `sums.mjs`: put all results into [one table](results/README.md)
- `.github/workflows/switch-off-tests.yml`: runs all tests side by side
- `.github/workflows/build-engine.yml`: builds V8, Chromium's JavaScript engine, on its own, with any changes from `engine-changes/`

The web apps used for timing are [Speedometer 3.1](https://github.com/WebKit/Speedometer), fetched at run time.
