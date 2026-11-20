"""Read-only original MiniGame constructor, destructor and ownership evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original MiniGame evidence')
class NativeMiniGameBaseEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.ops = {}
        for start, size in [(0x5935a0, 428), (0x593750, 41), (0x593780, 196), (0x482160, 26), (0x5a6400, 0x33), (0x5a6440, 0x16)]:
            cls.ops.update({i.address: (i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(cls.pe.get_data(start-0x400000, size), start)})

    def check(self, expected):
        for address, instruction in expected.items():
            self.assertEqual(self.ops[address], instruction, hex(address))

    def words(self, address, count):
        return struct.unpack('<' + 'I'*count, self.pe.get_data(address-0x400000, count*4))

    def test_complete_bodies_and_exception_cleanup_helpers(self):
        for start, size, digest in [
            (0x5935a0, 428, '5c87e16c7a07711ffb4a600dc91f0e52dc17cc695bba885297ff44744d9c51a7'),
            (0x593750, 41, '8aab9d12eba65634a7e6369dbe0590497d55d97a717973aa0cbba722c349eae0'),
            (0x593780, 196, '1e9e4fd29c52a9f64412137b9c30f709d493e1b785e42ea9fe382b4db4b02c06'),
            (0x482160, 26, 'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36'),
            (0x5a6400, 51, '69943ba0e9468baed9f23ee238ca1bdbc37a7b6e4a5ef809aa2f237d742699a9'),
            (0x5a6440, 22, '54482799b93e6a6a7c19c466dc5a183c0c1eb553f69447356c8c2edbcd9a85dc')]:
            self.assertEqual(sha256(self.pe.get_data(start-0x400000, size)).hexdigest(), digest)

    def test_exact_frames_displaced_head_empty_vector_and_global_reset(self):
        self.assertEqual(self.words(0x5c8b60, 4), (0xfffffffc, 0xe4c, 0xfffffed0, 0x4150))
        self.check({0x5935b5: ('sub', 'esp, 0x18'), 0x5935c9: ('mov', 'dword ptr [esp + 0xc], ebx'),
                    0x5935d4: ('lea', 'eax, [esi + 0x4280]'),
                    0x593605: ('call', '0x4a6700'), 0x59360a: ('push', 'ebx'),
                    0x593621: ('call', '0x463ff0'), 0x59362f: ('mov', 'eax, dword ptr [esi + 0x130]'),
                    0x593635: ('mov', 'edx, dword ptr [esp + 0x34]'),
                    0x59368e: ('mov', 'byte ptr [0x66c0a8], bl'),
                    0x593731: ('call', '0x4a8040'), 0x593749: ('ret', '8'),
                    0x593795: ('push', 'ecx'), 0x59379a: ('mov', 'dword ptr [esp + 8], esi')})
        for address, offset in [(0x593699,0x3c70),(0x5936bb,0x3d6f),(0x5936d1,0x3e6e),
                                (0x5936e3,0x3f6d),(0x5936f5,0x406c),(0x593707,0x416b)]:
            self.assertEqual(self.ops[address], ('lea', f'edi, [esi + {offset:#x}]'))
        self.check({0x5936af: ('rep stosd', 'dword ptr es:[edi], eax'),
                    0x5936b1: ('stosw', 'word ptr es:[edi], ax'), 0x5936b3: ('stosb', 'byte ptr es:[edi], al')})

    def test_ctor_three_states_and_destructor_two_states_own_only_completed_subobjects(self):
        self.assertEqual(self.words(0x5eb198,7),(0x19930520,3,0x5eb1b8,0,0,0,0))
        self.assertEqual(self.words(0x5eb1b8,6),(0xffffffff,0x5a6400,0,0x5a641d,1,0x5a6425))
        self.assertEqual(self.words(0x5eb1d0,7),(0x19930520,2,0x5eb1f0,0,0,0,0))
        self.assertEqual(self.words(0x5eb1f0,4),(0xffffffff,0x5a6440,0,0x5a6448))
        self.check({0x5937e4: ('call', 'dword ptr [edx]'),
                    0x5937e6: ('mov', 'eax, dword ptr [esi + 0x3c64]'),
                    0x5937ec: ('mov', 'dword ptr [esi + 0x4278], ebx'),
                    0x5937f6: ('mov', 'dword ptr [esi + 0x3c64], ebx'),
                    0x593802: ('call', '0x4cde40'), 0x59380d: ('mov', 'byte ptr [esp + 0x14], bl'),
                    0x593816: ('call', '0x463fe0'), 0x593826: ('mov', 'dword ptr [esp + 0x14], 0xffffffff'),
                    0x59382e: ('call', '0x4a6bf0'),
                    0x593758: ('lea', 'ecx, [esi + 0x4280]'), 0x59375e: ('call', '0x4058d0'),
                    0x593763: ('test', 'byte ptr [esp + 8], 1')})

    def test_canonical_base_geometry_and_unimplemented_abstract_slots(self):
        for slot, entry in [(0,0x593750),(0x28,0x420c10),(0x2c,0x4a8040),(0x4c,0x4a7d00),
                            (0x160,0x420620),(0x188,0x594306),(0x208,0x4a83a0),
                            (0x2a4,0x593cc0),(0x30c,0x593850),(0x318,0x594306),(0x31c,0x594306),(0x320,0x594306)]:
            self.assertEqual(self.words(0x5c8838+slot,1)[0],entry,hex(slot))


if __name__ == '__main__':
    unittest.main()
