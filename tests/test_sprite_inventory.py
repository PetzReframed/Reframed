import csv
from hashlib import sha256
from io import StringIO
import json
import math
import os
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

from petz.assets import AssetError, PeFile
from petz.scp import command_table
from tests.test_assets import synthetic_pe
from tools.export_sprite_inventory import (
    OUTPUT, WORKBOOK, build_inventory, class_metadata, deleting_destructor, engine_sprite_bases, export_inventory,
    named_exports, primary_sprite_metadata, vtable_slots, workbook_columns,
)


def sprite_fixture(image_base=0x400000):
    data = synthetic_pe()
    struct.pack_into("<I", data, 180, image_base)
    struct.pack_into("<I", data, 412, 0x60000020)

    def va(offset):
        return image_base + 4096 + offset - 512

    for offset, name in ((660, b".?AVSprite_Test@@\0"), (704, b".?AVToySprite@@\0")):
        struct.pack_into("<II", data, offset, va(1008), 0)
        data[offset + 8:offset + 8 + len(name)] = name
    struct.pack_into("<IIIII", data, 752, 0, 0, 0, va(660), va(776))
    struct.pack_into("<IIII", data, 776, 0, 0, 2, va(792))
    struct.pack_into("<II", data, 792, va(800), va(824))
    struct.pack_into("<IIiiiI", data, 800, va(660), 1, 0, -1, 0, 0)
    struct.pack_into("<IIiiiI", data, 824, va(704), 0, 0, -1, 0, 0)
    struct.pack_into("<II", data, 856, va(752), va(1008))
    data[1008] = 0xC3
    return data


def engine_fixture():
    data = sprite_fixture()
    data.extend(b"\0" * (4096 - len(data)))
    struct.pack_into("<I", data, 208, 0x4000)
    struct.pack_into("<I", data, 384, 0x2000)
    struct.pack_into("<I", data, 392, len(data) - 512)

    def va(offset):
        return 0x400000 + 4096 + offset - 512

    struct.pack_into("<IIIII", data, 1024, 0, 0x30, 0, va(660), va(776))
    struct.pack_into("<III", data, 1048, va(1024), va(1009), 0)
    struct.pack_into("<IIIII", data, 1080, 0, 0, 0, va(704), va(1100))
    struct.pack_into("<IIII", data, 1100, 0, 0, 1, va(1116))
    struct.pack_into("<I", data, 1116, va(824))
    struct.pack_into("<III", data, 1120, va(1080), va(1010), 0)
    struct.pack_into("<III", data, 860, va(1008), va(1009), 0)
    data[1009:1011] = b"\xc3\xc3"
    return data


def deletion_fixture():
    data = engine_fixture()
    wrapper = bytes.fromhex(
        "56 8b f1 e8 00 00 00 00 8d 8e 30 00 00 00 e8 00 00 00 00 "
        "f6 44 24 08 01 74 09 56 e8 00 00 00 00 83 c4 04 8b c6 5e c2 04 00")
    data[2300:2300 + len(wrapper)] = wrapper
    struct.pack_into("<I", data, 860, 0x4016FC)
    for position, target in ((3, 0x4011F0), (14, 0x4011F1), (27, 0x4011F2)):
        struct.pack_into("<i", data, 2300 + position + 1, target - (0x4016FC + position + 5))
    return data


def add_exports(data, entries):
    def rva(offset):
        return 4096 + offset - 512

    struct.pack_into("<II", data, 248, rva(1400), 100)
    struct.pack_into("<IIHHIIIIIII", data, 1400, 0, 0, 0, 0, 0, 17,
                     len(entries), len(entries), rva(1520), rva(1600), rva(1680))
    cursor = 1800
    for index, (name, target) in enumerate(entries):
        struct.pack_into("<I", data, 1520 + index * 4, target)
        struct.pack_into("<I", data, 1600 + index * 4, rva(cursor))
        struct.pack_into("<H", data, 1680 + index * 2, index)
        encoded = name.encode("ascii") + b"\0"
        data[cursor:cursor + len(encoded)] = encoded
        cursor += len(encoded)


def imported_symbols(pe, image_base):
    def read(rva, fmt):
        return struct.unpack_from(fmt, pe.data, pe.rva_offset(rva, struct.calcsize(fmt)))

    def text(rva):
        offset = pe.rva_offset(rva, 1)
        return pe.data[offset:pe.data.index(0, offset)].decode("ascii")

    header = struct.unpack_from("<I", pe.data, 60)[0]
    directory = struct.unpack_from("<I", pe.data, header + 128)[0]
    result = {}
    while True:
        original, stamp, chain, name, iat = read(directory, "<5I")
        if not any((original, stamp, chain, name, iat)):
            return result
        index = 0
        while entry := read((original or iat) + index * 4, "<I")[0]:
            symbol = entry & 0xFFFF if entry & 0x80000000 else text(entry + 2)
            result[image_base + iat + index * 4] = (text(name), symbol)
            index += 1
        directory += 20


def imported_executable_target(pe, image_base, imports, exports, target):
    offset = pe.rva_offset(target - image_base, 6)
    if pe.data[offset:offset + 2] != b"\xff\x25":
        return None
    dll, ordinal = imports[struct.unpack_from("<I", pe.data, offset + 2)[0]]
    if dll.lower() == "petz 5.exe" and isinstance(ordinal, int):
        return exports[ordinal]
    return None


class SpriteInventoryTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.game = self.root / "game"
        (self.game / "Resource").mkdir(parents=True)
        self.exe = self.game / "Petz 5.exe"
        self.data = sprite_fixture()
        self.exe.write_bytes(self.data)
        self.workbook = self.root / "reference.tsv"
        self.workbook.write_text(
            "cell\ttype\tvalue\tformula\nD1\ts\tSprite_Test\t\nE1\ts\tSprite_Test\t\n"
            "F1\ts\tSprite Test\t\nD3\tn\t0.0\t\nC3\ts\tType\t\n", encoding="utf-8")

    def metadata(self, data=None):
        self.exe.write_bytes(self.data if data is None else data)
        return primary_sprite_metadata(PeFile(self.exe))

    def test_recovers_qualified_addresses_without_assuming_raw_offsets_equal_rvas(self):
        for base in (0x400000, 0x10000000):
            with self.subTest(base=base):
                result = self.metadata(sprite_fixture(base))
                self.assertEqual(result["imageBase"], f"{base:#010x}")
                self.assertEqual(len(result["types"]), 1)
                entry = result["types"][0]
                self.assertEqual(entry["name"], "Sprite_Test")
                self.assertEqual(entry["fileOffset"], 660)
                self.assertEqual(entry["typeDescriptor"], f"{base + 4244:#010x}")
                table, = entry["primaryTables"]
                self.assertEqual(table["locator"], f"{base + 4336:#010x}")
                self.assertEqual(table["directBases"], ["ToySprite"])
                self.assertEqual([row["name"] for row in table["hierarchy"]], ["Sprite_Test", "ToySprite"])
                self.assertEqual(table["vtables"], [{"address": f"{base + 4444:#010x}",
                                                     "firstFunction": f"{base + 4592:#010x}"}])
                self.assertEqual(table["hierarchy"][1]["vbtableDisplacement"], -1)

    def test_missing_primary_table_remains_unresolved_not_invented_from_class_name(self):
        for offset, value in ((756, 12), (860, 0), (412, 0x40000040)):
            with self.subTest(offset=offset):
                data = self.data[:]
                struct.pack_into("<I", data, offset, value)
                result = self.metadata(data)
                self.assertEqual(result["types"][0]["name"], "Sprite_Test")
                self.assertEqual(result["types"][0]["primaryTables"], [])

    def test_bad_hierarchy_signature_count_pointer_root_and_subtree_fail(self):
        for offset, value in ((776, 1), (784, 0), (784, 257), (788, 0xFFFFFFFF),
                              (800, 0x4010C0), (804, 0), (828, 2)):
            with self.subTest(offset=offset, value=value):
                data = self.data[:]
                struct.pack_into("<I", data, offset, value)
                with self.assertRaises(AssetError):
                    self.metadata(data)

    def test_base_name_must_be_supported_and_null_terminated(self):
        for offset in (712, 727):
            with self.subTest(offset=offset):
                data = self.data[:]
                data[offset] = ord("X")
                with self.assertRaisesRegex(AssetError, "RTTI type"):
                    self.metadata(data)

    def test_secondary_tables_are_opt_in_and_construction_tables_are_excluded(self):
        data = engine_fixture()
        before = self.metadata(data)
        result = class_metadata(PeFile(self.exe), {"Sprite_Test"}, include_secondary=True)["types"][0]
        self.assertEqual(result["primaryTables"], before["types"][0]["primaryTables"])
        secondary, = result["secondaryTables"]
        self.assertEqual(secondary["objectOffset"], 0x30)
        self.assertEqual(secondary["vtables"][0]["address"], "0x0040121c")
        struct.pack_into("<I", data, 1032, 4)
        self.exe.write_bytes(data)
        self.assertEqual(class_metadata(PeFile(self.exe), {"Sprite_Test"},
                                        include_secondary=True)["types"][0]["secondaryTables"], [])

    def test_named_exports_preserve_ordinals_forwarders_and_virtual_only_data(self):
        data = engine_fixture()
        add_exports(data, [("function", 4592), ("forwarded", 5044), ("data", 0x3000)])
        data[1460:1473] = b"other.symbol\0"
        self.exe.write_bytes(data)
        pe = PeFile(self.exe)
        self.assertEqual(named_exports(pe), [
            {"name": "function", "ordinal": 17, "address": "0x004011f0", "forwarder": None},
            {"name": "forwarded", "ordinal": 18, "address": "0x004013b4", "forwarder": "other.symbol"},
            {"name": "data", "ordinal": 19, "address": "0x00403000", "forwarder": None},
        ])
        with self.assertRaises(AssetError):
            pe.rva_offset(0x3000, 1)

    def test_malformed_named_exports_fail_explicitly(self):
        for offset, fmt, value in ((252, "<I", 39), (1680, "<H", 1),
                                   (1520, "<I", 0), (1520, "<I", 0x4000),
                                   (1600, "<I", 0xFFFFFFFF), (1800, "<B", 255)):
            with self.subTest(offset=offset, value=value):
                data = engine_fixture()
                add_exports(data, [("function", 4592)])
                struct.pack_into(fmt, data, offset, value)
                self.exe.write_bytes(data)
                with self.assertRaises(AssetError):
                    named_exports(PeFile(self.exe))

    def test_vtable_prefix_terminates_on_data_and_rejects_unbounded_code_entries(self):
        data = engine_fixture()
        self.exe.write_bytes(data)
        self.assertEqual(vtable_slots(PeFile(self.exe), 0x40115C), ([0x4011F0, 0x4011F1], 0))
        data.extend(struct.pack("<I", 0x4011F0) * 1024)
        struct.pack_into("<I", data, 392, len(data) - 512)
        self.exe.write_bytes(data)
        with self.assertRaisesRegex(AssetError, "1024-slot"):
            vtable_slots(PeFile(self.exe), 0x401E00)

    def test_engine_comparison_maps_secondary_members_but_does_not_count_data_as_methods(self):
        data = engine_fixture()
        add_exports(data, [
            ("??0Sprite_Test@@QAE@XZ", 4594),
            ("?RunUpdate@Sprite_Test@@UAEXXZ", 4593),
            ("?Helper@Sprite_Test@@IAEXXZ", 4592),
            ("?Static@Sprite_Test@@SAXXZ", 4594),
            ("??_7Sprite_Test@@6B@", 4444),
            ("??_8Sprite_Test@@7B@", 0x3000),
            ("?Foreign@ToySprite@@UAEXXZ", 4592),
        ])
        self.exe.write_bytes(data)
        item, = engine_sprite_bases(PeFile(self.exe))
        self.assertIsNone(item["deletingDestructor"])
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual(item["primaryComparison"], "executable-pointer-prefix")
        self.assertEqual(item["parentPrimarySlotCount"], 1)
        self.assertEqual([(s["slot"], s["function"], s["parentFunction"]) for s in item["primarySlotChanges"]],
                         [("0x0", "0x004011f0", "0x004011f2"), ("0x4", "0x004011f1", None)])
        members = {m["member"]: m for m in item["declaredExports"]}
        self.assertEqual({name: m["kind"] for name, m in members.items()},
                         {"constructor": "nonvirtual", "RunUpdate": "virtual", "Helper": "nonvirtual",
                          "Static": "static", "vftable": "vftable", "vbtable": "vbtable"})
        self.assertEqual(members["RunUpdate"]["vtableMatches"], [
            {"table": "0x0040115c", "objectOffset": 0, "slot": "0x4"},
            {"table": "0x0040121c", "objectOffset": 0x30, "slot": "0x0"},
        ])
        self.assertEqual(members["vbtable"]["vtableMatches"], [])
        for offset, value in ((832, 4), (836, 0), (1124, 0)):
            with self.subTest(offset=offset):
                changed = data[:]
                struct.pack_into("<I", changed, offset, value)
                self.exe.write_bytes(changed)
                unresolved, = engine_sprite_bases(PeFile(self.exe))
                self.assertEqual(unresolved["primaryComparison"], "primary-table-unresolved")
                self.assertIsNone(unresolved["primarySlotChanges"])

    def test_deletion_wrapper_decodes_signed_calls_and_relocated_addresses(self):
        for base in (0x400000, 0x10000000):
            with self.subTest(base=base):
                data = deletion_fixture()
                struct.pack_into("<I", data, 180, base)
                self.exe.write_bytes(data)
                self.assertEqual(deleting_destructor(PeFile(self.exe), base + 0x16FC), {
                    "wrapper": f"{base + 0x16FC:#010x}",
                    "destructor": f"{base + 0x11F0:#010x}",
                    "virtualBaseDestructor": f"{base + 0x11F1:#010x}",
                    "deallocator": f"{base + 0x11F2:#010x}", "virtualBaseOffset": 0x30,
                })

    def test_deletion_wrapper_requires_the_complete_known_instruction_shape(self):
        for position in (0, 1, 2, 3, 8, 9, 14, *range(19, 28), *range(32, 41)):
            with self.subTest(position=position):
                data = deletion_fixture()
                data[2300 + position] ^= 1
                self.exe.write_bytes(data)
                self.assertIsNone(deleting_destructor(PeFile(self.exe), 0x4016FC))
        data = deletion_fixture()
        data[4076:4096] = data[2300:2320]
        self.exe.write_bytes(data)
        self.assertIsNone(deleting_destructor(PeFile(self.exe), 0x401DEC))

    def test_recognized_deletion_wrapper_rejects_non_executable_call_targets(self):
        for position in (3, 14, 27):
            with self.subTest(position=position):
                data = deletion_fixture()
                struct.pack_into("<i", data, 2300 + position + 1, 0x403000 - (0x4016FC + position + 5))
                self.exe.write_bytes(data)
                with self.assertRaisesRegex(AssetError, "non-executable"):
                    deleting_destructor(PeFile(self.exe), 0x4016FC)

    def test_deletion_body_exports_remain_distinct_from_literal_vtable_matches(self):
        data = deletion_fixture()
        add_exports(data, [("??1Sprite_Test@@UAE@XZ", 4592)])
        self.exe.write_bytes(data)
        item, = engine_sprite_bases(PeFile(self.exe))
        deletion = item["deletingDestructor"]
        self.assertEqual(deletion["table"], "0x0040115c")
        self.assertEqual(deletion["slot"], "0x0")
        self.assertEqual(deletion["destructorExports"], ["??1Sprite_Test@@UAE@XZ"])
        member, = item["declaredExports"]
        self.assertEqual(member["member"], "destructor")
        self.assertEqual(member["kind"], "virtual")
        self.assertEqual(member["address"], deletion["destructor"])
        self.assertEqual(member["vtableMatches"], [])
        data = deletion_fixture()
        self.exe.write_bytes(data)
        item, = engine_sprite_bases(PeFile(self.exe))
        self.assertEqual(item["deletingDestructor"]["destructor"], "0x004011f0")
        self.assertEqual(item["deletingDestructor"]["destructorExports"], [])

    def test_workbook_keeps_duplicate_labels_coordinates_numeric_text_and_unknown_names(self):
        before = self.workbook.read_bytes()
        result = workbook_columns(self.workbook, {"Sprite_Test"})
        self.assertEqual(result["cellCount"], 5)
        self.assertEqual(result["sha256"], sha256(before).hexdigest())
        self.assertEqual([c["cell"] for c in result["columns"]], ["D1", "E1", "F1"])
        self.assertEqual([c["nativeClass"] for c in result["columns"]], ["Sprite_Test", "Sprite_Test", None])
        self.assertEqual([c["populatedCells"] for c in result["columns"]], [2, 1, 1])
        self.assertEqual(self.workbook.read_bytes(), before)

    def test_malformed_workbook_cells_fail_instead_of_disappearing(self):
        header = "cell\ttype\tvalue\tformula\n"
        for data in ("", header, "bad\theader\n1\t2\n", header + "A0\ts\tbad\t\n",
                     header + "A1\ts\tone\t\nA1\ts\ttwo\t\n",
                     header + "A1\ts\tone\t\nB1\ts\ttwo\t\textra\n",
                     header + "A1\ts\n"):
            with self.subTest(data=data):
                self.workbook.write_text(data, encoding="utf-8")
                with self.assertRaises(AssetError):
                    workbook_columns(self.workbook, {"Sprite_Test"})

    def test_unverified_executable_fails_before_output_is_created(self):
        destination = self.root / "export"
        with self.assertRaisesRegex(AssetError, "verified"):
            export_inventory(self.game, destination, self.workbook)
        self.assertFalse(destination.exists())

    def test_malformed_native_module_is_not_silently_skipped(self):
        (self.game / "Resource" / "broken.toy").write_bytes(b"broken")
        with patch("tools.export_sprite_inventory.EXE_SHA256", sha256(self.data).hexdigest()):
            with self.assertRaisesRegex(AssetError, "Expected a native PE"):
                build_inventory(self.game, self.workbook)

    def test_export_deduplicates_classes_but_preserves_modules_and_resource_ownership(self):
        toy = self.game / "Resource" / "Example.toy"
        toy.write_bytes(self.data)
        (self.game / "Resource" / "plain.txt").write_text("not a module", encoding="utf-8")
        destination = self.root / "export"
        with patch("tools.export_sprite_inventory.EXE_SHA256", sha256(self.data).hexdigest()):
            counts = export_inventory(self.game, destination, self.workbook)
            first = {p.name: p.read_bytes() for p in destination.iterdir()}
            self.assertEqual(counts, {"classes": 1, "modules": 2, "workbookColumns": 3,
                                      "matchedWorkbookColumns": 2})
            export_inventory(self.game, destination, self.workbook)
            self.assertEqual(first, {p.name: p.read_bytes() for p in destination.iterdir()})
        inventory = json.loads(first["inventory.json"])
        self.assertEqual(inventory["version"], 3)
        self.assertEqual(set(first), {"inventory.json", "classes.tsv", "engine-bases.tsv"})
        engine_rows = list(csv.DictReader(StringIO(first["engine-bases.tsv"].decode()), delimiter="\t"))
        self.assertEqual(engine_rows[0]["class"], "Sprite_Test")
        self.assertEqual(engine_rows[0]["primary_slot_changes"], "unresolved")
        self.assertEqual(engine_rows[0]["destructor_body"], "unresolved")
        item, = inventory["classes"]
        self.assertEqual([o["module"] for o in item["occurrences"]],
                         ["Petz 5.exe", r"Resource\Example.toy"])
        self.assertEqual(item["workbookCells"], ["D1", "E1"])
        self.assertEqual(item["resourceNameLeads"], [])
        for module in inventory["modules"]:
            resource, = module["resources"]
            self.assertEqual(resource["kind"], "10")
            self.assertEqual(resource["sha256"], sha256(b"test").hexdigest())
        rows = list(csv.DictReader(StringIO(first["classes.tsv"].decode()), delimiter="\t"))
        self.assertEqual(rows[0]["class"], "Sprite_Test")
        self.assertEqual(rows[0]["primary_vtables"], "2")
        self.assertEqual(self.exe.read_bytes(), self.data)
        self.assertEqual(toy.read_bytes(), self.data)

    def test_exact_resource_name_lead_retains_its_module_kind_and_language(self):
        data = self.data[:]
        struct.pack_into("<HH", data, 556, 1, 0)
        struct.pack_into("<I", data, 560, 0x80000088)
        struct.pack_into("<H", data, 648, 4)
        data[650:658] = "TEST".encode("utf-16-le")
        self.exe.write_bytes(data)
        with patch("tools.export_sprite_inventory.EXE_SHA256", sha256(data).hexdigest()):
            inventory = build_inventory(self.game, self.workbook)
        self.assertEqual(inventory["classes"][0]["resourceNameLeads"],
                         [{"module": "Petz 5.exe", "kind": "10", "name": "TEST", "language": "1033"}])
        self.assertTrue(any("not verified" in text for text in inventory["limitations"]))

    def test_output_overlap_and_unexpected_files_are_rejected_without_changes(self):
        for destination in (self.game, self.game / "export", self.root):
            with self.subTest(destination=destination), self.assertRaisesRegex(AssetError, "separate"):
                export_inventory(self.game, destination, self.workbook)
        destination = self.root / "export"
        destination.mkdir()
        keep = destination / "notes.txt"
        keep.write_text("keep", encoding="utf-8")
        with self.assertRaisesRegex(AssetError, "unexpected"):
            export_inventory(self.game, destination, self.workbook)
        self.assertEqual(keep.read_text(), "keep")
        self.assertEqual(list(destination.iterdir()), [keep])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native sprite inventory evidence")
class InstalledSpriteInventoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.inventory = build_inventory(cls.root)
        cls.native = PeFile(cls.root / "Petz 5.exe")
        cls.classes = {entry["name"]: entry for entry in cls.inventory["classes"]}
        cls.toy = PeFile(cls.root / "Resource" / "Toyz" / "Auto-Rolling Ball.toy")
        if sha256(cls.toy.data).hexdigest() != "6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516":
            raise AssertionError("Toy landmarks require the verified Auto-Rolling Ball revision")

    def toy_bytes(self, address, size):
        offset = self.toy.rva_offset(address - 0x10000000, size)
        return self.toy.data[offset:offset + size]

    def native_bytes(self, address, size):
        offset = self.native.rva_offset(address - 0x400000, size)
        return self.native.data[offset:offset + size]

    def assert_native_export(self, ordinal, name, address):
        pe = PeFile(self.root / "Petz 5.exe")

        def read(rva, fmt):
            return struct.unpack_from(fmt, pe.data, pe.rva_offset(rva, struct.calcsize(fmt)))

        header = struct.unpack_from("<I", pe.data, 60)[0]
        directory = struct.unpack_from("<I", pe.data, header + 120)[0]
        _, _, _, _, _, base, _, count, functions, names, ordinals = read(directory, "<IIHHIIIIIII")
        index = ordinal - base
        self.assertEqual(0x400000 + read(functions + 4 * index, "<I")[0], address)
        matches = [pointer for pointer, entry in zip(read(names, f"<{count}I"), read(ordinals, f"<{count}H"))
                   if entry == index]
        self.assertEqual(len(matches), 1)
        offset = pe.rva_offset(matches[0], len(name) + 1)
        self.assertEqual(pe.data[offset:offset + len(name) + 1], name.encode("ascii") + b"\0")

    def test_complete_inventory_matches_the_persistent_export(self):
        expected = json.loads((OUTPUT / "inventory.json").read_text(encoding="utf-8"))
        canonical = lambda value: sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()
        self.assertEqual(canonical(self.inventory), canonical(expected))
        self.assertEqual(len(self.classes), 553)
        self.assertEqual(len(self.inventory["modules"]), 400)
        self.assertEqual(sum(len(c["occurrences"]) for c in self.classes.values()), 912)
        self.assertEqual(sum(len(m["resources"]) for m in self.inventory["modules"]), 9291)
        self.assertTrue(all(any(o["primaryTables"] for o in c["occurrences"]) for c in self.classes.values()))
        self.assertEqual(sum(len(t["vtables"]) for c in self.classes.values() for o in c["occurrences"]
                             for t in o["primaryTables"]), 566)
        self.assertEqual(sum(bool(c["resourceNameLeads"]) for c in self.classes.values()), 397)

    def test_foot_and_ball_variant_use_verified_tables_not_name_based_inheritance(self):
        foot = next(o for o in self.classes["Sprite_Foot"]["occurrences"] if o["module"] == "Petz 5.exe")
        self.assertEqual(foot["typeDescriptor"], "0x0064acd0")
        self.assertEqual(foot["primaryTables"][0]["vtables"][0]["address"], "0x005bb078")
        self.assertEqual(foot["primaryTables"][0]["directBases"], ["AlpoSprite"])
        ball = self.classes["Sprite_Ball_A1"]["occurrences"][0]
        self.assertEqual(ball["module"], r"Resource\Toyz\Auto-Rolling Ball.toy")
        self.assertEqual(ball["typeDescriptor"], "0x10006570")
        self.assertEqual(ball["primaryTables"][0]["vtables"][0]["address"], "0x10004530")
        self.assertEqual(ball["primaryTables"][0]["directBases"], ["ToySprite3D"])
        self.assertNotEqual(ball["primaryTables"][0]["directBases"], ["Sprite_Ball"])
        self.assertTrue(any(r["kind"] == "SPR" and r["name"] == "BALL_A1"
                            for r in self.classes["Sprite_Ball_A1"]["resourceNameLeads"]))

    def test_reference_coverage_preserves_unresolved_and_duplicate_columns(self):
        workbook = self.inventory["workbook"]
        self.assertEqual(workbook["sha256"], sha256(WORKBOOK.read_bytes()).hexdigest())
        self.assertEqual(workbook["cellCount"], 7298)
        self.assertEqual(len(workbook["columns"]), 184)
        matched = [c for c in workbook["columns"] if c["nativeClass"] is not None]
        self.assertEqual(len(matched), 172)
        self.assertEqual(len({c["nativeClass"] for c in matched}), 171)
        self.assertEqual(self.classes["Sprite_Stol_S1"]["workbookCells"], ["DZ1", "EA1"])
        unresolved = {c["cell"]: c["label"] for c in workbook["columns"] if c["nativeClass"] is None}
        self.assertEqual(len(unresolved), 12)
        self.assertEqual(unresolved["ED1"], "Sprite Xmas_T1")
        self.assertIn("Sprite_Xmas_T1", self.classes)
        self.assertEqual(self.classes["Sprite_Xmas_T1"]["workbookCells"], [])

    def test_all_module_hashes_still_match_read_only_inputs(self):
        for module in self.inventory["modules"]:
            path = self.root.joinpath(*module["path"].split("\\"))
            with self.subTest(module=module["path"]):
                self.assertEqual(sha256(path.read_bytes()).hexdigest(), module["sha256"])

    def test_engine_bases_include_secondary_dispatch_and_distinguish_exported_data(self):
        bases = {entry["name"]: entry for entry in self.inventory["engineBases"]}
        self.assertEqual(len(bases), 100)
        self.assertEqual(set(bases), {name for name, item in self.classes.items()
                                     if any(o["module"] == "Petz 5.exe" for o in item["occurrences"])})
        self.assertEqual({b["primaryParent"] for b in bases.values()},
                         {"AlpoSprite", "Clot", "Sprite_WeatherMaker", "Sprite_WeatherParticle",
                          "ToySprite", "ToySprite3D"})
        self.assertTrue(all(b["primaryComparison"] == "executable-pointer-prefix" for b in bases.values()))
        self.assertEqual(sum(t["objectOffset"] != 0 for b in bases.values() for t in b["tables"]), 305)
        exports = [m for b in bases.values() for m in b["declaredExports"]]
        self.assertEqual({kind: sum(m["kind"] == kind for m in exports) for kind in {m["kind"] for m in exports}},
                         {"virtual": 386, "nonvirtual": 95, "vftable": 182, "vbtable": 90})
        self.assertEqual(sum(m["kind"] == "virtual" and not m["vtableMatches"] for m in exports), 52)
        stool = bases["Sprite_Stol"]
        self.assertEqual(stool["primaryParent"], "ToySprite")
        self.assertEqual(stool["parentPrimarySlotCount"], 187)
        self.assertEqual([(s["slot"], s["function"]) for s in stool["primarySlotChanges"]],
                         [("0x0", "0x004a4090"), ("0x1fc", "0x004a4150"),
                          ("0x200", "0x004a4270"), ("0x2ec", "0x00594306")])
        methods = {m["member"]: m for m in stool["declaredExports"]}
        self.assertEqual(set(methods), {"constructor", "AddInHostExtraCode", "RemInHostExtraCode", "RunUpdate"})
        for name, ordinal, address in (("constructor", 3447, 0x4A3FA0), ("AddInHostExtraCode", 3446, 0x4A4150),
                                       ("RemInHostExtraCode", 3445, 0x4A4270), ("RunUpdate", 3444, 0x4A45B0)):
            self.assert_native_export(ordinal, methods[name]["name"], address)
        self.assertEqual(methods["AddInHostExtraCode"]["vtableMatches"],
                         [{"table": "0x005b3fd8", "objectOffset": 0, "slot": "0x1fc"}])
        self.assertEqual(methods["RemInHostExtraCode"]["vtableMatches"],
                         [{"table": "0x005b3fd8", "objectOffset": 0, "slot": "0x200"}])
        self.assertEqual(methods["RunUpdate"]["vtableMatches"],
                         [{"table": "0x005b3fa4", "objectOffset": 0x3430, "slot": "0x8"}])

    def test_ball_base_initializes_container_flags_and_dispatches_update_through_host(self):
        ball = next(i for i in self.inventory["engineBases"] if i["name"] == "Sprite_Ball")
        self.assertEqual(ball["primaryParent"], "ToySprite")
        self.assertEqual([s["slot"] for s in ball["primarySlotChanges"]], ["0x0"])
        update, = [m for m in ball["declaredExports"] if m["member"] == "RunUpdate"]
        self.assertEqual(update["vtableMatches"],
                         [{"table": "0x005ab5cc", "objectOffset": 0x3430, "slot": "0x8"}])
        self.assert_native_export(704, "??0Sprite_Ball@@QAE@XZ", 0x492C10)
        self.assert_native_export(5966, "?RunUpdate@Sprite_Ball@@UAEXXZ", 0x492E80)
        exports = {e["name"]: e["address"] for e in named_exports(self.native)}
        self.assertEqual(exports["??0ToySprite@@QAE@XZ"], "0x004eb7d0")
        self.assertEqual(self.native_bytes(0x492C74, 5),
                         b"\xe8" + struct.pack("<i", 0x4EB7D0 - 0x492C79))
        self.assertEqual(self.native_bytes(0x492C3C, 5), b"\xbb\x01\0\0\0")
        flags = (("Baskable", 0x365C, 0x4205A0), ("Caseable", 0x365D, 0x4205B0),
                 ("Holeable", 0x365E, 0x4205D0), ("Presable", 0x3660, 0x4205F0))
        for index, (name, field, getter) in enumerate(flags):
            self.assertEqual(exports[f"?Get{name}@AlpoSprite@@UBE_NXZ"], f"{getter:#010x}")
            self.assertEqual(self.native_bytes(getter, 7), b"\x8a\x81" + struct.pack("<I", field) + b"\xc3")
            self.assertEqual(self.native_bytes(0x492CAD + 6 * index, 6),
                             b"\x88\x9e" + struct.pack("<I", field))
        self.assertEqual(self.native_bytes(0x492CC5, 16), bytes.fromhex(
            "c7 86 6c 36 00 00 05 00 00 00 88 9e 68 3c 00 00"))
        self.assertEqual(exports["?GetGrabCurs@AlpoSprite@@UBE?AW4CursorType@@XZ"], "0x004206a0")
        self.assertEqual(self.native_bytes(0x4206A0, 7), bytes.fromhex("8b 81 6c 36 00 00 c3"))

    def test_ball_update_direction_groups_and_strict_speed_thresholds_are_native(self):
        self.assertEqual(sha256(self.native_bytes(0x492E80, 0x239)).hexdigest(),
                         "1fd06aa4f8bf1d07085fd18e2c63872f8c10448bd797f58462679a8a53f5e8d3")
        exports = {e["name"]: e["address"] for e in named_exports(self.native)}
        slots, _ = vtable_slots(self.native, 0x5AB600)
        for slot, name in ((0x21C, "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ"),
                           (0x1D8, "?GetBounced@AlpoSprite@@UBE_NXZ"),
                           (0x2A8, "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z"),
                           (0x1F8, "?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ")):
            self.assertEqual(slots[slot // 4], int(exports[name], 16))
        self.assertEqual(exports["?RunUpdate@AlpoSprite@@UAEXXZ"], "0x004a7670")
        self.assertEqual(self.native_bytes(0x492E84, 5),
                         b"\xe8" + struct.pack("<i", 0x4A7670 - 0x492E89))
        for address, value in ((0x5ABC50, 3.0), (0x5ABC48, 5.0), (0x5A9578, 0.0),
                               (0x5A9570, 0.5), (0x5ABC40, -0.5), (0x5AB590, math.pi)):
            self.assertEqual(struct.unpack("<d", self.native_bytes(address, 8))[0], value)
        self.assertEqual(self.native_bytes(0x492B30, 23), bytes.fromhex(
            "a1 90 b5 5a 00 8b 0d 94 b5 5a 00 a3 60 97 66 00 89 0d 64 97 66 00 c3"))
        for name, address, field in (("Speed", 0x420B50, 0x3BD0), ("Angle", 0x420B70, 0x3BD8)):
            self.assertEqual(exports[f"?Get{name}@AlpoSprite@@UAENXZ"], f"{address:#010x}")
            self.assertEqual(self.native_bytes(address, 7), b"\xdd\x81" + struct.pack("<I", field) + b"\xc3")
        self.assertEqual(self.native_bytes(0x492EAB, 13), bytes.fromhex(
            "dc 1d 50 bc 5a 00 df e0 f6 c4 41 75 1b"))
        for address, fast, slow, letters in (
            (0x492F52, 0x645114, 0x64510C, b"AB"),
            (0x492FA7, 0x645104, 0x6450FC, b"CD"),
            (0x492FFC, 0x6450F4, 0x6450EC, b"EF"),
            (0x49303E, 0x6450E4, 0x6450DC, b"GH"),
        ):
            self.assertEqual(self.native_bytes(slow, 6), b"Used" + letters[:1] + b"\0")
            self.assertEqual(self.native_bytes(fast, 6), b"Used" + letters[1:] + b"\0")
            expected = (bytes.fromhex("dd 86 a0 07 00 00 dc 1d 48 bc 5a 00 df e0 f6 c4 41 b8")
                        + struct.pack("<I", fast) + b"\x74\x05\xb8" + struct.pack("<I", slow)
                        + bytes.fromhex("8b 8e f4 07 00 00 50"))
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
            call = address + len(expected)
            self.assertEqual(self.native_bytes(call, 5),
                             b"\xe8" + struct.pack("<i", 0x4351A0 - call - 5))
        self.assertEqual(self.native_bytes(0x493067, 24), bytes.fromhex(
            "8b 07 6a ff 6a 05 8b cf ff 90 a8 02 00 00 8b 17 8b cf ff 92 f8 01 00 00"))

    def test_ball_pending_queue_latch_and_resets_use_verified_filmstrip_fields(self):
        exports = {e["name"]: e["address"] for e in named_exports(self.native)}
        self.assertEqual(exports["?Reset@Petz5Filmstrip@@QAEX_N@Z"], "0x00435b00")
        self.assertEqual(exports["?PushGroup@Petz5Filmstrip@@QAEXPBD@Z"], "0x004351a0")
        self.assertEqual(self.native_bytes(0x435B00, 33), bytes.fromhex(
            "8b 81 14 01 00 00 33 d2 89 90 98 00 00 00 89 90 90 00 00 00 "
            "8a 44 24 04 88 81 18 01 00 00 c2 04 00"))
        self.assertEqual(self.native_bytes(0x435299, 3), bytes.fromhex("89 0c b7"))
        self.assertEqual(self.native_bytes(0x4352A2, 12), bytes.fromhex(
            "47 41 3b ca 89 b8 90 00 00 00 7c d9"))
        self.assertEqual(self.native_bytes(0x435DFA, 9), bytes.fromhex("40 8b ea 89 81 98 00 00 00"))
        self.assertEqual(self.native_bytes(0x493082, 42), bytes.fromhex(
            "f6 c4 40 74 1e 8a 86 38 08 00 00 84 c0 75 14 6a 00 e8 68 2a fa ff "
            "8b 17 8b cf ff 92 f8 01 00 00 5f 5e c3 c6 86 38 08 00 00 00"))
        for call in (0x492ECE, 0x493093):
            self.assertEqual(self.native_bytes(call - 2, 2), b"\x6a\0")
            self.assertEqual(self.native_bytes(call, 5),
                             b"\xe8" + struct.pack("<i", 0x435B00 - call - 5))
        self.assertEqual(self.native_bytes(0x4930AC, 13), bytes.fromhex(
            "8b 17 8b cf ff 92 f8 01 00 00 5f 5e c3"))

    def test_ball_variants_preserve_local_update_exceptions_and_foley_overrides(self):
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5AB600)
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Ball" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual({name for name, _ in children},
                         {f"Sprite_Ball_{suffix}" for suffix in ("B2", "C1", "C2", "D1", "H1", "J1", "S1", "S2", "T1", "Y1")})
        self.assertEqual(len(children), 10)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                table = occurrence["primaryTables"][0]["vtables"][0]["address"]
                slots, _ = vtable_slots(pe, int(table, 16))
                self.assertEqual(len(slots), 187)
                changes = [index * 4 for index, target in enumerate(slots) if resolve(target) != parent[index]]
                expected = {"Sprite_Ball_B2": [0, 0x19C, 0x2A8, 0x2E4],
                            "Sprite_Ball_Y1": [0, 0x74, 0x200, 0x2E4]}.get(name, [0, 0x2A8, 0x2E4])
                self.assertEqual(changes, expected)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host, = [t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430]
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                if name in {"Sprite_Ball_B2", "Sprite_Ball_Y1"}:
                    entry, call, iat, target = ((0x100013F0, 0x100013F8, 0x10003378, 0x4A7670)
                                               if name == "Sprite_Ball_B2" else
                                               (0x10001460, 0x10001487, 0x1000336C, 0x492E80))
                    self.assertEqual(slots[2], entry)
                    offset = pe.rva_offset(call - 0x10000000, 6)
                    self.assertEqual(pe.data[offset:offset + 6], b"\xff\x15" + struct.pack("<I", iat))
                    dll, ordinal = imports[iat]
                    self.assertEqual(dll.lower(), "petz 5.exe")
                    self.assertEqual(exports[ordinal], target)
                else:
                    self.assertEqual(resolve(slots[2]), 0x492E80)

    def test_basket_engine_dispatch_and_shared_present_methods_are_not_inheritance(self):
        bases = {i["name"]: i for i in self.inventory["engineBases"]}
        basket, present = bases["Sprite_Bask"], bases["Sprite_Pres"]
        self.assertEqual((basket["primaryParent"], present["primaryParent"]), ("ToySprite", "ToySprite"))
        self.assertEqual(len(basket["primarySlotChanges"]), 14)
        methods = {m["member"]: m for m in basket["declaredExports"]}
        for name, slot, address in (("GetDropTest", 0x1A4, 0x493450), ("FixRects", 0x1AC, 0x493730),
                                    ("PutStuffInShelf", 0x1CC, 0x493560), ("SetRects", 0x2F0, 0x4939C0),
                                    ("Draw", 0x74, 0x493AC0)):
            self.assertEqual(methods[name]["address"], f"{address:#010x}")
            self.assertEqual(methods[name]["vtableMatches"],
                             [{"table": "0x005abcd0", "objectOffset": 0, "slot": f"{slot:#x}"}])
        for name, slot in (("RunUpdate", 8), ("MoveAlpoInside", 0x14),
                           ("AddAlpoExtraCode", 0x28), ("RemAlpoExtraCode", 0x2C)):
            self.assertEqual(methods[name]["vtableMatches"],
                             [{"table": "0x005abc9c", "objectOffset": 0x3430, "slot": f"{slot:#x}"}])
        shared = {m["member"]: m for m in present["declaredExports"]}
        for name in ("InitToyHostStuff", "GetCleanUpOrder", "CanBeBasketLike"):
            self.assertEqual(methods[name]["address"], shared[name]["address"])
        self.assertEqual(self.native_bytes(0x4932B0, 6), b"\xb8\x02\0\0\0\xc3")
        self.assertEqual(self.native_bytes(0x4CFDB0, 3), b"\xb0\x01\xc3")
        for name in ("IsBasketLike", "CanBeBasketLike", "GetMoreRoom"):
            self.assertEqual(methods[name]["address"], "0x004cfdb0")
        self.assertEqual(self.native_bytes(0x49327C, 31), bytes.fromhex(
            "c6 86 5d 36 00 00 01 89 be 68 3c 00 00 89 be 6c 3c 00 00 "
            "89 be 70 3c 00 00 89 be 74 3c 00 00"))

    def test_basket_drop_gate_preserves_signed_half_open_bounds_and_numeric_results(self):
        self.assertEqual(sha256(self.native_bytes(0x493450, 0xDA)).hexdigest(),
                         "5cb4de22c6ac913e46ce93aa7257b915d4e6522560c4bc9030887b70c2c6087a")
        for address, expected in (
            (0x49346F, "3b ca 7c 1d"), (0x493473, "3b 8e 70 3c 00 00 7d 15"),
            (0x493484, "3b c1 7c 08"), (0x493488, "3b 86 74 3c 00 00 7c 37"),
            (0x4934A6, "3b ca 7c 78"), (0x4934AA, "3b 8e 70 3c 00 00 7d 70"),
            (0x4934BB, "3b c1 7c 63"), (0x4934BF, "3b 86 74 3c 00 00 7d 5b"),
            (0x493495, "8b 88 f8 02 00 00"), (0x493464, "ff 50 34"),
            (0x4934C7, "8b 86 64 3b 00 00 85 c0 74 51"),
            (0x4934F0, "ff 92 40 01 00 00 84 c0 74 1b 8b 06 8b ce ff 90 a8 01 00 00 84 c0 74 0d"),
            (0x493509, "b8 02 00 00 00"), (0x493516, "b8 01 00 00 00"),
            (0x493523, "33 c0"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assertEqual(self.native_bytes(0x4934D1, 20), bytes.fromhex(
            "6a 00 68 98 3c 64 00 68 30 bf 63 00 6a 00 50 e8 27 0e 10 00"))
        slots, _ = vtable_slots(self.native, 0x5ABCD0)
        self.assertEqual(slots[0x140 // 4], 0x4205A0)
        self.assertEqual(slots[0x1A8 // 4], 0x4CFDB0)
        self.assertEqual(self.native_bytes(0x4205A0, 7), bytes.fromhex("8a 81 5c 36 00 00 c3"))

    def test_basket_host_initialization_update_and_membership_callbacks(self):
        exports = {e["name"]: e["address"] for e in named_exports(self.native)}
        for name, address in (
            ("?InitHost@Host@@QAEXW4EOpen@@_NH@Z", 0x4C0790),
            ("?MoveAlpoInside@Host@@UAE_NAAVAlpoSprite@@PAV2@@Z", 0x4C1C60),
            ("?AddAlpoExtraCode@AlpoSprite@@UAEXAAV1@@Z", 0x4A7E00),
            ("?RemAlpoExtraCode@AlpoSprite@@UAEXAAV1@@Z", 0x4A7E00),
        ):
            self.assertEqual(exports[name], f"{address:#010x}")
        self.assertEqual(self.native_bytes(0x4933E0, 18), bytes.fromhex(
            "6a 00 6a 00 6a 03 81 c1 30 34 00 00 e8 9f d3 02 00 c3"))
        self.assertEqual(self.native_bytes(0x493400, 78), bytes.fromhex(
            "56 8b f1 e8 68 42 01 00 8b 86 08 08 00 00 85 c0 74 28 "
            "8b 8e f4 07 00 00 57 8b 81 14 01 00 00 8b 90 90 00 00 00 "
            "8b b8 98 00 00 00 3b d7 5f 7f 0a 68 4c 52 64 00 e8 66 1d fa ff "
            "8b 86 d0 cb ff ff 8d 8e d0 cb ff ff ff 90 f8 01 00 00 5e c3"))
        self.assertEqual(self.native_bytes(0x64524C, 9), b"GrabbedA\0")
        self.assertEqual(self.native_bytes(0x420960, 7), bytes.fromhex("8b 81 38 3c 00 00 c3"))
        for address, arithmetic in ((0x4936D0, b"\x03\xf2"), (0x493700, b"\x2b\xf2")):
            expected = (bytes.fromhex("8b 44 24 04 56 8b b1 08 cd ff ff 50 8b 90 38 01 00 00")
                        + arithmetic + bytes.fromhex("89 b1 08 cd ff ff"))
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
            call = address + len(expected)
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x4A7E00 - call - 5))
        self.assertEqual(self.native_bytes(0x493544, 9), bytes.fromhex("6a 01 57 ff 90 f0 02 00 00"))
        self.assertEqual(self.native_bytes(0x493555, 5),
                         b"\xe8" + struct.pack("<i", 0x4C1C60 - 0x49355A))

    def test_basket_geometry_keeps_ordered_shifts_and_distinct_grab_rectangle(self):
        self.assertEqual(sha256(self.native_bytes(0x4939C0, 0xFD)).hexdigest(),
                         "3505c8e4b2203e3a0ed02cb3292780fef22e209597d6b49b9e5c4aaa7ad83994")
        self.assertEqual(sha256(self.native_bytes(0x493730, 0x290)).hexdigest(),
                         "24200b3f2ebbc0d4acb5b255641eef4b01bf2f96cfad1a52e7eb7e3d11ce2c0d")
        for start, offset in ((0x4932C0, 50), (0x4932F0, 35)):
            self.assertEqual(self.native_bytes(start + 10, 3), b"\xff\x50\x34")
            self.assertEqual(self.native_bytes(start + 13, 6), b"\x8b\x48\x04\x83\xc1" + bytes([offset]))
        for address, expected in (
            (0x4939F6, "0f 84 9d 00 00 00"),
            (0x493A02, "8d 68 14 3b cd 7d 11"),
            (0x493A20, "8d 68 ec 3b f5 7e 11"),
            (0x493A3E, "8d 41 ec 3b d0 7e 13"),
            (0x493A5E, "3b d0 7d 0e"),
            (0x493A70, "8d 41 0a 3b f8 7e 11"),
            (0x493A96, "ff 52 2c"),
            (0x493A99, "8b 8b 74 3c 00 00"),
            (0x493AA6, "89 4c 24 1c 50 8b cd ff 92 2c 02 00 00"),
            (0x49389A, "8b 86 6c 3c 00 00 eb 12 8b 86 6c 3c 00 00 83 c0 37 "
                       "89 86 6c 3c 00 00 83 c0 28 89 86 74 3c 00 00"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        slots, _ = vtable_slots(self.native, 0x5ABCD0)
        self.assertEqual((slots[0x28 // 4], slots[0x2C // 4], slots[0x22C // 4]),
                         (0x420C10, 0x4A8040, 0x4209A0))

    def test_basket_storage_removal_and_extra_draw_pass_keep_native_call_order(self):
        for address, length, digest in (
            (0x493560, 0x170, "2d6997ff4effa0e7a307ffb0435184809a3ddeb4dff8a0cd0f16522feacb741a"),
            (0x4A07B0, 0xA7, "76169a84d66bb0268ed2cb6d83a685d0de8b2098ea8ac4e5054ec42f7c84f44c"),
            (0x493AC0, 0x1CF, "4860ccb77d72c95a734d47c0ee8d2944a367586ce7d5cf7b4cc902058d1d2776"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for call, target in ((0x4935D5, 0x4C0C90), (0x493617, 0x4E0950), (0x493691, 0x4CDEC0),
                             (0x4A07CA, 0x4E0950), (0x4A0811, 0x435B00), (0x4A0821, 0x4351A0),
                             (0x4A0831, 0x4351A0), (0x4A084A, 0x4EBE10), (0x493B25, 0x4AC7E0),
                             (0x493B58, 0x4C0C90), (0x493BC8, 0x435010), (0x493BD9, 0x435010),
                             (0x493C22, 0x4354D0), (0x493C37, 0x435B30), (0x493C53, 0x435540)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        for address, expected in (
            (0x493608, "ff 90 44 01 00 00"), (0x49363C, "ff 52 14"),
            (0x493B83, "ff 50 70"), (0x493BDE, "66 3b f0 7e 75"),
            (0x493C27, "8d 34 38"), (0x493C46, "68 fd 00 00 00"),
            (0x4A081C, "68 58 52 64 00"), (0x4A082C, "68 4c 52 64 00"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assertEqual(self.native_bytes(0x645258, 9), b"TakeOutA\0")

    def test_basket_variants_inherit_drop_geometry_and_host_callbacks(self):
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5ABCD0)
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Bask" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual({name for name, _ in children}, {"Sprite_Bask_N1", "Sprite_Bask_X1"})
        self.assertEqual(len(children), 2)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                table = occurrence["primaryTables"][0]["vtables"][0]["address"]
                slots, _ = vtable_slots(pe, int(table, 16))
                self.assertEqual((len(parent), len(slots)), (189, 189))
                changes = [i * 4 for i, target in enumerate(slots) if resolve(target) != parent[i]]
                self.assertEqual(changes, [0, 0x40, 0x2A8, 0x2E0, 0x2E4] if name == "Sprite_Bask_N1"
                                 else [0, 0x2A8, 0x2E4])
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host, = [t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430]
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual([resolve(slots[s // 4]) for s in (8, 0x14, 0x28, 0x2C)],
                                 [0x493400, 0x493530, 0x4936D0, 0x493700])

    def test_present_host_state_distinguishes_exact_capacity_from_basket_like_nonzero(self):
        present = next(i for i in self.inventory["engineBases"] if i["name"] == "Sprite_Pres")
        methods = {m["member"]: m for m in present["declaredExports"]}
        self.assertEqual(present["primaryParent"], "ToySprite")
        self.assertEqual(methods["GetMoreRoom"]["address"], "0x004a0bd0")
        self.assertEqual(self.native_bytes(0x4A0BD0, 15), bytes.fromhex(
            "8b 91 3c 35 00 00 33 c0 83 fa 03 0f 94 c0 c3"))
        self.assertEqual(sha256(self.native_bytes(0x4A0BE0, 0x38)).hexdigest(),
                         "549d1de08bd502e7aaab6e7609426df86155103d0c8b85062f9faf0d72a1aff4")
        self.assertEqual(self.native_bytes(0x4A0BE0, 22), bytes.fromhex(
            "8b 81 3c 35 00 00 85 c0 74 2b 8b 81 64 3b 00 00 85 c0 74 21 6a 00"))
        exports = {e["name"]: e["address"] for e in named_exports(self.native)}
        self.assertEqual(exports["?InitHost@Host@@QAEXW4EOpen@@_NH@Z"], "0x004c0790")
        self.assertEqual(self.native_bytes(0x4C0806, 30), bytes.fromhex(
            "8a 44 24 1c 8b 54 24 18 b9 01 00 00 00 88 83 09 01 00 00 "
            "84 c0 88 4b 08 89 93 0c 01 00 00"))
        self.assertEqual(0x3430 + 0x10C, 0x353C)
        self.assertEqual(methods["InitToyHostStuff"]["address"], "0x004933e0")
        slots, _ = vtable_slots(self.native, 0x5B2768)
        self.assertEqual(slots[0x2F4 // 4], 0x594306)
        for name, slot in (("RunClicks", 0), ("RunUpdate", 8), ("RealFillOnce", 0x1C),
                           ("AddAlpoExtraCode", 0x28), ("RemAlpoExtraCode", 0x2C)):
            self.assertEqual(methods[name]["vtableMatches"],
                             [{"table": "0x005b2734", "objectOffset": 0x3430, "slot": f"{slot:#x}"}])

    def test_present_drop_gate_changes_basket_eligibility_to_presable_only(self):
        basket_start, present_start = 0x493450, 0x4A0F70
        expected = bytearray(self.native_bytes(basket_start, 0xDA))
        for original_call, target in ((0x493490, 0x4783F0), (0x4934E0, 0x59430C)):
            offset = original_call - basket_start
            self.assertEqual(expected[offset], 0xE8)
            struct.pack_into("<i", expected, offset + 1, target - (present_start + offset + 5))
        self.assertEqual(struct.unpack_from("<I", expected, 0xA2)[0], 0x140)
        struct.pack_into("<I", expected, 0xA2, 0x154)
        self.assertEqual(self.native_bytes(present_start, 0xDA), expected)
        slots, _ = vtable_slots(self.native, 0x5B2768)
        self.assertEqual(slots[0x154 // 4], 0x4205F0)
        self.assertEqual(slots[0x1A8 // 4], 0x4A0BD0)
        self.assertEqual(self.native_bytes(0x4205F0, 7), bytes.fromhex("8a 81 60 36 00 00 c3"))

    def test_present_membership_transitions_and_notifications_are_lid_adjective_gated(self):
        for address, size, digest in (
            (0x4A1270, 0x98, "aa0f148e642d9b9a90bb606190bb432759ab35cbb254897dbae457013a33bd5c"),
            (0x4A1310, 0xA8, "b6d6b22eee7c108451c2fce56cbd6949a613457e741612ae52da74386baa2931"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        for call in (0x4A127E, 0x4A131E):
            self.assertEqual(self.native_bytes(call, 11), bytes.fromhex("ff 90 8c 01 00 00 83 f8 19 75") +
                             (b"\x5d" if call == 0x4A127E else b"\x6e"))
        for address in (0x4A1278, 0x4A131A):
            self.assertEqual(self.native_bytes(address, 2), b"\x6a\x02")
        self.assertEqual(self.native_bytes(0x4A12BA, 10), bytes.fromhex("c7 86 0c 01 00 00 00 00 00 00"))
        self.assertEqual(self.native_bytes(0x4A1332, 5), b"\xbf\x03\0\0\0")
        self.assertEqual(self.native_bytes(0x4A135E, 6), bytes.fromhex("89 be 0c 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A12CA, 5), b"\x68" + struct.pack("<I", 0x6453F4))
        self.assertEqual(self.native_bytes(0x4A136A, 5), b"\x68" + struct.pack("<I", 0x64542C))
        for address in (0x4A12B4, 0x4A1358):
            self.assertEqual(self.native_bytes(address, 6), bytes.fromhex("ff 15 5c 75 5a 00"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A755C], ("USER32.dll", "PostMessageA"))
        for address in (0x4A129F, 0x4A1343):
            self.assertEqual(self.native_bytes(address, 12), bytes.fromhex(
                "6a 00 68 00 00 a5 84 68 5d 08 00 00"))
        for call, target in ((0x4A12CF, 0x4351A0), (0x4A136F, 0x4351A0),
                             (0x4A12FD, 0x4A7E00), (0x4A13AE, 0x4A7E00)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(self.native_bytes(0x4A1388, 14), bytes.fromhex(
            "8b 07 6a ff 6a 0a 8b cf ff 90 a8 02 00 00"))

    def test_present_click_update_and_use_paths_preserve_order_and_animation_variants(self):
        for address, size, digest in (
            (0x4A0DB0, 0xEF, "006109cdabda90f513644824a7be4e1ae04599fd8466710cdbd563745c40748a"),
            (0x4A0EA0, 0x7C, "075d142fc59445ad3ca41c97bcaf44538a0a19130ae60cc5cf9a568f1f2ab129"),
            (0x4A18F0, 0x88, "48c5c68b8f028677a176634a80902e4cfbb3cbd530d9a37beb0ecba52d43a770"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        slots, _ = vtable_slots(self.native, 0x5B2768)
        exports = {e["name"]: int(e["address"], 16) for e in named_exports(self.native)}
        for slot, name in (
            (0x18C, "?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z"),
            (0x2B8, "?percentChance@AlpoSprite@@UBE_NH@Z"),
            (0x210, "?GetContainsPet@AlpoSprite@@UBE_NXZ"),
            (0x220, "?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z"),
        ):
            self.assertEqual(slots[slot // 4], exports[name])
        for call, target in ((0x4A0E1D, 0x4C0C90), (0x4A0E6F, 0x4A7070), (0x4A0EA4, 0x4A7670),
                             (0x4A0F02, 0x4351A0), (0x4A0F35, 0x4EBAD0), (0x4A0F64, 0x4EBB50),
                             (0x4A192A, 0x4351A0), (0x4A194A, 0x4351A0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        for address, expected in (
            (0x4A0E44, "ff 90 8c 01 00 00 83 f8 19 75 15"),
            (0x4A0E62, "ff 12"), (0x4A0EA9, "8b 86 0c 01 00 00 85 c0 75 54"),
            (0x4A0EBF, "6a 02 8b cf ff 90 b8 02 00 00 84 c0 74 3a"),
            (0x4A0ED9, "8b 90 90 00 00 00 8b 88 98 00 00 00 3b d1 7f 1e"),
            (0x4A0EED, "ff 90 10 02 00 00 84 c0 74 10"),
            (0x4A0F13, "ff 92 f8 01 00 00"),
            (0x4A194F, "8b 06 6a ff 6a 01 8b ce ff 90 a8 02 00 00"),
            (0x4A1961, "8b 44 24 08 85 c0 74 0d 8b 16 50 6a 00 8b ce ff 92 20 02 00 00 5e c2 04 00"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assertEqual(self.native_bytes(0x4A0F20, 29), bytes.fromhex(
            "8b 81 3c 35 00 00 85 c0 b8 20 54 64 00 75 05 b8 4c 52 64 00 50 e8 96 ab 04 00 c2 04 00"))
        self.assertEqual(self.native_bytes(0x4A0F40, 44), bytes.fromhex(
            "8b 81 3c 35 00 00 ba 2c 54 64 00 85 c0 75 05 ba f4 53 64 00 85 c0 "
            "b8 24 65 64 00 75 05 b8 00 54 64 00 52 50 e8 e7 ab 04 00 c2 08 00"))
        for address, name in ((0x64524C, "GrabbedA"), (0x645420, "GrabbedB"),
                               (0x6453F4, "RestingA"), (0x64542C, "RestingB"),
                               (0x645400, "DroppedA"), (0x646524, "DroppedB"),
                               (0x64510C, "UsedA"), (0x645114, "UsedB")):
            self.assertEqual(self.native_bytes(address, len(name) + 1), name.encode() + b"\0")

    def test_present_default_fill_and_inside_move_have_pre_move_side_effects(self):
        for address, size, digest in (
            (0x4A0D40, 0x70, "22f901a5877caf3bdded5d3589c3091eacd9679e5737d4cdfa4e18b245312f6b"),
            (0x4A1050, 0x84, "2d2dfcb41dcac660659cddc5b60ce7932bb252dcbca10945ee9fe58c219dc9c0"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        for address, expected in (
            (0x4A0D40, "8a 44 24 08 83 ec 10 84 c0"),
            (0x4A0D4E, "75 57"), (0x4A0D5E, "ff 90 f4 02 00 00"),
            (0x4A0D64, "8b f0 85 f6 74 3d"),
            (0x4A0D6C, "6a 00 6a 01 8b ce ff 92 d8 02 00 00"),
            (0x4A0D87, "83 c1 ce"), (0x4A0DA4, "ff 52 14"),
            (0x4A1066, "6a 01 57 8b ce ff 90 f0 02 00 00"),
            (0x4A107F, "ff 55 48"), (0x4A108F, "ff 50 44"),
            (0x4A1096, "85 c0 74 26"), (0x4A109E, "6a ff 6a 02"),
            (0x4A10AA, "83 e8 19 8b ce f7 d8 1b c0 83 e0 02 83 c0 09"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assertEqual(self.native_bytes(0x4A10C8, 5),
                         b"\xe8" + struct.pack("<i", 0x4C1C60 - 0x4A10CD))

    def test_surprise_variant_inherits_present_state_but_fills_content_before_lid(self):
        pe = PeFile(self.root / "Resource" / "Toyz" / "Surprise.toy")
        self.assertEqual(sha256(pe.data).hexdigest(),
                         "f9a3097ae4f4747ca0bb1c30559f6a35ab7d679332f08921b3c918cf07d2b426")
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        imports = imported_symbols(pe, 0x10000000)

        def raw(address, size):
            offset = pe.rva_offset(address - 0x10000000, size)
            return pe.data[offset:offset + size]

        def resolve(target):
            return imported_executable_target(pe, 0x10000000, imports, exports, target)

        for name, parent_name, expected in (
            ("Sprite_Pres_W1", "Sprite_Pres", [0, 0x2A8, 0x2E4, 0x2F4]),
            ("Sprite_PLid_W1", "Sprite_PLid", [0, 0x2A8, 0x2E0, 0x2E4]),
        ):
            with self.subTest(name=name):
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                self.assertEqual(item["primaryTables"][0]["directBases"], [parent_name])
                parent_item, = class_metadata(self.native, {parent_name}, include_secondary=True)["types"]
                parent_table = int(parent_item["primaryTables"][0]["vtables"][0]["address"], 16)
                parent, _ = vtable_slots(self.native, parent_table)
                child, _ = vtable_slots(pe, int(item["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual(len(child), 190 if name == "Sprite_Pres_W1" else 188)
                self.assertEqual(len(child), len(parent))
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], expected)
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                parent_host = next(t for t in parent_item["secondaryTables"] if t["objectOffset"] == 0x3430)
                child, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                parent, _ = vtable_slots(self.native, int(parent_host["vtables"][0]["address"], 16))
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]],
                                 [0x1C] if name == "Sprite_Pres_W1" else [])
        self.assertEqual(raw(0x100022EB, 12), bytes.fromhex("8b 06 6a 19 6a 02 ff 90 90 01 00 00"))
        self.assertEqual(raw(0x1000241B, 12), bytes.fromhex("8b 06 6a 18 6a 02 ff 90 90 01 00 00"))
        lid_slots, _ = vtable_slots(pe, 0x10004CE0)
        self.assertEqual(resolve(lid_slots[0x190 // 4]), 0x4206D0)
        for address, selector in ((0x1000249E, 2), (0x1000291E, 1)):
            self.assertEqual(raw(address, 9), b"\x6a" + bytes([selector]) +
                             b"\x68" + struct.pack("<I", 0x100077DC) + b"\x6a\x02")
        path = br"\Resource\Toyz\Surprise.toy" + b"\0"
        self.assertEqual(raw(0x100077DC, len(path)), path)
        for call in (0x100024A7, 0x10002927):
            self.assertEqual(raw(call, 6), bytes.fromhex("ff 15 dc 43 00 10"))
        export_names = {e["ordinal"]: e["name"] for e in named_exports(self.native)}
        for iat, name in (
            (0x100043DC, "?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z"),
            (0x100043E0, "?RealFillOnce@Sprite_Pres@@UAEXW4ERunMode@@_N@Z"),
            (0x10004458, "??0Sprite_PLid@@QAE@XZ"),
            (0x1000445C, "??0Sprite_Pres@@QAE@XZ"),
        ):
            dll, ordinal = imports[iat]
            self.assertEqual(dll.lower(), "petz 5.exe")
            self.assertEqual(export_names[ordinal], name)
        self.assertEqual(raw(0x10002FC8, 6), bytes.fromhex("ff 25 28 40 00 10"))
        self.assertEqual(imports[0x10004028], ("MSVCRT.dll", "__RTDynamicCast"))
        for call in (0x100024B1, 0x10002931):
            self.assertEqual(raw(call, 5), b"\xe8" + struct.pack("<i", 0x10002FC8 - call - 5))
        for table in (0x10004CE0, 0x10004980):
            slots, _ = vtable_slots(pe, table)
            self.assertEqual(resolve(slots[0x2D8 // 4]), 0x4EB890)
        self.assertEqual(raw(0x1000250C, 6), bytes.fromhex("ff 15 e0 43 00 10"))
        self.assertEqual(exports[imports[0x100043E0][1]], 0x4A0D40)
        self.assertEqual(raw(0x1000248A, 6), bytes.fromhex("84 db 8b f9 75 74"))
        self.assertEqual(raw(0x100024E4, 3), bytes.fromhex("83 c1 ce"))
        self.assertEqual(raw(0x10002501, 3), bytes.fromhex("ff 52 14"))
        self.assertEqual(struct.unpack("<5I", raw(0x100028F0, 20)),
                         (0x100026E7, 0x1000276C, 0x100027F1, 0x1000288D, 0x100028B2))
        for address, table in ((0x1000273F, 0x10005038), (0x100027C4, 0x10004CE0),
                               (0x10002849, 0x10004980)):
            self.assertEqual(raw(address, 6), b"\xc7\x06" + struct.pack("<I", table))
        content, = class_metadata(pe, {"Sprite_Bubl_B1"})["types"]
        self.assertEqual(content["primaryTables"][0]["vtables"][0]["address"], "0x10004980")

    def test_present_fix_rects_preserves_state_dependent_bands_and_lower_body_rectangle(self):
        self.assertEqual(sha256(self.native_bytes(0x4A14B0, 0x275)).hexdigest(),
                         "1db699898697881f0f25dcbbb4e7154d7ebbe5c78fff098e111db46fbb8e652f")
        self.assertEqual(self.native_bytes(0x4A161E, 62), bytes.fromhex(
            "8b 86 6c 3c 00 00 83 c0 0a 89 86 74 3c 00 00 eb 2d "
            "8b 86 3c 35 00 00 3b c7 8b 86 6c 3c 00 00 74 0b "
            "8d 48 1e 89 8e 74 3c 00 00 eb 09 8d 50 2d 89 96 74 3c 00 00 "
            "83 c0 f6 89 86 6c 3c 00 00"))
        for call, target in ((0x4A1509, 0x4C0C90), (0x4A1543, 0x439320), (0x4A1612, 0x59430C)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        for address, expected in (
            (0x4A15AB, "ff 92 38 02 00 00"), (0x4A15CB, "ff 90 3c 02 00 00"),
            (0x4A15B3, "75 0c"), (0x4A15B5, "8a 44 24 54 84 c0 0f 84 9b 00 00 00"),
            (0x4A1605, "57 68 b0 bf 63 00 68 30 bf 63 00 57 50"),
            (0x4A1687, "ff 90 f0 02 00 00"), (0x4A169F, "ff 55 48"), (0x4A16B5, "ff 52 44"),
            (0x4A16C5, "ff 52 28"),
            (0x4A16F3, "8b 86 74 3c 00 00 89 86 b4 3b 00 00"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)

    def test_present_set_rects_has_nested_host_shortcut_lid_alignment_and_distinct_margins(self):
        self.assertEqual(sha256(self.native_bytes(0x4A1730, 0x1B1)).hexdigest(),
                         "eb38382dc55d408ebec6c9adfdd0ad7fe6605d66565c11aab40d907320dcb832")
        self.assertEqual(self.native_bytes(0x4A1740, 23), bytes.fromhex(
            "6a 00 68 b0 bf 63 00 68 30 bf 63 00 6a 00 50 e8 b8 2b 0f 00 83 c4 14"))
        self.assertEqual(self.native_bytes(0x4A175B, 26), bytes.fromhex(
            "8b 4c 24 18 81 c3 68 3c 00 00 53 8b 01 ff 90 2c 02 00 00 "
            "5b 83 c4 10 c2 08 00"))
        self.assertEqual(self.native_bytes(0x4A17BF, 17), bytes.fromhex(
            "6a 02 ff 92 8c 01 00 00 83 f8 19 0f 84 b0 00 00 00"))
        for address, expected in (
            (0x4A17A2, "0f 84 18 01 00 00"),
            (0x4A17DA, "8d 50 0a 3b ca 7d 15"),
            (0x4A1800, "8d 70 f6 3b d6 7e 11"),
            (0x4A1822, "8d 51 ec 3b c2 7e 15"),
            (0x4A1844, "8d 51 fb 3b c2 7d 15"),
            (0x4A1864, "8d 4d f6 3b d1 7e 41"),
            (0x4A17B5, "8b 30 8b 78 04 8b 68 0c"),
            (0x4A1888, "2b f1 2b f8 03 ce 03 c7"),
            (0x4A18A0, "03 ce 03 c7 89 4c 24 18 89 44 24 1c"),
            (0x4A18B7, "ff 52 2c"),
            (0x4A18C0, "8b 8b 74 3c 00 00"),
            (0x4A18CC, "89 4c 24 14 50 8b ce ff 92 2c 02 00 00"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        slots, _ = vtable_slots(self.native, 0x5B2768)
        self.assertEqual((slots[0x28 // 4], slots[0x2C // 4], slots[0x22C // 4]),
                         (0x420C10, 0x4A8040, 0x4209A0))
        self.assertEqual(self.native_bytes(0x4A0C2A, 12), bytes.fromhex(
            "ff 50 34 8b 48 04 83 c1 14 89 48 04"))
        self.assertEqual(self.native_bytes(0x4A0C50, 35), bytes.fromhex(
            "8b 01 83 ec 08 8d 54 24 00 52 ff 50 34 8b 4c 24 0c 8b 10 89 11 "
            "8b 40 04 89 41 04 8b c1 83 c4 08 c2 04 00"))

    def test_present_draw_skips_explicit_contents_when_closed_and_uses_takeout_b_boundary(self):
        self.assertEqual(sha256(self.native_bytes(0x4A19D0, 0x1DF)).hexdigest(),
                         "07e06d63b62a2f1906ab2d05b7b4ea973b7560fbcaa67593082d903f1b043e3b")
        self.assertEqual(self.native_bytes(0x4A1A3A, 14), bytes.fromhex(
            "8b 85 3c 35 00 00 3b c7 0f 84 30 01 00 00"))
        for call, target in ((0x4A1A35, 0x4AC7E0), (0x4A1A76, 0x4C0C90),
                             (0x4A1AE6, 0x435010), (0x4A1AF7, 0x435010),
                             (0x4A1B38, 0x435010), (0x4A1B40, 0x4354D0),
                             (0x4A1B55, 0x435B30), (0x4A1B71, 0x435540)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(self.native_bytes(0x4A1AA1, 3), bytes.fromhex("ff 50 70"))
        self.assertEqual(self.native_bytes(0x4A1AEF, 5), b"\x68" + struct.pack("<I", 0x64692C))
        self.assertEqual(self.native_bytes(0x64692C, 9), b"TakeOutB\0")
        self.assertEqual(self.native_bytes(0x4A1AFC, 5), bytes.fromhex("66 3b f0 7e 75"))
        self.assertEqual(self.native_bytes(0x4A1B45, 3), bytes.fromhex("8d 34 38"))
        self.assertEqual(self.native_bytes(0x4A1B64, 5), b"\x68\xfd\0\0\0")

    def test_present_away_frame_uses_state_group_plus_requested_offset(self):
        self.assertEqual(sha256(self.native_bytes(0x4A1980, 0x44)).hexdigest(),
                         "f688234d516e670302ca29fadcf7bf1345fa24d72300f57027857458a22fa8b0")
        self.assertEqual(self.native_bytes(0x4A1984, 20), bytes.fromhex(
            "8b 86 3c 35 00 00 85 c0 b8 30 65 64 00 75 05 b8 38 65 64 00"))
        self.assertEqual(self.native_bytes(0x646530, 6), b"AwayB\0")
        self.assertEqual(self.native_bytes(0x646538, 6), b"AwayA\0")
        self.assertEqual(self.native_bytes(0x4A19A3, 6), bytes.fromhex("8b 8e 60 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4A19AB, 5),
                         b"\xe8" + struct.pack("<i", 0x435010 - 0x4A19B0))
        self.assertEqual(self.native_bytes(0x4A19B0, 15), bytes.fromhex(
            "8b 54 24 14 8b ce 03 c2 50 ff 97 d0 02 00 00"))
        slots, _ = vtable_slots(self.native, 0x5B2768)
        self.assertEqual(slots[0x2D0 // 4], 0x4EBC20)

    def test_present_shelving_leaves_lid_and_removal_selects_state_specific_sequences(self):
        for address, size, digest in (
            (0x4A10E0, 0x18B, "a62808331a098baa27573ac980860b6b4f4ec0a24df534f7ccc198d5321a4d0b"),
            (0x4A13C0, 0xE5, "634587a666b8e84b69e831aad9af099ae10cd668b1c7b62fc44b2969e15e6beb"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        for call, target in ((0x4A1155, 0x4C0C90), (0x4A11B1, 0x4E0950), (0x4A122B, 0x4CDEC0),
                             (0x4A13DE, 0x4E0950), (0x4A1425, 0x435B00),
                             (0x4A1445, 0x4351A0), (0x4A1465, 0x4351A0), (0x4A1498, 0x4EBE10)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        for address, expected in (
            (0x4A1183, "6a 02"), (0x4A118A, "ff 90 8c 01 00 00"),
            (0x4A1190, "83 f8 19 0f 84 97 00 00 00"),
            (0x4A1230, "8b 44 24 10 46 3b f0"),
            (0x4A11A2, "ff 92 44 01 00 00"), (0x4A11D6, "ff 52 14"),
            (0x4A13CB, "8b 86 38 3c 00 00 85 c0 0f 84 98 00 00 00"),
            (0x4A1423, "6a 00"),
            (0x4A142A, "8b 86 3c 35 00 00 85 c0 b8 2c 69 64 00 75 05 b8 58 52 64 00"),
            (0x4A144A, "8b 86 3c 35 00 00 85 c0 b8 20 54 64 00 75 05 b8 4c 52 64 00"),
            (0x4A146A, "c6 86 66 36 00 00 00"),
            (0x4A1471, "8b 86 3c 35 00 00 b9 2c 54 64 00 85 c0 75 05 b9 f4 53 64 00"),
            (0x4A1485, "85 c0 b8 20 54 64 00 75 05 b8 4c 52 64 00 51 50 57 8b ce"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)

    def test_bowl_defaults_and_consumption_keep_quantity_separate_from_animation_stage(self):
        bowl = next(i for i in self.inventory["engineBases"] if i["name"] == "Sprite_Bowl")
        methods = {m["member"]: m for m in bowl["declaredExports"]}
        for name, slot in (("Eat", 0x254), ("IncrementSize", 0x2EC), ("SetRush", 0x2F0)):
            self.assertEqual(methods[name]["vtableMatches"],
                             [{"table": "0x005ac7a8", "objectOffset": 0, "slot": f"{slot:#x}"}])
        self.assertEqual(self.native_bytes(0x4948AC, 34), bytes.fromhex(
            "89 9e 68 3c 00 00 c7 86 6c 3c 00 00 64 00 00 00 89 9e 70 3c 00 00 "
            "88 9e 74 3c 00 00 89 9e 78 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4948DD, 10), bytes.fromhex("c7 86 80 3c 00 00 03 00 00 00"))
        for address, expected in ((0x494910, "8b 81 6c 3c 00 00 c3"),
                                   (0x494960, "8b 81 80 3c 00 00 c3"),
                                   (0x494970, "8a 81 84 3c 00 00 c3"),
                                   (0x494980, "8a 44 24 04 88 81 84 3c 00 00 c2 04 00")):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assertEqual(sha256(self.native_bytes(0x494920, 0x3E)).hexdigest(),
                         "109d399f1fdcc3cafb9a4d0f0e332d11dc2e18c12dd6e4e7ee1b1b571f989808")
        self.assertEqual(sha256(self.native_bytes(0x494DB0, 0xDF)).hexdigest(),
                         "e2f9d9a0271c7bffaad2e31b39b038197861de9ff1e01a00a1248a7eb856e1d2")
        for address, expected in (
            (0x494925, "8b 91 6c 3c 00 00 03 c2"),
            (0x494935, "83 f8 64"), (0x49493C, "7e 10"),
            (0x494DB8, "8b 8e 68 3c 00 00 85 c9 74 51"),
            (0x494DCE, "2b c7"), (0x494DDC, "85 c0 8d 44 24 0c 7f 04"),
            (0x494DEC, "89 be 6c 3c 00 00 74 12"),
            (0x494DF4, "b8 64 00 00 00 99 f7 f9 8b d8 8b c7 99 f7 fb 2b c8 49"),
            (0x494E06, "85 ff 89 8e 70 3c 00 00 0f 94 c3 eb 02 32 db"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)

    def test_bowl_rng_draws_and_refill_rush_order_are_native(self):
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))
        for call, modulus, lower in (
            (0x494B16, 80, 320), (0x494B2F, 160, 1280),
            (0x494D46, 80, 320), (0x494D5F, 160, 1280),
            (0x494E1F, 80, 320), (0x494E38, 160, 1280),
        ):
            expected = (bytes.fromhex("ff 15 a8 73 5a 00 c1 f8 02 99 b9") + struct.pack("<I", modulus)
                        + bytes.fromhex("f7 f9 81 c2") + struct.pack("<I", lower))
            self.assertEqual(self.native_bytes(call, len(expected)), expected)
        for address, size, digest in (
            (0x494A50, 0x15D, "0a18a719d27545404c97f5c01fe6b6a72ea3d05833d603a64b35cc21457fa643"),
            (0x494CE0, 0xC4, "694dc7bdc0a6af3508b311f28f7612d8ffb1974e7a7847ca76e99644dc5e09e3"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        for address, expected in (
            (0x494A72, "0f 85 2f 01 00 00"), (0x494A82, "49"),
            (0x494A8B, "78 04"), (0x494AA7, "8b 8e 40 08 00 00 85 c9 0f 84 f2 00 00 00"),
            (0x494AB5, "8a 96 44 08 00 00 84 d2 0f 84 e4 00 00 00"),
            (0x494AC3, "85 c0 0f 85 dc 00 00 00"),
            (0x494AEF, "8b be 38 08 00 00 8b c7 2b c1 8d 04 80 8d 04 80 c1 e0 02 99 f7 ff 5f 89 86 3c 08 00 00"),
            (0x494B52, "4a"), (0x494B7B, "83 b8 0c 01 00 00 03 75 19"),
            (0x494BA0, "6a 01 8b cd ff 50 4c"),
            (0x494CE3, "8a 86 74 3c 00 00 84 c0 0f 84 ad 00 00 00"),
            (0x494D22, "8b 8e 70 3c 00 00 8b 54 24 08 8d 86 70 3c 00 00 "
                       "3b ca 7c 04 8d 44 24 08 8b 00 85 c0 89 86 78 3c 00 00"),
            (0x494D76, "8b 8e 7c 3c 00 00 8d 86 7c 3c 00 00 3b ca 89 54 24 08 "
                       "8b c8 7c 04 8d 4c 24 08 8b 11 89 10 8b 86 78 3c 00 00"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        for call, target in ((0x494A57, 0x4A7500), (0x494B98, 0x4351A0),
                             (0x494D1D, 0x4351A0), (0x494E7F, 0x4351A0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))

    def test_bowl_animation_tables_update_and_use_preserve_stage_index(self):
        for address, prefix in ((0x645588, "Grabbed"), (0x6455A0, "Dropped"),
                                 (0x6455B8, "Resting"), (0x6455D0, "Used")):
            pointers = struct.unpack("<6I", self.native_bytes(address, 24))
            for pointer, suffix in zip(pointers, "ABCDEF"):
                expected = (prefix + suffix).encode() + b"\0"
                self.assertEqual(self.native_bytes(pointer, len(expected)), expected)
        self.assertEqual(sha256(self.native_bytes(0x494BB0, 0x8A)).hexdigest(),
                         "599cc4264e9e8b9c9a68001228b6bc74036cfaa980ac6e83b5fc76432458c8fd")
        for call, target in ((0x494BB4, 0x4A7670), (0x494BF9, 0x4BA5A0), (0x494C20, 0x4351A0),
                             (0x494C4E, 0x4EBAD0), (0x494C77, 0x4EBB50),
                             (0x494CAE, 0x4351A0), (0x494CC7, 0x4351A0), (0x494F4C, 0x4EBE10)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        for address, expected in (
            (0x494C0C, "8b 8e 40 08 00 00 8b 14 8d 88 55 64 00"),
            (0x494C31, "ff 90 f8 01 00 00"),
            (0x494C40, "8b 81 70 3c 00 00 8b 14 85 88 55 64 00"),
            (0x494C69, "8b 90 b8 55 64 00 8b 80 a0 55 64 00"),
            (0x494C9E, "7f 2c"),
            (0x494CCC, "8b 16 6a ff 6a 01 8b ce ff 92 a8 02 00 00"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)

    def test_bowl_host_reset_draw_layers_and_eating_offset(self):
        for address, size, digest in (
            (0x494E90, 0x93, "df85b96a49c83f6cba71cea7e7a43fa7f9dcbd57a385191152b23724f3984d25"),
            (0x494F60, 0xD7, "f5efda4ee8514aaecfdbf10ffe1ed6e05f4e19cad141a200732b91e10bdf7fac"),
            (0x4A2630, 0x56, "7b97f1b40d8504e9b8accc7c2b6f22edc264ce498ce12d3d4e519dd1c94f43af"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        for call, target in ((0x494EA8, 0x59430C), (0x494F18, 0x4EBDB0),
                             (0x494F98, 0x435010), (0x494FAA, 0x435010),
                             (0x494FE9, 0x435B30), (0x495009, 0x435540), (0x495029, 0x4AC7E0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        for address, expected in (
            (0x494EC2, "83 f8 04 74 11"), (0x494ED3, "83 f8 05 75 3d"),
            (0x494EE2, "c7 86 6c 3c 00 00 64 00 00 00 c7 86 70 3c 00 00 00 00 00 00"),
            (0x494EF8, "6a 07"), (0x494F02, "83 f8 06 75 0e"),
            (0x494F09, "6a 00 6a 11 8b ce ff 92 90 01 00 00"),
            (0x494F6E, "0f 8c ba 00 00 00"), (0x494F74, "83 f8 01 0f 8e 9a 00 00 00"),
            (0x494F7D, "83 f8 02 0f 85 a8 00 00 00"),
            (0x494FAF, "66 3b d8 7c 7a"), (0x494FB4, "66 83 ff ff 74 74"),
            (0x494FF6, "68 fd 00 00 00"),
            (0x4A2635, "b8 32 00 00 00"), (0x4A2658, "83 f8 ce"),
            (0x4A266B, "99 83 e2 03 03 c2 ba fb ff ff ff c1 f8 02 f7 d8"),
        ):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assertEqual(self.native_bytes(0x64570C, 7), b"FrontA\0")

    def test_bowl_variant_dispatch_keeps_flower_updates_and_catnip_configuration_distinct(self):
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5AC7A8)
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Bowl" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual(len(children), 9)
        self.assertEqual({name for name, _ in children},
                         {f"Sprite_Bowl_{suffix}" for suffix in ("C1", "C2", "D1", "D2", "F1", "N1", "T1", "W1", "W2")})
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                table = int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16)
                slots, _ = vtable_slots(pe, table)
                self.assertEqual((len(parent), len(slots)), (191, 191))
                expected = {"Sprite_Bowl_F1": [0, 0x258, 0x2CC, 0x2E4],
                            "Sprite_Bowl_N1": [0, 0x200, 0x258, 0x2A8, 0x2CC, 0x2E4]}.get(name, [0, 0x2A8, 0x2E4])
                self.assertEqual([i * 4 for i, t in enumerate(slots) if resolve(t) != parent[i]], expected)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                if name == "Sprite_Bowl_F1":
                    self.assertEqual(slots[1:3], [0x10002730, 0x10002940])
                else:
                    self.assertEqual([resolve(t) for t in slots[1:3]], [0x494A50, 0x494BB0])
                if name in {"Sprite_Bowl_C1", "Sprite_Bowl_C2", "Sprite_Bowl_D1", "Sprite_Bowl_D2", "Sprite_Bowl_T1"}:
                    offset = pe.rva_offset(0x1237, 10)
                    self.assertEqual(pe.data[offset:offset + 10], bytes.fromhex("c7 86 68 3c 00 00 05 00 00 00"))
                if name == "Sprite_Bowl_N1":
                    expected = bytes.fromhex(
                        "c7 86 68 3c 00 00 05 00 00 00 c6 86 74 3c 00 00 01 c7 86 80 3c 00 00 0a 00 00 00")
                    offset = pe.rva_offset(0x11FE, len(expected))
                    self.assertEqual(pe.data[offset:offset + len(expected)], expected)
                if name in {"Sprite_Bowl_W1", "Sprite_Bowl_W2"}:
                    offset = pe.rva_offset(0x1236, 6)
                    self.assertEqual(pe.data[offset:offset + 6], bytes.fromhex("5f 5b 5e c2 08 00"))

    def test_food_and_crumb_engine_defaults_and_dispatch(self):
        for name, table, changes in (
                ("Sprite_Food", 0x5AF94C, [0, 0x2EC, 0x2F0]),
                ("Sprite_Crum", 0x5AF5F8, [0, 0x198, 0x19C])):
            with self.subTest(name=name):
                item = next(e for e in self.inventory["engineBases"] if e["name"] == name)
                self.assertEqual(item["primaryParent"], "ToySprite")
                self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], changes)
                self.assertEqual(int(item["tables"][0]["address"], 16), table)
        self.assert_native_export(721, "??0Sprite_Food@@QAE@XZ", 0x49B1A0)
        self.assert_native_export(717, "??0Sprite_Crum@@QAE@XZ", 0x49AFD0)
        self.assertEqual(self.native_bytes(0x49B204, 5), bytes.fromhex("e8 c7 05 05 00"))
        self.assertEqual(self.native_bytes(0x49B034, 5), bytes.fromhex("e8 97 07 05 00"))
        self.assert_native_export(942, "??0ToySprite@@QAE@XZ", 0x4EB7D0)
        for address in (0x49B1CC, 0x49AFFC):
            self.assertEqual(self.native_bytes(address, 5), bytes.fromhex("bb 01 00 00 00"))
        self.assertEqual(self.native_bytes(0x49B23D, 24), bytes.fromhex(
            "88 9e 5c 36 00 00 88 9e 5d 36 00 00 88 9e 5e 36 00 00 88 9e 60 36 00 00"))
        self.assertEqual(self.native_bytes(0x49B06D, 25), bytes.fromhex(
            "88 9e 5e 36 00 00 88 9e 61 36 00 00 88 9e 62 36 00 00 c6 86 6a 36 00 00 00"))
        for address, offset in ((0x4205A0, 0x365C), (0x4205B0, 0x365D), (0x4205D0, 0x365E),
                                (0x4205F0, 0x3660), (0x420600, 0x3661), (0x420610, 0x3662),
                                (0x420680, 0x366A)):
            self.assertEqual(self.native_bytes(address, 7), b"\x8a\x81" + struct.pack("<I", offset) + b"\xc3")

    def test_food_crumb_creation_preserves_null_gate_and_initialization_order(self):
        self.assert_native_export(4702, "?GetNewCrum@Sprite_Food@@UAEPAVSprite_Crum@@XZ", 0x49B330)
        slots, _ = vtable_slots(self.native, 0x5AF94C)
        self.assertEqual(slots[0x2EC // 4:], [0x49B330, 0x594306])
        self.assertEqual(self.native_bytes(0x594306, 6), bytes.fromhex("ff 25 44 73 5a 00"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A7344], ("MSVCRT.dll", "_purecall"))
        self.assertEqual([slots[i // 4] for i in (0x34, 0x38, 0x2D8)], [0x48D490, 0x4A80A0, 0x4EB890])
        self.assert_native_export(4324, "?GetDrawPoint@XSprite@@UBE?AU?$XTPoint@H@@XZ", 0x48D490)
        self.assert_native_export(6119, "?SetDrawPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z", 0x4A80A0)
        self.assert_native_export(5218, "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z", 0x4EB890)
        self.assertEqual(self.native_bytes(0x49B330, 0x54), bytes.fromhex(
            "83 ec 10 56 57 8b f9 8b 07 ff 90 f0 02 00 00 8b f0 85 f6 74 37 "
            "8b 16 53 6a 00 6a 01 8b ce ff 92 d8 02 00 00 8b 07 8b 1e "
            "8d 4c 24 0c 51 8b cf ff 50 34 8b 50 04 8d 4c 24 14 52 8b 00 "
            "50 51 8b ce ff 53 38 5b 8b c6 5f 5e 83 c4 10 c3 5f 33 c0 5e 83 c4 10 c3"))

    def test_crumb_clicks_select_indexed_groups_without_bowl_consumption(self):
        self.assert_native_export(5947, "?RunClicksGrabbed@Sprite_Crum@@UAEXPBD@Z", 0x49B160)
        self.assert_native_export(5933, "?RunClicksDropped@Sprite_Crum@@UAEXPBD0@Z", 0x49B180)
        self.assertEqual(self.native_bytes(0x49B160, 0x16), bytes.fromhex(
            "8b 81 68 3c 00 00 8b 14 85 0c 5f 64 00 52 e8 5d 09 05 00 c2 04 00"))
        self.assertEqual(self.native_bytes(0x49B180, 0x1F), bytes.fromhex(
            "8b 81 68 3c 00 00 c1 e0 02 8b 90 3c 5f 64 00 8b 80 24 5f 64 00 "
            "52 50 e8 b4 09 05 00 c2 08 00"))
        for address, prefix in ((0x645F0C, "Grabbed"), (0x645F24, "Dropped"), (0x645F3C, "Resting")):
            pointers = struct.unpack("<6I", self.native_bytes(address, 24))
            names = [self.native_bytes(p, 16).split(b"\0", 1)[0].decode("ascii") for p in pointers]
            self.assertEqual(names, [prefix + letter for letter in "ABCDEF"])

    def test_cheese_food_and_crumb_keep_engine_behavior_except_three_primary_slots(self):
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        for base, name, table, host_table, count, changes in (
                ("Sprite_Food", "Sprite_Food_C1", 0x5AF94C, 0x5AF918, 189, [0, 0x2E4, 0x2F0]),
                ("Sprite_Crum", "Sprite_Crum_C1", 0x5AF5F8, 0x5AF5C4, 187, [0, 0x2E0, 0x2E4])):
            with self.subTest(name=name):
                children = [(n, o) for n, item in self.classes.items() for o in item["occurrences"]
                            if any(base in t["directBases"] for t in o["primaryTables"])]
                self.assertEqual([(n, o["module"]) for n, o in children], [(name, r"Resource\Toyz\Cheese.toy")])
                _, occurrence = children[0]
                pe = PeFile(self.root / "Resource" / "Toyz" / "Cheese.toy")
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                parent, _ = vtable_slots(self.native, table)
                slots, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual((len(parent), len(slots)), (count, count))
                self.assertEqual([i * 4 for i, t in enumerate(slots) if resolve(t) != parent[i]], changes)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                child_host, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                parent_host, _ = vtable_slots(self.native, host_table)
                self.assertEqual([resolve(t) for t in child_host], parent_host)

    def test_cheese_crumb_factory_and_random_variant_are_not_bowl_depletion(self):
        pe = PeFile(self.root / "Resource" / "Toyz" / "Cheese.toy")
        imports = imported_symbols(pe, 0x10000000)

        def read(address, size):
            offset = pe.rva_offset(address - 0x10000000, size)
            return pe.data[offset:offset + size]

        self.assertEqual(imports[0x100033AC], ("Petz 5.exe", 3293))
        self.assert_native_export(3293, "?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z", 0x463600)
        self.assertEqual(imports[0x10003010], ("MSVCRT.dll", "__RTDynamicCast"))
        self.assertEqual(imports[0x10003014], ("MSVCRT.dll", "rand"))
        self.assertEqual(sha256(read(0x10001650, 0x2A)).hexdigest(),
                         "4af50b3860ee649b01b12e70c05311b1ce8215f6a6331bf43aef6641308629ad")
        self.assertEqual(read(0x1000165C, 17), bytes.fromhex(
            "6a 00 6a 01 68 a0 52 00 10 6a 02 ff 15 ac 33 00 10"))
        for address, expected in ((0x100052A0, b"\\Resource\\Toyz\\Cheese.toy\0"),
                                  (0x100050A0, b".?AVXDownload@@\0"),
                                  (0x10005250, b".?AVToySprite@@\0")):
            self.assertEqual(read(address, len(expected)), expected)
        self.assertEqual(read(0x10001928, 6), bytes.fromhex("ff 25 10 30 00 10"))
        self.assertEqual(struct.unpack("<I", read(0x10001640, 4))[0], 0x1000155C)
        self.assertEqual(imports[0x1000339C], ("Petz 5.exe", 717))
        self.assertEqual(read(0x100015A8, 6), bytes.fromhex("ff 15 9c 33 00 10"))
        self.assertEqual(read(0x100015B4, 6), bytes.fromhex("c7 06 0c 35 00 10"))
        self.assertEqual(sha256(read(0x100011E0, 0x151)).hexdigest(),
                         "117b48c4141e9bece6fd2fc98967827ef310cf131ad1b10f3d9b05dba637e51e")
        self.assertEqual(read(0x100011F0, 6), bytes.fromhex("0f 84 1f 01 00 00"))
        self.assertEqual(read(0x10001315, 28), bytes.fromhex(
            "ff d7 c1 f8 02 25 01 00 00 80 79 05 48 83 c8 fe 40 89 86 68 3c 00 00 5f 5e c2 08 00"))

    def test_milk_engine_defaults_and_virtual_z_delegation(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Milk")
        self.assertEqual(item["primaryParent"], "ToySprite3D")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]],
                         [0, 0x2B0, 0x324, 0x330, 0x334])
        slots, _ = vtable_slots(self.native, 0x5B0E28)
        self.assertEqual(len(slots), 206)
        self.assertEqual([slots[i // 4] for i in (0x324, 0x330)], [0x49D1C0, 0x49D1D0])
        self.assert_native_export(726, "??0Sprite_Milk@@QAE@XZ", 0x49D0D0)
        self.assert_native_export(941, "??0ToySprite3D@@QAE@XZ", 0x4EBF50)
        self.assertEqual(self.native_bytes(0x49D134, 5), bytes.fromhex("e8 17 ee 04 00"))
        self.assertEqual(sha256(self.native_bytes(0x49D0D0, 0xE4)).hexdigest(),
                         "b627c51db3d5575b97412f6dc91601871985e56dbb72c05c5c347e4951051307")
        self.assertEqual(self.native_bytes(0x49D16D, 56), bytes.fromhex(
            "88 9e 5c 36 00 00 88 9e 5d 36 00 00 88 9e 5e 36 00 00 88 9e 60 36 00 00 "
            "c7 86 6c 36 00 00 05 00 00 00 c7 86 68 3c 00 00 03 00 00 00 "
            "89 9e 6c 3c 00 00 88 9e 70 3c 00 00"))
        self.assert_native_export(4422, "?GetGrabbedZ@Sprite_Milk@@UAEHXZ", 0x49D1C0)
        self.assert_native_export(4846, "?GetRestingZ@Sprite_Milk@@UAEH_N@Z", 0x49D1D0)
        self.assertEqual(self.native_bytes(0x49D1C0, 6), bytes.fromhex("b8 40 00 00 00 c3"))
        self.assertEqual(self.native_bytes(0x49D1D0, 11), bytes.fromhex("8b 01 ff 90 24 03 00 00 c2 04 00"))
        self.assertEqual(slots[0x110 // 4], 0x47F530)
        self.assert_native_export(6314, "?SetXYZRotation@ScriptSprite@@UAEXHHH_N@Z", 0x47F530)
        self.assertEqual(self.native_bytes(0x4EC621, 49), bytes.fromhex(
            "8b 2e 6a 00 6a 00 8b ce ff 95 30 03 00 00 8b 16 50 6a 00 8b ce "
            "ff 92 2c 03 00 00 50 8b 06 6a 00 8b ce ff 90 28 03 00 00 "
            "50 8b ce ff 95 10 01 00 00"))

    def test_milk_nonconst_hold_point_keeps_signed_gate_and_ball_zero_projection(self):
        slots, _ = vtable_slots(self.native, 0x5B0E28)
        self.assertEqual([slots[i // 4] for i in (0x28, 0x3C, 0x334)], [0x420C10, 0x4A8180, 0x49D210])
        self.assert_native_export(4454, "?GetHoldPoint@Sprite_Milk@@UAE?AU?$XTPoint@H@@XZ", 0x49D210)
        self.assert_native_export(4452, "?GetHoldPoint@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ", 0x4A8180)
        self.assert_native_export(4326, "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ", 0x420C10)
        self.assert_native_export(
            4167, "?GetBallOffset@XBallz@@QAEPBVBallFrameEx@@PAU?$XTPoint@H@@PAVBallState@@ABU?$XTRect@HJ@@H@Z",
            0x455140)
        self.assertEqual(sha256(self.native_bytes(0x49D210, 0x60)).hexdigest(),
                         "a093d413423c8be7e5ce246381154e9bf707c3f03f03c1ce2d279eb24b390247")
        self.assertEqual(self.native_bytes(0x49D217, 9), bytes.fromhex("83 be 10 33 00 00 ff 7e 14"))
        self.assertEqual(self.native_bytes(0x49D225, 5), bytes.fromhex("e8 56 af 00 00"))
        self.assertEqual(self.native_bytes(0x49D234, 35), bytes.fromhex(
            "8b 06 8b be 80 30 00 00 6a 00 8b ce ff 50 28 81 c6 b8 31 00 00 "
            "50 8d 4c 24 10 56 51 8b cf e8 e9 7e fb ff"))

    def test_milk_attachment_outputs_cover_both_selectors_and_default(self):
        slots, _ = vtable_slots(self.native, 0x5B0E28)
        self.assertEqual(slots[0x2B0 // 4], 0x49D270)
        self.assert_native_export(4386, "?GetFreeBallToAttachTo@Sprite_Milk@@UAEXW4E3DToyAttach@@HPAH1@Z", 0x49D270)
        self.assertEqual(self.native_bytes(0x49D270, 0x53), bytes.fromhex(
            "83 7c 24 04 01 75 35 83 7c 24 08 02 75 17 8b 44 24 0c 8b 4c 24 10 "
            "c7 00 01 00 00 00 c7 01 40 00 00 00 c2 10 00 "
            "8b 54 24 0c 8b 44 24 10 c7 02 02 00 00 00 c7 00 c0 ff ff ff c2 10 00 "
            "8b 4c 24 0c 8b 54 24 10 c7 01 00 00 00 00 c7 02 00 00 00 00 c2 10 00"))

    def test_milk_host_update_runs_parent_then_virtual_tugging(self):
        host, _ = vtable_slots(self.native, 0x5B0DF4)
        primary, _ = vtable_slots(self.native, 0x5B0E28)
        self.assertEqual(host[2], 0x4A5B30)
        self.assertEqual(primary[0x2EC // 4], 0x4EC930)
        self.assert_native_export(5981, "?RunUpdate@Sprite_Milk@@UAEXXZ", 0x4A5B30)
        self.assert_native_export(5993, "?RunUpdate@ToySprite3D@@UAEXXZ", 0x4EC570)
        self.assert_native_export(5996, "?RunUpdateTugging@ToySprite3D@@UAEXXZ", 0x4EC930)
        self.assertEqual(self.native_bytes(0x4A5B30, 0x1C), bytes.fromhex(
            "56 8b f1 e8 38 6a 04 00 8b 86 d0 cb ff ff 8d 8e d0 cb ff ff ff 90 ec 02 00 00 5e c3"))

    def test_milk_bottle_inherits_geometry_and_updates_and_initializes_lnz_before_fresh_gate(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Milk" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual([(name, o["module"]) for name, o in children],
                         [("Sprite_Milk_X1", r"Resource\Toyz\Milk Bottle.toy")])
        pe = PeFile(self.root / "Resource" / "Toyz" / "Milk Bottle.toy")
        imports = imported_symbols(pe, 0x10000000)
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}

        def resolve(target):
            return imported_executable_target(pe, 0x10000000, imports, exports, target)

        def read(address, size):
            offset = pe.rva_offset(address - 0x10000000, size)
            return pe.data[offset:offset + size]

        parent, _ = vtable_slots(self.native, 0x5B0E28)
        child, _ = vtable_slots(pe, 0x100024DC)
        self.assertEqual((len(parent), len(child)), (206, 206))
        self.assertEqual([(i * 4, t) for i, t in enumerate(child) if resolve(t) != parent[i]],
                         [(0, 0x100014A0), (0x2A8, 0x10001250), (0x2E4, 0x10001110)])
        item, = class_metadata(pe, {"Sprite_Milk_X1"}, include_secondary=True)["types"]
        host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
        child_host, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
        parent_host, _ = vtable_slots(self.native, 0x5B0DF4)
        self.assertEqual([resolve(t) for t in child_host], parent_host)
        self.assertEqual(resolve(child[0x318 // 4]), 0x4EC320)
        self.assert_native_export(5235, "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z", 0x4EC320)
        self.assertEqual(read(0x10003064, 5), b"Milk\0")
        self.assertEqual(read(0x10001110, 35), bytes.fromhex(
            "56 8b f1 6a 00 68 b4 3c 00 00 8b 06 68 64 30 00 10 ff 90 18 03 00 00 "
            "8a 44 24 08 84 c0 0f 84 0c 01 00 00"))
        self.assertEqual(imports[0x10002024], ("MSVCRT.dll", "rand"))
        self.assertEqual(sha256(read(0x10001110, 0x133)).hexdigest(),
                         "8dbf5c621dc6735fa21adabf22fd33b25245409f9da0c88f4f9b76511e00a57b")
        self.assertEqual(read(0x1000123D, 6), bytes.fromhex("5f 5b 5e c2 08 00"))

    def test_bone_engine_defaults_distinguish_shared_exports_from_slot_changes(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Bone")
        self.assertEqual(item["primaryParent"], "ToySprite3D")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x2B0, 0x328, 0x32C])
        primary, _ = vtable_slots(self.native, 0x5AC3E8)
        self.assertEqual(len(primary), 205)
        self.assertEqual([primary[i // 4] for i in (0x328, 0x32C, 0x330)], [0x494620, 0x494620, 0x494680])
        self.assert_native_export(706, "??0Sprite_Bone@@QAE@XZ", 0x494530)
        self.assertEqual(sha256(self.native_bytes(0x494530, 0xD8)).hexdigest(),
                         "e285e8ea0b4edfbe2eabdd7c79a2e692edc86d717aee9bb8ff05aa331f35deb6")
        self.assertEqual(self.native_bytes(0x494594, 5), bytes.fromhex("e8 b7 79 05 00"))
        self.assertEqual(self.native_bytes(0x4945CD, 44), bytes.fromhex(
            "88 9e 5c 36 00 00 88 9e 5d 36 00 00 88 9e 5e 36 00 00 88 9e 60 36 00 00 "
            "c7 86 68 3c 00 00 02 00 00 00 c7 86 6c 3c 00 00 04 00 00 00"))
        host, _ = vtable_slots(self.native, 0x5AC3B4)
        self.assertEqual(host[2], 0x4EC570)
        self.assert_native_export(5993, "?RunUpdate@ToySprite3D@@UAEXXZ", host[2])

    def test_bone_resting_xy_rng_gates_preserve_positive_half_turn(self):
        self.assert_native_export(4837, "?GetRestingX@Sprite_Bone@@UAEH_N@Z", 0x494620)
        self.assert_native_export(4841, "?GetRestingY@Sprite_Bone@@UAEH_N@Z", 0x494620)
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))
        self.assertEqual(self.native_bytes(0x494620, 0x5B), bytes.fromhex(
            "8a 44 24 04 56 84 c0 74 06 33 c0 5e c2 04 00 "
            "8b 35 a8 73 5a 00 ff d6 c1 f8 02 25 01 00 00 80 79 05 48 83 c8 fe 40 "
            "74 16 ff d6 c1 f8 02 99 b9 11 00 00 00 5e f7 f9 8b c2 83 e8 08 c2 04 00 "
            "ff d6 c1 f8 02 99 b9 11 00 00 00 f7 f9 83 c2 78 52 e8 ec c0 ff ff "
            "83 c4 04 5e c2 04 00"))
        self.assert_native_export(5598, "?NormalizeAngleFunc@@YAHH@Z", 0x490760)
        self.assertEqual(self.native_bytes(0x490760, 0x2D), bytes.fromhex(
            "8b 44 24 04 83 f8 80 7d 0f b9 7f 00 00 00 2b c8 c1 e9 08 c1 e1 08 03 c1 "
            "3d 80 00 00 00 7e 0d 8d 50 7f c1 ea 08 f7 da c1 e2 08 03 c2 c3"))

    def test_bone_resting_z_is_parent_code_and_always_draws_once(self):
        self.assert_native_export(4845, "?GetRestingZ@Sprite_Bone@@UAEH_N@Z", 0x494680)
        self.assert_native_export(4849, "?GetRestingZ@ToySprite3D@@UAEH_N@Z", 0x494680)
        self.assertEqual(self.native_bytes(0x494680, 0x19), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 11 00 00 00 f7 f9 8b c2 83 e8 08 c2 04 00"))

    def test_bone_attachment_default_is_ball_three_not_milk_zero(self):
        self.assert_native_export(4384, "?GetFreeBallToAttachTo@Sprite_Bone@@UAEXW4E3DToyAttach@@HPAH1@Z", 0x4946B0)
        slots, _ = vtable_slots(self.native, 0x5AC3E8)
        self.assertEqual(slots[0x2B0 // 4], 0x4946B0)
        self.assertEqual(self.native_bytes(0x4946B0, 0x53), bytes.fromhex(
            "83 7c 24 04 01 75 35 83 7c 24 08 04 75 17 8b 44 24 0c 8b 4c 24 10 "
            "c7 00 02 00 00 00 c7 01 40 00 00 00 c2 10 00 "
            "8b 54 24 0c 8b 44 24 10 c7 02 04 00 00 00 c7 00 c0 ff ff ff c2 10 00 "
            "8b 4c 24 0c 8b 54 24 10 c7 01 03 00 00 00 c7 02 00 00 00 00 c2 10 00"))

    def test_bone_variants_inherit_engine_rotation_but_have_distinct_lnz_keys(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Bone" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual({(name, o["module"]) for name, o in children},
                         {("Sprite_Bone_X1", r"Resource\Toyz\Bone.toy"),
                          ("Sprite_Bone_F1", r"Resource\Toyz\Fish Bone.toy")})
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5AC3E8)
        parent_host, _ = vtable_slots(self.native, 0x5AC3B4)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                def read(address, size):
                    offset = pe.rva_offset(address - 0x10000000, size)
                    return pe.data[offset:offset + size]

                table = int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16)
                slots, _ = vtable_slots(pe, table)
                self.assertEqual((len(parent), len(slots)), (205, 205))
                expected = [0, 0x2E4] if name == "Sprite_Bone_F1" else [0, 0x2A8, 0x2E4]
                self.assertEqual([i * 4 for i, t in enumerate(slots) if resolve(t) != parent[i]], expected)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                child_host, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual([resolve(t) for t in child_host], parent_host)
                self.assertEqual((slots[0x2E4 // 4], resolve(slots[0x318 // 4])), (0x10001110, 0x4EC320))
                key = b"Bone_F1\0" if name == "Sprite_Bone_F1" else b"Bone\0"
                self.assertEqual(read(0x10003064, len(key)), key)
                self.assertEqual(sha256(read(0x10001110, 0x133)).hexdigest(),
                                 "88ea248ea0eef17724f17be8c8cffed19b2dc74bfd57e7537cd41b2bbb542687")
                self.assertEqual(read(0x10001110, 35), bytes.fromhex(
                    "56 8b f1 6a 00 68 b4 3c 00 00 8b 06 68 64 30 00 10 ff 90 18 03 00 00 "
                    "8a 44 24 08 84 c0 0f 84 0c 01 00 00"))
                self.assertEqual(imports[0x10002008], ("MSVCRT.dll", "rand"))

    def test_brush_and_chew_defaults_and_primary_interfaces(self):
        for name, table, constructor, size, digest, flags in (
                ("Sprite_Brus", 0x5ACB30, 0x495140, 0xC4,
                 "bcbfe73705124750cd28e908421e568c1ab13379e85791bbbc4220d4fb283dfd", 0x4951DD),
                ("Sprite_Chew", 0x5AD220, 0x495910, 0xCE,
                 "d86ee07314c9e4e71c3ae6babc03b6fc67d00fa7ff00f68148e8417dc54a995d", 0x4959AD)):
            with self.subTest(name=name):
                item = next(e for e in self.inventory["engineBases"] if e["name"] == name)
                self.assertEqual(item["primaryParent"], "ToySprite")
                self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x274])
                slots, _ = vtable_slots(self.native, table)
                self.assertEqual(len(slots), 187)
                self.assertEqual(sha256(self.native_bytes(constructor, size)).hexdigest(), digest)
                self.assertEqual(self.native_bytes(flags, 24), bytes.fromhex(
                    "88 9e 5c 36 00 00 88 9e 5d 36 00 00 88 9e 5e 36 00 00 88 9e 60 36 00 00"))
        self.assert_native_export(708, "??0Sprite_Brus@@QAE@XZ", 0x495140)
        self.assert_native_export(712, "??0Sprite_Chew@@QAE@XZ", 0x495910)
        self.assertEqual(self.native_bytes(0x4959C5, 10), bytes.fromhex("c7 86 6c 36 00 00 05 00 00 00"))

    def test_brush_set_used_only_hands_actor_to_set_grabbing(self):
        self.assert_native_export(6292, "?SetUsed@Sprite_Brus@@UAEXPAVAlpoSprite@@@Z", 0x4954A0)
        self.assert_native_export(6152, "?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z", 0x4A86E0)
        slots, _ = vtable_slots(self.native, 0x5ACB30)
        self.assertEqual([slots[i // 4] for i in (0x220, 0x274)], [0x4A86E0, 0x4954A0])
        self.assertEqual(self.native_bytes(0x4954A0, 0x12), bytes.fromhex(
            "8b 54 24 04 8b 01 52 6a 00 ff 90 20 02 00 00 c2 04 00"))

    def test_chew_set_used_gates_both_group_and_foley_on_queue_exhaustion(self):
        self.assert_native_export(6294, "?SetUsed@Sprite_Chew@@UAEXPAVAlpoSprite@@@Z", 0x495AA0)
        self.assert_native_export(5737, "?PushGroup@Petz5Filmstrip@@QAEXPBD@Z", 0x4351A0)
        self.assert_native_export(5666, "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z", 0x4A8CE0)
        slots, _ = vtable_slots(self.native, 0x5AD220)
        self.assertEqual([slots[i // 4] for i in (0x274, 0x2A8)], [0x495AA0, 0x4A8CE0])
        self.assertEqual(self.native_bytes(0x64510C, 6), b"UsedA\0")
        self.assertEqual(self.native_bytes(0x495AA0, 0x3D), bytes.fromhex(
            "56 8b f1 57 8b 8e 24 3c 00 00 8b 81 14 01 00 00 8b 90 90 00 00 00 "
            "8b b8 98 00 00 00 3b d7 7f 18 68 0c 51 64 00 e8 d6 f6 f9 ff "
            "8b 06 6a ff 6a 05 8b ce ff 90 a8 02 00 00 5f 5e c2 04 00"))
        host, _ = vtable_slots(self.native, 0x5AD1EC)
        self.assertEqual(host[2], 0x58BD00)
        self.assert_native_export(5994, "?RunUpdate@ToySprite@@UAEXXZ", host[2])

    def test_brush_update_pet_query_strict_overlap_and_repeated_feedback(self):
        self.assert_native_export(5969, "?RunUpdate@Sprite_Brus@@UAEXXZ", 0x4952D0)
        self.assert_native_export(5957, "?RunUpdate@AlpoSprite@@UAEXXZ", 0x4A7670)
        self.assertEqual(sha256(self.native_bytes(0x4952D0, 0x1C4)).hexdigest(),
                         "0248d9667fe4b3017a3ddf974e20bbe0fb301bcf2b27c8483e4a257cad47bdce")
        host, _ = vtable_slots(self.native, 0x5ACAFC)
        self.assertEqual(host[2], 0x4952D0)
        self.assertEqual(self.native_bytes(0x49530F, 5), bytes.fromhex("e8 5c 23 01 00"))
        self.assertEqual(self.native_bytes(0x49532C, 8), bytes.fromhex("3b ca 0f 8f 22 01 00 00"))
        self.assertEqual(self.native_bytes(0x495348, 8), bytes.fromhex("85 c0 0f 84 06 01 00 00"))
        self.assertEqual(self.native_bytes(0x49535C, 21), bytes.fromhex(
            "e8 3f 52 02 00 3b f8 74 0c 39 9d f0 fe ff ff 0f 84 e5 00 00 00"))
        self.assert_native_export(1981, "??_7PetzMatch@@6B@", 0x5A76E0)
        self.assert_native_export(6472, "?Test@PetzMatch@@UBE_NPAVAlpoSprite@@H@Z", 0x405940)
        match, _ = vtable_slots(self.native, 0x5A76E0)
        self.assertEqual(match[5], 0x405940)
        self.assertEqual(self.native_bytes(0x405940, 12), bytes.fromhex("8b 4c 24 04 8b 01 ff 50 10 c2 08 00"))
        self.assertEqual(self.native_bytes(0x49537A, 12), bytes.fromhex("c7 44 24 1c e0 76 5a 00 89 5c 24 28"))
        self.assertEqual(self.native_bytes(0x495386, 5), bytes.fromhex("a1 20 a8 66 00"))
        self.assertEqual(self.native_bytes(0x49539D, 5), bytes.fromhex("e8 ee 65 f8 ff"))
        self.assertEqual(self.native_bytes(0x41B9F2, 5), bytes.fromhex("e8 99 52 0a 00"))
        self.assert_native_export(4468, "?GetHostList@Host@@QBEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z", 0x4C0C90)
        self.assertEqual(self.native_bytes(0x4953F3, 4), bytes.fromhex("3b f8 74 54"))
        self.assertEqual(self.native_bytes(0x495407, 38), bytes.fromhex(
            "8b 08 8b 57 08 3b ca 7d 3b 8b 50 04 8b 4f 0c 3b d1 7d 31 "
            "8b 48 08 8b 17 3b ca 7e 28 8b 50 0c 8b 47 04 3b d0 7e 1e"))
        self.assertEqual(self.native_bytes(0x49542D, 41), bytes.fromhex(
            "8b 8d f4 07 00 00 68 0c 51 64 00 e8 63 fd f9 ff "
            "8b 06 6a ff 6a 05 8b ce ff 90 a8 02 00 00 "
            "8b 44 24 14 43 3b d8 7c 8e 33 db"))
        primary, _ = vtable_slots(self.native, 0x5ACB30)
        self.assertEqual([primary[i // 4] for i in (0x28, 0x1F8, 0x21C)], [0x420C10, 0x4A7F70, 0x420960])
        self.assert_native_export(6516, "?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ", 0x4A7F70)
        self.assertEqual(self.native_bytes(0x495456, 18), bytes.fromhex(
            "8b 95 d0 cb ff ff 8d 8d d0 cb ff ff ff 92 f8 01 00 00"))

    def test_brush_and_chew_variants_keep_explicit_use_and_update_exceptions(self):
        brush = {
            "Sprite_Brus_C1": ([0, 0x2A8, 0x2E4], {}),
            "Sprite_Brus_D1": ([0, 0x2A8, 0x2E4], {}),
            "Sprite_Spon_S1": ([0, 0x40, 0x2A8, 0x2E4], {}),
            "Sprite_Towl_T1": ([0, 0x40, 0x2A8, 0x2E4], {8: 0x10001110}),
        }
        chew = {
            "Sprite_Chew_C1": ([0, 0x1EC, 0x274, 0x2A8, 0x2E4], {8: 0x10001700}),
            "Sprite_Chew_D1": ([0, 0x1EC, 0x274, 0x2A8, 0x2E4], {8: 0x100015F0}),
            "Sprite_Chew_P1": ([0, 0x1EC, 0x274, 0x2A8, 0x2E4], {8: 0x100015F0}),
            "Sprite_Chew_K1": ([0, 0x2A8, 0x2E4], {}),
            "Sprite_Chew_L1": ([0, 0x2A8, 0x2E4], {}),
            "Sprite_Chew_W1": ([0, 0x2A8, 0x2E4], {}),
            "Sprite_Chew_R1": ([0, 0x40, 0x198, 0x19C, 0x200, 0x2A8, 0x2CC, 0x2E0, 0x2E4], {}),
            "Sprite_Chew_U1": ([0, 0x40, 0x198, 0x19C, 0x200, 0x2A8, 0x2CC, 0x2E0, 0x2E4], {}),
        }
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        for base, table, host_table, expected in (
                ("Sprite_Brus", 0x5ACB30, 0x5ACAFC, brush), ("Sprite_Chew", 0x5AD220, 0x5AD1EC, chew)):
            children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                        if any(base in t["directBases"] for t in o["primaryTables"])]
            self.assertEqual(len(children), len(expected))
            self.assertEqual({name for name, _ in children}, set(expected))
            parent, _ = vtable_slots(self.native, table)
            parent_host, _ = vtable_slots(self.native, host_table)
            for name, occurrence in children:
                with self.subTest(name=name):
                    pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                    imports = imported_symbols(pe, 0x10000000)

                    def resolve(target):
                        return imported_executable_target(pe, 0x10000000, imports, exports, target)

                    child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                    self.assertEqual((len(child), len(parent)), (187, 187))
                    self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], expected[name][0])
                    item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                    host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                    child_host, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                    self.assertEqual((len(child_host), len(parent_host)), (12, 12))
                    self.assertEqual({i * 4: t for i, t in enumerate(child_host) if resolve(t) != parent_host[i]},
                                     expected[name][1])

    def test_spray_bottle_defaults_and_host_factory_link_mist_after_initialization(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Spra")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]],
                         [0, 0x6C, 0x19C, 0x2DC, 0x2E8, 0x2EC])
        slots, _ = vtable_slots(self.native, 0x5B389C)
        self.assertEqual(len(slots), 188)
        self.assertEqual([slots[i // 4] for i in (0x2DC, 0x2E8, 0x2EC)], [0x4CFDB0, 0x4A3A30, 0x594306])
        self.assert_native_export(740, "??0Sprite_Spra@@QAE@XZ", 0x4A3890)
        self.assertEqual(sha256(self.native_bytes(0x4A3890, 0xDF)).hexdigest(),
                         "56e0e46d74ab328701c0556ace044f5f9dfa1b09d241fc0a2598f5fde547add1")
        self.assertEqual(self.native_bytes(0x4A3934, 44), bytes.fromhex(
            "88 9e 5c 36 00 00 88 9e 5d 36 00 00 88 9e 5e 36 00 00 88 9e 60 36 00 00 "
            "c7 86 6c 36 00 00 05 00 00 00 c7 86 68 3c 00 00 00 00 00 00"))
        self.assert_native_export(4316, "?GetDontBringToScreenSaver@Sprite_Spra@@UBE_NXZ", 0x4CFDB0)
        self.assertEqual(self.native_bytes(0x4CFDB0, 3), bytes.fromhex("b0 01 c3"))
        self.assert_native_export(5232, "?InitToyHostStuff@Sprite_Spra@@UAEXXZ", 0x4A3A30)
        self.assert_native_export(5190, "?InitHost@Host@@QAEXW4EOpen@@_NH@Z", 0x4C0790)
        self.assertEqual(self.native_bytes(0x4A3A30, 0x44), bytes.fromhex(
            "56 8b f1 6a 00 6a 00 6a 00 8d 8e 30 34 00 00 e8 4c cd 01 00 "
            "8b 06 8b ce ff 90 ec 02 00 00 85 c0 89 86 68 3c 00 00 74 1a "
            "8b 10 6a 00 6a 01 8b c8 ff 92 d8 02 00 00 8b 86 68 3c 00 00 "
            "89 b0 68 3c 00 00 5e c3"))

    def test_spray_deletion_request_forwards_to_mist_before_parent_for_either_flag(self):
        self.assert_native_export(6254, "?SetShouldIBeDeleted@Sprite_Spra@@UAE_N_N@Z", 0x499CC0)
        self.assert_native_export(6251, "?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z", 0x4A85E0)
        slots, _ = vtable_slots(self.native, 0x5B389C)
        self.assertEqual(slots[0x6C // 4], 0x499CC0)
        self.assertEqual(self.native_bytes(0x499CC0, 0x25), bytes.fromhex(
            "56 8b f1 57 8b 7c 24 0c 8b 8e 68 3c 00 00 85 c9 74 06 "
            "8b 01 57 ff 50 6c 57 8b ce e8 00 e9 00 00 5f 5e c2 04 00"))

    def test_spray_click_speed_gates_only_sound_and_reactivates_stored_mist(self):
        self.assert_native_export(5940, "?RunClicksDropped@Sprite_Spra@@UAEXPBD0@Z", 0x4A3A80)
        self.assertEqual(sha256(self.native_bytes(0x4A3A80, 0xE7)).hexdigest(),
                         "e3adf64d08f49ae2b2699987d90d5e0945fc18b8f15bf48eaecde65a646593b3")
        self.assertEqual(self.native_bytes(0x4A3A92, 5), bytes.fromhex("e8 b9 80 04 00"))
        self.assertEqual(self.native_bytes(0x4A3A97, 14), bytes.fromhex("8b 86 68 3c 00 00 85 c0 0f 84 bb 00 00 00"))
        self.assert_native_export(4905, "?GetSpeed@AlpoSprite@@UAENXZ", 0x420B50)
        slots, _ = vtable_slots(self.native, 0x5B389C)
        self.assertEqual(slots[0x27C // 4], 0x420B50)
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5B34E8, 8))[0], 30.0)
        self.assertEqual(self.native_bytes(0x4A3AAF, 27), bytes.fromhex(
            "dc 1d e8 34 5b 00 df e0 f6 c4 01 75 0e "
            "8b 06 6a ff 6a 01 8b ce ff 90 a8 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A3AE5, 12), bytes.fromhex("8b b6 68 3c 00 00 6a ff 56 8b 58 04"))
        self.assert_native_export(5554, "?MoveAlpoToHere@Oberon@@QBEAAVAlpoSprite@@AAV2@H@Z", 0x4CDEC0)
        self.assert_native_export(5860, "?Reset@Petz5Filmstrip@@QAEX_N@Z", 0x435B00)
        self.assert_native_export(10023, "?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z", 0x4391E0)
        for address, expected in (
                (0x4A3AF1, "b9 10 a8 66 00 e8 c5 a3 02 00"),
                (0x4A3B01, "6a 00 e8 f8 1f f9 ff"),
                (0x4A3B0E, "68 0c 51 64 00 e8 88 16 f9 ff"),
                (0x4A3B2A, "e8 b1 56 f9 ff"),
                (0x4A3B35, "8b 86 74 3c 00 00 8b 8e 70 3c 00 00"),
                (0x4A3B59, "89 8e 6c 3c 00 00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(expected))), bytes.fromhex(expected))

    def test_mist_nonvirtual_spray_preserves_activation_bounds_offsets_and_actor_argument(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Mist")
        member = next(e for e in item["declaredExports"] if e["member"] == "Spray")
        self.assertEqual(member["kind"], "nonvirtual")
        self.assert_native_export(6350, "?Spray@Sprite_Mist@@QAEXU?$XTPoint@H@@PAVAlpoSprite@@@Z", 0x4A3800)
        self.assertEqual(sha256(self.native_bytes(0x4A3800, 0x86)).hexdigest(),
                         "6bf4357704c42c0e358443fc64dfaef2bd705a6946733b63b1d9f5f166404957")
        self.assertEqual(self.native_bytes(0x4A3807, 26), bytes.fromhex(
            "6a ff 56 b9 10 a8 66 00 e8 ac a6 02 00 8b 8e 24 3c 00 00 6a 00 e8 df 22 f9 ff"))
        self.assertEqual(self.native_bytes(0x4A384E, 28), bytes.fromhex(
            "8b 4c 24 20 8b 96 74 3c 00 00 8b 44 24 1c 8b be 70 3c 00 00 "
            "03 ca 8b 16 03 c7 51 50"))
        self.assertEqual(self.native_bytes(0x4A3874, 18), bytes.fromhex(
            "8b 4c 24 24 5f 89 8e 6c 3c 00 00 5e 83 c4 10 c2 0c 00"))

    def test_spray_factories_link_four_mist_variants_with_love_update_exception(self):
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        bottles = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                   if any("Sprite_Spra" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual({name for name, _ in bottles}, {f"Sprite_Spra_{s}" for s in ("W1", "F1", "P1", "L1")})
        self.assertEqual(len(bottles), 4)
        for name, occurrence in bottles:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def read(address, size):
                    offset = pe.rva_offset(address - 0x10000000, size)
                    return pe.data[offset:offset + size]

                def word(address):
                    return struct.unpack("<I", read(address, 4))[0]

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                mist = "Sprite_Mist_" + name[-2:]
                items = {t["name"]: t for t in class_metadata(pe, {name, mist}, include_secondary=True)["types"]}
                for child_name, table, host_table, changes, count in (
                        (name, 0x5B389C, 0x5B3868, [0, 0x2A8, 0x2E4, 0x2EC], 188),
                        (mist, 0x5B3548, 0x5B3514, [0, 0x2E0, 0x2E4], 187)):
                    item = items[child_name]
                    parent, _ = vtable_slots(self.native, table)
                    child, _ = vtable_slots(pe, int(item["primaryTables"][0]["vtables"][0]["address"], 16))
                    self.assertEqual((len(parent), len(child)), (count, count))
                    self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], changes)
                    host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                    child_host, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                    parent_host, _ = vtable_slots(self.native, host_table)
                    self.assertEqual((len(child_host), len(parent_host)), (12, 12))
                    expected_host = {8: 0x100012F0} if child_name == "Sprite_Mist_L1" else {}
                    self.assertEqual({i * 4: t for i, t in enumerate(child_host) if resolve(t) != parent_host[i]},
                                     expected_host)
                bottle, _ = vtable_slots(pe, int(items[name]["primaryTables"][0]["vtables"][0]["address"], 16))
                factory = bottle[0x2EC // 4]
                for offset, expected in ((0, "6a 00 68"), (7, "68"), (12, "6a 00 6a 01 68"),
                                         (21, "6a 02 ff 15"), (29, "83 c4 0c 50 e8"), (38, "83 c4 14 c3")):
                    self.assertEqual(read(factory + offset, len(bytes.fromhex(expected))), bytes.fromhex(expected))
                for address, expected in ((word(factory + 3) + 8, b".?AVToySprite@@\0"),
                                          (word(factory + 8) + 8, b".?AVXDownload@@\0"),
                                          (word(factory + 17), ("\\" + occurrence["module"]).encode("ascii") + b"\0")):
                    self.assertEqual(read(address, len(expected)), expected)
                self.assertEqual(imports[word(factory + 25)], ("Petz 5.exe", 3293))
                cast = factory + 38 + struct.unpack("<i", read(factory + 34, 4))[0]
                self.assertEqual(read(cast, 2), bytes.fromhex("ff 25"))
                self.assertEqual(imports[word(cast + 2)], ("MSVCRT.dll", "__RTDynamicCast"))
                get_sprite = int(next(e["address"] for e in named_exports(pe) if e["name"] == "GetSprite"), 16)
                self.assertEqual(read(get_sprite + 0x11, 18), bytes.fromhex(
                    "8b 87 08 03 00 00 83 f8 04 0f 87 64 01 00 00 ff 24 85"))
                branch = word(word(get_sprite + 0x23) + 4)
                self.assertEqual(read(branch + 0x4C, 2), bytes.fromhex("ff 15"))
                self.assertEqual(imports[word(branch + 0x4E)], ("Petz 5.exe", 727))
                self.assertEqual(read(branch + 0x58, 2), bytes.fromhex("c7 06"))
                self.assertEqual(word(branch + 0x5A),
                                 int(items[mist]["primaryTables"][0]["vtables"][0]["address"], 16))

    def test_mist_defaults_keep_owner_actor_and_offsets_zero_and_use_secondary_update(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Mist")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0])
        host, _ = vtable_slots(self.native, 0x5B3514)
        self.assertEqual(host[2], 0x4A31F0)
        self.assert_native_export(727, "??0Sprite_Mist@@QAE@XZ", 0x4A3050)
        self.assert_native_export(5982, "?RunUpdate@Sprite_Mist@@UAEXXZ", 0x4A31F0)
        self.assertEqual(sha256(self.native_bytes(0x4A3050, 0xDB)).hexdigest(),
                         "930dda082bf58f2e0576d47c22291f8c3c7435d58a6f96b744cdba037194dca1")
        self.assertEqual(self.native_bytes(0x4A306E, 2), bytes.fromhex("33 db"))
        self.assertEqual(self.native_bytes(0x4A30EC, 48), bytes.fromhex(
            "88 9e 65 36 00 00 88 9e 67 36 00 00 88 9e 69 36 00 00 88 9e 6a 36 00 00 "
            "89 9e 68 3c 00 00 89 9e 6c 3c 00 00 89 9e 70 3c 00 00 89 9e 74 3c 00 00"))

    def test_mist_expiry_continues_to_frame_two_gate_and_queries_all_matching_hosts(self):
        self.assertEqual(sha256(self.native_bytes(0x4A31F0, 0x603)).hexdigest(),
                         "a5dc4dc224f2344ad036139b155c44e383ced71a36a8ed1f72b215d1f6b25a59")
        self.assertEqual(self.native_bytes(0x4A3235, 5), bytes.fromhex("e8 36 44 00 00"))
        self.assertEqual(self.native_bytes(0x4A3252, 45), bytes.fromhex(
            "3b ca 7f 29 6a ff 68 44 6f 64 00 b9 10 a8 66 00 89 bd 3c 08 00 00 "
            "e8 c3 ba 02 00 8d 95 d0 cb ff ff 50 52 b9 10 a8 66 00 e8 81 ac 02 00"))
        self.assert_native_export(4137, "?GetArea@Oberon@@QBEPAVArea@@PBD@Z", 0x4CED30)
        self.assert_native_export(5555, "?MoveAlpoToHost@Oberon@@QBEAAVAlpoSprite@@AAV2@AAVHost@@H@Z", 0x4CDF00)
        self.assertEqual(self.native_bytes(0x646F44, 5), b"Crib\0")
        self.assertEqual(self.native_bytes(0x4A327F, 23), bytes.fromhex(
            "8b 85 f4 07 00 00 66 8b 80 12 01 00 00 66 3d 02 00 0f 85 1d 05 00 00"))
        self.assertEqual(self.native_bytes(0x4A32B4, 3), bytes.fromhex("83 eb 1e"))
        self.assert_native_export(1962, "??_7Match@@6B@", 0x5A79B8)
        self.assert_native_export(6469, "?Test@Match@@UBE_NPAVAlpoSprite@@H@Z", 0x40D200)
        self.assertEqual(self.native_bytes(0x40D200, 5), bytes.fromhex("b0 01 c2 08 00"))
        self.assertEqual(self.native_bytes(0x4A32CC, 12), bytes.fromhex("c7 44 24 48 b8 79 5a 00 89 7c 24 54"))
        self.assertEqual(self.native_bytes(0x4A32F2, 5), bytes.fromhex("e8 99 86 f7 ff"))
        self.assertEqual(self.native_bytes(0x4A379F, 38), bytes.fromhex(
            "8b 44 24 24 47 3b f8 89 7c 24 18 0f 8c 6c fb ff ff 33 ff 5e "
            "8b 85 d0 cb ff ff 8d 8d d0 cb ff ff ff 90 f8 01 00 00"))

    def test_mist_pet_case_occlusion_threshold_and_both_event_paths(self):
        self.assert_native_export(10030, "?Get_g_Case@@YA?AV?$XTSmartPtr@PAVSprite_Case@@@@XZ", 0x4E0950)
        self.assert_native_export(4533, "?GetIsBehind@AlpoSprite@@UBE_NABVXSprite@@_N@Z", 0x4A7A70)
        self.assert_native_export(5732, "?PushEvent@PetSprite@@UAEXW4EventName@@PAVAlpoSprite@@1@Z", 0x4FFD90)
        pet, _ = vtable_slots(self.native, 0x5B7E28)
        self.assertEqual([pet[i // 4] for i in (0x1B8, 0x790)], [0x4A7A70, 0x4FFD90])
        self.assertEqual(self.native_bytes(0x4A334E, 3), bytes.fromhex("6a 01 50"))
        self.assertEqual(self.native_bytes(0x4A335B, 6), bytes.fromhex("ff 92 b8 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A3388, 8), bytes.fromhex("84 db 0f 84 35 01 00 00"))
        self.assertEqual(self.native_bytes(0x439310, 16), bytes.fromhex(
            "8b c1 33 c9 89 08 89 48 04 89 48 08 89 48 0c c3"))
        self.assertEqual(self.native_bytes(0x4A3459, 5), bytes.fromhex("e8 b2 5e f9 ff"))
        self.assertEqual(sha256(self.native_bytes(0x4A348B, 0x3E)).hexdigest(),
                         "ac71411c5e786c6eadec1016d4c8a90d93ec267ba90ae7d343f7083bb74e591b")
        self.assertEqual(self.native_bytes(0x4A34AF, 26), bytes.fromhex(
            "83 ff 32 7d 0d 83 f9 32 7d 08 8b 7c 24 18 32 db eb 08 8b 7c 24 18 8a 5c 24 13"))
        for address, event, cursor_call in ((0x4A34FF, 14, "e8 92 70 01 00"),
                                           (0x4A352B, 13, "e8 66 70 01 00")):
            expected = (bytes.fromhex("8b 85 3c 08 00 00 85 c0 75 05") + bytes.fromhex(cursor_call) +
                        bytes.fromhex("8b 16 50 8b 85 38 08 00 00 8b ce 50 6a") + bytes([event]) +
                        bytes.fromhex("ff 92 90 07 00 00"))
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_mist_mouse_contact_uses_state_brain_and_owner_property_gates(self):
        mouse, _ = vtable_slots(self.native, 0x5B7124)
        self.assertEqual(mouse[0x3A0 // 4], 0x4B6EE0)
        self.assert_native_export(3326, "?DetachSprites@CharacterSprite@@UAEXHH@Z", 0x4B6EE0)
        state, _ = vtable_slots(self.native, 0x5B70BC)
        self.assertEqual(state[2], 0x45B580)
        self.assert_native_export(4292, "?GetCurState@StateMachine@@UAEHXZ", 0x45B580)
        brain, _ = vtable_slots(self.native, 0x5A95BC)
        self.assertEqual(brain[4], 0x45B590)
        self.assert_native_export(968, "??0XBrain@@QAE@XZ", 0x45B4E0)
        self.assert_native_export(6303, "?SetVal@XBrain@@UAEXH@Z", 0x45B590)
        self.assertEqual(self.native_bytes(0x4CC65A, 8), bytes.fromhex("e8 81 ee f8 ff 83 c6 2c"))
        self.assertEqual(sha256(self.native_bytes(0x4A35AE, 0x67)).hexdigest(),
                         "3803a01d2907637f937235661d1d80697171c807c92f5c35bcd971a3ad16ae68")
        self.assertEqual(self.native_bytes(0x4A35BD, 9), bytes.fromhex("83 f8 01 0f 84 d9 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A35C6, 34), bytes.fromhex(
            "8b 06 68 9a 02 00 00 6a ff 8b ce ff 90 a0 03 00 00 "
            "8b 86 4c 3d 00 00 6a 64 8b 50 2c 8d 48 2c ff 52 10"))
        self.assertEqual(self.native_bytes(0x4A3600, 16), bytes.fromhex(
            "83 f8 1a 0f 85 96 01 00 00 c6 86 a4 3d 00 00 01"))

    def test_mist_toy_property_updates_and_bowl_seed_refill_are_separate_branches(self):
        self.assertEqual(sha256(self.native_bytes(0x4A366C, 0x133)).hexdigest(),
                         "8874086ec099b7150ab28b0b571713d52fba2e7e7489b6f3517432fe369407dc")
        self.assertEqual(self.native_bytes(0x4A366C, 30), bytes.fromhex(
            "8b 16 6a 0e 8b ce ff 92 8c 01 00 00 85 c0 75 0e "
            "8b 06 6a 01 6a 0e 8b ce ff 90 90 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A3696, 9), bytes.fromhex("83 f8 05 0f 85 80 00 00 00"))
        self.assertEqual(self.native_bytes(0x4A36AB, 5), bytes.fromhex("83 f8 04 74 6f"))
        self.assertEqual(self.native_bytes(0x4A36C4, 5), bytes.fromhex("83 f8 17 75 4a"))
        self.assertEqual(self.native_bytes(0x4A36D5, 5), bytes.fromhex("83 f8 06 75 45"))
        self.assertEqual(self.native_bytes(0x4A372B, 5), bytes.fromhex("83 f8 1f 75 6f"))
        self.assertEqual(self.native_bytes(0x4A3744, 5), bytes.fromhex("83 f8 17 75 4a"))
        self.assertEqual(self.native_bytes(0x4A3755, 5), bytes.fromhex("83 f8 06 75 45"))
        for address, expected in (
                (0x4A36EE, "83 c0 14 89 44 24 18 83 f8 64 8d 44 24 18 7c 04 8d 44 24 1c"),
                (0x4A376E, "83 c0 14 89 44 24 1c 83 f8 64 8d 44 24 1c 7c 04 8d 44 24 18"),
                (0x4A3713, "8b 16 6a 03 8b ce ff 92 f0 02 00 00"),
                (0x4A3793, "8b 16 6a 03 8b ce ff 92 f8 02 00 00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(expected))), bytes.fromhex(expected))
        bowl, _ = vtable_slots(self.native, 0x5AC7A8)
        seed, _ = vtable_slots(self.native, 0x5B2AE8)
        self.assertEqual((bowl[0x2F0 // 4], seed[0x2F8 // 4]), (0x494CE0, 0x4A23F0))
        self.assert_native_export(6241, "?SetRush@Sprite_Bowl@@UAEHH@Z", 0x494CE0)
        self.assert_native_export(6242, "?SetRush@Sprite_Seed@@UAEHH@Z", 0x4A23F0)

    def test_seed_constructor_keeps_packet_live_variant_stage_and_quantity_separate(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Seed")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]],
                         [0, 0x198, 0x19C, 0x200, 0x250, 0x254, 0x258, 0x25C, 0x260, 0x274, 0x2E4,
                          0x2EC, 0x2F0, 0x2F4, 0x2F8])
        self.assert_native_export(738, "??0Sprite_Seed@@QAE@XZ", 0x4A1CD0)
        self.assertEqual(sha256(self.native_bytes(0x4A1CD0, 0x142)).hexdigest(),
                         "597a058f5c93527453e2dae5d47680199a95b6200c2104bd4b60cb992a5e2719")
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))
        for address in (0x4A1D98, 0x4A1DD9):
            self.assertEqual(self.native_bytes(address, 5), bytes.fromhex("ff d7 c1 f8 02"))
        self.assertEqual(self.native_bytes(0x4A1D9E, 5), bytes.fromhex("b9 03 00 00 00"))
        self.assertEqual(self.native_bytes(0x4A1DDF, 5), bytes.fromhex("b9 00 05 00 00"))
        self.assertEqual(self.native_bytes(0x4A1DF7, 6), bytes.fromhex("81 c2 a0 00 00 00"))
        for ordinal, name, address, expected in (
                (4619, "?GetLive@Sprite_Seed@@UAE_NXZ", 0x4A1E20, "8a 81 70 3c 00 00 c3"),
                (4855, "?GetRooted@Sprite_Seed@@UAE_NXZ", 0x4A2690, "8a 81 70 3c 00 00 c3"),
                (4350, "?GetEatenSize@Sprite_Seed@@UAEHXZ", 0x49E3B0, "8b 81 7c 3c 00 00 c3"),
                (4393, "?GetFullyEatenSize@Sprite_Seed@@UAEHXZ", 0x4A1E30, "8b 81 88 3c 00 00 c3")):
            self.assert_native_export(ordinal, name, address)
            self.assertEqual(self.native_bytes(address, 7), bytes.fromhex(expected))

    def test_seed_live_dead_and_false_initialization_do_not_restore_packet_defaults(self):
        for ordinal, name, address, size, digest in (
                (6193, "?SetLive@Sprite_Seed@@UAEXXZ", 0x4A24C0, 0x57,
                 "da45c174e608aaa963331ac8398b6832f0374fc6afd4de3ec86a404615cebea0"),
                (6100, "?SetDead@Sprite_Seed@@UAEXXZ", 0x4A2520, 0x16,
                 "28e7ad32c4edba5bdcebfbb53c2ca43990a33682c07cdd99ee2d8dfe4286bb26"),
                (5225, "?InitToyExtraCode@Sprite_Seed@@UAEX_NPAVHost@@@Z", 0x4A1F00, 0x89,
                 "fc6aaf8dc1350fe89ecaf6e797363caa02e17c057db42bed55ca75a9e3d1bdfb")):
            self.assert_native_export(ordinal, name, address)
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        self.assertEqual(self.native_bytes(0x4A2520, 0x16), bytes.fromhex(
            "32 c0 c6 81 65 36 00 00 01 88 81 6a 36 00 00 88 81 70 3c 00 00 c3"))
        self.assertEqual(self.native_bytes(0x4A1F09, 10), bytes.fromhex("75 7a 8b 06 ff 90 f0 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A1F19, 20), bytes.fromhex(
            "c7 86 78 3c 00 00 01 00 00 00 c7 86 80 3c 00 00 00 00 00 00"))

    def test_seed_planting_uses_area_region_and_falls_through_to_live_countdown(self):
        self.assert_native_export(5910, "?RunAlways@Sprite_Seed@@UAEXXZ", 0x4A1F90)
        self.assertEqual(sha256(self.native_bytes(0x4A1F90, 0x327)).hexdigest(),
                         "b11d0ab8ecbed999d93deeac10e812182b96983636008a876d23b87308b84818")
        host, _ = vtable_slots(self.native, 0x5B2AB4)
        self.assertEqual(host[1:3], [0x4A1F90, 0x58BD00])
        for address, expected in ((0x63BF38, b".?AVHost@@\0"), (0x643CA0, b".?AVArea@@\0")):
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x4A1FEA, 8), bytes.fromhex("85 c0 0f 85 f2 00 00 00"))
        self.assertEqual(self.native_bytes(0x4A201E, 6), bytes.fromhex("8b 3d 20 a8 66 00"))
        self.assert_native_export(4110, "?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z", 0x4AD510)
        area, _ = vtable_slots(self.native, 0x5B590C)
        self.assertEqual(area[0xB0 // 4], 0x4AD510)
        self.assertEqual(self.native_bytes(0x4A2040, 25), bytes.fromhex(
            "8b f8 8b 4f 2c 85 c9 0f 84 46 01 00 00 8b 57 30 8b 01 53 52 ff 50 04 84 c0"))
        self.assertEqual(self.native_bytes(0x4A2C70, 0x30), bytes.fromhex(
            "8b 54 24 04 56 8b 31 8b 02 3b c6 7c 1d 3b 41 08 7d 18 "
            "8b 42 04 8b 51 04 3b c2 7c 0e 3b 41 0c 7d 09 "
            "b8 01 00 00 00 5e c2 04 00 33 c0 5e c2 04 00"))
        self.assertEqual(self.native_bytes(0x4A2064, 18), bytes.fromhex(
            "ff 92 f0 02 00 00 8b 86 44 08 00 00 89 86 48 08 00 00"))
        self.assertEqual(self.native_bytes(0x4A20DF, 19), bytes.fromhex(
            "e8 bc 30 f9 ff 8a 86 40 08 00 00 84 c0 0f 84 92 01 00 00"))

    def test_seed_growth_rush_and_eating_preserve_native_timer_gates(self):
        self.assert_native_export(6242, "?SetRush@Sprite_Seed@@UAEHH@Z", 0x4A23F0)
        self.assert_native_export(3529, "?Eat@Sprite_Seed@@UAE_NXZ", 0x4A2540)
        self.assertEqual(sha256(self.native_bytes(0x4A23F0, 0xC6)).hexdigest(),
                         "efb5371fec5e12cb2be41e898ca6506aff33028f3723f99ccfe8031d774f2a53")
        self.assertEqual(sha256(self.native_bytes(0x4A2540, 0xE9)).hexdigest(),
                         "391727bf9521c4c22ddc664243a36f70e3bca5eae3e06e30f36213375479b6ac")
        self.assertEqual(self.native_bytes(0x4A23FB, 2), bytes.fromhex("74 3d"))
        self.assertEqual(self.native_bytes(0x4A2419, 2), bytes.fromhex("7f 1f"))
        self.assertEqual(self.native_bytes(0x4A244A, 18), bytes.fromhex(
            "3b ca 7c 04 8d 44 24 08 8b 00 85 c0 89 86 80 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4A245C, 2), bytes.fromhex("74 19"))
        self.assertEqual(self.native_bytes(0x4A2550, 2), bytes.fromhex("74 51"))
        self.assertEqual(self.native_bytes(0x4A25FF, 2), bytes.fromhex("7f 1f"))
        self.assertEqual(self.native_bytes(0x4A2171, 6), bytes.fromhex("0f 84 8c 00 00 00"))
        self.assertEqual(self.native_bytes(0x4A2220, 7), bytes.fromhex("8b 96 50 08 00 00 4a"))
        slots, _ = vtable_slots(self.native, 0x5B2AE8)
        self.assertEqual(slots[0x218 // 4], 0x420950)
        self.assert_native_export(6151, "?SetGrabable@AlpoSprite@@UAE_N_N@Z", 0x420950)
        self.assertEqual(self.native_bytes(0x4A2278, 12), bytes.fromhex("3b eb 0f 94 c0 50 ff 92 18 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A22A0, 15), bytes.fromhex(
            "f6 d8 1b c0 25 f0 d8 ff ff 89 86 3c 07 00 00"))

    def test_seed_animation_matrices_keep_native_planted_names_and_use_foley_fallback(self):
        tables = (
            (0x646A4C, [f"Used{variant}{stage}" for variant in "ABC" for stage in "ABCDEF"]),
            (0x646A94, [f"Bloom{variant}A" if stage == "A" else f"Used{variant}{stage}"
                        for variant in "ABC" for stage in "ABCDEF"]),
            (0x646ADC, ["PlantedAA", "PlantedAB", "PlantedAC", "PlantedAD", "PlantedDE", "PlantedDF"] +
             [f"Planted{variant}{stage}" for variant in "BC" for stage in "ABCDEF"]),
        )
        for address, expected in tables:
            pointers = struct.unpack("<18I", self.native_bytes(address, 72))
            self.assertEqual([self.native_bytes(p, 16).split(b"\0", 1)[0].decode("ascii") for p in pointers], expected)
        self.assertEqual(sha256(self.native_bytes(0x4A2360, 0x85)).hexdigest(),
                         "0a9625638abf06219d53323a94eed41ff9f67fdcee0ba4058dddc15c2a446c34")
        self.assertEqual(self.native_bytes(0x4A236B, 2), bytes.fromhex("74 66"))
        self.assertEqual(self.native_bytes(0x4A2389, 2), bytes.fromhex("7f 48"))
        self.assertEqual(self.native_bytes(0x4A23CF, 4), bytes.fromhex("5e c2 04 00"))
        self.assertEqual(self.native_bytes(0x4A23D3, 18), bytes.fromhex(
            "8b 16 6a ff 6a 01 8b ce ff 92 a8 02 00 00 5e c2 04 00"))
        for address, size, digest in (
                (0x4A22C0, 0x35, "424c48d505ae2c3a505a7ea09e6ab48c5f9ce7fd62ed6c18143ad628c26f997b"),
                (0x4A2300, 0x54, "b1397e119418be79ee0f9b3e6775368e7fa2b27c40b22ce20b3224121f3c984c"),
                (0x4A26A0, 0x5A, "1fe6b037471ae27bcbc5efcd49cf999e06736e31debd8a331ede8b0dba5fe28b")):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        self.assertEqual(self.native_bytes(0x4A22DF, 6), bytes.fromhex("ff 90 f4 02 00 00"))
        self.assertEqual(self.native_bytes(0x646524, 9), b"DroppedB\0")
        self.assert_native_export(4347, "?GetEatOffset@Sprite_Seed@@UAE?AU?$XTPoint@H@@H@Z", 0x4A2630)

    def test_seed_variants_inherit_growth_with_carrot_added_slot_and_parent_init_calls(self):
        expected = {
            "Sprite_Seed_C1": (192, [0, 0x19C, 0x200, 0x2E0, 0x2E4, 0x2FC], 0x100019B4),
            "Sprite_Seed_C2": (191, [0, 0x2E0, 0x2E4], 0x10001344),
            "Sprite_Seed_D1": (191, [0, 0x2E0, 0x2E4], 0x10001336),
            "Sprite_Seed_R1": (191, [0, 0x2E0, 0x2E4], 0x10001336),
            "Sprite_Seed_T1": (191, [0, 0x2E0, 0x2E4], 0x10001336),
            "Sprite_Seed_V1": (191, [0, 0x2E0, 0x2E4], 0x10001344),
        }
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Seed" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual(len(children), 6)
        self.assertEqual({name for name, _ in children}, set(expected))
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5B2AE8)
        parent_host, _ = vtable_slots(self.native, 0x5B2AB4)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                count, changes, init_call = expected[name]
                self.assertEqual((len(parent), len(child)), (191, count))
                self.assertEqual([i * 4 for i, t in enumerate(child) if i >= len(parent) or resolve(t) != parent[i]], changes)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                child_host, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual([resolve(t) for t in child_host], parent_host)
                offset = pe.rva_offset(init_call - 0x10000000, 6)
                self.assertEqual(pe.data[offset:offset + 2], bytes.fromhex("ff 15"))
                iat = struct.unpack_from("<I", pe.data, offset + 2)[0]
                self.assertEqual(imports[iat], ("Petz 5.exe", 5225))
                if name == "Sprite_Seed_C1":
                    self.assertEqual(child[0x2FC // 4], 0x10001640)
                    offset = pe.rva_offset(0x1640, 0x57)
                    self.assertEqual(pe.data[offset:offset + 0x57], bytes.fromhex(
                        "32 c0 b2 01 88 81 61 36 00 00 88 81 62 36 00 00 "
                        "88 81 5c 36 00 00 88 81 5d 36 00 00 88 81 5e 36 00 00 "
                        "88 81 60 36 00 00 88 91 6a 36 00 00 88 81 69 36 00 00 "
                        "88 91 67 36 00 00 c7 81 6c 36 00 00 05 00 00 00 "
                        "88 81 68 3c 00 00 88 91 65 36 00 00 88 81 70 3c 00 00 c3"))

    def test_hotc_drinkable_secondary_interface_consumes_one_serving_without_queue_gate(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_HotC")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]],
                         [0, 0x198, 0x19C, 0x1FC, 0x200, 0x258, 0x274])
        occurrence = next(o for o in self.classes["Sprite_HotC"]["occurrences"] if o["module"] == "Petz 5.exe")
        self.assertEqual(occurrence["primaryTables"][0]["directBases"], ["ToySprite", "SpriteDrinkable"])
        methods = {m["member"]: m for m in item["declaredExports"]}
        for member, slot in (("DoDrink", 0), ("IsMoreToDrink", 4)):
            self.assertEqual(methods[member]["vtableMatches"],
                             [{"table": "0x005b06ec", "objectOffset": 0x3C68, "slot": f"{slot:#x}"}])
        self.assert_native_export(6943, "??0Sprite_HotC@@QAE@XZ", 0x49C6A0)
        self.assertEqual(sha256(self.native_bytes(0x49C6A0, 0xF3)).hexdigest(),
                         "2b369cecc17386df03953ced02c00c495c80d659a184331a9a3862ff0066628c")
        self.assertEqual(self.native_bytes(0x49C73A, 10), bytes.fromhex("c7 86 68 3c 00 00 ec 06 5b 00"))
        self.assertEqual(self.native_bytes(0x49C758, 0x2C), bytes.fromhex(
            "88 9e 5c 36 00 00 88 9e 5d 36 00 00 88 9e 5e 36 00 00 88 9e 60 36 00 00 "
            "c7 86 6c 36 00 00 05 00 00 00 c7 86 6c 3c 00 00 00 00 00 00"))
        self.assert_native_export(6946, "?DoDrink@Sprite_HotC@@UAEXAAVPetSprite@@@Z", 0x49C900)
        self.assert_native_export(6938, "?IsMoreToDrink@Sprite_HotC@@UAE_NXZ", 0x49C930)
        self.assertEqual(vtable_slots(self.native, 0x5B06EC)[0], [0x49C900, 0x49C930])
        self.assertEqual(self.native_bytes(0x49C900, 0x22), bytes.fromhex(
            "56 8b f1 8b 46 04 85 c0 75 14 8b 4e bc 68 98 62 64 00 "
            "e8 89 88 f9 ff c7 46 04 01 00 00 00 5e c2 04 00"))
        self.assertEqual(self.native_bytes(0x49C930, 11), bytes.fromhex("8b 51 04 33 c0 85 d2 0f 94 c0 c3"))
        self.assertEqual(self.native_bytes(0x646298, 7), b"DrinkA\0")
        self.assert_native_export(6936, "?RunUpdate@Sprite_HotC@@UAEXXZ", 0x58BD00)
        self.assert_native_export(5994, "?RunUpdate@ToySprite@@UAEXXZ", 0x58BD00)
        self.assertEqual(vtable_slots(self.native, 0x5B0708)[0][2], 0x58BD00)

    def test_hotc_full_empty_animation_tables_and_use_keep_unconditional_foley(self):
        for address, expected in (
                (0x646250, ["GrabbedA", "GrabbedE"]),
                (0x646258, ["DroppedA", "DroppedE"]),
                (0x646260, ["RestingA", "RestingE"]),
                (0x646268, ["DrinkA", "DrinkE"]),
                (0x646270, ["AnimateA", "AnimateE"])):
            pointers = struct.unpack("<2I", self.native_bytes(address, 8))
            self.assertEqual([self.native_bytes(p, 16).split(b"\0", 1)[0].decode("ascii") for p in pointers], expected)
        for ordinal, name, address, size, digest in (
                (6942, "?RunClicksGrabbed@Sprite_HotC@@UAEXPBD@Z", 0x49C860, 0x16,
                 "868ec42d171dfa900c482666f2a2fc77f5cbf23616e2f4a94155836ba98bc05f"),
                (6941, "?RunClicksDropped@Sprite_HotC@@UAEXPBD0@Z", 0x49C880, 0x1F,
                 "6ec499545d3b334001a706a64a5533b111e2bbc0793f48909270f0b83aae93c9"),
                (6937, "?SetUsed@Sprite_HotC@@UAEXPAVAlpoSprite@@@Z", 0x49C8A0, 0x5F,
                 "df6d5053fe3fc40eb3e90ba2e9df8e7d75d12f9b0dc74a62732993568bd6e650")):
            self.assert_native_export(ordinal, name, address)
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        self.assertEqual(self.native_bytes(0x49C8BC, 4), bytes.fromhex("3b d7 7f 2c"))
        self.assertEqual(self.native_bytes(0x49C8EC, 0x13), bytes.fromhex(
            "8b 16 6a ff 6a 01 8b ce ff 92 a8 02 00 00 5f 5e c2 04 00"))
        for call, target in ((0x49C86E, 0x4EBAD0), (0x49C897, 0x4EBB50),
                             (0x49C8CE, 0x4351A0), (0x49C8E7, 0x4351A0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))

    def test_hotc_host_refill_uses_typed_category_gate_before_parent_and_removal_keeps_state(self):
        self.assert_native_export(6940, "?AddInHostExtraCode@Sprite_HotC@@UAEXAAVHost@@@Z", 0x49C9A0)
        self.assert_native_export(6939, "?RemInHostExtraCode@Sprite_HotC@@UAEXAAVHost@@PBD1@Z", 0x49CA00)
        self.assertEqual(sha256(self.native_bytes(0x49C9A0, 0x60)).hexdigest(),
                         "dc89451fe790edbe304d80546c7ccd02634836cefb0c6e4c0cc0da3da0f3c966")
        self.assertEqual(sha256(self.native_bytes(0x49CA00, 0x24)).hexdigest(),
                         "c55e34ba38f34e89ff32ead94fdb883e9a5ef7df7adc6dbcafee31005af172d8")
        for address, name in ((0x63BF38, b".?AVHost@@\0"), (0x63BFB8, b".?AVAlpoSprite@@\0")):
            self.assertEqual(self.native_bytes(address, len(name)), name)
        self.assertEqual(self.native_bytes(0x49C9A7, 17), bytes.fromhex(
            "6a 00 68 b0 bf 63 00 68 30 bf 63 00 6a 00 8b f9 53"))
        self.assertEqual(self.native_bytes(0x49C9C2, 4), bytes.fromhex("85 f6 74 2c"))
        self.assert_native_export(4111, "?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z", 0x4206C0)
        self.assertEqual(vtable_slots(self.native, 0x5B073C)[0][0x18C // 4], 0x4206C0)
        self.assertEqual(self.native_bytes(0x49C9C8, 15), bytes.fromhex(
            "6a 00 8b ce ff 90 8c 01 00 00 83 f8 04 74 11"))
        self.assertEqual(self.native_bytes(0x49C9E3, 15), bytes.fromhex(
            "83 f8 05 75 0a c7 87 6c 3c 00 00 00 00 00 00"))
        for call, target in ((0x49C9B8, 0x59430C), (0x49C9F5, 0x4EBDB0), (0x49CA1C, 0x4EBE10)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))

    def test_hotc_eating_offset_clamps_to_twenty_before_signed_quarter_rounding(self):
        self.assert_native_export(6945, "?GetEatOffset@Sprite_HotC@@UAE?AU?$XTPoint@H@@H@Z", 0x49C940)
        self.assertEqual(sha256(self.native_bytes(0x49C940, 0x56)).hexdigest(),
                         "a29540099a528602f218ad4e4764fa549b43c843066cb5df7f042e597b446431")
        self.assertEqual(self.native_bytes(0x49C945, 5), b"\xb8" + struct.pack("<i", 20))
        self.assertEqual(self.native_bytes(0x49C95C, 8), bytes.fromhex("c7 44 24 00") + struct.pack("<i", -20))
        self.assertEqual(self.native_bytes(0x49C975, 0x21), bytes.fromhex(
            "8b 00 8b 4c 24 08 99 83 e2 03 03 c2 ba fb ff ff ff "
            "c1 f8 02 f7 d8 89 01 89 51 04 8b c1 59 c2 08 00"))

    def test_hotc_three_mugs_inherit_drinking_and_differ_only_in_one_initializer_value(self):
        expected = {"Sprite_HotC_H1": 10, "Sprite_HotC_S1": 5, "Sprite_HotC_S2": 3}
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_HotC" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual(len(children), 3)
        self.assertEqual({name for name, _ in children}, set(expected))
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5B073C)
        parent_host, _ = vtable_slots(self.native, 0x5B0708)
        self.assert_native_export(6040, "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z", 0x4206D0)
        self.assertEqual(parent[0x190 // 4], 0x4206D0)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual((len(parent), len(child)), (187, 187))
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], [0, 0x2A8, 0x2E4])
                self.assertEqual(child[0x2E4 // 4], 0x10001110)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                for root_offset, expected_slots in ((0x3430, parent_host), (0x3C68, [0x49C900, 0x49C930])):
                    table = next(t for t in item["secondaryTables"] if t["objectOffset"] == root_offset)
                    slots, _ = vtable_slots(pe, int(table["vtables"][0]["address"], 16))
                    self.assertEqual([resolve(t) for t in slots], expected_slots)
                offset = pe.rva_offset(0x1110, 0x10F)
                body = pe.data[offset:offset + 0x10F]
                self.assertEqual(body[0x1F:0x21], bytes((0x6A, expected[name])))
                self.assertEqual(sha256(body[:0x20] + b"\x0a" + body[0x21:]).hexdigest(),
                                 "47694aa9215bf80d5927bc69766d354318c8e8c2670f7a3c7ae0bffa46db6398")
                self.assertEqual(body[9:15], bytes.fromhex("0f 84 fc 00 00 00"))
                self.assertEqual(body[0x13:0x1D], bytes.fromhex("6a 05 6a 02 ff 90 90 01 00 00"))
                self.assertEqual(body[0x2D:0x39], bytes.fromhex("6a 04 6a 07 8b ce ff 90 90 01 00 00"))
                self.assertEqual(imports[0x10002008], ("MSVCRT.dll", "rand"))
                for call in (0x10001151, 0x1000116E, 0x1000118B, 0x100011A8,
                             0x100011C4, 0x100011E1, 0x100011FE):
                    start = call - 0x10001110
                    self.assertEqual(body[start:start + 5], bytes.fromhex("ff d7 c1 f8 02"))

    def test_crab_defaults_open_hide_and_use_preserve_distinct_timers_and_grabbability(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Crab")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x274, 0x2E0])
        for ordinal, name, address, size, digest in (
                (716, "??0Sprite_Crab@@QAE@XZ", 0x4974B0, 0xFA,
                 "cf6fddda7cd56d3531d3a5a195b5ef8346be9146906bb237f271720e6eb3c2da"),
                (5608, "?Open@Sprite_Crab@@QAEXXZ", 0x498100, 0x91,
                 "39329ba8bd0827311400b48102ef8ffe099586eb7e0b564df3e3fc0cf7016df0"),
                (5098, "?Hide@Sprite_Crab@@QAEXXZ", 0x4981A0, 0x93,
                 "9095954271ae71ac52126d5f329eee890bd13095eeb8be6d8bafbc1ee21439c2"),
                (6295, "?SetUsed@Sprite_Crab@@UAEXPAVAlpoSprite@@@Z", 0x4975B0, 0xB3,
                 "29c859b611ff1679bc1d3dda9b9c79ea8c8a8c0dfe04603bfc7ad5bb3699f242")):
            self.assert_native_export(ordinal, name, address)
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        for modulus_at, lower_at, modulus, lower in (
                (0x497550, 0x49758F, 2000, 300), (0x4975CE, 0x4975FE, 2000, 300),
                (0x498110, 0x49813F, 200, 1000), (0x4981B0, 0x4981E0, 2000, 300)):
            self.assertEqual(self.native_bytes(modulus_at, 5), b"\xb9" + struct.pack("<I", modulus))
            self.assertEqual(self.native_bytes(lower_at, 6), bytes.fromhex("81 c2") + struct.pack("<I", lower))
        self.assertEqual(self.native_bytes(0x4975B3, 14), bytes.fromhex(
            "8a 86 6c 3c 00 00 84 c0 0f 84 92 00 00 00"))
        self.assertEqual(self.native_bytes(0x498182, 12), bytes.fromhex(
            "8b 16 6a 00 8b ce ff 92 18 02 00 00"))
        self.assert_native_export(4414, "?GetGrabable@AlpoSprite@@UBE_NXZ", 0x420940)
        self.assert_native_export(6151, "?SetGrabable@AlpoSprite@@UAE_N_N@Z", 0x420950)
        self.assertEqual(self.native_bytes(0x420940, 7), bytes.fromhex("8a 81 67 36 00 00 c3"))
        self.assertEqual(self.native_bytes(0x420950, 13), bytes.fromhex(
            "8a 44 24 04 88 81 67 36 00 00 c2 04 00"))
        for call, target in ((0x49765A, 0x4A88F0), (0x49817D, 0x4351A0),
                             (0x49821B, 0x435B00), (0x49822B, 0x4351A0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))

    def test_crab_resources_build_sprite_sound_and_banner_paths_from_string_1002(self):
        self.assert_native_export(5236, "?InitToyResources@Sprite_Crab@@UAEXXZ", 0x497730)
        self.assertEqual(sha256(self.native_bytes(0x497730, 0x152)).hexdigest(),
                         "5fe08c98161ed2b18d168f6c45d01dd615f4caa13a6c3cbd98c532b7f890df68")
        imports = imported_symbols(self.native, 0x400000)
        self.assertEqual(imports[0x5A7524], ("USER32.dll", "LoadStringA"))
        self.assertEqual(imports[0x5A7324], ("MSVCRT.dll", "sprintf"))
        self.assertEqual(self.native_bytes(0x497768, 12), bytes.fromhex(
            "68 00 01 00 00 51 68 ea 03 00 00 52"))
        for address, expected in ((0x640B2C, "\\Art\\Sprites\\Toyz\\"),
                                   (0x6453E0, "%s%s\\%s.spr"),
                                   (0x6453CC, "%s%s\\Sounds_%s.txt"),
                                   (0x6453B8, "%s%s\\BEvent_%s.txt")):
            self.assertEqual(self.native_bytes(address, 64).split(b"\0", 1)[0].decode("ascii"), expected)
        self.assertEqual(self.native_bytes(0x4977FC, 9), bytes.fromhex("66 c7 80 12 01 00 00 00 00"))
        self.assert_native_export(4180, "?GetBannerDataFromFile@BannerAble@@UBEXPBDAAV?$pfvector@UBanner@@PBD@@@Z",
                                  0x4B3AF0)
        self.assertEqual(vtable_slots(self.native, 0x5AE034)[0][2], 0x4B3AF0)
        for call, target in ((0x4977C4, 0x434980), (0x4977E8, 0x434C40), (0x497827, 0x48BA90)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))

    def test_crab_update_pet_and_shell_point_hide_paths_have_different_continuations(self):
        self.assert_native_export(5974, "?RunUpdate@Sprite_Crab@@UAEXXZ", 0x497890)
        self.assertEqual(sha256(self.native_bytes(0x497890, 0x864)).hexdigest(),
                         "5a43547ee8d220b90623e39c86b782dc268cecc15edf5ee1daa0066b726205b2")
        self.assertEqual(vtable_slots(self.native, 0x5AE044)[0][2], 0x497890)
        self.assert_native_export(1962, "??_7Match@@6B@", 0x5A79B8)
        self.assert_native_export(6469, "?Test@Match@@UBE_NPAVAlpoSprite@@H@Z", 0x40D200)
        self.assertEqual(vtable_slots(self.native, 0x5A79B8)[0][5], 0x40D200)
        self.assert_native_export(4568, "?GetIsPetz@PetSprite@@UBE_NXZ", 0x4CFDB0)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][4], 0x4CFDB0)
        self.assertEqual(self.native_bytes(0x497941, 7), bytes.fromhex("ff 52 10 84 c0 74 48"))
        for address, expected in ((0x49796F, "7d 1d"), (0x497979, "7d 13"),
                                   (0x497982, "7e 0a"), (0x49798C, "7f 11"),
                                   (0x497A2C, "e9 d8 00 00 00"), (0x497AFE, "e9 bb 05 00 00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(expected))), bytes.fromhex(expected))
        self.assertEqual(self.native_bytes(0x497A46, 6), bytes.fromhex("81 c3 f8 02 00 00"))
        for call, target in ((0x4978D5, 0x4A7670), (0x497914, 0x41B990),
                             (0x497A15, 0x435B00), (0x497A25, 0x4351A0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))

    def test_crab_timers_test_old_zero_and_wait_for_hide_animation_before_grabbability(self):
        for address, expected in (
                (0x497B09, "8b 87 38 08 00 00 3b c5 0f 84 3a 04 00 00 48"),
                (0x497B58, "7f 07 c6 87 3d 08 00 00 00"),
                (0x497B69, "0f 85 4f 05 00 00"),
                (0x497FAE, "ff 92 1c 02 00 00 85 c0 74 22"),
                (0x497FDA, "8b 87 38 08 00 00 3b c5 74 58 48"),
                (0x498029, "0f 8f 8f 00 00 00 c6 87 3d 08 00 00 00 8b 16 6a 01 eb 7a"),
                (0x4980BE, "8b 06 8b ce ff 90 f8 01 00 00")):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assertEqual(self.native_bytes(0x497FB8, 29), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 d0 07 00 00 f7 f9 "
            "81 c2 2c 01 00 00 89 97 38 08 00 00"))
        slots, _ = vtable_slots(self.native, 0x5AE078)
        self.assertEqual(slots[0x21C // 4], 0x420960)
        self.assertEqual(slots[0x218 // 4], 0x420950)
        self.assertEqual(slots[0x1F8 // 4], 0x4A7F70)

    def test_crab_motion_preserves_speed_bands_and_independent_chance_draws(self):
        for address, value in ((0x5AE390, 0.2), (0x5AE388, 4.0), (0x5AA918, 0.1),
                                (0x5A9570, 0.5), (0x5AE380, 6.0), (0x5AE378, 1.5), (0x5ABC50, 3.0)):
            self.assertEqual(struct.unpack("<d", self.native_bytes(address, 8))[0], value)
        for address, expected in (
                (0x497BEA, "ff d3 c1 f8 02 99 b9 05 00 00 00 f7 f9 83 ea 02"),
                (0x497C90, "ff d3 c1 f8 02 99 b9 05 00 00 00 f7 f9 83 ea 02"),
                (0x497CF5, "ff d3 c1 f8 02 99 b9 03 00 00 00 f7 f9 4a"),
                (0x497C30, "8b 16 6a 05 8b ce ff 92 b8 02 00 00 84 c0"),
                (0x497C50, "8b 06 6a 05 8b ce ff 90 b8 02 00 00 84 c0"),
                (0x497D76, "8b 06 6a 02 8b ce ff 90 b8 02 00 00 84 c0")):
            raw = bytes.fromhex(expected)
            self.assertEqual(self.native_bytes(address, len(raw)), raw)
        self.assert_native_export(6830, "?percentChance@AlpoSprite@@UBE_NH@Z", 0x420B90)
        self.assertEqual(vtable_slots(self.native, 0x5AE078)[0][0x2B8 // 4], 0x420B90)
        self.assertEqual(self.native_bytes(0x420B90, 0x1F), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 64 00 00 00 f7 f9 "
            "8b 4c 24 04 33 c0 3b d1 0f 9c c0 c2 04 00"))
        self.assertEqual(self.native_bytes(0x497D39, 0x3D), bytes.fromhex(
            "dd 87 40 08 00 00 dc 1d 78 e3 5a 00 df e0 f6 c4 01 74 07 "
            "b8 9c 5b 64 00 eb 1d dd 87 40 08 00 00 dc 1d 50 bc 5a 00 "
            "df e0 f6 c4 01 b8 94 5b 64 00 75 05 b8 8c 5b 64 00 50 e8 2a d4 f9 ff"))
        for address, name in ((0x645B7C, "HideA"), (0x645B84, "CrabA"), (0x645B8C, "WalkC"),
                               (0x645B94, "WalkB"), (0x645B9C, "WalkA")):
            self.assertEqual(self.native_bytes(address, 8).split(b"\0", 1)[0].decode("ascii"), name)

    def test_crab_boundary_motion_uses_initialized_radians_and_exact_horizon_slot(self):
        for initializer, source, destination, registration, value in (
                (0x4973D0, 0x5AE008, 0x669990, 0x639748, math.pi),
                (0x497410, 0x5AE018, 0x6699A0, 0x639750, math.tau)):
            self.assertEqual(struct.unpack("<d", self.native_bytes(source, 8))[0], value)
            self.assertEqual(struct.unpack("<I", self.native_bytes(registration, 4))[0], initializer)
            expected = (b"\xa1" + struct.pack("<I", source) + bytes.fromhex("8b 0d") +
                        struct.pack("<I", source + 4) + b"\xa3" + struct.pack("<I", destination) +
                        bytes.fromhex("89 0d") + struct.pack("<I", destination + 4) + b"\xc3")
            self.assertEqual(self.native_bytes(initializer, len(expected)), expected)
        self.assert_native_export(6343, "?SmoothPolarOffset@AlpoSprite@@UAEXNN@Z", 0x4AC660)
        self.assertEqual(vtable_slots(self.native, 0x5AE078)[0][0x2C8 // 4], 0x4AC660)
        self.assert_native_export(4462, "?GetHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z", 0x4AFD20)
        self.assert_native_export(4896, "?GetSmoothHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z", 0x4AFE60)
        area, _ = vtable_slots(self.native, 0x5B5A7C)
        self.assertEqual((area[0xBC // 4], area[0xC4 // 4]), (0x4AFD20, 0x4AFE60))
        self.assertEqual(self.native_bytes(0x497EF5, 13), bytes.fromhex(
            "8b 11 8d 44 24 24 50 ff 92 bc 00 00 00"))
        self.assertEqual(self.native_bytes(0x497F0B, 11), bytes.fromhex("2b 78 04 3b fd 0f 8e a8 01 00 00"))

    def test_crab_hermit_variant_inherits_roaming_and_uses_verified_resource_stem(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Crab" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual([name for name, _ in children], ["Sprite_Crab_H1"])
        name, occurrence = children[0]
        pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
        imports = imported_symbols(pe, 0x10000000)
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}

        def resolve(target):
            return imported_executable_target(pe, 0x10000000, imports, exports, target)

        parent, _ = vtable_slots(self.native, 0x5AE078)
        child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
        self.assertEqual((len(parent), len(child)), (187, 187))
        self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], [0, 0x264, 0x2A8, 0x2E4])
        self.assertEqual(child[0x2E4 // 4], 0x10001110)
        item, = class_metadata(pe, {name}, include_secondary=True)["types"]
        host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
        slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
        self.assertEqual([resolve(t) for t in slots], vtable_slots(self.native, 0x5AE044)[0])
        offset = pe.rva_offset(0x1110, 0xC7)
        self.assertEqual(sha256(pe.data[offset:offset + 0xC7]).hexdigest(),
                         "788672eb13cf5d945803cdbfb2522d995735ee3d3514fad51c8d0b1b0540a2a0")
        offset = pe.rva_offset(child[0x264 // 4] - 0x10000000, 3)
        self.assertEqual(pe.data[offset:offset + 3], bytes.fromhex("b0 01 c3"))
        block = pe.get("6", "63")
        offset = 0
        strings = []
        for _ in range(16):
            length = struct.unpack_from("<H", block, offset)[0]
            offset += 2
            strings.append(block[offset:offset + 2 * length].decode("utf-16-le"))
            offset += 2 * length
        self.assertEqual(strings[1002 % 16], "Crab_H1")

    def test_feather_constructor_enables_physical_storage_save_and_grab_flags(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Fthr")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x274])
        self.assert_native_export(1551, "??0Sprite_Fthr@@QAE@XZ", 0x49B4B0)
        self.assertEqual(sha256(self.native_bytes(0x49B4B0, 0xD6)).hexdigest(),
                         "e7588677da81c17a8aee8f20f0d8999e706b82b79451cc746c79702c4ef49df1")
        self.assertEqual(self.native_bytes(0x49B54D, 42), bytes.fromhex(
            "88 9e 69 36 00 00 88 9e 5d 36 00 00 88 9e 5c 36 00 00 "
            "88 9e 5e 36 00 00 88 9e 60 36 00 00 88 9e 6a 36 00 00 88 9e 67 36 00 00"))
        self.assertEqual(vtable_slots(self.native, 0x5AFCC8)[0][0x274 // 4], 0x49B790)
        self.assertEqual(vtable_slots(self.native, 0x5AFC94)[0][2], 0x49B680)

    def test_feather_observed_label_is_written_at_frame_block_entry_not_group_enqueue(self):
        self.assert_native_export(6506, "?Update@Petz5Filmstrip@@QAE_NAAU?$XTRect@HJ@@@Z", 0x435DA0)
        self.assertEqual(sha256(self.native_bytes(0x436020, 0x6F)).hexdigest(),
                         "a32b66389409b0191e3bf618e73df88e140b2c49f3ee430f085902b1c74b1bd4")
        self.assertEqual(self.native_bytes(0x434664, 0x12), bytes.fromhex(
            "8b 50 14 8b 03 2b c2 5f 5e 89 03 5d b0 01 5b c2 08 00"))
        self.assertEqual(self.native_bytes(0x436020, 12), bytes.fromhex(
            "84 c0 74 3f 8b 44 24 10 85 c0 75 37"))
        self.assertEqual(self.native_bytes(0x436063, 8), bytes.fromhex("8a 44 24 68 84 c0 74 24"))
        self.assertEqual(self.native_bytes(0x436074, 3), bytes.fromhex("8d 53 10"))
        self.assertEqual(sha256(self.native_bytes(0x4351A0, 0x12C)).hexdigest(),
                         "155e6475d3e06d1395189adefab225c8f1964ff0b814ef7917cb2222e084ff57")

    def test_feather_update_sets_grabbability_before_resting_only_modulo_thousand_draw(self):
        self.assert_native_export(1549, "?RunUpdate@Sprite_Fthr@@UAEXXZ", 0x49B680)
        self.assertEqual(sha256(self.native_bytes(0x49B680, 0x109)).hexdigest(),
                         "910286b011446e39162dd352ebcafad84221e07a51b286ddfc2454dfc7353fe6")
        self.assertEqual(self.native_bytes(0x645FB4, 6), b"Blown\0")
        self.assertEqual(self.native_bytes(0x6453F4, 9), b"RestingA\0")
        self.assertEqual(self.native_bytes(0x49B6F1, 11), bytes.fromhex(
            "85 c0 0f 95 c0 88 85 37 02 00 00"))
        self.assertEqual(0x3430 + 0x237, 0x3667)
        self.assertEqual(self.native_bytes(0x420940, 7), bytes.fromhex("8a 81 67 36 00 00 c3"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))
        self.assertEqual(self.native_bytes(0x49B732, 26), bytes.fromhex(
            "85 c0 75 36 ff 15 a8 73 5a 00 c1 f8 02 99 b9 e8 03 00 00 f7 f9 83 fa 02 7d 20"))
        for call, target in ((0x49B68C, 0x4A7670), (0x49B757, 0x4351A0), (0x49B767, 0x4351A0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(self.native_bytes(0x49B778, 6), bytes.fromhex("ff 92 f8 01 00 00"))
        self.assertEqual(vtable_slots(self.native, 0x5AFCC8)[0][0x1F8 // 4], 0x4A7F70)

    def test_feather_use_has_twenty_threshold_without_queue_reset_or_foley(self):
        self.assert_native_export(1550, "?SetUsed@Sprite_Fthr@@UAEXPAVAlpoSprite@@@Z", 0x49B790)
        self.assertEqual(self.native_bytes(0x49B790, 0x35), bytes.fromhex(
            "56 8b f1 6a 14 8b 06 ff 90 b8 02 00 00 84 c0 74 20 "
            "8b 8e 24 3c 00 00 68 b4 5f 64 00 e8 ef 99 f9 ff "
            "8b 8e 24 3c 00 00 68 f4 53 64 00 e8 df 99 f9 ff 5e c2 04 00"))
        self.assert_native_export(6830, "?percentChance@AlpoSprite@@UBE_NH@Z", 0x420B90)
        self.assertEqual(vtable_slots(self.native, 0x5AFCC8)[0][0x2B8 // 4], 0x420B90)
        self.assertEqual(self.native_bytes(0x420B90, 0x1F), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 64 00 00 00 f7 f9 "
            "8b 4c 24 04 33 c0 3b d1 0f 9c c0 c2 04 00"))

    def test_feather_colors_inherit_use_and_updates_with_one_initializer_immediate_difference(self):
        expected = {"Sprite_Fthr_B1": 5, "Sprite_Fthr_P1": 1, "Sprite_Fthr_R1": 2}
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Fthr" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual(len(children), 3)
        self.assertEqual({name for name, _ in children}, set(expected))
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5AFCC8)
        parent_host, _ = vtable_slots(self.native, 0x5AFC94)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual((len(parent), len(child)), (187, 187))
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], [0, 0x2E4])
                self.assertEqual(child[0x2E4 // 4], 0x10001110)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual([resolve(t) for t in slots], parent_host)
                offset = pe.rva_offset(0x1110, 0x9C)
                body = pe.data[offset:offset + 0x9C]
                self.assertEqual(body[0x1F:0x21], bytes((0x6A, expected[name])))
                self.assertEqual(sha256(body[:0x20] + b"\x05" + body[0x21:]).hexdigest(),
                                 "b4a4c403150bb1326b7821a9d794522c425f31b9b0699daa746963a491672cd0")
                self.assertEqual(imports[0x10002008], ("MSVCRT.dll", "rand"))
                for call in (0x10001151, 0x1000116E, 0x1000118B):
                    start = call - 0x10001110
                    self.assertEqual(body[start:start + 5], bytes.fromhex("ff d7 c1 f8 02"))

    def test_clock_dispatch_defaults_and_update_dirty_the_separate_face_rect(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Cloc")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]],
                         [0, 0x74, 0x19C, 0x1AC, 0x200, 0x2E4, 0x2EC])
        self.assert_native_export(713, "??0Sprite_Cloc@@QAE@XZ", 0x495BE0)
        self.assert_native_export(5973, "?RunUpdate@Sprite_Cloc@@UAEXXZ", 0x495F10)
        self.assertEqual(sha256(self.native_bytes(0x495BE0, 0xEF)).hexdigest(),
                         "601afa95e131ae63f0ee3ce4dc60ce2ccd5fca2c4fd85effc40e49b95a0414c8")
        self.assertEqual(self.native_bytes(0x495CA2, 30), bytes.fromhex(
            "88 9e 69 36 00 00 89 9e 68 3c 00 00 89 9e 6c 3c 00 00 "
            "89 9e 70 3c 00 00 89 9e 74 3c 00 00"))
        self.assertEqual(self.native_bytes(0x420660, 7), bytes.fromhex("8a 81 69 36 00 00 c3"))
        self.assertEqual(vtable_slots(self.native, 0x5AD578)[0][2], 0x495F10)
        self.assertEqual(self.native_bytes(0x495F10, 0x30), bytes.fromhex(
            "56 57 8b f9 e8 57 17 01 00 8b 87 d0 cb ff ff 8d b7 d0 cb ff ff "
            "81 c7 38 08 00 00 6a 01 57 8b ce ff 50 48 8b 16 8b ce ff 92 f8 01 00 00 5f 5e c3"))
        self.assertEqual(0x3430 + 0x838, 0x3C68)
        slots, _ = vtable_slots(self.native, 0x5AD5AC)
        self.assertEqual((slots[0x48 // 4], slots[0x1F8 // 4]), (0x4207B0, 0x4A7F70))

    def test_clock_initializer_reads_physical_state_and_selects_hanging_without_argument_gate(self):
        self.assert_native_export(5219, "?InitToyExtraCode@Sprite_Cloc@@UAEX_NPAVHost@@@Z", 0x495E90)
        self.assertEqual(sha256(self.native_bytes(0x495E90, 0x79)).hexdigest(),
                         "da30ba0a973f66e16ef2345fa5d90323f489925e10e242ef42b43568d6c7169c")
        self.assertEqual(self.native_bytes(0x5AD540, 17), b"%s %d's Physical\0")
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A7324], ("MSVCRT.dll", "sprintf"))
        self.assertEqual(self.native_bytes(0x495ECB, 8), bytes.fromhex("6a 00 6a 03 6a 01 57 50"))
        self.assertEqual(self.native_bytes(0x495ED3, 5),
                         b"\xe8" + struct.pack("<i", 0x477E40 - 0x495ED8))
        self.assertEqual(self.native_bytes(0x495ED8, 38), bytes.fromhex(
            "80 3f 00 75 21 8b 8e 24 3c 00 00 68 a4 58 64 00 e8 b3 f2 f9 ff "
            "c7 86 6c 3b 00 00 b0 3c ff ff c6 86 78 3b 00 00 01"))
        self.assertEqual(self.native_bytes(0x6458A4, 9), b"HangingA\0")
        self.assertEqual(self.native_bytes(0x6458B0, 9), b"MountedA\0")

    def test_clock_drop_rejects_grabable_overlap_and_speed_above_one_before_mounting(self):
        self.assert_native_export(5930, "?RunClicksDropped@Sprite_Cloc@@UAEXPBD0@Z", 0x495F40)
        self.assertEqual(sha256(self.native_bytes(0x495F40, 0x285)).hexdigest(),
                         "e79c4ddfc696edb5103e07b6ac52843900d082f690855534807c388f152970c4")
        self.assertEqual(self.native_bytes(0x495FCF, 4), bytes.fromhex("3b ce 74 60"))
        self.assertEqual(self.native_bytes(0x495FDA, 4), bytes.fromhex("3b f8 74 4f"))
        self.assertEqual(self.native_bytes(0x495FE2, 10), bytes.fromhex("ff 90 14 02 00 00 84 c0 74 41"))
        self.assertEqual(vtable_slots(self.native, 0x5AD5AC)[0][0x214 // 4], 0x420940)
        for address, raw in ((0x49600A, "7d 21"), (0x496014, "7d 17"),
                             (0x49601D, "7e 0e"), (0x496027, "0f 8f 43 01 00 00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(raw))), bytes.fromhex(raw))
        self.assertEqual(self.native_bytes(0x420B50, 7), bytes.fromhex("dd 81 d0 3b 00 00 c3"))
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5A9540, 8))[0], 1.0)
        self.assertEqual(self.native_bytes(0x49603C, 23), bytes.fromhex(
            "dd 86 d0 3b 00 00 dc 1d 40 95 5a 00 df e0 f6 c4 41 0f 84 1d 01 00 00"))
        self.assertEqual(self.native_bytes(0x4960A3, 58), bytes.fromhex(
            "8b 16 6a 00 8b ce ff 92 74 01 00 00 8b 06 6a ff 6a 05 8b ce "
            "c7 86 6c 3b 00 00 b0 3c ff ff c6 86 78 3b 00 00 01 ff 90 a8 02 00 00 "
            "68 a4 58 64 00 68 b0 58 64 00 e9 b3 00 00 00"))
        self.assertEqual(self.native_bytes(0x496170, 39), bytes.fromhex(
            "8b 16 6a 01 8b ce ff 92 74 01 00 00 8b 44 24 4c 8b 4c 24 48 50 "
            "c7 86 6c 3b 00 00 00 00 00 00 51 8b ce e8 b9 59 05 00"))

    def test_clock_mount_region_uses_callback_or_inclusive_bounds_and_summed_intersections(self):
        self.assert_native_export(4110, "?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z", 0x4AD510)
        self.assertEqual(vtable_slots(self.native, 0x5B5A7C)[0][0xB0 // 4], 0x4AD510)
        self.assertEqual(self.native_bytes(0x49607D, 12), bytes.fromhex(
            "6a 03 8b cb 8b f8 ff 92 b0 00 00 00"))
        self.assertEqual(self.native_bytes(0x49608B, 8), bytes.fromhex("8b 4d 2c 85 c9 74 4b 8b"))
        self.assertEqual(self.native_bytes(0x49609B, 8), bytes.fromhex("84 c0 0f 84 cd 00 00 00"))
        self.assertEqual(sha256(self.native_bytes(0x496690, 0x50)).hexdigest(),
                         "0c24e99d74abe77edd58b3de7769a567e7ab0b67db8a26629a103fc51a17150e")
        self.assertEqual(sha256(self.native_bytes(0x47B6B0, 0x83)).hexdigest(),
                         "0432aa5fa6c933cfa74ed51dbd42b1187f77cd52267f2fdfb55e5e71f5cd2224")
        for address in (0x4966A4, 0x4966B5, 0x4966C0, 0x4966CB):
            self.assertEqual(self.native_bytes(address, 1), b"\x7f")
        for call, target in ((0x4960E1, 0x496690), (0x49612E, 0x47B6B0)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(self.native_bytes(0x496144, 17), bytes.fromhex(
            "0f af d1 03 c2 3b c3 89 44 24 14 0f 8d 4e ff ff ff"))

    def test_clock_face_rect_uses_minimum_frame_plus_fourteen_and_removal_uses_physical_labels(self):
        self.assert_native_export(4043, "?FixRects@Sprite_Cloc@@UAEX_N@Z", 0x4961D0)
        self.assertEqual(sha256(self.native_bytes(0x4961D0, 0xFF)).hexdigest(),
                         "bc915358ffe148c9d3cf7bd3b1294ef611fedfc6159ab47c08d44decf7607319")
        self.assertEqual(self.native_bytes(0x4961D6, 36), bytes.fromhex(
            "8b 06 ff 90 38 02 00 00 84 c0 75 0c 8a 44 24 1c 84 c0 0f 84 da 00 00 00 "
            "8b 16 6a 00 8b ce ff 92 3c 02 00 00"))
        self.assertEqual(self.native_bytes(0x49621B, 17), bytes.fromhex(
            "66 3b d0 89 54 24 1c 8d 44 24 1c 7c 04 8d 44 24 04"))
        self.assertEqual(self.native_bytes(0x496254, 3), bytes.fromhex("83 c7 0e"))
        for call, target in ((0x496205, 0x435010), (0x496238, 0x435080), (0x496265, 0x435080)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(sha256(self.native_bytes(0x4962D0, 0x45)).hexdigest(),
                         "0ace0dc80b054066a71a783ce53d1b416a4716104e93dfd2349f8f6517faeac1")
        self.assertEqual(self.native_bytes(0x4962DE, 12), bytes.fromhex(
            "bf f4 53 64 00 75 05 bf a4 58 64 00"))
        self.assertEqual(self.native_bytes(0x4962F6, 12), bytes.fromhex(
            "b8 4c 52 64 00 75 05 b8 b0 58 64 00"))

    def test_clock_face_draws_local_hour_and_minute_hands_with_native_rounding(self):
        self.assert_native_export(3509, "?DrawFace@Sprite_Cloc@@UAEXAAVXDrawPort@@@Z", 0x496320)
        self.assertEqual(sha256(self.native_bytes(0x496320, 0x335)).hexdigest(),
                         "8f4d3824945164de83cd69a5b3a069eca02029f3c5fd77c17bcaf0148eccfeb3")
        self.assertEqual(sha256(self.native_bytes(0x496660, 0x2F)).hexdigest(),
                         "1e86c1a9a41271326ac9254f54608bdce44eec6b691cba500f64b51527aa24c1")
        imports = imported_symbols(self.native, 0x400000)
        self.assertEqual(imports[0x5A740C], ("MSVCRT.dll", "time"))
        self.assertEqual(imports[0x5A73A4], ("MSVCRT.dll", "localtime"))
        for address, value in ((0x5AD528, math.pi), (0x5AD530, math.pi / 2),
                               (0x5AD8B0, 1 / 12), (0x5AD8B8, 1 / 60),
                               (0x5ABC50, 3.0), (0x5A9570, 0.5), (0x5A9578, 0.0)):
            self.assertEqual(struct.unpack("<d", self.native_bytes(address, 8))[0], value)
        self.assertEqual(self.native_bytes(0x495B00, 23), bytes.fromhex(
            "a1 28 d5 5a 00 8b 0d 2c d5 5a 00 a3 20 99 66 00 89 0d 24 99 66 00 c3"))
        self.assertEqual(self.native_bytes(0x495B20, 23), bytes.fromhex(
            "a1 30 d5 5a 00 8b 0d 34 d5 5a 00 a3 10 99 66 00 89 0d 14 99 66 00 c3"))
        self.assertEqual(struct.unpack("<II", self.native_bytes(0x639710, 8)), (0x495B00, 0x495B20))
        for call in (0x4964E5, 0x496647):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x467BF0 - call - 5))
        for address in (0x4964D8, 0x496630):
            self.assertEqual(self.native_bytes(address, 5), bytes.fromhex("68 f4 00 00 00"))
        self.assertEqual(self.native_bytes(0x4963E8, 9), bytes.fromhex("74 04 8b c1 eb 41 8d 41 01"))
        self.assertEqual(self.native_bytes(0x496420, 9), bytes.fromhex("74 04 8b c1 eb 09 8d 41 ff"))
        self.assertEqual(self.native_bytes(0x496684, 6), bytes.fromhex("ff 90 ec 02 00 00"))

    def test_clock_family_keeps_six_distinct_primary_and_host_override_maps(self):
        expected = {
            "Sprite_Cloc_B1": ([0, 0x40, 0x74, 0x198, 0x19C, 0x1AC, 0x2A8, 0x2E0, 0x2E4, 0x2EC], None),
            "Sprite_Cloc_C1": ([0, 0x74, 0x19C, 0x2A8, 0x2E4], 0x10001340),
            "Sprite_Cloc_C2": ([0, 0x40, 0x74, 0x198, 0x19C, 0x1AC, 0x2A8, 0x2E0, 0x2E4, 0x2EC], 0x100015D0),
            "Sprite_Cloc_M1": ([0, 0x2A8, 0x2E4], 0x100012D0),
            "Sprite_Cloc_O1": ([0, 0x2A8, 0x2E4], 0x100012D0),
            "Sprite_Cloc_P1": ([0, 0x40, 0x74, 0x198, 0x19C, 0x1AC, 0x2A8, 0x2E0, 0x2E4, 0x2EC], 0x100015D0),
        }
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Cloc" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual(len(children), 6)
        self.assertEqual({name for name, _ in children}, set(expected))
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5AD5AC)
        parent_host, _ = vtable_slots(self.native, 0x5AD578)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual((len(parent), len(child)), (188, 188))
                changed, update = expected[name]
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], changed)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual(len(slots), 12)
                self.assertEqual([i * 4 for i, t in enumerate(slots) if resolve(t) != parent_host[i]],
                                 [] if update is None else [8])
                if update is not None:
                    self.assertEqual(slots[2], update)
                if 0x2EC in changed:
                    offset = pe.rva_offset(child[0x2EC // 4] - 0x10000000, 3)
                    self.assertEqual(pe.data[offset:offset + 3], bytes.fromhex("c2 04 00"))

    def test_pillow_constructor_and_dispatch_add_caseability_not_container_state(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Pill")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x1A4, 0x200])
        self.assert_native_export(733, "??0Sprite_Pill@@QAE@XZ", 0x4A0260)
        self.assertEqual(sha256(self.native_bytes(0x4A0260, 0xB0)).hexdigest(),
                         "96120886a5f4b6f884551231a1235086c74ffb2a12c4096806e965a95dc58dc1")
        self.assertEqual(self.native_bytes(0x4A02FB, 7), bytes.fromhex("c6 86 5d 36 00 00 01"))
        self.assertEqual(self.native_bytes(0x4205B0, 7), bytes.fromhex("8a 81 5d 36 00 00 c3"))
        self.assertEqual(item["deletingDestructor"]["virtualBaseOffset"], 0x3C68)
        slots, _ = vtable_slots(self.native, 0x5B1D20)
        self.assertEqual((len(slots), slots[0x1A4 // 4], slots[0x200 // 4]), (187, 0x4A0460, 0x4A07B0))
        self.assertEqual(vtable_slots(self.native, 0x5B1CEC)[0][2], 0x4A03D0)

    def test_pillow_update_requires_idle_queue_and_cursor_or_backing_field_before_grabbed(self):
        self.assert_native_export(5986, "?RunUpdate@Sprite_Pill@@UAEXXZ", 0x4A03D0)
        self.assertEqual(sha256(self.native_bytes(0x4A03D0, 0x81)).hexdigest(),
                         "db0ab61c3757e3a9f2bad3f3fbaab912526163fdc2686a2bffb49c4c11754b43")
        self.assertEqual(self.native_bytes(0x4A03D4, 5),
                         b"\xe8" + struct.pack("<i", 0x4A7670 - 0x4A03D9))
        self.assertEqual(self.native_bytes(0x4A03D9, 28), bytes.fromhex(
            "8b 86 f4 07 00 00 8b 80 14 01 00 00 8b 88 90 00 00 00 "
            "8b 90 98 00 00 00 3b ca 7f 47"))
        self.assertEqual(self.native_bytes(0x4A0403, 57), bytes.fromhex(
            "ff 92 1c 02 00 00 85 c0 74 2f 8b 07 8b cf ff 90 1c 02 00 00 "
            "8b f8 e8 82 a1 01 00 3b f8 74 0a 8b 86 f0 fe ff ff 85 c0 74 10 "
            "8b 8e f4 07 00 00 68 4c 52 64 00 e8 64 4d f9 ff"))
        self.assertEqual(0x3430 - 0x110, 0x3320)
        self.assertEqual(self.native_bytes(0x64524C, 9), b"GrabbedA\0")
        self.assertEqual(self.native_bytes(0x4A0448, 6), bytes.fromhex("ff 92 f8 01 00 00"))

    def test_pillow_drop_uses_lower_rectangles_strict_overlap_and_a_successful_area_cast(self):
        self.assert_native_export(4338, "?GetDropTest@Sprite_Pill@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z", 0x4A0460)
        self.assertEqual(sha256(self.native_bytes(0x4A0460, 0xC3)).hexdigest(),
                         "7750c2c534582fbcff2aef993d62ad204518c241ed7d18e201820188dba9eef4")
        self.assertEqual(self.native_bytes(0x4A049D, 28), bytes.fromhex(
            "8b 44 24 1c 2b c7 99 83 e2 03 03 c2 c1 f8 02 03 f8 "
            "8b c3 2b c1 99 2b c2 d1 f8 03 c8"))
        for address, raw in ((0x4A04BF, "7d 56"), (0x4A04C3, "7d 52"),
                             (0x4A04CF, "7e 46"), (0x4A04D5, "7e 40"),
                             (0x4A04DF, "74 36"), (0x4A04FA, "74 1b")):
            self.assertEqual(self.native_bytes(address, 2), bytes.fromhex(raw))
        self.assertEqual(self.native_bytes(0x4A04E1, 15), bytes.fromhex(
            "6a 00 68 98 3c 64 00 68 30 bf 63 00 6a 00 50"))
        self.assertEqual(self.native_bytes(0x4A0517, 12), bytes.fromhex(
            "5f 5e 5d 33 c0 5b 83 c4 20 c2 04 00"))

    def test_pillow_successful_drop_dispatches_use_and_preserves_inherited_use_fallback(self):
        self.assertEqual(self.native_bytes(0x4A04FC, 27), bytes.fromhex(
            "8b 16 6a 00 8b ce ff 92 74 02 00 00 5f 5e 5d b8 01 00 00 00 "
            "5b 83 c4 20 c2 04 00"))
        self.assertEqual(vtable_slots(self.native, 0x5B1D20)[0][0x274 // 4], 0x4A88F0)
        self.assert_native_export(6290, "?SetUsed@AlpoSprite@@UAEXPAV1@@Z", 0x4A88F0)
        self.assertEqual(sha256(self.native_bytes(0x4A88F0, 0x9C)).hexdigest(),
                         "b2c5460660b3233a9de6a9b6e88abf1df9f159b66aa65837c98a914aaf5962db")
        self.assertEqual(self.native_bytes(0x64510C, 6), b"UsedA\0")
        self.assertEqual(self.native_bytes(0x6453F4, 9), b"RestingA\0")
        self.assertEqual(self.native_bytes(0x4A8907, 5), bytes.fromhex("66 85 c0 7c 4a"))
        self.assertEqual(self.native_bytes(0x4A8928, 2), bytes.fromhex("7f 1a"))
        self.assertEqual(self.native_bytes(0x4A8944, 14), bytes.fromhex(
            "8b 06 6a ff 6a 01 8b ce ff 90 a8 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A8956, 17), bytes.fromhex(
            "8b 44 24 08 8b 16 50 6a 00 8b ce ff 92 20 02 00 00"))
        self.assertEqual(vtable_slots(self.native, 0x5B1D20)[0][0x220 // 4], 0x4A86E0)
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5B5490, 8))[0], 30.0)
        self.assertEqual(self.native_bytes(0x4A8978, 2), bytes.fromhex("75 0e"))

    def test_pillow_shared_removal_resets_only_while_grabbed_and_leaving_the_global_case(self):
        self.assert_native_export(5836, "?RemInHostExtraCode@Sprite_Pill@@UAEXAAVHost@@PBD1@Z", 0x4A07B0)
        self.assertEqual(sha256(self.native_bytes(0x4A07B0, 0xA7)).hexdigest(),
                         "76169a84d66bb0268ed2cb6d83a685d0de8b2098ea8ac4e5054ec42f7c84f44c")
        self.assertEqual(self.native_bytes(0x4A07BB, 10), bytes.fromhex("8b 86 38 3c 00 00 85 c0 74 78"))
        self.assertEqual(self.native_bytes(0x4A07D9, 5), bytes.fromhex("05 30 34 00 00"))
        self.assertEqual(self.native_bytes(0x4A0805, 4), bytes.fromhex("84 c0 74 34"))
        self.assertEqual(self.native_bytes(0x4A080F, 2), b"\x6a\0")
        for call, target in ((0x4A07CA, 0x4E0950), (0x4A0811, 0x435B00),
                             (0x4A0821, 0x4351A0), (0x4A0831, 0x4351A0), (0x4A084A, 0x4EBE10)):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(self.native_bytes(0x645258, 9), b"TakeOutA\0")
        self.assertEqual(self.native_bytes(0x4A0836, 7), bytes.fromhex("c6 86 66 36 00 00 00"))

    def test_pillow_variants_preserve_initializer_resource_and_removal_exceptions(self):
        expected = {"B1": 5, "H1": 5, "R1": 2, "R2": 2, "S1": 2, "W1": 0}
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Pill" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual(len(children), 6)
        self.assertEqual({name for name, _ in children}, {f"Sprite_Pill_{suffix}" for suffix in expected})
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5B1D20)
        parent_host, _ = vtable_slots(self.native, 0x5B1CEC)
        for name, occurrence in children:
            with self.subTest(name=name):
                suffix = name.removeprefix("Sprite_Pill_")
                bypass_removal = suffix in {"R2", "S1"}
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def read(rva, size):
                    offset = pe.rva_offset(rva, size)
                    return pe.data[offset:offset + size]

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual((len(parent), len(child)), (187, 187))
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]],
                                 [0, 0x200, 0x2E0, 0x2E4] if bypass_removal else [0, 0x2E0, 0x2E4])
                self.assertEqual(child[0x2E0 // 4:0x2E4 // 4 + 1], [0x10001110, 0x100012D0])
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual([resolve(t) for t in slots], parent_host)
                body = read(0x12D0, 0x101)
                self.assertEqual(body[0x1F:0x21], bytes((0x6A, expected[suffix])))
                self.assertEqual(sha256(body[:0x20] + b"\x05" + body[0x21:]).hexdigest(),
                                 "d7120d6f831dacd03b3d1d5472265629ded8cf6f42558d7b4b398bf2a1503a15")
                self.assertEqual(imports[0x1000200C], ("MSVCRT.dll", "rand"))
                for call in (0x131F, 0x133C, 0x1359, 0x1376, 0x1393, 0x13B0):
                    self.assertEqual(read(call, 5), bytes.fromhex("ff d7 c1 f8 02"))
                digest = ("836a00b222d7b2b1f242b842002bac3aefa506f04ebbedaf50d02c5a1024badc"
                          if bypass_removal else
                          "07b5fa349db905c7d3f1c85be65ad8a879b2775fccde154c84ce83bc30b80fb0")
                self.assertEqual(sha256(read(0x1110, 0x196)).hexdigest(), digest)
                self.assertEqual(imports[0x10002054], ("Petz 5.exe", 10000))
                self.assertEqual(imports[0x10002058], ("Petz 5.exe", 142))
                for rva, text in ((0x4104, b"%s%s\\%s.spr\0"), (0x40F0, b"%s%s\\%s_Away.spr\0"),
                                  (0x4110, b"\\Art\\Sprites\\Toyz\\\0")):
                    self.assertEqual(read(rva, len(text)), text)
                banner_folder = "R2" if suffix == "S1" else suffix
                banner = f"\\Art\\Sprites\\Toyz\\Pill_{banner_folder}\\BEvent_Pill_{suffix}.txt\0".encode("ascii")
                self.assertEqual(read(0x40C0, len(banner)), banner)
                block = pe.get("6", "63")
                offset = 0
                strings = []
                for _ in range(16):
                    length = struct.unpack_from("<H", block, offset)[0]
                    offset += 2
                    strings.append(block[offset:offset + 2 * length].decode("utf-16-le"))
                    offset += 2 * length
                self.assertEqual(strings[1002 % 16], f"Pill_{suffix}")
                if bypass_removal:
                    self.assertEqual(child[0x200 // 4], 0x100013E0)
                    self.assertEqual(read(0x13E0, 24), bytes.fromhex(
                        "8b 44 24 0c 8b 54 24 08 50 8b 44 24 08 52 50 ff 15 6c 20 00 10 c2 0c 00"))
                    self.assertEqual(imports[0x1000206C], ("Petz 5.exe", 5841))
                    self.assertEqual(exports[5841], 0x4EBE10)

    def test_stick_defaults_and_dispatch_keep_parent_update_and_separate_hold_interfaces(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Stic")
        self.assertEqual(item["primaryParent"], "ToySprite3D")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]],
                         [0, 0x2B0, 0x324, 0x328, 0x32C, 0x334])
        self.assert_native_export(741, "??0Sprite_Stic@@QAE@XZ", 0x4A3C90)
        self.assertEqual(sha256(self.native_bytes(0x4A3C90, 0xDF)).hexdigest(),
                         "288b028b21a0932129fff4dd5460998b0aee3fb919c1dc9e5ab520dd33749d17")
        self.assertEqual(self.native_bytes(0x4A3D34, 44), bytes.fromhex(
            "88 9e 5c 36 00 00 88 9e 5d 36 00 00 88 9e 5e 36 00 00 88 9e 60 36 00 00 "
            "c7 86 68 3c 00 00 00 00 00 00 c7 86 6c 3c 00 00 06 00 00 00"))
        slots, _ = vtable_slots(self.native, 0x5B3C18)
        self.assertEqual(len(slots), 206)
        self.assertEqual([slots[i // 4] for i in (0x34, 0x3C, 0x334)],
                         [0x48D490, 0x4A8180, 0x4A3DF0])
        self.assertEqual(vtable_slots(self.native, 0x5B3BE4)[0][2], 0x4EC570)

    def test_stick_resting_xy_true_draws_once_instead_of_bone_zero_draw_shortcut(self):
        self.assert_native_export(4838, "?GetRestingX@Sprite_Stic@@UAEH_N@Z", 0x4A3D80)
        self.assert_native_export(4842, "?GetRestingY@Sprite_Stic@@UAEH_N@Z", 0x4A3D80)
        self.assertEqual(sha256(self.native_bytes(0x4A3D80, 0x6F)).hexdigest(),
                         "1870699e4f466241efffdd73ce121e3da70878e79e6a4e80868b03f11f66d4f0")
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))
        self.assertEqual(self.native_bytes(0x4A3D80, 0x23), bytes.fromhex(
            "8a 44 24 04 56 84 c0 74 1a ff 15 a8 73 5a 00 c1 f8 02 99 "
            "b9 11 00 00 00 5e f7 f9 8b c2 83 e8 08 c2 04 00"))
        self.assertEqual(self.native_bytes(0x4A3DA3, 0x40), self.native_bytes(0x49462F, 0x40))
        self.assertEqual(self.native_bytes(0x4A3DE3, 5),
                         b"\xe8" + struct.pack("<i", 0x490760 - 0x4A3DE8))

    def test_stick_grabbed_z_and_inherited_resting_z_preserve_distinct_angles_and_rng(self):
        self.assert_native_export(4423, "?GetGrabbedZ@Sprite_Stic@@UAEHXZ", 0x4A3D70)
        self.assert_native_export(4847, "?GetRestingZ@Sprite_Stic@@UAEH_N@Z", 0x494680)
        slots, _ = vtable_slots(self.native, 0x5B3C18)
        self.assertEqual([slots[i // 4] for i in (0x31C, 0x320, 0x324, 0x328, 0x32C, 0x330)],
                         [0x494610, 0x494610, 0x4A3D70, 0x4A3D80, 0x4A3D80, 0x494680])
        self.assertEqual(self.native_bytes(0x494610, 3), bytes.fromhex("33 c0 c3"))
        self.assertEqual(self.native_bytes(0x4A3D70, 6), bytes.fromhex("b8 a0 ff ff ff c3"))
        self.assertEqual(self.native_bytes(0x494680, 0x19), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 11 00 00 00 f7 f9 8b c2 83 e8 08 c2 04 00"))
        self.assertEqual(self.native_bytes(0x4EC621, 49), bytes.fromhex(
            "8b 2e 6a 00 6a 00 8b ce ff 95 30 03 00 00 8b 16 50 6a 00 8b ce "
            "ff 92 2c 03 00 00 50 8b 06 6a 00 8b ce ff 90 28 03 00 00 "
            "50 8b ce ff 95 10 01 00 00"))

    def test_stick_nonconst_hold_point_projects_ball_three_only_below_signed_gate(self):
        self.assert_native_export(4455, "?GetHoldPoint@Sprite_Stic@@UAE?AU?$XTPoint@H@@XZ", 0x4A3DF0)
        self.assertEqual(sha256(self.native_bytes(0x4A3DF0, 0x6A)).hexdigest(),
                         "7da1a9ac6d32bea5b02a28519ea7717c8cfdb8dab3084e069aa95be53042515c")
        self.assertEqual(self.native_bytes(0x4A3DF9, 8), bytes.fromhex("89 44 24 08 89 44 24 0c"))
        self.assertEqual(self.native_bytes(0x4A3E01, 9), bytes.fromhex("83 be 10 33 00 00 ff 7e 14"))
        self.assertEqual(self.native_bytes(0x4A3E0F, 5),
                         b"\xe8" + struct.pack("<i", 0x4A8180 - 0x4A3E14))
        self.assertEqual(self.native_bytes(0x4A3E1E, 35), bytes.fromhex(
            "8b 06 8b be 80 30 00 00 6a 03 8b ce ff 50 28 81 c6 b8 31 00 00 "
            "50 8d 4c 24 10 56 51 8b cf e8 ff 12 fb ff"))

    def test_stick_attachment_outputs_select_endpoints_zero_and_six_with_default_three(self):
        self.assert_native_export(4387, "?GetFreeBallToAttachTo@Sprite_Stic@@UAEXW4E3DToyAttach@@HPAH1@Z",
                                  0x4A3E60)
        self.assertEqual(self.native_bytes(0x4A3E60, 0x53), bytes.fromhex(
            "83 7c 24 04 01 75 35 83 7c 24 08 06 75 17 8b 44 24 0c 8b 4c 24 10 "
            "c7 00 00 00 00 00 c7 01 40 00 00 00 c2 10 00 "
            "8b 54 24 0c 8b 44 24 10 c7 02 06 00 00 00 c7 00 c0 ff ff ff c2 10 00 "
            "8b 4c 24 0c 8b 54 24 10 c7 01 03 00 00 00 c7 02 00 00 00 00 c2 10 00"))

    def test_stick_variants_share_initializers_but_keep_distinct_pre_gate_lnz_keys(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Stic" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual({(name, o["module"]) for name, o in children},
                         {("Sprite_Stic_D1", r"Resource\Toyz\Driftwood.toy"),
                          ("Sprite_Stic_X1", r"Resource\Toyz\Stick.toy")})
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5B3C18)
        parent_host, _ = vtable_slots(self.native, 0x5B3BE4)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                def read(rva, size):
                    offset = pe.rva_offset(rva, size)
                    return pe.data[offset:offset + size]

                child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual((len(parent), len(child)), (206, 206))
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]],
                                 [0, 0x2A8, 0x2E4])
                self.assertEqual(child[0x2E4 // 4], 0x10001110)
                self.assertEqual(resolve(child[0x318 // 4]), 0x4EC320)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual([resolve(t) for t in slots], parent_host)
                key = b"Stic_D1\0" if name == "Sprite_Stic_D1" else b"Stic\0"
                self.assertEqual(read(0x3064, len(key)), key)
                self.assertEqual(sha256(read(0x1110, 0x141)).hexdigest(),
                                 "00849b0baa348c0f4ca74a08e0c48f20c912e1293bb921e45daed26372a89f22")
                self.assertEqual(read(0x1110, 35), bytes.fromhex(
                    "56 8b f1 6a 00 68 b4 3c 00 00 8b 06 68 64 30 00 10 ff 90 18 03 00 00 "
                    "8a 44 24 08 84 c0 0f 84 1a 01 00 00"))
                self.assertEqual(imports[0x10002008], ("MSVCRT.dll", "rand"))
                for call in (0x1167, 0x1184, 0x11AF, 0x11CB, 0x11E8, 0x1205, 0x1222):
                    self.assertEqual(read(call, 5), bytes.fromhex("ff d7 c1 f8 02"))

    def test_stick_foley_variants_preserve_surface_contact_speed_gate_and_index_banks(self):
        slots, _ = vtable_slots(self.native, 0x5B3C18)
        self.assertEqual([slots[i // 4] for i in (0x34, 0x27C, 0x2A4, 0x2AC)],
                         [0x48D490, 0x420B50, 0x4A8C90, 0x4A9320])
        self.assertEqual(vtable_slots(self.native, 0x5B5A7C)[0][0xB8 // 4], 0x4B04E0)
        for toy in ("Stick.toy", "Driftwood.toy"):
            with self.subTest(toy=toy):
                pe = PeFile(self.root / "Resource" / "Toyz" / toy)
                imports = imported_symbols(pe, 0x10000000)

                def read(rva, size):
                    offset = pe.rva_offset(rva, size)
                    return pe.data[offset:offset + size]

                self.assertEqual(sha256(read(0x1260, 0xE8)).hexdigest(),
                                 "9cb5d76b0b4702241b3c6fd0aba232ec3fb8e148b7996f99690aa2b327e49a66")
                self.assertEqual(imports[0x10002094], ("Petz 5.exe", 5666))
                self.assertEqual(imports[0x100021F8], ("Petz 5.exe", 6816))
                self.assertEqual(read(0x126D, 17), bytes.fromhex(
                    "83 e8 00 0f 84 9a 00 00 00 48 74 1b 83 e8 03 74 16"))
                self.assertEqual(read(0x1299, 6), bytes.fromhex("ff 92 ac 02 00 00"))
                self.assertEqual(read(0x12BE, 6), bytes.fromhex("83 f8 03 5b 74 17"))
                self.assertEqual(struct.unpack("<d", read(0x2478, 8))[0], 10.0)
                self.assertEqual(read(0x12D6, 5), bytes.fromhex("f6 c4 41 75 65"))
                for call in (0x12E5, 0x131A):
                    self.assertEqual(read(call, 14), bytes.fromhex(
                        "ff 15 08 20 00 10 c1 f8 02 25 03 00 00 80"))
                self.assertEqual(read(0x132F, 3), bytes.fromhex("83 c0 04"))
                for call in (0x1302, 0x133A):
                    self.assertEqual(read(call, 6), bytes.fromhex("ff 97 a4 02 00 00"))

    def test_hoop_constructor_and_hold_magic_keep_distinct_coordinate_interfaces(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Hoop")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x19C, 0x204])
        self.assert_native_export(3442, "??0Sprite_Hoop@@QAE@XZ", 0x49C320)
        self.assertEqual(sha256(self.native_bytes(0x49C320, 0xD4)).hexdigest(),
                         "96f63942551bbe0af8af24e1d699a6cdbca92fa3922696362137a61c7b460af8")
        self.assertEqual(self.native_bytes(0x49C3BD, 40), bytes.fromhex(
            "88 9e 5d 36 00 00 88 9e 5c 36 00 00 88 9e 5e 36 00 00 "
            "88 9e 60 36 00 00 88 9e 6a 36 00 00 c7 86 6c 36 00 00 05 00 00 00"))
        self.assert_native_export(3415, "?GetHoldMagic@Sprite_Hoop@@UBE?AU?$XTPoint@H@@XZ", 0x49C4C0)
        self.assertEqual(self.native_bytes(0x49C4C0, 0x16), bytes.fromhex(
            "8b 44 24 04 b9 c0 00 00 00 ba 9a 00 00 00 89 08 89 50 04 c2 04 00"))
        slots, _ = vtable_slots(self.native, 0x5B03B8)
        self.assertEqual([slots[i // 4] for i in (0x34, 0x3C, 0x204)],
                         [0x48D490, 0x4A8180, 0x49C4C0])

    def test_hoop_hold_magic_is_offset_from_frame_center_not_an_absolute_screen_point(self):
        self.assertEqual(sha256(self.native_bytes(0x4A820E, 0x83)).hexdigest(),
                         "f9a179f23b1467a0c3b480884ecaff8fb5dac4391da8f0fb2a96fb8af5c0fa09")
        self.assertEqual(self.native_bytes(0x4A8216, 7), bytes.fromhex("66 8b 81 12 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A8223, 5),
                         b"\xe8" + struct.pack("<i", 0x435080 - 0x4A8228))
        self.assertEqual(self.native_bytes(0x4A824C, 10), bytes.fromhex(
            "d1 ff d1 fb ff 92 04 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A825A, 2), bytes.fromhex("2b ef"))
        self.assertEqual(self.native_bytes(0x4A8266, 5), bytes.fromhex("2b fb ff 52 34"))
        self.assertEqual(self.native_bytes(0x4A8270, 4), bytes.fromhex("03 d5 03 cf"))

    def test_hoop_update_checks_recorded_dropped_label_after_parent_filmstrip_update(self):
        self.assert_native_export(3416, "?RunUpdate@Sprite_Hoop@@UAEXXZ", 0x49C4E0)
        self.assertEqual(vtable_slots(self.native, 0x5B0384)[0][2], 0x49C4E0)
        self.assertEqual(sha256(self.native_bytes(0x49C4E0, 0x87)).hexdigest(),
                         "864e6a82c4b7025d7e436d1dbb4216ee86e9ba581db610ac9a45d741edbd4fe7")
        self.assertEqual(self.native_bytes(0x49C4EC, 5),
                         b"\xe8" + struct.pack("<i", 0x58BD00 - 0x49C4F1))
        self.assertEqual(self.native_bytes(0x58BD00, 0x1C), bytes.fromhex(
            "56 8b f1 e8 68 b9 f1 ff 8b 86 d0 cb ff ff 8d 8e d0 cb ff ff "
            "ff 90 f8 01 00 00 5e c3"))
        self.assertEqual(self.native_bytes(0x49C4F1, 12), bytes.fromhex(
            "8b bd f4 07 00 00 83 c9 ff 83 c7 10"))
        self.assertEqual(self.native_bytes(0x645400, 9), b"DroppedA\0")
        self.assertEqual(self.native_bytes(0x49C551, 12), bytes.fromhex(
            "85 c0 0f 95 c0 5f 88 85 37 02 00 00"))
        self.assertEqual(0x3430 + 0x237, 0x3667)

    def test_hoop_pet_drop_replaces_only_the_first_label_and_handles_null_old_grabber(self):
        self.assert_native_export(3443, "?RunClicksDropped@Sprite_Hoop@@UAEXPBD0@Z", 0x49C570)
        self.assertEqual(self.native_bytes(0x49C570, 0x30), bytes.fromhex(
            "56 8b f1 8b 86 48 3c 00 00 8b 16 50 ff 92 6c 02 00 00 84 c0 "
            "b8 f4 53 64 00 75 04 8b 44 24 08 8b 4c 24 0c 51 50 8b ce "
            "e8 b4 f5 04 00 5e c2 08 00"))
        self.assertEqual(vtable_slots(self.native, 0x5B03B8)[0][0x26C // 4], 0x420B10)
        self.assert_native_export(5349, "?IsThisAPet@AlpoSprite@@UBE_NPAVXSprite@@@Z", 0x420B10)
        self.assertEqual(self.native_bytes(0x420B10, 0x15), bytes.fromhex(
            "8b 4c 24 04 85 c9 74 08 8b 01 ff 50 10 c2 04 00 32 c0 c2 04 00"))
        self.assertEqual(self.native_bytes(0x6453F4, 9), b"RestingA\0")

    def test_hoop_drop_actor_is_the_old_grabbing_smart_pointer_payload(self):
        self.assert_native_export(396, "?SetGrabbingOldNull@AlpoSprite@@QAEXXZ", 0x4A99C0)
        self.assertEqual(sha256(self.native_bytes(0x4A99C0, 0x34)).hexdigest(),
                         "89f1735a80a9199e3ca3523b880fa29d9a5368f79237402ed2ce739463bbb40f")
        self.assertEqual(self.native_bytes(0x4A99C0, 12), bytes.fromhex(
            "8d 81 3c 3c 00 00 8b 89 48 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4A99EC, 7), bytes.fromhex("c7 40 0c 00 00 00 00"))
        self.assertEqual(0x3C3C + 0xC, 0x3C48)
        self.assert_native_export(4343, "?GetDropped@AlpoSprite@@UBE_NXZ", 0x420740)
        self.assertEqual(sha256(self.native_bytes(0x420740, 0x24)).hexdigest(),
                         "503ca6d80b9e0a70131fce53ab3229ee2a3948b72ad17f58f5b08eddc1af5544")
        self.assertEqual(self.native_bytes(0x42074B, 14), bytes.fromhex(
            "85 c0 75 11 8b 86 48 3c 00 00 85 c0 74 07"))

    def test_hoop_gold_and_silver_inherit_behavior_and_have_identical_initializers(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Hoop" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual({(name, o["module"]) for name, o in children},
                         {("Sprite_Hoop_G1", r"Resource\Toyz\Gold Hoop.toy"),
                          ("Sprite_Hoop_S1", r"Resource\Toyz\Silver Hoop.toy")})
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent, _ = vtable_slots(self.native, 0x5B03B8)
        parent_host, _ = vtable_slots(self.native, 0x5B0384)
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                child, _ = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))
                self.assertEqual((len(parent), len(child)), (187, 187))
                self.assertEqual([i * 4 for i, t in enumerate(child) if resolve(t) != parent[i]], [0, 0x2E4])
                self.assertEqual(child[0x2E4 // 4], 0x100012A0)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual([resolve(t) for t in slots], parent_host)
                offset = pe.rva_offset(0x12A0, 0x89)
                body = pe.data[offset:offset + 0x89]
                self.assertEqual(sha256(body).hexdigest(),
                                 "2b6c08e6d85626a894284cf8d3411b06283682e1423b75eb49654957b6f912cc")
                self.assertEqual(body[:11], bytes.fromhex("8a 44 24 04 56 84 c0 8b f1 74 7a"))
                self.assertEqual(body[0x1B:0x1F], bytes.fromhex("6a 04 6a 06"))
                self.assertEqual(imports[0x10002010], ("MSVCRT.dll", "rand"))
                for start in (0x4B, 0x68):
                    self.assertEqual(body[start:start + 5], bytes.fromhex("ff d7 c1 f8 02"))

    def test_dirt_constructor_and_dispatch_are_engine_owned(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Dirt")
        self.assertEqual(item["primaryParent"], "ToySprite3D")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x188, 0x334])
        self.assertEqual({o["module"] for o in self.classes["Sprite_Dirt"]["occurrences"]},
                         {"Petz 5.exe"})
        self.assertFalse([o for item in self.classes.values() for o in item["occurrences"]
                          if any("Sprite_Dirt" in t["directBases"] for t in o["primaryTables"])])
        self.assert_native_export(719, "??0Sprite_Dirt@@QAE@XZ", 0x499EF0)
        self.assertEqual(sha256(self.native_bytes(0x499EF0, 0xBD)).hexdigest(),
                         "ed1330eac51100c51e878c60ab7600d6e6079893f71b0434765d3b35074916a7")
        self.assertEqual(self.native_bytes(0x499F8C, 18), bytes.fromhex(
            "88 9e 65 36 00 00 88 9e 67 36 00 00 88 9e 6a 36 00 00"))
        self.assert_native_export(4268, "?GetClipable@AlpoSprite@@UBE_NXZ", 0x420620)
        self.assertEqual(self.native_bytes(0x420620, 7), bytes.fromhex("8a 81 65 36 00 00 c3"))
        self.assert_native_export(4250, "?GetClassID@Sprite_Dirt@@UBEFXZ", 0x499FB0)
        self.assertEqual(self.native_bytes(0x499FB0, 5), bytes.fromhex("66 b8 cb 00 c3"))
        slots, _ = vtable_slots(self.native, 0x5AEEC0)
        self.assertEqual(len(slots), 206)
        self.assertEqual([slots[i // 4] for i in (0x38, 0x84, 0x98, 0xAC, 0x1F4, 0x318, 0x334)],
                         [0x4A80A0, 0x47E820, 0x480490, 0x480860, 0x4A6E00, 0x4EC320, 0x499FC0])

    def test_dirt_initializer_loads_named_resources_before_adjectives_and_scene_insertion(self):
        self.assert_native_export(5173, "?InitDirt@Sprite_Dirt@@UAEXFABU?$XTPoint@H@@PBD@Z", 0x499FC0)
        self.assertEqual(sha256(self.native_bytes(0x499FC0, 0xDB)).hexdigest(),
                         "b748aa557ecc14c6dd43b3020c15c594549e0846316a8878e55010b4a23eb9e3")
        self.assertEqual(self.native_bytes(0x645E7C, 5), b"Dirt\0")
        self.assertEqual(self.native_bytes(0x499FCA, 12), bytes.fromhex(
            "6a 06 68 7c 5e 64 00 68 d0 07 00 00"))
        self.assertEqual(self.native_bytes(0x499FDC, 5),
                         b"\xe8" + struct.pack("<i", 0x4C8F70 - 0x499FE1))
        self.assertEqual(self.native_bytes(0x499FE4, 6), bytes.fromhex("ff 97 f4 01 00 00"))
        self.assertEqual(self.native_bytes(0x499FEA, 7), bytes.fromhex("8b 84 24 48 04 00 00"))
        self.assertEqual(self.native_bytes(0x499FF3, 17), bytes.fromhex(
            "c7 86 6c 3b 00 00 c0 63 ff ff c6 86 78 3b 00 00 01"))
        self.assertEqual(self.native_bytes(0x49A012, 10), bytes.fromhex(
            "ff 52 38 8b 84 24 4c 04 00 00"))
        self.assertEqual(self.native_bytes(0x49A01E, 19), bytes.fromhex(
            "68 7c 5e 64 00 68 b4 3c 00 00 50 8b ce ff 92 18 03 00 00"))
        for address, adjective, value in (
            (0x49A033, 2, 13), (0x49A041, 6, 9), (0x49A04F, 7, 15),
            (0x49A05D, 8, 60), (0x49A06B, 9, 60), (0x49A079, 10, 100),
        ):
            self.assertEqual(self.native_bytes(address, 4), bytes([0x6A, value, 0x6A, adjective]))
        self.assertEqual(self.native_bytes(0x49A085, 6), bytes.fromhex("56 b9 10 a8 66 00"))
        self.assertEqual(self.native_bytes(0x49A08B, 5),
                         b"\xe8" + struct.pack("<i", 0x4CDCA0 - 0x49A090))
        self.assertEqual(self.native_bytes(0x49A098, 3), bytes.fromhex("c2 0c 00"))

    def test_dirt_update_clears_rotational_aim_bypasses_before_pop_script(self):
        self.assert_native_export(5976, "?RunUpdate@Sprite_Dirt@@UAEXXZ", 0x49A0A0)
        self.assertEqual(vtable_slots(self.native, 0x5AEE8C)[0][2], 0x49A0A0)
        self.assertEqual(self.native_bytes(0x49A0A0, 0x1F), bytes.fromhex(
            "32 c0 88 81 54 cf ff ff 88 81 e4 cd ff ff 88 81 9c ce ff ff "
            "81 c1 d0 cb ff ff e9 01 86 fe ff"))
        for displacement, channel in ((-0x30AC, 2), (-0x321C, 0), (-0x3164, 1)):
            self.assertEqual(0x3430 + displacement, 0x1E0 + channel * 0xB8 + 0x34)
        self.assert_native_export(5682, "?PopScript@ScriptSprite@@QAEHXZ", 0x4826C0)
        self.assertEqual(self.native_bytes(0x49A0BA, 5),
                         b"\xe9" + struct.pack("<i", 0x4826C0 - 0x49A0BF))

    def test_dirt_dig_gate_skips_position_yaw_and_action_changes_when_frames_remain(self):
        self.assert_native_export(3361, "?DoDirtDigsAnimation@Sprite_Dirt@@QAEXU?$XTPoint@H@@H@Z", 0x49A0C0)
        self.assertEqual(sha256(self.native_bytes(0x49A0C0, 0x49)).hexdigest(),
                         "5abd746cb91ba44e2ce8541d7602ba50739df62f3257cad3b12e4d36faef1261")
        self.assertEqual(self.native_bytes(0x49A0C5, 10), bytes.fromhex(
            "ff 90 98 00 00 00 85 c0 75 36"))
        self.assertEqual(self.native_bytes(0x49A0CF, 8), bytes.fromhex(
            "8b 44 24 0c 8b 4c 24 08"))
        self.assertEqual(self.native_bytes(0x49A0E2, 14), bytes.fromhex(
            "ff 52 38 8b 4c 24 10 51 8d 8e e0 01 00 00"))
        self.assertEqual(self.native_bytes(0x49A0F0, 5),
                         b"\xe8" + struct.pack("<i", 0x469B20 - 0x49A0F5))
        self.assertEqual(self.native_bytes(0x49A0F7, 18), bytes.fromhex(
            "6a 00 6a ff 6a 00 8b ce ff 92 ac 00 00 00 5e c2 0c 00"))

    def test_dirt_fill_resets_first_and_uses_caller_yaw_not_the_reset_argument(self):
        self.assert_native_export(3362, "?DoDirtFillAnimation@Sprite_Dirt@@QAEXU?$XTPoint@H@@H@Z", 0x49A110)
        self.assertEqual(sha256(self.native_bytes(0x49A110, 0x49)).hexdigest(),
                         "bdd34603265452cca2d53847dd22ea6690970f66f02bb5858658bd393225168c")
        self.assert_native_export(5881, "?ResetStack@ScriptSprite@@UAEXW4ResetType@@H@Z", 0x47E820)
        self.assertEqual(self.native_bytes(0x49A113, 12), bytes.fromhex(
            "6a 05 6a 02 8b 06 ff 90 84 00 00 00"))
        self.assertEqual(self.native_bytes(0x49A11F, 8), bytes.fromhex(
            "8b 44 24 0c 8b 4c 24 08"))
        self.assertEqual(self.native_bytes(0x49A132, 14), bytes.fromhex(
            "ff 52 38 8b 4c 24 10 51 8d 8e e0 01 00 00"))
        self.assertEqual(self.native_bytes(0x49A140, 5),
                         b"\xe8" + struct.pack("<i", 0x469B20 - 0x49A145))
        self.assertEqual(self.native_bytes(0x49A147, 18), bytes.fromhex(
            "6a 00 6a ff 6a 01 8b ce ff 92 ac 00 00 00 5e c2 0c 00"))
        self.assert_native_export(6141, "?SetFudgerNow@Fudger@@QAEXJ@Z", 0x469B20)
        self.assertEqual(self.native_bytes(0x469B20, 0x18), bytes.fromhex(
            "8b 44 24 04 c7 41 08 00 00 00 00 c6 41 04 01 "
            "89 41 10 89 41 20 c2 04 00"))

    def test_dirt_frame_gate_can_resolve_random_tokens_despite_restoring_stack_cursor(self):
        self.assert_native_export(4733, "?GetNumFramesRemainingInCurAction@ScriptSprite@@UBEHXZ", 0x480490)
        self.assertEqual(sha256(self.native_bytes(0x480490, 0xBE)).hexdigest(),
                         "324cb4f01526045155da426da0366731eb4e83c934e526766d55ce2008478c30")
        self.assertEqual(self.native_bytes(0x4804D8, 5), bytes.fromhex("3d 2f 00 00 40"))
        self.assert_native_export(5883, "?ResolveRand@Stack@@QAEJXZ", 0x48D6C0)
        self.assertEqual(self.native_bytes(0x4804DF, 5),
                         b"\xe8" + struct.pack("<i", 0x48D6C0 - 0x4804E4))
        self.assertEqual(self.native_bytes(0x480532, 23), bytes.fromhex(
            "8b 88 84 00 00 00 8b 54 88 5c 49 89 90 98 00 00 00 89 88 84 00 00 00"))

    def test_toss_constructor_initializes_flight_state_and_keeps_shared_interfaces(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Toss")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x19C, 0x2EC])
        self.assert_native_export(744, "??0Sprite_Toss@@QAE@XZ", 0x4A5060)
        self.assertEqual(sha256(self.native_bytes(0x4A5060, 0x118)).hexdigest(),
                         "c037a486ef066df7ff3e11c9707ac635a868cff047c1ebdfb299f2f69b127d8f")
        for address, field in ((0x4A5109, 0x365C), (0x4A5110, 0x365D),
                               (0x4A5117, 0x365E), (0x4A511E, 0x3660)):
            self.assertEqual(self.native_bytes(address, 7),
                             bytes.fromhex("c6 85") + struct.pack("<I", field) + b"\x01")
        for index, field in enumerate(range(0x3C68, 0x3C7C, 4)):
            self.assertEqual(self.native_bytes(0x4A5125 + index * 6, 6),
                             bytes.fromhex("89 9d") + struct.pack("<I", field))
        self.assertEqual(self.native_bytes(0x4A5143, 6), bytes.fromhex("88 9d 7c 3c 00 00"))
        self.assertEqual(self.native_bytes(0x658824, 1), b"\0")
        self.assertEqual(self.native_bytes(0x4A50EE, 5), b"\xbf" + struct.pack("<I", 0x658824))
        slots, _ = vtable_slots(self.native, 0x5B4A30)
        self.assertEqual(len(slots), 188)
        self.assertEqual([slots[i // 4] for i in (0x164, 0x170, 0x174, 0x2C8, 0x2EC)],
                         [0x420630, 0x420660, 0x420670, 0x4AC660, 0x4A5890])
        self.assertEqual(vtable_slots(self.native, 0x5B49FC)[0][2], 0x4A5240)

    def test_toss_drop_launches_at_speed_thirty_and_caps_only_the_upper_pass_count(self):
        self.assert_native_export(5941, "?RunClicksDropped@Sprite_Toss@@UAEXPBD0@Z", 0x4A5720)
        self.assertEqual(sha256(self.native_bytes(0x4A5720, 0x164)).hexdigest(),
                         "22f6b9ae9ce79a5f7b094fd4e9094529436427582df3960c5eb635964f61a12d")
        self.assert_native_export(4905, "?GetSpeed@AlpoSprite@@UAENXZ", 0x420B50)
        self.assertEqual(self.native_bytes(0x420B50, 7), bytes.fromhex("dd 81 d0 3b 00 00 c3"))
        for address, value in ((0x5B49D0, 20.0), (0x5AA3A8, 10.0), (0x5B49C8, 30.0)):
            self.assertEqual(struct.unpack("<d", self.native_bytes(address, 8))[0], value)
        self.assertEqual(self.native_bytes(0x4A5735, 7), bytes.fromhex("df e0 f6 c4 41 75 2d"))
        self.assertEqual(self.native_bytes(0x4A5748, 5),
                         b"\xe8" + struct.pack("<i", 0x4EBB50 - 0x4A574D))
        self.assertEqual(self.native_bytes(0x4A5765, 4), bytes.fromhex("5e c2 08 00"))
        self.assertEqual(self.native_bytes(0x4A5798, 6), bytes.fromhex("81 c7 f8 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A57A3, 6), bytes.fromhex("8b 88 00 03 00 00"))
        self.assertEqual(self.native_bytes(0x4A57DA, 6), bytes.fromhex("dc 25 c8 49 5b 00"))
        self.assertEqual(self.native_bytes(0x4A57E7, 17), bytes.fromhex(
            "b8 1f 85 eb 51 f7 e9 c1 fa 03 8b c2 c1 e8 1f 03 d0"))
        self.assertEqual(self.native_bytes(0x4A57FC, 18), bytes.fromhex(
            "83 fa 07 89 54 24 14 7c 04 8d 44 24 10 8b 00 8b 16 40"))
        self.assertEqual(self.native_bytes(0x4A5820, 3), bytes.fromhex("8d 0c 00"))
        self.assertEqual(self.native_bytes(0x4A586B, 16), bytes.fromhex(
            "8b 8e 48 3c 00 00 53 51 56 6a 05 e8 55 97 02 00"))

    def test_toss_flying_loop_forces_used_b_without_rng_but_rerolls_on_turnaround(self):
        self.assert_native_export(6137, "?SetFlyingLoop@Sprite_Toss@@UAEX_N@Z", 0x4A5890)
        self.assertEqual(sha256(self.native_bytes(0x4A5890, 0x62)).hexdigest(),
                         "8095a0d87a420ea5346d536928362637c38be27b2deb51744debf167c0a6a098")
        self.assertEqual(self.native_bytes(0x645114, 6), b"UsedB\0")
        self.assertEqual(self.native_bytes(0x64510C, 6), b"UsedA\0")
        self.assertEqual(self.native_bytes(0x4A589A, 2), bytes.fromhex("74 0d"))
        self.assertEqual(self.native_bytes(0x4A58A2, 7), bytes.fromhex("bf 14 51 64 00 eb 27"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))
        self.assertEqual(self.native_bytes(0x4A58A9, 14), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 25 03 00 00 80"))
        self.assertEqual(self.native_bytes(0x4A58BE, 12), bytes.fromhex(
            "bf 14 51 64 00 75 05 bf 0c 51 64 00"))

    def test_toss_update_runs_parent_before_physical_and_cooldown_gates_and_clamps_drift(self):
        self.assert_native_export(5990, "?RunUpdate@Sprite_Toss@@UAEXXZ", 0x4A5240)
        self.assertEqual(sha256(self.native_bytes(0x4A5240, 0x4DA)).hexdigest(),
                         "2f082f62f2064aaabca8fc5ea7e185b2abcf2cd4630df0a60ef8285962d64301")
        self.assertEqual(self.native_bytes(0x4A524F, 5),
                         b"\xe8" + struct.pack("<i", 0x4A7670 - 0x4A5254))
        self.assertEqual(self.native_bytes(0x4A5262, 14), bytes.fromhex(
            "ff 90 70 01 00 00 84 c0 0f 85 90 04 00 00"))
        self.assertEqual(self.native_bytes(0x4A5276, 15), bytes.fromhex(
            "85 c0 74 19 48 8b cf 89 86 40 08 00 00 8b 17"))
        for address in (0x4A5285, 0x4A5704):
            self.assertEqual(self.native_bytes(address, 6), bytes.fromhex("ff 92 f8 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A52A9, 6), bytes.fromhex("74 03 48 eb 01 40"))
        self.assertEqual(self.native_bytes(0x4A5303, 6), bytes.fromhex("ff 90 c8 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A5315, 18), bytes.fromhex(
            "f6 d8 1b c0 c7 44 24 10 05 00 00 00 83 e0 05 83 c0 fb"))
        self.assertEqual(self.native_bytes(0x4A532D, 13), bytes.fromhex(
            "ff d3 c1 f8 02 99 b9 03 00 00 00 f7 f9"))
        self.assertEqual(self.native_bytes(0x4A5348, 21), bytes.fromhex(
            "83 f8 05 8d 44 24 14 7c 04 8d 44 24 10 39 28 7f 04 8d 44 24 18"))

    def test_toss_landing_waits_for_idle_animation_and_announces_each_active_pass(self):
        self.assertEqual(self.native_bytes(0x4A53A5, 36), bytes.fromhex(
            "8b 90 90 00 00 00 8b a8 98 00 00 00 3b d5 7f 74 "
            "8a 86 4c 08 00 00 84 c0 74 5e 8b 86 44 08 00 00 85 c0 75 54"))
        for address, label in ((0x4A53C9, 0x645400), (0x4A53D9, 0x6453F4)):
            self.assertEqual(self.native_bytes(address, 5), b"\x68" + struct.pack("<I", label))
        self.assertEqual(self.native_bytes(0x4A53E5, 10), bytes.fromhex(
            "6a 01 8b cf ff 90 64 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A53F1, 10), bytes.fromhex(
            "6a 01 8b cf ff 92 74 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A5407, 4), bytes.fromhex("6a ff 6a 01"))
        self.assertEqual(self.native_bytes(0x4A5431, 11), bytes.fromhex(
            "8d 48 01 89 8e 48 08 00 00 75 21"))
        self.assertEqual(self.native_bytes(0x4A543E, 4), bytes.fromhex("6a ff 6a 06"))
        self.assertEqual(self.native_bytes(0x4A544C, 5),
                         b"\xe8" + struct.pack("<i", 0x4BA5A0 - 0x4A5451))
        self.assertEqual(self.native_bytes(0x4A5455, 5),
                         b"\xe8" + struct.pack("<i", 0x4CEFD0 - 0x4A545A))

    def test_toss_turnaround_uses_strict_rectangle_overlap_and_initialized_radians(self):
        self.assertEqual(self.native_bytes(0x4A5484, 38), bytes.fromhex(
            "3b ca 7d 22 8b 50 04 8b 4d 0c 3b d1 7d 18 8b 48 08 8b 55 00 "
            "3b ca 7e 0e 8b 50 0c 8b 45 04 3b d0 0f 8f 56 02 00 00"))
        for initializer, source, destination, registration, value in (
            (0x4A4F80, 0x5B49B0, 0x669E98, 0x6399CC, math.pi),
            (0x4A4FA0, 0x5B49B8, 0x669E88, 0x6399D0, math.pi / 2),
            (0x4A4FC0, 0x5B49C0, 0x669EA8, 0x6399D4, math.tau),
        ):
            self.assertEqual(struct.unpack("<d", self.native_bytes(source, 8))[0], value)
            self.assertEqual(struct.unpack("<I", self.native_bytes(registration, 4))[0], initializer)
            expected = (b"\xa1" + struct.pack("<I", source) + bytes.fromhex("8b 0d") +
                        struct.pack("<I", source + 4) + b"\xa3" + struct.pack("<I", destination) +
                        bytes.fromhex("89 0d") + struct.pack("<I", destination + 4) + b"\xc3")
            self.assertEqual(self.native_bytes(initializer, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x4A54AC, 10), bytes.fromhex(
            "6a 00 8b cf ff 90 ec 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A54D2, 5), bytes.fromhex("8b e8 c1 fd 02"))
        self.assertEqual(self.native_bytes(0x4A54DB, 16), bytes.fromhex(
            "ff d3 c1 f8 02 99 8d 4c 2d 00 8b 5c 24 24 f7 f9"))
        self.assertEqual(self.native_bytes(0x4A552B, 5), bytes.fromhex("f6 c4 01 74 61"))
        self.assertEqual(self.native_bytes(0x4A553E, 5), bytes.fromhex("f6 c4 01 74 4e"))

    def test_toss_final_pass_threshold_horizon_and_pause_preserve_conditional_rng(self):
        self.assertEqual(self.native_bytes(0x4A5653, 13), bytes.fromhex(
            "48 89 86 3c 08 00 00 0f 85 b2 00 00 00"))
        self.assertEqual(self.native_bytes(0x4A5666, 9), bytes.fromhex(
            "b9 0a 00 00 00 3b c1 7e 2c"))
        self.assertEqual(self.native_bytes(0x4A5671, 6), bytes.fromhex("ff 15 a8 73 5a 00"))
        self.assertEqual(self.native_bytes(0x4A56B5, 6), bytes.fromhex("ff 90 bc 00 00 00"))
        self.assertEqual(vtable_slots(self.native, 0x5B5A7C)[0][0xBC // 4], 0x4AFD20)
        self.assertEqual(self.native_bytes(0x4A56C1, 10), bytes.fromhex(
            "3b d3 7d 19 ff 15 a8 73 5a 00"))
        self.assertEqual(self.native_bytes(0x4A56CF, 11), bytes.fromhex(
            "b9 64 00 00 00 f7 f9 8d 54 1a 64"))
        self.assertEqual(self.native_bytes(0x4A56E4, 20), bytes.fromhex(
            "c7 86 40 08 00 00 0e 00 00 00 8d 4c 24 20 89 ae 48 08 00 00"))
        self.assertEqual(self.native_bytes(0x4A5712, 8), bytes.fromhex("89 ae 44 08 00 00 eb c8"))

    def test_toss_disk_variants_inherit_flight_and_only_change_the_initializer_color(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Toss" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual({(name, o["module"]) for name, o in children},
                         {("Sprite_Toss_G1", r"Resource\Toyz\Green Flying Disk.toy"),
                          ("Sprite_Toss_Y1", r"Resource\Toyz\Yellow Flying Disk.toy")})
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}
        parent = vtable_slots(self.native, 0x5B4A30)[0]
        parent_host = vtable_slots(self.native, 0x5B49FC)[0]
        for name, occurrence in children:
            with self.subTest(name=name):
                pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
                imports = imported_symbols(pe, 0x10000000)
                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                slots = vtable_slots(pe, int(occurrence["primaryTables"][0]["vtables"][0]["address"], 16))[0]
                self.assertEqual(len(slots), 188)
                self.assertEqual([i * 4 for i, t in enumerate(slots) if resolve(t) != parent[i]],
                                 [0, 0x2A8, 0x2E4])
                self.assertEqual((slots[0x2A8 // 4], slots[0x2E4 // 4]), (0x10001220, 0x10001110))
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
                self.assertEqual(list(map(resolve, vtable_slots(pe, int(host["vtables"][0]["address"], 16))[0])),
                                 parent_host)
                offset = pe.rva_offset(0x1110, 0x110)
                body = bytearray(pe.data[offset:offset + 0x110])
                self.assertEqual(body[0x20], 3 if name.endswith("G1") else 4)
                body[0x20] = 0
                self.assertEqual(sha256(body).hexdigest(),
                                 "131828fa6ae7c067e1d11e5484d919d91554bae17e3231ca4a7299bbd0102e1a")
                self.assertEqual(body[:15], bytes.fromhex("8a 44 24 04 56 84 c0 8b f1 0f 84 fd 00 00 00"))
                self.assertEqual(body[0x13:0x17], bytes.fromhex("6a 22 6a 02"))
                self.assertEqual(body[0x2D:0x31], bytes.fromhex("6a 08 6a 07"))
                for call, assignment, adjective, minimum in (
                    (0x1151, 0x1160, 8, 40), (0x116E, 0x117D, 9, 75),
                    (0x118B, 0x119A, 10, 18), (0x11A8, 0x11B7, 19, 55),
                    (0x11C5, 0x11D4, 25, 90), (0x11E2, 0x11EF, 26, 35),
                    (0x11FF, 0x120E, 34, 90),
                ):
                    start = call - 0x1110
                    self.assertEqual(body[start:start + 2], bytes.fromhex("ff d7"))
                    start = assignment - 0x1110
                    self.assertEqual(body[start:start + 6], bytes([0x83, 0xC2, minimum, 0x52, 0x6A, adjective]))

    def test_toss_disk_foley_keeps_contact_sound_and_distinct_launch_landing_banks(self):
        for filename in ("Green Flying Disk.toy", "Yellow Flying Disk.toy"):
            with self.subTest(filename=filename):
                pe = PeFile(self.root / "Resource" / "Toyz" / filename)
                imports = imported_symbols(pe, 0x10000000)
                offset = pe.rva_offset(0x1220, 0xEE)
                body = pe.data[offset:offset + 0xEE]
                self.assertEqual(sha256(body).hexdigest(),
                                 "451a3936c09328875ccb57de0884860e23b7ab3d4a42e32a5fe0a6d9a283a5e2")
                self.assertEqual(imports[0x100021D0], ("Petz 5.exe", 5666))
                self.assertEqual(imports[0x10002028], ("MSVCRT.dll", "rand"))
                self.assertEqual(body[0x19:0x1E], bytes.fromhex("83 e8 05 74 16"))
                self.assertEqual(body[0x47:0x4C], bytes.fromhex("25 01 00 00 80"))
                self.assertEqual(body[0x53:0x56], bytes.fromhex("83 c0 04"))
                self.assertEqual(body[0x71:0x77], bytes.fromhex("ff 92 ac 02 00 00"))
                self.assertEqual(body[0x96:0x9C], bytes.fromhex("83 f8 03 5b 75 4a"))
                self.assertEqual(body[0xDB:0xDD], bytes.fromhex("6a 03"))

    def test_wcan_constructor_owns_pouring_flag_and_twenty_byte_sound_handle(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_WCan")
        self.assertEqual(item["primaryParent"], "ToySprite")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x1FC])
        self.assert_native_export(748, "??0Sprite_WCan@@QAE@XZ", 0x4A5D30)
        self.assertEqual(sha256(self.native_bytes(0x4A5D30, 0xD6)).hexdigest(),
                         "db345807e77afdc87c4471dfe90d04cbdcfbd4c9e2c3fae8be18c0bd8ef40d51")
        self.assertEqual(self.native_bytes(0x4A5D98, 30), bytes.fromhex(
            "89 9e 6c 3c 00 00 89 9e 70 3c 00 00 88 9e 74 3c 00 00 "
            "89 9e 78 3c 00 00 89 9e 7c 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4A5DEA, 13), bytes.fromhex(
            "c6 86 5d 36 00 00 01 88 9e 68 3c 00 00"))
        self.assertEqual(vtable_slots(self.native, 0x5B5134)[0][2], 0x4A5ED0)
        self.assertEqual(vtable_slots(self.native, 0x5B5168)[0][0x1FC // 4], 0x4A64F0)

    def test_wcan_held_gate_and_contact_width_use_preexisting_pouring_state(self):
        self.assert_native_export(5992, "?RunUpdate@Sprite_WCan@@UAEXXZ", 0x4A5ED0)
        self.assertEqual(sha256(self.native_bytes(0x4A5ED0, 0x61D)).hexdigest(),
                         "5e57d34a6e547ef82c68a2bbdcbd862635b05487c100c74f05a875307c3c450a")
        self.assertEqual(self.native_bytes(0x4A5F16, 5),
                         b"\xe8" + struct.pack("<i", 0x4A7670 - 0x4A5F1B))
        self.assertEqual(self.native_bytes(0x4A5F2D, 14), bytes.fromhex(
            "ff 90 1c 02 00 00 85 c0 0f 84 78 05 00 00"))
        self.assertEqual(self.native_bytes(0x4A5F4C, 16), bytes.fromhex(
            "3b f0 74 0c 39 af f0 fe ff ff 0f 84 57 05 00 00"))
        self.assertEqual(0x3430 - 0x110, 0x3320)
        self.assertEqual(self.native_bytes(0x4A5F72, 26), bytes.fromhex(
            "8a 97 38 08 00 00 f6 da 1b d2 89 44 24 38 83 e2 fe "
            "8b c1 83 c2 04 2b c3 8b ca"))
        self.assertEqual(self.native_bytes(0x4A5F99, 23), bytes.fromhex(
            "8b 44 24 38 2b c1 03 f3 99 2b c2 89 74 24 34 d1 f8 03 c8 89 4c 24 30"))
        self.assertEqual(self.native_bytes(0x4A5FBB, 8), bytes.fromhex("c7 44 24 4c b8 79 5a 00"))
        self.assertEqual(self.native_bytes(0x4A5FE1, 5),
                         b"\xe8" + struct.pack("<i", 0x41B990 - 0x4A5FE6))
        self.assertEqual(self.native_bytes(0x4A6027, 3), bytes.fromhex("ff 50 0c"))
        self.assertEqual(self.native_bytes(0x4A6037, 3), bytes.fromhex("ff 52 20"))

    def test_wcan_start_skips_effects_and_stop_waits_for_animation_queue_exhaustion(self):
        for address, label in ((0x647274, b"PourA\0"), (0x64727C, b"PourB\0"), (0x64726C, b"PourC\0")):
            self.assertEqual(self.native_bytes(address, len(label)), label)
        self.assertEqual(self.native_bytes(0x4A6083, 8), bytes.fromhex("84 c0 0f 84 63 03 00 00"))
        self.assertEqual(self.native_bytes(0x4A63F4, 5), b"\x68" + struct.pack("<I", 0x647274))
        self.assertEqual(self.native_bytes(0x4A6402, 13), bytes.fromhex(
            "c6 87 38 08 00 00 01 6a ff 6a 07 8b 01"))
        self.assertEqual(self.native_bytes(0x4A60A3, 9), bytes.fromhex(
            "3b d6 7f 0a 68 7c 72 64 00"))
        self.assertEqual(self.native_bytes(0x4A642D, 14), bytes.fromhex(
            "3b d6 7f 46 8a 87 38 08 00 00 84 c0 74 3c"))
        self.assertEqual(self.native_bytes(0x4A643B, 5), b"\x68" + struct.pack("<I", 0x64726C))
        self.assertEqual(self.native_bytes(0x4A6481, 6), bytes.fromhex("ff 90 f8 01 00 00"))

    def test_wcan_pets_keep_case_threshold_but_only_emit_hit_events_with_current_grabber(self):
        self.assertEqual(self.native_bytes(0x4A60F0, 6), bytes.fromhex("ff 92 b8 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A61EE, 5),
                         b"\xe8" + struct.pack("<i", 0x439310 - 0x4A61F3))
        self.assertEqual(self.native_bytes(0x4A6244, 26), bytes.fromhex(
            "83 ff 32 7d 0d 83 f9 32 7d 08 8b 7c 24 1c 32 db eb 08 "
            "8b 7c 24 1c 8a 5c 24 13"))
        self.assertEqual(self.native_bytes(0x4A6294, 24), bytes.fromhex(
            "8b 87 08 08 00 00 8b 16 50 8b 44 24 1c 50 6a 0e 8b ce ff 92 90 07 00 00"))
        self.assertEqual(0x3430 + 0x808, 0x3C38)
        self.assert_native_export(4426, "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ", 0x420960)
        self.assertEqual(self.native_bytes(0x420960, 7), bytes.fromhex("8b 81 38 3c 00 00 c3"))
        pet, _ = vtable_slots(self.native, 0x5B7E28)
        self.assertEqual([pet[i // 4] for i in (0x1B8, 0x790)], [0x4A7A70, 0x4FFD90])

    def test_wcan_mouse_effect_sets_brain_before_detachment_unlike_mist(self):
        self.assertEqual(self.native_bytes(0x4A6309, 20), bytes.fromhex(
            "8b 96 00 3d 00 00 8d 8e 00 3d 00 00 ff 52 08 83 f8 01 74 93"))
        self.assertEqual(self.native_bytes(0x4A631D, 34), bytes.fromhex(
            "8b 86 4c 3d 00 00 6a 64 8d 48 2c 8b 40 2c ff 50 10 "
            "8b 16 68 9a 02 00 00 6a ff 8b ce ff 92 a0 03 00 00"))
        self.assertEqual(vtable_slots(self.native, 0x5A95BC)[0][4], 0x45B590)
        self.assertEqual(vtable_slots(self.native, 0x5B7124)[0][0x3A0 // 4], 0x4B6EE0)

    def test_wcan_other_targets_keep_existing_property_and_separate_bowl_seed_rush(self):
        self.assertEqual(self.native_bytes(0x4A637C, 30), bytes.fromhex(
            "8b 16 6a 0e 8b ce ff 92 8c 01 00 00 85 c0 75 0e "
            "8b 06 6a 01 6a 0e 8b ce ff 90 90 01 00 00"))
        self.assertEqual(self.native_bytes(0x4A63A6, 5), bytes.fromhex("83 f8 05 75 1d"))
        self.assertEqual(self.native_bytes(0x4A63B7, 5), bytes.fromhex("83 f8 04 74 0c"))
        self.assertEqual(self.native_bytes(0x4A63BE, 10), bytes.fromhex(
            "6a 03 8b ce ff 92 f0 02 00 00"))
        self.assertEqual(self.native_bytes(0x4A63D4, 9), bytes.fromhex(
            "83 f8 1f 0f 85 d3 fe ff ff"))
        self.assertEqual(self.native_bytes(0x4A63DF, 10), bytes.fromhex(
            "6a 03 8b ce ff 92 f8 02 00 00"))
        self.assert_native_export(6241, "?SetRush@Sprite_Bowl@@UAEHH@Z", 0x494CE0)
        self.assert_native_export(6242, "?SetRush@Sprite_Seed@@UAEHH@Z", 0x4A23F0)

    def test_wcan_sound_cleanup_is_validity_gated_and_host_entry_clears_before_parent(self):
        self.assert_native_export(2670, "?AddInHostExtraCode@Sprite_WCan@@UAEXAAVHost@@@Z", 0x4A64F0)
        self.assertEqual(sha256(self.native_bytes(0x4A64F0, 0x4D)).hexdigest(),
                         "79b7f5c8511c0e0ca948f64fd30a46cfcb16f06f1fa9f9cf0cdf40d44479de2f")
        self.assert_native_export(5355, "?IsValid@DxSHandle@@QBE_NXZ", 0x42EB80)
        self.assert_native_export(6615, "?XSoundStop@XSound@@QBEXABVDxSHandle@@@Z", 0x48C810)
        for valid, stop in ((0x4A6454, 0x4A6464), (0x4A64C5, 0x4A64D1), (0x4A6506, 0x4A6512)):
            self.assertEqual(self.native_bytes(valid, 5), b"\xe8" + struct.pack("<i", 0x42EB80 - valid - 5))
            self.assertEqual(self.native_bytes(stop, 5), b"\xe8" + struct.pack("<i", 0x48C810 - stop - 5))
        self.assertEqual(self.native_bytes(0x4A64B3, 27), bytes.fromhex(
            "8a 87 38 08 00 00 84 c0 74 27 8d b7 3c 08 00 00 8b ce "
            "e8 b6 86 f8 ff 84 c0 74 16"))
        self.assertEqual(self.native_bytes(0x4A64E4, 9), bytes.fromhex("c6 87 38 08 00 00 00 eb 90"))
        self.assertEqual(self.native_bytes(0x4A6525, 19), bytes.fromhex(
            "8b 4c 24 0c c6 86 68 3c 00 00 00 51 8b ce e8 78 58 04 00"))
        self.assertEqual(self.native_bytes(0x4A6533, 5),
                         b"\xe8" + struct.pack("<i", 0x4EBDB0 - 0x4A6538))

    def test_wcan_concrete_variant_inherits_pouring_and_has_three_initialization_draws(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_WCan" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual([(name, o["module"]) for name, o in children],
                         [("Sprite_WCan_X1", r"Resource\Toyz\Watering Can.toy")])
        name, occurrence = children[0]
        pe = PeFile(self.root.joinpath(*occurrence["module"].split("\\")))
        imports = imported_symbols(pe, 0x10000000)
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}

        def resolve(target):
            return imported_executable_target(pe, 0x10000000, imports, exports, target)

        parent = vtable_slots(self.native, 0x5B5168)[0]
        slots = vtable_slots(pe, 0x1000249C)[0]
        self.assertEqual((len(parent), len(slots)), (187, 187))
        self.assertEqual([i * 4 for i, t in enumerate(slots) if resolve(t) != parent[i]], [0, 0x2A8, 0x2E4])
        self.assertEqual((slots[0x2A8 // 4], slots[0x2E4 // 4]), (0x100011C0, 0x10001110))
        item, = class_metadata(pe, {name}, include_secondary=True)["types"]
        host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
        self.assertEqual(list(map(resolve, vtable_slots(pe, int(host["vtables"][0]["address"], 16))[0])),
                         vtable_slots(self.native, 0x5B5134)[0])
        offset = pe.rva_offset(0x1110, 0xAA)
        body = pe.data[offset:offset + 0xAA]
        self.assertEqual(sha256(body).hexdigest(),
                         "8b4ce5b1b7dc1838bb9347f2712b9a3e7ec6df6026b141d39cfaea821f73ebdb")
        self.assertEqual(body[:15], bytes.fromhex("8a 44 24 04 56 84 c0 8b f1 0f 84 97 00 00 00"))
        for offset, adjective, value in ((0x13, 2, 37), (0x1F, 6, 10), (0x2D, 7, 13), (0x3B, 8, 100)):
            self.assertEqual(body[offset:offset + 4], bytes([0x6A, value, 0x6A, adjective]))
        for call, assignment, adjective, minimum in ((0x4F, 0x5E, 9, 90),
                                                     (0x6C, 0x7B, 10, 28),
                                                     (0x89, 0x98, 26, 15)):
            self.assertEqual(body[call:call + 2], bytes.fromhex("ff d7"))
            self.assertEqual(body[assignment:assignment + 6],
                             bytes([0x83, 0xC2, minimum, 0x52, 0x6A, adjective]))

    def test_wcan_foley_switch_saves_loop_handle_and_separates_contact_from_index_selection(self):
        pe = PeFile(self.root / "Resource" / "Toyz" / "Watering Can.toy")
        imports = imported_symbols(pe, 0x10000000)
        offset = pe.rva_offset(0x11C0, 0x110)
        body = pe.data[offset:offset + 0xF0]
        self.assertEqual(sha256(body).hexdigest(),
                         "efdf61bbce52f5a99e480b11e82e976ce0b13374bafb263fd8e75aed35614cf0")
        self.assertEqual(struct.unpack_from("<8I", pe.data, offset + 0xF0),
                         (0x100011DB, 0x1000120E, 0x1000129A, 0x1000129A,
                          0x1000120E, 0x10001218, 0x10001279, 0x10001249))
        self.assertEqual(imports[0x10002028], ("MSVCRT.dll", "rand"))
        self.assertEqual(imports[0x10002390], ("Petz 5.exe", 5666))
        self.assertEqual(body[0x52:0x58], bytes.fromhex("ff 90 ac 02 00 00"))
        self.assertEqual(body[0x91:0x93], bytes.fromhex("6a 01"))
        self.assertEqual(body[0x97:0x99], bytes.fromhex("6a 06"))
        self.assertEqual(body[0xA2:0xB1], bytes.fromhex(
            "8d be 6c 3c 00 00 b9 05 00 00 00 8b f0 f3 a5"))
        self.assertEqual(body[0xC1:0xC3], bytes.fromhex("6a 00"))
        self.assertEqual(body[0xC7:0xC9], bytes.fromhex("6a 07"))

    def test_tugs_constructor_defaults_and_shared_host_dispatch(self):
        item = next(e for e in self.inventory["engineBases"] if e["name"] == "Sprite_Tugs")
        self.assertEqual(item["primaryParent"], "ToySprite3D")
        self.assertEqual([int(c["slot"], 16) for c in item["primarySlotChanges"]], [0, 0x2B0, 0x334])
        slots, _ = vtable_slots(self.native, 0x5B4DA8)
        self.assertEqual(len(slots), 206)
        self.assertEqual([slots[i // 4] for i in (0, 0x2B0, 0x2EC, 0x334)],
                         [0x49D1E0, 0x4A5BD0, 0x4EC930, 0x4A5B60])
        self.assertEqual(vtable_slots(self.native, 0x5B4D74)[0][2], 0x4A5B30)
        self.assert_native_export(5991, "?RunUpdate@Sprite_Tugs@@UAEXXZ", 0x4A5B30)
        self.assert_native_export(746, "??0Sprite_Tugs@@QAE@XZ", 0x4A5A00)
        self.assertEqual(sha256(self.native_bytes(0x4A5A00, 0x12E)).hexdigest(),
                         "00587b125efd0cb5a65840b9e492839968c6a2ca264f62b5ca930962f349e825")
        for index, field in enumerate((0x3C84, 0x3C90, 0x3C7C, 0x3C88, 0x3C94, 0x3C80, 0x3C98)):
            self.assertEqual(self.native_bytes(0x4A5A9E + index * 6, 6),
                             b"\x89\xbe" + struct.pack("<I", field))
        for index, field in enumerate((0x365C, 0x365D, 0x365E, 0x3660, 0x2D38)):
            self.assertEqual(self.native_bytes(0x4A5AC8 + index * 6, 6),
                             b"\x88\x9e" + struct.pack("<I", field))
        for address, field, value in ((0x4A5AE6, 0x3C68, 13), (0x4A5AF0, 0x3C6C, 16),
                                      (0x4A5B00, 0x3C74, 100), (0x4A5B0A, 0x3C78, -64),
                                      (0x4A5B14, 0x3C8C, 64)):
            self.assertEqual(self.native_bytes(address, 10), b"\xc7\x86" + struct.pack("<Ii", field, value))
        self.assertEqual(self.native_bytes(0x4A5AFA, 6), bytes.fromhex("88 9e 70 3c 00 00"))

    def test_tugs_rotation_aliases_keep_zero_xy_and_one_unconditional_z_draw(self):
        slots, _ = vtable_slots(self.native, 0x5B4DA8)
        self.assertEqual(slots[0x31C // 4:0x334 // 4],
                         [0x494610, 0x494610, 0x494610, 0x4A5B50, 0x4A5B50, 0x494680])
        for ordinal, axis in ((4417, "X"), (4420, "Y"), (4424, "Z")):
            self.assert_native_export(ordinal, f"?GetGrabbed{axis}@Sprite_Tugs@@UAEHXZ", 0x494610)
        for ordinal, axis in ((4839, "X"), (4843, "Y")):
            self.assert_native_export(ordinal, f"?GetResting{axis}@Sprite_Tugs@@UAEH_N@Z", 0x4A5B50)
        self.assert_native_export(4848, "?GetRestingZ@Sprite_Tugs@@UAEH_N@Z", 0x494680)
        self.assertEqual(self.native_bytes(0x494610, 3), bytes.fromhex("33 c0 c3"))
        self.assertEqual(self.native_bytes(0x4A5B50, 5), bytes.fromhex("33 c0 c2 04 00"))
        self.assertEqual(self.native_bytes(0x494680, 0x19), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 11 00 00 00 f7 f9 8b c2 83 e8 08 c2 04 00"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))

    def test_tugs_nonconst_hold_point_uses_signed_gate_and_model_ball_four(self):
        slots, _ = vtable_slots(self.native, 0x5B4DA8)
        self.assertEqual([slots[i // 4] for i in (0x34, 0x3C, 0x334)],
                         [0x48D490, 0x4A8180, 0x4A5B60])
        self.assert_native_export(4456, "?GetHoldPoint@Sprite_Tugs@@UAE?AU?$XTPoint@H@@XZ", 0x4A5B60)
        self.assertEqual(sha256(self.native_bytes(0x4A5B60, 0x6A)).hexdigest(),
                         "be0cdafef5d838c15056f8577fd9128966aa3e3b4fc761a04aa400cb89ee1e19")
        self.assertEqual(self.native_bytes(0x4A5B71, 9), bytes.fromhex("83 be 10 33 00 00 ff 7e 14"))
        self.assertEqual(self.native_bytes(0x4A5B7F, 5),
                         b"\xe8" + struct.pack("<i", 0x4A8180 - 0x4A5B84))
        self.assertEqual(self.native_bytes(0x4A5B8E, 35), bytes.fromhex(
            "8b 06 8b be 80 30 00 00 6a 04 8b ce ff 50 28 81 c6 b8 31 00 00 "
            "50 8d 4c 24 10 56 51 8b cf e8 8f f5 fa ff"))

    def test_tugs_attachment_outputs_cover_zero_nonzero_and_other_enum(self):
        self.assert_native_export(4388, "?GetFreeBallToAttachTo@Sprite_Tugs@@UAEXW4E3DToyAttach@@HPAH1@Z",
                                  0x4A5BD0)
        self.assertEqual(self.native_bytes(0x4A5BD0, 0x54), bytes.fromhex(
            "83 7c 24 04 01 75 36 8b 44 24 08 85 c0 75 17 "
            "8b 44 24 0c 8b 4c 24 10 c7 00 04 00 00 00 c7 01 80 00 00 00 c2 10 00 "
            "8b 54 24 0c 8b 44 24 10 c7 02 00 00 00 00 c7 00 00 00 00 00 c2 10 00 "
            "8b 4c 24 0c 8b 54 24 10 c7 01 03 00 00 00 c7 02 40 00 00 00 c2 10 00"))

    def test_tugging_dispatcher_gates_held_cursor_and_active_pet_paths(self):
        self.assert_native_export(5996, "?RunUpdateTugging@ToySprite3D@@UAEXXZ", 0x4EC930)
        self.assertEqual(sha256(self.native_bytes(0x4EC930, 0x2F1)).hexdigest(),
                         "e57f1e0bf4aa36659b30d0fab4ade63d31de4bd85f1aa874adfb973d18e6791d")
        self.assertEqual(self.native_bytes(0x4EC938, 14), bytes.fromhex(
            "ff 90 1c 02 00 00 85 c0 0f 84 d6 02 00 00"))
        self.assertEqual(self.native_bytes(0x4ECC1C, 5), bytes.fromhex("5e 83 c4 2c c3"))
        self.assertEqual(self.native_bytes(0x4EC95A, 22), bytes.fromhex(
            "3b f8 0f 85 3b 02 00 00 8b be a0 3c 00 00 85 ff 0f 84 11 01 00 00"))
        self.assertEqual(self.native_bytes(0x4EC9A6, 14), bytes.fromhex(
            "8a 86 70 3c 00 00 84 c0 0f 84 a5 00 00 00"))
        self.assertEqual(self.native_bytes(0x4ECA59, 28), bytes.fromhex(
            "8b 16 57 8b ce ff 92 00 03 00 00 8b 06 57 8b ce ff 90 f8 02 00 00 "
            "8b 06 8b ce ff 90"))
        for address, modrm in ((0x4ECA4B, 0x90), (0x4ECA73, 0x90),
                               (0x4ECB37, 0x90), (0x4ECC13, 0x90)):
            self.assertEqual(self.native_bytes(address, 6), bytes([0xFF, modrm, 0x08, 0x02, 0, 0]))
        for call in (0x4EC97D, 0x4EC98F, 0x4EC9A1):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469BE0 - call - 5))
        self.assertEqual(self.native_bytes(0x4EC970, 13), bytes.fromhex(
            "8b 86 84 3c 00 00 8d 8e e8 1d 00 00 50"))
        self.assertEqual(self.native_bytes(0x4EC982, 13), bytes.fromhex(
            "8b 8e 90 3c 00 00 51 8d 8e a0 1e 00 00"))
        self.assertEqual(self.native_bytes(0x4EC994, 13), bytes.fromhex(
            "8b 96 78 3c 00 00 8d 8e 58 1f 00 00 52"))

    def test_tugging_cursor_alignment_profiles_and_no_pet_smart_pointer_path(self):
        self.assertEqual(self.native_bytes(0x4ECA85, 16), bytes.fromhex(
            "ff 92 f4 02 00 00 8b f8 85 ff 0f 84 b0 00 00 00"))
        self.assertEqual(self.native_bytes(0x4EC9E7, 4), bytes.fromhex("88 5c 24 1c"))
        self.assertEqual(self.native_bytes(0x4ECACE, 5), bytes.fromhex("c6 44 24 1c 00"))
        for start in (0x4EC9B8, 0x4ECA99):
            self.assertEqual(self.native_bytes(start, 8), bytes.fromhex("b8 7f ff ff ff 83 c9 ff"))
        for snap, conversion, projection, align in ((0x4ECA00, 0x4ECA09, 0x4ECA22, 0x4ECA41),
                                                    (0x4ECAE2, 0x4ECAEB, 0x4ECB04, 0x4ECB23)):
            self.assertEqual(self.native_bytes(snap, 6), bytes.fromhex("ff 92 14 03 00 00"))
            self.assertEqual(self.native_bytes(conversion, 6), bytes.fromhex("ff 95 e8 00 00 00"))
            self.assertEqual(self.native_bytes(projection, 5),
                             b"\xe8" + struct.pack("<i", 0x455140 - projection - 5))
            self.assertEqual(self.native_bytes(align, 6), bytes.fromhex("ff 97 10 03 00 00"))
        self.assertEqual(self.native_bytes(0x4ECB2D, 6), bytes.fromhex("ff 92 fc 02 00 00"))
        self.assertEqual(self.native_bytes(0x4ECB4A, 16), bytes.fromhex(
            "8b 96 64 33 00 00 8d 8e 58 33 00 00 3b c2 74 39"))
        self.assertEqual(self.native_bytes(0x4ECB93, 10), bytes.fromhex(
            "6a 00 8d 8e 58 1f 00 00 eb 6d"))

    def test_tugging_non_cursor_reset_sets_adjective_then_zyx_and_three_aim_targets(self):
        self.assertEqual(self.native_bytes(0x4ECB9D, 10), bytes.fromhex(
            "8b 86 a0 3c 00 00 85 c0 75 68"))
        self.assertEqual(self.native_bytes(0x4ECBA9, 12), bytes.fromhex(
            "6a 28 6a 0a 8b ce ff 92 90 01 00 00"))
        self.assertEqual(self.native_bytes(0x4ECBB5, 51), bytes.fromhex(
            "8b 3e bb 01 00 00 00 6a 00 53 8b ce ff 97 30 03 00 00 50 8b 06 53 8b ce "
            "ff 90 2c 03 00 00 8b 16 50 53 8b ce ff 92 28 03 00 00 50 8b ce ff 97 10 01 00 00"))
        for start, field in ((0x4ECBE8, 0x1F58), (0x4ECBF5, 0x1DE8), (0x4ECC02, 0x1EA0)):
            self.assertEqual(self.native_bytes(start, 8), b"\x6a\x00\x8d\x8e" + struct.pack("<I", field))
            self.assertEqual(self.native_bytes(start + 8, 5),
                             b"\xe8" + struct.pack("<i", 0x469BE0 - start - 13))

    def test_tugging_closest_pet_uses_strict_distance_comparison_without_local_cutoff(self):
        self.assert_native_export(4005, "?FindClosestPet@ToySprite3D@@UAEPAVPetSprite@@XZ", 0x4ED080)
        self.assertEqual(sha256(self.native_bytes(0x4ED080, 0x13F)).hexdigest(),
                         "bec7ac5639d1373ad08be5d7f33bd7eeaf1a8171ad040688b49e7451b5d226fb")
        self.assertEqual(self.native_bytes(0x4ED0C5, 8), bytes.fromhex("c7 44 24 18 e0 76 5a 00"))
        self.assertEqual(self.native_bytes(0x4ED0E8, 5),
                         b"\xe8" + struct.pack("<i", 0x41B6B0 - 0x4ED0ED))
        self.assertEqual(self.native_bytes(0x4ED134, 9), bytes.fromhex("bf ff ff ff 7f 85 c0 7e 24"))
        self.assertEqual(self.native_bytes(0x4ED14A, 14), bytes.fromhex(
            "ff 92 04 03 00 00 3b c7 7d 04 8b f8 8b de"))

    def test_tugging_snap_universal_ball_is_distinct_from_toy_model_ball(self):
        self.assert_native_export(4898, "?GetSnapToUBall@ToySprite3D@@UAE?AW4UBall@@XZ", 0x4EDBC0)
        self.assertEqual(self.native_bytes(0x4EDBC0, 0x17), bytes.fromhex(
            "8b 01 6a 02 ff 90 8c 01 00 00 83 e8 12 f7 d8 1b c0 24 f0 83 c0 13 c3"))
        slots, _ = vtable_slots(self.native, 0x5B4DA8)
        self.assertEqual([slots[i // 4] for i in (0x2F4, 0x310, 0x314)],
                         [0x4ED080, 0x4ED740, 0x4EDBC0])

    def test_tugs_concrete_variant_inherits_geometry_and_initializes_lnz_before_boolean(self):
        children = [(name, o) for name, item in self.classes.items() for o in item["occurrences"]
                    if any("Sprite_Tugs" in t["directBases"] for t in o["primaryTables"])]
        self.assertEqual([(name, o["module"]) for name, o in children],
                         [("Sprite_Tugs_X1", r"Resource\Toyz\Tug Toy.toy")])
        pe = PeFile(self.root / "Resource" / "Toyz" / "Tug Toy.toy")
        imports = imported_symbols(pe, 0x10000000)
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(self.native)}

        def resolve(target):
            return imported_executable_target(pe, 0x10000000, imports, exports, target)

        parent = vtable_slots(self.native, 0x5B4DA8)[0]
        child = vtable_slots(pe, 0x100024DC)[0]
        self.assertEqual((len(parent), len(child)), (206, 206))
        self.assertEqual([(i * 4, t) for i, t in enumerate(child) if resolve(t) != parent[i]],
                         [(0, 0x10001400), (0x2A8, 0x10001240), (0x2E4, 0x10001110)])
        item, = class_metadata(pe, {"Sprite_Tugs_X1"}, include_secondary=True)["types"]
        host = next(t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430)
        self.assertEqual(list(map(resolve, vtable_slots(pe, int(host["vtables"][0]["address"], 16))[0])),
                         vtable_slots(self.native, 0x5B4D74)[0])
        self.assertEqual(resolve(child[0x318 // 4]), 0x4EC320)
        offset = pe.rva_offset(0x3064, 5)
        self.assertEqual(pe.data[offset:offset + 5], b"Tugs\0")
        offset = pe.rva_offset(0x1110, 0x125)
        body = pe.data[offset:offset + 0x125]
        self.assertEqual(sha256(body).hexdigest(),
                         "1af06e82e1ea1b24da62a11471688bc78439638f858fa02e635e57c6d85e81c0")
        self.assertEqual(body[:35], bytes.fromhex(
            "56 8b f1 6a 00 68 b4 3c 00 00 8b 06 68 64 30 00 10 ff 90 18 03 00 00 "
            "8a 44 24 08 84 c0 0f 84 fe 00 00 00"))
        self.assertEqual(self.native_bytes(0x4EC56B, 3), bytes.fromhex("c2 0c 00"))
        self.assertEqual(body[-6:], bytes.fromhex("5f 5b 5e c2 08 00"))
        for offset, adjective, value in ((0x27, 2, 35), (0x35, 6, 2), (0x43, 7, 9)):
            self.assertEqual(body[offset:offset + 4], bytes([0x6A, value, 0x6A, adjective]))
        self.assertEqual(imports[0x10002024], ("MSVCRT.dll", "rand"))
        self.assertEqual(body[0x4F:0x55], bytes.fromhex("8b 3d 24 20 00 10"))
        for call, assignment, divisor, minimum, adjective in (
                (0x57, 0x66, 11, 55, 8), (0x74, 0x83, 11, 55, 9),
                (0x91, 0xA0, 5, 28, 10), (0xAE, 0xBB, 11, 90, 11),
                (0xCA, 0xD9, 11, 75, 19), (0xE7, 0xF4, 11, 90, 20),
                (0x104, 0x113, 11, 55, 26)):
            self.assertEqual(body[call:call + 13],
                             bytes.fromhex("ff d7 c1 f8 02 99 b9") + struct.pack("<I", divisor) + b"\xf7\xf9")
            push_index = b"\x51" if adjective == 11 else bytes([0x6A, adjective])
            expected = bytes([0x83, 0xC2, minimum, 0x52]) + push_index
            self.assertEqual(body[assignment:assignment + len(expected)], expected)

    def test_tugs_foley_only_event_one_adds_contact_then_fixed_index_without_rng(self):
        pe = PeFile(self.root / "Resource" / "Toyz" / "Tug Toy.toy")
        imports = imported_symbols(pe, 0x10000000)
        self.assertEqual(imports[0x100023C8], ("Petz 5.exe", 5666))
        offset = pe.rva_offset(0x1240, 0x4E)
        self.assertEqual(pe.data[offset:offset + 0x4E], bytes.fromhex(
            "83 ec 14 56 8b f1 8b 4c 24 1c 8b c1 48 74 15 "
            "8b 44 24 20 50 51 8b ce ff 15 c8 23 00 10 5e 83 c4 14 c2 08 00 "
            "8b 16 8b ce ff 92 ac 02 00 00 8b 06 6a 00 6a 00 6a 64 6a 00 "
            "8d 4c 24 14 6a 00 51 8b ce ff 90 a4 02 00 00 5e 83 c4 14 c2 08 00"))

    def test_toy_alignment_shared_slots_exports_and_complete_bodies(self):
        slots = (0x2F8, 0x2FC, 0x304, 0x308, 0x30C, 0x310)
        addresses = [0x4ED1C0, 0x4ED290, 0x4ED570, 0x4ED620, 0x4ED6C0, 0x4ED740]
        for table in (0x5B4DA8, 0x5B0E28):
            primary, _ = vtable_slots(self.native, table)
            self.assertEqual([primary[slot // 4] for slot in slots], addresses)
        for ordinal, name, address, size, digest in (
                (5757, "?PutToyInMouth@ToySprite3D@@UAEXPAVPetSprite@@@Z", 0x4ED1C0, 0xC8,
                 "bc58ecdc6ad425b8f1668d2f1764754ae3c661fb8115123bdd8d9800f0002aef"),
                (5756, "?PutToyInHand@ToySprite3D@@UAEXXZ", 0x4ED290, 0xA8,
                 "c21d0aa070c47f801600dbb6e372878da3d678bc5a1d0a7e25ca06420087e6d9"),
                (4996, "?GetToyDistFromPetMouth@ToySprite3D@@UAEHPAVPetSprite@@@Z", 0x4ED570, 0xAD,
                 "a8b2555e3976b730c452266d63cfa68bb69127467b866986882a9189ec2049bd"),
                (4434, "?GetHandDistFromPetMouth@ToySprite3D@@UAEHPAVPetSprite@@@Z", 0x4ED620, 0x9E,
                 "ddd869563acfc4af1ab213c067b6bf38e934197aa376193a788a98c834e42d39"),
                (4433, "?GetHandDistFromHandBall@ToySprite3D@@UAEHXZ", 0x4ED6C0, 0x7B,
                 "751a2e125a8004ff4523d54dd1e4c2bdb1eff4aea9de962aa3469dc43f045252"),
                (2705, "?AlignToPoints@ToySprite3D@@UAEXPBVBallState@@ABU?$XTPoint@H@@1PBVAlignToyPoints@@@Z",
                 0x4ED740, 0x476, "cb3e8894507aaa9e40ecdabdb6082b952ca0ce3333e5831cfa7ff51ed4bb3f24")):
            with self.subTest(address=hex(address)):
                self.assert_native_export(ordinal, name, address)
                self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_toy_alignment_profile_defaults_and_distinct_override_sentinels(self):
        self.assertEqual(self.native_bytes(0x4ED74E, 12), bytes.fromhex(
            "8b 86 68 3c 00 00 8b 8e 6c 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4ED75A, 12), bytes.fromhex(
            "8b 96 84 3c 00 00 8b ae 78 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4ED76A, 6), bytes.fromhex("8b 86 90 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4ED77C, 6), bytes.fromhex("8b 8e 74 3c 00 00"))
        for address, stack_offset, default in ((0x4ED749, 0x11, 0), (0x4ED784, 0x10, 0),
                                                (0x4ED789, 0x13, 1), (0x4ED78E, 0x12, 0)):
            self.assertEqual(self.native_bytes(address, 5), bytes([0xC6, 0x44, 0x24, stack_offset, default]))
        self.assertEqual(self.native_bytes(0x4ED797, 2), bytes.fromhex("74 65"))
        self.assertEqual(self.native_bytes(0x4ED799, 13), bytes.fromhex(
            "8a 48 01 88 4c 24 11 8a 08 88 4c 24 10"))
        for address, field, stack_offset in ((0x4ED7A6, 4, 0x14), (0x4ED7B1, 8, 0x18)):
            self.assertEqual(self.native_bytes(address, 11),
                             bytes([0x8B, 0x48, field, 0x85, 0xC9, 0x7C, 4, 0x89, 0x4C, 0x24, stack_offset]))
        self.assertEqual(self.native_bytes(0x4ED7BC, 14), bytes.fromhex(
            "8a 48 0c 88 4c 24 13 8a 48 0d 88 4c 24 12"))
        for address, field in ((0x4ED7CA, 0x10), (0x4ED7D7, 0x14), (0x4ED7E6, 0x18)):
            self.assertEqual(self.native_bytes(address, 9),
                             bytes([0x8B, 0x48, field, 0x81, 0xF9]) + struct.pack("<i", -129))
        self.assertEqual(self.native_bytes(0x4ED7F3, 11), bytes.fromhex(
            "8b 40 1c 85 c0 7c 04 89 44 24 24"))

    def test_toy_alignment_equal_points_return_before_controller_or_geometry_mutation(self):
        self.assertEqual(self.native_bytes(0x4ED7FE, 30), bytes.fromhex(
            "8b 7c 24 50 8b 5c 24 54 8b 07 8b 0b 3b c1 75 0e "
            "8b 4f 04 8b 43 04 3b c8 0f 84 90 03 00 00"))
        self.assertEqual(self.native_bytes(0x4EDBAC, 10), bytes.fromhex(
            "5f 5e 5d 5b 83 c4 38 c2 10 00"))
        for address, field in ((0x4ED81C, 0x1E1C), (0x4ED823, 0x1ED4), (0x4ED831, 0x1F8C)):
            self.assertEqual(self.native_bytes(address, 7), b"\xc6\x86" + struct.pack("<I", field) + b"\0")
        for call in (0x4ED838, 0x4ED848, 0x4ED854):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469BE0 - call - 5))
        self.assertEqual(self.native_bytes(0x4ED859, 10), bytes.fromhex("c7 86 c8 31 00 00 00 00 00 00"))

    def test_toy_alignment_angle_uses_dx_over_dy_and_registered_full_turn_constant(self):
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5A7678, 8))[0], 256.0)
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5BC150, 8))[0], 2 * math.pi)
        self.assertEqual(self.native_bytes(0x639E6C, 4), struct.pack("<I", 0x4EB730))
        self.assertEqual(self.native_bytes(0x4EB730, 0x17), bytes.fromhex(
            "a1 50 c1 5b 00 8b 0d 54 c1 5b 00 a3 58 ad 66 00 89 0d 5c ad 66 00 c3"))
        self.assertEqual(self.native_bytes(0x4ED863, 24), bytes.fromhex(
            "8b 43 04 8b 6f 04 8b 0b 8b 1f 2b c5 2b cb 89 44 24 1c 85 c0 89 4c 24 58"))
        self.assertEqual(self.native_bytes(0x4ED881, 22), bytes.fromhex(
            "db 44 24 58 db 44 24 1c d9 f3 dc 0d 78 76 5a 00 dc 35 58 ad 66 00"))
        self.assertEqual(self.native_bytes(0x4ED8A5, 5),
                         b"\xe8" + struct.pack("<i", 0x45B320 - 0x4ED8AA))
        self.assertEqual(self.native_bytes(0x4ED8AD, 6), bytes.fromhex("89 86 00 32 00 00"))

    def test_toy_alignment_runs_two_fit_passes_then_reprojects_both_selected_endpoints(self):
        self.assert_native_export(4169,
                                  "?GetBallPoint@XBallz@@QAE?AU?$XTPoint@H@@PAVBallState@@ABU?$XTRect@HJ@@H@Z",
                                  0x455190)
        self.assert_native_export(4228, "?GetCartesianCoordinates@XBallz@@QAEPBVBallFrameEx@@PAVBallState@@@Z",
                                  0x4564B0)
        self.assertEqual(self.native_bytes(0x4ED8B3, 14), bytes.fromhex(
            "8d 9e b8 31 00 00 c7 44 24 1c 02 00 00 00"))
        self.assertEqual(self.native_bytes(0x4EDA5B, 15), bytes.fromhex(
            "8b 44 24 1c 48 89 44 24 1c 0f 85 57 fe ff ff"))
        for call in (0x4ED8C8, 0x4EDA71):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x4564B0 - call - 5))
        for call in (0x4ED90B, 0x4ED92B, 0x4EDAB4, 0x4EDAD4):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x455190 - call - 5))
        for address, expected in ((0x4ED8ED, "8b 44 24 14"), (0x4ED912, "8b 54 24 18"),
                                   (0x4EDA96, "8b 44 24 14"), (0x4EDABB, "8b 54 24 18")):
            self.assertEqual(self.native_bytes(address, 4), bytes.fromhex(expected))
        self.assertEqual(self.native_bytes(0x455190, 7), bytes.fromhex("8b 44 24 08 56 57 50"))
        self.assertEqual(self.native_bytes(0x455197, 5),
                         b"\xe8" + struct.pack("<i", 0x4564B0 - 0x45519C))
        self.assertEqual(self.native_bytes(0x45519C, 4), bytes.fromhex("8b 4c 24 18"))
        self.assertEqual(self.native_bytes(0x4551D6, 3), bytes.fromhex("c2 10 00"))

    def test_toy_alignment_scale_fit_caps_target_distance_and_gates_each_offset_sign(self):
        self.assertEqual(self.native_bytes(0x4ED930, 27), bytes.fromhex(
            "8a 54 24 10 8b c8 84 d2 8b 01 8b 49 04 75 0c "
            "8a 54 24 11 84 d2 0f 84 10 01 00 00"))
        self.assertEqual(self.native_bytes(0x4EDA0B, 34), bytes.fromhex(
            "3b d0 7e 02 8b d0 33 ed 3b fd 74 44 8b 8e cc 31 00 00 "
            "8b c1 03 86 c8 31 00 00 0f af c2 99 f7 ff 2b c1"))
        self.assertEqual(self.native_bytes(0x4EDA2D, 46), bytes.fromhex(
            "8a 4c 24 10 84 c9 89 86 c8 31 00 00 75 0a 3b c5 7e 06 "
            "89 ae c8 31 00 00 8a 44 24 11 84 c0 75 0e "
            "39 ae c8 31 00 00 7d 06 89 ae c8 31 00 00"))
        self.assertEqual(self.native_bytes(0x456A8F, 26), bytes.fromhex(
            "8b 43 14 8b 4b 08 03 c8 89 4c 24 38 8b 4b 0c 03 c8 "
            "89 4c 24 3c 8b 4b 10 03 c8"))

    def test_toy_alignment_anchor_flags_choose_first_second_midpoint_or_no_translation(self):
        self.assertEqual(self.native_bytes(0x4EDADE, 16), bytes.fromhex(
            "8a 44 24 13 84 c0 8a 44 24 12 75 62 84 c0 75 71"))
        self.assertEqual(self.native_bytes(0x4EDB4C, 32), bytes.fromhex(
            "84 c0 75 44 8b 4c 24 50 8b 01 8b 49 04 2b c7 2b cd eb 0d "
            "8b 7c 24 54 8b 07 2b c1 8b 4f 04 2b ca"))
        self.assertEqual(self.native_bytes(0x4EDB10, 7), bytes.fromhex("99 2b fd 2b c2 03 f9"))
        self.assertEqual(self.native_bytes(0x4EDB23, 11), bytes.fromhex(
            "99 2b c2 8b 54 24 40 d1 f9 d1 f8"))
        self.assertEqual(self.native_bytes(0x4EDB94, 24), bytes.fromhex(
            "8b 06 8d 4c 24 38 51 8b ce ff 50 2c 53 8d 8e 84 30 00 00 e8 04 37 f6 ff"))
        self.assert_native_export(1563, "??4BallState@@QAEAAV0@ABV0@@Z", 0x4512B0)
        self.assert_native_export(6123, "?SetDrawRect@AlpoSprite@@UAEABU?$XTRect@HJ@@ABU2@@Z", 0x4A8040)
        self.assertEqual(vtable_slots(self.native, 0x5B4DA8)[0][0x2C // 4], 0x4A8040)

    def test_toy_alignment_mouth_placement_translates_by_pet_minus_selected_toy_ball(self):
        self.assertEqual(self.native_bytes(0x4ED1C9, 6), bytes.fromhex("8b 86 68 3c 00 00"))
        for call in (0x4ED1EA, 0x4ED225):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x455140 - call - 5))
        self.assertEqual(self.native_bytes(0x4ED1FF, 6), bytes.fromhex("ff 92 14 03 00 00"))
        self.assertEqual(self.native_bytes(0x4ED208, 6), bytes.fromhex("ff 95 e8 00 00 00"))
        self.assertEqual(self.native_bytes(0x4ED233, 8), bytes.fromhex("8b 4c 24 10 8b 54 24 18"))
        self.assertEqual(self.native_bytes(0x4ED242, 6), bytes.fromhex("2b ca 8b 54 24 14"))
        self.assertEqual(self.native_bytes(0x4ED24F, 4), bytes.fromhex("2b 54 24 1c"))
        self.assertEqual(self.native_bytes(0x4ED25A, 6), bytes.fromhex("03 f9 03 d9 03 c2"))
        self.assertEqual(self.native_bytes(0x4ED27B, 3), bytes.fromhex("ff 50 2c"))

    def test_toy_alignment_hand_placement_uses_second_model_ball_and_shell_point(self):
        self.assertEqual(self.native_bytes(0x4ED297, 6), bytes.fromhex("8b 86 6c 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4ED2B8, 5),
                         b"\xe8" + struct.pack("<i", 0x455140 - 0x4ED2BD))
        self.assertEqual(self.native_bytes(0x4ED2DF, 5),
                         b"\xe8" + struct.pack("<i", 0x4783F0 - 0x4ED2E4))
        self.assertEqual(self.native_bytes(0x4ED2E4, 21), bytes.fromhex(
            "8b 88 f8 02 00 00 8b 54 24 08 8b 7c 24 0c 05 f8 02 00 00 2b ca"))
        self.assertEqual(self.native_bytes(0x4ED2FD, 7), bytes.fromhex("8b 40 04 03 d1 2b c7"))
        self.assertEqual(self.native_bytes(0x4ED310, 4), bytes.fromhex("03 f8 03 d1"))
        self.assertEqual(self.native_bytes(0x4ED32F, 3), bytes.fromhex("ff 50 2c"))

    def test_toy_alignment_distance_helpers_use_matching_mouth_and_hand_endpoints(self):
        self.assertEqual(self.native_bytes(0x4ED579, 6), bytes.fromhex("8b 86 68 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4ED6E4, 6), bytes.fromhex("8b 86 6c 3c 00 00"))
        for call in (0x4ED59A, 0x4ED5D5, 0x4ED67E, 0x4ED6FD):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x455140 - call - 5))
        for snap, snap_modrm, convert, convert_modrm in (
                (0x4ED5AF, 0x92, 0x4ED5B8, 0x95), (0x4ED652, 0x90, 0x4ED65F, 0x92)):
            self.assertEqual(self.native_bytes(snap, 6), bytes([0xFF, snap_modrm, 0x14, 3, 0, 0]))
            self.assertEqual(self.native_bytes(convert, 6), bytes([0xFF, convert_modrm, 0xE8, 0, 0, 0]))
        for call in (0x4ED629, 0x4ED6C9):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x4783F0 - call - 5))
        for address, expected in ((0x4ED62E, "8b 98 f8 02 00 00"), (0x4ED63A, "8b a8 fc 02 00 00"),
                                   (0x4ED6CE, "8b b8 f8 02 00 00"), (0x4ED6DE, "8b 98 fc 02 00 00")):
            self.assertEqual(self.native_bytes(address, 6), bytes.fromhex(expected))

    def test_toy_alignment_fit_rounds_integer_squared_distances_but_query_helpers_truncate_float_squares(self):
        self.assertEqual(self.native_bytes(0x4ED94B, 26), bytes.fromhex(
            "2b f8 2b e9 8b d5 8b c7 0f af d5 0f af c7 03 d0 89 54 24 58 db 44 24 58 d9 fa"))
        self.assertEqual(self.native_bytes(0x4ED965, 6), bytes.fromhex("dc 15 78 95 5a 00"))
        self.assertEqual(self.native_bytes(0x4ED985, 6), bytes.fromhex("dc 1d 70 95 5a 00"))
        self.assertEqual(self.native_bytes(0x4ED994, 3), bytes.fromhex("47 eb 36"))
        self.assertEqual(self.native_bytes(0x4ED9FD, 5),
                         b"\xe8" + struct.pack("<i", 0x45B320 - 0x4EDA02))
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5A9570, 8))[0], .5)
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5A9578, 8))[0], 0.0)
        for start, call in ((0x4ED5FE, 0x4ED60E), (0x4ED69F, 0x4ED6AF), (0x4ED71E, 0x4ED72E)):
            self.assertEqual(self.native_bytes(start, 16), bytes.fromhex(
                "d9 c0 d8 c9 d9 c2 d8 cb de c1 d9 fa dd da dd d8"))
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x594300 - call - 5))
        self.assertEqual(self.native_bytes(0x594300, 6), bytes.fromhex("ff 25 b0 73 5a 00"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73B0], ("MSVCRT.dll", "_ftol"))

    def test_pet_alignment_entries_modes_and_complete_native_bodies(self):
        slots, _ = vtable_slots(self.native, 0x5B4DA8)
        self.assertEqual([slots[i // 4] for i in (0x2F0, 0x300)], [0x4ECC30, 0x4ED340])
        self.assert_native_export(2704, "?AlignToPet@ToySprite3D@@UAEXPAVPetSprite@@_N11@Z", 0x4ECC30)
        self.assert_native_export(2702, "?AlignHeldToyToPet@ToySprite3D@@UAEXPAVPetSprite@@@Z", 0x4ED340)
        self.assertEqual(sha256(self.native_bytes(0x4ECC30, 0x444)).hexdigest(),
                         "8c9d689fd61e795ebb3af8df27cf358856c33bccabcf807b98804ff94ca65dbd")
        self.assertEqual(sha256(self.native_bytes(0x4ED340, 0x225)).hexdigest(),
                         "4da8d49138a884f7dd3750c186f440670b897c79cd77a4e3e407125461fe3b1d")
        self.assertEqual(self.native_bytes(0x4ECC39, 15), bytes.fromhex(
            "8b 87 a4 3c 00 00 83 f8 02 0f 85 c1 00 00 00"))
        self.assertEqual(self.native_bytes(0x4ECD09, 9), bytes.fromhex("83 f8 03 0f 85 5a 02 00 00"))

    def test_pet_alignment_mode_two_projects_two_pet_balls_and_disables_all_four_flags(self):
        for push, value, convert in ((0x4ECC74, 21, 0x4ECC92), (0x4ECCB6, 20, 0x4ECCBA)):
            self.assertEqual(self.native_bytes(push, 2), bytes([0x6A, value]))
            self.assertEqual(self.native_bytes(convert, 2)[0], 0xFF)
            self.assertEqual(self.native_bytes(convert + 2, 4), struct.pack("<I", 0xE8))
        for call in (0x4ECCA9, 0x4ECCD1):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x455140 - call - 5))
        self.assertEqual(self.native_bytes(0x4ECC4C, 8), bytes.fromhex("b8 7f ff ff ff 83 c9 ff"))
        self.assertEqual(self.native_bytes(0x4ECCD8, 18), bytes.fromhex(
            "8d 44 24 2c 50 8d 4c 24 1c 8d 44 24 14 51 50 53 8b cf"))
        self.assertEqual(self.native_bytes(0x4ECCEA, 26), bytes.fromhex(
            "c6 44 24 3d 00 c6 44 24 3c 00 c6 44 24 48 00 c6 44 24 49 00 ff 92 10 03 00 00"))

    def test_pet_alignment_mode_three_sets_two_aim_defaults_and_uses_snap_minus_ball_twenty(self):
        self.assertEqual(self.native_bytes(0x4ECD12, 8), bytes.fromhex("6a 0c 8d 8f 58 1f 00 00"))
        self.assertEqual(self.native_bytes(0x4ECD1F, 8), bytes.fromhex("6a 40 8d 8f a0 1e 00 00"))
        for call in (0x4ECD1A, 0x4ECD27):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469BE0 - call - 5))
        self.assertEqual(self.native_bytes(0x4ECD30, 2), bytes.fromhex("6a 14"))
        self.assertEqual(self.native_bytes(0x4ECD6E, 6), bytes.fromhex("ff 90 14 03 00 00"))
        for call in (0x4ECD59, 0x4ECD90):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x455140 - call - 5))
        self.assertEqual(self.native_bytes(0x4ECD95, 18), bytes.fromhex(
            "8b 6c 24 14 8b 4c 24 1c 8b 5c 24 18 8b 54 24 10 2b e9"))
        self.assertEqual(self.native_bytes(0x4ECDB2, 2), bytes.fromhex("2b da"))
        self.assertEqual(self.native_bytes(0x4ECF5C, 11), bytes.fromhex(
            "8b 07 56 8b cf ff 90 f8 02 00 00"))

    def test_pet_alignment_general_mode_preserves_boolean_roles_and_mode_indexed_aims(self):
        self.assertEqual(self.native_bytes(0x4ECF6C, 22), bytes.fromhex(
            "8a 44 24 58 8b 74 24 50 84 c0 74 08 8b 8e 10 32 00 00 eb 02 33 c9"))
        self.assertEqual(self.native_bytes(0x4ECF9B, 9), bytes.fromhex("74 07 bd 9a 02 00 00 eb 25"))
        for address, field in ((0x4ECF82, 0x31FC), (0x4ECFB6, 0x31F8), (0x4ECFDB, 0x3200)):
            self.assertEqual(self.native_bytes(address, 9), b"\x8b\x86" + struct.pack("<I", field) + b"\x03\xc8\x51")
        for address, field in ((0x4ECF78, 0x3210), (0x4ECFAC, 0x320C), (0x4ECFD1, 0x3214)):
            self.assertEqual(self.native_bytes(address, 6), b"\x8b\x8e" + struct.pack("<I", field))
        for call in (0x4ECF8B, 0x4ECFBF, 0x4ECFE4):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x490760 - call - 5))
        self.assertEqual(self.native_bytes(0x4ECFE9, 21), bytes.fromhex(
            "8b 4c 24 58 8b 17 83 c4 04 51 50 55 53 8b cf ff 92 10 01 00 00"))
        for address, instruction, field in ((0x4ED00A, "8b 84 97", 0x3C88),
                                             (0x4ED01D, "8b 94 8f", 0x3C94),
                                             (0x4ED036, "8b 8c 87", 0x3C7C)):
            self.assertEqual(self.native_bytes(address, 7), bytes.fromhex(instruction) + struct.pack("<I", field))
        for call in (0x4ED012, 0x4ED02B, 0x4ED044):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469BE0 - call - 5))

    def test_pet_alignment_all_modes_mark_pet_dirty_with_toy_rect_then_region(self):
        pet, _ = vtable_slots(self.native, 0x5B7E28)
        self.assertEqual([pet[i // 4] for i in (0x44, 0x48)], [0x420840, 0x4207B0])
        self.assert_native_export(6106, "?SetDirty@AlpoSprite@@UAEABU?$XTRect@HJ@@ABU2@_N@Z", 0x4207B0)
        self.assert_native_export(6107, "?SetDirty@AlpoSprite@@UAEABVXRegion@@ABV2@_N@Z", 0x420840)
        self.assertEqual(self.native_bytes(0x4ED049, 33), bytes.fromhex(
            "8b 17 8b 1e 6a 00 8b cf ff 52 28 50 8b ce ff 53 48 "
            "8b 06 81 c7 60 01 00 00 6a 00 57 8b ce ff 50 44"))
        for call in (0x4ECD04, 0x4ECF67):
            self.assertEqual(self.native_bytes(call, 5), b"\xe9" + struct.pack("<i", 0x4ED049 - call - 5))

    def test_pet_alignment_held_vector_uses_cursor_and_signed_cosine_division(self):
        self.assertEqual(self.native_bytes(0x4ED357, 6), bytes.fromhex("ff 90 14 03 00 00"))
        self.assertEqual(self.native_bytes(0x4ED360, 6), bytes.fromhex("ff 95 e8 00 00 00"))
        self.assertEqual(self.native_bytes(0x4ED37D, 5),
                         b"\xe8" + struct.pack("<i", 0x455140 - 0x4ED382))
        self.assertEqual(self.native_bytes(0x4ED387, 16), bytes.fromhex(
            "8b 7c 24 10 8b 90 f8 02 00 00 2b fa 89 7c 24 18"))
        self.assertEqual(self.native_bytes(0x4ED39C, 12), bytes.fromhex(
            "8b b0 fc 02 00 00 8b 4c 24 14 2b f1"))
        self.assertEqual(self.native_bytes(0x4ED3A8, 11), bytes.fromhex(
            "8b 8b f8 31 00 00 b8 67 66 66 66"))
        self.assertEqual(self.native_bytes(0x4ED3B7, 18), bytes.fromhex(
            "8b 0c 8d 74 94 66 00 f7 e9 d1 fa 8b c2 c1 e8 1f 03 d0"))
        self.assertEqual(self.native_bytes(0x4ED3CF, 8), bytes.fromhex("0f af d6 0f af cd 03 ca"))
        self.assertEqual(self.native_bytes(0x4ED3E3, 7), bytes.fromhex("d9 fa e8 16 6f 0a 00"))
        self.assertEqual(self.native_bytes(0x4ED3EA, 28), bytes.fromhex(
            "85 c0 89 44 24 28 75 08 85 ff 0f 84 57 01 00 00 "
            "85 ed 75 08 85 f6 0f 84 4b 01 00 00"))

    def test_pet_alignment_angle_pairs_round_then_update_pitch_roll_before_placement(self):
        for address, first, second in ((0x4ED412, 0x28, 0x18), (0x4ED4AA, 0x20, 0x1C),
                                        (0x4ECE19, 0x58, 0x20), (0x4ECEB5, 0x28, 0x24)):
            self.assertEqual(self.native_bytes(address, 22), bytes.fromhex(
                f"db 44 24 {first:02x} db 44 24 {second:02x} d9 f3 "
                "dc 0d 78 76 5a 00 dc 35 58 ad 66 00"))
        for address in (0x4ED448, 0x4ED480, 0x4ED4E0, 0x4ED518,
                         0x4ECE4F, 0x4ECE87, 0x4ECEEB, 0x4ECF23):
            self.assertEqual(self.native_bytes(address, 6), bytes.fromhex("dc 1d 70 95 5a 00"))
        self.assertEqual(self.native_bytes(0x4ED536, 10), bytes.fromhex(
            "83 c7 c0 8d 8b 98 02 00 00 57"))
        self.assertEqual(self.native_bytes(0x4ECF41, 10), bytes.fromhex(
            "83 c3 c0 8d 8f 98 02 00 00 53"))
        for call in (0x4ED540, 0x4ED54C, 0x4ECF4B, 0x4ECF57):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469BE0 - call - 5))
        self.assertEqual(self.native_bytes(0x4ED551, 10), bytes.fromhex(
            "8b 03 8b cb ff 90 fc 02 00 00"))

    def test_pet_alignment_cosine_table_is_centered_signed_and_scaled_by_256(self):
        self.assert_native_export(5192, "?InitMath@@YAXXZ", 0x490590)
        self.assertEqual(sha256(self.native_bytes(0x490590, 0x170)).hexdigest(),
                         "af5cc69bd92e741143c373979e095e273921feb571f5c9d559f2474f41c61aae")
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5AB4D8, 8))[0], math.pi)
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5AB4F0, 8))[0], 1 / 128)
        self.assertEqual(self.native_bytes(0x490E10, 0x17), bytes.fromhex(
            "a1 d8 b4 5a 00 8b 0d dc b4 5a 00 a3 88 96 66 00 89 0d 8c 96 66 00 c3"))
        self.assertEqual(self.native_bytes(0x4905BD, 33), bytes.fromhex(
            "8d 56 80 89 54 24 04 db 44 24 04 dc 0d 88 96 66 00 "
            "dc 0d f0 b4 5a 00 d9 c0 d9 ff dc 0d 78 76 5a 00"))
        self.assertEqual(self.native_bytes(0x490654, 7), bytes.fromhex("89 04 b5 74 92 66 00"))
        self.assertEqual(self.native_bytes(0x4906DC, 13), bytes.fromhex(
            "46 81 fe 00 01 00 00 0f 8e d4 fe ff ff"))
        self.assertEqual(self.native_bytes(0x4906E9, 10), bytes.fromhex(
            "c7 05 90 96 66 00 74 94 66 00"))

    def test_pet_alignment_rotation_setter_skips_666_and_keeps_inclusive_signed_endpoints(self):
        self.assert_native_export(6314, "?SetXYZRotation@ScriptSprite@@UAEXHHH_N@Z", 0x47F530)
        self.assertEqual(sha256(self.native_bytes(0x47F530, 0xCC)).hexdigest(),
                         "6b6343f030d763276edb6b304bded6568b4868587ad13ed348aca89d29bb1880")
        self.assertEqual(self.native_bytes(0x47F530, 15), bytes.fromhex(
            "8a 44 24 10 56 84 c0 8b 44 24 08 8b f1 74 54"))
        for lower, upper in ((0x47F53F, 0x47F544), (0x47F55B, 0x47F560), (0x47F577, 0x47F57C),
                              (0x47F593, 0x47F598), (0x47F5B6, 0x47F5BB), (0x47F5D9, 0x47F5DE)):
            self.assertEqual(self.native_bytes(lower, 4), bytes.fromhex("83 f8 80 7c"))
            self.assertEqual(self.native_bytes(upper, 6), bytes.fromhex("3d 80 00 00 00 7f"))
        for call in (0x47F552, 0x47F56E, 0x47F58A):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469B20 - call - 5))
        for call in (0x47F5AD, 0x47F5D0, 0x47F5F3):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469BE0 - call - 5))
        for address, field in ((0x47F5A6, 0x384), (0x47F5C9, 0x214), (0x47F5EC, 0x2CC)):
            self.assertEqual(self.native_bytes(address, 7), b"\xc6\x86" + struct.pack("<I", field) + b"\0")

    def test_tug_lifecycle_user_entry_sets_raw_pet_mode_three_and_hides_model_ball_thirteen(self):
        self.assert_native_export(3861, "?Execute@StateUserTugToyTugging@@UAEXAAVCharacterSprite@@_N1@Z",
                                  0x57C950)
        self.assertEqual(self.native_bytes(0x57C971, 15), bytes.fromhex(
            "8a 44 24 44 83 c4 14 84 c0 0f 84 ff 00 00 00"))
        self.assertEqual(self.native_bytes(0x57C9AC, 22), bytes.fromhex(
            "89 b2 a0 3c 00 00 8b 86 9c 4a 00 00 c7 80 a4 3c 00 00 03 00 00 00"))
        self.assertEqual(self.native_bytes(0x57C9A6, 4), bytes.fromhex("6a 0d 6a 03"))
        self.assertEqual(self.native_bytes(0x57C9D0, 14), bytes.fromhex(
            "50 6a 00 6a ff 53 8b ce ff 97 fc 00 00 00"))
        self.assertEqual(self.native_bytes(0x57C9E4, 4), bytes.fromhex("6a 00 6a 0d"))
        self.assertEqual(self.native_bytes(0x57C9EE, 5),
                         b"\xe8" + struct.pack("<i", 0x456FF0 - 0x57C9F3))
        self.assertEqual(self.native_bytes(0x57CA7F, 18), bytes.fromhex(
            "8a 44 24 34 84 c0 74 14 8b 16 8b ce ff 92 28 06 00 00"))
        pet = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual((pet[0xFC // 4], pet[0x628 // 4]), (0x47F200, 0x57D240))
        self.assert_native_export(6095,
                                  "?SetControlSprite@ScriptSprite@@UAEPAV1@PAV1@W4EShiftMode@@W4EStackMode@@HH@Z",
                                  0x47F200)

    def test_tug_lifecycle_cleanup_clears_pointer_selects_mode_and_restores_visibility(self):
        self.assert_native_export(3546, "?EndUserTugToyTugging@PetSprite@@UAEXXZ", 0x57D240)
        self.assertEqual(sha256(self.native_bytes(0x57D240, 0xD6)).hexdigest(),
                         "ae7d5b63bb53d65aa68c11a89aab488dd7ca28a3be46578c4faf98109f8d2506")
        self.assertEqual(self.native_bytes(0x57D244, 25), bytes.fromhex(
            "8a 86 88 4b 00 00 84 c0 75 0f 8b 06 68 9a 02 00 00 6a ff ff 90 a0 03 00 00"))
        self.assertEqual(self.native_bytes(0x57D2A5, 20), bytes.fromhex(
            "8b 86 9c 4a 00 00 85 c0 74 43 c7 80 a0 3c 00 00 00 00 00 00"))
        self.assertEqual(self.native_bytes(0x57D2BF, 30), bytes.fromhex(
            "39 86 0c 33 00 00 75 0c c7 80 a4 3c 00 00 01 00 00 00 eb 0a "
            "c7 80 a4 3c 00 00 00 00 00 00"))
        self.assertEqual(self.native_bytes(0x57D2E3, 4), bytes.fromhex("6a 01 6a 0d"))
        self.assertEqual(self.native_bytes(0x57D2ED, 5),
                         b"\xe8" + struct.pack("<i", 0x456FF0 - 0x57D2F2))
        self.assert_native_export(6333, "?ShowOrHideBall@XBallz@@QAEXH_N@Z", 0x456FF0)
        self.assertEqual(self.native_bytes(0x456FF0, 0x20), bytes.fromhex(
            "8b 49 0c 8a 44 24 08 84 c0 8b 91 84 01 00 00 8b 4c 24 04 "
            "0f 94 c0 88 84 0a cc 35 00 00 c2 08 00"))
        for call in (0x57D2F8, 0x57D303, 0x57D30E):
            self.assertEqual(self.native_bytes(call, 5), b"\xe8" + struct.pack("<i", 0x469B80 - call - 5))

    def test_tug_lifecycle_constructor_default_and_distinct_drop_area_resets(self):
        self.assertEqual(self.native_bytes(0x4EBF6E, 2), bytes.fromhex("33 db"))
        self.assertEqual(self.native_bytes(0x4EC085, 16), bytes.fromhex(
            "89 9e a0 3c 00 00 c7 86 a4 3c 00 00 01 00 00 00"))
        self.assertEqual(self.native_bytes(0x4EC7BB, 2), bytes.fromhex("33 db"))
        self.assertEqual(self.native_bytes(0x4EC81C, 15), bytes.fromhex(
            "8b 8e 64 33 00 00 8d 86 58 33 00 00 3b cb 74"))
        self.assertEqual(self.native_bytes(0x4EC848, 13), bytes.fromhex(
            "89 58 0c 8b 06 8b ce 89 9e a0 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4AF553, 7), bytes.fromhex("ff 52 20 84 c0 74 23"))
        self.assertEqual(self.native_bytes(0x4AF55E, 2), bytes.fromhex("6a 05"))
        self.assertEqual(self.native_bytes(0x4AF565, 12), bytes.fromhex(
            "ff 92 8c 01 00 00 83 f8 64 75 0d 8b"))
        self.assertEqual(self.native_bytes(0x4AF577, 6), bytes.fromhex("89 98 a0 3c 00 00"))

    def test_user_tug_update_complete_body_includes_post_return_action_selection(self):
        self.assertEqual(vtable_slots(self.native, 0x5BF7C4)[0][1], 0x57C950)
        self.assertEqual(sha256(self.native_bytes(0x57C950, 0x619)).hexdigest(),
                         "fd793adac3cb66aa0bd0b86f85fee2eb6a2de9170cc8abdc18f93b84c02c3cef")
        self.assertEqual(self.native_bytes(0x57CEC9, 6), bytes.fromhex("c2 0c 00 83 ff 14"))
        self.assertEqual(self.native_bytes(0x57CF64, 5),
                         b"\xe9" + struct.pack("<i", 0x57CE78 - 0x57CF69))
        self.assert_native_export(6533, "?UserTugSprite1@PetSprite@@UAEXPAVAlpoSprite@@@Z", 0x4F5870)
        self.assertEqual(self.native_bytes(0x4F5878, 16), bytes.fromhex(
            "8b 96 1c 4b 00 00 8d 8e 10 4b 00 00 3b c2 74 39"))
        self.assertEqual(self.native_bytes(0x4F58C1, 14), bytes.fromhex(
            "8b 16 6a 05 6a 00 8b ce ff 92 84 00 00 00"))
        self.assertEqual(self.native_bytes(0x4F58CF, 9), bytes.fromhex("6a 3d 8b ce e8 18 da fd ff"))
        self.assert_native_export(5591, "?NewState@PetSprite@@QAEXW4PetState@@@Z", 0x4D32F0)

    def test_user_tug_update_samples_toy_hand_pet_universal_three_and_cursor_hold_point(self):
        self.assertEqual(self.native_bytes(0x57CA9B, 22), bytes.fromhex(
            "8b be 9c 4a 00 00 8b cf 8b 87 6c 3c 00 00 8b 17 8b af 80 30 00 00"))
        self.assertEqual(self.native_bytes(0x57CAC4, 5),
                         b"\xe8" + struct.pack("<i", 0x455140 - 0x57CAC9))
        self.assertEqual(self.native_bytes(0x57CACB, 10), bytes.fromhex(
            "6a 03 8b ce ff 97 e8 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CADD, 6), bytes.fromhex("ff 97 f8 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CAE3, 5),
                         b"\xe8" + struct.pack("<i", 0x4BA5A0 - 0x57CAE8))
        self.assertEqual(self.native_bytes(0x57CAEA, 10), bytes.fromhex(
            "8d 4c 24 18 51 8b c8 ff 52 34"))
        self.assert_native_export(4168, "?GetBallPoint@ScriptSprite@@UAE?AU?$XTPoint@H@@H@Z", 0x47F0C0)
        pet = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual((pet[0xE8 // 4], pet[0xF8 // 4]), (0x57D6D0, 0x47F0C0))

    def test_user_tug_update_subtracts_rounded_distances_then_snapshots_z_offset(self):
        self.assertEqual(self.native_bytes(0x57CAF4, 44), bytes.fromhex(
            "8b 5c 24 14 8b 54 24 1c 8b 6c 24 10 8b 7c 24 18 "
            "8b cb 8b c5 2b ca 2b c7 8b d1 0f af d1 8b c8 0f af c8 03 d1 "
            "89 54 24 30 db 44 24 30"))
        self.assertEqual(self.native_bytes(0x57CB8A, 34), bytes.fromhex(
            "8b 44 24 20 8b 54 24 24 2b e8 2b da 8b d3 8b c5 "
            "0f af d3 0f af c5 03 d0 89 54 24 30 db 44 24 30 d9 fa"))
        for address in (0x57CB42, 0x57CB74, 0x57CBCC, 0x57CC04):
            self.assertEqual(self.native_bytes(address, 6), bytes.fromhex("dc 1d 70 95 5a 00"))
        self.assertEqual(self.native_bytes(0x57CC20, 30), bytes.fromhex(
            "8b 8e 9c 4a 00 00 2b f8 8a 86 6c 4b 00 00 89 7c 24 34 "
            "8b a9 c8 31 00 00 84 c0 89 6c 24 30"))
        self.assertEqual(self.native_bytes(0x57CC3E, 6), bytes.fromhex("0f 85 cb 01 00 00"))

    def test_user_tug_update_rng_draws_precede_cursor_check_and_layer_gate_is_after_chance(self):
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))
        self.assertEqual(self.native_bytes(0x57CC44, 6), bytes.fromhex("8b 1d a8 73 5a 00"))
        for call, cutoff, jump in ((0x57CC4A, 5, 0x7D), (0x57CC7F, 10, 0x7D),
                                    (0x57CD0C, 50, 0x7C), (0x57CD8F, 50, 0x7C)):
            self.assertEqual(self.native_bytes(call, 17), bytes.fromhex(
                f"ff d3 c1 f8 02 99 b9 64 00 00 00 f7 f9 83 fa {cutoff:02x} {jump:02x}"))
        self.assertEqual(self.native_bytes(0x57CC5E, 14), bytes.fromhex(
            "6a 02 8b ce ff 92 94 00 00 00 85 c0 75 13"))
        self.assertEqual(self.native_bytes(0x57CC6E, 17), bytes.fromhex(
            "6a 02 6a 01 68 d3 02 00 00 8b ce ff 90 d0 08 00 00"))
        self.assertEqual(self.native_bytes(0x57CC93, 10), bytes.fromhex(
            "6a 26 8b ce ff 92 20 08 00 00"))
        self.assertEqual(self.native_bytes(0x57D66D, 5), bytes.fromhex("83 f8 01 75 1d"))
        self.assert_native_export(5730, "?PushDogLayeredAction@PetSprite@@UAEXHHH@Z", 0x57D660)
        self.assert_native_export(4597, "?GetLayeredFramesRemaining@ScriptSprite@@UBEHH@Z", 0x480550)
        self.assert_native_export(5485, "?MapAndPlayPetSound@PetSprite@@UAEXW4PetSoundType@@@Z", 0x56E230)

    def test_user_tug_update_cursor_predicate_accepts_cursor_itself_and_rejects_null(self):
        self.assert_native_export(5334, "?IsSpriteBeingHeldByCursor1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
                                  0x4B5710)
        self.assertEqual(self.native_bytes(0x4B5710, 0x38), bytes.fromhex(
            "56 8b 74 24 08 85 f6 74 29 8b 06 57 8b ce ff 90 1c 02 00 00 "
            "8b f8 e8 75 4e 00 00 3b f8 5f 74 09 e8 6b 4e 00 00 3b f0 75 09 "
            "b8 01 00 00 00 5e c2 04 00 33 c0 5e c2 04 00"))
        self.assertEqual(self.native_bytes(0x57CCA8, 14), bytes.fromhex(
            "ff 92 30 03 00 00 84 c0 0f 85 b7 00 00 00"))

    def test_user_tug_update_cursor_loss_attaches_before_finish_choice_and_preserves_samples(self):
        self.assert_native_export(2750,
                                  "?AttachSprite@CharacterSprite@@UAEXPAVAlpoSprite@@HW4E3DToyAttach@@H0_NW4EStackMode@@@Z",
                                  0x4B6C90)
        self.assertEqual(self.native_bytes(0x57CCC4, 29), bytes.fromhex(
            "6a 00 6a 01 50 6a ff 6a 01 6a 03 8b ce ff 95 e8 00 00 00 "
            "50 57 8b ce ff 95 94 03 00 00"))
        self.assertEqual(self.native_bytes(0x57CCE1, 23), bytes.fromhex(
            "c6 86 88 4b 00 00 01 8b 86 9c 4a 00 00 c7 80 a4 3c 00 00 01 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CCFE, 14), bytes.fromhex(
            "3d ce 00 00 00 74 32 3d cd 00 00 00 75 12"))
        self.assertEqual(self.native_bytes(0x57CD3F, 13), bytes.fromhex(
            "c6 86 6c 4b 00 00 01 ff 90 84 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CD50, 6), bytes.fromhex("ff 92 bc 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CD58, 13), bytes.fromhex(
            "68 d5 00 00 00 8b ce ff 90 b8 08 00 00"))
        self.assertEqual(self.native_bytes(0x57CD65, 13), bytes.fromhex(
            "8b 6c 24 30 8b 7c 24 34 83 ff 32 7f 09"))

    def test_user_tug_update_break_thresholds_are_strict_and_finish_choice_uses_existing_action(self):
        self.assertEqual(self.native_bytes(0x57CD6D, 14), bytes.fromhex(
            "83 ff 32 7f 09 83 fd 1e 0f 8e 94 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CD81, 14), bytes.fromhex(
            "3d d3 00 00 00 74 4f 3d cb 00 00 00 75 12"))
        self.assertEqual(self.native_bytes(0x57CD9C, 5), bytes.fromhex("83 fa 32 7c 36"))
        self.assertEqual(self.native_bytes(0x57CDD9, 19), bytes.fromhex(
            "6a 05 6a 02 8b ce c6 86 6c 4b 00 00 01 ff 90 84 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CDF0, 6), bytes.fromhex("ff 92 bc 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CDF8, 23), bytes.fromhex(
            "68 d1 00 00 00 8b ce ff 90 b8 08 00 00 8b 16 8b ce ff 92 28 06 00 00"))

    def test_user_tug_update_immediate_exits_report_plan_status_not_direct_new_state(self):
        self.assertEqual(vtable_slots(self.native, 0x5BF1EC)[0][0x5C // 4], 0x51BB30)
        self.assert_native_export(6220, "?SetPlanStepStatus@GoalManager@@UAEXW4PlanStatus@@@Z", 0x51BB30)
        self.assertEqual(self.native_bytes(0x51BB30, 0x12), bytes.fromhex(
            "8b 41 14 8b 54 24 04 89 50 74 8b 01 ff 50 14 c2 04 00"))
        self.assertEqual(self.native_bytes(0x57CD1E, 15), bytes.fromhex(
            "8b b6 50 3d 00 00 6a 03 8b ce 8b 16 ff 52 5c"))
        self.assertEqual(self.native_bytes(0x57CDA3, 29), bytes.fromhex(
            "6a 00 8b ce ff 92 b4 00 00 00 8b 06 6a 00 6a 01 "
            "68 09 02 00 00 8b ce ff 90 c8 08 00 00"))
        self.assertEqual(self.native_bytes(0x57CDC0, 13), bytes.fromhex(
            "8b 8e 50 3d 00 00 6a 03 8b 11 ff 52 5c"))
        self.assertEqual(self.native_bytes(0x57CE3B, 15), bytes.fromhex(
            "8b b6 50 3d 00 00 6a 03 8b ce 8b 16 ff 52 5c"))

    def test_user_tug_update_script_gate_checks_boolean_before_output_and_finish_latch(self):
        self.assertEqual(self.native_bytes(0x57CE0F, 34), bytes.fromhex(
            "8b 06 8d 4c 24 2c 51 8b ce ff 90 a0 04 00 00 84 c0 "
            "0f 85 9c 00 00 00 f6 44 24 2c 01 0f 84 91 00 00 00"))
        self.assertEqual(self.native_bytes(0x57CE31, 10), bytes.fromhex(
            "8a 86 6c 4b 00 00 84 c0 74 19"))
        self.assert_native_export(5681, "?PopScript@PetSprite@@UAE_NPAH@Z", 0x4D35D0)
        self.assertEqual(self.native_bytes(0x4D35D8, 22), bytes.fromhex(
            "8b 8e 18 3e 00 00 8b 90 68 03 00 00 3b ca 75 06 b0 01 5e c2 04 00"))
        self.assertEqual(self.native_bytes(0x57CEB3, 15), bytes.fromhex(
            "8b 16 8d 44 24 2c 50 8b ce ff 92 a0 04 00 00"))

    def test_user_tug_update_completed_action_rules_keep_negative_and_low_pull_boundaries(self):
        self.assertEqual(self.native_bytes(0x57CE54, 36), bytes.fromhex(
            "85 ff 7d 74 85 ed 75 70 8b 96 30 4b 00 00 33 c0 "
            "81 fa cd 00 00 00 0f 94 c0 05 cd 00 00 00 89 86 30 4b 00 00"))
        self.assertEqual(self.native_bytes(0x57CECC, 9), bytes.fromhex("83 ff 14 7f 33 85 ed 7f 2f"))
        self.assertEqual(self.native_bytes(0x57CEDB, 41), bytes.fromhex(
            "3d ce 00 00 00 75 0c c7 86 30 4b 00 00 cd 00 00 00 eb 8a "
            "3d d3 00 00 00 75 83 c7 86 30 4b 00 00 cb 00 00 00 e9 74 ff ff ff"))
        self.assertEqual(self.native_bytes(0x57CF04, 19), bytes.fromhex(
            "8b 8e 30 4b 00 00 b8 cb 00 00 00 3b c8 0f 85 5b ff ff ff"))

    def test_user_tug_update_pull_action_enqueues_signed_cursor_stream_before_action_then_zero_stream(self):
        self.assert_native_export(6045, "?SetAimRate@Fudger@@QAEXJ@Z", 0x469C90)
        self.assertEqual(self.native_bytes(0x57CF17, 23), bytes.fromhex(
            "6a 64 8d 8e e0 01 00 00 c7 86 30 4b 00 00 d3 00 00 00 e8 62 cd ee ff"))
        self.assertEqual(self.native_bytes(0x57CF33, 7), bytes.fromhex("66 8b 80 94 36 00 00"))
        self.assertEqual(self.native_bytes(0x57CF42, 34), bytes.fromhex(
            "68 63 00 00 40 6a 03 52 8b 96 04 3e 00 00 0f bf c0 52 50 "
            "68 61 00 00 40 56 ff 91 90 00 00 00 83 c4 1c"))
        self.assertEqual(self.native_bytes(0x57CE78, 17), bytes.fromhex(
            "8b 86 30 4b 00 00 8b 16 50 8b ce ff 92 b8 08 00 00"))
        self.assertEqual(self.native_bytes(0x57CE89, 12), bytes.fromhex(
            "81 be 30 4b 00 00 d3 00 00 00 75 1e"))
        self.assertEqual(self.native_bytes(0x57CE97, 28), bytes.fromhex(
            "68 63 00 00 40 6a 00 6a 00 6a 00 6a 00 68 61 00 00 40 56 "
            "ff 91 90 00 00 00 83 c4 1c"))

    def test_user_tug_update_unified_actions_keep_species_maps_and_missing_action_fallback(self):
        self.assert_native_export(5489, "?MapFromUAction@PetSprite@@UAEHW4UAction@@@Z", 0x57D460)
        for action, cat, dog in ((0xCB, -1, 399), (0xCD, -1, 403), (0xCE, -1, 401),
                                 (0xD1, -1, 495), (0xD3, -1, 742), (0xD5, -1, 537),
                                 (0x209, 859, 358)):
            for base, expected in ((0x6527FC, cat), (0x65335C, dog)):
                self.assertEqual(struct.unpack("<i", self.native_bytes(base + action * 4, 4))[0], expected)
        self.assertEqual(self.native_bytes(0x57D492, 36), bytes.fromhex(
            "8b 11 6a 01 ff 92 8c 01 00 00 85 c0 75 0b "
            "8b 04 b5 fc 27 65 00 5e c2 04 00 8b 04 b5 5c 33 65 00 5e c2 04 00"))
        self.assertEqual(self.native_bytes(0x57D411, 5), bytes.fromhex("83 f8 ff 75 31"))
        self.assertEqual(self.native_bytes(0x57D43C, 11), bytes.fromhex(
            "f7 d8 1b c0 24 c7 05 4a 01 00 00"))
        self.assertEqual(self.native_bytes(0x57D447, 15), bytes.fromhex(
            "8b 16 6a 00 6a ff 50 8b ce ff 92 ac 00 00 00"))

    def test_user_tug_target_command_descriptor_and_dispatch_are_not_rotation(self):
        specs = {spec.opcode: spec for spec in command_table(self.native.data)}
        for opcode, name, arity, signature, index, target in (
            (0x61, "targetSprite4", 4, "o###", 57, 0x4844B7),
            (0x63, "endPos", 0, "", 0, 0x48272F),
        ):
            spec = specs[0x40000000 + opcode]
            self.assertEqual((spec.name, spec.argument_count, spec.type_signature), (name, arity, signature))
            self.assertEqual(self.native_bytes(0x485450 + opcode, 1), bytes([index]))
            self.assertEqual(self.native_bytes(0x485360 + index * 4, 4), struct.pack("<I", target))
        self.assertEqual(sha256(self.native_bytes(0x4844B7, 0x1A9)).hexdigest(),
                         "4bc97116e7c51c5e353eb6813967c1b33d947facedb52eb423269a0fb132c30e")

    def test_user_tug_target_nonzero_token_resolves_before_smart_pointer_and_parameter_writes(self):
        self.assert_native_export(4919,
                                  "?GetSpritePtrFromGenericType@CharacterSprite@@UBEPAVXSprite@@W4EScriptSpriteToken@@@Z",
                                  0x4B6950)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x118 // 4], 0x4B6950)
        for address, encoded in (
            (0x4844E1, "85 c0 0f 85 85 00 00 00"),
            (0x48456E, "8b 16 50 8b ce ff 92 18 01 00 00"),
            (0x484579, "8b 96 74 33 00 00 8d 8e 68 33 00 00 3b c2 74 39"),
            (0x4845A5, "85 c0 89 41 0c 74 16"),
            (0x4845EC, "89 86 5c 30 00 00"),
            (0x48461C, "89 86 60 30 00 00"),
            (0x484643, "89 86 64 30 00 00"),
            (0x484655, "89 86 64 30 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_target_zero_unlinks_but_only_consumes_remaining_parameters(self):
        for address, encoded in (
            (0x4844E9, "8b 8e 74 33 00 00 8d 86 68 33 00 00 85 c9 74 23"),
            (0x4844F9, "8b 48 04 3b c8 74 15 8b 50 08 89 51 08 8b 48 08 "
                       "8b 50 04 89 51 04 89 40 08 89 40 04"),
            (0x484515, "c7 40 0c 00 00 00 00"),
            (0x48455E, "0f 85 5f f2 ff ff"),
            (0x484569, "e9 5c f2 ff ff"),
            (0x4837C3, "40 89 81 98 00 00 00"),
            (0x4837EF, "40 89 81 98 00 00 00 e9 34 ef ff ff"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(sha256(self.native_bytes(0x4837C3, 0x38)).hexdigest(),
                         "7dbe7850f3aa228b3ed19ae10d0ad7dc8332ffbdcac3f965c7437b752ae1cef5")
        self.assert_native_export(5883, "?ResolveRand@Stack@@QAEJXZ", 0x48D6C0)
        for address in (0x484537, 0x484564, 0x4837E5):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x48D6C0 - address - 5))

    def test_user_tug_target_ids_use_signed_threshold_and_first_matching_sprite_word(self):
        for address, encoded in (
            (0x4B6996, "83 fe 64 7c 55"),
            (0x4B699B, "8b 15 60 a8 66 00"),
            (0x4B69A8, "8b 3d 5c a8 66 00 8b cf"),
            (0x4B69B0, "8b 29 66 39 b5 94 36 00 00 74 1e 40 83 c1 04 3b c2 7c ed"),
            (0x4B69C3, "5d 5f 33 c0"),
            (0x4B69D9, "8b 04 87"),
            (0x4B69F0, "85 f6 0f 8c ec 00 00 00"),
            (0x4B6AE4, "8b 4c 24 28 5f 33 c0 5e 64 89 0d 00 00 00 00 83 c4 2c c2 04 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_plan_progress_requires_enabled_goal_processing_and_active_goal(self):
        manager = vtable_slots(self.native, 0x5BF1EC)[0]
        self.assertEqual((manager[0x14 // 4], manager[0x50 // 4]), (0x51B520, 0x51CBD0))
        self.assert_native_export(6518, "?UpdateGoals@GoalManager@@UAEXXZ", 0x51B520)
        for address, encoded in (
            (0x51BB30, "8b 41 14 8b 54 24 04 89 50 74 8b 01 ff 50 14 c2 04 00"),
            (0x51B526, "8a 46 20 84 c0 0f 84 58 01 00 00"),
            (0x51B560, "bb 01 00 00 00"),
            (0x51B64A, "8b 46 14 8b 48 34"),
            (0x51B67A, "3b cb 75 0b 8b 16 83 c0 40 50 8b ce ff 52 50"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_plan_status_three_selects_phase_two_before_plan_dispatch(self):
        self.assert_native_export(6524, "?UpdatePlan@GoalManager@@UAEXAAVPlanToken@@@Z", 0x51CBD0)
        self.assertEqual(sha256(self.native_bytes(0x51CBD0, 0x105)).hexdigest(),
                         "17f0449709269b0b62b34758abc30f3fc02e2ed045196b094f56e3f4f541cfce")
        self.assertEqual(struct.unpack("<6I", self.native_bytes(0x51CCD8, 24)),
                         (0x51CC23, 0x51CC82, 0x51CC2C, 0x51CC54, 0x51CC60, 0x51CC6C))
        for address, encoded in (
            (0x51CC54, "8b 07 6a 02 56 8b cf ff 50 64 eb 22"),
            (0x51CC60, "8b 17 6a 03 56 8b cf ff 52 64 eb 16"),
            (0x51CC6C, "8b 07 56 8b cf ff 50 60 c7 46 34 01 00 00 00 c7 46 4c ff ff ff ff"),
            (0x51CC82, "8b 4f 10 56 8b 11 ff 92 f8 02 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_plan_phase_helpers_preserve_signed_remainder_and_reset_only_step_counters(self):
        manager = vtable_slots(self.native, 0x5BF1EC)[0]
        self.assertEqual((manager[0x60 // 4], manager[0x64 // 4]), (0x51CCF0, 0x51CD20))
        self.assert_native_export(2699, "?AdvanceToNextStep@GoalManager@@UAEXAAVPlanToken@@@Z", 0x51CCF0)
        self.assert_native_export(5571,
                                  "?MoveToPhase@GoalManager@@UAEXAAVPlanToken@@W4PlanStepIndex@@@Z", 0x51CD20)
        self.assertEqual(self.native_bytes(0x51CD20, 0x24), bytes.fromhex(
            "8b 4c 24 04 8b 41 38 8b d0 81 e2 03 00 00 80 79 05 4a 83 ca fc 42 "
            "2b c2 8b 54 24 08 03 c2 89 41 38 c2 08 00"))
        self.assertEqual(self.native_bytes(0x51CCF0, 0x29), bytes.fromhex(
            "8b 4c 24 04 8b 41 38 8b d0 81 e2 03 00 00 80 79 05 4a 83 ca fc 42 "
            "2b c2 83 c0 04 89 41 38 33 c0 89 41 48 89 41 40 c2 04 00"))

    def test_user_tug_plan_entry_and_completion_indices_dispatch_to_verified_tug_methods(self):
        self.assert_native_export(3777,
                                  "?Execute@PlanTugOnSprite@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z", 0x56D060)
        self.assertEqual(vtable_slots(self.native, 0x5BF080)[0][1], 0x56D060)
        self.assertEqual(self.native_bytes(0x56D087, 2), bytes.fromhex("33 db"))
        for phase, index, target in ((8, 4, 0x56D240), (9, 12, 0x56D142),
                                     (10, 12, 0x56D142), (11, 12, 0x56D142), (12, 5, 0x56D3E7)):
            self.assertEqual(self.native_bytes(0x56D474 + phase, 1), bytes([index]))
            self.assertEqual(self.native_bytes(0x56D440 + index * 4, 4), struct.pack("<I", target))
        self.assertEqual(self.native_bytes(0x56D240, 0x16), bytes.fromhex(
            "89 5f 4c 8b 4f 14 8b 06 51 8b ce ff 90 1c 07 00 00 e9 ec fe ff ff"))
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x71C // 4], 0x4F5870)

    def test_user_tug_plan_completion_reenters_update_after_identity_guard_and_rewards_before_success(self):
        for address, encoded in (
            (0x56D142, "3b 6f 04 0f 85 de 02 00 00"),
            (0x56D176, "8b 47 38 25 03 00 00 80 79 05 48 83 c8 fc 40 83 f8 02 "
                       "0f 85 8b 02 00 00 c7 47 34 05 00 00 00"),
            (0x56D195, "8b 8e 50 3d 00 00 57 8b 11 ff 52 50"),
            (0x56D3EF, "ff 52 0c 8b 78 14 8b 2e 83 c0 08 53 6a 01"),
            (0x56D402, "50 57 8b ce ff 95 a8 08 00 00 8b 8e 50 3d 00 00 8b 01 ff 50 54"),
            (0x51BB5E, "8b 4e 14 c7 41 34 03 00 00 00 8b 16 8b ce ff 52 14"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assert_native_export(5654, "?PlanSuccess@GoalManager@@UAEXXZ", 0x51BB50)
        self.assert_native_export(5064, "?HandleRewarded@PetSprite@@UAEXPAVAlpoSprite@@0_N1@Z", 0x57A750)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x8A8 // 4], 0x57A750)
        self.assertEqual(vtable_slots(self.native, 0x5BF1EC)[0][0x54 // 4], 0x51BB50)

    def test_user_tug_plan_dispatch_uses_mapped_registry_entry_not_a_fixed_next_state(self):
        self.assert_native_export(3350, "?DispatchPlans@PetSprite@@UAEXAAVPlanToken@@@Z", 0x56DD40)
        self.assert_native_export(3348,
                                  "?DispatchPlan@SBehaviorRegistry@@SAXAAVCharacterSprite@@AAVPlanToken@@H@Z",
                                  0x50C160)
        pet = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual((pet[0x2F8 // 4], pet[0x458 // 4]), (0x56DD40, 0x551FC0))
        self.assertEqual(self.native_bytes(0x551FC0, 7), bytes.fromhex("8b 44 24 04 c2 04 00"))
        self.assertEqual(self.native_bytes(0x56DD59, 5),
                         b"\xe8" + struct.pack("<i", 0x50C160 - 0x56DD5E))
        self.assertEqual(self.native_bytes(0x50C160, 0x2D), bytes.fromhex(
            "8b 44 24 0c 85 c0 7c 24 3b 05 dc b0 66 00 7d 1c 8b 0d d8 b0 66 00 "
            "8b 0c 81 85 c9 74 0f 8b 44 24 08 8b 11 50 8b 44 24 08 50 ff 52 04 c3"))

    def test_tug_goal_execution_handoff_keeps_goal_and_plan_status_fields_separate(self):
        self.assert_native_export(3667,
                                  "?Execute@GoalTugOnSprite@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z", 0x5505D0)
        self.assertEqual(sha256(self.native_bytes(0x5505D0, 0x15F)).hexdigest(),
                         "068a0980d2d724e93af3bf58ca20f904116c5712349fe55848403ac7c2b4b297")
        for address, encoded in (
            (0x5505FD, "88 9e 39 01 00 00"),
            (0x55067A, "ff 92 3c 03 00 00"),
            (0x55068A, "ff 92 5c 03 00 00"),
            (0x550694, "c7 46 34 05 00 00 00"),
            (0x5506FB, "c7 46 44 6a 00 00 00"),
            (0x550709, "c7 46 44 40 00 00 00"),
            (0x550721, "c7 46 44 60 00 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_setup_step_synchronously_updates_and_prints_only_on_step_change(self):
        self.assert_native_export(6324,
                                  "?SetupGoToStep@GoalManager@@UAEXAAVPlanToken@@W4PlanStepIndex@@@Z", 0x51CD50)
        self.assertEqual(sha256(self.native_bytes(0x51CD50, 0x4F)).hexdigest(),
                         "608a8a4df26bc0f138fca0aacca80212319ef218b6f3acec020f9c15525d65ae")
        manager = vtable_slots(self.native, 0x5BF1EC)[0]
        self.assertEqual((manager[0x28 // 4], manager[0x68 // 4]), (0x51BC90, 0x51CD50))
        self.assertEqual(self.native_bytes(0x51CD82, 0x17), bytes.fromhex(
            "89 7e 38 c7 46 34 02 00 00 00 c7 46 4c ff ff ff ff 8b 01 56 ff 50 50"))

    def test_tug_complete_plan_body_and_pet_turn_use_right_edge_and_signed_absolute(self):
        self.assertEqual(sha256(self.native_bytes(0x56D060, 0x44D)).hexdigest(),
                         "027a217031f525fb59d3827fb3a500e7b6b70a42653f05d8c443937fa9e69385")
        for address, encoded in (
            (0x56D2CD, "8d 4c 24 18 56 51 8b ce ff 90 28 03 00 00"),
            (0x56D2E6, "8b 4c 24 20"),
            (0x56D310, "2b c8 79 02 f7 d9 83 f9 19 7d 13"),
            (0x56D339, "3b 6f 04 0f 85 e7 00 00 00"),
            (0x56D368, "83 f8 0a 7e 0a"),
            (0x56D3B9, "83 7f 58 05"),
            (0x56D3D0, "8b 5f 58 6a 34 43 57 89 5f 58"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_plan_primitives_resolve_through_the_pet_table(self):
        pet = vtable_slots(self.native, 0x5B7E28)[0]
        for slot, address in ((0x740, 0x4F5A70), (0x6B8, 0x4F4990), (0x720, 0x4F58E0),
                              (0x3C8, 0x4B7590), (0x330, 0x4B5710), (0x540, 0x5285B0),
                              (0x328, 0x4B5490), (0x374, 0x4B6050), (0x65C, 0x4F3E30),
                              (0x6C0, 0x4F4A30), (0x790, 0x4FFD90)):
            with self.subTest(slot=slot):
                self.assertEqual(pet[slot // 4], address)

    def test_tug_plan_failure_cleans_up_before_reloading_the_active_goal(self):
        self.assert_native_export(5653, "?PlanFailure@GoalManager@@UAEXXZ", 0x51BB80)
        self.assertEqual(self.native_bytes(0x51BB80, 0x21), bytes.fromhex(
            "56 8b f1 8b 4e 10 8b 01 ff 90 e0 02 00 00 8b 4e 14 "
            "c7 41 34 04 00 00 00 8b 16 8b ce ff 52 14 5e c3"))

    def test_user_tug_focus_refresh_uses_two_live_hold_points_and_key_ball_zero(self):
        self.assertEqual(sha256(self.native_bytes(0x484AC9, 0xA0)).hexdigest(),
                         "3bc7c25dd515d6303ff24b2971f667dfad21799e13440a144607978636b7fd10")
        for address, encoded in (
            (0x484AC9, "8b 8e 74 33 00 00 85 c9 0f 84 92 00 00 00"),
            (0x484ADE, "ff 52 34"),
            (0x484AEA, "ff 92 c0 00 00 00"),
            (0x484AF0, "8b 86 64 30 00 00 8b 8e 60 30 00 00 50 8b 86 5c 30 00 00 51"),
            (0x484B0D, "8b 41 0c 8b 88 84 01 00 00 8b 81 74 08 00 00"),
            (0x484B24, "ff 92 d0 00 00 00"),
            (0x484B2A, "8b 8e 74 33 00 00 8d 44 24 2c 50 8b 11 ff 52 34"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_focus_yaw_uses_key_ball_nine_and_leaves_coincident_target_unchanged(self):
        self.assert_native_export(6269, "?SetTargetLocation@ScriptSprite@@UAEXPAU?$XTPoint@H@@@Z", 0x480A70)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0xC0 // 4], 0x480A70)
        for address, encoded in (
            (0x480A79, "ff 50 28"),
            (0x480A9D, "8b 41 0c 8b 90 84 01 00 00 8b 82 98 08 00 00"),
            (0x480AD0, "2b c1 8b 4c 24 14 2b cf 89 44 24 08 85 c0 89 4c 24 0c "
                       "75 08 85 c9 0f 84 a2 00 00 00"),
            (0x480AEC, "db 44 24 0c db 44 24 08 d9 f3"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x480ABE, 5),
                         b"\xe8" + struct.pack("<i", 0x455140 - 0x480AC3))
        self.assertEqual((0x898 - 0x874) // 4, 9)

    def test_user_tug_focus_yaw_rounds_before_quarter_turn_normalization_and_sets_only_aim(self):
        self.assertEqual(sha256(self.native_bytes(0x480A70, 0x126)).hexdigest(),
                         "ebff6cd37680fa5f3032631ffac3424a3df9517fe95011c9e442eceb01905c33")
        for address, encoded in (
            (0x480AF6, "dc 0d 78 76 5a 00 dc 35 e8 8a 66 00"),
            (0x480B22, "dc 1d 70 95 5a 00"),
            (0x480B35, "8d 41 01"),
            (0x480B5A, "dc 1d 70 95 5a 00"),
            (0x480B6D, "8d 41 ff"),
            (0x480B76, "83 c0 40 50 e8 e1 fb 00 00 83 c4 04 8d 8e e0 01 00 00 50"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x480B89, 5),
                         b"\xe8" + struct.pack("<i", 0x469BE0 - 0x480B8E))

    def test_user_tug_focus_ball_helper_projects_current_state_before_rect_virtual(self):
        self.assert_native_export(5471, "?MakeFocusRectBall@ScriptSprite@@UAEXPAU?$XTRect@HJ@@HHHH@Z", 0x47F6F0)
        self.assert_native_export(5470,
                                  "?MakeFocusRect@ScriptSprite@@UAEXPAU?$XTRect@HJ@@PAU?$XTPoint@H@@HHH@Z",
                                  0x47F630)
        pet = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual((pet[0xD0 // 4], pet[0xCC // 4]), (0x47F6F0, 0x47F630))
        self.assertEqual(sha256(self.native_bytes(0x47F6F0, 0x71)).hexdigest(),
                         "6258d31def9f9675d0c522d2566ab6c84c8d2b9f331186e22290f29c3faad671")
        self.assertEqual(self.native_bytes(0x47F71F, 6), bytes.fromhex("8d 96 b8 31 00 00"))
        self.assertEqual(self.native_bytes(0x47F732, 5),
                         b"\xe8" + struct.pack("<i", 0x455140 - 0x47F737))
        self.assertEqual(self.native_bytes(0x47F754, 6), bytes.fromhex("ff 92 cc 00 00 00"))

    def test_user_tug_focus_extents_use_current_angles_float_hypotenuse_then_integer_divisor(self):
        self.assertEqual(sha256(self.native_bytes(0x47F630, 0xBC)).hexdigest(),
                         "b17fd607857ea36da7088baa2a9facd229adb7eb7a75491a4742ba43af5880bb")
        for address, encoded in (
            (0x47F634, "8b 86 fc 31 00 00 50"),
            (0x47F640, "8b b6 f8 31 00 00 8b f8 56"),
            (0x47F64E, "db 44 24 1c db 44 24 20 83 c4 08 8b f0 d9 c0 d8 c9 "
                       "d9 c2 d8 cb de c1 d9 fa"),
            (0x47F66C, "99 dd d8 f7 7c 24 1c dd d8 8b c8"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address in (0x47F63B, 0x47F649):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x490760 - address - 5))
        self.assertEqual(self.native_bytes(0x47F667, 5),
                         b"\xe8" + struct.pack("<i", 0x594300 - 0x47F66C))

    def test_user_tug_focus_center_offsets_multiply_before_signed_truncating_division(self):
        for address, encoded in (
            (0x47F677, "8b 04 b5 70 90 66 00 0f af 04 bd 74 94 66 00 0f af c1 "
                       "99 81 e2 ff ff 00 00 03 c2 8b f0"),
            (0x47F694, "8b 04 bd 70 90 66 00 0f af c1 99 81 e2 ff 00 00 00"),
            (0x47F6AB, "8b 54 24 10 c1 fe 10 8b 0a 2b ce 8b 72 04 c1 f8 08 2b f0"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_focus_half_sizes_truncate_signed_odd_values_without_extra_pixel(self):
        self.assertEqual(self.native_bytes(0x47F6BE, 41), bytes.fromhex(
            "8b 44 24 14 99 2b c2 8b d1 d1 f8 2b d0 03 c1 89 47 08 "
            "8b 44 24 18 89 17 8b ce 99 2b c2 d1 f8 2b c8 03 c6 89 4f 04 89 47 0c"))

    def test_user_tug_focus_hit_is_half_open_bit_two_not_script_completion(self):
        self.assertEqual(self.native_bytes(0x484B46, 35), bytes.fromhex(
            "3b c2 8b 49 04 7c 1c 3b 44 24 68 7d 16 3b 4c 24 64 7c 10 "
            "3b 4c 24 6c 7d 0a 8b 44 24 24 0c 02 89 44 24 24"))
        self.assertEqual(self.native_bytes(0x48530D, 9), bytes.fromhex("8b 5c 24 24 f6 c3 01 74 16"))
        self.assertEqual(self.native_bytes(0x485354, 10), bytes.fromhex("5f 5e 8b c3 5d 5b 83 c4 60 c3"))
        self.assertEqual(self.native_bytes(0x57CE26, 5), bytes.fromhex("f6 44 24 2c 01"))

    def test_user_tug_focus_precedes_separate_look_tracking_and_controller_update(self):
        self.assertEqual(self.native_bytes(0x484C8D, 6), bytes.fromhex("8b 8e 84 33 00 00"))
        self.assertEqual(self.native_bytes(0x485167, 6), bytes.fromhex("ff 90 24 01 00 00"))
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x124 // 4], 0x485960)
        self.assert_native_export(6517, "?UpdateFudgers@ScriptSprite@@UAEXXZ", 0x485960)
        self.assertEqual(self.native_bytes(0x47EE26, 10), bytes.fromhex("c7 86 64 30 00 00 04 00 00 00"))

    def test_user_tug_focus_trig_constants_and_centered_sine_cosine_tables(self):
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5AA770, 8))[0], 2 * math.pi)
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5A7678, 8))[0], 256)
        self.assertEqual(self.native_bytes(0x47E640, 0x17), bytes.fromhex(
            "a1 70 a7 5a 00 8b 0d 74 a7 5a 00 a3 e8 8a 66 00 89 0d ec 8a 66 00 c3"))
        self.assertEqual(self.native_bytes(0x6394C0, 4), struct.pack("<I", 0x47E640))
        self.assertEqual(self.native_bytes(0x490652, 15), bytes.fromhex(
            "d9 fe 89 04 b5 74 92 66 00 dc 0d 78 76 5a 00"))
        self.assertEqual(self.native_bytes(0x4906D5, 7), bytes.fromhex("89 04 b5 70 8e 66 00"))
        self.assertEqual((0x669070 - 0x668E70, 0x669474 - 0x669274), (128 * 4, 128 * 4))

    def test_tug_stack_rand_body_and_signed_remainder(self):
        self.assertEqual(sha256(self.native_bytes(0x48D6C0, 102)).hexdigest(),
                         "4e278ca8499de175025888ebd3739f2ad3ac993ed4ffe20f2499874a47073c16")
        for address, encoded in ((0x48D6F2, "7914"), (0x48D6FA, "c1f802"),
                                 (0x48D6FE, "f7fe"), (0x48D70D, "be01000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_stack_compression_body(self):
        self.assertEqual(sha256(self.native_bytes(0x48D730, 79)).hexdigest(),
                         "aa890bf2f4ca9ed12fc5b13514fd8f4a2056de3f2ee15bda88364c0cdadce902")

    def test_tug_stack_operand_skip_and_descriptor_lookup(self):
        self.assertEqual(sha256(self.native_bytes(0x48D680, 59)).hexdigest(),
                         "22723141e9f27e084f8fcf95ad7bcc55e89640f1f27e459345771630982989be")
        for address in (0x47E952, 0x47EC1F):
            self.assertEqual(self.native_bytes(address, 12), bytes.fromhex("8d0c40c1e1048b91e01a6400"))

    def test_tug_script_queue_and_insertion_bodies(self):
        for address, length, digest in (
            (0x481340, 93, "49bae8f68e32a617f336b3c6fa21b8c9584ab56bba8fb0e48b97a043d22aa7dd"),
            (0x481020, 728, "b5815d25336795716be186c12b5d90f5dc0258b4a37e4bd88842890150f8b9d0"),
            (0x48D870, 82, "37b6569903817f12e4996d7b413773dd8ed8486a98d330715a5d3e163fd760ee"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x481376, "83ff1e7ce7"), (0x481391, "ff92a4000000"),
                                 (0x481083, "81bdc02d000096000000"),
                                 (0x4812E2, "8b44241848894424180f8544fdffff"),
                                 (0x48D89A, "ff1588735a00"), (0x48D8BA, "8914b9")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_fudger_reset_and_alignment_setup_bodies(self):
        for address, length, digest in (
            (0x469B80, 95, "468fe7f2bc4224805878ec4794aac1fb7b69f8a15dfae5d23ac703ffc689d3d8"),
            (0x469CF0, 14, "437b75ad0766ec2c154f5f83c637cdf2188520a89586755bba95c0cbb4d2ad4d"),
            (0x469D00, 114, "44b7f1fbe53dc748309a5849fcebbad49e8b5f66b231fffd6d5f115c0bfca92b"),
            (0x490730, 46, "fe8c13b4bffc2f1e33bdca8e68153e41aaf21f96945d5885815f91e1578b0323"),
            (0x490760, 45, "af648e07eaf612c33d1138c7b1c481ca810979348bcde808fe07389262e28d96"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x469BD2, "e8896b0200"), (0x469CF4, "c6417c01"),
                                 (0x469D46, "c7460804000000"), (0x469D4D, "da74240c"),
                                 (0x469D51, "dd9e90000000"), (0x469D64, "e8c7690200")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_full_stack_state_includes_saved_backing_pointer(self):
        for address, length, digest in (
            (0x48D780, 108, "e5cc689a57e7cf3c875c6fe47a1b76086a76a53111e775130c3da45405ec1f9d"),
            (0x48D7F0, 128, "ef5947f4a7b9b4cd78614af333bf503b5f9e9b1f69b0f9748b554060d171ccad"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x48D78F, "8d7358"), (0x48D799, "b912000000"),
                                 (0x48D803, "895304"), (0x48D842, "c1e902")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_complete_sprite_fudger_pass_body(self):
        self.assertEqual(sha256(self.native_bytes(0x485960, 1204)).hexdigest(),
                         "641dbef3bf6bdce9b5ec8b1d5472de9531037c11a92d88d6f04188dedb2b524e")
        for address, encoded in ((0x485987, "e8144bfeff"), (0x485A1C, "8baf00190100"),
                                 (0x485A6A, "8b865c2d0000"), (0x485D4F, "e84c47feff"),
                                 (0x485DC2, "8b8413e0080000"), (0x485DF8, "e8e3e7fcff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_raw_fudger_stepping_bodies(self):
        for address, length, digest in (
            (0x469E40, 887, "1811e524de255ef52e249fd22c14212bd7fef9acc3e5fae96e1824d256183f43"),
            (0x46A1C0, 40, "c3dc1aebd273173da70fbe26f91e6a9415f3ad311a487580082a91f27e6ecf09"),
            (0x46A1F0, 111, "82e553674e0abb3579dc435f330d012163895954356463b27c4f66135dc1ce3c"),
            (0x46A260, 271, "6cf8ae74183db2bd9504fb5bad1abfa2086b61d120de81a3ec727b6078f277b8"),
            (0x46A370, 291, "d32b63fcc52d25c4e15f8ba9e7331ac88dc46162600ae7ceeac9062743c47ea1"),
            (0x46A4A0, 546, "a570a60d5b980ea3413c72da27b563d6076fc63228e7fbc77ac77b46df2fadc0"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x469EFF, "81f910270000"), (0x46A4A7, "89461c"),
                                 (0x46A4B4, "c6460400"), (0x46A52F, "dd9688000000"),
                                 (0x46A566, "89be84000000"), (0x46A645, "dd5628"),
                                 (0x46A3ED, "dd9ea0000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_fudger_control_bodies_and_rounding_precision(self):
        for address, length, digest in (
            (0x469B20, 24, "b63cc05f333dcb579c2144ebcfcdaafe90029413040e6a6a113be399cdafb356"),
            (0x469B40, 10, "5940df69b60defd9e87bf6c4f1f44706b7d3bc501eab25edf30198be533ee258"),
            (0x469B50, 19, "13fada3b0ac3abfeb4289e04cb86e2ae2eb96b36dbf5ef7b58a205668f88704d"),
            (0x469B70, 13, "af4b33e7f7b0706c2c5b63a5ea21167b0b708192b3803c13b0b4de78b8e20a28"),
            (0x469BE0, 45, "0c853ac1fb383443400a4432bc4749037d2834f47353ec47befe140366a2dc93"),
            (0x469C10, 125, "1db612ea7bdba3d9c562e1542ad700ea88ac4d45a456009b5d707f6ab45c6a45"),
            (0x469C90, 49, "80bc0f19b4bd4ba156afe575a251a3b7357d809a9098494ae3014b97cacecc6f"),
            (0x469CD0, 17, "2aac7ae21909d56df43880bca83203502012c7e8cef413ab4afa256f6e25c614"),
            (0x469D80, 27, "547e15f3bc4a610e2e19d25da31a1b4fc9a26ce1383f2ab61afd03afd0c65113"),
            (0x469DA0, 148, "29892237f657431723104d4f7dbc857aae48dfc262e37993c5460f2812a49bc1"),
            (0x45B730, 10, "f707ae2ccd6108f77a22f32dd3a544e8d9c1831da5491cfc20acc261d3e27db4"),
            (0x59461C, 18, "8ce1ac3594d663d954643c8c85cfb4c9743915e264097ad73aa3cb7ac5339cfc"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x469BE7, "8b06"), (0x469BFE, "e85d6b0200"),
                                 (0x469CAB, "f6c401"), (0x469DF1, "f6c441"),
                                 (0x469E1E, "89b99c000000"), (0x59451D, "e8fa000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_supported_command_core_native_extents(self):
        for address, length, digest in (
            (0x4826C0, 11422, "9565982bc4b1abcd1211e827453e88bd9616b539bd885b751cf866b334eb5e61"),
            (0x48272F, 165, "81063baa4e33f1047dfe9344b04b587b04423325c7512fbe56117acab9f0f3a4"),
            (0x482955, 466, "3fdd1ce8627cc996595584480fbc86c62c0bf08064b6d098c9928ce12775f4f3"),
            (0x483849, 12, "4cab3914ed31c3e588383f23d95f250a774f1a327b41ae8f77851d340c92804f"),
            (0x483C8A, 82, "103bd753269ccf8c85cede3f10f7a8f4bfb2dea7aec3a41e0c575549226f113f"),
            (0x4848A1, 100, "16b7ee907622900efc124b9087306ae4088347b7869244a606e308298a09d1c1"),
            (0x48492F, 181, "81e3d60ed9e8f48268b28a66b4e5def450c1eb3f40da1b98a5672e4b56f0b8bd"),
            (0x484A80, 6, "97b27e042ad901e8d8fada834ee9c242a6e2f215da1d77655ed3dbbc5720bdec"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x482790, "e82baf0000"), (0x483849, "c686602d000001"),
                                 (0x483CCD, "c6403401"), (0x4849D9, "ff9220010000"),
                                 (0x484A80, "899eb8310000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_requested_fudger_selection_and_nested_stack_return(self):
        for address, length, digest in (
            (0x4813A0, 203, "41029470e920107108e86412880dcacd0852bd73261174a2efdb7e4d6b3ec05d"),
            (0x48146C, 34, "6de1f7902cd71e29d7adb0ec001c4d119f5effd88a0f9a9982b0ba6cba16315c"),
            (0x47F770, 57, "52fceef855c68d999325ca204d799e0fcd5fbd66ce9d0637e7e652e5219a7c11"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x12C // 4], 0x47F770)

    def test_tug_ball_state_assignment_and_reference_advance(self):
        self.assert_native_export(5156, "?InitBallStates@ScriptSprite@@QAEXXZ", 0x4823E0)
        self.assert_native_export(5258, "?InvalidateBallState@ScriptSprite@@UAEXXZ", 0x47E5F0)
        for address, length, digest in (
            (0x4512B0, 244, "1e2b4c3dfb6010f6b5b42d3f125038024f08a31b040cf6e837529f60220b790d"),
            (0x47E700, 73, "9ddb85a685751211047c68d7cd5d41cd2f5336f96cff42aaeebbdd38a80d7f93"),
            (0x4823E0, 34, "a110a9d293a99540ae99fccb8af937a205c548384916ef4fb1d29a7868554c3d"),
            (0x47E5F0, 7, "4dd6ab0a7064d8d1212b9dc4cf5a6c927fb113a4c4b3d1e75ea0f84722ad8251"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x4512BB, "b94d000000"), (0x4512CA, "f3a5"),
                                 (0x4512CC, "8998e4000000"), (0x45132D, "8b2b"),
                                 (0x451346, "e8350b0300"), (0x451395, "ff5204"),
                                 (0x47E712, "b939000000"), (0x47E71E, "f3a7"),
                                 (0x47E723, "888b482d0000"), (0x47E734, "c683492d000001"),
                                 (0x47E73F, "ff4504"), (0x4823E9, "e822edfcff"),
                                 (0x4823F4, "e817edfcff"), (0x4823F9, "c686492d000001"),
                                 (0x47E5F0, "ff8134320000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_frame_geometry_and_alignment_bodies(self):
        for address, length, digest in (
            (0x454B50, 294, "946655679a6e8dee9dd7eb397c382e6ea132ed4749b9b57ba61dc9a9b1ac44eb"),
            (0x454C80, 363, "fa909573e90e1e6ff1bc021bb62bc0f0fa9b824264e8c112e57f7cfbac94d5ff"),
            (0x4528D0, 543, "c95b11e2f0f1fe2e516f173ef8e4aa25ea2cae589f0a881bd6b720710efe18db"),
            (0x47E790, 56, "251849bc8d9da7cbfd8e2b411abfe1f9cbf21669c021dfeaa98f8d44cdf57dd9"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x454B61, "b939000000"), (0x454B70, "f3a7"),
                                 (0x454BE0, "c6455001"), (0x454C68, "c6455000"),
                                 (0x454CA0, "f3a7"), (0x454D9F, "8a88e8000000"),
                                 (0x454DDB, "898300010000"), (0x4529C8, "813c900e270000"),
                                 (0x452AC5, "3d0f270000"), (0x452ADF, "2bc3"),
                                 (0x47E7BF, "8b822c320000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_light_update_swing_and_hold_point_bodies(self):
        for address, length, digest in (
            (0x4824F0, 198, "77355c1b16caf808ba0bbb786080425dc13e7bb6a1c2a827a046925667b3d865"),
            (0x4825C0, 255, "c644d3a03823fb9c199cb6e549a10cb734a2180f9e4d72cd58bc40b1f3fa661d"),
            (0x47F1A0, 81, "eb527ae578d5f2d5046c9617de37742ceafea4c173d0198758a1b8c615150a92"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x48254E, "8b8e402d0000"), (0x482548, "8b86442d0000"),
                                 (0x48259D, "f7b91c9a0000"), (0x48264E, "898b88300000"),
                                 (0x482683, "f3a7"), (0x4826A0, "f3a7"),
                                 (0x47F1E0, "8d4c2414")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_frame_wrapper_prefix_suffix_extents(self):
        for start, end, digest in (
            (0x4826C0, 0x48272F, "83d81253cab49886966d9d5ba1325a0bdb9011d2c17c84fcbea7f889e402caef"),
            (0x484A86, 0x484D0E, "8337588312358c625fb8cd2b49f9a81242f07b0015f176d4ef98e5193b88b849"),
            (0x484D0E, 0x48513C, "40e88d70846e2840d4b5b3bb092c1d1a792ce657e931b79f60950ea90412e9a9"),
            (0x48513C, 0x48535E, "96449e8ce256e3ae65a876b9510a0e3fe5457a6d683201b26f4258579b8ced15"),
        ):
            self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), digest)
        for address, encoded in ((0x482716, "ff9020010000"), (0x484ABB, "c744242401000000"),
                                 (0x485167, "ff9024010000"), (0x48530D, "8b5c2424"),
                                 (0x485356, "8bc3"), (0x48535D, "c3")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_extended_request_event_and_layer_command_spans(self):
        for start, end, digest in (
            (0x484660, 0x484701, "fa3656a367987422684b5caf938f776560b4528e858426c7f5bbebb459c0b2ec"),
            (0x484701, 0x484720, "b337e4effcd8b88741cbb7045d25353a384aaddf2c2f990350aa0ca328414bdc"),
            (0x4847F7, 0x48483D, "5207ec4128856ec3f0c393d457b59b7e6f5627ec7da50cc8ec1c3c86e852c21d"),
            (0x48483D, 0x4848A1, "da11c44e91cb737ae43bcd8e21d1eba27f89c84bdbbf2dc7e2cde0a3d1db0cc1"),
            (0x483F21, 0x483F39, "0c006ee85e458d5b3a374d16cbd961eeccf08273ab0d96598ac133193c3a774e"),
        ):
            self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), digest)
        for address, encoded in ((0x48533B, "e860c4ffff"), (0x48534F, "e83cc1ffff"),
                                 (0x483F28, "898658030000"), (0x483F2E, "8986a0020000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_primary_controller_command_family(self):
        for address, length, digest in (
            (0x48391E, 876, "d517a889ab4ec14ce0677c252803558f7de46c6f5d1aef72903cd5a07ab98e4d"),
            (0x483CDC, 384, "8927ebaa138036a8dae593f3554308424d2d61cbdde3bcfdbd1b7cc130bd8070"),
            (0x484720, 153, "1f57872bd49eb19c099926882f41138245332ce744415eb78b1b686adf1a9786"),
            (0x485360, 340, "ee7b573cc580469c045e1065cc075fccefdd7270811e8dbaffad9ad7173a48cb"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)

    def test_tug_shared_sound_and_loop_skip_helpers(self):
        for address, length, digest in (
            (0x485550, 753, "faefb34b196b7c52bce6116c4523cfac679b34b3d35faa00ba659b2a2b726347"),
            (0x481D30, 155, "99aa6dcc24751045ba8196f803409307132de43d65e823906ed1eb76a4b65020"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)

    def test_tug_secondary_command_phase_and_operand_receiver(self):
        for address, length, digest in (
            (0x484D0E, 1070, "40e88d70846e2840d4b5b3bb092c1d1a792ce657e931b79f60950ea90412e9a9"),
            (0x4854DC, 109, "f85c9810f896e529fe9fb9be575fda04a6287e374e1e781cd5e2546c6b558396"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x485035, "8b8e18340000"), (0x48502C, "8984ae682d0000"),
                                 (0x484DAB, "c68433b82d000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_deferred_alignment_and_throw_request_bodies(self):
        for address, length, digest in (
            (0x481490, 606, "820727fa2fbac9356ed295e81b6a7c2240938c4cdb9fa4cbc1a65ad0c4d768cf"),
            (0x4816F0, 175, "a47bf8348d886598574a09a7b53692409007fac7a33b2c07dbae02e9b956e9b4"),
            (0x4817A0, 552, "8cc877106bf9d44810b160d1a865157acc2579af27bd2687346dd9e554b786ce"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x481721, "d996dc2d0000"), (0x48173D, "d8e9"),
                                 (0x4815C2, "8b80f8020000"), (0x4815C8, "8b0f"),
                                 (0x48194B, "8b8eec320000"), (0x481961, "8b8ecc2d0000"),
                                 (0x481985, "c686c42d000001")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_scheduling_producer_argument_selection(self):
        for address, length, digest in (
            (0x482E4B, 158, "6b50b9c616ec4b472ed4cdbe13ca940cb25d0a56868a0e25ffd4db56258f2065"),
            (0x482EE9, 204, "ee2e073c2951f06b7ee3ed423624a1274a5e435d6219fd70c27fbd8c4b7f8406"),
            (0x482FB5, 372, "744d9a9a3895af364cd5c62eb63afeda59f39314223224da067b4ea5a6c7f0fd"),
            (0x483276, 153, "489913f4544efa3d1f9d918c39506bc84552bc5fc421ff36cfa1e5f26bd8d286"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x4830F4, "ff921c010000"), (0x483105, "8b442424"),
                                 (0x483117, "8b442438"), (0x4832F1, "89bc86682d0000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_primary_action_entry_and_null_dispatch(self):
        self.assertEqual(sha256(self.native_bytes(0x4827D4, 385)).hexdigest(),
                         "a4e94138ba160032c62235213a5d6fccc27f3b5ee6add359493aa81893c53371")
        for address, encoded in ((0x482800, "898630300000"), (0x482806, "8996942f0000"),
                                 (0x482834, "66837910fe"), (0x4828DA, "0fbf4016"),
                                 (0x482928, "c1f802"), (0x48292B, "2501000080")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        for opcode, expected in ((0x15, 0x484905), (0x16, 0x484905), (0x21, 0x4837CA),
                                 (0x22, 0x484545), (0x23, 0x48451C), (0x24, 0x483792),
                                 (0x25, 0x483769), (0x26, 0x483740)):
            selector = self.native_bytes(0x485450 + opcode, 1)[0]
            self.assertEqual(int.from_bytes(self.native_bytes(0x485360 + selector * 4, 4), "little"), expected)

    def test_tug_primary_stored_action_loading(self):
        for address, length, digest in (
            (0x480860, 497, "e924c379660508fc5fa1040cfca4205af41ceba12f75be8386feb7607aac0375"),
            (0x480820, 55, "3fccdac8fcb0cd94cad64650c76791a49ac85e4004f860b5aeeaf28c2e6ea06a"),
            (0x480A60, 8, "bf8fca0f30a8cd53bf3e01bec2da249570def9a1e8753220c404c9bf92afef62"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x480910, "f77904"), (0x480997, "8b8618340000"),
                                 (0x480A00, "c6861530000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0xAC // 4], 0x480860)

    def test_tug_gaze_ball_offset_and_focus_geometry(self):
        for address, length, digest in (
            (0x455140, 80, "acd51d89b5e452637c8f1637f509a6ca48a5f05931afad6d4e65b1eab36313d0"),
            (0x47F630, 188, "b17fd607857ea36da7088baa2a9facd229adb7eb7a75491a4742ba43af5880bb"),
            (0x47F6F0, 113, "6258d31def9f9675d0c522d2566ab6c84c8d2b9f331186e22290f29c3faad671"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x47F64E, "db44241c"), (0x47F665, "d9fa"),
                                 (0x47F66F, "f77c241c"), (0x47F67E, "0faf04bd74946600"),
                                 (0x47F686, "0fafc1"), (0x47F6AF, "c1fe10")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual([slots[index // 4] for index in (0xCC, 0xD0)], [0x47F630, 0x47F6F0])

    def test_tug_gaze_targets_resets_and_x87_constants(self):
        for address, length, digest in (
            (0x480A70, 294, "ebff6cd37680fa5f3032631ffac3424a3df9517fe95011c9e442eceb01905c33"),
            (0x480BA0, 272, "bb7186e7fa6dfec8eb53fa933cf84fa4a92e7e5fb12c4bc59e69ecdad166f0cb"),
            (0x480CB0, 768, "3fc706e4363b5a7785002282be0eab7f44d7636ae1a0e1774d94a78a44b2715b"),
            (0x47E7D0, 46, "b79bcf06500b74e6944ff23a0167338f0167f2b2c508f0388ec95e8a6fc324ba"),
            (0x47E800, 21, "04f48936e6e48fa65af32b81cda25924167fad52e96570282c0f5507202418bb"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in (
            (0x480A90, "8b8e80300000"), (0x480AA6, "8b8298080000"),
            (0x480BF2, "8b827c080000"), (0x480C38, "d95c240c"),
            (0x480D8A, "d95c2418"), (0x480D92, "d95c241c"),
            (0x480E5E, "f7be3c300000"), (0x480E64, "8d0440"), (0x480E67, "d1e0"),
            (0x480F37, "3bfb"), (0x480F5D, "7d26"), (0x47E7F7, "ff92c8000000"),
            (0x5A7678, "0000000000007040"), (0x5A9570, "000000000000e03f"),
            (0x5A9578, "0000000000000000"), (0x5AA910, "000080bf"),
            (0x5AA770, "182d4454fb211940"),
            (0x47E640, "a170a75a00"), (0x47E645, "8b0d74a75a00"),
            (0x47E64B, "a3e88a6600"), (0x47E650, "890dec8a6600"),
        ):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual([slots[index // 4] for index in (0xC0, 0xC4, 0xC8)],
                         [0x480A70, 0x480CB0, 0x480BA0])

    def test_tug_dialog_handoff_and_command_dispatch(self):
        for address, length, digest in (
            (0x47EE80, 454, "c8fede6af3233f7ea390eabbc33e29f14a7723bc670f5ccdab34c6fff7c90d56"),
            (0x482DFC, 79, "9dcd00737cce7036aa624cff97b3ab77cf6c2f18cf4cbac8badba8a4eb0de427"),
            (0x47C9E0, 11, "441dc2e8a7f495ef1d78e42cd5fdbd5d86787f1145f007df109bf35af567bb0c"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x47EED3, "8b9098000000"), (0x47EF4F, "8b8e18340000"),
                                 (0x47EF78, "8b8e18340000"), (0x47EF63, "83f964"),
                                 (0x47EFB5, "b805000000"), (0x47F019, "6813000040"),
                                 (0x482E2B, "ff9018010000"), (0x482E31, "c786d801000000000000"),
                                 (0x482E3B, "8b10")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        for opcode, expected in ((0x0D, 0x482E25), (0x0E, 0x482DFC)):
            selector = self.native_bytes(0x485450 + opcode, 1)[0]
            self.assertEqual(int.from_bytes(self.native_bytes(0x485360 + selector * 4, 4), "little"), expected)

    def test_tug_gaze_command_family_and_reference_attachment(self):
        for address, length, digest in (
            (0x483F39, 1831, "e7e385507a7feb43fed8bccbe4570065dc914b0f4c0b9021ae7558f3155b2c0b"),
            (0x4032E0, 29, "fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889"),
            (0x403300, 35, "72839e247b3de61ef26722cdd9cb0ddf7bac4c2347f312892867ed02d388dad3"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x484061, "e88a43ffff"), (0x484066, "8b6d08"),
                                 (0x4841E7, "c644241101"), (0x484350, "8b4f08"),
                                 (0x484361, "89470c"), (0x48437B, "ff5204"),
                                 (0x40330A, "ff10"), (0x403310, "8b4804"),
                                 (0x403313, "894e04"), (0x403316, "897108"),
                                 (0x403319, "894608"), (0x40331C, "897004")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        for opcode, expected in ((0x17, 0x483F39), (0x18, 0x483FB8), (0x19, 0x484035),
                                 (0x1A, 0x48410E), (0x1B, 0x4842F7), (0x1C, 0x4842F7),
                                 (0x1D, 0x4841E5), (0x1E, 0x484257), (0x1F, 0x4842A8),
                                 (0x3C, 0x4843E8), (0x3D, 0x484431), (0x41, 0x48446F),
                                 (0x61, 0x4844B7)):
            selector = self.native_bytes(0x485450 + opcode, 1)[0]
            self.assertEqual(int.from_bytes(self.native_bytes(0x485360 + selector * 4, 4), "little"), expected)

    def test_tug_spatial_command_dispatch_and_frame_yield(self):
        for address, length, digest in (
            (0x4849E4, 156, "ad299978cb1c06f20a2c0487660310a8e6ec52927b7207efa7bbabbd613ffd68"),
            (0x483129, 139, "c8273df48498c350affb80bc81eaa2fc6f30886e6beca2d57672b1e1211a7609"),
            (0x483E5C, 156, "7a1ab0b117e6c0917446d0f063d7393a70bcdabef883a52f7535296ec8646539"),
            (0x483EF8, 41, "844340e6dda528def951d2fd8f47ba442ef86701129b77596798b95b71f7e8e1"),
            (0x4847B9, 62, "5e38337cf3e27113a1bb274ec82ae76bd8006f3df68fbffba614dc1c5ec12c10"),
            (0x4837CA, 49, "b0f4e18ecbbf335fb69430cac659e9ab21e2849b5adc83a3b18582088c73c39e"),
            (0x4837FB, 78, "91ba3baca91547837f4806ea6656cd826d4b5ba6c694a7087a57f14a9d425263"),
            (0x4831B4, 194, "02e139691e946d8511fab33c12d4762e04102143d58db9be5f8fd34f7220f563"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x483131, "8bbeb8310000"), (0x484A6C, "899eb8310000"),
                                 (0x483EAC, "896f0c"), (0x483EC9, "8a863a2d0000"),
                                 (0x483EE6, "2bc3"), (0x483EE9, "2bc2"), (0x483EEB, "d1f8"),
                                 (0x48323F, "e84cb5ffff"), (0x483244, "8b8e80300000"),
                                 (0x483252, "e85920fdff"), (0x4098F0, "c3")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_frame_offsets_and_release_order(self):
        self.assertEqual(sha256(self.native_bytes(0x4552B0, 622)).hexdigest(),
                         "73d6766a4c337f658681ca15c8e5f715b1e0bde5988664c73563d868008b3d75")
        for address, encoded in ((0x4552BE, "e8bdccffff"), (0x4552D9, "e8f2d5ffff"),
                                 (0x455362, "c1f808"), (0x455379, "0fbfd1"),
                                 (0x455381, "2bea"), (0x45540F, "e86cd1ffff"),
                                 (0x455448, "e8b3d2feff"), (0x45551B, "c21000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_sprite_selector_and_suitable_peer(self):
        for address, length, digest in (
            (0x4B6950, 425, "f075091ad436e852b2c1ba26f0a08e2ef625e942603d8c81253c8d32aff027ee"),
            (0x4B8F80, 612, "843cfa21203240861f184e9cb6d092a45297261e13195e08e2be29f45858978c"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x4B699B, "8b1560a86600"), (0x4B69A8, "8b3d5ca86600"),
                                 (0x4B69B2, "6639b594360000"), (0x4B69D9, "8b0487"),
                                 (0x4B8FC7, "ff9020040000"), (0x4B8FE8, "8b86dc3c0000"),
                                 (0x4B904C, "ff9238010000"), (0x4B905A, "8b442410"),
                                 (0x4B9153, "8b4c240c"), (0x4B91B4, "ff5208"),
                                 (0x4B91C6, "e815aefaff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual([slots[index // 4] for index in (0x118, 0x424)], [0x4B6950, 0x4B8F80])

    def test_tug_native_raw_modification_dispatch(self):
        for address, length, digest in (
            (0x450B30, 119, "4874823e2ea160146558a91afb859952364a682bb9f35c80f0795b808edc2f0f"),
            (0x45BA30, 261, "c4ffb8cb2bb9f8027ec78262ee92b9daabb2a95f055feafca337907769e6933f"),
            (0x4606C0, 261, "d627b120c48ce0f21d55d483ee62d9100ea3a7ca0be21fae8e8838532dc32dd9"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x450B87, "8b460c"), (0x45BA39, "e802010000"),
                                 (0x45BA7E, "51"), (0x45BB10, "e85b53ffff"), (0x4607BB, "e80005ffff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_move_and_project(self):
        for address, length, digest in (
            (0x450E70, 348, "1a590031b31e0a11ac87cf901aa9a8444ada9ee7fa97270c843bb064c45b6f89"),
            (0x450CC0, 429, "f721036edb8a43bd270ba61c3b3d875f91b1d62b805edf929bc55d84ef122b2b"),
            (0x456070, 249, "30b115bde6c9a54c01fc7a134e906d3a9474cccd4040eb48924f94c171049b42"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x450F45, "e826510000"), (0x450F5A, "6601544f0e"),
                                 (0x450D66, "8bbb50010000"), (0x450DA6, "0fafd6"),
                                 (0x450DB7, "668911"), (0x450E1B, "8b9184010000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_species_alignment(self):
        for address, length, digest in (
            (0x45BB40, 410, "83e1dfa88578fa97c07303b968a1684cb64d3c69b8156e4944bd34c5b59008b1"),
            (0x4607D0, 416, "171ef4492915d701e1ee651ef64b68bf2a7c06e50a85307b492d99bf9378c64e"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x45BBF3, "d9f3"), (0x45BC8E, "81faf4010000"),
                                 (0x45BCA0, "c704130f270000"), (0x460842, "0fbfb0f8010000"),
                                 (0x460924, "81faf4010000"), (0x45E62B, "a320326600"),
                                 (0x4633EB, "a3d0326600")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        for address, value in ((0x5A7678, 256.0), (0x5A9570, 0.5), (0x5A9578, 0.0),
                               (0x5A9620, math.tau), (0x5AA2F0, math.tau)):
            self.assertEqual(self.native_bytes(address, 8), struct.pack("<d", value))

    def test_tug_native_raw_body_and_legs(self):
        for address, length, digest in (
            (0x45D8C0, 818, "9450a0348ce90132ea7dc357f2b38dd300d991a2d8462eeb96a08d513c872751"),
            (0x4625F0, 809, "a15df61889ec7b75868d7f43a0a60d249f03d5222cf021dda15fc7a90d29493e"),
            (0x45CAB0, 3593, "d8870d4382cc018d8e745fd48c0886876e9963a4461640ff51ca0923505bec47"),
            (0x4617B0, 3645, "0646a18b3600555d248932416815733c7ef29cec26fbffcb2daef4742bc63d2e"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)

    def test_tug_native_raw_face_and_head(self):
        for address, length, digest in (
            (0x45DC00, 707, "c3e8d43498e77ce720f1c1aaaf42c3de576d330c2326188f728550473d93f174"),
            (0x462920, 635, "1384b2b571ef90e7eac9cb18c18211c3a23081ec5283b2df0beefbecb5b00a79"),
            (0x45DED0, 408, "36d1241b4a5ade046d13a9fedcd77e28b390ab36d38a9cd7f465dc90b73b4dfa"),
            (0x462BA0, 408, "5ed579d4f0d3b902d45f7f458136b2829c2012f5d28f239f6651a0a1e9138b1a"),
            (0x45E7A0, 41, "12b487d85d3a98eec99c4ccf6aedd5b8932ea620f9b6478c65bdbf3de76c24d7"),
            (0x5AAA98, 168, "5f7e15a0fa9097a974fb7aa29577af3503a50b2bf8c6af86e014f1e1aed64aa6"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x45DC70, "662bbe80010000"), (0x45DCF0, "f7f9"),
                                 (0x45DE7B, "6a41"), (0x45DE88, "6a41"),
                                 (0x462B53, "6a41"), (0x462B60, "6a41"),
                                 (0x45DEF9, "2b9af0180100"), (0x45DF78, "8a14c59caa5a00"),
                                 (0x45E01B, "8b9550010000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        flags = [self.native_bytes(0x5AAA9C + area * 8, 1)[0] for area in range(21)]
        self.assertEqual(flags, [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1])

    def test_tug_native_raw_ears_and_feet(self):
        for address, length, digest in (
            (0x45E070, 393, "33c6ed611ab4035faad4cf4b323bd914f3baebf90f3067dd4b0f7bfa387e40c6"),
            (0x462D40, 666, "92d4244a8093829f23a04345e3485e76c64d3fdc291b1669e16b580c310cf2be"),
            (0x45E200, 985, "a9dacc5f7c019179e5cde2015b400db987dd2ba59a98e3d32302d5f4bcad0eee"),
            (0x462FE0, 949, "896255dbfeb0b10e7b7ed179f9d6771a6c0caf203a39b3eab2a428caa2205598"),
            (0x45E6C0, 149, "94956e0a771faa0af9b818685fb5d89f6d6416f82a67299d228256589e0409d0"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x45E21C, "8b8af8180100"), (0x45E283, "0fbf88cc000000"),
                                 (0x45E28A, "668b98f4000000"), (0x463063, "0fbf8858010000"),
                                 (0x46306A, "668b9880010000"), (0x45E6E8, "2bd0"),
                                 (0x45E6EF, "0fafd3"), (0x45E72B, "668b7604")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_first_time_base_sizes(self):
        self.assertEqual(sha256(self.native_bytes(0x450BB0, 265)).hexdigest(),
                         "42400b3a0cfc1625ee350294e4bcbcc76f19e5cbf15a89e2906385195d9cdffa")
        self.assertEqual(sha256(self.native_bytes(0x5AAA98, 168)).hexdigest(),
                         "5f7e15a0fa9097a974fb7aa29577af3503a50b2bf8c6af86e014f1e1aed64aa6")
        for address, encoded in ((0x450BB0, "8b8184010000"), (0x450BC2, "8b410c"),
                                 (0x450C05, "8a04d59caa5a00"), (0x450C17, "0fafd7"),
                                 (0x450C26, "8916"), (0x450C28, "8b8150010000"), (0x450CB8, "c3"),
                                 (0x453F50, "0fbf30"), (0x453F53, "8931"), (0x453F7D, "e82eccffff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_fatness_offsets(self):
        self.assertEqual(sha256(self.native_bytes(0x456F30, 191)).hexdigest(),
                         "711c85c07fd00ce9c1a875a57bb076866b396cec628ca4991530e62fa52759ae")
        for address, encoded in ((0x456F42, "8a442418"), (0x456F99, "8b9184010000"),
                                 (0x456FC9, "c1fa04"), (0x456FEC, "c20800")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_cartesian_pose_stages(self):
        for address, size, expected in (
            (0x4566D4, 955, "eded2874e13078ed84e10c3b683aa71d84282bf399160d7c021e2c3c050ddbc6"),
            (0x456170, 289, "649aaff79cc186ab6abcc64f246b3d53f4f76aa4641ccd52873a3411cc48ea2c"),
            (0x4562A0, 384, "16b50cf6bd4ca4e622e72811a5bb412781bc5b4c5259db685b505fccbdcd6623"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x456723, "66894604"), (0x4567F2, "e879f8ffff"),
                                 (0x456A26, "e845f7ffff"), (0x456A87, "e814f8ffff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_cat_leg_extensions(self):
        self.assertEqual(sha256(self.native_bytes(0x45BCE0, 3533)).hexdigest(),
                         "622c384f9c9e494b5787e03affee19f9e01e273a29f08bfae580670cfecd6d7b")
        for address, encoded in ((0x45BD26, "8bba44050000"), (0x45BD32, "0fbf87fa000000"),
                                 (0x45BE4E, "d9fa"), (0x45BF04, "0fafc2"), (0x45BF08, "f7f9"),
                                 (0x45BFCC, "6689570a"), (0x45BFF0, "8b06"), (0x45C022, "8b06"),
                                 (0x45C3CC, "6601411e"), (0x45C751, "e8aa210000"),
                                 (0x45C76D, "e85e200000"), (0x45C7C1, "e83a200000"),
                                 (0x45C8CF, "e88c1f0000"), (0x45C910, "e84b1e0000"),
                                 (0x45CA88, "6a41"), (0x45CA95, "6a41"), (0x45CAAA, "c20c00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_dog_leg_extensions(self):
        self.assertEqual(sha256(self.native_bytes(0x460970, 3644)).hexdigest(),
                         "c45460f637693b68082ff588c4cd9f5c1dee72d638500174c34a8511065b7404")
        for address, encoded in ((0x4609B6, "8bba44050000"), (0x460AF0, "d9fa"),
                                 (0x460BA6, "0fafc2"), (0x460BAA, "f7f9"), (0x460C9B, "8b06"),
                                 (0x460D0B, "8b3e"), (0x46106E, "660181ea010000"), (0x46118D, "8b0e"),
                                 (0x461451, "e87ad3ffff"), (0x4615F5, "e866d1ffff"),
                                 (0x46178A, "e8d1cfffff"), (0x461797, "e8c4cfffff"), (0x4617A9, "c20c00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_species_pose_mods(self):
        self.assertEqual(sha256(self.native_bytes(0x450FD0, 93)).hexdigest(),
                         "ffefa77b7a7338f837d7e2b178ee93b1e1140f724a9dcadebefb560508c77604")
        for address, encoded in ((0x450FD0, "8b410c"), (0x450FD4, "8b9084010000"),
                                 (0x450FDA, "8b4218"), (0x450FDE, "7428"), (0x450FE1, "7546"),
                                 (0x450FE7, "8b5004"), (0x450FEE, "8b7008"), (0x450FF3, "7434"),
                                 (0x450FFF, "e86cf90000"), (0x451005, "c20800"), (0x451018, "740f"),
                                 (0x451024, "e8b7ac0000"), (0x45102A, "c20800")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_frame_composition(self):
        for address, size, expected in (
            (0x455520, 1017, "41b1ea1025bda1fb43c985c5b600cf422b5961baabb4e78ceb4f223c187502d0"),
            (0x455920, 1872, "f8334974376b782f5829d3697dab224c5a5849cca7707d939d1a71e44371e569"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x455573, "f3a5"), (0x455593, "f3a5"), (0x45559A, "f3a4"),
                                 (0x4555E4, "e8e7d2ffff"), (0x455637, "8b10"), (0x455648, "668b4008"),
                                 (0x4558CF, "c20800"), (0x455916, "c20800"), (0x455942, "e839380c00"),
                                 (0x455955, "e836c60200"), (0x455B00, "837c817410"),
                                 (0x455BFD, "e86e040000"), (0x455D58, "e813030000"), (0x455E1C, "890a"),
                                 (0x455ED4, "668974500e"), (0x456021, "c21000"), (0x45606D, "c21000"),
                                 (0x519180, "c20800"), (0x481F9B, "f3ab")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_cartesian_pose_cache(self):
        for address, size, expected in (
            (0x4564B0, 264, "812de352f6cb3a837dae37726350cdfd8ad1eb648a09332c58ccae65c288d20f"),
            (0x456733, 69, "7f53c0a7cbe0df304dec1ad1fc6661dda5d16a124437d8da3a032553605117c4"),
            (0x456E54, 218, "1375bae8e484c6536d7d97031e25f5918b742f794b8dc4a79fe973e4b39c5c7f"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x456519, "f3a7"), (0x45657B, "f3a5"), (0x45657D, "8990e4000000"),
                                 (0x456590, "e84b490000"), (0x4565A0, "e8dbb80200"),
                                 (0x4565AE, "c7802001000001000000"), (0x456742, "0fbf11"),
                                 (0x456D99, "898f14010000"), (0x456DFB, "66890f"), (0x456E54, "8b1b"),
                                 (0x456EDA, "e8a1b6ffff"), (0x456F12, "e8e9b7feff"),
                                 (0x456F1D, "e8deb7feff"), (0x456F2B, "c20400")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_ball_state_capacity(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        self.assertEqual(sha256(self.native_bytes(0x42E0B0, 55)).hexdigest(),
                         "c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0")
        for address, encoded in (
            (0x42E0B3, "8b4108"), (0x42E0BE, "d1e0"), (0x42E0C4, "83f801"),
            (0x42E0CB, "7c04"), (0x42E0D1, "8b4c240c"), (0x42E0D7, "3bca"),
            (0x42E0D9, "7e04"), (0x42E0DF, "8b00"), (0x42E0E4, "c20400"),
            (0x4512DC, "8b4308"), (0x4512DF, "8b7704"), (0x4512E8, "7e10"),
            (0x4512ED, "e8becdfdff"), (0x4512F5, "e8469f0000"),
            (0x45AEF7, "03c0"), (0x45AF10, "7c04"), (0x45AF18, "7e04"),
            (0x45AF23, "e818030000"), (0x45B24D, "894608"), (0x45B250, "c1e004"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_retained_vector(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for address, size, expected in (
            (0x45AEE0, 261, "c4e27180a2ff060422c3d9a8cdd321e82aa4f39c10f5155b24942fb56ca8e767"),
            (0x45B240, 210, "e5b8b85fc73f77ddd5f3bed8f3c54b884deef79dae8e2a687c9c2f58abd96ad6"),
            (0x45B1F0, 77, "b6bd8e6bd5ae83e52cd76eea84799cda1f3f3d9b8bd113118965d1b66e50c90d"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x45AEED, "8b7804"), (0x45AEF7, "03c0"),
                                 (0x45AF71, "8b5d00"), (0x45AF74, "897d04"), (0x45AF77, "8b30"),
                                 (0x45B24D, "894608"), (0x45B25D, "8b4e04"), (0x45B263, "8906"),
                                 (0x45B26E, "8b4604"), (0x45B2DD, "8b4604"), (0x45B209, "f3ab"),
                                 (0x45B222, "895208"), (0x45B225, "895204"), (0x45B228, "894a0c"),
                                 (0x45B22B, "c702a0945a00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_retained_destruction(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        self.assertEqual(sha256(self.native_bytes(0x45B450, 0x45B4B1 - 0x45B450)).hexdigest(),
                         "7c3ef3ab674341eeb71babde2b6590dccf42bd23c5ca9158b7b630b688dfa6d1")
        for address, encoded in (
            (0x45B453, "8b4f10"), (0x45B45B, "c700ac765a00"),
            (0x45B478, "8b4704"), (0x45B47C, "8b37"), (0x45B48F, "ff5208"),
            (0x45B499, "8b07"), (0x45B4A1, "e83a8b0000"), (0x45B4A9, "c70700000000"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_reference_link(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for address, size, expected in (
            (0x481E80, 75, "a704f40939c187063bebeb3e2fcb5bca50b2b0a602c61612241d23aed18b3743"),
            (0x403300, 35, "72839e247b3de61ef26722cdd9cb0ddf7bac4c2347f312892867ed02d388dad3"),
            (0x406470, 47, "558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e"),
            (0x4929B0, 30, "2ae0fc2d74c586e9f4ea2e7d22f9c17bbe008b095ba5a04736637c6051ebea65"),
            (0x4ACBF0, 35, "a0cd709258c2765ab5b4019bbd4d0f2f7182a5d450c4791ada2d9b63f9f94e6c"),
            (0x4032E0, 29, "fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889"),
            (0x4098F0, 1, "ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e"),
            (0x463FE0, 13, "4726aaff10c190014e9717755951bcff4bd975aac582391c78bb14f76d3aa52c"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x481E8A, "7439"), (0x481E96, "895008"), (0x481E9F, "895004"),
                                 (0x481EC2, "ff5004"), (0x40330A, "ff10"), (0x403313, "894e04"),
                                 (0x403316, "897108"), (0x40331C, "897004"), (0x406493, "ff520c"),
                                 (0x406496, "c7460c00000000"), (0x4ACBF3, "c701ac765a00"),
                                 (0x4929B3, "e838a20100"), (0x4929B8, "f644240801"),
                                 (0x4929C0, "e81b16fdff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_cartesian_buffers(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for address, size, expected in (
            (0x45ADA0, 32, "f699cfcd971a0890b5730b9ec59856139f2c3b4490b713b5d66e910d024b5b76"),
            (0x45ADF0, 226, "1fd2c3728b381b1bf3ee8b721a68acb78fb63219726e528be927d5b37157447e"),
            (0x45B0B0, 34, "a5effc7f8825482e90f168d956034b85cb6988b70a190895c055ca12a3350138"),
            (0x406510, 28, "4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x45AE39, "894608"), (0x45AE4A, "8906"),
                                 (0x45AE71, "8b2f"), (0x45AE74, "892b"), (0x45AE76, "8b6f04"),
                                 (0x45AE79, "896b04"), (0x45AE7C, "668b7f08"), (0x45AE80, "66897b08"),
                                 (0x45AE96, "e8e5e20b00"), (0x519180, "c20800"),
                                 (0x45AEA0, "e86bb6faff"), (0x45AEC5, "897e04"),
                                 (0x45ADB3, "f3ab"), (0x45B0C5, "f3ab"),
                                 (0x45ADBA, "f3aa"), (0x45B0CC, "f3aa")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_ball_frame_destruction(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        self.assert_native_export(1511, "??1XBallz@@UAE@XZ", 0x453BD0)
        # BallFrame lifetime is inline in XBallz, not a separately exported destructor.
        for start, end, expected in (
            (0x453BD0, 0x453DE3, "a14d253661df7f2b2fb9abd0add36b8d768914a60c1f9ff9ded550d1f24755f6"),
            (0x453C0B, 0x453C85, "4fc81230921a1872bbd964cc5a64ca8deffba5846edd0dbc17049122f7d962a1"),
            (0x453C23, 0x453C68, "69786cfdccdd4d5b4c83a45ae600f38a69c93d47d07b3c553193aa12b7964b3c"),
            (0x406510, 0x40652C, "4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569"),
            (0x45B430, 0x45B44E, "f231b4344b8f75f7ac16c27167afbde8debb79b3754b682c84313d052d2fa453"),
            (0x519180, 0x519183, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)
        for address, encoded in (
            (0x453C0B, "8d9dcc100000"), (0x453C19, "8b3b"), (0x453C23, "8b8748050000"),
            (0x453C32, "8b06"), (0x453C3A, "e841550c00"), (0x453C40, "e8cb28fbff"),
            (0x453C45, "8b8ff4000000"), (0x453C57, "6a01"), (0x453C59, "e8d2770000"),
            (0x453C5E, "c787f400000000000000"), (0x453C69, "e872030100"),
            (0x453C71, "c70300000000"), (0x406515, "8b06"), (0x40651C, "e8bfda0500"),
            (0x406524, "c70600000000"), (0x45B433, "e818000000"),
            (0x45B438, "f644240801"), (0x45B440, "e89b8b0000"), (0x519180, "c20800"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_frame_cache_scratch_destruction(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        # Verified XBallz scratch tail only; subsequent vectors and base teardown are separate.
        self.assertEqual(sha256(self.native_bytes(0x453C85, 0x453CB8 - 0x453C85)).hexdigest(),
                         "68ed785d74f6f799ed8c6587cc7e99ef0ed9209f46973c6bec145f93c11644fc")
        for address, encoded in (
            (0x453C85, "8b8d307b0000"), (0x453C8B, "85c97405"),
            (0x453C8F, "e86ceafeff"), (0x453C94, "8b8d307b0000"),
            (0x453C9A, "85c97410"), (0x453C9E, "8b116a01ff12"),
            (0x453CA4, "c785307b000000000000"), (0x453CAE, "c785347b000000000000"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_cartesian_invalidation(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for address, size, expected in (
            (0x4545B0, 39, "e851971d5d5f71dbf9f963eb4b175865de6eb8779089514cf2e8411f9f828b75"),
            (0x4544B0, 185, "33a4ec3f4ec78b687051ae324cc82292ca72b3840bf991a3b57607eb136f76f6"),
            (0x454523, 38, "fb0b8583a508fe58ecf4b0a1e51341d068173d744fd2283e77dff0a7e14006a6"),
            (0x454570, 55, "827494def489be6373ae50483d841b258d7e6ec8da08b3811d9410ef0e2e1c95"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x4545B0, "81c1cc100000"), (0x4545B6, "ba04000000"),
                                 (0x4545BB, "8b01"), (0x4545BD, "83c104"), (0x4545C0, "83c010"),
                                 (0x4545C3, "4a"), (0x4545C4, "c7802001000000000000"),
                                 (0x4545CE, "c700ffffffff"), (0x4545D4, "75e5"), (0x4545D6, "c3"),
                                 (0x454573, "e868faffff"), (0x45457C, "e89ffbffff"),
                                 (0x454597, "89b020010000"), (0x45459D, "c700ffffffff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_geometry_rebuild(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for start, end, expected in (
            (0x4544B0, 0x454569, "33a4ec3f4ec78b687051ae324cc82292ca72b3840bf991a3b57607eb136f76f6"),
            (0x454570, 0x4545A7, "827494def489be6373ae50483d841b258d7e6ec8da08b3811d9410ef0e2e1c95"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)
        for address, encoded in (
            (0x4544B8, "e8d3e1ffff"), (0x4544BD, "8b7f04"), (0x4544CA, "898684010000"),
            (0x4544D0, "e8dbd4ffff"), (0x4544D5, "8bbe84010000"), (0x4544E0, "8d8fbc080000"),
            (0x4544E6, "e8b5670000"), (0x4544EB, "8b8e50010000"), (0x4544F1, "894f08"),
            (0x4544FD, "e83ee1ffff"), (0x454504, "c7868001000050316600"),
            (0x45450E, "e89dc6ffff"), (0x454515, "e8c6faffff"), (0x45451E, "e8fdfbffff"),
            (0x454537, "c7802001000000000000"), (0x454541, "c700ffffffff"),
            (0x454549, "8b460c"), (0x45454C, "8b8884010000"), (0x454552, "8b8918320000"),
            (0x45455F, "e81c46fdff"), (0x454566, "c20400"),
            (0x454573, "e868faffff"), (0x454578, "6a01"), (0x45457C, "e89ffbffff"),
            (0x454581, "8d8ecc100000"), (0x454597, "89b020010000"),
            (0x45459D, "c700ffffffff"), (0x4545A6, "c3"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_added_ball_initialization(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for start, end, expected in (
            (0x453FE0, 0x4540D1, "2367e9c46dbb914b570cf59ce4b12e9c849bfd9a6c941cffcaa4dc213724a856"),
            (0x4545E0, 0x454907, "dc2d52fb2f94f2c7a6c3747adc5ccb9a11f2422934a604a9b74ea652295ca5de"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)
        for address, encoded in (
            (0x453FF4, "c7868809000064000000"), (0x453FFE, "f3ab"),
            (0x454067, "896908"), (0x45406A, "896904"), (0x45406D, "8929"),
            (0x45407E, "8b03"), (0x454087, "8b8684010000"), (0x4540AE, "3d00020000"),
            (0x4540BC, "e81f050000"), (0x4540C7, "e8642e0000"),
            (0x45462E, "89bec0100000"), (0x4547A5, "8902"), (0x4547D3, "8996c0100000"),
            (0x45488E, "c686e878000001"), (0x4548F2, "8986c4100000"), (0x4548F8, "898ec8100000"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_ball_frame_construction(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for start, end, expected in (
            (0x451510, 0x45163C, "d4932f1eca732eda0db6eec8bc7b44ac160681f05dfb1b166eb6066e5d7a342e"),
            (0x45AD40, 0x45AD56, "aef90d5f35929fd4ac89fa88fc51298be794f683e3d704ae041fb050ab326a5e"),
            (0x45AD60, 0x45AD9C, "b7323af3ff063770aa033c137ce40d4143baab8fb8dbc59bd9e99f9fa150f7a0"),
            # XBallz is identified in full; the port executes only the two disjoint preludes.
            (0x453920, 0x453BA1, "b83c6abd604c5595195f594ca952d854046b4c64c22c98a7e4661be876bc6a55"),
            (0x4539F4, 0x453A23, "0c08698768eb3e29cc628e68d8c05f026392e493bba7213327e4e53cb7dfab7e"),
            (0x453AFB, 0x453B12, "7625c93ac8541c31e2843da6c8f3c63b27bb76b744aabd44c66013be7ac7a602"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)
        for address, encoded in (
            (0x451539, "89abe4000000"), (0x451570, "e8cb970000"), (0x451588, "f3ab"),
            (0x451592, "e8c9970000"), (0x45159D, "e8de080300"), (0x4515A2, "c783a0000000feffffff"),
            (0x4515D8, "898644050000"), (0x451616, "f3ab"), (0x45161D, "f3aa"),
            (0x451623, "899648050000"), (0x45AD42, "894008"), (0x45AD45, "894004"),
            (0x453A06, "898ecc100000"), (0x453A1D, "898ed8100000"), (0x453B0C, "899e347b0000"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_ball_state_construction(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        self.assert_native_export(2874, "?Clear@BallState@@QAEAAV1@XZ", 0x451110)
        self.assert_native_export(47, "??0BallState@@QAE@XZ", 0x451190)
        self.assert_native_export(1058, "??1BallState@@QAE@XZ", 0x451280)
        for start, end, expected in (
            (0x451110, 0x451188, "885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6"),
            (0x451190, 0x451277, "352e391c6d30a0475de5a9e4011f891250fb57bc250de63029063accf1fbd5b2"),
            (0x451280, 0x4512AB, "23eb1fb6aed2ef586d354e9cea3a356833f0fc224254f0653daa253feb47115a"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)
        # BallState clears 77 DWORDs, restores retained e4, and sets a0=-2, not identity scales.
        for address, encoded in (
            (0x451125, "f3ab"), (0x451127, "899de4000000"), (0x451142, "ff5208"),
            (0x451178, "c785a0000000feffffff"), (0x4511AF, "899de4000000"),
            (0x4511B5, "e8362e0100"), (0x4511D4, "e8172e0100"), (0x4511E1, "894008"),
            (0x4511FE, "f3ab"), (0x451200, "89b5e4000000"),
            (0x45125D, "c785a0000000feffffff"), (0x451290, "e8bba10000"),
            (0x451296, "e8452d0100"), (0x45129E, "c787e400000000000000"),
            (0x4565B8, "8b1352e8c0b9ffff"),
        ):
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(encoded)
                self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_native_ball_state_copy_construction(self):
        self.assert_native_export(46, "??0BallState@@QAE@ABV0@@Z", 0x4513B0)
        for start, end, expected in (
            (0x4513B0, 0x45150A, "73da1c254fb299c46cae8b7ab2c961a11aa1c4042a230877dca583c397497a87"),
            (0x45B0E0, 0x45B1EA, "fed767c05ba06a708738ac7e63ca710610fefd0f4e2c1e4344125e276eed0d0e"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)
        for address, encoded in (
            (0x4513D6, "89b5e4000000"), (0x4513DC, "e80f2c0100"),
            (0x4513FB, "e8f02b0100"), (0x451408, "894008"),
            (0x45140B, "894004"), (0x45140E, "89700c"), (0x451411, "c700a0945a00"),
            (0x451428, "899de4000000"), (0x451436, "f3a5"),
            (0x451438, "899de4000000"), (0x45143E, "8bb8e4000000"),
            (0x45144E, "e88d9c0000"), (0x451469, "e8829d0000"),
            (0x451481, "e89a950900"), (0x451486, "8b2b8973048b3f"),
            (0x45149F, "e8dc090300"), (0x4514D6, "89410c"),
            (0x4514EE, "ff5204"), (0x45B0F6, "d1e0"),
            (0x45B121, "894608"), (0x45B12E, "e8bd8e0000"),
            (0x45B139, "8906"), (0x45B1C8, "ff5208"), (0x45B1D8, "e8038e0000"),
        ):
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(encoded)
                self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_native_ballz_frame_allocation_bodies(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        self.assert_native_export(6320, "?SetupBallzCache@XBallz@@QAEXXZ", 0x4542E0)
        for start, end, expected in (
            (0x4542E0, 0x4544AE, "0473a79c587ce872f29fbbf20a75a043ce5570f3887f9ea5bba4924fe94b7281"),
            (0x451110, 0x451188, "885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6"),
            (0x48D270, 0x48D29B, "5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)

    def test_tug_native_ballz_frame_allocation_publication_and_scratch(self):
        # Four separate frames; retained state precedes Cartesian capacity and publication.
        for address, encoded in (
            (0x454302, "8d86cc100000"), (0x454308, "c744241404000000"),
            (0x454314, "6850050000"), (0x454335, "8b9e50010000"),
            (0x45433E, "6a1c"), (0x454361, "e80a8f0300"),
            (0x45437E, "89b7e4000000"), (0x454384, "e887cdffff"),
            (0x454389, "8d83bd010000"), (0x45439D, "c70600000000"),
            (0x4543A6, "c7460400000000"), (0x4543AD, "894608"),
            (0x4543BA, "c707ffffffff"), (0x4543C0, "c7853001000000000000"),
            (0x45442B, "8928"), (0x45443D, "0f85d1feffff"),
            (0x454443, "6a20"), (0x454461, "e81ad5feff"),
            (0x45446A, "8986307b0000"), (0x454472, "6a00"),
            (0x454474, "68ba030000"), (0x454483, "ff5204"),
            (0x454486, "8b8e307b0000"), (0x45448C, "6a016a00"),
            (0x454490, "e81be2feff"), (0x454499, "8986347b0000"),
        ):
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(encoded)
                self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_native_init_ballz_cache_call_order(self):
        self.assert_native_export(5157, "?InitBallz@XBallz@@QAEXPBDPBVLinez@@0@Z", 0x453E50)
        # Cache allocation follows 450bb0 and precedes added balls and textures.
        for address, target in (
            (0x453F7D, 0x450BB0), (0x453F84, 0x4542E0),
            (0x453F8B, 0x453FE0), (0x453F94, 0x454120),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, 5),
                                 b"\xe8" + struct.pack("<i", target - address - 5))

    def test_tug_native_biorhythm_fatness_scheduling(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        self.assertEqual(sha256(self.native_bytes(0x51E638, 0x51E6F4 - 0x51E638)).hexdigest(),
                         "236540092f8cf97205fb0e3264c0ad76972c2433002dd1bdd12e482d778ee89f")
        # Unchanged nutrition skips SetFatness; this block contains no cache invalidation.
        for address, encoded in (
            (0x51E64A, "ff520c"), (0x51E657, "0f8497000000"), (0x51E667, "89be483e0000"),
            (0x51E66D, "ff9010040000"), (0x51E67F, "ff9210040000"), (0x51E6E7, "53"),
            (0x51E6EF, "e83c88f3ff"), (0x5BF278, "00000000000049c0"),
            (0x5A9608, "0000000000004940"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5BF278, 8))[0], -50)
        self.assertEqual(struct.unpack("<d", self.native_bytes(0x5A9608, 8))[0], 50)

    def test_tug_native_frame_bounds(self):
        for address, size, expected in (
            (0x456C6C, 488, "a4bd6d169278e32b7dce657d3b02dd7eea91858f8b617cc0888a3b20958891a3"),
            (0x456EC4, 17, "18dde66109b44a10f6b56a9b71c0c480688f98ce835b37ccf5d08517d0087a42"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x456C78, "0f8e46020000"), (0x456CA9, "7c19"),
                                 (0x456CBE, "0f8e91000000"), (0x456CD6, "757d"), (0x456CE6, "0fbf10"),
                                 (0x456D85, "0f8c18ffffff"), (0x456DE5, "89930c010000"),
                                 (0x456DFB, "66890f"), (0x456E03, "66894f02"), (0x456E0C, "66897704"),
                                 (0x456E10, "66894f06"), (0x456E14, "66895708"), (0x456E18, "6689470a"),
                                 (0x456E1C, "898728010000"), (0x456E34, "89b314010000"),
                                 (0x456E3A, "2bc6"), (0x456E48, "89831c010000"),
                                 (0x456EC4, "8b4c2444"), (0x456ED0, "e9bafeffff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_initial_frame_sizing(self):
        self.assertEqual(sha256(self.native_bytes(0x456A8F, 457)).hexdigest(),
                         "a5bd5fd65f0a19d2cfd2f313c1352cc3c60f4c7dbdc605134545aba31f546267")
        for address, encoded in ((0x456C07, "668902"), (0x456C0A, "8b9744050000"), (0x456C52, "0f8cb1feffff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_dynamic_ball_sizes(self):
        self.assertEqual(sha256(self.native_bytes(0x457010, 383)).hexdigest(),
                         "35638411b18f89b28baf89e0c811cfe5a901ac0ede2b3d6ca4e8c405e4eccaff")
        for address, encoded in ((0x457106, "8b941044510100"), (0x457124, "c1ff08"), (0x45718C, "c20c00")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_memory(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for address, size, expected in (
            (0x441980, 86, "aa6f28b4d1d7a1f5ef906033d32a8996f9abddadda8a59ca2c21632ba27693d7"),
            (0x441B20, 189, "e8a2c0d1b867b8b7f9da0847a6d7cb5428b0c9aea9678be170a02efd9218334b"),
            (0x4426B0, 73, "51e160e04b90bbbd96a1695d223f1dff66a5dc116cfbfac6112392c6829e2ed1"),
            (0x4783F0, 6, "103c8e8f2c67d40ae19a57278377ec4ca48b525da4beff59a8efbdfb1285b967"),
            (0x5A8BAC, 12, "4ef95ffc840c7c15aa7c852c4735d06da2805ddf199fa51f0f0134f7d9fabf7d"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), expected)
        for address, encoded in ((0x441986, "c706ac8b5a00"), (0x441998, "885e10"),
                                 (0x4419A7, "e8446a0300"), (0x4419BD, "ff5008"),
                                 (0x441B33, "ff5008"), (0x441B6A, "ff15b0715a00"),
                                 (0x441B72, "894618"), (0x441B77, "ff15d4715a00"),
                                 (0x441B98, "c705c096660001000000"), (0x441BD4, "896e08"),
                                 (0x4426C4, "89560c"), (0x4426CA, "7f26"),
                                 (0x4426CD, "ff15b4715a00"), (0x4426D5, "894604"),
                                 (0x4426EF, "89460c")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_memory_destruction(self):
        self.assertEqual(sha256(self.native.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        self.assert_native_export(1526, "??1XMemory@@UAE@XZ", 0x441A60)
        self.assert_native_export(6619, "?XUnlock@XMemory@@QAEXXZ", 0x442700)
        for start, end, expected in (
            (0x4419E0, 0x441A5A, "08684e086766234b5315159f3edced945108016922c710118d1a75c29ac0cc4c"),
            (0x441A60, 0x441AC6, "1e3175b70f7833ae70268b6386c1edef1f48f1b5c3bc4e124054bfaa38478e2b"),
            (0x442700, 0x442721, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01"),
            (0x463FE0, 0x463FED, "4726aaff10c190014e9717755951bcff4bd975aac582391c78bb14f76d3aa52c"),
            (0x5A8BAC, 0x5A8BB8, "4ef95ffc840c7c15aa7c852c4735d06da2805ddf199fa51f0f0134f7d9fabf7d"),
        ):
            with self.subTest(start=hex(start), end=hex(end)):
                self.assertEqual(sha256(self.native_bytes(start, end - start)).hexdigest(), expected)
        for address, encoded in (
            (0x4419E9, "c706ac8b5a00"), (0x441A24, "ff15d0715a00"),
            (0x441A43, "f644240c01"), (0x441A48, "740956e890250200"),
            (0x441A53, "8bc65f5ec20400"), (0x463FE0, "8b44240450ff15f0735a0059c3"),
            (0x5A8BAC, "e0194400201b4400d01a4400"),
            (0x441A69, "c706ac8b5a00"), (0x441A7B, "8b1dac715a00"),
            (0x441A8E, "897e04"), (0x441A92, "ffd3"), (0x441AA4, "ff15d0715a00"),
            (0x441AAA, "897e18897e08897e0c"), (0x441ABC, "6a01ff12"), (0x441AC0, "897e1c"),
            (0x44270A, "89410c"), (0x442712, "c7410400000000"), (0x44271A, "ff15ac715a00"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_frame_acquisition(self):
        self.assertEqual(sha256(self.native_bytes(0x451F80, 1522)).hexdigest(),
                         "bf5f82eeed0ba07eedaa1cae67f8c28e58f3e1b036f2355dc4dbe569f67413aa")
        for address, encoded in ((0x452148, "e893fbfeff"), (0x452161, "e84a05ffff"),
                                 (0x452246, "663d0f00"), (0x4523B6, "e875e7ffff"),
                                 (0x4523D5, "8bb4b196040000"), (0x452558, "e8a301ffff"),
                                 (0x45234C, "e8af03ffff"), (0x452440, "a3c4966600"),
                                 (0x4524A0, "8915c0316600")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_frame_release(self):
        self.assertEqual(sha256(self.native_bytes(0x452580, 188)).hexdigest(),
                         "6aa509a95a8c5c90cb80eafe2b1bc90005cb8db605dad6c8e48365a93f6dce82")
        for address, encoded in ((0x4525AD, "8bf8"), (0x452612, "e89900ffff"),
                                 (0x452627, "e8d400ffff"), (0x45262C, "8b8f64010000"),
                                 (0x452639, "c20400")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_raw_frame_cache_groups(self):
        for address, length, digest in (
            (0x4523C1, 433, "393eaa72cd85602d7af7fb059ac158444e3811e1d01b4c7aa9254366e7b97052"),
            (0x4517B0, 58, "f5c04262a0d1917dee6884f2e07e312c3fdc8c11318ca63a8b10f2c540950a8a"),
            (0x451790, 29, "fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889"),
            (0x4518E0, 31, "bd7afcb247ec4e04136c0b401e4fafdb38dc57124706d80246e00b77a0755e4e"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x4524F1, "ff5204"), (0x4524FF, "7642"),
                                 (0x45251C, "7f07"), (0x452522, "ff5208"),
                                 (0x4517C3, "895034"), (0x45179A, "895008")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_frame_data_resolution(self):
        self.assertEqual(sha256(self.native_bytes(0x451EF0, 131)).hexdigest(),
                         "55e9a95589872e420f7695cff380e5c816101e6c5336e1065900b35918eda9b2")
        for address, encoded in ((0x451EF8, "8b9058010000"), (0x451F08, "03fa"),
                                 (0x451F0E, "8b4004"), (0x451F31, "c705c096660024000000"),
                                 (0x451F70, "c20800")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        self.assertEqual(self.native_bytes(0x63B240, 4), b"%ld\0")

    def test_tug_native_script_storage_helpers(self):
        for address, length, digest in (
            (0x4CA750, 181, "b518e5431b271ee604a7889b923330df3421d8884685a221bab77a446afa35e0"),
            (0x481FB0, 196, "f15a0b848fba6aced6ba6ba1a478d9065592c3d6c43bd48a73356a6e54fed0cc"),
            (0x481F90, 17, "4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c"),
            (0x481F80, 16, "09958bab908cdcd659b73066ca4a4b13a5b17ca57a8c642a81699b12392d6aae"),
            (0x482080, 51, "1c0f753670d571da3b779bc980adbfba8200c8a25fd067bccaf03805527838ed"),
            (0x406460, 10, "599cf05ea479e2a4ab3495dfe1f0f128b7e0dd5cc97f51df2dcbad44d7fb88a2"),
            (0x4820C0, 32, "2be1d424cf01b86aa092c6a920f81ddc3537293533226105d09c6102b0eff15e"),
            (0x49F220, 40, "e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72"),
            (0x48AD00, 30, "091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x4CA791, "894608"), (0x481FF4, "c1e005"),
                                 (0x4820A9, "f3a5"), (0x48AD1B, "c20800")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_completed_action_residency_and_unload(self):
        for address, length, digest in (
            (0x47D800, 259, "2809c4a7fe9d5f94037d3d585e3a03ede3ca832c10bd71aac0f458c28073c854"),
            (0x482A29, 284, "522a1c37f0ee3243b855379670c744c8b285f64cffb810ac39e1bd597042eea4"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x47D83F, "e83cb90900"), (0x47D85F, "8b869c330000"),
                                 (0x47D8B5, "ff5208"), (0x47D8B8, "899f7c010000"),
                                 (0x482A66, "6683781a00"), (0x482A91, "3b877c010000"),
                                 (0x482ACB, "7445"), (0x482AFC, "e8ffacffff")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_frame_data_destructor_and_unlink(self):
        for address, length, digest in (
            (0x452BD0, 30, "448351506309f8a63f3f93e28d051df3969bd19e35096233f5b20081d9f0d436"),
            (0x452BF0, 277, "cd64a00288331d82c6b4219f602a040fdd9d0bfd3512d3f4f02351fb8bd00009"),
            (0x5A94D4, 12, "79d7d110bf89236362c73a0db894e21ecbaf89f6b2c862ce108e25e85ffbb7f8"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x452BD8, "f644240801"), (0x452C42, "8db896040000"),
                                 (0x452C54, "891f"), (0x452C56, "8b865c010000"),
                                 (0x452CD5, "c706ac765a00"), (0x452CE2, "894808"),
                                 (0x452CEB, "894204"), (0x452CEE, "897608"), (0x452CF1, "897604")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_sound_playback_and_catch(self):
        self.assertEqual(sha256(self.native_bytes(0x48C040, 856)).hexdigest(),
                         "d3c74036b911a64743b1a57baaa90dea319dc19f0170f6fc3799419835c71716")
        for address, encoded in ((0x48C31D, "8b4508"), (0x48C33C, "c21000"),
                                 (0x48C38E, "c645d000"), (0x4098F0, "c3")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))
        self.assertEqual(self.native_bytes(0x63B79C, 3), b"rb\0")

    def test_tug_native_sound_name_lookup(self):
        self.assertEqual(sha256(self.native_bytes(0x48C950, 492)).hexdigest(),
                         "b355aa3a04695080de08548159d62c1cefb68750a3ceef2727224f5773116b9c")
        self.assertEqual(self.native_bytes(0x63B5A4, 2), b"\\\0")
        self.assertEqual(self.native_bytes(0x5D8A08, 16)[12:16], (0x5D8A00).to_bytes(4, "little"))

    def test_tug_native_sound_cache_and_handle_validity(self):
        for address, length, digest in (
            (0x42F520, 548, "54a242d1b2613806f47cf7105411d4fded069e93449732d0736a17e93099e847"),
            (0x42EB80, 79, "912b299c2e079e49dd8b251d52e4a59dcb82ac25cf2facccc04e7f22817a0c8b"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x42F619, "8b3d90b36500"), (0x42EBC6, "c6410800")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_primary_calls_recall_and_word_insertion(self):
        for address, length, digest in (
            (0x48330F, 70, "ea58bc01c3c3aa71c30da8f6dfd51da62c410f3c20bd98f470011de59a30b695"),
            (0x483355, 1003, "64a1195a76bc08c1103b987b7d35d14b2b3df4c262796c1b80008e812e3b9b55"),
            (0x47E6A0, 30, "d4b3128f13a0fe7c1e6239dc5b870a849c11f3af79f4e969c8ae61d3c022fd81"),
            (0x48D870, 82, "37b6569903817f12e4996d7b413773dd8ed8486a98d330715a5d3e163fd760ee"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x48349A, "ff9230010000"), (0x483527, "ff92ac000000"),
                                 (0x4836CD, "47"), (0x48371C, "e84fa10000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_native_neutral_transition_construction(self):
        for address, length, digest in (
            (0x47F810, 2848, "e3211cf7fe899e8d72057031e0c5b79b9bf1a754f231e73ac48c749e7ea72e57"),
            (0x480330, 261, "dfc1999a8df78ec3ea1e3f5f7e7cdc7c6f7511a2e31a9e50da91fb9b866f045d"),
            (0x480440, 65, "ab910af10d827e50880cf2dab6e131a6c64eebfb4086994e857f2ca37cd26b78"),
            (0x481F00, 95, "5db57c0b07440439cf6806871c428ef3a82efda5b8000e70079821b594c3119e"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x47F852, "8b8622300000"), (0x47F90E, "8b540808"),
                                 (0x47FBE8, "8b530c"), (0x480319, "894a10"), (0x48040D, "ff92ac000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_primary_blocks_and_cursor_stores(self):
        for address, length, digest in (
            (0x482B45, 673, "d172452bf6f2e2f10a2e88b4676cedf715a15fb701d5d349d8318a8f0ec84a35"),
            (0x482DE6, 22, "a63d89a3b028ff904a52e6ed85d7b735fb95beeedda62b0d3ce09c50b0ed1938"),
            (0x4838AB, 115, "949452fa7303c4ee2aaec10874fd0c5bebac03626637ecce6d9430e961aca753"),
            (0x4854C4, 24, "9ffda92dbdb9f9e8b7737bda87ec4daba639b4a0852779c61c7d1c2a35622281"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x482BC6, "c1f802"), (0x482BCF, "f7f9"),
                                 (0x482D9F, "898ec02f0000"), (0x482DA5, "89bc86982f0000"),
                                 (0x482DBE, "898496c42f0000"), (0x4838F4, "899198000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_layered_installation_and_resets(self):
        for address, length, digest in (
            (0x480690, 392, "83b5dca0c2470dc49c2d8aaaf4a68e49e1aecebbc31df7676f460d3869ff88a6"),
            (0x480650, 61, "cbe16e56fbe9e8178c97a5b5c8cd712205435724892de3b1600070506fb16d7a"),
            (0x480620, 41, "2ccef7f088e13daf052656b35113c83709132b53bd3ddc977713c4d315c59701"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x4806EC, "6683781a00"), (0x480761, "f77f04"),
                                 (0x480795, "8d3c87"), (0x4807CA, "ff9290000000"),
                                 (0x4807F5, "ff92a4000000"), (0x480682, "889c08b82d0000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_stack_scheduling_and_remaining_scans(self):
        for address, length, digest in (
            (0x47F7B0, 89, "97c0c02e09d4bed79c3b5bb12169a24363df13e9ebfbc536b8dc1d5f4c1011a2"),
            (0x481C20, 263, "bf51880af8d173ce4347969d737c96ca6383dcc2622b6ad364ab9ab3c879acf2"),
            (0x481B90, 21, "fb3181b93df8769b805e133640b39359b791ef8e47a28f5dfc1eca95141a81eb"),
            (0x480550, 208, "e1b1ad365b495322bf477271b1f0e9d90db2726af97dcddc5b9436606f0d6591"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        for address, encoded in ((0x47F7C2, "8b8118340000"), (0x47F7F0, "899098000000"),
                                 (0x481CB0, "7c16"), (0x481D0D, "8b742bfc"),
                                 (0x481BA2, "2bc2"), (0x4805FA, "8bb4be1c340000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_base_and_pet_script_callback_dispatch(self):
        for address, length, digest in (
            (0x481BD0, 73, "8b2ef84c0dd8a92d3d0fc3fc54b4763038aeac7a0c2e720e82ccfa4da6379575"),
            (0x57E250, 77, "ce4f47fdfdf520f8a99528a6e911e350c20d372405cc91d8f365763b1321cf49"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x11C // 4], 0x57E250)
        for address, encoded in ((0x57E27A, "ff92e4080000"), (0x57E28F, "ff90b8020000"),
                                 (0x57E295, "25ff000000")):
            self.assertEqual(self.native_bytes(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded))

    def test_tug_runtime_state_dispatch_bodies(self):
        for address, length, digest in (
            (0x4D32F0, 201, "429f67716ea90cdc5ec4853c1c34cd0b59b0462df709dbe9283b981e511fb3b6"),
            (0x48FC20, 212, "a5246483c609573ec88a8bef1be137eaf2b4ad6275e469933adec7c0d75ffa92"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        self.assertEqual(self.native_bytes(0x4D3305, 3), bytes.fromhex("ff 50 14"))
        self.assertEqual(self.native_bytes(0x48FCE4, 4), bytes.fromhex("c6 46 40 01"))

    def test_tug_runtime_pet_and_script_reset_bodies(self):
        for address, length, digest in (
            (0x57F980, 35, "db507a479ce486e64969eda8376e215f9a4e2ca86f57d3f1c6b2f92968d7452b"),
            (0x47E820, 1302, "a949b2da1c90754f9b0e7c802ce10494892d7f51fcd96376c0a7c961ed0633e2"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        self.assertEqual(self.native_bytes(0x47E855, 6), bytes.fromhex("8a 8e 14 30 00 00"))
        self.assertEqual(self.native_bytes(0x47EA70, 4), bytes.fromhex("0f bf 40 10"))
        self.assertEqual(self.native_bytes(0x47ED26, 6), bytes.fromhex("ff 91 90 00 00 00"))

    def test_tug_runtime_kinematics_bodies_and_polar_speed_reader(self):
        for address, length, digest in (
            (0x4B5050, 223, "56452f41676cc7c740e923b3aa63da3707bb1ff0678ff056dfd5992c47aacd12"),
            (0x4B5390, 243, "26de52f69cfd5a32eeb106ecf7fe3891eca2072ac82edbea00717282776fe695"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        self.assertEqual(self.native_bytes(0x4B53A2, 6), bytes.fromhex("ff 90 30 03 00 00"))
        self.assertEqual(self.native_bytes(0x4B5474, 6), bytes.fromhex("ff 92 7c 02 00 00"))

    def test_tug_runtime_locomotion_reached_body_and_reference_reload(self):
        self.assertEqual(sha256(self.native_bytes(0x5285B0, 610)).hexdigest(),
                         "bd4c78252bd065f440798fc0b0c8a6f0130743ef29a6132ee9f2e2b9e9d37ccb")
        self.assertEqual(self.native_bytes(0x52879E, 6), bytes.fromhex("8b 86 d4 3d 00 00"))
        self.assertEqual(self.native_bytes(0x5287C2, 6), bytes.fromhex("ff 92 7c 03 00 00"))

    def test_tug_runtime_toy_mouth_distance_body(self):
        self.assertEqual(sha256(self.native_bytes(0x4ED570, 173)).hexdigest(),
                         "a8b2555e3976b730c452266d63cfa68bb69127467b866986882a9189ec2049bd")

    def test_tug_action_setup_reset_bodies_and_mapping_slot(self):
        for address, length, digest in (
            (0x4F5A70, 295, "ea403b431c27e7f3c169e7ab66e1ae138c4ed9499ce48b100bfa5648e1acf9e5"),
            (0x4F5BA0, 151, "ae333dc0ce4e434802fbfc1c2a923cae060d51263486c6bf9838c66a4aea4e8f"),
            (0x4F5C40, 31, "f580816e1ed9dc96f32b609b1d4406d6783e1abc78d5293511f631fdb1f84ae8"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0xE8 // 4], 0x57D6D0)
        self.assertEqual(self.native_bytes(0x4F5BDE, 10), bytes.fromhex("c7 86 80 3c 00 00 19 fc ff ff"))

    def test_tug_action_setup_docking_bodies_and_bounce_stack_argument(self):
        for address, length, digest in (
            (0x4F3BC0, 109, "b8f917cb41fea7f6fd580d6c6c5a8bb34f7eead00ac4d66d116af2bd825166e3"),
            (0x4F3CB0, 192, "97db2257c368657f95646252415b8662bacce2a7f64454013510ed8b09a695f8"),
            (0x4F48B0, 109, "6480ede79b8ab71e2487c34e49ce6bf1bfb0a3a5ac02bac74c2b7f9962cf5580"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, length)).hexdigest(), digest)
        self.assertEqual(self.native_bytes(0x4F3D58, 4), bytes.fromhex("8b 4c 24 10"))
        self.assertEqual(self.native_bytes(0x4F3D5E, 6), bytes.fromhex("89 8f 7c 3c 00 00"))
        self.assertEqual(self.native_bytes(0x4F48B0, 4), bytes.fromhex("8b 44 24 08"))

    def test_tug_action_setup_pickup_action_and_consume_width(self):
        self.assertEqual(sha256(self.native_bytes(0x4F4C10, 206)).hexdigest(),
                         "701e11de174527041ce21f1407e1aad51c1cd7cc438aed0d90606dec64035766")
        self.assertEqual(self.native_bytes(0x4F4CB8, 6), bytes.fromhex("89 8e 30 4b 00 00"))
        self.assertEqual(self.native_bytes(0x4F4CC4, 6), bytes.fromhex("88 96 88 4b 00 00"))
        self.assertEqual(self.native_bytes(0x4F4CD0, 9), bytes.fromhex("6a 18 8b ce e8 17 e6 fd ff"))

    def test_tug_action_setup_pounce_swat_target_argument_and_states(self):
        self.assertEqual(sha256(self.native_bytes(0x4F50F0, 109)).hexdigest(),
                         "e961b71b27339753f5e1b0f5e87ebf96420bbed96d6f1064401ab1c6eac9fd6c")
        self.assertEqual(sha256(self.native_bytes(0x4F55E0, 107)).hexdigest(),
                         "dae8f11c2a275430cd1d16a65a2c8695e1d6e172473fa1558b6cbae14d4e4673")
        self.assertEqual(self.native_bytes(0x4F55F0, 4), bytes.fromhex("8b 44 24 0c"))
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x84 // 4], 0x57F980)

    def test_tug_action_setup_locomotion_target_then_stack_and_state(self):
        self.assertEqual(sha256(self.native_bytes(0x4F4990, 109)).hexdigest(),
                         "bdf4fd9765ce00ad827bacc2c8890c26dc85a26f7b77a54cf936a05a5569e711")
        self.assertEqual(self.native_bytes(0x4F49C6, 3), bytes.fromhex("89 41 0c"))
        self.assertEqual(self.native_bytes(0x4F49E9, 6), bytes.fromhex("ff 92 84 00 00 00"))
        self.assertEqual(self.native_bytes(0x4F49F3, 5), bytes.fromhex("e8 f8 e8 fd ff"))

    def test_tug_acquisition_complete_bodies_and_switch_tables(self):
        self.assert_native_export(3736, "?Execute@PlanPickUpSprite@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z", 0x562960)
        self.assert_native_export(3767, "?Execute@PlanSwatSprite@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z", 0x56BE60)
        self.assertEqual(sha256(self.native_bytes(0x562960, 0xB51)).hexdigest(),
                         "24fe99c8d5feb8d096ecde31d24f94358c0425e4b963fb3785e3e8d1d65918b7")
        self.assertEqual(sha256(self.native_bytes(0x56BE60, 0x324)).hexdigest(),
                         "0ff6952baf67426edb1a0408cb007f211e81c3f349262a36a01dd058fdd06198")
        pickup = struct.unpack("<23I", self.native_bytes(0x563424, 92))
        indices = self.native_bytes(0x563480, 49)
        self.assertEqual([pickup[indices[position]] for position in (0, 12, 20, 28, 36, 40, 44, 48)],
                         [0x5629D1, 0x562DCE, 0x562F97, 0x562C47, 0x56323D, 0x563300, 0x563360, 0x56337D])
        self.assertEqual(struct.unpack("<9I", self.native_bytes(0x56C160, 36)),
                         (0x56BF30, 0x56C02C, 0x56C02C, 0x56C02C, 0x56C097,
                          0x56C0AA, 0x56C02C, 0x56C02C, 0x56C062))

    def test_tug_acquisition_pickup_age_gate_and_impossible_holder_shortcut(self):
        self.assertEqual(self.native_bytes(0x4DB210, 6), bytes.fromhex("b8 0c 00 00 00 c3"))
        for address, encoded in (
            (0x562A05, "83 f8 01 0f 85 cf 03 00 00"),
            (0x562A10, "6a 08 56 8b ce ff 90 2c 07 00 00"),
            (0x562A22, "3b e8 0f 8c b3 03 00 00"),
            (0x562C32, "8b 47 38 83 f8 10 0f 8d 97 07 00 00 83 f8 18 0f 8c 8e 07 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x562A1D, 5),
                         b"\xe8" + struct.pack("<i", 0x4DB210 - 0x562A22))

    def test_tug_acquisition_floor_action_preserves_consume_and_target_across_predicate(self):
        for address, encoded in (
            (0x563107, "0f 95 c1 51 6a 00 50 8b ce ff 95 d8 08 00 00"),
            (0x56311C, "f7 d8 83 c0 5a 50 53 ff 95 d0 06 00 00"),
            (0x56312D, "8b 6f 2c 8b 4c 24 2c 8b 16 3b eb 0f 95 c0 50 53 6a 5a 51"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        self.assertEqual([slots[offset // 4] for offset in (0x748, 0x6D0, 0x8D8)],
                         [0x4F5C40, 0x4F4C10, 0x57D700])

    def test_tug_acquisition_ledge_geometry_and_patience_thresholds(self):
        for address, encoded in (
            (0x563253, "8b 44 24 10 8b 0d 20 a8 66 00 83 e8 19"),
            (0x563277, "83 c0 05 89 44 24 14 50 8b 44 24 14"),
            (0x5631B6, "8b 8e 04 3e 00 00 d1 e1 3b c1 7f 47"),
            (0x5631C2, "8b 57 58 6a 02 42 6a 08 89 57 58"),
            (0x5631D9, "8b 4f 58 8d 04 80 c1 e0 02 3b c8 0f 8e 00 fa ff ff"),
            (0x56334A, "83 f8 0a 0f 8f b6 00 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_acquisition_swat_rng_geometry_and_success_deadline(self):
        for address, encoded in (
            (0x56BEAA, "ff 92 90 04 00 00"),
            (0x56BED5, "6a 1e 6a 14"),
            (0x56BEE8, "6a 01 ff 90 90 04 00 00"),
            (0x56BF05, "83 fa 32 7d 04 6a 0f eb 02 6a 1e 6a 0a"),
            (0x56BF9D, "8b 68 04"),
            (0x56BFF1, "8b 54 24 14 2b d5 83 fa 64"),
            (0x56C054, "8b 47 3c 8b 4f 50 3b c1 0f 8e 8b 00 00 00"),
            (0x56C081, "ff 95 a8 08 00 00"),
            (0x490BD5, "ff 15 a8 73 5a 00 c1 f8 02 99 46 f7 fe 8b c2 03 c7 5f 5e c3"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address in (0x56BED9, 0x56BF12):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x490BC0 - address - 5))

    def test_user_tug_reward_empty_sentinel_check_precedes_the_probability_gate(self):
        self.assertEqual(sha256(self.native_bytes(0x57A750, 0x317)).hexdigest(),
                         "ec57093c6f8a04709a4fdc4433bcd4854b35b30cc4ce1a14e4a606cbd0424686")
        for address in (0x57A771, 0x57A781):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x4EACE0 - address - 5))
        self.assertEqual(self.native_bytes(0x57A77D, 4), bytes.fromhex("3b f8 75 12"))
        self.assertEqual(self.native_bytes(0x57A786, 13), bytes.fromhex(
            "39 84 24 9c 01 00 00 0f 84 b9 02 00 00"))
        self.assertEqual(self.native_bytes(0x57A793, 11), bytes.fromhex(
            "8b 9c 24 a0 01 00 00 84 db 74 14"))

    def test_user_tug_reward_only_samples_ninety_five_through_ninety_nine_proceed(self):
        self.assert_native_export(6830, "?percentChance@AlpoSprite@@UBE_NH@Z", 0x420B90)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x2B8 // 4], 0x420B90)
        self.assertEqual(self.native_bytes(0x57A79E, 20), bytes.fromhex(
            "8b 06 6a 5f 8b ce ff 90 b8 02 00 00 84 c0 0f 85 9a 02 00 00"))
        self.assertEqual(self.native_bytes(0x420B90, 0x1F), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 64 00 00 00 f7 f9 "
            "8b 4c 24 04 33 c0 3b d1 0f 9c c0 c2 04 00"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A73A8], ("MSVCRT.dll", "rand"))

    def test_user_tug_reward_reinforces_active_goal_then_a_separate_target_only_token(self):
        self.assert_native_export(5387, "?LearnByReinforcement@PetSprite@@UAEXAAVGoalToken@@_N11@Z", 0x57B300)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x8B0 // 4], 0x57B300)
        for address, encoded in (
            (0x57A7B2, "8b 8e 50 3d 00 00 8b 11 ff 52 0c"),
            (0x57A7BD, "8b ac 24 a4 01 00 00 8b 16 55 53 6a 01 50 8b ce ff 92 b0 08 00 00"),
            (0x57A81F, "89 7c 24 2c"),
            (0x57A841, "8b 84 24 9c 01 00 00"),
            (0x57A880, "89 44 24 3c"),
            (0x57A8A2, "8b 16 55 53 8d 44 24 20 6a 01 50 8b ce ff 92 b0 08 00 00"),
            (0x51A34D, "c7 46 04 ff ff ff ff"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assert_native_export(377, "??0GoalToken@@QAE@XZ", 0x51A2F0)
        self.assertEqual(self.native_bytes(0x57A7D7, 5),
                         b"\xe8" + struct.pack("<i", 0x51A2F0 - 0x57A7DC))

    def test_user_tug_reward_gated_path_skips_reaction_branch_and_banner_copy(self):
        self.assertEqual(self.native_bytes(0x57A8B5, 4), bytes.fromhex("84 db 74 69"))
        self.assertEqual(self.native_bytes(0x57A91D, 5),
                         b"\xe9" + struct.pack("<i", 0x57AA4C - 0x57A922))
        for address, encoded in (
            (0x57B36C, "8a 84 24 64 01 00 00 84 c0 74 33"),
            (0x57B377, "8a 84 24 68 01 00 00 84 c0 75 28"),
            (0x57B382, "8a 84 24 6c 01 00 00 84 c0 74 1d"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_reward_goal_eligibility_does_not_bypass_control_sprite_learning(self):
        for address, encoded in (
            (0x57B325, "8b 43 04 57 83 f8 ff 8b e9 74 20"),
            (0x57B330, "85 c0 7c 13 3b 05 c4 b0 66 00 7d 0b"),
            (0x57B349, "8a 48 16 84 c9 74 5a"),
            (0x57B3AA, "8b 55 00 8b 5b 54 8b cd ff 92 00 01 00 00 8b f0 "
                       "85 f6 0f 84 9c 01 00 00 3b f3 0f 84 94 01 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assert_native_export(4287, "?GetControlSprite@ScriptSprite@@UBEPAV1@XZ", 0x420D10)
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x100 // 4], 0x420D10)
        self.assertEqual(self.native_bytes(0x420D10, 7), bytes.fromhex("8b 81 fc 32 00 00 c3"))
        for address in (0x57B367, 0x57B44F):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x530560 - address - 5))

    def test_user_tug_reward_normalizes_empty_or_self_targets_but_keeps_both_matrix_calls(self):
        self.assert_native_export(5809, "?ReinforceAssociation@Personality@@QAEXABVGoalToken@@_N1@Z", 0x530560)
        self.assertEqual(sha256(self.native_bytes(0x530560, 0x306)).hexdigest(),
                         "b34b8b74bc6df402f3248bd5b66095c72d68f547b3f472b866865e5c7dc3d6e0")
        for address, encoded in (
            (0x5305B5, "8b 4f 14 66 8b 82 94 36 00 00 66 3b 81 94 36 00 00 75 1d"),
            (0x5305E1, "89 74 24 48"),
            (0x5306CA, "8b 4f 14 66 8b 82 94 36 00 00 66 3b 81 94 36 00 00 75 21"),
            (0x5306F6, "c7 44 24 58 00 00 00 00"),
            (0x530603, "66 8b 68 28"),
            (0x530611, "bd 20 4e 00 00"),
            (0x53071C, "66 8b 68 28"),
            (0x53072A, "bd 20 4e 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address in (0x5305A3, 0x5306B8):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x4EACE0 - address - 5))
        for address in (0x5306AB, 0x5307C6):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x5310F0 - address - 5))

    def test_user_tug_reward_self_filter_uses_instance_id_not_virtual_class_id(self):
        self.assertEqual(vtable_slots(self.native, 0x5B7E28)[0][0x188 // 4], 0x492CF0)
        self.assertEqual(self.native_bytes(0x492CF0, 5),
                         b"\xe9" + struct.pack("<i", 0x4A6FE0 - 0x492CF5))
        self.assertEqual(self.native_bytes(0x4A6FE0, 8), bytes.fromhex("66 8b 81 92 36 00 00 c3"))
        for address in (0x5305B5, 0x5306CA):
            self.assertEqual(self.native_bytes(address, 17), bytes.fromhex(
                "8b 4f 14 66 8b 82 94 36 00 00 66 3b 81 94 36 00 00"))

    def test_user_tug_reward_control_bookkeeping_calls_are_noops_not_affinity_writes(self):
        self.assertEqual(self.native_bytes(0x4098F0, 1), b"\xc3")
        for address in (0x57B462, 0x57B4A6):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x4098F0 - address - 5))
        self.assertEqual(self.native_bytes(0x57B3AA, 15), bytes.fromhex(
            "8b 55 00 8b 5b 54 8b cd ff 92 00 01 00 00 8b"))

    def test_user_tug_reward_matrix_intersection_is_sprite_ordered_and_append_links_both_keys(self):
        for address, encoded in (
            (0x5312AF, "8b 6a 04 8b 44 85 00 89 44 24 10"),
            (0x5312C1, "39 28 74 4a"),
            (0x5312D4, "8b 4a 08 40 3b c1 89 44 24 6c 7c c9"),
            (0x5312E0, "8b 5f 28 8d 4a 04"),
            (0x5312EB, "89 18"),
            (0x5312F0, "8b 5f 28 03 f1 8d 4e 04"),
            (0x5312FD, "89 18"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address in (0x5312E6, 0x5312F8):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x48FAE0 - address - 5))

    def test_user_tug_reward_gated_positive_mode_uses_one_for_both_association_strengths(self):
        for address, encoded in (
            (0x53063E, "84 db 74 07 be 01 00 00 00 eb 26"),
            (0x53066F, "8a 84 24 88 01 00 00 84 c0 75 02 f7 de"),
            (0x53068D, "56 55 83 ec 10"),
            (0x53075B, "74 07 be 01 00 00 00 eb 26"),
            (0x53078A, "8a 84 24 88 01 00 00 84 c0 75 02 f7 de"),
            (0x5307A8, "56 55 83 ec 10"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_reward_matrix_identifies_nonpets_by_class_and_pets_by_guid_plus_class(self):
        for address, encoded in (
            (0x53113D, "ff 92 6c 02 00 00"),
            (0x531147, "84 c0 74 08 8d b1 b4 39 00 00 eb 16"),
            (0x531153, "33 c0 8d 74 24 14 89 44 24 14 89 44 24 18 89 44 24 1c 89 44 24 20"),
            (0x53116B, "ff 92 88 01 00 00"),
            (0x53118C, "66 89 44 24 48"),
            (0x533145, "85 c0 74 14 66 8b 4e 10 66 3b 4f 10 75 0a"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assert_native_export(1731, "??8SpriteIdentifier@@QBE_NABV0@@Z", 0x533130)
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A743C], ("RPCRT4.dll", "UuidEqual"))

    def test_user_tug_reward_existing_cells_add_clamp_and_refresh_time_even_at_limit(self):
        self.assert_native_export(5808,
                                  "?ReinforceAssociation@AssociationMatrix@@QAEXV?$XTSmartPtr@PAVAlpoSprite@@@@FH@Z",
                                  0x5310F0)
        self.assertEqual(sha256(self.native_bytes(0x5310F0, 0x31B)).hexdigest(),
                         "4e6026d1d307c2acfd56af549a515109a2f819accc4886af56ad32f75e9fa9a4")
        self.assertEqual(self.native_bytes(0x531326, 4), bytes.fromhex("03 d9 89 18"))
        self.assertEqual(self.native_bytes(0x531333, 43), bytes.fromhex(
            "83 f9 9c 7d 08 c7 00 9c ff ff ff eb 0b 83 f9 64 7e 06 c7 00 64 00 00 00 "
            "6a 00 ff 15 0c 74 5a 00 8b 4f 30 83 c4 04 89 04 b1 eb 7b"))
        self.assertEqual(imported_symbols(self.native, 0x400000)[0x5A740C], ("MSVCRT.dll", "time"))

    def test_user_tug_reward_new_cells_clamp_initial_strength_and_store_creation_time(self):
        for address, encoded in (
            (0x5312FF, "8b 5c 24 70 83 fb 9c 7d 56 bb 9c ff ff ff eb 59"),
            (0x53135E, "83 fb 64 7e 05 bb 64 00 00 00"),
            (0x531390, "6a 00 89 5d 00 ff 15 0c 74 5a 00"),
            (0x5313D7, "89 1f"),
            (0x531408, "c2 18 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_preference_null_empty_and_pet_targets_have_distinct_paths(self):
        self.assert_native_export(5505,
                                  "?MatchAttitude@Personality@@QBEHABVDataValue@@ABV?$XTSmartPtr@PAVAlpoSprite@@@@@Z",
                                  0x530B00)
        self.assertEqual(sha256(self.native_bytes(0x530B00, 0x171)).hexdigest(),
                         "effaa537d6caef79baaa6c7ffbd1ef225da256c7abb297360c83e21aa42238e3")
        for address, encoded in (
            (0x530B25, "ff 15 0c 74 5a 00"),
            (0x530B3E, "3b f0 0f 94 c0 84 c0 0f 85 d5 00 00 00 85 f6 0f 84 cd 00 00 00"),
            (0x530B58, "ff 90 6c 02 00 00 84 c0 74 0c"),
            (0x530B62, "8b 0d 4c 68 5b 00 89 4c 24 5c eb 34"),
            (0x530C20, "a1 4c 68 5b 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(struct.unpack("<i", self.native_bytes(0x5B684C, 4))[0], 50)

    def test_user_tug_preference_object_baseline_precedes_sprite_axis_association_lookup(self):
        for address, target in ((0x530B73, 0x532840), (0x530B99, 0x5323D0), (0x530C01, 0x531760)):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", target - address - 5))
        self.assertEqual(self.native_bytes(0x530B8D, 12), bytes.fromhex(
            "8b 89 64 4b 00 00 8b 89 80 bb 05 00"))
        self.assertEqual(self.native_bytes(0x530BEA, 23), bytes.fromhex(
            "8b 47 14 8d 4c 24 14 51 55 8b 80 64 4b 00 00 8b 80 7c bb 05 00 8b c8"))
        self.assert_native_export(4144,
                                  "?GetAssociation@AssociationMatrix@@QBEHABV?$XTSmartPtr@PAVAlpoSprite@@@@AAVXTimestamp@@@Z",
                                  0x531760)

    def test_user_tug_preference_sprite_lookup_matches_first_guid_and_class_row(self):
        self.assertEqual(sha256(self.native_bytes(0x531760, 0x134)).hexdigest(),
                         "138a5a17c65dffbc9a054b01db9958e416649aa6164af46033e01c4138872150")
        for address, encoded in (
            (0x53176E, "33 db 8b f1 89 18"),
            (0x53177F, "ff 92 6c 02 00 00 84 c0 74 0b"),
            (0x531789, "8b 7d 0c 81 c7 b4 39 00 00 eb 16"),
            (0x531794, "33 c0 8d 7c 24 18 89 44 24 18 89 44 24 1c 89 44 24 20 89 44 24 24"),
            (0x5317AF, "ff 92 88 01 00 00"),
            (0x5317FC, "ff 15 3c 74 5a 00 85 c0 74 0b 66 8b 4b 10 66 3b 4c 24 38 74 12"),
            (0x531811, "8b 4c 24 40 47 83 c1 24 3b fd 89 4c 24 40 7d 59 eb c3"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_preference_averages_sprite_indices_and_reports_maximum_timestamp(self):
        for address, encoded in (
            (0x531779, "89 5c 24 14"),
            (0x531830, "8b 5c 0a 08 33 d2 85 db 7e 2f"),
            (0x531848, "8b 04 90 8b 3c 87 03 ef 8b 7e 30 89 6c 24 10 8b 04 87"),
            (0x53185A, "8b 7c 24 44 3b 07 7e 02 89 07 42 3b d3 7c d1"),
            (0x531869, "8b 44 24 10 5f 99 5e 5d f7 fb 5b 83 c4 2c c2 08 00"),
            (0x53187A, "8b 44 24 10 5f 5e 5d 5b 83 c4 2c c2 08 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_user_tug_preference_clamps_baseline_plus_association_before_final_overlap(self):
        self.assertEqual(self.native_bytes(0x530C06, 38), bytes.fromhex(
            "8b 54 24 5c 03 c2 83 f8 64 7e 07 b8 64 00 00 00 eb 0d 85 c0 7d 09 "
            "33 c0 eb 05 a1 4c 68 5b 00 6a 00 50 8d 4c 24 30"))
        self.assertEqual(self.native_bytes(0x530C2C, 5),
                         b"\xe8" + struct.pack("<i", 0x4BE0F0 - 0x530C31))
        self.assertEqual(self.native_bytes(0x530C42, 5),
                         b"\xe8" + struct.pack("<i", 0x4BE290 - 0x530C47))
        self.assertEqual(self.native_bytes(0x4BE10D, 9), bytes.fromhex("88 48 12 89 50 08 89 48 14"))

    def test_user_tug_preference_similarity_skips_zero_weight_and_dont_care_entries(self):
        self.assert_native_export(6336, "?Similarity@BehaviorDescriptor@@QBEHABV1@@Z", 0x5323D0)
        self.assertEqual(sha256(self.native_bytes(0x5323D0, 0xC4)).hexdigest(),
                         "6dc76feaee8fa9f9a276c90d1f0d7056a90ae15b4b49cebdc0ab30a121e6c724")
        for address, encoded in (
            (0x5323FA, "8b 44 06 0c 85 c0 74 54"),
            (0x532407, "84 c0 75 4b"),
            (0x532419, "84 c0 75 39"),
            (0x53243E, "03 e8 0f af c3 8b 4c 24 14 03 c8"),
            (0x53246E, "85 c0 7e 14 85 ed 7e 10"),
            (0x532476, "8b 44 24 10 5f 99 f7 fd"),
            (0x532486, "a1 4c 68 5b 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address in (0x532402, 0x532414):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x4BDC20 - address - 5))

    def test_user_tug_preference_adjusted_weight_scales_overlap_and_mode_two_complements_it(self):
        self.assert_native_export(4112, "?GetAdjustedWeight@Allele@@QBEHH@Z", 0x4BDFB0)
        self.assertEqual(self.native_bytes(0x4BDFB0, 0x32), bytes.fromhex(
            "56 8b 71 0c 85 f6 74 24 8b d6 b8 1f 85 eb 51 0f af 54 24 08 "
            "f7 ea c1 fa 05 8b c2 c1 e8 1f 03 d0 8b c2 8a 51 10 80 fa 02 "
            "75 04 2b f0 8b c6 5e c2 04 00"))
        self.assertEqual(self.native_bytes(0x532439, 5),
                         b"\xe8" + struct.pack("<i", 0x4BDFB0 - 0x53243E))

    def test_user_tug_preference_descriptor_reads_thirty_seven_adjectives_with_eight_state_slots(self):
        self.assert_native_export(692, "??0SpriteDescriptor@@QAE@ABV?$XTSmartPtr@PAVAlpoSprite@@@@@Z", 0x532840)
        self.assertEqual(self.native_bytes(0x532863, 5), bytes.fromhex("68 20 05 00 00"))
        self.assertEqual(self.native_bytes(0x532882, 2), bytes.fromhex("6a 29"))
        self.assertEqual(self.native_bytes(0x5328AF, 8), bytes.fromhex("81 fd 00 01 00 00 7d 55"))
        self.assertEqual(self.native_bytes(0x53297F, 16), bytes.fromhex(
            "83 c5 20 47 81 fd a0 04 00 00 0f 8c 20 ff ff ff"))
        self.assertEqual((0x520 // 0x20, 0x4A0 // 0x20, 0x100 // 0x20), (41, 37, 8))
        for address, target in ((0x5328BD, 0x4BE130), (0x5328EC, 0x4BDC40), (0x532958, 0x4BE090)):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", target - address - 5))
        self.assert_native_export(2679, "?AddState@Allele@@QAEXH@Z", 0x4BDC40)
        self.assertEqual(self.native_bytes(0x4BDC40, 0x20), bytes.fromhex(
            "8b c1 83 78 04 ff 75 07 c7 40 04 00 00 00 00 8b 4c 24 04 "
            "ba 01 00 00 00 d3 e2 09 50 04 c2 04 00"))

    def test_user_tug_preference_overlap_has_plus_one_denominator_and_lower_only_clamp(self):
        self.assert_native_export(5613, "?Overlap@DataValue@@QBEHABV1@@Z", 0x4BE290)
        self.assertEqual(self.native_bytes(0x4BE2FC, 35), bytes.fromhex(
            "2b c5 8d 4c 3b 01 99 33 c2 5d 2b c2 8d 04 80 8d 04 80 c1 e0 02 "
            "99 f7 f9 b9 64 00 00 00 2b c8 79 02 33 c9"))
        self.assertEqual(self.native_bytes(0x4BE329, 5), bytes.fromhex("b8 32 00 00 00"))
        self.assertEqual(self.native_bytes(0x4BE2D0, 10), bytes.fromhex(
            "84 db 74 13 23 c7 33 c9 3b c8"))

    def test_user_tug_preference_filter_requests_scalar_one_hundred_with_width_one_hundred(self):
        self.assert_native_export(3984,
                                  "?Filter@GoalTugOnSprite@@UAEHAAVCharacterSprite@@W4GoalSearchContext@@W4EventName@@AAHAAV?$XTSmartPtr@PAVAlpoSprite@@@@4333@Z",
                                  0x54FDB0)
        for address in (0x550303, 0x5504A2):
            self.assertEqual(self.native_bytes(address, 4), bytes.fromhex("6a 64 6a 64"))
        for address in (0x550316, 0x5504B5):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x4BE0F0 - address - 5))
        for address in (0x550342, 0x5504DF):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x530B00 - address - 5))

    def test_user_tug_preference_descriptor_tail_is_default_constructed_dont_care(self):
        for address, target in ((0x534487, 0x5346C0), (0x534716, 0x4BE090)):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", target - address - 5))
        self.assertEqual(self.native_bytes(0x53471B, 4), bytes.fromhex("83 c6 20 4f"))
        expected = bytes.fromhex(
            "8b c1 33 c9 c7 40 0c 64 00 00 00 c6 40 10 01 88 48 11 88 48 12 "
            "c7 40 04 ff ff ff ff 89 48 08 89 48 14 c7 40 18 3c 00 00 00 "
            "89 48 1c c7 00 a0 68 5b 00 c3")
        self.assertEqual(self.native_bytes(0x4BE090, len(expected)), expected)

    def test_user_tug_preference_numeric_overlap_has_three_ordered_update_opportunities(self):
        self.assertEqual(struct.unpack("<I", self.native_bytes(0x5B68A4, 4))[0], 0x4BDF90)
        for address in (0x4BE295, 0x4BDF93):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x4BE1F0 - address - 5))
        self.assertEqual(self.native_bytes(0x4BE2F0, 12), bytes.fromhex(
            "ff 52 04 8b e8 8b 06 8b ce ff 50 04"))
        self.assertEqual(self.native_bytes(0x4BDF98, 10), bytes.fromhex(
            "8b 46 14 8b 4e 04 03 c1 5e c3"))

    def test_user_tug_preference_saved_sprite_values_share_the_twenty_three_byte_layout(self):
        for address, encoded in (
            (0x4BE444, "8d 46 04 6a 08"),
            (0x4BE44E, "8d 4e 12 6a 01"),
            (0x4BE458, "8d 56 0c 6a 04"),
            (0x4BE462, "8d 46 10 6a 01"),
            (0x4BE46C, "8d 4e 11 6a 01"),
            (0x4BE476, "8d 56 14 6a 04"),
            (0x4BE480, "83 c6 18 6a 04"),
            (0x4BE49F, "8d 46 04 6a 08"),
            (0x4BE4DB, "83 c6 18 6a 04"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(sum((8, 1, 4, 1, 1, 4, 4)), 23)

    def test_tug_food_scene_complete_native_bodies_and_exports(self):
        self.assertEqual(sha256(self.native_bytes(0x41B990, 0x167)).hexdigest(),
                         "be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58")
        for address, size, ordinal, name, digest in (
            (0x4C0C90, 0x53C, 4468, "?GetHostList@Host@@QBEHAAV?$pfvector@PAVAlpoSprite@@PBD@@ABVMatch@@H@Z",
             "17e5d4361550116e63c54e1a2dd20d85026c9f2afd9fa6661722f74430f4d5e8"),
            (0x4CA4B0, 0x12C, 6459, "?Test@AdjMatch@@UBE_NPAVAlpoSprite@@H@Z",
             "e993240df265d041ac18fb7aa47acdf910c8a91a929b14ff28bebdc561b84e7d"),
            (0x4B5130, 0x12D, 4918, "?GetSpriteLocation1@CharacterSprite@@UBE?AU?$XTPoint@H@@PAVAlpoSprite@@@Z",
             "f9654caeb304aee31cf8ea365e9918b24733ff54057f7eda144b36dee12956d4"),
            (0x4B5490, 0x147, 4912, "?GetSpriteDrawRect1@CharacterSprite@@UBE?AU?$XTRect@HJ@@PAVAlpoSprite@@@Z",
             "2c5acac44c2ae52555c38f2aa586fb23c56a3d18d484ef8b5c6e599d51dc850e"),
            (0x4B57E0, 0xC6, 5339, "?IsSpriteInShelf1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
             "88128b5346fa3ffacfc7ad06affc5066194e064e9090e7aa521c72daab6e05e9"),
            (0x4B58B0, 0x5B, 5330, "?IsShelfMinimized0@CharacterSprite@@UBE_NXZ",
             "ed2ecca1cce726583d6737ff2da819de0c4c02dc5aa101e236719224412192c8"),
            (0x4B5910, 0xC9, 5329, "?IsShelfHere0@CharacterSprite@@UBE_NXZ",
             "d2f69edd666cedf0144906daf2c92dcdcdb760e3382a17e4ca63df92deafac8a"),
            (0x420C90, 7, 4883, "?GetShouldIBeDeleted@XSprite@@UBE_NXZ",
             "6b6fc71d6eceabc3724ce85d4d99066dd8d0dec5a6bc744c7218c95ab71feca4"),
        ):
            with self.subTest(address=hex(address)):
                self.assert_native_export(ordinal, name, address)
                self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_tug_favorite_sprite_and_toy_export_bodies(self):
        for address, size, ordinal, name, digest in (
            (0x52FE20, 0x2A8, 4361, "?GetFavoriteSprite@Personality@@QBEPAVAlpoSprite@@W4EType@@@Z",
             "87d5b05561cb5b218049c42500b537cc831b38860c3f2fd189b5003167e12898"),
            (0x5755C0, 0x10E, 4362, "?GetFavoriteToy@PetSprite@@UAEPAVAlpoSprite@@XZ",
             "369cd0c6604beac2b60b24fa96e11f16f66c52fa8899fbea5e9ecbf5545e7322"),
        ):
            self.assert_native_export(ordinal, name, address)
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_tug_favorite_global_resolution_exclusions_and_strict_improvement(self):
        for address, encoded in (
            (0x52FE75, "66 8b 7c 01 20"), (0x52FE83, "8b 15 5c a8 66 00"),
            (0x52FE8E, "ff 90 88 01 00 00 66 3b c7"),
            (0x52FECF, "ff 92 6c 02 00 00"),
            (0x52FEFF, "83 f8 05"), (0x52FF14, "83 f8 03"),
            (0x52FF67, "ff 15 0c 74 5a 00"), (0x52FF95, "ff 92 6c 02 00 00"),
            (0x53006D, "3b 44 24 18 7e 08"), (0x530087, "83 c2 24"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address, target in ((0x52FF74, 0x4EACE0), (0x52FFBE, 0x532840),
                                (0x52FFDC, 0x5323D0), (0x530019, 0x531760), (0x530020, 0x530330)):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", target - address - 5))

    def test_tug_favorite_availability_flags_and_pointer_identity(self):
        self.assertEqual(self.native_bytes(0x5755E6, 5), b"\xe8" + struct.pack("<i", 0x52FE20 - 0x5755EB))
        for address, encoded in (
            (0x5755DE, "6a 06"),
            (0x57560A, "53 8d 4c 24 14 6a 01 51 53 6a 01"),
            (0x57561B, "ff 90 84 03 00 00"),
            (0x57562E, "39 2a 74 52"),
            (0x575632, "41 83 c2 10 3b c8 7c f4"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_recursive_host_preorder_null_gates_and_extra_exclusions(self):
        for address, encoded in (
            (0x4C0D41, "f6 c3 02"), (0x4C0D6E, "85 c0 74 51"),
            (0x4C0D79, "ff 52 0c"), (0x4C0D91, "8b 4d 00"),
            (0x4C0DA0, "8b 1c 13 8a 83 38 34 00 00"),
            (0x4C0DB8, "8d 8b 30 34 00 00"),
            (0x4B6692, "c7 44 24 14 21 00 00 00"),
            (0x4B66CC, "c7 44 24 14 63 00 00 00 89 7c 24 18"),
            (0x4B66D8, "c7 44 24 1c 08 00 00 00"),
            (0x4B67F3, "53 52"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x4C0DBE, 5), b"\xe8" + struct.pack("<i", 0x4C0C90 - 0x4C0DC3))

    def test_tug_world_context_export_bodies(self):
        for address, size, ordinal, name, digest in (
            (0x4ACA60, 0x16C, 4915, "?GetSpriteHoldingThis@@YAPAVAlpoSprite@@PAV1@@Z",
             "5b7757e8e8267164f5c2689971ad66b77c46095b3b42f8eb4d8a4a987e2a2e4f"),
            (0x4B5F20, 0x17, 4914, "?GetSpriteHoldingSprite1@CharacterSprite@@UBEPAVAlpoSprite@@PAV2@@Z",
             "ef9e0ce8f7bb994b7ab344a6902818001630430bef5f7c545751b8ac034103ed"),
            (0x4B5B60, 0x9F, 5338, "?IsSpriteInContainer1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
             "8294c0eb7b665ba15a9f706c54b752aa5113b58d3c91049b944622eb1c34c434"),
            (0x4B5C00, 0x235, 5341, "?IsSpriteInStrongContainer1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
             "0b6c817744fee5b5a058077efc91ada60b54cc45912cd2a3e1d6f269191258d7"),
            (0x520140, 0x74, 2706, "?AlreadyInvolvedWith@PetSprite@@UAE_NPAVAlpoSprite@@W4EventName@@_N@Z",
             "a8e000e7ab311895a11933baf608ce819961df55ab065b9eb9871db5a963d58f"),
            (0x57E440, 0x75, 5319, "?IsPetInAnAlignmentGoal@PetSprite@@UAE_NPAV1@@Z",
             "229e89a8ce0c7310ddaf66d061a782370bb449767ce7228ebfdd1ac2a47a6ede"),
            (0x4F5C70, 0x3C, 4778, "?GetPetBiorhythm2@PetSprite@@UBEHPBVAlpoSprite@@W4PetBiorhythm@@@Z",
             "6273f6cd5e4320d057e758c7bbeac9be006957eba914236c8c6452d5a105a161"),
        ):
            with self.subTest(address=hex(address)):
                self.assert_native_export(ordinal, name, address)
                self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_tug_world_holder_cursor_and_pet_control_order(self):
        for address in (0x4ACA9A, 0x4ACAB7, 0x4ACB9C):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", 0x4BA5A0 - address - 5))
        self.assertEqual(self.native_bytes(0x4ACAF0, 5), b"\xe8" + struct.pack("<i", 0x41B990 - 0x4ACAF5))
        for address, encoded in (
            (0x4ACAAF, "ff 90 1c 02 00 00"),
            (0x4ACB41, "ff 92 00 01 00 00 3b c7 74 36"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_world_container_pet_holder_exemption_and_repeated_casts(self):
        self.assertEqual(self.native_bytes(0x4B5C3A, 5), b"\xe8" + struct.pack("<i", 0x4ACA60 - 0x4B5C3F))
        for address, encoded in (
            (0x4B5C4A, "ff 52 10 84 c0 74 15"),
            (0x4B5BDB, "ff 52 10 84 c0"),
            (0x4B5BE6, "ff 90 60 02 00 00"),
            (0x4B5DC5, "8b b6 64 3b 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address in (0x4B5BA6, 0x4B5BCB, 0x4B5DB9, 0x4B5DDE):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", 0x59430C - address - 5))

    def test_tug_world_strong_container_gates_and_reader_adjective(self):
        for address, encoded in (
            (0x4B5C6A, "ff 50 1c"), (0x4B5C77, "8d 8e 00 3d 00 00 ff 52 08 48"),
            (0x4B5CA6, "83 f8 0a"), (0x4B5CAB, "8a 86 6c 3c 00 00"),
            (0x4B5CBF, "ff 92 14 02 00 00"), (0x4B5CCD, "ff 90 64 02 00 00"),
            (0x4B5D25, "ff 92 50 03 00 00"), (0x4B5D34, "ff 90 4c 03 00 00"),
            (0x4B5D8E, "ff 90 60 02 00 00"), (0x4B5D9C, "84 db 75 7c"),
            (0x4B5DEA, "8b 88 3c 35 00 00 85 c9 74 28"),
            (0x4B5DF4, "8b 55 00 6a 02 8b cd ff 92 8c 01 00 00 83 f8 10"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_world_alignment_and_own_involvement_slot_rules(self):
        for address, encoded in (
            (0x520145, "83 f8 18"), (0x52014D, "83 f8 25 7e 5b"),
            (0x520163, "ff 90 e4 07 00 00"), (0x52017C, "be 62 00 00 00"),
            (0x520189, "83 f9 ff 74 14 83 f9 41 74 0f"),
            (0x520198, "39 78 10 74 d0 39 78 20 74 cb"),
            (0x5201A3, "05 40 01 00 00 83 fa 0a"),
            (0x57E449, "8b 83 50 3d 00 00"), (0x57E457, "83 fa ff 74 49"),
            (0x57E47E, "8a 42 14"), (0x57E487, "ff 52 10"),
            (0x57E48E, "85 f6 74 1b 83 ff 62 7d 16"),
            (0x57E497, "81 c6 40 01 00 00 81 fe 80 0c 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_world_context_dispatch_and_biorhythm_target(self):
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        for slot, address in ((0x33C, 0x4B5F20), (0x358, 0x4B5B60), (0x35C, 0x4B5C00),
                              (0x72C, 0x4F5C70), (0x7E0, 0x520140), (0x7E4, 0x57E440)):
            self.assertEqual(slots[slot // 4], address)
        for address, encoded in (
            (0x4F5C71, "8b 74 24 08 8b ce 8b 06 ff 50 10"),
            (0x4F5C80, "b8 32 00 00 00"),
            (0x4F5C8D, "8b 8e 64 4b 00 00 8b 89 b0 09 00 00"),
            (0x4F5CA5, "ff 52 0c"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_toy_search_native_export_bodies(self):
        for address, size, ordinal, name, digest in (
            (0x571A50, 0x21F, 4096, "?GenericFindToyMatch@PetSprite@@UAEPAVAlpoSprite@@ABVMatch@@_N@Z",
             "61bf6906465f563cf394b7ca5541247a7ba46c8e17640e5bf68f716f6a7a7cf3"),
            (0x4B6530, 0x40A, 4128, "?GetAllToys@CharacterSprite@@UAEH_NPAVAlpoSprite@@AAV?$pfvector@V?$XTSmartPtr@PAVAlpoSprite@@@@PBD@@00@Z",
             "242395828f8ae01f528699512140db675325226ffa9c76bccc9c7efb57d2cabe"),
            (0x581040, 0x1B6, 5852, "?RemoveSpritesWeDontKnowAbout@PetSprite@@UAEHAAV?$pfvector@V?$XTSmartPtr@PAVAlpoSprite@@@@PBD@@@Z",
             "7e1cb61c2cd1f94e8a659732eaf883dd58a2fed9d3ede3cc807820206ce22d2c"),
            (0x581200, 0x1AA, 5850, "?RemoveRootedSprites@PetSprite@@UAEHAAV?$pfvector@V?$XTSmartPtr@PAVAlpoSprite@@@@PBD@@@Z",
             "3279f9fc730c26cf597d5ceb50e4063145059c86f3f44af334da2c0c32c6a34e"),
            (0x4C9520, 0x1DD, 6019, "?ScreenList@Match@@QBEHAAV?$pfvector@V?$XTSmartPtr@PAVAlpoSprite@@@@PBD@@_N@Z",
             "13a9de22bff007de0c86b67f7f2fb6b37308f2769779f78f971d060fe7ff0d58"),
            (0x405940, 0xC, 6472, "?Test@PetzMatch@@UBE_NPAVAlpoSprite@@H@Z",
             "39e4b35568e6fb8cdee33b85e69d03584d26655b528887ac347d1e2104675c05"),
            (0x4C9350, 0x50, 6017, "?ScreenAlpo@Match@@UBEPAVAlpoSprite@@PAV2@@Z",
             "012544cc77422ab9d58e7fc85fead5f4595ec9ec10c817c9f37b567e9f9269e8"),
        ):
            with self.subTest(address=hex(address)):
                self.assert_native_export(ordinal, name, address)
                self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_tug_toy_favorite_and_shelf_chance_order(self):
        for address, encoded in (
            (0x571A99, "ff 90 68 07 00 00"), (0x571AAA, "ff 92 58 03 00 00"),
            (0x571AB6, "6a 19 8b ce ff 90 b8 02 00 00"),
            (0x571AC0, "84 c0 0f 84 57 01 00 00"),
            (0x571ACA, "53 8d 44 24 14 53 50 53 53 8b ce ff 92 84 03 00 00"),
            (0x571ADB, "3b c3 74 10"),
            (0x571AE1, "6a 32 8b ce ff 92 b8 02 00 00"),
            (0x571AF3, "ff 90 50 03 00 00"), (0x571B01, "ff 92 4c 03 00 00"),
            (0x571B1D, "6a 01 8d 4c 24 14 53 51 50 53"),
            (0x571B2E, "ff 92 84 03 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x571B10, 5), b"\xe8" + struct.pack("<i", 0x4E0950 - 0x571B15))

    def test_tug_toy_area_pet_hosts_and_ordered_type_tests(self):
        for address, encoded in (
            (0x4B65CE, "c7 44 24 1c 06 00 00 00"),
            (0x4B6603, "be 03 00 00 00 bf 02 00 00 00"),
            (0x4B6612, "c7 44 24 14 10 00 00 00"),
            (0x4B664C, "c7 44 24 14 1c 00 00 00"),
            (0x4B6680, "38 9c 24 a4 00 00 00 74 78"),
            (0x4B6721, "8b 0d 20 a8 66 00"), (0x4B679A, "8b 0d 20 a8 66 00"),
            (0x4B677D, "c7 44 24 34 e0 76 5a 00"),
            (0x4B67FE, "8d 88 30 34 00 00"),
            (0x4B6832, "8d b0 30 34 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address, target in ((0x4B6741, 0x4B9970), (0x4B67B5, 0x4B9780), (0x4B6804, 0x4C11D0)):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", target - address - 5))
        self.assertEqual(self.native_bytes(0x405940, 12), bytes.fromhex("8b 4c 24 04 8b 01 ff 50 10 c2 08 00"))
        self.assertEqual(struct.unpack("<I", self.native_bytes(0x5A76E0 + 0xC, 4))[0], 0x4C9350)
        self.assertEqual(struct.unpack("<I", self.native_bytes(0x5A76E0 + 0x14, 4))[0], 0x405940)

    def test_tug_toy_null_publication_and_stable_pruning(self):
        for address, encoded in (
            (0x4B6886, "3a c3 75 12"), (0x4B6899, "89 5d 04"),
            (0x4B68B5, "3b c3 74 12"), (0x4B68C0, "8b 4e 0c 51"),
            (0x58109F, "8b 89 44 3d 00 00"),
            (0x5810AD, "84 c0 74 57"),
            (0x58125B, "ff 92 60 02 00 00 84 c0 75 57"),
            (0x4C9618, "ff 52 0c 85 c0 74 44"),
            (0x4C961F, "8b 2f"), (0x4C9654, "8b 56 0c 8b cd 52"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x5810A8, 5), b"\xe8" + struct.pack("<i", 0x5300D0 - 0x5810AD))

    def test_tug_toy_pruning_dispatch_and_shifted_random_selection(self):
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        for slot, address in ((0x384, 0x4B6530), (0x768, 0x5755C0), (0x964, 0x581040), (0x968, 0x581200)):
            self.assertEqual(slots[slot // 4], address)
        for address, encoded in (
            (0x571B5E, "ff 90 64 09 00 00"), (0x571B6D, "ff 92 68 09 00 00"),
            (0x571B73, "3b c3 75 3c"), (0x571BB7, "53 51"),
            (0x571BC4, "3b f3 75 3d"),
            (0x571C05, "ff 15 a8 73 5a 00 c1 f8 02 99 f7 fe"),
            (0x571C15, "c1 e2 04 03 d6 8b 6a 0c"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x571BBD, 5), b"\xe8" + struct.pack("<i", 0x4C9520 - 0x571BC2))

    def test_tug_food_scene_adjective_operations_and_deletion(self):
        self.assertEqual(struct.unpack("<6I", self.native_bytes(0x4CA5DC, 24)),
                         (0x4CA4D5, 0x4CA4FD, 0x4CA525, 0x4CA54D, 0x4CA575, 0x4CA5A5))
        for address, encoded in (
            (0x420C90, "8a 81 c8 01 00 00 c3"),
            (0x4CA587, "ff 97 8c 01 00 00"),
            (0x4CA590, "2b c1 33 c9 99 33 c2 5e 2b c2 83 f8 0a 0f 9c c1"),
            (0x4CA5CA, "83 f8 14 0f 9c c1"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_food_scene_zero_flag_host_path_reloads_slots(self):
        self.assertEqual(self.native_bytes(0x41B9F2, 5), b"\xe8" + struct.pack("<i", 0x4C0C90 - 0x41B9F7))
        for address, encoded in (
            (0x4C0D41, "f6 c3 02"), (0x4C0DE5, "f6 c3 04"), (0x4C0F68, "f6 c3 08"),
            (0x4C1043, "f6 c3 01 74 73"),
            (0x4C10CF, "8b 87 10 01 00 00"), (0x4C10E6, "ff 52 0c"),
            (0x4C10F1, "8b 87 10 01 00 00"), (0x4C11A1, "8b 55 00 89 10"),
            (0x4C11A6, "8b 87 14 01 00 00 43 3b d8"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_food_spatial_null_paths_and_shelf_dispatch(self):
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        for slot, address in ((0x348, 0x4B57E0), (0x34C, 0x4B58B0), (0x350, 0x4B5910),
                              (0x68, 0x420C90)):
            self.assertEqual(slots[slot // 4], address)
        for address, encoded in (
            (0x4B5153, "85 ff"), (0x4B5162, "ff 50 34"),
            (0x4B517D, "57 8b ce ff 92 48 03 00 00"),
            (0x4B5192, "ff 90 4c 03 00 00"),
            (0x4B54CE, "57 8b ce ff 92 48 03 00 00"),
            (0x4B54E3, "ff 90 4c 03 00 00"),
            (0x4B54C4, "ff 52 28"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x4B54BB, 5), b"\xe8" + struct.pack("<i", 0x4BA5A0 - 0x4B54C0))

    def test_tug_food_shelf_presence_membership_and_zero_state(self):
        for address in (0x4B592D, 0x4B5949, 0x4B585D, 0x4B58C4):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", 0x4E0950 - address - 5))
        for address, encoded in (
            (0x4B57F3, "ff 50 1c"), (0x4B5800, "8d 8e 00 3d 00 00 ff 52 08 48"),
            (0x4B5831, "8b b6 64 3b 00 00"), (0x4B586C, "3b f7"),
            (0x4B58D3, "8b 82 60 3c 00 00"), (0x4B58DD, "85 c0 0f 94 c0"),
            (0x4B5954, "8b 80 64 3b 00 00"), (0x4B5979, "8b 0d 20 a8 66 00"),
            (0x4B5983, "3b c1"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_food_spatial_shell_rereads_and_wrapping_rectangle(self):
        for address in (0x4B51A0, 0x4B51AF, 0x4B54F1, 0x4B5500):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", 0x4783F0 - address - 5))
        for address, encoded in (
            (0x4B51A5, "8b 88 74 02 00 00"), (0x4B51B4, "8b 48 30"),
            (0x4B51E4, "8b 0d cc aa 66 00"), (0x4B5535, "8b 0d cc aa 66 00"),
            (0x4BA5A0, "a1 38 a3 66 00 c3"),
            (0x4B556D, "8d 70 f6 8d 78 0a"), (0x4B5577, "8d 51 f6"),
            (0x4B557C, "83 c1 0a"),
            (0x4B557F, "89 13 89 73 04 89 4b 08 89 7b 0c"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_food_complete_native_bodies_and_exports(self):
        for address, size, ordinal, name, digest in (
            (0x4FEA20, 0x547, 5515, "?MeetFoodFinickinessRequirement@PetSprite@@UAE_NPAVAlpoSprite@@@Z",
             "e9a772e9e95b265aa4336d53dc5fc737cc819d42a28ad570e0263aa6bc4485b0"),
            (0x5303E0, 0x28, 4909, "?GetSpriteAttitude@Personality@@QBEXHAAVDataValue@@@Z",
             "248e908e0ff248ed20b492ee28feed7ad7217710d76e51afb337ad6d4e2cf2f5"),
            (0x4BDC60, 0x23, 5093, "?HasState@Allele@@QBE_NH@Z",
             "4b3b35435b25aa7bac54f3c38668dc90ea8190d926f4a5e9d33dcf5c39a11fa8"),
            (0x4BDC90, 0x1E, 5651, "?PickState@Allele@@QBEHXZ",
             "897dd5d8be4107ca99bef07f48d52d47f128c77a25ef8a3deaa2b03e4a4f91fe"),
            (0x4BE340, 0x52, 1592, "??4DataValue@@QAEAAV0@ABV0@@Z",
             "e2a567ad691201a736fbbc106a17d8613e227dd1389198ed005d11ce18bcf2a8"),
            (0x4CA170, 0x91, 6016, "?ScreenAlpo@ManyMatch@@UBEPAVAlpoSprite@@PAV2@@Z",
             "293a11ad115bfc21dc3561ab330cd7c7a80c626bd0c028dd953403a65a903ce1"),
        ):
            with self.subTest(address=hex(address)):
                self.assert_native_export(ordinal, name, address)
                self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_tug_food_assignment_updates_source_and_preserves_stamp_and_categorical_width(self):
        for address, target in ((0x530400, 0x4BE340), (0x4BE34A, 0x4BE1F0)):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", target - address - 5))
        for address, encoded in (
            (0x4BE348, "8b cf"), (0x4BE34F, "8a 47 12 84 c0 88 46 12 74 08"),
            (0x4BE359, "8b 47 04 89 46 04 eb 0c"),
            (0x4BE361, "8b 4f 04 89 4e 04 8b 57 08 89 56 08"),
            (0x4BE37F, "8b 47 14 89 46 14 8b 4f 18 89 4e 18 8b c6 5f 5e c2 04 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_food_record_order_local_threshold_and_deterministic_switch(self):
        for address, target in (
            (0x4FEA89, 0x5303E0), (0x4FEA96, 0x4BDC60), (0x4FEAC3, 0x5303E0),
            (0x4FEB59, 0x4BE1F0), (0x4FEB91, 0x5303E0), (0x4FEB9A, 0x4BDC90),
        ):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", target - address - 5))
        for address, encoded in (
            (0x4FEA76, "6a 07"), (0x4FEAAF, "6a 28"), (0x4FEB85, "6a 27"),
            (0x4FEB6A, "8d 2c 01"), (0x4FEB70, "ff 92 2c 07 00 00"),
            (0x4FEB76, "3b c5 0f 8e a5 03 00 00"),
            (0x4FEB9F, "48 83 f8 03 0f 87 7a 03 00 00 ff 24 85 68 ef 4f 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(struct.unpack("<4I", self.native_bytes(0x4FEF68, 16)),
                         (0x4FEBB0, 0x4FEEE3, 0x4FEC19, 0x4FEEA2))

    def test_tug_food_special_categories_keep_strict_trait_thresholds(self):
        for address, encoded in (
            (0x4FEAC8, "83 fd 01"), (0x4FEADD, "83 f8 05"),
            (0x4FEAE8, "6a 10"), (0x4FEAF3, "85 c0 0f 85 e3 00 00 00"),
            (0x4FEAFD, "6a 02"), (0x4FEB08, "83 f8 32 7c 15"),
            (0x4FEB0F, "6a 09"), (0x4FEB1A, "85 c0 0f 8e bc 00 00 00"),
            (0x4FEB3B, "83 fd 0e"), (0x4FEB44, "83 fd 06"),
            (0x4FEBDE, "83 fd 07"), (0x4FEBED, "6a 0a"),
            (0x4FEBF8, "83 f8 5a 7f 15"), (0x4FEC09, "83 f8 50 0f 8e 15 ff ff ff"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_food_placement_match_request_and_named_spatial_getters(self):
        self.assertEqual(self.native_bytes(0x4CA5E0, 4), struct.pack("<I", 0x4CA4FD))
        self.assertEqual(self.native_bytes(0x4CA519, 6), bytes.fromhex("3b c2 5f 0f 9d c1"))
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        for slot, address in ((0x4DC, 0x4FEA20), (0x318, 0x4B5130), (0x328, 0x4B5490)):
            self.assertEqual(slots[slot // 4], address)
        for address, encoded in (
            (0x4FEC32, "53"), (0x4FEC9D, "89 5c 24 20"),
            (0x4FECB6, "c7 00 08 00 00 00"), (0x4FECC5, "c7 00 01 00 00 00"),
            (0x4FECD4, "c7 00 4b 00 00 00"), (0x4FECDA, "c7 44 24 54 4b 00 00 00"),
            (0x4FECEB, "c7 00 17 00 00 00"), (0x4FECF6, "c7 00 01 00 00 00"),
            (0x4FED0A, "a1 20 a8 66 00"), (0x4FED0F, "53 8d 4c 24 18 53"),
            (0x4FED37, "ff 90 18 03 00 00 33 ff 3b eb 7e 5d"),
            (0x4FED54, "ff 92 28 03 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        self.assertEqual(self.native_bytes(0x4FED1C, 5), b"\xe8" + struct.pack("<i", 0x41B990 - 0x4FED21))

    def test_tug_food_placement_half_open_inset_and_non_short_circuit_loop(self):
        for address, encoded in (
            (0x4FED62, "83 e9 14 83 c0 14"), (0x4FED73, "3b c8"),
            (0x4FED79, "7c 20"), (0x4FED7B, "3b 4c 24 60 7d 1a"),
            (0x4FED8C, "3b c1 7c 0b"), (0x4FED90, "3b 44 24 64 7d 05"),
            (0x4FED96, "c6 44 24 13 01 47 3b fd 7c a3"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_relationship_memory_complete_native_bodies(self):
        for address, size, ordinal, name, digest in (
            (0x5300D0, 0x9B, 3390, "?DoIKnowOfSprite@Personality@@QBE_NABV?$XTSmartPtr@PAVAlpoSprite@@@@@Z",
             "48d8fbb546a7dbb3e198134428e9d3824b32eb09c12a22e0044c403892eeb2dc"),
            (0x52FBA0, 0x12E, 4149, "?GetAttitudeTowardsSprite@Personality@@QBEHABV?$XTSmartPtr@PAVAlpoSprite@@@@AAVXTimestamp@@@Z",
             "77772c07f7dbf85d2ae8a20693c2eef592a5d52d7beb518053c0b62c85a00c63"),
            (0x531440, 0x80, 4120, "?GetAffinity@AssociationMatrix@@QBE_NABVXGUID@@AAVAffinityDescriptor@@@Z",
             "936cd184a771921c71af51e5e4935a766295f34c3cafa7e28287191e66f27478"),
            (0x533290, 0x1E, 4834, "?GetRelations@One2OneDescriptor@@QBEXAAVAffinityDescriptor@@@Z",
             "7015956e9fcd01156dab8fefffeb844c7009be61695c5a1e0ee0e1ecf12c3570"),
            (0x500980, 0x51, 5350, "?IsThisATrainableTreat@PetSprite@@UAE_NPAVAlpoSprite@@@Z",
             "f8ff56fb876932b512b35c116a7a0c769d9bdbd5c435063f5b22db287bf9e7ce"),
            (0x5751E0, 0x21E, 4922, "?GetSpriteRelationship@PetSprite@@UAEXPAVAlpoSprite@@AAURelationshipType@@_N@Z",
             "64cc6017f9876a782e8e625d6f735294cff2c49a5a4e8af45c7fffb2e42f4003"),
        ):
            with self.subTest(address=hex(address)):
                self.assert_native_export(ordinal, name, address)
                self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_tug_relationship_familiarity_uses_guid_or_class_not_both(self):
        for address, encoded in (
            (0x5300EF, "8b b1 7c bb 05 00"), (0x530100, "ff 92 6c 02 00 00"),
            (0x530108, "74 22"), (0x530114, "05 b4 39 00 00"),
            (0x530119, "8d 4c 39 10"), (0x530120, "ff 15 3c 74 5a 00"),
            (0x530134, "66 8b 6c 38 20"), (0x530139, "ff 92 88 01 00 00"),
            (0x53013F, "66 3b e8 74 1d"), (0x53014C, "83 c7 24"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_relationship_attitude_constructs_and_matches_before_association_and_clamp(self):
        for address, target in ((0x52FC05, 0x532840), (0x52FC2B, 0x5323D0), (0x52FC97, 0x531760)):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", target - address - 5))
        self.assertEqual(self.native_bytes(0x52FC25, 6), bytes.fromhex("8b 89 80 bb 05 00"))
        self.assertEqual(self.native_bytes(0x52FC9C, 9), bytes.fromhex("03 44 24 10 83 f8 64 7e 07"))
        self.assertEqual(self.native_bytes(0x52FCAC, 8), bytes.fromhex("85 c0 7d 09 33 c0 eb 05"))

    def test_tug_relationship_affinity_default_and_flag_select_exact_stored_pairs(self):
        self.assert_native_export(6273, "?SetTemporaryRelations@One2OneDescriptor@@QAEXABVAffinityDescriptor@@@Z", 0x5332E0)
        for address, encoded in (
            (0x53146F, "83 c3 24"), (0x53147D, "c7 00 01 00 00 00 c7 40 04 00 00 00 00"),
            (0x531496, "8a 4c 90 20"), (0x53149D, "84 c9 74 05"),
            (0x5314A1, "83 c0 18 eb 03 83 c0 10"),
            (0x533290, "8a 41 20 84 c0 8d 41 18 75 03 8d 41 10"),
            (0x5332E4, "c6 41 20 01"), (0x5332EA, "89 51 18"), (0x5332F0, "89 41 1c"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_relationship_trainable_treat_thresholds_and_short_circuit_order(self):
        for address, encoded in (
            (0x500991, "6a 0b"), (0x50099B, "83 f8 5a 7c 2b"),
            (0x5009A2, "6a 02"), (0x5009AC, "83 f8 05 74 1a"),
            (0x5009B3, "6a 0c"), (0x5009BD, "83 f8 64 75 09"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_relationship_known_flag_survives_defaults_and_shell_is_requeried(self):
        for address in (0x57527B, 0x575284, 0x575394, 0x57539D):
            self.assertEqual(self.native_bytes(address, 5), b"\xe8" + struct.pack("<i", 0x4783F0 - address - 5))
        for address, encoded in (
            (0x57524E, "88 47 04"), (0x575272, "38 5f 04 0f 84 e3 00 00 00"),
            (0x575289, "38 58 2b"), (0x5753A2, "38 58 2b"),
            (0x575362, "c7 07 32 00 00 00"), (0x57536A, "c7 47 08 01 00 00 00 89 5f 0c"),
            (0x57533C, "8b 44 24 10 8b 4c 24 14 89 47 08 89 4f 0c"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_relationship_novelty_maps_confidence_and_pushes_event_twenty_two(self):
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        for slot, address in ((0x798, 0x500980), (0x410, 0x4B8B40), (0x790, 0x4FFD90)):
            self.assertEqual(slots[slot // 4], address)
        for address, encoded in (
            (0x575374, "75 73"), (0x57538A, "ff 90 98 07 00 00"),
            (0x5753B4, "83 f8 0c 74 30"), (0x5753BB, "6a 0a 6a 32 6a 03"),
            (0x5753C3, "ff 97 10 04 00 00"), (0x5753CC, "ff 97 b8 02 00 00"),
            (0x5753DD, "50 55 6a 16 8b ce ff 97 90 07 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_willingness_complete_bodies_and_exports_are_pinned(self):
        for address, size, ordinal, name, digest in (
            (0x520320, 0xAE, 2716, "?AmIOKToDoStuff@PetSprite@@UAE_NXZ",
             "f27a7e6e8c2e11aacb538216f71d74692119107eaa5455928117cd7f91598d48"),
            (0x5203D0, 0xF4, 5106, "?IFeelOKAbout@PetSprite@@UAE_NPAVAlpoSprite@@@Z",
             "16f217e75954ee16034384718f70e6e80278411ecca971ba8759941bbaf87298"),
            (0x5204D0, 0x130, 5105, "?IFeelFinickyAbout@PetSprite@@UAE_NPAVAlpoSprite@@@Z",
             "8ca103a97438c66f7d83c31a9b9fb34c22c1aeff772c7c77b2f8f5ed30535412"),
        ):
            with self.subTest(address=hex(address)):
                self.assert_native_export(ordinal, name, address)
                self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)

    def test_tug_willingness_dispatch_distinguishes_biorhythms_from_behavior_traits(self):
        slots = vtable_slots(self.native, 0x5B7E28)[0]
        for slot, address in ((0x414, 0x4B8CA0), (0x72C, 0x4F5C70), (0x760, 0x5751E0),
                              (0x4DC, 0x4FEA20), (0x2B8, 0x420B90), (0x7E8, 0x520320),
                              (0x7F0, 0x5203D0), (0x7F4, 0x5204D0)):
            self.assertEqual(slots[slot // 4], address)
        self.assert_native_export(4778, "?GetPetBiorhythm2@PetSprite@@UBEHPBVAlpoSprite@@W4PetBiorhythm@@@Z", 0x4F5C70)
        self.assert_native_export(5003, "?GetTraitValue2@CharacterSprite@@UAEHPBV1@W4BehaviorTrait@@@Z", 0x4B8CA0)
        self.assert_native_export(4922, "?GetSpriteRelationship@PetSprite@@UAEXPAVAlpoSprite@@AAURelationshipType@@_N@Z", 0x5751E0)
        self.assert_native_export(5515, "?MeetFoodFinickinessRequirement@PetSprite@@UAE_NPAVAlpoSprite@@@Z", 0x4FEA20)

    def test_tug_willingness_general_gate_reads_all_channels_then_all_chance_conditions(self):
        for address, encoded in (
            (0x520327, "6a 00"), (0x520334, "6a 01"), (0x520345, "6a 03"),
            (0x52032C, "ff 90 2c 07 00 00"), (0x52033B, "ff 92 2c 07 00 00"),
            (0x52034A, "ff 90 2c 07 00 00"),
            (0x520350, "83 ff 14 8b d8 7f 14"), (0x520370, "83 fd 14 7f 14"),
            (0x52038E, "83 fb 32 7c 16"), (0x520395, "b8 64 00 00 00 2b c3"),
            (0x52035C, "ff 92 b8 02 00 00"), (0x52037A, "ff 90 b8 02 00 00"),
            (0x52039F, "ff 92 b8 02 00 00"), (0x5203AB, "8a 4c 24 12"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_willingness_okay_uses_relationship_field_zero_before_ordered_emotions(self):
        for address, encoded in (
            (0x5203DB, "85 ff 0f 84 d7 00 00 00"),
            (0x5203F3, "8d 4c 24 0c 6a 00 51 57"),
            (0x5203FF, "ff 90 60 07 00 00"),
            (0x520405, "8b 44 24 0c 83 f8 32 7d 1a"),
            (0x520410, "b9 64 00 00 00 2b c8"),
            (0x52041A, "ff 92 b8 02 00 00 84 c0 0f 85 80 00 00 00"),
            (0x52042D, "ff 92 6c 02 00 00"),
            (0x52043E, "6a 02"), (0x520451, "6a 04"), (0x520464, "6a 06"),
            (0x520477, "6a 08"), (0x52048A, "6a 0a"),
            (0x520445, "83 f8 32 7f 5e"), (0x520458, "83 f8 32 7f 4b"),
            (0x52046B, "83 f8 32 7f 38"), (0x52047E, "83 f8 32 7f 25"),
            (0x520491, "83 f8 32 7f 12"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_willingness_finicky_cursor_thresholds_and_fallthrough_are_exact(self):
        for address, encoded in (
            (0x5204E3, "6a 09 56 ff 90 14 04 00 00"),
            (0x5204EC, "83 f8 32 0f 8e 03 01 00 00"),
            (0x5204F7, "6a 01 56 8b ce ff 92 2c 07 00 00"),
            (0x520502, "83 f8 5a 0f 9f c3"),
            (0x52050D, "3b f8 75 2c"),
            (0x520517, "6a 0a"), (0x520527, "6a 19"),
            (0x520521, "84 c0 74 18"), (0x520531, "84 c0 74 08"),
            (0x52053F, "6a 0c"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_willingness_finicky_food_and_target_predicate_precedence(self):
        for address, encoded in (
            (0x520549, "85 c0 7e 16"), (0x520552, "ff 92 dc 04 00 00"),
            (0x520558, "f6 d8 1b c0 5f 5e 40"),
            (0x520567, "ff 50 20"), (0x520570, "6a 1d"), (0x520580, "6a 1f"),
            (0x52057A, "85 c0 7f 7a"), (0x52058A, "85 c0 7f 6a"),
            (0x520590, "6a 32"), (0x5205A4, "ff 50 1c"), (0x5205AD, "6a 5a"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_willingness_finicky_pet_cast_and_second_trait_read(self):
        for address, encoded in (
            (0x5205C1, "ff 50 10"), (0x5205CA, "68 a0 77 64 00 68 b0 bf 63 00 6a 00 57"),
            (0x5205E3, "6a 09 50 ff 92 14 04 00 00"),
            (0x5205EC, "83 f8 32 5f 5e 5b 0f 9e c0"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        expected = b".?AVPetSprite@@\0"
        self.assertEqual(self.native_bytes(0x6477A8, len(expected)), expected)

    def test_tug_filter_complete_body_and_constructor_goal_flags_are_pinned(self):
        self.assertEqual(sha256(self.native_bytes(0x54FDB0, 0x81F)).hexdigest(),
                         "a6f00fa6014497c07dfcaea199d70d6758bf805376f0bed3e94c07ad96fdb6f6")
        self.assertEqual(self.native_bytes(0x5505CC, 3), bytes.fromhex("c2 24 00"))
        self.assertEqual(self.native_bytes(0x54FD70, 10), bytes.fromhex(
            "68 89 4e 00 00 e8 e6 b0 fc ff"))
        self.assertEqual(self.native_bytes(0x51AE78, 9), bytes.fromhex(
            "88 48 19 88 48 1a 88 48 1b"))
        self.assertEqual(self.native_bytes(0x54FD80, 4), bytes.fromhex("c6 46 14 01"))

    def test_tug_filter_common_gates_use_the_original_primary_and_adjective_indices(self):
        for address, encoded in (
            (0x54FE16, "66 39 bd 00 49 00 00"),
            (0x54FE30, "ff 92 7c 04 00 00"),
            (0x54FE47, "ff 90 80 04 00 00"),
            (0x54FE6F, "6a 01 8b cd ff 92 8c 01 00 00"),
            (0x54FE9C, "ff 90 e8 07 00 00"),
            (0x54FEBA, "6a 00 ff 92 8c 01 00 00 83 f8 04"),
            (0x54FECE, "6a 00 8b 01 ff 90 8c 01 00 00 83 f8 05"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_filter_nearby_chance_bands_and_direct_draw_are_not_uniform_or_inclusive(self):
        self.assertEqual(sha256(self.native_bytes(0x520600, 0x27)).hexdigest(),
                         "a857612d6557c0536ca8d348a57ecffce0125568cce701bb8d35d8332cffcf56")
        self.assertEqual(self.native_bytes(0x54FF32, 19), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 64 00 00 00 f7 f9 3b d7"))
        self.assertEqual(self.native_bytes(0x54FF45, 6), bytes.fromhex("0f 8d 67 06 00 00"))
        self.assertEqual(self.native_bytes(0x54FF54, 10), bytes.fromhex(
            "57 6a 13 50 ff 92 e0 07 00 00"))

    def test_tug_filter_pet_event_assigns_found_target_before_later_rejections(self):
        for address, encoded in (
            (0x54FF08, "ff 92 6c 02 00 00"),
            (0x54FF1A, "ff 50 18"),
            (0x54FF83, "ff 90 7c 08 00 00"),
            (0x54FFAC, "89 43 0c"),
            (0x54FFC9, "39 7b 0c 0f 84 e0 05 00 00"),
            (0x550005, "ff 90 20 09 00 00"),
            (0x550014, "ff 92 20 09 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_filter_toy_search_uses_thirty_five_then_twenty_nine_equality_queries(self):
        for address, encoded in (
            (0x574C45, "c7 44 24 0c 23 00 00 00"),
            (0x574C56, "c7 00 02 00 00 00"),
            (0x574C61, "89 38"),
            (0x574C77, "57 50 8b ce ff 92 3c 08 00 00"),
            (0x574D78, "c7 44 24 10 1d 00 00 00 89 7c 24 0c"),
            (0x574D92, "c7 00 02 00 00 00"),
            (0x574DB1, "57 50 8b ce ff 92 3c 08 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_filter_relationship_packet_and_adult_boundaries_match_native_helpers(self):
        for address, size, digest in (
            (0x551E60, 0x29, "9028173799070686f6b7577f102a9dbc3cebad86356131c596b436670e844e1a"),
            (0x551D70, 0xE2, "3f771eeda92b64678bb096b4c6dbeb362a0454cd7377597dadd28d12140077d0"),
            (0x57F9B0, 0x38, "31a36191ad9f6236fec036a76835f8c7d885b794866b9a1f3c4282fc72898c18"),
        ):
            self.assertEqual(sha256(self.native_bytes(address, size)).hexdigest(), digest)
        for address, encoded in (
            (0x54FFDA, "c7 84 24 90 00 00 00 01 00 00 00"),
            (0x54FFEC, "c7 84 24 a0 00 00 00 02 00 00 00"),
            (0x54FFFE, "89 bc 24 a8 00 00 00"),
            (0x550045, "ff 90 18 08 00 00"),
            (0x55007D, "ff 92 14 08 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_filter_cursor_event_requires_a_real_tug_toy_and_exact_cursor_pointer(self):
        for address, encoded in (
            (0x550120, "83 f8 14"),
            (0x55014E, "ff 92 5c 03 00 00"),
            (0x55015F, "6a 02 8b 01 ff 90 8c 01 00 00 83 f8 23"),
            (0x550180, "e8 1b a4 f6 ff 39 06"),
            (0x55019A, "c7 44 24 60 f4 01 00 00"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)

    def test_tug_filter_trait_request_order_differs_between_pet_and_cursor_events(self):
        for address in (0x55008B, 0x5500CD):
            self.assertEqual(self.native_bytes(address, 4), bytes.fromhex("6a 64 6a 64"))
        for address in (0x550192, 0x5501D9):
            self.assertEqual(self.native_bytes(address, 4), bytes.fromhex("6a 32 6a 64"))
        for address, trait in ((0x55009B, 1), (0x5500DA, 0), (0x5501AA, 0), (0x5501E6, 1)):
            self.assertEqual(self.native_bytes(address, 2), bytes((0x6A, trait)))
        for address in (0x5500B3, 0x5500F5, 0x5501C2, 0x550201):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x530A80 - address - 5))

    def test_tug_filter_repeats_target_feelings_then_writes_priority_and_separate_score_divisions(self):
        for address, encoded in (
            (0x55022D, "ff 92 f0 07 00 00"), (0x550244, "ff 92 f4 07 00 00"),
            (0x5503C5, "ff 92 f0 07 00 00"), (0x5503DB, "ff 92 f4 07 00 00"),
            (0x550551, "c7 01 62 00 00 00"),
            (0x550563, "8b 44 24 60 99 f7 f9 8b d8"),
            (0x550578, "8d 0c 40 8b 44 24 54 99 f7 f9 8b f0"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.native_bytes(address, len(expected)), expected)
        for address in (0x550342, 0x5504DF):
            self.assertEqual(self.native_bytes(address, 5),
                             b"\xe8" + struct.pack("<i", 0x530B00 - address - 5))

    def test_engine_deletion_wrappers_explain_every_unmatched_virtual_export(self):
        pe = PeFile(self.root / "Petz 5.exe")
        exports = {e["name"]: e["address"] for e in named_exports(pe)}
        self.assertEqual(exports["??1XSmartObject@@UAE@XZ"], "0x004058d0")
        self.assertEqual(exports["?PetzDelete@@YAXPAX@Z"], "0x00463fe0")
        self.assertEqual(exports["??1AlpoSprite@@UAE@XZ"], "0x004a6bf0")
        unexported, matched = 0, 0
        for item in self.inventory["engineBases"]:
            with self.subTest(name=item["name"]):
                deletion = item["deletingDestructor"]
                self.assertIsNotNone(deletion)
                self.assertEqual(deletion["slot"], "0x0")
                wrapper = int(deletion["wrapper"], 16)
                slot = pe.rva_offset(int(deletion["table"], 16) - 0x400000, 4)
                self.assertEqual(struct.unpack_from("<I", pe.data, slot)[0], wrapper)
                self.assertEqual(deletion["virtualBaseDestructor"], "0x004058d0")
                self.assertEqual(deletion["deallocator"], "0x00463fe0")
                self.assertIn(deletion["virtualBaseOffset"], [t["objectOffset"] for t in item["tables"]])
                offset = pe.rva_offset(wrapper - 0x400000, 41)
                expected = bytearray(deletion_fixture()[2300:2341])
                struct.pack_into("<i", expected, 10, deletion["virtualBaseOffset"])
                for name, position in (("destructor", 3), ("virtualBaseDestructor", 14), ("deallocator", 27)):
                    struct.pack_into("<i", expected, position + 1,
                                     int(deletion[name], 16) - (wrapper + position + 5))
                self.assertEqual(pe.data[offset:offset + 41], expected)
                unexported += not deletion["destructorExports"]
                for member in item["declaredExports"]:
                    if member["kind"] == "virtual" and not member["vtableMatches"]:
                        self.assertEqual(member["member"], "destructor")
                        self.assertEqual(member["address"], deletion["destructor"])
                        self.assertIn(member["name"], deletion["destructorExports"])
                        matched += 1
        self.assertEqual((unexported, matched), (48, 52))
        stool = next(i for i in self.inventory["engineBases"] if i["name"] == "Sprite_Stol")["deletingDestructor"]
        self.assertEqual((stool["wrapper"], stool["destructor"], stool["virtualBaseOffset"]),
                         ("0x004a4090", "0x004a40c0", 0x3C78))
        for address, expected in (
            (0x4A40E3, bytes.fromhex("c7 06 54 b9 5a 00")),
            (0x4A410B, bytes.fromhex("8b 8e 60 3c 00 00")),
            (0x4A4119, bytes.fromhex("85 c9 74 10 8b 11 6a 01 ff 12")),
            (0x4A4123, bytes.fromhex("c7 86 60 3c 00 00 00 00 00 00")),
            (0x4A4137, b"\xe8" + struct.pack("<i", 0x4A6BF0 - 0x4A413C)),
        ):
            offset = pe.rva_offset(address - 0x400000, len(expected))
            self.assertEqual(pe.data[offset:offset + len(expected)], expected)

    def test_stool_variants_inherit_185_primary_slots_after_import_resolution(self):
        native = PeFile(self.root / "Petz 5.exe")
        exports = {e["ordinal"]: int(e["address"], 16) for e in named_exports(native)}
        parent, _ = vtable_slots(native, 0x5B3FD8)
        offset = native.rva_offset(0x594306 - 0x400000, 6)
        self.assertEqual(native.data[offset:offset + 6], bytes.fromhex("ff 25 44 73 5a 00"))
        dll, symbol = imported_symbols(native, 0x400000)[0x5A7344]
        self.assertEqual((dll.lower(), symbol), ("msvcrt.dll", "_purecall"))
        for filename, name, digest in (
            ("Short Stool.toy", "Sprite_Stol_S1", "42ddefd7e7d736447ebe5ab978de5139a42c91c5a2db2098b2746a0c0e045065"),
            ("Tall Stool.toy", "Sprite_Stol_T1", "a9a427e562db3bb3f7bc0c126008fe9aac399841c7c6a3383ebf244410e969bc"),
        ):
            with self.subTest(module=filename):
                pe = PeFile(self.root / "Resource" / "Toyz" / filename)
                self.assertEqual(sha256(pe.data).hexdigest(), digest)
                item, = class_metadata(pe, {name}, include_secondary=True)["types"]
                self.assertEqual(item["primaryTables"][0]["directBases"], ["Sprite_Stol"])
                imports = imported_symbols(pe, 0x10000000)

                def resolve(target):
                    return imported_executable_target(pe, 0x10000000, imports, exports, target)

                child, _ = vtable_slots(pe, 0x10002490)
                self.assertEqual(len(child), len(parent))
                self.assertEqual(len(child), 188)
                changes = [(index * 4, target) for index, target in enumerate(child)
                           if resolve(target) != parent[index]]
                self.assertEqual(changes, [(0, 0x100011D0), (0x2E4, 0x100012A0), (0x2EC, 0x10001330)])
                host, = [t for t in item["secondaryTables"] if t["objectOffset"] == 0x3430]
                slots, _ = vtable_slots(pe, int(host["vtables"][0]["address"], 16))
                self.assertEqual(resolve(slots[2]), 0x4A45B0)
                for address, expected in ((0x10001340, "83 c6 05"), (0x1000134A, "83 ef 05"),
                                          (0x1000134D, "8d 51 0c"), (0x1000135C, "c2 14 00")):
                    raw = bytes.fromhex(expected)
                    offset = pe.rva_offset(address - 0x10000000, len(raw))
                    self.assertEqual(pe.data[offset:offset + len(raw)], raw)

    def test_stool_engine_owns_ledge_registration_updates_and_removal(self):
        pe = PeFile(self.root / "Petz 5.exe")

        def raw(address, size):
            offset = pe.rva_offset(address - 0x400000, size)
            return pe.data[offset:offset + size]

        exports = {e["name"]: e["address"] for e in named_exports(pe)}
        for name, address in (
            ("??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z", "0x004c6b50"),
            ("?AddLedge@Area@@QAEXPAVLedge@@@Z", "0x004ae2e0"),
            ("?RemoveLedge@Area@@QAEXPAVLedge@@@Z", "0x004ae3c0"),
            ("?SetBounds@Ledge@@QAEABU?$XTRect@HJ@@ABU2@@Z", "0x004c6cc0"),
            ("?RunUpdate@ToySprite@@UAEXXZ", "0x0058bd00"),
        ):
            self.assertEqual(exports[name], address)
        for call, target in ((0x4A4171, 0x4EBDB0), (0x4A41ED, 0x4C6B50), (0x4A4231, 0x4C6B50),
                             (0x4A4207, 0x4AE2E0), (0x4A424B, 0x4AE2E0), (0x4A4285, 0x4EBE10),
                             (0x4A42B4, 0x4AE3C0), (0x4A42DD, 0x4AE3C0), (0x4A45BB, 0x58BD00),
                             (0x4A4656, 0x4A4420), (0x4A46B0, 0x4C6CC0), (0x4A46D9, 0x4C6CC0),
                             (0x4A472D, 0x4C6CC0), (0x4A473D, 0x4C6CC0), (0x4A4752, 0x4A4310)):
            self.assertEqual(raw(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(raw(0x6453F4, 9), b"RestingA\0")
        self.assertEqual(raw(0x63BF38, 12), b".?AVHost@@\0\0")
        self.assertEqual(raw(0x643CA0, 12), b".?AVArea@@\0\0")
        self.assertEqual(raw(0x4A462E, 6), bytes.fromhex("8d b3 d0 cb ff ff"))
        self.assertEqual(raw(0x4A4684, 6), bytes.fromhex("ff 97 ec 02 00 00"))
        self.assertEqual(raw(0x4A46BD, 9), bytes.fromhex("b8 0f 00 00 00 03 d0 2b c8"))
        self.assertEqual(raw(0x4A46DE, 7), bytes.fromhex("c6 83 40 08 00 00 01"))
        self.assertEqual(raw(0x4A4757, 7), bytes.fromhex("c6 83 40 08 00 00 00"))

    def test_auto_rolling_ball_factory_and_lnz_scp_initializer_are_native_linked(self):
        self.assertEqual(self.toy_bytes(0x100028F8, 22), bytes.fromhex(
            "8b 87 08 03 00 00 83 f8 04 0f 87 82 00 00 00 ff 24 85 90 29 00 10"))
        self.assertEqual(struct.unpack("<5I", self.toy_bytes(0x10002990, 20)),
                         (0x1000290E, 0x10002933, 0x10002933, 0x10002933, 0x10002954))
        self.assertEqual(self.toy_bytes(0x1000290E, 5), bytes.fromhex("68 1c 3d 00 00"))
        self.assertEqual(self.toy_bytes(0x10002924, 5),
                         b"\xe8" + struct.pack("<i", 0x10001110 - 0x10002929))
        self.assertEqual(self.toy_bytes(0x1000118F, 6), bytes.fromhex("c7 03 30 45 00 10"))
        self.assertEqual(struct.unpack("<I", self.toy_bytes(0x10004530 + 0x2E4, 4))[0], 0x10001360)
        self.assertEqual(self.toy_bytes(0x10001360, 23), bytes.fromhex(
            "56 8b f1 6a 00 68 1c 3d 00 00 8b 06 68 90 65 00 10 ff 90 18 03 00 00"))
        self.assertEqual(self.toy_bytes(0x10006590, 8), b"Ball_A1\0")
        self.assertEqual(struct.unpack("<I", self.toy_bytes(0x10004530 + 0x318, 4))[0], 0x1000349A)
        self.assertEqual(self.toy_bytes(0x1000349A, 6), bytes.fromhex("ff 25 7c 40 00 10"))
        self.assertEqual(struct.unpack("<I", self.toy_bytes(0x1000407C, 4))[0], 0x80000000 | 5235)
        self.assert_native_export(5235, "?InitToyLnzAndScp@ToySprite3D@@UAEXPBDI0@Z", 0x4EC320)
        self.assert_native_export(941, "??0ToySprite3D@@QAE@XZ", 0x4EBF50)

    def test_auto_rolling_ball_three_conditional_adjective_writes_match_reference(self):
        self.assertEqual(self.toy_bytes(0x10001377, 12), bytes.fromhex(
            "8a 44 24 08 84 c0 0f 84 64 01 00 00"))
        self.assertEqual(self.toy_bytes(0x10001383, 44), bytes.fromhex(
            "8b 16 53 57 6a 01 6a 02 8b ce ff 92 90 01 00 00 "
            "8b 06 6a 03 6a 06 8b ce ff 90 90 01 00 00 "
            "8b 16 6a 09 6a 07 8b ce ff 92 90 01 00 00"))
        self.assertEqual(struct.unpack("<I", self.toy_bytes(0x10004530 + 0x190, 4))[0], 0x100036C8)
        self.assertEqual(self.toy_bytes(0x100036C8, 6), bytes.fromhex("ff 25 f0 41 00 10"))
        self.assertEqual(struct.unpack("<I", self.toy_bytes(0x100041F0, 4))[0], 0x80000000 | 6040)
        self.assert_native_export(6040, "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z", 0x4206D0)
        with WORKBOOK.open(encoding="utf-8", newline="") as stream:
            cells = {row["cell"]: row["value"] for row in csv.DictReader(stream, delimiter="\t")}
        self.assertEqual([(cells[f"B{row}"], cells[f"E{row}"]) for row in (5, 9, 10)],
                         [("2.0", "1.0"), ("6.0", "3.0"), ("7.0", "9.0")])
