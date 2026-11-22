"""tools/petz/assets: the named asset tree (resources/petz/) and the pipeline that makes today's bytes from it.

Asset-free checks always run. With PETZ_GAME_DIR (the Petz 5 installation): every module comes apart and back
together byte for byte, and resources/petz/ (when extracted) rebuilds every module and Petz 5.exe resource exactly.
"""

import json
import os
from pathlib import Path
import struct
import sys
import types
import unittest
from unittest.mock import patch

from tools.petz.assets import kinds as kind_registry, packets, tables
from tools.petz.assets.kinds import RAW, Entry, roundtrip, safe_name, stem
from tools.petz.assets.tree import GAME_ROOT, tree_path

ROOT = Path(__file__).resolve().parents[2]
GAME_DIR = os.environ.get("PETZ_GAME_DIR")


def entries(*rows):
    made = [Entry(t, n, 1033, 0, data, size=len(data)) for t, n, data in rows]
    for entry in made:
        entry.module_entries = made
    return made


class KindInterfaceTests(unittest.TestCase):
    def test_raw_fallback_round_trips_and_names_by_type_and_resource(self):
        made = entries(("WAV", "BARK", b"RIFF...."), (10, 1003, b"\x01\x00\x00\x00"), (240, 7, b"\xff"))
        self.assertEqual(roundtrip(RAW, made), [])
        self.assertEqual([e.file for e in made], ["data/WAV/BARK.bin", "data/RT_RCDATA/1003.bin", "data/240/7.bin"])

    def test_names_are_windows_safe_and_keep_the_words(self):
        self.assertEqual(safe_name('Spay/Neuter Petz: "Go"'), "Spay Neuter Petz Go")
        self.assertEqual(safe_name("CON"), "_CON")
        self.assertEqual(safe_name("trailing dots..."), "trailing dots")
        made = entries((2, 2060, b"x"), ("WAV", "BARK03", b"y"))
        self.assertEqual(stem(made[0], "Welcome/Logo"), "2060 Welcome Logo")
        self.assertEqual(stem(made[1]), "BARK03")
        second = Entry(2, 2060, 1031, 0, b"z")
        both = [made[0], second]
        made[0].module_entries = second.module_entries = both
        self.assertEqual((stem(made[0]), stem(second)), ("2060 (1033)", "2060 (1031)"))

    def test_registry_rejects_a_type_claimed_twice(self):
        fakes = {}
        for name, kind in (("fake_one", "pictures"), ("fake_two", "photos")):
            module = types.ModuleType(f"tools.petz.assets.kinds.{name}")
            module.KIND, module.TYPES = kind, (2,)
            fakes[module.__name__] = module
        with patch.dict(sys.modules, fakes), patch.object(kind_registry, "KIND_MODULES", ("fake_one", "fake_two")):
            with self.assertRaisesRegex(ValueError, "claimed by"):
                kind_registry.kinds()

    def test_registered_kinds_load_with_unique_folders_and_claims(self):
        loaded = kind_registry.kinds()
        self.assertEqual(len({module.KIND for module in loaded}), len(loaded))

    def test_roundtrip_reports_a_kind_that_loses_bytes(self):
        class Lossy:
            KIND, TYPES = "lossy", ("X",)

            @staticmethod
            def to_files(rows):
                for entry in rows:
                    entry.file = f"lossy/{entry.name}"
                return {entry.file: entry.data[:1] for entry in rows}

            @staticmethod
            def from_files(files, rows):
                return {entry: files[entry.file] for entry in rows}

        made = entries(("X", "A", b"ab"))
        self.assertEqual(roundtrip(Lossy, made), made)


