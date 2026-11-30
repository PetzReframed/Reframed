"""The Clothes Closet of the earlier game and the clothes closet sprite of both executables (restored rooms, stage 0).

The earlier game dresses pets in a room of its own, Clothes Closet.env; Petz 5 builds the same executable class,
Sprite_CClo, in its Salon. The room module is read routine by routine and table by table, and the class is compared
method by method between the two executables after the layout translation below; nothing is run. The comparison is
described in tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md (The Clothes Closet)
and docs/data/rooms/. The AlpoSprite and shell layout values are proven by
tests/petz/test_native_restored_family_room_source.py.
"""
import hashlib
import re
import struct
import unittest

from tests.petz.restored_room_source import (Executable, ExecutableCode, Module, Routine, Rules, compare,
                                             export_names, flh_groups, installation, missing_installation, spr_groups)

SKIP = missing_installation()
DIGEST = '0d35d7b5e9e51acf8c6bf2672dcdbcf2f00504d281b8283130f5460e08e3953e'

# The module's own routines (rva, length); Petz 5 has no such module.
ROOM = [
    ('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('static initializer 1', 0x1010, 0x17),
    ('static initializer 2', 0x1030, 0x17), ('static initializer 3', 0x1050, 0x17), ('static initializer 4', 0x1070, 0x13),
    ('static initializer 5', 0x1090, 0x13), ('static initializer 6', 0x10b0, 0x13), ('static initializer 7', 0x10d0, 0x13),
    ('vector constructor iterator', 0x10f0, 0x2a), ('Area_ClothesCloset::Area_ClothesCloset', 0x1120, 0xb4),
    ('Area_ClothesCloset::deleting destructor (XSound)', 0x11e0, 0x35),
    ('Area_ClothesCloset::~Area_ClothesCloset', 0x1220, 0x8d), ('Area_ClothesCloset::RealInitArea', 0x12b0, 0xbd),
    ('Sprite_CClo::deleting destructor', 0x1370, 0x2c), ('Area_ClothesCloset::SetAdjRegion', 0x13a0, 0x2b9),
    ('GetLoadInfo', 0x1660, 0x2c), ('GetSprite', 0x1690, 0x106), ('XDownload::deleting destructor', 0x17b0, 0x20),
    ('GetFilmstrip', 0x17d0, 0x21), ('operator new', 0x1800, 0xf), ('operator delete', 0x1810, 0xd),
    ('GetDLLVersion', 0x1820, 0x6), ('CRect::CRect', 0x1830, 0x20), ('Sprite_CClo::adjustor BannerAble', 0x1850, 0xb),
    ('Sprite_CClo::adjustor XSmartObject', 0x1860, 0xb), ('Area_ClothesCloset::adjustor BannerAble', 0x1870, 0xb),
    ('Area_ClothesCloset::adjustor XSmartObject', 0x1880, 0xb),
]
AREA_TABLE, AREA_SLOTS = 0x3578, 77
# The room's own Area slots; every other slot imports the executable's Area or DownloadArea method.
AREA_OWN = {0x4c: 0x13a0, 0xc4: 0x12b0}
INHERITED = {0x8c: '?GetPetzMenuEnabled@Area@@UBE_NXZ', 0xc8: '?GetMoveCase@Area@@UBE_NXZ',
             0xcc: '?GetMovePetz@Area@@UBE_NXZ', 0xe4: '?GetShlMode@Area@@UBE?AW4EShlMode@@XZ',
             0x100: '?RealGoToArea@Area@@UAEXXZ', 0x104: '?RealExitArea@DownloadArea@@UAEXXZ',
             0x110: '?InitTempAlpo@Area@@UAEXXZ', 0x114: '?KillTempAlpo@Area@@UAEXXZ',
             0x130: '?CreateHostCharacter@DownloadArea@@UAEPAVPetSprite@@PADF000_NF0001@Z'}
# What those inherited answers are in the earlier executable: shell mode 2; pets, the Case and the Petz menu move along.
ANSWERS = {'?GetShlMode@Area@@UBE?AW4EShlMode@@XZ': 'b802000000c3', '?GetMovePetz@Area@@UBE_NXZ': 'b001c3',
           '?GetMoveCase@Area@@UBE_NXZ': 'b001c3', '?GetPetzMenuEnabled@Area@@UBE_NXZ': 'b001c3'}
# The module's copies of the Sprite_CClo tables (rva, slots) and the earlier executable's tables they copy; their own
# slots are the module's deleting destructor and its two adjustors.
CLOSET_TABLES = [(0x36d8, 183, '??_7Sprite_CClo@@6BXSound@@@', {0: 0x1370}), (0x36c8, 3, '??_7Sprite_CClo@@6B@', {0: 0x1850}),
                 (0x36b8, 3, '??_7Sprite_CClo@@6BXSmartObject@@@', {8: 0x1860})]
# The region rectangles, as SetAdjRegion builds them: thirteen of region 3 (Area +65c, then +9c) pushed as bottom,
# right, top and left for CRect, then one of region 5 (+104) and one of region 9 (+1d4) written into a local.
REGION_3 = [(0, 0, 100, 185), (0, 185, 104, 307), (100, 0, 173, 50), (544, 0, 1024, 50), (618, 50, 1024, 105),
            (617, 105, 816, 160), (615, 160, 798, 186), (614, 186, 769, 257), (612, 257, 712, 307), (910, 105, 1024, 155),
            (929, 155, 1024, 237), (948, 237, 1024, 307), (859, 105, 910, 118)]
OTHER_REGIONS = ['mov dword ptr [esp + 8], 0x30c', 'add ecx, 0x104', 'mov dword ptr [esp + 0x10], 0x168',
                 'mov dword ptr [esp + 0x14], 0x398', 'mov dword ptr [esp + 0x18], 0x17c', 'mov dword ptr [esp + 8], 0x294',
                 'mov dword ptr [esp + 0xc], 0x159', 'mov dword ptr [esp + 0x10], 0x295',
                 'mov dword ptr [esp + 0x14], 0x15a', 'add ecx, 0x1d4']

# Sprite_CClo is an AlpoSprite with its Host at +3430. AlpoSprite's slots from +198 move by -4 and its LoadInfo, depth,
# filmstrip and host fields as in the Family Room and the Beach; the class's own fields (+3c68..+3d3b, from the Host
# +838..+90b) move by -8 with AlpoSprite's end, so the vbase goes from +3d30 to +3d28 (test_layout_values). The shell
# globals' mouse and cursor fields as in the Family Room.
CLOSET = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                       0x7fc: 0x7f4, 0x3b68: 0x3b64, 0x738: 0x734, 0x360: 0x368, 0x49c: 0x514},
               ranges=((0x3c68, 0x3d3b, -8), (0x838, 0x90b, -8)), shift=(0x198, -4),
               text=(('add ecx, 0x3cac', 'add ecx, 0x3ca4'), ('add ecx, 0x3cb8', 'add ecx, 0x3cb0'),
                     ('sub ecx, 0x3d30', 'sub ecx, 0x3d28')),
               film=True)
