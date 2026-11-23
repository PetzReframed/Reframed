"""Read-only evidence for the Editor's pages 7, 8, 11 and 16 (web/petz/native-editor-property-pages.js)."""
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
    (0x10011910, 0x21, '0a88839f2177082add4aaf7a3fabfbb6cce5f0c796f3ef37818d7890c20301d2'),  # pages 7 and 11: sound list of +c94
    (0x100119ff, 0xea, '61b0644e52b7c06fd2d993befce14da5724912dee4fea07ec52cecec07fb500f'),  # bounciness, Rollable, Growable arms
    (0x10011ae9, 0x101, 'a3e9d8c900a072f8b6d6619857f6c97ecab66a70f62b20325e0fd8db782ba83e'),  # page 16
    (0x10016aea, 0x89, 'f2a92de28af254ebd60ecd182aa8db4ef6ffd3af39c50aa08f5c6ee4d0117569'),  # WM_HSCROLL
    (0x10016bcf, 0x90, '368b7d92b3a1f54dc46dc77ec3736552b225741a410036f52dcf51663dab48c3'),  # WM_VSCROLL
    (0x10012dd0, 0x90, 'c4d916ae24aef19db16fe33a843b284bdd8cffa4ee128af25e9a148dd57097c0'),  # period label
    (0x10012f60, 0xd0, '6aaa2aa76b7df0da4fa0ecbb5e4a433e19b820e18f0268bc6167fc6a2f9aa306'),  # group buttons
    (0x1001697d, 0x13, '06739deaf7428c25456d19734f154b3016b0940acd5d49f127a6d24f0392e0b9'),  # their WM_COMMAND arm
]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class EditorPropertyPageEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def code(self, va, size):
        return [(i.address, i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(va - IB, size), va)]

    def test_complete_bodies(self):
        for va, size, digest in EDITOR:
            self.assertEqual(sha256(self.pe.get_data(va - IB, size)).hexdigest(), digest, hex(va))

    def test_page_table(self):
        # 10011c7c: page 7 and 11 enter at 10011910, page 8 at 10011a05 (past the CheckDlgButton reload at 100119ff),
        # page 16 at 10011ae9.
        table = struct.unpack('<21I', self.pe.get_data(0x11c7c, 84))
        self.assertEqual((table[7], table[8], table[11], table[16]), (0x10011910, 0x10011a05, 0x10011910, 0x10011ae9))
        arms = self.code(0x100119ff, 0xea)
        self.assertEqual(arms[0][1:], ('mov', 'ebx, dword ptr [0x1001d7d4]'))  # CheckDlgButton
        self.assertEqual(sum(1 for a in self.code(0x10011910, 0x21) + arms if a[1:] == ('cmp', 'dword ptr [esi + 0xdd4], 0xb')), 3)

    def test_divisions(self):
        # Bounciness: (+fe4 * +c90) / 101 (magic 0x288df0cb, sar 4); periods: (+d74[+f04] * (+f0c - 1)) / 100 (0x51eb851f, sar 5).
        for va, size, magic, shift in [(0x100119ff, 0xea, '0x288df0cb', '4'), (0x10016aea, 0x89, '0x288df0cb', '4'),
                                       (0x10011ae9, 0x101, '0x51eb851f', '5'), (0x10016bcf, 0x90, '0x51eb851f', '5'),
                                       (0x10012dd0, 0x90, '0x51eb851f', '5')]:
            ops = [a[1:] for a in self.code(va, size)]
            self.assertIn(('mov', f'eax, {magic}'), ops, hex(va))
            self.assertIn(('sar', f'edx, {shift}'), ops, hex(va))

    def test_routing(self):
        # 0x4f8..0x4fb are rows 12..15 of the byte table 10016f60 (ids from 0x4ec), arm 3: 1001697d -> 10012f60.
        self.assertEqual(list(self.pe.get_data(0x16f60 + 12, 4)), [3, 3, 3, 3])
        self.assertEqual(struct.unpack('<I', self.pe.get_data(0x16f4c + 12, 4))[0], 0x1001697d)
        self.assertIn((0x10016986, 'call', '0x10012f60'), self.code(0x1001697d, 0x13))
        # 10012f60 stores the old group (1000f910(page, 0)) before +f04 changes, and ends with 10012dd0(hwnd, 0, 0).
        body = self.code(0x10012f60, 0xd0)
        calls = [a for a in body if a[1] == 'call' and a[2].startswith('0x')]
        self.assertEqual([c[2] for c in calls], ['0x1000f910', '0x10012dd0'])
        # The label copies use mystring(const mystring &) (ordinal 7040, IAT 1001d758) and free it (IAT 1001d1ac).
        for va, size in [(0x10011ae9, 0x101), (0x10016bcf, 0x90), (0x10012dd0, 0x90)]:
            ops = [a[1:] for a in self.code(va, size)]
            self.assertIn(('call', 'dword ptr [0x1001d758]'), ops)
            self.assertIn(('call', 'dword ptr [0x1001d1ac]'), ops)

    def test_page16_trackbar_is_vertical(self):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        entry = next(e for t in exe.DIRECTORY_ENTRY_RESOURCE.entries if t.id == 5 for e in t.directory.entries if e.id == 268)
        data = entry.directory.entries[0].data.struct
        blob = exe.get_data(data.OffsetToData, data.Size)
        name = 'msctls_trackbar32'.encode('utf-16le')
        at = blob.index(name)
        # DLGITEMTEMPLATEEX: helpID, exStyle, style, x, y, cx, cy, id (DWORD), then the class name.
        style, = struct.unpack_from('<I', blob, at - 16)
        control, = struct.unpack_from('<I', blob, at - 4)
        self.assertEqual((control, style & 2), (0x4f1, 2))  # TBS_VERT: WM_VSCROLL


if __name__ == '__main__':
    unittest.main()
