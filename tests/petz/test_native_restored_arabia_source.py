"""Arabia of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the room shares with the Family Room (Area, the shell globals and the pet's goal manager) are proven
by tests/petz/test_native_restored_family_room_source.py, the host's pet field and goal numbers by
tests/petz/test_native_restored_gypsy_circus_source.py.
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, installation,
                                             missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: '7b2e6f94ae311c38dbb97b4cae8a24048c922c7cc38064ea11aad9fbc9aae6ba',
           5: '2fb85d035cd03e9f726e352b93f74701a840df33407f3d59a82095ea8aa31809'}
AREA_TABLES = {4: (0x32d8, 79), 5: (0x45b8, 80)}

# Area_Arabia on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields +90c..+927 (the
# host's smart pointer, its pointer +918 or +c78, and the host flag +924 or +c84) move by 0x360, the vbase +928 is
# +ca8. Petz 5 adds the four vase lids (+c88..+c94) and the themed toy's smart pointer (+c98). The size pushed is the
# room's; PlaySoundIndexMaybe is the Area slot +12c or +130.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x928: 0xca8},
             ranges=((0x90c, 0x927, 0x360),), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+928', '@@+ca8'), ('sub ecx, 0x2a4', 'sub ecx, 0x1c0'),
                   ('push 0x934', 'push 0xcb4')),
             film=True)
# The destructor works from the XSound sub-object (+684 or +ae8): the room's own fields are +288..+2a3 or
# +184..+19f from it, the vbtable pointer -0x680 or -0xae4.
XSOUND_VIEW = Rules(fields={0x680: 0xae4}, ranges=((0x288, 0x2a3, -0x104),))
# The host, as in the Gypsy Circus: the Area slots CreateHostCharacter, MakeHostCharacter and KillHostCharacter, the
# pet's goal manager and the pet field SetHostCharacterInfo stores.
HOST = Rules(fields={0x3d54: 0x3d50, 0x4b74: 0x4b64}, slots={0x130: 0x134, 0x134: 0x138, 0x138: 0x13c})
# The shell globals (the tick and a cursor value).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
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
    ('Area_Arabia::Area_Arabia', 0x1120, 0xc1, 0x1110, 0xff, AREA + SHELL, (
        ['F + 0xc x1', 'F + 4 x5', 'F + 8 x2', 'K 1 x1'],
        ['F + 0x694 x1', 'F + 0x9d8 x1', 'F + 0xae0 x1', 'F + 0xc x2', 'F + 0xc88 x1', 'F + 0xc8c x1', 'F + 0xc90 x1', 'F + 0xc94 x1', 'F + 0xc98 x1', 'F + 4 x6', 'F + 8 x3', 'K 1 x3', 'K 4 x1', 'K vt:.?AV?$XTSmartPtr@PAVToySprite@@@@+0 x1'])),
    ('Area_Arabia::GetIsIndoor', 0x11f0, 0x3, 0x1210, 0x3, AREA + SHELL, None),
    ('Area_Arabia::GetHasMice', 0x1200, 0x3, 0x1220, 0x3, AREA + SHELL, None),
    ('Area_Arabia::deleting destructor (XSound)', 0x1210, 0x35, 0x1230, 0x35, AREA + SHELL, None),
    ('Area_Arabia::~Area_Arabia', 0x1250, 0x38, 0x1270, 0x69, AREA + SHELL + XSOUND_VIEW, (
        ['C jmp dword ptr [imp:??1DownloadArea@@UAE@XZ]', 'F + 4 x4', 'F + 8 x4'],
        ['C call dword ptr [imp:??1DownloadArea@@UAE@XZ]', 'F + 0x1b0 x1', 'F + 4 x8', 'F + 8 x8', 'K vt:.?AV?$XTSmartPtr@PAVToySprite@@@@+0 x1'])),
    ('Area_Arabia::AmbientSounds', 0x1290, 0x28b, 0x13f0, 0x28a, AREA + SHELL, (
        ['K 0xe x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 0x14 x1'])),
    ('Area_Arabia::RunUpdate', 0x1520, 0x48, 0x1680, 0x66, AREA + SHELL + HOST, (
        ['F + 0x368 x1', 'K 0xe x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0x14 x1', 'F + 0x368 x2', 'F + 0x9d4 x1', 'F + 1 x1', 'K 0x14 x1'])),
    ('Area_Arabia::SetAdjRegion', 0x1570, 0x1e4, 0x17d0, 0x79, AREA + SHELL, (
        ['C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'C call fn:CRect::CRect', 'F + 0x668 x10', 'K 0x121 x1', 'K 0x126 x1', 'K 0x13b x1', 'K 0x141 x1', 'K 0x142 x1', 'K 0x1ed x1', 'K 0x223 x2', 'K 0x24f x2', 'K 0x2df x2', 'K 0x30a x2', 'K 0x323 x2', 'K 0x35 x1', 'K 0x385 x2', 'K 0x3c6 x2', 'K 0x3d6 x2', 'K 0x3f0 x2', 'K 0x3ff x1', 'K 0x41 x1', 'K 0x9c x10', 'K 0xa3 x2', 'K 0xd x1', 'K 0xda x1', 'K 0xe0 x1'],
        ['F + 0x668 x2', 'K 0x1b4 x1', 'K 0x1ea x2', 'K 0x274 x1', 'K 0x300 x1', 'K 0x400 x1', 'K 0x99 x1', 'K 0xd0 x2'])),
    ('Area_Arabia::GetWorldBoundary', 0x1760, 0x1b, 0x1850, 0x1b, AREA + SHELL, None),
    ('Area_Arabia::RealInitArea', 0x1780, 0x291, 0x1870, 0x1c4, AREA + SHELL, (
        ['C call dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'C call dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'C call dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call fn:XTSmartPtr<AlpoSprite>::operator=', 'C call fn:helper RealInitArea append', 'C call fn:helper RealInitArea append', 'C call fn:helper RealInitArea append', 'C call fn:helper RealInitArea grow', 'C call fn:helper RealInitArea grow', 'F + 4 x6', 'K 0x144 x1', 'K 0x148 x1', 'K 0x151 x1', 'K 0x162 x1', 'K 0x177 x1', 'K 0x17c x1', 'K 0x181 x1', 'K 0x185 x1', 'K 0x1c4 x1', 'K 0x1fc x1', 'K 0x218 x1', 'K 0x30 x5', 'K 0x327 x1', 'K 0x3a8 x1', 'K 0xae x1', 'K 0xcd x1', 'K 0xd2 x2', 'K 0xd4 x1', 'K 0xee x1', 'K 0xffffffff x5', 'K 1 x7', 'K 2 x1', 'K 3 x1', 'K 4 x1', 'K eh:5 x1', 'K vt:.?AVLedge@@+0 x5'],
        ['C call fn:helper RealInitArea grown size', 'C call fn:helper RealInitArea reallocate', 'C call fn:helper RealInitArea reallocate', 'F + 0x65c x1', 'F + 0x660 x1', 'F + 0xc x1', 'F + 0xc78 x1', 'F + 4 x9', 'F + 8 x5', 'K 0x14a x1', 'K 0x160 x1', 'K 0x1bd x1', 'K 0x30 x2', 'K 0xaa x1', 'K 0xaf x1', 'K 0xb1 x1', 'K 0xf2 x1', 'K 0xffffffff x2', 'K 1 x2', 'K eh:2 x1', 'K vt:.?AVLedge@@+0 x2'])),
    ('Ledge::deleting destructor', 0x1a20, 0x20, 0x1a40, 0x20, NONE, None),
    ('Area_Arabia::RealExitArea', 0x1a40, 0x15, 0x1a60, 0x3e, AREA + SHELL + HOST, (
        [],
        ['C call vslot 0', 'F + 0xc88 x1', 'K 1 x1', 'K 4 x2'])),
    ('Area_Arabia::InitTempAlpo', 0x1a60, 0x1, 0x1aa0, 0x185, AREA + SHELL, (
        [],
        ['C call dword ptr [imp:?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z]', 'C call dword ptr [imp:?Detach@XDLink@@UAEXXZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?MoveAlpoToHere@Oberon@@QBEAAVAlpoSprite@@AAV2@H@Z]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call fn:XTRect::Inset', 'C call imp:__RTDynamicCast', 'C call vslot 0x2d8', 'C call vslot 0x38', 'C call vslot 0xbc', 'C call vslot 4', 'F + 0x130 x1', 'F + 0x2ac x1', 'F + 0xc x3', 'F + 0xc98 x1', 'F + 0xca4 x3', 'F + 4 x3', 'F + 8 x1', 'F - 0xfa x1', 'K -0x32 x2', 'K -1 x1', 'K 0x2ac x1', 'K 1 x3', 'K 2 x4', 'K 5 x1', 'K ptr:str:\\Resource\\Toyz\\Olive Treat Dish.toy x1', 'K td:.?AVToySprite@@ x1', 'K td:.?AVXDownload@@ x1'])),
    ('Area_Arabia::KillTempAlpo', 0x1a70, 0x1, 0x1c30, 0xa7, AREA + SHELL, (
        [],
        ['C call imp:__RTDynamicCast', 'C call imp:__RTDynamicCast', 'C call vslot 0x6c', 'F + 0x3b64 x2', 'F + 0xc x1', 'F + 0xc98 x1', 'F + 0xca4 x4', 'F + 4 x4', 'F + 8 x4', 'K 1 x1', 'K td:.?AVAlpoSprite@@ x1', 'K td:.?AVArea@@ x1', 'K td:.?AVHost@@ x2'])),
    ('Area_Arabia::RealFillOnce', 0x1a80, 0xa5, 0x1ce0, 0x3, AREA + SHELL, (
        ['C call vslot 0x20', 'C call vslot 0x20', 'C call vslot 0x20', 'C call vslot 0x20', 'K 0x118 x1', 'K 0x12c x1', 'K 0x21c x1', 'K 0x370 x1', 'K 0x384 x3', 'K 0x3e8 x1', 'K str:Blue Tasselled Pillow x1', 'K str:Genie Lamp x1', 'K str:Olive Treat Dish x1', 'K str:Snake Basket x1'],
        [])),
    ('Area_Arabia::MakeHostCharacter', 0x1b30, 0x369, 0x1cf0, 0x366, AREA + SHELL + HOST, (
        ['K 0x2b x1'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ]', 'K 0x2a x1'])),
    ('helper MakeHostCharacter', 0x1ea0, 0x90, 0x2060, 0x90, AREA + SHELL + HOST, None),
    ('Area_Arabia::SetHostCharacterInfo', 0x1f30, 0x8d, 0x20f0, 0x8d, AREA + SHELL + HOST, None),
    ('Area_Arabia::KillHostCharacter', 0x1fc0, 0x86, 0x2180, 0x8c, AREA + SHELL + HOST, (
        ['F + 0x24 x1'],
        ['C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'F + 0x24 x2'])),
    ('GetLoadInfo', 0x2050, 0x2c, 0x2210, 0x2c, NONE, None),
    ('GetSprite', 0x2080, 0x117, 0x2240, 0xa7, AREA + SHELL, (
        ['C call dword ptr [imp:??0DownloadArea@@QAE@XZ]', 'C call dword ptr [imp:??0XDLink@@QAE@XZ]', 'F + 0xc x1', 'F + 0xc18 x1', 'F + 0xc6c x1', 'F + 0xca8 x1', 'F + 4 x4', 'F + 8 x1', 'K data:fcffffff x1', 'K vt:.?AV?$XTSmartPtr@PAVAlpoSprite@@@@+0 x1', 'K vt:.?AVArea_Arabia@@+0 x1', 'K vt:.?AVArea_Arabia@@+ae8 x1', 'K vt:.?AVArea_Arabia@@+c18 x1', 'K vt:.?AVArea_Arabia@@+ca8 x1'],
        ['C call fn:Area_Arabia::Area_Arabia', 'K 1 x1'])),
    ('XDownload::deleting destructor', 0x21b0, 0x20, 0x2300, 0x20, NONE, None),
    ('GetFilmstrip', 0x21d0, 0x21, 0x2320, 0x21, AREA + SHELL, None),
    ('operator new', 0x2200, 0xf, 0x2350, 0xf, NONE, None),
    ('crt 1', 0x2210, 0xd, 0x2360, 0xd, NONE, None),
    ('GetDLLVersion', 0x2220, 0x6, 0x2370, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('XTSmartPtr<AlpoSprite>::slot c', 0x2230, 0x1, 0x2380, 0x1, NONE, None),
    ('XTSmartPtr<AlpoSprite>::Detach', 0x2240, 0x2f, 0x2390, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::operator=', 0x2270, 0x4b, 0x23c0, 0x4b, NONE, None),
    ('XTSmartPtr<AlpoSprite> copy constructor', 0x22c0, 0x6d, 0x2410, 0x6d, NONE, None),
    ('XTSmartPtr<AlpoSprite>::XTSmartPtr', 0x2330, 0x6a, 0x2480, 0x6a, NONE, None),
    ('XTSmartPtr<AlpoSprite>::~XTSmartPtr', 0x23a0, 0x2a, 0x24f0, 0x2a, NONE, None),
    ('XTSmartPtr<Ledge>::slot c', 0x23d0, 0x1, 0x2520, 0x1, NONE, None),
    ('XTSmartPtr<Ledge>::Detach', 0x23e0, 0x2f, 0x2530, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::deleting destructor', 0x2410, 0x1f, 0x25a0, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::deleting destructor', 0x2430, 0x1f, 0x25c0, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::~XTSmartPtr', 0x2450, 0x2a, 0x25e0, 0x2a, NONE, None),
    ('helper RealInitArea 3', 0x25e0, 0x11, 0x2690, 0x11, NONE, None),
    ('Area_Arabia::adjustor BannerAble', 0x2600, 0xb, 0x2750, 0xb, AREA + SHELL, None),
    ('Area_Arabia::adjustor XSmartObject', 0x2610, 0xb, 0x2760, 0xb, AREA + SHELL, None),
    ('type_info copy', 0x2630, 0xb, 0x27a0, 0xb, NONE, None),
    ('crt type_info', 0x263b, 0x39, 0x27ab, 0x39, NONE, None),
    ('crt 2', 0x2674, 0xab, 0x27e4, 0xab, NONE, None),
    ('crt DllMain entry', 0x271f, 0x9d, 0x288f, 0x9d, NONE, None),
    ('crt 3', 0x27ce, 0x44, 0x293e, 0x44, NONE, None),
    ('crt 4', 0x2812, 0x20, 0x2982, 0x20, NONE, None),
]
# Only in the earlier module: the stack-trace initializer, SetAdjRegion's rectangle helper and the two ledge-list
# helpers RealInitArea calls (Petz 5 builds the same list with other helpers and inline code).
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('CRect::CRect', 0x2480, 0x20),
                ('helper RealInitArea append', 0x24a0, 0xa1), ('helper RealInitArea grow', 0x2550, 0x8e)]
# Only in Petz 5's module: Scarab Crunch's RunClicks and RealGoToArea, the local table copy of the executable's
# Sprite_StaticVaseLid (its destructor and two adjustors), the themed toy's smart pointer, InitTempAlpo's rectangle
# helper and RealInitArea's two ledge-list helpers.
LATER_ONLY = [
    ('Area_Arabia::RealGoToArea', 0x12e0, 0xd2), ('Sprite_StaticVaseLid::deleting destructor', 0x13c0, 0x2c),
    ('Area_Arabia::RunClicks', 0x16f0, 0xd4), ('XTSmartPtr<ToySprite>::slot c', 0x2560, 0x1),
    ('XTSmartPtr<ToySprite>::Detach', 0x2570, 0x2f), ('XTSmartPtr<ToySprite>::deleting destructor', 0x2610, 0x1f),
    ('XTSmartPtr<ToySprite>::~XTSmartPtr', 0x2630, 0x2a), ('XTRect::Inset', 0x2660, 0x2d),
    ('helper RealInitArea grown size', 0x26b0, 0x37), ('helper RealInitArea reallocate', 0x26f0, 0x58),
    ('Sprite_StaticVaseLid::adjustor +364c', 0x2770, 0xb), ('Sprite_StaticVaseLid::adjustor XSmartObject', 0x2780, 0xb),
]
# Area table: the earlier slot of each own body and its Petz 5 slot, as in the Gypsy Circus. Petz 5 adds its own
# RunClicks (+0) and RealGoToArea (+78), which the earlier room inherits (Host::RunClicks, Area::RealGoToArea at +100).
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0x9c: 0xe8, 0xa4: 0xf0, 0xbc: 0xf8, 0xc4: 0x30,
            0x104: 0x7c, 0x110: 0x8c, 0x114: 0x90, 0x134: 0x138, 0x138: 0x13c}
LATER_OWN = {0x0: 'Area_Arabia::RunClicks', 0x78: 'Area_Arabia::RealGoToArea'}
# The other tables of the classes both modules have: (class and sub-object, earlier rva, slots, Petz 5 rva, slots).
TABLES = [('Area_Arabia XSmartObject', 0x32ac, 3, 0x458c, 3), ('Area_Arabia BannerAble', 0x32bc, 3, 0x459c, 3),
          ('Area_Arabia XSound', 0x32cc, 2, 0x45ac, 2), ('XTSmartPtr<AlpoSprite>', 0x3418, 4, 0x4710, 4),
          ('Ledge', 0x3434, 3, 0x4a30, 3), ('XTSmartPtr<Ledge>', 0x3444, 4, 0x4a40, 4), ('XDownload', 0x3458, 2, 0x4a54, 2)]
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x32ac, 0x458c): (0x928, 0xca8), (0x32bc, 0x459c): (0x7b4, 0xc18), (0x32cc, 0x45ac): (0x684, 0xae8)}


def toy(name):
    return f'\\Resource\\Toyz\\{name}.toy'


@unittest.skipIf(SKIP, SKIP)
class RestoredArabiaSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Arabia.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        # The earlier GetSprite builds the room inline in 0x934 bytes; Petz 5's allocates 0xcb4 bytes for its
        # constructor. The vbtables are (-4, the vbase less 4).
        for version, start, size, vbtable, vbase in [(4, 0x2080, 0x934, 0x3428, 0x924), (5, 0x2240, 0xcb4, 0x4720, 0xca4)]:
            image = self.room[version].image
            self.assertIn(b'\x68' + struct.pack('<I', size), image[start:start + 0x30])
            self.assertEqual(struct.unpack_from('<ii', image, vbtable), (-4, vbase))

    def test_module_classes(self):
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        # Petz 5's module adds the vase lid (with the classes of its RTTI) and the themed toy's smart pointer.
        self.assertEqual(self.room[5].type_names() - self.room[4].type_names(),
                         {b'.?AVSprite_StaticVaseLid@@', b'.?AVScriptSprite@@', b'.?AVXSprite@@', b'.?AVAlpoSprite@@',
                          b'.?AV?$XTSmartPtr@PAVToySprite@@@@'})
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
        # The inherited slots import the same exe methods, except Petz 5's CheckForMiniGameStart; the earlier room
        # inherits the two bodies Petz 5's overrides.
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new) + ['?RunClicks@Host@@UAEXXZ', '?RealGoToArea@Area@@UAEXXZ']))
        self.assertEqual((old[0], old[0x100 // 4]),
                         (('imp', '?RunClicks@Host@@UAEXXZ'), ('imp', '?RealGoToArea@Area@@UAEXXZ')))

    def test_class_slots(self):
        for name, t4, n4, t5, n5 in TABLES:
            with self.subTest(table=name):
                self.assertEqual(n4, n5)
                for k in range(n4):
                    old, new = self.room[4].slot(t4, 4 * k), self.room[5].slot(t5, 4 * k)
                    self.assertEqual(old[0], new[0], hex(4 * k))
                    if old[0] == 'imp':
                        self.assertEqual(old[1], new[1], hex(4 * k))
                    else:
                        self.assertEqual(self.names[4][old[1]], self.names[5][new[1]], hex(4 * k))
        # The vase lid is the executable's Sprite_StaticVaseLid: the module's copy of its table holds only the
        # module's deleting destructor and imports every other slot; Petz 5.exe exports its constructor.
        later = self.room[5]
        lid = [later.slot(0x474c, 4 * k) for k in range(184)]
        self.assertEqual([k for k, s in enumerate(lid) if s[0] == 'own'], [0])
        self.assertEqual(later.slot(0x474c, 0x74),
                         ('imp', '?Draw@Sprite_StaticVaseLid@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z'))
        self.assertIn('??0Sprite_StaticVaseLid@@QAE@H@Z', self.exe[5].address)
        self.assertNotIn('??0Sprite_StaticVaseLid@@QAE@H@Z', self.exe[4].address)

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
        earlier, later = self.room[4], self.room[5]
        listing = Routine(earlier, 0x1000, 0x6, self.names[4]).listing()
        self.assertEqual(listing, ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertNotIn('InitStackTraceLibrary', later.imports.values())
        # Each one-sided body decodes over its length; CRect::CRect stores its four arguments as a rectangle.
        for room, rows in [(earlier, EARLIER_ONLY), (later, LATER_ONLY)]:
            for name, rva, length in rows:
                self.assertTrue(Routine(room, rva, length, self.names[4 if room is earlier else 5]).listing(), name)
        self.assertEqual(Routine(earlier, 0x2480, 0x20, self.names[4]).listing()[-1], 'ret 0x10')
        # The earlier Area_Arabia constructor is referenced by no code or data: its GetSprite builds the room inline.
        code = earlier.image[earlier.text[0]:earlier.text[1]]
        calls = [o for o in range(len(code) - 4) if code[o] == 0xe8 and
                 (earlier.text[0] + o + 5 + struct.unpack_from('<i', code, o + 1)[0]) == 0x1120]
        self.assertEqual(calls, [])
        self.assertNotIn(struct.pack('<I', earlier.base + 0x1120), earlier.image[0x1000:0x5000])

    def test_scarab_crunch(self):
        later = self.room[5]
        # RunClicks asks Area::CheckForMiniGameStart (+120) about the vase rectangle (60,300)-(160,460) and hides the
        # four lids (+2d8 with 0) when the game starts.
        self.assertEqual(later.image[0x1706:0x172c], bytes.fromhex(
            'c744240c3c000000c74424102c010000c7442414a0000000c7442418cc010000ff9020010000'))
        self.assertEqual(later.slot(0x45b8, 0x120), ('imp', '?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z'))
        # The constructor sets the mini-game flag (+9d8), its type (+ae0 = 4) and the night picture (+694).
        self.assertEqual(later.image[0x11d1:0x11e9],
                         bytes.fromhex('c686d809000001c786e00a000004000000c6869406000001'))
        # RealGoToArea builds four lids with the executable's constructor and poses each (PlayAnim 0 to 3).
        listing = Routine(later, 0x12e0, 0xd2, self.names[5]).listing()
        self.assertIn('call dword ptr [imp:??0Sprite_StaticVaseLid@@QAE@H@Z]', listing)
        self.assertIn('cmp ebx, 4', listing)
        self.assertIn('call dword ptr [imp:?RealGoToArea@Area@@UAEXXZ]', listing)
        # RunUpdate sends for the host only while the mini-game controller (+9d4) exists and is idle (its +14 clear).
        self.assertEqual(later.image[0x1698:0x16a9], bytes.fromhex('8b86d409000085c0743a8a481484c97533'))
        # The executable makes that controller in Area::RealGoToArea only when +9d8 is set, and deletes it on exit.
        exe = self.exe[5]
        self.assertEqual(exe.address['?RealGoToArea@Area@@UAEXXZ'], 0x4aefd0)
        self.assertEqual(exe.data(0x4af1aa, 8), bytes.fromhex('389ed80900007433'))
        self.assertEqual(exe.data(0x4af1da, 6), bytes.fromhex('8986d4090000'))
        self.assertEqual(exe.address['?RealExitArea@Area@@UAEXXZ'], 0x4af3c0)
        self.assertEqual(exe.data(0x4af47c, 6), bytes.fromhex('389fd8090000'))
        # Area::RunUpdate shows the Arabia help notice (0x20b5) by the room's name ("Arabia", Area +32a), not by the
        # mini-game flag.
        self.assertEqual(exe.address['?RunUpdate@Area@@UAEXXZ'], 0x4addf0)
        self.assertEqual(exe.data(0x4ade72, 6), bytes.fromhex('8db32a030000'))
        self.assertEqual(exe.data(0x4adf19, 8), bytes.fromhex('68a8ae630056ffd5'))
        self.assertEqual(exe.data(0x4adf54, 5), bytes.fromhex('beb5200000'))
        self.assertEqual(exe.data(0x63aea8, 7), b'Arabia\0')
        self.assertEqual(exe.data(0x64756c, 12), b'Arabia Help\0')
        # No code of the earlier module reads the mini-game fields.
        code = self.room[4].image[0x1000:self.room[4].text[1]]
        for field in (0x9d4, 0x9d8, 0xae0):
            self.assertNotIn(struct.pack('<I', field), code, hex(field))

    def test_name_tables(self):
        gifts = [toy(name) for name in ('Ruby', 'Diamond', 'Emerald', 'Sapphire', 'ScarabA', 'ScarabB')]
        # The earlier table before the gifts names four toys, among them a file no installation has
        # ("Blue Tasselled.toy"); no code or data of the module refers to it. Petz 5's InitTempAlpo loads one of five
        # themed toys, Nest Bed among them.
        unused = [toy('Snake Basket'), toy('DoubloonB'), toy('Blue Tasselled'), toy('Red Round Pillow')]
        themed = [toy(name) for name in ('Olive Treat Dish', 'Blue Tasselled Pillow', 'Genie Lamp', 'Snake Basket',
                                         'Nest Bed')]
        for version, table, names in [(4, 0x4144, unused), (4, 0x4154, gifts), (5, 0x6144, themed), (5, 0x6158, gifts)]:
            room = self.room[version]
            self.assertEqual([room.cstring(room.dword(table + 4 * k) - room.base) for k in range(len(names))], names,
                             (version, hex(table)))
        earlier = self.room[4]
        for k in range(4):
            self.assertNotIn(struct.pack('<I', earlier.base + 0x4144 + 4 * k), earlier.image[0x1000:0x5000])
        for name in ('Blue Tasselled Pillow', 'Red Round Pillow', 'DoubloonB', 'Snake Basket'):
            self.assertTrue((installation(4) / 'Resource/Toyz' / f'{name}.toy').is_file(), name)
        self.assertFalse((installation(4) / 'Resource/Toyz/Blue Tasselled.toy').is_file())
        self.assertFalse((installation(4) / 'Resource/Toyz/Nest Bed.toy').is_file())

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 27)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('SRF', 'ARABIA'), ('TXT', 'SOUNDS_AREA_ARABIA'), ('BMP', 'ICON_ARABIA'), ('LNZ', 'MT-ARABHOST'),
                    ('LNZ', 'SI-ARABHOST'), (6, 1), (6, 63), (10, 1003), *waves]:
            self.assertEqual(old[key], new[key], key)
        # The LoadInfo: Area_Arabia, Arabia, id 5015, flags 0x41.
        data = old[(10, 1003)]
        self.assertEqual((data[4:16], data[0x24:0x2b]), (b'Area_Arabia\0', b'Arabia\0'))
        self.assertEqual(struct.unpack_from('<II', data, 0x44), (5015, 0x41))
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day and night picture.
        for version, name, depth in [(4, 'ARABIA', 8), (5, 'ARABIA', 24), (5, 'ARABIAN', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertEqual({name for kind, name in old if kind == 'BMP'}, {'ARABIA', 'ICON_ARABIA'})
        self.assertEqual({name for kind, name in new if kind == 'BMP'}, {'ARABIA', 'ARABIAN', 'ICON_ARABIA'})
        # Banner events: the same rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        for name, numbers, start in [('BEVENT_ARABIA', [b'123', b'124'], b'Welcome to Arabia!'),
                                     ('BEVENT_CAT_SI_ARABHOST', [b'125'], b'Its your new friend Pharoah!'),
                                     ('BEVENT_DOG_MT_ARABHOST', [b'126'], b'Jones is back from his desert adventures!')]:
            earlier, later = rows(old[('TXT', name)]), rows(new[('TXT', name)])
            self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later], name)
            self.assertEqual([row[0] for row in later], numbers, name)
            self.assertTrue(earlier[0][0].startswith(start), name)
        self.assertEqual(new[('TXT', 'ABOUT_ARABIA')], b'704\r\n705\r\n706\r\n707\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_ARABIA')].startswith(b'While the Prince is away, the Petz will play!'))

    def test_own_answers(self):
        # Both rooms answer outdoors (false) and mice (true) themselves; GetWorldBoundary raises Area's top by 1000.
        for version, indoor, mice, boundary in [(4, 0x11f0, 0x1200, 0x1760), (5, 0x1210, 0x1220, 0x1850)]:
            image = self.room[version].image
            self.assertEqual((image[indoor:indoor + 3], image[mice:mice + 3]), (b'\x32\xc0\xc3', b'\xb0\x01\xc3'))
            self.assertIn(bytes.fromhex('0518fcffff'), image[boundary:boundary + 0x1b])

    def test_day_and_night_fields(self):
        # Petz 5's constructor sets the night picture (+694) at 11e2; neither module sets a dusk picture (+6a9) or
        # the weather flags (+9bc, +9bd), and no code of either reads the day and night controller (+690).
        for version in (4, 5):
            room = self.room[version]
            code = room.image[room.text[0]:room.text[1]]
            self.assertNotIn(struct.pack('<I', 0x690), code, version)
            for field, count in [(0x694, 1), (0x6a9, 0), (0x9bc, 0), (0x9bd, 0)]:
                self.assertEqual(code.count(struct.pack('<I', field)), count if version == 5 else 0,
                                 (version, hex(field)))
        self.assertEqual(self.room[5].image[0x11e2:0x11e9], bytes.fromhex('c6869406000001'))

    def test_prop_art(self):
        # The earlier module carries no prop film; Petz 5's carries the four vase lids the executable's
        # Sprite_StaticVaseLid poses (one frame each).
        old, new = self.room[4].resources(), self.room[5].resources()
        self.assertEqual({key for key in old if key[0] in ('FLH', 'FLM', 'SPR')}, set())
        self.assertEqual({key for key in new if key[0] in ('FLH', 'FLM', 'SPR')}, {('SPR', 'VASELIDS')})
        self.assertEqual(spr_groups(new[('SPR', 'VASELIDS')]),
                         [('vase01lidpopanim', 1, (518, 244, 553, 255)), ('vase02lidpopanim', 1, (651, 222, 674, 247)),
                          ('vase03lidpopanim', 1, (805, 302, 845, 317)), ('vase04lidpopanim', 1, (911, 265, 952, 283))])


if __name__ == '__main__':
    unittest.main()
