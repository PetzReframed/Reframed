"""Compare the room inventory with a supplied Babyz installation (babyz/rooms.md, babyz/kitchen.md)."""

from collections import Counter
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile

from server.petz.assets import PeFile
from tools.babyz.room_inventory import CLOSETS, catalogue, coff_symbols, content_inventory, host_table, room_inventory

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
IMAGE_BASE = 0x10000000
FINGERPRINTS = {
    "Babyz.exe": "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    "Resource/Area/Attic.env": "2db1d4d1af0d482cc6e5fdffe873e5828ba84a6b8e23e4d2922ad166ef3a0bc5",
    "Resource/Area/Back Yard.env": "7a06e2f96c5bda8cd2d64c560d36889d1c1aa66051e6d67b9fa0f00762aaaf66",
    "Resource/Area/Clothes Closet.env": "5a13a9c640f438336eda711d1192e3de84bc64b216de5db5434414d2ad2830f2",
    "Resource/Area/Family Room.env": "cb3f801ca5865cf0d869db9d63fee1bcc4126352b7c1b9bb5488a8bab93525f6",
    "Resource/Area/Kitchen.env": "6a36bfa5ea50655e94af899f1d61ff4c19157823b66e04264f5f52396463ee5c",
    "Resource/Area/Playroom.env": "72d47b48bcdc8e5cd9b39c140977c075581767e4c934a633e867f11c0ac53771",
}
# The room class's own Host vtable slots: slot offset -> (RVA, COFF symbol).
HOST_SLOTS = {
    "Attic": {0x28: (0x1500, "?RealFillOnce@Area_Attic@@UAEXXZ"), 0x48: (0x1290, "?correct_prop_offsets@Area_Attic@@UBEXXZ"),
              0x58: (0x1600, "?SetAdjRegion@Area_Attic@@UAEXXZ"), 0xc4: (0x1260, "?AdjustClipping@Area_Attic@@UBEXHH@Z"),
              0xc8: (0x1300, "?RealInitArea@Area_Attic@@UAEXXZ"), 0x11c: (0x1640, "?InitTempAlpo@Area_Attic@@UAEXXZ"),
              0x120: (0x1b70, "?KillTempAlpo@Area_Attic@@UAEXXZ")},
    "Back Yard": {0x8: (0x1420, "?RunUpdate@Area_BackYard@@UAEXXZ"), 0x28: (0x2190, "?RealFillOnce@Area_BackYard@@UAEXXZ"),
                  0x40: (0x1310, "?GetIsIndoor@Area_BackYard@@UBE_NXZ"), 0x48: (0x13e0, "?correct_prop_offsets@Area_BackYard@@UBEXXZ"),
                  0x58: (0x19e0, "?SetAdjRegion@Area_BackYard@@UAEXXZ"), 0xa8: (0x1320, "?GetHasMice@Area_BackYard@@UBE_NXZ"),
                  0xb0: (0x1d20, "?GetWorldBoundary@Area_BackYard@@UBEXAAU?$XTRect@HJ@@@Z"),
                  0xb4: (0x24d0, "?PatchDownloadedScripts@Area_BackYard@@UAE_NPAVPetSprite@@PBD_N@Z"),
                  0xc4: (0x13b0, "?AdjustClipping@Area_BackYard@@UBEXHH@Z"), 0xc8: (0x1d40, "?RealInitArea@Area_BackYard@@UAEXXZ"),
                  0x11c: (0x22e0, "?InitTempAlpo@Area_BackYard@@UAEXXZ"), 0x120: (0x2490, "?KillTempAlpo@Area_BackYard@@UAEXXZ"),
                  0x134: (0x23e0, "?CreateBunnySprite@Area_BackYard@@UAEXXZ")},
    "Clothes Closet": {0x28: (0x2430, "?RealFillOnce@Area_ClothesCloset@@UAEXXZ"),
                       0x48: (0x25a0, "?correct_prop_offsets@Area_ClothesCloset@@UBEXXZ"),
                       0x58: (0x2970, "?SetAdjRegion@Area_ClothesCloset@@UAEXXZ"),
                       0xc4: (0x2570, "?AdjustClipping@Area_ClothesCloset@@UBEXHH@Z"),
                       0xc8: (0x26a0, "?RealInitArea@Area_ClothesCloset@@UAEXXZ"),
                       0x11c: (0x2ae0, "?InitTempAlpo@Area_ClothesCloset@@UAEXXZ"),
                       0x120: (0x2880, "?KillTempAlpo@Area_ClothesCloset@@UAEXXZ")},
    "Family Room": {0x28: (0x2260, "?RealFillOnce@Area_FamilyRoom@@UAEXXZ"), 0x48: (0x1b60, "?correct_prop_offsets@Area_FamilyRoom@@UBEXXZ"),
                    0x58: (0x2360, "?SetAdjRegion@Area_FamilyRoom@@UAEXXZ"), 0xa8: (0x1970, "?GetHasMice@Area_FamilyRoom@@UBE_NXZ"),
                    0xc4: (0x1c60, "?AdjustClipping@Area_FamilyRoom@@UBEXHH@Z"), 0xc8: (0x1c90, "?RealInitArea@Area_FamilyRoom@@UAEXXZ"),
                    0x11c: (0x2510, "?InitTempAlpo@Area_FamilyRoom@@UAEXXZ"), 0x120: (0x2ed0, "?KillTempAlpo@Area_FamilyRoom@@UAEXXZ")},
    "Kitchen": {0x8: (0x4540, "?RunUpdate@Area_Kitchen@@UAEXXZ"), 0x28: (0x4eb0, "?RealFillOnce@Area_Kitchen@@UAEXXZ"),
                0x48: (0x49b0, "?correct_prop_offsets@Area_Kitchen@@UBEXXZ"), 0x58: (0x5310, "?SetAdjRegion@Area_Kitchen@@UAEXXZ"),
                0xa4: (0x44b0, "?GetHasCockroaches@Area_Kitchen@@UBE_NXZ"), 0xc4: (0x4930, "?AdjustClipping@Area_Kitchen@@UBEXHH@Z"),
                0xc8: (0x4cb0, "?RealInitArea@Area_Kitchen@@UAEXXZ"), 0x10c: (0x6e80, "?RealGoToArea@Area_Kitchen@@UAEXXZ"),
                0x110: (0x70d0, "?RealExitArea@Area_Kitchen@@UAEXXZ"), 0x11c: (0x55c0, "?InitTempAlpo@Area_Kitchen@@UAEXXZ"),
                0x120: (0x6d00, "?KillTempAlpo@Area_Kitchen@@UAEXXZ"), 0x134: (0x7120, "?AwfulSetDirtyHack@Area_Kitchen@@UAEXXZ"),
                0x138: (0x6ed0, "?AdjustToyClipping@Area_Kitchen@@UAEXXZ")},
    "Playroom": {0x28: (0x1340, "?RealFillOnce@Area_Playroom@@UAEXXZ"), 0x48: (0x1290, "?correct_prop_offsets@Area_Playroom@@UBEXXZ"),
                 0x58: (0x14d0, "?SetAdjRegion@Area_Playroom@@UAEXXZ"), 0xc4: (0x1260, "?AdjustClipping@Area_Playroom@@UBEXHH@Z"),
                 0x11c: (0x1600, "?InitTempAlpo@Area_Playroom@@UAEXXZ"), 0x120: (0x1bc0, "?KillTempAlpo@Area_Playroom@@UAEXXZ")},
}
# First fill: toy, layout, RVA of the name push, RVA and value of the x and y immediates.
FIRST_FILL = {
    "Attic": [("Brown Rag Doll", "other", 0x15db, 0x15e2, 473, 0x15ea, 448),
              ("Stuffed Man", "larger", 0x154a, 0x1551, 793, 0x1559, 607),
              ("Brown Rag Doll", "larger", 0x156d, 0x1574, 562, 0x157c, 458),
              ("Blue Pillow", "larger", 0x1590, 0x1597, 641, 0x159f, 565),
              ("White Pillow", "larger", 0x15b3, 0x15ba, 268, 0x15c2, 616)],
    "Back Yard": [("Beach Ball", "other", 0x2251, 0x2258, 456, 0x2260, 340),
                  ("Watering Can", "other", 0x2274, 0x227b, 694, 0x2283, 296),
                  ("Tulip Seeds", "other", 0x2297, 0x229e, 605, 0x22a6, 330),
                  ("Rubber Duo Ball", "other", 0x22ca, 0x22b1, 561, 0x22b9, 365),
                  ("Beach Ball", "larger", 0x21d6, 0x21dd, 595, 0x21e5, 606),
                  ("Watering Can", "larger", 0x21f9, 0x2200, 933, 0x2208, 436),
                  ("Tulip Seeds", "larger", 0x221c, 0x2223, 822, 0x222b, 453),
                  ("Rubber Duo Ball", "larger", 0x22ca, 0x2236, 486, 0x223e, 630)],
    "Clothes Closet": [("Blue Brush", "other", 0x250b, 0x2512, 639, 0x251a, 391),
                       ("Rag", "other", 0x252e, 0x2535, 601, 0x253d, 432),
                       ("Rubber Ducky", "other", 0x2551, 0x2558, 575, 0x2560, 390),
                       ("Blue Brush", "larger", 0x247a, 0x2481, 705, 0x2489, 580),
                       ("Rag", "larger", 0x249d, 0x24a4, 340, 0x24ac, 626),
                       ("Rubber Ducky", "larger", 0x24c0, 0x24c7, 657, 0x24cf, 619),
                       ("Towel", "larger", 0x24e3, 0x24ea, 735, 0x24f2, 620)],
    "Family Room": [("Teddy Bear", "both", 0x2277, 0x226a, 225, 0x227e, 392),
                    ("Tall Green Plant", "larger", 0x22ce, 0x22d5, 939, 0x22dd, 278),
                    ("Cuckoo Clock", "larger", 0x22f1, 0x22f8, 930, 0x2300, 48),
                    ("Train", "larger", 0x2314, 0x231b, 943, 0x2323, 513),
                    ("Plane", "larger", 0x2337, 0x233e, 870, 0x2346, 437)],
    "Kitchen": [("Cracker Box", "other", 0x4f88, 0x4f8f, 287, 0x4f81, 364),
                ("Milk Bottle", "other", 0x4fb3, 0x4f81, 364, 0x4fab, 383),
                ("Cracker Box", "larger", 0x4efa, 0x4f01, 848, 0x4f09, 407),
                ("Pink Rag Doll", "larger", 0x4f1d, 0x4f24, 799, 0x4f2c, 536),
                ("Milk Bottle", "larger", 0x4f40, 0x4f47, 387, 0x4f4f, 518),
                ("Yellow Flowers Plant", "larger", 0x4f73, 0x4f63, 343, 0x4f6b, 190)],
    "Playroom": [("Rubber Star Ball", "other", 0x1461, 0x1468, 215, 0x1470, 462),
                 ("Rattle", "other", 0x1484, 0x148b, 553, 0x1493, 482),
                 ("Drum", "other", 0x14a7, 0x14ae, 100, 0x14b6, 407),
                 ("Rubber Star Ball", "larger", 0x138a, 0x1391, 217, 0x1399, 600),
                 ("Rattle", "larger", 0x13ad, 0x13b4, 385, 0x13bc, 640),
                 ("Floor Piano", "larger", 0x13d0, 0x13d7, 888, 0x13df, 517),
                 ("Drum", "larger", 0x13f3, 0x13fa, 705, 0x1402, 524),
                 ("Firetruck", "larger", 0x1416, 0x141d, 586, 0x1425, 615),
                 ("Big Teddy Bear", "larger", 0x1439, 0x1440, 800, 0x1448, 275)],
}
# Each first-fill routine takes the larger layout only for a shell wider than 1000 and taller than 680.
THRESHOLDS = {"Attic": (0x151b, 0x1535), "Back Yard": (0x21ab, 0x21c5), "Clothes Closet": (0x244b, 0x2465),
              "Family Room": (0x229f, 0x22b9), "Kitchen": (0x4ecb, 0x4ee5), "Playroom": (0x135b, 0x1375)}
