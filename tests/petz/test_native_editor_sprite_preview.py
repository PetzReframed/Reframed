"""Read-only evidence for the Editor's page-5/6 sprite previews (web/petz/native-editor-media.js)."""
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
    (0x100130d0, 0x3c8, '0b0797848dedbca22977b5bde2cce2a7edb123a377690ceb4009c85b877295a7'),  # combo preview
    (0x10011931, 0xd4, '5d71021ad8c67170a308f020e4b10084de9657132c12c4dd1a0befb993fc2b2d'),  # page 5 and 6 setup arms
    (0x10013aaa, 0x10a, '80b4b383cc2240d6ee9e7ad7420e55f83bef1f58b896c9ba32fd3002e8db02da'),  # paint's sprite branch
    (0x100167e7, 0x15, '7deb49c458447aeb313a627fb0c9a823b7f40bee7cad0a52a5b204b5c287208b'),  # WM_COMMAND combo arm
    (0x10016f2c, 0x1d, 'be67e434bcd0ad97ba225633d4f5167cf3b428bfb2d6386ae0ef39548e9cfbe4'),  # its jump and byte tables
]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class EditorSpritePreviewEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def test_complete_bodies(self):
        for va, size, digest in EDITOR:
            self.assertEqual(sha256(self.pe.get_data(va - IB, size)).hexdigest(), digest, hex(va))

    def test_data(self):
        self.assertEqual(self.pe.get_data(0x24d2c, 4), b'%c1\x00')
        self.assertEqual(self.pe.get_data(0x24d30, 5), b'\x00SDG\x00')
        self.assertEqual(self.pe.get_data(0x24d54, 6), b'\x00CDSW\x00')
        self.assertEqual(self.pe.get_data(0x24de8, 30), b'\\Art\\Sprites\\Foot\\Foot_%s.spr\x00')
        self.assertEqual(self.pe.get_data(0x24e08, 30), b'\\Art\\Sprites\\Hole\\Hole_%s.spr\x00')

    def test_routing(self):
        # 0x4da and 0x4e5 (ids 0x4da + 0 and + 11) take arm 0, 100167e7: 100130d0(hwnd, wParam, lParam, 0).
        index = self.pe.get_data(0x16f3c, 13)
        self.assertEqual((index[0], index[11]), (0, 0))
        self.assertEqual(struct.unpack('<I', self.pe.get_data(0x16f2c, 4))[0], 0x100167e7)
        arm = [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(0x167e7, 0x15), 0x100167e7)]
        self.assertEqual(arm[:6], [('mov', 'eax, dword ptr [esp + 0x48]'), ('push', '0'), ('push', 'edi'), ('push', 'ecx'), ('push', 'eax'), ('mov', 'ecx, esi')])
        # Page setup table 10011c7c: page 5 is 10011931, page 6 10011998; each calls 100130d0(hwnd, id, 0, 1).
        table = struct.unpack('<21I', self.pe.get_data(0x11c7c, 84))
        self.assertEqual((table[5], table[6]), (0x10011931, 0x10011998))
        calls = [i.address for i in self.md.disasm(self.pe.get_data(0x11931, 0xd4), 0x10011931) if i.mnemonic == 'call' and i.op_str == '0x100130d0']
        self.assertEqual(calls, [0x10011986, 0x100119ed])
        # The hole arm pushes event 0x35 (PushEventToAllPetz) and the footprint arm does not.
        body = [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(0x130d0, 0x3c8), 0x100130d0)]
        self.assertEqual(body.count(('push', '0x35')), 1)
        self.assertIn(('ret', '0x10'), body)


if __name__ == '__main__':
    unittest.main()
