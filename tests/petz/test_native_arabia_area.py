"""Original Arabia.env Area_Arabia bytes behind web/native-arabia-*.js.

Pins the module identity and resource closure, the Area bodies the port
implements, the root table's own and inherited slots, the vbtable and smart
pointer tables, the constructor's stores, the ledge and region rectangles, the
four Sprite_StaticVaseLid (EXE class) and their groups, the themed toy and gem
tables, the street-sound draws, the mini-game rectangle and type, and the host
arguments and branches of MakeHostCharacter/KillHostCharacter."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_arabia_inventory import INVENTORY
from server.petz.native_arabia_resources import native_arabia_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (length to the final ret inclusive, sha256)
    0x1110: (0xff, 'f6a9e96f8c6048f599de4488228fbb9a15cc4d5fa273a075d9d791e76d0e44a0'),  # constructor
    0x1210: (3, '01cb47d078b4841b8408ec4fe278efa83115c6f6e101972987507d2b2b57dcf0'),  # +cc: xor al,al; ret
    0x1220: (3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +e8: mov al,1; ret
    0x12e0: (0xd2, '0db9e7bd805a3c074a3e9700cfc5ebede98e8a6b6c58a8803dd61417b5413e32'),  # RealGoToArea (vase lids)
    0x13f0: (0x28a, 'e782dadbec093b8d792bd927f97ade35438de93eb36a6731ab3f833c6219b31a'),  # street sounds
    0x1680: (0x66, '2559977ca8d860c3b1238af8f7cdf4292e368364bc848acbfa59138ff8ebe68d'),  # RunUpdate
    0x16f0: (0xd4, 'a49036ec47cd50b49d4861348a3908d18df1d091220c48cb5c2daf22c23d159f'),  # RunClicks
    0x17d0: (0x79, 'ac79c4afd73bc7a6c330034ace4e8e7146c389049a42a3b9daec4e24664d3132'),  # SetAdjRegion
    0x1850: (0x1b, 'a37491facd11bf69db95965f6f2ddb7f2ca865117543fbe1599418acdbbc13b3'),  # GetWorldBoundary
    0x1870: (0x1c4, '78ab87471332300aaab1cd1cc7d9386bd820c24620fc2315c176e3ec896e7941'),  # RealInitArea
    0x1a60: (0x3e, '80730b47d7097dccdb46187b80cf9b16ed89e8be0669b422a5bbd72751d34981'),  # RealExitArea
    0x1aa0: (0x185, '6a31d8248b341c36c1a73201b6235297cf2d922f9add62beb48125b60fbccc49'),  # InitTempAlpo
    0x1c30: (0xa7, '3456216e971dce1a9cdc6d287a2c835e244b25681c9722062f36e1fdf9abff06'),  # KillTempAlpo
    0x1ce0: (3, '1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a'),  # RealFillOnce: ret 8
    0x1cf0: (0x366, '504faeab833f79383f001e0dbf0bad165b4070eccad766a2a7e7bae89f675f03'),  # MakeHostCharacter
    0x20f0: (0x8d, '543e3e4969f5dbd17115732d64d7ba71dbf3a18e634abefa323c6cde2e562312'),  # SetHostCharacterInfo
    0x2180: (0x8c, '6df9bf1f714f138553819c8600ce1340d48145f9e4c88be245fb2d5a3dc708fb'),  # KillHostCharacter
    0x2240: (0xa7, '4163378b3d21088951ffaa187d466a6f262e6e4a684c351003b3ca1bbd732fa3'),  # GetSprite
}
LOCAL = {0x0: 0x16f0, 0x8: 0x1680, 0x1c: 0x1ce0, 0x30: 0x1870, 0x78: 0x12e0, 0x7c: 0x1a60, 0x8c: 0x1aa0, 0x90: 0x1c30,
         0xcc: 0x1210, 0xe8: 0x1220, 0xf0: 0x1850, 0xf4: 0x17d0, 0xf8: 0x20f0, 0x138: 0x1cf0, 0x13c: 0x2180}
INHERITED = {0x14: 0x4c1c60, 0x20: 0x4c0a80, 0x3c: 0x4cfdb0, 0x40: 0x4cfdb0, 0x54: 0x4932b0, 0x70: 0x4ad4b0, 0x74: 0x4ad4c0,
             0x80: 0x4af5f0, 0x84: 0x4af810, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0x120: 0x4adb70, 0x12c: 0x4b0d70,
             0x130: 0x4b0dc0, 0x134: 0x4b0e20}
UNLINK_406470 = '558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e'


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class ArabiaAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/Arabia.env').data
        cls.env = pefile.PE(data=cls.raw)
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.env.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def word(self, rva):
        return struct.unpack('<I', self.env.get_data(rva, 4))[0]

    def resolve(self, table, slot):
        target = self.word(table + slot)
        code = self.env.get_data(target - BASE, 6)
        return self.imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def asm(self, rva, length):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.env.get_data(rva, length), BASE + rva)]

    def text(self, va, n=64):
        return self.env.get_data(va - BASE, n).split(b'\0')[0].decode()

    def exe_asm(self, start, end):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(start - 0x400000, end - start), start)]

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_arabia_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(names), len(self.assets.pe(self.assets.resource_root / 'Area/Arabia.env').resources))
        for row in [('LNZ', 'MT-ARABHOST'), ('LNZ', 'SI-ARABHOST'), ('SPR', 'VASELIDS'), ('TXT', 'BEVENT_DOG_MT_ARABHOST'), ('TXT', 'BEVENT_CAT_SI_ARABHOST')]:
            self.assertIn(row, names)

    def test_area_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))

    def test_root_table_overrides_and_inherited_slots(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x45b8, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x45b8, slot), target, hex(slot))
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x4720, 8)), (-4, 0xca4))

    def test_smart_pointer_tables_copy_the_exe_unlink(self):
        # 4710 (host) and 46fc (toy): +0 is a byte copy of 406470, +c a bare RET like 4098f0.
        for table, unlink, release in [(0x4710, 0x2390, 0x2380), (0x46fc, 0x2570, 0x2560)]:
            self.assertEqual(self.word(table), BASE + unlink)
            self.assertEqual(self.word(table + 0xc), BASE + release)
            self.assertEqual(hashlib.sha256(self.env.get_data(unlink, 0x2f)).hexdigest(), UNLINK_406470)
            self.assertEqual(self.env.get_data(release, 1), b'\xc3')
        self.assertEqual(hashlib.sha256(self.exe.get_data(0x6470, 0x2f)).hexdigest(), UNLINK_406470)

    def test_constructor_stores(self):
        text = self.asm(0x1110, 0xff)
        for line in ['mov dword ptr [esi + 4], 0x10004720', 'lea eax, [esi + 0xca8]', 'mov dword ptr [eax], 0x10004710', 'mov dword ptr [eax], 0x100046fc',
                     'mov dword ptr [esi], 0x100045b8', 'mov dword ptr [esi + 0xae8], 0x100045ac', 'mov dword ptr [esi + 0xc18], 0x1000459c',
                     'mov dword ptr [ecx + esi + 4], 0x1000458c', 'mov byte ptr [esi + 0x9d8], 1', 'mov dword ptr [esi + 0xae0], 4',
                     'mov byte ptr [esi + 0x694], 1', 'mov dword ptr [esi + 0xc94], edx']:
            self.assertIn(line, text)
        self.assertIn('push 0xcb4', self.asm(0x2240, 0xa7))
        self.assertEqual(self.imports[0x10004154], 0x4afae0)  # DownloadArea::DownloadArea

    def test_init_area_ledges_and_regions(self):
        text = ' '.join(self.asm(0x1870, 0x1c4))
        for value in (0xb1, 0x160, 0xf2, 0x166, 0x14a, 0xaa, 0x1bd, 0xaf):
            self.assertIn(hex(value), text)
        self.assertEqual(self.imports[0x10004480], 0x4b0060)  # DownloadArea::RealInitArea
        self.assertIn('mov byte ptr [ecx + 0xc84], 0', text)
        regions = ' '.join(self.asm(0x17d0, 0x79))
        for value in (0x1ea, 0x400, 0x300, 0x99, 0x1b4, 0x274, 0xd0):
            self.assertIn(hex(value), regions)
        self.assertIn('add eax, 0xfffffc18', ' '.join(self.asm(0x1850, 0x1b)))  # top - 1000 after Area 4aeab0

    def test_vase_lids(self):
        text = self.asm(0x12e0, 0xd2)
        self.assertEqual(self.imports[0x10004458], 0x58b2b0)  # Sprite_StaticVaseLid::Sprite_StaticVaseLid
        self.assertEqual(self.imports[0x10004450], 0x58b410)  # ::Init
        self.assertEqual(self.imports[0x1000444c], 0x58b500)  # ::PlayAnim
        self.assertEqual(self.imports[0x10004448], 0x4aefd0)  # Area::RealGoToArea
        for line in ['push 0x3c74', 'mov dword ptr [edi], 0x1000474c', 'mov dword ptr [edi + 0x364c], 0x1000473c',
                     'mov dword ptr [edi + 0x3c68], 0x1000472c', 'push 0xfa0', 'call dword ptr [eax + 0x2d8]', 'cmp ebx, 4']:
            self.assertIn(line, text)
        exe = self.exe_asm(0x58b2b0, 0x58b390)
        for line in ['mov dword ptr [esi], 0x5c53f0', 'mov dword ptr [esi + 0x3430], 0x5c53bc', 'mov byte ptr [esi + 0x3c60], 1',
                     'mov dword ptr [esi + 0x3c64], edx']:
            self.assertIn(line, exe)
        init = ' '.join(self.exe_asm(0x58b410, 0x58b4f7))
        self.assertIn('push 0x656a5c', init)
        self.assertEqual(self.exe.get_data(0x656a5c - 0x400000, 40).split(b'\0')[0], b'\\Art\\Sprites\\Area\\Arabia\\VaseLids.spr')
        self.assertIn('mov dword ptr [esi + 0x3b6c], 0xffff3cb0', init)
        groups = [self.exe.get_data(struct.unpack('<I', self.exe.get_data(0x6569d4 - 0x400000 + 4 * i, 4))[0] - 0x400000, 20).split(b'\0')[0] for i in range(4)]
        self.assertEqual(groups, [b'vase01lidpopanim', b'vase02lidpopanim', b'vase03lidpopanim', b'vase04lidpopanim'])
        self.assertIn('mov ax, 0xd1', self.exe_asm(0x584210, 0x584215))
        self.assertIn('mov byte ptr [ecx + 0x3c60], al', self.exe_asm(0x594150, 0x59415d))
        exit_ = self.asm(0x1a60, 0x3e)
        self.assertIn('call dword ptr [edx + 0x13c]', exit_)
        self.assertEqual(self.imports[0x10004488], 0x4b0d50)

    def test_run_clicks_mini_game_rect(self):
        text = self.asm(0x16f0, 0xd4)
        for line in ['mov dword ptr [esp + 0xc], 0x3c', 'mov dword ptr [esp + 0x10], 0x12c', 'mov dword ptr [esp + 0x14], 0xa0',
                     'mov dword ptr [esp + 0x18], 0x1cc', 'call dword ptr [eax + 0x120]', 'call dword ptr [edx + 0x2d8]', 'call dword ptr [eax + 0x2dc]']:
            self.assertIn(line, text)
        exe = self.exe_asm(0x4adb70, 0x4adde4)
        for line in ['cmp byte ptr [eax + 0x2da], bl', 'cmp byte ptr [eax + 0x2db], bl', 'call dword ptr [edx + 0x21c]',
                     'mov dword ptr [eax + 0x758], 0x20a9', 'mov dword ptr [eax + 0x758], 0x20aa', 'call 0x593400']:
            self.assertIn(line, exe)
        # Both notice branches pass frame+12 (the predicate's reused slot) and set words 0 and 2 after the push.
        notice = ['lea eax, [esp + 0x14]', 'mov ecx, 0x6587e0', 'push eax', 'mov dword ptr [esp + 0x18], 0xf', 'mov dword ptr [esp + 0x20], ebx', 'call 0x406280']
        starts = [i for i in range(len(exe)) if exe[i:i + len(notice)] == notice]
        self.assertEqual(len(starts), 2, exe)

    def test_temp_alpo_toys_and_gems(self):
        toys = [self.text(self.word(0x6144 + 4 * i)) for i in range(5)]
        self.assertEqual(toys, ['\\Resource\\Toyz\\' + n + '.toy' for n in ['Olive Treat Dish', 'Blue Tasselled Pillow', 'Genie Lamp', 'Snake Basket', 'Nest Bed']])
        gems = [self.text(self.word(0x6158 + 4 * i)) for i in range(6)]
        self.assertEqual(gems, ['\\Resource\\Toyz\\' + n + '.toy' for n in ['Ruby', 'Diamond', 'Emerald', 'Sapphire', 'ScarabA', 'ScarabB']])
        text = self.asm(0x1aa0, 0x185)
        for line in ['mov ecx, 5', 'div ecx', 'push 2', 'lea ecx, [edx - 0xfa]', 'push -0x32', 'call dword ptr [eax + 0x38]']:
            self.assertIn(line, text)
        kill = self.asm(0x1c30, 0xa7)
        self.assertIn('mov eax, dword ptr [eax + 0x3b64]', kill)
        self.assertIn('call dword ptr [eax + 0x6c]', kill)

    def test_run_update_and_street_sounds(self):
        text = self.asm(0x1680, 0x66)
        for line in ['mov byte ptr [eax + 1], 0', 'mov eax, dword ptr [esi + 0x9d4]', 'mov cl, byte ptr [eax + 0x14]', 'mov ecx, 0x14',
                     'mov eax, dword ptr [esi + 0xc78]', 'cmp dword ptr [eax + 0x368], 0x32', 'call dword ptr [edx + 0x138]', 'call 0x100013f0']:
            self.assertIn(line, text)
        sounds = ' '.join(self.asm(0x13f0, 0x28a))
        for value in ('0x19', 'add edx, 0xf7', 'add esi, 0x105', 'add edx, 0xfa', 'add edx, 0xfd', 'add esi, 0x102', 'add esi, 0x104', 'push -0x64'):
            self.assertIn(value, sounds)
        self.assertEqual(self.imports[0x10004464], 0x490bc0)  # rand2

    def test_make_host_branches(self):
        text = self.asm(0x1cf0, 0x366)
        for line in ['mov al, byte ptr [ebp + 0xc84]', 'cmp edx, 0x50', 'call dword ptr [edx + 0x134]', 'mov byte ptr [ebp + 0xc84], 1',
                     'cmp edx, 1', 'mov ecx, 6', 'call dword ptr [edx + 0x34]', 'push 0x63', 'push 0x2a']:
            self.assertIn(line, text)
        self.assertEqual(self.imports[0x100044b4], 0x51a460)  # GoalToken::GoalToken
        self.assertEqual(self.imports[0x100044bc], 0x4eace0)  # Get_EmptySprite
        self.assertEqual(self.imports[0x100044b8], 0x4ba5a0)  # Get_g_CursorSprite
        kill = self.asm(0x2180, 0x8c)
        for line in ['push 0x29a', 'push 5', 'call dword ptr [eax + 0x3a0]', 'call dword ptr [edx + 0x6c]', 'mov byte ptr [esi + 0xc84], 0', 'push 0x85d']:
            self.assertIn(line, kill)
        info = self.asm(0x20f0, 0x8d)
        self.assertIn('call dword ptr [eax + 0x18]', info)
        self.assertIn('mov ecx, dword ptr [esi + 0x4b64]', info)
        self.assertEqual(self.imports[0x100044c0], 0x477ab0)  # CDataFile::SetInstData


if __name__ == '__main__':
    unittest.main()
