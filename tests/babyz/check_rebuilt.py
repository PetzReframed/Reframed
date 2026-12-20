"""Run the Babyz resource comparisons on the files produced by the house build."""

import argparse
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


def check(source: Path):
    # Test modules read the asset directory at import time.
    os.environ["BABYZ_GAME_DIR"] = str(source.resolve(strict=True))
    suite = rebuilt_suite()
    expected = suite.countTestCases()
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if result.testsRun != expected or result.skipped or not result.wasSuccessful():
        raise SystemExit("Every rebuilt Babyz comparison must run and pass.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="The source directory produced by tools.babyz.assets build")
    check(parser.parse_args().source)
