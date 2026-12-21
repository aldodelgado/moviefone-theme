# Compatibility

Test target on 2026-12-21 is Jellyfin Server v12.4 and Jellyfin Web v12.4, stock Dark. The [disposable-server rehearsal](https://github.com/aldodelgado/moviefone-theme/actions/runs/50773830942) confirmed Server 12.4.0, Web 12.4.0 and Chromium 151.0.7922.34 at both `/` and `/jellyfin`. The member's immediate reload made no new branding request. See [cache troubleshooting](TROUBLESHOOTING.md). Tests use synthetic media and isolated containers. No personal server was accessed.

| Theme | Server | Web | Layout | Browser and version | Viewports | Date | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1.0 | 12.4.0 | 12.4.0 | Stock Dark, desktop | Chromium 151.0.7922.34 | 1440×900 | 2026-12-21 | Sign-in and administrator save exercised. End-to-end verification pending |
| 0.2.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.3.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.4.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.5.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 1.0.0-rc.1 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | See Actions reports | Matrix below | 2026-12-21 | Package build passed. Upgrade testing needs a published 0.5.x |

## Required coverage for each version

| Layout | Dimensions in CSS pixels | Intended engines | Status |
| --- | --- | --- | --- |
| Modern desktop | 1440×900, 720×450 reflow | Chromium, Firefox, WebKit | Review pending |
| Modern mobile | 390×844, 844×390, 820×1180 | Chromium, Firefox, WebKit | Review pending |
| Legacy desktop and mobile | 1440×900, 390×844 | Chromium, Firefox, WebKit | Review pending |
| Legacy TV Web | 1920×1080 | Chromium, Firefox, WebKit | Review pending |
| Admin dashboard | 1440×900 | Chromium | Source excludes custom CSS. Recovery untested |
| Android TV, Swiftfin | Native UI | None | Unsupported CSS. Shared artwork depends on the client |

Playwright 1.62.1 is pinned. Browser versions are unknown until launched. Record the real browser version, engine, base path, test date, system fonts, layout, server and client versions, image ID and hardware in each review. No physical device has been verified. No stable build or live deployment is represented here. 0.1 adds foundation only, 0.2 sign-in and Home, 0.3 library browsing, 0.4 details and player, 0.5 accessibility and responsive refinements. The candidate adds hardening. The automated matrix uses emulated viewports. Review actual zoom, slow hardware and displays separately.

## Pre-upgrade checklist

1. Save a private full server backup, CSS, images and current display settings. Identify both Server and Web builds and the actual client layout.
2. Compare candidate upstream layout, branding and theme code with SELECTORS.md. Record changed hooks, CSS order or security policy. Confirm Dark with unrelated extensions excluded.
3. Run the old and proposed Jellyfin versions separately using the fixture's --version flag, including root and /jellyfin mounts. Use the identical synthetic media and review both stock and themed captures. Never run a trial upgrade against live data.
4. Run the packaged installation lifecycle, check signed-out access, navigation, progress, captions, seeking, guide alignment and dashboard differences. Restore saved artwork separately from CSS.
5. Compare unexplained failures with Dark. Record limitations and expected differences. Reject unreviewed diffs. Publish a compatible patch or a declared breaking release as appropriate. Deploy only after explicit approval for that server.
