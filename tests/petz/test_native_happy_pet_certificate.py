"""Read-only original evidence for the Happy Pet Certificate (4d2eaa..4d2f12, 40a750, 40a480)."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class HappyPetCertificateEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"

    def read(self, a, n):
        o = self.pe.rva_offset(a - 0x400000, n)
        return self.pe.data[o:o + n]

    def call(self, a, target):
        self.assertEqual(self.read(a, 5), b"\xe8" + struct.pack("<i", target - a - 5))

    def test_run_update_branch_asks_the_pet_v8fc_with_one(self):
        self.assertEqual(sha256(self.read(0x4D2EAA, 0x68)).hexdigest(), "9c072e2ded66cc9408904d0b98e2df08fabe4a9319d53ebce734196766a653d8")
        # Both paths: mov reg,[esi]; push 1; mov ecx,esi (pet = receiver-3430); call [reg+8fc].
        self.assertEqual(self.read(0x4D2EC0, 12), bytes.fromhex("8b066a018bceff90fc080000"))
        self.assertEqual(self.read(0x4D2EE9, 12), bytes.fromhex("8b166a018bceff92fc080000"))
        self.assertEqual(self.read(0x4D2EF6, 10), bytes.fromhex("680000a58468" "65080000"))
        self.call(0x4D2EE2, 0x406280)

    def test_shell_message_and_command_twelve_reach_40a750(self):
        self.assertEqual(self.read(0x404147, 6), bytes.fromhex("81fb0000a584"))
        self.assertEqual(self.read(0x404153, 4), bytes.fromhex("8b451450"))
        self.call(0x404157, 0x40A750)
        self.assertEqual(self.read(0x403136, 4), bytes.fromhex("8b400850"))
        self.call(0x40313A, 0x40A750)

    def test_complete_command_and_dialog_procedure(self):
        self.assertEqual(sha256(self.read(0x40A750, 309)).hexdigest(), "2aac3ccd99836a73f63925b14febb4bd1cde44b2ba925364503cae28202321ab")
        self.assertEqual(sha256(self.read(0x40A480, 0x2C6)).hexdigest(), "e681e8bffe1fa4e79a120bd50bd5949caa57e825e77f4213be1368d2dd37a61a")
        # 40a750: Shell+550 guard, AdoptFonts 659534 (12 bytes, 40e6f0), cursor +2a8(0x12,-1),
        # DlgGlobals+34, DialogBoxParamA(Shell+518, 235, Shell+540, 40a480, index).
        self.assertEqual(self.read(0x40A76D, 6), bytes.fromhex("8b8850050000"))
        self.assertEqual(self.read(0x40A785, 2), bytes.fromhex("6a0c"))
        self.call(0x40A7AE, 0x40E6F0)
        self.assertEqual(self.read(0x40A7D9, 12), bytes.fromhex("6aff6a128bc8ff92a8020000"))
        self.assertEqual(self.read(0x40A7F8, 5), bytes.fromhex("6880a44000"))
        self.assertEqual(self.read(0x40A809, 5), bytes.fromhex("68eb000000"))
        self.assertEqual(self.read(0x40A81A, 6), bytes.fromhex("ff15b4755a00"))
        # One unwind state: 594900 runs the 41b2b0 AdoptFonts guard.
        info = struct.unpack("<5I", self.read(0x5D7D08, 20))
        self.assertEqual(info[:3], (0x19930520, 1, 0x5D7D28))
        self.assertEqual(struct.unpack("<iI", self.read(0x5D7D28, 8)), (-1, 0x594900))
        self.assertEqual(self.read(0x594900, 3), bytes.fromhex("8d4df0"))
        self.assertEqual(self.read(0x594903, 5), b"\xe9" + struct.pack("<i", 0x41B2B0 - 0x594903 - 5))
        # 40a480: string 0x20b1, control 0x52c, bitmap 0xed, frame 0x529 (mode 1), DrawTextA 0x11, 401ef0 results 0/1.
        self.assertEqual(self.read(0x40A484, 6), bytes.fromhex("81ec70010000"))
        self.assertEqual(self.read(0x40A6BB, 5), bytes.fromhex("68b1200000"))
        self.call(0x40A6C5, 0x441950)
        self.assertEqual(self.read(0x40A6DF, 6), bytes.fromhex("8b91b4bb0500"))
        self.assertEqual(self.read(0x40A6E9, 3), bytes.fromhex("8b4208"))
        self.assertEqual(self.read(0x40A71A, 5), bytes.fromhex("68ed000000"))
        self.call(0x40A72B, 0x43D350)
        self.assertEqual(self.read(0x40A4F9, 13), bytes.fromhex("6a018b54242c6a006829050000"))
        self.call(0x40A509, 0x41A0A0)
        self.assertEqual(self.read(0x40A5B1, 2), bytes.fromhex("6a11"))
        self.assertEqual(self.read(0x40A5BC, 6), bytes.fromhex("ff15f0755a00"))
        for a, result in [(0x40A4C6, 0), (0x40A657, 0), (0x40A691, 1)]:
            self.assertEqual(self.read(a, 2), bytes([0x6A, result]))
        for a in (0x40A4C9, 0x40A65A, 0x40A694):
            self.call(a, 0x401EF0)

    def test_resources(self):
        rows = {(r.kind, r.name): r for r in self.pe.resources if r.language == "1033"}
        for key, offset, size, digest in [(("5", "235"), 8330216, 154, "3ca0e3a84c139effcca0cde8cb0c8652d0e688891d99bb31b74e173d627dfd6f"),
                                          (("2", "237"), 7435784, 773866, "c077503b4622c317395dd8061bf3f369346651dfa11b32530e0d6db7e91fc527")]:
            r = rows[key]
            self.assertEqual((r.offset, r.size), (offset, size))
            self.assertEqual(sha256(self.pe.data[offset:offset + size]).hexdigest(), digest)


if __name__ == "__main__":
    unittest.main()
