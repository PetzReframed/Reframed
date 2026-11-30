"""The earlier game's Go To menu against Petz 5's (restored rooms, stage 0).

Read from the bytes of both original executables and of the earlier game's room modules; nothing is run. Both build
the Go To menu from menu 122 and the Area catalog with the same rule; the earlier menu has rows of its own for the two
closets, and the earlier rooms' flags and names give its three groups. The findings are in
docs/petz/world/restored-rooms.md (Go To and the room list).
"""
import re
import struct
import unittest

from tests.petz.restored_room_source import (Executable, ExecutableCode, Module, Routine, export_names, installation,
                                             missing_installation)

SKIP = missing_installation()
BASE = 0x400000

# Menu 122: (id, text) of each row of its one popup, None for a separator.
MENU_122 = {
    4: [(11000, 'Adoption Center'), (11001, 'Clothes Closet'), (11002, 'Toy Closet'), None, None, None,
        (11003, 'Editor'), (11008, 'Custom Scenes'), None, (11018, 'Playpen'), (11019, 'Desktop'), None,
        (11020, 'www.petz.com'), (11022, 'Petz Publisher'), None, (11021, 'Exit')],
    5: [(11000, 'Adoption Center'), None, None, None, (11003, 'Editor'), (11008, 'Custom Scenes'), None,
        (11019, 'Desktop'), None, (11020, 'www.petz.com'), (11022, 'Petz Publisher'), None, (11021, 'Exit')],
}
# The Options rows of menu 120 that clean up: the earlier game has one for each closet.
CLEANUP_ROWS = {4: [(20014, 'Cleanup &Area'), (20045, 'Cleanup To&y Closet'), (20046, 'Cleanup Cl&othes Closet')],
                5: [(20014, '&Cleanup')]}
# The earlier rooms by file: string 1000 (the catalog row's +2, which the catalog is sorted by), id and LoadInfo flags.
EARLIER_ROOMS = [('Adoption Center', 5000, 0x5), ('Arabia', 5015, 0x41), ('ArabiaTrn', 5017, 0x21),
                 ('Back Yard', 5001, 0x1), ('Beach', 5002, 0x1), ('Clothes Closet', 5003, 0x5), ('Editor', 5011, 0x5),
                 ('Family Room', 5004, 0x5), ('Gypsy Circus', 5010, 0x41), ('Gypsy CircusTrn', 5016, 0x21),
                 ('Kitchen', 5005, 0x1), ('Snow Scene', 5007, 0x41), ('Snow SceneTrn', 5014, 0x21),
                 ('South Seas Island', 5012, 0x41), ('South Seas IslandTrn', 5013, 0x21), ('Toy Closet', 5006, 0x5),
                 ('Wild West', 5008, 0x41), ('Wild WestTrn', 5009, 0x21)]
# What BuildGotoMenu makes of them with the earlier menu 122: the closets beside the Adoption Center, the home rooms,
# the travel rooms, then the fixed rows (None a separator).
EARLIER_GOTO = ['Adoption Center', 'Clothes Closet', 'Toy Closet', None, 'Back Yard', 'Beach', 'Family Room', 'Kitchen',
                None, 'Arabia', 'Gypsy Circus', 'Snow Scene', 'South Seas Island', 'Wild West', None, 'Editor',
                'Custom Scenes', None, 'Playpen', 'Desktop', None, 'www.petz.com', 'Petz Publisher', None, 'Exit']
EARLIER_IDS = {'Arabia': 0x2cf1, 'Back Yard': 0x2b60, 'Beach': 0x2b61, 'Family Room': 0x2b62, 'Gypsy Circus': 0x2cf5,
               'Kitchen': 0x2b63, 'Snow Scene': 0x2cf7, 'South Seas Island': 0x2cf8, 'Wild West': 0x2cf9}
