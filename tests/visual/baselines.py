"""Expand only hash-approved reference images for one visual verification run."""

import hashlib
import json
from pathlib import Path
import re
import shutil
import stat
import struct
import tempfile
import zipfile


ENGINE = re.compile(r"(?:chromium|firefox|webkit)-[0-9]+(?:\.[0-9]+){1,3}")
PROFILES = {"portrait", "landscape", "tablet", "tv", "legacy", "legacy-mobile", "reflow", "desktop"}
VIEWS = {name + ".png" for name in (
    "login home movies filter-dialog list grid empty tv-shows long-title search empty-search "
    "preferences guide notification recovery player movie series season episode collection "
    "movie-content series-content season-content episode-content collection-content"
).split()}
MIB = 1024 * 1024
MAX_IMAGE = 12 * MIB
MAX_TOTAL = 512 * MIB


def approvals(pairs):
    hashes = dict(pairs)
    if len(hashes) != len(pairs):
        raise ValueError("duplicate baseline approval")
    if any(not isinstance(h, str) or not re.fullmatch("[0-9a-f]{64}", h) for h in hashes.values()):
        raise ValueError("invalid baseline SHA-256")
    return hashes


def expand(source, out):
    if source.is_symlink() or (source.exists() and not source.is_dir()):
        raise ValueError("invalid baseline directory")
    if not source.exists():
        return  # review.cjs still fails every missing view.
    manifest = source / "approved.json"
    pending = {}
    if manifest.is_symlink():
        raise ValueError("linked approval file")
    if manifest.exists():
        if not manifest.is_file() or manifest.stat().st_size > MIB:
            raise ValueError("invalid approval file")
        pending = json.loads(manifest.read_text(encoding="utf-8"), object_pairs_hook=approvals)
        if not isinstance(pending, dict):
            raise ValueError("expected a baseline approval map")

    remaining = MAX_TOTAL
    for path in source.rglob("*"):
        if path == manifest:
            continue
        parts = path.relative_to(source).parts
        if (path.is_symlink() or not ENGINE.fullmatch(parts[0]) or
                (len(parts) > 1 and parts[1] not in PROFILES)):
            raise ValueError(f"unexpected baseline path: {path}")
        if len(parts) < 3 and path.is_dir():
            continue
        if (len(parts) != 3 or path.name not in {"dark.zip", "theme.zip"} or
                not path.is_file() or path.stat().st_size > 32 * MIB):
            raise ValueError(f"unexpected baseline archive: {path}")
        folder = Path(*parts).with_suffix("")
        (out / folder).mkdir(parents=True)
        with zipfile.ZipFile(path) as archive:
            if not 1 <= len(archive.infolist()) <= len(VIEWS):
                raise ValueError(f"invalid archive size: {path}")
            for entry in archive.infolist():
                if (entry.orig_filename not in VIEWS or entry.external_attr & 0x10 or
                        stat.S_IFMT(entry.external_attr >> 16) not in (0, stat.S_IFREG) or
                        entry.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED) or
                        entry.file_size > min(remaining, MAX_IMAGE)):
                    raise ValueError(f"invalid baseline member in {path}")
                key = (folder / entry.filename).as_posix()
                expected = pending.pop(key, None)
                if not expected:
                    raise ValueError(f"unapproved or duplicate baseline: {key}")
                with archive.open(entry) as stream:
                    data = stream.read(MAX_IMAGE + 1)
                if len(data) != entry.file_size or hashlib.sha256(data).hexdigest() != expected:
                    raise ValueError(f"baseline hash mismatch: {key}")
                # Bound image dimensions before the full pngjs decode in review.cjs.
                if (len(data) < 57 or not data.startswith(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR") or
                        not data.endswith(b"\0\0\0\0IEND\xae\x42\x60\x82") or
                        not all(0 < n <= 2048 for n in struct.unpack(">II", data[16:24]))):
                    raise ValueError(f"invalid baseline PNG: {key}")
                remaining -= len(data)
                (out / key).write_bytes(data)
    if pending:
        raise ValueError(f"approved baseline missing: {min(pending)}")


def prepare(source, results):
    if results.is_symlink():
        raise ValueError("linked test-results directory")
    results.mkdir(parents=True, exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix="baselines-", dir=results))
    try:
        expand(source, out)
        return out
    except BaseException:
        shutil.rmtree(out)
        raise


if __name__ == "__main__":
    here = Path(__file__).resolve().parent
    print(prepare(here / "baselines", here.parents[1] / "test-results"))
