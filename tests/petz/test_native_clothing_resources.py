import base64
from hashlib import sha256
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, PeFile, Resource
from server.petz.import_assets import load_project_assets
from server.petz.native_clothing_resources import native_clothing_catalog, native_clothing_resource_packet
from tests.petz.test_assets import synthetic_pe
from tests.petz.test_native_texture_resources import bitmap_fixture
from tools.petz.assets.source import game_file


class Store:
    """Actual mapped PE32 export bytes; explicit resource descriptors for fault cases."""
    def __init__(self, root):
        self.resource_root = root / "Resource"
        (self.resource_root / "Clothes").mkdir(parents=True)
        self.path = self.resource_root / "Clothes" / "Test Hat.clo"
        self.common = self.resource_root / "Petz 5 Rez.dll"
        self.identity = "clothing-" + sha256(b"test hat.clo").hexdigest()[:16]
        data = synthetic_pe()
        data.extend(bytes(8192 - len(data)))
        struct.pack_into("<IIII", data, 384, 7680, 4096, 7680, 512)
        struct.pack_into("<II", data, 248, 0x1200, 0x100)
        struct.pack_into("<6I", data, 0x410, 1, 2, 2, 0x1250, 0x1260, 0x1270)
        struct.pack_into("<II", data, 0x450, 0x1800, 0x1801)
        struct.pack_into("<II", data, 0x460, 0x1280, 0x1290)
        struct.pack_into("<HH", data, 0x470, 0, 1)
        data[0x480:0x48E] = b"GetDLLVersion\0"
        data[0x490:0x49D] = b"GetFilmstrip\0"
        self.clz = b"[Add Clothing]\r\nHat\r\n#2.A\r\nDOG.bmp 1\r\n#1\r\nCAT.bmp 1\r\n##\r\nend\r\n"
        data[0x800:0x800 + len(self.clz)] = self.clz
        self.bitmap = bitmap_fixture()
        data[0x1000:0x1000 + len(self.bitmap)] = self.bitmap
        self.path.write_bytes(data)
        self.common.write_bytes(data)
        self.selected = PeFile(self.path)
        self.shared = PeFile(self.common)
        self.selected.resources = [Resource("CLZ", "TEST_HAT", "1033", 0x800, len(self.clz)),
                                   Resource("BMP", "DOG", "1033", 0x1000, len(self.bitmap))]
        self.shared.resources = [Resource("BMP", "CAT", "1033", 0x1000, len(self.bitmap)),
                                 Resource("BMP", "UNREFERENCED", "1033", 0x1000, len(self.bitmap))]
        self.calls = []

    def pe(self, path):
        self.calls.append(path)
        if path == self.path:
            return self.selected
        if path == self.common:
            return self.shared
        raise AssertionError(f"unexpected container {path}")


class NativeClothingResourcesTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.store = Store(Path(self.temporary.name))

    def packet(self):
        return native_clothing_resource_packet(self.store, self.store.identity)

    def change(self, offset, fmt, *values):
        data = bytearray(self.store.selected.data)
        struct.pack_into(fmt, data, offset, *values)
        self.store.selected.data = bytes(data)

    def test_catalog_has_stable_allowlisted_identity_and_original_container_digest(self):
        packet = native_clothing_catalog(self.store)
        self.assertEqual(packet, {"version": 1, "scope": "clothing-catalog", "clothes": [{
            "id": self.store.identity, "name": "Test Hat", "container": "Clothes/Test Hat.clo",
            "size": len(self.store.selected.data), "sha256": sha256(self.store.selected.data).hexdigest()}]})
        self.assertEqual(self.store.calls, [self.store.path])

    def test_all_conditional_resources_preserve_bytes_and_native_module_order(self):
        packet = self.packet()
        self.assertEqual((packet["version"], packet["scope"], packet["clothingId"]),
                         (1, "clothing-resources", self.store.identity))
        self.assertEqual([m["container"] for m in packet["modules"]], ["Clothes/Test Hat.clo", "Petz 5 Rez.dll"])
        self.assertEqual([[r["name"] for r in m["resources"]] for m in packet["modules"]],
                         [["TEST_HAT", "DOG"], ["CAT", "UNREFERENCED"]])
        self.assertEqual(base64.b64decode(packet["modules"][0]["resources"][0]["encoded"]), self.store.clz)
        for module, pe in zip(packet["modules"], [self.store.selected, self.store.shared], strict=True):
            for row in module["resources"]:
                source = pe.data[row["offset"]:row["offset"] + row["size"]]
                self.assertEqual(base64.b64decode(row["encoded"]), source)
                self.assertEqual(row["sha256"], sha256(source).hexdigest())

    def test_loose_downloaded_textures_are_distinct_files_with_exact_bytes(self):
        directory = self.store.resource_root / "Downloaded_Textures"
        directory.mkdir()
        (directory / "CottonGreen.bmp").write_bytes(self.store.bitmap)
        row, = self.packet()["looseTextures"]
        self.assertEqual(row["container"], "Downloaded_Textures/CottonGreen.bmp")
        self.assertEqual(base64.b64decode(row["encoded"]), self.store.bitmap)
        self.assertEqual(row["sha256"], sha256(self.store.bitmap).hexdigest())
        self.assertNotIn("offset", row)
        self.assertNotIn("type", row)
        self.assertEqual(len(self.packet()["modules"]), 2)
        (directory / "CottonGreen.bmp").write_bytes(b"invalid")
        with self.assertRaises(AssetError):
            self.packet()

    def test_loose_texture_budget_and_link_guard(self):
        directory = self.store.resource_root / "Downloaded_Textures"
        directory.mkdir()
        path = directory / "CottonGreen.bmp"
        path.write_bytes(self.store.bitmap)
        base_size = sum(row["size"] for module in self.packet()["modules"] for row in module["resources"])
        with patch("server.petz.native_clothing_resources.MAX_TOTAL_BYTES", base_size):
            with self.assertRaisesRegex(AssetError, "budget"):
                self.packet()
        original = Path.is_symlink
        with patch.object(Path, "is_symlink", lambda value: value == path or original(value)):
            with self.assertRaisesRegex(AssetError, "escaped"):
                self.packet()

    def test_exports_are_file_backed_metadata_with_exact_case_and_digest(self):
        exports = self.packet()["modules"][0]["exports"]
        self.assertEqual(exports, [{"name": "GetDLLVersion", "ordinal": 1, "rva": 0x1800, "offset": 0xA00},
                                   {"name": "GetFilmstrip", "ordinal": 2, "rva": 0x1801, "offset": 0xA01}])
        expected = sha256(json.dumps(exports, separators=(",", ":"), ensure_ascii=True).encode()).hexdigest()
        self.assertEqual(self.packet()["modules"][0]["exportsSha256"], expected)
        # Valid absence must remain absence so479470 takes its missing-export path.
        self.change(248, "<II", 0, 0)
        self.assertEqual(self.packet()["modules"][0]["exports"], [])

    def test_unknown_and_traversal_ids_fail_before_pe_access(self):
        for identity in [None, [], True, "", "../Clothes/Test Hat.clo", "clothing-" + "0" * 16]:
            with self.subTest(identity=identity), self.assertRaisesRegex(AssetError, "Unknown clothing"):
                native_clothing_resource_packet(self.store, identity)
        self.assertEqual(self.store.calls, [])

    def test_duplicate_resource_names_and_language_variants_fail(self):
        initial = self.store.selected.resources[:]
        for name, language in [("TEST_HAT", "1033"), ("test_hat", "1031")]:
            self.store.selected.resources = initial + [Resource("CLZ", name, language, 0x800, len(self.store.clz))]
            with self.subTest(name=name), self.assertRaisesRegex(AssetError, "Duplicate"):
                self.packet()
        self.store.selected.resources = initial
        self.store.shared.resources.append(Resource("BMP", "cat", "0", 0x1000, len(self.store.bitmap)))
        with self.assertRaisesRegex(AssetError, "Duplicate"):
            self.packet()

    def test_resource_bounds_languages_images_and_missing_clz_are_rejected(self):
        original = self.store.selected.resources[:]
        for resource in [Resource("CLZ", "BAD", "1033", -1, 8), Resource("CLZ", "BAD", "65536", 0x800, 8),
                         Resource("CLZ", "BAD", "1033", 8190, 8), Resource("CLZ", "BAD", "1033", 0x800, True),
                         Resource("BMP", "BAD", "1033", 0x800, len(self.store.clz))]:
            self.store.selected.resources = [resource]
            with self.subTest(resource=resource), self.assertRaises(AssetError):
                self.packet()
        self.store.selected.resources = original[1:]
        with self.assertRaisesRegex(AssetError, "no original CLZ"):
            self.packet()

    def test_malformed_export_tables_names_ordinals_and_targets_are_rejected(self):
        initial = self.store.selected.data
        for offset, fmt, values in [(248, "<II", (0x1200, 4)), (0x414, "<I", (4097,)),
                                    (0x418, "<I", (4097,)), (0x460, "<I", (0xFFFF0000,)),
                                    (0x464, "<I", (0x1280,)), (0x470, "<H", (2,)),
                                    (0x450, "<I", (0,)), (0x450, "<I", (0xFFFF0000,)),
                                    (0x450, "<I", (0x1280,)), (0x480, "<B", (0xFF,))]:
            self.store.selected.data = initial
            self.change(offset, fmt, *values)
            with self.subTest(offset=offset, values=values), self.assertRaises(AssetError):
                self.packet()

    def test_export_aliases_preserve_real_shared_targets(self):
        self.change(0x472, "<H", 0)
        entries = self.packet()["modules"][0]["exports"]
        self.assertEqual(entries[1], {"name": "GetFilmstrip", "ordinal": 1, "rva": 0x1800, "offset": 0xA00})

    def test_budgets_and_escaped_common_container_are_explicit(self):
        for constant, limit in [("MAX_RESOURCE_BYTES", 1), ("MAX_TOTAL_BYTES", 1), ("MAX_MODULE_BYTES", 1),
                                ("MAX_RESOURCES", 0), ("MAX_CLOTHING_MODULES", 0)]:
            with self.subTest(constant=constant), patch(f"server.petz.native_clothing_resources.{constant}", limit):
                with self.assertRaises(AssetError):
                    self.packet()
        with patch.object(Path, "is_symlink", return_value=True):
            with self.assertRaisesRegex(AssetError, "escaped"):
                self.packet()