GET_SHL = 'C call fn:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ'
FILM = '@Petz5Filmstrip@@'
# (method, earlier va, length, Petz 5 va, length, None for an identical body or the sorted skeleton entries the earlier
# body has and Petz 5's has not, then the reverse).
METHODS = [
    ('Sprite_CClo::Sprite_CClo', 0x4dea20, 0x2b8, 0x4e54a0, 0x2b8, (
        ['K 0x28 x1', 'K 3 x1', 'K 8 x2'],
        ['K 0xf x1', 'K 3 x2', 'K 8 x1'])),
    ('Sprite_CClo::GetClassID', 0x4dece0, 0x5, 0x4e5760, 0x5, None),
    ('Sprite_CClo deleting destructor', 0x4decf0, 0x2b, 0x4e5770, 0x2b, None),
    ('Sprite_CClo::~Sprite_CClo', 0x4ded20, 0x182, 0x4e57a0, 0x182, None),
    ('Sprite_CClo::InitCClo', 0x4deeb0, 0x1d7, 0x4e5930, 0x1ae, (
        [f'C call fn:?GetBounds{FILM}QBE?AU?$XTRect@HJ@@F@Z', f'C call fn:?GetCommentIndex{FILM}QBEFPBD@Z',
         f'C call fn:?LoadFilmstrip{FILM}QAEXPBD@Z', 'F + 0xc x1', 'F + 4 x3', 'F + 8 x1', 'K 0x12c x1',
         'K 0xffff3cb0 x1', 'K str:Clothes Closet x1', 'K str:\\Art\\Sprites\\Area\\ClothesCloset\\CClo.flm x1'],
        [f'C call fn:?GetBounds{FILM}QBE?AU?$XTRect@HJ@@PBD@Z', f'C call fn:?LoadFilmstrip{FILM}QAE_NPBD@Z', 'F + 4 x2',
         'K 0x150 x1', 'K str:Salon x1', 'K str:\\Art\\Sprites\\Area\\Salon\\ClosetButtons.spr x1'])),
    ('Sprite_CClo::RunAlways', 0x4df090, 0x10c, 0x4e5ae0, 0x10c, None),
    ('Sprite_CClo::RunClicks', 0x4e40e0, 0x5cc, 0x4e5bf0, 0x5c5, (
        ['F - 4 x2'],
        [GET_SHL] * 7 + ['C call fn:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ', 'F - 4 x1'])),
    ('Sprite_CClo::RunUpdate', 0x4e46b0, 0x1e, 0x4e61c0, 0x1e, None),
    ('Sprite_CClo::FixRects', 0x4df1a0, 0x24b, 0x4e61e0, 0x240, (
        [f'C call fn:?GetBounds{FILM}QBE?AU?$XTRect@HJ@@F@Z'] * 2 + [f'C call fn:?GetCommentIndex{FILM}QBEFPBD@Z'] * 2 +
        ['F + 0x1a x1', 'F + 0x3c24 x3', 'F + 0x3cec x2', 'F + 4 x8', 'F - 0x10 x3', 'F - 0x14 x3', 'F - 0x18 x3',
         'F - 0xc x3', 'K 0x14 x1'],
        [f'C call fn:?GetBounds{FILM}QBE?AU?$XTRect@HJ@@PBD@Z'] * 3 +
        ['F + 0x112 x1', 'F + 0x3c24 x4', 'F + 0x3cec x1', 'F + 4 x11', 'F - 4 x3', 'F - 8 x3', 'K str:SizeA x1'])),
    ('Sprite_CClo::GetDropTest', 0x4df3f0, 0xf1, 0x4e6420, 0xee, (
        ['F + 0x2fc x1', 'F + 4 x1'],
        [GET_SHL, 'F + 4 x2', 'K 0x2f8 x1'])),
    ('Sprite_CClo::MoveAlpoInside', 0x4df4f0, 0x158, 0x4e6510, 0x158, None),
    ('Sprite_CClo::LoadClotData', 0x4df650, 0x544, 0x4e6670, 0x543, ([], [GET_SHL])),
    ('Sprite_CClo::KillClotData', 0x4e4fd0, 0x53, 0x4e6bc0, 0x53, None),
    ('Sprite_CClo::NukeClot', 0x4dfba0, 0x10b, 0x4e6c20, 0x10b, None),
    ('Sprite_CClo::Draw', 0x4dfd80, 0x3e5, 0x4e6e00, 0x23e, (
        ['C call code'] * 2 + [f'C call fn:?DrawFilmstripImage{FILM}QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H_N@Z'] * 3 +
        [f'C call fn:?GetBounds{FILM}QBE?AU?$XTRect@HJ@@F@Z', f'C call fn:?GetCommentIndex{FILM}QBEFPBD@Z',
         f'C call fn:?GetFilmstripLoaded{FILM}QBE_NXZ', 'F + 0x3c24 x5', 'F + 0x3ca8 x2', 'F + 0x3cb0 x1',
         'F + 0x3cbc x4', 'F + 0x3ccc x2', 'F + 0x3ce0 x2', 'F + 0x3cf4 x6', 'F + 0x3d00 x4', 'F + 0x3d04 x4',
         'F + 0xc x7', 'F + 4 x7', 'F + 8 x7', 'K 0x10 x3', 'K 0xfd x3', 'K 1 x6', 'K data:0a000000 x2',
         'K str:NewsA x1'],
        [f'C call fn:?DrawFilmstripImage{FILM}QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H@Z'] * 2 +
        ['F + 0x3c24 x2', 'F + 0x3ca8 x1', 'F + 0x3cbc x3', 'F + 0x3ccc x1', 'F + 0x3ce0 x1', 'F + 0x3cf4 x3',
         'F + 0x3d00 x2', 'F + 0x3d04 x2', 'F + 0xc x6', 'F + 4 x5', 'F + 8 x5', 'K 0x10 x2', 'K 0xfd x2', 'K 1 x4',
         'K data:0a000000 x1'])),
    ('Sprite_CClo::adjustor BannerAble', 0x4e0410, 0xb, 0x4e70f0, 0xb, None),
    ('Sprite_CClo::adjustor XSmartObject', 0x4e0420, 0xb, 0x4e7100, 0xb, None),
]
# The executables' Sprite_CClo tables (export, slots in the earlier one, slots in Petz 5's). The root table loses
# AlpoSprite's GetWordConceptIndex (+194); the deleting destructor and its two adjustors are exported by neither.
EXE_TABLES = [('??_7Sprite_CClo@@6BXSound@@@', 183, 182), ('??_7Sprite_CClo@@6BHost@@@', 12, 12),
              ('??_7Sprite_CClo@@6B@', 3, 3), ('??_7Sprite_CClo@@6BXSmartObject@@@', 3, 3)]
