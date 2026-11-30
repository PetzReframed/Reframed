"""The Wild West of the earlier game against Petz 5's, routine by routine (restored rooms, stage 0).

Every routine of the earlier module and every slot of its classes' tables is paired with its Petz 5 namesake and
classified from the bytes of both original installations; nothing is run. Petz 5's module was compiled without
optimization (every routine of the room's own source keeps an ebp frame and its locals on the stack), the earlier one
with it, so a routine whose listings differ is compared by its outline instead of its skeleton: the calls in their
order and the set of values (immediates, constants and field displacements) the listing uses, the frame's own
displacements left out. The comparison is described in tests/petz/restored_room_source.py, the findings in
docs/petz/world/restored-rooms.md and docs/data/rooms/. The layout values the room shares with the Family Room
(Area, AlpoSprite, the shell globals and the filmstrip) are proven by
tests/petz/test_native_restored_family_room_source.py, the host a sprite is in by
tests/petz/test_native_restored_beach_source.py, the host's pet field and goal numbers by
tests/petz/test_native_restored_gypsy_circus_source.py.
"""
import hashlib
import re
import struct
import unittest
from collections import Counter

from tests.petz.restored_room_source import (Executable, Module, Routine, Rules, flh_groups, installation,
                                             missing_installation, skeleton, spr_groups)

SKIP = missing_installation()
MODULES = {4: '6aba16a7a8fc2c3c4466dea973bee58400e500c148163eb2099bedd9c0e20422',
           5: '8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'}
AREA_TABLES = {4: (0x7e18, 79), 5: (0xb494, 80)}

# Area_WildWest on DownloadArea: the DownloadArea fields as in the Family Room. The room's own fields +90c..+93f (the
# host's smart pointer and flag, the pump, the door, the found toy, the poster, the tortoise and the tumbleweed) move
# by 0x360; Petz 5 adds the hummingbird at +ca0, so the vbase +940 is +ca4. The sizes pushed are the room's and its
# props'; PlaySoundIndexMaybe is the Area slot +12c or +130.
AREA = Rules(fields={0x650: 0x658, 0x65c: 0x668, 0x668: 0x674, 0x674: 0x680, 0x684: 0xae8, 0x688: 0xaec,
                     0x7b4: 0xc18, 0x7b8: 0xc1c, 0x8c8: 0xc28, 0x940: 0xca4},
             ranges=((0x90c, 0x93f, 0x360),), slots={0x12c: 0x130}, shift=(0x198, -4),
             text=(('@@+684', '@@+ae8'), ('@@+7b4', '@@+c18'), ('@@+940', '@@+ca4'), ('sub ecx, 0x2bc', 'sub ecx, 0x1bc'),
                   ('push 0x94c', 'push 0xcb0'), ('push 0x3c8c', 'push 0x3c84'), ('push 0x3c7c', 'push 0x3c74'),
                   ('push 0x3fec', 'push 0x402c')),
             film=True)
# The destructor works from the XSound sub-object (+684 or +ae8): the room's own fields are +288..+2bb or +184..+1b7
# from it, the vbase +2bc or +1bc, the vbtable pointer -0x680 or -0xae4.
XSOUND_VIEW = Rules(fields={0x680: 0xae4, 0x2bc: 0x1bc}, ranges=((0x288, 0x2bb, -0x104),))
# The host, as in the Gypsy Circus: the Area slots CreateHostCharacter, MakeHostCharacter and KillHostCharacter, the
# pet's goal manager and the pet field SetHostCharacterInfo stores.
HOST = Rules(fields={0x3d54: 0x3d50, 0x4b74: 0x4b64}, slots={0x130: 0x134, 0x134: 0x138, 0x138: 0x13c})
# The host a sprite is in (+3b68 or +3b64, and its Host-relative view), as in the Beach.
INHOST = Rules(fields={0x3b68: 0x3b64, 0x738: 0x734})
# AlpoSprite, as in the Family Room: slots from 0x198 move by -4, the LoadInfo, depth, deletion and filmstrip fields
# (and the Host-relative view of the filmstrip) by -4 or -8.
ALPO = Rules(fields={0x3698: 0x3694, 0x369a: 0x3696, 0x3b6c: 0x3b68, 0x3b70: 0x3b6c, 0x3b7c: 0x3b78, 0x3c2c: 0x3c24,
                     0x7fc: 0x7f4},
             shift=(0x198, -4), film=True)
# The room's sprite classes (Sprite_LocalProp and the door, pump, handle, water flow and trough built on it) keep their
# fields under AlpoSprite's end, 8 lower in Petz 5; so do the fields of the executable's Sprite_Pict under the poster,
# whose vbase moves from +3fe0 to +4020 (Petz 5's Sprite_Pict is 0x40 bytes longer).
SPRITE = Rules(ranges=((0x3c68, 0x3cff, -8), (0x838, 0x8cf, -8)),
               text=(('Sprite_LocalProp@@+3c68', 'Sprite_LocalProp@@+3c60'), ('Sprite_DoorWW@@+3c70', 'Sprite_DoorWW@@+3c68'),
                     ('Sprite_PumpHandle@@+3c70', 'Sprite_PumpHandle@@+3c68'),
                     ('Sprite_WaterFlow@@+3c70', 'Sprite_WaterFlow@@+3c68'), ('Sprite_Trough@@+3c80', 'Sprite_Trough@@+3c78'),
                     ('Sprite_Trough@@+3c68', 'Sprite_Trough@@+3c60'), ('Sprite_Pump@@+3c80', 'Sprite_Pump@@+3c78'),
                     ('Sprite_WantedPoster@@+3fe0', 'Sprite_WantedPoster@@+4020'), ('sub ecx, 0x3c68', 'sub ecx, 0x3c60'),
                     ('sub ecx, 0x3c70', 'sub ecx, 0x3c68'), ('sub ecx, 0x3c80', 'sub ecx, 0x3c78'),
                     ('sub ecx, 0x3fe0', 'sub ecx, 0x4020'), ('push 0x3c8c', 'push 0x3c84'), ('push 0x3c7c', 'push 0x3c74'),
                     ('push 0x3fec', 'push 0x402c')))
POSTER = Rules(fields={0x3fe0: 0x4020})
# The shell globals (the tick and a cursor value) and the filmstrip object (its frame stack and current frame).
SHELL = Rules(fields={0x360: 0x368, 0x49c: 0x514})
FILM_OBJECT = Rules(fields={0x14: 0x114, 0x1a: 0x112})
NONE = Rules()

CALL_ALIASES = {'dword ptr [imp:?PetzNew@@YAPAXI@Z]': 'fn:operator new',
                'dword ptr [imp:?PetzDelete@@YAXPAX@Z]': 'fn:operator delete'}
FIELD_ON = re.compile(r'\[(e[a-z]{2}) ([+-]) (0x[0-9a-f]+|[0-9]+)\]')
NUMBER = re.compile(r'-?(0x[0-9a-f]+|[0-9]+)')


def amount(mnemonic, text):
    """The signed amount an add or sub of a register adds, spelled as Capstone spells an immediate."""
    value = -int(text[1:], 0) if text.startswith('-') else int(text, 0)
    if value >= 1 << 31:
        value -= 1 << 32
    if mnemonic == 'sub':
        value = -value
    size = abs(value)
    return ('-' if value < 0 else '') + (str(size) if size < 10 else hex(size))