@unittest.skipUnless(game_file("manifest.json").exists(), "Imported project resources unavailable")
class ImportedNativeClothingResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()

    def test_catalog_matches_the_verified_imported_inventory(self):
        catalog = native_clothing_catalog(self.assets)
        expected = sorted((self.assets.resource_root / "Clothes").glob("*.clo"))
        self.assertEqual(len(catalog["clothes"]), len(expected))
        self.assertGreaterEqual(len(expected), 187)
        for row, path in zip(catalog["clothes"], expected, strict=True):
            self.assertEqual(row["id"], "clothing-" + sha256(path.name.lower().encode()).hexdigest()[:16])
            self.assertEqual(row["sha256"], sha256(path.read_bytes()).hexdigest())

    def test_original_bowler_antlers_reindeer_argyle_exports_and_all_bmp_owners(self):
        for filename, resource_name, digest in [
            ("Bowler Hat.clo", "CLOT_HATBOWLER", "3d71f4764a1b2c1b55274864bfbd39e7386f20347dfa1d2b19fda2e2c0e47213"),
            ("Antlers.clo", "CLOT_HATANTLERS", "d6e94a9680a8272fa7068dbee8340f03fbe4149872163a64702dfe04e9051766"),
            ("Reindeer Sweater.clo", "CLOT_SWEATERREINDEER", "018d4a8def13ef955353fcd351ed6fb828ada0b32c214141b09a83c25aa4f4fd"),
            ("Argyle Sweater.clo", "CLOT_SWEATERARGILE", "cac2e75b25b0a1bfa47a4d9cb5e62d28e360496b0abbc399c001e9ce292d8d28"),
        ]:
            with self.subTest(filename=filename):
                identity = "clothing-" + sha256(filename.lower().encode()).hexdigest()[:16]
                packet = native_clothing_resource_packet(self.assets, identity)
                selected, common = packet["modules"]
                clz = next(row for row in selected["resources"] if row["name"] == resource_name)
                self.assertEqual(clz["sha256"], digest)
                self.assertEqual([row["name"] for row in selected["exports"]],
                                 ["GetDLLVersion", "GetFilmstrip", "GetLoadInfo", "GetSprite"])
                self.assertTrue({"HAIR4", "HAIR10"} <= {row["name"] for row in common["resources"]})
                for module in packet["modules"]:
                    pe = self.assets.pe(self.assets.resource_root.joinpath(*module["container"].split("/")))
                    expected = {(r.kind, r.name) for r in pe.resources if r.kind == "BMP" or
                                (module is selected and r.kind == "CLZ")}
                    self.assertEqual({(r["type"], r["name"]) for r in module["resources"]}, expected)
                    for row in module["resources"]:
                        self.assertEqual(base64.b64decode(row["encoded"]), pe.data[row["offset"]:row["offset"] + row["size"]])
                if filename.startswith("Argyle"):
                    self.assertIn("ARGILE", {row["name"] for row in selected["resources"]})


if __name__ == "__main__":
    unittest.main()
