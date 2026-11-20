import os
import struct
import unittest
from pathlib import Path
from hashlib import sha256
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original module')
class NativeFamilyRoomEvidence(unittest.TestCase):
    def test_original_constructor_tables_and_play_scene_mode(self):
        root=Path(os.environ['PETZ_GAME_DIR'])
        raw=(root/'Resource/Area/Family Room.env').read_bytes()
        self.assertEqual(sha256(raw).hexdigest(),'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb')
        pe=pefile.PE(data=raw)
        self.assertEqual(sha256(pe.get_data(0x3400,0xdc)).hexdigest(),'3b3de54e3313f6f2d50c2d7ddcacbccc5838f0e710c82e9d60e44d1570bd49d3')
        self.assertEqual(struct.unpack('<ii',pe.get_data(0x7518,8)),(-4,0xc7c))
        self.assertEqual(struct.unpack('<I',pe.get_data(0x73e0+0x54,4))[0],0x10005558)
        self.assertEqual(pe.get_data(0x5558,6),bytes.fromhex('ff25f0640010'))
        imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        self.assertEqual(imports[0x100064f0].ordinal,4879)
        exe=pefile.PE(str(root/'Petz 5.exe'))
        symbol=next(s for s in exe.DIRECTORY_ENTRY_EXPORT.symbols if s.ordinal==4879)
        self.assertEqual(symbol.address,0x932b0)
        self.assertEqual(exe.get_data(symbol.address,6),bytes.fromhex('b802000000c3'))
        # Complete local OnceOnly (including one alignment NOP) and region bodies.
        self.assertEqual(sha256(pe.get_data(0x3af0,0xfe)).hexdigest(),'2718fb02307011801ba1b5cb5501583fac264700ed9b0cde0a4a513ed323f834')
        self.assertEqual(sha256(pe.get_data(0x3bf0,0x20e)).hexdigest(),'461c201a694032d10915ad7bc5d0d71e6ce7dded310a28bb4fbb93433e60f86d')
        for rva,length,digest in [(0x37d0,0x2cc,'ebff9bd608acbdffbc4db364109ca8c45cc0c715bda2daf72dedcbddec715d11'),
                                  (0x4750,0xa1,'cf332328828ba55fd42224c34f2b213540c7e7f331c156358a58b896d564dd4e'),
                                  (0x4800,0x8e,'82639f4c6702e89255dd52afb3efffe8fe3b61c1b4745067a28804b82c41b2c0')]:
            self.assertEqual(sha256(pe.get_data(rva,length)).hexdigest(),digest)
        self.assertEqual(sha256(exe.get_data(0x9cb30,0xc9)).hexdigest(),'d4ddee8c2153e953c912919f9b42e5fa678bb2818e4721f8923d2fd233ea8c65')
        self.assertEqual(sha256(exe.get_data(0x9cc10,0x1b1)).hexdigest(),'c2f6861adda62c5bcb1b3d19960f8872ee0cf480da78dd4a0e459aca0e8327e3')
        self.assertEqual(struct.unpack('<ii',exe.get_data(0x1b0da8,8)),(-0x130,0x3b30))
        self.assertEqual(struct.unpack('<ii',exe.get_data(0x1b0da0,8)),(-4,0x82c))
        for slot,target in [(0x10,0x4b2670),(0x188,0x49cc00),(0x190,0x4206d0),(0x1f4,0x4a6e00),(0x1fc,0x4a7e70),(0x200,0x4a7ef0)]:
            self.assertEqual(struct.unpack('<I',exe.get_data(0x1b0ac0+slot,4))[0],target)
        for slot,target in [(0x18,0x4c08e0),(0x1c,0x519180)]:
            self.assertEqual(struct.unpack('<I',exe.get_data(0x1b0a8c+slot,4))[0],target)
        self.assertEqual(exe.get_data(0x9cc00,5),bytes.fromhex('66b8d000c3'))
        export_addresses={s.ordinal:0x400000+s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for table,slot,target in [(0x73e0,0xc,0x4c15d0),(0x73e0,0x34,0x4aeb10),(0x73e0,0x4c,0x4ae6e0),
                                  (0x7838,4,0x4635f0),(0x73d4,4,0x4b0290),(0x73c4,4,0x4afe90),(0x7544,0x10,0x4b2670),
                                  (0x7544,0x188,0x49cc00),(0x7544,0x190,0x4206d0),(0x7544,0x1f4,0x4a6e00),
                                  (0x7544,0x2d8,0x49cc10),(0x7544,0x2c,0x4a8040)]:
            thunk=struct.unpack('<I',pe.get_data(table+slot,4))[0]-0x10000000
            code=pe.get_data(thunk,6);self.assertEqual(code[:2],b'\xff\x25')
            imported=imports[struct.unpack('<I',code[2:])[0]]
            self.assertEqual(export_addresses[imported.ordinal],target)
        for slot,target in [(0x28,0x4ad580),(0x2c,0x4af990),(0x3c,0x4cfdb0),(0x40,0x4cfdb0),(0x44,0x4ad470),(0x48,0x4ae660),
                            (0x50,0x4ad490),(0x58,0x4b0bb0),(0x5c,0x4af9b0),(0x70,0x4ad4b0),
                            (0x74,0x4ad4c0),(0x78,0x4aefd0),(0x7c,0x4b0d50),(0x80,0x4af5f0),
                            (0x84,0x4af810),(0x9c,0x4b0390),(0x108,0x4b0c80)]:
            thunk=struct.unpack('<I',pe.get_data(0x73e0+slot,4))[0]-0x10000000
            code=pe.get_data(thunk,6);self.assertEqual(code[:2],b'\xff\x25')
            self.assertEqual(export_addresses[imports[struct.unpack('<I',code[2:])[0]].ordinal],target)
        self.assertEqual(exe.get_data(0xb0d50,23),bytes.fromhex('568bf18d8ee80a0000e8c2bbfdff8bcee85be6ffff5ec3'))
        self.assertEqual(exe.get_data(0xad4b0,5),bytes.fromhex('8b01ff6078'))
        self.assertEqual(exe.get_data(0xad4c0,5),bytes.fromhex('8b01ff607c'))
        self.assertEqual(sha256(pe.get_data(0x4190,0xa7)).hexdigest(),'9f78725d2347997397f8f0900f3a0c56162cd9cae80b9b3073f56cd55c7988cd')
        self.assertEqual(sha256(pe.get_data(0x35f0,0x1cb)).hexdigest(),'03f6d9d7aa96544485ac9cc1660fafa1d600a45ccc54a9e333c4f1341ab6b247')
        # Original ENV installs these three opaque tables after each Lair ctor.
        init=pe.get_data(0x37d0,0x2cc)
        for rva in (0x7544,0x7534,0x7524):self.assertEqual(init.count(struct.pack('<I',0x10000000+rva)),2)

if __name__=='__main__':unittest.main()
