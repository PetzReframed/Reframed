"""Prepare vendored crates for Cargo caching and prune packaged bundles from target/."""
from __future__ import annotations

import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess

VENDOR_EPOCH = 946684800  # 2000-01-01T00:00:00Z keeps unchanged path crates older than cached outputs.
TRANSIENT_DIRS = frozenset({'bundle', 'nsis', 'incremental', 'examples', 'tmp', 'doc'})
PROFILE_DIRS = frozenset({'debug', 'release'})
LEAF_PREFIXES = (
    'reframed-desktop', 'reframed_desktop',
    'petz-reframed', 'petz_reframed',
    'oddballz-reframed', 'oddballz_reframed',
    'babyz-reframed', 'babyz_reframed',
    'libpetz_', 'libreframed_',
)
FORBIDDEN_SUFFIXES = (
    '.dmg', '.deb', '.msi', '.app', '.scr', '.tar.gz', '-setup.exe',
    '.pet', '.dog', '.cat', '.jxl', '.flac',
)


def prepare_vendor(vendor: Path) -> int:
    vendor = Path(vendor)
    if not vendor.is_dir():
        raise ValueError(f'Missing vendored crate directory: {vendor}')
    touched = 0
    directories = [vendor]
    for current, dirnames, filenames in os.walk(vendor, followlinks=False):
        root = Path(current)
        for name in filenames:
            path = root / name
            if path.is_symlink():
                raise ValueError(f'Unexpected symlink in vendored crate directory: {path}')
            os.utime(path, (VENDOR_EPOCH, VENDOR_EPOCH))
            touched += 1
        for name in dirnames:
            subdir = root / name
            if subdir.is_symlink():
                raise ValueError(f'Unexpected symlink in vendored crate directory: {subdir}')
            directories.append(subdir)
    for directory in reversed(directories):
        os.utime(directory, (VENDOR_EPOCH, VENDOR_EPOCH))
    return touched


def rustc_key(version_text: str | None = None) -> str:
    if version_text is None:
        version_text = subprocess.check_output(['rustc', '-vV'], text=True, timeout=30)
    if 'rustc ' not in version_text:
        raise ValueError('Unexpected rustc version output')
    return hashlib.sha256(version_text.encode('utf-8')).hexdigest()[:16]


def _is_leaf_artifact(name: str) -> bool:
    lower = name.lower()
    for prefix in LEAF_PREFIXES:
        if lower == prefix or lower.startswith((prefix + '-', prefix + '.', prefix + '_')):
            return True
    return False


def _is_staged_payload(target: Path, parent: Path, name: str) -> bool:
    if name != 'payload':
        return False
    # tauri-build copies bundle.resources beside the compiled binary under
    # <target>/<profile>/payload or <target>/<triple>/<profile>/payload.
    parts = parent.relative_to(target).parts
    if len(parts) == 1:
        return parts[0] in PROFILE_DIRS
    return len(parts) == 2 and parts[1] in PROFILE_DIRS and '-' in parts[0]


def prune_target(target: Path) -> None:
    target = Path(target)
    if not target.exists():
        return
    if target.is_symlink() or not target.is_dir():
        raise ValueError(f'Expected Cargo target directory: {target}')
    for current, dirnames, filenames in os.walk(target, topdown=True, followlinks=False):
        root = Path(current)
        keep_dirs = []
        for name in dirnames:
            subdir = root / name
            if (
                name in TRANSIENT_DIRS
                or _is_staged_payload(target, root, name)
                or _is_leaf_artifact(name)
                or name.lower().endswith('.dsym')
            ):
                if subdir.is_symlink():
                    subdir.unlink()
                else:
                    shutil.rmtree(subdir)
            else:
                keep_dirs.append(name)
        dirnames[:] = keep_dirs
        for name in filenames:
            if _is_leaf_artifact(name):
                (root / name).unlink()

    for current, dirnames, filenames in os.walk(target, followlinks=False):
        root = Path(current)
        for name in (*dirnames, *filenames):
            lower = name.lower()
            if lower == 'payload' or lower.endswith(FORBIDDEN_SUFFIXES):
                raise ValueError(f'Refusing to cache packaged game output in target: {root / name}')


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepare-vendor', type=Path, help='Normalize file timestamps in a vendored crate tree')
    parser.add_argument('--rustc-key', action='store_true', help='Print rustc=<hash> for GitHub Actions cache keys')
    parser.add_argument('--prune-target', type=Path, help='Remove game bundles and leaf binaries from Cargo target/')
    args = parser.parse_args(argv)
    if not (args.prepare_vendor or args.rustc_key or args.prune_target):
        parser.error('Specify at least one action')
    if args.prepare_vendor:
        prepare_vendor(args.prepare_vendor)
    if args.rustc_key:
        print(f'rustc={rustc_key()}')
    if args.prune_target:
        prune_target(args.prune_target)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
