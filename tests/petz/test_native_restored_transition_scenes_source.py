"""The earlier game's transition scenes and the TransitionArea class of both executables (restored rooms, stage 0).

The earlier game shows a short scene before each travel room (ArabiaTrn and four more modules); Petz 5's executable
keeps the class they are built on, TransitionArea, but ships no such module. Read from the bytes of both executables
and of the earlier modules; nothing is run. The findings are in docs/petz/world/restored-rooms.md (The transition
scenes).
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, ExecutableCode, Module, Routine, Rules, compare, export_names,
                                             installation, missing_installation)

SKIP = missing_installation()
BASE = 0x400000

# The five modules: (room, sha256, class, backdrop, LoadInfo id, sound count, first sound, WAV resources, About text).
SCENES = [
    ('Arabia', 'a299db298443abf74d79b2c2117eb90e3c5c528161655e2f13bd1533fc53daec', 'Area_ArabiaTrn', 'ARABIATRN',
     5017, 12, 0xf0, 13, b'Going to Arabia.'),
    ('Gypsy Circus', '6e8a9f54eaebbdbfe40c9547f6290638982fe5d5f9fda742f3963ea2cf0fb389', 'Area_CircusTrn', 'CIRCUSTRN',
     5016, 12, 0xf0, 12, b'Going to the Circus.'),
    ('Snow Scene', '6f23ac15873c82f8931bd8e2be443eb4ad808571f4f874d41c5cae852ae125ac', 'Area_SnowSceneTrn',
     'SNOWSCENETRN', 5014, 18, 0xf2, 20, b'Going to the SnowScene.'),
    ('South Seas Island', '4db09b65ccc88e6251d63959c52740e1a95d620823484cb1232eafce086610b6', 'Area_SouthSeasTrn',
     'SOUTHSEASTRN', 5013, 10, 0xf0, 10, b'Going to the South Seas.'),
    ('Wild West', '9f06607e32f5bfe797f30fa206dc21c6a8b8f08ceecfd30f719ece349092f7c6', 'Area_WildWestTrn',
     'WILDWESTTRN', 5009, 25, 0xf0, 25, b'Going to the Wild West.'),
]
# The code of the five modules (.text, 0x1000 to 0x1928) is the same but for RunUpdate's sound count and first sound.
TEXT, OWN_IMMEDIATES = (0x1000, 0x1928), (0x126c, 0x1276)
# The module's routines (rva, length); the earlier game alone has them.
ROUTINES = [
    ('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('static initializer 1', 0x1010, 0x17),
    ('static initializer 2', 0x1030, 0x17), ('static initializer 3', 0x1050, 0x17), ('static initializer 4', 0x1070, 0x13),
    ('static initializer 5', 0x1090, 0x13), ('static initializer 6', 0x10b0, 0x13), ('static initializer 7', 0x10d0, 0x13),
    ('vector constructor iterator', 0x10f0, 0x2a), ('Area_Trn::Area_Trn', 0x1120, 0xc3),
    ('Area_Trn::deleting destructor (XSound)', 0x11f0, 0x35), ('TransitionArea destructor thunk', 0x1230, 0x6),
    ('Area_Trn::RunUpdate', 0x1240, 0x53), ('Area_Trn::RealExitArea', 0x12a0, 0xd), ('GetLoadInfo', 0x12b0, 0x2c),
    ('GetSprite', 0x12e0, 0x115), ('XDownload::deleting destructor', 0x1410, 0x20), ('GetFilmstrip', 0x1430, 0x21),
    ('operator new', 0x1460, 0xf), ('operator delete', 0x1470, 0xd), ('GetDLLVersion', 0x1480, 0x6),
    ('Area_Trn::adjustor BannerAble', 0x1490, 0xb), ('Area_Trn::adjustor XSmartObject', 0x14a0, 0xb),
]
AREA_TABLE, AREA_SLOTS, OWN = 0x2288, 77, {0x8: 0x1240, 0x104: 0x12a0}
# The earlier executable's TransitionArea tables (root, XSound, BannerAble, XSmartObject) and Petz 5's.
EXE_TABLES = {4: (0x599814, 0x599808, 0x5997f8, 0x5997e8), 5: (0x5b5bec, 0x5b5be0, 0x5b5bd0, 0x5b5bc0)}
# TransitionArea's own slots of the root table: (export, earlier slot, Petz 5 slot); every other slot is Area's,
# DownloadArea's or Host's. The inherited GetShlMode answers 2, GetMoveCase and GetMovePetz true.
OWN_SLOTS = [('?RunUpdate@TransitionArea@@UAEXXZ', 0x8, 0x8), ('?LoadToyz@TransitionArea@@UAEXXZ', 0xc, 0xc),
             ('?SaveToyz@TransitionArea@@UAEX_N@Z', 0x10, 0x10), ('?GetPetzMenuEnabled@TransitionArea@@UBE_NXZ', 0x8c, 0xdc),
             ('?RealInitArea@TransitionArea@@UAEXXZ', 0xc4, 0x30), ('?RealGoToArea@TransitionArea@@UAEXXZ', 0x100, 0x78),
             ('?RealExitArea@TransitionArea@@UAEXXZ', 0x104, 0x7c), ('?GetShlMode@Area@@UBE?AW4EShlMode@@XZ', 0xe4, 0x54),
             ('?GetMoveCase@Area@@UBE_NXZ', 0xc8, 0x3c), ('?GetMovePetz@Area@@UBE_NXZ', 0xcc, 0x40)]

# TransitionArea on DownloadArea: the Area fields as in the Family Room and the room name (+322, Petz 5 +32a); the
# class's own fields (+90c..+91f: the first-visit flag, the update count, the first and the later length and the length
# of this visit) move by 0x360 like a room's, its XSmartObject head from +920 to +c80; the Area slots by name.
AREA_SLOTS_MAP = {0x38: 0xc8, 0x44: 0x9c, 0x48: 0xb0, 0x4c: 0xf4, 0x90: 0x108, 0xc4: 0x30, 0xd0: 0x44, 0xd4: 0x58,
                  0xdc: 0x34, 0xe4: 0x54, 0xec: 0x4c, 0x110: 0x8c, 0x114: 0x90}
TRANSITION = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                           0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x322: 0x32a, 0x920: 0xc80, 0x680: 0xae4,
                           0x360: 0x368, 0x49c: 0x514},
                   ranges=((0x90c, 0x91f, 0x360),), slots=AREA_SLOTS_MAP,
                   text=(('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+920', '@@+c80')))
GET_DLG = 'C call fn:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ'
GET_SHL = 'C call fn:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ'
# (method, earlier va, length, Petz 5 va, length, None for an identical body or the sorted skeleton differences).
METHODS = [
    ('TransitionArea::TransitionArea', 0x4ab4f0, 0x9d, 0x4b12f0, 0x9d, None),
    ('TransitionArea::~TransitionArea', 0x4ab5d0, 0x33, 0x4b13d0, 0x33, None),
    ('TransitionArea::RealInitArea', 0x4ab610, 0x156, 0x4b1410, 0x153, None),
    ('TransitionArea::RunUpdate', 0x4ab770, 0x90, 0x4b1570, 0xe7, (
        [],
        [GET_SHL, GET_SHL, 'C call vslot 0x2dc', 'F + 0x3ef x2', 'F + 0x680 x1', 'F + 0x684 x2', 'F + 0x68c x3'])),
    ('TransitionArea::RealGoToArea', 0x4ab800, 0x10d, 0x4b1660, 0x11f, (
        ['F + 0x24 x2'],
        [GET_DLG] * 6 + [GET_SHL] * 3 + ['C call fn:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ', 'F + 0x24 x3'])),
    ('TransitionArea::RealExitArea', 0x4ab910, 0x9c, 0x4b1780, 0x38, (
        ['C call fn:?PetzDelete@@YAXPAX@Z', 'K -1 x2', 'K 0xffffffff x1', 'K eh:1 x1'],
        ['C call code', 'K -1 x1'])),
    ('TransitionArea::LoadToyz', 0x408530, 0x1, 0x4098f0, 0x1, None),
    ('TransitionArea::SaveToyz', 0x488d90, 0x3, 0x4ad580, 0x3, None),
    ('TransitionArea::GetPetzMenuEnabled', 0x48e4f0, 0x3, 0x4b2670, 0x3, None),
]
# RealGoToArea's steps in this order (the earlier body): the shell mode, the visit's length (the first-visit flag),
# the background, the cursor moved in, the window, InitTempAlpo; no MoveCase, MovePetz or MoveMice.
GO_TO = ['call dword ptr [eax + 0xe4]', 'mov dword ptr [ecx + 0x274], eax', 'mov al, byte ptr [esi + 0x90c]',
         'mov dword ptr [esi + 0x910], 0', 'mov edx, dword ptr [esi + 0x914]', 'mov byte ptr [esi + 0x90c], 0',
         'mov eax, dword ptr [esi + 0x918]', 'call dword ptr [eax + 0x44]',
         'call fn:?MoveAlpoToHost@Oberon@@QBEAAVAlpoSprite@@AAV2@AAVHost@@H@Z', 'call dword ptr [eax + 0x110]',
         'call fn:?FixSpritesOffscreen@Oberon@@QAEXXZ', 'call fn:?FixZOrder@Host@@QAEX_N@Z']
# What Area::RealGoToArea does and the scene's entry does not: Oberon::MoveCase, MovePetz (+10c) and MoveMice (+d8).
NOT_ON_ENTRY = ['call fn:?MoveCase@Oberon@@QAEXXZ', 'call dword ptr [eax + 0x10c]', 'call dword ptr [edx + 0x10c]',
                'call dword ptr [eax + 0xd8]', 'call dword ptr [edx + 0xd8]']
# RunUpdate's hand-over: when the update count passes the length, the current Area's name without its last
# len("Trn") letters is set as the Area.
HAND_OVER = ['call fn:?RunUpdate@Host@@UAEXXZ', 'mov edx, dword ptr [esi + 0x910]', 'mov ecx, dword ptr [esi + 0x91c]',
             'lea edi, [eax + 0x322]', 'mov edi, str:Trn', 'mov byte ptr [edx + ecx], al',
             'mov ecx, fn:?g_Oberon@@3VOberon@@A', 'call code']
# The close of the main window: the earlier window procedure returns without closing while the current Area has
# LoadInfo flag 0x20; Petz 5 asks 0x20b7 first (MB_YESNO | MB_ICONQUESTION) and returns on Yes in such an Area.
CLOSE = {4: (0x405678, '8b15e08f63008b8a34050000c1e905f6c10175'),
         5: (0x4052b2, 'a120a866008b883c050000c1e905f6c10174')}
CLOSE_QUESTION = (0x405267, '68b7200000', 0x405280, '6a24')


@unittest.skipIf(SKIP, SKIP)
class RestoredTransitionScenesSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.code = {v: ExecutableCode(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.exe_names = {v: export_names(cls.exe[v]) for v in (4, 5)}
        folder = installation(4) / 'Resource/Area'
        cls.scene = {row[0]: Module(folder / f'{row[0]}Trn.env', cls.exe[4]) for row in SCENES}
        cls.room = {row[0]: Module(folder / f'{row[0]}.env', cls.exe[4]) for row in SCENES}
        cls.names = {rva: name for name, rva, _ in ROUTINES}

    def test_module_identity(self):
        for room, digest, *_ in SCENES:
            self.assertEqual(hashlib.sha256(self.scene[room].raw).hexdigest(), digest, room)
            self.assertFalse((installation(5) / f'Resource/Area/{room}Trn.env').exists(), room)

    def test_one_code(self):
        first = self.scene['Arabia'].image
        for room, *_ in SCENES:
            image = self.scene[room].image
            differ = [at for at in range(*TEXT) if image[at] != first[at]]
            self.assertTrue(set(differ) <= set(OWN_IMMEDIATES), room)

    def test_routines(self):
        for room, _, cls_name, _, _, count, sound, _, _ in SCENES:
            module = self.scene[room]
            with self.subTest(room=room):
                for name, rva, length in ROUTINES:
                    self.assertTrue(Routine(module, rva, length, self.names).listing(), name)
                self.assertEqual(module.image[OWN_IMMEDIATES[0]], count)
                self.assertEqual(struct.unpack_from('<I', module.image, OWN_IMMEDIATES[1])[0], sound)
                # The constructor gives the first visit 0x38 updates and every later one 0x1c; GetSprite builds the
                # same 0x930-byte room inline.
                for rva, length in [(0x1120, 0xc3), (0x12e0, 0x115)]:
                    listing = Routine(module, rva, length, self.names).listing()
                    for line in ['call dword ptr [imp:??0TransitionArea@@QAE@XZ]',
                                 'mov dword ptr [esi + 0x918], 0x1c', 'mov dword ptr [esi + 0x914], 0x38',
                                 'mov byte ptr [esi + 0x920], 0', f'mov dword ptr [esi], vt:.?AV{cls_name}@@+0']:
                        self.assertIn(line, listing, (rva, line))
                self.assertIn('push 0x930', Routine(module, 0x12e0, 0x115, self.names).listing())
                # RunUpdate: TransitionArea's, then once a visit (+920) PlaySoundIndexMaybe (+12c) of the first sound
                # + (rand() >> 2) % count; RealExitArea clears the flag and runs TransitionArea's.
                update = Routine(module, 0x1240, 0x53, self.names).listing()
                for line in ['call dword ptr [imp:?RunUpdate@TransitionArea@@UAEXXZ]', 'mov al, byte ptr [esi + 0x920]',
                             'push 0x64', 'call dword ptr [imp:rand]', 'sar eax, 2', f'mov ecx, {count:#x}', 'idiv ecx',
                             f'add edx, {sound:#x}', 'call dword ptr [edi + 0x12c]', 'mov byte ptr [esi + 0x920], 1']:
                    self.assertIn(line, update, line)
                self.assertEqual(Routine(module, 0x12a0, 0xd, self.names).listing(),
                                 ['mov byte ptr [ecx + 0x920], 0', 'jmp dword ptr [imp:?RealExitArea@TransitionArea@@UAEXXZ]'])

    def test_area_table(self):
        exe = self.exe[4]
        for room, *_ in SCENES:
            module = self.scene[room]
            for k in range(AREA_SLOTS):
                with self.subTest(room=room, slot=hex(4 * k)):
                    kind, value = module.slot(AREA_TABLE, 4 * k)
                    if 4 * k in OWN:
                        self.assertEqual((kind, value), ('own', OWN[4 * k]))
                    else:
                        self.assertEqual(exe.address[value], exe.dword(EXE_TABLES[4][0] + 4 * k))

    def test_executable_slots(self):
        for name, earlier, later in OWN_SLOTS:
            self.assertEqual(self.exe[4].dword(EXE_TABLES[4][0] + earlier), self.exe[4].address[name], name)
            self.assertEqual(self.exe[5].dword(EXE_TABLES[5][0] + later), self.exe[5].address[name], name)
        # The constructors install the four tables.
        for version, (va, tables) in {4: (0x4ab4f0, EXE_TABLES[4]), 5: (0x4b12f0, EXE_TABLES[5])}.items():
            body = self.exe[version].data(va, 0x9d)
            for table in tables:
                self.assertIn(struct.pack('<I', table), body, (version, hex(table)))

    def test_methods(self):
        for name, a, length_a, b, length_b, expected in METHODS:
            with self.subTest(method=name):
                earlier = Routine(self.code[4], a - BASE, length_a, self.exe_names[4])
                later = Routine(self.code[5], b - BASE, length_b, self.exe_names[5])
                result = compare(earlier, later, TRANSITION)
                if expected is None:
                    self.assertIsNone(result)
                else:
                    self.assertEqual(result, (sorted(expected[0]), sorted(expected[1])))

    def test_visit(self):
        go_to = Routine(self.code[4], 0x4ab800 - BASE, 0x10d, self.exe_names[4]).listing()
        rest = iter(go_to)
        self.assertTrue(all(any(line == wanted for line in rest) for wanted in GO_TO))
        for absent in NOT_ON_ENTRY:
            self.assertNotIn(absent, go_to)
        update = Routine(self.code[4], 0x4ab770 - BASE, 0x90, self.exe_names[4]).listing()
        rest = iter(update)
        self.assertTrue(all(any(line == wanted for line in rest) for wanted in HAND_OVER))

    def test_close(self):
        for version, (site, code) in CLOSE.items():
            expected = bytes.fromhex(code)
            self.assertEqual(self.exe[version].data(site, len(expected)), expected, version)
        first, push, second, kind = CLOSE_QUESTION
        self.assertEqual(self.exe[5].data(first, 5), bytes.fromhex(push))
        self.assertEqual(self.exe[5].data(second, 2), bytes.fromhex(kind))

    def test_resources(self):
        surfaces = set()
        for room, _, cls_name, backdrop, ident, count, sound, waves, about in SCENES:
            with self.subTest(room=room):
                res, main = self.scene[room].resources(), self.room[room].resources()
                info = res[(10, 1003)]
                self.assertEqual(info[4:5 + len(cls_name)], cls_name.encode() + b'\0')
                self.assertEqual(info[0x24:0x28 + len(room)], f'{room}Trn'.encode() + b'\0')
                self.assertEqual(struct.unpack_from('<II', info, 0x44), (ident, 0x21))
                self.assertEqual(struct.unpack_from('<iiHH', res[('BMP', backdrop)], 18), (1024, 768, 1, 8))
                surfaces.add(res[('SRF', backdrop)])
                self.assertTrue(res[('TXT', f'ABOUT_{backdrop}')].startswith(about))
                own = {name for kind, name in res if kind == 'WAV'}
                self.assertEqual(len(own), waves)
                same = {name for name in own if main.get(('WAV', name)) == res[('WAV', name)]}
                if room == 'Gypsy Circus':
                    # Its five organ pieces have the room's names and lengths but other recordings.
                    organs = {f'ORGAN0{n}' for n in range(1, 6)}
                    self.assertEqual(own - same, organs)
                    for name in organs:
                        self.assertEqual(len(main[('WAV', name)]), len(res[('WAV', name)]))
                else:
                    self.assertEqual(same, own)
        # All five share one surface map.
        self.assertEqual(len(surfaces), 1)


if __name__ == '__main__':
    unittest.main()
