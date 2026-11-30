"""The Snow Scene of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. The comparison is described in
tests/petz/restored_room_source.py, the findings in docs/petz/world/restored-rooms.md and docs/data/rooms/.
The layout values the room shares with the Family Room (Area, AlpoSprite, the shell globals, the filmstrip and the
pet's goal fields and slots) are proven by tests/petz/test_native_restored_family_room_source.py and
tests/petz/test_native_restored_back_yard_source.py, the motion fields by tests/petz/test_native_restored_beach_source.py,
the host's pet field and goal numbers by tests/petz/test_native_restored_gypsy_circus_source.py.
"""
import hashlib
import struct
import unittest

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, compare, evidence, flh_groups,
                                             installation, missing_installation, spr_groups)

SKIP = missing_installation()
MODULES = {4: '9d013f9f215c1683266e915edd46abce8eb1d1e7e4cd6481d36fad7e48fecc48',
           5: '3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63'}
AREA_TABLES = {4: (0x87a0, 79), 5: (0x8760, 80)}

# Area_SnowScene on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields move in four
# blocks: +90c..+947 (the host's smart pointer and flag and the ambient sounds' state) by 0x360, +958..+967 (the pet
# and the index of the last downloaded script among them) by 0x358, the script stamps (+96c, four of them; Petz 5
# eight) by 0x354 and the Smoke (+994) by 0x34c. The earlier Snow (+968), trees (+97c..+988), geese (+98c, +990) and
# the geese's call flag and flight tick (+950, +954) have no Petz 5 counterpart; the vbase +998 is +ce8. The size
# pushed is the room's; PlaySoundIndexMaybe is the Area slot +12c or +130.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x998: 0xce8},
             ranges=((0x90c, 0x947, 0x360), (0x958, 0x967, 0x358), (0x96c, 0x96f, 0x354), (0x994, 0x997, 0x34c)),
             slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+998', '@@+ce8'), ('sub ecx, 0x314', 'sub ecx, 0x200'),
                   ('push 0x9a4', 'push 0xcf4')),
             film=True)
# The destructor works from the XSound sub-object (+684 or +ae8): the host's link is +288 or +184 from it.
XSOUND_VIEW = Rules(fields={0x680: 0xae4}, ranges=((0x288, 0x2c3, -0x104),))
# The host, as in the Gypsy Circus; KillHostCharacter also calls SetHostCharacterInfo (+bc or +f8) and RunUpdate
# PlaySoundIndex (+128 or +12c).
HOST = Rules(fields={0x3d54: 0x3d50, 0x4b74: 0x4b64}, slots={0x130: 0x134, 0x134: 0x138, 0x138: 0x13c})
HOST_INFO = Rules(slots={0xbc: 0xf8})
SOUND = Rules(slots={0x128: 0x12c})
# The Area slot GetHorizonAt (+6c or +bc) and the pet fields PatchDownloadedScripts reads, as in the Back Yard.
HORIZON = Rules(slots={0x6c: 0xbc})
PET = Rules(fields={0x3d54: 0x3d50, 0x3e10: 0x3e0c})
# AlpoSprite, as in the Family Room: slots from 0x198 move by -4, the LoadInfo, depth, deletion and filmstrip fields
# (and the Host-relative view of the filmstrip) by -4 or -8.
ALPO_FIELDS = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78,
                            0x3c2c: 0x3c24, 0x7fc: 0x7f4})
ALPO = ALPO_FIELDS + Rules(shift=(0x198, -4), film=True)
# The sprites RealInitArea builds inline (Sprite_GoalUtil, Sprite_Lair, Sprite_Util): their own fields and vbases move
# with AlpoSprite's end by -8.
INLINE = Rules(ranges=((0x3c68, 0x3cff, -8),),
               text=(('Sprite_GoalUtil@@+3c70', 'Sprite_GoalUtil@@+3c68'), ('Sprite_Lair@@+3c68', 'Sprite_Lair@@+3c60'),
                     ('Sprite_Util@@+3c68', 'Sprite_Util@@+3c60'), ('push 0x3c7c', 'push 0x3c74'),
                     ('push 0x3c74', 'push 0x3c6c')))
# The room's sprite classes that keep their fields under AlpoSprite's end (Sprite_Tree, Sprite_Util and Sprite_Lair:
# vbase +3c68 or +3c60; Sprite_GeeseNS, Sprite_GeeseEW and Sprite_GoalUtil: +3c70 or +3c68). Sprite_Smoke keeps its
# vbase +3c68 (Petz 5 adds a field at +3c60) and needs no rule of its own.
SPRITE = ALPO + Rules(ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)),
                      text=(('Sprite_Tree@@+3c68', 'Sprite_Tree@@+3c60'), ('Sprite_Util@@+3c68', 'Sprite_Util@@+3c60'),
                            ('Sprite_Lair@@+3c68', 'Sprite_Lair@@+3c60'),
                            ('Sprite_GeeseNS@@+3c70', 'Sprite_GeeseNS@@+3c68'),
                            ('Sprite_GeeseEW@@+3c70', 'Sprite_GeeseEW@@+3c68'),
                            ('Sprite_GoalUtil@@+3c70', 'Sprite_GoalUtil@@+3c68'), ('sub ecx, 0x3c70', 'sub ecx, 0x3c68'),
                            ('sub ecx, 0x3c68', 'sub ecx, 0x3c60'), ('push 0x3c7c', 'push 0x3c74'),
                            ('push 0x3c74', 'push 0x3c6c')))
# The geese: speed and angle (as in the Beach) and the flag UpdateFilmstripAndRect tests (+3694 or +3690).
MOTION = Rules(fields={0x3bd8: 0x3bd0, 0x3bdc: 0x3bd4, 0x3be0: 0x3bd8, 0x3be4: 0x3bdc, 0x7a8: 0x7a0, 0x7ac: 0x7a4,
                       0x7b0: 0x7a8, 0x7b4: 0x7ac, 0x3b68: 0x3b64, 0x738: 0x734})
FLAG = Rules(fields={0x3694: 0x3690})
# The pet the goals work on, as in the Family Room and the Back Yard, and the fields and slots the Snow Scene's goals,
# plan and state add (test_layout_values, test_pet_slots); the goal utility's own fields move by -8.
GOAL = Rules(fields={0x369a: 0x3696, 0x3d54: 0x3d50, 0x3e08: 0x3e04, 0x4904: 0x4900, 0x3ce8: 0x3ce0},
             slots={0x1e8: 0x1e4, 0x2f0: 0x2ec, 0x304: 0x300, 0x45c: 0x47c, 0x460: 0x480, 0x7d8: 0x7e8, 0x7e0: 0x7f0,
                    0x7e4: 0x7f4, 0x3a4: 0x3a0, 0x414: 0x410, 0x418: 0x414},
             text=((', 0x369a', ', 0x3696'),))
PET_FIELDS = {0x3ea4: 0x3ea0, 0x4ac4: 0x4ac0, 0x4ad0: 0x4acc, 0x4b14: 0x4b10, 0x4b24: 0x4b20, 0x4b30: 0x4b2c,
              0x4b34: 0x4b30, 0x4b74: 0x4b64, 0x4b7c: 0x4b6c, 0x4b98: 0x4b88, 0x4b99: 0x4b89, 0x4ba0: 0x4b90,
              0x4ba4: 0x4b94, 0x4b20: 0x4b1c}
