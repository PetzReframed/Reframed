"""Original state dispatch and reached startup branches, read-only evidence."""
import os
from pathlib import Path
from hashlib import sha256
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR")
class NativePetStateDispatchEvidence(unittest.TestCase):
    def test_inactive_continuation_virtuals(self):
        import struct
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        def read(address, size):
            offset = pe.rva_offset(address - 0x400000, size)
            return pe.data[offset:offset + size]
        self.assertEqual(struct.unpack('<I', read(0x5be128 + 4, 4))[0], 0x505320)
        self.assertEqual(sha256(read(0x59d720, 10)).hexdigest(),
                         '9207ba85a7085ed6ad554627d64177b9acc6d0aa990530cd0e225131068cb941')
        for slot, address in [(0x38,0x4a80a0),(0x84,0x57f980),(0xbc,0x480a60),
                              (0x420,0x4b8d30),(0x3b0,0x4b7420),(0x318,0x4b5130),
                              (0x4a0,0x4d35d0),(0x90,0x481340),(0xdc,0x481a40),(0x8b8,0x57d400)]:
            self.assertEqual(struct.unpack('<I', read(0x5b88c0 + slot, 4))[0], address)

    def test_dispatch_and_startup_state_bodies(self):
        pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        self.assertEqual(sha256(pe.data).hexdigest(), "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        for address, size, digest in [(5059520, 49, '1053ea8356bfee02e474bf08c865aaf87eb1ee855d38dd06fe6d7e779b515eaf'), (5292288, 38, '7365725d3623db77c2c6fea2e09647cf622db39fb5787f9725404d4b80ee7bdd'), (5393088, 64, '04ac7cb625aa91832efe9f67e8891517d059b6c05dba93f04ae386913a0bb8b5'), (5393280, 868, '74dbeccbdcb02922dbe373533b10de021476929dc02bb74531d47fe94d751406'), (5264160, 3295, '2be0ab917d38b8e25b475ff79bf540235357de3f1beb2e0f5717ea6c1928aac2'), (5043040, 43, '66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320'), (4762880, 30, '091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2')]:
            with self.subTest(address=hex(address)):
                offset = pe.rva_offset(address - 0x400000, size)
                self.assertEqual(sha256(pe.data[offset:offset + size]).hexdigest(), digest)

    def test_reached_virtual_bodies_and_utility_drawpoint_slots(self):
        pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        for address, size, digest in [(4944576, 99, 'c2b5779ed401cff6e443bed29d7d807d7935dfe17a19d6ae234e9100c7a9b5c8'), (4945232, 57, 'b9e3925bf4b2d2108657c1d3f1fcd9a63fd14b6f1f791f8bae3cb984cef1d6ab'), (4328720, 7, '6f8992d7023b21a7dd37c10d62707f90950ebdfcc4333b58d5b060dae00f97fd'), (4944928, 92, 'bbd09c8115fe870c84af7cac0b7392748e8aa7e0194d61c494b10fb311443c62'), (4937696, 198, '88128b5346fa3ffacfc7ad06affc5066194e064e9090e7aa521c72daab6e05e9')]:
            offset = pe.rva_offset(address - 0x400000, size)
            self.assertEqual(sha256(pe.data[offset:offset + size]).hexdigest(), digest)
        import struct
        for slot, target in [(0x38,0x4a80a0),(0x28,0x420c10),(0x4c,0x4a7d00),(0x160,0x420620),(0x208,0x4a83a0),(0x228,0x420970)]:
            offset = pe.rva_offset(0x5bbe20 + slot - 0x400000, 4)
            self.assertEqual(struct.unpack("<I", pe.data[offset:offset + 4])[0], target)

    def test_exe_frame_update_virtual_slots(self):
        import struct
        pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        for table in [0x5b5510, 0x5b7e28, 0x5b88c0, 0x5b92d8]:
            offset = pe.rva_offset(table + 0x124 - 0x400000, 4)
            self.assertEqual(struct.unpack("<I", pe.data[offset:offset + 4])[0], 0x485960)
        offset = pe.rva_offset(0x485960 - 0x400000, 1204)
        self.assertEqual(sha256(pe.data[offset:offset + 1204]).hexdigest(),
                         "641dbef3bf6bdce9b5ec8b1d5472de9531037c11a92d88d6f04188dedb2b524e")
