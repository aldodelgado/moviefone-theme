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

## Home, library, and search review

[Development push `b812848`, attempt 1](https://github.com/aldodelgado/moviefone-theme/actions/runs/51675010233/attempts/1) supplies 63 individually reviewed replacements. The 564-entry manifest retains the other 501 PNGs. The root artifact was `17805621432` and the subpath artifact was `17805542302`. Both raw ZIPs matched their published SHA-256 before the matrices and PNGs were read.

Both jobs used Ubuntu 24.04 x86-64 runner image 20261129.29.1 with the font versions listed above, Playwright 1.62.1, and Jellyfin Server and Web 12.4.0. Each reference uses the original root PNG and was reviewed against the current same-engine Stock Dark image, the prior reference, and the candidate at both mounts. Sixty candidate pairs matched byte for byte. Three pairs differed within tolerance, with the largest difference at 0.00448% in the Chromium desktop filter dialog.

- The 24 Home images show the missing-art surface across eight layouts on Chromium 151.0.7922.34, Firefox 153.0, and WebKit 26.5. Native fallback icons, shelf labels, and controls remain visible.
- The 24 Movies images show primary Play All, secondary Shuffle, the missing-art surface, and two-line titles where the narrow mobile rule applies. The longer title area accounts for the intentional vertical shift of later poster rows.
- The 15 desktop images cover filter, grid, list, empty-library and no-results Search states in all three engines. The active filter and checked option stay legible. Empty-library and no-results treatments retain the native text. The 11 filtered and 12 unfiltered results agree with Stock Dark.

Twenty-six reviewed images also correct a stale Night Shift resume stripe in the old reference. The current stripe matches the documented 18-second fixture position in Stock Dark and rc.3 at both mounts. The review covered eight Home, twelve Movies, and six desktop filter, grid, or list images with that correction.

Fresh full visual runs matched all 63 updated rc.3 references on each mount. The subpath WebKit TV Stock Dark Home frame retained blurred artwork placeholders and remains flagged against its existing reference. Neither run changed the paused-player references or the browser, visual, and release gates.

## Detail page review

[Development push `22ee34f`, attempt 1](https://github.com/aldodelgado/moviefone-theme/actions/runs/51691179553/attempts/1) supplies 168 individually reviewed replacements. The root artifact was `17811179119` and the subpath artifact was `17811722674`. The exact run and attempt's raw ZIPs matched their published SHA-256 before the PNGs and matrices were opened. Both jobs used Ubuntu 24.04 x86-64 runner image 20261129.29.1, the system font versions above, Playwright 1.62.1, and Jellyfin Server and Web 12.4.0.

Each original root PNG was reviewed against the current same-engine Stock Dark image, the prior rc.3 reference, and the candidate at both mounts. The 54 Chromium, 56 Firefox, and 58 WebKit reference pairs all scored 0% at the repository comparator. Of these, 167 were byte-identical. The Chromium tablet collection pair differed in four pixels by one color level. The other 396 references retain their prior hashes.

- The 120 primary movie, series, season, episode, and collection views retain the native metadata and actions. Play and Resume have visible labels. The reviewed collection progress stripes agree with the 18-second resume position shown in Stock Dark.
- The 12 long-title views keep the entire title, metadata, and Play visible. In the 720 × 450 layout, the larger ribbon places the details below the action row without overlapping the track controls.
- The 36 scrolled companions show the expected move of the tracks, overview, or shelves after native scrolling. The initial collection view keeps the entire title visible before the scrolled reflow view moves it partly behind the fixed header. For six movie and episode reflow companions, Stock Dark shows the corresponding content in its primary view.

Fresh full visual verification matched all 168 new rc.3 references and all 162 distinct Stock Dark controls on each mount. Each matrix produced all 564 expected references and 87 supplemental rc.2 images, with 42 of 48 main browser cases passing. There were no visual audit failures or new threshold failures. Each mount reproduced the six paused-player overlays from the previous local run with identical bytes. Chromium and Firefox HLS audio switching, WebKit Resume, and the public predecessor remain release gates.

## WebKit 27.2 desktop review

The local 27.2 runs from development commit `36b9e2d9877dcd81b2d78abb1055d35e1afa43bf` supply 36 verified desktop references, 16 Stock Dark and 20 rc.3. All 42 original view pairs were byte-identical at `/` and `/jellyfin`. Each view was reviewed against the approved 26.5 reference, the same-mount 26.5 frame from [CI attempt 1](https://github.com/aldodelgado/moviefone-theme/actions/runs/51720675432/attempts/1), and its paired appearance. The old CI ZIPs were checked against their exact run and attempt's SHA-256 before opening. Separate Stock Dark authentication controls at both mounts verified HTTP 401 sign-in rejection and HTTP 200 recovery with the expected native text and controls.

The 27.2 references come from Playwright 1.66.1, headless WPE WebKit build 2413, Ubuntu 24.04.5 amd64, and Jellyfin Server and Web 12.4.0. They use the local WebKit container with fonts-freefont-ttf 20211204+svn4273-2, fonts-ipafont-gothic 00303-21ubuntu1, fonts-liberation 1:2.1.5-3, fonts-noto-color-emoji 2.047-0ubuntu0.24.04.1, fonts-tlwg-loma-otf 1:0.7.3-1, fonts-unifont 1:15.1.01-1build1, and fonts-wqy-zenhei 0.9.45-8. Fontconfig selects WenQuanYi Zen Hei for the system font here, compared with DejaVu Sans in the earlier local 26.5 environment. The review checked the resulting type metrics, navigation, and poster positions. The paused snapshots retain the visible cue and frame 732. Fresh verification reproduced every approved frame byte for byte at both mounts.

Six views are held. The Stock Dark Home, Movie, and Long Title clipping checks still fail on both mounts. The fresh root run showed Weekend Picks without its two covers in both appearances and changed the lower section of the Night Shift detail. Stock Dark Collection, rc.3 Collection, and rc.3 Movie were withheld after comparison. The fresh subpath matched all source images. Both appearances completed playback and the guide at both mounts.

All 564 prior references are retained. The 36 additions are scoped to the tested 27.2 environment. The pinned Playwright 1.62.1 CI, its 26.5 references, the stock geometry policy, screenshot thresholds, and release gates are unchanged.
