"""Read-only evidence for Editor.env outline editing and Sprite_Surface_Above
(web/petz/native-editor-objects.js) and XDrawPort::XDrawLine (web/petz/native-draw-port-line.js)."""
from hashlib import sha256
from pathlib import Path
import os
import re
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
IB = 0x10000000


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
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

    def test_mousehole_bodies_and_tables(self):
        for rva, size, digest in [
            (0x4980, 0x402, '57f19f08c2836f5958b91e9911f661fe75e311523cb5d38006cb5059f92dcd0e'),  # Mousehole ctor
            (0x51c0, 0x10e, 'db7f0939ba402a8d2ae4fa47b435b0f04bb8446a463b4cb7d636f9c0b6244bd7'),  # ComputeBounds
            (0x4d90, 0x2b, '2915109ddd1bb0fa931d7797168edc337d407346f2fa147e86ba88e1b8ca59a4'),   # deleting dtor
            (0x4dc0, 0x2c, '6dffeffb5bd6f6274e4c65ce632b8df91bce23f8883c129455a8a30388343178'),   # Editor Lair deleting dtor
            (0x4df0, 0x3c1, '6037ebb7fd03c66fa2e0b2b9a0630cc9bc90ba8643952672b502af25103a2a47'),  # Mousehole dtor
            (0x1500, 0x14, 'c5ffc2516599af6cadefc61d2bfc9924c6d7dd906576b17b2a2deb6aed6bd681'),   # +300
            (0x167a6, 0x41, 'cf224473f3d46fb75ae8ed994d6d295c23eddba50c3d42e26d4dd1d105e6f6de'),  # dialog 0x4df
            (0xdb1d, 0x58, 'cea3ba44197afc517b70c71dfd44012d2fb0b66e8fc515b0df8564478d3a79d3'),   # read row
            (0x18770, 0x8e, 'f2a044f6e929b26c269f848e30a80852866cfdab038063313db28441d7e52174'),  # Lair vector reserve
            (0x18800, 0x4, '7ed5612691f8f84d507fd18bfd533d0cc156e424e4ad9b424b57030d9c0162f6'),
            (0x18810, 0x11, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'),
            (0x18840, 0x28, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72')]:
            self.assertEqual(sha256(self.pe.get_data(rva, size)).hexdigest(), digest, hex(rva))
        # Only the destructor and ComputeBounds differ from the Outline table; the
        # popup is the base 10002340 and +300 is 10001500 (+2fc into a temporary).
        outline, mousehole = 0x1001d950, 0x1001ede4
        diff = {slot: self.u32(mousehole + slot) for slot in range(0, 0x314, 4) if self.u32(mousehole + slot) != self.u32(outline + slot)}
        self.assertEqual(diff, {0: 0x10004d90, 0x2fc: 0x100051c0})
        self.assertEqual((self.u32(0x1001edb0), self.u32(0x1001edb8)), (0x100025a0, 0x10003210))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1f100, 8)), (-0x130, 0x3b98))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1f0f8, 8)), (-4, 0x894))
        # Member/head adjustors jump to the deleting destructor.
        self.assertEqual(self.ins(0x10019a20, 11), [('sub', 'ecx, 0x364c'), ('jmp', '0x10004d90')])
        self.assertEqual(self.ins(0x10019a30, 11), [('sub', 'ecx, 0x3cc8'), ('jmp', '0x10004d90')])
        # The Editor's Sprite_Lair subclass (1eaac/1ea9c/1ea8c) deletes as every Lair:
        # 4e85f0, ~XSmartObject(+3c60), PetzDelete.
        self.assertEqual(self.u32(0x1001eaac), 0x10004dc0)
        self.assertIn(('lea', 'ecx, [esi + 0x3c60]'), self.ins(0x10004dc0, 0x2c))

    def test_mousehole_constructor(self):
        ctor = self.ins(0x10004980, 0x402)
        for op in [('mov', 'dword ptr [esi + 0x3cc4], ecx'), ('mov', 'dword ptr [esi], 0x1001ede4'), ('mov', 'dword ptr [esi + 0x3430], 0x1001edb0'),
                   ('mov', 'dword ptr [esi + 0x364c], 0x1001eda0'), ('mov', 'dword ptr [eax + esi + 0x130], 0x1001ed90'), ('mov', 'dword ptr [esi + 0x3cc0], ebx'),
                   ('mov', 'byte ptr [esi + 0x3c60], 1'), ('mov', 'byte ptr [esi + 0x3c61], 1'), ('mov', 'byte ptr [esi + 0x3c62], 0'), ('mov', 'byte ptr [esi + 0x3c63], 0'),
                   ('mov', 'dword ptr [esi + 0x3cb0], 0xca'), ('mov', 'dword ptr [esi + 0x3cb8], 0xb'), ('mov', 'eax, 0x64'), ('mov', 'edx, 0x8c'),
                   ('call', 'dword ptr [edx + 0xbc]'), ('call', '0x10001c80'), ('push', '0x3c6c'), ('call', 'dword ptr [0x1001d530]'),
                   ('mov', 'dword ptr [edi], 0x1001eaac'), ('mov', 'dword ptr [edi + 0x364c], 0x1001ea9c'), ('mov', 'dword ptr [edi + 0x3c60], 0x1001ea8c'),
                   ('push', '0x3e8'), ('call', 'dword ptr [edi + 0x2d8]'), ('call', '0x10018770'), ('call', 'dword ptr [eax + 0x14]'),
                   ('push', '0x100249d4'), ('push', '0xfa0'), ('call', 'dword ptr [edi + 0x1f4]'), ('call', 'dword ptr [edi + 0x2fc]'), ('call', '0x10001990'),
                   ('call', 'dword ptr [0x1001d504]'), ('call', 'dword ptr [0x1001d4cc]'), ('call', 'dword ptr [0x1001d4d4]'),
                   ('push', '9'), ('push', '-8'), ('call', 'dword ptr [eax + 0x2c]'), ('call', 'dword ptr [0x1001d0d8]'), ('ret', '0x14')]:
            self.assertIn(op, ctor)
        self.assertEqual(self.pe.get_data(0x249d4, 13), b'Lair_Outline\0')
        # Imports: 1d530 Sprite_Lair::Sprite_Lair (ordinal 725), 1d0d8 AlpoSprite::SetDrawRect (6123).
        ords = {i.address: i.ordinal for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports} if hasattr(self.pe, 'DIRECTORY_ENTRY_IMPORT') else None
        if ords is None:
            self.pe.parse_data_directories()
            ords = {i.address: i.ordinal for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        self.assertEqual((ords[0x1001d530], ords[0x1001d0d8], ords[0x1001d4e0], ords[0x1001d4dc]), (725, 6123, 4708, 408))
        # Unwind 10021a28: state0 ~XSmartObject(+3cc8), state1 Outline dtor 100016e0, state2 frees the Lair allocation.
        self.assertEqual([struct.unpack('<iI', self.pe.get_data(self.u32(0x10021a28 + 8) + 8 * i - IB, 8)) for i in range(3)], [(-1, 0x1001ad70), (0, 0x1001ad94), (1, 0x1001ad9f)])
        self.assertEqual(self.ins(0x1001ad94, 11), [('mov', 'ecx, dword ptr [ebp - 0x440]'), ('jmp', '0x100016e0')])
        self.assertEqual(self.ins(0x1001ad9f, 13)[-2], ('call', '0x10017b00'))
        # 100051c0: Outline bounds (+-9), then the Lair rect is the bounds less 8, at least 1x1.
        cb = self.ins(0x100051c0, 0x10e)
        for op in [('push', '9'), ('lea', 'edi, [esi + 8]'), ('sub', 'eax, 8'), ('add', 'edx, 8'), ('sub', 'ecx, 8'), ('inc', 'edi'), ('inc', 'edx'),
                   ('mov', 'ecx, dword ptr [ecx + 0x3cc0]'), ('call', 'dword ptr [edx + 0x2c]'), ('ret', '4')]:
            self.assertIn(op, cb)

    def test_mousehole_dialog_read_and_save_rows(self):
        # 16789: id-0x4da, table 16f3c/16f2c; 0x4df (index 5) is New Mousehole.
        b = self.pe.get_data(0x16f3c, 13)
        self.assertEqual(self.u32(0x10016f2c + 4 * b[5]), 0x100167a6)
        new = self.ins(0x100167a6, 0x41)
        self.assertEqual([o for m, o in new if m == 'push'], ['0x3cd4', '1', '1', 'ecx', 'edx', 'esi'])
        self.assertIn(('lea', 'ecx, [esi + 0xd00]'), new)
        self.assertIn(('lea', 'edx, [esi + 0x680]'), new)
        self.assertIn(('call', '0x10004980'), new)
        # 15c30 unwind 10022ac8: state 4 (the Mousehole allocation) is 10017b00 (PetzDelete).
        umap = self.u32(0x10022ac8 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap + 8 * 4 - IB, 8)), (-1, 0x1001bf8b))
        self.assertEqual(self.ins(0x1001bf8b, 10)[2], ('call', '0x10017b00'))
        # Menu 202: Select (0x4e8a, 16594) and Delete (0x4e51, 15fe7 range -> 16474).
        for t in self.exe.DIRECTORY_ENTRY_RESOURCE.entries:
            if t.id == 4:
                entry = next(e for e in t.directory.entries if e.id == 202)
        d = entry.directory.entries[0].data.struct
        data = self.exe.get_data(d.OffsetToData, d.Size)
        self.assertIn('Select This Mousehole'.encode('utf-16le'), data)
        self.assertIn('Delete This Mousehole'.encode('utf-16le'), data)
        self.assertIn(struct.pack('<H', 0x4e8a), data)
        self.assertIn(struct.pack('<H', 0x4e51), data)
        cmd = self.ins(0x10015fe7, 0x18)
        self.assertEqual(cmd[:4], [('cmp', 'edi, 0x4e4f'), ('jl', '0x10016e4d'), ('cmp', 'edi, 0x4e51'), ('jle', '0x10016474')])
        # 1000d910's +d00 loop: PetzNew(0x3cd4), 10004980(area, +680, +d00, 0, 1), StreamIn +2e0.
        rd = self.ins(0x1000db1d, 0x58)
        self.assertEqual([o for m, o in rd if m == 'push'][:6], ['0x3cd4', '1', '0', 'edx', 'ecx', 'ebx'])
        self.assertIn(('lea', 'edx, [ebx + 0xd00]'), rd)
        self.assertIn(('lea', 'ecx, [ebx + 0x680]'), rd)
        self.assertIn(('call', 'dword ptr [edx + 0x2e0]'), rd)
        # 1000cd50's +d00 row: the count, then each object's StreamOut +2dc only.
        save = self.ins(0x1000ce85, 0x3a)
        self.assertIn(('mov', 'eax, dword ptr [ebx + 0xd04]'), save)
        self.assertIn(('mov', 'ecx, dword ptr [ebx + 0xd00]'), save)
        self.assertEqual([o for m, o in save if m == 'call'], ['esi', 'dword ptr [edx + 0x2dc]'])

    def test_mousehole_destructor(self):
        dt = self.ins(0x10004df0, 0x3c1)
        for op in [('mov', 'dword ptr [ebp], 0x1001ede4'), ('mov', 'cl, byte ptr [eax + 0x2d]'), ('mov', 'esi, dword ptr [ebp + 0x3cc4]'), ('cmp', 'eax, 1'),
                   ('add', 'eax, 0x2ac'), ('add', 'eax, -0xa'), ('sar', 'eax, 2'), ('and', 'eax, 0x80000001'), ('sub', 'eax, 0x14'), ('add', 'eax, 0x14'),
                   ('call', '0x10018800'), ('call', '0x10018840'), ('call', '0x10019980'), ('add', 'eax, 0x4c'), ('mov', 'ecx, dword ptr [esi + 0x3d60]'),
                   ('call', 'dword ptr [edx + 0x4ac]'), ('mov', 'dword ptr [esi + 0x3d60], eax'), ('push', '1'), ('call', 'dword ptr [eax]'), ('mov', 'dword ptr [ebp + 0x3cc0], esi'),
                   ('mov', 'dword ptr [ebp], 0x1001d950'), ('call', '0x10017920'), ('ret', '')]:
            self.assertIn(op, dt)
        self.assertEqual(sum(1 for op in dt if op == ('call', 'dword ptr [0x1001d0ac]')), 2)  # rand: offscreen side, once per mouse
        self.assertEqual(sum(1 for op in dt if op == ('call', '0x10019d5a')), 2)  # dynamic_cast<MouseSprite*>
        self.assertEqual(self.pe.get_data(0x249e8 + 8, 16), b'.?AVMouseSprite@')
        self.pe.parse_data_directories()
        ords = {i.address: i.ordinal for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        # Match::Match 415, MiceMatch vtable 1964, Match::ScreenList 6020, XSmartObject() 1012.
        self.assertEqual((ords[0x1001d548], ords[0x1001d544], ords[0x1001d540], ords[0x1001d53c]), (415, 1964, 6020, 1012))
        # 10017920 is the Outline destructor's diagnostic: dprintf RET with two conditional rand draws.
        diag = self.ins(0x10017920, 0x85)
        self.assertEqual(sum(1 for op in diag if op == ('call', 'dword ptr [0x1001d0ac]')), 2)
        self.assertIn(('call', '0x10001810'), diag)

    def test_editor_lair_list_for_mice(self):
        # Editor Area +d0 is the imported Area::GetLairList (ordinal 4592, 4ad550: +680);
        # +e8 (1000b420) is true while the +d00 mousehole vector is not empty.
        thunk = self.u32(0x100202dc + 0xd0)
        self.assertEqual(self.pe.get_data(thunk - IB, 2), b'\xff\x25')
        self.pe.parse_data_directories()
        ords = {i.address: i.ordinal for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        self.assertEqual(ords[self.u32(thunk + 2)], 4592)
        self.assertEqual(self.u32(0x100202dc + 0xe8), 0x1000b420)
        # +e4 imports Area::GetHasCockroaches (ordinal 4438, exe 4b2670: xor al,al; ret).
        thunk = self.u32(0x100202dc + 0xe4)
        self.assertEqual((self.pe.get_data(thunk - IB, 2), ords[self.u32(thunk + 2)]), (b'\xff\x25', 4438))
        self.assertEqual(self.exe.get_data(0xb2670, 3), b'\x32\xc0\xc3')
        # +bc imports DownloadArea::GetHorizonAt (ordinal 4462, exe 4afd20); the frame
        # constraints read it for a mouse's ground. +10c is a local body (1000ee80).
        thunk = self.u32(0x100202dc + 0xbc)
        self.assertEqual((self.pe.get_data(thunk - IB, 2), ords[self.u32(thunk + 2)]), (b'\xff\x25', 4462))
        self.exe.parse_data_directories()
        self.assertEqual({s.ordinal: s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}[4462], 0xafd20)
        self.assertEqual(self.u32(0x100202dc + 0x10c), 0x1000ee80)
        self.assertEqual(self.ins(0x1000b420, 0xe), [('mov', 'edx, dword ptr [ecx + 0xd04]'), ('xor', 'eax, eax'), ('test', 'edx, edx'), ('setne', 'al'), ('ret', '')])

    def test_new_area_allocation_is_eh_state_3(self):
        # 1683e's Above arm: PetzNew(0x3cd4) into [esp+0x48], state 3, then 10003e20(area, +d18, 1, 1).
        cmd = self.ins(0x10016881, 0x35)
        self.assertEqual(cmd[:8], [('push', '0x3cd4'), ('call', 'dword ptr [0x1001d1b0]'), ('add', 'esp, 4'), ('mov', 'dword ptr [esp + 0x48], eax'),
                                   ('test', 'eax, eax'), ('mov', 'dword ptr [esp + 0x40], 3'), ('je', '0x10016e4d'), ('push', '1')])
        self.assertIn(('call', '0x10003e20'), cmd)
        # 15c30 unwind 10022ac8: state 3 (1001bfa1) deletes that allocation with 10017b00.
        umap = self.u32(0x10022ac8 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap + 8 * 3 - IB, 8)), (-1, 0x1001bfa1))
        self.assertEqual(self.ins(0x1001bfa1, 11), [('mov', 'eax, dword ptr [ebp + 4]'), ('push', 'eax'), ('call', '0x10017b00'), ('pop', 'ecx'), ('ret', '')])

    def test_outline_candidate_slots_are_the_exe_alpo_bodies(self):
        # Mice query scene candidates through +68 and +18c. Every Editor outline
        # root (Outline, Horizon, Surface_Above, Mousehole) jumps to the imported
        # XSprite::GetShouldIBeDeleted (4883) and AlpoSprite::GetAdjValue (4111).
        self.pe.parse_data_directories()
        ords = {i.address: i.ordinal for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        for root in (0x1001d950, 0x1001dce0, 0x1001e3e0, 0x1001ede4):
            for slot, ordinal in ((0x68, 4883), (0x18c, 4111)):
                thunk = self.u32(root + slot)
                self.assertEqual(self.pe.get_data(thunk - IB, 2), b'\xff\x25', hex(root))
                self.assertEqual(ords[self.u32(thunk + 2)], ordinal, hex(root))

    def test_ledge_bodies_and_tables(self):
        for rva, size, digest in [
            (0x7a80, 0x3fa, '293d0be77c56f7d9cf3595e664db0dad2f8e59603ab9874a5ed90fdb0b41ce8d'),   # Sprite_Ledge ctor
            (0x8080, 0x10f, 'a46ebb5d3174c6d23c7c853f56ba72c20664f9bc6906ff633882d80ca591248d'),   # ComputeBounds
            (0x7ea0, 0x2b, '4566567bd3bb89c30423a09e429bc7b685a6c8a114d3eb5e37b480083f08ac0d'),    # deleting dtor
            (0x7e80, 0x20, 'b0ca0855c6775f4de856f521e0a2573c2cca3983d02348f5d1db39507c9aeaf6'),    # Editor Ledge +8
            (0x7ed0, 0x1a5, '34c00cf69d19d6918302603e7a9811e57f6d7be834cf3e31bdef530595436528'),   # Sprite_Ledge dtor
            (0x7a50, 0x29, '44a292f1d9a08e9d2d28ea1918dd17a42c67cc0a71d0fc5322525f5f048d8867'),    # static rect initializer
            (0x16748, 0x41, 'd9ce91268a93b123b042da1d2a58dad66373d22edd993596d58f58b799509ee3'),   # dialog 0x4d6
            (0xda40, 0x58, 'b1cff0d74996100b96d5f07f24e37c6c32c3c4589353b44dd586dec62eadae85'),    # read row
            (0xce47, 0x3e, 'f1e761ac901d433bd4d3d76cd8876ac0137c0efff13219f5a2735ca4c1028200')]:   # save row
            self.assertEqual(sha256(self.pe.get_data(rva, size)).hexdigest(), digest, hex(rva))
        # Only the destructor and ComputeBounds differ from the Outline table (popup 10002340, +300 10001500).
        outline, ledge = 0x1001d950, 0x1001f898
        diff = {slot: self.u32(ledge + slot) for slot in range(0, 0x314, 4) if self.u32(ledge + slot) != self.u32(outline + slot)}
        self.assertEqual(diff, {0: 0x10007ea0, 0x2fc: 0x10008080})
        self.assertEqual((self.u32(0x1001f864), self.u32(0x1001f86c)), (0x100025a0, 0x10003210))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1fbb4, 8)), (-0x130, 0x3b98))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1fbac, 8)), (-4, 0x894))
        self.assertEqual(self.ins(0x10019a00, 11), [('sub', 'ecx, 0x364c'), ('jmp', '0x10007ea0')])
        self.assertEqual(self.ins(0x10019a10, 11), [('sub', 'ecx, 0x3cc8'), ('jmp', '0x10007ea0')])
        self.assertEqual(self.ins(0x10007ea0, 0x2b)[2:4], [('call', '0x10007ed0'), ('lea', 'ecx, [esi + 0x3cc8]')])
        # The Editor's Ledge subclass 1f834: +0/+4 import the exe Ledge's 4032e0/403300 and
        # +8 is 10007e80 (Ledge::~Ledge 4c6c00, then PetzDelete when flag 1).
        self.pe.parse_data_directories(); self.exe.parse_data_directories()
        ords = {i.address: i.ordinal for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        exp = {s.ordinal: 0x400000 + s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imported = lambda thunk: exp[ords[self.u32(thunk + 2)]] if self.pe.get_data(thunk - IB, 2) == b'\xff\x25' else None
        self.assertEqual([imported(self.u32(0x1001f834)), imported(self.u32(0x1001f838)), self.u32(0x1001f83c)], [0x4032e0, 0x403300, 0x10007e80])
        self.assertEqual(struct.unpack('<2I', self.exe.get_data(0x5b6ffc - 0x400000, 8)), (0x4032e0, 0x403300))
        self.assertEqual(self.ins(0x10007e80, 0x20)[2], ('call', 'dword ptr [0x1001d420]'))
        # Imports: SetBounds 4c6cc0, Ledge::Ledge 4c6b50, ~Ledge 4c6c00, AlpoSprite::SetDrawRect 4a8040.
        self.assertEqual([exp[ords[a]] for a in (0x1001d5c0, 0x1001d5bc, 0x1001d420, 0x1001d0d8)], [0x4c6cc0, 0x4c6b50, 0x4c6c00, 0x4a8040])
        # Editor Area +ac imports Area::GetLedgeList 4ae420 (+658 ledges, pets allowed at Ledge +29).
        self.assertEqual(imported(self.u32(0x100202dc + 0xac)), 0x4ae420)
        # Menu 200: Select (0x4e8a) and Delete (0x4e4f, the 15fe7 range to 16474).
        for t in self.exe.DIRECTORY_ENTRY_RESOURCE.entries:
            if t.id == 4:
                entry = next(e for e in t.directory.entries if e.id == 200)
        d = entry.directory.entries[0].data.struct
        data = self.exe.get_data(d.OffsetToData, d.Size)
        self.assertEqual(data, b'\0\0\0\0\x90\0' + 'Popup\0'.encode('utf-16le') + struct.pack('<2H', 0, 0x4e8a) + 'Select This Ledge\0'.encode('utf-16le')
                         + b'\0\0\0\0\0\0' + struct.pack('<2H', 0x80, 0x4e4f) + 'Delete This Ledge\0'.encode('utf-16le'))

    def test_ledge_constructor(self):
        ctor = self.ins(0x10007a80, 0x3fa)
        for op in [('mov', 'dword ptr [esi + 0x130], 0x1001fbb4'), ('mov', 'dword ptr [esi + 0x3434], 0x1001fbac'), ('lea', 'eax, [esi + 0x3cc8]'), ('call', '0x100011f0'),
                   ('mov', 'dword ptr [esi], 0x1001f898'), ('mov', 'dword ptr [esi + 0x3430], 0x1001f864'), ('mov', 'dword ptr [esi + 0x364c], 0x1001f854'), ('mov', 'dword ptr [edx + esi + 0x130], 0x1001f844'),
                   ('push', '0x100242b0'), ('push', '0xfa0'), ('mov', 'byte ptr [esi + 0x3c60], bl'), ('mov', 'byte ptr [esi + 0x3c61], bl'), ('mov', 'byte ptr [esi + 0x3c62], 0'), ('mov', 'byte ptr [esi + 0x3c63], 0'),
                   ('mov', 'dword ptr [esi + 0x3cc0], ebp'), ('mov', 'dword ptr [esi + 0x3cb0], 0xc8'), ('mov', 'dword ptr [esi + 0x3cb8], 2'),
                   ('call', 'dword ptr [edi + 0x1f4]'), ('call', 'dword ptr [edi + 0x2fc]'), ('call', 'dword ptr [edi + 0x2c]'), ('push', '-1'), ('call', '0x1000ede0'), ('call', '0x10001990'),
                   ('call', 'dword ptr [edx + 0x2f8]'), ('mov', 'eax, dword ptr [0x10024f30]'), ('mov', 'eax, dword ptr [0x10024f3c]'), ('call', '0x10001c80'),
                   ('add', 'eax, 0xc'), ('mov', 'ebx, dword ptr [eax + 8]'), ('sub', 'ebx, dword ptr [eax]'), ('mov', 'dword ptr [esi + 0x3cc0], ecx'), ('call', 'dword ptr [0x1001d5c0]'),
                   ('push', '0x30'), ('call', 'dword ptr [0x1001d1b0]'), ('call', 'dword ptr [0x1001d5bc]'), ('mov', 'dword ptr [ebp], 0x1001f834'), ('call', '0x100194c0'), ('call', '0x10019500'), ('call', '0x100190f0'),
                   ('call', 'dword ptr [0x1001d504]'), ('call', 'dword ptr [0x1001d4cc]'), ('call', 'dword ptr [0x1001d4d4]'), ('call', '0x10019740'),
                   ('push', '9'), ('call', '0x10017ca0'), ('sub', 'eax, 8'), ('add', 'ecx, 8'), ('inc', 'ecx'), ('inc', 'edi'), ('call', 'dword ptr [0x1001d0d8]'), ('ret', '0x14')]:
            self.assertIn(op, ctor)
        self.assertEqual(sum(1 for op in ctor if op == ('call', 'dword ptr [0x1001d5c0]')), 2)  # reuse, then the bounds less 8
        self.assertEqual(self.pe.get_data(0x242b0, 6), b'Ledge\0')
        # 100194c0 grows to max(wanted, 2 * capacity, 1); 10019500 zeroes, copies and frees the old block.
        self.assertIn(('shl', 'eax, 1'), self.ins(0x100194c0, 0x37))
        grow = self.ins(0x10019500, 0x58)
        for op in [('rep stosd', 'dword ptr es:[edi], eax'), ('call', 'dword ptr [0x1001d1b0]'), ('call', 'dword ptr [0x1001d1ac]'), ('ret', '4')]:
            self.assertIn(op, grow)
        # The starting rectangle 10024f30 is stored only by the CRT initializer 10007a50 (table 10024024).
        self.assertEqual(self.u32(0x10024024), 0x10007a50)
        self.assertEqual(self.ins(0x10007a50, 0x29), [('mov', 'dword ptr [0x10024f30], 0xc8'), ('mov', 'dword ptr [0x10024f34], 0x96'), ('mov', 'dword ptr [0x10024f38], 0x10e'), ('mov', 'dword ptr [0x10024f3c], 0x9e'), ('ret', '')])
        image = self.pe.get_memory_mapped_image()
        writes = [i.address for i in self.md.disasm(image[0x1000:0x1a000], IB + 0x1000) if i.mnemonic == 'mov' and re.match(r'dword ptr \[0x10024f3[0-9a-f]\], ', i.op_str)]
        self.assertEqual(writes, [0x10007a50, 0x10007a5a, 0x10007a64, 0x10007a6e])
        # 10021c38: state0 ~XSmartObject(+3cc8) when most derived, state1 100016e0, state2 frees the Ledge allocation.
        fi = 0x10021c38
        self.assertEqual((self.u32(fi), self.u32(fi + 4)), (0x19930520, 3))
        rows = [struct.unpack('<iI', self.pe.get_data(self.u32(fi + 8) + 8 * i - IB, 8)) for i in range(3)]
        self.assertEqual(rows, [(-1, 0x1001afc0), (0, 0x1001afe4), (1, 0x1001afef)])
        self.assertEqual(self.ins(0x1001afc0, 12)[:2], [('mov', 'eax, dword ptr [ebp - 0x484]'), ('and', 'eax, 1')])
        self.assertEqual(self.ins(0x1001afe4, 11), [('mov', 'ecx, dword ptr [ebp - 0x440]'), ('jmp', '0x100016e0')])
        self.assertEqual(self.ins(0x1001afef, 13)[2], ('call', '0x10017b00'))
        # 10008080 is 100051c0 except that the Ledge's SetBounds replaces the Lair's +2c.
        norm = lambda rows: [(m, re.sub(r'0x[0-9a-f]+', 'N', o)) for m, o in rows]
        cb, mh = norm(self.ins(0x10008080, 0x10f)), norm(self.ins(0x100051c0, 0x10e))
        self.assertEqual(cb[:79], mh[:79])
        self.assertEqual(self.ins(0x10008080, 0x10f)[76:82], [('mov', 'ecx, dword ptr [ecx + 0x3cc0]'), ('test', 'ecx, ecx'), ('je', '0x10008170'), ('lea', 'edx, [esp + 0x24]'), ('push', 'edx'), ('call', 'dword ptr [0x1001d5c0]')])
        self.assertEqual(cb[82:], mh[83:])

    def test_ledge_destructor(self):
        dt = self.ins(0x10007ed0, 0x1a5)
        # The ledge tables, then Ledge::SetBounds(+3cc0) with Shell +2ac's (right-1, bottom-1, right, bottom).
        self.assertEqual(dt[12:16], [('mov', 'dword ptr [esi], 0x1001f898'), ('mov', 'dword ptr [esi + 0x3430], 0x1001f864'), ('mov', 'dword ptr [esi + 0x364c], 0x1001f854'), ('mov', 'ecx, dword ptr [eax + 4]')])
        body = dt[17:41]
        for op in [('call', 'edi'), ('add', 'eax, 0x2ac'), ('dec', 'eax'), ('dec', 'ecx'), ('mov', 'dword ptr [esp + 0x14], ecx'), ('mov', 'dword ptr [esp + 0x14], eax'),
                   ('mov', 'ecx, dword ptr [esi + 0x3cc0]'), ('call', 'dword ptr [0x1001d5c0]'), ('push', '0x10024af4'), ('call', '0x10001810')]:
            self.assertIn(op, body)
        self.assertNotIn(('mov', 'cl, byte ptr [eax + 0x2d]'), body)  # the Ledge move does not test Shell +2d
        self.assertEqual(self.pe.get_data(0x24af4, 15), b'deleting ledge\0')
        # Then the Outline destructor body, as 100016e0 (states 2 and 1 for its 1 and 0).
        norm = lambda rows: [(m, re.sub(r'0x[0-9a-f]+', 'N', o)) for m, o in rows]
        tail, base = norm(dt[41:]), norm(self.ins(0x100016e0, 0x129)[9:])
        self.assertEqual(tail[:5], base[:5])
        self.assertEqual([o for o in dt if o[0] == 'call' and 'ptr [0x' in o[1]][-4:], [('call', 'dword ptr [0x1001d0ac]'), ('call', 'dword ptr [0x1001d0ac]'), ('call', 'dword ptr [0x1001d1ac]'), ('call', 'dword ptr [0x1001d4b8]')])
        fi = 0x10021c70
        rows = [struct.unpack('<iI', self.pe.get_data(self.u32(fi + 8) + 8 * i - IB, 8)) for i in range(3)]
        self.assertEqual(rows, [(-1, 0x1001b010), (-1, 0x1001b018), (1, 0x1001b021)])
        self.assertEqual(self.ins(0x1001b010, 8), [('mov', 'ecx, dword ptr [ebp - 0x20]'), ('jmp', '0x100016e0')])
        self.assertEqual(self.ins(0x1001b018, 9), [('mov', 'ecx, dword ptr [ebp - 0x20]'), ('jmp', 'dword ptr [0x1001d4b8]')])

    def test_ledge_dialog_read_and_save_rows(self):
        # 15c30: 0x4d6 jumps to 16748 on any page; PetzNew(0x3cd4) in EH state 1, 10007a80(area, +658, +cf4, 1, 1).
        self.assertEqual(self.ins(0x1001662f, 0x11), [('cmp', 'eax, 0x4d6'), ('jg', '0x10016789'), ('je', '0x10016748')])
        new = self.ins(0x10016748, 0x41)
        self.assertEqual([o for m, o in new if m == 'push'], ['0x3cd4', '1', '1', 'ecx', 'edx', 'esi'])
        self.assertIn(('mov', 'dword ptr [esp + 0x40], 1'), new)
        self.assertIn(('lea', 'ecx, [esi + 0xcf4]'), new)
        self.assertIn(('lea', 'edx, [esi + 0x658]'), new)
        self.assertIn(('call', '0x10007a80'), new)
        umap = self.u32(0x10022ac8 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap + 8 * 1 - IB, 8)), (-1, 0x1001bf80))
        self.assertEqual(self.ins(0x1001bf80, 10)[2], ('call', '0x10017b00'))
        # 1000d910's +cf4 loop: PetzNew(0x3cd4) in EH state 0, 10007a80(area, +658, +cf4, 0, 1), StreamIn +2e0.
        rd = self.ins(0x1000da40, 0x58)
        self.assertEqual([o for m, o in rd if m == 'push'][:6], ['0x3cd4', '1', '0', 'ecx', 'edx', 'ebx'])
        self.assertIn(('lea', 'ecx, [ebx + 0xcf4]'), rd)
        self.assertIn(('lea', 'edx, [ebx + 0x658]'), rd)
        self.assertIn(('mov', 'dword ptr [esp + 0x34], 0'), rd)
        self.assertIn(('call', 'dword ptr [edx + 0x2e0]'), rd)
        umap = self.u32(0x10022450 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap - IB, 8)), (-1, 0x1001ba60))
        self.assertEqual(self.ins(0x1001ba60, 10)[2], ('call', '0x10017b00'))
        # 1000cd50's +cf4 row: the count, then each object's StreamOut +2dc only.
        save = self.ins(0x1000ce47, 0x3e)
        self.assertIn(('mov', 'eax, dword ptr [ebx + 0xcf8]'), save)
        self.assertIn(('mov', 'ecx, dword ptr [ebx + 0xcf4]'), save)
        self.assertEqual([o for m, o in save if m == 'call'], ['esi', 'dword ptr [edx + 0x2dc]'])

    def test_gazeable_is_not_queried(self):
        # The Editor's region queries (1000e520, 1000e750, 1000e930) read +3cc1 of
        # the +d18 areas, never +3cc0: Gazeable is stored and saved but unused.
        for va, size in ((0x1000e520, 0x18e), (0x1000e750, 0x103), (0x1000e930, 0x265)):
            self.assertFalse([o for m, o in self.ins(va, size) if 'byte ptr' in o and '+ 0x3cc0]' in o], hex(va))
        self.assertIn(('mov', 'bl, byte ptr [esi + 0x3cc1]'), self.ins(0x1000e750, 0x103))

    def test_surface_below_bodies_and_tables(self):
        for rva, size, digest in [
            (0x41f0, 0x292, '03de3e87e82fae6ee1eeb5e58a6d73121ba2c76c13cc1fbf558a6b8cd59206d7'),  # Sprite_Surface_Below ctor
            (0x44e0, 0x112, '9648192ad54368a813cbc70c2f08827343ca70f43aa047ba41df082e58370b2d'),  # BelowSurfaceDesc::Reset
            (0x4600, 0x2b, '7fb8791eebff8d1b83f76592967e341ca9ae1beae0fda804b86e6beeee330593'),   # deleting dtor
            (0x4680, 0x17a, 'f413a72c8e03bb6ccded50ff35bb6653a04b566ce339a24f2aed3d4d00e44a66'),  # dtor
            (0x4800, 0x177, 'e41e30a253a24fa2c607951a3f403bd1021f32ed870d62e995d1f11706ddb61b'),  # HandleOutlineMenu
            (0x15210, 0xea, 'f83668c93cac2ab6bc86f5c4f9a94466ead65e3839240beb2549f2edd9a3c4f8'),  # InitOutlineMenu
            (0x17650, 0x2c2, 'ca2ceedf6b24f8398b4976945dd3fd29e9620f3f28e4f6ee28b070d8f73a4472'),  # contact-sound submenu
            (0x12560, 0x1a8, 'adfe19c4b134553c8a43132ac69ae5c175b650b4533fbad968720ff5d0009a0f'),  # UpdateHole
            (0x17920, 0x85, '5020abacca74ae8e397e851ede80a6a321ea965aa4f15939d6f903ee01aa5be3'),   # EditorMessage
            (0x15d97, 0xcb, '61b78452d9af447e76d5bda7783ffb9826292706ca7ed2a6e520c85ff8b6abcd'),  # 15c30 Footprint
            (0x15e62, 0x56, '7d132140517903b41176b368b0fd7889f9bc9af77f79734ccfbf3900242dd56c'),  # Hole, +2e4 range
            (0x16093, 0xac, 'f3764b903875c5c4a9dd890c9ef3dfbdc99bfc1afbcc4ddb5d3f9029ee8c4a19'),  # Rollable Yes
            (0x1615d, 0x1aa, '7a84c6e9469fd17337d57c516da8bdc2c3d1a94f8104e0e57c4cb66a95982cb9'),  # Growable, Rollable No
            (0x1642e, 0x46, '0e814b0e5e809578572bf718bb04a37ecec3aac94e9ffd42178e7704b7d12dfa'),  # Add / Remove Sounds
            (0x1683e, 0x3e, 'a224e9475fa908f41da15476cec81425c6c196bd744e924f57ffd1482f82540d'),  # New Area, page 12
            (0xdc04, 0xdb, 'df77300e286be8ed32cb411800deba1795cdd2dc806bdde5d0c730047d31628f'),   # 1000d910 +d0c row
            (0xcec3, 0x91, '3525e18829a32682957d72560d6452f745028609a18acd7c6432112ada990419'),   # 1000cd50 +d0c row
            (0xd1db, 0xa3, '8dee575b04ed3471400351ab41977284ee2bd8a3efa326e4f38b562692c5ba2e'),   # 1000d1db below sounds
            (0x18970, 0x2c, '69536bddd0cd2a0d0d2bfe04a7e85c0f4479dca37bb2846c982bd9df19ea8973'),  # pfvector(0)
            (0x18a80, 0xf6, '19371d4c3a10da80d6a4fd0b474a4fb2d266d668fbab02359f9135c4db64c89b'),  # AppendAllocate
            (0x19010, 0x30, '027eebea3dfef9c57bd7b60962b04b829467b81c3a459e4a3eed864a445a58ca')]:  # ~mystring(flag)
            self.assertEqual(sha256(self.pe.get_data(rva, size)).hexdigest(), digest, hex(rva))
        # Only the destructor, +2e4, +300, +304 and +314 differ from the Outline table.
        outline, below = 0x1001d950, 0x1001e760
        diff = {slot: self.u32(below + slot) for slot in range(0, 0x318, 4) if self.u32(below + slot) != self.u32(outline + slot)}
        self.assertEqual(diff, {0: 0x10004600, 0x2e4: 0x10004800, 0x300: 0x10003c90, 0x304: 0x10015210, 0x314: 0x10003e00})
        self.assertEqual((self.u32(0x1001e72c), self.u32(0x1001e734)), (0x100025a0, 0x10003210))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1ea80, 8)), (-0x130, 0x3bb0))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1ea78, 8)), (-4, 0x8ac))
        ctor = self.ins(0x100041f0, 0x292)
        for op in [('lea', 'eax, [esi + 0x3ce0]'), ('call', '0x10018970'), ('call', '0x100044e0'), ('mov', 'dword ptr [esi], 0x1001e760'),
                   ('mov', 'dword ptr [esi + 0x3cb8], 0xd'), ('mov', 'dword ptr [esi + 0x3cb0], 0xcc'), ('call', '0x10001c80'),
                   ('lea', 'edi, [eax + 0xc84]'), ('call', 'dword ptr [0x1001d510]'), ('call', '0x10018a80'), ('call', 'dword ptr [0x1001d50c]'), ('call', '0x10018e50')]:
            self.assertIn(op, ctor)
        # Unwind 1001ad28: ~XSmartObject(+3ce0) when most derived, 10003cd0, the sound vector twice, ~mystring.
        fi = 0x100219a0
        umap = self.u32(fi + 8)
        self.assertEqual([struct.unpack('<iI', self.pe.get_data(umap + 8 * i - IB, 8)) for i in range(6)],
                         [(-1, 0x1001ace0), (0, 0), (0, 0x1001acfe), (2, 0x1001ad06), (2, 0x1001ad11), (4, 0x1001ad1f)])
        self.assertEqual(self.ins(0x1001ad06, 11)[2], ('jmp', '0x10004490'))
        self.assertEqual(self.ins(0x1001ad11, 14)[2], ('jmp', '0x10004630'))
        # Reset: bounciness 0x32, the rest 0.
        self.assertIn(('mov', 'dword ptr [ecx + 0xc], 0x32'), self.ins(0x100044e0, 0x20))
        # The imports these bodies call.
        exports = {e.ordinal: e.name.decode() for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
        full = pefile.PE(str(GAME / 'Resource/Area/Editor.env'))
        names = {i.address: (i.name.decode() if i.name else exports[i.ordinal]) for d in full.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        for addr, name in {0x1001d510: '??0mystring@@QAE@PBD@Z', 0x1001d50c: '??4mystring@@QAEAAV0@ABV0@@Z', 0x1001d514: '?XSoundStopMine@XSound@@QBEXXZ',
                           0x1001d104: '?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ', 0x1001d110: '?Get_EmptySprite@@YAPAVSprite_Util@@XZ',
                           0x1001d114: '?PushEventToAllPetz@@YAXW4EventName@@PAVAlpoSprite@@11@Z', 0x1001d59c: '?StreamIn@mystring@@QAEXAAVistream@@@Z',
                           0x1001d798: 'DialogBoxParamA', 0x1001d804: 'InsertMenuItemA', 0x1001d808: 'CreatePopupMenu', 0x1001d79c: 'LoadStringA'}.items():
            self.assertEqual(names[addr], name, hex(addr))

    def test_surface_below_menu_and_commands(self):
        for t in self.exe.DIRECTORY_ENTRY_RESOURCE.entries:
            if t.id == 4:
                entry = next(e for e in t.directory.entries if e.id == 204)
        d = entry.directory.entries[0].data.struct
        data = self.exe.get_data(d.OffsetToData, d.Size)
        text = data.decode('utf-16le', 'replace')
        for label in ('Select This Area', 'Bounciness', 'Footprint', 'Light', 'Dirt', 'Sand', 'Water', 'Hole', 'Dark', 'Grassy',
                      'Rollable', 'Growable', 'Contact Soundz', 'Add / Remove Sounds...', 'Delete This Area'):
            self.assertIn(label, text)
        ids = {struct.unpack('<H', data[m.start() - 2:m.start()])[0] for m in re.finditer(re.escape('Delete This Area'.encode('utf-16le')), data)}
        self.assertEqual(ids, {0x4e50})
        # 15c30: Footprint 0x4e57..0x4e5b on the Sprite_Surface_Below cast (10024968), Hole 0x4e5e..0x4e61 is
        # UpdateHole, 0x2ee0..0x3a97 call the +f74 outline's +2e4; jump table rows for 0x4e62..0x4e6d.
        dlg = dict((a, b) for a, *b in [(i.address, i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(0x15d97, 0x121), 0x10015d97)])
        self.assertEqual(dlg[0x10015db7], ['push', '0x10024968'])
        self.assertEqual(dlg[0x10015e53], ['call', '0x10017920'])
        self.assertEqual(dlg[0x10015e5c], ['mov', 'dword ptr [edx + 0x3cc0], ebx'])
        self.assertEqual(dlg[0x10015e7b], ['call', '0x10012560'])
        self.assertEqual((dlg[0x10015e80], dlg[0x10015e88], dlg[0x10015eb2]), (['cmp', 'edi, 0x2ee0'], ['cmp', 'edi, 0x3a98'], ['call', 'dword ptr [edx + 0x2e4]']))
        b = self.pe.get_data(0x16e7c, 11)
        rows = {0x4e63 + i: self.u32(0x10016e64 + 4 * x) for i, x in enumerate(b)}
        self.assertEqual(rows, {0x4e63: 0x10016263, 0x4e64: 0x1001615d, 0x4e65: 0x100161e4, 0x4e66: 0x10016e4d, 0x4e67: 0x10016e4d, 0x4e68: 0x10016e4d,
                                0x4e69: 0x10016e4d, 0x4e6a: 0x10016e4d, 0x4e6b: 0x1001642e, 0x4e6c: 0x10016e4d, 0x4e6d: 0x10016307})
        rollable = self.ins(0x10016093, 0xac)
        self.assertIn(('mov', 'byte ptr [edi + 0x3cc8], 1'), rollable)
        self.assertIn(('push', '0x36'), rollable)
        hole = self.ins(0x10012560, 0x1a8)
        self.assertIn(('push', '0x35'), hole)
        self.assertIn(('call', 'dword ptr [0x1001d114]'), hole)
        add = self.ins(0x1001642e, 0x46)
        self.assertIn(('mov', 'byte ptr [0x10024f20], 1'), add)
        self.assertIn(('push', '0xd0'), add)
        self.assertIn(('push', '0x10017300'), add)
        # New Area: page 12 is PetzNew(0x3cec), 100041f0(area, +d0c, 1, 1) in EH state 2 (10017b00).
        new = self.ins(0x1001683e, 0x3e)
        for op in [('cmp', 'dword ptr [esi + 0xdd4], 0xc'), ('push', '0x3cec'), ('mov', 'dword ptr [esp + 0x40], 2'), ('lea', 'ecx, [esi + 0xd0c]'), ('call', '0x100041f0')]:
            self.assertIn(op, new)
        umap = self.u32(0x10022ac8 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap + 8 * 2 - IB, 8)), (-1, 0x1001bf96))
        self.assertEqual(self.ins(0x1001bf96, 10)[2], ('call', '0x10017b00'))
        # Popup: CheckMenuItem footprint/hole/rollable/growable, then 10017650(menu, +3cd0, 7).
        popup = self.ins(0x10015210, 0xea)
        for op in [('add', 'ecx, 0x4e57'), ('add', 'edx, 0x4e5e'), ('add', 'eax, 0x4e62'), ('add', 'ecx, 0x4e64'), ('add', 'esi, 0x3cd0'), ('push', '7'), ('call', '0x10017650')]:
            self.assertIn(op, popup)
        sounds = self.ins(0x10017650, 0x2c2)
        for op in [('push', '0x2048'), ('push', '0x2049'), ('push', '0x204a'), ('push', '0x2041'), ('lea', 'ecx, [esi + 0x2ee0]'), ('lea', 'edx, [esi + 0x32c8]'),
                   ('lea', 'eax, [esi + 0x36b0]'), ('mov', 'dword ptr [esp + 0xc8], 0x800'), ('mov', 'dword ptr [esp + 0x20], 0xa')]:
            self.assertIn(op, sounds)
        menu = self.ins(0x10004800, 0x177)
        for op in [('call', '0x1000ec30'), ('call', 'dword ptr [0x1001d514]'), ('call', '0x10018c40'), ('call', '0x10019010')]:
            self.assertIn(op, menu)
        # Rows: 1000d910 reads +3cc0 (4), +3cc4 (4), +3cc8 (1), +3cc9 (1), +3ccc (4), the sounds, then +2e0;
        # 1000cd50 writes the same fields, 10018340 and +2dc; 1000d1db collects each area's sounds.
        rd = self.ins(0x1000dc04, 0xdb)
        self.assertEqual([o for m, o in rd if m == 'push'][:6], ['0x3cec', '1', '0', 'edx', 'edi', '4'])
        self.assertIn(('lea', 'edi, [eax + 0x3cc0]'), rd)
        self.assertIn(('call', '0x10018110'), rd)
        self.assertIn(('call', 'dword ptr [0x1001d59c]'), rd)
        self.assertIn(('call', 'dword ptr [edx + 0x2e0]'), rd)
        save = self.ins(0x1000cec3, 0x91)
        self.assertEqual([o for m, o in save if m == 'push'], ['4', 'eax', '4', 'ebp', '4', 'edx', '1', 'eax', '1', 'ecx', '4', 'edx', 'edi', 'edi'])
        self.assertIn(('call', '0x10018340'), save)
        self.assertIn(('call', 'dword ptr [edx + 0x2dc]'), save)
        collect = self.ins(0x1000d1db, 0xa3)
        for op in [('mov', 'esi, dword ptr [ecx + eax*4]'), ('add', 'esi, 0x3cd0'), ('call', '0x1000d5e0'), ('call', '0x10018a80'), ('cmp', 'eax, dword ptr [ecx + 0xd10]')]:
            self.assertIn(op, collect)
    def test_play_footstep(self):
        # Area_Editor::PlayFootstep 1000ee80 (Editor +10c): contact sounds (-9912) through XSoundPlay
        # 1000ec30 (flag 0), then unless foot 2 or the flag, the footprint (-9910) letter of "\0CDSW\0"
        # (24d54) as "%c1", an exe Sprite_Foot with the Editor's tables 2049c/2048c/2047c,
        # GetNewSessionID(4000), InitFoot and MoveAlpoToHost(foot, this, -1).
        for rva, size, digest in [(0xee80, 0x143, '31eb4795f687db6018feb717f2b6f5ac0b8a6fdc0408aea32bab245f94db9d0e'),
                                  (0xefd0, 0x2c, '42d60d0239f64144735cadaa5c3e01dfd010faa68341d7509871a54e8d029214')]:
            self.assertEqual(sha256(self.pe.get_data(rva, size)).hexdigest(), digest, hex(rva))
        self.assertEqual(self.u32(0x100202dc + 0x10c), 0x1000ee80)
        step = self.ins(0x1000ee80, 0x143)
        for op in [('push', '0xffffd948'), ('call', '0x1000ec30'), ('cmp', 'dword ptr [esp + 0x64], 2'), ('push', '0xffffd94a'), ('push', '0x10024d2c'),
                   ('push', '0x3c6c'), ('mov', 'dword ptr [edi], 0x1002049c'), ('mov', 'dword ptr [edi + 0x364c], 0x1002048c'), ('mov', 'dword ptr [edi + 0x3c60], 0x1002047c'),
                   ('push', '0xfa0'), ('call', 'dword ptr [0x1001d188]'), ('call', 'dword ptr [0x1001d18c]')]:
            self.assertIn(op, step)
        self.assertEqual(self.pe.get_data(0x24d2c, 4), b'%c1\0')
        self.assertEqual(self.pe.get_data(0x24d54, 6), b'\0CDSW\0')
        # The Editor footprint's tables are Sprite_Foot's except the deleting destructor (4eadc0's shape).
        exports = {e.ordinal: e.address + 0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        full = pefile.PE(str(GAME / 'Resource/Area/Editor.env'))
        thunks = {i.address: exports.get(i.ordinal) for d in full.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal and not i.name}
        xu = lambda va: struct.unpack('<I', self.exe.get_data(va - 0x400000, 4))[0]
        for editor, exe, count in ((0x1002049c, 0x5bb078, 182),):
            differ = []
            for slot in range(0, count * 4, 4):
                a = self.u32(editor + slot)
                op = self.ins(a, 6)[0]
                target = thunks.get(int(op[1].split('[')[1].rstrip(']'), 16)) if op[0] == 'jmp' and '[' in op[1] else a
                if target != xu(exe + slot):
                    differ.append(slot)
            self.assertEqual(differ, [0])
        norm = lambda rows: [m for m, o in rows]
        self.assertEqual(norm(self.ins(0x1000efd0, 0x2c)), ['push', 'mov', 'call', 'lea', 'call', 'test', 'je', 'push', 'call', 'add', 'mov', 'pop', 'ret'])

    def test_path_bodies_and_tables(self):
        # Sprite_Path (page 14, Area +d24): constructor 10005820 (with its page jump table), deleting destructor
        # 10005c80/10005cd0, GetOffscreenPauseSeconds 10005fa0, StreamIn 10005fe0, StreamOut 10006320,
        # InitOutlineMenu 100064d0, RemovePt 10006770, InsertPtAt 100067d0 (its growth 100183b0), the
        # UpdateBMPSprite gate 100069c0..10006a76 with its exits 10006d86 and 1000770e, ProcessOutlineMenu 100078c0
        # (with its jump table). The Ghidra cache names these bodies 0x1000 higher.
        for rva, size, digest in [
            (0x5820, 0x460, '1fa86960c2f1066ba8df010339c0b5f77678dc5aa2e22e69fb903c037ec56238'),
            (0x5c80, 0x2b, '197ee625186e863cd0c5c7580e7da4f5330f5e7464a82e41a4f5479ea4f6f047'),
            (0x5cd0, 0x1c3, '20bec6ee7efd6aaeb69ac9e1bd3ee1b774c28a2b456e195fa91b12cd1aac7074'),
            (0x5fa0, 0x3b, '3a4134b0cd38ad7783dfe397bcf2b959c3001a857ab5cde86a24f179c9e85156'),
            (0x5fe0, 0x313, '572384233c3235bb016c6e4126d9b0a13f6388d217d8d38155703062a0f0b87a'),
            (0x6320, 0x1aa, 'b9e11da690ec3345427fecc9016122f1348fb0322813f48ce98b96af430192d4'),
            (0x64d0, 0x298, '88bcbe11a84f02ab7ca42bc833c3994dd646307d1bd5b0c5dad76497f446ff9d'),
            (0x6770, 0x56, '38b4643df994b62b78f9d17b0e3b48110d2ff39112c3fe1c02277611b9e7c667'),
            (0x67d0, 0x1ef, '30a57c573b35ff3199de113e60e9ed78d3e7b569a0cd6b96d667fcef4b727afb'),
            (0x183b0, 0x10a, '54426dbde719727fee984b3804bca14fd53966a0d4649b17ea552e48b73bc9e6'),
            (0x69c0, 0xb6, '2adac67c38fca0b5f8ca46551d6b23f11dd35fd4e7a41c408405d03085345171'),
            (0x6d86, 0xe, '00dba94dfb493a818a6f3adfec3e4916ed1c3323b7d08059605deddb674379b2'),
            (0x770e, 0x13, '402f14b14fa5dcead5c1e585d41c13b01058503e6f33317b6001bfdac6c960ea'),
            (0x78c0, 0x154, '86273411ab4a83183cc039d4ca41ff233f63bf44e48ff6e4ed8c12fbfae47760')]:
            self.assertEqual(sha256(self.pe.get_data(rva, size)).hexdigest(), digest, hex(rva))
        # The table differs from the Outline's only in +0, +2f4, +304, +30c, +310 and adds +314/+318/+31c.
        outline, path = 0x1001d950, 0x1001f4d0
        differ = {slot: self.u32(path + slot) for slot in range(0, 0x314, 4) if self.u32(path + slot) != self.u32(outline + slot)}
        self.assertEqual(differ, {0: 0x10005c80, 0x2f4: 0x100078c0, 0x304: 0x100064d0, 0x30c: 0x10006770, 0x310: 0x100067d0})
        self.assertEqual([self.u32(path + s) for s in (0x314, 0x318, 0x31c)], [0x100069c0, 0x10005fe0, 0x10006320])
        self.assertEqual((self.u32(0x1001f49c), self.u32(0x1001f49c + 8)), (0x100025a0, 0x10003210))
        self.assertEqual(self.u32(path + 0x300), 0x10001500)
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1f7f8, 8)), (-0x130, 0x3bf8))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1f7f0, 8)), (-4, 0x8f4))
        # Imports the bodies call.
        full = pefile.PE(str(GAME / 'Resource/Area/Editor.env'))
        names = {i.address: (i.name.decode() if i.name else i.ordinal) for d in full.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        self.assertEqual([names[a] for a in (0x1001d0ac, 0x1001d0b0, 0x1001d01c, 0x1001d784, 0x1001d780, 0x1001d77c, 0x1001d778, 0x1001d774, 0x1001d798)],
                         ['rand', 'memmove', 'GetTickCount', 'CheckMenuItem', 'EnableMenuItem', 'GetMenuItemInfoA', 'GetMenuItemID', 'RemoveMenu', 'DialogBoxParamA'])
        exe = {e.ordinal: e.name.decode() for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
        self.assertEqual([exe[names[a]] for a in (0x1001d59c, 0x1001d5ac, 0x1001d598, 0x1001d590, 0x1001d594, 0x1001d5a8, 0x1001d5a4, 0x1001d5a0)],
                         ['?StreamIn@mystring@@QAEXAAVistream@@@Z', '?StreamOut@mystring@@QBEXAAVostream@@@Z', '?CheckForValidBitmap@Petz5Filmstrip@@SA?AW4ErrorType@@PBD_N1@Z',
                          '?StreamIn@XMemory@@QAEXAAVistream@@@Z', '??0XMemory@@QAE@PBVXLibraryList@@@Z', '?XLoadFromFile@XMemory@@QAE?AW4ErrorType@@PBD0I_N@Z',
                          '?StreamOut@XMemory@@QAEXAAVostream@@@Z', '??1XMemory@@UAE@XZ'])

    def test_path_constructor_and_destructor(self):
        ctor = self.ins(0x10005820, 0x430)
        for op in [('mov', 'dword ptr [esi + 0x130], 0x1001f7f8'), ('mov', 'dword ptr [esi + 0x3434], 0x1001f7f0'), ('lea', 'eax, [esi + 0x3d28]'), ('call', '0x100011f0'),
                   ('lea', 'ecx, [esi + 0x3ccc]'), ('call', '0x10018970'), ('lea', 'ecx, [esi + 0x3cd8]'), ('call', '0x10018d90'), ('mov', 'dword ptr [esi], 0x1001f4d0'),
                   ('mov', 'dword ptr [esi + 0x3430], 0x1001f49c'), ('mov', 'dword ptr [esi + 0x364c], 0x1001f48c'), ('mov', 'byte ptr [esi + 0x3c62], 1'),
                   ('mov', 'dword ptr [esi + 0x3ce4], 0xffffffff'), ('call', 'dword ptr [0x1001d0ac]'), ('mov', 'dword ptr [esi + 0x3cb0], 0xdc'), ('mov', 'ecx, 0xe'),
                   ('mov', 'dword ptr [esi + 0x3cb8], ecx'), ('mov', 'dword ptr [esi + 0x3cc4], ecx'), ('mov', 'eax, 0x32'), ('mov', 'dword ptr [esi + 0x3cc0], eax'),
                   ('mov', 'dword ptr [esi + 0x3ce8], eax'), ('mov', 'dword ptr [esi + 0x3d24], edi'), ('mov', 'ebp, 0x4b'), ('mov', 'ebx, 0x400'), ('call', '0x100188b0'),
                   ('cmp', 'dword ptr [ecx + 4], 2'), ('mov', 'ecx, 0x28'), ('mov', 'edx, dword ptr [eax + 0x2b8]'), ('sub', 'edx, 0xa'), ('push', '0x10024224'),
                   ('push', '0xfa0'), ('call', 'dword ptr [edi + 0x1f4]'), ('call', '0x10001990'), ('call', 'dword ptr [edx + 0x2f8]'), ('call', 'dword ptr [0x1001d504]'),
                   ('call', 'dword ptr [0x1001d4cc]'), ('call', 'dword ptr [0x1001d4d4]')]:
            self.assertIn(op, ctor)
        self.assertEqual(self.pe.get_data(0x24224, 5), b'Path\0')
        # The page jump table of the fresh branch: pages 3, 12, 13, 14, 15 and 17 (1000ede0's vectors), null otherwise.
        rows = self.pe.get_data(0x5c70, 16)
        targets = {2 + i: self.u32(0x10005c50 + 4 * b) for i, b in enumerate(rows)}
        self.assertEqual({p: t for p, t in targets.items() if t != 0x10005a2a}, {3: 0x10005a0a, 12: 0x10005a02, 13: 0x100059fa, 14: 0x10005a1a, 15: 0x10005a22, 17: 0x10005a12})
        # Unwind 1001af01: state 0 the virtual base when most derived, 1 100016e0, 2 10004490(+3ccc), 3 10005cb0(+3cd8).
        fi = 0x10021b30
        self.assertEqual((self.u32(fi), self.u32(fi + 4)), (0x19930520, 4))
        umap = self.u32(fi + 8)
        self.assertEqual([struct.unpack('<iI', self.pe.get_data(umap + 8 * i - IB, 8)) for i in range(4)], [(-1, 0x1001aeb0), (0, 0x1001aed4), (1, 0x1001aedf), (2, 0x1001aef0)])
        self.assertEqual(self.ins(0x1001aed4, 0xb), [('mov', 'ecx, dword ptr [ebp - 0x450]'), ('jmp', '0x100016e0')])
        self.assertEqual(self.ins(0x1001aedf, 0x11), [('mov', 'ecx, dword ptr [ebp - 0x450]'), ('add', 'ecx, 0x3ccc'), ('jmp', '0x10004490')])
        self.assertEqual(self.ins(0x1001aef0, 0x11), [('mov', 'ecx, dword ptr [ebp - 0x450]'), ('add', 'ecx, 0x3cd8'), ('jmp', '0x10005cb0')])
        # 10005c80: 10005cd0, ~XSmartObject(+3d28), PetzDelete when flagged. 10005cd0 deletes +3cf0 and each +3cd8 row
        # through +0, frees +3cd8, the +3ccc rows (10019980) and array, then the Outline body: Shell +2d, 100022e0's
        # rand pair, 10019980(+3c64) and ~AlpoSprite.
        self.assertEqual(self.ins(0x10005c80, 0x2b)[1:5], [('mov', 'esi, ecx'), ('call', '0x10005cd0'), ('lea', 'ecx, [esi + 0x3d28]'), ('call', 'dword ptr [0x1001d4bc]')])
        dtor = self.ins(0x10005cd0, 0x1c3)
        for op in [('mov', 'ecx, dword ptr [esi + 0x3cf0]'), ('call', 'dword ptr [edx]'), ('mov', 'eax, dword ptr [esi + 0x3cdc]'), ('mov', 'eax, dword ptr [esi + 0x3cd0]'),
                   ('call', '0x10019980'), ('mov', 'dword ptr [esi], 0x1001d950'), ('mov', 'cl, byte ptr [eax + 0x2d]'), ('call', '0x100022e0'), ('lea', 'eax, [esi + 0x3c64]'),
                   ('call', 'dword ptr [0x1001d4b8]')]:
            self.assertIn(op, dtor)
        # 100022e0 is the Outline destructor's inline diagnostic: a rand per nonzero right and bottom of +28.
        self.assertEqual([o for m, o in self.ins(0x100022e0, 0x5e) if m == 'call'], ['dword ptr [eax + 0x28]', 'dword ptr [0x1001d0ac]', 'dword ptr [0x1001d0ac]'])

    def test_path_streams_menu_and_rows(self):
        # StreamIn: count into the argument slot, 10017ee0, points, +3cb4, +2c(+2fc), +3cc0/+3cc4/+3cc8, the names
        # (10018110, mystring::StreamIn), +3ce8, +3cec, +3ce4; flag 1 checks each name (436ef0(name,1,0)); the XMemory
        # rows (0x20, vtable 1001f804) are kept only for flag 0; +3cf4 = rand % (pause*1000+1) + GetTickCount.
        rd = self.ins(0x10005fe0, 0x313)
        for op in [('call', '0x10017ee0'), ('call', '0x10018110'), ('call', 'dword ptr [0x1001d59c]'), ('push', '0'), ('call', 'dword ptr [0x1001d598]'), ('call', '0x10019010'),
                   ('push', '0x20'), ('mov', 'dword ptr [edi], 0x1001f804'), ('call', 'dword ptr [0x1001d590]'), ('mov', 'eax, 0x288df0cb'), ('sar', 'edx, 4'),
                   ('imul', 'edx, dword ptr [esi + 0x3cc4]'), ('idiv', 'edi'), ('call', 'dword ptr [0x1001d01c]'), ('mov', 'dword ptr [esi + 0x3cf4], edi')]:
            self.assertIn(op, rd)
        reads = [o for m, o in rd if m == 'lea' and o.startswith(('eax, [esi + 0x3', 'ecx, [esi + 0x3', 'edx, [esi + 0x3'))]
        self.assertEqual(reads, ['ecx, [esi + 0x3cb4]', 'eax, [esi + 0x3cc0]', 'eax, [esi + 0x3cc4]', 'ecx, [esi + 0x3cc8]', 'eax, [esi + 0x3ce8]', 'ecx, [esi + 0x3cec]', 'edx, [esi + 0x3ce4]'])
        # 0x288df0cb with sar 4 divides by 101 for every product the pause index can take (+f18 * 0..100).
        self.assertTrue(all((n * 0x288df0cb) >> 32 >> 4 == n // 101 for n in range(0, 101 * 1000)))
        # StreamOut writes the same fields and +3cd0; with flag 0 and names it embeds each file, else writes 0.
        wr = self.ins(0x10006320, 0x1aa)
        writes = [o for m, o in wr if m == 'lea' and '[esi + 0x3' in o]
        self.assertEqual(writes, ['ebx, [esi + 0x3c68]', 'edx, [esi + 0x3cb4]', 'eax, [esi + 0x3cc0]', 'ecx, [esi + 0x3cc4]', 'edx, [esi + 0x3cc8]', 'eax, [esi + 0x3cd0]',
                                  'ecx, [esi + 0x3ce8]', 'edx, [esi + 0x3cec]', 'eax, [esi + 0x3ce4]'])
        for op in [('call', 'dword ptr [0x1001d5ac]'), ('mov', 'al, byte ptr [esp + 0x44]'), ('call', 'dword ptr [0x1001d5a8]'), ('push', '0x10024ab8'), ('call', 'dword ptr [0x1001d5a4]'),
                   ('mov', 'dword ptr [esp + 0x48], 0')]:
            self.assertIn(op, wr)
        self.assertEqual(self.pe.get_data(0x24ab8, 3), b'rb\0')
        # InitOutlineMenu: the base popup, CheckMenuItem 0x4eec+direction and 0x4ef3/4/5, the grays and removals.
        menu = self.ins(0x100064d0, 0x298)
        for op in [('add', 'ecx, 0x4eec'), ('mov', 'eax, 0x4ef3'), ('add', 'edx, 0x4ef4'), ('push', '0x4eea'), ('push', '0x4eeb'), ('push', '0x4ee8'), ('cmp', 'eax, 0x4eec'),
                   ('cmp', 'eax, 0x4ef3'), ('cmp', 'eax, 0x4ef2'), ('push', '0x401'), ('push', '0x400'), ('push', '0x4ef0'), ('cmp', 'dword ptr [edi + 0x3cd0], 1'), ('add', 'eax, 0x4ef1'),
                   ('mov', 'dword ptr [esp + 0x14], 0x2c'), ('mov', 'dword ptr [esp + 0x28], 4'), ('mov', 'dword ptr [edx + 0xf74], edi'), ('mov', 'byte ptr [eax + 0xf68], 1')]:
            self.assertIn(op, menu)
        # ProcessOutlineMenu's table for 0x4ee8..0x4ef5.
        table = {0x4ee8 + i: self.u32(0x10007a14 + 4 * i) for i in range(14)}
        self.assertEqual(table, {0x4ee8: 0x100078f8, 0x4ee9: 0x100078e3, 0x4eea: 0x10007a0d, 0x4eeb: 0x10007a0d, 0x4eec: 0x1000799e, 0x4eed: 0x1000799e, 0x4eee: 0x1000799e,
                                 0x4eef: 0x1000799e, 0x4ef0: 0x10007a0d, 0x4ef1: 0x1000797c, 0x4ef2: 0x10007992, 0x4ef3: 0x10007907, 0x4ef4: 0x10007916, 0x4ef5: 0x10007925})
        proc = self.ins(0x100078c0, 0x154)
        for op in [('call', '0x10013cb0'), ('mov', 'dword ptr [esi + 0x3cf4], 0'), ('mov', 'dword ptr [esi + 0x3ce4], 0xffffffff'), ('mov', 'dword ptr [esi + 0x3ce4], 0xfffffffe'),
                   ('mov', 'al, byte ptr [0x10024f20]'), ('push', '0x10007750'), ('push', '0xdd'), ('call', 'dword ptr [0x1001d798]'), ('mov', 'byte ptr [esi + 0x3cec], 0'),
                   ('mov', 'dword ptr [esi + 0x3d24], 1'), ('mov', 'byte ptr [esi + 0x3cec], 1'), ('call', 'dword ptr [0x1001d0ac]'), ('and', 'eax, 2'),
                   ('mov', 'dword ptr [esi + 0x3d1c], 0xffffffff'), ('mov', 'dword ptr [esi + 0x3d1c], 1')]:
            self.assertIn(op, proc)
        # RemovePt steps +3cf8 back; InsertPtAt is 100183b0, then only a +3cf0 sprite's +34.
        self.assertIn(('mov', 'dword ptr [esi + 0x3cf8], eax'), self.ins(0x10006770, 0x56))
        ins = self.ins(0x100067d0, 0x40)
        self.assertEqual(ins[12:16], [('call', '0x100183b0'), ('mov', 'ecx, dword ptr [ebx + 0x3cf0]'), ('test', 'ecx, ecx'), ('je', '0x100069b5')])
        # UpdateBMPSprite's gate: +3cf0, +3cd0, +3cdc, the pause and GetTickCount (unsigned jae), then 10006d86 returns.
        gate = self.ins(0x100069c0, 0xb6)
        for op in [('mov', 'eax, dword ptr [esi + 0x3cf0]'), ('mov', 'eax, dword ptr [esi + 0x3cd0]'), ('mov', 'eax, dword ptr [esi + 0x3cdc]'), ('call', 'dword ptr [0x1001d01c]'),
                   ('jae', '0x10006d86'), ('jle', '0x10006d86')]:
            self.assertIn(op, gate)
        self.assertEqual(self.ins(0x10006d86, 0xe), [('mov', 'eax, dword ptr [esi + 0x3cf0]'), ('test', 'eax, eax'), ('je', '0x1000770e')])
        # 15c30: New Path is 0x4ec (168e9: PetzNew(0x3d34), EH state 0, 10005820(area, +d24, 1, 1)); the >0x4e6e table
        # sends the path rows to +2f4(hwnd, wParam, 0) at 165f4 and 0x4ef6 to 16474; 0x4eea/0x4eeb have no row.
        rows = self.pe.get_data(0x16f60, 1)
        self.assertEqual(self.u32(0x10016f4c + 4 * rows[0]), 0x100168e9)
        new = self.ins(0x100168e9, 0x3a)
        for op in [('push', '0x3d34'), ('mov', 'dword ptr [esp + 0x40], 0'), ('lea', 'ecx, [esi + 0xd24]'), ('call', '0x10005820')]:
            self.assertIn(op, new)
        self.assertEqual([o for m, o in new if m == 'push'][1:5], ['1', '1', 'ecx', 'esi'])
        umap = self.u32(0x10022ac8 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap - IB, 8)), (-1, 0x1001bfac))
        self.assertEqual(self.ins(0x1001bfac, 10)[2], ('call', '0x10017b00'))
        b = self.pe.get_data(0x16ea4, 0x88)
        arm = {0x4e6f + i: self.u32(0x10016e88 + 4 * x) for i, x in enumerate(b)}
        self.assertEqual(sorted(i for i, a in arm.items() if a == 0x100165f4), [0x4e84, 0x4e87, 0x4e88, 0x4e89, 0x4e8c, 0x4e8d, 0x4e8e, 0x4e8f, 0x4ee8, 0x4ee9, 0x4eec, 0x4eed, 0x4eee,
                                                                               0x4eef, 0x4ef0, 0x4ef1, 0x4ef2, 0x4ef3, 0x4ef4, 0x4ef5])
        self.assertEqual((arm[0x4ef6], arm[0x4eea], arm[0x4eeb], arm[0x4e8a]), (0x10016474, 0x10016e4d, 0x10016e4d, 0x10016594))
        self.assertEqual(self.ins(0x100165f4, 0x1f), [('mov', 'edx, dword ptr [esp + 0x50]'), ('mov', 'ecx, dword ptr [esi + 0xf74]'), ('push', '0'), ('push', 'edx'),
                                                       ('mov', 'edx, dword ptr [esp + 0x50]'), ('mov', 'eax, dword ptr [ecx]'), ('push', 'edx'), ('call', 'dword ptr [eax + 0x2f4]'),
                                                       ('jmp', '0x10016e4d')])
        # 1000d910's +d24 row (PetzNew(0x3d34), EH state 5, 10005820(area, +d24, 0, 1), +318(input, flag)) and 1000cd50's (+31c(output, flag)).
        row = self.ins(0x1000df51, 0x5c)
        for op in [('push', '0x3d34'), ('mov', 'dword ptr [esp + 0x34], 5'), ('lea', 'ecx, [ebx + 0xd24]'), ('call', '0x10005820'), ('mov', 'ecx, dword ptr [esp + 0x40]'),
                   ('call', 'dword ptr [edx + 0x318]'), ('cmp', 'eax, dword ptr [ebx + 0xd28]')]:
            self.assertIn(op, row)
        self.assertEqual([o for m, o in row if m == 'push'][1:5], ['1', '0', 'ecx', 'ebx'])
        umap = self.u32(0x10022450 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap + 8 * 5 - IB, 8)), (-1, 0x1001ba97))
        self.assertEqual(self.ins(0x1001ba97, 10)[2], ('call', '0x10017b00'))
        save = self.ins(0x1000d008, 0x3f)
        for op in [('mov', 'eax, dword ptr [ebp + 0xd28]'), ('mov', 'edx, dword ptr [ebp + 0xd24]'), ('mov', 'edx, dword ptr [esp + 0x70]'), ('call', 'dword ptr [eax + 0x31c]')]:
            self.assertIn(op, save)
        # The Editor update calls every path's +314.
        self.assertEqual(self.ins(0x1000c28b, 0x1d)[4:], [('mov', 'ecx, dword ptr [edi + 0xd24]'), ('mov', 'ecx, dword ptr [ecx + esi*4]'), ('mov', 'edx, dword ptr [ecx]'),
                                                           ('call', 'dword ptr [edx + 0x314]')])

    def test_path_menu_220_and_dialog_266(self):
        def resource(kind, name):
            for t in self.exe.DIRECTORY_ENTRY_RESOURCE.entries:
                if t.id == kind:
                    d = next(e for e in t.directory.entries if e.id == name).directory.entries[0].data.struct
                    return self.exe.get_data(d.OffsetToData, d.Size)
        data = resource(4, 220)
        rows, at = [], 4
        while at < len(data):
            flags = struct.unpack_from('<H', data, at)[0]; at += 2
            ident = None if flags & 0x10 else struct.unpack_from('<H', data, at)[0]
            at += 0 if flags & 0x10 else 2
            end = data.index(b'\0\0', at)
            while (end - at) % 2: end = data.index(b'\0\0', end + 1)
            rows.append((ident, data[at:end].decode('utf-16le'))); at = end + 2
        self.assertEqual(rows, [(None, 'Path'), (0x4e8a, 'Select This Path'), (0x4ee8, 'Start Sprite Now'), (0, ''), (0x4ee9, 'Load Bitmap...'), (0x4eea, 'Travel Speed'),
                                (0x4eeb, 'Offscreen Pause'), (None, 'Travel Direction'), (0x4eec, 'Left to Right'), (0x4eed, 'Right to Left'), (0x4eee, 'Back and Forth'),
                                (0x4eef, 'Random'), (0x4ef0, 'Frame Rate'), (None, 'Frame Direction'), (0x4ef1, 'Forwards'), (0x4ef2, 'Back and Forth'),
                                (None, 'Transparet Color'), (0x4ef3, 'None'), (0x4ef4, 'Upper Left Corner'), (0x4ef5, 'Specify...'), (0, ''), (0x4ef6, 'Delete This Path')])
        dialog = resource(5, 266)
        self.assertIn('New Path'.encode('utf-16le'), dialog)
        self.assertIn(struct.pack('<H', 0x4ec), dialog)
        self.assertIn('Animated Sprite'.encode('utf-16le'), dialog)

    def test_interaction_bodies_and_tables(self):
        # Sprite_Interaction (page 15, Area +d30): constructor 10008190, deleting destructor 100084a0/100084d0,
        # InitOutlineMenu 10008690, StreamIn 10008840, StreamOut 100089d0, SetDirty 10008ab0, ProcessOutlineMenu
        # 10008ae0 (with its jump table), HandleOutlineMenu 10008c10, OKToDrag 10008e50, ShowSprite 10008ec0,
        # HideSprite 10008fd0; the save's interaction sounds 1000d27e..1000d382, the reader's +d30 row, New Interaction
        # 16923 and InsertSoundMenus 10017650. The Ghidra cache names these bodies 0x1000 higher.
        for rva, size, digest in [
            (0x8190, 0x30d, 'fb39cddcb2d5f81feb491e834c9cfa12ba6868fc345cf1c378c0b17d2e2e93f5'),
            (0x84a0, 0x2b, '3106fac1e339c5ae5024c834f38ec38e1902f29df6a677fe403e74e61e1229f9'),
            (0x84d0, 0x1b6, 'd10385799a43e091f89721ec3d33d22d4d36cec2942dbf2e9ed3f27565826b94'),
            (0x8690, 0x1a1, 'c16c39009030da3e5a70385072471e2d5b71a190d8e6744acf540ee2f588c65a'),
            (0x8840, 0x181, 'f02d996749aa61b4b38b9522987b2fe04a2a974ab2d761609dfa9df4c6ae193d'),
            (0x89d0, 0xd8, '429f458cb1f6663736e822022fb5e2a2d54d0cb230eb76c92da4825cd577d80a'),
            (0x8ab0, 0x29, '16cbb17a6ec781aef0f7083ef5807f0bb663d4e6b4920332c017ecaf5a1c1ff3'),
            (0x8ae0, 0x128, '36a462a943949461389a7fba2bbde0df8e46fda57191eaffcff66a2dff373d6b'),
            (0x8c10, 0x177, 'bbd3034c31accf26df2bdf976db25b59e3a6da60962d55656b040d92fb1b1e2b'),
            (0x8e50, 0x67, '22097d01acfb055efbd3637fbcf8028c6ba36f6e6a181f08f9d90ccd141a3ef9'),
            (0x8ec0, 0x10c, 'f2d2fb94363126a45bb138e573ffc4c9053bfe1fc2f73d19587081f3df2329a0'),
            (0x8fd0, 0x5c, 'aa6aa77de192ded45de050172e137f97df17589bfdf1adb55971833a08d48dfd'),
            (0xd27e, 0x104, 'aad3c37ca1e5c4755f1b2797313bb6fa34f51827e8bb2a22179b0453ba5161d3'),
            (0xde77, 0x56, 'f8fee07548efdaea23601ad331221d457f33683e4974953a5a18a851645a15c8'),
            (0x16923, 0x3a, '92994da385f481a4c786ca10bd6c9ea6a7328bf1ba1f1cb12e00f7aa46739f5e'),
            (0x17650, 0x2c2, 'ca2ceedf6b24f8398b4976945dd3fd29e9620f3f28e4f6ee28b070d8f73a4472')]:
            self.assertEqual(sha256(self.pe.get_data(rva, size)).hexdigest(), digest, hex(rva))
        # The table differs from the Outline's in +0, +4c, +2e4, +2ec, +2f0, +2f4, +304 and +308 and adds +314/+318.
        outline, interaction = 0x1001d950, 0x1001fc14
        differ = {slot: self.u32(interaction + slot) for slot in range(0, 0x314, 4) if self.u32(interaction + slot) != self.u32(outline + slot)}
        self.assertEqual(differ, {0: 0x100084a0, 0x4c: 0x10008ab0, 0x2e4: 0x10008c10, 0x2ec: 0x10008ec0, 0x2f0: 0x10008fd0, 0x2f4: 0x10008ae0, 0x304: 0x10008690, 0x308: 0x10008e50})
        self.assertEqual([self.u32(interaction + s) for s in (0x314, 0x318)], [0x10008840, 0x100089d0])
        self.assertEqual((self.u32(0x1001fbe0), self.u32(0x1001fbe0 + 8)), (0x100025a0, 0x10003210))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1ff38, 8)), (-0x130, 0x3bb0))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x1ff30, 8)), (-4, 0x8ac))
        self.assertEqual(self.pe.get_data(0x24218, 12), b'Interaction\0')
        self.assertEqual(self.pe.get_data(0x24b10, 25), b'.?AVSprite_Interaction@@\0')
        # Its Sprite_BMP (+3cc8, vtable 1001ff98: +0 100092b0, +2d8 StreamIn 10009660, +2dc StreamOut 10009970, +2e0/+2e4
        # Show/Hide) has GetClassID 0xd1 (10009250) and is only built by StreamIn and UpdateBMP 10008d90 (Browse).
        self.assertEqual([self.u32(0x1001ff98 + s) for s in (0, 0x2d8, 0x2dc, 0x2e0, 0x2e4)], [0x100092b0, 0x10009660, 0x10009970, 0x10009270, 0x100092a0])
        self.assertEqual(self.ins(0x10009250, 5), [('mov', 'ax, 0xd1'), ('ret', '')])
        callers = [i.address for i in self.md.disasm(self.pe.get_data(0x1000, 0x1a000), 0x10001000) if i.mnemonic == 'call' and i.op_str == '0x10009030']
        self.assertEqual(callers, [0x10008950, 0x10008dd8, 0x1001425f])

    def test_interaction_constructor_and_destructor(self):
        ctor = self.ins(0x10008190, 0x30d)
        for op in [('mov', 'dword ptr [esi + 0x130], 0x1001ff38'), ('mov', 'dword ptr [esi + 0x3434], 0x1001ff30'), ('lea', 'eax, [esi + 0x3ce0]'), ('call', '0x100011f0'),
                   ('mov', 'dword ptr [esi + 0x3ccc], edi'), ('call', 'dword ptr [0x1001d1b0]'), ('mov', 'dword ptr [esi], 0x1001fc14'), ('mov', 'dword ptr [esi + 0x3430], 0x1001fbe0'),
                   ('mov', 'dword ptr [esi + 0x364c], 0x1001fbd0'), ('mov', 'dword ptr [edx + esi + 0x130], 0x1001fbc0'), ('mov', 'dword ptr [esi + 0x3cc8], edi'),
                   ('mov', 'byte ptr [esi + 0x3c61], 1'), ('mov', 'byte ptr [esi + 0x3c62], 1'), ('mov', 'byte ptr [esi + 0x3cc0], 0'), ('mov', 'dword ptr [esi + 0x3cd8], 0xffffffff'),
                   ('mov', 'dword ptr [esi + 0x3cc4], edi'), ('mov', 'dword ptr [esi + 0x3cb0], 0xcf'), ('mov', 'dword ptr [esi + 0x3cb8], 0xf'), ('mov', 'eax, 0x64'), ('mov', 'eax, 0xc8'),
                   ('call', '0x10001c80'), ('call', '0x10017cd0'), ('sub', 'eax, 9'), ('add', 'edx, 9'), ('call', 'dword ptr [0x1001d0d8]'), ('push', '0x10024218'), ('push', '0xfa0'),
                   ('call', 'dword ptr [edi + 0x1f4]'), ('call', 'dword ptr [edi + 0x2fc]'), ('call', 'dword ptr [edi + 0x2c]'), ('call', '0x1000ede0'), ('call', '0x10001990'),
                   ('call', 'dword ptr [edx + 0x2f8]'), ('call', 'dword ptr [0x1001d504]'), ('call', 'dword ptr [0x1001d4cc]'), ('call', 'dword ptr [0x1001d4d4]'), ('call', '0x100198a0'),
                   ('ret', '0x10')]:
            self.assertIn(op, ctor)
        # The bounds go to AlpoSprite::SetDrawRect (import 1001d0d8) before InitAlpoSprite (+1f4).
        self.assertLess(ctor.index(('call', 'dword ptr [0x1001d0d8]')), ctor.index(('call', 'dword ptr [edi + 0x1f4]')))
        full = pefile.PE(str(GAME / 'Resource/Area/Editor.env'))
        names = {i.address: (i.name.decode() if i.name else i.ordinal) for d in full.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        exe = {e.ordinal: e.name.decode() for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
        self.assertEqual([exe[names[a]] for a in (0x1001d0d8, 0x1001d46c, 0x1001d5c8, 0x1001d514, 0x1001d510)],
                         ['?SetDrawRect@AlpoSprite@@UAEABU?$XTRect@HJ@@ABU2@@Z', '?SetDirty@AlpoSprite@@UAE_N_N@Z', '?GetInHostName@AlpoSprite@@QBEPBDXZ', '?XSoundStopMine@XSound@@QBEXXZ', '??0mystring@@QAE@PBD@Z'])
        # Unwind 1001b080: state 0 the virtual base when most derived, 1 100016e0, 2 10004490(+3ccc).
        fi = 0x10021ca8
        self.assertEqual((self.u32(fi), self.u32(fi + 4)), (0x19930520, 3))
        umap = self.u32(fi + 8)
        self.assertEqual([struct.unpack('<iI', self.pe.get_data(umap + 8 * i - IB, 8)) for i in range(3)], [(-1, 0x1001b040), (0, 0x1001b064), (1, 0x1001b06f)])
        self.assertEqual(self.ins(0x1001b040, 0xa)[:2], [('mov', 'eax, dword ptr [ebp - 0x45c]'), ('and', 'eax, 1')])
        self.assertEqual(self.ins(0x1001b06f, 0x11), [('mov', 'ecx, dword ptr [ebp - 0x440]'), ('add', 'ecx, 0x3ccc'), ('jmp', '0x10004490')])
        # 100084a0: 100084d0, ~XSmartObject(+3ce0), PetzDelete when flagged. 100084d0 deletes +3cc8 through +0, frees each
        # +3ccc row and the array, then the Outline body: Shell +2d, the rand pair, the points and ~AlpoSprite.
        self.assertEqual(self.ins(0x100084a0, 0x2b)[1:4], [('mov', 'esi, ecx'), ('call', '0x100084d0'), ('lea', 'ecx, [esi + 0x3ce0]')])
        dtor = self.ins(0x100084d0, 0x1b6)
        for op in [('mov', 'ecx, dword ptr [esi + 0x3cc8]'), ('call', 'dword ptr [edx]'), ('mov', 'eax, dword ptr [esi + 0x3cd0]'), ('mov', 'edi, dword ptr [esi + 0x3ccc]'),
                   ('mov', 'dword ptr [esi], 0x1001d950'), ('mov', 'cl, byte ptr [eax + 0x2d]'), ('call', 'dword ptr [edx + 0x28]'), ('call', 'dword ptr [0x1001d0ac]'),
                   ('mov', 'eax, dword ptr [esi + 0x3c64]'), ('call', 'dword ptr [0x1001d4b8]')]:
            self.assertIn(op, dtor)
        self.assertEqual(sum(1 for op in dtor if op == ('call', 'dword ptr [0x1001d0ac]')), 2)

    def test_interaction_streams_menu_and_rows(self):
        # StreamIn: 10017ee0, points, +3cb4, +2c(+2fc), +3cd8, the sounds (10018110, mystring::StreamIn), +3cc4, then a byte
        # read into the istream argument slot; set, PetzNew(0x3cac), Sprite_BMP 10009030(this, 0, 1), its +2d8, and +3c74.
        rd = self.ins(0x10008840, 0x181)
        reads = [o for m, o in rd if m == 'lea' and '[esi + 0x3' in o]
        self.assertEqual(reads, ['ebx, [esi + 0x3c64]', 'ecx, [esi + 0x3cb4]', 'eax, [esi + 0x3cd8]', 'ebx, [esi + 0x3ccc]', 'edx, [esi + 0x3cc4]'])
        for op in [('call', '0x10017ee0'), ('call', '0x10018110'), ('call', 'dword ptr [0x1001d59c]'), ('lea', 'eax, [esp + 0x48]'), ('push', '0x3cac'), ('call', '0x10009030'),
                   ('call', 'dword ptr [edx + 0x2d8]'), ('cmp', 'dword ptr [edx + 0x3c74], ebx'), ('ret', '8')]:
            self.assertIn(op, rd)
        # StreamOut: the count, points, +3cb4, +3cd8, +3cd0, the sounds, +3cc4, then 0, or 1 and the Sprite_BMP's +2dc.
        wr = self.ins(0x100089d0, 0xd8)
        self.assertEqual([o for m, o in wr if m == 'lea' and '[esi + 0x3' in o], ['ebp, [esi + 0x3c68]', 'edx, [esi + 0x3cb4]', 'eax, [esi + 0x3cd8]', 'eax, [esi + 0x3cd0]', 'edx, [esi + 0x3cc4]'])
        for op in [('call', 'dword ptr [0x1001d5ac]'), ('mov', 'byte ptr [esp + 0x1c], 0'), ('mov', 'byte ptr [esp + 0x1c], 1'), ('call', 'dword ptr [edx + 0x2dc]')]:
            self.assertIn(op, wr)
        # InitOutlineMenu: the base popup inlined, 10017650(menu, +3ccc, 0), whose third argument is GetSubMenu's position.
        menu = self.ins(0x10008690, 0x1a1)
        at = menu.index(('call', '0x10017650'))
        self.assertEqual(menu[at - 4:at], [('lea', 'ecx, [esi + 0x3ccc]'), ('push', '0'), ('push', 'ecx'), ('push', 'edi')])
        sounds = self.ins(0x10017650, 0x2c2)
        self.assertEqual([sounds[i - 3:i + 1] for i, op in enumerate(sounds) if op == ('call', 'dword ptr [0x1001d764]')][0][0], ('mov', 'ecx, dword ptr [esp + 0x4f8]'))
        for op in [('mov', 'eax, 0x4e8c'), ('add', 'edx, 0x4e8d'), ('mov', 'dword ptr [esp + 0xc], 0x4e88'), ('mov', 'dword ptr [esp + 0x10], 0x4e89'), ('mov', 'dword ptr [esp + 0x14], 0x4e8f'),
                   ('mov', 'ecx, dword ptr [esp + eax*4 + 0xc]'), ('cmp', 'dword ptr [eax + 0x3c8c], 2'), ('push', '0x4e8b'), ('push', '0x4e8f'), ('mov', 'dword ptr [esp + 0x1c], 0x2c'),
                   ('mov', 'dword ptr [esp + 0x30], 4'), ('cmp', 'eax, 0x4e8c'), ('push', '0x401'), ('mov', 'dword ptr [edx + 0xf74], esi'), ('mov', 'byte ptr [eax + 0xf68], 1')]:
            self.assertIn(op, menu)
        self.assertEqual([o for m, o in menu if m in ('call', 'mov') and '0x1001d7' in o],
                         ['dword ptr [0x1001d770]', 'dword ptr [0x1001d768]', 'dword ptr [0x1001d764]', 'ebx, dword ptr [0x1001d784]', 'ebx, dword ptr [0x1001d774]',
                          'dword ptr [0x1001d77c]', 'dword ptr [0x1001d778]', 'dword ptr [0x1001d780]'])
        # ProcessOutlineMenu's table for 0x4e87..0x4e8f.
        table = {0x4e87 + i: self.u32(0x10008be4 + 4 * i) for i in range(9)}
        self.assertEqual(table, {0x4e87: 0x10008b01, 0x4e88: 0x10008b15, 0x4e89: 0x10008b23, 0x4e8a: 0x10008be0, 0x4e8b: 0x10008be0, 0x4e8c: 0x10008b3f, 0x4e8d: 0x10008b62,
                                 0x4e8e: 0x10008b81, 0x4e8f: 0x10008b31})
        proc = self.ins(0x10008ae0, 0x104)
        for op in [('add', 'eax, 0xffffb179'), ('cmp', 'eax, 8'), ('call', '0x10013cb0'), ('mov', 'dword ptr [esi + 0x3cc4], 0'), ('mov', 'dword ptr [esi + 0x3cc4], 1'),
                   ('mov', 'dword ptr [esi + 0x3cc4], 2'), ('mov', 'dword ptr [esi + 0x3cd8], 0xffffffff'), ('mov', 'dword ptr [esi + 0x3cd8], 0xfffffffe'), ('call', 'dword ptr [edx + 0x4c]'),
                   ('mov', 'al, byte ptr [0x10024f20]'), ('push', '0x10007750'), ('push', '0xdd'), ('call', 'dword ptr [0x1001d798]'), ('mov', 'dword ptr [esi + 0x3cd8], eax')]:
            self.assertIn(op, proc)
        # HandleOutlineMenu is Sprite_Surface_Below's 10004800 on +3ccc instead of +3cd0.
        norm = lambda rows: [(m, re.sub(r'0x[0-9a-f]+', 'N', o)) for m, o in rows]
        self.assertEqual(norm(self.ins(0x10008c10, 0x177)), norm(self.ins(0x10004800, 0x177)))
        self.assertIn(('lea', 'esi, [edi + 0x3ccc]'), self.ins(0x10008c10, 0x177))
        # OKToDrag walks Editor +d30 and each Sprite_BMP's +228; ShowSprite and HideSprite are the Outline's
        # 100014b0/100014e0 around the Sprite_BMP branches; SetDirty is AlpoSprite::SetDirty then the Sprite_BMP's +4c.
        drag = self.ins(0x10008e50, 0x67)
        for op in [('add', 'esi, 0xd30'), ('mov', 'ecx, dword ptr [ecx + 0x3cc8]'), ('call', 'dword ptr [edx + 0x228]'), ('xor', 'al, al'), ('mov', 'al, 1'), ('ret', '8')]:
            self.assertIn(op, drag)
        show = self.ins(0x10008ec0, 0x10c)
        self.assertEqual(show[3:10], [('mov', 'ecx, dword ptr [0x1001d4d0]'), ('push', '-1'), ('push', 'esi'), ('call', 'dword ptr [0x1001d4cc]'), ('mov', 'eax, dword ptr [esi]'), ('push', '1'), ('mov', 'ecx, esi')])
        self.assertIn(('mov', 'dword ptr [esi + 0x3b6c], 0xffff34e0'), show)
        hide = self.ins(0x10008fd0, 0x5c)
        self.assertEqual(hide[2:5], [('mov', 'eax, dword ptr [esi + 0x3cc8]'), ('test', 'eax, eax'), ('je', '0x1000901d')])
        self.assertEqual(hide[-4:], [('push', 'esi'), ('call', 'dword ptr [0x1001d4d4]'), ('pop', 'esi'), ('ret', '')])
        self.assertEqual(self.ins(0x10008ab0, 0x29)[4:9], [('push', 'eax'), ('call', 'dword ptr [0x1001d46c]'), ('mov', 'ecx, dword ptr [esi + 0x3cc8]'), ('mov', 'bl, al'), ('test', 'ecx, ecx')])
        # 15c30: New Interaction is 0x4f3 (16923: PetzNew(0x3cec), EH state 5, 10008190(area, +d30, 1, 1)); the >0x4e6e table
        # sends 0x4e71 to Add / Remove Sounds 1001642e, 0x4e86 to 16474, 0x4e8a to 16594, and 0x4e8b has no row.
        rows = self.pe.get_data(0x16f60, 8)
        self.assertEqual(self.u32(0x10016f4c + 4 * rows[0x4f3 - 0x4ec]), 0x10016923)
        new = self.ins(0x10016923, 0x3a)
        for op in [('push', '0x3cec'), ('mov', 'dword ptr [esp + 0x40], 5'), ('lea', 'edx, [esi + 0xd30]'), ('call', '0x10008190')]:
            self.assertIn(op, new)
        self.assertEqual([o for m, o in new if m == 'push'][1:5], ['1', '1', 'edx', 'esi'])
        umap = self.u32(0x10022ac8 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap + 8 * 5 - IB, 8)), (-1, 0x1001bfb7))
        self.assertEqual(self.ins(0x1001bfb7, 10)[2], ('call', '0x10017b00'))
        b = self.pe.get_data(0x16ea4, 0x88)
        arm = {0x4e6f + i: self.u32(0x10016e88 + 4 * x) for i, x in enumerate(b)}
        self.assertEqual((arm[0x4e71], arm[0x4e86], arm[0x4e8a], arm[0x4e8b], arm[0x4e85]), (0x1001642e, 0x10016474, 0x10016594, 0x10016e4d, 0x10016e4d))
        self.assertIn(('push', '0xd0'), self.ins(0x1001642e, 0x46))
        # 1000d910's +d30 row (PetzNew(0x3cec), EH state 4, 10008190(area, +d30, 0, 1), +314(input, flag)) and 1000cd50's (+318(output, flag)).
        row = self.ins(0x1000de77, 0x5c)
        for op in [('push', '0x3cec'), ('mov', 'dword ptr [esp + 0x34], 4'), ('lea', 'ecx, [ebx + 0xd30]'), ('call', '0x10008190'), ('mov', 'ecx, dword ptr [esp + 0x40]'),
                   ('call', 'dword ptr [edx + 0x314]'), ('cmp', 'eax, dword ptr [ebx + 0xd34]')]:
            self.assertIn(op, row)
        self.assertEqual([o for m, o in row if m == 'push'][1:5], ['1', '0', 'ecx', 'ebx'])
        umap = self.u32(0x10022450 + 8)
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(umap + 8 * 4 - IB, 8)), (-1, 0x1001ba8c))
        self.assertEqual(self.ins(0x1001ba8c, 10)[2], ('call', '0x10017b00'))
        save = self.ins(0x1000cfc9, 0x3f)
        for op in [('mov', 'eax, dword ptr [ebp + 0xd34]'), ('mov', 'ecx, dword ptr [ebp + 0xd30]'), ('mov', 'eax, dword ptr [esp + 0x70]'), ('call', 'dword ptr [edx + 0x318]')]:
            self.assertIn(op, save)
        # 1000d27e: each interaction's +3ccc sounds, an inlined strcmp against the list, mystring(const char*), 10018240, 10019980.
        sounds = self.ins(0x1000d27e, 0x104)
        for op in [('mov', 'eax, dword ptr [ecx + 0xd34]'), ('mov', 'eax, dword ptr [ecx + 0xd30]'), ('add', 'esi, 0x3ccc'), ('cmp', 'bl, byte ptr [esi]'), ('call', 'dword ptr [0x1001d510]'),
                   ('call', '0x10018240'), ('call', '0x10019980')]:
            self.assertIn(op, sounds)
        # The Editor update's hit test casts s_UserStop to Sprite_Interaction (RTTI 10024b08 from AlpoSprite 100247a8).
        self.assertEqual(self.ins(0x1000c0a0, 0xa), [('push', '0x10024b08'), ('push', '0x100247a8')])

    def test_interaction_menu_207_and_dialog_267(self):
        def resource(kind, name):
            for t in self.exe.DIRECTORY_ENTRY_RESOURCE.entries:
                if t.id == kind:
                    d = next(e for e in t.directory.entries if e.id == name).directory.entries[0].data.struct
                    return self.exe.get_data(d.OffsetToData, d.Size)
        data = resource(4, 207)
        rows, at = [], 4
        while at < len(data):
            flags = struct.unpack_from('<H', data, at)[0]; at += 2
            ident = None if flags & 0x10 else struct.unpack_from('<H', data, at)[0]
            at += 0 if flags & 0x10 else 2
            end = data.index(b'\0\0', at)
            while (end - at) % 2: end = data.index(b'\0\0', end + 1)
            rows.append((ident, data[at:end].decode('utf-16le'))); at = end + 2
        self.assertEqual(rows, [(None, 'popup'), (0x4e8a, 'Select This Interaction'), (0, ''), (None, 'Play Sound...'), (0x4e71, 'Add / Remove Sounds ...'), (0, ''), (0, ''),
                                (0x4e87, 'Load Bitmap...'), (0x4e8b, 'Frame Rate'), (None, 'Show Bitmap'), (0x4e88, 'Toggle on Click'), (0x4e89, 'Show While Clicked'),
                                (0x4e8f, 'Play Animation Once'), (None, 'Transparent Color'), (0x4e8c, 'None'), (0x4e8d, 'Upper Left Corner'), (0x4e8e, 'Specify...'), (0, ''),
                                (0x4e86, 'Delete this Interaction')])
        dialog = resource(5, 267)
        self.assertIn('New Interaction'.encode('utf-16le'), dialog)
        self.assertIn(struct.pack('<H', 0x4f3), dialog)
        self.assertIn('when a user or a Petz interacts with them'.encode('utf-16le'), dialog)

if __name__ == '__main__':
    unittest.main()
