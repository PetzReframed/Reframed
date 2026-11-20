import hashlib
import os
import struct
import unittest
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class PhenotypeMixTongueEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        cls.audit = evidence.NativeBreedStartupValuesTests()
        cls.pe = cls.audit.exe

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_complete_body_and_xsex_binding(self):
        raw = self.read(0x488b90, 398)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), 'c55dbca148a17adae37084291b3963c4050fb436c5aa4656cbcc2d4f37a99636')
        instructions = list(self.audit.dis.disasm(raw, 0x488b90))
        self.assertEqual((instructions[-1].address, instructions[-1].mnemonic, instructions[-1].op_str), (0x488d1b, 'ret', '4'))
        self.assertEqual(struct.unpack('<I', self.read(0x5aa99c + 0x80, 4))[0], 0x488b90)
        self.assertEqual([i.op_str for i in instructions if i.mnemonic == 'call'], ['dword ptr [eax + 0x4c]'])

    def test_live_argument_added_rows_and_source_counted_destination_lines(self):
        code = {i.address: (i.mnemonic, i.op_str) for i in self.audit.dis.disasm(self.read(0x488b90, 398), 0x488b90)}
        for address, instruction in {
            0x488b90: ('sub', 'esp, 8'),
            0x488b93: ('mov', 'edx, dword ptr [esp + 0xc]'),
            0x488bd9: ('mov', 'dword ptr [esp + 0x14], eax'),
            0x488c31: ('mov', 'edx, dword ptr [esp + 0x10]'),
            0x488c59: ('mov', 'dword ptr [esi + ecx*8 + 0x1512c], edx'),
            0x488c76: ('mov', 'dword ptr [esi + ecx*8 + 0x15120], edx'),
            0x488c8e: ('mov', 'dword ptr [esi + ecx*8 + 0x15140], edx'),
            0x488c95: ('mov', 'edx, dword ptr [esp + 0x1c]'),
            0x488cb5: ('mov', 'eax, dword ptr [edx + 0x37cc]'),
            0x488cc1: ('lea', 'eax, [esi + 0x37ec]'),
            0x488d06: ('mov', 'ebp, dword ptr [edx + 0x37cc]'),
        }.items():
            self.assertEqual(code[address], instruction)
