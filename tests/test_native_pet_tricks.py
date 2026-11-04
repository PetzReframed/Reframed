"""Read-only original-byte evidence for the Pet trick bodies, State 38 and trick perform Plans 101/102."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


BODIES = {
    # address: (end, sha256, call operands in order)
    0x57A1A0: (0x57A2E7, "5b4da464c81acdd8af9213bf5f196b6f99ea75aa1e36f95bd97f9dec3fd0fabc",
               ["dword ptr [eax + 0x18c]", "0x490bc0", "dword ptr [edx + 0x2b8]"]),
    0x57A4A0: (0x57A6F0, "1065635c8557d492130fc4c6a47bf26499bf900d08e933496705afd04993a12c",
               ["dword ptr [edx + 0x8a0]", "0x4098f0", "0x4098f0", "0x4b3c80", "0x4098f0", "dword ptr [edx + 0x898]", "0x4098f0", "0x4098f0"]),
    0x57A6F0: (0x57A701, "1024b61a6ef46ea71c2e009b981a62068e26e398257121b2901c80d38023e307", []),
    0x500980: (0x5009D1, "f8ff56fb876932b512b35c116a7a0c769d9bdbd5c435063f5b22db287bf9e7ce",
               ["dword ptr [eax + 0x18c]", "dword ptr [edx + 0x18c]", "dword ptr [eax + 0x18c]"]),
    0x571710: (0x5718C9, "7a93c5c01d765bba3aa1d3c3e740762e347403fb0bb99479f93260e23aa416a2",
               ["dword ptr [eax + 0x328]", "0x463ff0", "dword ptr [eax + 0x384]", "dword ptr [edx + 0x18c]", "dword ptr [eax + 0x330]",
                "dword ptr [edx + 0x328]", "dword ptr [edx + 8]", "0x463fe0", "dword ptr [edx + 8]", "0x463fe0"]),
    0x57A710: (0x57A750, "7697adc17d236592c6ba999fbdb124a138581c2352dfbde3d2c113aebfdcef51", ["0x4ba5a0", "dword ptr [edi + 0x31c]"]),
    0x4FE5E0: (0x4FE744, "e1c22779dffa2fc2fa5c85dde9ec352836e57620cbb41516dd6bd1f06a606685",
               ["0x59430c", "dword ptr [edx + 0xb4]", "dword ptr [eax + 0x8c8]", "dword ptr [edx + 0x8b8]", "dword ptr [eax + 0x600]",
                "dword ptr [edx + 0x4a0]", "0x47e660", "0x4ba5a0", "dword ptr [edi + 0x340]", "dword ptr [ebp + 0xe8]",
                "dword ptr [ebp + 0xf8]", "dword ptr [edx + 0x320]", "dword ptr [ebp + 0xe8]", "dword ptr [ebp + 0x394]",
                "dword ptr [edx + 0x4d4]", "0x45eb20", "dword ptr [eax + 0x5c]", "dword ptr [edx + 0x5c]"]),
    0x56EF80: (0x56F146, "11e4aff52998503c78fe67adb3db7dcdbbd5db10d9df7c49e6613472c456d436",
               ["0x59430c", "0x4032e0", "dword ptr [edx + 4]", "dword ptr [edx + 0x374]", "dword ptr [eax + 0x68]", "0x490bc0",
                "0x490760", "dword ptr [edx + 0xc]", "0x4eace0", "dword ptr [ebx + 0x8a8]", "dword ptr [eax + 0x54]",
                "dword ptr [edx + 0x6c0]", "dword ptr [edx + 0x6e0]", "dword ptr [edx + 0x6c0]", "dword ptr [edx + 0x65c]",
                "dword ptr [edx + 0x358]", "dword ptr [edx + 0x50]", "dword ptr [eax + 0x58]"]),
    0x56F190: (0x56F2E8, "2ec1e9a0c17fe4d58dd5687dafc79ca1ca19cce4440ae0ae563b184d72300a59",
               ["0x59430c", "0x4032e0", "dword ptr [edx + 4]", "dword ptr [edx + 0xc]", "0x4eace0", "dword ptr [ebx + 0x8a8]",
                "dword ptr [eax + 0x54]", "dword ptr [edx + 0x6c0]", "dword ptr [edx + 0x6e0]", "dword ptr [edx + 0x358]",
                "dword ptr [edx + 0x50]", "dword ptr [eax + 0x58]"]),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original trick evidence")
class NativePetTricksEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("trick evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_pet_trick_slots(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual([self.word(table + slot) for slot in (0x894, 0x898, 0x89C, 0x8A0, 0x798, 0x838, 0x8A4)],
                             [0x57A1A0, 0x57A2F0, 0x57A4A0, 0x57A6F0, 0x500980, 0x571710, 0x57A710])

    def test_healthy_treat_original_contradiction(self):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Resource/Toyz/Healthy Treat Box.toy").read_bytes()
        self.assertEqual(sha256(data).hexdigest(), "44c0ee294a92464269e013b7da29032083f3eb791166c8e17eb3301be896422a")
        toy = pefile.PE(data=data)
        self.assertEqual(struct.unpack("<I", toy.get_data(0x351c + 0x2e4, 4))[0], 0x100011e0)
        setter = toy.get_data(0x11e0, 0x11b)
        self.assertEqual(sha256(setter).hexdigest(), "192298542c2004cfcf706b650333cc7ed444fd8562a50e81f48c2f9db749a381")
        ops = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(setter, 0x100011e0)]
        # adjective11 = 70 + (rand >> 2) % 11, while 500980 requires >=90.
        self.assertIn(("add", "edx, 0x46"), ops)
        self.assertIn(("mov", "ecx, 0xb"), ops)
        predicate = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x500980, 0x51), 0x500980)]
        self.assertIn(("cmp", "eax, 0x5a"), predicate)
        tips = {}
        for kind in self.pe.DIRECTORY_ENTRY_RESOURCE.entries:
            if kind.id != 6:
                continue
            for block in kind.directory.entries:
                for language in block.directory.entries:
                    entry = language.data.struct
                    raw = self.pe.get_data(entry.OffsetToData, entry.Size)
                    offset = 0
                    for index in range(16):
                        length = struct.unpack_from("<H", raw, offset)[0]
                        offset += 2
                        tips[(block.id - 1) * 16 + index] = raw[offset:offset + length * 2].decode("utf-16le")
                        offset += length * 2
        for ident in (436, 885):
            self.assertEqual(tips[ident], "Dogz will perform tricks for Healthy Treats too!")

    def test_descriptors(self):
        self.assertEqual(self.word(0x5BF0D0 + 4), 0x56EF80)
        self.assertEqual(self.word(0x5BF0E0 + 4), 0x56F190)
        self.assertEqual(self.word(0x5BE03C + 4), 0x4FE5E0)

    def test_bodies_and_call_order(self):
        for start, (end, digest, calls) in BODIES.items():
            with self.subTest(address=hex(start)):
                code = self.read(start, end - start)
                self.assertEqual(sha256(code).hexdigest(), digest)
                found = [i.op_str for i in self.disassembler.disasm(code, start) if i.mnemonic == "call"]
                self.assertEqual([op for op in found if op not in ("edi", "dword ptr [0x5a742c]", "0x594300")], calls)

    def test_table_constants(self):
        choose = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x57A1A0, 0x147), 0x57A1A0)]
        self.assertIn(("push", "0x4b"), choose)
        learn = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x57A4A0, 0x250), 0x57A4A0)]
        self.assertIn(("add", "esi, 0x1f80"), learn)  # banner 14 * 576
        self.assertIn(("mov", "dword ptr [edx + ecx*4 + 0x60], 0xa"), learn)
        self.assertTrue(any(op.endswith("0x64") for name, op in learn if name == "cmp"))
        state = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x4FE5E0, 0x164), 0x4FE5E0)]
        self.assertIn(("push", "0x209"), state)


if __name__ == "__main__":
    unittest.main()
