import base64
from hashlib import sha256
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from server.petz.assets import AssetError, AssetStore, Resource
from server.petz.import_assets import load_project_assets
from server.petz.native_texture_resources import native_texture_resource_packet
from server.petz.textures import MissingTextureError, TextureLibrary
from tests.petz.fixtures.resource_pe import resource_pe
from tests.petz.native_texture_packet import prefer_verified_texture_modules
from tools.petz.assets.source import SourcePath, game_file


def bitmap_fixture():
    colors = b"".join(bytes((i, i, i, 0)) for i in range(256))
    pixels = bytes((4, 5, 6, 0, 1, 2, 3, 0))
    header = struct.pack("<IiiHH6I", 40, 3, 2, 1, 8, 0, 8, 0, 0, 256, 0)
    return struct.pack("<2sIHHI", b"BM", 1086, 0, 0, 1078) + header + colors + pixels


class Store:
    def __init__(self):
        self.resource_root = Path("authored-textures") / "Resource"
        self.breed_id = "cat-" + sha256(b"test.cat").hexdigest()[:16]
        self.breed_path = self.resource_root / "Catz" / "Test.cat"
        self.breeds = {self.breed_id: ("cat", self.breed_path)}
        self.rows = ["coat.bmp 1", "coat.bmp 0"]
        self.data = b"prefix" + bitmap_fixture()
        self.resources = [Resource("BMP", "COAT", "1033", 6, len(self.data) - 6)]
        self.calls = []

    def breed_definition(self, breed_id):
        return None, {"texture list": self.rows}

    def pe(self, path):
        self.calls.append(path)
        return SimpleNamespace(data=self.data, resources=self.resources if path == self.breed_path else [])


class NativeTextureResourcesTests(unittest.TestCase):
    def test_original_bytes_provenance_order_and_repeated_declarations(self):
        store = Store()
        packet = native_texture_resource_packet(store, store.breed_id)
        self.assertEqual(packet["breedId"], store.breed_id)
        self.assertEqual([item["container"] for item in packet["modules"]],
                         ["Catz/Test.cat", "Catz 5 Rez.dll", "Petz 5 Rez.dll"])
        self.assertEqual([item["index"] for item in packet["textures"]], [0, 1])
        module = packet["modules"][0]
        self.assertEqual(module["sha256"], sha256(store.data).hexdigest())
        self.assertEqual(len(module["resources"]), 1)
        resource = module["resources"][0]
        self.assertEqual(base64.b64decode(resource["encoded"]), bitmap_fixture())
        self.assertEqual((resource["type"], resource["name"], resource["language"], resource["offset"]),
                         ("BMP", "COAT", "1033", 6))
        self.assertEqual(resource["sha256"], sha256(bitmap_fixture()).hexdigest())

    def test_texture_library_access_does_not_render_or_create_files(self):
        library = TextureLibrary.__new__(TextureLibrary)
        library.assets = Store()
        with patch.object(TextureLibrary, "clip", side_effect=AssertionError("PNG conversion forbidden")):
            self.assertEqual(library.native_resources(library.assets.breed_id),
                             native_texture_resource_packet(library.assets, library.assets.breed_id))

    def test_unknown_ids_fail_before_resource_access(self):
        store = Store()
        for value in ("../Petz 5.exe", "", None, True, []):
            with self.subTest(value=value), self.assertRaisesRegex(AssetError, "Unknown breed"):
                native_texture_resource_packet(store, value)
        self.assertEqual(store.calls, [])

    def test_missing_resource_and_unsupported_type_are_explicit(self):
        store = Store()
        store.resources = [Resource("PNG", "COAT", "1033", 6, len(store.data) - 6)]
        with self.assertRaisesRegex(MissingTextureError, "COAT"):
            native_texture_resource_packet(store, store.breed_id)

    def test_duplicate_identity_including_language_and_case_is_rejected(self):
        for name, language in (("COAT", "1033"), ("coat", "0"), ("COAT", "1031")):
            store = Store()
            store.resources.append(Resource("BMP", name, language, 6, len(store.data) - 6))
            with self.subTest(name=name, language=language), self.assertRaisesRegex(AssetError, "Duplicate"):
                native_texture_resource_packet(store, store.breed_id)

    def test_bad_resource_bounds_language_and_image(self):
        for offset, size, language in ((-1, 10, "1033"), (6, 0, "1033"),
                                       (6, 9999, "1033"), (6, True, "1033"),
                                       (6, 1086, "locale"), (6, 1086, "65536"), (6, 1086, None)):
            store = Store()
            store.resources = [Resource("BMP", "COAT", language, offset, size)]
            with self.subTest(offset=offset, size=size, language=language), self.assertRaises(AssetError):
                native_texture_resource_packet(store, store.breed_id)
        store = Store()
        store.data = store.data[:6] + b"\0" * 1086
        with self.assertRaises(AssetError):
            native_texture_resource_packet(store, store.breed_id)

    def test_bounded_packet_and_name(self):
        store = Store()
        for constant, limit in (("MAX_RESOURCE_BYTES", 1085), ("MAX_TOTAL_BYTES", 1085),
                                ("MAX_RESOURCES", 0), ("MAX_MODULE_BYTES", 100)):
            with self.subTest(constant=constant), patch(f"server.petz.native_texture_resources.{constant}", limit):
                with self.assertRaises(AssetError):
                    native_texture_resource_packet(store, store.breed_id)
        store.rows = ["a" * 124 + ".bmp 1"]
        with self.assertRaisesRegex(AssetError, "ANSI"):
            native_texture_resource_packet(store, store.breed_id)

    def test_no_container_escape_or_undeclared_resources(self):
        store = Store()
        store.resources.append(Resource("BMP", "UNDECLARED", "1033", 6, 1086))
        packet = native_texture_resource_packet(store, store.breed_id)
        self.assertEqual(len(packet["modules"][0]["resources"]), 1)
        store.breeds[store.breed_id] = ("cat", store.resource_root.parent / "Other.cat")
        with self.assertRaisesRegex(AssetError, "escaped"):
            native_texture_resource_packet(store, store.breed_id)

    def test_dib_bytes_are_not_wrapped_or_reencoded(self):
        store = Store()
        store.data = bitmap_fixture()[14:]
        store.resources = [Resource("BMP", "COAT", "1033", 0, len(store.data))]
        packet = native_texture_resource_packet(store, store.breed_id)
        self.assertEqual(base64.b64decode(packet["modules"][0]["resources"][0]["encoded"]), store.data)

    def test_empty_texture_list_is_valid(self):
        store = Store()
        store.rows = []
        packet = native_texture_resource_packet(store, store.breed_id)
        self.assertEqual(packet["textures"], [])
        self.assertTrue(all(module["resources"] == [] for module in packet["modules"]))


