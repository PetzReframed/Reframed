"""Read-only evidence for the path's flying bitmap (web/petz/native-editor-path-sprite.js and web/petz/native-x87-math.js):
Sprite_StaticBMP, Sprite_Path::UpdateBMPSprite 100069c0 and InsertPtAt's sprite branch."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
IB = 0x10000000
EDITOR = [
    (0x100052d0, 0x386, '2715277cd185bb2849381322ac3a38c29ed4e93324ba05607f61aa51b2db169c'),  # Sprite_StaticBMP constructor
    (0x10005660, 0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # GetClassID
    (0x10005670, 0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +1e4
    (0x10005680, 0x2b, 'e7c30cfb23970d701d385d8273065a85147340199e99d68ba41e61d57ea80c95'),  # deleting destructor
    (0x100056f0, 0xd2, '4b2b9f8617c582813675314b2d9b2d2421db1bb8e488b9f79d3d3138217ee078'),  # destructor
    (0x100057d0, 0x42, 'eb90cdfcae3e909113693bd086fe0bf737e60f70028c3141ff1c7f490a5d5e3b'),  # Draw
    (0x100069c0, 0xd84, '0f67321c740221661af16f037d4db4546db4040c46de07556874866f922f90fb'),  # UpdateBMPSprite with its jump tables
    (0x100067d0, 0x1db, 'abc4eb207e93d32c70b05290ed96d66b26cc833558e2ab46a44c4a91ab12bd9c'),  # InsertPtAt
    (0x10005d1e, 0x20, '8c6370f26f47fbb309ee68eca47ca6a9055c15857d25dbce2acd6993bf2b8873'),  # path destructor sprite branch
    (0x100142f5, 0x16, 'fdad105d173ab9078ea5287870797720def2ccf00c3113e3f5beaef7ff2ebe1b'),  # Browse page-14 sprite deletion
    (0x10019900, 0x75, '21204152f6253b6b680711544d8399871339e89577e39635a60a8a4416de2b7e'),  # 10019900 rounding
    (0x100185a0, 0x33, '80ccfdb20087dd68fcedfb0cb0737bd8a8f0692e414d779296c6aa7f41ba9c87'),  # rect offset
    (0x1001f810, 0x20, 'a4c2c06d2d0f46d49c2ab297ddae773b7f3a1df83b3eda8a2b78ed6e330adc2c'),  # constants 0.5, 0, 5, 0.02
]
EXE = [
    (0x59461c, 0x15, 'd9bb85668c55d05557c979def6ae22fba837d1d09f24c358983d1c79ce0b6036'),  # _controlfp(_PC_53, _MCW_PC)
]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class EditorPathSpriteEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'), fast_load=True)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def u32(self, va):
        return struct.unpack('<I', self.pe.get_data(va - IB, 4))[0]

    def ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(va - IB, size), va)]

    def test_complete_bodies(self):
        for va, size, digest in EDITOR:
            self.assertEqual(sha256(self.pe.get_data(va - IB, size)).hexdigest(), digest, hex(va))
        for va, size, digest in EXE:
            self.assertEqual(sha256(self.exe.get_data(va - 0x400000, size)).hexdigest(), digest, hex(va))

    def test_static_bmp_tables(self):
        # Only +0, +74, +188 and +1e4 differ from AlpoSprite's; the vbtables give the base +3c78.
        self.assertEqual([self.u32(0x1001f190 + s) for s in (0, 0x74, 0x188, 0x1e4)], [0x10005680, 0x100057d0, 0x10005660, 0x10005670])
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1f470, 8)), (-0x130, 0x3b48))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1f468, 8)), (-4, 0x844))
        self.assertEqual(self.pe.get_data(0x24a68, 18), b'Static BMP Sprite\x00')
        # The launch allocates 0x3c84 and passes (names +3ccc, 0) or, on page 22, (0, memories +3cd8).
        self.assertEqual(self.ins(0x10006ac7, 5), [('push', '0x3c84')])
        self.assertEqual(self.ins(0x10006b17, 0x12), [('push', 'ebx'), ('lea', 'edx, [esi + 0x3cd8]'), ('push', 'esi'), ('push', 'edx'), ('push', '0'), ('mov', 'ecx, eax'), ('call', '0x100052d0')])

    def test_x87_sequences(self):
        # The flight multiplies the FCOS/FSIN results in the register; the launch stores them first.
        self.assertEqual(self.ins(0x10006e51, 0x21), [('fld', 'qword ptr [esp + 0x1c]'), ('fcos', ''), ('fmul', 'st(1)'), ('fiadd', 'dword ptr [edi]'), ('call', '0x10019db0'),
                                                      ('fld', 'qword ptr [esp + 0x1c]'), ('fsin', ''), ('mov', 'ebx, eax'), ('fmul', 'st(1)'), ('fiadd', 'dword ptr [edi + 4]'), ('call', '0x10019db0')])
        self.assertEqual(self.ins(0x10006cc9, 6), [('fld', 'qword ptr [esp + 0x1c]'), ('fcos', '')])
        self.assertEqual(self.ins(0x10006cf1, 0xe), [('fstp', 'qword ptr [esp + 0x24]'), ('fld', 'qword ptr [esp + 0x1c]'), ('fsin', ''), ('fstp', 'qword ptr [esp + 0x1c]')])
        self.assertEqual(self.ins(0x10006dd6, 2), [('fpatan', '')])
        self.assertEqual(struct.unpack('<4d', self.pe.get_data(0x1f810, 32)), (0.5, 0.0, 5.0, 0.02))


if __name__ == '__main__':
    unittest.main()
