"""Original Area ledge vector operations and absent-removal defect evidence."""
import hashlib
import os
from pathlib import Path
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class AreaLedgeSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').read_bytes()
        if hashlib.sha256(raw).hexdigest() != '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab':
            raise AssertionError('Unexpected original executable')
        cls.pe = pefile.PE(data=raw)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def body(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return [(i.address, i.mnemonic, i.op_str) for i in self.md.disasm(self.body(address, size), address)]

    def test_complete_exported_routines(self):
        exports = {s.name: s.address + 0x400000 for s in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[b'?AddLedge@Area@@QAEXPAVLedge@@@Z'], 0x4ae2e0)
        self.assertEqual(exports[b'?RemoveLedge@Area@@QAEXPAVLedge@@@Z'], 0x4ae3c0)
        for address, size, digest in [
            (0x4ae2e0, 222, '2ae2e4b833e4846f882e40803ca9cff0a0b262f784386aa9fa42e01367359b38'),
            (0x4ae3c0, 93, '53575354b2480ec909e7be749e78f43f0286c88e426a6190123d05c4bf3833f3'),
        ]:
            self.assertEqual(hashlib.sha256(self.body(address, size)).hexdigest(), digest)

    def test_add_publishes_capacity_before_allocating_and_count_before_entry(self):
        asm = self.instructions(0x4ae2e0, 222)
        self.assertIn((0x4ae343, 'mov', 'dword ptr [esi + 0x660], eax'), asm)
        self.assertIn((0x4ae34a, 'call', '0x463ff0'), asm)
        self.assertIn((0x4ae359, 'mov', 'dword ptr [esi + 0x658], edi'), asm)
        self.assertIn((0x4ae38e, 'call', '0x406510'), asm)
        self.assertIn((0x4ae3a4, 'mov', 'dword ptr [esi + 0x65c], eax'), asm)
        self.assertIn((0x4ae3ae, 'mov', 'dword ptr [eax], 0'), asm)
        self.assertIn((0x4ae3b4, 'mov', 'dword ptr [eax], ebx'), asm)

    def test_original_missing_lookup_flows_into_negative_destination_or_count(self):
        # No branch tests the -1 search result before compaction. Nonempty
        # removal starts with eax=-1, then increments to zero and writes [-4].
        self.assertEqual(self.instructions(0x4ae3e4, 24), [
            (0x4ae3e4, 'or', 'eax, 0xffffffff'),
            (0x4ae3e7, 'mov', 'edx, dword ptr [ecx + 0x65c]'),
            (0x4ae3ed, 'dec', 'edx'),
            (0x4ae3ee, 'cmp', 'eax, edx'),
            (0x4ae3f0, 'jge', '0x4ae40b'),
            (0x4ae3f2, 'mov', 'edx, dword ptr [ecx + 0x658]'),
            (0x4ae3f8, 'inc', 'eax'),
            (0x4ae3f9, 'mov', 'esi, dword ptr [edx + eax*4]'),
        ])
        self.assertIn((0x4ae3fc, 'mov', 'dword ptr [edx + eax*4 - 4], esi'), self.instructions(0x4ae3c0, 93))
        # Empty removal skips compaction but still turns count 0 into -1.
        self.assertEqual(self.instructions(0x4ae40b, 18), [
            (0x4ae40b, 'mov', 'eax, dword ptr [ecx + 0x65c]'),
            (0x4ae411, 'pop', 'edi'), (0x4ae412, 'dec', 'eax'),
            (0x4ae413, 'pop', 'esi'),
            (0x4ae414, 'mov', 'dword ptr [ecx + 0x65c], eax'),
            (0x4ae41a, 'ret', '4'),
        ])


if __name__ == '__main__':
    unittest.main()
