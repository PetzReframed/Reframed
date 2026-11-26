"""tools/petz/assets/add.py and server.petz.additional_assets on a generated asset directory: a legacy download lands in the named
tree (resources/petz/) where extract would put it, marked as a legacy download, and the build makes it like any other file."""

import json
import os
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

from tools.petz.assets import pictures
from tools.petz.assets.add import add, mark_same, take_back
from tools.petz.assets.build import module_bytes
from tools.petz.assets.extract import ExtractError
from tools.petz.assets.kinds import kinds
from tools.petz.assets.source import game_file

GARMENT = "Resource/Clothes/Winter Earmuffs.clo"
TEXTURE = "Resource/Downloaded_Textures/plaidAl.bmp"
EMPTY_INDEX = {"format": "petz-game-index-v1", "modules": [], "files": [], "assets": [], "packets": {},
               "sourceManifest": {}, "fonts": {"files": [], "packets": []}}
LEGACY = {"provenance": "Legacy Petz download collection; original container preserved.", "source": "C:\\downloads"}


class AddToTreeCases:
    def setUp(self):
        environment = patch.dict(os.environ, {pictures.VENDORED: "vendored"})  # the vendored encoder, asked for
        environment.start()
        self.addCleanup(environment.stop)
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.tree = Path(self.temp.name).resolve() / "assets"
        self.tree.mkdir()
        (self.tree / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
        self.garment, self.texture = self.inputs()

    def rows(self):
        return [(TEXTURE, self.texture, "legacy download", dict(LEGACY)),
                (GARMENT, self.garment, "legacy download", {"loadIdentity": {"numericId": 1}, **LEGACY})]

    def test_a_download_lands_where_extract_puts_it_and_rebuilds_exactly(self):
        written = add(self.rows(), self.tree, log=lambda *_: None)
        index = json.loads((self.tree / "index.json").read_text(encoding="utf-8"))
        self.assertEqual([(r["tree"], r["origin"]) for r in index["modules"]],
                         [("clothes/Winter Earmuffs", "legacy download")])
        self.assertEqual([(r["tree"], r["target"], r["origin"], r["manifest"]) for r in index["files"]],
                         [("textures/plaidAl.jxl", "source/" + TEXTURE, "legacy download", LEGACY)])
        self.assertEqual(pictures.plain(self.tree, index["files"][0]), self.texture)  # a picture that rebuilds the bitmap
        doc = json.loads((self.tree / "clothes/Winter Earmuffs/module.json").read_text(encoding="utf-8"))
        self.assertEqual((doc["origin"], doc["manifest"]["provenance"]), ("legacy download", LEGACY["provenance"]))
        self.assertEqual(module_bytes(self.tree, "clothes/Winter Earmuffs", doc, kinds()), self.garment)
        self.assertTrue(all(row["module"] == "clothes/Winter Earmuffs" for row in index["assets"]))
        self.assertIn(self.tree / "clothes/Winter Earmuffs/module.json", written)
        self.assertIn("clothes/Winter Earmuffs", (self.tree / "index.md").read_text(encoding="utf-8"))

    def test_a_taken_path_is_refused_before_anything_is_written(self):
        add(self.rows()[:1], self.tree, log=lambda *_: None)
        before = (self.tree / "index.json").read_bytes()
        with self.assertRaises(ExtractError):
            add(self.rows(), self.tree, log=lambda *_: None)
        self.assertEqual((self.tree / "index.json").read_bytes(), before)
        self.assertFalse((self.tree / "clothes").exists())

    def test_a_failed_add_takes_its_files_back(self):
        before = (self.tree / "index.json").read_bytes()
        with patch("tools.petz.assets.add.write_index", side_effect=OSError("disk full")), self.assertRaises(OSError):
            add(self.rows(), self.tree, log=lambda *_: None)
        self.assertEqual(sorted(p.name for p in self.tree.iterdir()), ["index.json"])
        self.assertEqual((self.tree / "index.json").read_bytes(), before)


class AddToTreeTests(AddToTreeCases, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.built = game_file()
        if not all((cls.built / name).is_file() for name in (GARMENT, TEXTURE)):
            raise unittest.SkipTest("the built asset directory (python -m tools.petz.assets build) is missing")

    def inputs(self):
        return (self.built / GARMENT).read_bytes(), (self.built / TEXTURE).read_bytes()


class AuthoredAddToTreeTests(AddToTreeCases, unittest.TestCase):
    def inputs(self):
        from tests.petz.fixtures.resource_pe import resource_pe
        from tests.petz.test_assets_edit import bmp
        from tests.petz.test_assets_strings import block

        # The names exercise the same placement rules as the local comparison.
        # Both resource payloads are generated solely from these test inputs.
        garment, _ = resource_pe({(6, 1): block("Winter hat", *([""] * 15))})
        return garment, bmp(3, 2, bits=24)


class AuthoredImportIndexTests(unittest.TestCase):
    def test_plain_import_updates_index_and_refuses_duplicate_install_names(self):
        from tools.petz.assets.source import Source

        with tempfile.TemporaryDirectory() as directory:
            tree = Path(directory)
            (tree / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
            name, payload = "Resource/Notes.txt", b"fixture text"
            row = (name, payload, "legacy download", {"kind": "notes"})
            add([row], tree, log=lambda _: None)
            created = Source(tree)
            self.assertEqual(created.read(name), payload)
            stored = created.files[name]
            self.assertEqual((stored["tree"], stored["origin"], stored["manifest"]),
                             ("text/Notes.txt", "legacy download", {"kind": "notes"}))
            before = (tree / "index.json").read_bytes()
            with self.assertRaises(ExtractError):
                add([("Resource/notes.txt", b"replacement", row[2], row[3])], tree, log=lambda _: None)
            self.assertEqual((tree / "index.json").read_bytes(), before)
            self.assertEqual(Source(tree).read(name), payload)

    def test_same_bytes_are_marked_in_index_order(self):
        index = {"files": [{"tree": "b", "sha256": "1"}, {"tree": "a", "sha256": "1", "sameAs": "x"}],
                 "assets": [{"path": "m/one", "kind": "sounds", "sha256": "2", "sameAs": "gone"},
                            {"path": "m/two", "kind": "sounds", "sha256": "2"},
                            {"path": "m/pe/x.bin", "kind": "pe", "sha256": "3"},
                            {"path": "n/pe/x.bin", "kind": "pe", "sha256": "3", "storedAt": "m/pe/x.bin"}]}
        mark_same(index)
        self.assertEqual([row.get("sameAs") for row in index["files"]], [None, "b"])
        self.assertEqual([row.get("sameAs") for row in index["assets"]], [None, "m/one", None, None])


class ImportIntoTreeTests(unittest.TestCase):
    """server.petz.additional_assets on a generated directory: add to the tree, build; a failed build takes the tree back."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.tree = Path(self.temp.name) / "assets"
        self.root = Path(self.temp.name) / "built"
        self.tree.mkdir()
        self.root.mkdir()
        (self.tree / "index.json").write_text("{}", encoding="utf-8")

    def test_rows_go_to_the_tree_as_legacy_downloads_and_a_failed_build_is_undone(self):
        from server.petz.additional_assets import _import_into_tree
        entry = {"size": 3, "sha256": "x", "source": "C:\\d\\New.toy", "provenance": "reviewed",
                 "loadIdentity": {"numericId": 2, "internalName": "Sprite_New"}}
        calls = []
        with patch("tools.petz.assets.add.add", return_value=[self.tree / "toys/New/module.json"]) as added, \
                patch("tools.petz.assets.add.take_back", side_effect=lambda *a: calls.append("take back")), \
                patch("tools.petz.assets.build.build", side_effect=[RuntimeError("pinned"), None]) as built:
            with self.assertRaisesRegex(RuntimeError, "pinned"):
                _import_into_tree([("Resource/Toyz/New.toy", None, b"new", entry)], self.root, self.tree)
        (rows, _), _ = added.call_args
        self.assertEqual(rows, [("Resource/Toyz/New.toy", b"new", "legacy download",
                                 {"loadIdentity": {"internalName": "Sprite_New", "numericId": 2},
                                  "provenance": "reviewed", "source": "C:\\d\\New.toy"})])
        self.assertEqual(calls, ["take back"])
        self.assertEqual(built.call_count, 2)  # the failed build, then the directory made again from the tree
        self.assertFalse((self.tree / ".importing").exists())

    def test_a_second_importer_is_refused(self):
        from server.petz.additional_assets import _import_into_tree
        from server.petz.assets import AssetError
        (self.tree / ".importing").write_text("other")
        with self.assertRaisesRegex(AssetError, "Another asset import"):
            _import_into_tree([], self.root, self.tree)
        self.assertEqual((self.tree / ".importing").read_text(), "other")


if __name__ == "__main__":
    unittest.main()
