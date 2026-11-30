"""The South Seas Island of the earlier game against Petz 5's South Seas, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the room shares with the Family Room (Area, AlpoSprite, the shell globals, the filmstrip and the
pet's goal manager) are proven by tests/petz/test_native_restored_family_room_source.py, the host a sprite is in by
tests/petz/test_native_restored_beach_source.py, the host's pet field and goal numbers by
tests/petz/test_native_restored_gypsy_circus_source.py.
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, flh_groups, installation,
                                             missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: '54afd5d55f46a53089086b757f1895213ed1d8df635e4897e3728edfff45ec58',
           5: '975c169e1bfa9bcb55297514dc0cfb97ee75dbd0c6b15573f19d950b4daea6d1'}
AREA_TABLES = {4: (0x5994, 79), 5: (0x4994, 80)}

# Area_SouthSeas on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields +90c..+93f (the
# host's smart pointer and flag, the RunUpdate countdown, the ship and the themed toy's smart pointer) move by 0x360,
# the vbase +940 is +ca0. The size pushed is the room's; PlaySoundIndexMaybe is the Area slot +12c or +130.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x940: 0xca0},
             ranges=((0x90c, 0x93f, 0x360),), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+940', '@@+ca0'), ('sub ecx, 0x2bc', 'sub ecx, 0x1b8'),
                   ('push 0x94c', 'push 0xcac')),
             film=True)
# The destructor works from the XSound sub-object (+684 or +ae8): the room's own fields are +288..+2bb or
# +184..+1b7 from it, the vbtable pointer -0x680 or -0xae4.
XSOUND_VIEW = Rules(fields={0x680: 0xae4}, ranges=((0x288, 0x2bb, -0x104),))
# The host, as in the Gypsy Circus: the Area slots CreateHostCharacter, MakeHostCharacter and KillHostCharacter, the
# pet's goal manager and the pet field SetHostCharacterInfo stores.
HOST = Rules(fields={0x3d54: 0x3d50, 0x4b74: 0x4b64}, slots={0x130: 0x134, 0x134: 0x138, 0x138: 0x13c})
# The Area slots GetHorizonAt (+6c or +bc) and MakeHoleHere (+84 or +100), and the ship's size.
HORIZON = Rules(slots={0x6c: 0xbc})
HOLE = Rules(slots={0x84: 0x100})
SIZES = Rules(text=(('push 0x3c7c', 'push 0x3c74'),))
# AlpoSprite, as in the Family Room: slots from 0x198 move by -4, the LoadInfo, depth, deletion and filmstrip fields
# (and the Host-relative view of the filmstrip) by -4 or -8.
ALPO = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                     0x7fc: 0x7f4},
             shift=(0x198, -4), film=True)
# The ship (Sprite_Ship: vbase +3c70 or +3c68, 0x3c7c or 0x3c74 bytes): its own fields, and the Host-relative view of
# them, move with AlpoSprite's end by -8.
SHIP = ALPO + Rules(ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)),
                    text=(('@@+3c70', '@@+3c68'), ('sub ecx, 0x3c70', 'sub ecx, 0x3c68')) + SIZES.text)
# The host a sprite is in (+3b68 or +3b64, and its Host-relative view), as in the Beach.
INHOST = Rules(fields={0x3b68: 0x3b64, 0x738: 0x734})
# The shell globals (the tick and a cursor value) and the filmstrip object (its frame stack and current frame).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
FILM_OBJECT = Rules(fields={0x14: 0x114, 0x1a: 0x112})
NONE = Rules()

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
    ('Sprite_Ship::Sprite_Ship', 0x1120, 0xda, 0x1110, 0xda, SHIP + SHELL, None),
    ('Sprite_Ship::GetClassID', 0x1200, 0x5, 0x11f0, 0x5, SHIP + SHELL, None),
    ('Sprite_Ship::virtual true', 0x1210, 0x3, 0x1200, 0x3, SHIP + SHELL, None),
    ('Sprite_Ship::deleting destructor', 0x1220, 0x2b, 0x1210, 0x2b, SHIP + SHELL, None),
    ('Sprite_Ship::~Sprite_Ship', 0x1250, 0x6, 0x1240, 0x6, SHIP + SHELL, None),
    ('Sprite_Ship::module virtual', 0x1260, 0xdb, 0x1250, 0xdb, SHIP + SHELL, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1', 'K str:\\Art\\Sprites\\Area\\SouthSeas\\PirateShip.flm x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\SouthSeas\\PirateShip.spr x1'])),
    ('Filmstrip::deleting destructor', 0x1340, 0x20, 0x1330, 0x20, SHIP + SHELL, None),
    ('Sprite_Ship::RunUpdate', 0x1360, 0x137, 0x1350, 0x138, SHIP + SHELL + FILM_OBJECT, (
        [],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'])),
    ('Sprite_Ship::Start', 0x14a0, 0xb4, 0x1490, 0xb4, SHIP + SHELL + INHOST, None),
    ('Area_SouthSeas::Area_SouthSeas', 0x1560, 0xd9, 0x1550, 0xf4, AREA + SHELL, (
        ['K 1 x1'],
        ['F + 0x694 x1', 'F + 0x6a9 x1', 'F + 0x9bc x1', 'F + 0x9bd x1', 'K 1 x4'])),
    ('Area_SouthSeas::GetIsIndoor', 0x1640, 0x3, 0x1650, 0x3, AREA + SHELL, None),
    ('Area_SouthSeas::GetHasMice', 0x1650, 0x3, 0x1660, 0x3, AREA + SHELL, None),
    ('Area_SouthSeas::deleting destructor (XSound)', 0x1660, 0x35, 0x1670, 0x35, AREA + SHELL, None),
    ('Area_SouthSeas::~Area_SouthSeas', 0x16a0, 0x69, 0x16b0, 0x69, AREA + SHELL + XSOUND_VIEW, None),
    ('Area_SouthSeas::AmbientSounds', 0x1710, 0x1b1, 0x1720, 0x1b0, AREA + SHELL, (
        ['K 0x14 x1', 'K 0xe x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x14 x2'])),
    ('Area_SouthSeas::RunUpdate', 0x18d0, 0x48, 0x18d0, 0xe5, AREA + SHELL + HOST, (
        ['F + 0x368 x1', 'K 0xe x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call vslot 0x130', 'C call vslot 0x2dc', 'F + 0x368 x2', 'F + 0xc88 x2', 'F + 0xc8c x1', 'F + 1 x1', 'K 0x14 x1', 'K 0x64 x2', 'K 0x80000001 x1', 'K 0xf0 x1', 'K 0xfffffffe x1', 'K 2 x2'])),
    ('Area_SouthSeas::SetAdjRegion', 0x1920, 0x256, 0x19c0, 0xa1, AREA + SHELL, (
        ['C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'F + 0x668 x13', 'K 0x108 x1', 'K 0x113 x5', 'K 0x115 x1', 'K 0x12e x2', 'K 0x138 x2', 'K 0x14e x1', 'K 0x1a0 x3', 'K 0x1b3 x1', 'K 0x1d0 x4', 'K 0x21c x1', 'K 0x22b x2', 'K 0x25d x1', 'K 0x269 x1', 'K 0x273 x2', 'K 0x274 x1', 'K 0x29b x1', 'K 0x2aa x2', 'K 0x2bf x1', 'K 0x2c7 x4', 'K 0x2d4 x2', 'K 0x32 x3', 'K 0x343 x3', 'K 0x3ff x4', 'K 0x83 x2', 'K 0xd0 x3', 'K 0xe6 x2'],
        ['F + 0x668 x3', 'K 0x122 x2', 'K 0x138 x1', 'K 0x300 x1', 'K 0x302 x1', 'K 0x400 x1', 'K 0xaa x1', 'K 0xd0 x2'])),
    ('Area_SouthSeas::GetWorldBoundary', 0x1b80, 0x1b, 0x1a70, 0x1b, AREA + SHELL, None),
    ('Area_SouthSeas::RealInitArea', 0x1ba0, 0x44, 0x1a90, 0x4a, AREA + SHELL, (
        [],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'])),
    ('Area_SouthSeas::RealExitArea', 0x1bf0, 0x15, 0x1ae0, 0x15, AREA + SHELL + HOST, None),
    ('Area_SouthSeas::InitTempAlpo', 0x1c10, 0x267, 0x1b00, 0x25e, AREA + SHELL + SIZES + HORIZON, (
        ['C call dword ptr [imp:rand]', 'K 0x64 x2', 'K 0xf x1', 'K 0xffffff06 x1', 'K 2 x7'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0x2ac x1', 'F - 0xfa x1', 'K 0x12 x1', 'K 0x64 x1', 'K 2 x6'])),
    ('Area_SouthSeas::MaybeMakeHole', 0x1e80, 0x36d, 0x1d60, 0x36d, AREA + SHELL + HOLE, None),
    ('Area_SouthSeas::KillTempAlpo', 0x21f0, 0xc1, 0x20d0, 0xc1, AREA + SHELL + INHOST, None),
    ('Area_SouthSeas::RealGoToArea', 0x22c0, 0x6, 0x21a0, 0x6, AREA + SHELL, None),
    ('Area_SouthSeas::RealFillOnce', 0x22d0, 0xa5, 0x21b0, 0x3, AREA + SHELL, (
        ['C call vslot 0x20', 'C call vslot 0x20', 'C call vslot 0x20', 'C call vslot 0x20', 'K 0x118 x1', 'K 0x12c x1', 'K 0x1b8 x1', 'K 0x1f4 x1', 'K 0x2bc x1', 'K 0x3d4 x1', 'K 0xc8 x2', 'K str:Coconut x1', 'K str:Parrot Plush x1', 'K str:Pirate Flag x1', 'K str:Red Butterfly x1'],
        [])),
    ('Area_SouthSeas::MakeHostCharacter', 0x2380, 0x368, 0x21c0, 0x365, AREA + SHELL + HOST, (
        ['K 0x2b x1'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ]', 'K 0x2a x1'])),
    ('helper MakeHostCharacter', 0x26f0, 0x90, 0x2530, 0x90, NONE, None),
    ('Area_SouthSeas::SetHostCharacterInfo', 0x2780, 0x8d, 0x25c0, 0x8d, AREA + SHELL + HOST, None),
    ('Area_SouthSeas::KillHostCharacter', 0x2810, 0x86, 0x2650, 0x8c, AREA + SHELL + HOST, (
        ['F + 0x24 x1'],
        ['C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'F + 0x24 x2'])),
    ('GetLoadInfo', 0x28a0, 0x2c, 0x26e0, 0x2c, NONE, None),
    ('GetSprite', 0x28d0, 0xa7, 0x2710, 0xa7, AREA + SHELL, None),
    ('XDownload::deleting destructor', 0x2990, 0x20, 0x27d0, 0x20, NONE, None),
    ('GetFilmstrip', 0x29b0, 0x21, 0x27f0, 0x21, SHIP + SHELL, None),
    ('operator new', 0x29e0, 0xf, 0x2820, 0xf, NONE, None),
    ('crt 1', 0x29f0, 0xd, 0x2830, 0xd, NONE, None),
    ('GetDLLVersion', 0x2a00, 0x6, 0x2840, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('helper MaybeMakeHole 1', 0x2a10, 0x30, 0x2850, 0x30, NONE, None),
    ('helper MaybeMakeHole 2', 0x2a40, 0x2c, 0x2880, 0x2c, NONE, None),
    ('helper MaybeMakeHole 3', 0x2a70, 0xae, 0x28b0, 0xae, NONE, None),
    ('helper MaybeMakeHole 4', 0x2b20, 0x2c, 0x2960, 0x2c, NONE, None),
    ('unwind destructor 1', 0x2b50, 0x1b, 0x2990, 0x1b, NONE, None),
    ('helper MaybeMakeHole 5', 0x2b70, 0x2c, 0x29b0, 0x2c, NONE, None),
    ('unwind destructor 2', 0x2ba0, 0x1b, 0x29e0, 0x1b, NONE, None),
    ('helper MaybeMakeHole 6', 0x2bc0, 0xae, 0x2a00, 0xae, NONE, None),
    ('unwind destructor 3', 0x2c70, 0x3d, 0x2ab0, 0x3d, NONE, None),
    ('XTSmartPtr<AlpoSprite>::slot c', 0x2cb0, 0x1, 0x2af0, 0x1, NONE, None),
    ('XTSmartPtr<AlpoSprite>::Detach', 0x2cc0, 0x2f, 0x2b00, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::operator=', 0x2cf0, 0x4b, 0x2b30, 0x4b, NONE, None),
    ('helper MaybeMakeHole 7', 0x2d40, 0x16, 0x2b80, 0x16, NONE, None),
    ('XTSmartPtr<AlpoSprite> copy constructor', 0x2d60, 0x6d, 0x2ba0, 0x6d, NONE, None),
    ('XTSmartPtr<AlpoSprite>::XTSmartPtr', 0x2dd0, 0x6a, 0x2c10, 0x6a, NONE, None),
    ('XTSmartPtr<AlpoSprite>::~XTSmartPtr', 0x2e40, 0x2a, 0x2c80, 0x2a, NONE, None),
    ('XTSmartPtr<Ledge>::slot c', 0x2e70, 0x1, 0x2cb0, 0x1, NONE, None),
    ('XTSmartPtr<Ledge>::Detach', 0x2e80, 0x2f, 0x2cc0, 0x2f, NONE, None),
    ('XTSmartPtr<ToySprite>::slot c', 0x2eb0, 0x1, 0x2cf0, 0x1, NONE, None),
    ('XTSmartPtr<ToySprite>::Detach', 0x2ec0, 0x2f, 0x2d00, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::deleting destructor', 0x2ef0, 0x1f, 0x2d30, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::deleting destructor', 0x2f10, 0x1f, 0x2d50, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::~XTSmartPtr', 0x2f30, 0x2a, 0x2d70, 0x2a, NONE, None),
    ('XTSmartPtr<ToySprite>::deleting destructor', 0x2f60, 0x1f, 0x2da0, 0x1f, NONE, None),
    ('XTSmartPtr<ToySprite>::~XTSmartPtr', 0x2f80, 0x2a, 0x2dc0, 0x2a, NONE, None),
    ('helper InitTempAlpo', 0x2fd0, 0x2d, 0x2df0, 0x2d, NONE, None),
    ('helper MaybeMakeHole 8', 0x3000, 0x1f, 0x2e20, 0x1f, NONE, None),
    ('helper MaybeMakeHole 9', 0x3020, 0xa1, 0x2e40, 0xa1, NONE, None),
    ('helper MaybeMakeHole 10', 0x30d0, 0x1f, 0x2ef0, 0x1f, NONE, None),
    ('helper MaybeMakeHole 11', 0x30f0, 0x1f, 0x2f10, 0x1f, NONE, None),
    ('helper MaybeMakeHole 12', 0x3110, 0x1d, 0x2f30, 0x1d, NONE, None),
    ('helper MaybeMakeHole 13', 0x3130, 0x1f0, 0x2f50, 0x1f0, NONE, None),
    ('helper MaybeMakeHole 13.1', 0x3320, 0x4d, 0x3140, 0x4d, NONE, None),
    ('helper MaybeMakeHole 13.2', 0x3370, 0x3e, 0x3190, 0x3e, NONE, None),
    ('helper MaybeMakeHole 13.3', 0x33b0, 0x10c, 0x31d0, 0x10c, NONE, None),
    ('helper MaybeMakeHole 13.4', 0x34c0, 0x28, 0x32e0, 0x28, NONE, None),
    ('unwind destructor 4', 0x34f0, 0x1b, 0x3310, 0x1b, NONE, None),
    ('Area_SouthSeas::adjustor BannerAble', 0x3510, 0xb, 0x3350, 0xb, AREA + SHELL, None),
    ('Area_SouthSeas::adjustor XSmartObject', 0x3520, 0xb, 0x3360, 0xb, AREA + SHELL, None),
    ('Filmstrip::adjustor XAbstractDraw', 0x3530, 0x8, 0x3370, 0x8, SHIP + SHELL, None),
    ('Sprite_Ship::adjustor Host', 0x3540, 0xb, 0x3330, 0xb, SHIP + SHELL, None),
    ('Sprite_Ship::adjustor XSmartObject', 0x3550, 0xb, 0x3340, 0xb, SHIP + SHELL, None),
    ('type_info copy', 0x3570, 0xb, 0x3380, 0xb, NONE, None),
    ('crt type_info', 0x357b, 0x39, 0x338b, 0x39, NONE, None),
    ('crt 2', 0x35b4, 0xab, 0x33c4, 0xab, NONE, None),
    ('crt DllMain entry', 0x365f, 0x9d, 0x346f, 0x9d, NONE, None),
    ('crt 3', 0x370e, 0x44, 0x351e, 0x44, NONE, None),
    ('crt 4', 0x3752, 0x20, 0x3562, 0x20, NONE, None),
]
# Only in the earlier module: the stack-trace initializer and SetAdjRegion's rectangle helper. Petz 5's module has no
# routine of its own.
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('CRect::CRect', 0x2fb0, 0x20)]
LATER_ONLY = []
# Area table: the earlier slot of each own body and its Petz 5 slot, as in the Gypsy Circus. RealGoToArea (+100 or
# +78) is the room's own jump to Area::RealGoToArea in both, so it reads as that import.
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0x9c: 0xe8, 0xa4: 0xf0, 0xbc: 0xf8, 0xc4: 0x30,
            0x104: 0x7c, 0x110: 0x8c, 0x114: 0x90, 0x134: 0x138, 0x138: 0x13c}
# The other tables of the classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots, AlpoSprite table).
TABLES = [('Sprite_Ship', 0x5640, 186, 0x4640, 185, True), ('Sprite_Ship Host', 0x560c, 12, 0x460c, 12, False),
          ('Sprite_Ship +364c', 0x55fc, 3, 0x45fc, 3, False), ('Sprite_Ship XSmartObject', 0x55ec, 3, 0x45ec, 3, False),
          ('Filmstrip', 0x595c, 2, 0x495c, 2, False), ('Filmstrip XAbstractDraw', 0x593c, 7, 0x4938, 8, False),
          ('Area_SouthSeas XSmartObject', 0x5968, 3, 0x4968, 3, False),
          ('Area_SouthSeas BannerAble', 0x5978, 3, 0x4978, 3, False),
          ('Area_SouthSeas XSound', 0x5988, 2, 0x4988, 2, False), ('XTSmartPtr<ToySprite>', 0x5ad4, 4, 0x4ad8, 4, False),
          ('XTSmartPtr<AlpoSprite>', 0x5ae8, 4, 0x4aec, 4, False), ('XTSmartPtr<Ledge>', 0x5b04, 4, 0x4b08, 4, False),
          ('XDownload', 0x5b18, 2, 0x4b1c, 2, False)]
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x5968, 0x4968): (0x940, 0xca0), (0x5978, 0x4978): (0x7b4, 0xc18), (0x5988, 0x4988): (0x684, 0xae8),
            (0x55ec, 0x45ec): (0x3c70, 0x3c68)}


@unittest.skipIf(SKIP, SKIP)
class RestoredSouthSeasIslandSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {4: Module(installation(4) / 'Resource/Area/South Seas Island.env', cls.exe[4]),
                    5: Module(installation(5) / 'Resource/Area/South Seas.env', cls.exe[5])}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        # GetSprite allocates 0x94c or 0xcac bytes for the room's constructor; the vbtables are (-4, the vbase less 4).
        for version, start, size, vbtable, vbase in [(4, 0x28d0, 0x94c, 0x5af8, 0x93c), (5, 0x2710, 0xcac, 0x4afc, 0xc9c)]:
            image = self.room[version].image
            self.assertIn(b'\x68' + struct.pack('<I', size), image[start:start + 0x30])
            self.assertEqual(struct.unpack_from('<ii', image, vbtable), (-4, vbase))

    def test_module_classes(self):
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        self.assertEqual(self.room[5].type_names() - self.room[4].type_names(), {b'.?AVPetz5Filmstrip@@'})
        self.assertEqual(self.room[4].type_names() - self.room[5].type_names(), {b'.?AVFilmstrip@@'})

    def test_area_slots(self):
        earlier, later = self.room[4], self.room[5]
        (t4, n4), (t5, n5) = AREA_TABLES[4], AREA_TABLES[5]
        old = [earlier.slot(t4, 4 * k) for k in range(n4)]
        new = [later.slot(t5, 4 * k) for k in range(n5)]
        self.assertEqual({4 * k for k, s in enumerate(old) if s[0] == 'own'}, set(AREA_OWN))
        self.assertEqual({4 * k for k, s in enumerate(new) if s[0] == 'own'}, set(AREA_OWN.values()))
        for slot, later_slot in AREA_OWN.items():
            self.assertEqual(self.names[4][old[slot // 4][1]], self.names[5][new[later_slot // 4][1]])
        # The inherited slots import the same exe methods, except Petz 5's CheckForMiniGameStart.
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new)))
        # RealGoToArea's slot holds the room's own jump (+100: 22c0, Petz 5 +78: 21a0); MakeHoleHere is +84 or +100.
        for version, table, slot, body in [(4, 0x5994, 0x100, 0x22c0), (5, 0x4994, 0x78, 0x21a0)]:
            room = self.room[version]
            self.assertEqual(room.dword(table + slot) - room.base, body)
            self.assertEqual(room.slot(table, slot), ('imp', '?RealGoToArea@Area@@UAEXXZ'))
        name = '?MakeHoleHere@DownloadArea@@UBEPAVSprite_Hole@@ABU?$XTPoint@H@@@Z'
        self.assertEqual((old[0x84 // 4], new[0x100 // 4]), (('imp', name), ('imp', name)))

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
                        self.assertEqual(old[1].replace('@Filmstrip@@', '@Petz5Filmstrip@@'), new[1], hex(slot))
                    else:
                        self.assertEqual(self.names[4][old[1]], self.names[5][new[1]], hex(slot))
        # Petz5Filmstrip's drawing table has one more slot, GetDepth.
        self.assertEqual(self.room[5].slot(0x4938, 0x1c), ('imp', '?GetDepth@Petz5Filmstrip@@UBEHXZ'))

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
        listing = Routine(self.room[4], 0x1000, 0x6, self.names[4]).listing()
        self.assertEqual(listing, ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertNotIn('InitStackTraceLibrary', self.room[5].imports.values())
        # CRect::CRect stores its four arguments as a rectangle; only the earlier SetAdjRegion calls it.
        self.assertEqual(Routine(self.room[4], 0x2fb0, 0x20, self.names[4]).listing()[-1], 'ret 0x10')

    def test_ship_start(self):
        # The ship's Start is slot +2e0 of the earlier Sprite_Ship and +2dc of Petz 5's. No code of the earlier module
        # calls a slot +2e0; Petz 5's RunUpdate calls the ship's +2dc at 1938.
        for version, table, slot, body in [(4, 0x5640, 0x2e0, 'Sprite_Ship::Start'), (5, 0x4640, 0x2dc, 'Sprite_Ship::Start')]:
            kind, rva = self.room[version].slot(table, slot)
            self.assertEqual((kind, self.names[version][rva]), ('own', body))
        earlier = self.room[4]
        self.assertNotIn(struct.pack('<I', 0x2e0), earlier.image[earlier.text[0]:earlier.text[1]])
        self.assertEqual(self.room[5].image[0x1938:0x193e], bytes.fromhex('ff92dc020000'))

    def test_name_tables(self):
        # The themed toy one of which InitTempAlpo loads on each entry: 16 in the earlier room, 18 in Petz 5's, which
        # adds the Pirate Flag and the Parrot Plush (the earlier room puts both in its first fill). The buried toys,
        # the host's gifts and the ship's groups are the same.
        themed = ['Purple Feather', 'Red Feather', 'Blue Feather', 'DoubloonA', 'DoubloonB', 'DoubloonC', 'Coconut',
                  'Pirate Skull', 'Treasure Chest', 'Mosquito', 'Beetle', 'Blue Butterfly', 'Red Butterfly',
                  'Green Message Bottle', 'Clear Message Bottle', 'Brown Message Bottle']
        toy = lambda name: f'\\Resource\\Toyz\\{name}.toy'
        later = themed[:7] + ['Pirate Flag'] + themed[7:8] + ['Parrot Plush'] + themed[8:]
        buried = [toy(name) for name in ('DoubloonA', 'DoubloonB', 'DoubloonC', 'Coconut')] + ['\\Resource\\Toyz\\Pirate Skull']
        gifts = [toy(name) for name in ('Ruby', 'Diamond', 'Emerald', 'Sapphire', 'DoubloonA', 'DoubloonB', 'DoubloonC')]
        tables = [(4, 0x7150, [toy(name) for name in themed]), (5, 0x6150, [toy(name) for name in later]),
                  (4, 0x7190, buried), (5, 0x6198, buried), (4, 0x71a4, gifts), (5, 0x61ac, gifts),
                  (4, 0x7144, ['OnscreenA', 'WaitA', 'OffscreenA']), (5, 0x6144, ['OnscreenA', 'WaitA', 'OffscreenA'])]
        for version, table, names in tables:
            room = self.room[version]
            self.assertEqual([room.cstring(room.dword(table + 4 * k) - room.base) for k in range(len(names))], names,
                             (version, hex(table)))

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 14)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('SRF', 'SOUTHSEAS'), ('TXT', 'SOUNDS_AREA_SOUTHSEAS'), ('BMP', 'ICON_SOUTHSEAS'),
                    ('LNZ', 'BD-SOUTHHOST'), ('LNZ', 'TA-SOUTHHOST'), (6, 1), *waves]:
            self.assertEqual(old[key], new[key], key)
        # The LoadInfo differs only in the room's name: Area_SouthSeas, id 5012, flags 0x41.
        for data, title in [(old[(10, 1003)], b'South Seas Island'), (new[(10, 1003)], b'South Seas')]:
            self.assertEqual(data[4:19], b'Area_SouthSeas\0')
            self.assertEqual(data[0x24:0x24 + len(title) + 1], title + b'\0')
            self.assertEqual(struct.unpack_from('<II', data, 0x44), (5012, 0x41))
        self.assertEqual(old[(10, 1003)][:0x24], new[(10, 1003)][:0x24])
        self.assertEqual(old[(10, 1003)][0x44:], new[(10, 1003)][0x44:])
        self.assertEqual(old[(6, 63)].decode('utf-16-le').count('South Seas Island'), 2)
        self.assertEqual(new[(6, 63)].decode('utf-16-le').count('South Seas Island'), 0)
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day, night and rain picture.
        for version, name, depth in [(4, 'SOUTHSEAS', 8), (5, 'SOUTHSEAS', 24), (5, 'SOUTHSEASN', 24),
                                     (5, 'SOUTHSEASR', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertNotIn(('BMP', 'SOUTHSEASN'), old)
        self.assertNotIn(('BMP', 'SOUTHSEASR'), old)
        # Banner events: the same rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        for name, numbers, start in [('BEVENT_SOUTHSEAS', [b'167', b'168'], b'Enjoy this South Seas Island paradise!'),
                                     ('BEVENT_CAT_TA_SOUTHHOST', [b'165'], b'Peg wants to search for Buried Treasure!'),
                                     ('BEVENT_DOG_BD_SOUTHHOST', [b'166'], b'The Admiral has come to visit')]:
            earlier, later = rows(old[('TXT', name)]), rows(new[('TXT', name)])
            self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later], name)
            self.assertEqual([row[0] for row in later], numbers, name)
            self.assertTrue(earlier[0][0].startswith(start), name)
        self.assertEqual(new[('TXT', 'ABOUT_SOUTHSEAS')], b'752\r\n753\r\n754\r\n755\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_SOUTHSEAS')].startswith(b'Avast, ye scurvy Dogz!'))

    def test_own_answers(self):
        # Both rooms answer outdoors (false) and mice (true) themselves; GetWorldBoundary raises Area's top by 1000.
        for version, indoor, mice, boundary in [(4, 0x1640, 0x1650, 0x1b80), (5, 0x1650, 0x1660, 0x1a70)]:
            image = self.room[version].image
            self.assertEqual((image[indoor:indoor + 3], image[mice:mice + 3]), (b'\x32\xc0\xc3', b'\xb0\x01\xc3'))
            self.assertIn(bytes.fromhex('0518fcffff'), image[boundary:boundary + 0x1b])

    def test_day_and_night_fields(self):
        # Petz 5's constructor sets the night (+694) and dusk (+6a9) pictures and the weather flags (+9bc cleared, +9bd
        # set) at 161a; no code of either module reads the day and night controller (+690).
        for version in (4, 5):
            room = self.room[version]
            code = room.image[room.text[0]:room.text[1]]
            self.assertNotIn(struct.pack('<I', 0x690), code, version)
            for field in (0x694, 0x6a9, 0x9bc, 0x9bd):
                self.assertEqual(code.count(struct.pack('<I', field)), 0 if version == 4 else 1, (version, hex(field)))
        self.assertEqual(self.room[5].image[0x161a:0x1635],
                         bytes.fromhex('c6869406000001c686a906000001889ebc090000c686bd09000001'))

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        groups = [('OnscreenA', 51, (0, 0, 0, 0)), ('WaitA', 10, (214, 20, 310, 145)), ('OffscreenA', 40, (215, 20, 311, 145))]
        self.assertEqual({name for kind, name in old if kind in ('FLH', 'FLM')}, {'PIRATESHIP'})
        self.assertEqual({name for kind, name in new if kind == 'SPR'}, {'PIRATESHIP'})
        self.assertEqual(flh_groups(old[('FLH', 'PIRATESHIP')]), groups)
        self.assertEqual(spr_groups(new[('SPR', 'PIRATESHIP')]), groups)


if __name__ == '__main__':
    unittest.main()
