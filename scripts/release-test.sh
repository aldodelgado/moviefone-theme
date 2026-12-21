#!/usr/bin/env bash
# Exercise positive and negative archive cases locally without any GitHub calls.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 - "$tmp" <<'PY'
import hashlib
from pathlib import Path
import subprocess
import sys
import zipfile
d = Path(sys.argv[1])
css = b"/* Moviefone 0.1.0 */\n:root{--mf-version:'0.1.0'}\n"
standalone = d / "moviefone.css"
archive = d / "moviefone-theme-0.1.0.zip"
manifest = d / "SHA256SUMS"
def sample(contents, extra=None):
    standalone.write_bytes(css)
    with zipfile.ZipFile(archive, "w") as z:
        z.writestr("VERSION", "0.1.0\n")
        z.writestr("moviefone.css", contents)
        for path in ["README.md", "LICENSE", "THIRD_PARTY.md", "docs/COMPATIBILITY.md", "docs/INSTALL.md", "assets/brand/icon.svg"]:
            z.writestr(path, "test only")
        if extra:
            z.writestr(extra, "invalid")
    manifest.write_text("".join(f"{hashlib.sha256(file.read_bytes()).hexdigest()}  {file.name}\n"
                                for file in [standalone, archive]))
def check(msg, valid=False):
    result = subprocess.run(["./scripts/release-verify.sh", str(d), "0.1.0"], capture_output=True)
    if (result.returncode == 0) != valid:
        sys.exit("Unexpected verification result: " + msg)
sample(css)
check("intact package", True)
standalone.write_bytes(css + b"bad")
check("corrupt CSS")
sample(css + b"bad")
check("different archived CSS despite updated SHA256")
sample(css, "../unexpected")
check("unsafe pathname")
sample(css)
manifest.write_text(manifest.read_text().splitlines()[0] + "\n")
check("incomplete checksum list")
print("All five offline release verifier checks passed")
PY
