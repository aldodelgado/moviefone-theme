# Friday night. Be kind, rewind.

## Moviefone in Jellyfin Web

These are actual 1.0.0-rc.1 screens from [the disposable test server](https://github.com/aldodelgado/moviefone-theme/actions/runs/50780735622). WebKit 26.5 rendered Jellyfin Web 12.4.0 in the mobile layout at 820 × 1180. The sign-in screen includes the optional splash and welcome text. The plain gradient covers are synthetic test posters. Jellyfin displays your own artwork in those slots.

| Sign in | Home |
| --- | --- |
| [![Sign-in form with the handset wordmark and cyan password focus](previews/login.png)](previews/login.png) | [![Home with library cards and a cyan progress bar](previews/home.png)](previews/home.png) |
| **Movies** | **Movie details** |
| [![Movie grid with the synthetic library, toolbar and alphabet picker](previews/movies.png)](previews/movies.png) | [![Night Shift with play, audio and subtitle controls](previews/movie.png)](previews/movie.png) |

Open any image at full size. These previews document the current appearance. [Browser acceptance](COMPATIBILITY.md) is still open, and the screenshots are separate from approved regression baselines.

## Concept art

Classic contributes numbered departments and cassette spines. Neon Nights supplies the Miami rental shop and its cyan/pink lighting. Premiere keeps gold selective and puts artwork first. The three concept pairs below are design studies with fictional media, not captures or promises of new Jellyfin features. The final single theme leaves all real labels and navigation in Jellyfin's hands.

| Direction | Login | Home |
| --- | --- | --- |
| Classic | ![Classic login](concepts/classic-login.jpg) | ![Classic home](concepts/classic-home.jpg) |
| Neon Nights | ![Neon Nights login](concepts/neon-nights-login.jpg) | ![Neon Nights home](concepts/neon-nights-home.jpg) |
| Premiere | ![Premiere login](concepts/premiere-login.jpg) | ![Premiere home](concepts/premiere-home.jpg) |

Use the full slanted wordmark on dark surfaces, the flat ink variant on light paper, and the square dial icon at small sizes. Keep clear space around the receiver. The four 16:9 PNGs are upload-ready. Editable SVG sources accompany them. Their illustrations are independent of the application. Keep UI labels intact for translation. Lettering in department art is English. Users who prefer local-language tiles may retain their own artwork.

The geometric Orbitron option competed with the wordmark at small sizes. Barlow Condensed suited the aisle style but system condensed fallbacks avoid an additional font download. Inter and IBM Plex Mono map to the system sans and monospace stacks for normal copy and short metadata respectively. No font binaries are required. Icon fonts inherit their native rules.

Use #090912, #101025 and #1A1230 for dark surfaces. Pink #FF2E97 is an action fill with dark ink. Cyan #00E5FF marks focus and playback. Gold #FFD166 marks rating stars. Violet #9146FF is decorative, never small text. Vintage white #F5F3FF and silver #B5B1C8 remain legible on the panels. Real-world contrast over art needs browser review even when solid color pairs pass.
