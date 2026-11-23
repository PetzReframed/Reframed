"""Read-only evidence for the Editor's Browse hook (web/petz/native-editor-browse-hook.js): 100170c0 -> 10014500, its
template 250 and IsJPG 436160."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
IB = 0x10000000


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class EditorBrowseHookEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'), fast_load=True)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(va - IB, size), va)]

    def test_complete_bodies(self):
        for va, size, digest in [(0x10014500, 0x7ca, '62b4134695d8f780188eb2ef82456a9600a88609e1f3b2a49eea5cb6cd202273'),
                                 (0x100170c0, 0xa0, 'de0a9dafbe38237c8a71ada9696dcab1221e0e5b54b1cd6dd983d9acffa1e15d')]:
            self.assertEqual(sha256(self.pe.get_data(va - IB, size)).hexdigest(), digest, hex(va))
        self.assertEqual(sha256(self.exe.get_data(0x436160 - 0x400000, 0x4d)).hexdigest(), '59c15ac8bf9095926018201c26a8dfccb006ef2fb507972016733f0148f1694d')

    def test_literals(self):
        self.assertEqual(struct.unpack('<I', self.pe.get_data(0x24168, 4))[0], 0x1002432c)
        self.assertEqual(self.pe.get_data(0x2432c, 29), b'Playscene Editor Preview BMP\x00')
        # Browse 10013cb0 stores the hook and template 0xfa in its OPENFILENAMEA (the only reference to 100170c0).
        browse = self.ins(0x10013cb0, 0x760)
        self.assertIn(('mov', 'dword ptr [esp + 0x6c], 0x100170c0'), browse)
        # IsJPG compares strrchr(path, '.') with ".jpg" (4) and ".jpeg" (5), ignoring case.
        self.assertEqual(self.exe.get_data(0x63e1b0 - 0x400000, 6), b'.jpeg\x00')
        self.assertEqual(self.exe.get_data(0x63e1b8 - 0x400000, 5), b'.jpg\x00')

    def test_rows(self):
        hook = self.ins(0x10014500, 0x7ca)
        for row in [('cmp', 'eax, 0x4e'), ('sub', 'eax, 0x110'), ('cmp', 'word ptr [esp + 0x1a8], 0x4cf'),
                    ('push', '0x55f'), ('push', '0x480'), ('push', '0x204e'), ('push', '0x204d'), ('push', '0x7c8a'),
                    ('push', '0x10024e28'), ('push', '0x104'), ('mov', 'byte ptr [esp + 0x38], 1')]:
            self.assertIn(row, hook)
        # PaintDIBToDlgItemHANDLE(+f4c, hwnd, dc, 0x55f, 1, 2): pushed right to left.
        paint = hook[hook.index(('push', '2')):][:4]
        self.assertEqual(paint, [('push', '2'), ('push', '1'), ('push', '0x55f'), ('push', 'ecx')])


if __name__ == '__main__':
    unittest.main()
