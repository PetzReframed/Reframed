"""Read-only original manager construction, layout and exception evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeOberonConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        assert sha256(cls.pe.data).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, first, last):
        at = self.pe.rva_offset(first - 0x400000, last - first)
        return self.pe.data[at:at + last - first]

    def test_complete_bodies(self):
        for first, last, digest in (
            (0x4cc7f0, 0x4cc806, '21be3028e70a3151857f9fc11ff3aa06734cb51d2765960fbae3098e632bb5ce'),
            (0x4cc810, 0x4cc81a, 'bc3c8e4cd38a514d0ecf3b1258b762042a1f1a6e690d9f1f88af165f72a0bb7b'),
            (0x4cc820, 0x4cc982, '26cd1592b2b5b3954b2bf405db673f8ccdcd92c80e6e43470399769218cca9f4'),
            (0x4cc9b0, 0x4ccabb, '31341635fa80be028fd71f2084a5fc4c7768a56b73e4dc394117a2e84e0129ef'),
            (0x48d270, 0x48d29b, '5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0'),
            (0x4cf360, 0x4cf38b, '66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320'),
            (0x4e0950, 0x4e09bb, '3b6ad8920bde6dc5616cb5434507ff883f09082819930b281101980b83347835'),
            (0x4eaa20, 0x4eaa48, '7ebbbfd57d0e3864bc67d99d5e9d2377f47c82765f68322860ca6b73eb0646f8'),
            (0x4e99e0, 0x4e9a1c, 'cbf86965313101018cf82500475f87ca4bca2329fde0c4889ab06b6bad59ff6a'),
        ):
            with self.subTest(address=hex(first)):
                self.assertEqual(sha256(self.read(first, last)).hexdigest(), digest)

    def test_exception_state_maps_and_cleanup_thunks(self):
        self.assertEqual(sha256(self.read(0x5de5b8, 0x5de618)).hexdigest(), '623cbf0c93b5c555ebf95ff9c62ff91f4af946ffa266f7680639c05b1ae582c3')
        self.assertEqual(sha256(self.read(0x5de618, 0x5de668)).hexdigest(), '3e3d236e90220bb772e36997f8d7df10da74d4c60d35374741ffb65b05168291')
        self.assertEqual(sha256(self.read(0x59a460, 0x59a50c)).hexdigest(), 'ef28c393263ce5584335fec768133f784aa72682c12da5133754a62b089aa8f1')
        self.assertEqual(struct.unpack('<4I', self.read(0x5de5b8, 0x5de5c8)), (0x19930520, 8, 0x5de5d8, 0))
        self.assertEqual(struct.unpack('<4I', self.read(0x5de618, 0x5de628)), (0x19930520, 6, 0x5de638, 0))

    def test_native_global_alias_and_call_order(self):
        code = {item.address: (item.mnemonic, item.op_str) for item in self.decoder.disasm(self.read(0x4cc7f0, 0x4cc982), 0x4cc7f0)}
        for address, instruction in {
            0x4cc7f0: ('mov', 'ecx, 0x66a810'), 0x4cc7f5: ('call', '0x4cc820'),
            0x4cc7fa: ('push', '0x4cc810'), 0x4cc7ff: ('call', '0x59428c'),
            0x4cc840: ('lea', 'edi, [esi + 4]'), 0x4cc84d: ('mov', 'dword ptr [edi + 0xc], eax'),
            0x4cc888: ('call', '0x48d270'), 0x4cc897: ('call', '0x4cf360'),
            0x4cc8a6: ('call', '0x4cf360'), 0x4cc8b5: ('call', '0x4cf360'),
            0x4cc941: ('call', '0x4e0950'), 0x4cc952: ('call', '0x481e80'),
            0x4cc968: ('call', '0x4acbf0'),
        }.items():
            self.assertEqual(code[address], instruction)
        self.assertEqual(0x66a810 + 4 + 12, 0x66a820)

    def test_actual_reference_virtuals_and_borrowed_static_storage(self):
        for table in [0x5b5fec, 0x5b1524]:
            self.assertEqual(struct.unpack('<4I', self.read(table, table + 16)), (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        self.assertEqual(struct.unpack('<I', self.read(0x5b7af4, 0x5b7af8))[0], 0x4cc990)
        with self.assertRaises(ValueError):
            self.pe.rva_offset(0x66a810 - 0x400000, 0x64)


if __name__ == '__main__':
    unittest.main()
