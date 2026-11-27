import builtins
from hashlib import sha256
import io
import json
import os
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, AssetStore, animation_directory, animation_frames
from server.petz.audio import SoundLibrary
from server.petz.import_assets import bundle_path, installation_packets, load_project_assets
from server.petz.scp import ScriptLibrary

ROOT = Path(__file__).resolve().parents[2]


class GameFilesTests(unittest.TestCase):
    def test_authored_project_tree_serves_breed_and_named_scene_resources(self):
        from tests.petz.fixtures.resource_pe import resource_pe
        from tools.petz.assets import tree

        breed, _ = resource_pe({("LNZ", "ADULT"): b"[Ballz Info]\r\n4 6 8\r\n"})
        dib = struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 24, 0, 4, 0, 0, 0, 0) + bytes([9, 17, 35, 0])
        # A larger alternative must lose to the normalized scene name.
        scene, _ = resource_pe({("BMP", "ALT"): dib + bytes(8), ("BMP", "SUNROOM"): dib})
        with tempfile.TemporaryDirectory() as temp:
            authored = Path(temp) / "authored"
            authored.mkdir()
            rows = []
            for name, payload, stored in (("Resource/Catz/Ink.cat", breed, "breed.bin"),
                                          ("Resource/Area/Sun Room.env", scene, "scene.bin")):
                (authored / stored).write_bytes(payload)
                rows.append({"target": "source/" + name, "tree": stored, "size": len(payload),
                             "sha256": sha256(payload).hexdigest()})
            (authored / "index.json").write_text(json.dumps({"modules": [], "files": rows}), encoding="utf-8")
            supplied = Path(temp) / "never-built"
            with patch.object(tree, "GAME_ROOT", authored):
                store = load_project_assets(supplied)
                self.addCleanup(AssetStore.pe.cache_clear)
                cat = "cat-" + sha256(b"ink.cat").hexdigest()[:16]
                room = "scene-" + sha256(b"sun room.env").hexdigest()[:16]
                catalog = store.catalog()
                self.assertEqual(catalog["breeds"], [{"id": cat, "species": "cat", "name": "Ink"}])
                self.assertEqual(catalog["scenes"], [{"id": room, "name": "Sun Room"}])
                resource, sections = store.breed_definition(cat)
                self.assertEqual((resource.name, sections["ballz info"]), ("ADULT", ["4 6 8"]))
                self.assertEqual(store.scene(room), struct.pack("<2sIHHI", b"BM", 58, 0, 0, 54) + dib)
                self.assertFalse(supplied.exists())

    def test_the_game_files_come_from_the_named_tree_whatever_the_directory(self):
        from tools.petz.assets.tree import GAME_ROOT
        if not (GAME_ROOT / "index.json").is_file():
            self.skipTest("resources/petz/ is not extracted (no resources/petz/index.json)")
        with tempfile.TemporaryDirectory() as temp:
            store = load_project_assets(Path(temp) / "never-built")
        self.assertEqual(str(store.root), "source/")  # tools/petz/assets/source.py, in memory
        self.assertEqual((len(store.breeds), len(store.scenes)), (32, 16))

    def test_without_the_tree_there_are_no_game_files(self):
        from tools.petz.assets import tree
        with tempfile.TemporaryDirectory() as temp, patch.object(tree, "GAME_ROOT", Path(temp)):
            with self.assertRaisesRegex(AssetError, "asset tree is missing"):
                load_project_assets()

    def test_bundle_paths_stay_inside_their_root(self):
        root = Path(tempfile.gettempdir())
        for key in ("../escape", "/absolute", "C:/outside", "a\\b", "a//b", "Resource/../../escape", ""):
            with self.subTest(key=key), self.assertRaises(AssetError):
                bundle_path(root, key)
        self.assertEqual(bundle_path(root, "Resource/Toyz/Ball.toy"), (root / "Resource/Toyz/Ball.toy").resolve())


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for the packets of the installation")
class InstallationPacketTests(unittest.TestCase):
    def test_the_installation_makes_the_nine_packets_the_tree_makes(self):
        from tools.petz.assets import packets
        from tools.petz.assets.source import game_file
        made = installation_packets(Path(os.environ["PETZ_GAME_DIR"]))
        self.assertEqual(set(made), set(packets.SOURCES))
        if not game_file("manifest.json").is_file():
            self.skipTest("resources/petz/ is not extracted (no resources/petz/index.json)")
        for name, data in made.items():
            self.assertEqual(data, game_file(name).read_bytes(), name)


@unittest.skipUnless(os.environ.get("PETZ_ASSETS_DIR"), "Set PETZ_ASSETS_DIR for project-only integration")
class ProjectAssetTests(unittest.TestCase):
    def test_all_runtime_assets_with_external_file_access_denied(self):
        from tools.petz.assets.tree import GAME_ROOT
        root = Path(os.environ["PETZ_ASSETS_DIR"]).resolve()
        # The game's files are made from the tree (and the packets' recipes in tools/petz/assets); the picture decoder
        # exchanges its files through the temporary folder. Nothing else is read.
        places = (root, GAME_ROOT.resolve(), (ROOT / "tools" / "petz" / "assets").resolve(), Path(tempfile.gettempdir()).resolve())
        AssetStore.pe.cache_clear()
        open_file, io_open, scan = builtins.open, io.open, os.scandir

        def allowed(path):
            if not isinstance(path, int) and not any(Path(path).resolve().is_relative_to(place) for place in places):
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
            from server.petz.textures import TextureLibrary
            textures = TextureLibrary(store, root / "textures")
            for key in store.breeds:
                self.assertGreater(len(textures.describe(key)["textures"]), 0)


if __name__ == "__main__":
    unittest.main()
