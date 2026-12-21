# Moviefone

**Friday night. Be kind, rewind.** A 1990s video rental theme for Jellyfin Web. A single copyable stylesheet preserves the stock routes, player and language strings. No plugin, injected script, third-party CDN or webroot patch.

**[Development preview · 1.0.0-rc.2](docs/releases/1.0.0-rc.2.md)** improves sign-in, shelf alignment, desktop scrolling and navigation. Try [the full stylesheet](dist/moviefone.css) on a disposable server. See [current test results](docs/COMPATIBILITY.md) before testing. The [main branch](https://github.com/aldodelgado/moviefone-theme/tree/main) advances one milestone at a time. The admin dashboard and native apps such as Swiftfin and Android TV are outside the CSS scope.

The following images show the previous rc.1 build in Jellyfin Web.

| Sign in | Movies | Details |
| --- | --- | --- |
| ![Sign-in screen with optional greeting](docs/previews/login.png) | ![Movies grid with test art](docs/previews/movies.png) | ![Night Shift movie details](docs/previews/movie.png) |

[View all four Jellyfin Web screenshots](docs/BRAND.md#moviefone-in-jellyfin-web). Captured in WebKit with synthetic media on the isolated server.

Start with [installation and rollback](docs/INSTALL.md). Explore [design studies](docs/BRAND.md), [customization](docs/CUSTOMIZATION.md), [troubleshooting](docs/TROUBLESHOOTING.md) and [changes](CHANGELOG.md). View [source](https://github.com/aldodelgado/moviefone-theme) and [published versions when available](https://github.com/aldodelgado/moviefone-theme/releases).

## Build from source

Use a clean checkout on macOS or Linux with a POSIX shell, base64, sed and ordinary system utilities. No network is needed for the CSS build.

```sh
./scripts/build.sh
./scripts/check.sh
./scripts/package.sh
```

The first command creates `dist/moviefone.css`. The last two also need Python 3.10+ and Bash for validation and packaging. The ZIP contains `moviefone.css` at its root. Work from the source repository for development and see [contributing](CONTRIBUTING.md). MIT applies to original code. Original artwork uses CC BY 4.0. See [notices](THIRD_PARTY.md). This independent tribute is unaffiliated with the Moviefone service and the Jellyfin project.

See [release gates](docs/RELEASING.md), [delivery checklist](docs/CHECKLIST.md) and [version-specific Web hooks](docs/SELECTORS.md). Only use builds whose recorded test coverage matches your intended deployment.