# BuildGotoMenu (va, length) and the lines it runs through in this order: menu 122; at the first separator of the
# template (MFT_SEPARATOR, id 0x2afc) the home rows' place is the separator's index + 1 and the travel rows' + 2; the
# icon of each template row; Custom Scenes (0x2b00) gets its submenu; then two passes over the catalog (count, then
# insert) that skip a room whose Area answers GetIsNeeded (LoadInfo flag 0x04) unless it is the Family Room, skip
# flag 0x20 and take flag 0x40 as travel; a home row gets 0x2b5c + its position, a travel row 0x2cec + its position;
# an overflow row More Home Scenes (0x2cea), More Travel Scenes (0x2ede) or More Custom Scenes (0x36ae). Petz 5 adds
# the Nursery test of both passes. GetIsNeeded is the Area slot +38 (Petz 5 +c8).
ICON = 'call fn:?LoadAreaIcon@Oberon@@QBEPAUHBITMAP__@@PBD@Z'
GET_AREA = 'call fn:?GetArea@Oberon@@QBEPAVArea@@PBD@Z'
INSERT = 'call dword ptr [imp:InsertMenuItemA]'
BUILD = {
    4: (0x40ae10, 0x9e3, [
        'sub ecx, 0x15e', 'push 0x7a', 'call dword ptr [imp:LoadMenuA]', 'test ah, 8',
        'mov dword ptr [esp + 0x34], 0x2afc', 'lea eax, [ebx + 2]', 'lea ecx, [eax - 1]', ICON, 'cmp eax, 0x2b00',
        GET_AREA, 'call dword ptr [edx + 0x38]', 'mov edi, str:Family Room', 'mov eax, dword ptr [ebx + 0x314]',
        'test al, 0x20', 'test al, 0x40', GET_AREA, 'call dword ptr [edx + 0x38]', 'mov edi, str:Family Room',
        'test byte ptr [ebp + 0x314], 0x20', ICON, 'test byte ptr [eax + 0x314], 0x40', 'lea ecx, [edi + 0x2b5c]',
        INSERT, 'lea ecx, [edi + 0x2cec]', INSERT, 'push str:Home Scenes...', 'mov dword ptr [esp + 0x38], 0x2cea',
        'push str:Travel Scenes...', 'mov dword ptr [esp + 0x38], 0x2ede', 'mov dword ptr [esp + 0x38], 0x36ae']),
    5: (0x408db0, 0xb3b, [
        'sub ecx, 0x15e', 'push 0x7a', 'call dword ptr [imp:LoadMenuA]', 'test ah, 8',
        'mov dword ptr [esp + 0x3c], 0x2afc', 'lea eax, [ebx + 2]', 'lea edx, [eax - 1]', ICON, 'cmp eax, 0x2b00',
        GET_AREA, 'call dword ptr [edx + 0xc8]', 'mov esi, str:Family Room', 'test byte ptr [esi + 0x314], 0x20',
        'push str:Nursery', 'call dword ptr [imp:_stricmp]', 'test byte ptr [esi + 0x314], 0x40', GET_AREA,
        'call dword ptr [edx + 0xc8]', 'mov edi, str:Family Room', 'test byte ptr [eax + 0x314], 0x20',
        'push str:Nursery', 'call dword ptr [imp:_stricmp]', ICON, 'test byte ptr [eax + 0x314], 0x40',
        'lea ecx, [esi + 0x2b5c]', INSERT, 'lea ecx, [esi + 0x2cec]', INSERT, 'push str:Home Scenes...',
        'mov dword ptr [esp + 0x40], 0x2cea', 'push str:Travel Scenes...', 'mov dword ptr [esp + 0x40], 0x2ede',
        'mov dword ptr [esp + 0x40], 0x36ae']),
}
# The flags' readers: DownloadArea::GetIsNeeded is bit 2 (0x04) and GetIsTravelEnv bit 6 (0x40) of the Area's LoadInfo
# flags (+534, Petz 5 +53c).
FLAG_READERS = {4: {'?GetIsNeeded@DownloadArea@@UBE_NXZ': '8b8134050000c1e80283e001c3',
                    '?GetIsTravelEnv@DownloadArea@@UBE_NXZ': '8b8134050000c1e80683e001c3'},
                5: {'?GetIsNeeded@DownloadArea@@UBE_NXZ': '8b813c050000c1e80283e001c3',
                    '?GetIsTravelEnv@DownloadArea@@UBE_NXZ': '8b813c050000c1e80683e001c3'}}
