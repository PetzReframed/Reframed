"""Complete original Carpet snapshot query and its native ownership helpers."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class CarpetSceneQuerySource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def body(self, address, size, sha):
        raw = self.pe.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), sha)
        instructions = list(self.md.disasm(raw, address))
        self.assertEqual(instructions[-1].address + instructions[-1].size, address + size)
        return {i.address: f'{i.mnemonic} {i.op_str}'.strip() for i in instructions}

    def test_complete_snapshot_body_frame_and_captured_append(self):
        code = self.body(0x41b990, 359, 'be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58')
        self.assertEqual(code[0x41b9a5], 'sub esp, 0x10')
        self.assertEqual(code[0x41b9ba], 'call 0x463ff0')
        self.assertEqual(code[0x41b9d9], 'mov dword ptr [esi + 4], ebx')
        self.assertEqual(code[0x41b9f2], 'call 0x4c0c90')
        self.assertEqual(code[0x41ba83], 'mov ebp, dword ptr [edx + ebx*4]')
        self.assertEqual(code[0x41ba8d], 'call 0x42e0b0')
        self.assertEqual(code[0x41ba95], 'call 0x4efa00')
        self.assertEqual(code[0x41bab3], 'mov dword ptr [edi], ebp')
        self.assertEqual(code[0x41bad0], 'mov dword ptr [esp + 0x24], 0xffffffff')
        self.assertEqual(code[0x41badb], 'call 0x463fe0')
        self.assertEqual(code[0x41baf6], 'ret')
        # Normal inline free has no pointer clear; the EH helper does.
        self.assertFalse(any(x.startswith('mov dword ptr') for a, x in code.items() if 0x41badb < a < 0x41bae3))

    def test_complete_native_exception_map_and_distinct_vector_retirement(self):
        handler = self.body(0x594cf8, 10, 'a79676a96e5b4d73a5af6905fb5739cf7ffbd3a23aee18952c0647131b696ece')
        self.assertEqual(handler[0x594cf8], 'mov eax, 0x5d8188')
        self.assertEqual(struct.unpack('<III', self.pe.get_data(0x1d8188, 12)), (0x19930520, 1, 0x5d81a8))
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(0x1d81a8, 8)), (-1, 0x594cf0))
        cleanup = self.body(0x594cf0, 8, '5b78864f0124ddc9a3ed746c73ec15994cff6f368822c8d6c95953d34ece575f')
        self.assertEqual(cleanup[0x594cf0], 'lea ecx, [ebp - 0x18]')
        destroy = self.body(0x482160, 26, 'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36')
        self.assertEqual(destroy[0x48216a], 'call 0x463fe0')
        self.assertEqual(destroy[0x482172], 'mov dword ptr [esi], 0')

    def test_complete_growth_calloc_reserve_copy_and_default_pointer_helpers(self):
        growth = self.body(0x42e0b0, 55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0')
        self.assertEqual(growth[0x42e0b0], 'sub esp, 8')
        self.assertEqual(growth[0x42e0e4], 'ret 4')
        calloc = self.body(0x463ff0, 132, '7531abfbe328f58773fc49c1b808ca8ba3fac829c8f28e4a0b5f728bf50563d8')
        self.assertEqual(calloc[0x464014], 'call dword ptr [0x5a73fc]')
        self.assertEqual(calloc[0x464041], 'push 0x16f')
        reserve = self.body(0x4efa00, 86, '9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c')
        self.assertEqual(reserve[0x4efa09], 'mov ebx, dword ptr [esi]')
        self.assertEqual(reserve[0x4efa17], 'mov ecx, dword ptr [esi + 4]')
        self.assertEqual(reserve[0x4efa1e], 'mov dword ptr [esi], edi')
        self.body(0x49f220, 40, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72')
        self.body(0x481f90, 17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c')
        self.body(0x48ad00, 30, '091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2')

if __name__ == '__main__':
    unittest.main()
