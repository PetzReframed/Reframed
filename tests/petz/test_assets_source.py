"""tools/petz/assets/source.py: the installation's tree read from resources/petz/ in memory.

Authored checks use a temporary tree. Retail comparisons need resources/petz/index.json and, for pictures, Node.js."""

import json
from hashlib import sha256
from pathlib import Path, PurePath, PurePosixPath
import shutil
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
TREE = ROOT / "resources/petz"


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


class AuthoredSourceTests(unittest.TestCase):
    def setUp(self):
        from tools.petz.assets.source import Source, SourcePath

        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.tree = Path(temp.name)
        self.data = b"authored scene notes"
        self.name = "Resource/Notes/Scene.txt"
        self.payload = self.tree / "scene.txt"
        self.payload.write_bytes(self.data)
        self.metadata = {"size": len(self.data), "sha256": digest(self.data)}
        row = {"target": "source/" + self.name, "tree": self.payload.name,
               "manifest": {"kind": "notes"}, **self.metadata}
        index = {"modules": [], "files": [row], "sourceManifest": {"version": 2}, "packets": {}}
        (self.tree / "index.json").write_text(json.dumps(index), encoding="utf-8")
        # This tree has no program packet recipes or extracted program resources.
        with patch("tools.petz.assets.source.packets.load", return_value={}):
            self.source = Source(self.tree)
        self.root = SourcePath(self.source)

    def test_missing_tree_exposes_no_game_files(self):
        from tools.petz.assets import source as module

        with tempfile.TemporaryDirectory() as temp, patch.object(module, "_SHARED", []), \
                patch.object(module, "GAME_ROOT", Path(temp)):
            nothing = module.game_file("Resource/Toyz/Menorah.toy")
            self.assertFalse(nothing.is_file() or nothing.exists() or module.game_file("manifest.json").is_file())
            self.assertEqual(module.game_file("Resource").rglob("*"), [])
            with self.assertRaises(FileNotFoundError):
                nothing.read_bytes()

    def test_source_paths_and_manifest_expose_the_authored_tree(self):
        resource = self.root / "Resource"
        scene = self.root / self.name
        self.assertEqual(self.source.names(), [self.name, "manifest.json"])
        self.assertTrue(resource.is_dir())
        self.assertEqual(resource.rglob("Notes/*.txt"), [scene])
        self.assertEqual(scene.parent.iterdir(), [scene])
        self.assertEqual(scene.relative_to(resource), PurePosixPath("Notes/Scene.txt"))
        self.assertEqual(scene.stat().st_size, len(self.data))
        manifest = json.loads((self.root / "manifest.json").read_bytes())
        self.assertEqual(manifest, {"version": 2, "files": {self.name: {**self.metadata, "kind": "notes"}}})
        with self.assertRaises(FileNotFoundError):
            (resource / "missing.txt").read_bytes()

    def test_failed_integrity_check_can_retry_and_only_verified_bytes_are_cached(self):
        from tools.petz.assets.build import BuildError

        scene = self.root / self.name
        self.payload.write_bytes(bytes(len(self.data)))
        with self.assertRaises(BuildError):
            scene.read_bytes()
        self.payload.write_bytes(self.data)
        verified = scene.read_bytes()
        self.assertEqual(verified, self.data)
        self.payload.unlink()
        self.assertIs(scene.read_bytes(), verified)


