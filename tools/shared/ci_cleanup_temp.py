"""Safely remove a CI run's temporary directory inside RUNNER_TEMP."""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import shutil
import sys


def cleanup_temp_dir(value: str | None, parent_value: str | None, prefix: str) -> bool:
    """Remove `value` only if it is a non-symlink child of `parent_value` matching `prefix`."""
    if not value:
        return False
    if not prefix or "/" in prefix or "\\" in prefix or prefix in (".", ".."):
        raise ValueError(f"Invalid temporary directory prefix: {prefix!r}")
    if not parent_value:
        raise ValueError("Parent temporary directory is not set")
    work = Path(value)
    parent = Path(parent_value).resolve()
    if work.is_symlink() or work.resolve().parent != parent or not work.name.startswith(prefix):
        raise ValueError("Refusing cleanup outside this run temporary directory")
    if not work.exists():
        return False
    shutil.rmtree(work)
    return True


def main(argv: list[str] | None = None, env: dict[str, str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env", required=True, help="Environment variable naming the directory to remove")
    parser.add_argument("--prefix", required=True, help="Required directory basename prefix")
    parser.add_argument("--parent-env", default="RUNNER_TEMP", help="Environment variable naming the allowed parent directory")
    args = parser.parse_args(argv)
    mapping = os.environ if env is None else env
    try:
        cleanup_temp_dir(mapping.get(args.env), mapping.get(args.parent_env), args.prefix)
    except ValueError as error:
        print(str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
