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
    from tests.babyz.test_installed_block_bucket import InstalledBlockBucketTests
    from tests.babyz.test_installed_blocks import RebuiltBlockTests
    from tests.babyz.test_installed_bubble_machine import InstalledBubbleMachineTests
    from tests.babyz.test_installed_clothing import RebuiltClothingTests
    from tests.babyz.test_installed_doll_drawing import InstalledDollDrawingTests
    from tests.babyz.test_installed_feeding import RebuiltFeedingTests
    from tests.babyz.test_installed_kitchen import RebuiltKitchenTests
    from tests.babyz.test_installed_live_baby import RebuiltLiveEntryTests
    from tests.babyz.test_installed_nursery_props import RebuiltNurseryPropTests
    from tests.babyz.test_installed_sound_bank_format import InstalledSoundBankFlacTests
    from tests.babyz.test_installed_spoon import RebuiltSpoonTests
    from tests.babyz.test_installed_toy_car import InstalledToyCarTests

    suite = unittest.TestSuite()
    for group in (RebuiltAdoptionTests, InstalledBabyDrawingTests, RebuiltBlockTests, RebuiltClothingTests,
                  InstalledDollDrawingTests, RebuiltFeedingTests, RebuiltKitchenTests, RebuiltLiveEntryTests,
                  RebuiltNurseryPropTests, RebuiltSpoonTests):
        tests = unittest.defaultTestLoader.loadTestsFromTestCase(group)
        if not tests.countTestCases():
            raise SystemExit(f"No tests in {group.__name__}")
        suite.addTests(tests)
    # These classes also have tests that need Babyz.exe or a separate reference encoder.
    suite.addTests((
        InstalledSoundBankFlacTests("test_the_game_codec_preserves_the_crib_recordings_in_slot_order"),
        InstalledBlockBucketTests("test_block_bucket_and_block_catalogues_filmstrip_and_sounds"),
        InstalledBubbleMachineTests("test_bubble_machine_catalogue_filmstrips_and_sounds"),
        InstalledToyCarTests("test_red_toy_car_catalogue_filmstrip_sounds_and_banner"),
    ))
    expected = suite.countTestCases()
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if result.testsRun != expected or result.skipped or not result.wasSuccessful():
        raise SystemExit("Every rebuilt Babyz comparison must run and pass.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="The source directory produced by tools.babyz.assets build")
    check(parser.parse_args().source)
