# Review of synthetic Web captures

## 2026-12-22

The first 343 references in this branch are from the [root run](https://github.com/aldodelgado/moviefone-theme/actions/runs/51012556640/attempts/1) on the isolated Jellyfin 12.4.0 Server and Web fixture. Each approved frame had zero differing pixels at the standard pixelmatch threshold against an individually inspected stock or themed frame from the earlier illustrated run and at least one capture from the [subpath attempts](https://github.com/aldodelgado/moviefone-theme/actions/runs/51012556640). The other available subpath comparison, if present, was within tolerance. See the per-image hashes in [approved.json](baselines/approved.json). These are visual references only. The original run failed browser and release checks.

Dark and candidate references are separate. The rc.2 comparison frames are excluded.

Reviews covered shelves, sign-in controls, title and metadata placement, visible actions, poster crops, focus, missing artwork and navigation. Holds include the squeezed WebKit reflow titles, changing tablet guide times, playback video and clocks, stale login messages, unmatched images and unverified states. The stock carousel measurements in diagnostics.cjs describe the default Jellyfin layout and never excuse a themed overflow. Each PNG remains byte-for-byte identical to the original capture.

## Environment

Ubuntu 24.04 x86-64 runner image 20261129.29.1 with Playwright 1.62.1, Chromium 151.0.7922.34, Firefox 153.0 and WebKit 26.5. The installation log records fonts-noto-color-emoji 2.047-0ubuntu0.24.04.1, fonts-liberation 1:2.1.5-3, fonts-wqy-zenhei 0.9.45-8, fonts-freefont-ttf 20211204+svn4273-2, fonts-tlwg-loma-otf 1:0.7.3-1, fonts-ipafont-gothic 00303-21ubuntu1 and fonts-unifont 1:15.1.01-1build1. Subsequent jobs print the full installed font list before capture.

## Second pass

The [paired browser run](https://github.com/aldodelgado/moviefone-theme/actions/runs/51021449263) adds 106 reviewed references for 449 total on this branch. Both mounts captured each addition within tolerance. The reviewed grid, series, collection and episode views keep their controls visible. WebKit detail reflow, changing programs, login feedback, hover and player timing are still under test. No existing reference was replaced. The source run also reproduced playback errors on stock Dark, so this is not a release sign-off.

The same Ubuntu image reported the following font packages on the 0.5.1 job.

fonts-dejavu 2.37-8, fonts-dejavu-core 2.37-8, fonts-dejavu-extra 2.37-8, fonts-dejavu-mono 2.37-8, fonts-freefont-ttf 20211204+svn4273-2, fonts-ipafont-gothic 00303-21ubuntu1, fonts-lato 2.015-1, fonts-liberation 1:2.1.5-3, fonts-noto-color-emoji 2.047-0ubuntu0.24.04.1, fonts-tlwg-loma-otf 1:0.7.3-1, fonts-ubuntu-console 0.869+git20240321-0ubuntu1, fonts-unifont 1:15.1.01-1build1, fonts-wqy-zenhei 0.9.45-8.

## Cross-path review on December 22

The [pointer and reflow run](https://github.com/aldodelgado/moviefone-theme/actions/runs/51024194469) and [WebKit follow-up](https://github.com/aldodelgado/moviefone-theme/actions/runs/51026280061) provide 109 additional references. The manifest now contains 558 original PNGs. Both mounts were compared against the same engine and appearance, with stock Dark as the visual control. The Ubuntu 24.04 x86-64 runner used the browser and font versions above with Jellyfin Server and Web 12.4.0.

The 720 × 450 layout keeps episode and collection metadata clear of Play. Shortened labels retain Jellyfin’s ellipses. The tablet shelf shows the same program on both paths. The failed login message is visible before recovery and clears before the form opens. The themed playback bar still darkened part of the caption in these runs. All player images are withheld until the native backdrop and slider refresh are verified. The audio switch and pause diagnostics also remain release checks.

14 previously approved references showed a poster or shelf under the last mouse position. After moving the pointer off the cards, both mounts showed the expected idle appearance within the original tolerance. These are the only replacements in this pass.

- `chromium-151.0.7922.34/desktop/dark/grid.png`
- `chromium-151.0.7922.34/desktop/dark/movies.png`
- `chromium-151.0.7922.34/desktop/theme/grid.png`
- `chromium-151.0.7922.34/desktop/theme/movies.png`
- `chromium-151.0.7922.34/legacy/dark/movies.png`
- `chromium-151.0.7922.34/legacy/theme/movies.png`
- `firefox-153.0/desktop/dark/grid.png`
- `firefox-153.0/desktop/dark/movies.png`
- `firefox-153.0/desktop/theme/grid.png`
- `firefox-153.0/desktop/theme/movies.png`
- `firefox-153.0/reflow/dark/home.png`
- `firefox-153.0/reflow/theme/home.png`
- `webkit-26.5/desktop/dark/grid.png`
- `webkit-26.5/desktop/dark/movies.png`

## Paused player review on December 22

The [paired capture](https://github.com/aldodelgado/moviefone-theme/actions/runs/51030455038) used the same three browser builds and runner family. Each of six paused player images was byte-identical at both mounts. At frame 732 the full caption clears the slider. Both variants show 29 seconds left, the same thumb position and unobscured controls. The capture precedes the audio switch and fullscreen test. A matching still does not certify playback.

There are now 564 references. The following 15 replacements correct a stale resume stripe left by another profile. Each inspected stripe is now 30% wide for an 18-second position in a 60-second movie. No rating, backdrop or clock discrepancy was accepted.

- `firefox-153.0/landscape/dark/movies.png`
- `firefox-153.0/landscape/theme/movies.png`
- `firefox-153.0/legacy-mobile/dark/home.png`
- `firefox-153.0/legacy-mobile/theme/home.png`
- `firefox-153.0/portrait/dark/home.png`
- `firefox-153.0/portrait/theme/home.png`
- `firefox-153.0/reflow/dark/home.png`
- `firefox-153.0/reflow/dark/movies.png`
- `firefox-153.0/reflow/theme/home.png`
- `firefox-153.0/reflow/theme/movies.png`
- `webkit-26.5/legacy-mobile/dark/home.png`
- `webkit-26.5/legacy-mobile/theme/home.png`
- `webkit-26.5/portrait/dark/home.png`
- `webkit-26.5/reflow/dark/home.png`
- `webkit-26.5/reflow/dark/movies.png`

## Sign-in and recovery review on December 24

[Development push `8eb0f87`, attempt 1](https://github.com/aldodelgado/moviefone-theme/actions/runs/51524096600/attempts/1) supplies 30 individually reviewed replacements. The manifest still contains 564 originals. The root ZIP was artifact `17743432566` and the subpath ZIP was `17742939188`. Each raw ZIP matched its published SHA-256 before the PNGs and matrices were read.

Both jobs used Ubuntu 24.04 x86-64 runner image 20261129.29.1 and the system font package versions listed above. Playwright 1.62.1 selected Chromium 151.0.7922.34, Firefox 153.0 and WebKit 26.5 against Jellyfin Server and Web 12.4.0 at `/` and `/jellyfin`. The approved images are the original root PNGs. Across mounts, 28 pairs were byte-identical and all 30 scored 0% at the repository comparator. The Chromium portrait and TV sign-in pairs had only two and one raw pixel differences, respectively.

- The 24 themed `login.png` frames cover desktop, legacy, reflow, portrait, landscape, tablet, legacy-mobile and TV in each engine. The inset cyan Password focus indicator replaces the glow. The username retains its neutral border and the native copy and control positions are preserved. Landscape and reflow still place some controls below the initial viewport.
- The three desktop themed `notification.png` frames retain the native rejection text and position with the coral-accented error treatment. The native notification was fully visible in each capture.
- The three desktop themed `recovery.png` frames highlight the enabled Submit button while retaining Cancel and the native instructions. The username is masked and the sign-in notification has cleared.

The login review used the same run’s Stock Dark frames at both mounts. For notification and recovery, fresh pinned Linux Stock Dark and rc.3 controls at both mounts verified HTTP 401 rejection, HTTP 200 recovery and subsequent successful sign-in. The remaining playback, visual and public predecessor gates stay in effect.

Fresh full visual runs matched all 30 updated references on each mount. Each run retained 231 existing mismatches outside authentication and six additional paused-player mismatches in both Stock Dark and rc.3. The paused-player differences are confined to the synthetic video picture. Its time stamp, captions, and controls were retained. All player references remain under their existing gates.
