"""Read-only original Petz Profile evidence: DoPetProfileDialog 415650, its dialog 183
procedure 4140d0, MatchStatus 413f70, the Case name refresh 4e5050, the PetzInfo age
and breed helpers, dialog templates 183/167 and the Petz Info strings."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class PetzProfileEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        path = Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"
        cls.pe = PeFile(path)
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        cls.res = pefile.PE(str(path))

    def read(self, a, n):
        o = self.pe.rva_offset(a - 0x400000, n)
        return self.pe.data[o:o + n]

    def resource(self, kind, ident):
        for entry in self.res.DIRECTORY_ENTRY_RESOURCE.entries:
            if entry.id != kind:
                continue
            for item in entry.directory.entries:
                if item.id == ident:
                    leaf = item.directory.entries[0].data.struct
                    return self.res.get_data(leaf.OffsetToData, leaf.Size)
        raise KeyError(ident)

    def string(self, ident):
        data, p = self.resource(6, ident // 16 + 1), 0
        for i in range(16):
            n = struct.unpack_from("<H", data, p)[0]
            p += 2
            if i == ident % 16:
                return data[p:p + 2 * n].decode("utf-16le")
            p += 2 * n

    def call(self, at, target):
        self.assertEqual(self.read(at, 5), b"\xe8" + struct.pack("<i", target - at - 5))

    def test_bodies(self):
        for a, n, digest in [
            (0x415650, 345, "81d527053c0a4032a9b9ecccb5158a46574c8e7f6a73bafcbd18fe605d067425"),
            (0x4140d0, 0x1523, "cf17e2f7cdc1af2559f8cd3a7b7595bf823acf6a9f256707241175b014540e81"),
            (0x413f70, 342, "9ea06b02acfb216da8eedb693bd8b8d849482c0409fd8a8dc6b503b0a3f8a353"),
            (0x4e5050, 157, "60ad8b2ecddc086e42287f960424d611a91ae0d118aebe4ce4010aefbef66466"),
            (0x4db140, 93, "7660b9b84ecd6fd2adde357a02e1594b6c05005d12f8b60c6e47e1243f1e08e6"),
            (0x4db1a0, 35, "861e308831c20017183858a4367ccd25e829c274f4c1ff1006f2223318223bf3"),
            (0x4db1e0, 36, "c32655aa81cbf3d22f5e76205ce15b049b507c79af811659491e4bed177b140f"),
            (0x4db280, 36, "d57e1266279bcb54b78058b5c597d2d075e01588ae4f4414fb0be4890003717c"),
            (0x4db340, 28, "50b0c7feef24db718194c14db16a7b6eafd6f9ee0b62273c437687e1246e017b"),
            (0x4da2c0, 17, "792c4e979506636f01ddc089aebe7ea8a748c8fdb102a752aeee9ab3b802532a"),
            (0x4d7170, 80, "f7a540eaff733dafc14c4170c7623155da4e1caf342e0b1b470b33ac41671645"),
        ]:
            self.assertEqual(sha256(self.read(a, n)).hexdigest(), digest, hex(a))

    def test_procedure_landmarks(self):
        # 0x8670-byte frame; age index 2 before the age tests; IsAdopted is vtable 5b9d90 +c.
        self.assertEqual(self.read(0x4140de, 5), bytes.fromhex("b870860000"))
        self.assertEqual(self.read(0x4140fa, 8), bytes.fromhex("c744241402000000"))
        self.assertEqual(struct.unpack("<I", self.read(0x5b9d90 + 12, 4))[0], 0x4da2c0)
        # Pick A Pet's 4131a0 subclass is installed then restored at once.
        self.assertEqual(self.read(0x41434e, 5), bytes.fromhex("68a0314100"))
        self.assertEqual(self.read(0x414366, 3), bytes.fromhex("506afc"))
        # Title 1b59, words "%s %s %s %s", date "%B %#d, %#Y", Petz Info 1bdd, overflow 1be9.
        self.assertEqual(self.read(0x414434, 5), bytes.fromhex("68591b0000"))
        self.assertEqual(self.read(0x4145b0, 5), bytes.fromhex("6834b86300"))
        self.assertEqual(self.read(0x4148e0, 5), bytes.fromhex("6898b86300"))
        self.assertEqual(self.read(0x41496d, 5), bytes.fromhex("68dd1b0000"))
        self.assertEqual(self.read(0x414972, 6), bytes.fromhex("81c644bc0500"))  # mini-game ints PetzInfo +5bc44
        self.assertEqual(self.read(0x414a40, 5), bytes.fromhex("68e91b0000"))
        self.assertEqual(self.read(0x414ab5, 6), bytes.fromhex("81faff7f0000"))
        self.assertEqual(self.read(0x4148d9, 6), bytes.fromhex("ff15a4735a00"))  # localtime
        self.call(0x414916, 0x413f70)
        # WM_PAINT draws the picture into frame 0x49e, no fill, mode 0.
        self.assertEqual(self.read(0x41430f, 0x11), bytes.fromhex("8b8c24400200005353689e040000515650"))
        self.call(0x414320, 0x41a0a0)
        # Button arms: Rename, Restore colors, Return, Copy and Spay.
        self.call(0x4153a4, 0x40fc30)
        self.call(0x4153bc, 0x40ce00)
        self.call(0x4153d5, 0x40def0)
        self.call(0x415400, 0x4e4ff0)
        self.assertEqual(self.read(0x5a7848, 34), b"123456789ABCDEFGHJKLMNPQRSTUVWXYZ\0")
        self.assertEqual(self.read(0x63b834, 12), b"%s %s %s %s\0")
        self.assertEqual(self.read(0x63b898, 12), b"%B %#d, %#Y\0")
        self.assertEqual(self.read(0x63b064, 2), b" \0")

    def test_command_and_dialog_ids(self):
        # 415650: import confirmation 167 (4c5980) for LoadInfo +314 & 0xc00, then dialog 0xb7 with 4140d0.
        body = self.read(0x415650, 345)
        self.assertIn(bytes.fromhex("68a7000000"), body)
        self.assertIn(struct.pack("<I", 0x4c5980), body)
        self.assertIn(bytes.fromhex("68b7000000"), body)
        self.assertIn(struct.pack("<I", 0x4140d0), body)
        # HandleShlRequests command 14 calls 415650, then 4e5050 on the Case.
        self.call(0x4031d8, 0x415650)
        self.call(0x4031e2, 0x4e0950)
        self.call(0x4031f2, 0x4e5050)

    def test_spay_neuter(self):
        # DoSpayPetDialog 40dbf0, dialog 184 procedure 40d7d0, confirmation 185 procedure 40da10,
        # error helpers 401220/401430; the Profile's 0x525 arm calls 40dbf0 and returns 1.
        for a, n, digest in [
            (0x40dbf0, 422, "81690eceaa9a5c6c64dd7e394ebcbd3b5912dd2a3a5008965e2d1a79cc76af44"),
            (0x40d7d0, 566, "9c4a718dea8b8c26cc8fda1ccfaedf13cbf5da2f10f1b62518e88ee91f74b92b"),
            (0x40da10, 465, "40d605abe63fecb0e5a59b27ebe08c5a6eb1edba03a6996a4f9df1615071e837"),
            (0x401220, 112, "09729cc6ce1212602630b6705e78b70b464a08d77cd89878dc004be08b1781dd"),
            (0x401430, 144, "f77d9113dabad66dd2b5fbcafd834c6c7da873cfa59152e9cbc32859d2c85c9e"),
        ]:
            self.assertEqual(sha256(self.read(a, n)).hexdigest(), digest, hex(a))
        self.assertEqual(self.read(0x4155f4, 24), struct.pack("<6I", 0x4153CE, 0x41539D, 0x4155C2, 0x4155DB, 0x4153B6, 0x414B5E))
        self.assertEqual(self.read(0x41560c + 0x2f, 4), bytes([1, 2, 3, 4]))
        self.call(0x4155e1, 0x40dbf0)
        self.assertEqual(self.read(0x40dcd2, 5), bytes.fromhex("68b8000000"))
        self.assertEqual(self.read(0x40dcbf, 5), b"h" + struct.pack("<I", 0x40d7d0))
        self.assertEqual(self.read(0x40dd4a, 5), bytes.fromhex("68b9000000"))
        self.assertEqual(self.read(0x40dd37, 5), b"h" + struct.pack("<I", 0x40da10))
        for ident, value in {0x1bea: "she", 0x1beb: "he", 0x1bec: "spay", 0x1bed: "neuter", 0x1bee: "Spay", 0x1bef: "Don't Spay"}.items():
            self.assertEqual(self.string(ident), value)

    def test_buttons(self):
        # Rename 40fc30 (dialog 160, 40ea70), Restore 40ce00, Return 40def0 (dialogs 161/162, 40dda0) and
        # 4e4ff0, ImportConfirmDlgProc 4c5980, Pick A Pet popup 412e50 (4db3b0 runaway, 4d70a0 icon),
        # Family Tree popup 413000, Copy 40d370 and the Family Tree window 413dc0 (test_family_tree_window).
        for a, n, digest in [
            (0x40fc30, 700, "7094c52ff4877e76303afca4efd7d2722ef6dd3587f071d7b38e5f063090e73a"),
            (0x40ce00, 944, "0bce7e1633f53a0a8ef437c7b24c1c938d4a008a4020b6114b8897f6e7cf8ce3"),
            (0x40def0, 1874, "5b02f25b038a8e443ddaefca3af12d845f43aa157ed1bdabdf696b2dd6afa744"),
            (0x40dda0, 333, "06b9b7a5503e63efd0d75b0ebb12909904558075368fc0b6d01766b3c51ea696"),
            (0x4e4ff0, 92, "b93435a2ff5917d391162d1f7487f8ffa6ca68458c1142c056569bf916bec4e7"),
            (0x4c5980, 554, "127818a83eafbaec017e8ece33c7965c89f1bd1e83315d8ff6f4ca97f712402d"),
            (0x412e50, 423, "7e12f6564b4e481ffd210a38c78f40866873dfa6fde1a1960a634ed070b907f6"),
            (0x413000, 405, "5a22637fda46fea5b035238c39ae6b292597dce70ba2893de3c7fe22ec7c7b7f"),
            (0x4db3b0, 153, "f04496fc5608609599e53017077b9f51521d994e1515a91b987c6c63b8ce3f20"),
            (0x4d70a0, 70, "20b050c9bcd7ebf130909f78d715b061b9104c634d833affb036e52414cfd5e1"),
            (0x40d370, 1118, "4bb3a0174c8fd8f099db2060df02ab3c38ddc7e5771b0152882e07b1c9faf87d"),
            (0x413dc0, 418, "23d58bc77f0ce0eb2ec680ab0078ceeeb6e83e25b3961dca12c4e9b1f0ed8e2c"),
        ]:
            self.assertEqual(sha256(self.read(a, n)).hexdigest(), digest, hex(a))
        rename = self.read(0x40fc30, 700)
        self.assertEqual(rename[343:348], bytes.fromhex("68a0000000"))
        self.assertEqual(rename[325:329], struct.pack("<I", 0x40ea70))
        self.assertIn(struct.pack("<I", 0x63b740), rename)  # "%s\\Adopted Petz\\%s.pet"
        back = self.read(0x40def0, 1874)
        self.assertEqual(back[150:155], bytes.fromhex("68a1000000"))
        self.assertEqual(back[272:277], bytes.fromhex("68a2000000"))
        self.assertEqual(back.count(struct.pack("<I", 0x40dda0)), 2)
        self.assertEqual(back[586:590], struct.pack("<I", 0xb7))  # ERROR_ALREADY_EXISTS starts the numbered names
        for at in (0x63b7d4, 0x63b7bc, 0x63b740):
            self.assertEqual(back.count(struct.pack("<I", at)), 1)
        for at in (0x63b7a0, 0x63b79c):
            self.assertEqual(back.count(struct.pack("<I", at)), 2)
        self.assertEqual(self.read(0x63b7a0, 26), b"%s\\Returned Petz\\%s%d.pet\0")
        self.assertEqual(self.read(0x63b79c, 3), b"rb\0")
        self.assertEqual(self.read(0x63ac3c, 5), b"Catz\0")
        self.assertEqual(self.read(0x63ac44, 5), b"Dogz\0")
        # 40d370: title 63b784, filter 63b770, Flags 0x80e, source 63b740 and folder 63b730; error 0xd (same file),
        # warning 0x34 (into Adopted Petz), error 0x12 (failed copy), message 0x37 with "Dogz 5"/"Catz 5".
        copy = self.read(0x40d370, 1118)
        for at, value in [(37, struct.pack("<I", 0x63b784)), (84, struct.pack("<I", 0x63b770)), (437, struct.pack("<I", 0x80e)),
                          (501, struct.pack("<I", 0x63b740)), (665, struct.pack("<I", 0x63b730)), (564, bytes.fromhex("6a0d")),
                          (774, bytes.fromhex("6a34")), (992, bytes.fromhex("6a12")), (1055, bytes.fromhex("6a37")),
                          (1029, struct.pack("<I", 0x63b720)), (1036, struct.pack("<I", 0x63b718))]:
            self.assertEqual(copy[at:at + len(value)], value, at)
        self.assertEqual(self.read(0x63b770, 20), b"Petz File\0*.pet;\0\0\0\0")
        self.assertEqual(self.read(0x63b784, 24), b"Select Petz Destination\0")
        self.assertEqual(self.read(0x63b718, 15), b"Catz 5\0\0Dogz 5\0")
        for ident, value in {0x15a1: "Error Copying Petz", 0x15a5: "Copy Adopted Petz", 0x15a6: "Copy Operation Successful:  ",
                             0x15df + 0xd: "You cannot copy your Petz file (%s) directly onto itself. Please try again, but change the destination name or directory.",
                             0x15df + 0x37: "You have successfully copied your Petz.  You can drag this file into the Adopted Petz folder on another computer to play with it there if that computer has %s already installed.",
                             0x15df + 0x34: "You are about to create a new Petz named %s by copying your Petz named %s into the Adopted Petz folder. Is this what you want to do?"}.items():
            self.assertEqual(self.string(ident), value, hex(ident))
        pick = self.read(0x412e50, 423)
        self.assertEqual(pick[68:73], bytes.fromhex("68591b0000"))
        tree = self.read(0x413000, 405)
        self.assertEqual(tree[80:85], bytes.fromhex("685c1b0000"))
        self.assertEqual(tree[97:102], bytes.fromhex("685d1b0000"))
        self.assertEqual(tree[137:141], struct.pack("<I", 0x5a7750))
        self.assertEqual(struct.unpack("<i", self.read(0x5a7750, 4))[0], 8)  # at most eight generations rows
        # 4140d0: Pick A Pet calls 412e50 then WinMenu::PFTrackPopupMenu 407cc0; Family Tree 413000 then
        # TrackPopupMenu; a 28000..28999 row calls 413dc0 with the row minus 27999.
        self.call(0x415239, 0x412e50)
        self.call(0x415292, 0x407cc0)
        self.call(0x415322, 0x413000)
        self.assertEqual(self.read(0x415370, 6), bytes.fromhex("ff150c755a00"))
        self.call(0x414cc9, 0x413dc0)
        self.assertEqual(self.read(0x414cc1, 5), bytes.fromhex("05a1920000")[:1] + struct.pack("<i", -27999))
        self.assertEqual(sha256(self.resource(5, 160)).hexdigest(), "0d56f1eb2c5e820d42beab8e41b6148c22a4b04f6560bc4f0342ee2c838dcb77")
        self.assertEqual(sha256(self.resource(5, 161)).hexdigest(), "cebe977e883e3596c476b9aa4a6f9b72364479a63c536d5552cbbfbc6294f55c")
        self.assertEqual(sha256(self.resource(5, 162)).hexdigest(), "7f73edb76602f7281d90511b3a0305e5df72d603ef58e73521ea65fb91519bfa")
        for ident, value in {
            0x1b5c: "No Family History", 0x1b5d: "%d Generations", 0x1588: "Error During Import", 0x15b4: "Error Returning Petz",
            0x15b5: "Your Petz was not returned because: ",
            0x15df + 0x49: "While you were in the process of returning your Petz, %s came out to the Petz door. You cannot return a Petz while it is out. Put your Petz away and try again.",
            0x15df + 0x11: "Windows error (%s) moving Petz file to Returned Petz folder. %s has not been returned.",
            0x15df + 0x3d: "You must select a sex for your Petz (Male, Female, or Don't Know) before it can be imported.",
        }.items():
            self.assertEqual(self.string(ident), value, hex(ident))

    def test_family_tree_window(self):
        # 413dc0 (window and loop), WndProc 4137b0, drawing 4135b0/413260/413430, CRT initializer 413240 and
        # WinMenu::BitmapBlt 407aa0.
        for a, n, digest in [
            (0x4137b0, 0x5a3, "56f609cbd52319142afca93e9fed23d138977a6c9731c2be92b5d143a96eadf2"),
            (0x4135b0, 0x200, "d73f5e8105bbb9230ab525eb27c09f2f32b244b72e66e124048158f48fb093e0"),
            (0x413260, 0x1c4, "bbd945de7e154ccf27a49c8ab87cda621047620ed425a8945e99f114538639a5"),
            (0x413430, 0x171, "e42cfa5fae2ae316b42156f65648f3bb7b8da5e0613ad5294bbde3d9b4efa8b6"),
            (0x413240, 0x13, "7ec5ce3f3dce18661f486341616299263929e50c01a0c0445240520e3c3f0e2c"),
            (0x407aa0, 220, "de50d9b4cb44ee47adbb22f216f1aeed149f745d4196c9732a4a8122ba3b1df7"),
        ]:
            self.assertEqual(sha256(self.read(a, n)).hexdigest(), digest, hex(a))
        self.assertEqual(struct.unpack("<I", self.read(0x63807c, 4))[0], 0x413240)  # CRT initializer table
        self.assertEqual(struct.unpack("<i", self.read(0x63b470, 4))[0], 0x32)  # 658adc = (0x32 + 0x5a) / 2 before WM_CREATE
        # 413dc0: 42 class-name bytes, CS 0xb, WndProc 4137b0, IDC_ARROW, title 63b8d4, style 0xff0000, "Family Tree Position".
        self.assertEqual(self.read(0x63b8e0, 42), b"Petz 5 Shell Window Class by PF.Magictree\0")
        self.assertEqual(self.read(0x413dc7, 5), bytes.fromhex("b90a000000"))
        self.assertEqual(self.read(0x413e0c, 16), bytes.fromhex("c744242c0b000000c7442430b0374100"))
        self.assertEqual(self.read(0x413dfc, 5), bytes.fromhex("68007f0000"))
        self.assertEqual(self.read(0x413eb7, 10), bytes.fromhex("680000ff0068d4b86300"))
        self.assertEqual(self.read(0x63b8d4, 12), b"Family Tree\0")
        self.assertEqual(self.read(0x413f36, 4), bytes.fromhex("6a036a10"))
        self.assertEqual(self.read(0x63b8bc, 21), b"Family Tree Position\0")
        # 4137b0: the jump tables (WM_CREATE..WM_SIZE, then the eight WM_HSCROLL and WM_VSCROLL codes).
        self.assertEqual(struct.unpack("<5I", self.read(0x413d68, 20)), (0x4137fe, 0x413a3f, 0x413a18, 0x413c71, 0x41394b))
        self.assertEqual(struct.unpack("<8I", self.read(0x413d7c, 32)), (0x413bd3, 0x413bd8, 0x413bdd, 0x413be5, 0x413bf8, 0x413bf8, 0x413bed, 0x413bf1))
        self.assertEqual(struct.unpack("<8I", self.read(0x413d9c, 32)), (0x413cbb, 0x413cc0, 0x413cc5, 0x413ccd, 0x413ce0, 0x413ce0, 0x413cd5, 0x413cd9))
        # WM_CREATE: string 1b5b measured over "Calc", "The", "Height", "Now" with DT_CALCRECT | DT_CENTER in a 1000-pixel
        # square; 63b470 = height + 0x14; bitmap 0x1fd; 658e04 = gens * 0xd1 - 0x15; 658f14 = (1 << (gens - 1)) * 658adc * 2 + 0x78.
        self.assertEqual(self.read(0x413843, 5), bytes.fromhex("685b1b0000"))
        self.assertEqual(self.read(0x63b8a4, 24), b"Calc\0\0\0\0The\0Height\0\0Now\0")
        self.assertEqual(self.read(0x413895, 5), bytes.fromhex("b8e8030000"))
        self.assertEqual(self.read(0x4138af, 5), bytes.fromhex("6801040000"))
        self.assertEqual(self.read(0x4138c5, 3), bytes.fromhex("83c014"))
        self.assertEqual(self.read(0x4138ec, 5), bytes.fromhex("68fd010000"))
        self.assertEqual(self.read(0x413919, 4), bytes.fromhex("8d4c02eb"))
        self.assertEqual(self.read(0x413934, 4), bytes.fromhex("8d441278"))
        # WM_SIZE SCROLLINFO 0x1c / SIF_ALL | SIF_DISABLENOSCROLL; WM_PAINT root (0x5e, 658f14 / 2 - 0x28); 3-pixel scroll lines.
        self.assertEqual(self.read(0x4139b8, 14), bytes.fromhex("c745bc1c000000c745c01f000000"))
        self.assertEqual(self.read(0x413a98, 5), bytes.fromhex("bb5e000000"))
        self.assertEqual(self.read(0x413aa7, 3), bytes.fromhex("83ee28"))
        self.assertEqual(self.read(0x413bd3, 3), bytes.fromhex("83e803"))
        self.assertEqual(self.read(0x413c4d, 2), bytes.fromhex("6a02"))  # ScrollWindowEx SW_INVALIDATE
        # 413260: box half sizes 0x3b/0x2d, picture at -0x36/-0x28, PALETTERGB pens of width 2, DT_CENTER text rectangle.
        self.assertEqual(self.read(0x4132b7, 6), bytes.fromhex("8d78ca8d59d8"))
        self.assertEqual(self.read(0x41335f, 10), bytes.fromhex("256ed4b7ff0582caff02"))
        self.assertEqual(self.read(0x41336a, 2), bytes.fromhex("6a02"))
        self.assertEqual(self.read(0x4133e1, 11), bytes.fromhex("8d880cfeffff05f4010000"))
        self.assertEqual(self.read(0x4133da, 2), bytes.fromhex("6a01"))
        # 413430: a black pen of width 3; 4135b0: parents 0xd1 to the right.
        self.assertEqual(self.read(0x4134e1, 6), bytes.fromhex("6a006a036a00"))
        self.assertEqual(self.read(0x41372b, 6), bytes.fromhex("8d93d1000000"))
        self.assertEqual(self.string(0x1b5b), "%s\r\n%s\r\n%s\r\n%s")
        self.assertEqual(sha256(self.resource(2, 509)).hexdigest(), "56e3bc4014a75d9dfaa5f698ba6803d0e5847ba29227c19d0bfff2b6d61801cc")

    def test_dialog_templates(self):
        self.assertEqual(sha256(self.resource(5, 183)).hexdigest(), "e8a92b3c1bb098db37806bdb67e27d1dc4ac53a9fa8853df8cea4acdccb20eb6")
        self.assertEqual(sha256(self.resource(5, 167)).hexdigest(), "bd3df07f66123a7a0599fced0712d094d099d766309cfa086944918f9507eb63")
        data = self.resource(5, 183)
        self.assertEqual(struct.unpack_from("<I", data, 0)[0], 0x80C808C0)
        self.assertEqual(struct.unpack_from("<H", data, 8)[0], 17)
        self.assertIn("Petz Profile".encode("utf-16le"), data)
        for title in ["OK", "Cancel", "Help", "Pick A Pet", "Family Tree", "Rename", "Return", "Copy", "Spay/Neuter", "Restore Original Colors", "Your Comments:", "Petz Info:"]:
            self.assertIn(title.encode("utf-16le"), data, title)

    def test_strings(self):
        expected = {
            0x1b59: "%s the %s", 0x1bdf: "Adopted:", 0x1be0: "Born:\t", 0x1be1: "Spayed", 0x1be2: "Neutered",
            0x1be3: "unknown/mixed", 0x1be4: "Female", 0x1be5: "Male", 0x1be6: "Yes", 0x1be7: "No", 0x1be8: "Pregnant:",
            0x1be9: "\r\n\r\n**** Petz contains too much text ****\r\n**** Cannot show rest of info ****",
            0x1bf5: "Newborn Infant Puppy Adult", 0x1bf6: "Newborn Infant Kitten Adult", 0x1c05: "Mixed Breed",
            0x1bdd: "  Owner:\t\t%s\r\n  Breed:\t\t%s\r\n  Gender:\t\t%s\r\n  %s\t%s\r\n  Age:\t\t%s\r\n  %s:    \t%s\r\n"
                    "  MatchStatus:\t%s\r\n  %s\t%s\r\n  Happy Pet Certificate Earned: %s\r\n\r\nMini Games Results:\r\n"
                    "Obstacle Course:\t\t%d / %d\r\nMr Bonez:\t\t%d / %d\r\nMr Knight:\t\t%d / %d\r\n"
                    "Prairie Dogs:\t\t%d / %d\r\nScarab Crunch:\t\t%d / %d\r\n\r\n",
        }
        for ident, value in expected.items():
            self.assertEqual(self.string(ident), value, hex(ident))


if __name__ == "__main__":
    unittest.main()