# Toys placed on every entry while the room's own field is empty: room, toy, name push, x and y immediates.
ENTRY_TOYS = [("Clothes Closet", "BathTub", 0x2b49, 0x2b50, 500, 0x2b58, 600),
              ("Clothes Closet", "BathTub", 0x2b6d, 0x2b74, 402, 0x2b7c, 465),
              ("Family Room", "Record Player", 0x2580, 0x2587, 629, 0x258f, 490),
              ("Family Room", "Record Player", 0x25db, 0x25e2, 445, 0x25ea, 439)]
# Kitchen Magnets: letter type immediate, then the SetDrawPoint x and y immediates.
MAGNETS = [(0x503b, 0, 0x5068, 136, 0x5063, 159), (0x50d5, 2, 0x5102, 160, 0x50fd, 171),
           (0x516f, 1, 0x519c, 189, 0x5197, 167), (0x5209, 3, 0x5236, 219, 0x5231, 145),
           (0x52a4, 4, 0x52d1, 239, 0x52cc, 186)]
# Closet constructors in Babyz.exe: export VA, then the VAs that store the category bit, the slots per scroll step,
# the visible steps and the clothing flag. The record cabinet's bit and flag are set by the record closet constructor.
CLOSET_CODE = {
    "SpriteNurseryBookShelf": (0x67fc38, 0x67fcc7, 0x67fcd5, 0x67fcce, 0x67fcc3),
    "SpriteAtticStorageCloset": (0x67d7b8, 0x67d847, 0x67d855, 0x67d84e, 0x67d843),
    "SpritePlayroomToyCloset": (0x67fff8, 0x680087, 0x680095, 0x68008e, 0x680083),
    "SpriteKitchenFoodCloset": (0x67f578, 0x67f607, 0x67f615, 0x67f60e, 0x67f603),
    "SpriteFamilyRoomRecordCabinet": (0x67f218, 0x6752af, 0x67f2a3, 0x67f29c, 0x6752ab),
    "SpriteChangeroomClothesCloset": (0x67deb8, 0x67df47, 0x67df55, 0x67df4e, 0x67df43),
    "SpriteChangeroomBottomClothesCloset": (0x67db38, 0x67dbc7, 0x67dbd5, 0x67dbce, 0x67dbc3),
    "SpriteChangeroomSocksCloset": (0x67ee98, 0x67ef27, 0x67ef35, 0x67ef2e, 0x67ef23),
    "SpriteChangeroomDiaperCloset": (0x67e238, 0x67e2c7, 0x67e2d5, 0x67e2ce, 0x67e2c3),
    "SpriteChangeRoomMedicineCabinet": (0x67e788, 0x67e817, 0x67e825, 0x67e81e, 0x67e813),
    "SpriteChangeroomMiscCloset": (0x67eb18, 0x67eba7, 0x67ebb5, 0x67ebae, 0x67eba3),
}
# The installed modules each closet's catalogue test accepts in the reference installation.
CATEGORY_COUNTS = {"SpriteAtticStorageCloset": 11, "SpritePlayroomToyCloset": 19, "SpriteKitchenFoodCloset": 12,
                   "SpriteFamilyRoomRecordCabinet": 1, "SpriteChangeroomClothesCloset": 27,
                   "SpriteChangeroomBottomClothesCloset": 36, "SpriteChangeroomSocksCloset": 13,
                   "SpriteChangeroomDiaperCloset": 8, "SpriteChangeRoomMedicineCabinet": 7, "SpriteChangeroomMiscCloset": 33}
