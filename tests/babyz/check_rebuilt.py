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


def _iter_cases(group):
    for item in group:
        if isinstance(item, unittest.TestSuite):
            yield from _iter_cases(item)
        else:
            yield item


def _unit_priority(unit):
    cases = list(_iter_cases(unit))
    ids = [case.id() for case in cases]
    # Run the multi-minute frame and room suites first so they never straggle on one worker at the end.
    if any("test_every_frame_the_kitchen_and_the_house_draw_live" in name for name in ids):
        return (0, "")
    if any("test_every_frame_the_nursery_draws_live" in name for name in ids):
        return (1, "")
    if any(".test_installed_room_scenes." in name for name in ids):
        return (2, "")
    if any(".test_installed_travel." in name for name in ids):
        return (3, "")
    if any(".test_installed_eyelids." in name for name in ids):
        return (4, "")
    if any(".RebuiltLiveEntryTests." in name for name in ids):
        return (5, "")
    if any(".test_installed_nursery_props." in name for name in ids):
        return (6, "")
    if any(".test_installed_toys." in name for name in ids):
        return (7, "")
    return (8, ids[0] if ids else "")


def parallel_units(suite):
    """Keep class-fixture modules together while splitting stateless multi-minute live-frame cases."""
    units = []
    for group in suite:
        cases = list(_iter_cases(group))
        if not cases:
            continue
        if any(".test_installed_live_baby." in case.id() for case in cases):
            entry_cases = []
            for case in cases:
                if ".RebuiltLiveBabyTests." in case.id():
                    units.append(unittest.TestSuite([case]))
                else:
                    entry_cases.append(case)
            if entry_cases:
                units.append(unittest.TestSuite(entry_cases))
        else:
            units.append(group)
    return sorted(units, key=_unit_priority)


def check(source: Path, *, parallel=False):
    # Test modules read the asset directory at import time.
    os.environ["BABYZ_GAME_DIR"] = str(source.resolve(strict=True))
    suite = rebuilt_suite()
    expected = suite.countTestCases()
    if parallel:
        # Keep class fixtures in one process while splitting the stateless live-frame comparisons
        # and starting the longest suites first across up to three workers.
        total, passed = 0, True
        workers = max(1, min(3, os.cpu_count() or 2))
        with ProcessPoolExecutor(max_workers=workers) as pool:
            jobs = [pool.submit(run_module, unit) for unit in parallel_units(suite)]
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
