"""Compare the house's travelling chest with a supplied Babyz installation (babyz/rooms.md)."""

import json
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from tools.babyz.chest import CHEST_FOLDER, CHEST_TOYS, CHESTS, SLOTS, chest_pictures
from tools.babyz.house_browser import HOUSE_BUTTONS, support_hand
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_browser import filmstrip_group, sound_bank
from tools.babyz.room_inventory import at_rva, catalogue, coff_symbols, host_table

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the toy chest.")
class InstalledChestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.game = Path(GAME_DIR)
        cls.exe = PeFile(cls.game / "Babyz.exe")
        cls.frog = PeFile(cls.game / CHEST_FOLDER / "Frog.chest")
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def same(self, rows, module=None):
        """Instruction addresses are VAs in Babyz.exe and RVAs in the downloaded modules."""
        for address, expected in rows:
            rva = address - 0x400000 if module is None else address
            code = at_rva(module or self.exe, rva, 15)
            instruction = next(self.decoder.disasm(code, address))
            self.assertEqual(f"{instruction.mnemonic} {instruction.op_str}".rstrip(), expected, hex(address))

    def names(self, *addresses):
        return [at_rva(self.exe, address - 0x400000, 32).split(b"\0")[0].decode() for address in addresses]

    def test_a_crawling_baby_tests_the_foot_in_place_of_each_raised_hand_by_the_chest(self):
        # GetHandBorderPoint uses the loose IsSpriteJuxtaposedWithShelf1 check.
        self.same([(0x55911d, "push 0"), (0x55912b, "call dword ptr [edx + 0x45c]"),
                   (0x5d6384, "call dword ptr [edx + 0x458]"), (0x5d6404, "jle 0x5d641f"),
                   (0x5d6414, "jle 0x5d641f"), (0x5d6456, "jle 0x5d6469"),
                   (0x5d645e, "jge 0x5d6469"), (0x5d6507, "jg 0x5d6512")])
        # GetIfPawIsInAir tests 8 and 16. MapFromUBall substitutes 8 and 9 for 6 and 7.
        self.same([(0x55914a, "push 8"), (0x559154, "call dword ptr [edx + 0x158]"),
                   (0x559161, "je 0x55918b"), (0x559163, "push 8"), (0x55918b, "push 6"),
                   (0x5591d2, "push 0x10"), (0x5591dc, "call dword ptr [eax + 0x158]"),
                   (0x5591e9, "je 0x559213"), (0x5591eb, "push 9"), (0x559213, "push 7")])

    def test_the_default_frog_enters_all_seven_areas_with_its_size(self):
        self.assertEqual(self.names(0x79b9cc, 0x79ba08, 0x79ba10, 0x79ba18, 0x79ba38),
                         ["Last Toy Chest Type", ".chest", "Frog", "\\Resource\\ToyChestz\\", "Frog"])
        self.same([(0x5f18ff, "push 0x79b9cc"), (0x5f19a4, "push 0x79ba08"), (0x5f19a9, "push 0x79ba10"),
                   (0x5f19ae, "push 0x79ba18"), (0x5f19f9, "push 6"), (0x5f19fb, "call 0x5df0b2"),
                   (0x5f1a07, "push 0x79ba38"), (0x5f1b0f, "call 0x680dc6"), (0x5f1b17, "call 0x680f4e"),
                   (0x680f7b, "call 0x680ddc"), (0x680f17, "call 0x6812c8")])
        self.same([(0x687b86, "call dword ptr [edx + 0xcc]"), (0x67e927, "mov al, 1"),
                   (0x687b9a, "call 0x5f3ce9"), (0x5f3d0d, "call 0x683284"), (0x5f3d23, "call 0x5f3a73"),
                   (0x5f3d4d, "call 0x68329f")])

    def test_clean_up_toyz_uses_the_active_room_and_refreshes_its_closets(self):
        command = struct.pack("<H", 0x4e2e) + "&Clean Up Toyz...".encode("utf-16-le")
        self.assertIn(command, self.exe.get("4", "120"))
        # Warn first, then call Sprite_Case::CleanUpPlaypen(1) through the current chest.
        self.same([(0x50c385, "call 0x509430"), (0x50c390, "cmp dword ptr [ebp - 4], 1"),
                   (0x50c39a, "jne 0x50c3bb"), (0x50c3a2, "mov edx, dword ptr [0x7c905c]"),
                   (0x50c3ab, "push 1"), (0x50c3b5, "call dword ptr [edx + 0x3fc]")])
        self.assertEqual(at_rva(self.exe, 0x2e4f3c + 0x3fc, 4), struct.pack("<I", 0x683609))
        # Skip the Family Room's Record Player, uncleanable toys, rooted plants, the chest and
        # nonphysical toys. Mark the others for deletion before refreshing the supply closets.
        self.assertEqual(self.names(0x7ad604, 0x7ad610), ["Family Room", "Record Player"])
        self.same([(0x683698, "mov ecx, dword ptr [0x7c7420]"), (0x683765, "push 0x7ad604"),
                   (0x683776, "push 0x7ad610"), (0x6837b8, "call dword ptr [eax + 0x1e4]"),
                   (0x6837c5, "je 0x683873"), (0x6837d6, "jne 0x683873"),
                   (0x6837f9, "call dword ptr [eax + 0x334]"), (0x683806, "jne 0x683873"),
                   (0x683808, "mov ecx, dword ptr [0x7c905c]"), (0x683823, "je 0x683873"),
                   (0x683842, "call dword ptr [eax + 0x1fc]"), (0x68384f, "je 0x683873"),
                   (0x683851, "push 1"), (0x683870, "call dword ptr [edx + 0x7c]"),
                   (0x683b1a, "push 1"), (0x683b24, "call dword ptr [edx + 0x58]")])
        self.same([(0x40e6aa, "mov al, byte ptr [eax + 0x3dd4]"), (0x63f0ce, "mov byte ptr [eax + 0x3dd4], 1"),
                   (0x637660, "mov byte ptr [eax + 0x3dd4], 0"), (0x637e30, "mov byte ptr [eax + 0x3dd4], 0"),
                   (0x63234b, "mov byte ptr [ecx + 0x3dd4], 0")])
        self.same([(0x1261, "mov byte ptr [esi + 0x3dd4], 0")], PeFile(self.game / "Resource/Toyz/Big Teddy Bear.toy"))

    def test_cleanup_checks_room_feeding_items_and_records_but_not_the_players_contents(self):
        # GetHostList receives flags zero. The record enters the player's own Host in MoveAlpoInside.
        self.same([(0x6836a4, "push 0"), (0x6836a6, "push 0"), (0x6836ba, "call 0x506140"),
                   (0x5061ec, "mov eax, dword ptr [ebp + 0x14]"), (0x5061fb, "call 0x5e3a9f"),
                   (0x639a12, "call 0x5e5f80")])
        # AlpoSprite starts cleanable and physical. Its GetRooted always returns false.
        self.same([(0x63f0ce, "mov byte ptr [eax + 0x3dd4], 1"), (0x63f10f, "mov byte ptr [edx + 0x3ddf], 1"),
                   (0x40e6aa, "mov al, byte ptr [eax + 0x3dd4]"), (0x40e76a, "mov al, byte ptr [eax + 0x3ddf]"),
                   (0x419817, "xor al, al"), (0x63ad4a, "mov dword ptr [ecx], 0x6da064")])
        slots = [(0x1e4, "?GetCleanable@AlpoSprite@@UBE_NXZ", 0x40e6a0),
                 (0x334, "?GetRooted@AlpoSprite@@UAE_NXZ", 0x419810),
                 (0x1fc, "?GetPhysical@AlpoSprite@@UBE_NXZ", 0x40e760)]
        # The record and player use the executable's classes. The Kitchen toys use module import thunks.
        for slot, _, target in slots:
            self.assertEqual(at_rva(self.exe, 0x2da064 + slot, 4), struct.pack("<I", target))
            self.assertEqual(at_rva(self.exe, 0x2d9b48 + slot, 4), struct.pack("<I", target))
        for name in ("Milk Bottle", "Spoon", "Banana Food Jar", "Carrot Food Jar", "Peas Food Jar",
                     "Bowl of Meat With Gravy", "Oatmeal Food Bowl", "Veggies Food Bowl"):
            with self.subTest(toy=name):
                toy = PeFile(self.game / f"Resource/Toyz/{name}.toy")
                symbols = {s["name"]: s["rva"] for s in coff_symbols(toy)}
                table = symbols[f"??_7{catalogue(toy)[0]['name']}@@6BXSound@@@"]
                for slot, method, _ in slots:
                    self.assertEqual(at_rva(toy, table + slot, 4), struct.pack("<I", 0x10000000 + symbols[method]))

    def test_clean_up_toyz_exempts_the_player_only_in_the_family_room(self):
        # The room comparison can skip the name check. Both toys mark themselves
        # for deletion through +0x7c. The player's Host also marks its contents.
        self.same([(0x683774, "jne 0x68379b"), (0x683776, "push 0x7ad610"),
                   (0x638c8f, "mov dword ptr [eax], 0x6d9b48"),
                   (0x5e3198, "push 1"), (0x5e31c0, "call dword ptr [edx + 0x7c]")])
        for table in (0x2d9b48, 0x2da064):
            self.assertEqual(at_rva(self.exe, table + 0x7c, 4), struct.pack("<I", 0x642af6))
        # InitTempAlpo creates a new player at the layout's starting point when
        # the link to the previous one is empty.
        family = PeFile(self.game / "Resource/Area/Family Room.env")
        self.assertEqual(at_rva(family, 0xd878, 14), b"Record Player\0")
        self.same([(0x2533, "mov eax, dword ptr [esi + 0xa6c]"), (0x253f, "jne 0x263e"),
                   (0x2580, "push 0x1000d878"), (0x2587, "mov dword ptr [esp + 0x28], 0x275"),
                   (0x258f, "mov dword ptr [esp + 0x2c], 0x1ea"), (0x2597, "call dword ptr [eax + 0x1c]"),
                   (0x25db, "push 0x1000d878"), (0x25e2, "mov dword ptr [esp + 0x28], 0x1bd"),
                   (0x25ea, "mov dword ptr [esp + 0x2c], 0x1b7"), (0x25f2, "call dword ptr [eax + 0x1c]")], family)

    def test_general_options_selects_a_chest_by_name_and_paints_its_thumbnail(self):
        options = self.exe.get("5", "128")
        for caption in ("General Options", "Choose a ToyChest"):
            self.assertIn(caption.encode("utf-16-le"), options)
        self.assertEqual(self.names(0x78098c, 0x784e0c), ["THUMBNAIL", "Last Toy Chest Type"])
        # The dialog sorts the downloaded names, selects on horizontal scroll and commits the current choice on close.
        self.same([(0x45b0dc, "push 0x45b882"), (0x45b0ee, "push 0x80"), (0x45bb90, "mov ecx, dword ptr [0x7c71a8]"),
                   (0x45bbba, "push 0x45b86c"), (0x45b877, "call dword ptr [0x6c846c]"),
                   (0x45bbd1, "call dword ptr [0x6c8470]"), (0x45b194, "push 0x78098c"),
                   (0x45b1a0, "call 0x524020"), (0x45b1bf, "push 0x40b"), (0x45b1d7, "call 0x524a10"),
                   (0x45b8e2, "cmp dword ptr [ebp - 0x1b0], 0x114"), (0x45b8ec, "je 0x45bcc1"),
                   (0x45bd34, "call 0x680dc6"), (0x45bd56, "call 0x680dc6"),
                   (0x4cd1e6, "push 0x7c9070"), (0x4cd1eb, "push 0x784e0c")])
        compare, sort = struct.unpack("<2I", at_rva(self.exe, 0x2c846c, 8))
        self.assertEqual(self.names(0x400002 + compare, 0x400002 + sort), ["_stricmp", "qsort"])

    def test_switching_preserves_the_centre_and_size_and_returns_excess_toys_to_the_room(self):
        self.assertEqual(self.names(0x7ad544), ["Limbo"])
        # One idle removes the old chest and the next fills the replacement from the old Host list.
        self.same([(0x5f3290, "call 0x680f4e"), (0x681120, "add edx, 0x4140"), (0x68112c, "call 0x6b4fcc"),
                   (0x68120f, "call 0x5e458f"), (0x68125b, "push 0x7ad544"), (0x681274, "call 0x5f3c95"),
                   (0x681287, "mov eax, dword ptr [edx + 0x4544]"), (0x68128d, "mov dword ptr [0x7ad29c], eax"),
                   (0x6812b7, "call dword ptr [edx + 0x7c]"), (0x680ac7, "add ecx, 0x140"),
                   (0x680adf, "sar eax, 1"), (0x680af2, "sar eax, 1"), (0x680b38, "push 0x7ad2a0"),
                   (0x680b4f, "push 0x7ad2ac"), (0x680f7b, "call 0x680ddc"), (0x680f9f, "call 0x682cff"),
                   (0x681010, "call dword ptr [eax + 0x18]"), (0x681030, "push -1"), (0x68103b, "call 0x5f3a73"),
                   (0x681100, "and eax, dword ptr [0x7ad29c]"), (0x68110a, "call 0x68329f")])
        self.assertEqual(struct.unpack("<I", at_rva(self.exe, 0x2e4f04 + 0x18, 4))[0], 0x68217b)

    def test_an_excess_toy_sprite_centres_resting_a_on_its_previous_drawing(self):
        # position_sprite_in_case sets the toy's draw rectangle. Overflow moves that same toy to the room.
        self.same([(0x68327a, "call dword ptr [edx + 0x3c]"), (0x681030, "push -1"), (0x68103b, "call 0x5f3a73"),
                   (0x5f3c01, "call 0x5e69ae"), (0x5f3c1a, "call 0x5e669c")])
        # ToySprite::RemInHostExtraCode resets the filmstrip with 0 and no alternate group.
        self.assertEqual(self.names(0x7aa564), ["RestingA"])
        self.same([(0x67a2de, "push 0"), (0x67a2e9, "call 0x4ab41f"), (0x4ab451, "mov byte ptr [ecx + 0x1c], dl"),
                   (0x67a2f2, "je 0x67a2fc"), (0x67a2fc, "mov dword ptr [ebp - 0x14], 0x7aa564")])
        # Filmstrip::Update then aligns the centres of the new frame and the last draw rectangle.
        self.same([(0x4ab610, "mov dl, byte ptr [ecx + 0x1c]"), (0x4ab615, "je 0x4ab63e"),
                   (0x4ab66d, "add eax, dword ptr [ecx + 4]"), (0x4ab673, "sar eax, 1"),
                   (0x4ab68a, "add eax, dword ptr [ecx]"), (0x4ab68f, "sar eax, 1"),
                   (0x4ab6d0, "add eax, dword ptr [ecx + 4]"), (0x4ab6d6, "sar eax, 1"),
                   (0x4ab6e7, "add eax, dword ptr [ecx]"), (0x4ab6ec, "sar eax, 1")])

    def test_the_red_chest_and_hippo_pass_their_lid_and_slot_parameters(self):
        red = PeFile(self.game / CHEST_FOLDER / "Chest.chest")
        hippo = PeFile(self.game / CHEST_FOLDER / "Hippo.chest")
        self.same([(0x113f, "xor ecx, ecx"), (0x118a, "push ecx"), (0x118b, "push 0x3c"), (0x118d, "push 0x46"),
                   (0x118f, "push 0x1000712c"), (0x1194, "push 0x1000711c"), (0x1199, "push 0x1000713c")], red)
        self.same([(0x118a, "push 1"), (0x118c, "push 0x78"), (0x118e, "push 0xaa"), (0x1193, "push 0x10007140"),
                   (0x1198, "push 0x1000711c"), (0x119d, "push 0x10007164")], hippo)

    def test_the_hippo_ear_layers_use_the_exact_comment_not_the_ear_wiggle_group(self):
        hippo = PeFile(self.game / CHEST_FOLDER / "Hippo.chest")
        self.assertEqual(self.names(0x7ade38, 0x7ade4c), ["GrabEar", "RestingEar"])
        self.same([(0x684846, "push 0x7ade38"), (0x684854, "call 0x4ab073"), (0x684899, "push 0x7ade4c"),
                   (0x6848a7, "call 0x4ab073"), (0x4ab0eb, "call dword ptr [0x6c846c]"),
                   (0x4ab0f6, "jne 0x4ab115"), (0x6848f5, "call 0x4abc89")])
        self.same([(0x123f, "mov edi, dword ptr [0x10002264]"), (0x1249, "push 0x10007558"),
                   (0x127a, "push 0x10007550"), (0x127f, "call edi"), (0x1292, "push 0x10007544"),
                   (0x12a4, "push 0x10007538"), (0x12a9, "call edi"), (0x12e2, "call dword ptr [0x1000248c]")], hippo)

    def test_chest_has_separate_pickup_and_drop_sounds_and_hippo_shares_noises(self):
        hippo = PeFile(self.game / CHEST_FOLDER / "Hippo.chest")
        red = PeFile(self.game / CHEST_FOLDER / "Chest.chest")
        self.same([(0x129b, "and eax, 0x80000001"), (0x12a7, "add eax, 0xb"), (0x12d0, "and eax, 0x80000003"),
                   (0x12dc, "add eax, 4"), (0x1306, "mov ecx, 3"), (0x130f, "add edx, 8"),
                   (0x1336, "and eax, 0x80000003")], red)
        self.same([(0x136c, "mov ecx, 9"), (0x1375, "add edx, 0x11"), (0x139d, "mov ecx, 6"),
                   (0x13cb, "mov ecx, 5"), (0x13d4, "add edx, 6"), (0x13fc, "mov ecx, 6"),
                   (0x1405, "add edx, 0xb")], hippo)

    def test_initial_centre_and_the_two_lid_buttons(self):
        self.assertEqual(self.names(0x7ad2a0, 0x7ad2ac), ["Case Size", "Case Spot"])
        self.assertEqual(self.names(*struct.unpack("<2I", at_rva(self.exe, 0x3ad2b8, 8))), ["RestingA", "Open"])
        self.same([(0x6813b0, "push 0x7ad2a0"), (0x68143f, "mov edx, dword ptr [ecx*4 + 0x7ad2b8]"),
                   (0x6814f6, "sar eax, 1"), (0x681504, "sar eax, 1"), (0x681527, "mov eax, dword ptr [edx + 0x5cc]"),
                   (0x68152d, "sub eax, 0x258"), (0x68153b, "mov edx, dword ptr [ecx + 0x5c8]"),
                   (0x681541, "sub edx, 0x258"), (0x68154d, "add eax, dword ptr [ebp - 0x78]"),
                   (0x681556, "add ecx, dword ptr [ebp - 0x7c]"), (0x681572, "push 0x7ad2ac"),
                   (0x681675, "call dword ptr [edx + 0x3c]"), (0x6816c9, "call 0x68329f"),
                   (0x6816e6, "call dword ptr [eax + 0x10]")])
        self.same([(0x118a, "push 1"), (0x118c, "push 0x78"), (0x118e, "push 0x82"),
                   (0x11de, "mov dword ptr [esi + 0x458c], 0x14"), (0x11e8, "mov dword ptr [esi + 0x4590], 0x1e")],
                  self.frog)
        self.same([(0x68060b, "mov byte ptr [ecx + 0x4568], dl"), (0x68062a, "mov dword ptr [ecx + 0x4584], edx"),
                   (0x680639, "mov dword ptr [eax + 0x4588], ecx"), (0x6829d8, "add eax, dword ptr [ecx + 0x4588]"),
                   (0x6829fc, "add ecx, dword ptr [edx + 0x458c]"), (0x682a46, "add eax, dword ptr [ecx + 0x4584]"),
                   (0x682a6a, "add ecx, dword ptr [edx + 0x4590]"), (0x681813, "add edx, 0xa08"),
                   (0x681995, "call 0x68329f"), (0x6819ab, "add ecx, 6"), (0x6819c1, "call dword ptr [eax + 0x384]"),
                   (0x6832b9, "cmp dword ptr [edx + 0x4544], 0"), (0x6832c0, "sete al"),
                   (0x6832c6, "mov byte ptr [ecx + 0x3ddd], al"), (0x40fe4a, "mov al, byte ptr [eax + 0x3ddd]")])

    def test_closed_chest_tests_the_grip_before_the_lid_and_releases_the_cursor(self):
        # Sprite_Case::FixRects gives GetGrabRect a strip at the top of the current draw rectangle.
        self.same([(0x682b7d, "mov edx, dword ptr [ecx + 0x443c]"), (0x682b83, "add edx, 0x32"),
                   (0x682b98, "mov edx, dword ptr [ecx + 0x4444]"), (0x682b9e, "sub edx, 0x32"),
                   (0x682bb3, "mov edx, dword ptr [ecx + 0x4440]"), (0x682bb9, "add edx, 0x1e"),
                   (0x682bc2, "mov dword ptr [eax + 0x4448], edx"), (0x410987, "add eax, 0x443c")])
        # The base click handler stops the press on the full body before testing the grip.
        self.same([(0x6817ba, "call 0x64029f"), (0x681813, "add edx, 0xa08"),
                   (0x640535, "mov ecx, 0x7c8578"), (0x64053a, "call 0x611ef0"),
                   (0x6405ad, "call dword ptr [eax + 0x2fc]"),
                   (0x6405c0, "jl 0x6405f7"), (0x6405cd, "jge 0x6405f7"),
                   (0x6405db, "jl 0x6405f7"), (0x6405e9, "jge 0x6405f7"),
                   (0x640661, "call dword ptr [eax + 0x290]"), (0x64068e, "call dword ptr [eax + 0x214]"),
                   (0x64069b, "call 0x498f18"), (0x6407b1, "call dword ptr [eax + 0x290]"),
                   (0x6407b7, "push 0"), (0x6407bf, "call 0x498f18")])
        # The closet excludes the active chest. A cabinet checks the caseable flag, initially clear.
        self.same([(0x6618bc, "mov eax, dword ptr [0x7c905c]"), (0x6618ca, "je 0x6618f7"),
                   (0x65e37c, "call dword ptr [edx + 0x1c4]"), (0x63f066, "mov byte ptr [ecx + 0x3dcd], 0")])

    def test_toy_grips_and_releases_follow_the_cursor_rows_and_hotspots(self):
        # The grip starts at neutral. Release appends the return to neutral. Push skips the first
        # entry and XCursor::Update advances one frame before each Oberon::Run.
        self.same([(0x640671, "call 0x49930c"), (0x64068e, "call dword ptr [eax + 0x214]"),
                   (0x64069b, "call 0x498f18"), (0x6407bf, "call 0x498f18"), (0x498f97, "call 0x4991e2"),
                   (0x4991f4, "call 0x4f4569"), (0x4991f9, "mov dword ptr [ebp - 4], 1"),
                   (0x499247, "imul edx, edx, 0x78"), (0x49924d, "mov ecx, dword ptr [edx + eax*4 + 0x782900]"),
                   (0x498d43, "mov dword ptr [eax + 0x140], 1"), (0x499458, "cmp ecx, dword ptr [eax + 0x140]"),
                   (0x4994e4, "call 0x4995e2"), (0x499715, "add eax, 0x3e8"),
                   (0x61179c, "call 0x4993ab"), (0x6117ae, "call 0x5f3287")])
        markup = support_hand(self.game)
        hands = json.loads(markup.split('id="babyz-toy-hands">')[1].split("<", 1)[0])
        for index, name, start, end in ((0, "special", 0, 5), (1, "specialRelease", 5, 0),
                                        (2, "normal", 0, 4), (3, "normalRelease", 4, 0)):
            row = struct.unpack("<30i", at_rva(self.exe, 0x382900 + index * 0x78, 120))
            order = row[:row.index(-1)]
            self.assertEqual((order[0], order[-1]), (start, end))
            self.assertEqual(hands[name], [n + 1000 for n in order[1:]])
            for number in hands[name]:
                frame = hands["frames"][str(number)]
                member, = struct.unpack_from("<H", self.exe.get("12", str(number)), 18)
                self.assertEqual((frame["x"], frame["y"]), struct.unpack_from("<HH", self.exe.get("1", str(member))))

    def test_the_chest_uses_the_default_grip_and_toys_can_choose_a_second_grip(self):
        # AlpoSprite sets type 4. GetGrabCurs reads the same field. A loose seed starts at
        # 4 and changes to 5 as it grows. Food jars and bowls inherit Sprite_Bowl's choice.
        self.same([(0x63f177, "mov dword ptr [ecx + 0x3de4], 4"), (0x40e82a, "mov eax, dword ptr [eax + 0x3de4]"),
                   (0x6a8818, "mov dword ptr [ecx + 0x3de4], 4"), (0x69d8f1, "call 0x6962b8")])
        # Block Bucket, Dropper, Drum, Spoon, Ball, Bowl, Chew, Clock, Doll, Milk,
        # Picture Frame, Rattle, live plant, seed box and treat box.
        for reg, addresses in (("edx", (0x615976, 0x6243e2, 0x69c66a)),
                               ("eax", (0x625a0e, 0x63c6ee, 0x6963ae, 0x6977de, 0x6a291b, 0x6a968a, 0x6aa00b)),
                               ("ecx", (0x691c58, 0x697478, 0x69ff78, 0x6a813f, 0x6a9263))):
            self.same([(va, f"mov dword ptr [{reg} + 0x3de4], 5") for va in addresses])
        for name, rva in (("Block Bucket", 0x11d1), ("Drum", 0x11e9), ("Intercom", 0x11e1),
                          ("Medicine Bottle", 0x11e6), ("Towel", 0x11e0)):
            self.same([(rva, "mov dword ptr [esi + 0x3de4], 5")], PeFile(self.game / f"Resource/Toyz/{name}.toy"))

    def test_all_three_chests_use_floor_physics_with_a_limited_release_speed(self):
        # Each downloaded chest routes its update through the same Host and sprite slots.
        for name in ("Chest", "Frog", "Hippo"):
            module = PeFile(self.game / CHEST_FOLDER / f"{name}.chest")
            symbols = coff_symbols(module)
            for offset, method in ((0x258c, "RunClicks@Sprite_Case"),
                                   (0x258c + 8, "RunUpdate@Sprite_Case"),
                                   (0x25c4 + 0x1c4, "GetCaseable@AlpoSprite"),
                                   (0x25c4 + 0x1fc, "GetPhysical@AlpoSprite"),
                                   (0x25c4 + 0x214, "GetGrabCurs@AlpoSprite"),
                                   (0x25c4 + 0x268, "FixRects@Sprite_Case"),
                                   (0x25c4 + 0x2fc, "GetGrabRect@AlpoSprite"),
                                   (0x25c4 + 0x374, "SetVelocity@AlpoSprite"),
                                   (0x25c4 + 0x398, "DoPhysics@AlpoSprite"),
                                   (0x25c4 + 0x39c, "DoDefaultPhysics@AlpoSprite")):
                thunk = struct.unpack("<I", at_rva(module, offset, 4))[0] - 0x10000000
                jump, imported = struct.unpack("<2sI", at_rva(module, thunk, 6))
                self.assertEqual(jump, b"\xff\x25")
                self.assertTrue(any(s["rva"] == imported - 0x10000000 and
                                    s["name"].startswith(f"__imp_?{method}@@") for s in symbols), (name, method))
        # Friction 70, an offset of 20 below the floor and no ledge landings.
        self.same([(0x68136e, "push 0x46"), (0x681370, "push 0xa"), (0x681380, "call dword ptr [edx + 0x23c]"),
                   (0x681386, "push 0x14"), (0x681388, "push 0x16"), (0x681398, "call dword ptr [edx + 0x23c]"),
                   (0x680a05, "mov byte ptr [eax + 0x3dd5], 0")])
        # RunClicks supplies velocity. RunUpdate reaches the area's default physics,
        # which limits the active chest's speed before choosing the flight or roll.
        self.same([(0x640873, "call dword ptr [eax + 0x374]"), (0x6819fa, "call 0x641094"),
                   (0x641157, "call dword ptr [eax + 0x1fc]"), (0x6411ce, "call dword ptr [eax + 0x398]"),
                   (0x644102, "call dword ptr [edx + 0xb8]"), (0x414da1, "call dword ptr [edx + 0x39c]"),
                   (0x645625, "mov edx, dword ptr [0x7c905c]"), (0x64564b, "fcomp qword ptr [0x6d2b58]"),
                   (0x64565e, "mov dword ptr [edx + 0x4460], 0"),
                   (0x645668, "mov dword ptr [edx + 0x4464], 0x402e0000")])
        self.assertEqual(at_rva(self.exe, 0x2d2b58, 8), struct.pack("<d", 15))

    def test_the_toy_centre_and_its_caseable_flag_decide_a_drop(self):
        self.same([(0x681e3d, "call dword ptr [edx + 0x40]"), (0x42c703, "sar eax, 1"), (0x42c716, "sar eax, 1"),
                   (0x681e4b, "call dword ptr [edx + 0x38]"), (0x681e5b, "jl 0x681e8f"), (0x681e68, "jge 0x681e8f"),
                   (0x681e76, "jl 0x681e8f"), (0x681e84, "jge 0x681e8f"), (0x681efc, "call dword ptr [edx + 0x1c4]"),
                   (0x40e5aa, "mov al, byte ptr [eax + 0x3dcd]"), (0x681f17, "call dword ptr [edx + 0x264]"),
                   (0x681f2f, "mov cl, byte ptr [eax + 0x4568]"), (0x681f37, "jne 0x681f49"),
                   (0x681f3c, "cmp dword ptr [edx + 0x4544], 1"), (0x681f4c, "call 0x682cff")])
        # The Cracker Box and Cookie Jar use Sprite_TBox's caseable flag.
        self.same([(0x6a9fed, "mov byte ptr [eax + 0x3dcd], 1")])
        # Sprite_Milk sets the same flag on the bottle.
        self.same([(0x69ff50, "mov byte ptr [eax + 0x3dcd], 1")])
        # Sprouting enables both GetBaskable (crib and high chair) and GetCaseable (chest).
        # Picking a bloom calls SetDead, which clears the live flag but leaves both flags set.
        for slot, address in ((0x1c0, 0x40e580), (0x1c4, 0x40e5a0), (0x3f4, 0x6a91f5), (0x3f8, 0x6a9285)):
            self.assertEqual(at_rva(self.exe, 0x6eec44 + slot - 0x400000, 4), struct.pack("<I", address))
        self.same([(0x6a966c, "mov byte ptr [eax + 0x3dcd], 1"), (0x6a880e, "mov byte ptr [eax + 0x3dcd], 0"),
                   (0x6a921d, "mov byte ptr [eax + 0x3dcc], 1"),
                   (0x6a9227, "mov byte ptr [ecx + 0x3dcd], 1"), (0x6a8ef9, "call dword ptr [eax + 0x3f8]"),
                   (0x6a928f, "mov byte ptr [eax + 0x3de0], 0"), (0x6a9299, "mov byte ptr [ecx + 0x3ddb], 1"),
                   (0x6a92a3, "mov byte ptr [edx + 0x452d], 0"), (0x6a92ad, "ret")])
        self.same([(0x691c30, "mov byte ptr [eax + 0x3dcd], 1"), (0x69c642, "mov byte ptr [ecx + 0x3dcd], 1"),
                   (0x6a2911, "mov byte ptr [edx + 0x3dcd], 1"), (0x6a80f0, "mov byte ptr [eax + 0x3dcd], 1"),
                   (0x6aa970, "mov byte ptr [edx + 0x3dcd], 1"), (0x6243b0, "mov byte ptr [eax + 0x3dcd], 0"),
                   (0x63232d, "mov byte ptr [ecx + 0x3dcd], 0")])
        self.same([(0x124c, "mov byte ptr [esi + 0x3dcd], 0")], PeFile(self.game / "Resource/Toyz/Big Teddy Bear.toy"))
        car = PeFile(self.game / "Resource/Toyz/Red Toy Car.toy")
        self.same([(0x11ff, "mov byte ptr [esi + 0x3dcd], 1")], car)

    def test_the_downloaded_toys_use_the_caseable_classes_or_set_the_flag_themselves(self):
        self.same([(0x696d20, "mov byte ptr [eax + 0x3dcd], 1"), (0x697450, "mov byte ptr [eax + 0x3dcd], 1"),
                   (0x6977c0, "mov byte ptr [eax + 0x3dcd], 1"), (0x6a4335, "mov byte ptr [edx + 0x3dcd], 1"),
                   (0x6a5826, "mov byte ptr [edx + 0x3dcd], 1")])
        for name, start, flag in (("Bubble Machine", 0x114c, 0x11ce), ("Firetruck", 0x114c, 0x11ce),
                                  ("Train", 0x114c, 0x11ce), ("Plane", 0x114c, 0x11ce), ("Drum", 0x114d, 0x11d7)):
            self.same([(start, "mov ebx, 1"), (flag, "mov byte ptr [esi + 0x3dcd], bl")],
                      PeFile(self.game / f"Resource/Toyz/{name}.toy"))
        self.same([(0x11f5, "mov byte ptr [esi + 0x3dcd], 1")], PeFile(self.game / "Resource/Toyz/Floor Piano.toy"))
        # The bottle goes in the chest. A loose dropper has neither a slot nor a saved position.
        medicine = PeFile(self.game / "Resource/Toyz/Medicine Bottle.toy")
        self.same([(0x114c, "mov ebx, 1"), (0x11ce, "mov byte ptr [esi + 0x3dcd], bl")], medicine)
        self.assertEqual(at_rva(medicine, 0x35c4 + 0x1c4, 4), struct.pack("<I", 0x100020ca))
        self.same([(0x20ca, "jmp dword ptr [0x1000327c]")], medicine)
        self.assertTrue(any(s["rva"] == 0x327c and s["name"].startswith("__imp_?GetCaseable@AlpoSprite@@")
                            for s in coff_symbols(medicine)))
        self.same([(0x6243b0, "mov byte ptr [eax + 0x3dcd], 0"), (0x6243ce, "mov byte ptr [eax + 0x3de0], 0")])
        # Flowers.toy builds the bowl through Sprite_Bowl, which sets GetCaseable's byte.
        self.same([(0x2c5d, "call dword ptr [0x1000553c]")], PeFile(self.game / "Resource/Toyz/Flowers.toy"))
        self.same([(0x696390, "mov byte ptr [eax + 0x3dcd], 1")])
        # The cleaning toys enable the tray and chest, leaving AlpoSprite's GetTubbable clear.
        self.same([(0x63f0c1, "mov byte ptr [edx + 0x3dd3], 0")])
        for name, copy in (("Sponge", 0x16dc), ("Rag", 0x17bc), ("Towel", 0x17cc)):
            with self.subTest(toy=name):
                self.same([(0x114c, "mov ebx, 1"), (0x11c8, "mov byte ptr [esi + 0x3dcc], bl"),
                           (0x11ce, "mov byte ptr [esi + 0x3dcd], bl"), (copy, "mov al, 1"),
                           (copy + 13, "mov byte ptr [esi + 0x3dcc], al"),
                           (copy + 19, "mov byte ptr [esi + 0x3dcd], al")],
                          PeFile(self.game / f"Resource/Toyz/{name}.toy"))

    def test_jars_and_bowls_are_caseable_and_start_with_ten_portions(self):
        self.same([(0x69d8f9, "mov dword ptr [ecx + 0x4558], 0"), (0x69d95b, "mov byte ptr [ecx + 0x3dcd], 1")])
        for name in ("Banana Food Jar", "Carrot Food Jar", "Peas Food Jar", "Veggies Food Bowl",
                     "Oatmeal Food Bowl", "Bowl of Meat With Gravy"):
            with self.subTest(toy=name):
                toy = PeFile(self.game / f"Resource/Toyz/{name}.toy")
                self.same([(0x161d, "call dword ptr [0x10003250]"), (0x1530, "mov dword ptr [ecx + 0x455c], 0xa")], toy)
                symbols = {s["name"]: s["rva"] for s in coff_symbols(toy)}
                self.assertTrue(any(rva == 0x3250 and symbol.startswith("__imp_??0Sprite_Food_Container@@")
                                    for symbol, rva in symbols.items()))
                table = symbols[f"??_7{catalogue(toy)[0]['name']}@@6BXSound@@@"]
                self.assertEqual(at_rva(toy, table + 0x1c4, 4),
                                 struct.pack("<I", 0x10000000 + symbols["?GetCaseable@AlpoSprite@@UBE_NXZ"]))

    def test_bucket_and_loose_blocks_are_caseable_but_only_the_bucket_has_away_art(self):
        self.same([(0x61598d, "mov byte ptr [ecx + 0x3dcd], 1"), (0x616425, "mov byte ptr [eax + 0x3dcd], 1")])
        bucket = PeFile(self.game / "Resource/Toyz/Block Bucket.toy")
        block = PeFile(self.game / "Resource/Toyz/Block.toy")
        self.same([(0x114d, "mov ebx, 1"), (0x11e1, "mov byte ptr [esi + 0x3dcd], bl")], bucket)
        self.same([(0x11f6, "mov byte ptr [esi + 0x3dcd], 1")], block)
        for toy, table, thunk, imported in ((bucket, 0x3568, 0x1ee8, 0x32b8), (block, 0x8668, 0x6eea, 0x833c)):
            self.assertEqual(at_rva(toy, table + 0x1c4, 4), struct.pack("<I", 0x10000000 + thunk))
            self.same([(thunk, f"jmp dword ptr [{0x10000000 + imported:#x}]")], toy)
            self.assertTrue(any(s["rva"] == imported and s["name"].startswith("__imp_?GetCaseable@AlpoSprite@@")
                                for s in coff_symbols(toy)))
        # Without the secondary strip position_sprite_in_case measures the toy's own draw rectangle.
        self.same([(0x683037, "mov eax, dword ptr [edx + 0x4524]"), (0x683044, "je 0x683091"),
                   (0x683099, "call dword ptr [eax + 0x38]")])
        self.assertEqual({r.name for r in block.resources if r.kind == "FLH"},
                         {f"BLOCK_{letter}" for letter in "123456ABCDEF"})

    def test_the_cursor_selects_an_empty_slot_and_away_art_gets_a_height_offset(self):
        self.same([(0x1193, "push 0x10007134"), (0x1198, "push 0x1000711c"), (0x119d, "push 0x1000714c"),
                   (0x11a4, "call dword ptr [0x1000247c]")], self.frog)
        self.assertEqual(self.names(0x7ad5fc), ["AwayA"])
        # The original adds dy twice to dx squared, then takes the square root and truncates.
        self.same([(0x6821b8, "call dword ptr [edx + 0x408]"), (0x6821ee, "call 0x679580"),
                   (0x682f40, "call 0x682d53"), (0x682f4f, "mov ecx, dword ptr [eax + edx + 0x614]"),
                   (0x682f56, "mov edx, dword ptr [eax + edx + 0x618]"), (0x682f7a, "call 0x682dba"),
                   (0x682e90, "imul edx, dword ptr [ebp - 0x1c]"), (0x682e97, "add eax, dword ptr [ebp - 8]"),
                   (0x682e9a, "add edx, eax"), (0x682eae, "call 0x6b50fe"), (0x682eb6, "call 0x6b4fe4"),
                   (0x682ec4, "jge 0x682eda"), (0x682f9c, "call 0x682fb9"), (0x683046, "push 0x7ad5fc"),
                   (0x6830df, "cmp edx, 0x28"), (0x683104, "lea eax, [eax + edx - 0x28]"),
                   (0x68312d, "sub ecx, eax"), (0x683165, "add eax, dword ptr [ebp - 8]")])

    def test_animations_and_the_frog_foley_switch(self):
        self.assertEqual(self.names(0x7ad57c, 0x7ad594, 0x7ad5ac, 0x7ad5bc, 0x7ad5cc),
                         ["DroppedA", "RestingA", "Chomp", "Belch", "RestingA"])
        self.same([(0x681c07, "push 0"), (0x681cad, "push 0x7ad57c"), (0x681d56, "push 0x7ad594"),
                   (0x681db8, "push 1"), (0x681f53, "je 0x6820b2"), (0x681f67, "je 0x6820a8"),
                   (0x681f6d, "push 0x7ad5ac"), (0x681fcd, "push 5"), (0x681fdd, "mov byte ptr [ebp - 4], 1"),
                   (0x681fe1, "push 0x7ad5bc"), (0x68203e, "jne 0x682052"), (0x682056, "push 0x7ad5cc"),
                   (0x6820b4, "push 1"), (0x6820be, "call dword ptr [eax + 0x384]")])
        # The raw rand() result goes directly to CDQ and IDIV in all four branches.
        for call, count in ((0x12a5, 6), (0x12d6, 5), (0x1304, 5), (0x1334, 5)):
            self.same([(call, "call dword ptr [0x100024b4]"), (call + 6, "cdq"),
                       (call + 7, f"mov ecx, {count}"), (call + 12, "idiv ecx")], self.frog)
        self.same([(0x12b5, "add edx, 0xf"), (0x1312, "add edx, ecx"), (0x1344, "add edx, 0xa")], self.frog)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltChestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)

    def test_each_prepared_storage_picture_has_a_small_away_frame(self):
        from tools.babyz.house_browser import NURSERY_MODULE, indexed_bitmap
        from tools.babyz.petz_shared_toys import PETZ_TOYS_DIR
        petz_shared = (PETZ_TOYS_DIR / "Towel/sprites/TOWL_T1_AWAY.spr").is_file()
        colors = indexed_bitmap(PeFile(self.game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        pictures = chest_pictures(self.game, colors)
        self.assertEqual(pictures.count("<image "), len(CHEST_TOYS))
        for kind, width, height in (("star-ball", 28, 29), ("toy-book", 58, 70), ("clown-doll", 62, 68),
                                    ("stuffed-man", 33, 31),
                                    ("towel", 52 if petz_shared else 54, 17),
                                    ("cuckoo-clock", 36, 42 if petz_shared else 43),
                                    ("toy-car", 40, 37), ("tulip-seeds", 33, 34), ("daisy-seeds", 35, 35),
                                    ("rose-seeds", 32, 29) if petz_shared else ("rose-seeds", 37, 35),
                                    ("bubble-machine", 43, 35), ("flowers", 21, 39),
                                    ("tulip-seed", 29, 32),
                                    ("daisy-seed", 22, 31 if petz_shared else 32),
                                    ("rose-seed", 20, 27 if petz_shared else 28),
                                    ("rag", 43, 17),
                                    ("sponge", 44, 29) if petz_shared else ("sponge", 23, 31),
                                    ("spoon", 48, 21),
                                    ("medicine-bottle", 23, 47), ("block-bucket", 46, 54),
                                    ("cracker-box", 67, 41), ("cookie-jar", 56, 49),
                                    ("milk-bottle", 15, 33) if petz_shared else ("milk-bottle", 17, 42),
                                    ("banana-food-jar", 25, 25), ("carrot-food-jar", 25, 25),
                                    ("peas-food-jar", 25, 26), ("veggies-food-bowl", 41, 19),
                                    ("oatmeal-food-bowl", 41, 19), ("bowl-of-meat-with-gravy", 41, 19)):
            self.assertIn(f'id="chest-picture-{kind}"><image x="0" y="0" width="{width}" height="{height}"', pictures)
        self.assertNotIn("big-teddy-bear", pictures)
        self.assertNotIn("medicine-dropper", pictures)

    def test_all_seven_rooms_move_the_chest(self):
        self.assertEqual(len(HOUSE_BUTTONS), 7)
        for room, *_ in HOUSE_BUTTONS:
            area = PeFile(self.game / f"Resource/Area/{room}.env")
            slots = host_table(area, coff_symbols(area), catalogue(area)[0]["name"])
            self.assertEqual(slots[0xcc // 4]["routine"], "?GetMoveCase@Area@@UBE_NXZ", room)

    def test_general_options_chest_thumbnails(self):
        self.assertEqual(list(CHESTS), ["Chest", "Frog", "Hippo"])
        for name in CHESTS:
            bmp = PeFile(self.game / CHEST_FOLDER / f"{name}.chest").get("BMP", "THUMBNAIL")
            self.assertEqual(struct.unpack_from("<ii2xH", bmp, 18), (112, 96, 8 if name == "Chest" else 24))

    def test_the_red_chest_and_hippo_supply_their_own_slots_lids_and_sounds(self):
        red = PeFile(self.game / CHEST_FOLDER / "Chest.chest")
        hippo = PeFile(self.game / CHEST_FOLDER / "Hippo.chest")
        self.assertEqual(struct.unpack("<8I", at_rva(red, 0x1358, 32)),
                         (0x1000128b, 0x100012c0) + (0x10001350,) * 4 + (0x10001326, 0x100012f5))
        self.assertEqual(struct.unpack("<8I", at_rva(hippo, 0x141c, 32)),
                         (0x1000135b,) * 2 + (0x10001414,) * 3 + (0x100013eb, 0x100013ba, 0x1000138c))
        for name, module, count, length in (("Chest", red, 4, 15), ("Hippo", hippo, 9, 48)):
            spec = CHESTS[name]
            xy = struct.unpack(f"<{2 * count + 1}i", at_rva(module, 0x711c, 8 * count + 4))
            self.assertEqual(xy[-1], count)
            self.assertEqual(tuple(zip(xy[:count], xy[count:-1])), spec.slots)
            frames = frames_of(module, spec.strip)
            self.assertEqual(len(frames), length)
            self.assertTrue({"GrabbedA", "DroppedA", "Open", "OpenFront", "RestingA"} <= {f["name"] for f in frames})
            bank = sound_bank(module, module, "1033", spec.sound_list, spec.sounds)
            self.assertEqual(len(bank.pop("clips")), 13 if name == "Chest" else 26)
            self.assertEqual(bank, {action: list(slots) for action, slots in spec.sounds.items()})

    def test_hippo_ear_frames_and_module_names(self):
        hippo = PeFile(self.game / CHEST_FOLDER / "Hippo.chest")
        # The two longer names come earlier, but Filmstrip::GetCommentIndex compares the complete
        # string with _stricmp. Both the module and the game's built-in Hippo draw a single still image.
        ears = frames_of(hippo, CHESTS["Hippo"].strip)
        self.assertEqual([(i, f["name"]) for i, f in enumerate(ears) if "Ear" in f["name"]],
                         [(16, "GrabEarWiggle"), (25, "GrabEar"), (26, "RestingEarWiggle"), (42, "RestingEar")])
        methods = {s["rva"]: s["name"].split("@")[0] for s in coff_symbols(hippo)}
        self.assertEqual(methods[0x2264], "__imp_?GetCommentIndex")
        self.assertEqual(methods[0x248c], "__imp_?DrawFilmstripImage")
        self.assertEqual([at_rva(hippo, rva, 16).split(b"\0")[0] for rva in (0x7558, 0x7550, 0x7544, 0x7538)],
                         [b"GrabbedA", b"GrabEar", b"RestingA", b"RestingEar"])

    def test_the_car_uses_the_first_away_frame(self):
        car = PeFile(self.game / "Resource/Toyz/Red Toy Car.toy")
        # The car keeps ToySprite's AwayA. The chest uses its first frame, regardless of the driving heading.
        frames = frames_of(car, "AUTO_R1_AWAY")
        self.assertEqual((frames[0]["name"], bounds(frames[0])), ("AwayA", (108, 72, 148, 109)))
        self.assertEqual(len(filmstrip_group(frames, 0)), 5)

    def test_toys_import_constructors_of_caseable_classes(self):
        classes = {
            "Ball": ("Beach Ball", "Rubber Duo Ball", "Rubber Star Ball"),
            "Bowl": ("Flowers",),
            "Brus": ("Blue Brush",),
            "Cloc": ("Cuckoo Clock",),
            "Chew": ("Catz Plush", "Dogz Plush", "Rubber Ducky", "Stuffed Man"),
            "Doll": ("Teddy Bear", "Panda Bear", "Clown Doll", "Pink Rag Doll", "Brown Rag Doll"),
            "Milk": ("Milk Bottle",),
            "Pict": ("Blue Picture Frame", "Red Picture Frame", "Yellow Picture Frame"),
            "Picture_Book_Base": ("Alphabet Book", "Color Book", "Number Book", "Shape Book", "Toy Book"),
            "Pill": ("Blue Pillow", "White Pillow"),
            "Rattle": ("Rattle",),
            "SBox": ("Tulip Seeds", "Daisy Seeds", "Rose Seeds"),
            "Spoon": ("Spoon",),
            "TBox": ("Cracker Box", "Cookie Jar"),
            "WCan": ("Watering Can",),
        }
        for base, names in classes.items():
            for name in names:
                symbols = coff_symbols(PeFile(self.game / f"Resource/Toyz/{name}.toy"))
                self.assertTrue(any(s["name"].startswith(f"__imp_??0Sprite_{base}@@") for s in symbols), name)

    def test_frog_slots_animations_and_foley_switch(self):
        frog = PeFile(self.game / CHEST_FOLDER / "Frog.chest")
        x, y = (struct.unpack("<6i", at_rva(frog, rva, 24)) for rva in (0x711c, 0x7134))
        self.assertEqual(struct.unpack("<i", at_rva(frog, 0x714c, 4))[0], len(SLOTS))
        self.assertEqual(tuple(zip(x, y)), SLOTS)
        frames = frames_of(frog, CHESTS["Frog"].strip)
        self.assertEqual([(f["name"], len(filmstrip_group(frames, i))) for i, f in enumerate(frames) if f["name"]],
                         [("DroppedA", 12), ("Belch", 15), ("Chomp", 14), ("OpenFront", 1), ("Open", 1), ("RestingA", 1)])
        self.assertEqual([bounds(f) for f in frames[-3:]],
                         [(207, 354, 380, 477), (207, 245, 380, 477), (207, 297, 380, 477)])
        self.assertEqual(struct.unpack("<8I", at_rva(frog, 0x135c, 32)),
                         (0x1000129b,) * 2 + (0x10001353,) * 3 + (0x1000132a, 0x100012fa, 0x100012cc))
        self.assertIn("__imp__rand", [s["name"] for s in coff_symbols(frog) if s["rva"] == 0x24b4])
        bank = sound_bank(frog, frog, "1033", "SOUNDS_FROG", CHESTS["Frog"].sounds)
        self.assertEqual(len(bank.pop("clips")), 21)
        self.assertEqual(bank, {"open": list(range(5)), "close": list(range(5, 10)),
                                "chomp": list(range(10, 15)), "noise": list(range(15, 21))})
