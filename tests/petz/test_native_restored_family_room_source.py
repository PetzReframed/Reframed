"""The Family Room of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
"""
import hashlib
import json
from pathlib import Path
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, evidence, flh_groups,
                                             installation, missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: '6651d9fff199cab47af615bedd01d867eb6ec32732bf09fec842f63e8aac6972',
           5: 'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb'}
AREA_TABLES = {4: (0x6070, 77), 5: (0x73e0, 78)}

# Area_FamilyRoom on DownloadArea. Fields below the earlier 0x684 move by 8 or 12, the XSound and BannerAble
# sub-objects by 0x464, the SurfaceMap and the room's own fields by 0x360 (each value proven in test_layout_values);
# the vbase and the sub-object offsets of the tables are the modules' own (test_module_classes).
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x914: 0xc80, 0x3c68: 0x3c60},
             ranges=((0x90c, 0x913, 0x360),), shift=(0x198, -4),
             text=(('push 0x3c74', 'push 0x3c6c'), ('@@+3c68', '@@+3c60'), ('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'),
                   ('@@+914', '@@+c80'), ('sub ecx, 0x290', 'sub ecx, 0x198'), ('push 0x3ca4', 'push 0x3c9c'),
                   ('push 0x3c7c', 'push 0x3c74')), film=True)
# AlpoSprite and its room classes: slots from 0x198 move by -4 (the earlier 0x194 GetWordConceptIndex is gone), the
# LoadInfo, depth and filmstrip fields by -4 or -8, the classes' own fields (and the Host-relative view of them) by -8.
SPRITE = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                       0x7fc: 0x7f4},
               ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)), shift=(0x198, -4),
               text=(('@@+3c98', '@@+3c90'), ('@@+3c70', '@@+3c68'), ('@@+3c68', '@@+3c60'),
                     ('sub ecx, 0x3c98', 'sub ecx, 0x3c90'), ('sub ecx, 0x3c70', 'sub ecx, 0x3c68'),
                     ('sub ecx, 0x3c68', 'sub ecx, 0x3c60'), ('push 0x3c74', 'push 0x3c6c'), ('push 0x3ca4', 'push 0x3c9c'),
                     ('push 0x3c7c', 'push 0x3c74'), ('add edi, 0x854', 'add edi, 0x84c')), film=True)
# The pet a goal works on: its virtual slots by name (test_pet_slots) and four fields.
GOAL = Rules(fields={0x369a: 0x3696, 0x3d54: 0x3d50, 0x3e08: 0x3e04, 0x4904: 0x4900},
             slots={0x1e8: 0x1e4, 0x2f0: 0x2ec, 0x304: 0x300, 0x45c: 0x47c, 0x460: 0x480, 0x7d8: 0x7e8, 0x7e0: 0x7f0,
                    0x7e4: 0x7f4},
             text=((', 0x369a', ', 0x3696'),))
# The shell globals (the tick and a cursor value) and the filmstrip object (its frame stack and current frame).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
FILM_OBJECT = Rules(fields={0x14: 0x114, 0x1a: 0x112})
NONE = Rules()

LAYOUT_EVIDENCE = [
    ('?SeeAllLedges@Area@@UAEXXZ', '8b8750060000', '?SeeAllLedges@Area@@UAEXXZ', '8b8758060000'),
    ('?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z', '8b895c060000', '?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z', '8b8968060000'),
    ('?GetLoveMood@Area@@UBEHXZ', '8b8168060000', '?GetLoveMood@Area@@UBEHXZ', '8b8174060000'),
    ('?GetLairList@Area@@UBEABV?$pfvector_safe@PAVSprite_Lair@@@@XZ', '8d8174060000', '?GetLairList@Area@@UBEABV?$pfvector_safe@PAVSprite_Lair@@@@XZ', '8d8180060000'),
    ('?RealInitArea@DownloadArea@@UAEXXZ', '8dae84060000', '?RealInitArea@DownloadArea@@UAEXXZ', '8daee80a0000'),
    ('?RealInitArea@DownloadArea@@UAEXXZ', '8b8e88060000', '?RealInitArea@DownloadArea@@UAEXXZ', '8b8eec0a0000'),
    ('?RealInitArea@DownloadArea@@UAEXXZ', '8d8eb4070000', '?RealInitArea@DownloadArea@@UAEXXZ', '8d8e180c0000'),
    ('?RealInitArea@DownloadArea@@UAEXXZ', '8d96b8070000', '?RealInitArea@DownloadArea@@UAEXXZ', '8d961c0c0000'),
    ('?RealInitArea@DownloadArea@@UAEXXZ', '8986c8080000', '?RealInitArea@DownloadArea@@UAEXXZ', '8986280c0000'),
    ('?Draw@AlpoSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z', '8b892c3c0000', '?Draw@AlpoSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z', '8b89243c0000'),
    ('?SetLoadInfo@AlpoSprite@@QAEABVLoadInfo@@ABV2@@Z', '8db398360000', '?SetLoadInfo@AlpoSprite@@QAEABVLoadInfo@@ABV2@@Z', '8db394360000'),
    ('?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z', '8a866c3b0000', '?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z', '8a86683b0000'),
    ('?InitToy@ToySprite@@UAEX_NPAVHost@@@Z', 'c786703b0000', '?InitToy@ToySprite@@UAEX_NPAVHost@@@Z', 'c7866c3b0000'),
    ('?InitToy@ToySprite@@UAEX_NPAVHost@@@Z', 'c6867c3b000001', '?InitToy@ToySprite@@UAEX_NPAVHost@@@Z', 'c686783b000001'),
    ('?PushFrame@Filmstrip@@QAEXF@Z', '8b4e14', '?PushFrame@Petz5Filmstrip@@QAEXF@Z', '8b8e14010000'),
    ('?FixRects@Sprite_Cabn@@UAEX_N@Z', '668b411a', '?FixRects@Sprite_Cabn@@UAEX_N@Z', '668b8112010000'),
    ('?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z', '8b8860030000', '?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z', '8b8868030000'),
    ('?RunUpdate@CursorSprite@@UAEXXZ', '8b889c040000', '?RunUpdate@CursorSprite@@UAEXXZ', '8b8814050000'),
    ('?AreWeAsleep@PetSprite@@UBE_NXZ', '8b8e543d0000', '?AreWeAsleep@PetSprite@@UBE_NXZ', '8b8e503d0000'),
    ('?ResetLocomoteVariables0@PetSprite@@UAEXXZ', '8b86083e0000', '?ResetLocomoteVariables0@PetSprite@@UAEXXZ', '8b86043e0000'),
    ('?GetDependentID@PetSprite@@QBEFXZ', '668b8104490000', '?GetDependentID@PetSprite@@QBEFXZ', '668b8100490000'),
]

