# Releasing Moviefone

VERSION contains the unprefixed SemVer 2.0.0 version. Keep the theme version independent from the Server and Web versions. During 0.x, raise MINOR for a substantial feature or incompatibility and PATCH for a compatible fix. Explain migrations. After 1.0 use MAJOR for breaks to the public interface, MINOR for compatible features and PATCH for compatible fixes. Use a distinct commit and an annotated vX.Y.Z tag per version. A candidate may use -rc.N. All 0.x and rc builds must be pre-releases. Only a fully accepted final build may be stable and Latest.

## Before any tag

1. Verify the remote, owner and publication scope. Review the license and scan for credentials, personal screenshots and server information. Confirm earlier published milestones, branches, open drafts, tags, assets and workflow runs. Never rewrite or move a published tag or replace an asset. Stop on conflicts. Amend an unpublished candidate with a new commit and retest. Fix released defects with a new version.
2. Update VERSION, CHANGELOG.md, docs/releases/<version>.md, compatibility evidence and checklist. Remove pending language only after verification. Keep screenshot sources synthetic. Review a clean build, CSS, assets, both lab mounts, all engines and all supported layouts. Use tests/visual/README.md for visual review. Missing baselines deliberately fail. Require named test results and screenshots before approving any candidate.
3. Inspect permissions. Restrict the GitHub releases environment to reviewed tag deployments. Only the tag publication job receives contents write. Branch and PR jobs read and test. Use Linux with Node 22.12+, FFmpeg, Docker, Python 3.10+, shellcheck, actionlint, curl, jq, GitHub CLI and an authenticated maintainer Git remote.
4. Execute the commands below from a clean repository with the intended candidate changes. Move old artifacts to a version-specific directory outside the repository before packaging a different version.

```sh
v=$(cat VERSION)
git status --short --branch
git remote -v
git ls-remote origin
gh api user --jq .login
gh release list -R aldodelgado/moviefone-theme
npm install --ignore-scripts
./node_modules/.bin/playwright install --with-deps chromium firefox webkit
./scripts/build.sh
./scripts/check.sh
npm run test:css
npm run test:harness
python3 tests/fixture/test_lab.py
python3 tests/fixture/lab.py check
shellcheck scripts/*.sh
actionlint
./scripts/release-test.sh
./scripts/package.sh
./scripts/release-verify.sh artifacts "$v" dist/moviefone.css
```

## Rehearsal

For the first stable release and its candidates use the most recent published 0.5.x. If none exists, do not publish. Set PRIOR only for these builds. The example assumes 0.5.0 is the last verified 0.5.x release.

```sh
PRIOR="$PWD/../prior-0.5.0"
./scripts/release-download.sh 0.5.0 "$PRIOR"
```

For 0.x use `unset PRIOR`. Use a fresh fixture for each phase. Run in Bash.

```bash
set -euo pipefail
for mount in root subpath; do
  args=()
  if [[ $mount = subpath ]]; then args+=(--subpath); fi
  trap 'python3 tests/fixture/lab.py down' EXIT
  python3 tests/fixture/lab.py up "${args[@]}"
  python3 tests/fixture/lab.py inspect
  node tests/lifecycle/run.cjs artifacts ${PRIOR:+"$PRIOR"}
  python3 tests/fixture/lab.py down
  python3 tests/fixture/lab.py up "${args[@]}"
  MF_CSS="$PWD/artifacts/moviefone.css" npm run test:visual
  python3 tests/fixture/lab.py down
  trap - EXIT
done
```

Inspect results separately for each mount. Before stable, have a reviewer follow only the packaged install guide on a new instance. Check real browser zoom, low-power hardware, keyboard-only use, focus after dismissal, account recovery completion and subtitle legibility. Inspect artwork and network traces privately. Restore all original settings. Record approved evidence in the matrix. Any incomplete required result stops stable promotion.

## Publish one accepted version

Stage only reviewed changes. Verify that the working tree is clean after committing and that the branch tip being published contains only that release and its ancestors. If developing offline, publish milestones in order on main. A review branch can hold the remaining work. Do not push the final tip to main first. Fast-forward in order or replay subsequent unpublished work as new commits when a previous milestone needed changes.

```sh
git diff --cached --check
git commit -m "Prepare Moviefone $(cat VERSION)"
git push origin HEAD:main
./scripts/release.sh
```

The operator script checks the remote main tip and successful CI before tagging. It verifies the remote tag and waits for tag CI. CI checks out the tag, rebuilds, checks its product, replays the labs, uploads to a draft, retrieves and compares every file, publishes and checks anonymous downloads. The final smoke test uses the downloaded package. Review the run summary for pinned links and verification. If a command is interrupted inspect the remote, workflow, draft or publication first. Never republish a completed version. For a conflicting or failed release stop and resolve the cause before resuming.

For stable versions, scripts/acceptance.py also requires docs/acceptance/X.Y.Z.json with version, sha256 of the candidate CSS, reviewer, date, environment and a checks object. Each check named in the script needs passed as a boolean and observation as a concrete result. Include approved synthetic PNG captures under docs/screenshots. Never use a concept as evidence. The record supplements automated checks and does not override them.
