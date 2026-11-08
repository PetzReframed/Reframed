"""Read-only original-byte evidence for the sprite trick Plans 99/100/104/105 and Pet +82c/+830."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original sprite trick evidence")
class NativePlanTrickSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("sprite trick evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_descriptors_names_and_bodies(self):
        for descriptor, plan, body, end, name, digest in (
            (0x5BF0B0, 99, 0x56E850, 0x56EBCC, b"trickBounceOnSprite", "d980cbbb3c624afdcf72e2087e769d1826eedd4e327ba61c8f6cf95fb7721f3f"),
            (0x5BF0C0, 100, 0x56EC40, 0x56EF0F, b"trickFetchSprite", "b09b14c3324adc33f486d400c308fc3bdf6d1ef003ed01df38cd4b3318f68623"),
            (0x5BF100, 104, 0x56F900, 0x56FD60, b"trickSlideOnWall", "52052aaaed6fa480f510388be93bf41fa8abf6eb38753b8bb23b1b76994c3b16"),
            (0x5BF110, 105, 0x56FDD0, 0x5700CC, b"trickToyBalance", "38be561030590d77b8308f5578b1b462a3e4b106ee24d8cd73418a19217cf308"),
        ):
            self.assertEqual(self.word(descriptor + 4), body)
            self.assertEqual(self.read(self.word(0x651088 + (plan + 1) * 4), len(name)), name)
            self.assertEqual(sha256(self.read(body, end - body)).hexdigest(), digest)

    def test_phase_maps(self):
        self.assertEqual([self.word(0x56EBD0 + i * 4) for i in range(7)], [0x56E8C4, 0x56E9D3, 0x56EA7E, 0x56EADA, 0x56EB08, 0x56EB26, 0x56E9FE])
        self.assertEqual({p: i for p, i in enumerate(self.read(0x56EBEC, 17)) if i != 6}, {0: 0, 4: 1, 8: 2, 11: 3, 12: 4, 16: 5})
        self.assertEqual([self.word(0x56EF14 + i * 4) for i in range(5)], [0x56ECAE, 0x56EDD0, 0x56EE12, 0x56ED99, 0x56EE47])
        self.assertEqual({p: i for p, i in enumerate(self.read(0x56EF28, 13)) if i != 4}, {0: 0, 4: 1, 8: 2, 12: 3})
        self.assertEqual([self.word(0x56FD64 + i * 4) for i in range(6)], [0x56FAC1, 0x56FC59, 0x56FC98, 0x56FCA6, 0x56F95A, 0x56FCB9])
        self.assertEqual({p: i for p, i in enumerate(self.read(0x56FD7C, 13)) if i != 5}, {0: 0, 2: 1, 4: 2, 8: 3, 12: 4})

    def test_virtual_slots_called(self):
        slots = lambda start, end: sorted({int(op.split("+ ")[1][:-1], 16) for op in self.calls(start, end) if "+ 0x" in op})
        self.assertEqual(slots(0x56E850, 0x56EBCC), [0xC, 0x50, 0x54, 0x58, 0x68, 0xE8, 0x18C, 0x318, 0x32C, 0x330, 0x358, 0x3A0, 0x6B8, 0x6E0, 0x6FC, 0x740, 0x744, 0x82C, 0x8A8])
        self.assertEqual(slots(0x56EC40, 0x56EF0F), [0xC, 0x50, 0x54, 0x58, 0x68, 0x32C, 0x330, 0x358, 0x36C, 0x3A0, 0x678, 0x6B8, 0x740, 0x830, 0x8A8, 0x8B8])
        self.assertEqual(slots(0x56F900, 0x56FD60), [0xC, 0x38, 0x50, 0x54, 0x58, 0x68, 0x318, 0x374, 0x65C, 0x6A4, 0x6B8, 0x740, 0x8A8])
        self.assertEqual(slots(0x56FDD0, 0x5700CC), [0xC, 0x50, 0x54, 0x58, 0x68, 0xE8, 0x32C, 0x330, 0x358, 0x36C, 0x394, 0x3A0, 0x6E0, 0x82C, 0x8A8])

    def test_slide_left_viewport_reads_are_numeric_dwords(self):
        self.assertEqual(self.read(0x56f99c, 6).hex(), '8b88ac020000')  # mov ecx, dword ptr [eax + 0x2ac]
        self.assertEqual(self.read(0x56f9a7, 6).hex(), '898f90000000')  # mov dword ptr [edi + 0x90], ecx
        self.assertEqual(self.read(0x56fa3a, 6).hex(), '8b90ac020000')  # mov edx, dword ptr [eax + 0x2ac]
        self.assertEqual(self.read(0x56fa40, 2).hex(), '2bca')  # sub ecx, edx
        self.assertEqual(self.read(0x56fa83, 6).hex(), '8b90ac020000')  # mov edx, dword ptr [eax + 0x2ac]
        self.assertEqual(self.read(0x56fa8d, 3).hex(), '8d044a')  # lea eax, [edx + ecx*2]
        self.assertEqual(self.read(0x56fb97, 6).hex(), '8b90ac020000')  # mov edx, dword ptr [eax + 0x2ac]
        self.assertEqual(self.read(0x56fb9d, 2).hex(), '2bca')  # sub ecx, edx
        self.assertEqual(self.read(0x56fce2, 6).hex(), '8b88ac020000')  # mov ecx, dword ptr [eax + 0x2ac]
        self.assertEqual(self.read(0x56fced, 2).hex(), '3bd1')  # cmp edx, ecx
        self.assertEqual(self.read(0x56fcef, 2).hex(), '755d')  # jne 0x56fd4e

    def test_pet_finders(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual([self.word(table + slot) for slot in (0x82C, 0x830, 0x768, 0x394, 0x18C)], [0x5713F0, 0x5715A0, 0x5755C0, 0x4B6C90, 0x4206C0])
        self.assertEqual(sha256(self.read(0x5713F0, 0x571594 - 0x5713F0)).hexdigest(), "6dc3f90fd97926f1f8c53b7ab2d24f2df3e7690b84331f4da6a06759f49f1528")
        self.assertEqual(sha256(self.read(0x5715A0, 0x57170E - 0x5715A0)).hexdigest(), "5978e0be4fd157a5daa25bf5e1033445ab3b40653ff57f5cdd3e46e9cc1441f1")
        bounce = self.calls(0x5713F0, 0x571594)
        self.assertEqual([op.split("+ ")[-1] for op in bounce], ["0x380]", "0x380]", "0x380]", "0x350]", "0x4e0950", "0x380]", "0x35c]", "0x4e0950", "0x380]", "0x35c]"])
        fetch = self.calls(0x5715A0, 0x57170E)
        self.assertEqual([op.split("+ ")[-1] for op in fetch], ["0x768]", "0x59430c", "0x380]", "0x380]", "0x380]", "0x350]", "0x4e0950", "0x380]", "0x35c]"])
        # 59430c is __RTDynamicCast(host +3b64, Host 63bf30 -> Area 643c98).
        self.assertEqual(self.read(0x5715D4, 12), bytes.fromhex("6a0068983c640068 30bf6300".replace(" ", "")))


if __name__ == "__main__":
    unittest.main()
