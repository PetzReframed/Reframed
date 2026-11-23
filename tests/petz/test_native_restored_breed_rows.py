"""Petz 4's Pig/Bunny rows Petz 5 left out, restored beside the unchanged modules.

They are restored always (not only with the pigs and bunnies
switch): string block 69 (life stages), bitmap 1050 and Bunny's COTTONGREY.
"""
import base64
import json
from hashlib import sha256
import os
from pathlib import Path
import struct
import tempfile
import unittest

from server.petz.assets import AssetError, PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_restored_breed_rows import (
    RESTORED_BREED_ROW_FILES, RESTORED_BREED_SOURCES, decode_restored_breed_rows,
    extract_restored_breed_rows, restored_breed_rows,
)
from server.petz.native_texture_resources import native_startup_resource_packet, native_texture_resource_packet
from tools.petz.assets.source import game_file

PETZ4 = Path(os.environ.get("PETZ4_GAME_DIR", ""))
PETZ5 = Path(os.environ.get("PETZ_GAME_DIR", ""))


def strings(block, data):
    out, at = {}, 0
    for k in range(16):
        n = struct.unpack_from("<H", data, at)[0]; at += 2
        if n:
            out[(block - 1) * 16 + k] = data[at:at + 2 * n].decode("utf-16le")
        at += 2 * n
    return out


@unittest.skipUnless((PETZ4 / "Resource").is_dir() and (PETZ5 / "Resource").is_dir(), "Petz 4 and Petz 5 installs required")
class RestoredBreedRows(unittest.TestCase):
    def test_petz5_modules_lack_the_rows_and_petz4_supplies_the_pinned_bytes(self):
        files = extract_restored_breed_rows(PETZ4)
        self.assertEqual(sorted(files), sorted(RESTORED_BREED_ROW_FILES.values()))  # one file per animal
        rows = [row for key, data in files.items() for row in decode_restored_breed_rows(key, data)]
        self.assertEqual(sorted((r["container"], r["type"], r["name"]) for r in rows), [
            ("Catz/Bunny.cat", "2", "1050"), ("Catz/Bunny.cat", "6", "69"), ("Catz/Bunny.cat", "BMP", "COTTONGREY"),
            ("Dogz/Pig.dog", "2", "1050"), ("Dogz/Pig.dog", "6", "69")])
        for container, (_, _, petz5_sha, pins) in RESTORED_BREED_SOURCES.items():
            pe = PeFile(PETZ5 / "Resource" / container)
            self.assertEqual(sha256(pe.data).hexdigest(), petz5_sha)
            present = {(r.kind, r.name.upper()) for r in pe.resources}
            for kind, name, *_ in pins:
                self.assertNotIn((kind, name), present, (container, kind, name))
        stages = {r["container"]: strings(69, base64.b64decode(r["encoded"])) for r in rows if r["type"] == "6"}
        self.assertEqual(stages, {"Dogz/Pig.dog": {1100: "Newborn Infant Piglet Adult"},
                                  "Catz/Bunny.cat": {1100: "Newborn Infant Baby-Bunny Adult"}})
        # Petz 4's COTTONWHITE is not copied: Petz 5 Rez.dll has its own, with a different colour table.
        self.assertNotIn("COTTONWHITE", {r["name"] for r in rows})

    def test_bundle_rejects_unpinned_or_changed_rows(self):
        key = RESTORED_BREED_ROW_FILES["Catz/Bunny.cat"]
        data = json.loads(extract_restored_breed_rows(PETZ4)[key])
        for change in (lambda d: d["rows"].pop(), lambda d: d["rows"][0].update(sha256="0" * 64),
                       lambda d: d["rows"].append(dict(d["rows"][0], name="COTTONWHITE")), lambda d: d.update(version=2)):
            copy = json.loads(json.dumps(data)); change(copy)
            with self.subTest(change=change), self.assertRaises(AssetError):
                decode_restored_breed_rows(key, json.dumps(copy).encode())
        with self.assertRaises(AssetError):  # an animal's file holds that animal's rows only
            decode_restored_breed_rows(RESTORED_BREED_ROW_FILES["Dogz/Pig.dog"], json.dumps(data).encode())

    def test_rows_need_the_bundle_and_the_unchanged_module(self):
        class Store:
            root = None
        with tempfile.TemporaryDirectory() as directory:
            store = Store(); store.root = directory
            pin = RESTORED_BREED_SOURCES["Catz/Bunny.cat"][2]
            self.assertEqual(restored_breed_rows(store, "Catz/Bunny.cat", pin), [])
            for key, data in extract_restored_breed_rows(PETZ4).items():
                (Path(directory) / key).parent.mkdir(exist_ok=True)
                (Path(directory) / key).write_bytes(data)
            self.assertEqual(len(restored_breed_rows(store, "Catz/Bunny.cat", pin)), 3)
            self.assertEqual(restored_breed_rows(store, "Catz/Bunny.cat", "0" * 64), [])
            self.assertEqual(restored_breed_rows(store, "Catz/Alley Cat.cat", pin), [])


@unittest.skipUnless(all(game_file(key).is_file() for key in RESTORED_BREED_ROW_FILES.values()), "imported Petz 4 breed rows required")
class RestoredPackets(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.ids = {path.name: key for key, (_, path) in cls.assets.breeds.items()}

    def test_bunny_texture_list_resolves_cottongrey_and_startup_carries_the_life_stages(self):
        texture = native_texture_resource_packet(self.assets, self.ids["Bunny.cat"])
        self.assertEqual([(r["type"], r["name"]) for r in texture["restored"]], [("BMP", "COTTONGREY")])
        startup = native_startup_resource_packet(self.assets, self.ids["Bunny.cat"])
        self.assertEqual([(r["type"], r["name"]) for r in startup["restored"]], [("BMP", "COTTONGREY"), ("6", "69"), ("2", "1050")])
        pig = native_startup_resource_packet(self.assets, self.ids["Pig.dog"])
        self.assertEqual([(r["type"], r["name"]) for r in pig["restored"]], [("6", "69"), ("2", "1050")])
        self.assertNotIn("restored", native_texture_resource_packet(self.assets, self.ids["Pig.dog"]))

    def test_cat_and_dog_packets_are_unchanged(self):
        for name in ("Alley Cat.cat", "Mutt.dog", "Siamese.cat", "Scottie.dog"):
            with self.subTest(name=name):
                self.assertNotIn("restored", native_startup_resource_packet(self.assets, self.ids[name]))


if __name__ == "__main__":
    unittest.main()
