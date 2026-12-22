# Compatibility

Test target on 2026-12-21 is Jellyfin Server v12.4 and Jellyfin Web v12.4, stock Dark. The [disposable-server rehearsal](https://github.com/aldodelgado/moviefone-theme/actions/runs/50773830942) confirmed Server 12.4.0, Web 12.4.0 and Chromium 151.0.7922.34 at both `/` and `/jellyfin`. The member's immediate reload made no new branding request. See [cache troubleshooting](TROUBLESHOOTING.md). After accounting for the cache and control transitions, the [0.1.0 installation rehearsal](https://github.com/aldodelgado/moviefone-theme/actions/runs/50775125761) passed on both paths, including personal CSS, reinstallation, removal and administrative recovery. Full browser and visual acceptance remain separate checks. Tests use synthetic media and isolated containers. No personal server was accessed.

| Theme | Server | Web | Layout | Browser and version | Viewports | Date | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1.0 | 12.4.0 | 12.4.0 | Stock Dark, desktop | Chromium 151.0.7922.34 | 1440×900 | 2026-12-21 | Both installation rehearsals passed. Visual acceptance pending |
| 0.2.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.3.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.4.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.5.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 1.0.0-rc.1 | 12.4.0 | 12.4.0 | Dark, Modern + Legacy | Chromium 151.0.7922.34, Firefox 153.0, WebKit 26.5 | Matrix below | 2026-12-21 | Package build passed. Browser checks failed. Upgrade testing needs a published 0.5.x |
| 1.0.0-rc.2 | 12.4.0 | 12.4.0 | Dark, Modern + Legacy | Chromium 151.0.7922.34, Firefox 153.0, WebKit 26.5 | Matrix below | 2026-12-21 | Chromium installation rehearsal passed on both mounts using source packages. Full acceptance open |
| 1.0.0-rc.3 | 12.4.0 | 12.4.0 | Dark, Modern + Legacy | Chromium 151.0.7922.34, Firefox 153.0, WebKit 26.5 | Eight profiles | 2026-12-22 | Both paths exercised. [Review of 564 references](../tests/visual/REVIEW.md). Playback errors under investigation |

## Candidate checks

The rc.3 preview adds checks for the movie grid, track choices, title ribbon, series, season, episode and collection across the eight profiles below. A photographic Night Shift backdrop and synthetic episode thumbnails exercise artwork without private media. Use the [workflow for the candidate commit](https://github.com/aldodelgado/moviefone-theme/actions/workflows/verify.yml) for results. The lifecycle test needs the pinned rc.2 commit in the local history.

The [last rc.2 run](https://github.com/aldodelgado/moviefone-theme/actions/runs/50790929464) passed package verification and both source rehearsals. The Chromium subtitle cue check, other browser diagnostics, missing reference images and the missing public predecessor kept acceptance open.

The [later rc.1 run](https://github.com/aldodelgado/moviefone-theme/actions/runs/50783040872) identified the Chromium request as Jellyfin's own Cast sender. It remained blocked in both variants. Desktop carousel tracks extended the document past the visible frame and WebKit sometimes timed out on assets. The rc.2 tests keep both the document-width limit and the network block. Review each variant separately.

In the [first rc.2 run](https://github.com/aldodelgado/moviefone-theme/actions/runs/50786450785), installation, recovery, artwork restoration and the upgrade and downgrade rehearsal passed on both mounts. The source predecessor was the pinned 0.5.0 snapshot. That rehearsal does not qualify a release. The upgrade check still requires a verified 0.5.x download.

The root report recorded desktop overflow in stock Dark and none in the rc.2 views it reached. The first shelf test lost track of the controls when Next became disabled. The revised test keeps the same pair of buttons and checks the return position to within one pixel. Missing visual references and intermittent WebKit timeouts still require review. See the [latest results](https://github.com/aldodelgado/moviefone-theme/actions/workflows/verify.yml).

In the [second rc.2 run](https://github.com/aldodelgado/moviefone-theme/actions/runs/50788342023), all three engines on both mounts passed the themed desktop shelf round trip, filter and sort changes, list and grid switching, pause and seek. The player showed the selected audio track, then the test timed out waiting for Escape to dismiss the menu. The next test confirms the selected button with Enter and checks that the menu closes. Captions, fullscreen and guide alignment still need verification.

## First browser comparison

The [candidate run](https://github.com/aldodelgado/moviefone-theme/actions/runs/50780735622) failed on both mounts. Its root report covered 48 cases across eight profiles, three engines and two appearances. The [four preview images](BRAND.md#moviefone-in-jellyfin-web) come directly from the WebKit tablet case. None count as an approved baseline.

| Observation at commit 1b0239c | Stock Dark | Moviefone |
| --- | --- | --- |
| Desktop, desktop legacy and reflow stopped at a Home clipping check | 9 | 9 |
| Other Chromium profiles reached movie details and reported browser errors | 5 | 5 |
| Remaining Firefox and WebKit cases lacked reviewed baselines | 10 | 10 |

All 16 Chromium cases recorded a blocked script and console error, including those stopped on Home. The first report did not identify the script. Matching counts alone cannot rule out theme regressions. The next run measures the page after transitions settle, reports document and sign-in button geometry separately and distinguishes the [stock Cast script](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/plugins/chromecastPlayer/castSenderApi.js#L12-L22) from unknown requests. The browser still blocks external connections and fails the run for these findings.

That first candidate run did not verify playback, full keyboard navigation, guide alignment or signed-in settings. The [0.1.0 run](https://github.com/aldodelgado/moviefone-theme/actions/runs/50780646024) passed both installation checks and failed visual verification. No milestone qualifies for publication yet.

## Required coverage for each version

| Layout | Dimensions in CSS pixels | Intended engines | Status |
| --- | --- | --- | --- |
| Modern desktop | 1440×900, 720×450 reflow | Chromium, Firefox, WebKit | Review pending |
| Modern mobile | 390×844, 844×390, 820×1180 | Chromium, Firefox, WebKit | Review pending |
| Legacy desktop and mobile | 1440×900, 390×844 | Chromium, Firefox, WebKit | Review pending |
| Legacy TV Web | 1920×1080 | Chromium, Firefox, WebKit | Review pending |
| Admin dashboard | 1440×900 | Chromium | 0.1.0 and rc.2 recovery passed on both paths |
| Android TV, Swiftfin | Native UI | None | Unsupported CSS. Shared artwork depends on the client |

Playwright 1.62.1 is pinned. The visual reports record each engine version when it launches. Record the real browser version, engine, base path, test date, system fonts, layout, server and client versions, image ID and hardware in each review. No physical device has been verified. No stable build or live deployment is represented here. 0.1 adds foundation only, 0.2 sign-in and Home, 0.3 library browsing, 0.4 details and player, 0.5 accessibility and responsive refinements. The candidate adds hardening. The automated matrix uses emulated viewports. Review actual zoom, slow hardware and displays separately.

## Pre-upgrade checklist

1. Save a private full server backup, CSS, images and current display settings. Identify both Server and Web builds and the actual client layout.
2. Compare candidate upstream layout, branding and theme code with SELECTORS.md. Record changed hooks, CSS order or security policy. Confirm Dark with unrelated extensions excluded.
3. Run the old and proposed Jellyfin versions separately using the fixture's --version flag, including root and /jellyfin mounts. Use the identical synthetic media and review both stock and themed captures. Never run a trial upgrade against live data.
4. Run the packaged installation lifecycle, check signed-out access, navigation, progress, captions, seeking, guide alignment and dashboard differences. Restore saved artwork separately from CSS.
5. Compare unexplained failures with Dark. Record limitations and expected differences. Reject unreviewed diffs. Publish a compatible patch or a declared breaking release as appropriate. Deploy only after explicit approval for that server.
