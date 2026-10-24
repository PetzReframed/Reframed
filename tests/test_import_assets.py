import builtins
import io
import json
import os
from pathlib import Path
import shutil
import unittest
from unittest.mock import patch
from uuid import uuid4

from petz.assets import AssetError, AssetStore, animation_directory, animation_frames
from petz.audio import SoundLibrary
from petz.cursor import CURSOR_BUNDLE_FILE
from petz.import_assets import bundle_path, import_assets, import_cursor_assets, import_palette_assets, load_project_assets
from petz.native_palette_resources import PALETTE_BUNDLE_FILE
from petz.import_assets import import_state_name_assets, import_shell_media_assets
from petz.native_state_name_resources import STATE_NAME_BUNDLE_FILE
from petz.native_shell_media_resources import SHELL_MEDIA_BUNDLE_FILE
from petz.native_application_icon_resources import APPLICATION_ICON_BUNDLE_FILE
from petz.import_assets import import_application_icon_assets
from petz.native_application_splash_resources import APPLICATION_SPLASH_BUNDLE_FILE
from petz.import_assets import import_application_splash_assets
from petz.native_application_ui_resources import APPLICATION_UI_BUNDLE_FILE
from petz.import_assets import import_application_ui_assets
from petz.scp import ScriptLibrary, command_table
from test_scp import descriptors


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.base = Path(__file__).resolve().parents[1] / f".test-import-assets-{uuid4().hex}"
        self.base.mkdir()
        self.addCleanup(shutil.rmtree, self.base)
        self.game = self.base / "original"
        self.root = self.base / "project" / "assets"
        for key in ("Catz/Test.cat", "Area/Test.env"):
            path = self.game / "Resource" / key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"resource fixture")
        (self.game / "Petz 5.exe").write_bytes(descriptors())
        remap = patch("petz.import_assets.extract_remap", return_value=bytes(range(10)) * 20)
        remap.start()
        self.addCleanup(remap.stop)
        textures = patch("petz.import_assets.export_textures", return_value=(0, []))
        textures.start()
        self.addCleanup(textures.stop)
        cursors = patch("petz.import_assets.extract_cursor_resources", return_value=b"cursor fixture")
        cursors.start()
        self.addCleanup(cursors.stop)
        cursor_decoder = patch("petz.import_assets.decode_cursor_resources", return_value={})
        cursor_decoder.start()
        self.addCleanup(cursor_decoder.stop)
        palettes = patch("petz.import_assets.extract_palette_resources", return_value=b"palette fixture")
        palettes.start()
        self.addCleanup(palettes.stop)
        palette_decoder = patch("petz.import_assets.decode_palette_resources", return_value=(b"", b""))
        palette_decoder.start()
        self.addCleanup(palette_decoder.stop)
        state_names = patch("petz.import_assets.extract_state_name_resources", return_value=b"state name fixture")
        state_names.start()
        self.addCleanup(state_names.stop)
        state_name_decoder = patch("petz.import_assets.decode_state_name_resources", return_value=(b"", b""))
        state_name_decoder.start()
        self.addCleanup(state_name_decoder.stop)
        shell_media = patch("petz.import_assets.extract_shell_media_resources", return_value=b"shell media fixture")
        shell_media.start()
        self.addCleanup(shell_media.stop)
        shell_media_decoder = patch("petz.import_assets.decode_shell_media_resources", return_value=(b"", b"", b""))
        shell_media_decoder.start()
        self.addCleanup(shell_media_decoder.stop)
        application_icon = patch("petz.import_assets.extract_application_icon_resources", return_value=b"application icon fixture")
        application_icon.start()
        self.addCleanup(application_icon.stop)
        application_icon_decoder = patch("petz.import_assets.decode_application_icon_resources", return_value=(b"", b"", b""))
        application_icon_decoder.start()
        self.addCleanup(application_icon_decoder.stop)

        application_ui = patch("petz.import_assets.extract_application_ui_resources", return_value=b"application UI fixture")
        application_ui.start()
        self.addCleanup(application_ui.stop)
        application_ui_decoder = patch("petz.import_assets.decode_application_ui_resources", return_value=(b"", b"", b""))
        application_ui_decoder.start()
        self.addCleanup(application_ui_decoder.stop)
        application_splash = patch("petz.import_assets.extract_application_splash_resources", return_value=b"application splash fixture")
        application_splash.start()
        self.addCleanup(application_splash.stop)
        application_splash_decoder = patch("petz.import_assets.decode_application_splash_resources", return_value=(b"", b"", b""))
        application_splash_decoder.start()
        self.addCleanup(application_splash_decoder.stop)

    def run_import(self):
        with patch("petz.import_assets.export_audio", return_value=0) as audio:
            result = import_assets(self.game, self.root)
        self.assertEqual(audio.call_args.args[0].root, self.root / "source")
        return result

    def test_roundtrip_without_executable_or_original_folder(self):
        original_specs = command_table((self.game / "Petz 5.exe").read_bytes())
        result = self.run_import()
        self.game.rename(self.base / "unavailable")
        store = load_project_assets(self.root)
        self.assertEqual(ScriptLibrary(store).specs(), original_specs)
        self.assertEqual(len(store.breeds), 1)
        self.assertEqual(len(store.scenes), 1)
        self.assertEqual(len(result["files"]), 11)
        self.assertEqual((store.root / CURSOR_BUNDLE_FILE).read_bytes(), b"cursor fixture")
        self.assertEqual((store.root / PALETTE_BUNDLE_FILE).read_bytes(), b"palette fixture")
        self.assertEqual((store.root / STATE_NAME_BUNDLE_FILE).read_bytes(), b"state name fixture")
        self.assertEqual((store.root / SHELL_MEDIA_BUNDLE_FILE).read_bytes(), b"shell media fixture")
        self.assertEqual((store.root / APPLICATION_ICON_BUNDLE_FILE).read_bytes(), b"application icon fixture")
        self.assertFalse((store.root / "Petz 5.exe").exists())
        commands = store.command_file.read_bytes()
        self.assertNotIn(b"synthetic executable padding", commands)

    def test_shell_media_upgrade_preserves_other_payloads_and_manifest_fields(self):
        original = self.run_import()
        path = self.root / "source" / "manifest.json"
        del original["files"][SHELL_MEDIA_BUNDLE_FILE]
        path.write_text(json.dumps(original), encoding="utf-8")
        (path.parent / SHELL_MEDIA_BUNDLE_FILE).unlink()
        before = {key: (path.parent / key).read_bytes() for key in original["files"]}
        with patch("petz.import_assets.export_audio", side_effect=AssertionError("No audio conversion")), \
             patch("petz.import_assets.export_textures", side_effect=AssertionError("No texture conversion")):
            updated = import_shell_media_assets(self.game, self.root)
        self.assertEqual({**updated, "files": {key: value for key, value in updated["files"].items()
                                              if key != SHELL_MEDIA_BUNDLE_FILE}}, original)
        self.assertEqual({key: (path.parent / key).read_bytes() for key in before}, before)
        self.assertEqual((path.parent / SHELL_MEDIA_BUNDLE_FILE).read_bytes(), b"shell media fixture")
        self.assertFalse((self.root / ".importing").exists())

    def test_imported_shell_media_missing_or_tampered_payload_is_rejected(self):
        self.run_import()
        media = self.root / "source" / SHELL_MEDIA_BUNDLE_FILE
        media.write_bytes(b"modified")
        with self.assertRaisesRegex(AssetError, "checksum mismatch.*shell-media"):
            load_project_assets(self.root)
        media.unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset.*shell-media"):
            load_project_assets(self.root)

    def test_application_icon_upgrade_preserves_other_payloads_and_manifest_fields(self):
        original = self.run_import()
        path = self.root / "source" / "manifest.json"
        del original["files"][APPLICATION_ICON_BUNDLE_FILE]
        path.write_text(json.dumps(original), encoding="utf-8")
        (path.parent / APPLICATION_ICON_BUNDLE_FILE).unlink()
        before = {key: ((path.parent / key).read_bytes(), (path.parent / key).stat().st_mtime_ns)
                  for key in original["files"]}
        with patch("petz.import_assets.export_audio", side_effect=AssertionError("No audio conversion")), \
             patch("petz.import_assets.export_textures", side_effect=AssertionError("No texture conversion")):
            updated = import_application_icon_assets(self.game, self.root)
        self.assertEqual({**updated, "files": {key: value for key, value in updated["files"].items()
                                              if key != APPLICATION_ICON_BUNDLE_FILE}}, original)
        self.assertEqual({key: ((path.parent / key).read_bytes(), (path.parent / key).stat().st_mtime_ns)
                          for key in before}, before)
        self.assertEqual((path.parent / APPLICATION_ICON_BUNDLE_FILE).read_bytes(), b"application icon fixture")
        self.assertFalse((self.root / ".importing").exists())

    def test_imported_application_icon_missing_or_tampered_payload_is_rejected(self):
        self.run_import()
        icon = self.root / "source" / APPLICATION_ICON_BUNDLE_FILE
        icon.write_bytes(b"modified")
        with self.assertRaisesRegex(AssetError, "checksum mismatch.*application-icon"):
            load_project_assets(self.root)
        icon.unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset.*application-icon"):
            load_project_assets(self.root)

    def test_application_ui_upgrade_preserves_other_payloads_and_manifest_fields(self):
        original = self.run_import()
        path = self.root / "source" / "manifest.json"
        del original["files"][APPLICATION_UI_BUNDLE_FILE]
        path.write_text(json.dumps(original), encoding="utf-8")
        (path.parent / APPLICATION_UI_BUNDLE_FILE).unlink()
        before = {key: ((path.parent / key).read_bytes(), (path.parent / key).stat().st_mtime_ns)
                  for key in original["files"]}
        with patch("petz.import_assets.export_audio", side_effect=AssertionError("No audio conversion")), \
             patch("petz.import_assets.export_textures", side_effect=AssertionError("No texture conversion")):
            updated = import_application_ui_assets(self.game, self.root)
        self.assertEqual({**updated, "files": {key: value for key, value in updated["files"].items()
                                              if key != APPLICATION_UI_BUNDLE_FILE}}, original)
        self.assertEqual({key: ((path.parent / key).read_bytes(), (path.parent / key).stat().st_mtime_ns)
                          for key in before}, before)
        self.assertEqual((path.parent / APPLICATION_UI_BUNDLE_FILE).read_bytes(), b"application UI fixture")
        self.assertFalse((self.root / ".importing").exists())

    def test_imported_application_ui_missing_or_tampered_payload_is_rejected(self):
        self.run_import()
        icon = self.root / "source" / APPLICATION_UI_BUNDLE_FILE
        icon.write_bytes(b"modified")
        with self.assertRaisesRegex(AssetError, "checksum mismatch.*application-ui"):
            load_project_assets(self.root)
        icon.unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset.*application-ui"):
            load_project_assets(self.root)

    def test_application_splash_upgrade_preserves_other_payloads_and_manifest_fields(self):
        original = self.run_import()
        path = self.root / "source" / "manifest.json"
        del original["files"][APPLICATION_SPLASH_BUNDLE_FILE]
        path.write_text(json.dumps(original), encoding="utf-8")
        (path.parent / APPLICATION_SPLASH_BUNDLE_FILE).unlink()
        before = {key: ((path.parent / key).read_bytes(), (path.parent / key).stat().st_mtime_ns)
                  for key in original["files"]}
        with patch("petz.import_assets.export_audio", side_effect=AssertionError("No audio conversion")), \
             patch("petz.import_assets.export_textures", side_effect=AssertionError("No texture conversion")):
            updated = import_application_splash_assets(self.game, self.root)
        self.assertEqual({**updated, "files": {key: value for key, value in updated["files"].items()
                                              if key != APPLICATION_SPLASH_BUNDLE_FILE}}, original)
        self.assertEqual({key: ((path.parent / key).read_bytes(), (path.parent / key).stat().st_mtime_ns)
                          for key in before}, before)
        self.assertEqual((path.parent / APPLICATION_SPLASH_BUNDLE_FILE).read_bytes(), b"application splash fixture")
        self.assertFalse((self.root / ".importing").exists())

    def test_imported_application_splash_missing_or_tampered_payload_is_rejected(self):
        self.run_import()
        icon = self.root / "source" / APPLICATION_SPLASH_BUNDLE_FILE
        icon.write_bytes(b"modified")
        with self.assertRaisesRegex(AssetError, "checksum mismatch.*application-splash"):
            load_project_assets(self.root)
        icon.unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset.*application-splash"):
            load_project_assets(self.root)

    def test_relocation(self):
        self.run_import()
        moved = self.base / "moved"
        self.root.rename(moved)
        store = load_project_assets(moved)
        self.assertEqual(store.command_file.parent, moved / "source")
        self.assertEqual(ScriptLibrary(store).specs(), command_table(descriptors()))

    def test_reimport_preserves_matching_files_and_repairs_corruption(self):
        self.run_import()
        path = self.root / "source" / "Resource" / "Catz" / "Test.cat"
        stamp = path.stat().st_mtime_ns
        self.run_import()
        self.assertEqual(path.stat().st_mtime_ns, stamp)
        path.write_bytes(b"corrupt")
        with self.assertRaisesRegex(AssetError, "checksum"):
            load_project_assets(self.root)
        self.run_import()
        self.assertEqual(path.read_bytes(), b"resource fixture")

    def test_missing_payload_fails_without_fallback(self):
        self.run_import()
        (self.root / "source" / "Resource" / "Catz" / "Test.cat").unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset"):
            load_project_assets(self.root)

    def test_extra_resource_fails_without_deletion(self):
        self.run_import()
        extra = self.root / "source" / "Resource" / "extra.bin"
        extra.write_bytes(b"keep")
        with self.assertRaisesRegex(AssetError, "inventory"):
            load_project_assets(self.root)
        with self.assertRaisesRegex(AssetError, "absent from this source"):
            self.run_import()
        self.assertEqual(extra.read_bytes(), b"keep")

    def test_missing_manifest_explains_import(self):
        with self.assertRaisesRegex(AssetError, "petz.import_assets"):
            load_project_assets(self.root)

    def test_invalid_manifest_and_version(self):
        self.run_import()
        manifest = self.root / "source" / "manifest.json"
        for text in ("{", "[]", '{"version": 99, "files": {}}'):
            manifest.write_text(text)
            with self.subTest(text=text), self.assertRaises(AssetError):
                load_project_assets(self.root)

    def test_invalid_entry_and_path(self):
        original = self.run_import()
        manifest = self.root / "source" / "manifest.json"
        for key, entry in (("Resource/../../escape", {"size": 0, "sha256": ""}),
                           ("Resource/foo", {"size": True, "sha256": ""})):
            saved = {**original, "files": {**original["files"], key: entry}}
            manifest.write_text(json.dumps(saved))
            with self.subTest(key=key), self.assertRaises(AssetError):
                load_project_assets(self.root)
        for key in ("../escape", "/absolute", "C:/outside", "a\\b", "a//b", ""):
            with self.subTest(key=key), self.assertRaises(AssetError):
                bundle_path(self.root, key)

    def test_overlap_rejected(self):
        for destination in (self.game, self.game / "assets", self.base):
            with self.subTest(destination=destination), self.assertRaisesRegex(AssetError, "separate"):
                import_assets(self.game, destination)

    def test_import_marker_blocks_runtime_and_second_import(self):
        self.run_import()
        (self.root / ".importing").write_text("busy")
        with self.assertRaisesRegex(AssetError, "in progress"):
            load_project_assets(self.root)
        with self.assertRaisesRegex(AssetError, "Another asset import"):
            self.run_import()
        self.assertTrue((self.root / ".importing").exists())

    def test_failed_conversion_does_not_publish_manifest(self):
        with patch("petz.import_assets.export_audio", side_effect=AssetError("conversion failed")):
            with self.assertRaisesRegex(AssetError, "conversion failed"):
                import_assets(self.game, self.root)
        self.assertFalse((self.root / "source" / "manifest.json").exists())
        self.assertFalse((self.root / ".importing").exists())
        self.run_import()
        load_project_assets(self.root)

    def test_cursor_only_upgrade_preserves_every_other_payload_and_manifest_field(self):
        original = self.run_import()
        path = self.root / "source" / "manifest.json"
        del original["files"][CURSOR_BUNDLE_FILE]
        del original["cursors"]
        path.write_text(json.dumps(original), encoding="utf-8")
        (path.parent / CURSOR_BUNDLE_FILE).unlink()
        stamps = {key: (path.parent / key).stat().st_mtime_ns for key in original["files"]}
        with patch("petz.import_assets.export_audio", side_effect=AssertionError("No audio conversion")), \
                patch("petz.import_assets.export_textures", side_effect=AssertionError("No texture conversion")):
            updated = import_cursor_assets(self.game, self.root)
        self.assertEqual(updated["version"], original["version"])
        self.assertEqual({key: updated[key] for key in original if key != "files"},
                         {key: original[key] for key in original if key != "files"})
        self.assertEqual({key: value for key, value in updated["files"].items() if key != CURSOR_BUNDLE_FILE},
                         original["files"])
        self.assertEqual(stamps, {key: (path.parent / key).stat().st_mtime_ns for key in original["files"]})
        self.assertEqual((path.parent / CURSOR_BUNDLE_FILE).read_bytes(), b"cursor fixture")
        load_project_assets(self.root)

    def test_palette_only_upgrade_preserves_every_other_payload_and_manifest_field(self):
        original = self.run_import()
        path = self.root / "source" / "manifest.json"
        del original["files"][PALETTE_BUNDLE_FILE]
        path.write_text(json.dumps(original), encoding="utf-8")
        (path.parent / PALETTE_BUNDLE_FILE).unlink()
        stamps = {key: (path.parent / key).stat().st_mtime_ns for key in original["files"]}
        with patch("petz.import_assets.export_audio", side_effect=AssertionError("No audio conversion")), \
                patch("petz.import_assets.export_textures", side_effect=AssertionError("No texture conversion")):
            updated = import_palette_assets(self.game, self.root)
        self.assertEqual({key: updated[key] for key in original if key != "files"},
                         {key: original[key] for key in original if key != "files"})
        self.assertEqual({key: value for key, value in updated["files"].items() if key != PALETTE_BUNDLE_FILE},
                         original["files"])
        self.assertEqual(stamps, {key: (path.parent / key).stat().st_mtime_ns for key in original["files"]})
        self.assertEqual((path.parent / PALETTE_BUNDLE_FILE).read_bytes(), b"palette fixture")
        load_project_assets(self.root)

    def test_imported_palette_missing_or_tampered_payload_is_rejected(self):
        self.run_import()
        palette = self.root / "source" / PALETTE_BUNDLE_FILE
        palette.write_bytes(b"modified")
        with self.assertRaisesRegex(AssetError, "checksum mismatch.*palette"):
            load_project_assets(self.root)
        palette.unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset.*palette"):
            load_project_assets(self.root)

    def test_state_name_upgrade_preserves_other_payloads_and_manifest_fields(self):
        original = self.run_import()
        path = self.root / "source" / "manifest.json"
        del original["files"][STATE_NAME_BUNDLE_FILE]
        path.write_text(json.dumps(original), encoding="utf-8")
        (path.parent / STATE_NAME_BUNDLE_FILE).unlink()
        stamps = {key: (path.parent / key).stat().st_mtime_ns for key in original["files"]}
        with patch("petz.import_assets.export_audio", side_effect=AssertionError("No audio conversion")), \
                patch("petz.import_assets.export_textures", side_effect=AssertionError("No texture conversion")):
            updated = import_state_name_assets(self.game, self.root)
        self.assertEqual({key: (path.parent / key).stat().st_mtime_ns for key in original["files"]}, stamps)
        expected = {**updated, "files": {key: value for key, value in updated["files"].items()
                                        if key != STATE_NAME_BUNDLE_FILE}}
        self.assertEqual(expected, original)
        self.assertEqual((path.parent / STATE_NAME_BUNDLE_FILE).read_bytes(), b"state name fixture")
        self.assertFalse((self.root / ".importing").exists())

    def test_imported_state_names_missing_or_tampered_payload_is_rejected(self):
        self.run_import()
        names = self.root / "source" / STATE_NAME_BUNDLE_FILE
        names.write_bytes(b"modified")
        with self.assertRaisesRegex(AssetError, "checksum mismatch.*state-name"):
            load_project_assets(self.root)
        names.unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset.*state-name"):
            load_project_assets(self.root)

    def test_imported_cursor_missing_or_tampered_payload_is_rejected(self):
        self.run_import()
        cursor = self.root / "source" / CURSOR_BUNDLE_FILE
        cursor.write_bytes(b"modified")
        with self.assertRaisesRegex(AssetError, "checksum mismatch.*cursor"):
            load_project_assets(self.root)
        cursor.unlink()
        with self.assertRaisesRegex(AssetError, "Missing project asset.*cursor"):
            load_project_assets(self.root)


