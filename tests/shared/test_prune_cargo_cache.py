"""Tests for Cargo cache pruning, vendor timestamp normalization, and Babyz parallel suite splitting."""
from pathlib import Path
import tempfile
import unittest

from tests.babyz.check_rebuilt import parallel_units
from tools.shared import prune_cargo_cache as tool


class _FakeCase(unittest.TestCase):
    def __init__(self, test_id: str):
        super().__init__("runTest")
        self._id = test_id

    def id(self) -> str:
        return self._id

    def runTest(self) -> None:
        pass


class PruneCargoCacheTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_prepare_vendor_normalizes_nested_timestamps_to_fixed_epoch(self):
        vendor = self.root / "vendor"
        nested = vendor / "glib" / "src"
        nested.mkdir(parents=True)
        source = nested / "lib.rs"
        source.write_text("pub fn ok() {}\n", encoding="utf-8")
        count = tool.prepare_vendor(vendor)
        self.assertEqual(count, 1)
        for path in (vendor, vendor / "glib", nested, source):
            self.assertEqual(int(path.stat().st_mtime), tool.VENDOR_EPOCH, path)

    def test_rustc_key_hashes_compiler_banner_deterministically(self):
        banner = "rustc 1.86.0 (05f9846f8 2025-03-31)\nbinary: rustc\nhost: x86_64-apple-darwin\n"
        key = tool.rustc_key(banner)
        self.assertEqual(len(key), 16)
        self.assertEqual(key, tool.rustc_key(banner))
        self.assertNotEqual(key, tool.rustc_key(banner.replace("1.86.0", "1.87.0")))
        with self.assertRaisesRegex(ValueError, "rustc"):
            tool.rustc_key("invalid output")

    def test_prune_target_keeps_third_party_crates_and_removes_bundles_and_leaf_binaries(self):
        target = self.root / "target"
        kept = [
            target / ".rustc_info.json",
            target / "CACHEDIR.TAG",
            target / "release" / "deps" / "libtokio-11111111.rlib",
            target / "release" / ".fingerprint" / "tokio-11111111" / "invoked.timestamp",
            target / "release" / "build" / "tauri-22222222" / "output",
            target / "aarch64-apple-darwin" / "release" / "deps" / "libtauri-33333333.rlib",
            target / "x86_64-apple-darwin" / "release" / "deps" / "libaxum-44444444.rmeta",
        ]
        removed = [
            target / "release" / "petz-reframed.exe",
            target / "release" / "petz-reframed.pdb",
            target / "release" / "reframed-desktop.d",
            target / "release" / "deps" / "reframed_desktop-aaaaaaaa.exe",
            target / "release" / ".fingerprint" / "reframed-desktop-aaaaaaaa" / "bin-reframed-desktop",
            target / "release" / "build" / "reframed-desktop-bbbbbbbb" / "output",
            target / "release" / "build" / "reframed-desktop" / "9909391ceb03a5a7" / "out" / "reframed_desktop-9909391ceb03a5a7",
            target / "release" / "payload" / "petz" / "index.html",
            target / "release" / "payload" / "petz" / "screensaver" / "503.jxl",
            target / "debug" / "payload" / "petz" / "index.html",
            target / "release" / "incremental" / "reframed_desktop-cccc" / "s-1" / "dep-graph.bin",
            target / "release" / "nsis" / "x64" / "installer.nsi",
            target / "release" / "bundle" / "nsis" / "Petz Reframed_0.1.1_x64-setup.exe",
            target / "universal-apple-darwin" / "release" / "babyz-reframed",
            target / "universal-apple-darwin" / "release" / "babyz-reframed.dSYM" / "Contents" / "Info.plist",
            target / "universal-apple-darwin" / "release" / "bundle" / "dmg" / "Babyz Reframed.dmg",
            target / "universal-apple-darwin" / "release" / "bundle" / "macos" / "Babyz Reframed.app" / "Contents" / "Resources" / "payload" / "babyz" / "index.html",
            target / "aarch64-apple-darwin" / "release" / "oddballz-reframed",
            target / "aarch64-apple-darwin" / "release" / "payload" / "oddballz" / "index.html",
            target / "x86_64-apple-darwin" / "release" / "payload" / "oddballz" / "index.html",
        ]
        for path in (*kept, *removed):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"fixture")

        tool.prune_target(target)

        for path in kept:
            self.assertTrue(path.is_file(), f"Expected dependency artifact to remain: {path}")
        for path in removed:
            self.assertFalse(path.exists(), f"Expected packaged or leaf artifact to be pruned: {path}")

    def test_prune_target_refuses_unpruned_game_payload_or_installer(self):
        target = self.root / "target"
        stray = target / "release" / "custom" / "stray.dmg"
        stray.parent.mkdir(parents=True)
        stray.write_bytes(b"dmg")
        with self.assertRaisesRegex(ValueError, "Refusing to cache packaged game output"):
            tool.prune_target(target)

    def test_prune_target_refuses_unexpected_nested_payload_directory(self):
        target = self.root / "target"
        stray = target / "release" / "custom" / "payload" / "index.html"
        stray.parent.mkdir(parents=True)
        stray.write_bytes(b"html")
        with self.assertRaisesRegex(ValueError, "Refusing to cache packaged game output"):
            tool.prune_target(target)

    def test_babyz_parallel_units_split_live_baby_and_schedule_longest_suites_first(self):
        adoption = unittest.TestSuite([
            _FakeCase("tests.babyz.test_installed_adoption.RebuiltAdoptionTests.test_one"),
            _FakeCase("tests.babyz.test_installed_adoption.RebuiltAdoptionTests.test_two"),
        ])
        live = unittest.TestSuite([
            _FakeCase("tests.babyz.test_installed_live_baby.RebuiltLiveBabyTests.test_every_frame_the_nursery_draws_live_matches_its_prepared_frame"),
            _FakeCase("tests.babyz.test_installed_live_baby.RebuiltLiveBabyTests.test_every_frame_the_kitchen_and_the_house_draw_live_match_their_prepared_frames"),
            _FakeCase("tests.babyz.test_installed_live_baby.RebuiltLiveEntryTests.test_turn_one"),
            _FakeCase("tests.babyz.test_installed_live_baby.RebuiltLiveEntryTests.test_turn_two"),
        ])
        scenes = unittest.TestSuite([
            _FakeCase("tests.babyz.test_installed_room_scenes.RebuiltRoomSceneTests.test_rooms"),
        ])
        full = unittest.TestSuite([adoption, live, scenes])
        units = parallel_units(full)
        self.assertEqual(sum(unit.countTestCases() for unit in units), full.countTestCases())
        self.assertEqual(len(units), 5)
        first_ids = [next(iter(unit)).id() for unit in units[:3]]
        self.assertIn("kitchen_and_the_house", first_ids[0])
        self.assertIn("nursery_draws_live", first_ids[1])
        self.assertIn("test_installed_room_scenes", first_ids[2])
        # Class-fixture modules stay intact in a single unit.
        self.assertIn(adoption, units)


if __name__ == "__main__":
    unittest.main()
