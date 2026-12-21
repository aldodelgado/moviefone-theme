# Contributing

Keep changes in ordered src modules. Use shared palette variables and verified hooks from docs/SELECTORS.md. Preserve visibility toggles, translations, keyboard order, player geometry and icon fonts. No !important is needed. Derive new art only from redistributable inputs. Include source, credit and license. Keep media and credentials private.

Use Node 22.12+ for tests only. Install pinned development packages via npm install --ignore-scripts and Playwright via npx playwright install chromium firefox webkit. Linux may also need the documented Playwright system dependencies. See tests/fixture/README.md for FFmpeg and Docker prerequisites.

```sh
./scripts/build.sh
./scripts/check.sh
./scripts/package.sh
npm run test:css
npm run test:harness
python3 tests/fixture/test_lab.py
python3 tests/fixture/lab.py check
python3 tests/fixture/lab.py up
python3 tests/fixture/lab.py inspect
npm run test:capture
npm run test:visual
python3 tests/fixture/lab.py down
```

Always dispose of the local lab on failure. Review stock, candidate and differences before recording baselines. Run the suite again with the --subpath option to lab.py up. Never replace reviewed files simply to obtain a green result. Use release automation only with passing CI.
