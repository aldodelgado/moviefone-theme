#!/usr/bin/env bash
# Fetch only the three named public assets with no token or user curl config.
set -euo pipefail
version=${1:?expected version}
dest=${2:?expected a new directory}
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$ ]] || exit 2
base="https://github.com/aldodelgado/moviefone-theme/releases/download/v$version"
mkdir "$dest"
for file in moviefone.css "moviefone-theme-$version.zip" SHA256SUMS; do
    curl -q --proto '=https' --proto-redir '=https' -fsSL --retry 4 --retry-all-errors \
        --max-time 120 -o "$dest/$file" "$base/$file"
    printf '%s\n' "$base/$file"
done
"$(dirname "$0")/release-verify.sh" "$dest" "$version"
