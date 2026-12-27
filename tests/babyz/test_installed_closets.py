"""Compare the category closets with a supplied Babyz installation (babyz/rooms.md#the-closets).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_closets`. Each case compares the bytes at
the addresses the pages cite, so a different build fails instead of passing silently. Nothing is written.
"""
import os
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile
from tests.babyz.room_fixture import write_room_keys
from tools.babyz.closet import (CLOSETS, ROOM_CLOSETS, TOY_KINDS, closet_buttons, closet_entries, closet_keeps,
                                module_string, scroll_limit)
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_preview import named_frame
from tools.babyz.record_player import CABINET_CLOSET
from tools.babyz.room_inventory import catalogue, closet_names
from tools.babyz.room_preview import room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
EXE_CODE = (
    # SpriteCloset::on_depressed_up_button: above 0 the position at 0x4794 goes down by one and slot 0 of the case
    # sounds plays through slot +0x380 with (0, 0, 100, 0, 0).
    (0x65f962, "558bec83ec308b45088b8894470000894dfc8b550883ba94470000007e318b45088b889447000083e9018b5508898a944700"
               "006a006a006a646a006a008d45e8508b4d088b118b4d08ff9280030000"),
    # on_depressed_down_button: below the limit at 0x4798 less one it goes up by one, with the same sound.
    (0x65fa73, "558bec83ec308b45088b8894470000894dfc8b55088b829847000083e8018b4d083981944700007d318b55088b829447000083"
               "c0018b4d088981944700006a006a006a646a006a008d55e8528b45088b108b4d08ff9280030000"),
    # s_f_up_button_callback_function scrolls each of the ten closets its callback data holds.
    (0x65fb9d, "837dfc0a"),
    # initialize_buttons returns without buttons when byte 0x4790 is clear, and names them "Up" and "Down".
    (0x66080a, "8a889047000085c90f84ac04"), (0x660886, "68986b7a00"), (0x6609e9, "689c6b7a00"),
    # RunAlways reloads the catalogue while byte 0x47f8 is set, and plays a slot whose count is 1.
    (0x660d0b, "83f801"), (0x660e30, "833c8201"),
    # toy_can_be_instantiated tests flag 0x20 on the entry and the toy, comparing names at +2. The
    # additional name check at +0x4508 applies to records. Both Draw and check_run_clicks_on_rect call it.
    (0x660619, "8b45088b881403000083e12085c90f84a4010000"),
    (0x660708, "8b4dd481c1103e0000894dd08b55d08b821403000083e02085c0744a8b4d0883c102518b55d083c20252e89548050083c40885c07530"),
    (0x66073e, "8b45d483b8084500000074208b4d0c518b55d48b820845000050e86f48050083c40885c07504c645f000eb04c645f000"),
    (0x66289d, "8b91d447000003d0528b8df0feffffe846ddffff25ff00000085c00f84e30200"),
    (0x660fce, "8b91d447000003d0528b8d70ffffffe815f6ffff25ff00000085c00f840f040000"),
    # LoadInfo::ExtraToyDllItem increments the class number and sets the extra entry's own flags.
    (0x5ebbf9, "8b55fc8b820803000083c0018b4dfc8981080300008b55fc8b4510898214030000"),
    # LoadToyzData and check_run_clicks_on_rect both read that number from the selected entry. The former
    # asks DLLNew for a filmstrip (3), the latter for the sprite (2).
    (0x66219d, "8b55e869d2380500008b85dcfdffff8b88d44700008b941108030000"),
    (0x6621ef, "8b8d24feffff518b9528feffff526a03e89edbe3ff"),
    (0x660fef, "8b45fc69c0380500008b8d70ffffff8b91d44700008b840208030000"),
    (0x66103b, "8b5598528b459c506a02e858ede3ff"),
    # GetFilmstripFromDLL skips "Sprite_" and passes the rest twice to the Away path format.
    (0x4a0a23, "8b450883c0078985e4feffff"), (0x4a0a4e, "8b95e4feffff528b85e4feffff5068c035780068d4357800"),
    # Draw looks up AwayA on the selected filmstrip, then adds the offset from slot +0x3e4.
    (0x6628cd, "68c46b7a008b8df0feffff8b91c84700008b45d48b0c82e88a87e4ff0fbff08d4ddc518b95f0feffff8b028b8df0feffff"
               "ff90e403000003f0"),
    # SpriteContainer::get_away_frame_offset: the row table at 0x4550 at slot / columns, or that quotient.
    (0x664d3d, "558bec83ec0856894df88b45f883b8504500000074238b4d088b75f88b0199f7be744500008945fc8b55f88b82504500008b"
               "4dfc8b0488eb0f8b55088b4df88b0299f7b9744500005e8be55dc20400"),
    # Sprite_Tri_State_Button::RunClicks: held, a count at 0x9d8 above 0 goes down by one and fires at 0, ...
    (0x67753f, "83bad80900000074158b45d48b88d809000083e9018b55d4898ad80900008b45d483b8d80900000075"),
    # ... a firing sets it to 8, ...
    (0x6775c2, "c781d809000008000000"), (0x67779c, "c781d809000008000000"),
    # ... and the button up sets it to 0.
    (0x677804, "c780d809000000000000"),
)
# Putting a toy back (babyz/rooms.md#the-closets).
DROP_CODE = (
    # SpriteCloset::GetDropTest, whole: 0 for the sprite at 0x7c905c or while a door at 0x4580 is not in state 1, then
    # with the draw point (slot +0x40) inside the rectangle of slot +0x3f0 and the flags at 0x4124 sharing a bit with
    # 0x4584 or 0x47fc, 2 when GetCaseable (+0x1c4) or not GetSaveable (+0x204), and not GetContainsChrz (+0x2f4),
    # otherwise 1 in an Area.
    (0x6618b3, "558bec83ec44894dc4a15c907c008945d48b4d083b4dd4742b8b55c483ba804500000074268b45c48b88804500008b55c48b82"
               "804500008b10ff92d403000083f801740733c0e9550100008d45e0508b4dc48b118b4dc4ff92f00300008b08894df08b5004"
               "8955f48b4808894df88b500c8955fc8d45d8508b4d088b118b4d08ff52408945d08b45d08b083b4df07c298b55d08b023b45"
               "f87d1f8b4dd08b51043b55f47c148b45d08b48043b4dfc7d09c745c001000000eb07c745c0000000008b55c081e2ff000000"
               "85d20f84cd0000008b45088b4dc48b902441000023918445000085d2751a8b45088b4dc48b90244100002391fc47000085d2"
               "0f849d0000008b45088b108b4d08ff92c401000025ff00000085c075178b45088b108b4d08ff920402000025ff00000085c0"
               "751e8b45088b108b4d08ff92f402000025ff00000085c07507b802000000eb538b45c48b88f0430000894dcc837dcc00742b"
               "8b55c48b82f04300008945c86a0068d0b877006848b777006a008b4dc851e8a935050083c4148945bceb07c745bc00000000"
               "837dbc007407b801000000eb0233c08be55dc20400"),
    # SpriteCloset::MoveAlpoInside: only a sprite whose slot +0x30 answers true, ...
    (0x6615c1, "558bec81ec88000000894d808b45088b108b4d08ff523025ff00000085c00f84c6020000"),
    # ... whose ID at 0x3e10 it adds once to its list at 0x47bc, the Host part's 0xc6c, as AddDeletedUniqueID does, ...
    (0x66160b, "8b4d08668b91103e0000"), (0x6615fa, "8b91700c0000"), (0x52b24c, "05bc470000"),
    # ... then SetShouldIBeDeleted(1) (+0x7c), with a cursor PlayFoleySound(1, -1) (+0x384), and SetDirty(1).
    (0x66186b, "6a018b45088b108b4d08ff527c837d0c0074126aff6a018b45088b108b4d08ff92840300006a018b4d8081e9503b00008b45"
               "808b90b0c4ffffff5258b001eb0232c08be55dc20800"),
    # AlpoSprite::RunClicks asks GetDropTest (+0x260): 1 ends the tests, 2 calls the sprite's Host slot +0x18.
    (0x640a78, "ff92600200008985f8feffff83bdf8feffff01740b83bdf8feffff02740beb71c745f000000000eb68"),
    (0x640ad7, "ff5018"),
    # AlpoSprite::SetLoadInfo copies the LoadInfo flags at 0x314 to 0x4124.
    (0x640088, "8b9114030000899024410000"),
    # XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero.
    (0x42c6f7, "8b410c8b55e4034204992bc2d1f88945e88b45e48b40088b4de40301992bc2d1f88945ec"),
    # SpriteContainer::GetContainerDropTestRect gives the rectangle at 0x4554.
    (0x52b190, "558bec51894dfc8b45fc05544500008b4d088b1089118b50048951048b50088951088b400c89410c8b45088be55dc20400"),
    # SpriteNurseryBookShelf replaces the base table, then its slot +0x3f0 copies the same rectangle and
    # moves the left and right out 30 each, the top and bottom 50 each.
    (0x67fd25, "8b4dd4c70124466e008b55d4c782503b0000ec456e00"),
    (0x67fdcc, "558bec83ec14894dec8b45ec05544500008b08894df08b50048955f48b4808894df88b500c8955fc8b45f083e81e8945f0"
               "8b4df883c11e894df88b55f483ea328955f48b45fc83c0328945fc8b4d088b55f089118b45f48941048b55f88951088b45"
               "fc89410c8b45088be55dc20400"),
    # GetCaseable and GetSaveable read bytes 0x3dcd and 0x3de0, and slot +0x30 of the toys answers true.
    (0x40e5a0, "558bec51894dfc8b45fc8a80cd3d00008be55dc3"), (0x40e7a0, "558bec51894dfc8b45fc8a80e03d00008be55dc3"),
    (0x67e920, "558bec51894dfcb0018be55d"),
    # The constructors of Sprite_Ball, Sprite_Rattle and Sprite_Spoon make the toy caseable.
    (0x691c30, "c680cd3d000001"), (0x6a80f0, "c680cd3d000001"), (0x63c6d0, "c680cd3d000001"),
    # AlpoSprite::PlayFoleySound takes flavor -1 as the toy's adjective 7.
    (0x6437e9, "837d0cff75196a07"),
)
# Slots of the main vtables: ToySprite's (that of Sprite_Ball, Sprite_Rattle and Sprite_Spoon too) and SpriteCloset's,
# with the Host part's slot +0x18.
VTABLE_SLOTS = (
    (0x6e141c, {0x30: 0x67e920, 0x40: 0x42c6e0, 0x7c: 0x642af6, 0x1c4: 0x40e5a0, 0x204: 0x40e7a0, 0x2f4: 0x410740,
                0x384: 0x643791}),
    (0x6dd434, {0x260: 0x6618b3, 0x3f0: 0x52b190}), (0x6dd3fc, {0x18: 0x6615c1}),
    (0x6e4624, {0x260: 0x6618b3, 0x268: 0x6650ae, 0x3f0: 0x67fdcc}), (0x6e45ec, {0x18: 0x6615c1}),
)
# The modules that build their toy with ToySprite's constructor set byte 0x3dcd to 1 themselves (module RVAs).
MODULE_CASEABLE = (
    ("Firetruck", 0x114c, "bb01000000"), ("Firetruck", 0x11ce, "889ecd3d0000"), ("Drum", 0x114d, "bb01000000"),
    ("Drum", 0x11d7, "889ecd3d0000"), ("Floor Piano", 0x11f5, "c686cd3d000001"), ("Train", 0x114c, "bb01000000"),
    ("Train", 0x11ce, "889ecd3d0000"), ("Plane", 0x114c, "bb01000000"), ("Plane", 0x11ce, "889ecd3d0000"),
)
# The constructors' last arguments to SpriteCloset::SpriteCloset: the row table (or 0), the away offset (-1 for the
# row), the int pointer, the EntireArea flag and the justification.
CONSTRUCTOR_ARGUMENTS = (
    ("nursery-bookshelf", 0x67fcdc, "6a006a006a008d4df0516a006a01"),
    ("attic-closet", 0x67d85c, "6a006a006aff8d4df0516a006a01"),
    ("playroom-closet", 0x68009c, "6a006a006aff8d4df0516a006a01"),
    ("kitchen-closet", 0x67f61c, "6a006a006aff8d4df0516a016a01"),
    ("clothes-closet", 0x67df5c, "6a006a006a008d4df0516a016a00"),
    ("bottom-clothes-closet", 0x67dbdc, "6a006a006a008d4df0516a016a00"),
    ("socks-closet", 0x67ef3c, "6a006a006a008d4df0516a006a01"),
    ("diaper-closet", 0x67e2dc, "6a006a006a008d4df0516a006a01"),
    ("misc-closet", 0x67ebbc, "6a006804bb7a006aff8d4df0516a006a01"),
    ("record cabinet", 0x6752b6, "6a006a006aff8d4df0516a006a01"),
)
# Each room's call of initialize_buttons (slot +0x3f4): the callbacks, then the Up and the Down button's top, bottom,
# left and right insets, pushed last to first. The Kitchen pushes esi, 3, and ebx, 0, and the Playroom and the Clothes
# Closet a zero register.
ROOM_CODE = (
    ("Attic", 0x1aad, "6a006a036a008b0a6a006a036a008b016a006a006a006a00ff90f4030000"),
    ("Kitchen", 0x6404, "5353be030000008b0a5356538b015356535353ff90f4030000"),
    ("Playroom", 0x1ad7, "5353538b0a5353538b0153535353ff90f4030000"),
    ("Family Room", 0x2de5, "6a006a006a008b086a006a006a008b116a006a006a006a00ff92f4030000"),
    ("Nursery", 0x20f8, "6a006a006a008b086a006a006a008b116a006a006a006a00ff92f4030000"),
    ("Clothes Closet", 0x3668, "5555558b085555558b1155555555ff92f4030000"),
    ("Clothes Closet", 0x371a, "55555555555555555555ff90f4030000"),
    ("Clothes Closet", 0x3730, "5555558b095555558b1155555555ff92f4030000"),
    ("Clothes Closet", 0x3749, "5555558b085555558b1155555555ff92f4030000"),
    # The clothes closet's Up (0x47a8) and Down (0x47b8) buttons get the socks closet as callback data 2 and the
    # bottom clothes closet as 3 (Sprite_Tri_State_Button::set_callback_data).
    ("Clothes Closet", 0x367c, "a144560010bf02000000897c240c8b35d05600108b08a148560010518d5424108b08528b89a8470000ffd6"
                               "8b1544560010897c240c8d4c240c8b028b154856001050518b028b88b8470000ffd68b0d30550010bf03"
                               "000000897c240c8d44240c8b118b0d4856001052508b118b8aa8470000ffd6a130550010897c24108d54"
                               "24108b08a14856001051528b088b89b8470000ffd6"),
)
# The installed buttons' rectangles after the insets, and the catalogue sizes and limits.
BUTTONS = {
    "nursery-bookshelf": ((122, 295, 165, 341), (513, 311, 546, 358)),
    "attic-closet": ((220, 124, 239, 151), (239, 124, 262, 151)),
    "playroom-closet": ((667, 105, 691, 129), (667, 130, 691, 154)),
    "kitchen-closet": ((872, 246, 902, 279), (872, 281, 902, 315)),
    "clothes-closet": ((398, 289, 422, 323), (422, 289, 446, 323)),
    "diaper-closet": ((129, 380, 155, 407), (155, 380, 181, 407)),
    "misc-closet": ((776, 160, 803, 187), (777, 188, 804, 215)),
}
CATALOGUES = {"nursery-bookshelf": (5, -1), "attic-closet": (11, 2), "playroom-closet": (19, 4),
              "kitchen-closet": (12, 3), "clothes-closet": (27, 24), "bottom-clothes-closet": (36, 33),
              "socks-closet": (13, 10), "diaper-closet": (8, 6), "misc-closet": (33, 7)}
