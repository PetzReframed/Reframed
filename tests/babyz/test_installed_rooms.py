"""Compare room modules and scripts on rebuilt Babyz files or an installation (babyz/rooms.md, babyz/kitchen.md).

The executable and the inventory reports that fingerprint it require the installation.
"""

from collections import Counter
from hashlib import sha256
import os
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from tests.babyz.room_fixture import write_room_keys
from tools.babyz.entry_animation import entry_animation
from tools.babyz.program import script_source
from tools.babyz.room_inventory import (CLOSETS, catalogue, closet_names, coff_symbols, content_inventory,
                                        content_modules, host_table, room_inventory, saved_keys)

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
# RealInitArea appends a ledge with the flags (1, 0, 0) to the Area's ledge list at 0x784 and a ledge with the flags
# (0, 1, 0) to its table and couch list at 0x790, which also keeps a sit point, a turn, an action and a goal.
LEDGE_LIST, TABLE_COUCH_LIST = 0x784, 0x790
# The ledges in the order each room appends them: the list, the bounds (left, top, right, bottom) and, for the table
# and couch list, the sit point, turn, action and goal.
LEDGES = {
    "Attic": [(LEDGE_LIST, (158, 90, 313, 110)), (LEDGE_LIST, (433, 161, 580, 181)),
              (LEDGE_LIST, (818, 225, 867, 245))],
    "Back Yard": [(TABLE_COUCH_LIST, (150, 100, 325, 225), (250, 220), -26, 20, 33)],
    "Clothes Closet": [(TABLE_COUCH_LIST, (0, 0, 265, 235), (80, 187), 60, 431, 3), (LEDGE_LIST, (56, 203, 218, 223))],
    "Family Room": [(TABLE_COUCH_LIST, (100, 120, 290, 300), (195, 275), -26, 20, 31),
                    (TABLE_COUCH_LIST, (0, 135, 200, 315), (105, 290), -32, 20, 31),
                    (TABLE_COUCH_LIST, (0, 170, 140, 350), (50, 325), -36, 20, 31),
                    (LEDGE_LIST, (444, 246, 634, 266)), (LEDGE_LIST, (637, 254, 827, 274)),
                    (LEDGE_LIST, (146, 266, 251, 286)), (LEDGE_LIST, (81, 279, 188, 299)),
                    (LEDGE_LIST, (26, 300, 126, 320)), (LEDGE_LIST, (0, 323, 62, 343))],
    "Kitchen": [(LEDGE_LIST, (712, 54, 832, 74)), (LEDGE_LIST, (641, 164, 704, 184)),
                (LEDGE_LIST, (295, 170, 437, 190))],
}
# Where each room's RealInitArea names the lists: the RVA of the add or lea that takes the list's offset. A ledge goes
# to the list that the last of these before its append names.
LIST_NAMES = {"Attic": {0x139a: LEDGE_LIST}, "Back Yard": {0x1de7: TABLE_COUCH_LIST},
              "Clothes Closet": {0x2730: TABLE_COUCH_LIST, 0x280b: LEDGE_LIST},
              "Family Room": {0x1d40: TABLE_COUCH_LIST, 0x1f88: LEDGE_LIST}, "Kitchen": {0x4d4a: LEDGE_LIST}}