# (pairing name, earlier rva, length, Petz 5 rva, length, layout rules, None for an identical body or the sorted
# skeleton entries the earlier body has and Petz 5's has not, then the reverse).
ROUTINES = [
    ('Area_FamilyRoom::RealFillOnce', 0x2e50, 0xfd, 0x3af0, 0xfd, AREA, None),
    ('Area_FamilyRoom::RealInitArea', 0x2b30, 0x2ce, 0x37d0, 0x2cc, AREA, (
        ['K 0x4e94 x1', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Lair_A.flm x1', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Lair_B.flm x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x4e92 x1', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Lair_A.spr x1', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Lair_B.spr x1'])),
    ('Area_FamilyRoom::SetAdjRegion', 0x2f50, 0x1de, 0x3bf0, 0x20e, AREA, (
        ['F + 0x668 x10'],
        ['C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call fn:CRect::CRect', 'F + 0x668 x11', 'K 0x124 x1', 'K 0x20 x1', 'K 0x2a4 x1', 'K 0x4d x1', 'K 0xea x1'])),
    ('Area_FamilyRoom::GetHasMice', 0x33d0, 0x3, 0x34e0, 0x3, AREA, None),
    ('Area_FamilyRoom::InitTempAlpo', 0x3130, 0x117, 0x3e00, 0x2d3, AREA, (
        ['F + 0xaec x2', 'K 0xffffffff x2', 'K 1 x3', 'K eh:2 x1'],
        ['C call dword ptr [imp:??0AlpoSprite@@QAE@XZ]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call fn:Sprite_FR_Weather::Sprite_FR_Weather', 'C call fn:Sprite_FR_Weather::Sprite_FR_Weather', 'C call vslot 0x2d8', 'C call vslot 0x2d8', 'C call vslot 0x2d8', 'F + 0x130 x2', 'F + 0x14 x2', 'F + 0x3430 x1', 'F + 0x3434 x1', 'F + 0x364c x1', 'F + 0x3665 x1', 'F + 0x3667 x1', 'F + 0x3668 x1', 'F + 0x3669 x1', 'F + 0x366a x1', 'F + 0x3c60 x1', 'F + 0x690 x2', 'F + 0xaec x5', 'F + 0xc74 x2', 'F + 0xc78 x2', 'F + 0xc7c x2', 'F + 4 x2', 'F + 8 x1', 'K 0x3c6c x1', 'K 0x3c94 x2', 'K 0xfa0 x3', 'K 0xffffffff x5', 'K 1 x6', 'K 2 x1', 'K 3 x1', 'K 4 x1', 'K 5 x1', 'K data:d0feffff x1', 'K data:fcffffff x1', 'K eh:6 x1', 'K str:Rain x1', 'K str:Snow x1', 'K vt:.?AVSprite_DayToCloudy_FR@@+0 x1', 'K vt:.?AVSprite_DayToCloudy_FR@@+3430 x1', 'K vt:.?AVSprite_DayToCloudy_FR@@+364c x1', 'K vt:.?AVSprite_DayToCloudy_FR@@+3c60 x1'])),
    ('Area_FamilyRoom::KillTempAlpo', 0x3250, 0x39, 0x40e0, 0x77, AREA, (
        ['K 1 x2'],
        ['C call vslot 0', 'C call vslot 0', 'C call vslot 0', 'F + 0xc74 x2', 'F + 0xc78 x2', 'F + 0xc7c x2', 'K 1 x5'])),
    ('Area_FamilyRoom::deleting destructor (XSound)', 0x3400, 0x35, 0x34f0, 0x35, AREA, (
        ['C call imp:??1DownloadArea@@UAE@XZ'],
        ['C call fn:Area_FamilyRoom::~Area_FamilyRoom'])),
    ('Area_FamilyRoom::adjustor BannerAble', 0x3d70, 0xb, 0x4bc0, 0xb, AREA, None),
    ('Area_FamilyRoom::adjustor XSmartObject', 0x3d80, 0xb, 0x4bd0, 0xb, AREA, None),
    ('Sprite_Fire::deleting destructor', 0x1270, 0x2b, 0x1720, 0x2b, SPRITE, None),
    ('Sprite_Fire::Draw', 0x1a10, 0x5d, 0x1e40, 0x5b, SPRITE, (
        ['C call dword ptr [imp:?DrawFilmstripImage@Petz5Filmstrip@@QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H_N@Z]'],
        ['C call dword ptr [imp:?DrawFilmstripImage@Petz5Filmstrip@@QAEXFPAVXAbstractDraw@@PBU?$XTRect@HJ@@1H@Z]'])),
    ('Sprite_Fire::GetClassID', 0x1250, 0x5, 0x1700, 0x5, SPRITE, None),
    ('Sprite_Fire::FixRects', 0x1920, 0xe1, 0x1d60, 0xd8, SPRITE + FILM_OBJECT, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'F + 0x3c60 x2'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'F + 0x3c60 x3'])),
    ('Sprite_Fire::GetActive', 0x1260, 0x7, 0x1710, 0x7, SPRITE, None),
    ('Sprite_Fire::module virtual', 0x1370, 0x1ae, 0x1820, 0x188, SPRITE, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'F + 0xc x1', 'F + 4 x3', 'F + 8 x2', 'K 0x12c x1', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Fire.flm x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'F + 4 x2', 'F + 8 x1', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Fire.spr x1'])),
    ('Sprite_Fire::RunClicks', 0x1540, 0x26d, 0x19b0, 0x242, SPRITE + SHELL, (
        ['C call dword ptr [imp:?PushEventToAllPetz@@YAXW4EventName@@PAVAlpoSprite@@11@Z]', 'F + 0x2fc x1', 'F + 4 x1'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 4 x2', 'K 0x2f8 x1'])),
    ('Sprite_Fire::RunUpdate', 0x17b0, 0x163, 0x1c00, 0x159, SPRITE + SHELL + FILM_OBJECT, (
        [],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'])),
    ('Sprite_Fire::adjustor Host', 0x3db0, 0xb, 0x4be0, 0xb, SPRITE, None),
    ('Sprite_Fire::adjustor XSmartObject', 0x3dc0, 0xb, 0x4bf0, 0xb, SPRITE, None),
    ('Sprite_WinF::deleting destructor', 0x2610, 0x2b, 0x2a50, 0x2b, SPRITE, None),
    ('Sprite_WinF::Draw', 0x2b00, 0x27, 0x30e0, 0x1d, SPRITE, (
        ['F + 0x3c60 x1'],
        [])),
    ('Sprite_WinF::GetClassID', 0x25f0, 0x5, 0x2a30, 0x5, SPRITE, None),
    ('Sprite_WinF::GetActive', 0x2600, 0x7, 0x2a40, 0x7, SPRITE, None),
    ('Sprite_WinF::module virtual', 0x2710, 0x1c0, 0x2b50, 0x24d, SPRITE, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'F + 0x3c24 x3', 'F + 0x3c60 x1', 'F + 0xc x1', 'F + 4 x3', 'F + 8 x2', 'K 0x12c x1', 'K 0xffff3cb0 x1', 'K 0xffffffff x1', 'K 3 x1', 'K str:OpenA x3', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_WindowA.flm x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'C call vslot 0x2c', 'F + 0x3c24 x5', 'F + 0x3c60 x2', 'F + 4 x2', 'F + 8 x1', 'K 0x150 x1', 'K 0xffff8ad0 x1', 'K 0xffffffff x3', 'K 2 x2', 'K 3 x3', 'K str:ClosedA x2', 'K str:OpenA x2', 'K str:\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_WindowA.spr x1'])),
    ('Sprite_WinF::RunClicks', 0x28d0, 0x14d, 0x2e30, 0x1cb, SPRITE + SHELL, (
        ['F + 0x2f8 x1', 'F + 0x2fc x1', 'F + 4 x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call vslot 0x2c', 'F + 0x3c24 x2', 'F + 0x3c60 x1', 'F + 4 x2', 'K 0x2f8 x1', 'K 0xffffffff x1', 'K 2 x1', 'K 3 x1', 'K str:ClosedA x1', 'K str:OpenA x1'])),
    ('Sprite_WinF::RunUpdate', 0x2a20, 0xde, 0x3000, 0xdd, SPRITE + SHELL, (
        ['K 0xe x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x14 x1'])),
    ('Sprite_WinF::adjustor Host', 0x3d40, 0xb, 0x4ba0, 0xb, SPRITE, None),
    ('Sprite_WinF::adjustor XSmartObject', 0x3d50, 0xb, 0x4bb0, 0xb, SPRITE, None),
    ('GoalWatchFire::deleting destructor', 0x1b00, 0x1f, 0x1f30, 0x1f, NONE, None),
    ('GoalWatchFire::Execute', 0x2390, 0x172, 0x27d0, 0x172, GOAL, (
        ['K 0x23 x1', 'K 0x36 x2'],
        ['K 0x22 x1', 'K 0x35 x2'])),
    ('GoalWatchFire::Clone', 0x1aa0, 0x57, 0x1ed0, 0x57, NONE, None),
    ('GoalWatchFire::Filter', 0x1b50, 0x832, 0x1f80, 0x847, GOAL + SHELL + SPRITE, (
        [],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'])),
    ('XTSmartPtr::Detach', 0x37e0, 0x2f, 0x4600, 0x2f, NONE, None),
    ('XTSmartPtr::deleting destructor', 0x3890, 0x1f, 0x46b0, 0x1f, NONE, None),
    ('XTSmartPtr::slot c', 0x37d0, 0x1, 0x45f0, 0x1, NONE, None),
    ('Ledge::deleting destructor', 0x2e00, 0x20, 0x3aa0, 0x20, NONE, None),
    ('XDownload::deleting destructor', 0x33e0, 0x20, 0x4250, 0x20, NONE, None),
    ('Filmstrip::adjustor XAbstractDraw', 0x3d60, 0x8, 0x4c20, 0x8, SPRITE, None),
    ('Filmstrip::deleting destructor', 0x1520, 0x20, 0x1470, 0x20, SPRITE, None),
    ('Sprite_Lair::deleting destructor', 0x2e20, 0x2c, 0x3ac0, 0x2c, SPRITE, None),
    ('Sprite_Lair::adjustor XSmartObject', 0x3da0, 0xb, 0x4c10, 0xb, SPRITE, None),
    ('Sprite_Lair::adjustor Host', 0x3d90, 0xb, 0x4c00, 0xb, SPRITE, None),
    ('GetLoadInfo', 0x3290, 0x2c, 0x4160, 0x2c, NONE, None),
    ('GetSprite', 0x32c0, 0xfa, 0x4190, 0xa7, AREA, (
        ['C call dword ptr [imp:??0DownloadArea@@QAE@XZ]', 'F + 0xc18 x1', 'F + 0xc80 x1', 'F + 4 x4', 'F + 8 x1', 'K 0x920 x1', 'K data:fcffffff x1', 'K vt:.?AVArea_FamilyRoom@@+0 x1', 'K vt:.?AVArea_FamilyRoom@@+ae8 x1', 'K vt:.?AVArea_FamilyRoom@@+c18 x1', 'K vt:.?AVArea_FamilyRoom@@+c80 x1'],
        ['C call fn:Area_FamilyRoom::Area_FamilyRoom', 'K 0xc8c x1', 'K 1 x1'])),
    ('GetFilmstrip', 0x3450, 0x21, 0x4270, 0x21, SPRITE, None),
    ('GetDLLVersion', 0x34a0, 0x6, 0x42c0, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('Sprite_Fire::Sprite_Fire', 0x1120, 0x123, 0x15d0, 0x123, SPRITE, None),
    ('Sprite_Fire::~Sprite_Fire', 0x12a0, 0xc2, 0x1750, 0xc2, SPRITE, None),
    ('Sprite_WinF::Sprite_WinF', 0x2510, 0xda, 0x2950, 0xda, SPRITE, None),
    ('Sprite_WinF::~Sprite_WinF', 0x2640, 0xc2, 0x2a80, 0xc2, SPRITE, None),
    ('GoalWatchFire::~GoalWatchFire', 0x1b20, 0xc, 0x1f50, 0xc, NONE, None),
    ('XTSmartPtr::~XTSmartPtr', 0x3860, 0x2a, 0x4680, 0x2a, NONE, None),
    ('CRect::CRect', 0x38b0, 0x20, 0x46d0, 0x20, NONE, None),
    ('helper RealInitArea 1', 0x3930, 0xa1, 0x4750, 0xa1, NONE, None),
    ('helper RealInitArea 2', 0x39e0, 0x8e, 0x4800, 0x8e, NONE, None),
    ('helper RealInitArea 3', 0x3a70, 0x11, 0x4890, 0x11, NONE, None),
    ('helper Filter 1', 0x35b0, 0x2c, 0x43d0, 0x2c, NONE, None),
    ('helper Filter 2', 0x36b0, 0x2c, 0x44d0, 0x2c, NONE, None),
    ('helper Filter 3', 0x34b0, 0x2c, 0x42d0, 0x2c, NONE, None),
    ('helper Filter 4', 0x3600, 0xae, 0x4420, 0xae, NONE, None),
    ('helper Filter 5', 0x3700, 0xae, 0x4520, 0xae, NONE, None),
    ('helper Filter 6', 0x3500, 0xae, 0x4320, 0xae, NONE, None),
    ('helper Filter 7', 0x3ac0, 0x169, 0x48e0, 0x169, NONE, None),
    ('helper Filter 8', 0x38d0, 0x1f, 0x46f0, 0x1f, NONE, None),
    ('helper Filter 9', 0x3910, 0x1f, 0x4730, 0x1f, NONE, None),
    ('helper Filter 10', 0x38f0, 0x1f, 0x4710, 0x1f, NONE, None),
    ('helper Filter 11', 0x3a90, 0x3, 0x48b0, 0x3, NONE, None),
    ('helper Filter 12', 0x3aa0, 0x1d, 0x48c0, 0x1d, NONE, None),
    ('helper Filter 13', 0x3810, 0x4b, 0x4630, 0x4b, NONE, None),
    ('helper Filter 7.1', 0x3cd0, 0x28, 0x4af0, 0x28, NONE, None),
    ('helper Filter 7.2', 0x3c30, 0x1f, 0x4a50, 0x1f, NONE, None),
    ('helper Filter 7.3', 0x3d00, 0x37, 0x4b20, 0x37, NONE, None),
    ('helper Filter 7.4', 0x3c50, 0x58, 0x4a70, 0x58, NONE, None),
    ('helper Filter 7.5', 0x3cb0, 0x11, 0x4ad0, 0x11, NONE, None),
    ('crt 1', 0x3490, 0xd, 0x42b0, 0xd, NONE, None),
    ('crt type_info', 0x3ddb, 0x33, 0x4c3b, 0x33, NONE, None),
    ('crt 2', 0x3e14, 0xab, 0x4c74, 0xab, NONE, None),
    ('crt DllMain entry', 0x3ebf, 0x9d, 0x4d1f, 0x9d, NONE, None),
    ('crt 3', 0x3f6e, 0x44, 0x4dce, 0x44, NONE, None),
    ('crt 4', 0x3fb2, 0x20, 0x4e12, 0x20, NONE, None),
    ('static initializer 1', 0x1010, 0x17, 0x1000, 0x17, NONE, None),
    ('static initializer 2', 0x1030, 0x17, 0x1020, 0x17, NONE, None),
    ('static initializer 3', 0x1050, 0x17, 0x1040, 0x17, NONE, None),
    ('static initializer 4', 0x1070, 0x13, 0x1060, 0x13, NONE, None),
    ('static initializer 5', 0x1090, 0x13, 0x1080, 0x13, NONE, None),
    ('static initializer 6', 0x10b0, 0x13, 0x10a0, 0x13, NONE, None),
    ('static initializer 7', 0x10d0, 0x13, 0x10c0, 0x13, NONE, None),
    ('vector constructor iterator', 0x10f0, 0x2a, 0x10e0, 0x2a, NONE, None),
    # Referenced by no code or data of their module (RealInitArea builds its goal inline).
    ('GoalWatchFire::GoalWatchFire', 0x1a70, 0x29, 0x1ea0, 0x29, NONE, (['K 0x4e94 x1'], ['K 0x4e92 x1'])),
    ('GoalWatchFire copy constructor', 0x1b30, 0x1a, 0x1f60, 0x1a, NONE, None),
    ('operator new', 0x3480, 0xf, 0x42a0, 0xf, NONE, None),
    ('type_info copy', 0x3dd0, 0xb, 0x4c30, 0xb, NONE, None),
    # Reached only from the unwind code of Filter's helpers.
    ('unwind destructor 1', 0x34e0, 0x1b, 0x4300, 0x1b, NONE, None),
    ('unwind destructor 2', 0x35e0, 0x1b, 0x4400, 0x1b, NONE, None),
    ('unwind destructor 3', 0x36e0, 0x1b, 0x4500, 0x1b, NONE, None),
    ('unwind destructor 4', 0x37b0, 0x1b, 0x45d0, 0x1b, NONE, None),
]
# The earlier module's first static initializer jumps to the stack-trace library Petz 5's module does not import.
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6)]
# Routines only Petz 5's module has: its own update and lifetime of the room, and the weather and day-to-cloudy films.
LATER_ONLY = [
    ('Area_FamilyRoom::RunUpdate', 0x35f0, 0x1cb),
    ('Area_FamilyRoom::Area_FamilyRoom', 0x3400, 0xdc),
    ('Area_FamilyRoom::~Area_FamilyRoom', 0x3530, 0xb5),
    ('Sprite_FR_Weather::Sprite_FR_Weather', 0x1110, 0xe0),
    ('Sprite_FR_Weather::GetClassID', 0x11f0, 0x5),
    ('Sprite_FR_Weather::deleting destructor', 0x1200, 0x2b),
    ('Sprite_FR_Weather::~Sprite_FR_Weather', 0x1230, 0x34),
    ('Sprite_FR_Weather::Draw', 0x1270, 0x27),
    ('Sprite_FR_Weather::module virtual', 0x12a0, 0x1cb),
    ('Sprite_FR_Weather::RunUpdate', 0x14a0, 0xc6),
    ('Sprite_FR_Weather::adjustor Host', 0x4b60, 0xb),
    ('Sprite_FR_Weather::adjustor XSmartObject', 0x4b70, 0xb),
    ('Sprite_DayToCloudy_FR::GetClassID', 0x31e0, 0x5),
    ('Sprite_DayToCloudy_FR::deleting destructor', 0x31f0, 0x2b),
    ('Sprite_DayToCloudy_FR::~Sprite_DayToCloudy_FR', 0x3220, 0x34),
    ('Sprite_DayToCloudy_FR::module virtual', 0x3260, 0x109),
    ('Sprite_DayToCloudy_FR::RunUpdate', 0x33c0, 0x12),
    ('Sprite_DayToCloudy_FR::Draw', 0x33e0, 0x1d),
    ('Sprite_DayToCloudy_FR::adjustor Host', 0x4b80, 0xb),
    ('Sprite_DayToCloudy_FR::adjustor XSmartObject', 0x4b90, 0xb),
    ('unreferenced 1570', 0x1570, 0x25),
    ('unreferenced 15a0', 0x15a0, 0x25),
    ('unreferenced 2da0', 0x2da0, 0x8e),
    ('unreferenced 3100', 0x3100, 0xd4),
    ('unreferenced 3370', 0x3370, 0x36),
    ('unreferenced 33b0', 0x33b0, 0xf),
]
# Area table: the earlier slot of each own body and its Petz 5 slot (named in test_area_slots).
AREA_OWN = {0x1c: 0x1c, 0x4c: 0xf4, 0x9c: 0xe8, 0xc4: 0x30, 0x110: 0x8c, 0x114: 0x90}
# The other tables of the classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots).
TABLES = [('Sprite_Fire', 0x5690, 184, 0x6a14, 183), ('Sprite_WinF', 0x5a2c, 184, 0x6d80, 183),
          ('Sprite_Lair', 0x5d40, 185, 0x7544, 184), ('Sprite_Fire Host', 0x565c, 12, 0x69e0, 12),
          ('Sprite_WinF Host', 0x59f8, 12, 0x6d4c, 12), ('Sprite_Fire +364c', 0x564c, 3, 0x69d0, 3),
          ('Sprite_WinF +364c', 0x59e8, 3, 0x6d3c, 3), ('Sprite_Lair +364c', 0x5d30, 3, 0x7534, 3),
          ('Sprite_Fire XSmartObject', 0x563c, 3, 0x69c0, 3), ('Sprite_WinF XSmartObject', 0x59d8, 3, 0x6d2c, 3),
          ('Sprite_Lair XSmartObject', 0x5d20, 3, 0x7524, 3), ('Area_FamilyRoom XSmartObject', 0x6044, 3, 0x73b4, 3),
          ('Area_FamilyRoom XSound', 0x6054, 2, 0x73d4, 2), ('Area_FamilyRoom BannerAble', 0x6060, 3, 0x73c4, 3),
          ('GoalWatchFire', 0x59b0, 4, 0x6d04, 4), ('XTSmartPtr', 0x59c4, 4, 0x6d18, 4), ('Ledge', 0x6028, 3, 0x7828, 3),
          ('XDownload', 0x6038, 2, 0x7838, 2), ('Filmstrip', 0x59a4, 2, 0x69b4, 2), ('Filmstrip XAbstractDraw', 0x5984, 7, 0x6990, 7)]
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x6044, 0x73b4): (0x914, 0xc80), (0x6054, 0x73d4): (0x684, 0xae8), (0x6060, 0x73c4): (0x7b4, 0xc18),
            (0x563c, 0x69c0): (0x3c98, 0x3c90), (0x59d8, 0x6d2c): (0x3c70, 0x3c68), (0x5d20, 0x7524): (0x3c68, 0x3c60)}


@unittest.skipIf(SKIP, SKIP)
class RestoredFamilyRoomSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Family Room.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES}, 5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        evidence(self, (self.exe[4], self.exe[5]), LAYOUT_EVIDENCE)
        # DownloadArea ends at 0x90c (earlier) and 0xc6c: its vbtable follows its Host table; AlpoSprite at 0x3c68/0x3c60.
        for version, table, vb, lair in [(4, 0x134, 0x908, 0x3c68), (5, 0x138, 0xc68, 0x3c60)]:
            exe = self.exe[version]
            self.assertEqual(exe.dword(exe.address['??_7DownloadArea@@6BHost@@@'] + table + 4), vb)
            locator = exe.dword(exe.address['??_7Sprite_Lair@@6BXSmartObject@@@'] - 4)
            self.assertEqual(exe.dword(locator + 4), lair)
        # Area::RealInitArea asks the room for its regions (the earlier slot 0x4c, Petz 5's 0xf4), then LoadToyz (+0xc);
        # RealGoToArea runs InitTempAlpo (0x110, 0x8c) and RealExitArea KillTempAlpo (0x114, 0x90).
        for version, name, size, call in [(4, '?RealInitArea@DownloadArea@@UAEXXZ', 0x240, 'ff504c8b168bceff520c'),
                                          (5, '?RealInitArea@DownloadArea@@UAEXXZ', 0x240, 'ff90f40000008b168bceff520c'),
                                          (4, '?RealGoToArea@Area@@UAEXXZ', 0x100, 'ff9010010000'),
                                          (5, '?RealGoToArea@Area@@UAEXXZ', 0x300, 'ff908c000000'),
                                          (4, '?RealExitArea@Area@@UAEXXZ', 0x100, 'ff9014010000'),
                                          (5, '?RealExitArea@Area@@UAEXXZ', 0x200, 'ff9290000000')]:
            exe = self.exe[version]
            self.assertIn(bytes.fromhex(call), exe.data(exe.address[name], size), (version, name))

    def test_module_classes(self):
        for version in (4, 5):
            table, slots = AREA_TABLES[version]
            self.assertEqual(struct.unpack_from('<ii', self.room[version].image, table + 4 * slots), (-4, (0x910, 0xc7c)[version - 4]))
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        later_only = {b'.?AVSprite_FR_Weather@@', b'.?AVSprite_DayToCloudy_FR@@', b'.?AVPetz5Filmstrip@@'}
        self.assertEqual(self.room[5].type_names() - self.room[4].type_names(), later_only)
        self.assertEqual(self.room[4].type_names() - self.room[5].type_names(), {b'.?AVFilmstrip@@'})

    def test_area_slots(self):
        earlier, later = self.room[4], self.room[5]
        (t4, n4), (t5, n5) = AREA_TABLES[4], AREA_TABLES[5]
        old = [earlier.slot(t4, 4 * k) for k in range(n4)]
        new = [later.slot(t5, 4 * k) for k in range(n5)]
        self.assertEqual({4 * k for k, s in enumerate(old) if s[0] == 'own'}, set(AREA_OWN))
        self.assertEqual({4 * k for k, s in enumerate(new) if s[0] == 'own'}, set(AREA_OWN.values()) | {0x8})
        for slot, later_slot in AREA_OWN.items():
            self.assertEqual(self.names[4][old[slot // 4][1]], self.names[5][new[later_slot // 4][1]])
        # The inherited slots import the same exe methods, except the earlier RunUpdate (Petz 5's own) and Petz 5's
        # CheckForMiniGameStart, which the earlier Area does not have.
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new) + ['?RunUpdate@Area@@UAEXXZ']))
        # Own slots are named where another room imports them: GetHasMice in both Kitchens, InitTempAlpo and
        # KillTempAlpo in the earlier Adoption Center. SetAdjRegion is the slot DownloadArea::RealInitArea calls.
        for version, room, table, slot, name in [(4, 'Kitchen', 0x4d44, 0x9c, '?GetHasMice@Area@@UBE_NXZ'),
                                                 (5, 'Kitchen', 0x5d48, 0xe8, '?GetHasMice@Area@@UBE_NXZ'),
                                                 (4, 'Adoption Center', 0x35a8, 0x110, '?InitTempAlpo@Area@@UAEXXZ'),
                                                 (4, 'Adoption Center', 0x35a8, 0x114, '?KillTempAlpo@Area@@UAEXXZ')]:
            other = Module(installation(version) / f'Resource/Area/{room}.env', self.exe[version])
            self.assertEqual(other.slot(table, slot), ('imp', name), (version, room))

    def test_class_slots(self):
        for name, t4, n4, t5, n5 in TABLES:
            with self.subTest(table=name):
                gone = 0x194 if n4 > n5 else None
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
        self.assertEqual(self.room[5].slot(0x6990, 0x1c), ('imp', '?GetDepth@Petz5Filmstrip@@UBEHXZ'))

    def test_pet_slots(self):
        # The goal's calls on the pet, by name in both executables' PetSprite tables.
        for old, new in GOAL.slots.items():
            names = self.exe[4].slot_names('??_7PetSprite@@6BXSound@@@', old) & self.exe[5].slot_names('??_7PetSprite@@6BXSound@@@', new)
            self.assertTrue(names, hex(old))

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

    def test_later_only_routines(self):
        for name, rva, length in LATER_ONLY:
            with self.subTest(routine=name):
                Routine(self.room[5], rva, length, self.names[5])
        # The earlier room keeps Area::RunUpdate in its table.
        self.assertEqual(self.room[4].slot(AREA_TABLES[4][0], 0x8), ('imp', '?RunUpdate@Area@@UAEXXZ'))
        for name, rva, length in EARLIER_ONLY:
            self.assertEqual(Routine(self.room[4], rva, length, self.names[4]).listing(), ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertNotIn('InitStackTraceLibrary', self.room[5].imports.values())

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 24)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('SRF', 'FAMILYROOM'), ('TXT', 'SOUNDS_AREA_FAMILYROOM'), ('TXT', 'SOUNDS_AREA_FAMILYROOM_FIRE'),
                    ('TXT', 'SOUNDS_AREA_FAMILYROOM_WINDOW'), ('BMP', 'ICON_FAMILYROOM'), (10, 1003), (6, 1), (6, 63), *waves]:
            self.assertEqual(old[key], new[key], key)
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day, night and rain picture.
        for version, name, depth in [(4, 'FAMILYROOM', 8), (5, 'FAMILYROOM', 24), (5, 'FAMILYROOMN', 24), (5, 'FAMILYROOMR', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertNotIn(('BMP', 'FAMILYROOMN'), old)
        self.assertNotIn(('BMP', 'FAMILYROOMR'), old)
        # Banner events: the same three rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        earlier, later = rows(old[('TXT', 'BEVENT_FAMILYROOM')]), rows(new[('TXT', 'BEVENT_FAMILYROOM')])
        self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later])
        self.assertEqual([row[0] for row in later], [b'145', b'146', b'147'])
        strings = json.loads((Path(__file__).resolve().parents[2] / 'resources/petz/program/strings.json').read_text(encoding='utf-8'))
        self.assertEqual([row[0].decode('ascii') for row in earlier], [strings[row[0].decode('ascii')] for row in later])
        self.assertEqual(new[('TXT', 'ABOUT_FAMILYROOM')], b'733\r\n734\r\n735\r\n')
        self.assertEqual(hashlib.sha256(old[('TXT', 'ABOUT_FAMILYROOM')]).hexdigest(), 'fe19e4984e5b4c41d5f635bb3763ee868d09a921b80ea889f40a2905315d3e81')

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        earlier = {name: flh_groups(old[('FLH', name)]) for kind, name in old if kind == 'FLH'}
        later = {name: spr_groups(new[('SPR', name)]) for kind, name in new if kind == 'SPR'}
        self.assertEqual(set(earlier), {'FAMILYROOM_FIRE', 'FAMILYROOM_LAIR_A', 'FAMILYROOM_LAIR_B', 'FAMILYROOM_SEAT', 'FAMILYROOM_WINDOWA'})
        self.assertEqual(set(later) - set(earlier), {'DAYTOCLOUDY', 'FAMILYROOM_RAIN', 'FAMILYROOM_SNOW'})
        self.assertEqual({name for kind, name in old if kind == 'FLM'}, set(earlier))
        counts = lambda groups: sorted((name, frames) for name, frames, _ in groups)
        for name in ('FAMILYROOM_FIRE', 'FAMILYROOM_LAIR_A', 'FAMILYROOM_LAIR_B', 'FAMILYROOM_SEAT'):
            self.assertEqual(counts(earlier[name]), counts(later[name]), name)
        self.assertEqual(counts(earlier['FAMILYROOM_FIRE']), [('BurnA', 4), ('BurnB', 18), ('BurnC', 18), ('DoneA', 6), ('FireA', 1), ('KnobA', 1)])
        self.assertEqual(counts(earlier['FAMILYROOM_WINDOWA']), [('OpenA', 1)])
        self.assertEqual(counts(later['FAMILYROOM_WINDOWA']), [('ClosedA', 1), ('OpenA', 1)])
        bounds = lambda groups: {name: box for name, _, box in groups}
        self.assertEqual(bounds(earlier['FAMILYROOM_FIRE'])['KnobA'], (388, 206, 411, 246))
        self.assertEqual(bounds(later['FAMILYROOM_FIRE'])['KnobA'], (395, 213, 418, 249))
        self.assertEqual(bounds(earlier['FAMILYROOM_FIRE'])['FireA'], (455, 176, 596, 322))
        self.assertEqual(bounds(later['FAMILYROOM_FIRE'])['FireA'], (459, 179, 598, 323))
        self.assertEqual(bounds(earlier['FAMILYROOM_WINDOWA']), {'OpenA': (873, 43, 1024, 228)})
        self.assertEqual(bounds(later['FAMILYROOM_WINDOWA']), {'ClosedA': (855, 57, 1024, 210), 'OpenA': (861, 57, 1024, 154)})
        self.assertEqual(bounds(earlier['FAMILYROOM_LAIR_A']), {'LairA': (151, 291, 180, 322), 'LairB': (144, 290, 188, 322)})
        self.assertEqual(bounds(later['FAMILYROOM_LAIR_A']), {'LairA': (153, 290, 178, 324), 'LairB': (145, 290, 193, 324)})
        self.assertEqual(bounds(earlier['FAMILYROOM_SEAT']), bounds(later['FAMILYROOM_SEAT']))

    def test_watch_fire_plan_numbers(self):
        # GoalWatchFire::Execute stores 0x23 and 0x36 (earlier) or 0x22 and 0x35: the same plans. The earlier plan table
        # still has goToOpenArea at 33, which Petz 5 dropped, so goToSprite is 35 or 34 and metascript 54 or 53; each
        # plan's constructor reads its name from that table.
        for version, base, names, plans in [
                (4, 0x6242a0, {0x21: 'goToOpenArea', 0x23: 'goToSprite', 0x36: 'metascript'}, {'PlanGoToSprite': 0x23, 'PlanMetascript': 0x36}),
                (5, 0x65108c, {0x21: 'goToOpenFullscreenArea', 0x22: 'goToSprite', 0x35: 'metascript'}, {'PlanGoToSprite': 0x22, 'PlanMetascript': 0x35})]:
            exe = self.exe[version]
            self.assertEqual(exe.data(exe.dword(base), 13), b'actNeglected\0')
            for index, name in names.items():
                self.assertEqual(exe.data(exe.dword(base + 4 * index), len(name) + 1), name.encode() + b'\0', (version, index))
            for plan, index in plans.items():
                self.assertEqual(exe.data(exe.address[f'??0{plan}@@QAE@XZ'], 5), b'\xa1' + struct.pack('<I', base + 4 * index), (version, plan))

    def test_background_without_night_picture(self):
        # Petz 5 loads a night (+694) and a dusk (+6a9) picture only when the room sets their flags; RealGoToArea makes
        # the day-and-night controller and RunUpdate runs it only with the night flag; the selector keeps the current
        # picture when the one a phase asks for is missing.
        exe = self.exe[5]
        body = lambda name, size: exe.data(exe.address[name], size)
        load = body('?LoadBackground@DownloadArea@@UAEXXZ', 0x150)
        for part in ('8a8694060000', '89869c060000', '8a86a9060000', '8986a0060000', '898698060000'):
            self.assertIn(bytes.fromhex(part), load)
        self.assertIn(bytes.fromhex('8a839406000084c0740f8b8b9006000085c97405'), body('?RunUpdate@Area@@UAEXXZ', 0x40))
        self.assertIn(bytes.fromhex('8a8694060000'), body('?RealGoToArea@Area@@UAEXXZ', 0x60))
        selector = exe.data(0x4ada10, 0x60)
        self.assertEqual(selector[3:9], bytes.fromhex('8b86a4060000'))
        self.assertIn(bytes.fromhex('8b869c06000085c0740c'), selector)


if __name__ == '__main__':
    unittest.main()
