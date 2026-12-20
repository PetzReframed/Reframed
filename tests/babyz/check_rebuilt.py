"""Run the Babyz resource comparisons on the files produced by the house build."""

import argparse
from concurrent.futures import ProcessPoolExecutor, as_completed
from io import StringIO
import os
from pathlib import Path
import unittest


def rebuilt_suite():
    """Discover resource tests separately from executable comparisons and saved rooms."""
    folder = Path(__file__).resolve().parent
    loader = unittest.TestLoader()
    loader.testNamePatterns = ["*.Rebuilt*Tests.test_*"]
    suite = loader.discover(str(folder), pattern="test_installed_*.py", top_level_dir=str(folder.parents[1]))
    if loader.errors:
        raise SystemExit("\n".join(loader.errors))
    if not suite.countTestCases():
        raise SystemExit("No rebuilt Babyz comparisons were found.")
    return suite


def run_module(suite):
    # Keep diagnostics for one module together even if another worker finishes first.
    output = StringIO()
    result = unittest.TextTestRunner(stream=output, verbosity=2).run(suite)
    return result.testsRun, result.wasSuccessful() and not result.skipped, output.getvalue()


def check(source: Path, *, parallel=False):
    # Test modules read the asset directory at import time.
    os.environ["BABYZ_GAME_DIR"] = str(source.resolve(strict=True))
    suite = rebuilt_suite()
    expected = suite.countTestCases()
    if parallel:
        # Each module keeps its class fixtures and caches in one process. The hosted runners have
        # room for two concurrent renders while the long frame comparisons run.
        total, passed = 0, True
        with ProcessPoolExecutor(max_workers=2) as pool:
            jobs = [pool.submit(run_module, group) for group in suite if group.countTestCases()]
            for job in as_completed(jobs):
                count, ok, report = job.result()
                print(report, flush=True)
                total += count
                passed &= ok
        print(f"Ran {total} of {expected} rebuilt Babyz comparisons.")
    else:
        result = unittest.TextTestRunner(verbosity=2).run(suite)
        total, passed = result.testsRun, result.wasSuccessful() and not result.skipped
    if total != expected or not passed:
        raise SystemExit("Every rebuilt Babyz comparison must run and pass.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="The source directory produced by tools.babyz.assets build")
    parser.add_argument("--parallel", action="store_true", help="Run independent modules in two worker processes")
    args = parser.parse_args()
    check(args.source, parallel=args.parallel)