class PacketAndTableTests(unittest.TestCase):
    def test_recipe_rebuilds_a_packet_of_header_ids_resources_and_zeros(self):
        first, second = bytes(range(40)), bytes(range(100, 160))
        packet = b"P5TEST\x01" + struct.pack("<H", 1000) + first + bytes(500) + second + b"\x07"
        parts = packets.derive(packet, [({"resource": [12, 1000, 1033]}, first), ({"table": "t"}, second)])
        self.assertIn({"zeros": 500}, parts)
        made = packets.assemble(parts, lambda key: first, lambda name: second, lambda path: b"")
        self.assertEqual(made, packet)

    def test_program_tables_round_trip_as_json(self):
        remap = bytes(i % 10 for i in range(200))
        self.assertEqual(tables.texture_remap_bytes(tables.texture_remap_json(remap)), remap)
        commands = struct.pack("<I", 0) + b"\0" * 10 + b"startPos".ljust(34, b"\0")
        commands += struct.pack("<I", 2) + b"ab".ljust(10, b"\0") + b"goTo2".ljust(34, b"\0")
        text = tables.script_commands_json(commands)
        self.assertEqual(tables.script_commands_bytes(text), commands)
        self.assertEqual(json.loads(text)["commands"][1], {"name": "goTo2", "arguments": 2, "types": "ab"})


class TreeTests(unittest.TestCase):
    def test_folders_say_what_things_are(self):
        self.assertEqual(tree_path("Petz 5.exe"), "program")
        self.assertEqual(tree_path("Resource/Petz 5 Rez.dll"), "common")
        self.assertEqual(tree_path("Resource/Area/Editor.env"), "editor")
        self.assertEqual(tree_path("Resource/Area/Back Yard.env"), "rooms/Back Yard")
        self.assertEqual(tree_path("Resource/Dogz/Pig.dog"), "breeds/pigz/Pig")
        self.assertEqual(tree_path("Resource/Catz/Bunny.cat"), "breeds/bunnyz/Bunny")
        self.assertEqual(tree_path("Resource/Dogz/Bulldog.dog"), "breeds/dogz/Bulldog")
        self.assertEqual(tree_path("Resource/Songz/Blinky.wav"), "songs/Blinky.wav")
        self.assertEqual(tree_path("bunny-sounds/LICENSE.md"), "sounds/bunnyz/LICENSE.md")
        self.assertEqual(tree_path("Resource/Catz 5 Rez.dll"), "species/catz")
        self.assertEqual(tree_path("restored-breed-rows/pigz.json"), "breeds/pigz/restored-rows.json")
        self.assertEqual(tree_path("Resource/Dogz 5 Snd.dll"), "sounds/dogz")
        with self.assertRaises(ValueError):
            tree_path("Resource/Keys/Case NameInfo.lkv")

    def test_every_file_of_the_game_has_a_place(self):
        if not (GAME_ROOT / "index.json").is_file():
            self.skipTest("resources/petz/ is not extracted (no resources/petz/index.json)")
        from tools.petz.assets.source import Source
        for key in Source(GAME_ROOT).names():
            if key not in packets.SOURCES and key != "manifest.json":
                tree_path(key)


