"""The Kitchen of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the Kitchen shares with the Family Room (Area, AlpoSprite, the shell globals and the filmstrip)
are proven by tests/petz/test_native_restored_family_room_source.py.
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, evidence, flh_groups,
                                             installation, missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: '66d8c249253f4855f323841a1e0cf067c5e45f9152bb455d8c1622cd4476b301',
           5: '809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2'}
AREA_TABLES = {4: (0x4d44, 77), 5: (0x5d48, 78)}

# Area_Kitchen on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields +90c..+92b
# (five cabinets, the sink and the two windows) move by 0x360; Petz 5 inserts the two tap handles at +c8c and +c90,
# so +92c..+94b (the refrigerator hum) and the vbase +94c move by 0x368. The Area table slot of PlaySoundIndexMaybe
# is +12c or +130 (test_area_slots); the sizes pushed are those of the Lair, the cabinet, the sink and the room.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x3c68: 0x3c60, 0x3cd0: 0x3cc8, 0x94c: 0xcb4},
             ranges=((0x90c, 0x92b, 0x360), (0x92c, 0x94b, 0x368)), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('push 0x3c74', 'push 0x3c6c'), ('@@+3c68', '@@+3c60'), ('@@+3cd0', '@@+3cc8'), ('@@+684', '@@+ae8'),
                   ('@@+7b4', '@@+c18'), ('@@+94c', '@@+cb4'), ('sub ecx, 0x2c8', 'sub ecx, 0x1cc'),
                   ('push 0x3cdc', 'push 0x3cd4'), ('push 0x3cc4', 'push 0x3c9c'), ('push 0x958', 'push 0xcc0')),
             film=True)
# AlpoSprite, as in the Family Room: slots from 0x198 move by -4, the LoadInfo, depth, deletion and filmstrip fields
# (and the Host-relative view of the filmstrip) by -4 or -8.
ALPO = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                     0x7fc: 0x7f4},
             shift=(0x198, -4), film=True)
# The EXE classes with a local table (Sprite_Lair, Sprite_Cabn): their own fields move with AlpoSprite's end by -8.
EXE_SPRITE = ALPO + Rules(ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)),
                          text=(('@@+3c68', '@@+3c60'), ('sub ecx, 0x3c68', 'sub ecx, 0x3c60'), ('@@+3cd0', '@@+3cc8'),
                                ('sub ecx, 0x3cd0', 'sub ecx, 0x3cc8')))
# Sprite_WinK: the open and singing flags +3c68 and +3c69 move by -8 (Petz 5 adds +3c62..+3c6f); the vbase +3c70 stays.
WINK = ALPO + Rules(ranges=((0x3c68, 0x3c6f, -8), (0x838, 0x83f, -8)))
# Sprite_Sink: +3c88..+3cb7 and the vbase +3cb8 move by -0x28. The earlier +3c68..+3c87 (the two knob rectangles)
# have no Petz 5 counterpart and stay as they are.
SINK = ALPO + Rules(fields={0x3cb8: 0x3c90, 0x888: 0x860}, ranges=((0x3c88, 0x3cb7, -0x28), (0x858, 0x887, -0x28)),
                    text=(('@@+3cb8', '@@+3c90'), ('sub ecx, 0x3cb8', 'sub ecx, 0x3c90'), ('push 0x3cc4', 'push 0x3c9c'),
                          ('add esi, 0x3c89', 'add esi, 0x3c61')))
# The shell globals (the tick and a cursor value) and the filmstrip object (its frame stack and current frame).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
FILM_OBJECT = Rules(fields={0x14: 0x114, 0x1a: 0x112})
NONE = Rules()

# The cabinets' Host state (+353c, read by the hum) is Host +10c, set by Host::InitHost, with the Host at +3430.
LAYOUT_EVIDENCE = [
    ('?InitHost@Host@@QAEXW4EOpen@@_NH@Z', '89930c010000', '?InitHost@Host@@QAEXW4EOpen@@_NH@Z', '89930c010000'),
]

# (pairing name, earlier rva, length, Petz 5 rva, length, layout rules, None for an identical body or the sorted
# skeleton entries the earlier body has and Petz 5's has not, then the reverse).
ROUTINES = [
    ('Area_Kitchen::RunUpdate', 0x2540, 0x1d9, 0x2490, 0x1cb, AREA + SHELL, (
        ['K 0x23 x1', 'K 0x8c x1', 'K 0x9d8 x1', 'K 0xe x1', 'K 0xfffff786 x1', 'K 1 x3'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call esi', 'C call esi', 'C call esi', 'F + 1 x1', 'K 0x14 x1', 'K 0x32 x1', 'K 0xc8 x1', 'K 0xe10 x1', 'K 0xfffff3e4 x1', 'K 1 x4'])),
    ('Area_Kitchen::RealFillOnce', 0x2b60, 0xb2, 0x2b00, 0x21c, AREA, (
        ['K 0x11d x1', 'K 0x172 x1', 'K 0x177 x1', 'K 0x17c x1', 'K 0x18b x1', 'K 0x1f4 x1', 'K 0x23f x1', 'K 0xe1 x1', 'K 1 x1', 'K 2 x2'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call fn:XTRect::Inset', 'C call vslot 0xbc', 'F + 0x2ac x1', 'F + 0xc x1', 'F + 4 x1', 'F + 8 x1', 'F - 0xfa x1', 'K -0x32 x2', 'K 0x2ac x1', 'K 1 x3', 'K 2 x10'])),
    ('Area_Kitchen::SetAdjRegion', 0x2c20, 0x18a, 0x2d20, 0xac, AREA, (
        ['C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'F + 0x668 x8', 'K 0x15d x1', 'K 0x161 x1', 'K 0x2a2 x1', 'K 0x2a7 x1', 'K 0x2d7 x1', 'K 0x2ed x1', 'K 0x35c x1', 'K 0x37d x1', 'K 0x39a x1', 'K 0x39d x2', 'K 0x40 x2', 'K 0x4b x1', 'K 0x4e x2', 'K 0x56 x3', 'K 0x64 x1', 'K 0x93 x1', 'K 0x94 x2', 'K 0x96 x1', 'K 0x9c x8', 'K 0xf1 x1', 'K 0xf2 x1', 'K 0xf4 x1'],
        ['F + 0x668 x3', 'K 0x2a4 x1', 'K 0x300 x1', 'K 0x301 x1', 'K 0x32e x1', 'K 0x3d8 x1', 'K 0x61 x1', 'K 0x9b x1', 'K 0x9c x1', 'K 0xad x1', 'K 0xbc x1', 'K 0xd0 x1', 'K 0xe0 x1'])),
    ('Area_Kitchen::GetHasCockroaches', 0x24e0, 0x3, 0x2430, 0x3, AREA, None),
    ('Area_Kitchen::RealInitArea', 0x2720, 0x3e7, 0x2660, 0x44b, AREA, (
        ['K 0x113 x1', 'K 0x1a9 x1', 'K 0x26c x1', 'K 0x2d8 x1', 'K 0x30 x3', 'K 0x37b x1', 'K 0x3a2 x1', 'K 0x58 x1', 'K 0x5d x1', 'K 0x96 x2', 'K 0xa5 x2', 'K 0xffffffff x6', 'K 1 x10', 'K eh:6 x1', 'K vt:.?AVLedge@@+0 x3'],
        ['C call dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call fn:helper RealInitArea 1', 'K 0x112 x1', 'K 0x1aa x1', 'K 0x281 x1', 'K 0x2f3 x1', 'K 0x30 x4', 'K 0x35a x1', 'K 0x39b x1', 'K 0x3a9 x1', 'K 0x400 x1', 'K 0x47 x1', 'K 0x4c x1', 'K 0x55 x1', 'K 0x59 x1', 'K 0xaf x2', 'K 0xb2 x2', 'K 0xffffffff x7', 'K 1 x13', 'K 6 x1', 'K eh:7 x1', 'K vt:.?AVLedge@@+0 x4'])),
    ('Area_Kitchen::InitTempAlpo', 0x2db0, 0x273, 0x2dd0, 0x385, AREA, (
        ['F + 0xaec x4', 'F + 0xc84 x4', 'F + 0xc88 x4', 'K -1 x5', 'K 0x3c7c x2', 'K 0x3e8 x3', 'K 0xffffffff x4', 'K 1 x6', 'K 5 x1', 'K eh:4 x1', 'K ptr:str:\\Art\\Sprites\\Area\\Kitchen\\Kitchen_CabinetA.flm x1', 'K str:Kitchen\\Kitchen_WindowA.flm x1', 'K str:Kitchen\\Kitchen_WindowB.flm x1'],
        ['C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?MoveAlpoToHere@Oberon@@QBEAAVAlpoSprite@@AAV2@H@Z]', 'C call dword ptr [imp:?MoveAlpoToHere@Oberon@@QBEAAVAlpoSprite@@AAV2@H@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call fn:Sprite_WinK::Sprite_WinK', 'C call fn:Sprite_WinK::Sprite_WinK', 'C call vslot 0x2d8', 'C call vslot 0x2d8', 'C call vslot 0x2e0', 'C call vslot 0x2e0', 'F + 0xaec x6', 'F + 0xc84 x3', 'F + 0xc88 x3', 'F + 0xc8c x5', 'F + 0xc90 x5', 'K -1 x7', 'K 0x3c7c x4', 'K 0x3e8 x5', 'K 0xffffffff x6', 'K 1 x10', 'K 4 x1', 'K 5 x2', 'K eh:6 x1', 'K ptr:str:\\Art\\Sprites\\Area\\Kitchen\\Kitchen_CabinetA.spr x1', 'K str:Kitchen\\Kitchen_HandleA.spr x1', 'K str:Kitchen\\Kitchen_HandleB.spr x1', 'K str:Kitchen\\Kitchen_WindowA.spr x1', 'K str:Kitchen\\Kitchen_WindowB.spr x1'])),
    ('Area_Kitchen::KillTempAlpo', 0x3060, 0x7a, 0x3190, 0x9a, AREA, (
        ['K 1 x4'],
        ['C call vslot 0', 'C call vslot 0', 'F + 0xc8c x2', 'F + 0xc90 x2', 'K 1 x6'])),
    ('Area_Kitchen::deleting destructor (XSound)', 0x24f0, 0x35, 0x2440, 0x35, AREA, None),
    ('Area_Kitchen::adjustor BannerAble', 0x33f0, 0xb, 0x3570, 0xb, AREA, None),
    ('Area_Kitchen::adjustor XSmartObject', 0x3400, 0xb, 0x3580, 0xb, AREA, None),
    ('Area_Kitchen::Area_Kitchen', 0x23d0, 0x105, 0x2310, 0x118, AREA, (
        ['K 1 x1'],
        ['F + 0x694 x1', 'F + 0xc8c x1', 'F + 0xc90 x1', 'K 1 x2'])),
    ('Sprite_WinK::deleting destructor', 0x1220, 0x2b, 0x1240, 0x2b, WINK, None),
    ('Sprite_WinK::Draw', 0x1750, 0x27, 0x19f0, 0x1d, WINK, (
        ['F + 0x3c60 x1'],
        [])),
    ('Sprite_WinK::GetClassID', 0x1200, 0x5, 0x1200, 0x5, WINK, None),
    ('Sprite_WinK::GetActive', 0x1210, 0x7, 0x1210, 0x7, WINK, None),
    ('Sprite_WinK::module virtual', 0x1320, 0x1e0, 0x1340, 0x293, WINK, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'F + 0xc x1', 'F + 4 x3', 'F + 8 x2', 'K 0x12c x1', 'K 0xffffffff x1', 'K 1 x2', 'K eh:1 x1', 'K vt:.?AVPetz5Filmstrip@@+0 x1', 'K vt:.?AVPetz5Filmstrip@@+8 x1'],
        ['C call dword ptr [imp:??0Petz5Filmstrip@@QAE@PBVXLibraryList@@@Z]', 'C call dword ptr [imp:??0Petz5Filmstrip@@QAE@PBVXLibraryList@@@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'F + 0x3c62 x2', 'F + 0x3c64 x1', 'F + 0x3c68 x1', 'F + 4 x4', 'F + 8 x3', 'K 0x150 x3', 'K 0xff x1', 'K 0xffffffff x3', 'K 1 x3', 'K 2 x1', 'K eh:3 x1', 'K str:\\Art\\Sprites\\Area\\Kitchen\\Kitchen_HandleA.spr x1', 'K str:\\Art\\Sprites\\Area\\Kitchen\\Kitchen_HandleB.spr x1', 'K vt:.?AVPetz5Filmstrip@@+0 x3', 'K vt:.?AVPetz5Filmstrip@@+8 x3'])),
    ('Sprite_WinK::RunClicks', 0x1520, 0x14c, 0x1600, 0x282, WINK + SHELL + FILM_OBJECT, (
        ['F + 0x2f8 x1', 'F + 0x2fc x1', 'F + 0xc x3', 'F + 4 x1', 'F + 8 x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?PushEventToAllPetz@@YAXW4EventName@@PAVAlpoSprite@@11@Z]', 'F + 0x832 x1', 'F + 0x834 x2', 'F + 0x838 x2', 'F + 0x83c x2', 'F + 0xc x7', 'F + 4 x10', 'F + 8 x5', 'K 0x2f8 x5', 'K 0xff x1', 'K str:ClosedA x4'])),
    ('Sprite_WinK::RunUpdate', 0x1670, 0xde, 0x1890, 0x15d, WINK + SHELL + FILM_OBJECT, (
        ['C call vslot 0x1f8', 'F + 0x830 x1', 'F + 0x831 x3', 'F - 0x3430 x7', 'K 0xe x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call vslot 0x2c', 'F + 0x112 x2', 'F + 0x7f4 x5', 'F + 0x830 x2', 'F + 0x831 x2', 'F + 0x832 x2', 'F - 0x3430 x6', 'K 0x14 x1', 'K 0xff x2', 'K str:ClosedA x2', 'K str:OpenA x2'])),
    ('Sprite_WinK::adjustor Host', 0x33d0, 0xb, 0x3530, 0xb, WINK, None),
    ('Sprite_WinK::adjustor XSmartObject', 0x33e0, 0xb, 0x3540, 0xb, WINK, None),
    ('Sprite_WinK::Sprite_WinK', 0x1120, 0xda, 0x1110, 0xec, WINK, (
        [],
        ['F + 0x3c64 x1', 'F + 0x3c68 x1', 'F + 0x3c6c x1'])),
    ('Sprite_WinK::~Sprite_WinK', 0x1250, 0xc2, 0x1270, 0xc2, WINK, None),
    ('Sprite_Sink::deleting destructor', 0x1910, 0x2b, 0x1b70, 0x2b, SINK, None),
    ('Sprite_Sink::Draw', 0x22e0, 0xeb, 0x22a0, 0x61, SINK + FILM_OBJECT, (
        ['C call dword ptr [imp:?DrawFilmstripImage@Petz5Filmstrip@@QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H_N@Z]', 'C call dword ptr [imp:?DrawFilmstripImage@Petz5Filmstrip@@QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H_N@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call vslot 0x1e4', 'C call vslot 0x1e4', 'F + 0x112 x1', 'F + 0x3c24 x5', 'F + 0x3c60 x1', 'F + 0x3c61 x1', 'F + 0x3c68 x2', 'F + 0x3c6c x1', 'F + 0x3c78 x1', 'K 0xfd x2', 'K 0xff x2', 'K str:KnobA x1', 'K str:KnobB x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'F + 0x112 x2', 'F + 0x3c24 x2'])),
    ('Sprite_Sink::GetClassID', 0x18f0, 0x5, 0x1b50, 0x5, SINK, None),
    ('Sprite_Sink::FixRects', 0x2160, 0x175, 0x2270, 0x27, SINK + FILM_OBJECT, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call vslot 0x28', 'F + 0x112 x1', 'F + 0x3c24 x3', 'F + 0x3c68 x3', 'F + 0x3c6c x3', 'F + 0x3c70 x3', 'F + 0x3c74 x3', 'F + 0x3c78 x2', 'F + 0x3c7c x3', 'F + 0x3c80 x3', 'F + 0x3c84 x3', 'F + 0xc x2', 'F + 4 x4', 'F + 8 x2', 'K str:KnobA x1', 'K str:KnobB x1'],
        [])),
    ('Sprite_Sink::GetActive', 0x1900, 0x7, 0x1b60, 0x7, SINK, None),
    ('Sprite_Sink::module virtual', 0x1a40, 0x211, 0x1ca0, 0x211, SINK, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'F + 0x3c68 x1', 'F + 0x3c6c x1', 'F + 0xc x1', 'F + 4 x3', 'F + 8 x2', 'K 0x12c x1', 'K 0x3c61 x1', 'K str:\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Sink.flm x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'C call vslot 0x2dc', 'C call vslot 0x2dc', 'F + 0x3c61 x1', 'F + 0x3c68 x2', 'F + 0x3c6c x2', 'F + 4 x2', 'F + 8 x1', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Sink.spr x1'])),
    ('Sprite_Sink::RunUpdate', 0x1ed0, 0x283, 0x1ed0, 0x39c, SINK + SHELL + FILM_OBJECT, (
        ['F + 0x830 x1', 'F + 0x831 x2', 'F + 0x858 x2', 'F - 0x3430 x8', 'K 0x46 x1', 'K 0x64 x2', 'K 0x80000001 x1', 'K 0x8c x1', 'K 0xfffffffe x1', 'K 2 x3'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call vslot 0x1e4', 'C call vslot 0x1e4', 'C call vslot 0x1e4', 'C call vslot 0x1e4', 'C call vslot 0x2a4', 'C call vslot 0x2a4', 'C call vslot 0x2a4', 'C call vslot 0x2a4', 'F + 0x830 x3', 'F + 0x831 x4', 'F + 0x838 x2', 'F + 0x83c x2', 'F + 0x858 x3', 'F - 0x3430 x16', 'K 0x64 x7', 'K 0x80000001 x3', 'K 0xc8 x1', 'K 0xfffffffe x3', 'K 2 x7'])),
    ('Sprite_Sink::adjustor Host', 0x3440, 0xb, 0x35c0, 0xb, SINK, None),
    ('Sprite_Sink::adjustor XSmartObject', 0x3450, 0xb, 0x35d0, 0xb, SINK, None),
    ('Sprite_Sink::Sprite_Sink', 0x1780, 0x170, 0x1a10, 0x140, SINK, (
        ['F + 0x3c68 x2', 'F + 0x3c6c x2', 'F + 0x3c70 x2', 'F + 0x3c74 x2', 'F + 0x3c78 x2', 'F + 0x3c7c x2', 'F + 0x3c80 x2', 'F + 0x3c84 x2', 'K 0x46 x1', 'K 0x8c x1'],
        ['F + 0x3c68 x1', 'F + 0x3c6c x1', 'F + 0x3c70 x1', 'F + 0x3c74 x1', 'F + 0x3c78 x1', 'F + 0x3c7c x1', 'F + 0x3c80 x1', 'F + 0x3c84 x1', 'K 0x64 x1', 'K 0xc8 x1'])),
    ('Sprite_Sink::~Sprite_Sink', 0x1940, 0xff, 0x1ba0, 0xff, SINK, None),
    ('Sprite_Lair::deleting destructor', 0x2b30, 0x2c, 0x2ad0, 0x2c, EXE_SPRITE, None),
    ('Sprite_Lair::adjustor Host', 0x3420, 0xb, 0x3550, 0xb, EXE_SPRITE, None),
    ('Sprite_Lair::adjustor XSmartObject', 0x3430, 0xb, 0x3560, 0xb, EXE_SPRITE, None),
    ('Sprite_Cabn::deleting destructor', 0x3030, 0x2c, 0x3160, 0x2c, EXE_SPRITE, None),
    ('Sprite_Cabn::adjustor Host', 0x3460, 0xb, 0x3590, 0xb, EXE_SPRITE, None),
    ('Sprite_Cabn::adjustor XSmartObject', 0x3470, 0xb, 0x35a0, 0xb, EXE_SPRITE, None),
    ('Ledge::deleting destructor', 0x2b10, 0x20, 0x2ab0, 0x20, NONE, None),
    ('XDownload::deleting destructor', 0x31d0, 0x20, 0x3320, 0x20, NONE, None),
    ('Filmstrip::deleting destructor', 0x1500, 0x20, 0x15e0, 0x20, EXE_SPRITE, None),
    ('Filmstrip::adjustor XAbstractDraw', 0x3410, 0x8, 0x35b0, 0x8, EXE_SPRITE, None),
    ('GetLoadInfo', 0x30e0, 0x2c, 0x3230, 0x2c, NONE, None),
    ('GetSprite', 0x3110, 0xa7, 0x3260, 0xa7, AREA, None),
    ('GetFilmstrip', 0x31f0, 0x21, 0x3340, 0x21, EXE_SPRITE, None),
    ('GetDLLVersion', 0x3240, 0x6, 0x3390, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('helper RealInitArea 1', 0x3270, 0xa1, 0x33d0, 0xa1, NONE, None),
    ('helper RealInitArea 2', 0x3320, 0x8e, 0x3480, 0x8e, NONE, None),
    ('helper RealInitArea 3', 0x33b0, 0x11, 0x3510, 0x11, NONE, None),
    ('crt 1', 0x3230, 0xd, 0x3380, 0xd, NONE, None),
    ('crt type_info', 0x348b, 0x33, 0x35eb, 0x33, NONE, None),
    ('crt 2', 0x34be, 0xab, 0x361e, 0xab, NONE, None),
    ('crt DllMain entry', 0x3569, 0x9d, 0x36c9, 0x9d, NONE, None),
    ('crt 3', 0x3618, 0x44, 0x3778, 0x44, NONE, None),
    ('crt 4', 0x365c, 0x20, 0x37bc, 0x20, NONE, None),
    ('static initializer 1', 0x1010, 0x17, 0x1000, 0x17, NONE, None),
    ('static initializer 2', 0x1030, 0x17, 0x1020, 0x17, NONE, None),
    ('static initializer 3', 0x1050, 0x17, 0x1040, 0x17, NONE, None),
    ('static initializer 4', 0x1070, 0x13, 0x1060, 0x13, NONE, None),
    ('static initializer 5', 0x1090, 0x13, 0x1080, 0x13, NONE, None),
    ('static initializer 6', 0x10b0, 0x13, 0x10a0, 0x13, NONE, None),
    ('static initializer 7', 0x10d0, 0x13, 0x10c0, 0x13, NONE, None),
    ('vector constructor iterator', 0x10f0, 0x2a, 0x10e0, 0x2a, NONE, None),
    # Referenced by no code of their module.
    ('operator new', 0x3220, 0xf, 0x3370, 0xf, NONE, None),
    ('type_info copy', 0x3480, 0xb, 0x35e0, 0xb, NONE, None),
]
# Only in the earlier module: the stack-trace initializer, SetAdjRegion's rectangle helper and the sink's own clicks
# on its two knobs (Petz 5's sink inherits AlpoSprite::RunClicks; its taps are the two handles).
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('CRect::CRect', 0x3250, 0x20),
                ('Sprite_Sink::RunClicks', 0x1c60, 0x26e)]
# Only in Petz 5's module: the window class's two new virtuals (+2dc sets the open flag +3c60, +2e0 the handle flag
# +3c6c) and RealFillOnce's rectangle helper.
LATER_ONLY = [('Sprite_WinK::new virtual 2dc', 0x1220, 0xd), ('Sprite_WinK::new virtual 2e0', 0x1230, 0xd),
              ('XTRect::Inset', 0x33a0, 0x2d)]
# Area table: the earlier slot of each own body and its Petz 5 slot (named in test_area_slots).
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x4c: 0xf4, 0x98: 0xe4, 0xc4: 0x30, 0x110: 0x8c, 0x114: 0x90}
# The other tables of the classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots, AlpoSprite table).
TABLES = [('Sprite_WinK', 0x46b0, 184, 0x56b0, 185, True), ('Sprite_Sink', 0x4a24, 184, 0x5a2c, 183, True),
          ('Sprite_Lair', 0x4ea4, 185, 0x5eac, 184, True), ('Sprite_Cabn', 0x51bc, 185, 0x61c0, 184, True),
          ('Sprite_WinK Host', 0x467c, 12, 0x567c, 12, False), ('Sprite_Sink Host', 0x49f0, 12, 0x59f8, 12, False),
          ('Sprite_WinK +364c', 0x466c, 3, 0x566c, 3, False), ('Sprite_Sink +364c', 0x49e0, 3, 0x59e8, 3, False),
          ('Sprite_Lair +364c', 0x4e94, 3, 0x5e9c, 3, False), ('Sprite_Cabn +364c', 0x51ac, 3, 0x61b0, 3, False),
          ('Sprite_WinK XSmartObject', 0x465c, 3, 0x565c, 3, False),
          ('Sprite_Sink XSmartObject', 0x49d0, 3, 0x59d8, 3, False),
          ('Sprite_Lair XSmartObject', 0x4e84, 3, 0x5e8c, 3, False),
          ('Sprite_Cabn XSmartObject', 0x519c, 3, 0x61a0, 3, False),
          ('Area_Kitchen XSmartObject', 0x4d18, 3, 0x5d1c, 3, False), ('Area_Kitchen XSound', 0x4d38, 2, 0x5d3c, 2, False),
          ('Area_Kitchen BannerAble', 0x4d28, 3, 0x5d2c, 3, False), ('Ledge', 0x518c, 3, 0x6190, 3, False),
          ('XDownload', 0x54a4, 2, 0x64a4, 2, False), ('Filmstrip', 0x49c4, 2, 0x59cc, 2, False),
          ('Filmstrip XAbstractDraw', 0x49a4, 7, 0x59a8, 7, False)]
# Slots whose bodies differ in kind: the earlier sink's own clicks against the inherited AlpoSprite::RunClicks.
SLOT_CHANGES = {('Sprite_Sink Host', 0x0): (('own', 'Sprite_Sink::RunClicks'), ('imp', '?RunClicks@AlpoSprite@@UAEXXZ'))}
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x4d18, 0x5d1c): (0x94c, 0xcb4), (0x4d38, 0x5d3c): (0x684, 0xae8), (0x4d28, 0x5d2c): (0x7b4, 0xc18),
            (0x465c, 0x565c): (0x3c70, 0x3c70), (0x49d0, 0x59d8): (0x3cb8, 0x3c90), (0x4e84, 0x5e8c): (0x3c68, 0x3c60),
            (0x519c, 0x61a0): (0x3cd0, 0x3cc8)}


@unittest.skipIf(SKIP, SKIP)
class RestoredKitchenSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Kitchen.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        evidence(self, (self.exe[4], self.exe[5]), LAYOUT_EVIDENCE)
        # Area_Kitchen is 0x958 or 0xcc0 bytes: its vbase +94c or +cb4 and the XSmartObject (12 bytes).
        for version, size in [(4, 0x958), (5, 0xcc0)]:
            start = 0x3110 if version == 4 else 0x3260
            self.assertIn(b'\x68' + struct.pack('<I', size), self.room[version].image[start:start + 0x30])

    def test_module_classes(self):
        for version, vbase in [(4, 0x948), (5, 0xcb0)]:
            table, slots = AREA_TABLES[version]
            self.assertEqual(struct.unpack_from('<ii', self.room[version].image, table + 4 * slots), (-4, vbase))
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
        # RunUpdate is slot 8 of both executables' DownloadArea table; both Family Rooms import GetHasCockroaches at
        # the earlier +98 and Petz 5's +e4. The other own slots are named by the Family Room's test.
        for version in (4, 5):
            self.assertEqual(self.exe[version].slot_names('??_7DownloadArea@@6BHost@@@', 0x8), {'?RunUpdate@Area@@UAEXXZ'})
        for version, table, slot in [(4, 0x6070, 0x98), (5, 0x73e0, 0xe4)]:
            family = Module(installation(version) / 'Resource/Area/Family Room.env', self.exe[version])
            self.assertEqual(family.slot(table, slot), ('imp', '?GetHasCockroaches@Area@@UBE_NXZ'), version)
        # The hum plays through PlaySoundIndexMaybe, the earlier +12c and Petz 5's +130.
        name = '?PlaySoundIndexMaybe@DownloadArea@@UBE?AVDxSHandle@@H_NHHH@Z'
        self.assertEqual((old[0x12c // 4], new[0x130 // 4]), (('imp', name), ('imp', name)))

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
                    if (name, slot) in SLOT_CHANGES:
                        (kind_a, body_a), (kind_b, body_b) = SLOT_CHANGES[(name, slot)]
                        self.assertEqual((old[0], self.names[4][old[1]]), (kind_a, body_a))
                        self.assertEqual(new, (kind_b, body_b))
                        continue
                    self.assertEqual(old[0], new[0], hex(slot))
                    if old[0] == 'imp':
                        self.assertEqual(old[1].replace('@Filmstrip@@', '@Petz5Filmstrip@@'), new[1], hex(slot))
                    else:
                        self.assertEqual(self.names[4][old[1]], self.names[5][new[1]], hex(slot))
        # Petz 5's window class has two more slots, its own new virtuals; Petz5Filmstrip's drawing table has GetDepth.
        for slot, routine in [(0x2dc, 'Sprite_WinK::new virtual 2dc'), (0x2e0, 'Sprite_WinK::new virtual 2e0')]:
            kind, body = self.room[5].slot(0x56b0, slot)
            self.assertEqual((kind, self.names[5][body]), ('own', routine))
        self.assertEqual(self.room[5].slot(0x59a8, 0x1c), ('imp', '?GetDepth@Petz5Filmstrip@@UBEHXZ'))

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
        listing = lambda version, rva, length: Routine(self.room[version], rva, length, self.names[version]).listing()
        self.assertEqual(listing(4, 0x1000, 0x6), ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertNotIn('InitStackTraceLibrary', self.room[5].imports.values())
        self.assertEqual(listing(5, 0x1220, 0xd), ['mov al, byte ptr [esp + 4]', 'mov byte ptr [ecx + 0x3c60], al', 'ret 4'])
        self.assertEqual(listing(5, 0x1230, 0xd), ['mov al, byte ptr [esp + 4]', 'mov byte ptr [ecx + 0x3c6c], al', 'ret 4'])

    def test_cabinet_tables(self):
        # InitTempAlpo reads five entries of each table: the sound list, the rows, the columns, the film and the name.
        for (earlier, later), kind in [((0x716c, 0x816c), 'text'), ((0x4624, 0x5624), 'number'),
                                       ((0x4610, 0x5610), 'number'), ((0x7158, 0x8158), 'text'),
                                       ((0x7144, 0x8144), 'text')]:
            rows = []
            for version, table in [(4, earlier), (5, later)]:
                room = self.room[version]
                values = [room.dword(table + 4 * k) for k in range(5)]
                rows.append([room.cstring(v - room.base) if kind == 'text' else v for v in values])
            self.assertEqual([v.replace('.flm', '.spr') if kind == 'text' else v for v in rows[0]], rows[1], hex(earlier))
        room = self.room[4]
        self.assertEqual([room.dword(0x4624 + 4 * k) for k in range(5)], [3, 1, 1, 2, 2])
        self.assertEqual([room.dword(0x4610 + 4 * k) for k in range(5)], [3, 2, 2, 2, 2])
        self.assertEqual(room.cstring(room.dword(0x716c) - room.base), '\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Fridge.txt')

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 39)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('SRF', 'KITCHEN'), ('TXT', 'SOUNDS_AREA_KITCHEN'), ('TXT', 'SOUNDS_AREA_KITCHEN_CABINET'),
                    ('TXT', 'SOUNDS_AREA_KITCHEN_FRIDGE'), ('TXT', 'SOUNDS_AREA_KITCHEN_SINK'),
                    ('TXT', 'SOUNDS_AREA_KITCHEN_WINDOW'), ('BMP', 'ICON_KITCHEN'), (10, 1003), (6, 1), (6, 63), *waves]:
            self.assertEqual(old[key], new[key], key)
        self.assertEqual(old[(10, 1003)][4:16], b'Area_Kitchen')
        self.assertEqual(struct.unpack_from('<II', old[(10, 1003)], 0x44), (5005, 1))
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day and night picture.
        for version, name, depth in [(4, 'KITCHEN', 8), (5, 'KITCHEN', 24), (5, 'KITCHENN', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertNotIn(('BMP', 'KITCHENN'), old)
        # Banner events: the same row; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        earlier, later = rows(old[('TXT', 'BEVENT_KITCHEN')]), rows(new[('TXT', 'BEVENT_KITCHEN')])
        self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later])
        self.assertEqual([row[0] for row in later], [b'154'])
        self.assertTrue(earlier[0][0].startswith(b'Click on the cabinets and refrigerator doors'))
        self.assertEqual(new[('TXT', 'ABOUT_KITCHEN')], b'740\r\n741\r\n742\r\n743\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_KITCHEN')].startswith(b'Petz love it when it'))

    def test_inherited_answers(self):
        # The Kitchen answers cockroaches itself (true) and inherits Area's mice, indoors and climbable walls.
        for version, rva in [(4, 0x24e0), (5, 0x2430)]:
            self.assertEqual(self.room[version].image[rva:rva + 3], b'\xb0\x01\xc3')
        for version in (4, 5):
            exe = self.exe[version]
            for name, body in [('?GetHasMice@Area@@UBE_NXZ', b'\x32\xc0\xc3'), ('?GetIsIndoor@Area@@UBE_NXZ', b'\xb0\x01\xc3'),
                               ('?GetHasClimbableWalls@Area@@UBE_NXZ', b'\x32\xc0\xc3')]:
                self.assertEqual(exe.data(exe.address[name], 3), body, (version, name))

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        earlier = {name: flh_groups(old[('FLH', name)]) for kind, name in old if kind == 'FLH'}
        later = {name: spr_groups(new[('SPR', name)]) for kind, name in new if kind == 'SPR'}
        cabinets = {f'KITCHEN_CABINET{letter}' for letter in 'ABCDE'}
        self.assertEqual(set(earlier), cabinets | {'KITCHEN_SINK', 'KITCHEN_WINDOWA', 'KITCHEN_WINDOWB'})
        self.assertEqual(set(later) - set(earlier), {'KITCHEN_HANDLEA', 'KITCHEN_HANDLEB'})
        self.assertEqual({name for kind, name in old if kind == 'FLM'}, set(earlier))
        counts = lambda groups: sorted((name, frames) for name, frames, _ in groups)
        for name in cabinets:
            self.assertEqual(counts(earlier[name]), [('DoorA', 1), ('OpenA', 1), ('ShutA', 1), ('ToyzA', 1)], name)
            self.assertEqual(counts(later[name]), counts(earlier[name]), name)
        self.assertEqual(counts(earlier['KITCHEN_SINK']), [('DripA', 15), ('KnobA', 2), ('KnobB', 2), ('PourA', 2), ('PourB', 4),
                                                           ('PourC', 3), ('SinkA', 1)])
        self.assertEqual(counts(later['KITCHEN_SINK']), [('DripA', 16), ('PourA', 2), ('PourB', 4), ('PourC', 3), ('SinkA', 1)])
        for name in ('KITCHEN_WINDOWA', 'KITCHEN_WINDOWB'):
            self.assertEqual(counts(earlier[name]), [('OpenA', 1)], name)
        for name in ('KITCHEN_WINDOWA', 'KITCHEN_WINDOWB', 'KITCHEN_HANDLEA', 'KITCHEN_HANDLEB'):
            self.assertEqual(counts(later[name]), [('ClosedA', 1), ('OpenA', 1)], name)
        bounds = lambda groups: {name: box for name, _, box in groups}
        self.assertEqual(bounds(earlier['KITCHEN_SINK']), {
            'SinkA': (452, 99, 593, 160), 'KnobA': (452, 121, 500, 139), 'KnobB': (542, 120, 592, 141),
            'PourA': (541, 119, 549, 131), 'PourB': (541, 119, 549, 157), 'PourC': (542, 122, 548, 157),
            'DripA': (540, 119, 550, 120)})
        self.assertEqual(bounds(later['KITCHEN_SINK']), {
            'SinkA': (397, 0, 646, 150), 'PourA': (541, 131, 550, 143), 'PourB': (541, 131, 550, 166),
            'PourC': (541, 139, 550, 166), 'DripA': (539, 130, 552, 134)})
        self.assertEqual(bounds(earlier['KITCHEN_WINDOWA']), {'OpenA': (366, 0, 521, 133)})
        self.assertEqual(bounds(earlier['KITCHEN_WINDOWB']), {'OpenA': (521, 0, 665, 133)})
        self.assertEqual(bounds(later['KITCHEN_WINDOWA']), {'ClosedA': (397, 0, 525, 133), 'OpenA': (397, 37, 437, 132)})
        self.assertEqual(bounds(later['KITCHEN_WINDOWB']), {'ClosedA': (525, 0, 646, 133), 'OpenA': (615, 47, 646, 132)})
        self.assertEqual(bounds(later['KITCHEN_HANDLEA']), {'ClosedA': (454, 122, 511, 150), 'OpenA': (483, 126, 510, 149)})
        self.assertEqual(bounds(later['KITCHEN_HANDLEB']), {'ClosedA': (558, 121, 615, 150), 'OpenA': (558, 125, 591, 150)})
        self.assertEqual({name: bounds(earlier[name]) for name in cabinets}, {
            'KITCHEN_CABINETA': {'DoorA': (0, 0, 222, 397), 'ToyzA': (59, 100, 197, 333), 'OpenA': (161, 128, 188, 209), 'ShutA': (0, 0, 42, 391)},
            'KITCHEN_CABINETB': {'DoorA': (346, 184, 517, 369), 'ToyzA': (386, 189, 517, 315), 'OpenA': (494, 199, 516, 224), 'ShutA': (348, 187, 385, 367)},
            'KITCHEN_CABINETC': {'DoorA': (517, 186, 687, 368), 'ToyzA': (517, 187, 650, 315), 'OpenA': (517, 199, 540, 224), 'ShutA': (650, 186, 681, 365)},
            'KITCHEN_CABINETD': {'DoorA': (692, 182, 820, 364), 'ToyzA': (733, 187, 817, 314), 'OpenA': (795, 197, 819, 223), 'ShutA': (707, 186, 733, 356)},
            'KITCHEN_CABINETE': {'DoorA': (816, 181, 977, 359), 'ToyzA': (820, 187, 920, 314), 'OpenA': (820, 197, 843, 224), 'ShutA': (920, 185, 973, 354)}})
        self.assertEqual({name: bounds(later[name]) for name in cabinets}, {
            'KITCHEN_CABINETA': {'DoorA': (0, 0, 236, 366), 'OpenA': (149, 129, 198, 222), 'ShutA': (0, 0, 44, 365), 'ToyzA': (65, 95, 205, 310)},
            'KITCHEN_CABINETB': {'DoorA': (346, 198, 520, 375), 'OpenA': (498, 218, 518, 242), 'ShutA': (344, 203, 390, 375), 'ToyzA': (387, 205, 520, 329)},
            'KITCHEN_CABINETC': {'DoorA': (518, 197, 687, 376), 'OpenA': (520, 219, 542, 242), 'ShutA': (657, 198, 686, 375), 'ToyzA': (518, 207, 654, 329)},
            'KITCHEN_CABINETD': {'DoorA': (693, 198, 824, 367), 'OpenA': (802, 220, 821, 240), 'ShutA': (696, 197, 717, 373), 'ToyzA': (708, 205, 813, 330)},
            'KITCHEN_CABINETE': {'DoorA': (814, 197, 986, 367), 'OpenA': (822, 219, 844, 241), 'ShutA': (928, 194, 985, 362), 'ToyzA': (820, 205, 929, 328)}})


if __name__ == '__main__':
    unittest.main()
