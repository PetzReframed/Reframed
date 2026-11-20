"""Original complete legacy payload conversion, including its no-op attitude load."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path

import capstone
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class NativePetV2ConversionEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path))
        cls.code = cls.pe.get_data(0xdaa10, 1259)
        cls.ins = {i.address: (i.mnemonic, i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32).disasm(cls.code, 0x4daa10)}

    def test_complete_body_clock_and_read_checksum_gates(self):
        self.assertEqual(sha256(self.code).hexdigest(), '5aed7020cafa5601da1cbb6fe67e2d305dff63324331911ae79237a276c507ef')
        expected = {
            0x4daa1e: ('mov', 'eax, 0x81e8'),
            0x4daa31: ('mov', 'esi, dword ptr [0x5a740c]'),
            0x4daa79: ('lea', 'edi, [esp + 0x94]'),
            0x4daa80: ('mov', 'ebx, 0xc8'),
            0x4daa8e: ('add', 'edi, 0x1c'),
            0x4daa9b: ('lea', 'eax, [esp + 0x30]'),
            0x4daa9f: ('push', '0x81c4'),
            0x4daaf8: ('jne', '0x4dab21'),
            0x4daafa: ('cmp', 'dword ptr [esi + 8], 0x81c4'),
            0x4dab17: ('cmp', 'word ptr [esp + 0x820c], cx'),
            0x4daefa: ('ret', ''),
        }
        for address, ins in expected.items():
            self.assertEqual(self.ins[address], ins, hex(address))
        self.assertEqual([a for a, ins in self.ins.items() if ins == ('call', 'esi')], [0x4daa3a,0x4daa42,0x4daa4a,0x4daa52,0x4daa5a,0x4daa65,0x4daa70,0x4daa87])

    def test_exact_trick_remap_and_live_trait_virtual_calls(self):
        for index, source in enumerate([20,21,22,23,15,14,17,16]):
            self.assertEqual(self.ins[0x4daaa7+index*8], ('mov', f'dword ptr [esp + {hex(0x18+index*4)}], {hex(source)}'))
        self.assertEqual(self.ins[0x4dabe9], ('lea', 'esi, [esp + ecx*4 + 0x4540]'))
        self.assertEqual(self.ins[0x4dabf0], ('mov', 'ecx, 0x4b'))
        self.assertEqual([a for a, ins in self.ins.items() if ins == ('call', 'dword ptr [edx + 0x10]')], [0x4dac0d,0x4dac24,0x4dac3b,0x4dac58,0x4dac75,0x4dac92,0x4dacaf,0x4daccc,0x4dacec])
        self.assertEqual(self.ins[0x4dace8], ('add', 'eax, 0xc'))
        # Raw payload starts at ESP+34 after the EBP push; all nine inputs.
        for address, offset in zip([0x4dac03,0x4dac1c,0x4dac33,0x4dac50,0x4dac6d,0x4dac8a,0x4daca7,0x4dacc4,0x4dace1], [0x7c98,0x7c9c,0x7ca0,0x7ca4,0x7ca8,0x7cac,0x7cd0,0x7cd4,0x7cd8]):
            self.assertEqual(self.ins[address], ('mov', f'eax, dword ptr [esp + {hex(offset+0x34)}]'))

    def test_pending_appearance_native_rng_and_no_fabricated_relationships(self):
        expected = {
            0x4dacef: ('push', '0x38'),
            0x4dacf6: ('mov', 'ecx, dword ptr [esp + 0x7d14]'),
            0x4dad77: ('mov', 'edx, dword ptr [esp + 0x7d48]'),
            0x4dad88: ('mov', 'dword ptr [ebp + 0x5bc84], eax'),
            0x4dadab: ('mov', 'dword ptr [ebp + 0x1404], ecx'),
            0x4dadcc: ('call', '0x4ee250'),
            0x4dae04: ('call', '0x530c80'),
            0x4dae26: ('cmp', 'word ptr [esi], -1'),
            0x4dae33: ('call', '0x594140'),
            0x4dae51: ('call', 'dword ptr [0x5a73a8]'),
            0x4dae57: ('sar', 'eax, 2'),
            0x4dae73: ('cmp', 'edx, 0x32'),
            0x4dae7f: ('call', '0x490bc0'),
            0x4daec4: ('call', '0x4783f0'),
            0x4daec9: ('add', 'eax, 0x240'),
            0x4daed1: ('call', '0x4b9e70'),
        }
        for address, ins in expected.items():
            self.assertEqual(self.ins[address], ins, hex(address))
        self.assertEqual(self.pe.get_data(0x194140, 3), bytes.fromhex('c20400'))

    def test_three_constructor_unwind_states_only_free_unpublished_storage(self):
        self.assertEqual(struct.unpack('<7I', self.pe.get_data(0x1df6d0, 28)), (0x19930520,3,0x5df6f0,0,0,0,0))
        self.assertEqual(struct.unpack('<6i', self.pe.get_data(0x1df6f0, 24)), (-1,0x59b6a0,-1,0x59b6ae,-1,0x59b6bc))
        for address in [0x59b6a0,0x59b6ae,0x59b6bc]:
            instructions=[(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.pe.get_data(address-0x400000,14),address)]
            self.assertEqual(instructions, [('mov','eax, dword ptr [ebp - 0x81f4]'),('push','eax'),('call','0x463fe0'),('pop','ecx'),('ret','')])


if __name__ == '__main__':
    unittest.main()