class OutsideFileTests(unittest.TestCase):
    """A module file kept outside the tree (tree.py OUTSIDE): named by its module's shared map and its index row."""
    PLACE = "../shared/photo/7.jxl"

    def tree(self, temp):
        game = Path(temp) / "assets"
        (game / "m").mkdir(parents=True)
        (game.parent / "shared/photo").mkdir(parents=True)
        (game.parent / "shared/photo/7.jxl").write_bytes(b"jxl")
        doc = {"shared": {"bitmaps/7.jxl": self.PLACE}, "entries": [
            {"type": 2, "name": 7, "language": 1033, "size": 40, "sha256": "aa", "file": "bitmaps/7.jxl",
             "picture": {"sha256": "bb", "size": 54, "width": 1, "height": 1, "bits": 24, "head": "424d" + "00" * 52}}]}
        index = {"modules": [{"tree": "m"}], "files": [], "pictures": {"palettes": {}}, "assets": [
            {"path": "m/bitmaps/7.jxl", "module": "m", "kind": "bitmaps", "size": 3, "sha256": "cc", "storedAt": self.PLACE},
            {"path": "m/text/a.txt", "module": "m", "kind": "text", "size": 1, "sha256": "dd"}]}
        (game / "m/module.json").write_text(json.dumps(doc), encoding="utf-8")
        (game / "index.json").write_text(json.dumps(index), encoding="utf-8")
        return game, doc, index

    def test_every_reader_finds_the_file_at_its_place(self):
        import tempfile
        from tools.petz.assets import pictures
        from tools.petz.assets.build import place, read_file
        from tools.petz.assets.edit import tree_relative
        from tools.petz.assets.tree import indexed_files
        from tools.petz.bundle_jxl import tree_pictures
        with tempfile.TemporaryDirectory() as temp:
            game, doc, index = self.tree(Path(temp).resolve())
            self.assertEqual(place("m", "bitmaps/7.jxl", doc["shared"]), self.PLACE)
            self.assertEqual(place("m", "text/a.txt", doc["shared"]), "m/text/a.txt")
            self.assertEqual(read_file(game, "m", "bitmaps/7.jxl", doc["shared"]), b"jxl")
            self.assertEqual([(path, data) for path, data, _ in pictures.recorded(game, index)], [("m/bitmaps/7.jxl", b"jxl")])
            listed = indexed_files(game)
            self.assertIn(game / self.PLACE, listed)
            self.assertIn(game / "m/text/a.txt", listed)
            self.assertNotIn(game / "m/bitmaps/7.jxl", listed)
            self.assertEqual(tree_pictures(game)["aa"][2], game / self.PLACE)
            self.assertEqual(tree_relative(game.parent / "shared/photo/7.jxl", game), self.PLACE)

    def test_the_record_beside_the_files_says_what_each_is(self):
        import tempfile
        from tools.petz.assets import pictures
        from tools.petz.assets.extract import outside_records
        from tools.petz.assets.tree import OUTSIDE
        with tempfile.TemporaryDirectory() as temp:
            _, doc, _ = self.tree(Path(temp).resolve())
            with patch.dict(OUTSIDE, {"m/bitmaps/7.jxl": self.PLACE}, clear=True):
                made = outside_records("m", doc, {})
            self.assertEqual(list(made), ["../shared/photo/index.json"])
            self.assertEqual(json.loads(made["../shared/photo/index.json"]), {"format": "petz-outside-files-v1", "files": [
                {"file": "7.jxl", "module": "m", "path": "bitmaps/7.jxl", "type": 2, "name": 7, "language": 1033, "size": 40,
                 "sha256": "aa", "picture": {"format": pictures.FORMAT, **doc["entries"][0]["picture"]}}]})
            with patch.dict(OUTSIDE, {}, clear=True):
                self.assertEqual(outside_records("m", doc, {}), {})

    def test_the_tracked_tree_keeps_its_outside_files_once_and_recorded(self):
        if not (GAME_ROOT / "index.json").is_file():
            self.skipTest("resources/petz/ is not extracted (no resources/petz/index.json)")
        from tools.petz.assets.extract import outside_records
        from tools.petz.assets.tree import OUTSIDE
        index = json.loads((GAME_ROOT / "index.json").read_text(encoding="utf-8"))
        rows = {row["path"]: row for row in index["assets"]}
        for path, where in OUTSIDE.items():
            module = rows[path]["module"]
            doc = json.loads((GAME_ROOT / module / "module.json").read_text(encoding="utf-8"))
            self.assertEqual((rows[path].get("storedAt"), doc["shared"].get(path.removeprefix(module + "/"))), (where, where), path)
            self.assertTrue((GAME_ROOT / where).is_file(), where)
            self.assertFalse((GAME_ROOT / path).exists(), path)
            for record, payload in outside_records(module, doc, index["pictures"]["palettes"]).items():
                self.assertEqual((GAME_ROOT / record).read_bytes(), payload, record)
        self.assertEqual({row["path"] for row in index["assets"] if row.get("storedAt", "").startswith("../")}, set(OUTSIDE))