class InstalledTextureModuleResolverTests(unittest.TestCase):
    def setUp(self):
        temp = Path(self.enterContext(TemporaryDirectory()))
        self.installation, tree = temp / "installation", temp / "tree"
        relative, module = "Resource/Catz/Test.cat", "breeds/catz/Test"
        self.expected, _ = resource_pe({(10, 17): b"authored exact"})
        self.original = self.installation / relative
        self.original.parent.mkdir(parents=True)
        self.original.write_bytes(self.expected)
        record = {"install": relative, "tree": module, "origin": "installation",
                  "size": len(self.expected), "sha256": sha256(self.expected).hexdigest()}
        document = tree / module / "module.json"
        document.parent.mkdir(parents=True)
        document.write_text(json.dumps(record), encoding="utf-8")
        self.rebuild = Mock(return_value=self.expected)
        source = SimpleNamespace(game=tree, modules={relative: record}, read=self.rebuild)
        self.path = SourcePath(source, relative)
        self.assets = AssetStore.__new__(AssetStore)
        prefer_verified_texture_modules(self.assets, self.installation)

    def test_exact_installation_module_is_parsed_without_rebuilding(self):
        pe = self.assets.pe(self.path)
        self.assertEqual(pe.data, self.expected)
        self.assertEqual(pe.get("10", "17"), b"authored exact")
        self.rebuild.assert_not_called()

    def test_same_size_changed_installation_module_falls_back_to_verified_tree(self):
        changed, _ = resource_pe({(10, 17): b"authored other"})
        self.assertEqual(len(changed), len(self.expected))
        self.assertNotEqual(sha256(changed).digest(), sha256(self.expected).digest())
        self.original.write_bytes(changed)
        pe = self.assets.pe(self.path)
        self.assertEqual(pe.data, self.expected)
        self.assertEqual(pe.get("10", "17"), b"authored exact")
        self.rebuild.assert_called_once_with(self.path.as_posix())


class ImportedNativeTextureResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not game_file("manifest.json").exists():
            raise unittest.SkipTest("Imported project resources unavailable")
        cls.assets = load_project_assets()

    def test_real_cat_and_dog_resources_match_imported_pe_slices(self):
        for species in ("cat", "dog"):
            breed_id = next(key for key, (kind, _) in self.assets.breeds.items() if kind == species)
            with self.subTest(breed_id=breed_id):
                packet = native_texture_resource_packet(self.assets, breed_id)
                self.assertTrue(packet["textures"])
                found = 0
                for module in packet["modules"]:
                    pe = self.assets.pe(self.assets.resource_root.joinpath(*module["container"].split("/")))
                    self.assertEqual(module["sha256"], sha256(pe.data).hexdigest())
                    for resource in module["resources"]:
                        found += 1
                        source = pe.data[resource["offset"]:resource["offset"] + resource["size"]]
                        self.assertEqual(source, base64.b64decode(resource["encoded"]))
                        self.assertEqual(sha256(source).hexdigest(), resource["sha256"])
                        self.assertEqual(source[:2], b"BM")
                self.assertGreater(found, 0)


if __name__ == "__main__":
    unittest.main()
