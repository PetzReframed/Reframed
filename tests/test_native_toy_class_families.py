"""Original-code evidence for the Sprite_Chew, Sprite_Toss and Beach Ball toy families."""
import os
import re
import struct
import unittest
from pathlib import Path

IMAGE = 0x10000000
EXE = 0x400000
# +2e4 bodies as [index, base, divisor]; divisor 0 is a constant SetAdjValue.
ROWS = {
    "Chewy Sneaker": (0x1110, 0x123C, [[2, 7, 0], [6, 3, 0], [7, 10, 0], [8, 35, 11], [9, 35, 11], [10, 50, 5], [11, 65, 11], [19, 90, 11], [23, 35, 11], [24, 35, 11], [26, 20, 11]]),
    "Leprechaun": (0x1110, 0x123C, [[2, 7, 0], [6, 3, 0], [7, 9, 0], [8, 35, 11], [9, 35, 11], [10, 60, 5], [11, 65, 11], [19, 90, 11], [23, 15, 11], [24, 35, 11], [26, 30, 11]]),
    "Wool Chew Doll": (0x1110, 0x123C, [[2, 7, 0], [6, 0, 0], [7, 10, 0], [8, 35, 11], [9, 35, 11], [10, 28, 5], [11, 65, 11], [19, 90, 11], [23, 15, 11], [24, 35, 11], [26, 15, 11]]),
    "Green Flying Disk": (0x1110, 0x1220, [[2, 34, 0], [6, 3, 0], [7, 8, 0], [8, 40, 11], [9, 75, 11], [10, 18, 5], [19, 55, 11], [25, 90, 11], [26, 35, 11], [34, 90, 11]]),
    "Yellow Flying Disk": (0x1110, 0x1220, [[2, 34, 0], [6, 4, 0], [7, 8, 0], [8, 40, 11], [9, 75, 11], [10, 18, 5], [19, 55, 11], [25, 90, 11], [26, 35, 11], [34, 90, 11]]),
    "Beach Ball": (0x12B0, 0x13E8, [[2, 1, 0], [6, 0, 0], [7, 8, 0], [8, 100, 0], [9, 15, 11], [10, 10, 0], [19, 45, 11], [23, 45, 11], [25, 90, 11], [26, 90, 11], [27, 90, 11], [35, 90, 11], [21, 30, 0]]),
}
# Constant SetAdjValue (push value; push index; call [reg+190]) or a rand row
# (mov ecx,divisor; idiv; add edx,base; push edx; push index|ecx; call [ebx+190]).
ROW = re.compile(
    rb"\x6a(?P<v>[\x00-\x7f])\x6a(?P<i>[\x00-\x7f])(?:\x8b\xce)?\xff[\x90\x92\x93]\x90\x01\x00\x00"
    rb"|\xb9(?P<d>.)\x00\x00\x00\xf7\xf9(?:\x8b\xce)?\x83\xc2(?P<b>[\x00-\x7f])(?:\x8b\xce)?\x52(?:\x6a(?P<j>[\x00-\x7f])|\x51)(?:\x8b\xce)?\xff\x93\x90\x01\x00\x00",
    re.S,
)
# name: (root table RVA, allocation size, reference head offset, filmstrip prefix)
LAYOUTS = {
    "Chewy Sneaker": (0x249C, 0x3C74, 0x3C68, "Sprite_Chew_K1"),
    "Leprechaun": (0x249C, 0x3C74, 0x3C68, "Sprite_Chew_L1"),
    "Wool Chew Doll": (0x249C, 0x3C74, 0x3C68, "Sprite_Chew_W1"),
    "Green Flying Disk": (0x24AC, 0x3CCC, 0x3CC0, "Sprite_Toss_G1"),
    "Yellow Flying Disk": (0x24AC, 0x3CCC, 0x3CC0, "Sprite_Toss_Y1"),
    "Beach Ball": (0x34A0, 0x3C84, 0x3C78, "Sprite_Ball_B2"),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
class NativeToyClassFamilyEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"])
        cls.toys = {name: pefile.PE(str(root / "Resource" / "Toyz" / f"{name}.toy")) for name in [*ROWS, "Soccer Ball"]}
        cls.exe = pefile.PE(str(root / "Petz 5.exe"), fast_load=True)

    def dword(self, address):
        return struct.unpack("<I", self.exe.get_data(address - EXE, 4))[0]

    def double(self, address):
        return struct.unpack("<d", self.exe.get_data(address - EXE, 8))[0]

    def test_property_rows_decode_from_module_bytes(self):
        for name, (start, end, expected) in ROWS.items():
            code = self.toys[name].get_data(start, end - start)
            rows = [[m["i"][0], m["v"][0], 0] if m["v"] is not None else [m["j"][0] if m["j"] is not None else m["d"][0], m["b"][0], m["d"][0]] for m in ROW.finditer(code)]
            self.assertEqual(rows, expected, name)
            self.assertEqual(code[:4], b"\x8a\x44\x24\x04", name)  # mov al,[esp+4]: false skips every row

    def test_getsprite_allocation_head_and_filmstrip(self):
        for name, (root, size, head, film) in LAYOUTS.items():
            pe = self.toys[name]
            exports = {e.name.decode(): e.address for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            code = pe.get_data(exports["GetSprite"], 0x120)
            self.assertIn(b"\x68" + struct.pack("<I", size), code, name)
            self.assertIn(struct.pack("<I", head), code, name)
            self.assertIn(struct.pack("<I", IMAGE + root), code, name)
            self.assertIn(film.encode() + b"\0", pe.get_memory_mapped_image(), name)

    def test_exe_class_slots(self):
        # Sprite_Chew differs from ToySprite in +274 SetUsed; Sprite_Toss in +19c, +2ec and Host+8.
        toy, chew, toss = 0x5AB954, 0x5AD220, 0x5B4A30
        self.assertEqual([self.dword(chew + 0x274), self.dword(toy + 0x274)], [0x495AA0, 0x4A88F0])
        self.assertEqual([self.dword(toss + 0x19C), self.dword(toss + 0x2EC), self.dword(0x5B49FC + 8)], [0x4A5720, 0x4A5890, 0x4A5240])
        self.assertEqual([self.dword(0x5AD1EC + 8), self.dword(0x5AB920 + 8)], [0x58BD00, 0x58BD00])
        self.assertEqual([self.double(a) for a in (0x5B49B0, 0x5B49B8, 0x5B49C0, 0x5B49C8, 0x5B49D0, 0x5AA3A8)],
                         [3.141592653589793, 1.5707963267948966, 6.283185307179586, 30.0, 20.0, 10.0])
        # Toss constructor: an empty +3c7d group name copied from 658824.
        self.assertIn(b"\xbf" + struct.pack("<I", 0x658824), self.exe.get_data(0x4A5060 - EXE, 0x120))
        self.assertEqual(self.exe.get_data(0x658824 - EXE, 1), b"\0")
        # SetFlyingLoop: UsedB when looping, else rand%4 picks UsedA on zero.
        body = self.exe.get_data(0x4A5890 - EXE, 0x60)
        self.assertIn(b"\x25\x03\x00\x00\x80", body)
        self.assertEqual(self.exe.get_data(0x645114 - EXE, 6), b"UsedB\0")

    def test_disk_modules_differ_only_in_adjective6(self):
        green, yellow = self.toys["Green Flying Disk"], self.toys["Yellow Flying Disk"]
        a, b = green.get_data(0x1110, 0x200), yellow.get_data(0x1110, 0x200)
        self.assertEqual([i for i, (x, y) in enumerate(zip(a, b)) if x != y], [0x20])

    def test_beach_ball_sound_matches_soccer_and_sector_uses_max(self):
        def masked(pe, start, length):
            code = bytearray(pe.get_data(start, length))
            for block in pe.DIRECTORY_ENTRY_BASERELOC:
                for entry in block.entries:
                    if entry.type and start <= entry.rva < start + length:
                        code[entry.rva - start:entry.rva - start + 4] = b"\0\0\0\0"
            return bytes(code)
        beach, soccer = self.toys["Beach Ball"], self.toys["Soccer Ball"]
        self.assertEqual(masked(beach, 0x16D0, 0xA4), masked(soccer, 0x1280, 0xA4))
        # Static initializer copies pi; the sector clamp keeps the larger of value and 3.
        self.assertEqual(struct.unpack("<d", beach.get_data(0x3410, 8))[0], 3.141592653589793)
        self.assertEqual(beach.get_data(0x16A1, 13), b"\x83\xf8\x03\x8d\x44\x24\x04\x7f\x04\x8d\x44\x24\x08")
        names = []
        for pointer in struct.unpack("<12I", beach.get_data(0x4140, 48)):
            names.append(beach.get_data(pointer - IMAGE, 16).split(b"\0")[0].decode())
        self.assertEqual(names, ["Aggressive", "UsedA", "UsedB", "UsedE", "UsedF", "UsedC", "UsedD", "UsedG", "UsedH", "Sprite_Ball_B2", "XDownload", "XDownload"])


if __name__ == "__main__":
    unittest.main()