ROOMS = {"nursery-bookshelf": "Nursery", "attic-closet": "Attic", "playroom-closet": "Playroom",
         "kitchen-closet": "Kitchen", **{key: "Clothes Closet" for key in ROOM_CLOSETS["Clothes Closet"]}}


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledClosetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.exe = PeFile(cls.game / "Babyz.exe")

    @staticmethod
    def code(module: PeFile, rva: int, size: int) -> bytes:
        offset = module.rva_offset(rva, size)
        return module.data[offset:offset + size]

    def room(self, name: str) -> PeFile:
        return PeFile(self.game / "Resource/Area" / f"{name}.env")

    def test_executable_code_of_the_scroll_and_the_buttons(self):
        for address, expected in EXE_CODE + tuple(entry[1:] for entry in CONSTRUCTOR_ARGUMENTS):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(self.exe, address - IMAGE_BASE, len(expected) // 2).hex(), expected)
        # The strings the buttons and the misc closet's row table use.
        for address, text in ((0x7a6b98, b"Up\0"), (0x7a6b9c, b"Down\0"), (0x7a97fc, b"%s_Lit\0"),
                              (0x7a980c, b"%s_Lit\0"), (0x7a9814, b"%s_Depressed\0")):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(self.exe, address - IMAGE_BASE, len(text)), text)
        self.assertEqual(struct.unpack("<5i", self.code(self.exe, 0x7abb04 - IMAGE_BASE, 20)),
                         CLOSETS["misc-closet"].away)

    def test_multi_record_modules_use_the_catalogue_sprite_table(self):
        self.assertEqual(self.code(self.exe, 0x7835d4 - IMAGE_BASE, 17), b"%s%s\\%s_Away.flm\0")
        self.assertEqual(self.code(self.exe, 0x7a6bc4 - IMAGE_BASE, 6), b"AwayA\0")
        # RVAs of GetFilmstrip and GetSprite's class-number load in all seven multi-record modules.
        for name, film, sprite in (("Cookie Jar", 0x1f10, 0x1cdc), ("Cracker Box", 0x2720, 0x2289),
                                   ("Daisy Seeds", 0x1790, 0x1531), ("Rose Seeds", 0x1790, 0x1531),
                                   ("Tulip Seeds", 0x1790, 0x1531), ("Flowers", 0x3340, 0x3258),
                                   ("Surprise", 0x1850, 0x15be)):
            with self.subTest(module=name):
                module = PeFile(self.game / "Resource/Toyz" / f"{name}.toy")
                records = catalogue(module)
                self.assertEqual(self.code(module, sprite + 2, 4), struct.pack("<I", 0x308))
                self.assertEqual(self.code(module, film, 18).hex(), "8b4c24048b442408508b91080300008b0495")
                table, = struct.unpack("<I", self.code(module, film + 18, 4))
                for index, record in enumerate(records):
                    address, = struct.unpack("<I", self.code(module, table - 0x10000000 + 4 * index, 4))
                    expected = record["name"].encode("ascii") + b"\0"
                    self.assertEqual(self.code(module, address - 0x10000000, len(expected)), expected)
                    if index:
                        self.assertEqual(record["flags"], 1)
                    else:
                        self.assertEqual(record["name"][7:].upper(), module_string(module, 1002).upper())

    def test_putting_a_toy_back(self):
        for address, expected in DROP_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(self.exe, address - IMAGE_BASE, len(expected) // 2).hex(), expected)
        for table, slots in VTABLE_SLOTS:
            for slot, target in slots.items():
                with self.subTest(table=hex(table), slot=hex(slot)):
                    self.assertEqual(struct.unpack("<I", self.code(self.exe, table + slot - IMAGE_BASE, 4))[0], target)
        for name, rva, expected in MODULE_CASEABLE:
            with self.subTest(module=name, rva=hex(rva)):
                module = PeFile(self.game / "Resource/Toyz" / f"{name}.toy")
                self.assertEqual(self.code(module, rva, len(expected) // 2).hex(), expected)
        # The Playroom's closet keeps every toy the pages carry from it, over its EntireArea frame, the food closet the
        # Spoon and the Attic's closet the two pillows, the three picture frames, the Watering Can, the three seed
        # boxes, the Cuckoo Clock and the Flowers (babyz/toys.md#the-white-and-blue-pillow,
        # babyz/toys.md#the-yellow-red-and-blue-picture-frame, babyz/toys.md#the-watering-can,
        # babyz/toys.md#the-seed-boxes-and-their-seeds, babyz/toys.md#the-cuckoo-clock,
        # babyz/toys.md#the-flowers-and-the-butterflies). The Nursery's shelf takes all five picture books.
        for key, takes, expected in (
                ("playroom-closet", TOY_KINDS,
                 ' data-keeps="beach-ball,block-bucket,brown-rag-doll,bubble-machine,catz-plush,clown-doll,'
                 'dogz-plush,drum,duo-ball,firetruck,floor-piano,panda-bear,pink-rag-doll,plane,rattle,'
                 'star-ball,teddy-bear,toy-car,train" '
                 'data-drop="411,0,697,352"'),
                ("kitchen-closet", {"Spoon": "spoon"}, ' data-keeps="spoon" data-drop="681,210,923,358"'),
                ("nursery-bookshelf", TOY_KINDS,
                 ' data-keeps="alphabet-book,color-book,number-book,shape-book,toy-book" data-drop="123,226,543,429"'),
                ("attic-closet", TOY_KINDS,
                 ' data-keeps="blue-picture-frame,blue-pillow,cuckoo-clock,daisy-seeds,flowers,red-picture-frame,'
                 'rose-seeds,tulip-seeds,'
                 'watering-can,white-pillow,yellow-picture-frame" '
                 'data-drop="166,147,321,391"')):
            with self.subTest(closet=key):
                closet = CLOSETS[key]
                frames = frames_of(self.room(ROOMS[key]), closet.filmstrip)
                area = frames[named_frame(frames, closet.filmstrip, "EntireArea")]
                self.assertEqual(closet_keeps(self.game, closet, area, takes), expected)

    def test_room_code_of_the_buttons(self):
        for room, rva, expected in ROOM_CODE:
            with self.subTest(room=room, rva=hex(rva)):
                self.assertEqual(self.code(self.room(room), rva, len(expected) // 2).hex(), expected)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltClosetTests(unittest.TestCase):
    @patch("tools.babyz.closet.closet_names")
    def test_catalogues_limits_and_buttons(self, names):
        game = Path(GAME_DIR)
        with TemporaryDirectory() as folder:
            write_room_keys(Path(folder))
            names.return_value = closet_names(Path(folder))
        for key, (count, limit) in CATALOGUES.items():
            with self.subTest(closet=key):
                closet = CLOSETS[key]
                self.assertEqual((len(closet_entries(game, closet)), scroll_limit(count, closet)), (count, limit))
                room = room_module(game, ROOMS[key])
                frames = frames_of(room, closet.filmstrip)
                self.assertIsNotNone(bounds(frames[named_frame(frames, closet.filmstrip, "EntireArea")]))
                buttons = closet_buttons(room, ["#000000"] * 256, closet)
                expected = BUTTONS.get(key, ())
                for name, rect in zip(("up", "down"), expected):
                    self.assertIn(f'<g data-closet-button="{name}" data-hit="{",".join(map(str, rect))}">', buttons)
                self.assertEqual(buttons.count("data-closet-button="), len(expected))
        # The record cabinet's buttons.
        buttons = closet_buttons(room_module(game, "Family Room"), ["#000000"] * 256, CABINET_CLOSET)
        self.assertIn('<g data-closet-button="up" data-hit="380,65,399,84">', buttons)
        self.assertIn('<g data-closet-button="down" data-hit="380,84,399,103">', buttons)
        # The saved names hold only the Attic's modules, so every closet shows its catalogue by ID.
        books = closet_entries(game, CLOSETS["nursery-bookshelf"])
        self.assertEqual({entry.path.stem for entry in books if entry.flags & 0x20},
                         {"Alphabet Book", "Color Book", "Number Book", "Shape Book", "Toy Book"})
        attic = closet_entries(game, CLOSETS["attic-closet"])
        self.assertEqual(sorted(names.return_value[1]), sorted(entry.native for entry in attic))
        self.assertEqual([entry.id for entry in attic], sorted((entry.id for entry in attic), reverse=True))
        self.assertEqual([entry.path.stem for entry in closet_entries(game, CLOSETS["playroom-closet"])][:6],
                         ["Firetruck", "Train", "Rattle", "Plane", "Floor Piano", "Drum"])


if __name__ == "__main__":
    unittest.main()
