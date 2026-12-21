#!/usr/bin/env bash
# Called only by the protected publication job, after both lab runs pass.
set -euo pipefail
cd "$(dirname "$0")/.."
repo=aldodelgado/moviefone-theme
version=$(cat VERSION)
tag=v$version
sha=$(git rev-parse HEAD)
fail() { printf '%s\n' "$*" >&2; exit 1; }
[[ ${GITHUB_ACTIONS:-} = true && ${GITHUB_REPOSITORY:-} = "$repo" && ${GITHUB_EVENT_NAME:-} = push \
    && ${GITHUB_REF:-} = "refs/tags/$tag" && ${GITHUB_SHA:-} = "$sha" ]] || fail "Refusing to publish outside the tagged workflow"
./scripts/release-verify.sh artifacts "$version" dist/moviefone.css
[[ -s docs/releases/$version.md ]] || fail "Missing release notes"
[[ $(gh api "repos/$repo" --jq .visibility) = public ]] || fail "Repository is not public"
[[ $(git cat-file -t "refs/tags/$tag") = tag && $(git rev-parse "$tag^{commit}") = "$sha" ]] || fail "Expected annotated tag"
object=$(gh api "repos/$repo/git/ref/tags/$tag" --jq .object.sha)
[[ $object = "$(git rev-parse "refs/tags/$tag")" ]] || fail "Remote tag differs"
ci=$(gh run list -R "$repo" -w verify.yml --event push --branch main --commit "$sha" --limit 1 --json conclusion --jq '.[0].conclusion')
[[ $ci = success ]] || fail "No successful main push CI on this commit"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
gh api --paginate "repos/$repo/releases?per_page=100" --jq '.[].tag_name' > "$tmp/history"
if grep -Fxq "$tag" "$tmp/history"; then
    gh release view "$tag" -R "$repo" --json isDraft,url,assets
    fail "Existing draft or publication. Inspect before taking further action."
fi
prerelease=false
latest=true
if [[ $version = 0.* || $version = *-rc.* ]]; then
    prerelease=true
    latest=false
fi
cp "docs/releases/$version.md" "$tmp/body"
previous=$(git describe --tags --match 'v[0-9]*' --abbrev=0 HEAD^ 2>/dev/null || true)
if [[ $previous =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$ ]]; then
    printf '\n\n[Compare %s with %s](https://github.com/%s/compare/%s...%s)\n' \
        "$previous" "$tag" "$repo" "$previous" "$tag" >> "$tmp/body"
fi
printf '\n## Downloads\n\n' >> "$tmp/body"
files=(moviefone.css "moviefone-theme-$version.zip" SHA256SUMS)
uploads=()
for file in "${files[@]}"; do
    printf -- '- [%s](https://github.com/%s/releases/download/%s/%s)\n' "$file" "$repo" "$tag" "$file" >> "$tmp/body"
    uploads+=("artifacts/$file")
done
gh release create "$tag" -R "$repo" --verify-tag --draft --prerelease="$prerelease" \
    --target "$sha" --title "Moviefone $version" --notes-file "$tmp/body" "${uploads[@]}"
# Authenticated draft verification before making any URL public.
gh api --paginate "repos/$repo/releases?per_page=100" --jq '.[]' | jq -s -e --arg tag "$tag" 'map(select(.tag_name == $tag)) | if length==1 then .[0] else error("missing or conflicting draft") end' > "$tmp/draft.json"
jq -e --arg tag "$tag" '.draft and .tag_name == $tag and (.assets|length)==3' "$tmp/draft.json" >/dev/null
mkdir "$tmp/check"
for file in "${files[@]}"; do
    id=$(jq -er --arg name "$file" '.assets[] | select(.name==$name and .state=="uploaded") | .id' "$tmp/draft.json")
    [[ $id =~ ^[0-9]+$ ]] || fail "Cannot resolve draft asset"
    gh api -H 'Accept: application/octet-stream' "repos/$repo/releases/assets/$id" > "$tmp/check/$file"
    cmp "artifacts/$file" "$tmp/check/$file"
done
./scripts/release-verify.sh "$tmp/check" "$version" dist/moviefone.css
[[ $(gh api "repos/$repo/git/ref/tags/$tag" --jq .object.sha) = "$object" ]] || fail "The tag changed during draft verification"
gh release edit "$tag" -R "$repo" --draft=false --prerelease="$prerelease" --latest="$latest"
gh api "repos/$repo/releases/tags/$tag" | jq -e --arg tag "$tag" --argjson pre "$prerelease" \
    '.tag_name==$tag and (.draft|not) and .prerelease==$pre and (.assets|length)==3' >/dev/null
if [[ $latest = true ]]; then
    [[ $(gh api "repos/$repo/releases/latest" --jq .tag_name) = "$tag" ]] || fail "Latest release mismatch"
fi
