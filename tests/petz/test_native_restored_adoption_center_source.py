"""The Adoption Center of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the Adoption Center shares with the Family Room (Area, AlpoSprite, the shell globals) are proven by
tests/petz/test_native_restored_family_room_source.py.
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, evidence, installation,
                                             missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: 'b080dbbd2d565fdad5dbdf88966f2a879fdfc92a732a0dc37667d983dd843444',
           5: '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'}
AREA_TABLES = {4: (0x35a8, 77), 5: (0x5cc0, 78)}

# Area_AdoptionCenter on DownloadArea: the DownloadArea fields as in the Family Room, and the ledge list's count and
# capacity (+654, +658 or +65c, +660), whose address RealInitArea computes. The room's own fields +90c..+913 (the bird
# song flag and a two-minute timer) move by 0x360; Petz 5 adds the Lost and Found board at +c74, so the vbase +914 is
# +c78. The size pushed is the room's.
AREA = Rules(fields={0x650: 0x658, 0x654: 0x65c, 0x658: 0x660, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680,
                     0x684: 0xae8, 0x688: 0xaec, 0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x914: 0xc78},
             ranges=((0x90c, 0x913, 0x360),), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+914', '@@+c78'), ('sub ecx, 0x290', 'sub ecx, 0x190'),
                   ('push 0x920', 'push 0xc84'), ('add esi, 0x650', 'add esi, 0x658')),
             film=True)
# The XSound sub-object's view of the vbtable pointer (+4): -0x680 or -0xae4 from +684 or +ae8.
XSOUND_VIEW = Rules(fields={0x680: 0xae4})
# The adoption sprite RealInitArea builds inline: the EXE Sprite_Adpt, vbase +3d28 or +3d20, 0x3d34 or 0x3d2c bytes.
ADPT_INLINE = Rules(fields={0x3d28: 0x3d20}, text=(('push 0x3d34', 'push 0x3d2c'), ('@@+3d28', '@@+3d20')))
# AlpoSprite, as in the Family Room; Sprite_Adpt's own fields move with AlpoSprite's end by -8.
ALPO = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                     0x7fc: 0x7f4},
             shift=(0x198, -4), film=True)
ADPT = Rules(ranges=((0x3c68, 0x3d2f, -8), (0x838, 0x8ff, -8)),
             text=(('@@+3d28', '@@+3d20'), ('sub ecx, 0x3d28', 'sub ecx, 0x3d20')))
# The shell globals (the tick and a cursor value); RealGoToArea also reads a flag (+1c or +1d) and sets the countdown to
# the next pet coming out (+368 or +370).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
COUNTDOWN = Rules(fields={0x1c: 0x1d, 0x368: 0x370})
NONE = Rules()

# The ledge list's count and capacity and the shell's flag and countdown, which the Family Room's test does not cover.
LAYOUT_EVIDENCE = [
    ('?AddLedge@Area@@QAEXPAVLedge@@@Z', '8b8e540600008b8658060000', '?AddLedge@Area@@QAEXPAVLedge@@@Z',
     '8b8e5c0600008b8660060000'),
    ('?CheckForPetToComeOut@PetModule@@QAEXXZ', '8a481c84c9', '?CheckForPetToComeOut@PetModule@@QAEXXZ', '8a481d84c9'),
    ('?CheckForPetToComeOut@PetModule@@QAEXXZ', '8b826803000048898268030000', '?CheckForPetToComeOut@PetModule@@QAEXXZ',
     '8b90700300000570030000'),
]

# (pairing name, earlier rva, length, Petz 5 rva, length, layout rules, None for an identical body or the sorted
# skeleton entries the earlier body has and Petz 5's has not, then the reverse).
ROUTINES = [
    ('static initializer 1', 0x1010, 0x17, 0x1000, 0x17, NONE, None),
    ('static initializer 2', 0x1030, 0x17, 0x1020, 0x17, NONE, None),
    ('static initializer 3', 0x1050, 0x17, 0x1040, 0x17, NONE, None),
    ('static initializer 4', 0x1070, 0x13, 0x1060, 0x13, NONE, None),
    ('static initializer 5', 0x1090, 0x13, 0x1080, 0x13, NONE, None),
    ('static initializer 6', 0x10b0, 0x13, 0x10a0, 0x13, NONE, None),
    ('static initializer 7', 0x10d0, 0x13, 0x10c0, 0x13, NONE, None),
    ('vector constructor iterator', 0x10f0, 0x2a, 0x10e0, 0x2a, NONE, None),
    ('Area_AdoptionCenter::Area_AdoptionCenter', 0x1120, 0xd7, 0x2610, 0xed, AREA + SHELL, (
        [],
        ['F + 0x694 x1', 'F + 0x6a9 x1', 'F + 0x9bc x1', 'F + 0x9bd x1', 'F + 0xc74 x1'])),
    ('Area_AdoptionCenter::GetIsIndoor', 0x1200, 0x3, 0x2700, 0x3, AREA + SHELL, None),
    ('Area_AdoptionCenter::GetPetzMenuEnabled', 0x1210, 0x3, 0x2710, 0x3, AREA + SHELL, None),
    ('Area_AdoptionCenter::GetMoveCase', 0x1220, 0x3, 0x2720, 0x3, AREA + SHELL, None),
    ('Area_AdoptionCenter::GetMovePetz', 0x1230, 0x3, 0x2730, 0x3, AREA + SHELL, None),
    ('Area_AdoptionCenter::GetShlMode', 0x1240, 0x3, 0x2740, 0x3, AREA + SHELL, None),
    ('Area_AdoptionCenter::deleting destructor (XSound)', 0x1250, 0x35, 0x2750, 0x35, AREA + SHELL, None),
    ('Area_AdoptionCenter::~Area_AdoptionCenter', 0x1290, 0x85, 0x2790, 0x85, AREA + SHELL + XSOUND_VIEW, None),
    ('Area_AdoptionCenter::RealInitArea', 0x1320, 0x23a, 0x2820, 0x234, AREA + SHELL + ADPT_INLINE, (
        ['K 0x690 x1', 'K 2 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x960 x1', 'K 2 x2'])),
    ('Ledge::deleting destructor', 0x1560, 0x20, 0x2a60, 0x20, NONE, None),
    ('Sprite_Adpt::deleting destructor', 0x1580, 0x2c, 0x2a80, 0x2c, ALPO + ADPT, None),
    ('Area_AdoptionCenter::SetAdjRegion', 0x15b0, 0x289, 0x2b40, 0x1c6, AREA + SHELL, (
        ['C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call fn:helper RealInitArea 8', 'C call fn:helper RealInitArea 8', 'C call fn:helper RealInitArea 8', 'C call fn:helper RealInitArea 8', 'C call fn:helper RealInitArea 8', 'C call fn:helper RealInitArea 8', 'C call fn:helper RealInitArea 8', 'F + 0x668 x14', 'K 0x117 x1', 'K 0x140 x2', 'K 0x14d x1', 'K 0x159 x2', 'K 0x15e x4', 'K 0x176 x1', 'K 0x18c x1', 'K 0x196 x1', 'K 0x1a0 x2', 'K 0x1ce x2', 'K 0x1db x1', 'K 0x1f4 x2', 'K 0x209 x1', 'K 0x226 x2', 'K 0x230 x2', 'K 0x237 x1', 'K 0x25e x1', 'K 0x27b x2', 'K 0x29a x1', 'K 0x2a3 x1', 'K 0x2bc x2', 'K 0x2ee x2', 'K 0x300 x4', 'K 0x32 x2', 'K 0x34a x1', 'K 0x3b6 x2', 'K 0x400 x4', 'K 0x68 x9', 'K 0xe6 x2', 'K 0xf0 x3'],
        ['F + 0x668 x9', 'K 0x104 x4', 'K 0x132 x1', 'K 0x151 x1', 'K 0x160 x2', 'K 0x16c x2', 'K 0x1ae x1', 'K 0x1ba x1', 'K 0x1bd x1', 'K 0x1cc x1', 'K 0x1d5 x1', 'K 0x1f8 x1', 'K 0x226 x1', 'K 0x23 x1', 'K 0x23a x1', 'K 0x23d x1', 'K 0x24a x1', 'K 0x252 x1', 'K 0x253 x1', 'K 0x25b x1', 'K 0x26d x1', 'K 0x2c6 x1', 'K 0x2dd x1', 'K 0x2e9 x1', 'K 0x2fd x1', 'K 0x300 x1', 'K 0x35 x1', 'K 0x3a4 x1', 'K 0x3b6 x1', 'K 0x400 x2', 'K 0x44 x1', 'K 0x5b x1', 'K 0xd0 x2'])),
    ('Area_AdoptionCenter::RealFillOnce', 0x1840, 0xb2, 0x2d10, 0xb2, AREA + SHELL, None),
    ('Area_AdoptionCenter::RunUpdate', 0x1900, 0x31a, 0x2dd0, 0x363, AREA + SHELL, (
        ['F + 0x368 x2', 'K 0x690 x1', 'K 0xe x1', 'K 1 x3', 'K 3 x2'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call ebx', 'C call ebx', 'C call vslot 0x4c', 'F + 0x14 x1', 'F + 0x368 x3', 'F + 0x3c71 x2', 'F + 0x690 x1', 'F + 0xc74 x1', 'F + 1 x1', 'K 0x14 x1', 'K 0x960 x1', 'K 1 x4', 'K 3 x3'])),
    ('Area_AdoptionCenter::RealGoToArea', 0x1c20, 0x7b, 0x3140, 0x79, AREA + SHELL + COUNTDOWN, (
        ['K 0xe x1', 'K 1 x1', 'K 2 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x14 x1', 'K 2 x2'])),
    ('Area_AdoptionCenter::RealExitArea', 0x1ca0, 0x1b, 0x31c0, 0x1b, AREA + SHELL, None),
    ('Area_AdoptionCenter::GetWorldBoundary', 0x1cc0, 0x1b, 0x31e0, 0x1b, AREA + SHELL, None),
    ('GetLoadInfo', 0x1ce0, 0x2c, 0x3200, 0x2c, NONE, None),
    ('GetSprite', 0x1d10, 0x109, 0x3230, 0x131, AREA + SHELL, (
        [],
        ['F + 0x694 x1', 'F + 0x6a9 x1', 'F + 0x9bc x1', 'F + 0x9bd x1', 'F + 0xc74 x1', 'K 1 x1'])),
    ('XDownload::deleting destructor', 0x1e30, 0x20, 0x3380, 0x20, NONE, None),
    ('GetFilmstrip', 0x1e50, 0x21, 0x33a0, 0x21, ALPO + ADPT, None),
    ('operator new', 0x1e80, 0xf, 0x33d0, 0xf, NONE, None),
    ('crt 1', 0x1e90, 0xd, 0x33e0, 0xd, NONE, None),
    ('GetDLLVersion', 0x1ea0, 0x6, 0x33f0, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('helper RealInitArea 1', 0x1eb0, 0x2c, 0x3400, 0x2c, NONE, None),
    ('unwind destructor 1', 0x1ee0, 0x1b, 0x3430, 0x1b, NONE, None),
    ('helper RealInitArea 2', 0x1f00, 0xae, 0x3450, 0xae, NONE, None),
    ('helper RealInitArea 3', 0x1fb0, 0x2c, 0x3540, 0x2c, NONE, None),
    ('unwind destructor 2', 0x1fe0, 0x1b, 0x3570, 0x1b, NONE, None),
    ('helper RealInitArea 4', 0x2000, 0xae, 0x3590, 0xae, NONE, None),
    ('helper RealInitArea 5', 0x20b0, 0x2c, 0x3640, 0x2c, NONE, None),
    ('unwind destructor 3', 0x20e0, 0x1b, 0x3670, 0x1b, NONE, None),
    ('helper RealInitArea 6', 0x2100, 0xae, 0x3690, 0xae, NONE, None),
    ('helper RealInitArea 7', 0x21b0, 0x4b, 0x3740, 0x4b, NONE, None),
    ('helper RealInitArea 8', 0x2200, 0x20, 0x37b0, 0x20, NONE, None),
    ('helper RealInitArea 9', 0x2220, 0x1f, 0x3810, 0x1f, NONE, None),
    ('helper RealInitArea 10', 0x2240, 0x1f, 0x3830, 0x1f, NONE, None),
    ('helper RealInitArea 11', 0x2260, 0x1f, 0x3850, 0x1f, NONE, None),
    ('helper RealInitArea 12', 0x2280, 0x11, 0x3970, 0x11, NONE, None),
    ('helper RealInitArea 13', 0x22a0, 0x1f, 0x3aa0, 0x1f, NONE, None),
    ('helper RealInitArea 14', 0x22c0, 0x1d, 0x3ac0, 0x1d, NONE, None),
    ('Area_AdoptionCenter::adjustor BannerAble', 0x22e0, 0xb, 0x3b20, 0xb, AREA + SHELL, None),
    ('Area_AdoptionCenter::adjustor XSmartObject', 0x22f0, 0xb, 0x3b30, 0xb, AREA + SHELL, None),
    ('Sprite_Adpt::adjustor Host', 0x2300, 0xb, 0x3b50, 0xb, ALPO + ADPT, None),
    ('Sprite_Adpt::adjustor XSmartObject', 0x2310, 0xb, 0x3b60, 0xb, ALPO + ADPT, None),
    ('type_info copy', 0x2320, 0xb, 0x3b80, 0xb, NONE, None),
    ('crt type_info', 0x232b, 0x33, 0x3b8b, 0x33, NONE, None),
    ('crt 2', 0x235e, 0xab, 0x3bbe, 0xab, NONE, None),
    ('crt DllMain entry', 0x2409, 0x9d, 0x3c69, 0x9d, NONE, None),
    ('crt 3', 0x24b8, 0x44, 0x3d18, 0x44, NONE, None),
    ('crt 4', 0x24fc, 0x20, 0x3d5c, 0x20, NONE, None),
]
# Only in the earlier module: the stack-trace initializer.
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6)]
# Only in Petz 5's module: the Lost and Found board (Sprite_LostFoundBoardManager, the small board) and the large board
# (Sprite_BigBoardManager), their filmstrip and PetzInfo smart pointer classes, and the room's InitTempAlpo and
# KillTempAlpo, which make and delete the small board.
LATER_ONLY = [
    ('Sprite_BigBoardManager::Sprite_BigBoardManager', 0x1110, 0xff), ('Sprite_BigBoardManager::GetClassID', 0x1210, 0x5),
    ('Sprite_BigBoardManager::deleting destructor', 0x1220, 0x2b),
    ('Sprite_BigBoardManager::~Sprite_BigBoardManager', 0x1250, 0xce), ('board routine 1320', 0x1320, 0x6a),
    ('Sprite_BigBoardManager::RunClicks', 0x1390, 0x190), ('board routine 1520', 0x1520, 0x105),
    ('Sprite_BigBoardManager::RunUpdate', 0x1630, 0x59), ('Sprite_BigBoardManager::Draw', 0x1690, 0x1d8),
    ('board helper 1870', 0x1870, 0x1da), ('Petz5Filmstrip::deleting destructor', 0x1a50, 0x20),
    ('board helper 1a70', 0x1a70, 0x169),
    ('Sprite_LostFoundBoardManager::Sprite_LostFoundBoardManager', 0x1be0, 0x111),
    ('Sprite_LostFoundBoardManager::GetClassID', 0x1d00, 0x5),
    ('Sprite_LostFoundBoardManager::deleting destructor', 0x1d10, 0x2b),
    ('Sprite_LostFoundBoardManager::~Sprite_LostFoundBoardManager', 0x1d40, 0xd5), ('board routine 1e20', 0x1e20, 0x109),
    ('Sprite_LostFoundBoardManager::RunClicks', 0x1f30, 0x153), ('Sprite_LostFoundBoardManager::RunUpdate', 0x2090, 0x4e),
    ('Sprite_LostFoundBoardManager::Draw', 0x20e0, 0x66), ('board helper runaway list', 0x2150, 0x318),
    ('Sprite_LostFoundBoardManager initializer', 0x2470, 0x194), ('Area_AdoptionCenter::InitTempAlpo', 0x2ab0, 0x70),
    ('Area_AdoptionCenter::KillTempAlpo', 0x2b20, 0x1f), ('unwind destructor 4', 0x3500, 0x3d),
    ('unwind destructor 5', 0x3790, 0x1b), ('board helper 37d0', 0x37d0, 0x33), ('board helper 3870', 0x3870, 0x1f),
    ('board helper 3890', 0x3890, 0x4d), ('XTSmartPtr<PetzInfo>::slot c', 0x38e0, 0x1),
    ('XTSmartPtr<PetzInfo>::Detach', 0x38f0, 0x2f), ('XTSmartPtr<PetzInfo>::deleting destructor', 0x3920, 0x1f),
    ('XTSmartPtr<PetzInfo>::~XTSmartPtr', 0x3940, 0x2a), ('board helper 3990', 0x3990, 0x37),
    ('board helper 39d0', 0x39d0, 0xc9), ('Sprite_BigBoardManager::adjustor Host', 0x3ae0, 0xb),
    ('Sprite_BigBoardManager::adjustor XSmartObject', 0x3af0, 0xb),
    ('Sprite_LostFoundBoardManager::adjustor Host', 0x3b00, 0xb),
    ('Sprite_LostFoundBoardManager::adjustor XSmartObject', 0x3b10, 0xb),
    ('Petz5Filmstrip::adjustor XAbstractDraw', 0x3b40, 0x8),
]
# Area table: the earlier slot of each own body and its Petz 5 slot (named in test_area_slots); Petz 5's own extras.
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0x8c: 0xdc, 0xa4: 0xf0, 0xc4: 0x30, 0xc8: 0x3c, 0xcc: 0x40,
            0xe4: 0x54, 0x100: 0x78, 0x104: 0x7c}
LATER_OWN = {0x8c: 'Area_AdoptionCenter::InitTempAlpo', 0x90: 'Area_AdoptionCenter::KillTempAlpo'}
# The other tables of the shared classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots, AlpoSprite table).
TABLES = [('Sprite_Adpt', 0x3718, 184, 0x5e34, 183, True), ('Sprite_Adpt +364c', 0x3708, 3, 0x5e24, 3, False),
          ('Sprite_Adpt XSmartObject', 0x36f8, 3, 0x5e14, 3, False), ('Ledge', 0x36e8, 3, 0x5e04, 3, False),
          ('XDownload', 0x39fc, 2, 0x6114, 2, False), ('Area_AdoptionCenter XSmartObject', 0x357c, 3, 0x5c94, 3, False),
          ('Area_AdoptionCenter BannerAble', 0x358c, 3, 0x5ca4, 3, False),
          ('Area_AdoptionCenter XSound', 0x359c, 2, 0x5cb4, 2, False)]
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x357c, 0x5c94): (0x914, 0xc78), (0x358c, 0x5ca4): (0x7b4, 0xc18), (0x359c, 0x5cb4): (0x684, 0xae8),
            (0x36f8, 0x5e14): (0x3d28, 0x3d20)}
# The surface maps: 8-pixel cells, 96 rows and 128 columns, then two per-column tables, the first the horizon. They
# differ in rows 36 to 45 of columns 85 to 103 (the cells Petz 5 turns from material 2 into 13, the material above them)
# and in those columns' horizons.
SURFACE_CELLS = {36: range(88, 104), 37: range(86, 103), **{row: range(85, 103) for row in range(38, 46)}}
SURFACE_HORIZONS = {4: [304, 296, 296] + [288] * 16, 5: [368] * 18 + [296]}


@unittest.skipIf(SKIP, SKIP)
class RestoredAdoptionCenterSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Adoption Center.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        evidence(self, (self.exe[4], self.exe[5]), LAYOUT_EVIDENCE)
        # GetSprite builds the room inline in 0x920 or 0xc84 bytes and installs the vbtable (-4, 0x910) or (-4, 0xc74).
        for version, start, size, vbtable, vbase in [(4, 0x1d10, 0x920, 0x36dc, 0x910), (5, 0x3230, 0xc84, 0x5df8, 0xc74)]:
            image = self.room[version].image
            self.assertIn(b'\x68' + struct.pack('<I', size), image[start:start + 0x30])
            self.assertEqual(struct.unpack_from('<ii', image, vbtable), (-4, vbase))

    def test_module_classes(self):
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        later_only = {b'.?AVSprite_BigBoardManager@@', b'.?AVSprite_LostFoundBoardManager@@', b'.?AVPetz5Filmstrip@@',
                      b'.?AV?$XTSmartPtr@PAVPetzInfo@@@@', b'.?AVXAbstractDraw@@'}
        self.assertEqual(self.room[5].type_names() - self.room[4].type_names(), later_only)
        self.assertEqual(self.room[4].type_names() - self.room[5].type_names(), set())

    def test_area_slots(self):
        earlier, later = self.room[4], self.room[5]
        (t4, n4), (t5, n5) = AREA_TABLES[4], AREA_TABLES[5]
        old = [earlier.slot(t4, 4 * k) for k in range(n4)]
        new = [later.slot(t5, 4 * k) for k in range(n5)]
        self.assertEqual({4 * k for k, s in enumerate(old) if s[0] == 'own'}, set(AREA_OWN))
        self.assertEqual({4 * k for k, s in enumerate(new) if s[0] == 'own'}, set(AREA_OWN.values()) | set(LATER_OWN))
        for slot, later_slot in AREA_OWN.items():
            self.assertEqual(self.names[4][old[slot // 4][1]], self.names[5][new[later_slot // 4][1]])
        for slot, name in LATER_OWN.items():
            self.assertEqual(self.names[5][new[slot // 4][1]], name)
        # The inherited slots import the same exe methods, except Petz 5's CheckForMiniGameStart and the earlier
        # Area::InitTempAlpo and KillTempAlpo, which Petz 5's room overrides.
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new) + ['?InitTempAlpo@Area@@UAEXXZ', '?KillTempAlpo@Area@@UAEXXZ']))
        # The trivial answers share one body in the executables, so both Kitchens name their slots by import; the
        # other own slots are named by the Family Room's, the Back Yard's and the Beach's tests.
        for name, slots in [('?GetPetzMenuEnabled@Area@@UBE_NXZ', (0x8c, 0xdc)), ('?GetMoveCase@Area@@UBE_NXZ', (0xc8, 0x3c)),
                            ('?GetMovePetz@Area@@UBE_NXZ', (0xcc, 0x40)), ('?GetShlMode@Area@@UBE?AW4EShlMode@@XZ', (0xe4, 0x54))]:
            for version, table, slot in [(4, 0x4d44, slots[0]), (5, 0x5d48, slots[1])]:
                kitchen = Module(installation(version) / 'Resource/Area/Kitchen.env', self.exe[version])
                self.assertEqual(kitchen.slot(table, slot), ('imp', name), (version, name))

    def test_class_slots(self):
        for name, t4, n4, t5, n5, alpo in TABLES:
            with self.subTest(table=name):
                gone = 0x194 if alpo else None
                for k in range(n4):
                    slot = 4 * k
                    old = self.room[4].slot(t4, slot)
                    if slot == gone:
                        self.assertEqual(old, ('imp', '?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ'))
                        continue
                    new = self.room[5].slot(t5, slot - 4 if gone and slot > gone else slot)
                    self.assertEqual(old[0], new[0], hex(slot))
                    if old[0] == 'imp':
                        self.assertEqual(old[1], new[1], hex(slot))
                    else:
                        self.assertEqual(self.names[4][old[1]], self.names[5][new[1]], hex(slot))

    def test_routines(self):
        for name, a, length_a, b, length_b, rules, expected in ROUTINES:
            with self.subTest(routine=name):
                earlier = Routine(self.room[4], a, length_a, self.names[4])
                later = Routine(self.room[5], b, length_b, self.names[5])
                result = compare(earlier, later, rules)
                if expected is None:
                    self.assertIsNone(result)
                else:
                    self.assertEqual(result, (sorted(expected[0]), sorted(expected[1])))

    def test_one_side_routines(self):
        for version, rows in [(4, EARLIER_ONLY), (5, LATER_ONLY)]:
            for name, rva, length in rows:
                with self.subTest(routine=name):
                    Routine(self.room[version], rva, length, self.names[version])
        listing = Routine(self.room[4], 0x1000, 0x6, self.names[4]).listing()
        self.assertEqual(listing, ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertNotIn('InitStackTraceLibrary', self.room[5].imports.values())

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 13)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('TXT', 'SOUNDS_AREA_ADOPTIONCENTER'), ('BMP', 'ICON_ADOPTIONCENTER'), (10, 1003), (6, 1), (6, 63),
                    *waves]:
            self.assertEqual(old[key], new[key], key)
        self.assertEqual(old[(10, 1003)][4:23], b'Area_AdoptionCenter')
        self.assertEqual(struct.unpack_from('<II', old[(10, 1003)], 0x44), (5000, 5))
        # The earlier backdrop is the 8-bit picture Petz 5's module keeps, byte for byte, as OLDADOPTIONCENTER; Petz 5's
        # own are 24-bit day, night and rain pictures.
        self.assertEqual(old[('BMP', 'ADOPTIONCENTER')], new[('BMP', 'OLDADOPTIONCENTER')])
        for version, name, depth in [(4, 'ADOPTIONCENTER', 8), (5, 'ADOPTIONCENTER', 24), (5, 'ADOPTIONCENTERN', 24),
                                     (5, 'ADOPTIONCENTERR', 24), (5, 'OLDADOPTIONCENTER', 8)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertEqual({key for key in new if key[0] == 'SPR'}, {('SPR', 'LARGEPOST'), ('SPR', 'SMALLPOST')})
        self.assertFalse({key for key in old if key[0] in ('SPR', 'FLH', 'FLM')})
        # Banner events: the same two rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        earlier, later = rows(old[('TXT', 'BEVENT_ADOPTIONCENTER')]), rows(new[('TXT', 'BEVENT_ADOPTIONCENTER')])
        self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later])
        self.assertEqual([row[0] for row in later], [b'121', b'122'])
        self.assertTrue(earlier[0][0].startswith(b'Try taking out different Petz of the same breed'))
        self.assertEqual(new[('TXT', 'ABOUT_ADOPTIONCENTER')], b'703\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_ADOPTIONCENTER')].startswith(b'This is the Adoption Center.'))

    def test_surface_map(self):
        old, new = self.room[4].resources()[('SRF', 'ADOPTIONCENTER')], self.room[5].resources()[('SRF', 'ADOPTIONCENTER')]
        self.assertEqual(len(old), 13324)
        self.assertEqual(struct.unpack_from('<3i', old, 0), (8, 96, 128))
        self.assertEqual(old[:12], new[:12])
        cells = {(index // 128, index % 128) for index in range(96 * 128) if old[12 + index] != new[12 + index]}
        self.assertEqual(cells, {(row, column) for row, columns in SURFACE_CELLS.items() for column in columns})
        self.assertEqual({(old[12 + 128 * row + column], new[12 + 128 * row + column]) for row, column in cells}, {(2, 13)})
        tables = {version: struct.unpack_from('<256i', data, 12 + 96 * 128) for version, data in [(4, old), (5, new)]}
        self.assertEqual(tables[4][128:], tables[5][128:])
        self.assertEqual([column for column in range(128) if tables[4][column] != tables[5][column]], list(range(85, 104)))
        for version in (4, 5):
            self.assertEqual(list(tables[version][85:104]), SURFACE_HORIZONS[version], version)
        self.assertEqual(sum(a != b for a, b in zip(old, new)), 196)

    def test_board_reads_the_controller(self):
        # Right after Area::RunUpdate, Petz 5's RunUpdate loads the day and night controller (Area +690) and the board
        # (+c74) and reads the controller's phase (+14) without testing it; a room without +694 has no controller.
        expected = bytes.fromhex('ff15085500108b86900600008bbe740c00008a4014')
        self.assertEqual(self.room[5].image[0x2dfc:0x2dfc + len(expected)], expected)
        self.assertEqual(self.room[5].imports[0x10005508], '?RunUpdate@Area@@UAEXXZ')

    def test_prop_art(self):
        # Petz 5's small Lost and Found board stands right of the building, above the cells its surface map changes.
        new = self.room[5].resources()
        self.assertEqual(spr_groups(new[('SPR', 'SMALLPOST')]), [
            ('PostA', 1, (714, 235, 753, 273)), ('PostB', 1, (770, 234, 809, 273)), ('PostC', 1, (738, 273, 778, 312)),
            ('PostD', 1, (783, 276, 823, 314))])
        self.assertEqual([name for name, _, _ in spr_groups(new[('SPR', 'LARGEPOST')])],
                         ['CorkboardDay', 'CorkboardNight', 'PostAA', 'PostBA', 'PostCA', 'PostDA'])


if __name__ == '__main__':
    unittest.main()
