"""Compare page turns and the five filmstrips with a local installation."""

import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from tools.babyz.chest import CHEST_FOLDER, CHESTS
from tools.babyz.closet import CLOSETS
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_browser import filmstrip_group
from tools.babyz.nursery_preview import BOOK_LESSONS, BOOK_SPREADS, PICTURE_BOOKS, named_frame, toy_filmstrip


GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the picture books.")
class InstalledPictureBookTests(unittest.TestCase):
    def test_the_words_and_reactions_of_all_five_spreads_in_each_module(self):
        import capstone
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        decoder.detail = True
        base = 0x10000000

        def read(address, size):
            offset = module.rva_offset(address - base, size)
            return module.data[offset:offset + size]

        def spreads(jump):
            # Both switches index five code addresses by page minus one. Each case stores one or two
            # immediate concept numbers in the result vector or one in the reaction's first field.
            self.assertEqual(read(jump, 3).hex(), "ff2485")
            table, = struct.unpack("<I", read(jump + 3, 4))
            starts = struct.unpack("<5I", read(table, 20))
            for start, end in zip(starts, (*starts[1:], table)):
                yield [op.operands[1].imm for op in decoder.disasm(read(start, end - start), start)
                       if op.mnemonic == "mov" and op.operands[0].type == capstone.CS_OP_MEM
                       and op.operands[1].type == capstone.CS_OP_IMM]

        for book in PICTURE_BOOKS:
            with self.subTest(book=book):
                module = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{book}.toy")
                # GetCurrentPageConcepts and GetCurrentPagePictureBookReaction on the toy's own table.
                concepts, reaction = struct.unpack("<II", read(base + 0x2538 + 0x3f4, 8))
                lessons = BOOK_LESSONS[book]
                self.assertEqual(read(concepts, 14).hex(), "8b892845000056578d41ff83f804")
                self.assertEqual(list(spreads(concepts + 0x14)), [row["concepts"] for row in lessons])
                if book == "Number Book":
                    # Instead of setting the first field, store the current page (1 to 5) at +0x1c.
                    self.assertEqual(read(reaction, 25).hex(), "8b812845000085c07e0c83f8057f078b4c240489411cc20400")
                    self.assertEqual([row["count"] for row in lessons], [1, 2, 3, 4, 5])
                else:
                    self.assertEqual(read(reaction, 12).hex(), "8b89284500008d41ff83f804")
                    self.assertEqual(list(spreads(reaction + 0xe)), [[row["reaction"]] for row in lessons])

    def test_the_number_book_counts_with_the_look_sound_and_clap_scripts(self):
        from server.petz.scp import ScpFile, command_table
        from tools.babyz.entry_animation import metascripts, vocal_actions

        game = Path(GAME_DIR)
        library = PeFile(game / "Resource/BabyzRez.dll")
        specs = command_table((game / "Babyz.exe").read_bytes())
        master = ScpFile(library.get("SCP", "BABY"), specs)
        count = metascripts([("BABY", master)], (478, 380, 12, 13))
        self.assertEqual(count["478"], [[["startBlockChance1", 50], ["playAction2", 380, 1], ["endBlock0"],
                                         ["startBlockChance1", 50], ["playAction2", 12, 1], ["endBlock0"],
                                         ["startBlockElse0"], ["playAction2", 13, 1], ["endBlock0"],
                                         ["startBlockChance1", 20], ["playLayeredAction3", 379, 1, 0],
                                         ["endBlock0"], ["playAction2", 504, 1]]])
        for name, variants in (("CU", 17), ("SH", 10), ("CR", 17)):
            sources = [("BABY", master), (name, ScpFile(library.get("SCP", name), specs))]
            self.assertEqual(len(vocal_actions(sources, (379,))["379"]), variants)

    def test_picture_book_handlers_and_the_five_filmstrips(self):
        game = Path(GAME_DIR)
        exe = PeFile(game / "Babyz.exe")

        def read(address, size):
            offset = exe.rva_offset(address - 0x400000, size)
            return exe.data[offset:offset + size]

        # Host saves each 736-byte AlpoInfo through slot +0x1b0 after CopyAlpoInfo, then loads it through +0x1ac
        # after FillAlpoInfo. All five book tables bind those slots to the base class's page reader and writer.
        for table in (0x6d771c, 0x6d7ba4, 0x6d802c, 0x6d84b4, 0x6d893c):
            self.assertEqual(struct.unpack("<II", read(table + 0x1ac, 8)), (0x6a4439, 0x6a44b5))
            # GetHoldPoint, SetHoldPoint, the book's drop, RunUpdateGrabbed, GetHoldMagic and ClipToPlaypen.
            self.assertEqual(struct.unpack("<II", read(table + 0x48, 8)), (0x642140, 0x642436))
            self.assertEqual(struct.unpack("<II", read(table + 0x254, 8)), (0x6a475d, 0x64129d))
            self.assertEqual(struct.unpack("<II", read(table + 0x2e8, 8)), (0x598b90, 0x64268f))
        # The grip is (300,300). RunClicks asks GetDropTest before calling the book's RunClicksDropped.
        self.assertEqual(read(0x598b99, 14).hex(), "c745f82c010000c745fc2c010000")
        self.assertEqual(read(0x642664, 6).hex(), "ff90ec020000")
        self.assertEqual(read(0x640a78, 6).hex(), "ff9260020000")
        self.assertEqual(read(0x640c83, 6).hex(), "ff9054020000")
        self.assertEqual(read(0x5e5990, 5).hex(), "e863d2ffff")
        self.assertEqual(read(0x5e5a87, 6).hex(), "ff92b0010000")
        self.assertEqual(read(0x5e4f0f, 6).hex(), "69c9e0020000")
        self.assertEqual(read(0x5e52be, 5).hex(), "e857daffff")
        self.assertEqual(read(0x5e5306, 18).hex(), "8b45cc508b4dc88b118b4dc8ff92ac010000")
        # Sprite_Picture_Book_Base's page count and start, caseable flag, concept, registry page, type, flavor,
        # size, friction and elasticity.
        for address, code in (
                (0x6a42b9, "c7812c45000005000000"), (0x6a4353, "c7822845000001000000"),
                (0x6a4335, "c682cd3d000001"), (0x6a43c5, "c781083e000067000000"),
                (0x649e2a, "8b8028450000"),  # GetCurrentPageNumber
                (0x6a4448, "8b91c0020000899028450000"), (0x6a44c2, "8b91284500008990c0020000"),
                (0x6a44eb, "6a276a02"), (0x6a450f, "6a086a07"), (0x6a4521, "6a646a08"),
                (0x6a4562, "b905000000f7f983c23c526a0a"), (0x6a45f6, "b90b000000f7f983c232526a1a"),
                # The two groups of a lift, the rest table on release and event 17.
                (0x6a4688, "c745f8a44a7b00"), (0x6a46d3, "c745f0b04a7b00"),
                (0x6a4779, "8b822845000083e8016bc00f0568487b00"), (0x6a47cf, "6a11e89004f5ff"),
                # FixRects splits the width into thirds for the grip and the two page turns.
                (0x6a48eb, "b903000000f7f98b55f003d08b45cc89903c440000"),
                (0x6a4907, "b903000000f7f98b55f82bd08b45cc899044440000"),
                (0x6a4952, "b903000000f7f98b55f003d08b45cc899038450000"),
                (0x6a499d, "b903000000f7f98b55f82bd08b45cc899040450000"),
                # Back and forward, their bounds, foley 5 and event 13. RunClicks tests the queue before both.
                (0x6a4a61, "83b828450000010f8e"), (0x6a4a7a, "68bc4a7b00"),
                (0x6a4aa9, "8b912845000083ea018b45f0899028450000"),
                (0x6a4b09, "6aff6a05"), (0x6a4b28, "6a0de83701f5ff"),
                (0x6a4b58, "3b912c4500000f8dd0000000"), (0x6a4b70, "68c84a7b00"),
                (0x6a4b9f, "8b882845000083c1018b55f0898a28450000"),
                (0x6a4bff, "6aff6a05"), (0x6a4c1d, "6a0de84200f5ff"),
                (0x6a4d2a, "3b91980000000f9ec025ff00000085c0"), (0x6a4dbc, "e894fcffff"), (0x6a4e41, "e8fdfcffff"),
                # Draw calls draw_current_page_images for a rest. The pictures start at (12, 30) and (125, 17).
                (0x6a5252, "e808fcffff"), (0x6a4ee1, "83c20c"), (0x6a4ef0, "83c01e"),
                (0x6a4f8c, "83c27d"), (0x6a4f9b, "83c011")):
            self.assertEqual(read(address, len(code) // 2).hex(), code, hex(address))
        self.assertEqual(read(0x7b4868, 75), b"".join(group.encode().ljust(15, b"\0") for group in BOOK_SPREADS))
        for address, group in ((0x7b4aa4, "PreGrabbed"), (0x7b4ab0, "GrabbedA"), (0x7b4abc, "BackPage"),
                               (0x7b4ac8, "ForePage"), (0x7b4ad4, "p%dl"), (0x7b4adc, "p%dr")):
            self.assertEqual(read(address, len(group) + 1), group.encode() + b"\0")
        foley = (0x634a18, 0x635378, 0x635bb8, 0x6363a8, 0x636c48)
        for (book, name), address in zip(PICTURE_BOOKS.items(), foley, strict=True):
            with self.subTest(book=book):
                self.assertEqual(read(address + 0xf, 18).hex(), "837dd0007c6d837dd0017e08837dd0057430")
                self.assertEqual(read(address + 0x35, 8).hex(), "b909000000f7f952")
                self.assertEqual(read(address + 0x63, 11).hex(), "b907000000f7f983c20952")
                frames = toy_filmstrip(game, book, name)
                groups = ("DroppedA", "PreGrabbed", "GrabbedA", "ForePage", "BackPage")
                count = 29 if book == "Color Book" else 30
                self.assertEqual([len(filmstrip_group(frames, named_frame(frames, name, g))) for g in groups],
                                 [count, count, 9, 10, 11])
                self.assertEqual({tuple(frames[named_frame(frames, name, g)][key] for key in ("width", "height"))
                                  for g in BOOK_SPREADS}, {(247, 133)})
                if book == "Alphabet Book":
                    held = filmstrip_group(frames, named_frame(frames, name, "GrabbedA"))[-1]
                    self.assertEqual(bounds(held), (276, 298, 413, 442))
                    self.assertEqual(bounds(frames[named_frame(frames, name, "FrontRest")]), (185, 337, 432, 470))
        # The red chest fits to the left of the Nursery shelf with five pixels to spare.
        strip = CHESTS["Chest"].strip
        chest = frames_of(PeFile(game / CHEST_FOLDER / "Chest.chest"), strip)
        self.assertEqual(bounds(chest[named_frame(chest, strip, "Open")]), (222, 272, 370, 442))
        strip = CLOSETS["nursery-bookshelf"].filmstrip
        shelf = frames_of(PeFile(game / "Resource/Area/Nursery.env"), strip)
        self.assertEqual(bounds(shelf[named_frame(shelf, strip, "EntireArea")]), (153, 276, 513, 379))
