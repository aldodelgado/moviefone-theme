#!/usr/bin/env bash
# Usage: release-verify.sh DIR VERSION [PATH_TO_EXPECTED_CSS]
set -euo pipefail
python3 - "$@" <<'PY'
import hashlib
import re
import stat
import sys
import zipfile
from pathlib import Path

def require(ok, error):
    if not ok:
        sys.exit("Release verification failed: " + error)

require(len(sys.argv) in (3, 4), "expected DIR VERSION [EXPECTED_CSS]")
root, version = Path(sys.argv[1]), sys.argv[2]
part = r"(?:0|[1-9][0-9]*)"
require(re.fullmatch(part + r"\." + part + r"\." + part + r"(?:-rc\." + part + ")?", version), "invalid VERSION")
zipname = f"moviefone-theme-{version}.zip"
names = {"moviefone.css", zipname}
records = {}
for line in (root / "SHA256SUMS").read_text().splitlines():
    match = re.fullmatch(r"([0-9a-f]{64}) [ *]([^/]+)", line)
    require(match and match[2] in names and match[2] not in records, "invalid checksum manifest")
    records[match[2]] = match[1]
require(names == records.keys(), "manifest must name both files")
for name, digest in records.items():
    require(hashlib.sha256((root / name).read_bytes()).hexdigest() == digest, f"SHA256 mismatch for {name}")
css = (root / "moviefone.css").read_bytes()
require(css and version.encode() in css[:256], "missing version in stylesheet header")
if len(sys.argv) == 4:
    require(css == Path(sys.argv[3]).read_bytes(), "CSS differs from the tested build")
with zipfile.ZipFile(root / zipname) as z:
    files = set()
    for member in z.infolist():
        path = member.filename
        require(not path.startswith("/") and "\\" not in path and ".." not in path.split("/") and
                not stat.S_ISLNK(member.external_attr >> 16) and path not in files, "unsafe ZIP entry")
        files.add(path)
    require(z.testzip() is None, "damaged ZIP")
    required = {"moviefone.css", "VERSION", "LICENSE", "README.md", "THIRD_PARTY.md",
                "docs/INSTALL.md", "docs/COMPATIBILITY.md"}
    require(all(path in files and z.getinfo(path).file_size for path in required), "missing or empty required ZIP entry")
    require(any(p.startswith("assets/") and not p.endswith("/") for p in files), "missing artwork")
    require(z.read("moviefone.css") == css, "archive and standalone CSS differ")
    require(z.read("VERSION").decode().strip() == version, "archive version mismatch")
print(f"Verified {version} checksums, ZIP contents and standalone CSS")
PY
