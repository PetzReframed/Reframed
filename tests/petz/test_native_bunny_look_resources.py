"""The Bunny look textures travel in their own packet (web/petz/native-bunny-looks.js)."""
import base64
from hashlib import sha256
import unittest

from server.petz.assets import AssetError
from server.petz.import_assets import load_project_assets
from server.petz.native_texture_resources import BUNNY_LOOK_TEXTURES, native_bunny_look_resources, native_startup_resource_packet


class NativeBunnyLookResources(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        try:
            cls.store = load_project_assets()
        except AssetError as exc:
            raise unittest.SkipTest(str(exc))

    def test_rows_are_the_exact_rez_bitmaps(self):
        packet = native_bunny_look_resources(self.store)
        self.assertEqual(packet["container"], "Petz 5 Rez.dll")
        self.assertEqual({row["name"].upper() for row in packet["resources"]}, BUNNY_LOOK_TEXTURES)
        pe = self.store.pe(self.store.resource_root / "Petz 5 Rez.dll")
        for row in packet["resources"]:
            data = base64.b64decode(row["encoded"])
            self.assertEqual(sha256(data).hexdigest(), row["sha256"])
            self.assertEqual(pe.data[row["offset"]:row["offset"] + row["size"]], data)

    def test_the_breed_packets_stay_as_they_were(self):
        bunny = next(k for k, (_, path) in self.store.breeds.items() if path.name == "Bunny.cat")
        packet = native_startup_resource_packet(self.store, bunny)
        names = {r["name"].upper() for m in packet["modules"] for r in m["resources"] if r["type"] == "BMP"}
        self.assertFalse(names & BUNNY_LOOK_TEXTURES)


if __name__ == "__main__":
    unittest.main()
