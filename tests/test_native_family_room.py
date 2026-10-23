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

if __name__=='__main__':unittest.main()
