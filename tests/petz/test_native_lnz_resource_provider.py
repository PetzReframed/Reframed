import base64
from hashlib import sha256
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, Resource
from server.petz.native_texture_resources import native_lnz_resource_packet, native_texture_resource_packet
from server.petz.textures import TextureLibrary


class Store:
    def __init__(self):
        self.resource_root = Path(__file__).resolve().parent / "Resource"
        self.breed_id = "cat-" + sha256(b"test.cat").hexdigest()[:16]
        self.breed_path = self.resource_root / "Catz" / "Test.cat"
        self.breeds = {self.breed_id: ("cat", self.breed_path)}
        self.modules = {}
        self.set_module("Catz/Test.cat", [
            ("ADULT", b"[Default Linez File]\r\n\\ptzfiles\\cat\\master.lnz\r\n\r\n"
                      b"[Little one]\r\nkit.lnz\r\n\r\n[Ballz Info]\r\n1\r\n"),
            ("KIT", b"[Default Linez File]\r\nadult.lnz\r\n")])
        self.set_module("Catz 5 Rez.dll", [("MASTER", b"[Species]\r\n1\r\n")])
        self.set_module("Petz 5 Rez.dll", [("UNUSED", b"[Other]\r\n0\r\n")])
        self.calls = []

    def set_module(self, container, rows):
        data, resources = b"prefix", []
        for name, raw in rows:
            resources.append(Resource("LNZ", name, "1033", len(data), len(raw)))
            data += raw
        self.modules[container] = SimpleNamespace(data=data, resources=resources)

    def breed_definition(self, breed_id):
        return None, {"texture list": []}

    def pe(self, path):
        self.calls.append(path)
        return self.modules[path.relative_to(self.resource_root).as_posix()]


class NativeLnzResourceProviderTests(unittest.TestCase):
    def test_exact_original_bytes_hashes_and_bounded_dependency_closure(self):
        store = Store()
        packet = native_lnz_resource_packet(store, store.breed_id)
        self.assertEqual((packet["version"], packet["scope"], packet["lnz"]),
                         (1, "breed-lnz-resources", {"entry": "ADULT.lnz"}))
        self.assertEqual([[r["name"] for r in m["resources"]] for m in packet["modules"]],
                         [["ADULT", "KIT"], ["MASTER"], []])
        for module in packet["modules"]:
            pe = store.modules[module["container"]]
            self.assertEqual(module["sha256"], sha256(pe.data).hexdigest())
            for resource in module["resources"]:
                raw = pe.data[resource["offset"]:resource["offset"] + resource["size"]]
                self.assertEqual(base64.b64decode(resource["encoded"]), raw)
                self.assertEqual(resource["sha256"], sha256(raw).hexdigest())
                self.assertEqual((resource["type"], resource["language"]), ("LNZ", "1033"))
        library = TextureLibrary.__new__(TextureLibrary)
        library.assets = store
        self.assertEqual(library.native_lnz_resources(store.breed_id), packet)
        self.assertEqual(native_texture_resource_packet(store, store.breed_id)["scope"], "breed-texture-list")
        self.assertEqual(native_texture_resource_packet(store, store.breed_id)["modules"][0]["resources"], [])

    def test_common_module_dependency_is_included_but_unrelated_resources_are_not(self):
        store = Store()
        store.set_module("Catz 5 Rez.dll", [("MASTER", b"[Default Linez File]\r\ncommon.lnz\r\n")])
        store.set_module("Petz 5 Rez.dll", [("COMMON", b"[Species]\r\n1\r\n"), ("OTHER", b"unused")])
        packet = native_lnz_resource_packet(store, store.breed_id)
        self.assertEqual([r["name"] for r in packet["modules"][2]["resources"]], ["COMMON"])

    def test_unknown_ids_and_container_escape_never_open_untrusted_paths(self):
        store = Store()
        for value in ("../Petz 5.exe", None, [], True, "cat-0000000000000000"):
            with self.subTest(value=value), self.assertRaisesRegex(AssetError, "Unknown breed"):
                native_lnz_resource_packet(store, value)
        self.assertEqual(store.calls, [])
        store.breeds[store.breed_id] = ("cat", store.resource_root.parent / "Other.cat")
        with self.assertRaisesRegex(AssetError, "escaped"):
            native_lnz_resource_packet(store, store.breed_id)

    def test_missing_ambiguous_cyclic_and_unprovable_inputs_fail(self):
        variants = [
            [("ADULT", b"[Ballz Info]\n1\n\n[Default Linez File]\nmissing.lnz\n")],
            [("ADULT", b"[Ballz Info]\n1\n\n[Default Linez File]\nadult.lnz\n")],
            [("ADULT", b"[Ballz Info]\n1\n"), ("OTHER", b"[Ballz Info]\n2\n")],
            [("ADULT", b"[Ballz Info]\n1\n"), ("adult", b"[Other]\n2\n")],
            [("ADULT", b"[Ballz Info]\n1\n\n[Default Linez File]\n#2\nmaster.lnz\n")],
            [("ADULT", b"[Ballz Info]\n#2\n1\n\n[Default Linez File]\nmaster.lnz\n")],
            [("ADULT", b"[Ballz Info]\n1\n\n[Default Linez File]\nmaster.lnz ;comment\n")],
            [("ADULT", b"[Ballz Info]\n1\n\n[Default Linez File]\n../master.lnz\n")],
            [("ADULT", b"[Ballz Info]\n1\n\n[Little one]\nmaster.lnz \n")],
            [("ADULT", b"[Ballz Info]\n1\0")],
            [("ADULT", b"[Ballz Info]\n\x80")],
            [("ADULT", b"[Ballz Info\n1")],
        ]
        for rows in variants:
            store = Store()
            store.set_module("Catz/Test.cat", rows)
            with self.subTest(rows=rows), self.assertRaises(AssetError):
                native_lnz_resource_packet(store, store.breed_id)

    def test_bounds_language_and_budgets(self):
        for offset, size, language in ((-1, 1, "1033"), (6, 999999, "1033"), (6, True, "1033"),
                                       (6, 1, "65536"), (6, 1, "english")):
            store = Store()
            store.modules["Catz/Test.cat"].resources[0] = Resource("LNZ", "ADULT", language, offset, size)
            with self.subTest(offset=offset, size=size, language=language), self.assertRaises(AssetError):
                native_lnz_resource_packet(store, store.breed_id)
        for constant in ("MAX_RESOURCE_BYTES", "MAX_TOTAL_BYTES", "MAX_RESOURCES", "MAX_MODULE_BYTES"):
            store = Store()
            with self.subTest(constant=constant), patch(f"server.petz.native_texture_resources.{constant}", 1):
                with self.assertRaises(AssetError):
                    native_lnz_resource_packet(store, store.breed_id)


class ImportedNativeLnzResourceProviderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from server.petz.import_assets import load_project_assets
        from tools.petz.assets.source import game_file

        if not game_file("manifest.json").exists():
            raise unittest.SkipTest("Imported resources unavailable")
        cls.assets = load_project_assets()

    def test_real_original_cat_and_dog_entries_and_master_slices(self):
        assets = self.assets
        fixtures = [
            ("cat-767cdc04a0d124a6", "AC", "119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b",
             "CATMASTER", "374ef03789d5dd6a1e5e7bba4a2be904c31f809fe3c48cb1ed724c454444bd7c"),
            ("dog-64e67c6150fb4a17", "BD", "8bc48c882452663ac8a027ce851de3f0365b0773c670d884aa4f3a0d1f42bf53",
             "DOGMASTER", "3ea6eb93e2238448d13cf7122de6b4db66d39c209c07c68c303c8a86d49dae01"),
        ]
        for breed_id, entry, digest, master, master_digest in fixtures:
            with self.subTest(breed_id=breed_id):
                packet = native_lnz_resource_packet(assets, breed_id)
                self.assertEqual(packet["lnz"]["entry"], entry + ".lnz")
                resources = {r["name"]: r for m in packet["modules"] for r in m["resources"] if r["type"] == "LNZ"}
                self.assertEqual(resources[entry]["sha256"], digest)
                self.assertEqual(resources[master]["sha256"], master_digest)
                for module in packet["modules"]:
                    pe = assets.pe(assets.resource_root.joinpath(*module["container"].split("/")))
                    for resource in module["resources"]:
                        self.assertEqual(base64.b64decode(resource["encoded"]),
                                         pe.data[resource["offset"]:resource["offset"] + resource["size"]])
                old = native_texture_resource_packet(assets, breed_id)
                for module in packet["modules"]:
                    module["resources"] = [r for r in module["resources"] if r["type"] == "BMP"]
                packet.pop("lnz")
                packet["scope"] = "breed-texture-list"
                self.assertEqual(packet, old)


if __name__ == "__main__":
    unittest.main()