# The start-up scan sorts the Area catalog (DownloadInfo::LoadAll, at the push of the comparator) with a comparator
# that is _stricmp of the rows' +2: (push site, comparator va, length).
CATALOG_SORT = {4: (0x4b82b7, 0x4b8310, 0x1a), 5: (0x4bbd5a, 0x4bbda0, 0x1a)}
# SetAreaByMenuText, the same body in both: it appends "Trn" to the row's text and keeps it when GetArea finds a room so
# named, then sets the Area.
SET_AREA_BY_MENU_TEXT = {4: 0x40b800, 5: 0x409900}
# The menu command handler (va, length) and the room names its fixed rows push for SetArea, in their order.
COMMANDS = {
    4: (0x4065f0, 0x878, ['Clothes Closet', 'Adoption Center', 'Toy Closet', 'Beach', 'Editor', 'Back Yard', 'Kitchen',
                         'Family Room', 'Wild West', 'Arabia', 'South Seas', 'Snow Scene', 'Playpen', 'Fullscreen',
                         'Circus']),
    5: (0x4046b0, 0x740, ['Adoption Center', 'Editor', 'Back Yard', 'Beach', 'Kitchen', 'Family Room', 'Wild West',
                         'Arabia', 'South Seas', 'Fullscreen', 'Snow Scene', 'Circus']),
}
# The earlier handler's arms for the closets: 0x2afa (Toy Closet) is compared on its own, 0x2af9 (Clothes Closet) is
# 11000 + 1 after the Adoption Center's test.
CLOSET_ARMS = ['cmp eax, 0x2afa', 'sub eax, 0x3e7', 'sub eax, 0x2711', 'dec eax', 'push str:Clothes Closet']
# Oberon::LoadAreaIcon (va, length): the icon of the Area with the row's name (Area +322, Petz 5 +32a) through its
# LoadAreaIcon (+118, Petz 5 +38), else the Area named Crib's; Petz 5 translates the name back first.
ICONS = {4: (0x4ca630, 0x108, ['lea esi, [eax + 0x322]', 'call dword ptr [edx + 0x118]',
                               'mov eax, fn:??_C@_04HEM@Crib?$AA@', 'call dword ptr [eax + 0x118]']),
         5: (0x4ce6c0, 0x19d, ['call fn:?InverseTranslateANSIString@CShlGlobals@@QAE_NPAD@Z', 'lea esi, [eax + 0x32a]',
                               'mov edi, fn:??_C@_04HEM@Crib?$AA@', 'call dword ptr [eax + 0x38]'])}


def menu_items(data):
    """(flags, id or None for a popup, text) of each item of a MENU template, in order."""
    items, at = [], 4
    while at < len(data):
        flags = struct.unpack_from('<H', data, at)[0]
        at += 2
        ident = None
        if not flags & 0x10:
            ident = struct.unpack_from('<H', data, at)[0]
            at += 2
        text = ''
        while True:
            char = struct.unpack_from('<H', data, at)[0]
            at += 2
            if not char:
                break
            text += chr(char)
        items.append((flags, ident, text))
    return items


def string_block(data):
    """The sixteen strings of a string-table block."""
    strings, at = [], 0
    for _ in range(16):
        size = struct.unpack_from('<H', data, at)[0]
        strings.append(data[at + 2:at + 2 + 2 * size].decode('utf-16-le'))
        at += 2 + 2 * size
    return strings


def build_goto(template, catalog):
    """BuildGotoMenu's rows and the ids of the inserted ones: the template with each catalog room inserted at its
    group's place (no overflow), a home row's id 0x2b5c and a travel row's 0x2cec plus its place when inserted."""
    rows, ids = list(template), {}
    first = rows.index(None)
    home, travel = first + 1, first + 2
    for name, flags in catalog:
        if (flags & 0x04 and name != 'Family Room') or flags & 0x20:
            continue
        if flags & 0x40:
            rows.insert(travel, name)
            ids[name] = 0x2cec + travel
            travel += 1
        else:
            rows.insert(home, name)
            ids[name] = 0x2b5c + home
            home += 1
            travel += 1
    return rows, ids


def in_order(lines, expected):
    """True when the expected lines appear in the listing in this order."""
    rest = iter(lines)
    return all(any(line == wanted for line in rest) for wanted in expected)


