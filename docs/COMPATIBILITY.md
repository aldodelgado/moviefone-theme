# Compatibility

The [isolated installation rehearsal](https://github.com/aldodelgado/moviefone-theme/actions/runs/50774372045) on 2026-12-21 used Jellyfin Server and Web 12.4.0, stock Dark and synthetic media. No personal server was accessed. The root installation completed the lifecycle test. The first subpath comparison found a difference in the restored sign-in control. After measuring controls once transitions settled, [both paths passed the installation and recovery steps](https://github.com/aldodelgado/moviefone-theme/actions/runs/50775125761). See [current checks](https://github.com/aldodelgado/moviefone-theme/actions/workflows/verify.yml) for subsequent runs. Visual review remains open.

| Theme | Server | Web | Layout | Browser and version | Viewports | Date | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1.0 | 12.4.0 | 12.4.0 | Stock Dark, desktop | Chromium 151.0.7922.34 | 1440×900 | 2026-12-21 | Installation, per-user CSS and removal exercised. Full acceptance pending |