def outline(lines):
    """The calls in order (a jmp that leaves the routine counts as a call; PetzNew and PetzDelete through the import
    are operator new and delete) and the set of values: immediates and constants other than unwind states (an add or
    sub of a register as its signed amount) and field displacements on registers other than esp, and other than ebp
    when the listing starts with an ebp frame."""
    frame = lines[:2] == ['push ebp', 'mov ebp, esp']
    calls = []
    for entry in skeleton(lines):
        if entry.startswith('C '):
            target = entry.split(' ', 2)[2]
            calls.append(CALL_ALIASES.get(target, target))
    values = set()
    for line in lines:
        mnemonic, _, operands = line.partition(' ')
        if mnemonic == 'call' or (mnemonic == 'jmp' and not re.fullmatch(r'L[0-9]+', operands)):
            continue
        parts = operands.split(', ') if operands else []
        for index, part in enumerate(parts):
            if (index == 1 and len(parts) == 2 and mnemonic in ('add', 'sub') and re.fullmatch(r'e[a-z]{2}', parts[0])
                    and parts[0] != 'esp' and NUMBER.fullmatch(part)):
                values.add(amount(mnemonic, part))
                continue
            if (NUMBER.fullmatch(part) and part != '0' and mnemonic != 'ret'
                    and not (mnemonic in ('add', 'sub') and parts[0] == 'esp')):
                values.add(part)
            elif re.match(r'(str|vt|fn|code|td):', part):
                values.add(part)
            else:
                found = re.search(r'(data|ptr|td):[^\]]*', part)
                if found:
                    values.add(found.group())
            for base, sign, value in FIELD_ON.findall(part):
                if base != 'esp' and not (frame and base == 'ebp'):
                    values.add(value if sign == '+' else '-' + value)
    return calls, values


def compare_outline(earlier, later, rules):
    """None when the translated listings are equal, else (the calls in the same order, the calls only in the earlier
    body, only in Petz 5's, the values only in the earlier body, only in Petz 5's)."""
    old, new = earlier.listing(rules), later.listing()
    if old == new:
        return None
    (old_calls, old_values), (new_calls, new_values) = outline(old), outline(new)
    return (old_calls == new_calls, sorted((Counter(old_calls) - Counter(new_calls)).elements()),
            sorted((Counter(new_calls) - Counter(old_calls)).elements()), sorted(old_values - new_values),
            sorted(new_values - old_values))


