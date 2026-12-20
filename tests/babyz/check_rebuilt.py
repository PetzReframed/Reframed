"""Run the Babyz resource comparisons on the files produced by the house build."""

import argparse
import os
from pathlib import Path
import unittest


def check(source: Path):
    # These modules read the asset directory at import time. Select the resource cases separately
    # from executable checks, saved rooms and the full sweeps of every room animation.
    os.environ["BABYZ_GAME_DIR"] = str(source.resolve(strict=True))
    from tests.babyz.test_installed_adoption import RebuiltAdoptionTests
    from tests.babyz.test_installed_baby_drawing import InstalledBabyDrawingTests
    from tests.babyz.test_installed_blocks import RebuiltBlockTests
    from tests.babyz.test_installed_clothing import RebuiltClothingTests
    from tests.babyz.test_installed_doll_drawing import InstalledDollDrawingTests
    from tests.babyz.test_installed_kitchen import RebuiltKitchenTests
    from tests.babyz.test_installed_live_baby import RebuiltLiveEntryTests
    from tests.babyz.test_installed_nursery_props import RebuiltNurseryPropTests
    from tests.babyz.test_installed_spoon import RebuiltSpoonTests

    suite = unittest.TestSuite()
    for group in (RebuiltAdoptionTests, InstalledBabyDrawingTests, RebuiltBlockTests, RebuiltClothingTests,
                  InstalledDollDrawingTests, RebuiltKitchenTests, RebuiltLiveEntryTests, RebuiltNurseryPropTests,
                  RebuiltSpoonTests):
        tests = unittest.defaultTestLoader.loadTestsFromTestCase(group)
        if not tests.countTestCases():
            raise SystemExit(f"No tests in {group.__name__}")
        suite.addTests(tests)
    expected = suite.countTestCases()
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if result.testsRun != expected or result.skipped or not result.wasSuccessful():
        raise SystemExit("Every rebuilt Babyz comparison must run and pass.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="The source directory produced by tools.babyz.assets build")
    check(parser.parse_args().source)