# The xor ebx, ebx of each routine: the flag stores and some bounds take their zero from ebx or bl.
CLEARED_EBX = {"Attic": 0x1339, "Back Yard": 0x1d5b, "Clothes Closet": 0x26db, "Family Room": 0x1cc9, "Kitchen": 0x4ce9}
# Each ledge's code: the call that appends it to a pfvector of Ledge pointers, the sources of its four bounds (an
# immediate, or the xor that cleared the register the routine stores or pushes), the first of its three flag stores
# and, for the table and couch list, the stores of the sit point, turn, action and goal.
LEDGE_CODE = {
    "Attic": [(0x13ae, (0x1345, 0x134a, 0x135f, 0x1372), 0x1386), (0x1432, (0x13d4, 0x13ed, 0x13fc, 0x1404), 0x1414),
              (0x14ba, (0x1458, 0x145d, 0x1476, 0x1488), 0x149c)],
    "Back Yard": [(0x1df7, (0x1d8f, 0x1d8d, 0x1d88, 0x1d83), 0x1dd1, (0x1e02, 0x1e0c, 0x1e17, 0x1e22, 0x1e33))],
    "Clothes Closet": [(0x2740, (0x26db, 0x26f7, 0x2704, 0x270c), 0x271c, (0x274d, 0x2757, 0x2762, 0x276d, 0x2778)),
                       (0x2840, (0x27aa, 0x27af, 0x27b4, 0x27c6), 0x27e5)],
    "Family Room": [(0x1d48, (0x1cdf, 0x1cdd, 0x1cd8, 0x1cd3), 0x1d1e, (0x1d55, 0x1d5f, 0x1d6a, 0x1d75, 0x1d80)),
                    (0x1e09, (0x1cc9, 0x1da8, 0x1da3, 0x1d9e), 0x1deb, (0x1e17, 0x1e21, 0x1e2d, 0x1e39, 0x1e45)),
                    (0x1ece, (0x1cc9, 0x1e6d, 0x1e68, 0x1e63), 0x1eb0, (0x1edc, 0x1ee6, 0x1ef2, 0x1efe, 0x1f0a)),
                    (0x1f90, (0x1f2a, 0x1f40, 0x1f53, 0x1f5b), 0x1f68),
                    (0x2006, (0x1fbb, 0x1fc8, 0x1fd0, 0x1fd8), 0x1fe8),
                    (0x2095, (0x2035, 0x2030, 0x202b, 0x2026), 0x2077),
                    (0x2121, (0x20c4, 0x20bf, 0x20ba, 0x20b5), 0x2103),
                    (0x2197, (0x214c, 0x2157, 0x2164, 0x216c), 0x2179),
                    (0x2228, (0x1cc9, 0x21be, 0x21bc, 0x21b7), 0x2201)],
    "Kitchen": [(0x4d5e, (0x4cf5, 0x4cfa, 0x4d0f, 0x4d22), 0x4d36), (0x4de2, (0x4d84, 0x4d9d, 0x4dac, 0x4db4), 0x4dc4),
                (0x4e6a, (0x4e08, 0x4e0d, 0x4e26, 0x4e38), 0x4e4c)],
}
# Babyz.exe's readers of the ledge flags and of the two lists: export VA, then the instruction that reads the byte or
# the list.
LEDGE_READERS = {
    "?GetLean@Ledge@@QBE_NXZ": (0x412bb0, 0x412bba, "8a403c"),
    "?GetPetsAllowed@Ledge@@QBE_NXZ": (0x412bd0, 0x412bda, "8a403d"),
    "?GetOccupied@Ledge@@QAE_NXZ": (0x412d10, 0x412d1a, "8a403e"),
    "?GetLedgeList@Area@@UBEXAAV?$pfvector@V?$XTSmartPtr@PAVLedge@@@@PBD@@_N1@Z":
        (0x6866e9, 0x68677b, "8b8284070000"),
    "?GetTableCouchList@Area@@UBEXAAV?$pfvector@V?$XTSmartPtr@PAVLedge@@@@PBD@@@Z":
        (0x68695f, 0x6869aa, "8b9190070000"),
}
# What a falling toy meets (babyz/nursery.md#what-a-falling-toy-meets): instructions of AlpoSprite::DoDefaultPhysics
# (VA 0x644b0c), AlpoSprite::IsLevitatingOverCase (VA 0x6449f7) and the pillow's constructor, as capstone decodes them.
# The physics state is the dword at 0x44a0.
FALL_INSTRUCTIONS = (
    # The case: the room's sprites but the hand's that the room draws before the toy (slot +0x270), slower than 1.0
    # (slot +0x358), whose adjective 0 is not 4 or 5, that are not rooted (slot +0x334), whose adjective 2 is not 40,
    # the pillows', and that the hand does not hold, joined by their levitate rectangles (slot +0x2c4).
    (0x644ea7, "cmp", "ecx, dword ptr [0x7c71a0]"), (0x644ed7, "call", "dword ptr [edx + 0x270]"),
    (0x644ef9, "call", "dword ptr [edx + 0x358]"), (0x644eff, "fcomp", "qword ptr [0x6caee8]"),
    (0x644f27, "cmp", "eax, 4"), (0x644f60, "cmp", "eax, 5"), (0x644f92, "call", "dword ptr [edx + 0x334]"),
    (0x644fbc, "cmp", "eax, 0x28"), (0x644fc6, "mov", "eax, dword ptr [0x7c8574]"),
    (0x6450a1, "call", "dword ptr [edx + 0x2c4]"),
    # Let go in the air slower than 15 in front of the case, the toy takes state 3. Otherwise, slower than 100, it
    # takes state 2 on the first ledge whose band, 27 above the top to 15 below the bottom, holds its bottom.
    (0x6456d4, "fcomp", "qword ptr [0x6daa20]"), (0x6456f3, "call", "dword ptr [edx + 0x3c0]"),
    (0x64571a, "mov", "dword ptr [edx + 0x44a0], 3"), (0x645741, "mov", "dl, byte ptr [ecx + 0x3dd5]"),
    (0x64575b, "fcomp", "qword ptr [0x6c9df0]"), (0x6457af, "call", "dword ptr [edx + 0x5c]"),
    (0x645830, "sub", "eax, 0x1b"), (0x64583f, "add", "ecx, 0xf"), (0x64593d, "mov", "dword ptr [ecx + 0x44a0], 2"),
    # Let go on the floor in front of the case, it takes state 3 with a third of its way to the case's bottom as depth
    # and 0.4 of its speed across. A toss from the floor is state 0.
    (0x645965, "call", "dword ptr [edx + 0x3c0]"), (0x645990, "mov", "dword ptr [edx + 0x44a0], 3"),
    (0x645a12, "mov", "ecx, 3"), (0x645c58, "fmul", "qword ptr [0x6cc2b0]"),
    (0x645d34, "mov", "dword ptr [eax + 0x44a0], 0"),
    # State 2 keeps the toy's bottom on the ledge's bottom and takes half the friction factor.
    (0x646134, "mov", "eax, dword ptr [edx + 0x3e04]"), (0x6461b2, "fmul", "qword ptr [0x6cae98]"),
    # In the air the toy looks for the ledge below it, past either end by a third of its width at most.
    (0x64642f, "mov", "al, byte ptr [edx + 0x3dd5]"), (0x646449, "idiv", "ecx"),
    (0x64647f, "call", "dword ptr [eax + 0x5c]"),
    # A soft contact in front of the case turns state 0 into state 3, with a quarter of the way to the case's bottom.
    (0x6467a9, "call", "dword ptr [edx + 0x3c0]"), (0x6467c2, "cmp", "dword ptr [eax + 0x44a0], 0"),
    (0x6467d5, "mov", "dword ptr [ecx + 0x44a0], 3"), (0x6468e0, "sar", "eax, 2"),
    # A hard contact in front of the case does not bounce, and the floor holds a toy only in state 0.
    (0x6470e7, "call", "dword ptr [eax + 0x3c0]"), (0x6475a7, "cmp", "dword ptr [edx + 0x44a0], 0"),
    # The bounce on a ledge: the heading turned, 0.7 of the speed, a band 4 high at least, rand(), the contact and
    # state 2 below 12.
    (0x647a1f, "call", "dword ptr [eax + 0x3c0]"), (0x647b3e, "fmul", "qword ptr [0x6dae78]"),
    (0x647b5c, "fmul", "qword ptr [0x6daec0]"), (0x647b7a, "cmp", "ecx, 4"), (0x647b8e, "call", "dword ptr [0x6c842c]"),
    (0x647c05, "mov", "byte ptr [ecx + 0x442a], 1"), (0x647c18, "fcomp", "qword ptr [0x6daea8]"),
    (0x647c2f, "mov", "dword ptr [eax + 0x44a0], 2"),
    # A stationary toy without a ledge compares its previous bounds and floor line.
    # A matching ledge bottom returns it to state 2. No match returns it to flight.
    (0x6486d4, "fcomp", "qword ptr [0x6c8bc8]"), (0x648700, "cmp", "edx, dword ptr [ebp - 0x60]"),
    (0x648742, "cmp", "eax, dword ptr [ebp - 0x48]"), (0x648745, "jge", "0x6488e7"),
    (0x64882c, "cmp", "eax, dword ptr [ebp - 0x14]"), (0x6488af, "mov", "dword ptr [eax + 0x44a0], 2"),
    (0x6488dd, "mov", "dword ptr [eax + 0x44a0], 0"),
    # A toy that rests below the floor line in front of the case is let go again.
    (0x64893d, "cmp", "ecx, dword ptr [ebp - 0x60]"), (0x648983, "jle", "0x648a26"),
    (0x64899b, "call", "dword ptr [eax + 0x3c0]"), (0x6489aa, "mov", "byte ptr [ebp + 8], 1"),
    # IsLevitatingOverCase: the case's bottom 10 or more below the toy's, and the shell's rectangle at 0x5c0.
    (0x644a8e, "add", "edx, 0xa"), (0x644aa3, "add", "ecx, 0x5c0"),
    # The pillow's constructor clears byte 0x3dd5, so a pillow looks for no ledge (Sprite_Pill, VA 0x6a5758).
    (0x6a584e, "mov", "byte ptr [eax + 0x3dd5], 0"),
    # Sprite_Block_X1::RunUpdate knocks a block for a sprite in any physics mode but 3, and a sprite in mode 1 rolls
    # (slot +0x21c, VA 0x6168d0).
    (0x616ef8, "call", "dword ptr [edx + 0x21c]"), (0x616efe, "cmp", "eax, 3"), (0x616fb9, "sub", "eax, 1"),
)
# The doubles those instructions read.
FALL_CONSTANTS = {0x6c8bc8: 0.0, 0x6caee8: 1.0, 0x6daa20: 15.0, 0x6c9df0: 100.0, 0x6cc2b0: 0.4, 0x6cae98: 0.5, 0x6dae78: -1.0,
                  0x6daec0: 0.7, 0x6daea8: 12.0}
