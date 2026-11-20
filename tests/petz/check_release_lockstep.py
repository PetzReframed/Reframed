"""Lockstep gate for the release build (tools/shared/build_release.py).

Builds the release copy of web/ into a temporary directory and runs
tests/shared/check-release-lockstep.mjs, which plays the checked source and the
release build side by side and compares them after every update. With
--mutations, each deliberately wrong transform of tools.shared.build_release.MUTATIONS
is built and run too; the gate must report every one of them.

    python -m tests.petz.check_release_lockstep [--updates 300] [--mutations] [--release DIR]
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.shared.build_release import MUTATIONS, build, release_passes  # noqa: E402

NODE = os.environ.get("PETZ_NODE", r"C:\Users\Dvir.FITOUSSI\AppData\Roaming\Elgato\StreamDeck\NodeJS\20.20.2\node.exe")


def run(release: Path, updates: int) -> tuple[bool, str]:
    env = {**os.environ, "PETZ_RELEASE_WEB": str(release), "PETZ_LOCKSTEP_UPDATES": str(updates)}
    env.setdefault("PETZ_GAME_DIR", r"D:\Others\Petz 5")
    result = subprocess.run([NODE, "--max-old-space-size=8192", "--test", "--test-name-pattern=lockstep",
                             str(ROOT / "tests" / "shared" / "check-release-lockstep.mjs")],
                            cwd=ROOT, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
    output = result.stdout + result.stderr
    passed = result.returncode == 0 and "# pass 1" in output
    line = next((m.group(0) for m in re.finditer(r"LOCKSTEP .*", output)), None)
    error = next((m.group(1) for m in re.finditer(r"error: '(.*)'", output)), None)
    return passed, line or error or output[-2000:]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--updates", type=int, default=300)
    parser.add_argument("--mutations", action="store_true", help="also check that every mutation is reported")
    parser.add_argument("--mutation-updates", type=int, default=60)
    parser.add_argument("--release", type=Path, help="compare this release directory instead of building one")
    args = parser.parse_args()
    failures = 0
    with tempfile.TemporaryDirectory(prefix="petz-release-") as directory:
        release = args.release or Path(directory) / "web-release"
        if args.release is None:
            build(out=release)
        passed, detail = run(release, args.updates)
        print(("PASS" if passed else "FAIL") + f" release build, {args.updates} updates: {detail}", flush=True)
        failures += not passed
        if args.mutations:
            for name, transform in MUTATIONS.items():
                mutant = Path(directory) / f"mutant-{name}"
                build(out=mutant, passes=[*release_passes, ("mutation:" + name, transform)])
                passed, detail = run(mutant, args.mutation_updates)
                print(("PASS" if not passed else "FAIL") + f" mutation {name} {'reported' if not passed else 'NOT reported'}: {detail}", flush=True)
                failures += passed
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
