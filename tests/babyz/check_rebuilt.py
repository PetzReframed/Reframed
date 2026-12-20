"""Run the Babyz resource comparisons on the files produced by the house build."""

import argparse
import os
from pathlib import Path
import unittest


def check(source: Path):
    # These modules read the asset directory at import time. The other cases in the same
    # modules compare instructions in the original executable or a specific played room.
    os.environ["BABYZ_GAME_DIR"] = str(source.resolve(strict=True))
    from tests.babyz.test_installed_adoption import RebuiltAdoptionTests
    from tests.babyz.test_installed_clothing import RebuiltClothingTests
    from tests.babyz.test_installed_doll_drawing import InstalledDollDrawingTests
    from tests.babyz.test_installed_kitchen import RebuiltKitchenTests

    suite = unittest.TestSuite()
    for group in (RebuiltAdoptionTests, RebuiltClothingTests, InstalledDollDrawingTests, RebuiltKitchenTests):
        tests = unittest.defaultTestLoader.loadTestsFromTestCase(group)
        if not tests.countTestCases():
            raise SystemExit(f"No tests in {group.__name__}")
        suite.addTests(tests)
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if result.skipped or not result.wasSuccessful():
        raise SystemExit("Every rebuilt Babyz comparison must run and pass.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="The source directory produced by tools.babyz.assets build")
    check(parser.parse_args().source)
