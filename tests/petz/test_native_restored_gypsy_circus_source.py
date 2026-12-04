"""The Gypsy Circus of the earlier game against Petz 5's Circus, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the room shares with the Family Room (Area, AlpoSprite, the shell globals, the filmstrip and the
pet's goal manager) are proven by tests/petz/test_native_restored_family_room_source.py, the host a sprite is in by
tests/petz/test_native_restored_beach_source.py.
"""
import hashlib
import re
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, evidence, flh_groups,
                                             installation, missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: '7376974c651ec67e813491f6c7fa0ae511b88ac4daf57d7452d6122aa0cf6963',
           5: '3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768'}
AREA_TABLES = {4: (0x7378, 79), 5: (0x736c, 80)}

# Area_Circus on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields +90c..+95b (the
# host's smart pointer, the host flag, the four machine parts, the eight band parts and the shelves) move by 0x360,
# the vbase +95c is +cbc. The sizes pushed are the room's; PlaySoundIndexMaybe is the Area slot +12c or +130.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x95c: 0xcbc},
             ranges=((0x90c, 0x95b, 0x360),), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+95c', '@@+cbc'), ('sub ecx, 0x2d8', 'sub ecx, 0x1d4'),
                   ('push 0x968', 'push 0xcc8')),
             film=True)
# The destructor works from the XSound sub-object (+684 or +ae8): the room's own fields are +288..+2d7 or
# +184..+1d3 from it, the vbtable pointer -0x680 or -0xae4.
XSOUND_VIEW = Rules(fields={0x680: 0xae4}, ranges=((0x288, 0x2d7, -0x104),))
# The host: the Area slots CreateHostCharacter (+130 or +134), MakeHostCharacter (+134 or +138) and
# KillHostCharacter (+138 or +13c), the pet's goal manager (+3d54 or +3d50) and the pet field SetHostCharacterInfo
# stores (+4b74 or +4b64).
HOST = Rules(fields={0x3d54: 0x3d50, 0x4b74: 0x4b64}, slots={0x130: 0x134, 0x134: 0x138, 0x138: 0x13c})
# The sizes of the shelves, the dials, the pump handle and the band parts.
SIZES = Rules(text=(('push 0x3cb4', 'push 0x3cac'), ('push 0x3c74', 'push 0x3c6c'), ('push 0x3c8c', 'push 0x3c84'),
                    ('push 0x3c84', 'push 0x3c7c')))
# The sprites the room builds inline: their own fields move with AlpoSprite's end by -8, and so do their vbases.
INLINE = Rules(ranges=((0x3c68, 0x3cff, -8),),
               text=(('@@+3ca8', '@@+3ca0'), ('@@+3c80', '@@+3c78'), ('@@+3c78', '@@+3c70'), ('@@+3c68', '@@+3c60'))
               + SIZES.text)
# The AlpoSprite fields the band links its parts with (Host::FixZFixes, AlpoSprite::SetGrabbing).
ZFIX = Rules(fields={0x3b80: 0x3b7c, 0x3b8c: 0x3b88, 0x3b90: 0x3b8c}, text=(('add ecx, 0x3b80', 'add ecx, 0x3b7c'),))
# AlpoSprite, as in the Family Room: slots from 0x198 move by -4, the LoadInfo, depth, deletion and filmstrip fields
# (and the Host-relative view of the filmstrip) by -4 or -8.
ALPO = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                     0x7fc: 0x7f4},
             shift=(0x198, -4), film=True)
# The room's sprite classes (Sprite_WagonShelves: vbase +3ca8 or +3ca0; Sprite_LocalCircusProp: +3c68 or +3c60;
# Sprite_BalloonPumpHandle: +3c80 or +3c78 with its machine interface at +3c68 or +3c60; Sprite_CircusArtPart:
# +3c78 or +3c70): their own fields, and the Host-relative view of them, move with AlpoSprite's end by -8.
SPRITE = ALPO + Rules(ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)),
                      text=(('@@+3ca8', '@@+3ca0'), ('@@+3c80', '@@+3c78'), ('@@+3c78', '@@+3c70'), ('@@+3c68', '@@+3c60'),
                            ('sub ecx, 0x3ca8', 'sub ecx, 0x3ca0'), ('sub ecx, 0x3c80', 'sub ecx, 0x3c78'),
                            ('sub ecx, 0x3c78', 'sub ecx, 0x3c70'), ('sub ecx, 0x3c68', 'sub ecx, 0x3c60'))
                      + SIZES.text)
# The host a sprite is in (+3b68 or +3b64, and its Host-relative view), as in the Beach.
INHOST = Rules(fields={0x3b68: 0x3b64, 0x738: 0x734})
# The shell globals (the tick and a cursor value) and the filmstrip object (its frame stack and current frame).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
FILM_OBJECT = Rules(fields={0x14: 0x114, 0x1a: 0x112})
NONE = Rules()

