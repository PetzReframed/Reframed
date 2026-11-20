"""Read-only original-byte evidence for Sprite_Dirt and DownloadArea::GetDirtHere."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Sprite_Dirt evidence")
class NativeSpriteDirtEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Sprite_Dirt evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, address, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, end - address), address)]

    def test_bodies_are_pinned(self):
        for address, end, digest in (
            (0x4B0810, 0x4B08FC, "e664065ab124ced0538622f48d7bd5807799135cca9b10cf149369cf12d04ab1"),
            (0x499EF0, 0x499FAD, "ed1330eac51100c51e878c60ab7600d6e6079893f71b0434765d3b35074916a7"),
            (0x499FC0, 0x49A09B, "b748aa557ecc14c6dd43b3020c15c594549e0846316a8878e55010b4a23eb9e3"),
            (0x499FB0, 0x499FB5, "909f790d138adb5794062cf86f0f30baf5f29b6afeefcaef0e9d4a57d606fc42"),
        ):
            self.assertEqual(sha256(self.read(address, end - address)).hexdigest(), digest, hex(address))
        self.assertEqual(self.body(0x499FB0, 0x499FB5), [("mov", "ax, 0xcb"), ("ret", "")])

    def test_dirt_is_edible_sprite_with_type_destructor_and_init(self):
        dirt, edible = 0x5AEEC0, 0x5BC1C8
        differing = [slot for slot in range(0, 0x334, 4) if self.word(dirt + slot) != self.word(edible + slot)]
        self.assertEqual(differing, [0, 0x188])
        self.assertEqual(self.word(dirt), 0x49D1E0)
        self.assertEqual(self.word(dirt + 0x334), 0x499FC0)
        self.assertEqual([self.word(dirt + slot) for slot in (0x2B0, 0x328, 0x32C)], [0x4CFDC0, 0x4A5B50, 0x4A5B50])
        self.assertEqual(struct.unpack("<ii", self.read(0x5AF200, 8)), (-0x130, 0x3B78))
        self.assertEqual(struct.unpack("<ii", self.read(0x5AF1F8, 8)), (-4, 0x874))
        # Host +8 is RunUpdate 49a0a0 (EdibleSprite has 4ec570): clear root +384/+214/+2cc, jump to PopScript.
        self.assertEqual([slot for slot in range(0, 0x30, 4) if self.word(0x5AEE8C + slot) != self.word(0x5BC194 + slot)], [8])
        self.assertEqual(self.word(0x5AEE8C + 8), 0x49A0A0)
        self.assertEqual(self.body(0x49A0A0, 0x49A0BF), [
            ("xor", "al, al"), ("mov", "byte ptr [ecx - 0x30ac], al"), ("mov", "byte ptr [ecx - 0x321c], al"),
            ("mov", "byte ptr [ecx - 0x3164], al"), ("add", "ecx, 0xffffcbd0"), ("jmp", "0x4826c0")])

    def test_get_dirt_here_names_surfaces_and_init_uses_prepushed_flag(self):
        names = {address: self.read(address, 8).split(b"\0")[0] for address in (0x647744, 0x64774C, 0x645E7C)}
        self.assertEqual(names, {0x647744: b"Grass", 0x64774C: b"Sand", 0x645E7C: b"Dirt"})
        here = self.body(0x4B0810, 0x4B08FC)
        self.assertEqual([op for name, op in here if name == "call"], [
            "dword ptr [eax + 0xb4]", "0x463ff0", "0x499ef0", "0x4ac930", "dword ptr [edi + 0x334]", "0x4cdf00"])
        self.assertIn(("push", "0x3cb4"), here)
        self.assertIn(("push", "0x7d0"), here)
        init = self.body(0x499FC0, 0x49A09B)
        self.assertEqual([op for name, op in init if name == "call"], [
            "0x4c8f70", "dword ptr [edi + 0x1f4]", "dword ptr [edx + 0x38]", "dword ptr [edx + 0x318]",
            "dword ptr [edx + 0x190]", "dword ptr [eax + 0x190]", "dword ptr [edx + 0x190]",
            "dword ptr [eax + 0x190]", "dword ptr [edx + 0x190]", "dword ptr [eax + 0x190]", "0x4cdca0"])
        # LoadInfo 4c8f70 cleans two arguments, so the earlier push 6 becomes Init(+1f4)'s second argument.
        load = self.body(0x4C8F70, 0x4C9084)
        self.assertEqual(load[-1], ("ret", "8"))
        start = init.index(("push", "6"))
        self.assertEqual(init[start:start + 3], [("push", "6"), ("push", "0x645e7c"), ("push", "0x7d0")])
        self.assertIn(("mov", "dword ptr [esi + 0x3b6c], 0xffff63c0"), init)


if __name__ == "__main__":
    unittest.main()