@unittest.skipUnless((TREE / "index.json").is_file(), "the asset tree (resources/petz/) is not in this checkout")
class SourceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from tools.petz.assets.source import Source, SourcePath
        cls.source = Source(TREE)
        cls.root = SourcePath(cls.source)
        cls.index = json.loads((TREE / "index.json").read_text(encoding="utf-8"))

    def test_names_are_the_files_the_index_targets_the_packets_and_the_manifest(self):
        targets = {row["target"].removeprefix("source/") for part in ("modules", "files") for row in self.index[part]
                   if (row.get("target") or "").startswith("source/")}
        self.assertEqual(set(self.source.names()), targets | set(self.index["packets"]) | {"manifest.json"})

    def test_a_module_without_pictures_and_a_plain_file_are_their_records(self):
        module = next(row for row in self.index["modules"] if row["install"] == "Resource/Petz 5 Snd.dll")
        data = self.source.read("Resource/Petz 5 Snd.dll")
        self.assertEqual((len(data), digest(data)), (module["size"], module["sha256"]))
        self.assertIs(self.source.read("Resource/Petz 5 Snd.dll"), data)  # made once
        plain = next(row for row in self.index["files"] if row["target"] == "source/Resource/TranslationKit.txt")
        self.assertEqual(self.source.read("Resource/TranslationKit.txt"), (TREE / plain["tree"]).read_bytes())
        self.assertEqual(digest(self.source.read("Resource/TranslationKit.txt")), plain["sha256"])
        with self.assertRaises(FileNotFoundError):
            self.source.read("Resource/Toyz/No Such.toy")
        with self.assertRaises(FileNotFoundError):
            self.source.read("Petz 5.exe")  # the program is never rebuilt: its resources go into the packets

    @unittest.skipUnless(shutil.which("node"), "Node.js decodes the tree's pictures")
    def test_pictures_come_back_as_their_bitmaps_and_the_manifest_lists_every_file(self):
        self.assertEqual(len(self.source.read("texture-remap.bin")), 200)  # a packet: Petz 5.exe's resources, pictures among them
        skin = next(row for row in self.index["files"] if row["target"] == "source/Skinz/Default.bmp")
        data = self.source.read("Skinz/Default.bmp")
        self.assertEqual((data[:2], len(data), digest(data)), (b"BM", skin["size"], skin["sha256"]))
        toy = next(row for row in self.index["modules"] if row["install"] == "Resource/Toyz/Menorah.toy")
        self.assertEqual(digest(self.source.read("Resource/Toyz/Menorah.toy")), toy["sha256"])
        manifest = json.loads(self.source.read("manifest.json"))
        self.assertEqual(manifest["version"], 2)
        self.assertEqual(set(manifest["files"]), set(self.source.names()) - {"manifest.json"}
                         - {name for name in self.source.names() if name.startswith("bunny-sounds/")})
        self.assertEqual(manifest["files"]["Resource/Toyz/Menorah.toy"]["sha256"], toy["sha256"])

    def test_paths_answer_what_the_store_reads_asks(self):
        resource = self.root / "Resource"
        toys = resource / "Toyz"
        self.assertTrue(resource.is_dir() and toys.is_dir() and self.root.is_dir() and not toys.is_file())
        path = toys / "Menorah.toy"
        self.assertTrue(path.is_file() and path.exists() and not path.is_dir() and not path.is_symlink())
        self.assertEqual((path.name, path.stem, path.suffix, path.as_posix()), ("Menorah.toy", "Menorah", ".toy", "Resource/Toyz/Menorah.toy"))
        self.assertEqual(path, resource.joinpath("Toyz", "Menorah.toy"))
        self.assertEqual(path, self.root / "Resource/Toyz/Menorah.toy")
        self.assertEqual(path.parent, toys)
        self.assertEqual(resource.parent, self.root)
        self.assertEqual(path.relative_to(resource), PurePosixPath("Toyz/Menorah.toy"))
        self.assertTrue(path.resolve().is_relative_to(resource.resolve()))
        self.assertFalse((self.root / "Skinz" / "Default.bmp").is_relative_to(resource))
        self.assertFalse((toys / "No Such.toy").exists())
        with self.assertRaises(ValueError):
            toys / ".." / ".." / "x"
        names = [p.name for p in toys.glob("*.toy")]
        self.assertEqual(names, sorted(names, key=PurePath))  # as real paths of this system sort
        self.assertIn("Menorah.toy", names)
        self.assertEqual({p.name for p in toys.iterdir()}, set(names))
        self.assertEqual([p.name for p in resource.glob("*.dll")],
                         sorted((row["install"].removeprefix("Resource/") for row in self.index["modules"]
                                 if row["install"].endswith(".dll")), key=PurePath))
        everything = {p.as_posix() for p in resource.rglob("*") if p.is_file()}
        self.assertEqual(everything, {name for name in self.source.names() if name.startswith("Resource/")})
        self.assertIn(toys, resource.rglob("*"))
        textures = resource.rglob("Downloaded_Textures/*.bmp")  # as pathlib: the pattern's parts end the path
        self.assertTrue(textures and all(p.parent.name == "Downloaded_Textures" for p in textures))
        self.assertEqual(textures, (resource / "Downloaded_Textures").glob("*.bmp"))
        self.assertEqual(len({path, toys / "Menorah.toy"}), 1)
        sound = resource / "Petz 5 Snd.dll"
        self.assertEqual(sound.stat().st_size, len(sound.read_bytes()))
        self.assertTrue((resource / "TranslationKit.txt").read_text(encoding="latin-1"))

    @unittest.skipUnless(shutil.which("node"), "Node.js decodes the tree's pictures")
    def test_the_store_over_the_tree_lists_the_breeds_and_rooms_and_reads_a_module(self):
        from tools.petz.assets.source import store
        assets = store(TREE)
        self.assertEqual((len(assets.breeds), len(assets.scenes)), (32, 16))
        self.assertEqual(sorted(path.name for path in assets.scenes.values())[0], "Adoption Center.env")
        from server.petz.native_voice_resources import VOICE_RESOURCES, native_voice_resources
        rows = native_voice_resources(assets.resource_root)
        self.assertEqual([(row["module"], row["resource"]) for row in rows], list(VOICE_RESOURCES)[:len(rows)])
        pe = assets.pe(assets.resource_root / "Petz 5 Snd.dll")
        self.assertIs(assets.pe(assets.resource_root / "Petz 5 Snd.dll"), pe)
        self.assertTrue(pe.resources)

    @unittest.skipUnless(shutil.which("node"), "Node.js decodes the tree's pictures")
    def test_warm_unpacks_the_pictures_of_many_files_in_one_run(self):
        from tools.petz.assets import pictures
        from tools.petz.assets.source import Source
        source = Source(TREE)
        names = ["Resource/Toyz/Menorah.toy", "Resource/Toyz/Goldfish Bowl.toy", "Skinz/Default.bmp", "texture-remap.bin"]
        calls = []
        with patch.object(pictures, "_bridge", side_effect=lambda *a, real=pictures._bridge: calls.append(1) or real(*a)):
            pictures.forget()
            source.warm(names)
            self.assertEqual(len(calls), 1)
            made = {name: source.read(name) for name in names}  # every picture already unpacked
            self.assertEqual(len(calls), 1)
        for name, data in made.items():
            self.assertEqual(data, self.source.read(name), name)

    def test_game_file_names_a_file_of_one_shared_source(self):
        from tools.petz.assets import source as module
        self.assertIs(module.game_file("Resource/Petz 5 Snd.dll").source, module.game_file().source)
        self.assertEqual(module.game_file("Resource/Toyz/Menorah.toy"), module.game_file("Resource") / "Toyz/Menorah.toy")
        self.assertTrue(module.game_file("Resource/Toyz/Menorah.toy").is_file())


if __name__ == "__main__":
    unittest.main()