UNNAMED = {('??_7Sprite_CClo@@6BXSound@@@', 0): (0x4decf0, 0x4e5770), ('??_7Sprite_CClo@@6B@', 0): (0x4e0410, 0x4e70f0),
           ('??_7Sprite_CClo@@6BXSmartObject@@@', 8): (0x4e0420, 0x4e7100)}
# The vbtables of the Host (+3430) and ScriptSprite (+130) views: the vbase is +3d30 (earlier) or +3d28.
VBTABLES = {4: ('??_8Sprite_CClo@@7BHost@@@', (-4, 0x8fc, -0x130, 0x3c00)),
            5: ('??_8Sprite_CClo@@7BHost@@@', (-4, 0x8f4, -0x130, 0x3bf8))}
# The grid of the constructor: the cell rectangles' vector (+3d08, Petz 5 +3d00) sized 40 or 15, then the columns and
# the rows (+3cf8 and +3cfc, Petz 5 +3cf0 and +3cf4): 8 by 5 against 5 by 3 (distance into the body, bytes).
GRID = {4: (0x245, '6a288d8e083d0000c786f83c000008000000c786fc3c000005000000'),
        5: (0x245, '6a0f8d8e003d0000c786f03c000005000000c786f43c000003000000')}
# The height a thumbnail stands above its cell's bottom, by shelf row: the same five values in both executables.
ROW_OFFSETS = {4: 0x59e6f0, 5: 0x5ba930}
# Dressing and undressing check the current Area against GetArea(name): Clot::DropOnPet and PetSprite::RunClicks push
# the room's name, then GetArea on g_Oberon (distance into the body).
DRESSING_ROOM = {4: ('Clothes Closet', [('?DropOnPet@Clot@@UAE_NU?$XTPoint@H@@@Z', 0x1e),
                                        ('?RunClicks@PetSprite@@UAEXXZ', 0xcd)]),
                 5: ('Salon', [('?DropOnPet@Clot@@UAE_NU?$XTPoint@H@@@Z', 0x20), ('?RunClicks@PetSprite@@UAEXXZ', 0xf1)])}
