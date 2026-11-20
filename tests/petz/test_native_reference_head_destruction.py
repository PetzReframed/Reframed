from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeReferenceHeadDestructionTests(unittest.TestCase):
    def test_complete_head_body_and_single_base_unwind(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        def read(address, size):
            offset = pe.rva_offset(address - 0x400000, size)
            return pe.data[offset:offset + size]
        self.assertEqual(sha256(read(0x4058d0, 111)).hexdigest(),
                         'f9c83992319f5c3406a50b0a2d953744ca4ccf95e1fca13a301c5a1e7346d947')
        self.assertEqual(sha256(read(0x594810, 18)).hexdigest(),
                         'f760066d6eb7f635461a34716d4dde71fe933936855ec78e8001617b35b88a3f')
        self.assertEqual(struct.unpack('<III', read(0x5d7c00, 12)), (0x19930520, 1, 0x5d7c20))
        self.assertEqual(struct.unpack('<IIII', read(0x5b75e0, 16)),
                         (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        self.assertEqual(struct.unpack('<IIII', read(0x5b1524, 16)),
                         (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        self.assertEqual(struct.unpack('<IIII', read(0x5bdcf4, 16)),
                         (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        self.assertEqual(struct.unpack('<IIII', read(0x5ba188, 16)),
                         (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        # ScriptSprite references share the same releasing slot 0.
        self.assertEqual(struct.unpack('<IIII', read(0x5aa8d0, 16)),
                         (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        # Pet +4ac0 is XTSmartPtr<Sprite_Dirt*>; head teardown invokes its unlink,
        # not its deleting destructor, and leaves the embedded client allocated.
        self.assertEqual(struct.unpack('<4I', read(0x5b9c78, 16)),
                         (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        self.assertEqual(struct.unpack('<I', read(0x5b9c74, 4))[0], 0x5ce170)
        self.assertEqual(struct.unpack('<I', read(0x5ce17c, 4))[0], 0x649cd0)
        self.assertEqual(read(0x649cd8, 40).split(b'\0')[0],
                         b'.?AV?$XTSmartPtr@PAVSprite_Dirt@@@@')
        self.assertEqual(sha256(read(0x406470, 47)).hexdigest(),
                         '558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e')
        self.assertEqual(read(0x4098f0, 1), b'\xc3')
        self.assertEqual(struct.unpack('<iI', read(0x5d7c20, 8)), (-1, 0x594810))
        self.assertEqual(0x594818 + struct.unpack('<i', read(0x594814, 4))[0], 0x4acbf0)
