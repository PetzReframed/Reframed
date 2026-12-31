"""Compare the Back Yard's bunny (babyz/toys.md#the-bunny) with a supplied Babyz installation.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_bunny`. Each case decodes the instructions
at the addresses that the section cites in `Babyz.exe` and `Bunny.toy`, or reads the bunny's parts in `BabyzRez.dll`,
so a different build fails instead of passing silently.
"""
import os
from pathlib import Path
import re
import struct
import unittest

from server.petz.assets import PeFile, default_scale_specs, lnz_sections
from server.petz.scp import Expression, ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tools.babyz.baby_model import unpack_frame
from tools.babyz.bunny import bunny_actions, bunny_form

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
MODULE_BASE = 0x10000000
BUNNY = "Resource/Toyz/Bunny.toy"
YARD = "Resource/Area/Back Yard.env"
# The vtables that the module's GetSprite installs for the sprite, its Host part and its state machine.
SPRITE_VTABLE, HOST_VTABLE, STATE_VTABLE = 0x10002644, 0x1000260c, 0x100025d8
BABY_VTABLE, CURSOR_VTABLE = 0x6ce744, 0x6d034c
# The routines the section cites, by the start of the name under which Babyz.exe exports them.
ROUTINES = {
    0x621678: "??0Sprite_Bunny@@", 0x621d0b: "?InitToyExtraCode@Sprite_Bunny@@",
    0x621fbf: "?InitBunnyLnzAndScp@Sprite_Bunny@@", 0x62240f: "?RunUpdate@Sprite_Bunny@@",
    0x622818: "?NewState@Sprite_Bunny@@", 0x62283e: "?Dispatch@Sprite_Bunny@@",
    0x6228a6: "?StateBunnyLocomote@Sprite_Bunny@@", 0x622ed2: "?StateBunnyWatching@Sprite_Bunny@@",
    0x622ffb: "?IsLocomotionTargetReached@Sprite_Bunny@@", 0x62325e: "?GetChrzNearby@Sprite_Bunny@@",
    0x419810: "?GetIsChrz@XSprite@@", 0x67e920: "?GetIsChrz@CharacterSprite@@", 0x6790e7: "?InitToy@ToySprite@@",
    0x67abfb: "?RunUpdate@ToySprite3D@@", 0x64029f: "?RunClicks@AlpoSprite@@", 0x63ec5c: "??0AlpoSprite@@",
    0x40fe40: "?GetGrabable@AlpoSprite@@", 0x40fe60: "?SetGrabable@AlpoSprite@@", 0x40fe80: "?GetUserGrab@AlpoSprite@@",
    0x63239d: "?RunAlways@Sprite_Kitchen_Magnet@@", 0x6a89ae: "?RunAlways@Sprite_Seed@@", 0x4f8f5f: "?PickFrom2@@",
    0x4f9165: "?rand2@@", 0x5f4c66: "?PushEventToAllChrz@@", 0x4ae3f7: "?SetFudgerNow@Fudger@@",
    0x5e39e5: "?RunUpdate@Host@@", 0x6863d2: "?RunUpdate@Area@@", 0x689cb3: "?RunUpdate@DownloadArea@@",
    0x4b8c66: "?SetValid@Linez@@", 0x4d48af: "?GetGlueBall@ScriptSprite@@", 0x4dd52c: "?PopScript@ScriptSprite@@",
    0x44d069: "?WordConceptIndex2String@CustomDictionary@@", 0x53012b: "?HandleEvents@BabySprite@@",
    0x54e373: "?Filter@BabyGoalTalkAboutSprite@@", 0x5444bc: "?Filter@BabyGoalEat@@",
    0x531126: "?IsThisATrainableTreat@BabySprite@@",
}
# Slots of the module's vtables and the routines of Babyz.exe that their thunks reach through the module's imports.
ROUTES = {
    SPRITE_VTABLE: {0x18: 0x419810, 0x38: 0x42c660, 0x40: 0x42c6e0, 0x44: 0x641f9e, 0x7c: 0x642af6, 0x84: 0x67d47b,
                    0x98: 0x4d4997, 0xa4: 0x4da140, 0xc4: 0x4d8c29, 0xd8: 0x4d8ee7, 0x110: 0x4dbc50,
                    0x12c: 0x4d67b3, 0x130: 0x4d68d1, 0x138: 0x42d660, 0x13c: 0x4dae26, 0x198: 0x4e5b6b,
                    0x238: 0x40f340, 0x23c: 0x40f360, 0x240: 0x40f570, 0x294: 0x40fe40, 0x298: 0x40fe60,
                    0x2c8: 0x63ff03, 0x338: 0x419810, 0x394: 0x4113d0, 0x3c8: 0x6790e7,
                    0x440: 0x621fbf, 0x444: 0x6228a6, 0x448: 0x622ed2, 0x44c: 0x622ffb, 0x450: 0x62325e},
    HOST_VTABLE: {0x0: 0x64029f, 0x4: 0x67ae1e, 0x8: 0x62240f},
    STATE_VTABLE: {0x4: 0x62283e, 0x10: 0x4f8034, 0x14: 0x4f7e7f},
}
GET_SPRITE = [
    (0x100012d7, "push", "0x4604"), (0x10001323, "call", "dword ptr [0x10002280]"),
    (0x1000132f, "mov", "dword ptr [esi], 0x10002644"), (0x10001335, "mov", "dword ptr [esi + 0x3b50], 0x1000260c"),
    (0x10001349, "mov", "dword ptr [esi + 0x4570], 0x100025d8"),
]
# Sprite_Bunny_X1::InitToyExtraCode: InitBunnyLnzAndScp("Bunny", 0x4604), Sprite_Bunny::InitToyExtraCode, then for a
# new toy adjectives 2, 6 and 8, the draw of 9, adjective 10, the draws of 11, 19, 20, 26 and 14, and adjective 29.
MODULE_START = [
    (0x10001124, "push", "0x4604"), (0x10001129, "push", "0x10007304"), (0x10001130, "call", "dword ptr [eax + 0x440]"),
    (0x10001142, "call", "dword ptr [0x10002028]"), (0x10001153, "push", "0xc"), (0x10001155, "push", "2"),
    (0x10001159, "call", "dword ptr [edx + 0x23c]"), (0x10001161, "push", "0"), (0x10001163, "push", "6"),
    (0x1000116f, "push", "0x64"), (0x10001171, "push", "8"), (0x1000117b, "mov", "edi, dword ptr [0x10002500]"),
    (0x10001183, "call", "edi"), (0x10001185, "sar", "eax, 2"), (0x10001189, "mov", "ecx, 0xb"),
    (0x10001192, "add", "edx, 0x37"), (0x10001196, "push", "9"), (0x100011a0, "push", "0x28"),
    (0x100011a2, "push", "0xa"), (0x100011b4, "mov", "ecx, 0xb"), (0x100011bb, "add", "edx, 0x5a"),
    (0x100011bf, "push", "ecx"), (0x100011d9, "add", "edx, 0x5a"), (0x100011dd, "push", "0x13"),
    (0x100011f6, "add", "edx, 0x4b"), (0x100011fa, "push", "0x14"), (0x10001213, "add", "edx, 0x4b"),
    (0x10001217, "push", "0x1a"), (0x10001230, "add", "edx, 0x5a"), (0x10001234, "push", "0xe"),
    (0x1000123e, "push", "0x64"), (0x10001240, "push", "0x1d"), (0x1000124a, "mov", "dword ptr [esi + 0x3e08], 0x66"),
    (0x1000125a, "mov", "dword ptr [esi + 0x3e08], 0x66"), (0x10001270, "ret", "8"),
]
# InitToy's call of InitToyExtraCode, then InitBunnyLnzAndScp: adjective 5, the three paths, the Linez, the first
# frame, the side's chance, the two starts, the draw point and the turn.
START = [
    (0x679158, "call", "dword ptr [eax + 0x3e8]"), (0x62203d, "push", "0x64"), (0x62203f, "push", "5"),
    (0x62204f, "call", "dword ptr [edx + 0x23c]"), (0x622059, "push", "0x79e93c"), (0x62205e, "push", "0x79e944"),
    (0x622073, "push", "0x79e958"), (0x622078, "push", "0x79e960"), (0x62208d, "push", "0x79e970"),
    (0x622092, "push", "0x79e978"), (0x622097, "push", "0x79e980"), (0x6220a3, "call", "dword ptr [0x6c83e0]"),
    (0x6220ac, "push", "0x31450"), (0x6222d8, "call", "0x4dd52c"), (0x6222dd, "push", "0x32"),
    (0x6222ed, "call", "dword ptr [edx + 0x394]"), (0x622301, "mov", "ecx, dword ptr [eax + 0x5c0]"),
    (0x622307, "sub", "ecx, 0xc8"), (0x622313, "mov", "dword ptr [ebp - 0x320], 0x1d6"),
    (0x622323, "mov", "eax, dword ptr [edx + 0x5cc]"), (0x622329, "sub", "eax, 0xc8"),
    (0x62233a, "cmp", "ecx, dword ptr [ebp - 0x320]"), (0x622340, "jle", "0x622350"),
    (0x62237e, "mov", "edx, dword ptr [ecx + 0x5c8]"), (0x622384, "add", "edx, 0xc8"),
    (0x622395, "mov", "ecx, dword ptr [eax + 0x5cc]"), (0x62239b, "sub", "ecx, 0xc8"),
    (0x6223ca, "call", "dword ptr [eax + 0x44]"), (0x6223cf, "cmp", "dword ptr [ebp - 0x214], 0"),
    (0x6223d6, "setle", "cl"), (0x6223da, "and", "ecx, 0x80"), (0x6223e0, "add", "ecx, -0x40"),
    (0x6223f2, "lea", "ecx, [eax + edx + 0x1d0]"), (0x6223f9, "call", "0x4ae3f7"),
]
# Sprite_Bunny::InitToyExtraCode: the util, its session ID, bytes 0x3981 and 0x3982, the aim's rand2(-50, 50) and
# rand2(0, 20), action 2 and state 1.
AIM = [
    (0x621d31, "push", "0x4514"), (0x621edd, "push", "0xfa0"), (0x621ee2, "call", "0x64998c"),
    (0x621eee, "call", "0x677f48"), (0x621ef6, "mov", "byte ptr [edx + 0x3981], 1"),
    (0x621f00, "mov", "byte ptr [eax + 0x3982], 1"), (0x621f13, "call", "dword ptr [eax + 0x40]"),
    (0x621f4b, "sar", "esi, 1"), (0x621f59, "push", "0x32"), (0x621f5b, "push", "-0x32"),
    (0x621f5d, "call", "0x4f9165"), (0x621f6a, "mov", "dword ptr [eax + 0x45dc], esi"), (0x621f70, "push", "0x14"),
    (0x621f72, "push", "0"), (0x621f74, "call", "0x4f9165"), (0x621f8a, "mov", "dword ptr [eax + 0x45e0], edx"),
    (0x621f90, "push", "0"), (0x621f92, "push", "-1"), (0x621f94, "push", "2"),
    (0x621f9e, "call", "dword ptr [edx + 0xc4]"), (0x621fa4, "push", "1"), (0x621fa9, "call", "0x622818"),
]
# Sprite_Bunny::RunUpdate, whose this is the Host part at 0x3b50: the near sprite every 5th update, the rounded
# distance against 200 or 400 by GetIsChrz, the aim beyond an edge, event 19 every 28th update and the state.
UPDATE = [
    (0x62241b, "call", "0x67abfb"), (0x622420, "push", "0"), (0x622434, "call", "dword ptr [edx + 0x110]"),
    (0x62243a, "mov", "eax, dword ptr [0x7c4858]"), (0x62243f, "mov", "eax, dword ptr [eax + 0x67c]"),
    (0x622446, "mov", "ecx, 5"), (0x62244f, "jne", "0x6227cc"), (0x622467, "call", "dword ptr [eax + 0x450]"),
    (0x622473, "add", "ecx, 0xa6c"), (0x622523, "mov", "ecx, dword ptr [eax + 0xa78]"),
    (0x62253b, "mov", "al, byte ptr [edx + 0xaa4]"), (0x622569, "call", "dword ptr [eax + 0x40]"),
    (0x622595, "call", "dword ptr [edx + 0x40]"), (0x6225bd, "call", "dword ptr [edx + 0x18]"),
    (0x6225c9, "and", "al, 0x38"), (0x6225cb, "add", "eax, 0x190"), (0x62260d, "call", "0x6b50fe"),
    (0x622618, "fcomp", "qword ptr [0x6c8bc8]"), (0x622628, "call", "0x6b4fe4"),
    (0x622636, "fcomp", "qword ptr [0x6cae98]"), (0x6226b5, "cmp", "eax, dword ptr [ebp - 0xc]"),
    (0x6226b8, "jge", "0x6227cc"), (0x6226c8, "add", "ecx, 0xa7c"), (0x62277a, "mov", "ecx, dword ptr [eax + 0x5c8]"),
    (0x622780, "add", "ecx, 0xc8"), (0x62278d, "mov", "eax, dword ptr [edx + 0x5c0]"), (0x622793, "sub", "eax, 0xc8"),
    (0x622799, "call", "0x4f8f5f"), (0x6227a4, "mov", "dword ptr [ecx + 0xa8c], eax"),
    (0x6227b0, "mov", "eax, dword ptr [edx + 0x5cc]"), (0x6227b6, "add", "eax, 0x64"),
    (0x6227bc, "mov", "dword ptr [ecx + 0xa90], eax"), (0x6227c5, "mov", "byte ptr [edx + 0xaa4], 1"),
    (0x6227d8, "mov", "ecx, 0x1c"), (0x6227e5, "mov", "edx, dword ptr [0x7c8c10]"), (0x6227f5, "push", "0x13"),
    (0x6227f7, "call", "0x5f4c66"), (0x622802, "add", "ecx, 0xa20"), (0x622811, "call", "dword ptr [eax + 0x10]"),
    # PickFrom2 answers its first value for an even (rand() >> 2) and its second for an odd one.
    (0x4f8f63, "call", "dword ptr [0x6c842c]"), (0x4f8f89, "mov", "eax, dword ptr [ebp + 8]"),
    (0x4f8f8e, "mov", "eax, dword ptr [ebp + 0xc]"),
]
# GetChrzNearby: the held Watering Can within 300, then the characters and the cursor within 500 or 100.
NEARBY = [
    (0x6232a2, "mov", "eax, dword ptr [0x7c8574]"), (0x6232bd, "push", "2"),
    (0x6232d6, "call", "dword ptr [edx + 0x238]"), (0x6232dc, "cmp", "eax, 0x3a"),
    (0x6233a1, "cmp", "dword ptr [ebp - 0x30], 0x12c"), (0x6233aa, "mov", "edx, dword ptr [0x7c8574]"),
    (0x6233c8, "mov", "dword ptr [ebp - 0x20], 0x2710"), (0x62342b, "mov", "dword ptr [ebp - 0x68], 0x6c8824"),
    (0x623446, "mov", "ecx, dword ptr [0x7c7420]"), (0x623468, "call", "0x506140"),
    (0x6234ae, "mov", "ecx, dword ptr [0x7c71a0]"), (0x6236b1, "sub", "eax, dword ptr [0x7c71a0]"),
    (0x6236bb, "and", "eax, 0x190"), (0x6236c0, "add", "eax, 0x64"), (0x6236cc, "jge", "0x6236e8"),
    (0x6236d4, "jge", "0x6236e8"), (0x419817, "xor", "al, al"), (0x67e927, "mov", "al, 1"),
]
STATES = [
    (0x622835, "call", "dword ptr [eax + 0x14]"), (0x622850, "cmp", "dword ptr [ebp - 8], 1"),
    (0x622856, "cmp", "dword ptr [ebp - 8], 2"), (0x622878, "call", "dword ptr [eax + 0x444]"),
    (0x62289a, "call", "dword ptr [edx + 0x448]"),
    # StateBunnyLocomote: entry, exit, the target, the pop, the deletion, the 14th update, the reach, the choice.
    (0x6228c1, "mov", "dword ptr [ecx + 0x45b4], 0xffffffff"), (0x6228e2, "call", "dword ptr [edx + 0x138]"),
    (0x6228f3, "lea", "ecx, [ecx + eax + 0x1d0]"), (0x6228fa, "call", "0x4ae49d"),
    (0x62290e, "mov", "eax, dword ptr [edx + 0x45d8]"), (0x62292f, "mov", "al, byte ptr [edx + 0x45f4]"),
    (0x62294c, "cmp", "eax, dword ptr [edx + 0x5c0]"), (0x622c85, "call", "0x4dd52c"),
    (0x622c92, "mov", "cl, byte ptr [eax + 0x45f4]"), (0x622cb7, "call", "dword ptr [edx + 0x38]"),
    (0x622d28, "call", "dword ptr [edx + 0x7c]"), (0x622d37, "mov", "ecx, 0xe"),
    (0x622d50, "mov", "eax, dword ptr [edx + 0x45c8]"), (0x622d64, "mov", "dl, byte ptr [ecx + 0x45f4]"),
    (0x622d6e, "push", "5"), (0x622d70, "push", "0"), (0x622d7a, "call", "dword ptr [edx + 0x98]"),
    (0x622d80, "push", "2"), (0x622d85, "call", "0x622818"), (0x622da9, "call", "dword ptr [eax + 0x44c]"),
    (0x622dc7, "push", "2"), (0x622dcc, "call", "0x622818"), (0x622de5, "mov", "dword ptr [ebp - 0x94], 0x45"),
    (0x622df4, "mov", "eax, dword ptr [edx + 0x45b4]"), (0x622dfa, "sub", "eax, 2"), (0x622e01, "and", "eax, 0x28"),
    (0x622e04, "add", "eax, 0xa"), (0x622e10, "call", "dword ptr [edx + 0x394]"),
    (0x622e1f, "mov", "dword ptr [ebp - 0x98], 2"), (0x622e2b, "push", "0x2a"), (0x622e2d, "push", "0x42"),
    (0x622e2f, "call", "0x4f8f5f"), (0x622e73, "mov", "ax, word ptr [edx + 0x3e10]"),
    (0x622e7e, "push", "0x40000066"), (0x622e83, "push", "3"), (0x622e85, "push", "0x64"), (0x622e87, "push", "0x64"),
    (0x622e8e, "push", "0x40000064"), (0x622e9c, "call", "dword ptr [eax + 0xa4]"), (0x622ea5, "push", "0"),
    (0x622ea7, "push", "-1"), (0x622eac, "mov", "eax, dword ptr [edx + 0x45b4]"),
    (0x622ebb, "call", "dword ptr [edx + 0xc4]"), (0x622ec4, "call", "0x4dd52c"),
    # IsLocomotionTargetReached: no target, the two draw points, 200 / (e * k / 64 + 1) and the comparison.
    (0x623004, "cmp", "dword ptr [ebp + 8], 0"), (0x62300a, "xor", "al, al"),
    (0x62301d, "call", "dword ptr [edx + 0x40]"), (0x623037, "call", "dword ptr [edx + 0x40]"),
    (0x623045, "mov", "dword ptr [ebp - 0x24], 0xc8"), (0x623134, "mov", "edx, dword ptr [ecx + 0x38bc]"),
    (0x62315b, "cmp", "dword ptr [ebp - 0x6c], 0x46"), (0x62315f, "setge", "al"), (0x623163, "and", "al, 0xfb"),
    (0x623165, "add", "eax, 6"), (0x623184, "sub", "eax, 0x40"), (0x6231a6, "fild", "dword ptr [ebp - 0x24]"),
    (0x6231ac, "fimul", "dword ptr [ebp - 0xc]"), (0x6231af, "fdiv", "qword ptr [0x6ce238]"),
    (0x6231b5, "fadd", "qword ptr [0x6caee8]"), (0x6231bb, "fdivp", "st(1)"), (0x6231bd, "call", "0x6b4fe4"),
    (0x6231ca, "cmp", "ecx, dword ptr [ebp - 0x24]"), (0x6231cd, "setle", "al"),
    # StateBunnyWatching: the entry's action, the head's turn, the set-off and the next action.
    (0x622eea, "mov", "edx, dword ptr [ecx + 0x45c8]"), (0x622ef9, "mov", "dword ptr [ebp - 0x1c], 0x43"),
    (0x622f02, "push", "0x2a"), (0x622f04, "push", "0x42"), (0x622f06, "call", "0x4f8f5f"),
    (0x622f11, "push", "0"), (0x622f13, "push", "-1"),
    (0x622f21, "call", "dword ptr [edx + 0xc4]"), (0x622f58, "push", "0x9c4"), (0x622f63, "push", "1"),
    (0x622f6d, "call", "dword ptr [edx + 0x13c]"), (0x622f78, "mov", "cl, byte ptr [eax + 0x45f4]"),
    (0x622f82, "push", "5"), (0x622f84, "push", "2"), (0x622f8e, "call", "dword ptr [eax + 0x98]"),
    (0x622f94, "push", "1"), (0x622f99, "call", "0x622818"), (0x622fa3, "call", "0x4dd52c"),
    (0x622fae, "and", "ecx, 1"), (0x622fc7, "mov", "dword ptr [ebp - 0x20], 0x43"), (0x622fd4, "call", "0x4f8f5f"),
    (0x622fdf, "push", "0"), (0x622fe1, "push", "-1"), (0x622fef, "call", "dword ptr [eax + 0xc4]"),
]
# The constructors' grab byte, GetGrabable and SetGrabable, and RunClicks' test of the Host's byte 0x28d.
HAND = [
    (0x621701, "call", "0x67a3a4"), (0x6217db, "mov", "dword ptr [ecx], 0x6d3080"),
    (0x6217e4, "mov", "dword ptr [edx + 0x3b50], 0x6d3048"), (0x6217fe, "mov", "dword ptr [ecx + 0x4570], 0x6d3014"),
    (0x62184d, "mov", "byte ptr [ecx + 0x3ddd], 0"), (0x62187f, "mov", "dword ptr [eax + 0x45b4], 7"),
    (0x621a6f, "mov", "byte ptr [eax + 0x45f4], 0"), (0x63f0f5, "mov", "byte ptr [eax + 0x3ddd], 1"),
    (0x40fe4a, "mov", "al, byte ptr [eax + 0x3ddd]"), (0x40fe6d, "mov", "byte ptr [eax + 0x3ddd], cl"),
    (0x6403dc, "mov", "dl, byte ptr [ecx + 0x28d]"), (0x6403e2, "test", "edx, edx"), (0x6403e4, "je", "0x640c89"),
]
# The yard's update order, the glue ball's default and the filters that event 19 reaches.
BABY = [
    (0x689cde, "call", "0x6863d2"), (0x6863de, "call", "0x5e39e5"), (0x5e3a4f, "cmp", "dword ptr [ebp - 4], 0"),
    (0x5e3a87, "call", "dword ptr [eax + 8]"), (0x4b9082, "mov", "dword ptr [eax + 0x3edc], 0xffffffff"),
    (0x4b8c7a, "cmp", "dword ptr [eax + 0x3edc], 0"), (0x4b8c81, "jge", "0x4b8ccf"), (0x4b8c83, "mov", "ecx, 1"),
    (0x4b8cb0, "mov", "ecx, dword ptr [eax + edx + 0xa88]"), (0x4b8cc9, "mov", "dword ptr [edx + 0x3edc], eax"),
    (0x4d490f, "mov", "edx, dword ptr [ecx + 0x3edc]"), (0x531046, "push", "0"),
    (0x53104e, "mov", "ecx, dword ptr [edx + 0x45fc]"), (0x531062, "call", "dword ptr [eax + 0x3c]"),
    (0x54e3ff, "cmp", "dword ptr [ebp + 0xc], 0"), (0x54e40f, "cmp", "dword ptr [ecx + 0x5490], -1"),
    (0x54e41f, "cmp", "dword ptr [ebp + 0x10], 0x14"), (0x54e425, "cmp", "dword ptr [ebp + 0x10], 0x13"),
    (0x54e429, "jne", "0x54e44d"), (0x54e42b, "call", "dword ptr [0x6c842c]"), (0x54e431, "sar", "eax, 2"),
    (0x54e435, "mov", "ecx, 0x64"), (0x54e43e, "cmp", "edx, 0x5a"), (0x54e441, "setl", "al"),
    (0x54ecd5, "cmp", "dword ptr [ebp + 0x10], 0x14"), (0x54ecdb, "cmp", "dword ptr [ebp + 0x10], 5"),
    (0x54ece1, "cmp", "dword ptr [ebp + 0x10], 6"), (0x54ece7, "cmp", "dword ptr [ebp + 0x10], 0x15"),
    (0x54eced, "cmp", "dword ptr [ebp + 0x10], 4"), (0x54ed07, "cmp", "ecx, dword ptr [0x7c71a0]"),
    (0x531137, "push", "0xc"), (0x531141, "call", "dword ptr [edx + 0x238]"), (0x531149, "cmp", "eax, 0x64"),
    (0x63f1c1, "mov", "dword ptr [eax + edx*4 + 0x4348], 0xffffffff"),
]
GROUP_ENDS = (31, 114, 135, 171, 206, 241, 252, 258, 278, 289, 297, 327, 342, 357, 376, 391, 424, 457, 490, 518, 546,
              588, 616)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the Back Yard's bunny.")
class InstalledBunnyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        import pefile
        game = Path(GAME_DIR)
        cls.exe = PeFile(game / "Babyz.exe")
        cls.bunny = PeFile(game / BUNNY)
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        exe = pefile.PE(str(game / "Babyz.exe"), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"],
                                                pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_IMPORT"]])
        cls.exports = {}
        for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols:
            if symbol.name:
                cls.exports.setdefault(IMAGE_BASE + symbol.address, []).append(symbol.name.decode())
        cls.exe_imports = {item.address: item.name.decode() for entry in exe.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
        cls.modules = {BUNNY: pefile.PE(str(game / BUNNY)), YARD: pefile.PE(str(game / YARD), fast_load=True),
                       "Babyz.exe": exe}
        cls.bunny_imports = {item.address: item.name.decode() for entry in cls.modules[BUNNY].DIRECTORY_ENTRY_IMPORT
                             for item in entry.imports if item.name}

    def read(self, address, size, pe=None, base=IMAGE_BASE):
        pe = pe or self.exe
        offset = pe.rva_offset(address - base, size)
        return pe.data[offset:offset + size]

    def same(self, rows, pe=None, base=IMAGE_BASE):
        """Each (address, mnemonic, operands) row decodes as written."""
        found = []
        for address, *_ in rows:
            instruction = next(self.decoder.disasm(self.read(address, 15, pe, base), address))
            found.append((address, instruction.mnemonic, instruction.op_str))
        self.assertEqual(found, [tuple(row) for row in rows])

    def slot(self, table, offset, pe=None, base=IMAGE_BASE):
        return struct.unpack("<I", self.read(table + offset, 4, pe, base))[0]

    def text(self, address, pe=None, base=IMAGE_BASE):
        return self.read(address, 32, pe, base).split(b"\0")[0].decode("cp1252")

    def code(self, name):
        """The address and the bytes of a file's code section."""
        module = self.modules[name]
        section = next(section for section in module.sections if section.Name.startswith(b".text"))
        return module.OPTIONAL_HEADER.ImageBase + section.VirtualAddress, section.get_data()

    def test_cited_routines_are_the_exported_ones(self):
        for address, name in ROUTINES.items():
            self.assertTrue(any(export.startswith(name) for export in self.exports.get(address, [])),
                            f"{address:#x} {name}")

    def test_the_module_builds_its_sprite_on_sprite_bunny(self):
        self.same(GET_SPRITE, self.bunny, MODULE_BASE)
        self.assertEqual(self.bunny_imports[0x10002280], "??0Sprite_Bunny@@QAE@XZ")
        self.assertEqual(self.text(0x10007304, self.bunny, MODULE_BASE), "Bunny")
        # Each slot jumps through a module import to the Babyz.exe routine that the section cites.
        for table, slots in ROUTES.items():
            for offset, target in slots.items():
                thunk = self.read(self.slot(table, offset, self.bunny, MODULE_BASE), 6, self.bunny, MODULE_BASE)
                self.assertEqual(thunk[:2], b"\xff\x25", f"{table:#x} {offset:#x}")
                imported = self.bunny_imports[struct.unpack_from("<I", thunk, 2)[0]]
                self.assertIn(imported, self.exports.get(target, []), f"{table:#x} {offset:#x}")
        # PlayFoleySound and InitToyExtraCode are the module's own.
        self.assertEqual(self.slot(SPRITE_VTABLE, 0x384, self.bunny, MODULE_BASE), 0x10001270)
        self.assertEqual(self.slot(SPRITE_VTABLE, 0x3e8, self.bunny, MODULE_BASE), 0x10001120)

    def test_a_new_bunny(self):
        self.same(MODULE_START, self.bunny, MODULE_BASE)
        self.assertEqual((self.bunny_imports[0x10002028], self.bunny_imports[0x10002500]),
                         ("?InitToyExtraCode@Sprite_Bunny@@UAEX_NPAVHost@@@Z", "rand"))
        self.same(START)
        self.same(AIM)
        # ToySprite::InitToy passes kind 6 to InitAlpoSprite, which sets adjective 0. The bunny is no flying sprite.
        self.same([(0x6790fc, "push", "6"), (0x67910f, "call", "dword ptr [edx + 0x2c8]"),
                   (0x63ff16, "mov", "ecx, dword ptr [ebp + 0xc]"), (0x63ff1a, "push", "0"),
                   (0x63ff24, "call", "dword ptr [eax + 0x23c]")])
        self.assertEqual(self.bunny_imports[0x100021a0], "?GetNonGrabbableFlyingSprite@AlpoSprite@@UAE_NXZ")
        self.assertEqual(self.exe_imports[0x6c83e0], "sprintf")
        self.assertEqual([self.text(address) for address in (0x79e93c, 0x79e944, 0x79e958, 0x79e960, 0x79e970,
                                                             0x79e978, 0x79e980)],
                         ["bunny", r"\PtzFiles\%s\%s.lnz", "bunny", "\\PtzFiles\\%s\\", "bunny", "bunny",
                          r"\PtzFiles\%s\%s.scp"])
        # Concept 102, which the module keeps at field 0x3e08, is the bunny's.
        self.same([(0x44d088, "jmp", "dword ptr [ecx*4 + 0x44d6dd]")])
        self.assertEqual(self.slot(0x44d6dd, 4 * 102), 0x44d1c5)
        self.same([(0x44d1c5, "mov", "eax, 0x77d060")])
        self.assertEqual(self.text(0x77d060), "eWordConceptIndex_bunny")

    def test_the_update_and_the_near_sprite(self):
        self.same(UPDATE)
        self.same(NEARBY)
        self.assertEqual(self.exe_imports[0x6c842c], "rand")
        # A baby is a character, the hand is not.
        self.assertEqual((self.slot(BABY_VTABLE, 0x18), self.slot(CURSOR_VTABLE, 0x18)), (0x67e920, 0x419810))

    def test_the_bunny_aims_its_lids_before_popping_its_motion(self):
        # InitBunnyLnzAndScp reaches the script sprite's initial closure and rates.
        self.same([
            (0x62215c, "call", "0x4d0a59"), (0x4d0cd5, "call", "0x4d0cea"),
            (0x4d1619, "push", "0x1388"), (0x4d1646, "mov", "dword ptr [edx + ecx + 0x200], 0x1e"),
            (0x4d1678, "push", "0x1388"), (0x4d16a5, "mov", "dword ptr [edx + ecx + 0x200], 0x1e"),
            (0x4d16d7, "push", "0x3e8"), (0x4d1736, "push", "0x3e8"),
            # EyesNormal at level zero. PopScript steps the fudgers even on reaching the end of the queue.
            (0x4dbc59, "mov", "dword ptr [ebp - 4], 0x20"), (0x4dbcec, "push", "0xf"),
            (0x4dbd08, "push", "0xf"), (0x4dd657, "jmp", "0x4e3964"),
            (0x4e4dfc, "call", "dword ptr [edx + 0x198]"),
        ])

    def test_the_bunnys_heading_and_its_separate_focus_rectangle(self):
        # ScriptSprite sets the angular rate. The bunny sets limits on rotation 0.
        self.same([
            (0x4d0f50, "push", "1"), (0x4d0f6e, "push", "0"), (0x4d0f70, "push", "0x5a"),
            (0x4d0f72, "push", "3"), (0x4d0f74, "push", "0x3e8"), (0x4d0f8b, "call", "0x4ae569"),
            (0x622198, "push", "-0x80"), (0x62219a, "xor", "eax, eax"), (0x6221af, "call", "0x4ae427"),
            (0x6221f5, "push", "0x80"), (0x6221fa, "xor", "eax, eax"), (0x62220f, "call", "0x4ae43d"),
            (0x4e3a6b, "call", "dword ptr [edx + 0xd8]"), (0x4e3ab6, "mov", "eax, dword ptr [edx + 0x36fc]"),
            (0x4e3ac3, "mov", "edx, dword ptr [ecx + 0x36f8]"), (0x4e3ad0, "mov", "ecx, dword ptr [eax + 0x36f4]"),
            (0x4e3af0, "call", "dword ptr [edx + 0x130]"), (0x622d92, "and", "eax, 1"),
        ])

    def test_the_states_and_the_reach(self):
        self.same(STATES)
        doubles = {address: struct.unpack("<d", self.read(address, 8))[0]
                   for address in (0x6c8bc8, 0x6cae98, 0x6ce238, 0x6caee8)}
        self.assertEqual(doubles, {0x6c8bc8: 0.0, 0x6cae98: 0.5, 0x6ce238: 64.0, 0x6caee8: 1.0})

    def test_the_hand_cannot_take_the_bunny(self):
        self.same(HAND)
        # Only the Kitchen Magnet's and a seed's RunAlways call slot 0x298, SetGrabable.
        start, code = self.code("Babyz.exe")
        calls = [start + match.start() for match in re.finditer(rb"\xff[\x90-\x97]\x98\x02\x00\x00", code)]
        self.assertEqual(calls, [0x632509, 0x632616, 0x632642, 0x6a8e82])
        # Neither module names the sprite's byte 0x3ddd or the Host's byte 0x28d.
        for name in (BUNNY, YARD):
            _, code = self.code(name)
            self.assertNotIn(struct.pack("<I", 0x3ddd), code, name)
            self.assertNotIn(struct.pack("<I", 0x28d), code, name)

    def test_the_yard_the_glue_and_event_19(self):
        self.same(BABY)
        self.assertEqual(self.slot(BABY_VTABLE, 0x8a4), 0x531126)

    def test_the_yard_converts_the_bunnys_actions_and_their_transitions(self):
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        colors = indexed_bitmap(PeFile(Path(GAME_DIR) / YARD).get("BMP", "BACKYARD"))[3]
        script = ScpFile(module.get("SCP", "BUNNY"), command_table(self.exe.data))
        form = bunny_form(module, colors, bunny_actions(script))
        self.assertEqual((form["start"], form["glue"], form["belly"], form["head"]["neck"]), (79, 6, 2, 36))
        self.assertEqual((len(form["balls"]), len(form["lines"]), len(form["frames"])), (94, 45, 394))
        self.assertEqual(form["eyes"], [{"eye": 15, "iris": 28}, {"eye": 14, "iris": 27}])
        self.assertEqual(form["lidColors"], {"upper": colors[62], "skin": colors[64], "left": 14})
        self.assertEqual(form["scripts"]["2"], [list(range(9, 22))])
        self.assertEqual(form["scripts"]["69"], [list(range(328, 335))])
        self.assertEqual(form["scripts"]["5"], [list(range(56, 89)), list(range(114, 135))])
        self.assertEqual(len(form["scripts"]["43"]), 3)
        self.assertEqual(form["scripts"]["66"][0][1], ["playAction2", 43, ["rand2", 0, 1]])
        self.assertEqual(form["scripts"]["67"][0][-1], ["playAction2", 5, ["rand2", 2, 3]])
        # PushStoredAction takes ScriptRand before requesting transitions. Each transition also asks for -1.
        self.same([(0x4d8cc7, "call", "0x4d2126"), (0x4d8dae, "call", "0x4d8330"),
                   (0x4d82ff, "push", "-1"), (0x4d8311, "call", "dword ptr [edx + 0xc4]")])
        self.assertIn([68, 40, 189], form["transitions"])
        self.assertEqual(form["scripts"]["42"][0][0], ["setFudgerRate2", 3, 2000])
        self.assertTrue(form["drawLinesBeforeBalls"] and form["outline"])
        self.assertEqual([row["outline"] for row in form["lines"][:4]], [-1, -1, -1, 0])
        self.same([(0x4c169e, "cmp", "dword ptr [ebp - 4], -2"),
                   (0x4c16a7, "cmp", "dword ptr [edx + 0x18], -1"),
                   (0x4c16b0, "cmp", "dword ptr [eax + 0x1c], -1")])
        for first, last, expected in ((9, 21, 723), (328, 334, 814)):
            depth = [unpack_frame(form["frames"][str(frame)]["frame"], 67)[6][2] for frame in (first, last)]
            self.assertEqual(depth[0] - depth[1], expected)

    def test_the_bunny_parts(self):
        rez = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        header = rez.get("BHD", "BUNNY")
        self.assertEqual(struct.unpack_from("<4H", header, 0), (0xd70, 14, 14, 67))
        self.assertEqual(struct.unpack_from("<I", header, 0xc)[0], 616)
        groups, = struct.unpack_from("<H", header, 0x1b6)
        self.assertEqual(struct.unpack_from(f"<{groups}H", header, 0x1b8), GROUP_ENDS)
        self.assertLessEqual({f"BUNNY{group}" for group in range(groups)},
                             {resource.name for resource in rez.resources if resource.kind == "BDT"})
        sections = lnz_sections(rez.get("LNZ", "BUNNY"))
        self.assertEqual((sections["num ballz"], sections["species"]), (["67"], ["0"]))
        self.assertEqual(default_scale_specs(sections), {"points": 75, "balls": 75})
        self.assertEqual([row.split() for row in sections["key balls"][:2]], [["24", "head"], ["6", "chest"]])
        self.assertNotIn("default glue ball", sections)
        scp = ScpFile(rez.get("SCP", "BUNNY"), command_table(self.exe.data))
        self.assertEqual((scp.state_count, scp.start_state, len(scp.actions)), (227, 79, 71))

        def rand2(low, high):
            return Expression("rand2", (low, high))

        start, end = ("startPos", ()), ("endPos", ())
        actions = {
            2: (60, [[start, ("enableFudgeAim1", (0,)), ("sequence2", (9, 14)), ("sequence2", (15, 21)), end]]),
            5: (132, [[start, ("sequence2", (56, 88)), end], [start, ("sequence2", (114, 134)), end]]),
            7: (130, [[start, *(("frame", (frame,)) for frame in range(114, 135, 2)), end]]),
            42: (0, [[start, ("setFudgerRate2", (3, 2000)), ("setFudgerRate2", (4, 2000)),
                      ("setFudgerTarget2", (3, rand2(-30, 30))), ("setFudgerTarget2", (4, rand2(-30, 30))),
                      ("startBlockLoop1", (rand2(1, 2),)), ("setFudgerTarget2", (5, rand2(-5, 5))),
                      ("playAction2", (7, rand2(1, 2))), ("endBlock0", ()), end]]),
            66: (0, [[start, ("playAction2", (67, rand2(0, 1))), ("playAction2", (43, rand2(0, 1))),
                      ("playAction2", (42, rand2(1, 2))), end]]),
            67: (0, [[start, ("startBlockChance1", (50,)), ("lookForward0", ()), ("endBlock0", ()),
                      ("startBlockElse0", ()), ("lookAtRandomPt0", ()), ("endBlock0", ()),
                      ("playAction2", (5, rand2(2, 3))), end]]),
            69: (189, [[start, ("enableFudgeAim1", (0,)), ("sequence2", (328, 331)), ("frame", (332,)),
                        ("sequence2", (333, 334)), end]]),
        }
        for number, (state, scripts) in actions.items():
            action = scp.actions[number]
            self.assertEqual((action.start_state, action.end_state), (state, state), number)
            self.assertEqual([[(row.command, row.arguments) for row in scp.scripts[offset].instructions]
                              for offset in action.scripts], scripts, number)
        # No command of the script plays a sound, and no file of the bunny's code names its sound text.
        self.assertEqual({row.command for script in scp.scripts.values() for row in script.instructions},
                         {"startPos", "endPos", "sequence2", "frame", "enableFudgeAim1", "setFudgerRate2",
                          "setFudgerTarget2", "startBlockLoop1", "startBlockChance1", "startBlockElse0", "endBlock0",
                          "playAction2", "lookForward0", "lookAtRandomPt0"})
        self.assertIn("BUNNYSND", {resource.name for resource in rez.resources})
        for data in (self.exe.data, self.bunny.data, (Path(GAME_DIR) / YARD).read_bytes()):
            self.assertNotIn(b"BUNNYSND", data.upper())
            self.assertNotIn("BUNNYSND".encode("utf-16-le"), data.upper())


if __name__ == "__main__":
    unittest.main()