ROOM_CLOSETS = {"Attic": ["SpriteAtticStorageCloset"], "Back Yard": [], "Family Room": ["SpriteFamilyRoomRecordCabinet"],
                "Clothes Closet": ["SpriteChangeRoomMedicineCabinet", "SpriteChangeroomBottomClothesCloset",
                                   "SpriteChangeroomClothesCloset", "SpriteChangeroomDiaperCloset",
                                   "SpriteChangeroomMiscCloset", "SpriteChangeroomSocksCloset"],
                "Kitchen": ["SpriteKitchenFoodCloset"], "Playroom": ["SpritePlayroomToyCloset"]}
# Kitchen containers: RVA of the constructor call and of the filmstrip push.
KITCHEN_CABINETS = [(0x651b, 0x64f2, r"\Art\Sprites\Area\Kitchen\Kitchen_Freezer_Cabinet.flm"),
                    (0x67a8, 0x678f, r"\Art\Sprites\Area\Kitchen\Kitchen_Fridge_Cabinet.flm"),
                    (0x68af, 0x6896, r"\Art\Sprites\Area\Kitchen\Kitchen_L_Cabinet.flm"),
                    (0x69b7, 0x699e, r"\Art\Sprites\Area\Kitchen\Kitchen_M_Cabinet.flm")]


