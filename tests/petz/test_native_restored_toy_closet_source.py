"""The Toy Closet of the earlier game (restored rooms, stage 0).

Only the earlier game has it: the room Toy Closet.env and the executable's class Sprite_TClo, which no Petz 5 code
keeps. Sprite_TClo was written from the same source as the clothes closet Sprite_CClo, so it is compared method by
method with the earlier executable's Sprite_CClo (tests/petz/test_native_restored_clothes_closet_source.py compares
that one with Petz 5's). Read from the bytes; nothing is run. The findings are in docs/petz/world/restored-rooms.md
(The Toy Closet).
"""
import hashlib
import re
import struct
import unittest
from pathlib import Path

from tests.petz.restored_room_source import (Executable, ExecutableCode, Module, Routine, Rules, compare,
                                             export_names, flh_groups, installation, missing_installation)

SKIP = missing_installation()
BASE = 0x400000
DIGEST = '5ad595f497395663e8efcf2a5b0c53a3a9f5236de91b0755a97726155b946957'
# The module's routines (rva, length).
ROOM = [
    ('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('static initializer 1', 0x1010, 0x17),
    ('static initializer 2', 0x1030, 0x17), ('static initializer 3', 0x1050, 0x17), ('static initializer 4', 0x1070, 0x13),
    ('static initializer 5', 0x1090, 0x13), ('static initializer 6', 0x10b0, 0x13), ('static initializer 7', 0x10d0, 0x13),
    ('vector constructor iterator', 0x10f0, 0x2a), ('Area_ToyCloset::Area_ToyCloset', 0x1120, 0xb4),
    ('Area_ToyCloset::GetShlMode', 0x11e0, 0x6), ('Area_ToyCloset::deleting destructor (XSound)', 0x11f0, 0x35),
    ('Area_ToyCloset::~Area_ToyCloset', 0x1230, 0x8d), ('Area_ToyCloset::RealInitArea', 0x12c0, 0x17e),
    ('Ledge::deleting destructor', 0x1440, 0x20), ('Sprite_TClo::deleting destructor', 0x1460, 0x2c),
    ('Area_ToyCloset::SetAdjRegion', 0x1490, 0x34c), ('GetLoadInfo', 0x17e0, 0x2c), ('GetSprite', 0x1810, 0x106),
    ('XDownload::deleting destructor', 0x1930, 0x20), ('GetFilmstrip', 0x1950, 0x21), ('operator new', 0x1980, 0xf),
    ('operator delete', 0x1990, 0xd), ('GetDLLVersion', 0x19a0, 0x6), ('CRect::CRect', 0x19b0, 0x20),
    ('ledge vector reserve', 0x19d0, 0x58), ('Sprite_TClo::adjustor BannerAble', 0x1a30, 0xb),
    ('Sprite_TClo::adjustor XSmartObject', 0x1a40, 0xb), ('Area_ToyCloset::adjustor BannerAble', 0x1a50, 0xb),
    ('Area_ToyCloset::adjustor XSmartObject', 0x1a60, 0xb),
]
AREA_TABLE, AREA_SLOTS = 0x3578, 77
# Its own Area slots: SetAdjRegion, RealInitArea and GetShlMode, which answers 1 (the Clothes Closet takes Area's 2).
AREA_OWN = {0x4c: 0x1490, 0xc4: 0x12c0, 0xe4: 0x11e0}
INHERITED = {0x3c: '?GetIsIndoor@Area@@UBE_NXZ', 0x8c: '?GetPetzMenuEnabled@Area@@UBE_NXZ',
             0xc8: '?GetMoveCase@Area@@UBE_NXZ', 0xcc: '?GetMovePetz@Area@@UBE_NXZ',
             0x110: '?InitTempAlpo@Area@@UAEXXZ', 0x1c: '?RealFillOnce@Host@@UAEXW4ERunMode@@_N@Z'}
CLOSET_TABLES = [(0x36d8, 183, '??_7Sprite_TClo@@6BXSound@@@', {0: 0x1460}), (0x36c8, 3, '??_7Sprite_TClo@@6B@', {0: 0x1a30}),
                 (0x36b8, 3, '??_7Sprite_TClo@@6BXSmartObject@@@', {8: 0x1a40})]
# Region 3 (Area +65c, then +9c): fifteen rectangles pushed as bottom, right, top and left for CRect and two written
# into a local, then one of region 5 (+104).
REGION_3 = [(0, 0, 70, 55), (0, 55, 78, 203), (0, 203, 82, 327), (500, 0, 925, 49), (500, 49, 901, 57), (491, 57, 890, 76),
            (491, 76, 917, 183), (489, 183, 603, 200), (489, 200, 580, 248), (488, 248, 549, 302), (495, 302, 561, 327),
            (714, 183, 917, 196), (730, 196, 909, 222), (730, 222, 885, 248), (767, 248, 885, 281)]
REGION_TAIL = ['mov dword ptr [esp + 0xc], 0x2ff', 'mov dword ptr [esp + 0x10], 0x119', 'mov dword ptr [esp + 0x14], 0x31e',
               'mov dword ptr [esp + 0x18], 0x148', 'mov dword ptr [esp + 8], 0x336', 'add ecx, 0x9c',
               'mov dword ptr [esp + 0x10], 0x119', 'mov dword ptr [esp + 0x14], 0x3a7', 'mov dword ptr [esp + 0x18], 0x148',
               'add ecx, 0x104', 'mov dword ptr [esp + 0xc], 0x384', 'mov dword ptr [esp + 0x10], 0x17c',
               'mov dword ptr [esp + 0x14], 0x3fc', 'mov dword ptr [esp + 0x18], 0x1ae']

# Sprite_TClo against Sprite_CClo in the earlier executable: (method, Sprite_CClo va, length, Sprite_TClo va, length,
# None for an identical body or the sorted skeleton entries only Sprite_CClo's has, then only Sprite_TClo's).
TABLE_NAMES = ['??_7{0}@@6B@', '??_7{0}@@6BHost@@@', '??_7{0}@@6BXSmartObject@@@', '??_7{0}@@6BXSound@@@']
METHODS = [
    ('constructor', 0x4dea20, 0x2b8, 0x4e3960, 0x2b8, (
        [f'K fn:{t.format("Sprite_CClo")} x1' for t in TABLE_NAMES] +
        ['K fn:??_8Sprite_CClo@@7BHost@@@ x1', 'K fn:??_8Sprite_CClo@@7BScriptSprite@@@ x1'],
        [f'K fn:{t.format("Sprite_TClo")} x1' for t in TABLE_NAMES] +
        ['K fn:??_8Sprite_TClo@@7BHost@@@ x1', 'K fn:??_8Sprite_TClo@@7BScriptSprite@@@ x1'])),
    ('GetClassID', 0x4dece0, 0x5, 0x4e3c20, 0x5, (['K 0xca x1'], ['K 0xd2 x1'])),
    ('deleting destructor', 0x4decf0, 0x2b, 0x4e3c30, 0x2b, (
        ['C call fn:??1Sprite_CClo@@UAE@XZ'], ['C call fn:??1Sprite_TClo@@UAE@XZ'])),
    ('destructor', 0x4ded20, 0x182, 0x4e3c60, 0x182, (
        [f'K fn:{t.format("Sprite_CClo")} x1' for t in TABLE_NAMES],
        [f'K fn:{t.format("Sprite_TClo")} x1' for t in TABLE_NAMES])),
    ('InitCClo, InitTClo', 0x4deeb0, 0x1d7, 0x4e3df0, 0x1d7, (
        ['K str:Clothes Closet x1', 'K str:\\Art\\Sprites\\Area\\ClothesCloset\\CClo.flm x1'],
        ['K str:Toy Closet x1', 'K str:\\Art\\Sprites\\Area\\ToyCloset\\TClo.flm x1'])),
    ('RunAlways', 0x4df090, 0x10c, 0x4e3fd0, 0x10c, (
        ['C call fn:?LoadClotData@Sprite_CClo@@QAEXXZ'], ['C call fn:?LoadToyzData@Sprite_TClo@@QAEXXZ'])),
    ('FixRects', 0x4df1a0, 0x24b, 0x4e46d0, 0x24b, None),
    ('MoveAlpoInside', 0x4df4f0, 0x158, 0x4e4920, 0x158, (['C call vslot 0x24'], ['C call vslot 0x20'])),
    ('LoadClotData, LoadToyzData', 0x4df650, 0x544, 0x4e4a80, 0x544, (
        ["K str:Clothes Closet's ListSize x3", "K str:Clothes Closet's NameInfo x3"],
        ["K str:Toy Closet's ListSize x3", "K str:Toy Closet's NameInfo x3"])),
    ('NukeClot, NukeToyz', 0x4dfba0, 0x10b, 0x4e5030, 0x147, (
        ['C call fn:??0XDLink@@QAE@XZ', 'C call fn:?Detach@XDLink@@UAEXXZ', 'C call vslot 0', 'K -1 x1', 'K 0x3430 x1',
         'K fn:??_7ClotMatch@@6B@ x1', 'K fn:??_7XDLink@@6B@ x1', 'K fn:??_7XSmartObject@@6B@ x1'],
        ['C call code', 'C call fn:??0XSmartObject@@QAE@XZ', 'C call fn:??1XDLink@@UAE@XZ', 'C call fn:??1XSmartObject@@UAE@XZ',
         'C call vslot 0x18c', 'C call vslot 0x214', 'C call vslot 8', 'F + 0x3430 x2', 'F + 1 x1', 'K -1 x2', 'K 0x10 x2',
         'K 4 x1', 'K fn:??_7ToyzMatch@@6B@ x1', 'K vt:.?AV?$XTSmartPtr@PAVAlpoSprite@@@@+0 x1'])),
    ('Draw', 0x4dfd80, 0x3e5, 0x4e5180, 0x3e3, (['K data:0a000000 x2'], ['K data:07000000 x2'])),
    ('adjustor BannerAble', 0x4e0410, 0xb, 0x4e5570, 0xb, None),
    ('adjustor XSmartObject', 0x4e0420, 0xb, 0x4e5580, 0xb, None),
]
# Bodies the linker folded: the two closets share them.
SHARED = [('?RunClicks@Sprite_CClo@@UAEXXZ', '?RunClicks@Sprite_TClo@@UAEXXZ'),
          ('?RunUpdate@Sprite_CClo@@UAEXXZ', '?RunUpdate@Sprite_TClo@@UAEXXZ'),
          ('?GetDropTest@Sprite_CClo@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z', '?GetDropTest@Sprite_TClo@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z'),
          ('?KillClotData@Sprite_CClo@@QAEXXZ', '?KillToyzData@Sprite_TClo@@QAEXXZ')]
# The rows each closet lists: the rows of s_DownloadedToyz (the toys and the clothes) with LoadInfo flag 0x02 (+314),
# then IsClothingSpec: the clothes closet skips a row that is not clothing (je), the toy closet one that is (jne).
LIST_TEST = ['mov ecx, dword ptr [fn:?s_DownloadedToyz@DownloadInfo@@2V1@A]', 'add ebx, ecx',
             'test byte ptr [ebx + 0x314], 2', 'je L11', 'mov ecx, ebx', 'call fn:?IsClothingSpec@LoadInfo@@QBE_NXZ',
             'test al, al']
# A row not in the saved list is marked new unless it has flag 0x01: the mark is (~flags) & 1.
NEW_MARK = ['mov bl, byte ptr [eax + ebp + 0x314]', 'not bl', 'and bl, 1']
# NukeToyz hands to the closet's Host (+3430, slot +14) every toy (ToyzMatch) whose adjective 4 (GetAdjValue, +18c)
# is -1 and that holds no pet (GetContainsPet, +214).
NUKE = ['mov dword ptr [esp + 0x1c], fn:??_7ToyzMatch@@6B@', 'push 4', 'call dword ptr [edx + 0x18c]', 'cmp eax, -1',
        'call dword ptr [edx + 0x214]', 'test al, al', 'lea ecx, [edi + 0x3430]', 'call dword ptr [edx + 0x14]']
# The height a thumbnail stands above its cell's bottom, by shelf row.
ROW_OFFSETS = {'Sprite_CClo': (0x59e6f0, (10, 10, 10, 11, 12)), 'Sprite_TClo': (0x59f888, (7, 8, 10, 10, 10))}
# The start-up sort of the toy catalog: the comparator 4b8390 answers b's id - a's id, so the rows come by
# descending id.
TOY_SORT = (0x4b82f3, 0x4b8390)
# Toy classes that treat a toy leaving a closet's Host like one leaving the Case's (RemInHostExtraCode): in the
# earlier executable the basket, the present and the 3D toy test the Toy Closet's (g_TClo), the 3D toy also the
# clothes closet's (g_CClo); Petz 5's 3D toy tests g_CClo.
LEAVING = {4: [('?RemInHostExtraCode@Sprite_Bask@@UAEXAAVHost@@PBD1@Z', '?g_TClo@@3PAVSprite_TClo@@A'),
               ('?RemInHostExtraCode@Sprite_Pres@@UAEXAAVHost@@PBD1@Z', '?g_TClo@@3PAVSprite_TClo@@A'),
               ('?RemInHostExtraCode@ToySprite3D@@UAEXAAVHost@@PBD1@Z', '?g_TClo@@3PAVSprite_TClo@@A'),
               ('?RemInHostExtraCode@ToySprite3D@@UAEXAAVHost@@PBD1@Z', '?g_CClo@@3PAVSprite_CClo@@A')],
           5: [('?RemInHostExtraCode@ToySprite3D@@UAEXAAVHost@@PBD1@Z', '?g_CClo@@3PAVSprite_CClo@@A')]}
# The toy modules of each installation with a LoadInfo (resource 10/1003): modules, records, records with flag 0x02
# (the closet's rows). A module without a LoadInfo (an outside patch's) is not counted.
TOYS = {4: (145, 175, 101), 5: (157, 189, 123)}
# Shared modules whose record Petz 5 flags 0x02 and the earlier game does not.
PETZ5_FLAGGED = {'Arrowhead.toy', 'Driftwood.toy', 'Fish Bone.toy', 'Fossil.toy', 'Green Shell.toy', 'Hair Ball.toy',
                 'Hermit Crab.toy', 'Longhorn Skull.toy', 'Purple Shell.toy', 'Rattlesnake Tail.toy', 'Red Shell.toy',
                 'White Shell.toy'}
# The modules only Petz 5 has, with the flags of their records.
PETZ5_ADDED = {'Bacon Treat Box.toy': [0x3, 0x1], 'Bird Feeder.toy': [0x3], 'Cat Night Light.toy': [0x3],
               'Enchanted Box.toy': [0x3], 'Haunted Box.toy': [0x3], 'Nest Bed.toy': [0x3], 'Paw Night Light.toy': [0x3],
               'Scarecrow Ragdoll.toy': [0x3], 'Spider Snacks Box.toy': [0x3, 0x1], 'Sponge.toy': [0x1],
               'Towel.toy': [0x1], 'Unicorn.toy': [0x3]}


def load_infos(path):
    """(class name, name, id, flags) of each record of a module's LoadInfo resource (10/1003)."""
    import pefile
    pe = pefile.PE(str(path), fast_load=True)
    pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_RESOURCE']])
    directory = getattr(pe, 'DIRECTORY_ENTRY_RESOURCE', None)
    for kind in directory.entries if directory else []:
        if kind.id != 10:
            continue
        for item in kind.directory.entries:
            if item.id == 1003:
                data = item.directory.entries[0].data.struct
                raw = pe.get_data(data.OffsetToData, data.Size)
                return [(raw[4 + 72 * k:36 + 72 * k].split(b'\0')[0].decode('latin-1'),
                         raw[36 + 72 * k:68 + 72 * k].split(b'\0')[0].decode('latin-1'),
                         *struct.unpack_from('<iI', raw, 68 + 72 * k)) for k in range(struct.unpack_from('<I', raw, 0)[0])]
    return []


@unittest.skipIf(SKIP, SKIP)
class RestoredToyClosetSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = Executable(installation(4) / 'Petz 4.exe')
        cls.code = ExecutableCode(installation(4) / 'Petz 4.exe')
        cls.exe_names = export_names(cls.exe)
        cls.room = Module(installation(4) / 'Resource/Area/Toy Closet.env', cls.exe)
        cls.names = {rva: name for name, rva, _ in ROOM}

    def listing(self, rva):
        name, start, length = next(row for row in ROOM if row[1] == rva)
        return Routine(self.room, start, length, self.names).listing()

    def exe_listing(self, va, length):
        return Routine(self.code, va - BASE, length, self.exe_names).listing()

    def test_module_identity(self):
        self.assertEqual(hashlib.sha256(self.room.raw).hexdigest(), DIGEST)
        self.assertFalse((installation(5) / 'Resource/Area/Toy Closet.env').exists())
        self.assertNotIn('?InitTClo@Sprite_TClo@@QAEXFPBVXLibraryList@@@Z', Executable(installation(5) / 'Petz 5.exe').address)

    def test_module_routines(self):
        for name, rva, length in ROOM:
            with self.subTest(routine=name):
                self.assertTrue(Routine(self.room, rva, length, self.names).listing())
        self.assertEqual(self.listing(0x11e0), ['mov eax, 1', 'ret'])
        self.assertEqual(self.listing(0x19a0), ['mov eax, dword ptr [data:07000044]', 'ret'])
        self.assertTrue({b'.?AVArea_ToyCloset@@', b'.?AVSprite_TClo@@', b'.?AVLedge@@'} <= self.room.type_names())

    def test_area_table(self):
        slots = [self.room.slot(AREA_TABLE, 4 * k) for k in range(AREA_SLOTS)]
        self.assertEqual({4 * k: s[1] for k, s in enumerate(slots) if s[0] == 'own'}, AREA_OWN)
        for slot, name in INHERITED.items():
            self.assertEqual(slots[slot // 4], ('imp', name), hex(slot))

    def test_closet_tables(self):
        for table, count, export, own in CLOSET_TABLES:
            for k in range(count):
                with self.subTest(table=hex(table), slot=hex(4 * k)):
                    kind, value = self.room.slot(table, 4 * k)
                    if 4 * k in own:
                        self.assertEqual((kind, value), ('own', own[4 * k]))
                    else:
                        self.assertEqual(self.exe.address[value], self.exe.dword(self.exe.address[export] + 4 * k))

    def test_room_construction(self):
        # RealInitArea adds one ledge (600,300)-(715,305) with both flags, then builds the closet as the Clothes Closet
        # does: 0x3d3c bytes, the executable's constructor, the module's tables, g_TClo, InitTClo with GetNewSessionID of
        # 1000 and the room's library, and the Area's +14.
        init = self.listing(0x12c0)
        for line in ['call dword ptr [imp:?RealInitArea@DownloadArea@@UAEXXZ]', 'push 0x30',
                     'mov dword ptr [esp + 0x28], 0x258', 'mov dword ptr [esp + 0x2c], 0x12c',
                     'mov dword ptr [esp + 0x30], 0x2cb', 'mov dword ptr [esp + 0x34], 0x131',
                     'call dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'push 0x3d3c',
                     'call dword ptr [imp:??0Sprite_TClo@@QAE@XZ]', 'mov dword ptr [esi + 0x3d30], vt:.?AVSprite_TClo@@+3d30',
                     'push 0x3e8', 'call dword ptr [imp:?InitTClo@Sprite_TClo@@QAEXFPBVXLibraryList@@@Z]',
                     'call dword ptr [edx + 0x14]']:
            self.assertIn(line, init)
        # Two ledge flags and the constructor's own.
        self.assertEqual(init.count('push 1'), 3)
        self.assertIn('mov edx, dword ptr [imp:?g_TClo@@3PAVSprite_TClo@@A]', self.listing(0x1120))
        self.assertIn('mov dword ptr [edx], 0', self.listing(0x1120))
        self.assertIn('push 0x918', self.listing(0x1810))

    def test_regions(self):
        listing = self.listing(0x1490)
        pushed = [int(line[5:], 0) for line in listing if re.fullmatch(r'push (0x[0-9a-f]+|[0-9]+)', line)]
        self.assertEqual([(left, top, right, bottom) for bottom, right, top, left in zip(*[iter(pushed)] * 4)], REGION_3)
        self.assertEqual(listing.count('add ecx, 0x9c'), len(REGION_3) + 2)
        rest = iter(listing)
        self.assertTrue(all(any(line == wanted for line in rest) for wanted in REGION_TAIL))

    def test_against_clothes_closet(self):
        for name, a, length_a, b, length_b, expected in METHODS:
            with self.subTest(method=name):
                result = compare(Routine(self.code, a - BASE, length_a, self.exe_names),
                                 Routine(self.code, b - BASE, length_b, self.exe_names), Rules())
                if expected is None:
                    self.assertIsNone(result)
                else:
                    self.assertEqual(result, (sorted(expected[0]), sorted(expected[1])))
        for clothes, toys in SHARED:
            self.assertEqual(self.exe.address[clothes], self.exe.address[toys])

    def test_listing_rule(self):
        for va, branch in [(0x4df650, 'je L11'), (0x4e4a80, 'jne L11')]:
            listing = self.exe_listing(va, 0x544)
            at = listing.index(LIST_TEST[0])
            self.assertEqual(listing[at:at + 8], LIST_TEST + [branch], hex(va))
            at = listing.index(NEW_MARK[0])
            self.assertEqual(listing[at:at + 3], NEW_MARK)
        rest = iter(self.exe_listing(0x4e5030, 0x147))
        self.assertTrue(all(any(line == wanted for line in rest) for wanted in NUKE))
        # IsClothingSpec: the row's id (+0) is 15000 or more.
        self.assertEqual(self.exe.data(self.exe.address['?IsClothingSpec@LoadInfo@@QBE_NXZ'], 11),
                         bytes.fromhex('33c0668139983a0f9dc0c3'))

    def test_row_offsets(self):
        for name, (va, rows) in ROW_OFFSETS.items():
            self.assertEqual(struct.unpack('<5i', self.exe.data(va, 20)), rows, name)

    def test_toy_sort(self):
        site, comparator = TOY_SORT
        self.assertEqual(self.exe.data(site, 5), b'\x68' + struct.pack('<I', comparator))
        self.assertEqual(self.exe_listing(comparator, 0x11), ['mov eax, dword ptr [esp + 4]', 'mov edx, dword ptr [esp + 8]',
                                                              'movsx ecx, word ptr [eax]', 'movsx eax, word ptr [edx]',
                                                              'sub eax, ecx', 'ret'])

    def test_leaving_the_closet(self):
        exes = {4: self.exe, 5: Executable(installation(5) / 'Petz 5.exe')}
        for version, rows in LEAVING.items():
            exe = exes[version]
            for body, closet in rows:
                self.assertIn(struct.pack('<I', exe.address[closet]), exe.data(exe.address[body], 0x100), (version, body))

    def test_offered_toys(self):
        records = {}
        for version, (modules, rows, offered) in TOYS.items():
            found = {path.name: load_infos(path) for path in sorted((installation(version) / 'Resource/Toyz').glob('*.toy'))}
            found = {name: infos for name, infos in found.items() if infos}
            records[version] = found
            with self.subTest(version=version):
                self.assertEqual(len(found), modules)
                self.assertEqual(sum(len(infos) for infos in found.values()), rows)
                self.assertEqual(sum(1 for infos in found.values() for info in infos if info[3] & 2), offered)
        earlier, later = records[4], records[5]
        self.assertEqual(set(later) - set(earlier), set(PETZ5_ADDED))
        for name, flags in PETZ5_ADDED.items():
            self.assertEqual([info[3] for info in later[name]], flags, name)
        self.assertTrue(set(earlier) <= set(later))
        changed = {name for name in earlier
                   if [info[3] & 2 for info in earlier[name]] != [info[3] & 2 for info in later[name]]}
        self.assertEqual(changed, PETZ5_FLAGGED)
        for name in PETZ5_FLAGGED:
            self.assertEqual([info[3] & 2 for info in earlier[name]], [0] * len(earlier[name]), name)

    def test_runtime_restored_shelf_differences_follow_both_catalogs(self):
        expected = set()
        for category, pattern in [('Toyz', '*.toy'), ('Clothes', '*.clo')]:
            catalogs = []
            for version in [4, 5]:
                catalogs.append({(path.name.lower(), i): (id_, flags)
                                 for path in (installation(version) / 'Resource' / category).glob(pattern)
                                 for i, (_, _, id_, flags) in enumerate(load_infos(path))})
            earlier, later = catalogs
            for key, (_, flags) in earlier.items():
                if flags & 2:
                    self.assertTrue(later.get(key, (0, 0))[1] & 2, key)
            expected.update((id_, filename) for (filename, i), (id_, flags) in later.items()
                            if flags & 2 and not earlier.get((filename, i), (0, 0))[1] & 2)
        code = (Path(__file__).resolve().parents[2] / 'web/petz/native-clothes-closet.js').read_text()
        table = code.split('const laterClosetStock = new Map([', 1)[1].split(']);', 1)[0]
        self.assertEqual({(int(id_), filename) for id_, filename in re.findall(r'\[(\d+),"([^"]+)"\]', table)}, expected)

    def test_room_resources(self):
        res = self.room.resources()
        self.assertEqual(sorted(key for key in res if key[0] in ('BMP', 'FLH', 'FLM', 'SRF', 'TXT', 'WAV')),
                         [('BMP', 'ICON_TOYCLOSET'), ('BMP', 'TOYCLOSET'), ('FLH', 'TCLO'), ('FLM', 'TCLO'),
                          ('SRF', 'TOYCLOSET'), ('TXT', 'ABOUT_TOYCLOSET'), ('TXT', 'BEVENT_TOYCLOSET'),
                          ('TXT', 'SOUNDS_AREA_TOYCLOSET')])
        data = res[(10, 1003)]
        self.assertEqual((data[4:19], data[0x24:0x2f]), (b'Area_ToyCloset\0', b'Toy Closet\0'))
        self.assertEqual(struct.unpack_from('<II', data, 0x44), (5006, 5))
        self.assertEqual(struct.unpack_from('<iiHH', res[('BMP', 'TOYCLOSET')], 18), (1024, 768, 1, 8))
        rows = [line.split(b'\t') for line in res[('TXT', 'BEVENT_TOYCLOSET')].split(b'\r\n') if line]
        self.assertEqual([row[0] for row in rows],
                         [b'Drag a new toy from the Toy Closet to an empty space on your Supply Case.',
                          b'Bring the new toyz in your Supply Case to other Play Scenes.'])
        self.assertTrue(res[('TXT', 'ABOUT_TOYCLOSET')].startswith(b'Toyz of all shapes and sizes can be found here!'))
        self.assertEqual(flh_groups(res[('FLH', 'TCLO')]), [
            ('SizeA', 1, (89, 44, 482, 333)), ('ButtA', 2, (93, 162, 115, 216)), ('ButtB', 2, (456, 161, 481, 218)),
            ('NewsA', 5, (185, 102, 219, 120)), ('ToysA', 1, (128, 54, 445, 333))])


if __name__ == '__main__':
    unittest.main()