# The AlpoSprite fields of the band's links and the pet field of the host data, which the other rooms' tests do not
# cover.
LAYOUT_EVIDENCE = [
    ('?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z', '8d86803b0000', '?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z',
     '8d867c3b0000'),
    ('?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z', 'c786903b0000ffffffff', '?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z',
     'c7868c3b0000ffffffff'),
    ('?FixZFixes@Host@@QAEXHAAV?$pfvector_unsafe@PAVAlpoSprite@@@@@Z', '8b938c3b0000',
     '?FixZFixes@Host@@QAEXHAAV?$pfvector_unsafe@PAVAlpoSprite@@@@@Z', '8b93883b0000'),
    ('?CreateGenome@PetSprite@@QAEXAAVGenome@@@Z', '8bb7744b0000', '?CreateGenome@PetSprite@@QAEXAAVGenome@@@Z',
     '8bb7644b0000'),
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
    ('Sprite_WagonShelves::Sprite_WagonShelves', 0x1120, 0x155, 0x1110, 0x155, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::GetClassID', 0x1280, 0x5, 0x1270, 0x5, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::deleting destructor', 0x1290, 0x2b, 0x1280, 0x2b, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::~Sprite_WagonShelves', 0x12c0, 0xb4, 0x12b0, 0xb4, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::module virtual', 0x1380, 0x327, 0x1370, 0x327, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::unreferenced cell rectangles', 0x16b0, 0xb4, 0x16a0, 0xb4, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::RunUpdate', 0x1770, 0x1f, 0x1760, 0x1f, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::GetDropTest', 0x1790, 0x161, 0x1780, 0x166, SPRITE + SHELL + INHOST, (
        [],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0x2f8 x1'])),
    ('Sprite_WagonShelves::MoveAlpoInside', 0x1900, 0x53c, 0x18f0, 0x53c, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::FixRects', 0x1e40, 0x15f, 0x1e30, 0x15f, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::RealFillOnce', 0x1fa0, 0x5d, 0x1f90, 0x5d, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::AddAlpoExtraCode', 0x2000, 0x50, 0x1ff0, 0x50, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::Draw', 0x2050, 0x122, 0x2040, 0x122, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::Sprite_LocalCircusProp', 0x2180, 0xd5, 0x2170, 0xd5, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::GetClassID', 0x2260, 0x5, 0x2250, 0x5, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::deleting destructor', 0x2270, 0x2b, 0x2260, 0x2b, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::~Sprite_LocalCircusProp', 0x22a0, 0x6, 0x2290, 0x6, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::RunUpdate', 0x22b0, 0x1d, 0x22a0, 0x1d, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::InitArt', 0x22d0, 0x115, 0x22c0, 0x115, SPRITE + SHELL, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1'])),
    ('Filmstrip::deleting destructor', 0x23f0, 0x20, 0x23e0, 0x20, SPRITE + SHELL, None),
    ('Sprite_BalloonPumpHandle::Sprite_BalloonPumpHandle', 0x2410, 0x133, 0x2400, 0x133, SPRITE + SHELL, (
        ['K 0xe x1'],
        ['K 0x14 x1'])),
    ('Sprite_BalloonPumpHandle::deleting destructor', 0x2550, 0x2b, 0x2540, 0x2b, SPRITE + SHELL, None),
    ('Sprite_BalloonPumpHandle::~Sprite_BalloonPumpHandle', 0x2580, 0x8c, 0x2570, 0x8c, SPRITE + SHELL, None),
    ('Sprite_BalloonPumpHandle::unreferenced initializer', 0x2610, 0x35, 0x2600, 0x35, SPRITE + SHELL, (
        ['K 0xffff3cb0 x1', 'K str:Handle.flm x1'],
        ['K 0xffff3ce2 x1', 'K str:Handle.spr x1'])),
    ('Sprite_BalloonPumpHandle::RunUpdate', 0x2650, 0x103, 0x2640, 0x103, SPRITE + SHELL, None),
    ('Sprite_BalloonPumpHandle::BalloonMachineInterface slot 0', 0x2760, 0x11, 0x2750, 0x11, SPRITE + SHELL, (
        ['K 0xe x1'],
        ['K 0x14 x1'])),
    ('Sprite_BalloonPumpHandle::unreferenced balloon', 0x2780, 0xb2, 0x2770, 0xb2, SPRITE + SHELL, None),
    ('Sprite_BalloonPumpHandle::RunClicks', 0x2840, 0x15c, 0x2830, 0x15e, SPRITE + SHELL, (
        ['F + 0x2f8 x1', 'F + 0x2fc x1', 'F + 4 x3'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 4 x4', 'K 0x2f8 x1'])),
    ('Sprite_CircusArtPart::Sprite_CircusArtPart', 0x29a0, 0xf1, 0x2990, 0xf1, SPRITE + SHELL, None),
    ('Sprite_CircusArtPart::GetClassID', 0x2aa0, 0x5, 0x2a90, 0x5, SPRITE + SHELL, None),
    ('Sprite_CircusArtPart::deleting destructor', 0x2ab0, 0x2b, 0x2aa0, 0x2b, SPRITE + SHELL, None),
    ('Sprite_CircusArtPart::~Sprite_CircusArtPart', 0x2ae0, 0x6, 0x2ad0, 0x6, SPRITE + SHELL, None),
    ('Sprite_CircusArtPart::RunClicks', 0x2af0, 0x139, 0x2ae0, 0x13f, SPRITE + SHELL + FILM_OBJECT, (
        ['F + 0x2f8 x1', 'F + 0x2fc x1', 'F + 4 x6'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 4 x7', 'K 0x2f8 x1'])),
    ('Sprite_CircusArtPart::RunUpdate', 0x2c30, 0x63, 0x2c20, 0x63, SPRITE + SHELL, None),
    ('Sprite_CircusArtPart::InitArt', 0x2ca0, 0x142, 0x2c90, 0x142, SPRITE + SHELL, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1'])),
    ('Area_Circus::Area_Circus', 0x2df0, 0x106, 0x2de0, 0x10d, AREA + SHELL, (
        ['K 1 x1'],
        ['F + 0x694 x1', 'K 1 x2'])),
    ('Area_Circus::GetIsIndoor', 0x2f00, 0x3, 0x2ef0, 0x3, AREA + SHELL, None),
    ('Area_Circus::GetHasMice', 0x2f10, 0x3, 0x2f00, 0x3, AREA + SHELL, None),
    ('Area_Circus::deleting destructor (XSound)', 0x2f20, 0x35, 0x2f10, 0x35, AREA + SHELL, None),
    ('Area_Circus::~Area_Circus', 0x2f60, 0x194, 0x2f50, 0x194, AREA + SHELL + XSOUND_VIEW, None),
    ('Area_Circus::unreferenced ambient sound', 0x3100, 0x6d, 0x30f0, 0x6c, AREA + SHELL, (
        ['K 0xe x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x14 x1'])),
    ('Area_Circus::RunUpdate', 0x3170, 0xa7, 0x3160, 0xaf, AREA + SHELL + HOST, (
        ['F + 0x368 x2', 'K 0xe x2'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0x368 x3', 'F + 1 x1', 'K 0x14 x2'])),
    ('Area_Circus::SetAdjRegion', 0x3220, 0xa6, 0x3210, 0x112, AREA + SHELL, (
        ['F + 0x668 x3', 'K 0x16a x3', 'K 0x1a0 x1', 'K 0x2d0 x2', 'K 0x32 x3', 'K 0x3cf x3'],
        ['C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'F + 0x668 x5', 'K 0x134 x1', 'K 0x14b x1', 'K 0x16a x1', 'K 0x18a x1', 'K 0x190 x3', 'K 0x1d4 x1', 'K 0x21e x1', 'K 0x223 x1', 'K 0x247 x1', 'K 0x300 x1', 'K 0x32 x1', 'K 0x3cf x1', 'K 0x400 x2', 'K 0x66 x1', 'K 0x86 x1', 'K 0xd0 x3'])),
    ('Area_Circus::GetWorldBoundary', 0x32d0, 0x1b, 0x3330, 0x1b, AREA + SHELL, None),
    ('Area_Circus::RealInitArea', 0x32f0, 0x44, 0x3350, 0x44, AREA + SHELL, None),
    ('Area_Circus::RealExitArea', 0x3340, 0x15, 0x33a0, 0x15, AREA + SHELL + HOST, None),
    ('Area_Circus::InitTempAlpo', 0x3360, 0xff, 0x33c0, 0xff, AREA + SHELL + SIZES, None),
    ('Area_Circus::AddMachine', 0x3460, 0x307, 0x34c0, 0x307, AREA + SHELL + INLINE, (
        ['K 0x10a x1', 'K 0x10b x1', 'K 0xffff3cb0 x3', 'K str:Blln_M1.flm x1', 'K str:Dial01.flm x1', 'K str:Dial02.flm x1', 'K str:Handle.flm x1'],
        ['K 0x10c x1', 'K 0x126 x1', 'K 0xffff3ce2 x2', 'K 0xffff3d14 x1', 'K str:Blln_M1.spr x1', 'K str:Dial01.spr x1', 'K str:Dial02.spr x1', 'K str:Handle.spr x1'])),
    ('Area_Circus::AddBand', 0x3770, 0x638, 0x37d0, 0x638, AREA + SHELL + INLINE + ZFIX, (
        ['K str:Band_X1.flm x8'],
        ['K str:Band_X1.spr x8'])),
    ('Area_Circus::CleanupBand', 0x3db0, 0xb9, 0x3e10, 0xb9, AREA + SHELL, None),
    ('Area_Circus::KillTempAlpo', 0x3e70, 0x1f, 0x3ed0, 0x1f, AREA + SHELL, None),
    ('Area_Circus::RealFillOnce', 0x3e90, 0xa6, 0x3ef0, 0x104, AREA + SHELL, (
        ['K 1 x3'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call vslot 0xbc', 'F + 0x2ac x1', 'F + 0x2b0 x1', 'F + 0x2b4 x1', 'F + 0x2b8 x1', 'K 0x2ac x1', 'K 0xffffff06 x1', 'K 1 x5'])),
    ('Area_Circus::MakeHostCharacter', 0x3f40, 0x360, 0x4000, 0x35d, AREA + SHELL + HOST, (
        ['K 0x2b x1'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ]', 'K 0x2a x1'])),
    ('helper MakeHostCharacter', 0x42a0, 0x90, 0x4360, 0x90, NONE, None),
    ('Area_Circus::SetHostCharacterInfo', 0x4330, 0x8d, 0x43f0, 0x8d, AREA + SHELL + HOST, None),
    ('Area_Circus::KillHostCharacter', 0x43c0, 0x86, 0x4480, 0x8c, AREA + SHELL + HOST, (
        ['F + 0x24 x1'],
        ['C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'F + 0x24 x2'])),
    ('GetLoadInfo', 0x4450, 0x2c, 0x4510, 0x2c, NONE, None),
    ('GetSprite', 0x4480, 0xa7, 0x4540, 0xa7, AREA + SHELL, None),
    ('XDownload::deleting destructor', 0x4540, 0x20, 0x4600, 0x20, NONE, None),
    ('GetFilmstrip', 0x4560, 0x21, 0x4620, 0x21, SPRITE + SHELL, None),
    ('operator new', 0x4590, 0xf, 0x4650, 0xf, NONE, None),
    ('crt 1', 0x45a0, 0xd, 0x4660, 0xd, NONE, None),
    ('GetDLLVersion', 0x45b0, 0x6, 0x4670, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('unwind destructor 1', 0x45c0, 0x1b, 0x4680, 0x1b, NONE, None),
    ('unwind destructor 2', 0x45e0, 0x1b, 0x46a0, 0x1b, NONE, None),
    ('XTSmartPtr<AlpoSprite>::slot c', 0x4600, 0x1, 0x46c0, 0x1, NONE, None),
    ('XTSmartPtr<AlpoSprite>::Detach', 0x4610, 0x2f, 0x46d0, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::operator=', 0x4640, 0x4b, 0x4700, 0x4b, NONE, None),
    ('XTSmartPtr<AlpoSprite> copy constructor', 0x4690, 0x6d, 0x4750, 0x6d, NONE, None),
    ('XTSmartPtr<AlpoSprite>::XTSmartPtr', 0x4700, 0x6a, 0x47c0, 0x6a, NONE, None),
    ('XTSmartPtr<AlpoSprite>::~XTSmartPtr', 0x4770, 0x2a, 0x4830, 0x2a, NONE, None),
    ('XTSmartPtr<Ledge>::slot c', 0x47a0, 0x1, 0x4860, 0x1, NONE, None),
    ('XTSmartPtr<Ledge>::Detach', 0x47b0, 0x2f, 0x4870, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::deleting destructor', 0x47e0, 0x1f, 0x48a0, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::deleting destructor', 0x4800, 0x1f, 0x48c0, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::~XTSmartPtr', 0x4820, 0x2a, 0x48e0, 0x2a, NONE, None),
    ('helper MoveAlpoInside distance', 0x4850, 0x37, 0x4910, 0x37, NONE, None),
    ('helper point copy', 0x4890, 0x2e, 0x4950, 0x2e, NONE, None),
    ('helper delete 1', 0x48c0, 0x1f, 0x4980, 0x1f, NONE, None),
    ('helper rect vector SetN', 0x48e0, 0xc5, 0x49a0, 0xc5, NONE, None),
    ('helper rect fill', 0x49b0, 0x20, 0x4a70, 0x20, NONE, None),
    ('helper rect copy', 0x49d0, 0x42, 0x4a90, 0x42, NONE, None),
    ('helper delete 2', 0x4a20, 0x1f, 0x4ae0, 0x1f, NONE, None),
    ('helper point vector SetN', 0x4a40, 0xc9, 0x4b00, 0xc9, NONE, None),
    ('helper point fill', 0x4b10, 0x24, 0x4bd0, 0x24, NONE, None),
    ('helper ret 8', 0x4b40, 0x3, 0x4c00, 0x3, NONE, None),
    ('helper delete 3', 0x4b50, 0x1d, 0x4c10, 0x1d, NONE, None),
    ('helper SafeDelete', 0x4b70, 0x19, 0x4c30, 0x19, NONE, None),
    ('Sprite_CircusArtPart::adjustor Host', 0x4b90, 0xb, 0x4c90, 0xb, SPRITE + SHELL, None),
    ('Sprite_CircusArtPart::adjustor XSmartObject', 0x4ba0, 0xb, 0x4ca0, 0xb, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::adjustor Host', 0x4bb0, 0xb, 0x4cb0, 0xb, SPRITE + SHELL, None),
    ('Sprite_WagonShelves::adjustor XSmartObject', 0x4bc0, 0xb, 0x4cc0, 0xb, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::adjustor Host', 0x4bd0, 0xb, 0x4c70, 0xb, SPRITE + SHELL, None),
    ('Sprite_LocalCircusProp::adjustor XSmartObject', 0x4be0, 0xb, 0x4c80, 0xb, SPRITE + SHELL, None),
    ('Filmstrip::adjustor XAbstractDraw', 0x4bf0, 0x8, 0x4cd0, 0x8, SPRITE + SHELL, None),
    ('Sprite_BalloonPumpHandle::adjustor Host', 0x4c00, 0xb, 0x4c50, 0xb, SPRITE + SHELL, None),
    ('Sprite_BalloonPumpHandle::adjustor XSmartObject', 0x4c10, 0xb, 0x4c60, 0xb, SPRITE + SHELL, None),
    ('Area_Circus::adjustor BannerAble', 0x4c20, 0xb, 0x4ce0, 0xb, AREA + SHELL, None),
    ('Area_Circus::adjustor XSmartObject', 0x4c30, 0xb, 0x4cf0, 0xb, AREA + SHELL, None),
    ('type_info copy', 0x4c50, 0xb, 0x4d10, 0xb, NONE, None),
    ('crt type_info', 0x4c5b, 0x3f, 0x4d1b, 0x3f, NONE, None),
    ('crt 2', 0x4c9a, 0xab, 0x4d5a, 0xab, NONE, None),
    ('crt DllMain entry', 0x4d45, 0x9d, 0x4e05, 0x9d, NONE, None),
    ('crt 3', 0x4df4, 0x44, 0x4eb4, 0x44, NONE, None),
    ('crt 4', 0x4e38, 0x20, 0x4ef8, 0x20, NONE, None),
]
# Only in the earlier module: the stack-trace initializer. Petz 5's module has no routine of its own.
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6)]
LATER_ONLY = []
# Area table: the earlier slot of each own body and its Petz 5 slot. +134 and +138 are the earlier room's own two
# virtuals past the earlier Area's 77 slots, MakeHostCharacter and KillHostCharacter, which Petz 5 has at +138 and +13c
# as in its Back Yard; the others are named by the other rooms' tests.
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0x9c: 0xe8, 0xa4: 0xf0, 0xbc: 0xf8, 0xc4: 0x30,
            0x104: 0x7c, 0x110: 0x8c, 0x114: 0x90, 0x134: 0x138, 0x138: 0x13c}
# The other tables of the classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots, AlpoSprite table).
TABLES = [('Sprite_WagonShelves', 0x6650, 184, 0x6650, 183, True), ('Sprite_WagonShelves Host', 0x661c, 12, 0x661c, 12, False),
          ('Sprite_WagonShelves +364c', 0x660c, 3, 0x660c, 3, False),
          ('Sprite_WagonShelves XSmartObject', 0x65fc, 3, 0x65fc, 3, False),
          ('Sprite_LocalCircusProp', 0x6998, 183, 0x6994, 182, True),
          ('Sprite_LocalCircusProp Host', 0x6964, 12, 0x6960, 12, False),
          ('Sprite_LocalCircusProp +364c', 0x6954, 3, 0x6950, 3, False),
          ('Sprite_LocalCircusProp XSmartObject', 0x6944, 3, 0x6940, 3, False),
          ('Filmstrip', 0x6ca8, 2, 0x6ca4, 2, False), ('Filmstrip XAbstractDraw', 0x6c88, 7, 0x6c80, 8, False),
          ('Sprite_BalloonPumpHandle', 0x6d10, 183, 0x6d0c, 182, True),
          ('Sprite_BalloonPumpHandle Host', 0x6cdc, 12, 0x6cd8, 12, False),
          ('Sprite_BalloonPumpHandle +364c', 0x6ccc, 3, 0x6cc8, 3, False),
          ('Sprite_BalloonPumpHandle BalloonMachineInterface', 0x6cc4, 1, 0x6cc0, 1, False),
          ('Sprite_BalloonPumpHandle XSmartObject', 0x6cb4, 3, 0x6cb0, 3, False),
          ('BalloonMachineInterface', 0x6ff0, 1, 0x6fe8, 1, False),
          ('Sprite_CircusArtPart', 0x705c, 183, 0x7054, 182, True),
          ('Sprite_CircusArtPart Host', 0x7028, 12, 0x7020, 12, False),
          ('Sprite_CircusArtPart +364c', 0x7018, 3, 0x7010, 3, False),
          ('Sprite_CircusArtPart XSmartObject', 0x7008, 3, 0x7000, 3, False),
          ('Area_Circus XSmartObject', 0x734c, 3, 0x7340, 3, False), ('Area_Circus BannerAble', 0x735c, 3, 0x7350, 3, False),
          ('Area_Circus XSound', 0x736c, 2, 0x7360, 2, False), ('XTSmartPtr<AlpoSprite>', 0x74b8, 4, 0x74b0, 4, False),
          ('XTSmartPtr<Ledge>', 0x74d4, 4, 0x74cc, 4, False), ('XDownload', 0x74e8, 2, 0x74e0, 2, False)]
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x734c, 0x7340): (0x95c, 0xcbc), (0x735c, 0x7350): (0x7b4, 0xc18), (0x736c, 0x7360): (0x684, 0xae8),
            (0x65fc, 0x65fc): (0x3ca8, 0x3ca0), (0x6944, 0x6940): (0x3c68, 0x3c60), (0x6cb4, 0x6cb0): (0x3c80, 0x3c78),
            (0x6cc4, 0x6cc0): (0x3c68, 0x3c60), (0x7008, 0x7000): (0x3c78, 0x3c70)}
# The calls the host code makes on its pet and its gift (by name in both executables' tables): MapFromUBall,
# AttachSprite, and on the toy InitToy and SetUsed.
PET_SLOTS = [('??_7PetSprite@@6BXSound@@@', 0xe8, 0xe8, '?MapFromUBall@PetSprite@@UAEHW4UBall@@@Z'),
             ('??_7PetSprite@@6BXSound@@@', 0x398, 0x394,
              '?AttachSprite@CharacterSprite@@UAEXPAVAlpoSprite@@HW4E3DToyAttach@@H0_NW4EStackMode@@@Z'),
             ('??_7ToySprite@@6BXSound@@@', 0x2dc, 0x2d8, '?InitToy@ToySprite@@UAEX_NPAVHost@@@Z'),
             ('??_7ToySprite@@6BXSound@@@', 0x278, 0x274, '?SetUsed@AlpoSprite@@UAEXPAV1@@Z')]
# The goal name tables of both executables (each goal's constructor reads its name there).
GOAL_NAMES = {4: 0x623cc8, 5: 0x650ab0}


@unittest.skipIf(SKIP, SKIP)
class RestoredGypsyCircusSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {4: Module(installation(4) / 'Resource/Area/Gypsy Circus.env', cls.exe[4]),
                    5: Module(installation(5) / 'Resource/Area/Circus.env', cls.exe[5])}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        evidence(self, (self.exe[4], self.exe[5]), LAYOUT_EVIDENCE)
        # GetSprite allocates 0x968 or 0xcc8 bytes for the room's constructor.
        for version, start, size in [(4, 0x4480, 0x968), (5, 0x4540, 0xcc8)]:
            self.assertIn(b'\x68' + struct.pack('<I', size), self.room[version].image[start:start + 0x30])

    def test_module_classes(self):
        # The vbtables the constructors install: (-4, the vbase less 4).
        for version, vbtable, vbase in [(4, 0x74c8, 0x958), (5, 0x74c0, 0xcb8)]:
            self.assertEqual(struct.unpack_from('<ii', self.room[version].image, vbtable), (-4, vbase))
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
        # The inherited slots import the same exe methods, except Petz 5's CheckForMiniGameStart; CreateHostCharacter
        # is the last inherited slot of both (+130 or +134).
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new)))
        name = '?CreateHostCharacter@DownloadArea@@UAEPAVPetSprite@@PADF000_NF0001@Z'
        self.assertEqual((old[0x130 // 4], new[0x134 // 4]), (('imp', name), ('imp', name)))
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
                    self.assertEqual(old[0], new[0], hex(slot))
                    if old[0] == 'imp':
                        self.assertEqual(old[1].replace('@Filmstrip@@', '@Petz5Filmstrip@@'), new[1], hex(slot))
                    else:
                        self.assertEqual(self.names[4][old[1]], self.names[5][new[1]], hex(slot))
        # Petz5Filmstrip's drawing table has one more slot, GetDepth.
        self.assertEqual(self.room[5].slot(0x6c80, 0x1c), ('imp', '?GetDepth@Petz5Filmstrip@@UBEHXZ'))

    def test_pet_slots(self):
        for table, old, new, name in PET_SLOTS:
            with self.subTest(table=table, slot=hex(old)):
                self.assertIn(name, self.exe[4].slot_names(table, old) & self.exe[5].slot_names(table, new))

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

    def goal_order(self, version):
        """The goal name-table index of each goal RegisterDefaultGoals registers, in order: a goal's number is its
        place in the registry (SBehaviorRegistry::RegisterGoal), its constructor reads its name from the table."""
        from capstone import Cs, CS_ARCH_X86, CS_MODE_32
        exe, table = self.exe[version], GOAL_NAMES[version]
        start = exe.address['?RegisterDefaultGoals@SBehaviorRegistry@@SAXXZ']
        end = exe.address['?RegisterDefaultPlans@SBehaviorRegistry@@SAXXZ']
        order, previous = [], ''
        for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(exe.data(start, end - start), start):
            if i.mnemonic == 'call' and re.fullmatch(r'0x[0-9a-f]+', i.op_str) and re.fullmatch(
                    r'lea ecx, \[esp \+ 0x[0-9a-f]+\]', previous):
                head = exe.data(int(i.op_str, 16), 5)
                address = struct.unpack_from('<I', head, 1)[0]
                if head[0] == 0xa1 and table <= address < table + 0x400:
                    order.append((address - table) // 4)
            previous = f'{i.mnemonic} {i.op_str}'
        return order

    def test_host_goal_numbers(self):
        # MakeHostCharacter gives the host goal 0x2b (earlier) or 0x2a at priority 99: hostPassThrough in both. The
        # goal name tables are the same here; Petz 5 no longer registers GoalDefendMe (name 21), so every goal
        # registered after it has a number one lower.
        for version in (4, 5):
            exe, table = self.exe[version], GOAL_NAMES[version]
            name = lambda index: exe.data(exe.dword(table + 4 * index), 32).split(b'\0')[0]
            self.assertEqual((name(21), name(43)), (b'GoalDefendMe', b'hostPassThrough'), version)
        order = {version: self.goal_order(version) for version in (4, 5)}
        self.assertEqual((order[4].index(43), order[5].index(43)), (0x2b, 0x2a))
        self.assertIn(21, order[4])
        self.assertNotIn(21, order[5])
        self.assertEqual(order[4][:21], list(range(21)))
        self.assertEqual(order[5][:21], list(range(21)))

    def test_name_tables(self):
        # The balloons the pump makes and the gifts the host brings, at the same place in both modules.
        tables = [(0x9144, ['\\Resource\\Toyz\\Red Balloon.toy', '\\Resource\\Toyz\\Green Balloon.toy',
                            '\\Resource\\Toyz\\Blue Balloon.toy']),
                  (0x9150, ['\\Resource\\Toyz\\Striped Circus Ball.toy',
                            '\\Resource\\Toyz\\Red and Yellow Circus Ball.toy'])]
        for version in (4, 5):
            room = self.room[version]
            for table, names in tables:
                self.assertEqual([room.cstring(room.dword(table + 4 * k) - room.base) for k in range(len(names))], names,
                                 (version, hex(table)))

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 30)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        sounds = {key for key in old if key[0] == 'TXT' and key[1].startswith('SOUNDS_')}
        self.assertEqual(len(sounds), 8)
        for key in [('SRF', 'CIRCUS'), ('BMP', 'ICON_CIRCUS'), ('LNZ', 'DH-CIRCHOST'), ('LNZ', 'RB-CIRCHOST'), (6, 1),
                    *sounds, *waves]:
            self.assertEqual(old[key], new[key], key)
        # The LoadInfo differs only in the room's name, Gypsy Circus or Circus: Area_Circus, id 5010, flags 0x41.
        for data, title in [(old[(10, 1003)], b'Gypsy Circus'), (new[(10, 1003)], b'Circus')]:
            self.assertEqual(data[4:16], b'Area_Circus\0')
            self.assertEqual(data[0x24:0x24 + len(title) + 1], title + b'\0')
            self.assertEqual(struct.unpack_from('<II', data, 0x44), (5010, 0x41))
        self.assertEqual(old[(10, 1003)][:0x24], new[(10, 1003)][:0x24])
        self.assertEqual(old[(10, 1003)][0x44:], new[(10, 1003)][0x44:])
        # The string table names the room twice as Gypsy Circus and once as Circus (Petz 5: three times Circus).
        self.assertEqual(old[(6, 63)].decode('utf-16-le').count('Gypsy Circus'), 2)
        self.assertEqual(new[(6, 63)].decode('utf-16-le').count('Circus'), 3)
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day and night picture, no rain.
        for version, name, depth in [(4, 'CIRCUS', 8), (5, 'CIRCUS', 24), (5, 'CIRCUSN', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertNotIn(('BMP', 'CIRCUSN'), old)
        self.assertNotIn(('BMP', 'CIRCUSR'), new)
        # Banner events: the same rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        for name, numbers, start in [('BEVENT_CIRCUS', [b'136', b'137'], b'Enjoy the show!'),
                                     ('BEVENT_CAT_RB_CIRCHOST', [b'135'], b'Ringmaster Bailey'),
                                     ('BEVENT_DOG_DH_CIRCHOST', [b'138'], b'Misha the Jack Russell Terrier')]:
            earlier, later = rows(old[('TXT', name)]), rows(new[('TXT', name)])
            self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later], name)
            self.assertEqual([row[0] for row in later], numbers, name)
            self.assertTrue(earlier[0][0].startswith(start), name)
        self.assertEqual(new[('TXT', 'ABOUT_CIRCUS')], b'715\r\n716\r\n717\r\n718\r\n719\r\n720\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_CIRCUS')].startswith(b'Ever wanted to run away and join the Circus?'))

    def test_own_answers(self):
        # Both rooms answer outdoors (false) and no mice themselves; GetWorldBoundary raises Area's top by 1000.
        for version, indoor, mice, boundary in [(4, 0x2f00, 0x2f10, 0x32d0), (5, 0x2ef0, 0x2f00, 0x3330)]:
            image = self.room[version].image
            self.assertEqual((image[indoor:indoor + 3], image[mice:mice + 3]), (b'\x32\xc0\xc3', b'\x32\xc0\xc3'))
            self.assertIn(bytes.fromhex('0518fcffff'), image[boundary:boundary + 0x1b])

    def test_day_and_night_fields(self):
        # Only Petz 5's constructor sets the night picture flag (+694, at 2ed8); no code of either module reads the
        # day and night controller (+690) or the dusk and weather flags.
        for version in (4, 5):
            room = self.room[version]
            code = room.image[room.text[0]:room.text[1]]
            for field in (0x690, 0x6a9, 0x9bc, 0x9bd):
                self.assertNotIn(struct.pack('<I', field), code, (version, hex(field)))
        self.assertNotIn(struct.pack('<I', 0x694), self.room[4].image[0x1000:0x5a23])
        self.assertEqual(self.room[5].image[0x2ed8:0x2edf], bytes.fromhex('c6869406000001'))
        self.assertEqual(self.room[5].image[0x1000:0x5ae3].count(struct.pack('<I', 0x694)), 1)

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        earlier = {name: flh_groups(old[('FLH', name)]) for kind, name in old if kind == 'FLH'}
        later = {name: spr_groups(new[('SPR', name)]) for kind, name in new if kind == 'SPR'}
        self.assertEqual({name for kind, name in old if kind == 'FLM'}, set(earlier))
        self.assertEqual(set(earlier), set(later))
        band = [('Band', 1, (10, 78, 233, 250)), ('Bell', 26, (104, 99, 138, 156)), ('Cymbal', 26, (86, 73, 170, 184)),
                ('Drum', 26, (92, 53, 201, 197)), ('Horns', 26, (114, 99, 151, 158)),
                ('SnareDrum', 26, (107, 109, 149, 165)), ('Tuba', 26, (80, 77, 154, 180)),
                ('Xylophone', 26, (92, 83, 164, 169))]
        self.assertEqual(earlier, {
            'BAND_X1': band, 'BLLN_M1': [('Machine', 1, (18, 32, 247, 222))], 'DIAL01': [('Turn', 5, (92, 101, 164, 155))],
            'DIAL02': [('Turn', 5, (107, 107, 150, 150))], 'HANDLE': [('Pump', 5, (78, 74, 179, 182))]})
        self.assertEqual(later, {
            'BAND_X1': band, 'BLLN_M1': [('Machine', 1, (21, 34, 246, 220))], 'DIAL01': [('Turn', 5, (101, 111, 155, 142))],
            'DIAL02': [('Turn', 5, (116, 117, 136, 137))], 'HANDLE': [('Pump', 5, (129, 95, 179, 166))]})


if __name__ == '__main__':
    unittest.main()