# The earlier Oberon::InitOberon loads five rooms by file at start-up, the closets among them (push of the path).
FIXED_ROOMS = {0x4c8dfd: 'Family Room', 0x4c8e76: 'Adoption Center', 0x4c8eeb: 'Clothes Closet', 0x4c8f60: 'Toy Closet',
               0x4c8fd4: 'Editor'}


@unittest.skipIf(SKIP, SKIP)
class RestoredClothesClosetSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.code = {v: ExecutableCode(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = Module(installation(4) / 'Resource/Area/Clothes Closet.env', cls.exe[4])
        cls.names = {rva: name for name, rva, _ in ROOM}
        cls.exe_names = {v: export_names(cls.exe[v]) for v in (4, 5)}

    def listing(self, rva):
        name, start, length = next(row for row in ROOM if row[1] == rva)
        return Routine(self.room, start, length, self.names).listing()

    def test_module_identity(self):
        self.assertEqual(hashlib.sha256(self.room.raw).hexdigest(), DIGEST)
        self.assertFalse((installation(5) / 'Resource/Area/Clothes Closet.env').exists())

    def test_module_routines(self):
        for name, rva, length in ROOM:
            with self.subTest(routine=name):
                self.assertTrue(Routine(self.room, rva, length, self.names).listing())
        self.assertEqual(self.listing(0x1000), ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertEqual(self.listing(0x1820), ['mov eax, dword ptr [data:07000044]', 'ret'])
        self.assertEqual(self.room.type_names(), {
            b'.?AVAlpoSprite@@', b'.?AVArea@@', b'.?AVArea_ClothesCloset@@', b'.?AVBannerAble@@', b'.?AVDownloadArea@@',
            b'.?AVHost@@', b'.?AVScriptSprite@@', b'.?AVSprite_CClo@@', b'.?AVXDLink@@', b'.?AVXDownload@@',
            b'.?AVXSmartObject@@', b'.?AVXSound@@', b'.?AVXSprite@@', b'.?AVtype_info@@'})

    def test_area_table(self):
        room = self.room
        slots = [room.slot(AREA_TABLE, 4 * k) for k in range(AREA_SLOTS)]
        self.assertEqual({4 * k: s[1] for k, s in enumerate(slots) if s[0] == 'own'}, AREA_OWN)
        # The last slot, +130, is CreateHostCharacter: no host slots. The Area answers the room inherits.
        for slot, name in INHERITED.items():
            self.assertEqual(slots[slot // 4], ('imp', name), hex(slot))
        exe = self.exe[4]
        for name, code in ANSWERS.items():
            expected = bytes.fromhex(code)
            self.assertEqual(exe.data(exe.address[name], len(expected)), expected, name)

    def test_closet_tables(self):
        # The module's Sprite_CClo tables are the earlier executable's slot for slot, but for its own deleting
        # destructor and adjustors.
        exe = self.exe[4]
        for table, count, export, own in CLOSET_TABLES:
            for k in range(count):
                with self.subTest(table=hex(table), slot=hex(4 * k)):
                    kind, value = self.room.slot(table, 4 * k)
                    if 4 * k in own:
                        self.assertEqual((kind, value), ('own', own[4 * k]))
                    else:
                        self.assertEqual(kind, 'imp')
                        self.assertEqual(exe.address[value], exe.dword(exe.address[export] + 4 * k))

    def test_room_construction(self):
        # The constructor clears g_CClo; RealInitArea builds the closet (0x3d3c bytes, the executable's constructor,
        # the module's three tables), publishes it in g_CClo, initializes it with GetNewSessionID(1000) and the
        # room's library, and moves it into the room (Area +14); the destructor deletes it and clears g_CClo.
        self.assertIn('mov dword ptr [edx], 0', self.listing(0x1120))
        init = self.listing(0x12b0)
        calls = [line for line in init if line.startswith('call')]
        self.assertEqual(calls, ['call dword ptr [imp:?RealInitArea@DownloadArea@@UAEXXZ]',
                                 'call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'call dword ptr [imp:??0Sprite_CClo@@QAE@XZ]',
                                 'call dword ptr [imp:?GetNewSessionID@@YAFF@Z]',
                                 'call dword ptr [imp:?InitCClo@Sprite_CClo@@QAEXFPBVXLibraryList@@@Z]',
                                 'call dword ptr [edx + 0x14]'])
        for line in ['push 0x3d3c', 'mov dword ptr [edi], vt:.?AVSprite_CClo@@+0',
                     'mov dword ptr [edi + 0x364c], vt:.?AVSprite_CClo@@+364c',
                     'mov dword ptr [edi + 0x3d30], vt:.?AVSprite_CClo@@+3d30', 'push 0x3e8',
                     'mov eax, dword ptr [esi + 0x688]']:
            self.assertIn(line, init)
        destructor = self.listing(0x1220)
        for line in ['mov edi, dword ptr [imp:?g_CClo@@3PAVSprite_CClo@@A]', 'call dword ptr [edx]',
                     'mov dword ptr [edi], 0', 'call dword ptr [imp:??1DownloadArea@@UAE@XZ]']:
            self.assertIn(line, destructor)
        # GetSprite builds the room inline (0x918 bytes).
        self.assertIn('push 0x918', self.listing(0x1690))

    def test_regions(self):
        listing = self.listing(0x13a0)
        pushed = [int(line[5:], 0) for line in listing if re.fullmatch(r'push (0x[0-9a-f]+|[0-9]+)', line)]
        self.assertEqual([(left, top, right, bottom) for bottom, right, top, left in zip(*[iter(pushed)] * 4)], REGION_3)
        self.assertEqual(listing.count('add ecx, 0x9c'), len(REGION_3))
        found = [line for line in listing if line in OTHER_REGIONS]
        self.assertEqual(found, OTHER_REGIONS)

    def test_layout_values(self):
        for version, (export, entries) in VBTABLES.items():
            exe = self.exe[version]
            self.assertEqual(struct.unpack('<4i', exe.data(exe.address[export], 16)), entries, version)
        # The constructor's XSmartObject head and the rooms' allocations: 0x3d3c bytes in the Clothes Closet, 0x3d34 in
        # Petz 5's Salon.
        for version, code in [(4, '8d86303d0000'), (5, '8d86283d0000')]:
            exe = self.exe[version]
            self.assertIn(bytes.fromhex(code), exe.data(exe.address['??0Sprite_CClo@@QAE@XZ'], 0x40), version)
        salon = Module(installation(5) / 'Resource/Area/Salon.env', self.exe[5])
        self.assertEqual(salon.image[0x4649:0x464e], bytes.fromhex('68343d0000'))
        self.assertEqual(self.room.image[0x12d0:0x12d5], bytes.fromhex('683c3d0000'))

    def test_grid(self):
        for version, (at, code) in GRID.items():
            exe = self.exe[version]
            expected = bytes.fromhex(code)
            self.assertEqual(exe.data(exe.address['??0Sprite_CClo@@QAE@XZ'] + at, len(expected)), expected, version)
            self.assertEqual(struct.unpack('<5i', exe.data(ROW_OFFSETS[version], 20)), (10, 10, 10, 11, 12), version)

    def test_methods(self):
        for name, a, length_a, b, length_b, expected in METHODS:
            with self.subTest(method=name):
                earlier = Routine(self.code[4], a - 0x400000, length_a, self.exe_names[4])
                later = Routine(self.code[5], b - 0x400000, length_b, self.exe_names[5])
                result = compare(earlier, later, CLOSET)
                if expected is None:
                    self.assertIsNone(result)
                else:
                    self.assertEqual(result, (sorted(expected[0]), sorted(expected[1])))
        # Both keep the garment list under the same stored options.
        for version, start, length in [(4, 0x4df650, 0x544), (5, 0x4e6670, 0x543)]:
            listing = Routine(self.code[version], start - 0x400000, length, self.exe_names[version]).listing()
            for option in ("Clothes Closet's ListSize", "Clothes Closet's NameInfo"):
                self.assertEqual(listing.count(f'push str:{option}'), 3, (version, option))

    def test_executable_tables(self):
        e4, e5 = self.exe[4], self.exe[5]
        for export, n4, n5 in EXE_TABLES:
            t4, t5 = e4.address[export], e5.address[export]
            gone = 0x194 if n4 != n5 else None
            for k in range(n4):
                slot = 4 * k
                with self.subTest(table=export, slot=hex(slot)):
                    v4 = e4.dword(t4 + slot)
                    if slot == gone:
                        self.assertIn('?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ', e4.at[v4])
                        continue
                    v5 = e5.dword(t5 + (slot - 4 if gone and slot > gone else slot))
                    if (export, slot) in UNNAMED:
                        self.assertEqual((v4, v5), UNNAMED[(export, slot)])
                        continue
                    renamed = {name.replace('@Filmstrip@@', '@Petz5Filmstrip@@') for name in e4.at[v4]}
                    self.assertTrue(renamed & e5.at[v5])

    def test_dressing_room(self):
        for version, (room, sites) in DRESSING_ROOM.items():
            exe, code = self.exe[version], self.code[version]
            for export, at in sites:
                with self.subTest(version=version, export=export):
                    site = exe.address[export] + at
                    body = exe.data(site, 15)
                    self.assertEqual(body[0], 0x68)
                    self.assertEqual(code.cstring(struct.unpack_from('<I', body, 1)[0] - exe.base), room)
                    self.assertEqual(body[5], 0xb9)
                    self.assertEqual(struct.unpack_from('<I', body, 6)[0], exe.address['?g_Oberon@@3VOberon@@A'])
                    self.assertEqual(site + 15 + struct.unpack_from('<i', body, 11)[0],
                                     exe.address['?GetArea@Oberon@@QBEPAVArea@@PBD@Z'])

    def test_fixed_rooms(self):
        exe, code = self.exe[4], self.code[4]
        for site, room in FIXED_ROOMS.items():
            self.assertEqual(exe.data(site, 1), b'\x68')
            self.assertEqual(code.cstring(exe.dword(site + 1) - exe.base), f'\\Resource\\Area\\{room}.env')
        self.assertNotIn(b'\\Resource\\Area\\Clothes Closet.env', self.code[5].image)
        self.assertNotIn(b'\\Resource\\Area\\Toy Closet.env', self.code[5].image)

    def test_room_resources(self):
        res = self.room.resources()
        self.assertEqual(sorted(key for key in res if key[0] in ('BMP', 'FLH', 'FLM', 'SRF', 'TXT', 'WAV')),
                         [('BMP', 'CLOTHESCLOSET'), ('BMP', 'ICON_CLOTHESCLOSET'), ('FLH', 'CCLO'), ('FLM', 'CCLO'),
                          ('SRF', 'CLOTHESCLOSET'), ('TXT', 'ABOUT_CLOTHESCLOSET'), ('TXT', 'BEVENT_CLOTHESCLOSET'),
                          ('TXT', 'SOUNDS_AREA_CLOTHESCLOSET')])
        # The LoadInfo: Area_ClothesCloset, Clothes Closet, id 5003, flags 5.
        data = res[(10, 1003)]
        self.assertEqual((data[4:23], data[0x24:0x33]), (b'Area_ClothesCloset\0', b'Clothes Closet\0'))
        self.assertEqual(struct.unpack_from('<II', data, 0x44), (5003, 5))
        self.assertEqual(struct.unpack_from('<iiHH', res[('BMP', 'CLOTHESCLOSET')], 18), (1024, 768, 1, 8))
        self.assertEqual(len(res[('SRF', 'CLOTHESCLOSET')]), 13324)
        self.assertTrue(res[('TXT', 'ABOUT_CLOTHESCLOSET')].startswith(b"Here's where you get the chance to dress up"))
        rows = [line.split(b'\t') for line in res[('TXT', 'BEVENT_CLOTHESCLOSET')].split(b'\r\n') if line]
        self.assertEqual([row[0] for row in rows], [b'Drag and drop Clothes and Accessories onto your Petz ... make an outfit!',
                                                   b'To remove Clothes, left-click on them.  You must remove clothes in this Closet.'])
        # The closet's film: SizeA, the two buttons, NewsA (one frame for each shelf row) and ToysA; Petz 5's Salon
        # film has no NewsA.
        self.assertEqual(flh_groups(res[('FLH', 'CCLO')]), [
            ('SizeA', 1, (135, 52, 580, 335)), ('ButtA', 2, (139, 171, 164, 215)), ('ButtB', 2, (551, 172, 576, 214)),
            ('NewsA', 5, (227, 103, 261, 121)), ('ToysA', 1, (206, 54, 513, 334))])
        salon = Module(installation(5) / 'Resource/Area/Salon.env', self.exe[5]).resources()
        self.assertEqual(spr_groups(salon[('SPR', 'CLOSETBUTTONS')]), [
            ('ButtA', 2, (659, 258, 677, 331)), ('ButtB', 2, (950, 255, 971, 333)), ('SizeA', 1, (655, 149, 968, 432)),
            ('ToysA', 1, (718, 159, 903, 423))])


if __name__ == '__main__':
    unittest.main()