def immediate(code: bytes, offset: int) -> int:
    """The immediate of `push`, `mov r32, imm32` or `mov byte/dword ptr [mem], imm` at an offset."""
    opcode = code[offset]
    if opcode == 0x68 or 0xb8 <= opcode <= 0xbf:
        return struct.unpack_from("<i", code, offset + 1)[0]
    if opcode == 0x6a:
        return struct.unpack_from("<b", code, offset + 1)[0]
    if opcode not in (0xc6, 0xc7):
        raise AssertionError(f"No immediate store at offset {offset:#x}")
    mod, rm = code[offset + 1] >> 6, code[offset + 1] & 7
    size = 2 + (rm == 4) + {0: 0, 1: 1, 2: 4}[mod]
    return code[offset + size] if opcode == 0xc6 else struct.unpack_from("<i", code, offset + size)[0]


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare with a Babyz installation")
class InstalledRoomTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.modules = {room: PeFile(GAME / f"Resource/Area/{room}.env") for room in HOST_SLOTS}
        cls.reports = {room: room_inventory(GAME, room) for room in HOST_SLOTS}

    def code(self, room: str, rva: int, size: int = 16) -> bytes:
        module = self.modules[room]
        offset = module.rva_offset(rva, size)
        return module.data[offset:offset + size]

    def value(self, room: str, rva: int) -> int:
        return immediate(self.code(room, rva), 0)

    def pushed_text(self, room: str, rva: int) -> str:
        target = self.value(room, rva) - IMAGE_BASE
        module = self.modules[room]
        offset = module.rva_offset(target, 1)
        return module.data[offset:module.data.index(b"\0", offset)].decode("cp1252")

    def test_reference_builds(self):
        for name, digest in FINGERPRINTS.items():
            self.assertEqual(sha256((GAME / name).read_bytes()).hexdigest(), digest, name)

    def test_host_tables_name_each_room_routine(self):
        for room, expected in HOST_SLOTS.items():
            with self.subTest(room=room):
                module = self.modules[room]
                symbols = coff_symbols(module)
                # The catalogue names the room class. The Kitchen's right cabinet door, Area_Right_Cabinet,
                # also has a Host vtable whose name starts with Area_.
                area_class = catalogue(module)[0]["name"]
                self.assertEqual(area_class, "Area_" + room.replace(" ", ""))
                slots = host_table(module, symbols, area_class)
                self.assertEqual(self.reports[room]["room"]["hostTable"], slots)
                self.assertEqual({row["slot"]: (row["rva"], row["routine"]) for row in slots if not row["inherited"]}, expected)
                # The inherited InitArea slot shows that thunks keep their imported name.
                self.assertEqual(slots[0x34 // 4]["routine"], "?InitArea@DownloadArea@@UAEXXZ")
                # The export table agrees that COFF symbol values are RVAs.
                pe = pefile.PE(str(GAME / f"Resource/Area/{room}.env"), fast_load=True)
                pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"]])
                exports = {symbol.name.decode(): symbol.address for symbol in pe.DIRECTORY_ENTRY_EXPORT.symbols}
                named = {s["name"]: s["rva"] for s in symbols if s["function"]}
                self.assertEqual({f"_{name}": rva for name, rva in exports.items()},
                                 {f"_{name}": named[f"_{name}"] for name in exports})

    def test_first_fill_places_come_from_the_cited_instructions(self):
        for room, rows in FIRST_FILL.items():
            width, height = THRESHOLDS[room]
            self.assertEqual((self.code(room, width, 6)[2:].hex(), self.code(room, height, 6)[2:].hex()),
                             ("e8030000", "a8020000"), room)
            for toy, layout, name, x_at, x, y_at, y in rows:
                with self.subTest(room=room, toy=toy, layout=layout):
                    self.assertEqual((self.pushed_text(room, name), self.value(room, x_at), self.value(room, y_at)), (toy, x, y))

    def test_entry_toys_high_chairs_and_magnets(self):
        for room, toy, name, x_at, x, y_at, y in ENTRY_TOYS:
            self.assertEqual((self.pushed_text(room, name), self.value(room, x_at), self.value(room, y_at)), (toy, x, y))
        # create_necessary_highchairs: the first chair at (583, 421), a second at (200, 550) for more than one
        # adopted baby in the larger layout.
        self.assertEqual(self.pushed_text("Kitchen", 0x6bb0), r"\Resource\Toyz\High Chair.toy")
        self.assertEqual([self.value("Kitchen", rva) for rva in (0x6c21, 0x6c1c, 0x6cd9, 0x6cd4)], [583, 421, 200, 550])
        self.assertEqual(self.code("Kitchen", 0x6c33, 11).hex(), "837c2410010f8eac000000")
        self.assertEqual(self.pushed_text("Kitchen", 0x5010), r"\Resource\Toyz\Kitchen Magnet.toy")
        for letter_at, letter, x_at, x, y_at, y in MAGNETS:
            self.assertEqual([self.value("Kitchen", rva) for rva in (letter_at, x_at, y_at)], [letter, x, y])
        self.assertEqual(self.code("Kitchen", 0x4fd3, 6).hex(), "81fae8030000")

    def test_closets_take_their_category_and_grid_from_the_executable(self):
        exe = pefile.PE(str(GAME / "Babyz.exe"), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"]])
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        for name, (constructor, *stores) in CLOSET_CODE.items():
            with self.subTest(closet=name):
                self.assertIn(constructor, {va for symbol, va in exports.items() if symbol.startswith(f"??0{name}@@QAE")})
                self.assertEqual([immediate(exe.get_data(va - base, 16), 0) for va in stores], list(CLOSETS[name]))

    def test_rooms_construct_their_closets_and_kitchen_cabinets(self):
        for room, expected in ROOM_CLOSETS.items():
            with self.subTest(room=room):
                closets = self.reports[room]["closets"]
                self.assertEqual(sorted(row["class"] for row in closets), expected)
                self.assertEqual({row["class"]: len(row["categoryModules"]) for row in closets},
                                 {name: CATEGORY_COUNTS[name] for name in expected})
        pe = pefile.PE(str(GAME / "Resource/Area/Kitchen.env"), fast_load=True)
        pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_IMPORT"]])
        imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT for item in entry.imports if item.name}
        for call, film, path in KITCHEN_CABINETS:
            code = self.code("Kitchen", call, 6)
            self.assertEqual(code[:2], b"\xff\x15")
            self.assertTrue(imports[struct.unpack_from("<I", code, 2)[0]].startswith("??0SpriteCabinet@@QAE"))
            self.assertEqual(self.pushed_text("Kitchen", film), path)
        food = self.code("Kitchen", 0x6391, 6)
        self.assertTrue(imports[struct.unpack_from("<I", food, 2)[0]].startswith("??0SpriteKitchenFoodCloset@@QAE"))

    def test_saved_rooms_hold_the_larger_first_fill(self):
        for room, rows in FIRST_FILL.items():
            with self.subTest(room=room):
                stock = {toy: (x, y) for toy, layout, _, _, x, _, y in rows if layout in ("larger", "both")}
                saved = [row for row in self.reports[room]["savedRoom"] if row]
                names = Counter(row["name"] for row in saved)
                magnets = Counter({"Kitchen Magnet": 5}) if room == "Kitchen" else Counter()
                self.assertEqual(names, Counter(stock.keys()) + magnets)
                for row in saved:
                    if row["name"] not in stock:
                        continue
                    left, top, right, bottom = row["rect"]
                    # The plant's saved rectangle ends at the first-fill point instead of centring on it.
                    centre = ((left + right) / 2, bottom if row["name"] == "Yellow Flowers Plant" else (top + bottom) / 2)
                    self.assertLessEqual(max(abs(centre[0] - stock[row["name"]][0]), abs(centre[1] - stock[row["name"]][1])), 1,
                                         row)

    def test_installed_content_is_one_catalogued_build_and_one_plug_in(self):
        report = content_inventory(GAME)
        content = report["content"]
        toys = content["Resource/Toyz"]
        self.assertEqual([row["file"] for row in toys if row["catalogue"] is None], ["petza.toy"])
        self.assertEqual(sorted(entry["id"] for row in toys if row["catalogue"] for entry in row["catalogue"]),
                         list(range(10000, 10077)))
        self.assertEqual(sorted(entry["id"] for row in content["Resource/ToyChestz"] for entry in row["catalogue"]),
                         [20000, 20001, 20002])
        self.assertEqual(sorted(entry["id"] for row in content["Resource/Clothes"] for entry in row["catalogue"]),
                         [ident for ident in range(15000, 15124) if ident != 15041])
        self.assertEqual(sum(1 for row in toys if row["namedByRooms"]), 35)
        # The saved closet names are the Attic storage closet's category, in its saved order.
        attic = {r"\Resource\Toyz" + "\\" + row["file"] for row in toys
                 if any(entry["flags"] & CLOSETS["SpriteAtticStorageCloset"][0] for entry in row["catalogue"] or ())}
        self.assertEqual(set(report["closetNames"]["savedModulePaths"]), attic)
        fridge = report["keys"]["containers"]["Kitchen_Fridge_Cabinet.flm"]
        self.assertEqual([row and row["name"] for row in fridge],
                         ["Milk Bottle", None, "Veggies Food Bowl", None, "Banana Food Jar", "Carrot Food Jar", None, None, None])
        self.assertEqual(report["keys"]["containers"]["Kitchen_Freezer_Cabinet.flm"], [None, None, None])
        self.assertEqual([row["name"] for row in report["keys"]["hosts"]["Limbo"]],
                         ["Milk Bottle", "Veggies Food Bowl", "Banana Food Jar", "Carrot Food Jar", "Medicine Bottle", "Sponge"])


if __name__ == "__main__":
    unittest.main()
