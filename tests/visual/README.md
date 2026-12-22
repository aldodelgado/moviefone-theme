# Browser acceptance

Run from the repository root in a clean Ubuntu 24.04 environment with Docker, FFmpeg, Python 3 and Node 22.12 or later. Use the same OS image, CPU architecture, installed system fonts and Playwright package for baseline capture and verification. Playwright 1.62.1 selects the matching browser builds. Do not point the harness at an existing server. It switches the lab's server stylesheet and exercises password recovery for a disposable account.

```sh
npm install --ignore-scripts
./node_modules/.bin/playwright install --with-deps chromium firefox webkit
npm run test:harness
./scripts/build.sh
./scripts/package.sh
python3 tests/fixture/lab.py up
trap 'python3 tests/fixture/lab.py down' EXIT
npm run test:visual
```

Repeat in a clean shell with `python3 tests/fixture/lab.py up --subpath`. To examine a candidate release, add `--version X.Y` in place of the default version and inspect the running builds with `python3 tests/fixture/lab.py inspect`. Keep the stock captures and investigate breaking selector changes before updating the compatibility guide. Use separate fresh labs for the lifecycle rehearsal and the visual suite.

For a downloaded package whose version matches the checkout, run `MF_CSS="$PWD/artifacts/moviefone.css" npm run test:smoke`. This abbreviated Chromium check exercises sign-in, actual theme variables and Home only. It never qualifies a stable build.

## Review

Desktop runs exercise the player in both Dark and the candidate. They re-seed the resume point, select English audio, switch to Spanish during playback, turn subtitles off, then select English captions. The check requires the fixture's caption text in an active showing track or a visible Jellyfin subtitle element. An already checked menu item is insufficient.

1. For first captures in a clean checkout, use `npm run test:capture` locally in place of verification. This renders candidate frames under `test-results/visual/<engine-version>/<profile>/{dark,theme}` without changing reviewed images. It still fails functional checks. Inspect `matrix.json` for the precise browser version, viewport, dates, recorded CSS checks and any failures. Capturing is never a passing comparison.
2. Inspect both variants side by side. Check all menus and button labels, header overlap, card cropping, translucent contrast against light and dark posters, animation, focus and multilingual titles. Verify unrelated layout shifts against stock. The capture helper hides changing time labels and redacts the fixture server name only during screenshots. Traces, credentials and server configuration stay outside the outputs.
3. Copy individually approved PNG files to matching paths under `tests/visual/baselines/`. Never commit a diff or an entire unreviewed capture tree. Keep a review note with the exact OS image, installed font package versions and browser versions in the change. Review root and subpath using the same reference images.
4. Rerun verification. Missing baselines, dimension changes, an unstable frame or more than 0.05% changed pixels fail verification. Pixelmatch uses a 0.08 threshold. Inspect `*-diff.png` beside actual frames. Investigate any suspected upstream issue in stock Dark and report it independently.

## Scope and limits

During rc.3 development Chromium also captures the pinned rc.2 stylesheet in a separate `rc2` directory. The comparison uses identical fixture artwork and a fresh profile. Keep the commit identified in the [rollback instructions](../../docs/releases/1.0.0-rc.3.md) available locally. These supplementary views never serve as approved baselines. The Dark and current-theme runs retain their normal checks. Long-title views test the space between the title and the track controls.

The harness inspects the active Dark stylesheet, layout class, theme marker and selected controls. All profiles cover login, Home, the movie grid, movie details, series, seasons, episodes and collections. A second capture with a `-content` suffix records lower details when they fall below the viewport. Checks include track visibility and horizontal clipping. Desktop also exercises playback, guide, settings, dialogs and feedback. The layout selector is configured through a fresh browser profile. The fixture's data, timezone and viewport sizes are controlled. Administration, per-user CSS, rollback, cache and missing assets have a separate lifecycle runner.

The 720 × 450 profile approximates reflow at 200% on a 1440 × 900 desktop. It cannot prove real browser zoom, hardware performance or remote behavior. Check those manually, plus focus and contrast on photographic surfaces, subtitle positioning and keyboard navigation through the complete player. The automatic contrast sample is limited to opaque text and solid backgrounds. Confirm account recovery on the isolated server through the PIN step separately. Browser tests request recovery but never read a PIN or change the account password. No native client is tested.

No reviewed Jellyfin screenshots are bundled until a complete real-browser run has been inspected. Verification stays blocking while any matrix entry is missing.
