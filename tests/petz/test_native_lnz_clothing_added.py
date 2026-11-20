"""Original added-clothing body, row storage, unwind and null-stream evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzClothingAddedEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Added clothing requires the verified executable")

    def read(self, address, count):
        start = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[start:start + count]

    def instructions(self, start, end):
        return list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end - start), start))

    def test_complete_body_real_virtual_binding_and_native_block_dependencies(self):
        body = self.read(0x427EF0, 0x4285C7 - 0x427EF0)
        self.assertEqual(sha256(body).hexdigest(), "0e2706c75e010496ed2ac57d661168e373e0e12c91e4792a57b85f8f976d7589")
        self.assertEqual(self.read(0x4285C4, 3), bytes.fromhex("c20800"))
        self.assertEqual(struct.unpack("<I", self.read(0x5A8998, 4))[0], 0x427EF0)
        self.assertEqual(self.read(0x63C238, 15), b"[Add Clothing]\0")
        self.assertEqual(self.read(0x63C258, 4), b"end\0")
        calls = [(i.address, i.op_str) for i in self.instructions(0x427EF0, 0x4285C7) if i.mnemonic == "call"]
        for address, target in [(0x427F82, "0x519180"), (0x427FAB, "0x42b1d0"),
                                (0x427FD0, "0x425950"), (0x427FEF, "0x46dfc0"),
                                (0x428331, "0x42d590"), (0x428342, "0x42d740"),
                                (0x428409, "0x472a80"), (0x428417, "0x42d4b0")]:
            self.assertIn((address, target), calls)
        self.assertEqual(sum(target == "dword ptr [0x5a7350]" for _, target in calls), 4)
        pe = pefile.PE(data=self.pe.data)
        imports = {entry.address: entry.name for library in pe.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
        self.assertEqual(imports[0x5A7350], b"_stricmp")
        self.assertEqual(imports[0x5A7294], b"??0istrstream@@QAE@PAD@Z")
        self.assertEqual(imports[0x5A72F4], b"?peek@istream@@QAEHXZ")

    def test_shared_scratch_full_record_copies_and_unchecked_remap_destination(self):
        # Both loop copies begin at ESP+28, carrying all padding, with distinct strides.
        self.assertEqual(self.read(0x428347, 21), bytes.fromhex("b90e0000008d7424288bf8c684242001000001f3a5"))
        self.assertEqual(self.read(0x42841C, 21), bytes.fromhex("b90a0000008d7424288bf8c684242001000001f3a5"))
        self.assertEqual(self.read(0x4281CF, 8), bytes.fromhex("c744245013000000"))  # row+28=19
        self.assertEqual(self.read(0x4281B0, 8), bytes.fromhex("897c245c897c2460"))  # row+30/+34=-1, extra pushed DWORD
        self.assertEqual(self.read(0x42829D, 4), bytes.fromhex("8d542458"))  # column11 writes row+30, not+28
        # Explicit arguments: thickness100, flag0, stream and the same row scratch.
        instructions = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x4283F1, 0x428409)}
        self.assertEqual(instructions[0x4283F1], ("push", "0x64"))
        self.assertEqual(instructions[0x4283F7], ("push", "ebx"))
        self.assertEqual(self.read(0x42838D, 4), bytes.fromhex("895c241c"))  # line counter starts0
        self.assertEqual(self.read(0x428449, 1), b"\x41")  # increment after each completed line
        self.assertEqual(self.read(0x4284F3, 4), bytes.fromhex("8d44241c"))  # remap >>index shares counter
        self.assertEqual(self.read(0x428548, 10), bytes.fromhex("8b54241c8b088d04918d"))
        # No clamp before LEA [base+index*4] and legacy >>int.
        remap = self.instructions(0x428544, 0x428558)
        self.assertFalse(any(i.mnemonic.startswith("j") or i.mnemonic == "cmp" for i in remap))

    def test_eight_unwind_states_keep_dimension_stream_live_across_three_row_loops(self):
        self.assertEqual(self.read(0x59530E, 5), bytes.fromhex("b8f0865d00"))
        self.assertEqual(struct.unpack("<7I", self.read(0x5D86F0, 28)), (0x19930520, 8, 0x5D8710, 0, 0, 0, 0))
        entries = [struct.unpack("<iI", self.read(0x5D8710 + i * 8, 8)) for i in range(8)]
        self.assertEqual(entries, [(-1, 0x595270), (-1, 0x59528B), (1, 0x595293), (1, 0x5952B1),
                                   (1, 0x5952BC), (1, 0x5952DA), (1, 0x5952E5), (1, 0x595303)])
        self.assertEqual(self.read(0x428585, 7), bytes.fromhex("8d8c24c8000000"))  # dimension ios
        self.assertEqual(self.read(0x428597, 6), bytes.fromhex("ff15b0725a00"))
        self.assertEqual(self.read(0x4285A4, 6), bytes.fromhex("ff15cc725a00"))
        self.assertEqual(self.read(0x4285AA, 2), b"\xb0\x01")


@unittest.skipUnless(os.name == "nt", "Installed x86 legacy CRT evidence")
class NativeAddedClothingStreamEvidenceTests(unittest.TestCase):
    def test_null_dimension_line_reaches_actual_null_dereference_not_an_empty_stream(self):
        path = Path(os.environ.get("WINDIR", r"C:\Windows")) / "SysWOW64" / "msvcirt.dll"
        pe = pefile.PE(str(path))
        if sha256(pe.__data__).hexdigest() != "12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423":
            self.skipTest("Version-specific x86 CRT evidence")
        for start, end, digest in ((0x91F0, 0x926F, "c927014cdb8b4ef97ff8509a898bc03cb60eec317cae00e9d8ff9a0958377813"),
                                   (0x9620, 0x965A, "da9925df69f521b230761b82ca2eea66e49d6289c46efe197192e396d3017f53"),
                                   (0x9780, 0x97B0, "5153fd9374c2320fb1fad16fc9bb6b23419877d221d67ea96d073eaab4e468f2")):
            self.assertEqual(sha256(pe.get_data(start, end - start)).hexdigest(), digest)
        self.assertEqual(pe.get_data(0x9234, 5), bytes.fromhex("5353ff7508"))  # strstreambuf(pointer,0,0)
        self.assertEqual(pe.get_data(0x979C, 4), bytes.fromhex("85d27510"))  # size0 follows strlen
        self.assertEqual(pe.get_data(0x97A0, 7), bytes.fromhex("8bd38d4a018a02"))  # pointer read without null check


if __name__ == "__main__":
    unittest.main()
