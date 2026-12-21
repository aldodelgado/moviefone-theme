# Moviefone

**Friday night. Be kind, rewind.** A 1990s video rental theme for Jellyfin Web. A single copyable stylesheet preserves the stock routes, player and language strings. No plugin, injected script, third-party CDN or webroot patch.

![Neon Nights home concept, a design study](docs/concepts/neon-nights-home.jpg)

**Development build.** This illustration is a concept. Read [compatibility and release status](docs/COMPATIBILITY.md) before installing. A local package is not a GitHub release. The admin dashboard and native apps such as Swiftfin and Android TV are outside the CSS scope.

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
