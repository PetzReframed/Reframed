"""Authored room modules for the shared room inventory (babyz/rooms.md)."""

from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import AssetError
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.room_inventory import alpo_records, content_inventory, room_inventory

IMAGE_BASE = 0x10000000
STAMP = 0x38200000
FRIDGE_CABINET = r"\Art\Sprites\Area\Kitchen\Kitchen_Fridge_Cabinet.flm"
MILK = r"\Resource\Toyz\Milk Bottle.toy"


def backdrop() -> bytes:
    # Each three-pixel row ends with one padding byte. The file stores the bottom row first.
    rows = bytes([1, 0, 1, 0xff, 0, 1, 0, 0xff])
    palette = bytes.fromhex("33221100 66554400")
    dib = struct.pack("<IiiHHIIiiII", 40, 3, 2, 1, 8, 0, len(rows), 0, 0, 2, 0)
    start = 14 + len(dib) + len(palette)
    return struct.pack("<2sIHHI", b"BM", start + len(rows), 0, 0, start) + dib + palette + rows


def pcm_clip(pair: bytes) -> bytes:
    fmt = struct.pack("<HHIIHH", 1, 1, 8000, 8000, 1, 8)
    body = b"WAVEfmt " + struct.pack("<I", len(fmt)) + fmt + b"data" + struct.pack("<I", len(pair)) + pair
    return b"RIFF" + struct.pack("<I", len(body)) + body


def catalogue(*entries) -> bytes:
    return struct.pack("<I", len(entries)) + b"".join(
        struct.pack("<64siI", name.encode("ascii"), ident, flags) for name, ident, flags in entries)


def saved(module: str, name: str, session: int, rect: tuple) -> bytes:
    record = bytearray(736)
    record[:len(module)] = module.encode("ascii")
    record[260:260 + len(name)] = name.encode("ascii")
    struct.pack_into("<h", record, 0x20c, session)
    struct.pack_into("<4i", record, 0x210, *rect)
    return bytes(record)


def with_symbols(image: bytes, symbols, unterminated: bool = False) -> bytes:
    """Append a COFF symbol table, as the room modules carry one, and set the link time and image base."""
    table, strings = bytearray(), bytearray(4)
    for name, rva, kind, aux in symbols:
        encoded = name.encode("ascii")
        if len(encoded) > 8:
            field = struct.pack("<II", 0, len(strings))
            strings += encoded + b"\0"
        else:
            field = encoded.ljust(8, b"\0")
        table += field + struct.pack("<IhHBB", rva, 1, kind, 2, aux) + bytes(18 * aux)
    struct.pack_into("<I", strings, 0, len(strings))
    if unterminated:
        strings = strings[:-1]
    data = bytearray(image)
    count = len(table) // 18
    struct.pack_into("<III", data, 136, STAMP, len(data), count)
    struct.pack_into("<I", data, 180, IMAGE_BASE)
    return bytes(data + table + strings)


class RoomInventoryTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Babyz.exe").write_bytes(b"authored executable fingerprint input")
        for folder in ("Resource/Area", "Resource/Toyz", "Resource/Clothes", "Resource/Keys"):
            (self.root / folder).mkdir(parents=True)

    def kitchen(self, *, unterminated: bool = False, host_vtable: bool = True) -> dict:
        """An authored Kitchen whose code blob holds a routine, an import thunk, a Host vtable and literals."""
        literals = [b"Milk Bottle\0", b"\\Resource\\Toyz\\High Chair.toy\0", FRIDGE_CABINET.encode() + b"\0"]
        layout = bytearray(b"\xc3\x90\x90\x90" + b"\xc3\x90\x90\x90" + b"\xff\x25\0\0\0\0\x90\x90" + bytes(12))
        for literal in literals:
            layout += literal
        header = struct.pack("<I4H", 101, 1, 3, 1, 0) + struct.pack("<4h8x16sII", 10, 7, 13, 8, b"Fridge_State1", 6, 0)
        sounds = "\r\n".join(("Sounds root path=.", r"Sounds\FridgeOpen.wav", "none.wav", "")).encode("ascii")
        resources = {("BMP", "KITCHEN"): backdrop(), ("FLH", "KITCHEN_FRIDGE"): header,
                     ("FLM", "KITCHEN_FRIDGE"): bytes([3, 4, 5, 0]), ("TXT", "SOUNDS_AREA_KITCHEN_FRIDGE"): sounds,
                     ("WAV", "FRIDGEOPEN"): pcm_clip(b"\x80\x90"), (10, 1003): catalogue(("Area_Kitchen", 5004, 1)),
                     ("DAT", "CODE"): bytes(layout)}
        _, rows = resource_pe(resources)
        # The resource section starts at RVA 0x1000 and file offset 0x200.
        code = next(row[2] for row in rows if row[:2] == ("DAT", "CODE")) - 0x200 + 0x1000
        fill, ctor, thunk, table = code, code + 4, code + 8, code + 16
        struct.pack_into("<3I", layout, 16, IMAGE_BASE + fill, IMAGE_BASE + thunk, 0)
        image, _ = resource_pe({**resources, ("DAT", "CODE"): bytes(layout)})
        texts, at = {}, code + 28
        for literal in literals:
            texts[literal[:-1].decode()] = at
            at += len(literal)
        symbols = [(".text", code, 3, 1), ("?RealFillOnce@Area_Kitchen@@UAEXXZ", fill, 0x20, 0),
                   ("??0Area_Kitchen@@QAE@XZ", ctor, 0x20, 0), ("?RunClicks@Host@@UAEXXZ", thunk, 0x20, 0),
                   ("?Set@?$XTRect@HJ@@QAEAAU1@HHHH@Z", ctor, 0x20, 0),
                   ("__imp_??0SpriteKitchenFoodCloset@@QAE@PBH000AAVSprite_Bi_State_Alpo@@@Z", code, 0, 0)]
        if host_vtable:
            symbols.append(("??_7Area_Kitchen@@6BHost@@@", table, 0, 0))
        symbols += [(f"??_C@_0{index}@literal@", rva, 0, 0) for index, rva in enumerate(texts.values())]
        (self.root / "Resource/Area/Kitchen.env").write_bytes(with_symbols(image, symbols, unterminated))
        return {"fill": fill, "ctor": ctor, "thunk": thunk, "literals": texts}

    def content(self):
        toyz = self.root / "Resource/Toyz"
        (toyz / "Milk Bottle.toy").write_bytes(resource_pe({(10, 1003): catalogue(("Sprite_Milk_X1", 10043, 0x8083))})[0])
        (toyz / "High Chair.toy").write_bytes(resource_pe({(10, 1003): catalogue(("Sprite_HighChair_X1", 10036, 1))})[0])
        (toyz / "Plugin.toy").write_bytes(resource_pe({("TXT", "LABEL"): b"no catalogue"})[0])
        # Both carry the food closet's bit, but flag 0x1000000 and a clothing ID keep them out of it.
        (toyz / "Blocked.toy").write_bytes(resource_pe({(10, 1003): catalogue(("Sprite_Blocked", 10077, 0x1008000))})[0])
        (self.root / "Resource/Clothes/Blue Diaper.clo").write_bytes(
            resource_pe({(10, 1003): catalogue(("Sprite_Clot_DiaperBlue", 15010, 0x808003))})[0])
        keys = self.root / "Resource/Keys"
        (keys / "Host Kitchen's AlpoInfo.lkv").write_bytes(
            saved(MILK, "Milk Bottle", 135, (368, 480, 406, 556)) + saved(r"\Resource\Toyz\Rattle.toy", "Rattle", 9, (1, 2, 3, 4)))
        (keys / "C Kitchen_Fridge_Cabinet.flm's Sprites.lkv").write_bytes(bytes(736) + saved(MILK, "Milk Bottle", 145, (0, 0, 38, 76)))
        (keys / "C Other.flm's Sprites.lkv").write_bytes(saved(MILK, "Milk Bottle", 3, (0, 0, 1, 1)))

    def test_room_report_names_routines_host_slots_literals_and_saved_records(self):
        places = self.kitchen()
        self.content()
        report = room_inventory(self.root, "Kitchen", sounds=True)
        room = report["room"]
        self.assertEqual(room["catalogue"], [{"name": "Area_Kitchen", "id": 5004, "flags": 1}])
        self.assertEqual(room["linked"], datetime.fromtimestamp(STAMP, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
        assets = {(row["type"], row["name"]): row for row in room["resources"]}
        self.assertEqual(assets["BMP", "KITCHEN"]["backdrop"]["topDownIndicesSha256"], sha256(bytes([0, 1, 0, 1, 0, 1])).hexdigest())
        self.assertEqual([frame["name"] for frame in assets["FLH", "KITCHEN_FRIDGE"]["filmstrip"]["frames"]], ["Fridge_State1"])
        self.assertEqual(assets["TXT", "SOUNDS_AREA_KITCHEN_FRIDGE"]["soundSlots"], [
            {"index": 0, "path": r"Sounds\FridgeOpen.wav", "roomWave": "FRIDGEOPEN"},
            {"index": 1, "path": "none.wav", "roomWave": None}])
        self.assertEqual((assets["WAV", "FRIDGEOPEN"]["audio"]["codec"], assets["WAV", "FRIDGEOPEN"]["audio"]["sampleCount"]), (1, 2))
        # Slot 0 is the module's own routine. Slot 1 jumps through the import table. The zero ends the table.
        self.assertEqual(room["hostTable"], [
            {"slot": 0, "rva": places["fill"], "routine": "?RealFillOnce@Area_Kitchen@@UAEXXZ", "inherited": False},
            {"slot": 4, "rva": places["thunk"], "routine": "?RunClicks@Host@@UAEXXZ", "inherited": True}])
        # Template helpers and import thunks are not routines of the module's own classes.
        self.assertEqual(room["routines"], [{"rva": places["fill"], "name": "?RealFillOnce@Area_Kitchen@@UAEXXZ"},
                                            {"rva": places["ctor"], "name": "??0Area_Kitchen@@QAE@XZ"}])
        self.assertEqual([(row["text"], row["rva"]) for row in room["literals"]], list(places["literals"].items()))
        self.assertEqual(report["namedToys"], ["High Chair", "Milk Bottle"])
        self.assertEqual(report["closets"], [{"class": "SpriteKitchenFoodCloset", "categoryBit": 0x8000, "slotsPerStep": 3,
                                              "visibleSteps": 2, "clothing": False, "categoryModules": ["Milk Bottle.toy"]}])
        self.assertEqual(report["savedRoom"], [
            {"module": MILK, "name": "Milk Bottle", "sessionId": 135, "rect": [368, 480, 406, 556], "namedByRoom": True},
            {"module": r"\Resource\Toyz\Rattle.toy", "name": "Rattle", "sessionId": 9, "rect": [1, 2, 3, 4], "namedByRoom": False}])
        # Only containers whose filmstrip the room names belong to it. An empty slot stays in place.
        self.assertEqual(report["savedContainers"], {"Kitchen_Fridge_Cabinet.flm": [
            None, {"module": MILK, "name": "Milk Bottle", "sessionId": 145, "rect": [0, 0, 38, 76]}]})

    def test_content_report_keeps_uncatalogued_modules_and_room_names(self):
        self.kitchen()
        self.content()
        report = content_inventory(self.root)
        toys = {row["file"]: row for row in report["content"]["Resource/Toyz"]}
        self.assertEqual(list(toys), ["Blocked.toy", "High Chair.toy", "Milk Bottle.toy", "Plugin.toy"])
        self.assertEqual(toys["Milk Bottle.toy"]["catalogue"], [{"name": "Sprite_Milk_X1", "id": 10043, "flags": 0x8083}])
        self.assertEqual({name: row["namedByRooms"] for name, row in toys.items()},
                         {"Blocked.toy": [], "High Chair.toy": ["Kitchen"], "Milk Bottle.toy": ["Kitchen"], "Plugin.toy": []})
        self.assertIsNone(toys["Plugin.toy"]["catalogue"])
        self.assertEqual([row["catalogue"][0]["id"] for row in report["content"]["Resource/Clothes"]], [15010])
        self.assertEqual(report["content"]["Resource/ToyChestz"], [])
        self.assertEqual(sorted(report["keys"]["containers"]), ["Kitchen_Fridge_Cabinet.flm", "Other.flm"])
        self.assertEqual(report["closetNames"], {"savedFilePresent": False, "savedModulePaths": []})

    def test_module_without_symbol_table_still_reports_resources_and_saved_room(self):
        image, _ = resource_pe({("BMP", "ATTIC"): backdrop(), (10, 1003): catalogue(("Area_Attic", 5000, 5))})
        (self.root / "Resource/Area/Attic.env").write_bytes(image)
        report = room_inventory(self.root, "Attic")
        self.assertNotIn("hostTable", report["room"])
        self.assertEqual((report["namedToys"], report["closets"], report["savedRoom"]), ([], [], []))

    def test_symbol_and_record_errors_are_reported(self):
        self.kitchen(unterminated=True)
        with self.assertRaisesRegex(AssetError, "Unterminated COFF symbol name"):
            room_inventory(self.root, "Kitchen")
        self.kitchen(host_vtable=False)
        with self.assertRaisesRegex(AssetError, "No Host vtable symbol for Area_Kitchen"):
            room_inventory(self.root, "Kitchen")
        path = self.root / "Resource/Area/Kitchen.env"
        data = bytearray(path.read_bytes())
        struct.pack_into("<I", data, 144, 1 << 20)
        path.write_bytes(data)
        with self.assertRaisesRegex(AssetError, "Truncated COFF symbol table"):
            room_inventory(self.root, "Kitchen")
        with self.assertRaisesRegex(AssetError, "Incomplete AlpoInfo record"):
            alpo_records(bytes(735))


if __name__ == "__main__":
    unittest.main()