@unittest.skipUnless(os.environ.get("PETZ_ASSETS_DIR"), "Set PETZ_ASSETS_DIR for project-only integration")
class ProjectAssetTests(unittest.TestCase):
    def test_all_runtime_assets_with_external_file_access_denied(self):
        root = Path(os.environ["PETZ_ASSETS_DIR"]).resolve()
        AssetStore.pe.cache_clear()
        open_file, io_open, scan = builtins.open, io.open, os.scandir

        def allowed(path):
            if not Path(path).resolve().is_relative_to(root):
                raise AssertionError(f"Runtime attempted external filesystem access: {path}")

        def guarded_open(path, *args, **kwargs):
            allowed(path)
            return open_file(path, *args, **kwargs)

        def guarded_io(path, *args, **kwargs):
            allowed(path)
            return io_open(path, *args, **kwargs)

        def guarded_scan(path):
            allowed(path)
            return scan(path)

        with patch("builtins.open", guarded_open), patch("io.open", guarded_io), patch("os.scandir", guarded_scan):
            store = load_project_assets(root)
            self.assertEqual(len(store.breeds), 32)
            self.assertEqual(len(store.scenes), 16)
            scripts = ScriptLibrary(store)
            self.assertEqual(len(scripts.specs()), 100)
            sources = set()
            for key in store.breeds:
                model = store.model(key)
                self.assertGreater(len(store.orientation(key, 1, 0)["rotations"]), 0)
                self.assertEqual(len(store.texture_model(key, 1)["balls"]), 67)
                self.assertEqual(model["baseBallCount"], 67)
                store.model(key, model["animationCount"] - 1)
                sources.update(scripts.sources(key).values())
            action_count = script_count = 0
            for path, name in sources:
                scp = scripts.read(path, name)
                action_count += len(scp.actions)
                script_count += len(scp.scripts)
            self.assertEqual((len(sources), action_count, script_count), (34, 6118, 16021))
            for key in store.scenes:
                self.assertEqual(store.scene(key)[:2], b"BM")
            total_animations = total_frames = 0
            for species, filename in (("CAT", "Catz 5 Rez.dll"), ("DOG", "Dogz 5 Rez.dll")):
                pe = store.pe(store.resource_root / filename)
                sizes, animations = animation_directory(pe.get("BHD", species))
                total_animations += len(animations)
                for index, offsets in enumerate(animations):
                    total_frames += len(animation_frames(pe.get("BDT", f"{species}{index}"), offsets, len(sizes)))
            self.assertEqual((total_animations, total_frames), (938, 29497))
            bulldog = next(key for key, (_, path) in store.breeds.items() if path.stem == "Bulldog")
            sounds = SoundLibrary(store, root / "audio")
            metadata, pcm = sounds.clip(bulldog, 386)
            self.assertEqual((metadata["name"], metadata["sampleCount"]), ("BD_SNIFF01", 5538))
            self.assertEqual(pcm[:4], b"RIFF")
            with self.assertRaisesRegex(AssetError, "no matching"):
                sounds.clip(bulldog, 429)
            from petz.textures import TextureLibrary
            textures = TextureLibrary(store, root / "textures")
            for key in store.breeds:
                self.assertGreater(len(textures.describe(key)["textures"]), 0)


if __name__ == "__main__":
    unittest.main()