@unittest.skipIf(SKIP, SKIP)
class RestoredGotoMenuSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.code = {v: ExecutableCode(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.names = {v: export_names(cls.exe[v]) for v in (4, 5)}
        cls.res = {v: cls.code[v].resources() for v in (4, 5)}

    def listing(self, version, va, length):
        return Routine(self.code[version], va - BASE, length, self.names[version]).listing()

    def test_menu_122(self):
        for version, rows in MENU_122.items():
            items = menu_items(self.res[version][(4, 122)])
            self.assertEqual(items[0][1:], (None, 'Popup'), version)
            self.assertEqual([None if ident == 0 else (ident, text) for _, ident, text in items[1:]], rows, version)

    def test_cleanup_rows(self):
        for version, rows in CLEANUP_ROWS.items():
            items = [(ident, text) for _, ident, text in menu_items(self.res[version][(4, 120)])]
            for row in rows:
                self.assertIn(row, items, version)
        found = {ident for _, ident, _ in menu_items(self.res[5][(4, 120)])}
        self.assertFalse(found & {20045, 20046})

    def test_build_goto_menu(self):
        for version, (va, length, lines) in BUILD.items():
            with self.subTest(version=version):
                listing = self.listing(version, va, length)
                self.assertTrue(in_order(listing, lines))
        self.assertNotIn('push str:Nursery', self.listing(4, 0x40ae10, 0x9e3))

    def test_icon_lookup(self):
        for version, (va, length, lines) in ICONS.items():
            self.assertTrue(in_order(self.listing(version, va, length), lines), version)

    def test_flag_readers(self):
        for version, readers in FLAG_READERS.items():
            exe = self.exe[version]
            for name, code in readers.items():
                expected = bytes.fromhex(code)
                self.assertEqual(exe.data(exe.address[name], len(expected)), expected, (version, name))

    def test_catalog_sort(self):
        bodies = []
        for version, (site, comparator, length) in CATALOG_SORT.items():
            exe = self.exe[version]
            self.assertEqual(exe.data(site, 5), b'\x68' + struct.pack('<I', comparator), version)
            bodies.append(self.listing(version, comparator, length))
        self.assertEqual(bodies[0], bodies[1])
        self.assertEqual(bodies[0], ['mov eax, dword ptr [esp + 8]', 'mov ecx, dword ptr [esp + 4]', 'add eax, 2',
                                     'add ecx, 2', 'push eax', 'push ecx', 'call dword ptr [imp:_stricmp]',
                                     'add esp, 8', 'ret'])

    def test_earlier_rooms(self):
        folder = installation(4) / 'Resource/Area'
        self.assertEqual(sorted(path.stem for path in folder.glob('*.env')), [name for name, _, _ in EARLIER_ROOMS])
        catalog = []
        for name, ident, flags in EARLIER_ROOMS:
            with self.subTest(room=name):
                res = Module(folder / f'{name}.env', self.exe[4]).resources()
                self.assertEqual(struct.unpack_from('<II', res[(10, 1003)], 0x44), (ident, flags))
                strings = string_block(res[(6, 63)])
                self.assertEqual(strings[8:10], [name, name])
                catalog.append((strings[8], flags))
        # The catalog in the order the start-up sort gives it (_stricmp of string 1000), then BuildGotoMenu's rule.
        catalog.sort(key=lambda row: row[0].lower())
        template = [row and row[1] for row in MENU_122[4]]
        self.assertEqual(build_goto(template, catalog), (EARLIER_GOTO, EARLIER_IDS))

    def test_set_area_by_menu_text(self):
        earlier, later = (self.listing(v, SET_AREA_BY_MENU_TEXT[v], 0x113) for v in (4, 5))
        self.assertEqual(earlier, later)
        for line in ['cmp eax, 0x2cea', 'cmp eax, 0x2ede', 'cmp eax, 0x36ae', 'mov edi, str:Trn', GET_AREA,
                     'mov byte ptr [esp + ebx + 0x3c], al']:
            self.assertIn(line, earlier)

    def test_command_arms(self):
        for version, (va, length, names) in COMMANDS.items():
            with self.subTest(version=version):
                listing = self.listing(version, va, length)
                self.assertEqual([line[9:] for line in listing if line.startswith('push str:')], names)
                self.assertEqual(listing.count('mov ecx, fn:?g_Oberon@@3VOberon@@A'), len(names))
                nukes = [line for line in listing if re.fullmatch(r'call fn:\?Nuke\w+@Sprite_\w+@@QAEXXZ', line)]
                self.assertEqual(nukes, ['call fn:?NukeToyz@Sprite_TClo@@QAEXXZ', 'call fn:?NukeClot@Sprite_CClo@@QAEXXZ']
                                 if version == 4 else ['call fn:?NukeClot@Sprite_CClo@@QAEXXZ'])
        self.assertTrue(in_order(self.listing(4, *COMMANDS[4][:2]), CLOSET_ARMS))


if __name__ == '__main__':
    unittest.main()
