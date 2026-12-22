# Review of synthetic Web captures

## 2026-12-22

The first 179 references in this branch are from the [root run](https://github.com/aldodelgado/moviefone-theme/actions/runs/51012556640/attempts/1) on the isolated Jellyfin 12.4.0 Server and Web fixture. Each approved frame had zero differing pixels at the standard pixelmatch threshold against an individually inspected stock or themed frame from the earlier illustrated run and at least one capture from the [subpath attempts](https://github.com/aldodelgado/moviefone-theme/actions/runs/51012556640). The other available subpath comparison, if present, was within tolerance. See the per-image hashes in [approved.json](baselines/approved.json). These are visual references only. The original run failed browser and release checks.

Only the unchanged stock Dark controls are shared with the development branch. Each 0.5.1 theme image needs independent review.

Reviews covered shelves, sign-in controls, title and metadata placement, visible actions, poster crops, focus, missing artwork and navigation. Holds include the squeezed WebKit reflow titles, changing tablet guide times, playback video and clocks, stale login messages, unmatched images and unverified states. The stock carousel measurements in diagnostics.cjs describe the default Jellyfin layout and never excuse a themed overflow. Each PNG remains byte-for-byte identical to the original capture.

## Environment

Ubuntu 24.04 x86-64 runner image 20261129.29.1 with Playwright 1.62.1, Chromium 151.0.7922.34, Firefox 153.0 and WebKit 26.5. The installation log records fonts-noto-color-emoji 2.047-0ubuntu0.24.04.1, fonts-liberation 1:2.1.5-3, fonts-wqy-zenhei 0.9.45-8, fonts-freefont-ttf 20211204+svn4273-2, fonts-tlwg-loma-otf 1:0.7.3-1, fonts-ipafont-gothic 00303-21ubuntu1 and fonts-unifont 1:15.1.01-1build1. Subsequent jobs print the full installed font list before capture.

## Second pass

The [paired browser run](https://github.com/aldodelgado/moviefone-theme/actions/runs/51021930440) adds 248 reviewed references for 427 total on this branch. Both mounts captured each addition within tolerance. The reviewed grid, series, collection and episode views keep their controls visible. WebKit detail reflow, changing programs, login feedback, hover and player timing are still under test. No existing reference was replaced. The source run also reproduced playback errors on stock Dark, so this is not a release sign-off.

The same Ubuntu image reported the following font packages on the 0.5.1 job.

fonts-dejavu 2.37-8, fonts-dejavu-core 2.37-8, fonts-dejavu-extra 2.37-8, fonts-dejavu-mono 2.37-8, fonts-freefont-ttf 20211204+svn4273-2, fonts-ipafont-gothic 00303-21ubuntu1, fonts-lato 2.015-1, fonts-liberation 1:2.1.5-3, fonts-noto-color-emoji 2.047-0ubuntu0.24.04.1, fonts-tlwg-loma-otf 1:0.7.3-1, fonts-ubuntu-console 0.869+git20240321-0ubuntu1, fonts-unifont 1:15.1.01-1build1, fonts-wqy-zenhei 0.9.45-8.
