# Disposable Jellyfin lab

The two poster sheets contain twelve original illustrations for eleven films and one series. The fixture uses FFmpeg to split the sheets. Unmarked Tape deliberately lacks artwork. These files stay outside the release package. See [artwork credits](../../THIRD_PARTY.md).

This development fixture runs [Jellyfin 12.4](https://github.com/jellyfin/jellyfin/releases/tag/v12.4) and the Web client bundled in the [official image](https://hub.docker.com/r/jellyfin/jellyfin/tags?name=12.4). It binds the container to the local loopback interface on port 18096. Use a local Docker engine, Python 3.10+, FFmpeg 6+ with libx264 and ffprobe. The checkout must support hard links. No server address or existing credentials are accepted.

Run from the repository root. Install the [browser test dependencies](../visual/README.md) before starting a server. If the bundled JavaScript splits the version string, the fixture uses Playwright Chromium to read the Web startup banner on loopback.

```sh
python3 tests/fixture/test_lab.py
python3 tests/fixture/lab.py check
python3 tests/fixture/lab.py up
python3 tests/fixture/lab.py inspect
npm run test:visual
python3 tests/fixture/lab.py down
```

The first two commands run offline. The complete suite also needs the browser development dependencies and reviewed baselines in the visual test guide. Use `python3 tests/fixture/lab.py up --subpath` on a separate run to exercise Jellyfin's own `/jellyfin` base URL. Always run `down` after a test, including after an interrupted run. It verifies the container ID and random ownership label before removing that container, its disposable volumes and the private lab state. Never share or archive `.state`. It contains randomly generated disposable credentials.

The test members are Clerk (admin) and Member (viewer). A fresh lab starts with no custom CSS or third-party plugins. The fixture supplies its own login message and PNG splash and initial primary artwork for Movies and TV Shows to test restoration. The media are synthetic, with a 60-second H.264 test clip, English and Spanish AAC tone tracks, 12 English SRT cues, 12 films, two episodes, an empty library and a missing poster. Night Shift starts at 30% progress and Last Return is watched. The lab sets the resume threshold to 10 seconds so this short clip can resume. A local FFmpeg transmitter loops on container UDP port 14701. The Rental TV schedule has 150 half-hour XMLTV slots near the current UTC hour. The dates and current-time marker vary. Compare guide geometry independently of the clock.

`inspect` performs read-only checks against the current lab. It verifies the random server identity and reports the server version from its public API, the Web version from the [served bootstrap](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/index.jsx), the Docker image ID, active extensions and branding flags. Layout, base theme, personal CSS and computed styles are browser state and need independent verification in the visual suite. Record those observed values with the image ID and browser versions. Never infer an installed user's version from these test values.

To rehearse a Jellyfin upgrade, first run the pinned configuration, clean up and then use `python3 tests/fixture/lab.py up --version X.Y` replacing X.Y with the numeric candidate image tag. Repeat both mount paths and compare stock Dark, the previous CSS and the candidate CSS. Investigate API or version-detection changes before accepting results. The lab rejects an unexpected version and discards its temporary state on setup failure. This workflow never upgrades a running server.
