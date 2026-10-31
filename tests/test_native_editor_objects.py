"""Read-only evidence for Editor.env outline editing and Sprite_Surface_Above
(web/native-editor-objects.js) and XDrawPort::XDrawLine (web/native-draw-port-line.js)."""
from hashlib import sha256
from pathlib import Path
import os
import re
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
IB = 0x10000000


class EditorObjectsEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def u32(self, va):
        return struct.unpack('<I', self.pe.get_data(va - IB, 4))[0]

    def ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(va - IB, size), va)]

    def test_complete_bodies(self):
        for rva, size, digest in [
            (0x25a0, 0xc6d, '9be10bb0a1f03b0f164e285f842b95ee1fe84d328a86ac91562aa72529a88060'),  # RunClicks
            (0x32d0, 0x3a0, 'c4392f2064c9170ab92f432a574cc1bc1e4a44514bf36113aa2417b412a39f1c'),  # Draw
            (0x1a60, 0x17d, 'db2d0a18a64874d92f3cd777c57fca3c6d55fe066c00b377da866f9227d2b5bd'),  # Contains
            (0x1520, 0x5, '96bb05a9b4b1029fe7f666a311c7c16bed4d239a715c81b90e12ebf3a7657c4d'),
            (0x1530, 0x43, '03dc3e3f7185a20e419c2f57dc896767b42245d36acb523deabd6bad00ba1bcf'),
            (0x1580, 0x126, '82e62a6c7fc6bc1896427a79f86d79793a3b974962024c47cd3e3ac23658c25a'),
            (0x2340, 0x79, '4aedf79f834ff5b7d2a640f1736d79164fc8d06919c5ef2a0268549a289d4096'),
            (0x15150, 0xb5, 'c5efb2ecb65a6bbae844dbdc4a011fdddd8b10d5aac533d9e70f02c5cee9ee42'),
            (0x1990, 0x9c, '20b4ffa2e8e7b88a66c445088d27c89f184a99feae379ba461b038779bd26e18'),
            (0x2220, 0xa4, '5f85337dc491d8fddc460b2f06cc338bdf6497d7b40f84c24a5f4098a4e60426'),
            (0xede0, 0x61, '616020753bf94ca34ebeabab21ca9e6d274d8c9002c3a59260e556d035d043b5'),
            (0x1c80, 0x562, '9e5223c597fcc9a2ddede8de1696430201751b3cc061a1dac7f7fed2f547f93c'),  # placement
            (0x3e20, 0x262, '45354f604cf7b7ebc6903edfe9028d8a80b28c84a9c15ccdf5ce6bdfa60ffaed'),  # Above ctor
            (0x4090, 0x2b, '4566567bd3bb89c30423a09e429bc7b685a6c8a114d3eb5e37b480083f08ac0d'),
            (0x22e0, 0x5e, 'e7fcfcc9014698831c619b8cf6bc5cc5d5fbda6363a273fe3368ed0d3ceaf3ff'),
            (0x3c90, 0x1, 'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),
            (0x3e00, 0x15, '1e2dc2889b1a9ad1b61bd659e2a2d534c315bf2e0e8fb39e5c2204880513aacf'),
            (0x14a0, 0x3, 'e598d0c3ba86d917b177d7adde0556aa99bc355543c57aee0a3e50b684dd7e99'),
            (0x14f0, 0x3, 'dbd1a662565b07272069f88faadf4327acaf51b7d14f236c84c0a9679d07cef3'),
            (0xcf75, 0x54, '7d8824991b4cf62734aaf4097f438239425587f872336b8ed1c630345585ff35'),  # save row
            (0x16307, 0x87, 'f5e0f34a5200aeeae33f9205d02532c0476111fcc9f36c5606400ae67e4e5efa')]:
            self.assertEqual(sha256(self.pe.get_data(rva, size)).hexdigest(), digest, hex(rva))
        self.assertEqual(sha256(self.exe.get_data(0x67780, 0x46d)).hexdigest(), '7ecfdcb7cbcfd0d7b1a9d182e116321a189d6d8911b0b3e46b22afbad887da24')

    def test_destructors_are_the_outline_body(self):
        norm = lambda rows: [(m, re.sub(r'0x[0-9a-f]+', 'N', o)) for m, o in rows]
        base = self.ins(0x100016e0, 0x129)
        for va in (0x100040c0, 0x10003cd0):
            self.assertEqual(norm(self.ins(va, 0x129)), norm(base), hex(va))
        # 10003e20's unwind map: state0 ~XSmartObject(+3cc8) when most derived, state2 10003cd0.
        fi = 0x10021938
        self.assertEqual((self.u32(fi), self.u32(fi + 4)), (0x19930520, 3))
        umap = self.u32(fi + 8)
        self.assertEqual([struct.unpack('<iI', self.pe.get_data(umap + 8 * i - IB, 8)) for i in range(3)], [(-1, 0x1001ac80), (0, 0), (0, 0x1001ac9e)])
        self.assertEqual(self.ins(0x1001ac9e, 8), [('mov', 'ecx, dword ptr [ebp - 0x28]'), ('jmp', '0x10003cd0')])

    def test_tables(self):
        outline = {0x74: 0x32d0, 0x2e4: 0x14a0, 0x2e8: 0x1a60, 0x2f4: 0x14f0, 0x304: 0x2340, 0x308: 0x1520, 0x30c: 0x1530, 0x310: 0x1580}
        above = {**outline, 0: 0x4090, 0x300: 0x3c90, 0x304: 0x15150, 0x314: 0x3e00, 0x2d8: 0x1840, 0x2dc: 0x1380, 0x2e0: 0x13d0, 0x2fc: 0x1be0}
        for table, slots in [(0x1001d950, outline), (0x1001dce0, outline), (0x1001e3e0, above)]:
            for slot, rva in slots.items():
                self.assertEqual(self.u32(table + slot), IB + rva, (hex(table), hex(slot)))
        for host in (0x1001d91c, 0x1001dcac, 0x1001e3ac):
            self.assertEqual((self.u32(host), self.u32(host + 8)), (0x100025a0, 0x10003210))
        self.assertEqual(self.pe.get_data(0x3210, 1), b'\xc3')
        # vbtables: XSmartObject at +130+0x3b98 = +3cc8, Host at +0x894.
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1e700, 8)), (-0x130, 0x3b98))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1e6f8, 8)), (-4, 0x894))
        # The constructor publishes Sprite_Surface then Sprite_Surface_Above tables.
        ctor = self.ins(0x10003e20, 0x262)
        for op in [('mov', 'dword ptr [esi], 0x1001e060'), ('mov', 'dword ptr [esi], 0x1001e3e0'), ('mov', 'dword ptr [esi + 0x3cb8], 0xc'), ('mov', 'dword ptr [esi + 0x3cb0], 0xcd'),
                   ('push', '0x100248f8'), ('call', '0x10001c80'), ('call', 'dword ptr [edx + 0xbc]'), ('call', 'dword ptr [0x1001d504]'), ('call', 'dword ptr [0x1001d4cc]'), ('call', 'dword ptr [0x1001d4d4]')]:
            self.assertIn(op, ctor)

    def test_menu_205_and_command_rows(self):
        for t in self.exe.DIRECTORY_ENTRY_RESOURCE.entries:
            if t.id == 4:
                entry = next(e for e in t.directory.entries if e.id == 205)
        d = entry.directory.entries[0].data.struct
        data = self.exe.get_data(d.OffsetToData, d.Size).decode('utf-16le', 'replace')
        for text in ('Select This Area', 'Hangable', 'Gazeable', 'Delete This Area', 'Yes', 'No'):
            self.assertIn(text, data)
        # 15c30 jump tables: 0x4e6d (+3cc1 = 1), 0x4e6f/0x4e70 (+3cc0), 0x4e8a select, 0x4e86 delete.
        b = self.pe.get_data(0x16e7c, 11)
        self.assertEqual(self.u32(0x10016e64 + 4 * b[0x4e6d - 0x4e63]), 0x10016307)
        b = self.pe.get_data(0x16ea4, 0x88)
        got = {i + 0x4e6f: self.u32(0x10016e88 + 4 * x) for i, x in enumerate(b)}
        self.assertEqual((got[0x4e6f], got[0x4e70], got[0x4e86], got[0x4e8a]), (0x10016490, 0x10016516, 0x10016474, 0x10016594))
        # WM_MENUSELECT 16c5f: only five ids describe a row; all others close.
        b = self.pe.get_data(0x16f88, 0x85)
        rows = sorted(i + 0x4e6c for i, x in enumerate(b) if self.u32(0x10016f70 + 4 * x) != 0x10016dec)
        self.assertEqual(rows, [0x4e6c, 0x4e8b, 0x4eea, 0x4eeb, 0x4ef0])
        cmd = self.ins(0x1001683e, 0x7d)
        self.assertIn(('cmp', 'dword ptr [esi + 0xdd4], 0xc'), cmd)
        self.assertIn(('call', '0x10003e20'), cmd)

    def test_read_and_save_rows(self):
        # 1000d910's +d18 loop: PetzNew(0x3cd4), 10003e20(area, +d18, 0, 1), two 1-byte reads into +3cc0/+3cc1, +2e0.
        rd = self.ins(0x1000dd60, 0x80)
        self.assertIn(('push', '0x3cd4'), rd)
        self.assertIn(('call', '0x10003e20'), rd)
        self.assertIn(('add', 'eax, 0x3cc0'), rd) if ('add', 'eax, 0x3cc0') in rd else self.assertIn(('lea', 'ebx, [edi + 0x3cc0]'), rd)
        self.assertIn(('call', 'dword ptr [edx + 0x2e0]'), rd) if ('call', 'dword ptr [edx + 0x2e0]') in rd else self.assertTrue(any(o[1].endswith('+ 0x2e0]') for o in rd))
        save = self.ins(0x1000cf75, 0x54)
        self.assertEqual([op for op in save if op[0] == 'push'][:3], [('push', '1'), ('push', 'edx'), ('push', '1')])
        self.assertIn(('call', 'dword ptr [edx + 0x2dc]'), save)

    def test_gazeable_is_not_queried(self):
        # The Editor's region queries (1000e520, 1000e750, 1000e930) read +3cc1 of
        # the +d18 areas, never +3cc0: Gazeable is stored and saved but unused.
        for va, size in ((0x1000e520, 0x18e), (0x1000e750, 0x103), (0x1000e930, 0x265)):
            self.assertFalse([o for m, o in self.ins(va, size) if 'byte ptr' in o and '+ 0x3cc0]' in o], hex(va))
        self.assertIn(('mov', 'bl, byte ptr [esi + 0x3cc1]'), self.ins(0x1000e750, 0x103))


if __name__ == '__main__':
    unittest.main()