# The slots those calls take, in AlpoSprite's table: GetPhysicsMode, which answers the dword at 0x44a0,
# GetIsBefore, GetLevitateRect, GetRooted, GetSpeed and IsLevitatingOverCase, and DoPhysics, which BabySprite's table
# holds empty, so the baby never moves by the physics.
FALL_SLOTS = {0x21c: "?GetPhysicsMode@AlpoSprite@@UBE?AW4PhysicsMode@@XZ",
              0x270: "?GetIsBefore@AlpoSprite@@UBE_NABV1@@Z",
              0x2c4: "?GetLevitateRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ", 0x334: "?GetRooted@AlpoSprite@@UAE_NXZ",
              0x358: "?GetSpeed@AlpoSprite@@UAENXZ", 0x398: "?DoPhysics@AlpoSprite@@UAEXXZ",
              0x3c0: "?IsLevitatingOverCase@AlpoSprite@@UAE_NAAU?$XTRect@HJ@@@Z"}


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


def generated_keys():
    with TemporaryDirectory() as folder:
        root = Path(folder)
        write_room_keys(root)
        return saved_keys(root), closet_names(root)


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltRoomModuleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.modules = {room: PeFile(GAME / f"Resource/Area/{room}.env") for room in HOST_SLOTS}

    @classmethod
    def tearDownClass(cls):
        del cls.modules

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

    def source(self, room: str, rva: int) -> int:
        """The immediate at the RVA, or 0 for an xor that clears a register."""
        code = self.code(room, rva, 2)
        if code[0] == 0x33 and code[1] >> 6 == 3 and (code[1] >> 3) & 7 == code[1] & 7:
            return 0
        return self.value(room, rva)

    def flags(self, room: str, rva: int) -> tuple:
        """The bytes that the three stores from the RVA give a ledge's offsets 0x3c, 0x3d and 0x3e: an immediate, or
        bl, which the routine cleared."""
        values = []
        for offset in (0x3c, 0x3d, 0x3e):
            code = self.code(room, rva, 4)
            self.assertEqual((code[0] in (0x88, 0xc6), code[1] >> 6, code[2]), (True, 1, offset), f"{rva:#x}")
            if code[0] == 0xc6:
                values.append(code[3])
                rva += 4
            else:
                self.assertEqual((code[1] >> 3) & 7, 3, f"{rva:#x}")
                values.append(0)
                rva += 3
        return tuple(values)

    def test_reference_room_modules(self):
        for room, module in self.modules.items():
            name = f"Resource/Area/{room}.env"
            self.assertEqual(sha256(module.data).hexdigest(), FINGERPRINTS[name], name)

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

    def test_the_kitchen_constructs_its_cabinets_and_food_closet(self):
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

    def test_rooms_append_their_ledges_to_the_ledge_list_or_the_table_and_couch_list(self):
        for room, expected in LEDGES.items():
            with self.subTest(room=room):
                self.assertEqual(self.code(room, CLEARED_EBX[room], 2).hex(), "33db")
                names = LIST_NAMES[room]
                for rva, offset in names.items():
                    code = self.code(room, rva, 6)
                    self.assertEqual((code[0] in (0x81, 0x8d), struct.unpack_from("<I", code, 2)[0]), (True, offset))
                appenders = {s["rva"] for s in coff_symbols(self.modules[room]) if "PAVLedge@@" in s["name"]}
                found = []
                for append, bounds, flags, *extras in LEDGE_CODE[room]:
                    call = self.code(room, append, 5)
                    self.assertEqual(call[0], 0xe8, f"{append:#x}")
                    self.assertIn(append + 5 + struct.unpack_from("<i", call, 1)[0], appenders)
                    listed = names[max(rva for rva in names if rva < append)]
                    self.assertEqual(self.flags(room, flags), (1, 0, 0) if listed == LEDGE_LIST else (0, 1, 0))
                    row = (listed, tuple(self.source(room, rva) for rva in bounds))
                    if extras:
                        stores = extras[0]
                        # Each is a mov dword with an 8-bit displacement. The sit point's y goes to +0x10 through
                        # the pointer that the add before it moved to +0xc.
                        self.assertEqual([tuple(self.code(room, rva, 3)[i] for i in (0, 2)) for rva in stores],
                                         [(0xc7, 0xc), (0xc7, 4), (0xc7, 0x14), (0xc7, 0x18), (0xc7, 0x1c)])
                        self.assertEqual({self.code(room, rva, 2)[1] >> 6 for rva in stores}, {1})
                        self.assertEqual(self.code(room, stores[1] - 3, 3).hex(), "83c00c")
                        x, y, turn, action, goal = (self.source(room, rva) for rva in stores)
                        row += ((x, y), turn, action, goal)
                    found.append(row)
                self.assertEqual(found, expected)


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledRoomTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        keys, names = generated_keys()
        # Keep the original executable and module readers, isolating just the mutable room files.
        with patch("tools.babyz.room_inventory.saved_keys", return_value=keys), \
                patch("tools.babyz.room_inventory.closet_names", return_value=names):
            cls.reports = {room: room_inventory(GAME, room) for room in HOST_SLOTS}
            cls.content = content_inventory(GAME)

    def test_reference_executable(self):
        self.assertEqual(sha256((GAME / "Babyz.exe").read_bytes()).hexdigest(), FINGERPRINTS["Babyz.exe"])

    def test_inventory_reports_include_the_room_host_tables(self):
        for room, report in self.reports.items():
            with self.subTest(room=room):
                module = PeFile(GAME / f"Resource/Area/{room}.env")
                slots = host_table(module, coff_symbols(module), catalogue(module)[0]["name"])
                self.assertEqual(report["room"]["hostTable"], slots)

    def test_closets_take_their_category_and_grid_from_the_executable(self):
        exe = pefile.PE(str(GAME / "Babyz.exe"), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"]])
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        for name, (constructor, *stores) in CLOSET_CODE.items():
            with self.subTest(closet=name):
                self.assertIn(constructor, {va for symbol, va in exports.items() if symbol.startswith(f"??0{name}@@QAE")})
                self.assertEqual([immediate(exe.get_data(va - base, 16), 0) for va in stores], list(CLOSETS[name]))

    def test_inventory_reports_include_the_room_closets(self):
        for room, expected in ROOM_CLOSETS.items():
            with self.subTest(room=room):
                closets = self.reports[room]["closets"]
                self.assertEqual(sorted(row["class"] for row in closets), expected)
                self.assertEqual({row["class"]: len(row["categoryModules"]) for row in closets},
                                 {name: CATEGORY_COUNTS[name] for name in expected})

    def test_the_executable_reads_the_ledge_flags_and_both_lists(self):
        exe = pefile.PE(str(GAME / "Babyz.exe"), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"]])
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for name, (routine, read, expected) in LEDGE_READERS.items():
            with self.subTest(routine=name):
                self.assertEqual(exports[name], routine)
                self.assertEqual(exe.get_data(read - base, len(expected) // 2).hex(), expected)

    def test_the_family_room_couch_state_and_its_reactions(self):
        exe = pefile.PE(str(GAME / "Babyz.exe"), fast_load=True)
        base = exe.OPTIONAL_HEADER.ImageBase
        # Goal 31 selects plan 34, calls SitOnCouch0 through slot 0x820 and enters state 42.
        # BabyStateHeld deletes goal 31 when the player lifts the baby.
        for address, expected in (
                (0x54cd63, "c7424422000000"), (0x575e31, "ff9220080000"), (0x52d0b8, "6a2a"),
                (0x53a1a0, "8378041f743a"),
                # Start 577 with a 60 to 120 second wait, turn at rate 400 and check for tickling.
                (0x5c789f, "c7822054000041020000"), (0x5c78d8, "6a786a3c"), (0x5c7994, "6890010000"),
                (0x5c79ba, "ff9014070000"), (0x5c79d3, "81ba20540000410200007512"),
                # More than wait * 14 updates or fewer than 30 seconds since the last cry. A tickle gets 635.
                # Start crying with 628 at 75 percent, go back to 577 at 20 percent, switching auto-talk off and on.
                (0x5c7a3b, "6bc90e8b55c8398a647500007f29"),
                # The same +0x51b0 as the crib, table, bath and high chair. Skip zero and negative
                # frames and ask GetSecondsSinceFrame (+0x44c) only for a previous cry.
                (0x5c7a4c, "83b8b0510000007e278b4dc88b91b0510000528b45c88b108b4dc8ff924c04000083f81e7d0a"),
                (0x5c7a8c, "c782205400007b020000"), (0x5c7b19, "83fa4b"),
                (0x5c7b2b, "c78120540000740200006a00"),
                (0x5c7b45, "8b4dc88b1558487c008b827c0600008981b0510000"), (0x5c7b7e, "83fa14"),
                (0x5c7b90, "c78120540000410200006a01"), (0x5c7910, "ff9224050000"),
                # Read the ledge's sit point, map universal ball 17 and reposition the draw rectangle.
                (0x5c7ee0, "8b420c8b4a10"), (0x5c7eec, "6a11"), (0x5c7ef6, "ff9054010000"),
                (0x5c7f0c, "ff906c010000"), (0x5c7fa1, "ff523c")):
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))

    def test_the_back_yard_slide_goal_plan_and_movement(self):
        exe = pefile.PE(str(GAME / "Babyz.exe"), fast_load=True)
        base = exe.OPTIONAL_HEADER.ImageBase
        # Goal 33 sets priority 100 and plan 36. The plan calls SlideDownSlide1 through slot 0x828,
        # which enters state 44. A lift clears the goal.
        for address, expected in (
                (0x54d7e3, "c7423864000000"), (0x54d815, "c7414424000000"), (0x576191, "ff9228080000"),
                (0x52d1b9, "6a2c"), (0x53a1da, "83780421751b"),
                # Action 610, initial speed 1 and rand2(1, 3) for the cheer. The early vocal at 80 percent
                # asks for type 19, which RequestBabyVocalization maps to action 681.
                (0x564e3d, "c7822054000062020000"), (0x564e6f, "c7821476000001000000"),
                (0x564e83, "6a036a01"), (0x565275, "83fa50"), (0x565290, "6a016a13"),
                (0x434eaa, "c78018750000a9020000"),
                # The riding baby takes the Dino at Area_BackYard +0xa50 as the target for Z fix 1.
                (0x56507a, "8b91500a0000"), (0x56509b, "c78554ffffff01000000"),
                (0x5650ba, "899118440000"), (0x5650c3, "c6800444000001"),
                # The landing byte skips both the three looks and the movement, leaving the pop.
                (0x564fad, "8a916875000085d20f85a3010000"),
                (0x5650dd, "83fa02"), (0x5650f4, "ff92fc000000"),
                (0x56510f, "83fa02"), (0x565126, "ff92f0000000"),
                (0x565141, "83fa04"), (0x565158, "ff92f4000000"),
                (0x565163, "8a886875000085c90f857b030000"), (0x565324, "c6806875000001"),
                # Even steps increment speed. Only steps 8 through 15 draw rand2(1, 2). Add twice the
                # speed to y, skip the landing while y <= 500, then draw for 611 or 612 at height >= 700.
                (0x5651c9, "2501000080"), (0x5651d5, "85c07515"), (0x5651e2, "83c201"),
                (0x5651f1, "83b964750000087c20"), (0x5651fd, "83ba647500000f7f146a026a01"),
                (0x565248, "8d044a8945f0"), (0x565314, "817df0f40100000f8ecb010000"),
                (0x56535e, "83fa32"), (0x565388, "81f9bc0200007c0cc7854cffffff64020000eb0ac7854cffffff63020000"),
                # The landing asks for type PickFrom3(11, 5, 18) and sets step status 3.
                (0x56552d, "6a016a126a056a0b"), (0x565663, "6a03")):
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))

    def test_a_falling_toy_meets_the_short_ledges_and_the_case(self):
        import capstone
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        exe = pefile.PE(str(GAME / "Babyz.exe"), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"]])
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        self.assertEqual((exports["?DoDefaultPhysics@AlpoSprite@@UAEX_N@Z"], exports[FALL_SLOTS[0x3c0]]),
                         (0x644b0c, 0x6449f7))
        for va, mnemonic, operands in FALL_INSTRUCTIONS:
            with self.subTest(va=f"{va:#x}"):
                instruction = next(decoder.disasm(exe.get_data(va - base, 16), va))
                self.assertEqual((instruction.mnemonic, instruction.op_str), (mnemonic, operands))
        self.assertEqual({va: struct.unpack("<d", exe.get_data(va - base, 8))[0] for va in FALL_CONSTANTS},
                         FALL_CONSTANTS)

        def slot(table, offset):
            return struct.unpack("<I", exe.get_data(exports[table] - base + offset, 4))[0]

        self.assertEqual({offset: slot("??_7AlpoSprite@@6BXSound@@@", offset) for offset in FALL_SLOTS},
                         {offset: exports[name] for offset, name in FALL_SLOTS.items()})
        self.assertEqual(slot("??_7BabySprite@@6BXSound@@@", 0x398), exports["?DoPhysics@CharacterSprite@@UAEXXZ"])
        # The release and the air push 1 and 0 for GetLedgeList's two flags. With the last one set GetLedgeList takes
        # every ledge of the list without testing the ledge's second flag (VA 0x68676b-0x686798).
        for push in (0x64578a, 0x64645a):
            self.assertEqual(exe.get_data(push - base, 4).hex(), "6a016a00", f"{push:#x}")
        self.assertEqual(exe.get_data(0x68676b - base, 13).hex(), "8b4d1081e1ff00000085c97526")

    def test_installed_rooms_name_the_stock_toys_and_report_the_saved_records(self):
        toys = self.content["content"]["Resource/Toyz"]
        self.assertEqual(sum(1 for row in toys if row["namedByRooms"]), 35)
        self.assertTrue(self.content["closetNames"]["savedFilePresent"])
        for room, report in self.reports.items():
            saved = [{key: value for key, value in row.items() if key != "namedByRoom"} for row in report["savedRoom"]]
            self.assertEqual(saved, self.content["keys"]["hosts"][room], room)


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltRoomActionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.module = PeFile(GAME / "Resource/BabyzRez.dll")
        cls.commands = script_source(GAME)

    @classmethod
    def tearDownClass(cls):
        del cls.module, cls.commands

    def test_the_couch_prepares_all_scripts_and_shares_the_house_bath_groups(self):
        for house in (False, True):
            with self.subTest(house=house):
                entry = entry_animation(self.module, self.commands, 0, 0, pose_variant=0,
                                        include_held=True,
                                        include_crib=house, include_table=house, include_reach=True, include_couch=True)
                candidate = entry["candidates"][0]
                scripts = candidate["scripts"]["actions"]
                for action, count in ((577, 6), (578, 4), (628, 5), (630, 2), (635, 3)):
                    self.assertEqual(len(scripts[str(action)]), count)
                self.assertEqual(set(candidate["couchActions"]), {"294", "535"})
                for action, count in (("294", 4), ("535", 2)):
                    groups = candidate["couchActions"][action]
                    self.assertEqual(len(groups), count)
                    if house:
                        self.assertEqual(groups, candidate["bathActions"][action])
                    for prefix in groups:
                        self.assertEqual(candidate["heldIds"].count(prefix + "0"), 1)
                self.assertLessEqual({"112", "113"}, candidate["vocalActions"].keys())
                self.assertEqual(candidate["heldIds"].count("bath-3-25-0"), 1)
                self.assertEqual(candidate["heldIds"].count("bath-25-3-0"), 1)

    def test_the_slide_actions_and_the_return_from_state_23_are_prepared_once(self):
        for house in (False, True):
            with self.subTest(house=house):
                entry = entry_animation(self.module, self.commands, 0, 0, pose_variant=0,
                                        include_held=True,
                                        include_reach=True, include_crib=house, include_crawl=house, include_slide=True)
                candidate = entry["candidates"][0]
                ids = candidate["heldIds"]
                for prefix, first, last, states in (("slide-3-60-", 5572, 5580, (3, 60)),
                                                    ("slide-down-", 6135, 6143, (60, 60)),
                                                    ("slide-sit-", 6144, 6163, (60, 3)),
                                                    ("slide-back-", 6171, 6190, (60, 23))):
                    group = candidate["idleGroups"][prefix]
                    self.assertEqual(group["states"], states)
                    self.assertEqual(group["pickup"], candidate["stateSixPickup"])
                    frames = [frame for name, (frame, _) in zip(ids, candidate["heldFrames"], strict=True)
                              if name.startswith(prefix)]
                    self.assertEqual(frames, list(range(first, last + 1)))
                for name in ("walk-23-4-0", "crib-lift-back-0"):
                    self.assertEqual(ids.count(name), 1, name)
                self.assertEqual(candidate["idleGroups"]["walk-23-4-"]["pickup"], "crib-lift-back-")
                self.assertIn("681", candidate["vocalActions"])
                self.assertEqual(candidate["scripts"]["slideLayers"],
                                 {"slide-sit-6": "before", "slide-back-0": "before", "slide-back-5": "after"})
                # CU replaces the master's two single scripts with six variants for each gesture.
                for action, first_slot, count, delay in (("109", 188, 11, 1), ("110", 335, 10, 2)):
                    voices = candidate["vocalActions"][action]
                    poses = candidate["layerPoses"][action]
                    self.assertEqual(voices[0], (count, ((delay, (first_slot,)),)))
                    self.assertEqual(len(poses), 6)
                    self.assertEqual([length for length, _ in voices], [len(frames) for _, frames in poses])
                    self.assertEqual([slots for _, events in voices for _, slots in events],
                                     [(slot,) for slot in range(first_slot, first_slot + 6)])


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltRoomTests(unittest.TestCase):
    def test_saved_rooms_hold_the_larger_first_fill(self):
        keys, _ = generated_keys()
        for room, rows in FIRST_FILL.items():
            with self.subTest(room=room):
                stock = {toy: (x, y) for toy, layout, _, _, x, _, y in rows if layout in ("larger", "both")}
                saved = [row for row in keys["hosts"][room] if row]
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

    def test_stock_catalogues_and_saved_closet_and_cabinet_contents(self):
        keys, (present, names) = generated_keys()
        content = content_modules(GAME)
        toys = content["Resource/Toyz"]
        # The optional plug-in has no LoadInfo catalogue and is absent from the stock game.
        plugins = ["petza.toy"] if (GAME / "Resource/Toyz/petza.toy").is_file() else []
        self.assertEqual([row["file"] for row in toys if row["catalogue"] is None], plugins)
        self.assertEqual(sorted(entry["id"] for row in toys if row["catalogue"] for entry in row["catalogue"]),
                         list(range(10000, 10077)))
        self.assertEqual(sorted(entry["id"] for row in content["Resource/ToyChestz"] for entry in row["catalogue"]),
                         [20000, 20001, 20002])
        self.assertEqual(sorted(entry["id"] for row in content["Resource/Clothes"] for entry in row["catalogue"]),
                         [ident for ident in range(15000, 15124) if ident != 15041])
        # Only modules matching the Attic category belong in its saved names.
        attic = {r"\Resource\Toyz" + "\\" + row["file"] for row in toys
                 if any(entry["flags"] & CLOSETS["SpriteAtticStorageCloset"][0] for entry in row["catalogue"] or ())}
        self.assertTrue(present)
        self.assertEqual(set(names), attic)
        fridge = keys["containers"]["Kitchen_Fridge_Cabinet.flm"]
        self.assertEqual([row and row["name"] for row in fridge],
                         ["Milk Bottle", None, "Veggies Food Bowl", None, "Banana Food Jar", "Carrot Food Jar", None, None, None])
        self.assertEqual(keys["containers"]["Kitchen_Freezer_Cabinet.flm"], [None, None, None])
        self.assertEqual([row["name"] for row in keys["hosts"]["Limbo"]],
                         ["Milk Bottle", "Veggies Food Bowl", "Banana Food Jar", "Carrot Food Jar", "Medicine Bottle", "Sponge"])


if __name__ == "__main__":
    unittest.main()
