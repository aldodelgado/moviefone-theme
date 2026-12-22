#!/bin/sh
# No package manager, network or in-place changes to Jellyfin.
set -eu
cd "$(dirname "$0")/.."
export LC_ALL=C
version=$(cat VERSION)
printf '%s\n' "$version" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$' || exit 2
for file in LICENSE assets/brand/icon.svg assets/brand/wordmark.svg; do
  test -s "$file" || { echo "Missing $file" >&2; exit 1; }
done
mkdir -p dist
tmp=$(mktemp dist/build.XXXXXX)
trap 'rm -f "$tmp"' EXIT
emit() { base64 < "$1" | tr -d '\r\n'; }
{
  printf '/*! Moviefone %s | MIT code | CC BY 4.0 artwork by Aldo Delgado | https://github.com/aldodelgado/moviefone-theme */\n' "$version"
  printf '/*\n'
  sed -e 's/^/ * /' -e 's/ $//' LICENSE
  printf ' */\n'
  printf "\n:root { --mf-version: '%s'; }\n" "$version"
  for module in src/[0-9][0-9]-*.css; do
    printf '\n/* %s */\n' "${module##*/}"
    case "$module" in
      src/00-*) sed -e "s|@ICON@|$(emit assets/brand/icon.svg)|g" \
                    -e "s|@WORDMARK@|$(emit assets/brand/wordmark.svg)|g" "$module" ;;
      *) cat "$module" ;;
    esac
  done
} > "$tmp"
chmod 644 "$tmp"
mv "$tmp" dist/moviefone.css
