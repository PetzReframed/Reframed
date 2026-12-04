"""Original evidence for the Playpen (docs petz/world/playpen.md): Petz 4's Area_Playpen, its Go To row and its
General Options wallpaper chooser, and the Petz 5 code the port uses for it (Area::LoadBackground 4ae1b0, the +fc
slot of the exe's Area tables, the wallpaper check of General Options' OK).

Set PETZ4_GAME_DIR to the unpacked Petz 4 installation and PETZ_GAME_DIR to the Petz 5 one. Nothing is run or changed."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

PETZ4 = "6f492e37b4fb76aff970b80e2fd7ac1e2de01caedd5551ddc505e80ff714bdae"
PETZ5 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"


def program(variable, name, digest):
    data = (Path(os.environ[variable]) / name).read_bytes()
    if sha256(data).hexdigest() != digest:
        raise AssertionError(f"{name} is not the verified original")
    return data


def at(data, address, size):
    # .text, .rdata and .data lie at their virtual addresses in both programs (file offset = address - image base).
    return data[address - 0x400000:address - 0x400000 + size]


def text(data, address):
    return at(data, address, 64).split(b"\0")[0]


@unittest.skipUnless(os.environ.get("PETZ4_GAME_DIR"), "Set PETZ4_GAME_DIR to the Petz 4 installation")
class Petz4PlaypenTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = program("PETZ4_GAME_DIR", "Petz 4.exe", PETZ4)

    def test_area_playpen_vtable_and_overrides(self):
        # Area_Playpen 5999b8: the slots the port's Playpen keeps in Petz 5's layout (native-playpen-area.js).
        slots = {slot: struct.unpack_from("<I", at(self.data, 0x5999B8 + slot, 4))[0] for slot in range(0, 0x118, 4)}
        self.assertEqual({hex(s): hex(slots[s]) for s in (0x40, 0x44, 0xA0, 0xAC, 0xC4, 0xEC, 0xF0, 0x100, 0x104)},
                         {"0x40": "0x48e4e0", "0x44": "0x4a89a0", "0xa0": "0x48e4e0", "0xac": "0x4accf0", "0xc4": "0x4ac8a0",
                          "0xec": "0x4acac0", "0xf0": "0x4acb30", "0x100": "0x4ac920", "0x104": "0x4aca00"})
        self.assertEqual(at(self.data, 0x48E4E0, 3), bytes.fromhex("b001c3"))  # UsesBackground, GetHasClimbableWalls: true
        # DoPhysics: the sprite's own +2c8 (2D physics).
        self.assertEqual(at(self.data, 0x4ACCF0, 15), bytes.fromhex("8b4c2404" "8b01" "ff90c8020000" "c20400"))
        # GetMaxWindowSize: each side at most the work area (Shell +29c..+2a8).
        body = at(self.data, 0x4ACAC0, 0x61)
        for read in ("8b81a4020000", "8b919c020000", "8b81a8020000", "8b91a0020000"):
            self.assertIn(bytes.fromhex(read), body)
        self.assertTrue(body.endswith(bytes.fromhex("c20800")))
        # AdjustMaximizedOrigin: the work area's corner.
        self.assertEqual(at(self.data, 0x4ACB30, 0x25), bytes.fromhex(
            "a198716300" "8b542404" "8b889c020000" "890a" "a198716300" "8b542408" "8b88a0020000" "890a" "c21000"))
        # RealInitArea names it "Playpen"; its +b8 answers string 7860 (the text the port leaves out).
        self.assertEqual(text(self.data, 0x60DB68), b"Playpen")
        self.assertIn(bytes.fromhex("68b41e0000"), at(self.data, 0x4ACD00, 0x18))

    def test_go_to_row_and_wallpapers(self):
        # Menu 122: Playpen (11018) directly above Desktop (11019).
        row = lambda ident, name: struct.pack("<HH", 0, ident) + (name + "\0").encode("utf-16-le")
        self.assertIn(row(0x2B0A, "Playpen") + row(0x2B0B, "Desktop"), self.data)
        # LoadBackground takes the stored name whole; General Options lists every bitmap of the folder.
        self.assertEqual(text(self.data, 0x61A058), rb"\Resource\Wallpaper\%s")
        self.assertEqual(text(self.data, 0x60E3C0), rb"%s\Resource\Wallpaper\*.bmp")
        # The preview: bitmap 508 for the last row, the picture at its own size (PaintDIBToDlgItemHANDLE ..., 0x405, 1, 0).
        self.assertEqual(at(self.data, 0x40C193, 7), bytes.fromhex("6a0168fc010000"))
        self.assertEqual(at(self.data, 0x40C1D5, 9), bytes.fromhex("6a006a016805040000"))
        # WM_INITDIALOG: SetScrollInfo(SIF_RANGE | SIF_POS) with nMin 0 on scroll bar 0x3fc.
        setup = at(self.data, 0x40CD10, 0x50)
        for part in ("68fc030000", "c744242c1c000000", "c744243005000000", "c744243400000000"):
            self.assertIn(bytes.fromhex(part), setup)
        # WM_HSCROLL: the scroll helper 40bea0(..., min 0, max count - 1, page 4, &row 627c1c). Its page cases fall through
        # to the line cases, as Petz 5's 409fd0 does, so a page moves five rows.
        self.assertEqual(at(self.data, 0x40CD99, 19), bytes.fromhex("681c7c6200" "48" "6a04" "50" "6a00" "515256" "e8f4f0ffff"))
        cases = struct.unpack_from("<6I", at(self.data, 0x40BF2C, 24))
        self.assertEqual([hex(c) for c in cases], ["0x40bee2", "0x40bec9", "0x40bed8", "0x40bebf", "0x40bef6", "0x40bef1"])
        # Page right adds the page and runs on into line right; page left subtracts it and runs on into line left.
        self.assertEqual(at(self.data, 0x40BEBF, 17), bytes.fromhex("8b4c2434" "8b10" "03d1" "8910" "8b08" "8b542430" "41"))
        self.assertEqual(at(self.data, 0x40BED8, 17), bytes.fromhex("8b542434" "8b08" "2bca" "8908" "8b08" "8b54242c" "49"))


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR to the Petz 5 installation")
class Petz5PlaypenTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = program("PETZ_GAME_DIR", "Petz 5.exe", PETZ5)

    def test_load_background_and_uses_background(self):
        # Area::LoadBackground 4ae1b0: +fc, then "\Resource\Wallpaper\%s.bmp" of Shell +3f4, LoadBMP 4361b0(path, 0, 1, 1)
        # and LoadTilePort 48df40 on the stage 668e30.
        self.assertEqual(text(self.data, 0x6475F0), rb"\Resource\Wallpaper\%s.bmp")
        body = at(self.data, 0x4AE1B0, 0xA3)
        for part in ("ff90fc000000", "68f0756400", "6a016a016a0052e8", "8b0d308e6600"):
            self.assertIn(bytes.fromhex(part), body)
        self.assertEqual(0x4AE238 + struct.unpack_from("<i", self.data, 0x4AE234 - 0x400000)[0], 0x4361B0)
        self.assertEqual(0x4AE251 + struct.unpack_from("<i", self.data, 0x4AE24D - 0x400000)[0], 0x48DF40)
        # The catch 4ae253: the error cleared, bitmap 508, then string 0x1b5a ("Logo") into +3f4 (0x104 bytes).
        catch = at(self.data, 0x4AE253, 0x40)
        for part in ("a1c0966600", "a3c4966600", "68fc010000", "6804010000"):
            self.assertIn(bytes.fromhex(part), catch)
        # +fc answers false (4b2670: xor al, al; ret) in the exe's Area, Crib, DownloadArea, Screen Saver, Fullscreen and
        # Desktop tables: only the port's Playpen uses a background.
        for table in (0x5B590C, 0x5B7C54, 0x5B5A7C, 0x5B5D84, 0x5B5EC0, 0x5B7B10):
            with self.subTest(table=hex(table)):
                self.assertEqual(struct.unpack_from("<I", at(self.data, table + 0xFC, 4))[0], 0x4B2670)
        self.assertEqual(at(self.data, 0x4B2670, 3), bytes.fromhex("32c0c3"))

    def test_general_options_wallpaper_check(self):
        # OK (40b9d0..40bab3): a changed row other than the last must be a one-plane 8-bit bitmap, or message 0x1b.
        self.assertEqual(at(self.data, 0x40BA41, 6), bytes.fromhex("66837c242608"))
        self.assertEqual(at(self.data, 0x40BA49, 6), bytes.fromhex("66837c242401"))
        self.assertEqual(at(self.data, 0x40BA6A, 2), bytes.fromhex("6a1b"))


if __name__ == "__main__":
    unittest.main()