PET_SLOTS = {0x31c: 0x318, 0x354: 0x350, 0x35c: 0x358, 0x378: 0x374, 0x3b4: 0x3b0, 0x484: 0x4a0, 0x4cc: 0x4e8,
             0x5e4: 0x600, 0x67c: 0x690, 0x6ac: 0x6c0, 0x6cc: 0x6e0, 0x8a4: 0x8a8, 0x8bc: 0x8c0, 0x8c0: 0x8c4,
             0x8b4: 0x8b8}
GOAL2 = GOAL + Rules(fields=PET_FIELDS, ranges=((0x3c68, 0x3c6f, -8),), slots=PET_SLOTS)
# The shell globals (the tick and a cursor value) and the filmstrip object (its frame stack and current frame).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
FILM_OBJECT = Rules(fields={0x14: 0x114, 0x1a: 0x112})
NONE = Rules()

# The pet fields the goals add, the flag of UpdateFilmstripAndRect: (earlier export, bytes, Petz 5 export, bytes).
LAYOUT_EVIDENCE = [
    ('?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ', '8a8694360000', '?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ',
     '8a8690360000'),
    ('?Clone@StateEatFromHand@@UBEPAVState@@XZ', '889ea43e0000', '?Clone@StateEatFromHand@@UBEPAVState@@XZ',
     '889ea03e0000'),
    ('?Clone@StateMetascript@@UBEPAVState@@XZ', '8dbec44a0000', '?Clone@StateMetascript@@UBEPAVState@@XZ', '8dbec04a0000'),
    ('?Clone@StateMetascript@@UBEPAVState@@XZ', '8b8ed04a0000', '?Clone@StateMetascript@@UBEPAVState@@XZ', '8b8ecc4a0000'),
    ('?BeSprayedBySprite3@PetSprite@@UAEXPAVAlpoSprite@@W4UAction@@_N@Z', '8d8e144b0000',
     '?BeSprayedBySprite3@PetSprite@@UAEXPAVAlpoSprite@@W4UAction@@_N@Z', '8d8e104b0000'),
    ('?BeSprayedBySprite3@PetSprite@@UAEXPAVAlpoSprite@@W4UAction@@_N@Z', '8d8f244b0000',
     '?BeSprayedBySprite3@PetSprite@@UAEXPAVAlpoSprite@@W4UAction@@_N@Z', '8d8f204b0000'),
    ('?BeSprayedBySprite3@PetSprite@@UAEXPAVAlpoSprite@@W4UAction@@_N@Z', '8b87304b0000',
     '?BeSprayedBySprite3@PetSprite@@UAEXPAVAlpoSprite@@W4UAction@@_N@Z', '8b872c4b0000'),
    ('??0StateSprayed@@QAE@XZ', '8b86344b0000', '??0StateSprayed@@QAE@XZ', '8b86304b0000'),
    ('??0StateSprayed@@QAE@XZ', '8b8e204b0000', '??0StateSprayed@@QAE@XZ', '8b8e1c4b0000'),
    ('??0StateSprayed@@QAE@XZ', '8a86984b0000', '??0StateSprayed@@QAE@XZ', '8a86884b0000'),
    ('?Clone@StateLeanOnLedge@@UBEPAVState@@XZ', 'c6867c4b0000', '?Clone@StateLeanOnLedge@@UBEPAVState@@XZ',
     'c6866c4b0000'),
    ('?Clone@StatePotatoBug@@UBEPAVState@@XZ', '889e994b0000', '?Clone@StatePotatoBug@@UBEPAVState@@XZ', '889e894b0000'),
    ('?Clone@StatePotatoBug@@UBEPAVState@@XZ', '8986a04b0000', '?Clone@StatePotatoBug@@UBEPAVState@@XZ', '8986904b0000'),
    ('?Execute@StateSpinOnAFoot@@UAEXAAVCharacterSprite@@_N1@Z', '8b86a44b0000',
     '?Execute@StateSpinOnAFoot@@UAEXAAVCharacterSprite@@_N1@Z', '8b86944b0000'),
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
    ('Filmstrip::deleting destructor', 0x1a00, 0x20, 0x13f0, 0x20, SPRITE + SHELL, None),
    ('Sprite_Tree::Sprite_Tree', 0x1740, 0xd4, 0x14b0, 0xd4, SPRITE + SHELL, None),
    ('Sprite_Tree::GetClassID', 0x1820, 0x5, 0x1590, 0x5, SPRITE + SHELL, None),
    ('Sprite_Tree::deleting destructor', 0x1830, 0x2b, 0x15a0, 0x2b, SPRITE + SHELL, None),
    ('Sprite_Tree::~Sprite_Tree', 0x1860, 0x6, 0x15d0, 0x6, SPRITE + SHELL, None),
    ('Sprite_Tree::module virtual', 0x1870, 0x18e, 0x15e0, 0x18e, SPRITE + SHELL, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1', 'K str:\\Art\\Sprites\\Area\\Tree_X1.flm x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\Tree_X1.spr x1'])),
    ('Sprite_Smoke::Sprite_Smoke', 0x1a20, 0xd4, 0x1770, 0xda, ALPO + SHELL, (
        [],
        ['F + 0x3c60 x1'])),
    ('Sprite_Smoke::GetClassID', 0x1b00, 0x5, 0x1850, 0x5, ALPO + SHELL, None),
    ('Sprite_Smoke::deleting destructor', 0x1b10, 0x2b, 0x1860, 0x2b, ALPO + SHELL, None),
    ('Sprite_Smoke::~Sprite_Smoke', 0x1b40, 0x6, 0x1890, 0x6, ALPO + SHELL, None),
    ('Sprite_Smoke::module virtual', 0x1b50, 0x187, 0x18a0, 0x187, ALPO + SHELL, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1', 'K data:00000000 x1', 'K data:47020000 x1', 'K str:Smoke x3', 'K str:\\Art\\Sprites\\Area\\Smke_X1.flm x1'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'F + 0x3c60 x2', 'K 0x150 x1', 'K str:Smoke x1', 'K str:SmokeDay x2', 'K str:SmokeNight x2', 'K str:\\Art\\Sprites\\Area\\SnowScene\\SnowSmoke.spr x1'])),
    ('Sprite_Smoke::RunUpdate', 0x1ce0, 0x56, 0x1a30, 0xb0, ALPO + SHELL + FILM_OBJECT, (
        ['F + 0x7f4 x1', 'K str:Smoke x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Reset@Petz5Filmstrip@@QAEX_N@Z]', 'F + 0x7f4 x2', 'F + 0x830 x4', 'K 1 x1', 'K data:00000000 x5', 'K str:SmokeDay x1', 'K str:SmokeNight x1'])),
    ('Sprite_GeeseNS::Sprite_GeeseNS', 0x1d40, 0xda, 0x1ae0, 0xda, SPRITE + SHELL, None),
    ('Sprite_GeeseNS::GetClassID', 0x1e20, 0x5, 0x1bc0, 0x5, SPRITE + SHELL, None),
    ('Sprite_GeeseNS::deleting destructor', 0x1e30, 0x2b, 0x1bd0, 0x2b, SPRITE + SHELL, None),
    ('Sprite_GeeseNS::~Sprite_GeeseNS', 0x1e60, 0x6, 0x1c00, 0x6, SPRITE + SHELL, None),
    ('Sprite_GeeseNS::module virtual', 0x1e70, 0xf3, 0x1c10, 0xf3, SPRITE + SHELL, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1', 'K str:\\Art\\Sprites\\Area\\Gees_V1.flm x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\Gees_V1.spr x1'])),
    ('Sprite_GeeseNS::RunUpdate', 0x1f70, 0x6a, 0x1d10, 0x6d, SPRITE + SHELL + FILM_OBJECT + MOTION, None),
    ('Sprite_GeeseNS::Start', 0x1fe0, 0x144, 0x1d80, 0x122, SPRITE + SHELL + MOTION + FLAG, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'F + 0xc x2', 'F + 4 x2', 'F + 8 x2'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0xc x1', 'F + 4 x1', 'F + 8 x1'])),
    ('Sprite_GeeseEW::Sprite_GeeseEW', 0x2130, 0xe0, 0x1eb0, 0xe0, SPRITE + SHELL, None),
    ('Sprite_GeeseEW::GetClassID', 0x2210, 0x5, 0x1f90, 0x5, SPRITE + SHELL, None),
    ('Sprite_GeeseEW::deleting destructor', 0x2220, 0x2b, 0x1fa0, 0x2b, SPRITE + SHELL, None),
    ('Sprite_GeeseEW::~Sprite_GeeseEW', 0x2250, 0x6, 0x1fd0, 0x6, SPRITE + SHELL, None),
    ('Sprite_GeeseEW::module virtual', 0x2260, 0xf3, 0x1fe0, 0xf3, SPRITE + SHELL, (
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]', 'K 0x12c x1', 'K str:\\Art\\Sprites\\Area\\Gees_H1.flm x1'],
        ['C call dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]', 'K 0x150 x1', 'K str:\\Art\\Sprites\\Area\\Gees_H1.spr x1'])),
    ('Sprite_GeeseEW::RunUpdate', 0x2360, 0x111, 0x20e0, 0x114, SPRITE + SHELL + FILM_OBJECT + MOTION, (
        [],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'])),
    ('Sprite_GeeseEW::Start', 0x2480, 0x17b, 0x2200, 0x15b, SPRITE + SHELL + MOTION + FLAG, (
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'C call dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'F + 0xc x2', 'F + 4 x2', 'F + 8 x2'],
        ['C call dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0xc x1', 'F + 4 x1', 'F + 8 x1'])),
    ('Area_SnowScene::Area_SnowScene', 0x2600, 0xe4, 0x2360, 0xd9, AREA + SHELL, (
        ['F + 0x97c x1', 'F + 0x980 x1', 'F + 0x984 x1', 'F + 0x988 x1', 'F + 0x98c x1', 'F + 0x990 x1'],
        ['F + 0x694 x1', 'F + 0x9bc x1', 'F + 0x9bd x1', 'F + 0xce4 x1'])),
    ('Area_SnowScene::GetIsIndoor', 0x26f0, 0x3, 0x2440, 0x3, AREA + SHELL, None),
    ('Area_SnowScene::GetHasMice', 0x2700, 0x3, 0x2450, 0x3, AREA + SHELL, None),
    ('Area_SnowScene::deleting destructor (XSound)', 0x2710, 0x35, 0x2460, 0x35, AREA + SHELL, None),
    ('Area_SnowScene::~Area_SnowScene', 0x2750, 0x38, 0x24a0, 0x38, AREA + SHELL + XSOUND_VIEW, None),
    ('Area_SnowScene::RealExitArea', 0x2790, 0x15, 0x24e0, 0x15, AREA + SHELL + HOST, None),
    ('Area_SnowScene::RunUpdate', 0x27b0, 0x52e, 0x2500, 0x4b4, AREA + SHELL + HOST + SOUND, (
        ['C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call ebp', 'C call ebp', 'C call fn:Sprite_GeeseEW::Start', 'C call fn:Sprite_GeeseNS::Start', 'C call vslot 0x12c', 'F + 0x3c68 x2', 'F + 0x3c6c x2', 'F + 0x950 x4', 'F + 0x954 x2', 'F + 0x98c x3', 'F + 0x990 x3', 'K 0x14 x4', 'K 0x1c x1', 'K 0x70 x1', 'K 0x80000001 x3', 'K 0x8c x1', 'K 0xe x1', 'K 0xf0 x2', 'K 0xfffffffe x3', 'K 2 x29', 'K 3 x4'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?rand2@@YAHHH@Z]', 'C call dword ptr [imp:?rand2@@YAHHH@Z]', 'C call edi', 'C call edi', 'C call vslot 0x130', 'F + 0x14 x2', 'F + 0x3c60 x4', 'F + 0x690 x2', 'F + 0xce0 x1', 'F + 0xce4 x2', 'F + 1 x1', 'K 0x14 x5', 'K 0x80000001 x1', 'K 0xa0 x1', 'K 0xc8 x1', 'K 0xf0 x1', 'K 0xfffffffe x1', 'K 2 x28', 'K 3 x3'])),
    ('Area_SnowScene::SetAdjRegion', 0x2ce0, 0x2e6, 0x29c0, 0x2e6, AREA + SHELL, None),
    ('Area_SnowScene::GetWorldBoundary', 0x2fd0, 0x1b, 0x2cb0, 0x1b, AREA + SHELL, None),
    ('Area_SnowScene::RealInitArea', 0x2ff0, 0x69f, 0x2cd0, 0x691, AREA + SHELL + ALPO_FIELDS + INLINE, (
        ['F + 0x950 x1', 'F + 0x954 x1', 'K 4 x3', 'K 8 x1', 'K data:9c4e9d4e x1', 'K data:9d4e9e4e x1', 'K data:9e4e0162 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K 4 x2', 'K 8 x2', 'K data:9a4e9b4e x1', 'K data:9b4e9c4e x1', 'K data:9c4e0162 x1'])),
    ('GoalActCold::~GoalActCold', 0x3690, 0xc, 0x3370, 0xc, GOAL + SHELL, None),
    ('GoalActCold::Clone', 0x36a0, 0x57, 0x3380, 0x57, GOAL + SHELL, None),
    ('GoalActCold::deleting destructor', 0x3700, 0x1f, 0x33e0, 0x1f, GOAL + SHELL, None),
    ('GoalWatchSnowman::~GoalWatchSnowman', 0x3720, 0xc, 0x3400, 0xc, GOAL + SHELL, None),
    ('GoalWatchSnowman::Clone', 0x3730, 0x57, 0x3410, 0x57, GOAL + SHELL, None),
    ('GoalWatchSnowman::deleting destructor', 0x3790, 0x1f, 0x3470, 0x1f, GOAL + SHELL, None),
    ('GoalRunAndSlide::~GoalRunAndSlide', 0x37b0, 0xc, 0x3490, 0xc, GOAL + SHELL, None),
    ('GoalRunAndSlide::Clone', 0x37c0, 0x57, 0x34a0, 0x57, GOAL + SHELL, None),
    ('GoalRunAndSlide::deleting destructor', 0x3820, 0x1f, 0x3500, 0x1f, GOAL + SHELL, None),
    ('PlanRunAndSlideMetascript::~PlanRunAndSlideMetascript', 0x3840, 0xc, 0x3520, 0xc, GOAL + SHELL, None),
    ('PlanRunAndSlideMetascript::Clone', 0x3850, 0x57, 0x3530, 0x57, GOAL + SHELL, None),
    ('PlanRunAndSlideMetascript::deleting destructor', 0x38b0, 0x1f, 0x3590, 0x1f, GOAL + SHELL, None),
    ('StateRunAndSlideMetascript::~StateRunAndSlideMetascript', 0x38d0, 0x2e, 0x35b0, 0x2e, GOAL + SHELL, None),
    ('StateRunAndSlideMetascript::Clone', 0x3900, 0x57, 0x35e0, 0x57, GOAL + SHELL, None),
    ('StateRunAndSlideMetascript::deleting destructor', 0x3960, 0x1f, 0x3640, 0x1f, GOAL + SHELL, None),
    ('Sprite_Lair::deleting destructor', 0x3980, 0x2c, 0x3660, 0x2c, SPRITE + SHELL, None),
    ('Sprite_Util::deleting destructor', 0x39b0, 0x2c, 0x3690, 0x2c, SPRITE + SHELL, None),
    ('Sprite_GoalUtil::deleting destructor', 0x39e0, 0x2b, 0x36c0, 0x2b, SPRITE + SHELL, None),
    ('Sprite_GoalUtil::~Sprite_GoalUtil', 0x3a10, 0x6, 0x36f0, 0x6, SPRITE + SHELL, None),
    ('Area_SnowScene::InitTempAlpo', 0x3a20, 0x371, 0x3700, 0x2ee, AREA + SHELL + ALPO_FIELDS, (
        ['C call dword ptr [imp:??0AlpoSprite@@QAE@XZ]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?GetNewSessionID@@YAFF@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call dword ptr [imp:?PetzNew@@YAPAXI@Z]', 'C call fn:Sprite_GeeseEW::Sprite_GeeseEW', 'C call fn:Sprite_GeeseNS::Sprite_GeeseNS', 'C call fn:Sprite_Snow::Sprite_Snow', 'C call vslot 0x2d8', 'C call vslot 0x2d8', 'F + 0x130 x4', 'F + 0x3430 x2', 'F + 0x3434 x2', 'F + 0x364c x2', 'F + 0x3665 x2', 'F + 0x3667 x2', 'F + 0x3668 x2', 'F + 0x3669 x2', 'F + 0x366a x2', 'F + 0x968 x3', 'F + 0x97c x1', 'F + 0x98c x2', 'F + 0x990 x2', 'F + 0xaec x4', 'F + 4 x3', 'F + 8 x1', 'K -1 x2', 'K 0x3c74 x2', 'K 0x3c7c x3', 'K 0xfa0 x5', 'K 0xffffffff x5', 'K 1 x5', 'K 2 x3', 'K 4 x3', 'K 5 x1', 'K 6 x1', 'K data:d0feffff x2', 'K data:fcffffff x2', 'K eh:7 x1', 'K vt:.?AVSprite_Smoke@@+0 x1', 'K vt:.?AVSprite_Smoke@@+3430 x1', 'K vt:.?AVSprite_Smoke@@+364c x1', 'K vt:.?AVSprite_Smoke@@+3c68 x1', 'K vt:.?AVSprite_Tree@@+0 x1', 'K vt:.?AVSprite_Tree@@+3430 x1', 'K vt:.?AVSprite_Tree@@+364c x1', 'K vt:.?AVSprite_Tree@@+3c68 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call fn:Sprite_Smoke::Sprite_Smoke', 'C call imp:??0Sprite_Snow@@QAE@XZ', 'C call imp:__RTDynamicCast', 'C call vslot 0x20', 'C call vslot 0xbc', 'F + 0x130 x2', 'F + 0x2ac x1', 'F + 0x2b0 x1', 'F + 0x2b4 x1', 'F + 0x2b8 x1', 'F + 0x3430 x1', 'F + 0x3434 x1', 'F + 0x364c x1', 'F + 0x3665 x1', 'F + 0x3667 x1', 'F + 0x3668 x1', 'F + 0x3669 x1', 'F + 0x3c24 x1', 'F + 0x3c60 x1', 'F + 0xae4 x3', 'F + 0xaec x2', 'F + 0xce4 x2', 'F + 4 x1', 'F - 0xfa x1', 'K -1 x1', 'K 0x2ac x1', 'K 0x32 x4', 'K 0x3c74 x3', 'K 0xfa0 x3', 'K 0xffffffff x2', 'K 1 x7', 'K 2 x4', 'K data:d0feffff x1', 'K data:fcffffff x1', 'K eh:4 x1', 'K str:Carrot Seeds x1', 'K str:RestingB x1', 'K td:.?AVSprite_Seed@@ x1', 'K td:.?AVToySprite@@ x1', 'K vt:.?AVSprite_SS_Lite@@+0 x1', 'K vt:.?AVSprite_SS_Lite@@+3430 x1', 'K vt:.?AVSprite_SS_Lite@@+364c x1', 'K vt:.?AVSprite_SS_Lite@@+3c68 x1'])),
    ('Area_SnowScene::KillTempAlpo', 0x3da0, 0x84, 0x39f0, 0x53, AREA + SHELL, (
        ['C call vslot 0', 'C call vslot 0', 'F + 0x968 x2', 'F + 0x97c x1', 'F + 0x98c x2', 'F + 0x990 x2', 'K 1 x5', 'K 4 x2'],
        ['F + 0xae4 x2', 'F + 0xce4 x2', 'K 1 x3'])),
    ('Area_SnowScene::RealFillOnce', 0x3e30, 0x5b, 0x3a50, 0x157, AREA + SHELL + HORIZON, (
        ['K 0x118 x1', 'K 0x12c x1', 'K 0x1b8 x1', 'K 0x244 x1'],
        ['C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call dword ptr [imp:rand]', 'C call fn:XTRect::Inset', 'C call vslot 0xbc', 'F + 0x2ac x1', 'F + 0xc x1', 'F + 4 x1', 'F + 8 x1', 'F - 0xfa x1', 'K -0x32 x2', 'K 0x2ac x1', 'K 1 x2', 'K 2 x4'])),
    ('Area_SnowScene::PatchDownloadedScripts', 0x3e90, 0x1cf, 0x3bb0, 0x1cf, AREA + SHELL + PET, (
        ['K 4 x4'],
        ['K 4 x3', 'K 8 x1'])),
    ('Area_SnowScene::MakeHostCharacter', 0x4060, 0x299, 0x3d80, 0x295, AREA + SHELL + HOST, (
        ['K 0x2b x1'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'K 0x2a x1'])),
    ('Area_SnowScene::SetHostCharacterInfo', 0x4300, 0x8d, 0x4020, 0x8d, AREA + SHELL + HOST, None),
    ('Area_SnowScene::KillHostCharacter', 0x4390, 0x80, 0x40b0, 0x86, AREA + SHELL + HOST + HOST_INFO, (
        ['F + 0x24 x1'],
        ['C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'C call dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'F + 0x24 x2'])),
    ('GoalActCold::GoalActCold', 0x4410, 0x32, 0x4140, 0x32, GOAL + SHELL, (
        ['K data:9c4e9d4e x1'],
        ['K data:9a4e9b4e x1'])),
    ('GoalActCold copy constructor', 0x4450, 0x1a, 0x4180, 0x1a, GOAL + SHELL, None),
    ('GoalActCold::Filter', 0x4470, 0x336, 0x41a0, 0x332, GOAL2 + SHELL, (
        ['K -1 x2', 'K 0xffffffff x2'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'K -1 x3', 'K 0xffffffff x1'])),
    ('GoalActCold::Execute', 0x47b0, 0xd5, 0x44e0, 0xd5, GOAL2 + SHELL, (
        ['K 0x36 x1'],
        ['K 0x35 x1'])),
    ('GoalWatchSnowman::GoalWatchSnowman', 0x4890, 0x32, 0x45c0, 0x32, GOAL + SHELL, (
        ['K data:9d4e9e4e x1'],
        ['K data:9b4e9c4e x1'])),
    ('GoalWatchSnowman copy constructor', 0x48d0, 0x1a, 0x4600, 0x1a, GOAL + SHELL, None),
    ('GoalWatchSnowman::Filter', 0x48f0, 0x23f, 0x4620, 0x23b, GOAL2 + SHELL, (
        ['F + 0xc x5'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'F + 0xc x6'])),
    ('GoalWatchSnowman::Execute', 0x4b30, 0xc0, 0x4860, 0xc0, GOAL2 + SHELL, (
        ['K 0x36 x1'],
        ['K 0x35 x1'])),
    ('helper GoalWatchSnowman::Execute', 0x4bf0, 0x6a, 0x4920, 0x6a, GOAL2 + SHELL, (
        ['K 0x23 x1'],
        ['K 0x22 x1'])),
    ('GoalRunAndSlide::GoalRunAndSlide', 0x4c60, 0x32, 0x4990, 0x32, GOAL + SHELL, (
        ['K data:9e4e0162 x1'],
        ['K data:9c4e0162 x1'])),
    ('GoalRunAndSlide copy constructor', 0x4ca0, 0x1a, 0x49d0, 0x1a, GOAL + SHELL, None),
    ('GoalRunAndSlide::Filter', 0x4cc0, 0x289, 0x49f0, 0x28d, GOAL2 + SHELL, (
        [],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'C call dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'])),
    ('GoalRunAndSlide::Execute', 0x4f50, 0x85, 0x4c80, 0x85, GOAL2 + SHELL, None),
    ('PlanRunAndSlideMetascript::PlanRunAndSlideMetascript', 0x4fe0, 0x20, 0x4d10, 0x20, GOAL + SHELL, None),
    ('PlanRunAndSlideMetascript copy constructor', 0x5000, 0x1a, 0x4d30, 0x1a, GOAL + SHELL, None),
    ('PlanRunAndSlideMetascript slot 4', 0x5020, 0x286, 0x4d50, 0x287, GOAL2 + SHELL + HORIZON, (
        ['F + 0x14 x3', 'F + 0xc x1'],
        ['C call dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'F + 0x14 x4'])),
    ('PlanRunAndSlideMetascript slot c', 0x52d0, 0xe2, 0x5000, 0xe2, GOAL2 + SHELL, None),
    ('PlanRunAndSlideMetascript slot 10', 0x53c0, 0xe2, 0x50f0, 0xe2, GOAL2 + SHELL, None),
    ('StateRunAndSlideMetascript::StateRunAndSlideMetascript', 0x54b0, 0x1f, 0x51e0, 0x1f, GOAL + SHELL, None),
    ('StateRunAndSlideMetascript copy constructor', 0x54d0, 0x1a, 0x5200, 0x1a, GOAL + SHELL, None),
    ('StateRunAndSlideMetascript slot 4', 0x54f0, 0x2e8, 0x5220, 0x389, GOAL2 + SHELL, (
        ['C call vslot 0x6c', 'F + 8 x6', 'K 1 x6'],
        ['C call dword ptr [imp:?Get_g_Case@@YA?AV?$XTSmartPtr@PAVSprite_Case@@@@XZ]', 'C call dword ptr [imp:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ]', 'C call dword ptr [imp:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ]', 'C call vslot 0xbc', 'F + 8 x7', 'K -1 x1', 'K 0xffffffff x1', 'K 1 x7', 'K eh:1 x1'])),
    ('GetLoadInfo', 0x57e0, 0x2c, 0x55b0, 0x2c, NONE, None),
    ('GetSprite', 0x5810, 0xa7, 0x55e0, 0xa7, AREA + SHELL, None),
    ('XDownload::deleting destructor', 0x58d0, 0x20, 0x56a0, 0x20, NONE, None),
    ('GetFilmstrip', 0x58f0, 0x21, 0x56c0, 0x21, SPRITE + SHELL, None),
    ('operator new', 0x5920, 0xf, 0x56f0, 0xf, NONE, None),
    ('crt 1', 0x5930, 0xd, 0x5700, 0xd, NONE, None),
    ('GetDLLVersion', 0x5940, 0x6, 0x5710, 0x6, NONE, (
        ['K data:07000044 x1'],
        ['K data:04000044 x1'])),
    ('unwind destructor 1', 0x5950, 0x1b, 0x5720, 0x1b, NONE, None),
    ('XTSmartPtr<AlpoSprite>::slot c', 0x5970, 0x1, 0x5740, 0x1, NONE, None),
    ('XTSmartPtr<AlpoSprite>::Detach', 0x5980, 0x2f, 0x5750, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::operator=', 0x59b0, 0x4b, 0x5780, 0x4b, NONE, None),
    ('XTSmartPtr<AlpoSprite>::XTSmartPtr', 0x5a00, 0x6a, 0x57d0, 0x6a, NONE, None),
    ('XTSmartPtr<AlpoSprite>::~XTSmartPtr', 0x5a70, 0x2a, 0x5840, 0x2a, NONE, None),
    ('XTSmartPtr<Ledge>::slot c', 0x5aa0, 0x1, 0x5870, 0x1, NONE, None),
    ('XTSmartPtr<Ledge>::Detach', 0x5ab0, 0x2f, 0x5880, 0x2f, NONE, None),
    ('XTSmartPtr<Ledge>::~XTSmartPtr', 0x5ae0, 0x2a, 0x58b0, 0x2a, NONE, None),
    ('XTSmartPtr<AlpoSprite>::deleting destructor', 0x5b10, 0x1f, 0x5950, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::deleting destructor', 0x5b30, 0x1f, 0x5970, 0x1f, NONE, None),
    ('CRect::CRect', 0x5b50, 0x20, 0x59b0, 0x20, NONE, None),
    ('helper RealInitArea 1', 0x5b70, 0x8e, 0x5a00, 0x8e, NONE, None),
    ('helper RealInitArea 2', 0x5c00, 0x11, 0x5a90, 0x11, NONE, None),
    ('helper RealInitArea 3', 0x5c20, 0x11, 0x5ab0, 0x11, NONE, None),
    ('helper PatchDownloadedScripts', 0x5c40, 0x169, 0x5ad0, 0x169, NONE, None),
    ('helper PatchDownloadedScripts 1', 0x5db0, 0x1f, 0x5c40, 0x1f, NONE, None),
    ('helper PatchDownloadedScripts 2', 0x5dd0, 0x58, 0x5c60, 0x58, NONE, None),
    ('helper PatchDownloadedScripts 3', 0x5e30, 0x11, 0x5cc0, 0x11, NONE, None),
    ('helper PatchDownloadedScripts 4', 0x5e50, 0x28, 0x5ce0, 0x28, NONE, None),
    ('helper PatchDownloadedScripts 5', 0x5e80, 0x37, 0x5d10, 0x37, NONE, None),
    ('Sprite_GeeseEW::adjustor Host', 0x5ec0, 0xb, 0x5df0, 0xb, SPRITE + SHELL, None),
    ('Sprite_GeeseEW::adjustor XSmartObject', 0x5ed0, 0xb, 0x5e00, 0xb, SPRITE + SHELL, None),
    ('Sprite_Tree::adjustor Host', 0x5ee0, 0xb, 0x5db0, 0xb, SPRITE + SHELL, None),
    ('Sprite_Tree::adjustor XSmartObject', 0x5ef0, 0xb, 0x5dc0, 0xb, SPRITE + SHELL, None),
    ('Sprite_Smoke::adjustor Host', 0x5f00, 0xb, 0x5e30, 0xb, ALPO + SHELL, None),
    ('Sprite_Smoke::adjustor XSmartObject', 0x5f10, 0xb, 0x5e40, 0xb, ALPO + SHELL, None),
    ('Sprite_Util::adjustor Host', 0x5f20, 0xb, 0x5e10, 0xb, SPRITE + SHELL, None),
    ('Sprite_Util::adjustor XSmartObject', 0x5f30, 0xb, 0x5e20, 0xb, SPRITE + SHELL, None),
    ('Filmstrip::adjustor XAbstractDraw', 0x5f40, 0x8, 0x5e70, 0x8, SPRITE + SHELL, None),
    ('Sprite_Lair::adjustor Host', 0x5f50, 0xb, 0x5e50, 0xb, SPRITE + SHELL, None),
    ('Sprite_Lair::adjustor XSmartObject', 0x5f60, 0xb, 0x5e60, 0xb, SPRITE + SHELL, None),
    ('Sprite_GoalUtil::adjustor Host', 0x5f70, 0xb, 0x5d70, 0xb, SPRITE + SHELL, None),
    ('Sprite_GoalUtil::adjustor XSmartObject', 0x5f80, 0xb, 0x5d80, 0xb, SPRITE + SHELL, None),
    ('Sprite_GeeseNS::adjustor Host', 0x5fb0, 0xb, 0x5d90, 0xb, SPRITE + SHELL, None),
    ('Sprite_GeeseNS::adjustor XSmartObject', 0x5fc0, 0xb, 0x5da0, 0xb, SPRITE + SHELL, None),
    ('Area_SnowScene::adjustor BannerAble', 0x5fd0, 0xb, 0x5dd0, 0xb, AREA + SHELL, None),
    ('Area_SnowScene::adjustor XSmartObject', 0x5fe0, 0xb, 0x5de0, 0xb, AREA + SHELL, None),
    ('type_info copy', 0x6000, 0xb, 0x5e90, 0xb, NONE, None),
    ('crt type_info', 0x600b, 0x3f, 0x5e9b, 0x3f, NONE, (
        [],
        [])),
    ('crt 2', 0x604a, 0xab, 0x5eda, 0xab, NONE, None),
    ('crt DllMain entry', 0x60f5, 0x9d, 0x5f85, 0x9d, NONE, None),
    ('crt 3', 0x61a4, 0x44, 0x6034, 0x44, NONE, None),
    ('crt 4', 0x61e8, 0x20, 0x6078, 0x20, NONE, None),
]
# Only in the earlier module: the stack-trace initializer and the room's own Sprite_Snow, the ground whose RunClicks
# makes a snowball (Petz 5 builds the executable's Sprite_Snow instead).
EARLIER_ONLY = [
    ('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('Sprite_Snow::Sprite_Snow', 0x1120, 0xda),
    ('Sprite_Snow::GetClassID', 0x1200, 0x5), ('Sprite_Snow::GetActive', 0x1210, 0x3), ('Sprite_Snow::Draw', 0x1220, 0x3),
    ('Sprite_Snow::deleting destructor', 0x1230, 0x2b), ('Sprite_Snow::~Sprite_Snow', 0x1260, 0x6),
    ('Sprite_Snow::module virtual', 0x1270, 0x83), ('Sprite_Snow unreferenced 1300', 0x1300, 0x84),
    ('Sprite_Snow helper 1390', 0x1390, 0x129), ('Sprite_Snow helper 14c0', 0x14c0, 0x19c),
    ('Sprite_Snow::RunClicks', 0x1660, 0xce), ('Sprite_Snow unreferenced RunUpdate jump', 0x1730, 0x6),
    ('Sprite_Snow::adjustor Host', 0x5f90, 0xb), ('Sprite_Snow::adjustor XSmartObject', 0x5fa0, 0xb),
]
# Only in Petz 5's module: the night lights Sprite_SS_Lite, the smart pointer of the Case that the slide's state
# tests, and RealFillOnce's rectangle helper.
LATER_ONLY = [
    ('Sprite_SS_Lite::Sprite_SS_Lite', 0x1110, 0xd4), ('Sprite_SS_Lite::GetClassID', 0x11f0, 0x5),
    ('Sprite_SS_Lite::deleting destructor', 0x1200, 0x2b), ('Sprite_SS_Lite::~Sprite_SS_Lite', 0x1230, 0x34),
    ('Sprite_SS_Lite::Draw', 0x1270, 0x27), ('Sprite_SS_Lite::module virtual', 0x12a0, 0x150),
    ('Sprite_SS_Lite unreferenced RunClicks jump', 0x1410, 0x6), ('Sprite_SS_Lite::RunUpdate', 0x1420, 0x8c),
    ('Sprite_SS_Lite::adjustor Host', 0x5d50, 0xb), ('Sprite_SS_Lite::adjustor XSmartObject', 0x5d60, 0xb),
    ('XTSmartPtr<Sprite_Case>::~XTSmartPtr', 0x58e0, 0x2a), ('XTSmartPtr<Sprite_Case>::slot c', 0x5910, 0x1),
    ('XTSmartPtr<Sprite_Case>::Detach', 0x5920, 0x2f), ('XTSmartPtr<Sprite_Case>::deleting destructor', 0x5990, 0x1f),
    ('XTRect::Inset', 0x59d0, 0x2d),
]
# Area table: the earlier slot of each own body and its Petz 5 slot, as in the Gypsy Circus, with
# PatchDownloadedScripts (+a8 or +11c) as in the Back Yard.
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0x9c: 0xe8, 0xa4: 0xf0, 0xa8: 0x11c, 0xbc: 0xf8, 0xc4: 0x30,
            0x104: 0x7c, 0x110: 0x8c, 0x114: 0x90, 0x134: 0x138, 0x138: 0x13c}
# The other tables of the shared classes: (class and sub-object, earlier rva, slots, Petz 5 rva, slots, AlpoSprite).
TABLES = [('Sprite_Tree', 0x7a68, 184, 0x7a64, 183, True), ('Sprite_Tree Host', 0x7a34, 12, 0x7a30, 12, False),
          ('Sprite_Tree +364c', 0x7a24, 3, 0x7a20, 3, False), ('Sprite_Tree XSmartObject', 0x7a14, 3, 0x7a10, 3, False),
          ('Filmstrip', 0x7d7c, 2, 0x7a04, 2, False), ('Filmstrip XAbstractDraw', 0x7d5c, 7, 0x79e0, 8, False),
          ('Sprite_Smoke', 0x7ddc, 184, 0x7da8, 183, True), ('Sprite_Smoke Host', 0x7da8, 12, 0x7d74, 12, False),
          ('Sprite_Smoke +364c', 0x7d98, 3, 0x7d64, 3, False), ('Sprite_Smoke XSmartObject', 0x7d88, 3, 0x7d54, 3, False),
          ('Sprite_GeeseNS', 0x8124, 184, 0x80ec, 183, True), ('Sprite_GeeseNS Host', 0x80f0, 12, 0x80b8, 12, False),
          ('Sprite_GeeseNS +364c', 0x80e0, 3, 0x80a8, 3, False),
          ('Sprite_GeeseNS XSmartObject', 0x80d0, 3, 0x8098, 3, False),
          ('Sprite_GeeseEW', 0x846c, 184, 0x8430, 183, True), ('Sprite_GeeseEW Host', 0x8438, 12, 0x83fc, 12, False),
          ('Sprite_GeeseEW +364c', 0x8428, 3, 0x83ec, 3, False),
          ('Sprite_GeeseEW XSmartObject', 0x8418, 3, 0x83dc, 3, False),
          ('Area_SnowScene XSmartObject', 0x8774, 3, 0x8734, 3, False),
          ('Area_SnowScene BannerAble', 0x8784, 3, 0x8744, 3, False), ('Area_SnowScene XSound', 0x8794, 2, 0x8754, 2, False),
          ('XTSmartPtr<AlpoSprite>', 0x88e0, 4, 0x88a4, 4, False), ('GoalWatchSnowman', 0x88fc, 4, 0x88c0, 4, False),
          ('StateRunAndSlideMetascript', 0x8910, 3, 0x88d4, 3, False),
          ('PlanRunAndSlideMetascript', 0x8920, 5, 0x88e4, 5, False), ('GoalRunAndSlide', 0x8938, 4, 0x88fc, 4, False),
          ('GoalActCold', 0x894c, 4, 0x8910, 4, False), ('Sprite_GoalUtil', 0x89b4, 183, 0x8978, 182, True),
          ('Sprite_GoalUtil Host', 0x8980, 12, 0x8944, 12, False), ('Sprite_GoalUtil +364c', 0x8970, 3, 0x8934, 3, False),
          ('Sprite_GoalUtil XSmartObject', 0x8960, 3, 0x8924, 3, False), ('Sprite_Util', 0x8cc4, 183, 0x8c84, 182, True),
          ('Sprite_Util +364c', 0x8cb4, 3, 0x8c74, 3, False), ('Sprite_Util XSmartObject', 0x8ca4, 3, 0x8c64, 3, False),
          ('Sprite_Lair', 0x8fc4, 185, 0x8f80, 184, True), ('Sprite_Lair +364c', 0x8fb4, 3, 0x8f70, 3, False),
          ('Sprite_Lair XSmartObject', 0x8fa4, 3, 0x8f60, 3, False), ('XTSmartPtr<Ledge>', 0x92ac, 4, 0x9264, 4, False),
          ('XDownload', 0x92dc, 2, 0x9294, 2, False)]
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5. Sprite_Smoke keeps +3c68.
LOCATORS = {(0x8774, 0x8734): (0x998, 0xce8), (0x8784, 0x8744): (0x7b4, 0xc18), (0x8794, 0x8754): (0x684, 0xae8),
            (0x7a14, 0x7a10): (0x3c68, 0x3c60), (0x7d88, 0x7d54): (0x3c68, 0x3c68), (0x80d0, 0x8098): (0x3c70, 0x3c68),
            (0x8418, 0x83dc): (0x3c70, 0x3c68), (0x8960, 0x8924): (0x3c70, 0x3c68), (0x8ca4, 0x8c64): (0x3c68, 0x3c60),
            (0x8fa4, 0x8f60): (0x3c68, 0x3c60)}
# The goals' class codes (words at b144: ActCold, WatchSnowman, RunAndSlide and the state) and their names (b150).
CLASS_CODES = {4: (0x4e9c, 0x4e9d, 0x4e9e, 0x6201), 5: (0x4e9a, 0x4e9b, 0x4e9c, 0x6201)}
GOAL_NAMES = ['snowscene_actCold', 'snowscene_watchSnowman', 'snowscene_runAndSlide', 'snowscene_runAndSlide']


@unittest.skipIf(SKIP, SKIP)
class RestoredSnowSceneSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Snow Scene.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        evidence(self, (self.exe[4], self.exe[5]), LAYOUT_EVIDENCE)
        # GetSprite allocates 0x9a4 or 0xcf4 bytes for the room's constructor; the vbtables are (-4, the vbase less 4).
        for version, start, size, vbtable, vbase in [(4, 0x5810, 0x9a4, 0x88f0, 0x994), (5, 0x55e0, 0xcf4, 0x88b4, 0xce4)]:
            image = self.room[version].image
            self.assertIn(b'\x68' + struct.pack('<I', size), image[start:start + 0x30])
            self.assertEqual(struct.unpack_from('<ii', image, vbtable), (-4, vbase))

    def test_module_classes(self):
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        self.assertEqual(self.room[5].type_names() - self.room[4].type_names(),
                         {b'.?AVPetz5Filmstrip@@', b'.?AVSprite_SS_Lite@@', b'.?AVSprite_Seed@@',
                          b'.?AV?$XTSmartPtr@PAVSprite_Case@@@@'})
        self.assertEqual(self.room[4].type_names() - self.room[5].type_names(), {b'.?AVFilmstrip@@', b'.?AVSprite_Snow@@'})

    def test_area_slots(self):
        earlier, later = self.room[4], self.room[5]
        (t4, n4), (t5, n5) = AREA_TABLES[4], AREA_TABLES[5]
        old = [earlier.slot(t4, 4 * k) for k in range(n4)]
        new = [later.slot(t5, 4 * k) for k in range(n5)]
        self.assertEqual({4 * k for k, s in enumerate(old) if s[0] == 'own'}, set(AREA_OWN))
        self.assertEqual({4 * k for k, s in enumerate(new) if s[0] == 'own'}, set(AREA_OWN.values()))
        for slot, later_slot in AREA_OWN.items():
            self.assertEqual(self.names[4][old[slot // 4][1]], self.names[5][new[later_slot // 4][1]])
        # The inherited slots import the same exe methods, except Petz 5's CheckForMiniGameStart; PlaySoundIndex, which
        # the earlier geese call uses, is +128 or +12c.
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new)))
        name = '?PlaySoundIndex@DownloadArea@@UBE?AVDxSHandle@@H_NHHH@Z'
        self.assertEqual((old[0x128 // 4], new[0x12c // 4]), (('imp', name), ('imp', name)))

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
        self.assertEqual(self.room[5].slot(0x79e0, 0x1c), ('imp', '?GetDepth@Petz5Filmstrip@@UBEHXZ'))

    def test_pet_slots(self):
        # The goals' calls on the pet, by name in both executables' PetSprite tables.
        for old, new in {**GOAL.slots, **PET_SLOTS}.items():
            names = (self.exe[4].slot_names('??_7PetSprite@@6BXSound@@@', old)
                     & self.exe[5].slot_names('??_7PetSprite@@6BXSound@@@', new))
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
        # The earlier Snow's initializer loads its LoadInfo "Snow" and is the ground (0,300)-(1024,768) at depth -60000;
        # a click on it loads Snowballz.toy. Petz 5's InitTempAlpo builds the executable's Sprite_Snow.
        snow = Routine(self.room[4], 0x1270, 0x83, self.names[4]).listing()
        for line in ['push str:Snow', 'mov dword ptr [esi + 0x3b70], 0xffff15a0', 'mov dword ptr [esp + 0x10], 0x12c',
                     'mov dword ptr [esp + 0x14], 0x400', 'mov dword ptr [esp + 0x18], 0x300']:
            self.assertIn(line, snow)
        self.assertIn('push str:\\Resource\\Toyz\\Snowballz.toy',
                      Routine(self.room[4], 0x1660, 0xce, self.names[4]).listing())
        self.assertIn('call imp:??0Sprite_Snow@@QAE@XZ', Routine(self.room[5], 0x3700, 0x2ee, self.names[5]).listing())

    def test_goal_class_codes(self):
        # The goals are registered with the class codes 0x4e9c to 0x4e9e (earlier) or 0x4e9a to 0x4e9c; the names agree.
        for version, codes in CLASS_CODES.items():
            room = self.room[version]
            self.assertEqual(struct.unpack_from('<4H', room.image, 0xb144), codes, version)
            self.assertEqual([room.cstring(room.dword(0xb150 + 4 * k) - room.base) for k in range(4)], GOAL_NAMES)

    def test_controller_read(self):
        # Right after Area::RunUpdate, Petz 5's RunUpdate reads the day and night controller (Area +690) and its phase
        # (+14) for the Smoke (+ce0) without testing the controller, and does the same for the lights (+ce4), which
        # InitTempAlpo builds on every entry. No code of the earlier module names +690.
        for start, code in [(0x2517, 'ff15dc7400108b86e00c000085c0740f8b8e900600008a51148890603c0000'),
                            (0x2536, '8b86e40c00008b3d1470001085c0743f8b8e900600008a5114')]:
            expected = bytes.fromhex(code)
            self.assertEqual(self.room[5].image[start:start + len(expected)], expected, hex(start))
        self.assertEqual(self.room[5].imports[0x100074dc], '?RunUpdate@Area@@UAEXXZ')
        earlier = self.room[4]
        self.assertNotIn(struct.pack('<I', 0x690), earlier.image[earlier.text[0]:earlier.text[1]])

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 20)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        for key in [('SRF', 'SNOWSCENE'), ('TXT', 'SOUNDS_AREA_SNOWSCENE'), ('BMP', 'ICON_SNOWSCENE'),
                    ('LNZ', 'RD-SNOWHOST'), ('LNZ', 'SD-SNOWHOST'), (10, 1003), (6, 1), (6, 63), *waves]:
            self.assertEqual(old[key], new[key], key)
        self.assertEqual(old[(10, 1003)][4:19], b'Area_SnowScene\0')
        self.assertEqual(struct.unpack_from('<II', old[(10, 1003)], 0x44), (5007, 0x41))
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day and night picture.
        for version, name, depth in [(4, 'SNOWSCENE', 8), (5, 'SNOWSCENE', 24), (5, 'SNOWSCENEN', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertNotIn(('BMP', 'SNOWSCENEN'), old)
        # Banner events: the same rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        for name, numbers, start in [('BEVENT_SNOWSCENE', [b'161', b'162', b'163'], b'Bundle up your Petz'),
                                     ('BEVENT_CAT_RD_SNOWHOST', [b'159'], b'Look! Mitzy has dropped by'),
                                     ('BEVENT_DOG_SD_SNOWHOST', [b'160'], b'Your neighbour, Bear, has dropped by')]:
            earlier, later = rows(old[('TXT', name)]), rows(new[('TXT', name)])
            self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later], name)
            self.assertEqual([row[0] for row in later], numbers, name)
            self.assertTrue(earlier[0][0].startswith(start), name)
        self.assertEqual(new[('TXT', 'ABOUT_SNOWSCENE')], b'748\r\n749\r\n750\r\n751\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_SNOWSCENE')].startswith(b'Visit our Winter Wonderland!'))

    def test_own_answers(self):
        # Both rooms answer outdoors (false) and no mice themselves; GetWorldBoundary raises Area's top by 1000.
        for version, indoor, mice, boundary in [(4, 0x26f0, 0x2700, 0x2fd0), (5, 0x2440, 0x2450, 0x2cb0)]:
            image = self.room[version].image
            self.assertEqual((image[indoor:indoor + 3], image[mice:mice + 3]), (b'\x32\xc0\xc3', b'\x32\xc0\xc3'))
            self.assertIn(bytes.fromhex('0518fcffff'), image[boundary:boundary + 0x1b])

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        earlier = {name: flh_groups(old[('FLH', name)]) for kind, name in old if kind == 'FLH'}
        later = {name: spr_groups(new[('SPR', name)]) for kind, name in new if kind == 'SPR'}
        self.assertEqual({name for kind, name in old if kind == 'FLM'}, set(earlier))
        self.assertEqual(earlier, {
            'GEES_H1': [('FlyA', 15, (75, 71, 182, 106)), ('FlyB', 15, (74, 71, 181, 106))],
            'GEES_V1': [('FlyA', 71, (109, 59, 204, 79)), ('FlyB', 71, (53, 59, 148, 79))],
            'SMKE_X1': [('Smoke', 24, (114, 47, 142, 127))], 'TREE_X1': [('Tree', 4, (117, 71, 140, 104))]})
        self.assertEqual(later, {
            'SNOWLITESNIGHT': [('snowscenelites', 1, (555, 163, 716, 199))],
            'SNOWSMOKE': [('SmokeDay', 80, (572, 17, 614, 67)), ('SmokeNight', 80, (571, 14, 614, 67))]})
        # Petz 5's tree and geese classes still name films (in the data before the resources at c000) that its module
        # does not carry.
        for film in (b'\\Art\\Sprites\\Area\\Gees_H1.spr', b'\\Art\\Sprites\\Area\\Gees_V1.spr',
                     b'\\Art\\Sprites\\Area\\Tree_X1.spr'):
            self.assertIn(film, self.room[5].raw[:0xc000])


if __name__ == '__main__':
    unittest.main()