# (pairing name, earlier rva, length, Petz 5 rva, length, layout rules, None for an identical body or the outline
# difference: the calls in the same order, the calls only in the earlier body, only in Petz 5's, the values only in
# the earlier body, only in Petz 5's).
ROUTINES = [
    ('static initializer 1', 0x1010, 0x17, 0x1000, 0x17, NONE, None),
    ('static initializer 2', 0x1030, 0x17, 0x1020, 0x17, NONE, None),
    ('static initializer 3', 0x1050, 0x17, 0x1040, 0x17, NONE, None),
    ('static initializer 4', 0x1070, 0x13, 0x1060, 0x13, NONE, None),
    ('static initializer 5', 0x1090, 0x13, 0x1080, 0x13, NONE, None),
    ('static initializer 6', 0x10b0, 0x13, 0x10a0, 0x13, NONE, None),
    ('static initializer 7', 0x10d0, 0x13, 0x10c0, 0x13, NONE, None),
    ('vector constructor iterator', 0x10f0, 0x2a, 0x10e0, 0x2a, NONE, None),
    ('Sprite_LocalProp::Sprite_LocalProp', 0x1120, 0xd5, 0x1110, 0x11d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        ['0xffffffff'])),
    ('Sprite_LocalProp::GetClassID', 0x1200, 0x5, 0x1230, 0xf, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_LocalProp::deleting destructor', 0x1210, 0x2b, 0x1240, 0x3d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_LocalProp::~Sprite_LocalProp', 0x1240, 0x6, 0x1280, 0x14, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_LocalProp::RunUpdate', 0x1250, 0x1d, 0x12a0, 0x2c, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_LocalProp::InitArt', 0x1270, 0xf1, 0x12d0, 0x141, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]'], ['dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]'],
        ['0x12c'],
        ['0x150'])),
    ('Filmstrip::deleting destructor', 0x1370, 0x20, 0x1420, 0x2f, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_PumpHandle initializer', 0x1390, 0x95, 0x1450, 0x141, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, [], ['vslot 0xc'],
        ['4', 'str:Handle', 'str:\\Art\\Sprites\\Area\\WildWest\\PmpH_X1.flm'],
        ['0x3b6c', '0x3c24', '0xffff3cb0', '1', '8', 'str:\\Art\\Sprites\\Area\\WildWest\\PmpH_X1.spr', 'str:waterpumpanim'])),
    ('Sprite_PumpHandle::RunClicks', 0x1430, 0xf4, 0x15a0, 0x1ad, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, [], ['dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'],
        ['0x2f8', '0x2fc', 'str:Handle'],
        ['0xff', '3', 'str:waterpumpanim'])),
    ('Sprite_Trough::Sprite_Trough', 0x1530, 0x13d, 0x1750, 0x153, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:??0AlpoSprite@@QAE@XZ]'], ['fn:Sprite_LocalProp::Sprite_LocalProp'],
        ['0x3665', '0x3667', '0x3668', '0x3669', '0x366a', '0x3c6c', 'vt:.?AVSprite_LocalProp@@+0', 'vt:.?AVSprite_LocalProp@@+3430', 'vt:.?AVSprite_LocalProp@@+364c', 'vt:.?AVSprite_LocalProp@@+3c60'],
        ['0xffffffff'])),
    ('Sprite_Trough::deleting destructor', 0x1670, 0x2b, 0x18b0, 0x3d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_Trough level store', 0x16a0, 0x104, 0x18f0, 0x19d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        ['0x3c70', 'data:111111111111913f', 'data:2951cea0c845e83e'],
        ['-1', '0xff', 'data:0000000000004e40', 'data:000000000018f540'])),
    ('Sprite_Trough::~Sprite_Trough', 0x17b0, 0x86, 0x1a90, 0x95, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_Trough::GetEatOffset', 0x1840, 0x56, 0x1b30, 0x8e, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        ['-0x32'],
        [])),
    ('Sprite_Trough drinkable slot 4', 0x18a0, 0xb, 0x1bc0, 0x19, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_Trough drinkable slot 0', 0x18b0, 0x5b, 0x1be0, 0x88, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]'], [],
        [],
        ['0xff'])),
    ('Sprite_Trough module virtual', 0x1910, 0x89, 0x1c70, 0xb0, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        ['0xff'])),
    ('Sprite_Trough::RunUpdate', 0x19a0, 0x3f, 0x1d20, 0xe9, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:?RunUpdate@AlpoSprite@@UAEXXZ]', 'vslot 0x1f8'], ['dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'fn:Sprite_LocalProp::RunUpdate', 'vslot 0x2c', 'vslot 0xc'],
        [],
        ['0x838', '0xa', '0xc', '0xff', '3', '4', '8', 'str:Refill3to3'])),
    ('Sprite_Trough initializer', 0x19e0, 0xc9, 0x1e90, 0x142, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [ecx*4 + jt:4]', 'vslot 0x38'], ['dword ptr [edx*4 + jt:4]', 'vslot 0x2c', 'vslot 0xc'],
        ['4', 'str:\\Art\\Sprites\\Area\\WildWest\\Trgh_X1.flm'],
        ['0x3b6c', '0x3c24', '0xffff3cb0', '8', 'str:\\Art\\Sprites\\Area\\WildWest\\Trgh_X1.spr'])),
    ('Sprite_Trough refill', 0x1ac0, 0x56, 0x1ff0, 0x86, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_WaterFlow initializer', 0x1b20, 0x85, 0x2080, 0xcd, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['vslot 0x38'], ['vslot 0x2c', 'vslot 0xc'],
        ['4', 'str:\\Art\\Sprites\\Area\\WildWest\\Pump_X2.flm'],
        ['0x3b6c', '0x3c24', '0xffff3cb0', '8', 'str:\\Art\\Sprites\\Area\\WildWest\\Pump_X2.spr'])),
    ('Sprite_WaterFlow drops', 0x1bb0, 0x27, 0x2150, 0x53, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        ['0xff'])),
    ('Sprite_WaterFlow pumped', 0x1be0, 0x39, 0x21b0, 0x64, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        ['0xff'])),
    ('Sprite_WaterFlow film done', 0x1c20, 0x21, 0x2220, 0x40, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        ['0xff'])),
    ('Sprite_Pump::Sprite_Pump', 0x1c50, 0x11b, 0x2260, 0x11e, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:??0AlpoSprite@@QAE@XZ]'], ['fn:Sprite_LocalProp::Sprite_LocalProp'],
        ['0x3665', '0x3667', '0x3668', '0x3669', '0x366a', 'vt:.?AVSprite_LocalProp@@+0', 'vt:.?AVSprite_LocalProp@@+3430', 'vt:.?AVSprite_LocalProp@@+364c', 'vt:.?AVSprite_LocalProp@@+3c60'],
        ['0xffffffff'])),
    ('Sprite_Pump::deleting destructor', 0x1d70, 0x2b, 0x2380, 0x3d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_Pump::~Sprite_Pump', 0x1da0, 0xb5, 0x23c0, 0x15b, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_Pump initializer', 0x1e60, 0x482, 0x2520, 0x6d6, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:??0LoadInfo@@QAE@FPBD@Z]', 'dword ptr [imp:??0LoadInfo@@QAE@FPBD@Z]', 'dword ptr [imp:??0XSmartObject@@QAE@XZ]', 'dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z]', 'dword ptr [imp:?GetCommentIndex@Petz5Filmstrip@@QBEFPBD@Z]', 'dword ptr [imp:?XSoundInit@XSound@@QAE_NPBD@Z]', 'fn:Sprite_LocalProp::InitArt', 'fn:Sprite_LocalProp::InitArt', 'fn:XTSmartPtr<AlpoSprite>::operator=', 'fn:XTSmartPtr<AlpoSprite>::operator=', 'vslot 0x1f4', 'vslot 0x1f4', 'vslot 0x1f8', 'vslot 0x1f8', 'vslot 0x1f8', 'vslot 0x34', 'vslot 0x34', 'vslot 0x34', 'vslot 0x38', 'vslot 0x38'], ['dword ptr [imp:?Detach@XDLink@@UAEXXZ]', 'dword ptr [imp:?Detach@XDLink@@UAEXXZ]', 'dword ptr [imp:?GetBounds@Petz5Filmstrip@@QBE?AU?$XTRect@HJ@@PBD@Z]', 'fn:Sprite_PumpHandle initializer', 'fn:Sprite_WaterFlow initializer', 'vslot 4', 'vslot 4'],
        ['-0x3a', '-0x3e', '0x11', '0x181', '0x1e', '0x251a', '0x3b80', '0x3b90', '0x59', 'str:Drops', 'str:Handle', 'str:Pmp2', 'str:PmpH', 'str:\\Art\\Sprites\\Area\\WildWest\\PmpH_X1.flm', 'str:\\Art\\Sprites\\Area\\WildWest\\Pump_X1.flm', 'str:\\Art\\Sprites\\Area\\WildWest\\Pump_X2.flm', 'str:\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Pump.txt'],
        ['0x3b6c', '0x3b7c', '0x3b8c', '0xff', '0xffff3cb0', 'str:\\Art\\Sprites\\Area\\WildWest\\Pump_X1.spr'])),
    ('Sprite_PumpHandle::deleting destructor', 0x22f0, 0x2b, 0x2c00, 0x3d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_WaterFlow::deleting destructor', 0x2320, 0x2b, 0x2c40, 0x3d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_PumpHandle::~Sprite_PumpHandle', 0x2350, 0x6, 0x2c80, 0x14, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_WaterFlow::~Sprite_WaterFlow', 0x2360, 0x6, 0x2ca0, 0x14, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_Pump pump stroke', 0x2370, 0x189, 0x2cc0, 0x13a, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]', 'dword ptr [imp:?Reset@Petz5Filmstrip@@QAEX_N@Z]'], ['dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'fn:Sprite_Trough refill', 'fn:Sprite_WaterFlow drops', 'fn:Sprite_WaterFlow pumped'],
        ['0x114', '0x3c24', '0x90', '0x98', 'str:Drops', 'str:Pumped', 'str:Refill0to1', 'str:Refill1to2', 'str:Refill2to3', 'str:Refill3to3'],
        ['0xff'])),
    ('Sprite_Pump::RunUpdate', 0x2500, 0xc0, 0x2e00, 0x9e, ALPO + SPRITE + SHELL, (
        False, ['dword ptr [imp:?PushGroup@Petz5Filmstrip@@QAEXPBD@Z]'], ['dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'fn:Sprite_WaterFlow drops', 'fn:Sprite_WaterFlow film done'],
        ['0x3c24', '0x90', '0x98', '0xe', 'str:Drops'],
        ['0xff'])),
    ('Sprite_DoorWW::Sprite_DoorWW', 0x25c0, 0x10f, 0x2ea0, 0xfe, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:??0AlpoSprite@@QAE@XZ]'], ['fn:Sprite_LocalProp::Sprite_LocalProp'],
        ['0x3665', '0x3667', '0x3668', '0x3669', '0x366a', 'vt:.?AVSprite_LocalProp@@+0', 'vt:.?AVSprite_LocalProp@@+3430', 'vt:.?AVSprite_LocalProp@@+364c', 'vt:.?AVSprite_LocalProp@@+3c60'],
        ['0xffffffff'])),
    ('Sprite_DoorWW::deleting destructor', 0x26d0, 0x2b, 0x2fa0, 0x3d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_DoorWW::~Sprite_DoorWW', 0x2700, 0x6, 0x2fe0, 0x14, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_DoorWW initializer', 0x2710, 0x85, 0x3000, 0xbf, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, ['vslot 0x38'], ['vslot 0x2c', 'vslot 0xc'],
        ['0xffff3cb0', 'data:496e0000', 'str:\\Art\\Sprites\\Area\\WildWest\\Door_X1.flm'],
        ['0x3c24', '0xffff3abc', '8', 'str:\\Art\\Sprites\\Area\\WildWest\\Door_X1.spr', 'str:doorSwingIn'])),
    ('Sprite_DoorWW::RunUpdate', 0x27a0, 0xc8, 0x30c0, 0x11e, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, [], ['dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]'],
        [],
        ['0xff'])),
    ('Sprite_DoorWW::RunClicks', 0x2870, 0x163, 0x31e0, 0x24d, ALPO + SPRITE + SHELL + FILM_OBJECT, (
        False, [], ['dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'],
        ['0x2f8', '0x2fc', 'data:496e0000', 'str:Out'],
        ['0xff', '3', 'str:doorSwingIn', 'str:doorSwingOut'])),
    ('Sprite_WantedPoster::Sprite_WantedPoster', 0x29e0, 0xc9, 0x3430, 0x109, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        ['0xffffffff'])),
    ('Sprite_WantedPoster::GetClassID', 0x2ab0, 0x5, 0x3540, 0xf, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_WantedPoster::deleting destructor', 0x2ac0, 0x2b, 0x3550, 0x3d, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_WantedPoster::~Sprite_WantedPoster', 0x2af0, 0xe7, 0x3590, 0x12d, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, (
        True, [], [],
        [],
        [])),
    ('Sprite_WantedPoster initializer', 0x2be0, 0x16a, 0x36c0, 0x22b, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, (
        False, ['dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAEXPBD@Z]'], ['dword ptr [imp:?LoadFilmstrip@Petz5Filmstrip@@QAE_NPBD@Z]'],
        ['0x12c', '0xffff2928', 'str:\\Art\\Sprites\\Area\\WildWest\\Want_X1.flm'],
        ['0x150', '0xffff3cb0', 'str:\\Art\\Sprites\\Area\\WildWest\\Want_X1.spr'])),
    ('Sprite_WantedPoster::FixRects', 0x2d50, 0xd7, 0x38f0, 0x21f, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, (
        True, [], [],
        ['0x3c6c', '0x3c70', '0x3c74'],
        ['0xff', '1'])),
    ('Sprite_WantedPoster::RunClicks', 0x2e30, 0x86, 0x3b10, 0x11d, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, (
        False, [], ['dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'],
        ['0x2f8', '0x2fc'],
        ['0xff', '1', '3'])),
    ('Area_WildWest::Area_WildWest', 0x2ec0, 0xd6, 0x4990, 0x198, AREA + SHELL, (
        True, [], [],
        [],
        ['0x21c', '0x694', '0x9d8', '0xae0', '0xc94', '0xca0', '0xffffffff', '5'])),
    ('Area_WildWest::GetIsIndoor', 0x2fa0, 0x3, 0x4b30, 0xd, AREA + SHELL, (
        True, [], [],
        [],
        [])),
    ('Area_WildWest::GetHasMice', 0x2fb0, 0x3, 0x4b40, 0xd, AREA + SHELL, (
        True, [], [],
        [],
        [])),
    ('Area_WildWest::deleting destructor (XSound)', 0x2fc0, 0x35, 0x4b50, 0x5b, AREA + SHELL, (
        True, [], [],
        [],
        [])),
    ('Area_WildWest::~Area_WildWest', 0x3000, 0x38, 0x4bb0, 0x196, AREA + SHELL + XSOUND_VIEW, (
        False, [], ['vslot 0', 'vslot 0'],
        [],
        ['-0x8cc', '-0xae4', '-0xae8', '-1', '0x130', '0x1b8', '0xff', '0xffffffff', '1', 'vt:.?AVArea_WildWest@@+0', 'vt:.?AVArea_WildWest@@+ae8', 'vt:.?AVArea_WildWest@@+c18', 'vt:.?AVArea_WildWest@@+ca4'])),
    ('Area_WildWest::RealExitArea', 0x3040, 0x15, 0x4e90, 0xb6, AREA + SHELL + HOST, (
        False, [], ['vslot 0', 'vslot 0'],
        [],
        ['0x21c', '0xca0', '1'])),
    ('Area_WildWest::AmbientSounds', 0x3060, 0x376, 0x4f50, 0x525, AREA + SHELL, (
        False, ['edi', 'edi', 'edi', 'edi', 'edi', 'edi', 'edi', 'edi', 'edi'], ['dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'vslot 0x130'],
        ['0xe'],
        ['0xff'])),
    ('Area_WildWest::RunUpdate', 0x33e0, 0x48, 0x5480, 0x9a, AREA + SHELL + HOST, (
        False, [], ['dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]'],
        ['0xe'],
        ['0x14', '0x9d4', '0xff', '1'])),
    ('Area_WildWest::SetAdjRegion', 0x3430, 0x2e6, 0x5520, 0xca, AREA + SHELL, (
        False, ['dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'dword ptr [imp:?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z]', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect', 'fn:CRect::CRect'], [],
        ['0x104', '0x118', '0x12f', '0x138', '0x147', '0x14d', '0x15d', '0x160', '0x171', '0x178', '0x17e', '0x180', '0x18a', '0x1a0', '0x1ab', '0x1df', '0x1ee', '0x1fb', '0x21c', '0x22c', '0x238', '0x26', '0x27e', '0x28b', '0x2b2', '0x2c9', '0x2df', '0x2f2', '0x30b', '0x32', '0x3a1', '0x3cb', '0x3ff', '0x7e', '0x85', '0x98', '0x9c', '0xbb', '0xbc', '0xf1', '0xf6', '0xf9', '0xfc'],
        ['0x136', '0x17c', '0x2a8', '0x300', '0x34', '0x400', '4', '6'])),
    ('Area_WildWest::GetWorldBoundary', 0x3720, 0x31, 0x55f0, 0x4e, AREA + SHELL, (
        True, [], [],
        [],
        [])),
    ('Area_WildWest::RealInitArea', 0x3760, 0x30b, 0x5640, 0x26b, AREA + SHELL, (
        False, ['dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'dword ptr [imp:??0Ledge@@QAE@ABU?$XTRect@HJ@@_N1@Z]', 'dword ptr [imp:?Detach@XDLink@@UAEXXZ]', 'fn:helper RealInitArea 3', 'fn:helper RealInitArea 3', 'fn:helper RealInitArea append', 'fn:helper RealInitArea append', 'fn:helper RealInitArea append', 'fn:helper RealInitArea append', 'fn:helper RealInitArea grow', 'fn:helper RealInitArea grow', 'fn:operator new', 'fn:operator new', 'fn:operator new', 'fn:operator new', 'fn:operator new'], ['fn:helper RealInitArea reallocate', 'vslot 4'],
        ['0x100', '0x106', '0x109', '0x10e', '0x118', '0x11a', '0x1b6', '0x21c', '0x21d', '0x2a', '0x332', '0x33b', '0x342', '0x97', '0x9e', '0xa0', '0xa2', '0xaf', '0xc6', '0xc78', '0xed', '0xf5', '0xfb', '5'],
        ['0x12c', '0x130', '0x17c', '0x2b2', '0x4b', '0xff', '8'])),
    ('Ledge::deleting destructor', 0x3a70, 0x20, 0x58b0, 0x2f, NONE, (
        True, [], [],
        [],
        [])),
    ('Area_WildWest::InitTempAlpo', 0x3a90, 0x522, 0x58e0, 0x554, AREA + SHELL + ALPO + INHOST, (
        False, ['dword ptr [imp:??0LoadInfo@@QAE@FPBD@Z]', 'dword ptr [imp:??0Sprite_Pict@@QAE@XZ]', 'dword ptr [imp:??0XSmartObject@@QAE@XZ]', 'dword ptr [imp:??0XSmartObject@@QAE@XZ]', 'dword ptr [imp:??0XSmartObject@@QAE@XZ]', 'dword ptr [imp:?XSoundInit@XSound@@QAE_NPBD@Z]', 'fn:Sprite_LocalProp::InitArt', 'fn:Sprite_LocalProp::Sprite_LocalProp', 'fn:Sprite_LocalProp::Sprite_LocalProp', 'vslot 0x1f4', 'vslot 0x1f8', 'vslot 0x38', 'vslot 0x6c'], ['dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'fn:Sprite_DoorWW initializer', 'fn:Sprite_DoorWW::Sprite_DoorWW', 'fn:Sprite_Pump::Sprite_Pump', 'fn:Sprite_WantedPoster::Sprite_WantedPoster', 'vslot 0xbc'],
        ['0x130', '0x3430', '0x3434', '0x364c', '0x365d', '0x3667', '0x366a', '0x3c68', '0x3c6a', '0x3c6c', '0x3c70', '0x3c80', '0x3fe0', '0xffff3cb0', '3', 'data:496e0000', 'data:d0feffff', 'data:fcffffff', 'str:Door', 'str:\\Art\\Sprites\\Area\\WildWest\\Door_X1.flm', 'str:\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Doors.txt', 'vt:.?AVSprite_DoorWW@@+0', 'vt:.?AVSprite_DoorWW@@+3430', 'vt:.?AVSprite_DoorWW@@+364c', 'vt:.?AVSprite_DoorWW@@+3c70', 'vt:.?AVSprite_Pump@@+0', 'vt:.?AVSprite_Pump@@+3430', 'vt:.?AVSprite_Pump@@+364c', 'vt:.?AVSprite_Pump@@+3c80', 'vt:.?AVSprite_WantedPoster@@+0', 'vt:.?AVSprite_WantedPoster@@+3430', 'vt:.?AVSprite_WantedPoster@@+364c', 'vt:.?AVSprite_WantedPoster@@+3fe0'],
        ['0xff'])),
    ('Area_WildWest::KillTempAlpo', 0x3fc0, 0xa0, 0x5e40, 0x196, AREA + SHELL + ALPO + INHOST, (
        True, [], [],
        [],
        [])),
    ('Area_WildWest::RealFillOnce', 0x4060, 0x3, 0x5fe0, 0x14d, AREA + SHELL, (
        False, [], ['dword ptr [imp:?Get_ShlGlobals@@YAPAVCShlGlobals@@XZ]', 'dword ptr [imp:rand]', 'dword ptr [imp:rand]', 'vslot 0x20', 'vslot 0xbc'],
        [],
        ['-0x32', '-0xfa', '0x2ac', '0x32', '0xc', '0xff', '1', '2', '4', '8', 'str:Bird Feeder'])),
    ('Area_WildWest::MakeHostCharacter', 0x4070, 0x35f, 0x6130, 0x67b, AREA + SHELL + HOST, (
        False, [], ['dword ptr [imp:?Get_EmptySprite@@YAPAVSprite_Util@@XZ]', 'dword ptr [imp:?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ]'],
        ['0x2b'],
        ['0x2a', '0x9d4', '0xff', '0xfffffffe', '0xffffffff'])),
    ('helper MakeHostCharacter', 0x43d0, 0x90, 0x67b0, 0x186, NONE, (
        True, [], [],
        [],
        ['0xff'])),
    ('Area_WildWest::SetHostCharacterInfo', 0x4460, 0x8d, 0x6940, 0xc7, AREA + SHELL + HOST, (
        False, [], ['dword ptr [imp:?SetInstData@CDataFile@@QBEXPBDPBXKK@Z]'],
        [],
        ['0xff'])),
    ('Area_WildWest::KillHostCharacter', 0x44f0, 0x86, 0x6a10, 0x153, AREA + SHELL + HOST, (
        False, [], ['dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'dword ptr [imp:?Get_DlgGlobals@@YAPAVCDlgGlobals@@XZ]', 'vslot 4'],
        [],
        ['0x130', '0xff'])),
    ('GetLoadInfo', 0x4580, 0x2c, 0x6da0, 0x2c, NONE, None),
    ('GetSprite', 0x45b0, 0xa7, 0x6dd0, 0xa7, AREA + SHELL, None),
    ('XDownload::deleting destructor', 0x4670, 0x20, 0x6e90, 0x20, NONE, None),
    ('GetFilmstrip', 0x4690, 0x21, 0x6eb0, 0x21, AREA + SHELL, None),
    ('operator new', 0x46c0, 0xf, 0x6ee0, 0xf, NONE, None),
    ('operator delete', 0x46d0, 0xd, 0x6ef0, 0xd, NONE, None),
    ('GetDLLVersion', 0x46e0, 0x6, 0x6f00, 0x6, NONE, (
        True, [], [],
        ['data:07000044'],
        ['data:04000044'])),
    ('XTSmartPtr<AlpoSprite>::slot c', 0x46f0, 0x1, 0x6f30, 0x1, NONE, None),
    ('XTSmartPtr<AlpoSprite>::Detach', 0x4700, 0x2f, 0x6f40, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::operator=', 0x4730, 0x4b, 0x6f70, 0x4b, NONE, None),
    ('XTSmartPtr<AlpoSprite> copy constructor', 0x4780, 0x6d, 0x6fc0, 0x6d, NONE, None),
    ('XTSmartPtr<AlpoSprite>::XTSmartPtr', 0x47f0, 0x6a, 0x7030, 0x6a, NONE, None),
    ('XTSmartPtr<AlpoSprite>::~XTSmartPtr', 0x4860, 0x2a, 0x70a0, 0x2a, NONE, None),
    ('XTSmartPtr<Ledge>::slot c', 0x4890, 0x1, 0x70d0, 0x1, NONE, None),
    ('XTSmartPtr<Ledge>::Detach', 0x48a0, 0x2f, 0x70e0, 0x2f, NONE, None),
    ('XTSmartPtr<AlpoSprite>::deleting destructor', 0x48d0, 0x1f, 0x7110, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::deleting destructor', 0x48f0, 0x1f, 0x7130, 0x1f, NONE, None),
    ('XTSmartPtr<Ledge>::~XTSmartPtr', 0x4910, 0x2a, 0x7150, 0x2a, NONE, None),
    ('XTRect::Inset', 0x4960, 0x2d, 0x7180, 0x2d, NONE, None),
    ('Sprite_WantedPoster::adjustor +364c', 0x4af0, 0xb, 0x72f0, 0xb, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, None),
    ('Sprite_WantedPoster::adjustor XSmartObject', 0x4b00, 0xb, 0x7300, 0xb, ALPO + SPRITE + POSTER + SHELL + FILM_OBJECT, None),
    ('Sprite_LocalProp::adjustor +364c', 0x4b10, 0xb, 0x72d0, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_LocalProp::adjustor XSmartObject', 0x4b20, 0xb, 0x72e0, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Filmstrip::adjustor XAbstractDraw', 0x4b30, 0x8, 0x7330, 0x8, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Area_WildWest::adjustor BannerAble', 0x4b40, 0xb, 0x7210, 0xb, AREA + SHELL, None),
    ('Area_WildWest::adjustor XSmartObject', 0x4b50, 0xb, 0x7220, 0xb, AREA + SHELL, None),
    ('Sprite_DoorWW::adjustor +364c', 0x4b60, 0xb, 0x7340, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_DoorWW::adjustor XSmartObject', 0x4b70, 0xb, 0x7350, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_PumpHandle::adjustor +364c', 0x4b80, 0xb, 0x7250, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_PumpHandle::adjustor XSmartObject', 0x4b90, 0xb, 0x7260, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_Trough::adjustor +364c', 0x4ba0, 0xb, 0x7270, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_Trough::adjustor XSmartObject', 0x4bb0, 0xb, 0x7280, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_WaterFlow::adjustor +364c', 0x4bc0, 0xb, 0x7290, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_WaterFlow::adjustor XSmartObject', 0x4bd0, 0xb, 0x72a0, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_Pump::adjustor +364c', 0x4be0, 0xb, 0x72b0, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('Sprite_Pump::adjustor XSmartObject', 0x4bf0, 0xb, 0x72c0, 0xb, ALPO + SPRITE + SHELL + FILM_OBJECT, None),
    ('type_info copy', 0x4c10, 0xb, 0x7370, 0xb, NONE, None),
    ('crt type_info', 0x4c1b, 0x51, 0x737b, 0x51, NONE, None),
    ('crt 2', 0x4c6c, 0xab, 0x73cc, 0xab, NONE, None),
    ('crt DllMain entry', 0x4d17, 0x9d, 0x7477, 0x9d, NONE, None),
    ('crt 3', 0x4dc6, 0x44, 0x7526, 0x44, NONE, None),
    ('crt 4', 0x4e0a, 0x20, 0x756a, 0x20, NONE, None),
]
# Only in the earlier module: the stack-trace initializer, SetAdjRegion's rectangle helper and RealInitArea's three
# ledge-list helpers (Petz 5 builds its one ledge with a reallocation helper and inline code).
EARLIER_ONLY = [('static initializer InitStackTraceLibrary', 0x1000, 0x6), ('CRect::CRect', 0x4940, 0x20),
                ('helper RealInitArea append', 0x4990, 0xa1), ('helper RealInitArea grow', 0x4a40, 0x8e),
                ('helper RealInitArea 3', 0x4ad0, 0x11)]
# Only in Petz 5's module: the trough's Draw, the hummingbird, the Prairie Dog game's entrance (Sprite_MrGopherHost),
# the room's RunClicks and RealGoToArea, an unwind helper and RealInitArea's reallocation helper.
LATER_ONLY = [
    ('Sprite_Trough::Draw', 0x1e10, 0x7a), ('Sprite_HummingBird::Sprite_HummingBird', 0x3c30, 0x14e),
    ('Sprite_HummingBird::GetClassID', 0x3d80, 0xf), ('Sprite_HummingBird::deleting destructor', 0x3d90, 0x3d),
    ('Sprite_HummingBird::~Sprite_HummingBird', 0x3dd0, 0x14), ('Sprite_HummingBird initializer', 0x3df0, 0x14c),
    ('Sprite_HummingBird::RunUpdate', 0x3f40, 0x1fb), ('Sprite_HummingBird launch', 0x4140, 0x1d8),
    ('Sprite_MrGopherHost::Sprite_MrGopherHost', 0x4320, 0x11d), ('Sprite_MrGopherHost slot 2e0', 0x4440, 0xd),
    ('Sprite_MrGopherHost::GetClassID', 0x4450, 0xf), ('Sprite_MrGopherHost slot 2d8', 0x4460, 0x19),
    ('Sprite_MrGopherHost::deleting destructor', 0x4480, 0x3d),
    ('Sprite_MrGopherHost::~Sprite_MrGopherHost', 0x44c0, 0x51), ('Sprite_MrGopherHost initializer', 0x4520, 0x210),
    ('Sprite_MrGopherHost::RunClicks', 0x4730, 0x14), ('Sprite_MrGopherHost::RunUpdate', 0x4750, 0x1f7),
    ('Sprite_MrGopherHost::Draw', 0x4950, 0x35), ('Area_WildWest::RealGoToArea', 0x4d50, 0x13f),
    ('Area_WildWest::RunClicks', 0x6b70, 0x222), ('heap pointer release (unwind helper)', 0x6f10, 0x1b),
    ('helper RealInitArea reallocate', 0x71b0, 0x58), ('Sprite_HummingBird::adjustor +364c', 0x7230, 0xb),
    ('Sprite_HummingBird::adjustor XSmartObject', 0x7240, 0xb), ('Sprite_MrGopherHost::adjustor +364c', 0x7310, 0xb),
    ('Sprite_MrGopherHost::adjustor XSmartObject', 0x7320, 0xb),
]
# Area table: the earlier slot of each own body and its Petz 5 slot, as in the Gypsy Circus. Petz 5 adds its own
# RunClicks (+0) and RealGoToArea (+78), which the earlier room inherits.
AREA_OWN = {0x8: 0x8, 0x1c: 0x1c, 0x3c: 0xcc, 0x4c: 0xf4, 0x9c: 0xe8, 0xa4: 0xf0, 0xbc: 0xf8, 0xc4: 0x30,
            0x104: 0x7c, 0x110: 0x8c, 0x114: 0x90, 0x134: 0x138, 0x138: 0x13c}
LATER_OWN = {0x0: 'Area_WildWest::RunClicks', 0x78: 'Area_WildWest::RealGoToArea'}
# The other tables of the classes both modules have: (class and sub-object, earlier rva, slots, Petz 5 rva, slots,
# AlpoSprite table).
TABLES = [
    ('Sprite_LocalProp', 0x66e8, 183, 0x96e8, 182, True), ('Sprite_LocalProp Host', 0x66b4, 12, 0x96b4, 12, False),
    ('Sprite_LocalProp +364c', 0x66a4, 3, 0x96a4, 3, False),
    ('Sprite_LocalProp XSmartObject', 0x6694, 3, 0x9694, 3, False),
    ('Filmstrip', 0x69f8, 2, 0x99f8, 2, False), ('Filmstrip XAbstractDraw', 0x69d8, 7, 0x99d4, 8, False),
    ('Sprite_Trough', 0x6a64, 184, 0x9a64, 183, True), ('Sprite_Trough Host', 0x6a30, 12, 0x9a30, 12, False),
    ('Sprite_Trough +364c', 0x6a20, 3, 0x9a20, 3, False),
    ('Sprite_Trough SpriteDrinkable', 0x6a14, 2, 0x9a14, 2, False),
    ('Sprite_Trough XSmartObject', 0x6a04, 3, 0x9a04, 3, False), ('SpriteDrinkable', 0x6d48, 2, 0x9d44, 2, False),
    ('Sprite_Pump', 0x6dc8, 183, 0x9dc8, 182, True), ('Sprite_Pump Host', 0x6d94, 12, 0x9d94, 12, False),
    ('Sprite_Pump +364c', 0x6d84, 3, 0x9d84, 3, False), ('Sprite_Pump XSmartObject', 0x6d74, 3, 0x9d74, 3, False),
    ('Sprite_WaterFlow', 0x710c, 183, 0xa108, 182, True), ('Sprite_WaterFlow Host', 0x70d8, 12, 0xa0d4, 12, False),
    ('Sprite_WaterFlow +364c', 0x70c8, 3, 0xa0c4, 3, False),
    ('Sprite_WaterFlow XSmartObject', 0x70b8, 3, 0xa0b4, 3, False),
    ('Sprite_PumpHandle', 0x7450, 183, 0xa448, 182, True), ('Sprite_PumpHandle Host', 0x741c, 12, 0xa414, 12, False),
    ('Sprite_PumpHandle +364c', 0x740c, 3, 0xa404, 3, False),
    ('Sprite_PumpHandle XSmartObject', 0x73fc, 3, 0xa3f4, 3, False),
    ('Sprite_DoorWW', 0x7794, 183, 0xa788, 182, True), ('Sprite_DoorWW Host', 0x7760, 12, 0xa754, 12, False),
    ('Sprite_DoorWW +364c', 0x7750, 3, 0xa744, 3, False), ('Sprite_DoorWW XSmartObject', 0x7740, 3, 0xa734, 3, False),
    ('Sprite_WantedPoster', 0x7ad8, 192, 0xaac8, 191, True),
    ('Sprite_WantedPoster Host', 0x7aa4, 12, 0xaa94, 12, False),
    ('Sprite_WantedPoster +364c', 0x7a94, 3, 0xaa84, 3, False),
    ('Sprite_WantedPoster XSmartObject', 0x7a84, 3, 0xaa74, 3, False),
    ('Area_WildWest XSmartObject', 0x7dec, 3, 0xb468, 3, False),
    ('Area_WildWest BannerAble', 0x7dfc, 3, 0xb478, 3, False), ('Area_WildWest XSound', 0x7e0c, 2, 0xb488, 2, False),
    ('XTSmartPtr<AlpoSprite>', 0x7f58, 4, 0xb5d8, 4, False), ('Ledge', 0x7f74, 3, 0xb5f4, 3, False),
    ('XTSmartPtr<Ledge>', 0x7f84, 4, 0xb604, 4, False), ('XDownload', 0x7f98, 2, 0xb618, 2, False)]
# Member offsets of the module tables (from their RTTI locators): earlier, Petz 5.
LOCATORS = {(0x6694, 0x9694): (0x3c68, 0x3c60), (0x6a14, 0x9a14): (0x3c68, 0x3c60), (0x6a04, 0x9a04): (0x3c80, 0x3c78),
            (0x6d74, 0x9d74): (0x3c80, 0x3c78), (0x70b8, 0xa0b4): (0x3c70, 0x3c68), (0x73fc, 0xa3f4): (0x3c70, 0x3c68),
            (0x7740, 0xa734): (0x3c70, 0x3c68), (0x7a84, 0xaa74): (0x3fe0, 0x4020), (0x7dec, 0xb468): (0x940, 0xca4),
            (0x7dfc, 0xb478): (0x7b4, 0xc18), (0x7e0c, 0xb488): (0x684, 0xae8)}


def toy(name):
    return f'\\Resource\\Toyz\\{name}.toy'


@unittest.skipIf(SKIP, SKIP)
class RestoredWildWestSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.room = {v: Module(installation(v) / 'Resource/Area/Wild West.env', cls.exe[v]) for v in (4, 5)}
        cls.names = {4: {r[1]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in EARLIER_ONLY},
                     5: {r[3]: r[0] for r in ROUTINES} | {r[1]: r[0] for r in LATER_ONLY}}

    def test_module_identity(self):
        for version, digest in MODULES.items():
            self.assertEqual(hashlib.sha256(self.room[version].raw).hexdigest(), digest)

    def test_layout_values(self):
        # GetSprite allocates 0x94c or 0xcb0 bytes for the room's constructor; the vbtables are (-4, the vbase less 4).
        for version, start, size, vbtable, vbase in [(4, 0x45b0, 0x94c, 0x7f68, 0x93c), (5, 0x6dd0, 0xcb0, 0xb5e8, 0xca0)]:
            image = self.room[version].image
            self.assertIn(b'\x68' + struct.pack('<I', size), image[start:start + 0x30])
            self.assertEqual(struct.unpack_from('<ii', image, vbtable), (-4, vbase))
        # Petz 5's own code keeps an ebp frame: the routines of its room source start with push ebp, mov ebp, esp.
        later = self.room[5]
        for name, rva in [('Sprite_LocalProp::deleting destructor', 0x1240), ('Area_WildWest::RunUpdate', 0x5480),
                          ('Area_WildWest::InitTempAlpo', 0x58e0)]:
            self.assertEqual(later.image[rva:rva + 3], b'\x55\x8b\xec', name)
        self.assertNotEqual(self.room[4].image[0x1210:0x1213], b'\x55\x8b\xec')

    def test_module_classes(self):
        for (old, new), offsets in LOCATORS.items():
            for version, table, offset in [(4, old, offsets[0]), (5, new, offsets[1])]:
                room = self.room[version]
                self.assertEqual(room.dword(room.dword(table - 4) - room.base + 4), offset, hex(table))
        self.assertEqual(self.room[5].type_names() - self.room[4].type_names(),
                         {b'.?AVPetz5Filmstrip@@', b'.?AVSprite_HummingBird@@', b'.?AVSprite_MrGopherHost@@',
                          b'.?AVSprite_AreaHost@@'})
        self.assertEqual(self.room[4].type_names() - self.room[5].type_names(), {b'.?AVFilmstrip@@'})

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
        imported = lambda rows: [s[1] for s in rows if s[0] == 'imp']
        self.assertEqual(sorted(imported(old) + ['?CheckForMiniGameStart@Area@@UAE_NABU?$XTRect@HJ@@@Z']),
                         sorted(imported(new) + ['?RunClicks@Host@@UAEXXZ', '?RealGoToArea@Area@@UAEXXZ']))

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
                    if name == 'Sprite_Trough' and slot == 0x74:
                        # Petz 5's trough draws itself; the earlier one inherits AlpoSprite::Draw.
                        self.assertEqual(old, ('imp', '?Draw@AlpoSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z'))
                        self.assertEqual(self.names[5][new[1]], 'Sprite_Trough::Draw')
                        continue
                    self.assertEqual(old[0], new[0], hex(slot))
                    if old[0] == 'imp':
                        self.assertEqual(old[1].replace('@Filmstrip@@', '@Petz5Filmstrip@@'), new[1], hex(slot))
                    else:
                        self.assertEqual(self.names[4][old[1]], self.names[5][new[1]], hex(slot))
        # Petz5Filmstrip's drawing table has one more slot, GetDepth.
        self.assertEqual(self.room[5].slot(0x99d4, 0x1c), ('imp', '?GetDepth@Petz5Filmstrip@@UBEHXZ'))

    def test_routines(self):
        for name, a, length_a, b, length_b, rules, expected in ROUTINES:
            with self.subTest(routine=name):
                earlier = Routine(self.room[4], a, length_a, self.names[4])
                later = Routine(self.room[5], b, length_b, self.names[5])
                self.assertEqual(compare_outline(earlier, later, rules), expected)

    def test_one_side_routines(self):
        earlier, later = self.room[4], self.room[5]
        self.assertEqual(Routine(earlier, 0x1000, 0x6, self.names[4]).listing(),
                         ['jmp dword ptr [imp:InitStackTraceLibrary]'])
        self.assertNotIn('InitStackTraceLibrary', later.imports.values())
        for room, rows, version in [(earlier, EARLIER_ONLY, 4), (later, LATER_ONLY, 5)]:
            for name, rva, length in rows:
                self.assertTrue(Routine(room, rva, length, self.names[version]).listing(), name)
        self.assertEqual(Routine(earlier, 0x4940, 0x20, self.names[4]).listing()[-1], 'ret 0x10')

    def test_mini_game_and_hummingbird(self):
        later = self.room[5]
        # The constructor sets +694 (the night picture), the mini-game flag +9d8 and its type +ae0 = 5, and clears the
        # Area's +21c, where RealGoToArea keeps the Prairie Dog game's entrance (Sprite_MrGopherHost).
        self.assertEqual(later.image[0x4ac9:0x4ad0], bytes.fromhex('c6829406000001'))
        self.assertEqual(later.image[0x4ad3:0x4ada], bytes.fromhex('c680d809000001'))
        self.assertEqual(later.image[0x4add:0x4ae7], bytes.fromhex('c781e00a000005000000'))
        self.assertEqual(later.image[0x4aea:0x4af4], bytes.fromhex('c7821c02000000000000'))
        listing = Routine(later, 0x4d50, 0x13f, self.names[5]).listing()
        self.assertEqual([line for line in listing if line.startswith('call')][:3],
                         ['call dword ptr [imp:?RealGoToArea@Area@@UAEXXZ]', 'call fn:operator new',
                          'call fn:Sprite_MrGopherHost::Sprite_MrGopherHost'])
        self.assertIn('call fn:Sprite_HummingBird::Sprite_HummingBird', listing)
        # RunUpdate, MakeHostCharacter and RunClicks read the mini-game controller (+9d4) and its +14 without testing
        # the controller, which Area::RealGoToArea makes only for a room that sets +9d8.
        self.assertEqual(later.image[0x549f:0x54a8], bytes.fromhex('8b88d40900008a5114'))
        self.assertEqual(later.image[0x61a4:0x61ad], bytes.fromhex('8b91d40900008a4214'))
        code = later.image[later.text[0]:later.text[1]]
        self.assertEqual([later.text[0] + m.start() for m in re.finditer(re.escape(struct.pack('<I', 0x9d4)), code)],
                         [0x54a1, 0x61a6, 0x6bd6])
        # No code of Petz 5's module calls or points to the hummingbird's launch body (4140).
        calls = [o for o in range(len(code) - 4) if code[o] in (0xe8, 0xe9) and
                 later.text[0] + o + 5 + struct.unpack_from('<i', code, o + 1)[0] == 0x4140]
        self.assertEqual(calls, [])
        self.assertNotIn(struct.pack('<I', later.base + 0x4140), later.image[0x1000:0xe000])
        # The earlier module has none of these fields.
        earlier = self.room[4]
        code = earlier.image[earlier.text[0]:earlier.text[1]]
        for field in (0x9d4, 0x9d8, 0xae0, 0x694):
            self.assertNotIn(struct.pack('<I', field), code, hex(field))

    def test_name_tables(self):
        # The found toy one of which InitTempAlpo loads with 5% on each entry and the host's two gifts: the same in both.
        found = [toy(name) for name in ('Longhorn Skull', 'Arrowhead', 'Fossil', 'Rattlesnake Tail')]
        gifts = [toy('Arrowhead'), toy('Rattlesnake Tail')]
        for version, table, names in [(4, 0xa144, found), (5, 0xd144, found), (4, 0xa154, gifts), (5, 0xd154, gifts)]:
            room = self.room[version]
            self.assertEqual([room.cstring(room.dword(table + 4 * k) - room.base) for k in range(len(names))], names,
                             (version, hex(table)))

    def test_room_resources(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        waves = {key for key in old if key[0] == 'WAV'}
        self.assertEqual(len(waves), 57)
        self.assertEqual(waves, {key for key in new if key[0] == 'WAV'})
        lists = [('TXT', name) for name in ('SOUNDS_AREA_WILDWEST', 'SOUNDS_AREA_WILDWEST_DOORS',
                                           'SOUNDS_AREA_WILDWEST_POSTER', 'SOUNDS_AREA_WILDWEST_PUMP',
                                           'SOUNDS_AREA_WILDWEST_TROUGH')]
        for key in [('BMP', 'ICON_WILDWEST'), ('LNZ', 'AC-WESTHOST'), ('LNZ', 'CH-WESTHOST'), (6, 1), (6, 63),
                    (10, 1003), *lists, *waves]:
            self.assertEqual(old[key], new[key], key)
        # The LoadInfo: Area_WildWest, Wild West, id 5008, flags 0x41.
        data = old[(10, 1003)]
        self.assertEqual((data[4:18], data[0x24:0x2e]), (b'Area_WildWest\0', b'Wild West\0'))
        self.assertEqual(struct.unpack_from('<II', data, 0x44), (5008, 0x41))
        # The earlier backdrop is one 1024 x 768 8-bit picture; Petz 5 has a 24-bit day and night picture.
        for version, name, depth in [(4, 'WILDWEST', 8), (5, 'WILDWEST', 24), (5, 'WILDWESTN', 24)]:
            data = (old if version == 4 else new)[('BMP', name)]
            self.assertEqual(struct.unpack_from('<iiHH', data, 18), (1024, 768, 1, depth), (version, name))
        self.assertEqual({name for kind, name in old if kind == 'BMP'}, {'WILDWEST', 'ICON_WILDWEST'})
        # Banner events: the same rows; the earlier game writes the sentence, Petz 5 a string number.
        rows = lambda data: [line.split(b'\t') for line in data.split(b'\r\n') if line]
        for name, numbers, start in [('BEVENT_WILDWEST', [b'173', b'174'], b'Watch out for the cactus!'),
                                     ('BEVENT_CAT_AC_WESTHOST', [b'171'], b'Wyatt is the new Sherrif in town.'),
                                     ('BEVENT_DOG_CH_WESTHOST', [b'172'], b'Pepe just rode into town')]:
            earlier, later = rows(old[('TXT', name)]), rows(new[('TXT', name)])
            self.assertEqual([row[1:] for row in earlier], [row[1:] for row in later], name)
            self.assertEqual([row[0] for row in later], numbers, name)
            self.assertTrue(earlier[0][0].startswith(start), name)
        self.assertEqual(new[('TXT', 'ABOUT_WILDWEST')], b'759\r\n760\r\n761\r\n')
        self.assertTrue(old[('TXT', 'ABOUT_WILDWEST')].startswith(b'Who will you meet in this Old Ghost Town?'))

    def test_surface_map(self):
        # The surface maps (a header of 8, 96 and 128, a material byte for each cell of 8 pixels, 96 rows of 128
        # columns, then a horizon and a second value for each column) differ in 7,395 bytes: 7,238 cells and 157
        # bytes of the column values.
        old, new = self.room[4].resources()[('SRF', 'WILDWEST')], self.room[5].resources()[('SRF', 'WILDWEST')]
        header = struct.pack('<III', 8, 96, 128)
        self.assertEqual((len(old), len(new), old[:12], new[:12]), (13324, 13324, header, header))
        self.assertEqual(sum(a != b for a, b in zip(old, new)), 7395)
        cells = range(12, 12 + 96 * 128)
        self.assertEqual(Counter((old[i], new[i]) for i in cells if old[i] != new[i]),
                         Counter({(11, 1): 6505, (11, 13): 491, (8, 1): 110, (14, 13): 106, (13, 1): 20, (13, 14): 6}))
        self.assertEqual(sum(old[i] != new[i] for i in range(12 + 96 * 128, len(old))), 157)
        horizon = lambda data: struct.unpack_from('<128i', data, 12 + 96 * 128)
        # Under Petz 5's pump (columns 12 to 39, x 96 to 319) Petz 5's horizon is 624 to 688; the earlier map keeps
        # the street's 328 to 352 there.
        self.assertEqual(horizon(old)[12:40], (328,) * 5 + (336,) * 3 + (328,) * 4 + (344,) + (352,) * 11 + (344,) +
                         (328,) * 2 + (336,))
        self.assertEqual((min(horizon(new)[12:40]), max(horizon(new)[12:40])), (624, 688))

    def test_own_answers(self):
        # Both rooms answer outdoors and no mice; GetWorldBoundary raises Area's top by 1000 and moves each side 200 out.
        image4, image5 = self.room[4].image, self.room[5].image
        self.assertEqual((image4[0x2fa0:0x2fa3], image4[0x2fb0:0x2fb3]), (b'\x32\xc0\xc3', b'\x32\xc0\xc3'))
        self.assertEqual(image5[0x4b30:0x4b3d], bytes.fromhex('558bec51894dfc32c08be55dc3'))
        self.assertEqual(image5[0x4b40:0x4b4d], bytes.fromhex('558bec51894dfc32c08be55dc3'))
        self.assertIn(bytes.fromhex('81c218fcffff'), image4[0x3720:0x3751])
        self.assertIn(bytes.fromhex('81eae8030000'), image5[0x55f0:0x563e])

    def test_prop_art(self):
        old, new = self.room[4].resources(), self.room[5].resources()
        films = {'DOOR_X1', 'PMPH_X1', 'PUMP_X1', 'PUMP_X2', 'TRGH_X1', 'WANT_X1'}
        self.assertEqual({name for kind, name in old if kind == 'FLH'}, films)
        self.assertEqual({name for kind, name in new if kind == 'SPR'}, films | {'HUMMINGBIRD'})
        self.assertEqual(flh_groups(old[('FLH', 'DOOR_X1')]),
                         [('In', 9, (113, 47, 208, 208)), ('ClosingIn', 22, (115, 54, 207, 208)),
                          ('Out', 10, (113, 47, 208, 208)), ('ClosingOut', 21, (111, 47, 208, 208))])
        self.assertEqual(spr_groups(new[('SPR', 'DOOR_X1')]),
                         [('doorSwingIn', 85, (515, 61, 614, 218)), ('doorSwingOut', 85, (515, 61, 614, 218))])
        self.assertEqual(flh_groups(old[('FLH', 'PMPH_X1')]), [('Handle', 12, (79, 17, 159, 229))])
        self.assertEqual(spr_groups(new[('SPR', 'PMPH_X1')]), [('waterpumpanim', 16, (78, 355, 153, 559))])
        self.assertEqual(flh_groups(old[('FLH', 'PUMP_X1')]), [('Pump', 1, (33, 0, 223, 256))])
        self.assertEqual(spr_groups(new[('SPR', 'PUMP_X1')]), [('PumpA', 1, (81, 385, 329, 690))])
        self.assertEqual([g[:2] for g in flh_groups(old[('FLH', 'PUMP_X2')])], [('Drops', 21), ('Pumped', 21)])
        self.assertEqual([g[:2] for g in spr_groups(new[('SPR', 'PUMP_X2')])], [('Drops', 21), ('Pumped', 21)])
        self.assertEqual([g[:2] for g in flh_groups(old[('FLH', 'TRGH_X1')])],
                         [(name, 21) for name in ('DrinkC', 'LowerC', 'DrinkB', 'LowerB', 'DrinkA', 'LowerA', 'DropA',
                                                  'Refill0to1', 'Refill1to2', 'Refill2to3', 'Refill3to3')])
        self.assertEqual([g[:2] for g in spr_groups(new[('SPR', 'TRGH_X1')])],
                         [(name, 21) for name in ('DrinkA', 'DrinkB', 'DrinkC', 'DropA', 'LowerA', 'LowerB', 'LowerC',
                                                  'Refill0to1', 'Refill1to2', 'Refill2to3', 'Refill3to3')])
        for groups in (flh_groups(old[('FLH', 'WANT_X1')]), spr_groups(new[('SPR', 'WANT_X1')])):
            self.assertEqual(groups, [('HangingA', 1, (60, 21, 195, 145)), ('Mask', 1, (82, 39, 174, 114))])
        self.assertEqual(spr_groups(new[('SPR', 'HUMMINGBIRD')]),
                         [('HumBirdLftAnim', 6, (8, 7, 43, 43)), ('HumBirdRtAnim', 6, (5, 7, 40, 43))])


if __name__ == '__main__':
    unittest.main()