class GeneratedDirectoryTests(unittest.TestCase):
    def test_a_directory_built_in_an_earlier_format_or_from_another_tree_is_built_again(self):
        import tempfile
        from tools.petz.assets import build as builder
        with tempfile.TemporaryDirectory() as temp:
            out, game = Path(temp) / "built", Path(temp) / "assets"
            out.mkdir()
            game.mkdir()
            (game / "index.json").write_text("{}", encoding="utf-8")
            record = lambda **change: (out / "build.json").write_text(json.dumps(
                {"format": builder.FORMAT, "tree": "this tree", "bundle": True, "files": {}, **change}), encoding="utf-8")
            with patch.object(builder, "tree_signature", return_value="this tree"), patch.object(builder, "build") as built:
                record()
                self.assertFalse(builder.ensure_built(out, game, log=lambda *_: None))
                record(format="petz-build-v1")  # its game's files were under source/: built once more without them
                self.assertTrue(builder.ensure_built(out, game, log=lambda *_: None))
                record(tree="another tree")
                self.assertTrue(builder.ensure_built(out, game, log=lambda *_: None))
            self.assertEqual(built.call_count, 2)

    def test_a_build_removes_only_files_it_did_not_make_inside_its_own_folders(self):
        import tempfile
        from tools.petz.assets.build import OWNED, prune
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp)
            made = {name: "" for name in ("notices/bunny-sounds-LICENSE.md",
                                          "help/petz5-help.json", "native-application/manifest.json",
                                          "native-application/" + "a" * 64 + ".json")}
            stale = ["help/old.json", "native-application/" + "b" * 64 + ".json", "native-application/" + "c" * 64 + ".bin",
                     "notices/bunny-sounds-LICENSE.md.part", "notices/old.md"]
            others = ["build.json", "native-fonts.json", "game/index.json", "voice/vosk/model.bin",
                      "audio/manifest.json", "textures/cat/texture-0.png",
                      "source/Resource/Toyz/Ball.toy", "source/manifest.json"]  # an earlier build's source/ stays
            for name in [*made, *stale, *others]:
                (out / name).parent.mkdir(parents=True, exist_ok=True)
                (out / name).write_bytes(b"x")
            removed = sorted(name for folder in OWNED for name in prune(out, folder, made))
            self.assertEqual(removed, sorted(stale))
            self.assertTrue(all((out / name).is_file() for name in [*made, *others]))
            self.assertFalse(any((out / name).exists() for name in stale))
            for folder in ("voice", "source"):
                with self.assertRaises(ValueError):
                    prune(out, folder, made)


@unittest.skipUnless(GAME_DIR, "Set PETZ_GAME_DIR for original-asset checks")
class InstallationTests(unittest.TestCase):
    def test_every_module_comes_apart_and_back_together_exactly(self):
        from tools.petz.assets.pe import join, modules, split
        count = 0
        for install, module in modules(Path(GAME_DIR)):
            description, parts = split(module)
            self.assertEqual(join(description, parts, module.entries, {e: e.data for e in module.entries}), module.data, install)
            count += 1
        self.assertGreaterEqual(count, 400)

    def test_the_tree_rebuilds_every_module_and_program_resource_exactly(self):
        if not (GAME_ROOT / "index.json").is_file():
            self.skipTest("resources/petz/ is not extracted (no resources/petz/index.json)")
        from tools.petz.assets.build import module_bytes, program_parts
        from tools.petz.assets.pe import read_pe
        index = json.loads((GAME_ROOT / "index.json").read_text(encoding="utf-8"))
        registered = kind_registry.kinds()
        for row in index["modules"]:
            doc = json.loads((GAME_ROOT / row["tree"] / "module.json").read_text(encoding="utf-8"))
            if doc["pe"] is None:
                resources, found = program_parts(GAME_ROOT, doc, registered)
                exe = (Path(GAME_DIR) / doc["install"]).read_bytes()
                self.assertEqual(resources, {e.key: e.data for e in read_pe(exe).entries})
                for table in doc["tables"]:
                    self.assertEqual(found[Path(table["file"]).stem], exe[table["offset"]:table["offset"] + table["size"]])
                continue
            original = Path(GAME_DIR) / doc["install"]
            expected = original.read_bytes() if row["origin"] == "installation" else None
            data = module_bytes(GAME_ROOT, row["tree"], doc, registered)
            if expected is not None:
                self.assertEqual(data, expected, row["tree"])


if __name__ == "__main__":
    unittest.main()
