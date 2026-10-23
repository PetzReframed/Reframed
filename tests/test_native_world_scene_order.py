import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeWorldSceneOrderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        cls.pe = pefile.PE(data=raw)

    def read(self, address, length):
        return self.pe.get_data(address - 0x400000, length)

    def test_complete_sort_relative_move_and_ground_bodies(self):
        for address, length, digest in [
            (0x4c1ce0, 752, "860e6ccbd42e1d933933adc2619a224b6a77d942a97e18b8ead236b26410ea77"),
            (0x4c22d0, 316, "dea6e50156b535f630d1fe33cdcc1968287b5b52587a8d58c2ee1cc8174aad1e"),
            (0x4c2410, 117, "e797c470833cc2304e44068e3c83a3138d7cad2cf4cdc29a19c739be35b3ed4b"),
            (0x4a9980, 64, "5ee5e797b10fe2f8cdbf374e7688bc565cae51082a718cb4dfd3351b405a5879"),
            (0x40d1b0, 24, "6d8b90526ff4967ec290044a6f3045543814a14a76922aa54f997305919f1db5"),
        ]:
            self.assertEqual(hashlib.sha256(self.read(address, length)).hexdigest(), digest)

    def test_relative_order_switch_and_known_area_ground_virtual(self):
        self.assertEqual(struct.unpack('<4I', self.read(0x4c23fc, 16)),
                         (0x4c23e4, 0x4c23b0, 0x4c2341, 0x4c23aa))
        for table in [0x5b590c, 0x5b7c54]:
            self.assertEqual(struct.unpack('<I', self.read(table + 0xc0, 4))[0], 0x4ad540)
        self.assertEqual(self.read(0x4ad540, 5).hex(), '33c0c20800')
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x4c1ce0, 752), 0x4c1ce0))
        self.assertEqual([i.op_str for i in instructions if i.mnemonic == 'call' and i.op_str.startswith('0x')],
                         ['0x4cf360', '0x40d1b0', '0x4c0c90', '0x4058d0', '0x4a9980', '0x4a9980',
                          '0x4c22d0', '0x4c1ce0', '0x4efa00', '0x463fe0', '0x48ad00'])

    def test_area_media_transition_complete_leaf(self):
        body = self.read(0x4adaa0, 201)
        self.assertEqual(hashlib.sha256(body).hexdigest(),
                         '459a58f9bf274086e5f8cc17069949c2d562caa02ee67b39c3f6b14704796b2d')
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(body, 0x4adaa0))
        self.assertFalse(any(i.mnemonic == 'call' for i in instructions))


if __name__ == '__main__':
    unittest.main()
