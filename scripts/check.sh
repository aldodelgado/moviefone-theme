#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
t=$(mktemp)
trap 'rm -f "$t"' EXIT
cp dist/moviefone.css "$t"
./scripts/build.sh
cmp "$t" dist/moviefone.css
python3 tests/static.py
