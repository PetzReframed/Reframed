"""The Back Yard of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the Back Yard shares with the Family Room (Area, AlpoSprite, the shell globals and the pet's goal
slots) are proven by tests/petz/test_native_restored_family_room_source.py.
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, evidence, flh_groups,
                                             installation, missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: 'c418c559d9f9d804364ac5f3ab0ba9b681bd7a75995ee89134177e0899b7c5ad',
           5: '0b1f5bb6861adaca9ed4e721a206ffd60b17682861d34bfc69c842b4bafbe459'}
AREA_TABLES = {4: (0x5f68, 77), 5: (0x6a20, 80)}

# Area_BackYard on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields +90c..+957 (the
# blinds, the three leaves, the ambient sounds and the flower check) move by 0x360. Petz 5 puts its host's smart
# pointer and state at +cb8..+cd3, so the four script stamps +958..+967 are the first four of Petz 5's eight at +cd4,
# and the vbase +968 is +cf4. The Area table slot of PlaySoundIndexMaybe is +12c or +130.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x3c68: 0x3c60, 0x968: 0xcf4},
             ranges=((0x90c, 0x957, 0x360), (0x958, 0x967, 0x37c)), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('push 0x3c74', 'push 0x3c6c'), ('@@+3c68', '@@+3c60'), ('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'),
                   ('@@+968', '@@+cf4'), ('sub ecx, 0x2e4', 'sub ecx, 0x20c'), ('push 0x974', 'push 0xd00')),
             film=True)
# AlpoSprite, as in the Family Room: slots from 0x198 move by -4, the LoadInfo, depth, deletion and filmstrip fields
# (and the Host-relative view of the filmstrip) by -4 or -8.
ALPO = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                     0x7fc: 0x7f4},
             shift=(0x198, -4), film=True)
# The EXE classes with a local table (Sprite_Lair, Sprite_Util): their own fields move with AlpoSprite's end by -8.
# Sprite_Prop keeps its vbase +3ca8 and needs no rule of its own.
EXE_SPRITE = ALPO + Rules(ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)),
                          text=(('@@+3c68', '@@+3c60'), ('sub ecx, 0x3c68', 'sub ecx, 0x3c60')))
# The pet the goal works on: its virtual slots by name (test_pet_slots) and its fields (test_layout_values).
GOAL = Rules(fields={0x369a: 0x3696, 0x3d54: 0x3d50, 0x3e08: 0x3e04, 0x4904: 0x4900, 0x3ce8: 0x3ce0},
             slots={0x1e8: 0x1e4, 0x2f0: 0x2ec, 0x304: 0x300, 0x45c: 0x47c, 0x460: 0x480, 0x7d8: 0x7e8, 0x7e0: 0x7f0,
                    0x7e4: 0x7f4, 0x3a4: 0x3a0, 0x414: 0x410, 0x418: 0x414},
             text=((', 0x369a', ', 0x3696'),))
# The pet PatchDownloadedScripts reads, and the Area slot the goal's Execute calls (PatchDownloadedScripts).
PET = Rules(fields={0x3d54: 0x3d50, 0x3e10: 0x3e0c})
AREA_CALL = Rules(slots={0xa8: 0x11c})
# The shell globals (the tick and a cursor value).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
NONE = Rules()

# The pet fields the Back Yard adds to the Family Room's: the goal field +3ce8 and a flag +3e10.
LAYOUT_EVIDENCE = [
    ('?UpdateGoals@GoalManager@@UAEXXZ', '3b81e83c0000', '?UpdateGoals@GoalManager@@UAEXXZ', '3b81e03c0000'),
    ('?DoBasketClipping@PetSprite@@UAEX_N@Z', 'c686103e000000', '?DoBasketClipping@PetSprite@@UAEX_N@Z', 'c6860c3e000000'),
]

# (pairing name, earlier rva, length, Petz 5 rva, length, layout rules, None for an identical body or the sorted
# skeleton entries the earlier body has and Petz 5's has not, then the reverse).
ROUTINES = [
    ('Area_BackYard::RunUpdate', 0x15f0, 0x981, 0x1b00, 0xc0f, AREA + SHELL + ALPO, (
        ['C call edi', 'C call edi', 'C call fn:helper RunUpdate ret 8 3', 'C call fn:helper RunUpdate vector append 1', 'C call fn:helper RunUpdate vector append 2', 'C call fn:helper RunUpdate vector append 3', 'C call fn:helper RunUpdate vector delete', 'C call vslot 0x2dc', 'C call vslot 0x2dc', 'C call vslot 0x2dc', 'C call vslot 0x2dc', 'F + 0x10 x1', 'F + 0x368 x6', 'F + 0xc70 x4', 'F + 0xc74 x4', 'F + 0xc78 x4', 'K 0x14 x2', 'K 0x19 x1', 'K 0x32 x1', 'K 0x70 x2', 'K 0x9a x1', 'K 0xe x1', 'K 0xffffffff x1', 'K 1 x16', 'K 2 x69', 'K 3 x11'],
        ['C call dword ptr [imp:?Append@AdjMatch@@QAEXW4EAdj@@W4ETest@@H@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call ebx', 'C call ebx', 'C call fn:helper RunUpdate 1760', 'C call fn:helper RunUpdate 1760', 'C call fn:helper RunUpdate 1760', 'C call fn:helper RunUpdate 3f00', 'C call vslot 0x138', 'C call vslot 0x2c', 'C call vslot 0x2c', 'C call vslot 0x2c', 'F + 0x10 x4', 'F + 0x220 x3', 'F + 0x368 x11', 'F + 0x3c24 x12', 'F + 0xc70 x2', 'F + 0xc74 x2', 'F + 0xc78 x2', 'F + 0xcc4 x1', 'F + 1 x1', 'F - 1 x3', 'K 0x14 x4', 'K 0x19 x5', 'K 0x32 x2', 'K 0xa0 x2', 'K 0xdc x1', 'K 0xffffffff x4', 'K 1 x15', 'K 2 x72', 'K 3 x14', 'K str:PropAd x3', 'K str:PropAn x3'])),
    ('Area_BackYard::RealFillOnce', 0x2980, 0x69, 0x2f90, 0x15f, AREA, (
        ['K 0x14a x1', 'K 0x1a4 x1', 'K 0x244 x1', 'K 0x5a x1', 'K 1 x1', 'K 2 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call fn:XTRect::Inset', 'C call vslot 0xbc', 'F + 0x2ac x1', 'F + 0xc x1', 'F + 4 x1', 'F + 8 x1', 'F - 0xfa x1', 'K -0x32 x2', 'K 0x2ac x1', 'K 1 x3', 'K 2 x5'])),
    ('Area_BackYard::GetIsIndoor', 0x3020, 0x3, 0x1a50, 0x3, AREA, None),
    ('Area_BackYard::SetAdjRegion', 0x1f80, 0x418, 0x2730, 0x289, AREA, (
        ['C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'F + 0x668 x22', 'K 0x104 x3', 'K 0x115 x1', 'K 0x118 x5', 'K 0x12c x1', 'K 0x145 x4', 'K 0x146 x2', 'K 0x15f x1', 'K 0x190 x1', 'K 0x1a0 x2', 'K 0x1a9 x1', 'K 0x1aa x1', 'K 0x1c7 x2', 'K 0x1d4 x3', 'K 0x1d6 x1', 'K 0x1e6 x1', 'K 0x1f4 x1', 'K 0x21d x2', 'K 0x246 x2', 'K 0x26c x2', 'K 0x2bc x3', 'K 0x2d0 x1', 'K 0x300 x2', 'K 0x31b x1', 'K 0x31c x1', 'K 0x32 x2', 'K 0x371 x1', 'K 0x384 x1', 'K 0x3b6 x2', 'K 0x3c4 x1', 'K 0x400 x2', 'K 0x4b x2', 'K 0x4c x1', 'K 0x68 x7', 'K 0x93 x1', 'K 0x9c x7', 'K 0xa3 x4', 'K 0xad x1', 'K 0xc8 x1', 'K 0xd0 x1', 'K 0xdd x1', 'K 0xf0 x1', 'K 0xff x1'],
        ['F + 0x668 x14', 'K 0x118 x4', 'K 0x13b x2', 'K 0x154 x2', 'K 0x1a0 x1', 'K 0x1a9 x3', 'K 0x1e x1', 'K 0x2e4 x1', 'K 0x300 x3', 'K 0x320 x1', 'K 0x37a x1', 'K 0x398 x1', 'K 0x400 x3', 'K 0x68 x8', 'K 0x9c x1', 'K 0xd0 x3', 'K 0xfa x1'])),
    ('Area_BackYard::GetHasMice', 0x3030, 0x3, 0x1a60, 0x3, AREA, None),
    ('Area_BackYard::GetWorldBoundary', 0x23a0, 0x1b, 0x29c0, 0x1b, AREA, None),
    ('Area_BackYard::PatchDownloadedScripts', 0x2d10, 0x1cf, 0x37a0, 0x1cf, AREA + PET, (
        ['K 4 x4'],
        ['K 4 x3', 'K 8 x1'])),
    ('Area_BackYard::RealInitArea', 0x23c0, 0x53b, 0x29e0, 0x52c, AREA + SHELL + ALPO, (
        ['F + 0xcd8 x1', 'F + 0xcdc x1', 'F + 0xce0 x1', 'K 0x2a3 x1', 'K 0x2fd x1', 'K 0x4e93 x1', 'K 0x5a x5', 'K 0x69 x1', 'K 0x690 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x371 x1', 'K 0x390 x1', 'K 0x4e91 x1', 'K 0x4f x1', 'K 0x5a x4', 'K 0x5f x1', 'K 0x960 x1', 'K 8 x1'])),
    ('Area_BackYard::InitTempAlpo', 0x29f0, 0x23d, 0x30f0, 0x373, AREA, (
        ['C call dword ptr [imp:??0Sprite_Prop@@QAE@XZ]', 'C call dword ptr [imp:??0Sprite_Prop@@QAE@XZ]', 'C call dword ptr [imp:??0Sprite_Prop@@QAE@XZ]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call vslot 0x2d8', 'C call vslot 0x2d8', 'C call vslot 0x2d8', 'F + 0x3ca8 x4', 'F + 0xc70 x2', 'F + 0xc74 x2', 'F + 0xc78 x2', 'K 0x1a4 x1', 'K 0x3cb4 x4', 'K 0x3e8 x4', 'K 0x8c x1', 'K 1 x6', 'K 2 x5', 'K eh:4 x1', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Blinds.flm x1', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Leaf_A.flm x1', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Leaf_B.flm x1', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Leaf_C.flm x1', 'K vt:.?AVSprite_Prop@@+0 x4', 'K vt:.?AVSprite_Prop@@+364c x4', 'K vt:.?AVSprite_Prop@@+3ca8 x4'],
        ['C call dword ptr [imp:??0AlpoSprite@@QAE@XZ]', 'C call dword ptr [imp:??0AlpoSprite@@QAE@XZ]', 'C call dword ptr [imp:??0AlpoSprite@@QAE@XZ]', 'C call fn:Sprite_BackyardProp::InitArt', 'C call fn:Sprite_BackyardProp::InitArt', 'C call fn:Sprite_BackyardProp::InitArt', 'F + 0x130 x6', 'F + 0x3430 x3', 'F + 0x3434 x3', 'F + 0x3665 x3', 'F + 0x3667 x3', 'F + 0x3668 x3', 'F + 0x3669 x3', 'F + 0x366a x3', 'F + 0x3c60 x3', 'F + 0x3ca8 x1', 'F + 0xc70 x1', 'F + 0xc74 x1', 'F + 0xc78 x1', 'F + 4 x6', 'F + 8 x3', 'K 0x258 x1', 'K 0x3c6c x3', 'K 0x3cb4 x1', 'K 0x3e8 x1', 'K 0xc8 x1', 'K 0xffff3cb0 x3', 'K 1 x7', 'K 2 x3', 'K 4 x2', 'K 5 x1', 'K 6 x1', 'K data:d0feffff x3', 'K data:fcffffff x3', 'K eh:7 x1', 'K str:PropAd x3', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Blinds.spr x1', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Leaf_A.spr x1', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Leaf_B.spr x1', 'K str:\\Art\\Sprites\\Area\\BackYard\\BackYard_Leaf_C.spr x1', 'K vt:.?AVSprite_BackyardProp@@+0 x3', 'K vt:.?AVSprite_BackyardProp@@+3430 x3', 'K vt:.?AVSprite_BackyardProp@@+364c x3', 'K vt:.?AVSprite_BackyardProp@@+3c60 x3', 'K vt:.?AVSprite_Prop@@+0 x1', 'K vt:.?AVSprite_Prop@@+364c x1', 'K vt:.?AVSprite_Prop@@+3ca8 x1'])),
    ('Area_BackYard::KillTempAlpo', 0x2c60, 0x28, 0x34a0, 0x61, AREA, (
        ['F + 0xc6c x1', 'K 1 x1', 'K 4 x2'],
        ['C call vslot 0', 'C call vslot 0', 'C call vslot 0', 'F + 0xc6c x2', 'F + 0xc70 x2', 'F + 0xc74 x2', 'F + 0xc78 x2', 'K 1 x4'])),
    ('Area_BackYard::deleting destructor (XSound)', 0x3060, 0x35, 0x1a70, 0x35, AREA, (
        ['C call imp:??1DownloadArea@@UAE@XZ'],
        ['C call fn:Area_BackYard::~Area_BackYard'])),
    ('Area_BackYard::adjustor BannerAble', 0x3950, 0xb, 0x4390, 0xb, AREA, None),
    ('Area_BackYard::adjustor XSmartObject', 0x3960, 0xb, 0x43a0, 0xb, AREA, None),
    ('Area_BackYard::unreferenced RunLeaves', 0x2c90, 0x7e, 0x3510, 0x284, AREA, (
        ['C call vslot 0x2dc', 'C call vslot 0x2dc', 'C call vslot 0x2dc', 'F + 0xc70 x2', 'F + 0xc74 x2', 'F + 0xc78 x2', 'K 2 x3', 'K 3 x3'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call dword ptr [imp:?JumpCut@Petz5Filmstrip@@QAEXF@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call vslot 0x2c', 'C call vslot 0x2c', 'C call vslot 0x2c', 'F + 0x10 x3', 'F + 0x220 x3', 'F + 0x3c24 x12', 'F + 0xc70 x1', 'F + 0xc74 x1', 'F + 0xc78 x1', 'F - 1 x1', 'K 0xffffffff x3', 'K 1 x3', 'K 2 x6', 'K 3 x6', 'K str:PropAd x3', 'K str:PropAn x3'])),
    ('GoalDistantDogBarking::deleting destructor', 0x11b0, 0x1f, 0x11a0, 0x1f, NONE, None),
    ('GoalDistantDogBarking::Execute', 0x1520, 0xcf, 0x1520, 0xcf, GOAL + AREA_CALL, (
        ['K 0x36 x1'],
        ['K 0x35 x1'])),
    ('GoalDistantDogBarking::Clone', 0x1150, 0x57, 0x1140, 0x57, NONE, None),
    ('GoalDistantDogBarking::Filter', 0x1200, 0x316, 0x11f0, 0x321, GOAL + SHELL + ALPO, (
        ['K 0xffffffff x2'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0xffffffff x1'])),
    ('GoalDistantDogBarking::~GoalDistantDogBarking', 0x11d0, 0xc, 0x11c0, 0xc, NONE, None),
    ('GoalDistantDogBarking::GoalDistantDogBarking', 0x1120, 0x29, 0x1110, 0x29, NONE, (
        ['K 0x4e93 x1'],
        ['K 0x4e91 x1'])),
    ('GoalDistantDogBarking copy constructor', 0x11e0, 0x1a, 0x11d0, 0x1a, NONE, None),
    ('XTSmartPtr::Detach', 0x3410, 0x2f, 0x3de0, 0x2f, NONE, None),
    ('XTSmartPtr::deleting destructor', 0x34c0, 0x1f, 0x3e90, 0x1f, NONE, None),
    ('XTSmartPtr::slot c', 0x3400, 0x1, 0x3dd0, 0x1, NONE, None),
    ('XTSmartPtr::~XTSmartPtr', 0x3490, 0x2a, 0x3e60, 0x2a, NONE, None),
    ('Sprite_Util::deleting destructor', 0x2950, 0x2c, 0x2f60, 0x2c, EXE_SPRITE, None),
    ('Sprite_Util::adjustor Host', 0x3970, 0xb, 0x4360, 0xb, EXE_SPRITE, None),
    ('Sprite_Util::adjustor XSmartObject', 0x3980, 0xb, 0x4370, 0xb, EXE_SPRITE, None),
    ('Sprite_Lair::deleting destructor', 0x2920, 0x2c, 0x2f30, 0x2c, EXE_SPRITE, None),
    ('Sprite_Lair::adjustor Host', 0x3930, 0xb, 0x4340, 0xb, EXE_SPRITE, None),
    ('Sprite_Lair::adjustor XSmartObject', 0x3940, 0xb, 0x4350, 0xb, EXE_SPRITE, None),
    ('Sprite_Prop::deleting destructor', 0x2c30, 0x2c, 0x3470, 0x2c, ALPO, None),
    ('Sprite_Prop::adjustor Host', 0x3990, 0xb, 0x43b0, 0xb, ALPO, None),
    ('Sprite_Prop::adjustor XSmartObject', 0x39a0, 0xb, 0x43c0, 0xb, ALPO, None),
    ('Ledge::deleting destructor', 0x2900, 0x20, 0x2f10, 0x20, NONE, None),
    ('XDownload::deleting destructor', 0x3040, 0x20, 0x3c70, 0x20, NONE, None),
    ('GetLoadInfo', 0x2ee0, 0x2c, 0x3b80, 0x2c, NONE, None),
    ('GetSprite', 0x2f10, 0xfa, 0x3bb0, 0xa7, AREA, (
        ['C call dword ptr [imp:??0DownloadArea@@QAE@XZ]', 'F + 0xc18 x1', 'F + 0xcf4 x1', 'F + 4 x4', 'F + 8 x1', 'K data:fcffffff x1', 'K vt:.?AVArea_BackYard@@+0 x1', 'K vt:.?AVArea_BackYard@@+ae8 x1', 'K vt:.?AVArea_BackYard@@+c18 x1', 'K vt:.?AVArea_BackYard@@+cf4 x1'],
        ['C call fn:Area_BackYard::Area_BackYard', 'K 1 x1'])),
    ('GetFilmstrip', 0x30b0, 0x21, 0x3c90, 0x21, ALPO, None),
    ('GetDLLVersion', 0x3100, 0x6, 0x3ce0, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('CRect::CRect', 0x34e0, 0x20, 0x3eb0, 0x20, NONE, None),
    ('helper Filter', 0x3440, 0x4b, 0x3e10, 0x4b, NONE, None),
    ('helper RealInitArea 1', 0x3510, 0xa1, 0x3f20, 0xa1, NONE, None),
    ('helper RealInitArea 2', 0x35c0, 0x8e, 0x3fd0, 0x8e, NONE, None),
    ('helper RealInitArea 3', 0x3650, 0x11, 0x4060, 0x11, NONE, None),
    ('helper PatchDownloadedScripts', 0x36b0, 0x169, 0x40c0, 0x169, NONE, None),
    ('helper PatchDownloadedScripts 1', 0x3820, 0x1f, 0x4230, 0x1f, NONE, None),
    ('helper PatchDownloadedScripts 2', 0x3840, 0x58, 0x4250, 0x58, NONE, None),
    ('helper PatchDownloadedScripts 3', 0x38a0, 0x11, 0x42b0, 0x11, NONE, None),
    ('helper PatchDownloadedScripts 4', 0x38c0, 0x28, 0x42d0, 0x28, NONE, None),
    ('helper PatchDownloadedScripts 5', 0x38f0, 0x37, 0x4300, 0x37, NONE, None),
    ('helper RunUpdate vector constructor 1', 0x32e0, 0x2c, 0x3d60, 0x2c, NONE, None),
    ('helper RunUpdate vector constructor 2', 0x3110, 0x2c, 0x3cf0, 0x2c, NONE, None),
    ('helper RunUpdate vector delete', 0x3690, 0x1d, 0x40a0, 0x1d, NONE, None),
    ('helper RunUpdate ret 8 1', 0x3680, 0x3, 0x4090, 0x3, NONE, None),
    ('helper RunUpdate ret 8 2', 0x3670, 0x3, 0x4080, 0x3, NONE, None),
    ('unreferenced vector destructor 1', 0x3140, 0x1b, 0x3d20, 0x1b, NONE, None),
    ('unreferenced vector destructor 2', 0x3210, 0x1b, 0x3d40, 0x1b, NONE, None),
    ('unreferenced vector destructor 3', 0x3310, 0x1b, 0x3d90, 0x1b, NONE, None),
    ('unreferenced vector destructor 4', 0x33e0, 0x1b, 0x3db0, 0x1b, NONE, None),
    ('crt 1', 0x30f0, 0xd, 0x3cd0, 0xd, NONE, None),
    ('crt type_info', 0x39cb, 0x2d, 0x440b, 0x2d, NONE, None),
    ('crt 2', 0x39fe, 0xab, 0x4444, 0xab, NONE, None),
    ('crt DllMain entry', 0x3aa9, 0x9d, 0x44ef, 0x9d, NONE, None),
    ('crt 3', 0x3b58, 0x44, 0x459e, 0x44, NONE, None),
    ('crt 4', 0x3b9c, 0x20, 0x45e2, 0x20, NONE, None),
    ('static initializer 1', 0x1010, 0x17, 0x1000, 0x17, NONE, None),
    ('static initializer 2', 0x1030, 0x17, 0x1020, 0x17, NONE, None),
    ('static initializer 3', 0x1050, 0x17, 0x1040, 0x17, NONE, None),
    ('static initializer 4', 0x1070, 0x13, 0x1060, 0x13, NONE, None),
    ('static initializer 5', 0x1090, 0x13, 0x1080, 0x13, NONE, None),
    ('static initializer 6', 0x10b0, 0x13, 0x10a0, 0x13, NONE, None),
    ('static initializer 7', 0x10d0, 0x13, 0x10c0, 0x13, NONE, None),
    ('vector constructor iterator', 0x10f0, 0x2a, 0x10e0, 0x2a, NONE, None),
    ('operator new', 0x30e0, 0xf, 0x3cc0, 0xf, NONE, None),
    ('type_info copy', 0x39c0, 0xb, 0x4400, 0xb, NONE, None),
]
# Only in the earlier module: the stack-trace initializer and the flower check's own vector helpers (Petz 5 calls
# AdjMatch::Append instead).
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('helper RunUpdate vector append 1', 0x3160, 0xae),
                ('helper RunUpdate vector append 2', 0x3230, 0xae), ('helper RunUpdate vector append 3', 0x3330, 0xae),
                ('helper RunUpdate ret 8 3', 0x3500, 0x3)]
# Only in Petz 5's module: the room's constructor and destructor, its host, the leaf class Sprite_BackyardProp with the
# Petz5Filmstrip table, RunUpdate's two helpers and RealFillOnce's rectangle helper.
LATER_ONLY = [
    ('Area_BackYard::Area_BackYard', 0x1960, 0xe9), ('Area_BackYard::~Area_BackYard', 0x1ab0, 0x38),
    ('Area_BackYard::RealExitArea', 0x2710, 0x15), ('Area_BackYard::MakeHostCharacter', 0x3970, 0xe5),
    ('Area_BackYard::KillHostCharacter', 0x3a60, 0x8c), ('Area_BackYard::SetHostCharacterInfo', 0x3af0, 0x8d),
    ('Sprite_BackyardProp::Sprite_BackyardProp', 0x15f0, 0xd5), ('Sprite_BackyardProp::GetClassID', 0x16d0, 0x5),
    ('Sprite_BackyardProp::deleting destructor', 0x16e0, 0x2b), ('Sprite_BackyardProp::RunUpdate', 0x1720, 0x1d),
    ('Sprite_BackyardProp::Draw', 0x1740, 0x1d), ('Sprite_BackyardProp::InitArt', 0x1830, 0x110),
    ('Sprite_BackyardProp::adjustor Host', 0x43d0, 0xb), ('Sprite_BackyardProp::adjustor XSmartObject', 0x43e0, 0xb),
    ('Filmstrip::deleting destructor', 0x1940, 0x20), ('Filmstrip::adjustor XAbstractDraw', 0x4380, 0x8),
    ('helper RunUpdate 1760', 0x1760, 0xc7), ('helper RunUpdate 3f00', 0x3f00, 0x1f), ('XTRect::Inset', 0x3ed0, 0x2d),
]
# Area table: the earlier slot of each own body and its Petz 5 slot (named in test_area_slots); Petz 5's own extras.
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0x9c: 0xe8, 0xa4: 0xf0, 0xa8: 0x11c, 0xc4: 0x30, 0x110: 0x8c,
            0x114: 0x90}
LATER_OWN = {0x7c: 'Area_BackYard::RealExitArea', 0xf8: 'Area_BackYard::SetHostCharacterInfo',
             0x138: 'Area_BackYard::MakeHostCharacter', 0x13c: 'Area_BackYard::KillHostCharacter'}
# The other tables of the classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots, AlpoSprite table).
TABLES = [('GoalDistantDogBarking', 0x55dc, 4, 0x665c, 4, False), ('XTSmartPtr', 0x55f0, 4, 0x6670, 4, False),
          ('Sprite_Util', 0x5624, 183, 0x6b8c, 182, True), ('Sprite_Lair', 0x5924, 185, 0x6e88, 184, True),
          ('Sprite_Prop', 0x5c3c, 188, 0x719c, 187, True), ('Sprite_Util +364c', 0x5614, 3, 0x6b7c, 3, False),
          ('Sprite_Lair +364c', 0x5914, 3, 0x6e78, 3, False), ('Sprite_Prop +364c', 0x5c2c, 3, 0x718c, 3, False),
          ('Sprite_Util XSmartObject', 0x5604, 3, 0x6b6c, 3, False),
          ('Sprite_Lair XSmartObject', 0x5904, 3, 0x6e68, 3, False),
          ('Sprite_Prop XSmartObject', 0x5c1c, 3, 0x717c, 3, False), ('Ledge', 0x5c0c, 3, 0x716c, 3, False),
          ('XDownload', 0x5f30, 2, 0x748c, 2, False), ('Area_BackYard XSmartObject', 0x5f3c, 3, 0x69f4, 3, False),
          ('Area_BackYard XSound', 0x5f4c, 2, 0x6a14, 2, False), ('Area_BackYard BannerAble', 0x5f58, 3, 0x6a04, 3, False)]
# Slots whose bodies differ: Sprite_Prop::InitProp takes one more argument in Petz 5.
SLOT_CHANGES = {('Sprite_Prop', 0x2dc): (('imp', '?InitProp@Sprite_Prop@@UAEXFPBVXLibraryList@@PBDH_NHH@Z'),
                                         ('imp', '?InitProp@Sprite_Prop@@UAEXFPBVXLibraryList@@PBDH_NHH2@Z'))}
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x5f3c, 0x69f4): (0x968, 0xcf4), (0x5f4c, 0x6a14): (0x684, 0xae8), (0x5f58, 0x6a04): (0x7b4, 0xc18),
            (0x5604, 0x6b6c): (0x3c68, 0x3c60), (0x5904, 0x6e68): (0x3c68, 0x3c60), (0x5c1c, 0x717c): (0x3ca8, 0x3ca8)}


@unittest.skipIf(SKIP, SKIP)
class RestoredBackYardSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Back Yard.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        evidence(self, (self.exe[4], self.exe[5]), LAYOUT_EVIDENCE)
        # The earlier GetSprite builds the room inline in 0x974 bytes, Petz 5's allocates 0xd00 for its constructor.
        for version, start, size in [(4, 0x2f10, 0x974), (5, 0x3bb0, 0xd00)]:
            self.assertIn(b'\x68' + struct.pack('<I', size), self.room[version].image[start:start + 0x40])

    def test_module_classes(self):
        for version, vbase in [(4, 0x964), (5, 0xcf0)]:
            table, slots = AREA_TABLES[version]
            self.assertEqual(struct.unpack_from('<ii', self.room[version].image, table + 4 * slots), (-4, vbase))
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        later_only = {b'.?AVPetz5Filmstrip@@', b'.?AVSprite_BackyardProp@@', b'.?AVXAbstractDraw@@'}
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
        # DownloadArea::RealExitArea and SetHostCharacterInfo, which Petz 5's room overrides.
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new) + ['?RealExitArea@DownloadArea@@UAEXXZ',
                                                 '?SetHostCharacterInfo@DownloadArea@@UAEXPAVPetSprite@@@Z']))
        # Own slots are named where both Kitchens import them; RunUpdate is slot 8 of both executables' DownloadArea
        # table. The other own slots are named by the Family Room's test.
        for version in (4, 5):
            self.assertEqual(self.exe[version].slot_names('??_7DownloadArea@@6BHost@@@', 0x8), {'?RunUpdate@Area@@UAEXXZ'})
        for name, slots in [('?GetIsIndoor@Area@@UBE_NXZ', (0x3c, 0xcc)),
                            ('?GetWorldBoundary@Area@@UBEXAAU?$XTRect@HJ@@@Z', (0xa4, 0xf0)),
                            ('?PatchDownloadedScripts@Area@@UAE_NPAVPetSprite@@PBD_N@Z', (0xa8, 0x11c)),
                            ('?RealExitArea@DownloadArea@@UAEXXZ', (0x104, 0x7c)),
                            ('?SetHostCharacterInfo@DownloadArea@@UAEXPAVPetSprite@@@Z', (0xbc, 0xf8))]:
            for version, table, slot in [(4, 0x4d44, slots[0]), (5, 0x5d48, slots[1])]:
                kitchen = Module(installation(version) / 'Resource/Area/Kitchen.env', self.exe[version])
                self.assertEqual(kitchen.slot(table, slot), ('imp', name), (version, name))
        # The ambient sounds play through PlaySoundIndexMaybe, the earlier +12c and Petz 5's +130.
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

    def test_one_side_routines(self):
        for version, rows in [(4, EARLIER_ONLY), (5, LATER_ONLY)]:
            for name, rva, length in rows:
                with self.subTest(routine=name):
                    Routine(self.room[version], rva, length, self.names[version])
        listing = Routine(self.room[4], 0x1000, 0x6, self.names[4]).listing()
        self.assertEqual(listing, ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertNotIn('InitStackTraceLibrary', self.room[5].imports.values())

    def test_distant_dog_plan(self):
        # GoalDistantDogBarking::Execute stores 0x36 (earlier) or 0x35 in the goal token: metascript in both plan
        # tables, which differ by goToOpenArea (see the Family Room's test).
        for version, base, index in [(4, 0x6242a0, 0x36), (5, 0x65108c, 0x35)]:
            exe = self.exe[version]
            self.assertEqual(exe.data(exe.dword(base + 4 * index), 11), b'metascript\0', version)

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 36)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('SRF', 'BACKYARD'), ('TXT', 'SOUNDS_AREA_BACKYARD'), ('BMP', 'ICON_BACKYARD'), (10, 1003), (6, 1),
                    (6, 63), *waves]:
            self.assertEqual(old[key], new[key], key)
        self.assertEqual(old[(10, 1003)][4:17], b'Area_BackYard')
        self.assertEqual(struct.unpack_from('<II', old[(10, 1003)], 0x44), (5001, 1))
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day, night and rain picture.
        for version, name, depth in [(4, 'BACKYARD', 8), (5, 'BACKYARD', 24), (5, 'BACKYARDN', 24), (5, 'BACKYARDR', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertNotIn(('BMP', 'BACKYARDN'), old)
        self.assertNotIn(('BMP', 'BACKYARDR'), old)
        # Banner events: the same two rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        earlier, later = rows(old[('TXT', 'BEVENT_BACKYARD')]), rows(new[('TXT', 'BEVENT_BACKYARD')])
        self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later])
        self.assertEqual([row[0] for row in later], [b'131', b'132'])
        self.assertTrue(earlier[0][0].startswith(b'Plant flower seeds in the garden'))
        self.assertTrue(earlier[1][0].startswith(b'Petz love to walk along the Fence ledge'))
        self.assertEqual(new[('TXT', 'ABOUT_BACKYARD')], b'709\r\n710\r\n711\r\n712\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_BACKYARD')].startswith(b'The backyard is a wonderful place'))

    def test_own_answers(self):
        # Both rooms answer outdoors (false) and mice (true) themselves; GetWorldBoundary raises Area's top by 1000.
        for version, indoor, mice, boundary in [(4, 0x3020, 0x3030, 0x23a0), (5, 0x1a50, 0x1a60, 0x29c0)]:
            image = self.room[version].image
            self.assertEqual((image[indoor:indoor + 3], image[mice:mice + 3]), (b'\x32\xc0\xc3', b'\xb0\x01\xc3'))
            self.assertIn(bytes.fromhex('0518fcffff'), image[boundary:boundary + 0x1b])

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        earlier = {name: flh_groups(old[('FLH', name)]) for kind, name in old if kind == 'FLH'}
        later = {name: spr_groups(new[('SPR', name)]) for kind, name in new if kind == 'SPR'}
        leaves = {'BACKYARD_LEAF_A', 'BACKYARD_LEAF_B', 'BACKYARD_LEAF_C'}
        self.assertEqual(set(earlier), leaves | {'BACKYARD_BLINDS'})
        self.assertEqual(set(later), set(earlier) | {'DAYTOCLOUDY'})
        self.assertEqual({name for kind, name in old if kind == 'FLM'}, set(earlier))
        self.assertEqual(earlier, {
            'BACKYARD_BLINDS': [('PropA', 8, (162, 83, 206, 104)), ('PropB', 8, (162, 83, 206, 104))],
            'BACKYARD_LEAF_A': [('PropA', 30, (502, 113, 622, 204)), ('PropB', 30, (502, 113, 622, 204))],
            'BACKYARD_LEAF_B': [('PropA', 30, (558, 0, 717, 79)), ('PropB', 30, (558, 0, 717, 79))],
            'BACKYARD_LEAF_C': [('PropA', 30, (741, 0, 1024, 52)), ('PropB', 30, (741, 0, 1024, 52))]})
        self.assertEqual(later, {
            'BACKYARD_BLINDS': [('PropA', 8, (0, 0, 0, 0)), ('PropB', 8, (263, 77, 325, 117))],
            'BACKYARD_LEAF_A': [('PropAd', 15, (397, 0, 677, 94)), ('PropAn', 15, (397, 0, 677, 94))],
            'BACKYARD_LEAF_B': [('PropAd', 15, (677, 0, 883, 145)), ('PropAn', 15, (677, 0, 883, 145))],
            'BACKYARD_LEAF_C': [('PropAd', 15, (891, 0, 1024, 180)), ('PropAn', 15, (891, 0, 1024, 180))],
            'DAYTOCLOUDY': [('PropA', 15, (0, 0, 0, 0))]})
        # No code or data of Petz 5's module names the cloud film.
        self.assertNotIn(b'Cloudy', self.room[5].raw[:0xa000])


if __name__ == '__main__':
    unittest.main()
