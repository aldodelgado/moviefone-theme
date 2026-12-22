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
3. Review each image on both paths, then record the original PNG’s SHA-256 in `tests/visual/baselines/approved.json` using the full relative capture path as the key. Store the approved PNGs for that profile in `tests/visual/baselines/<engine-version>/<profile>/dark.zip` or `theme.zip`. Each ZIP holds only bare PNG filenames. Keep a review note identifying the run, OS image, installed fonts, engines and any holds. Never commit diffs or accept an entire capture tree.
4. Rerun verification. Missing baselines, dimension changes, an unstable frame or more than 0.05% changed pixels fail verification. Pixelmatch uses a 0.08 threshold. Inspect `*-diff.png` beside actual frames. Investigate any suspected upstream issue in stock Dark and report it independently.

## Scope and limits

During rc.3 development Chromium also captures the pinned rc.2 stylesheet in a separate `rc2` directory. The comparison uses identical fixture artwork and a fresh profile. Keep the commit identified in the [rollback instructions](../../docs/releases/1.0.0-rc.3.md) available locally. These supplementary views never serve as approved baselines. The Dark and current-theme runs retain their normal checks. Long-title views test the space between the title and the track controls.

The harness inspects the active Dark stylesheet, layout class, theme marker and selected controls. All profiles cover login, Home, the movie grid, movie details, series, seasons, episodes and collections. A second capture with a `-content` suffix records lower details when they fall below the viewport. Checks include track visibility and horizontal clipping. Desktop also exercises playback, guide, settings, dialogs and feedback. The layout selector is configured through a fresh browser profile. The fixture's data, timezone and viewport sizes are controlled. Administration, per-user CSS, rollback, cache and missing assets have a separate lifecycle runner.

The 720 × 450 profile approximates reflow at 200% on a 1440 × 900 desktop. It cannot prove real browser zoom, hardware performance or remote behavior. Check those manually, plus focus and contrast on photographic surfaces, subtitle positioning and keyboard navigation through the complete player. The automatic contrast sample is limited to opaque text and solid backgrounds. Confirm account recovery on the isolated server through the PIN step separately. Browser tests request recovery but never read a PIN or change the account password. No native client is tested.

A missing baseline always fails verification. See the review notes alongside this guide for current coverage.

## Reference integrity

The ZIPs group original PNGs by profile. They stay out of the installation package. Run `python3 tests/visual/baselines.py` to verify the manifest and expand those images into a fresh directory under `test-results`. The command prints its path. Verification runs this step automatically and removes its temporary references on exit. Never use the capture directory as the reference directory. Missing screenshots fail in either direction.

To replace an approved file, expand the current references, inspect the new image against stock on both mounts and replace only the reviewed PNG in the expanded directory. Calculate its hash with `shasum -a 256` and edit the corresponding manifest entry. Rebuild that group's ZIP from the expanded directory, using only the approved names at the root of the archive. Run the verifier and both fresh labs before submitting the change.

## Lab controls

The isolated Web configuration omits the Cast sender plugin so the fixture can load without fetching Google's SDK. Cast is outside these results. Unexpected off-origin requests, browser exceptions and console errors still fail. Stock Dark’s native horizontal shelf widths are checked against exact Web 12.4.0 measurements on the three tested browser builds. Any other clipping, including all themed clipping, fails. One fresh WebKit context is allowed only for an isolated font-readiness timeout with no earlier errors. Its first attempt remains in the matrix.

Chromium and Firefox use the unmodified transport preference on this branch. The matrix records observed segment counts. Run `MF_HLS=ts npm run test:visual` to compare Jellyfin’s MPEG-TS HLS preference in the disposable desktop profile. An alternative transport passing alone cannot establish that the default playback path works. Desktop runs retain audio, captions, fullscreen, navigation and error checks. The tablet's Home view checks the current live program response, then requests a fixed slot from the same fixture guide to keep clock labels and progress consistent.

The paused player reference is captured before changing languages. The UI test checks the slider, duration and elapsed position while paused. After clicking Resume it waits for the playing event, buffered video and an advancing playhead. Live TV clock emulation follows desktop playback. Worker starts, early exits and repeated first video segment counts during the Spanish switch are diagnostic only. Neither the presence nor absence of a worker changes the error policy.
