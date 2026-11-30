"""The Beach of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the Beach shares with the Family Room (Area, AlpoSprite, the shell globals and the filmstrip)
are proven by tests/petz/test_native_restored_family_room_source.py.
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, evidence, flh_groups,
                                             installation, missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: '50e93f25ec6ada55a21804beb9847acc6d2de8486b97f11169c5f33d3fdcfbaf',
           5: '593c2ead49deaaf13713323f5764284aa2b0aca5442c7b618ae118e7e33c3f6b'}
AREA_TABLES = {4: (0x5d50, 77), 5: (0x6d3c, 78)}

# Area_Beach on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields +90c..+92b (the gull
# flag, the wave and sound timers, the cloud direction, the cloud and plane timers, the first two clouds) move by 0x370
# and +930..+93b (the plane, the wave and the Hermit Crab) by 0x36c: Petz 5 puts the entry toy's smart pointer at
# +c6c..+c7b and has no third cloud (the earlier +92c, which gets no rule). The vbase +93c is +ca8; the sizes pushed
# are those of the clouds, the plane and the room.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x3c68: 0x3c60, 0x93c: 0xca8},
             ranges=((0x90c, 0x92b, 0x370), (0x930, 0x93b, 0x36c)), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('push 0x3c74', 'push 0x3c6c'), ('push 0x3c7c', 'push 0x3c74'), ('@@+3c70', '@@+3c68'),
                   ('@@+3c68', '@@+3c60'), ('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+93c', '@@+ca8'),
                   ('sub ecx, 0x2b8', 'sub ecx, 0x1c0'), ('push 0x948', 'push 0xcb4')),
             film=True)
# Area slots called on the room: GetAdjRegion (+48 or +b0) and GetHorizonAt (+6c or +bc), named in test_area_slots.
ADJ_REGION = Rules(slots={0x48: 0xb0})
HORIZON = Rules(slots={0x6c: 0xbc})
# AlpoSprite, as in the Family Room: slots from 0x198 move by -4, the LoadInfo, depth, deletion and filmstrip fields
# (and the Host-relative view of the filmstrip) by -4 or -8.
ALPO = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                     0x7fc: 0x7f4},
             shift=(0x198, -4), film=True)
# The AlpoSprite fields the moving props use: the speed (+3bd8 or +3bd0) and the angle (+3be0 or +3bd8), each a
# double, the host the sprite is in (+3b68 or +3b64), and the same fields seen from the Host sub-object at +3430.
MOTION = Rules(fields={0x3bd8: 0x3bd0, 0x3bdc: 0x3bd4, 0x3be0: 0x3bd8, 0x3be4: 0x3bdc, 0x7a8: 0x7a0, 0x7ac: 0x7a4,
                       0x7b0: 0x7a8, 0x7b4: 0x7ac, 0x3b68: 0x3b64, 0x738: 0x734})
# The clouds (Sprite_Clds: vbase +3c70 or +3c68, 0x3c7c or 0x3c74 bytes) and the plane (Sprite_Plns: +3c68 or +3c60,
# 0x3c74 or 0x3c6c bytes): their own fields move with AlpoSprite's end by -8.
CLASS = Rules(ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)),
              text=(('@@+3c70', '@@+3c68'), ('@@+3c68', '@@+3c60'), ('sub ecx, 0x3c70', 'sub ecx, 0x3c68'),
                    ('sub ecx, 0x3c68', 'sub ecx, 0x3c60'), ('push 0x3c74', 'push 0x3c6c'),
                    ('push 0x3c7c', 'push 0x3c74')))
# The Ocean Wave (Sprite_Wave on the EXE Sprite_Prop; vbase +3cd0 and 0x3cdc bytes in both): Sprite_Prop's fields
# +3c68..+3ca7 move by -4 (Petz 5 adds a byte at +3c60 and leaves +3ca4 unused); the wave's own fields from +3ca8 stay.
PROP = Rules(ranges=((0x3c68, 0x3ca7, -4), (0x838, 0x877, -4)))
# The shell globals (the tick and a cursor value) and the filmstrip object (its frame stack and current frame).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
FILM_OBJECT = Rules(fields={0x14: 0x114, 0x1a: 0x112})
# PetSprite::PushEvent, the earlier +77c and Petz 5's +790, which the wave calls on each pet it touches.
PUSH_EVENT = Rules(slots={0x77c: 0x790})
SKY = ALPO + MOTION + CLASS + SHELL + FILM_OBJECT
SEA = ALPO + MOTION + PROP + SHELL + FILM_OBJECT
NONE = Rules()

# The AlpoSprite and Sprite_Prop fields the Beach adds to the Family Room's.
LAYOUT_EVIDENCE = [
    ('?GetSpeed@AlpoSprite@@UAENXZ', 'dd81d83b0000', '?GetSpeed@AlpoSprite@@UAENXZ', 'dd81d03b0000'),
    ('?GetAngle@AlpoSprite@@UAENXZ', 'dd81e03b0000', '?GetAngle@AlpoSprite@@UAENXZ', 'dd81d83b0000'),
    ('?GetInHostName@AlpoSprite@@QBEPBDXZ', '8b81683b0000', '?GetInHostName@AlpoSprite@@QBEPBDXZ', '8b81643b0000'),
    ('??0Sprite_Prop@@QAE@XZ', '89be683c0000', '??0Sprite_Prop@@QAE@XZ', '89be643c0000'),
    ('??0Sprite_Prop@@QAE@XZ', '899e843c0000', '??0Sprite_Prop@@QAE@XZ', '899e803c0000'),
    ('??0Sprite_Prop@@QAE@XZ', '899ea03c0000', '??0Sprite_Prop@@QAE@XZ', '899e9c3c0000'),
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
    ('Sprite_Wave::RunUpdate', 0x1120, 0x979, 0x1110, 0x991, SEA + PUSH_EVENT, (
        ['F + 0x888 x6', 'F + 4 x13', 'K 0x14 x1', 'K 0x32 x9', 'K 0xe x2'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0x888 x7', 'F + 4 x12', 'K 0x14 x2', 'K 0x2ac x1', 'K 0x32 x8', 'K 0xe x1'])),
    ('Sprite_Wave::Start', 0x1aa0, 0x108, 0x1ab0, 0x94, SEA, (
        ['C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call vslot 0x2b8', 'F + 8 x5', 'K 0x19 x3', 'K 0x1f4 x2', 'K 0x2ac x1', 'K 0x2b8 x1', 'K 2 x2'],
        ['F + 8 x4'])),
    ('Sprite_Clds::Sprite_Clds', 0x1bb0, 0xda, 0x1b50, 0xda, SKY, None),
    ('Sprite_Clds::GetClassID', 0x1c90, 0x5, 0x1c30, 0x5, SKY, None),
    ('Sprite_Clds::virtual true', 0x1ca0, 0x3, 0x1c40, 0x3, SKY, None),
    ('Sprite_Clds::deleting destructor', 0x1cb0, 0x2b, 0x1c50, 0x2b, SKY, None),
    ('Sprite_Clds::Init', 0x1cf0, 0xdb, 0x1c90, 0xdb, SKY, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1', 'K str:\\Art\\Sprites\\Area\\Beach\\Beach_Clouds.flm x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\Beach\\BeachClouds.spr x1'])),
    ('Filmstrip::deleting destructor', 0x1dd0, 0x20, 0x1d70, 0x20, ALPO + CLASS, None),
    ('Sprite_Clds::RunUpdate', 0x1df0, 0xe6, 0x1d90, 0xe9, SKY, (
        ['K ptr:str:PropA x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K ptr:str:Cloud1A x1'])),
    ('Sprite_Clds::Start', 0x1ee0, 0x2a6, 0x1e80, 0x291, SKY + ADJ_REGION, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call vslot 0x2b8', 'K 0x32 x1', 'K 2 x6', 'K 3 x1', 'K ptr:str:PropA x3'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?rand2@@YAHHH@Z]', 'C call dword ptr [imp:?rand2@@YAHHH@Z]', 'K 2 x3', 'K ptr:str:Cloud1A x3'])),
    ('Sprite_Plns::Sprite_Plns', 0x2190, 0xd4, 0x2120, 0xd4, SKY, None),
    ('Sprite_Plns::GetClassID', 0x2270, 0x5, 0x2200, 0x5, SKY, None),
    ('Sprite_Plns::virtual true', 0x2280, 0x3, 0x2210, 0x3, SKY, None),
    ('Sprite_Plns::deleting destructor', 0x2290, 0x2b, 0x2220, 0x2b, SKY, None),
    ('Sprite_Plns::Init', 0x22d0, 0xdb, 0x2260, 0xdb, SKY, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1', 'K str:\\Art\\Sprites\\Area\\Beach\\Beach_Planes.flm x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\Beach\\BeachPlanes.spr x1'])),
    ('Sprite_Plns::RunUpdate', 0x23b0, 0x96, 0x2340, 0x97, SKY, (
        [],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'])),
    ('Sprite_Plns::Start', 0x2450, 0x25b, 0x23e0, 0x27e, SKY + ADJ_REGION, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'F + 0x3c24 x4', 'K ptr:str:PropA x2'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'F + 0x3c24 x5', 'K ptr:str:planeleft x2', 'K ptr:str:planeright x3'])),
    ('Area_Beach::Area_Beach', 0x26b0, 0xf0, 0x2660, 0x120, AREA + SHELL, (
        ['F + 4 x4', 'F + 8 x1', 'K 1 x1'],
        ['F + 0x694 x1', 'F + 0x6a9 x1', 'F + 0x9bc x1', 'F + 0x9bd x1', 'F + 0xc x1', 'F + 0xc6c x1', 'F + 4 x5', 'F + 8 x2', 'K 1 x4', 'K vt:.?AV?$XTSmartPtr@PAVToySprite@@@@+0 x1'])),
    ('Area_Beach::GetIsIndoor', 0x27a0, 0x3, 0x2780, 0x3, AREA + SHELL, None),
    ('Area_Beach::deleting destructor (XSound)', 0x27b0, 0x35, 0x2790, 0x35, AREA + SHELL, (
        ['C call imp:??1DownloadArea@@UAE@XZ'],
        ['C call fn:Area_Beach::~Area_Beach'])),
    ('Area_Beach::RunUpdate', 0x2800, 0x359, 0x2810, 0x373, AREA + SHELL, (
        ['F + 0x368 x6', 'F + 0xc80 x2', 'F + 0xc88 x2', 'F + 0xc9c x1', 'K 0x104 x1', 'K 0x14 x2', 'K 0x32 x1', 'K 0x54 x1', 'K 0x56a x1', 'K 0x64 x16', 'K 0x7e x1', 'K 0x8c x1', 'K 0xb6 x1', 'K 0xe x2', 'K 2 x15', 'K 3 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:rand]', 'F + 0x368 x7', 'F + 0xc80 x4', 'F + 0xc88 x1', 'F + 0xc9c x2', 'F + 1 x1', 'K 0x104 x2', 'K 0x14 x3', 'K 0x32 x2', 'K 0x64 x17', 'K 0x78 x1', 'K 0x7bc x1', 'K 0x80000001 x1', 'K 0xb4 x1', 'K 0xc8 x1', 'K 0xe x1', 'K 0xfffffffe x1', 'K 2 x16'])),
    ('Area_Beach::SetAdjRegion', 0x2b80, 0x106, 0x2ba0, 0x10c, AREA + SHELL, (
        ['K 0x4b x2'],
        ['K 0x23 x1', 'K 0x29 x1', 'K 0x4b x1'])),
    ('Area_Beach::GetWorldBoundary', 0x2c90, 0x1b, 0x2cb0, 0x1b, AREA + SHELL, None),
    ('Area_Beach::RealGoToArea', 0x2cb0, 0x8c, 0x2cd0, 0x8c, AREA + SHELL, (
        ['K 0x1a4 x1', 'K 0x8c x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x258 x1', 'K 0xc8 x1'])),
    ('Area_Beach::RealFillOnce', 0x2d40, 0x69, 0x2d60, 0x38, AREA + SHELL, (
        ['C call vslot 0x20', 'K 0x1b8 x1', 'K 0x244 x1', 'K str:Beach Ball x1'],
        [])),
    ('Area_Beach::InitTempAlpo', 0x2db0, 0x4de, 0x2da0, 0x66d, AREA + ALPO + SHELL + HORIZON, (
        ['C call dword ptr [imp:??0XDLink@@QAE@XZ]', 'C call dword ptr [imp:??0XDLink@@QAE@XZ]', 'F + 0x130 x4', 'F + 0xc x1', 'F + 4 x3', 'F + 8 x1', 'K -1 x3', 'K 0x2ac x1', 'K 1 x6', 'K 2 x14', 'K str:\\Art\\Sprites\\Area\\Beach\\Beach_Waves.flm x1', 'K td:.?AVToySprite@@ x2', 'K td:.?AVXDownload@@ x2'],
        ['C call dword ptr [imp:??0XSmartObject@@QAE@XZ]', 'C call dword ptr [imp:??0XSmartObject@@QAE@XZ]', 'C call dword ptr [imp:?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?MoveAlpoToHere@Oberon@@QBEAAVAlpoSprite@@AAV2@H@Z]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call imp:__RTDynamicCast', 'C call vslot 0x2d8', 'C call vslot 0x38', 'C call vslot 0xbc', 'C call vslot 4', 'F + 0x130 x5', 'F + 0x2ac x2', 'F + 0xc x3', 'F + 0xc6c x1', 'F + 0xc78 x4', 'F + 4 x9', 'F + 8 x6', 'F - 0xfa x1', 'K -1 x4', 'K 0x2ac x2', 'K 0x32 x1', 'K 1 x10', 'K 2 x18', 'K ptr:str:\\Resource\\Toyz\\Beach Ball.toy x1', 'K str:\\Art\\Sprites\\Area\\Beach\\BeachWaves.spr x1', 'K td:.?AVToySprite@@ x3', 'K td:.?AVXDownload@@ x3'])),
    ('Sprite_Wave::deleting destructor', 0x3290, 0x2b, 0x3410, 0x2b, SEA, None),
    ('Sprite_Wave::~Sprite_Wave', 0x32c0, 0x134, 0x3440, 0x134, SEA, None),
    ('unwind destructor 5', 0x3400, 0x3d, 0x3580, 0x3d, NONE, None),
    ('Area_Beach::KillTempAlpo', 0x3440, 0x140, 0x35c0, 0x1ca, AREA + SHELL, (
        ['C call dword ptr [imp:??0XSmartObject@@QAE@XZ]', 'K 1 x6', 'K 2 x1', 'K 3 x1'],
        ['C call dword ptr [imp:??0Match@@QAE@W4EMatch@@@Z]', 'C call imp:__RTDynamicCast', 'C call imp:__RTDynamicCast', 'C call vslot 0x6c', 'F + 0x3b64 x2', 'F + 0xc x1', 'F + 0xc6c x1', 'F + 0xc78 x4', 'F + 4 x4', 'F + 8 x4', 'K 1 x7', 'K 2 x2', 'K td:.?AVAlpoSprite@@ x1', 'K td:.?AVArea@@ x1', 'K td:.?AVHost@@ x2'])),
    ('GetLoadInfo', 0x3580, 0x2c, 0x3790, 0x2c, NONE, None),
    ('GetSprite', 0x35b0, 0xa7, 0x37c0, 0xa7, AREA + SHELL, None),
    ('XDownload::deleting destructor', 0x3670, 0x20, 0x3880, 0x20, NONE, None),
    ('GetFilmstrip', 0x3690, 0x21, 0x38a0, 0x21, ALPO + CLASS, None),
    ('operator new', 0x36c0, 0xf, 0x38d0, 0xf, NONE, None),
    ('crt 1', 0x36d0, 0xd, 0x38e0, 0xd, NONE, None),
    ('GetDLLVersion', 0x36e0, 0x6, 0x38f0, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('helper Wave RunUpdate 1', 0x36f0, 0x2c, 0x3900, 0x2c, NONE, None),
    ('helper Wave RunUpdate 2', 0x3720, 0xae, 0x3930, 0xae, NONE, None),
    ('helper Wave RunUpdate 3', 0x37d0, 0x2c, 0x39e0, 0x2c, NONE, None),
    ('unwind destructor 1', 0x3800, 0x1b, 0x3a10, 0x1b, NONE, None),
    ('helper Wave RunUpdate 4', 0x3820, 0x2c, 0x3a30, 0x2c, NONE, None),
    ('unwind destructor 2', 0x3850, 0x1b, 0x3a60, 0x1b, NONE, None),
    ('helper Wave RunUpdate 5', 0x3870, 0xae, 0x3a80, 0xae, NONE, None),
    ('unwind destructor 3', 0x3920, 0x1b, 0x3b30, 0x1b, NONE, None),
    ('unwind destructor 4', 0x3940, 0x3d, 0x3b50, 0x3d, NONE, None),
    ('XTSmartPtr::slot c', 0x3980, 0x1, 0x3b90, 0x1, NONE, None),
    ('XTSmartPtr::Detach', 0x3990, 0x2f, 0x3ba0, 0x2f, NONE, None),
    ('helper Wave RunUpdate 6', 0x39c0, 0x4b, 0x3bd0, 0x4b, NONE, None),
    ('helper InitTempAlpo', 0x3a10, 0x16, 0x3c20, 0x16, NONE, None),
    ('XTSmartPtr::~XTSmartPtr', 0x3a30, 0x2a, 0x3c40, 0x2a, NONE, None),
    ('XTSmartPtr::deleting destructor', 0x3a60, 0x1f, 0x3cb0, 0x1f, NONE, None),
    ('XTRect::Inset', 0x3a80, 0x2d, 0x3d20, 0x2d, NONE, None),
    ('helper Wave RunUpdate ret 8 1', 0x3ab0, 0x3, 0x3d50, 0x3, NONE, None),
    ('helper Wave RunUpdate 7', 0x3ac0, 0xa1, 0x3d60, 0xa1, NONE, None),
    ('helper Wave RunUpdate ret 8 2', 0x3b70, 0x3, 0x3e10, 0x3, NONE, None),
    ('helper Wave RunUpdate ret 8 3', 0x3b80, 0x3, 0x3e20, 0x3, NONE, None),
    ('helper Wave RunUpdate vector delete', 0x3b90, 0x1d, 0x3e30, 0x1d, NONE, None),
    ('helper Wave RunUpdate 8', 0x3bb0, 0x169, 0x3e50, 0x169, NONE, None),
    ('helper Wave RunUpdate 8.1', 0x3d20, 0x1f, 0x3fc0, 0x1f, NONE, None),
    ('helper Wave RunUpdate 9', 0x3d40, 0x1f0, 0x3fe0, 0x1f0, NONE, None),
    ('helper Wave RunUpdate 9.1', 0x3f30, 0x4d, 0x41d0, 0x4d, NONE, None),
    ('helper Wave RunUpdate 9.2', 0x3f80, 0x3e, 0x4220, 0x3e, NONE, None),
    ('helper Wave RunUpdate 9.3', 0x3fc0, 0x10c, 0x4260, 0x10c, NONE, None),
    ('helper Wave RunUpdate 9.4', 0x40d0, 0x28, 0x4370, 0x28, NONE, None),
    ('helper Wave RunUpdate 8.2', 0x4100, 0x58, 0x43a0, 0x58, NONE, None),
    ('helper Wave RunUpdate 8.3', 0x4160, 0x11, 0x4400, 0x11, NONE, None),
    ('helper Wave RunUpdate 8.4', 0x4180, 0x28, 0x4420, 0x28, NONE, None),
    ('helper Wave RunUpdate 8.5', 0x41b0, 0x37, 0x4450, 0x37, NONE, None),
    ('Sprite_Wave::adjustor Host', 0x41f0, 0xb, 0x44d0, 0xb, SEA, None),
    ('Sprite_Wave::adjustor XSmartObject', 0x4200, 0xb, 0x44e0, 0xb, SEA, None),
    ('Sprite_Plns::adjustor Host', 0x4210, 0xb, 0x44f0, 0xb, SKY, None),
    ('Sprite_Plns::adjustor XSmartObject', 0x4220, 0xb, 0x4500, 0xb, SKY, None),
    ('Area_Beach::adjustor BannerAble', 0x4230, 0xb, 0x44b0, 0xb, AREA + SHELL, None),
    ('Area_Beach::adjustor XSmartObject', 0x4240, 0xb, 0x44c0, 0xb, AREA + SHELL, None),
    ('Filmstrip::adjustor XAbstractDraw', 0x4250, 0x8, 0x4510, 0x8, ALPO + CLASS, None),
    ('Sprite_Clds::adjustor Host', 0x4260, 0xb, 0x4490, 0xb, SKY, None),
    ('Sprite_Clds::adjustor XSmartObject', 0x4270, 0xb, 0x44a0, 0xb, SKY, None),
    ('type_info copy', 0x4280, 0xb, 0x4520, 0xb, NONE, None),
    ('crt type_info', 0x428b, 0x39, 0x452b, 0x39, NONE, None),
    ('crt 2', 0x42c4, 0xab, 0x4564, 0xab, NONE, None),
    ('crt DllMain entry', 0x436f, 0x9d, 0x460f, 0x9d, NONE, None),
    ('crt 3', 0x441e, 0x44, 0x46be, 0x44, NONE, None),
    ('crt 4', 0x4462, 0x20, 0x4702, 0x20, NONE, None),
]
# Only in the earlier module: the stack-trace initializer.
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6)]
# Only in Petz 5's module: the room's destructor, which unlinks the entry toy, and that toy's smart pointer class.
LATER_ONLY = [('Area_Beach::~Area_Beach', 0x27d0, 0x38), ('XTSmartPtr<ToySprite>::slot c', 0x3c70, 0x1),
              ('XTSmartPtr<ToySprite>::Detach', 0x3c80, 0x2f),
              ('XTSmartPtr<ToySprite>::deleting destructor', 0x3cd0, 0x1f),
              ('XTSmartPtr<ToySprite>::~XTSmartPtr', 0x3cf0, 0x2a)]
# Area table: the earlier slot of each own body and its Petz 5 slot (named in test_area_slots).
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0xa4: 0xf0, 0x100: 0x78, 0x110: 0x8c, 0x114: 0x90}
# The other tables of the classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots, AlpoSprite table).
TABLES = [('XTSmartPtr', 0x5634, 4, 0x6624, 4, False), ('Sprite_Clds', 0x569c, 186, 0x668c, 185, True),
          ('Sprite_Clds Host', 0x5668, 12, 0x6658, 12, False), ('Sprite_Clds +364c', 0x5658, 3, 0x6648, 3, False),
          ('Sprite_Clds XSmartObject', 0x5648, 3, 0x6638, 3, False), ('Sprite_Plns', 0x5a28, 186, 0x6a18, 185, True),
          ('Sprite_Plns Host', 0x59f4, 12, 0x69e4, 12, False), ('Sprite_Plns +364c', 0x59e4, 3, 0x69d4, 3, False),
          ('Sprite_Plns XSmartObject', 0x59d4, 3, 0x69c4, 3, False), ('Sprite_Wave', 0x5ee4, 188, 0x6ee8, 187, True),
          ('Sprite_Wave Host', 0x5eb0, 12, 0x6eb4, 12, False), ('Sprite_Wave +364c', 0x5ea0, 3, 0x6ea4, 3, False),
          ('Sprite_Wave XSmartObject', 0x5e90, 3, 0x6e94, 3, False), ('Filmstrip', 0x59b8, 2, 0x69a8, 2, False),
          ('Filmstrip XAbstractDraw', 0x5998, 7, 0x6984, 8, False), ('XDownload', 0x61e8, 2, 0x71e8, 2, False),
          ('Area_Beach XSmartObject', 0x5d24, 3, 0x6d10, 3, False),
          ('Area_Beach BannerAble', 0x5d34, 3, 0x6d20, 3, False), ('Area_Beach XSound', 0x5d44, 2, 0x6d30, 2, False)]
# Slots whose bodies differ: Sprite_Prop::InitProp takes one more argument in Petz 5.
SLOT_CHANGES = {('Sprite_Wave', 0x2dc): (('imp', '?InitProp@Sprite_Prop@@UAEXFPBVXLibraryList@@PBDH_NHH@Z'),
                                         ('imp', '?InitProp@Sprite_Prop@@UAEXFPBVXLibraryList@@PBDH_NHH2@Z'))}
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x5d24, 0x6d10): (0x93c, 0xca8), (0x5d34, 0x6d20): (0x7b4, 0xc18), (0x5d44, 0x6d30): (0x684, 0xae8),
            (0x5648, 0x6638): (0x3c70, 0x3c68), (0x59d4, 0x69c4): (0x3c68, 0x3c60), (0x5e90, 0x6e94): (0x3cd0, 0x3cd0)}


@unittest.skipIf(SKIP, SKIP)
class RestoredBeachSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Beach.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        evidence(self, (self.exe[4], self.exe[5]), LAYOUT_EVIDENCE)
        # Petz 5's Sprite_Prop constructor never writes +3ca4.
        exe = self.exe[5]
        self.assertNotIn(bytes.fromhex('899ea43c0000'), exe.data(exe.address['??0Sprite_Prop@@QAE@XZ'], 0x200))
        # GetSprite builds the room with its constructor in 0x948 or 0xcb4 bytes.
        for version, start, size in [(4, 0x35b0, 0x948), (5, 0x37c0, 0xcb4)]:
            self.assertIn(b'\x68' + struct.pack('<I', size), self.room[version].image[start:start + 0x30])

    def test_module_classes(self):
        # The vbtables the constructors install: (-4, the vbase less 4).
        for version, vbtable, vbase in [(4, 0x5e84, 0x938), (5, 0x6e88, 0xca4)]:
            self.assertEqual(struct.unpack_from('<ii', self.room[version].image, vbtable), (-4, vbase))
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        later_only = {b'.?AVPetz5Filmstrip@@', b'.?AV?$XTSmartPtr@PAVToySprite@@@@'}
        self.assertEqual(self.room[5].type_names() - self.room[4].type_names(), later_only)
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
        # RealGoToArea is the earlier +100 and Petz 5's +78 in both Kitchens; GetAdjRegion (+48, +b0) and GetHorizonAt
        # (+6c, +bc) are slots of both executables' DownloadArea table. The other own slots are named by the Family
        # Room's and the Back Yard's tests.
        for version, table, slot in [(4, 0x4d44, 0x100), (5, 0x5d48, 0x78)]:
            kitchen = Module(installation(version) / 'Resource/Area/Kitchen.env', self.exe[version])
            self.assertEqual(kitchen.slot(table, slot), ('imp', '?RealGoToArea@Area@@UAEXXZ'), version)
        for name, slots in [('?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z', (0x48, 0xb0)),
                            ('?GetHorizonAt@DownloadArea@@UBEHABU?$XTPoint@H@@@Z', (0x6c, 0xbc))]:
            for version, slot in [(4, slots[0]), (5, slots[1])]:
                self.assertIn(name, self.exe[version].slot_names('??_7DownloadArea@@6BHost@@@', slot), (version, name))
        # The sounds play through PlaySoundIndexMaybe, the earlier +12c and Petz 5's +130.
        name = '?PlaySoundIndexMaybe@DownloadArea@@UBE?AVDxSHandle@@H_NHHH@Z'
        self.assertEqual((old[0x12c // 4], new[0x130 // 4]), (('imp', name), ('imp', name)))

    def test_class_slots(self):
        resolve = lambda version, slot: (slot[0], self.names[version][slot[1]]) if slot[0] == 'own' else slot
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
                        self.assertEqual((resolve(4, old), resolve(5, new)), SLOT_CHANGES[(name, slot)])
                        continue
                    self.assertEqual(old[0], new[0], hex(slot))
                    if old[0] == 'imp':
                        self.assertEqual(old[1].replace('@Filmstrip@@', '@Petz5Filmstrip@@'), new[1], hex(slot))
                    else:
                        self.assertEqual(self.names[4][old[1]], self.names[5][new[1]], hex(slot))
        # Petz5Filmstrip's drawing table has one more slot, GetDepth; Petz 5's entry toy has a smart pointer table.
        self.assertEqual(self.room[5].slot(0x6984, 0x1c), ('imp', '?GetDepth@Petz5Filmstrip@@UBEHXZ'))
        for slot, routine in [(0x0, 'XTSmartPtr<ToySprite>::Detach'), (0x8, 'XTSmartPtr<ToySprite>::deleting destructor'),
                              (0xc, 'XTSmartPtr<ToySprite>::slot c')]:
            kind, body = self.room[5].slot(0x6e78, slot)
            self.assertEqual((kind, self.names[5][body]), ('own', routine))

    def test_pet_slots(self):
        # The wave's call on the pet, by name in both executables' PetSprite tables.
        for old, new in PUSH_EVENT.slots.items():
            names = (self.exe[4].slot_names('??_7PetSprite@@6BXSound@@@', old)
                     & self.exe[5].slot_names('??_7PetSprite@@6BXSound@@@', new))
            self.assertIn('?PushEvent@PetSprite@@UAEXW4EventName@@PAVAlpoSprite@@1@Z', names, hex(old))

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

    def test_name_tables(self):
        # The group names the clouds and the plane index (the earlier PropA to PropD; Petz 5's planeright and
        # planeleft, followed by the shells), the four shells, and Petz 5's entry toys, one of which InitTempAlpo loads
        # on every entry. The earlier module names no Stick.
        tables = [(4, 0x8150, ['PropA', 'PropB', 'PropC', 'PropD', 'Green Shell']),
                  (4, 0x8160, ['Green Shell', 'Purple Shell', 'Red Shell', 'White Shell']),
                  (5, 0x914c, ['planeright', 'planeleft', 'Green Shell']),
                  (5, 0x9154, ['Green Shell', 'Purple Shell', 'Red Shell', 'White Shell']),
                  (5, 0x9164, ['\\Resource\\Toyz\\Beach Ball.toy', '\\Resource\\Toyz\\Fish Bone.toy',
                               '\\Resource\\Toyz\\Stick.toy'])]
        for version, table, names in tables:
            room = self.room[version]
            self.assertEqual([room.cstring(room.dword(table + 4 * k) - room.base) for k in range(len(names))], names,
                             (version, hex(table)))
        self.assertNotIn(b'Stick', self.room[4].raw[:0x9000])

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 27)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('SRF', 'BEACH'), ('TXT', 'SOUNDS_AREA_BEACH'), ('BMP', 'ICON_BEACH'), (10, 1003), (6, 1), (6, 63),
                    *waves]:
            self.assertEqual(old[key], new[key], key)
        self.assertEqual(old[(10, 1003)][4:14], b'Area_Beach')
        self.assertEqual(struct.unpack_from('<II', old[(10, 1003)], 0x44), (5002, 1))
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day, night and rain picture.
        for version, name, depth in [(4, 'BEACH', 8), (5, 'BEACH', 24), (5, 'BEACHN', 24), (5, 'BEACHR', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertNotIn(('BMP', 'BEACHN'), old)
        self.assertNotIn(('BMP', 'BEACHR'), old)
        # Banner events: the same two rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        earlier, later = rows(old[('TXT', 'BEVENT_BEACH')]), rows(new[('TXT', 'BEVENT_BEACH')])
        self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later])
        self.assertEqual([row[0] for row in later], [b'133', b'134'])
        self.assertTrue(earlier[0][0].startswith(b"Petz don't need sunscreen"))
        self.assertTrue(earlier[1][0].startswith(b'Collect shells off the Beach'))
        self.assertEqual(new[('TXT', 'ABOUT_BEACH')], b'713\r\n714\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_BEACH')].startswith(b'The beach is so relaxing'))

    def test_own_answers(self):
        # Both rooms answer outdoors (false) themselves and inherit Area's mice, cockroaches and climbable walls;
        # GetWorldBoundary raises Area's top by 1000.
        for version, indoor, boundary in [(4, 0x27a0, 0x2c90), (5, 0x2780, 0x2cb0)]:
            image = self.room[version].image
            self.assertEqual(image[indoor:indoor + 3], b'\x32\xc0\xc3')
            self.assertIn(bytes.fromhex('0518fcffff'), image[boundary:boundary + 0x1b])

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        earlier = {name: flh_groups(old[('FLH', name)]) for kind, name in old if kind == 'FLH'}
        later = {name: spr_groups(new[('SPR', name)]) for kind, name in new if kind == 'SPR'}
        self.assertEqual({name for kind, name in old if kind == 'FLM'}, set(earlier))
        self.assertEqual(earlier, {
            'BEACH_CLOUDS': [('PropA', 30, (4, 4, 197, 63)), ('PropB', 24, (3, 5, 128, 42)), ('PropC', 16, (2, 3, 65, 14))],
            'BEACH_PLANES': [('PropA', 1, (0, 0, 32, 17)), ('PropB', 1, (0, 0, 32, 20)), ('PropC', 1, (0, 0, 32, 17)),
                             ('PropD', 1, (0, 0, 32, 20))],
            'BEACH_WAVES': [('PropA', 37, (107, 757, 216, 768)), ('PropB', 34, (0, 0, 0, 0))]})
        self.assertEqual(later, {
            'BEACHCLOUDS': [('Cloud1A', 15, (6, 4, 127, 87)), ('Cloud2A', 15, (5, 0, 157, 88))],
            'BEACHPLANES': [('planeleft', 1, (3, 2, 53, 27)), ('planeright', 1, (7, 2, 57, 27))],
            'BEACHWAVES': [('PropA', 31, (0, 0, 0, 0))]})


if __name__ == '__main__':
    unittest.main()
