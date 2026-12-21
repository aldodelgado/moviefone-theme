#!/usr/bin/env bash
# Run from the clean, reviewed main commit after pushing it to GitHub.
set -euo pipefail
cd "$(dirname "$0")/.."
repo=aldodelgado/moviefone-theme
version=$(cat VERSION)
tag=v$version
sha=$(git rev-parse HEAD)
fail() { printf '%s\n' "$*" >&2; exit 1; }

[[ $(git branch --show-current) = main && -z $(git status --porcelain) ]] || fail "Use a clean main checkout"
[[ $(git remote get-url --push origin) =~ ^(git@github.com:|https://github.com/)aldodelgado/moviefone-theme(\.git)?$ ]] || fail "Wrong origin"
[[ $(gh api user --jq .login) = aldodelgado ]] || fail "Unexpected GitHub identity"
[[ $(gh repo view "$repo" --json visibility --jq .visibility) = PUBLIC ]] || fail "Expected a public repository"
[[ -s docs/releases/$version.md ]] || fail "Missing release notes"
./scripts/build.sh
./scripts/check.sh
python3 scripts/acceptance.py
./scripts/package.sh
./scripts/release-verify.sh artifacts "$version" dist/moviefone.css
[[ -z $(git status --porcelain) ]] || fail "Commit generated changes before releasing"

assert_tip() {
    local tip
    tip=$(git ls-remote --exit-code origin refs/heads/main)
    [[ ${tip%%[[:space:]]*} = "$sha" ]] || fail "Push the reviewed main commit first"
}
wait_ci() {
    local ref=$1 id=''
    for _ in {1..30}; do
        id=$(gh run list -R "$repo" --workflow verify.yml --event push --commit "$sha" \
            --json databaseId,headBranch --jq "map(select(.headBranch == \"$ref\"))[0].databaseId // empty")
        [[ -n $id ]] && break
        sleep 5
    done
    [[ -n $id ]] || fail "No workflow found for $ref at $sha"
    gh run watch "$id" -R "$repo" --exit-status
}
assert_tip
wait_ci main
assert_tip
releases=$(gh api --paginate "repos/$repo/releases?per_page=100" --jq '.[].tag_name')
if grep -Fxq "$tag" <<<"$releases"; then
    gh release view "$tag" -R "$repo" --json isDraft,assets,url
    fail "Release or draft exists. Inspect it before proceeding."
fi
remote=$(git ls-remote origin "refs/tags/$tag")
if [[ -n $remote ]]; then
    fail "Remote tag exists. Inspect its workflow. Do not push another tag."
fi
if git show-ref --verify --quiet "refs/tags/$tag"; then
    [[ $(git cat-file -t "refs/tags/$tag") = tag && $(git rev-parse "$tag^{commit}") = "$sha" ]] || fail "Conflicting local tag"
else
    git tag -a "$tag" "$sha" -m "Moviefone $version"
fi
git push origin "refs/tags/$tag:refs/tags/$tag"
remote=$(git ls-remote --exit-code origin "refs/tags/$tag")
[[ ${remote%%[[:space:]]*} = "$(git rev-parse "refs/tags/$tag")" ]] || fail "Remote tag object mismatch"
wait_ci "$tag"
gh release view "$tag" -R "$repo" --json url,isDraft,isPrerelease,assets
download=$(mktemp -d)
trap 'rm -rf "$download"' EXIT
./scripts/release-download.sh "$version" "$download/public"
cmp "$download/public/moviefone.css" dist/moviefone.css
