# Moviefone

**Friday night. Be kind, rewind.** A 1990s video rental theme for Jellyfin Web. A single copyable stylesheet preserves the stock routes, player and language strings. No plugin, injected script, third-party CDN or webroot patch.

![Neon Nights home concept, a design study](docs/concepts/neon-nights-home.jpg)

**Development preview.** This illustration is a design concept. The [development branch](https://github.com/aldodelgado/moviefone-theme/tree/development) contains the full theme, including sign-in, library, playback and accessibility styles. The [main branch](https://github.com/aldodelgado/moviefone-theme/tree/main) advances one milestone at a time. Follow the [automated checks](https://github.com/aldodelgado/moviefone-theme/actions/workflows/verify.yml) and read [compatibility](docs/COMPATIBILITY.md) before testing. The admin dashboard and native apps such as Swiftfin and Android TV are outside the CSS scope.

Start with [installation and rollback](docs/INSTALL.md). Explore [design studies](docs/BRAND.md), [customization](docs/CUSTOMIZATION.md), [troubleshooting](docs/TROUBLESHOOTING.md) and [changes](CHANGELOG.md). View [source](https://github.com/aldodelgado/moviefone-theme) and [published versions when available](https://github.com/aldodelgado/moviefone-theme/releases).

For a closer look, see [the current theme in Jellyfin Web](https://github.com/aldodelgado/moviefone-theme/blob/development/docs/BRAND.md) and [the development stylesheet](https://github.com/aldodelgado/moviefone-theme/blob/development/dist/moviefone.css). This branch contains the 0.1.0 foundation. All versions are still in testing.

## Build from source

Use a clean checkout on macOS or Linux with a POSIX shell, base64, sed and ordinary system utilities. No network is needed for the CSS build.

```sh
./scripts/build.sh
./scripts/check.sh
./scripts/package.sh
```

The first command creates `dist/moviefone.css`. The last two also need Python 3.10+ and Bash for validation and packaging. The ZIP contains `moviefone.css` at its root. Work from the source repository for development and see [contributing](CONTRIBUTING.md). MIT applies to original code. Original artwork uses CC BY 4.0. See [notices](THIRD_PARTY.md). This independent tribute is unaffiliated with the Moviefone service and the Jellyfin project.
