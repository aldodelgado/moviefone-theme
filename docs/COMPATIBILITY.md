# Compatibility

Target from static source review on 2026-12-21 is Jellyfin Server v12.4 and Jellyfin Web v12.4 (manifest 12.4.0), stock Dark. An installed server version, active layout, branding and extensions cannot be inferred from the supplied design references. No live instance was accessed.

| Theme | Server | Web | Layout | Browser and version | Viewports | Date | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.2.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.3.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.4.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.5.0 | 12.4.0 target | 12.4.0 target | Dark, Modern + Legacy | No engine launched | Matrix below | 2026-12-21 | Partial, static checks only |
| 0.5.1 | 12.4.0 | 12.4.0 | Dark, Modern + Legacy | Chromium 151.0.7922.34, Firefox 153.0, WebKit 26.5 | Eight profiles | 2026-12-22 | Both paths exercised. [Review of 558 references](../tests/visual/REVIEW.md). Playback errors under investigation |

## Browser matrix

Run on both the root and subpath test servers. The profiles cover portrait 390×844, landscape 844×390, tablet 820×1180, TV 1920×1080, desktop 1440×900, desktop reflow 720×450, legacy desktop 1440×900 and legacy mobile 390×844. Emulation cannot establish performance on a physical device. The isolated test lab blocks the external Cast SDK, so casting is outside these checks.

For the earlier 0.1.0 milestone, a [later installation rehearsal](https://github.com/aldodelgado/moviefone-theme/actions/runs/50775125761) exercised installation and recovery on both paths. That result applies only to 0.1.0. See the [workflow runs](https://github.com/aldodelgado/moviefone-theme/actions/workflows/verify.yml) for subsequent checks.
