"""Original South Seas.env Area_SouthSeas bytes behind web/native-south-seas-*.js.

Pins the module identity and resource closure, the bodies the port implements, the root
table's own and inherited slots and its end, the vbtables and link tables, the regions, the
RunUpdate countdown and sounds, the themed toy, hole toy and host gift tables, MaybeMakeHole's
match and its region 0 read, the host arguments and the Sprite_Ship class. The Ghidra cache
labels this module's methods about 0x1000 above their code; the addresses here are the real
ones."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_south_seas_inventory import INVENTORY
from server.petz.native_south_seas_resources import native_south_seas_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (byte count, sha256)
    0x1110: (0xda, 'b33d35f53158fa2e2fa063ce0402a3775b75ae13da98644c69e9952d1db37441'),  # Sprite_Ship constructor
    0x11f0: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # ship GetClassID: mov ax,0xd1
    0x1200: (0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # ship +2e0: mov al,1
    0x1210: (0x2b, 'b5e54fae5f27dbc6d994a0e6f03d9095b7336500e0406497b7e8e5d19a420049'),  # ship deleting destructor
    0x1250: (0xdb, '6ea55096a0d28d46dbd50f831afc281c8223f70fc9c6492ee78f317c7b3ce054'),  # ship Init (+2d8)
    0x1350: (0x138, '1c32fe48fc5023cb634163473d497171de5fbb5351eb8fff91fdc4e3e01081b2'),  # ship Host RunUpdate
    0x1490: (0xb4, 'af2d8f5590ee165b66221316656c12744c14406413d397bb34ff3d193363da4c'),  # ship Start (+2dc)
    0x1550: (0xf4, 'dee7a06212314b85bb7a16425dec7b107f9d44c259d8bf15437c3ea53e0c728c'),  # Area constructor
    0x1650: (0x3, '01cb47d078b4841b8408ec4fe278efa83115c6f6e101972987507d2b2b57dcf0'),  # +cc: xor al,al
    0x1660: (0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +e8: mov al,1
    0x1670: (0x35, 'f1a579e7f2caf393890324b0b29ef0f1ab53d6e8ecdc83f3611fb01a3db73925'),  # +ae8 deleting destructor
    0x16b0: (0x69, '5518a6bdc31fcf69eb28a4573ef8ab59df6c202fb524f08154b5746254eff93a'),  # destructor: unlinks +c90, +c6c
    0x1720: (0x1b0, 'afddb57ce307986ba2bdc09ed9ca57132be5f87f38aca4f38f782365b26b8e80'),  # ambient sounds
    0x18d0: (0xe5, '7b14e10fd4df1df30c551350288fb9a8b0bae40ee144c928e0050dbc67404b46'),  # RunUpdate
    0x19c0: (0xa1, '1db6d4b1273b9213df2a378d017bac34b06901f3dd1bcbb57243488c6e030d28'),  # SetAdjRegion
    0x1a70: (0x1b, 'c087390881bcf080bf267c27bb6b0f852a103223d45505ae9e413f360d6b14f1'),  # GetWorldBoundary
    0x1a90: (0x4a, '4e83fe494775a4065aabe58567123e04612b7f61a33b00c1d2f72e3f4111e0de'),  # RealInitArea
    0x1ae0: (0x15, '206d4c111b6d947fe35d326e6ddf49066e1ee39fc8160941ef775186f7458aac'),  # RealExitArea
    0x1b00: (0x25e, '759afbdf0776cc1730452b5b0ca0bac881aca2d6b763dde858ce7b9f8f861d70'),  # InitTempAlpo
    0x1d60: (0x36d, 'befbe3f23ad998ab393259fe585cd6c3520158f7961bfa1abacc8a9c1e28873f'),  # MaybeMakeHole
    0x20d0: (0xc1, '970d6c029177df26e4bf0af5d51f33ba41656f9b46eb97034a75719356d5cf1b'),  # KillTempAlpo
    0x21a0: (0x6, '6c97f3ba68a7f7057db1a6dbbc9fc5daeb32df026d99bfabfa872f6e8c3c54ef'),  # +78: jmp Area::RealGoToArea
    0x21b0: (0x3, '1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a'),  # RealFillOnce: ret 8
    0x21c0: (0x365, '7595d5112be0eca13aa92a1c9cfe4a9457ba407806e1fbd2984d4a729a5f83d3'),  # MakeHostCharacter
    0x25c0: (0x8d, '7e645d56206afa32784494d4fed93eaedb349a93f296aa9df78761baed41173d'),  # SetHostCharacterInfo
    0x2650: (0x8c, '6963aaef82a192a34120e1009af41ad68b969f949cb390dab5d64d812c06f976'),  # KillHostCharacter
    0x2710: (0xa7, '518aa2c2b80fac5c4d9c997dbcc11314f02ad92cfa89dd3f5811df181a49653f'),  # GetSprite
}
LOCAL = {0x8: 0x18d0, 0x1c: 0x21b0, 0x30: 0x1a90, 0x7c: 0x1ae0, 0x8c: 0x1b00, 0x90: 0x20d0, 0xcc: 0x1650,
         0xe8: 0x1660, 0xf0: 0x1a70, 0xf4: 0x19c0, 0xf8: 0x25c0, 0x138: 0x21c0, 0x13c: 0x2650}
INHERITED = {0x0: 0x4c0b50, 0xb0: 0x4ad510, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0x100: 0x4b0740, 0x120: 0x4adb70, 0x130: 0x4b0dc0, 0x134: 0x4b0e20}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class SouthSeasAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/South Seas.env').data
        cls.env = pefile.PE(data=cls.raw)
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.env.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def word(self, rva):
        return struct.unpack('<I', self.env.get_data(rva, 4))[0]

    def resolve(self, table, slot):
        target = self.word(table + slot)
        code = self.env.get_data(target - BASE, 6)
        return self.imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def asm(self, rva, length=None):
        length = length or BODIES[rva][0]
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.env.get_data(rva, length), BASE + rva)]

    def text(self, va):
        return self.env.get_data(va - BASE, 64).split(b'\0')[0].decode('latin-1')

    def table(self, rva, count):
        return [self.text(self.word(rva + 4 * i)) for i in range(count)]

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_south_seas_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(names), 30)
        for row in [('SPR', 'PIRATESHIP'), ('BMP', 'SOUTHSEAS'), ('LNZ', 'BD-SOUTHHOST'), ('LNZ', 'TA-SOUTHHOST'), ('TXT', 'BEVENT_DOG_BD_SOUTHHOST')]:
            self.assertIn(row, names)

    def test_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))

    def test_root_table_and_constructor(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x4994, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x4994, slot), target, hex(slot))
        self.assertEqual(self.word(0x4994 + 0x78), BASE + 0x21a0)  # the module's own +78 thunk 100021a0 ...
        self.assertEqual(self.resolve(0x4994, 0x78), 0x4aefd0)  # ... jumps to Area::RealGoToArea
        text = self.env.sections[0]  # the table ends at +13c: +140 is the next table's locator, +144 the toy link table 4ad8
        self.assertFalse(BASE + text.VirtualAddress <= self.word(0x4994 + 0x140) < BASE + text.VirtualAddress + text.Misc_VirtualSize)
        self.assertEqual(0x4994 + 0x144, 0x4ad8)
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x4afc, 8)), (-4, 0xc9c))
        ctor = self.asm(0x1550)
        for line in ['mov dword ptr [esi + 4], 0x10004afc', 'lea eax, [esi + 0xca0]', 'lea eax, [esi + 0xc6c]', 'mov dword ptr [eax], 0x10004aec',
                     'lea eax, [esi + 0xc90]', 'mov dword ptr [eax], 0x10004ad8', 'mov dword ptr [esi], 0x10004994', 'mov dword ptr [esi + 0xae8], 0x10004988',
                     'mov dword ptr [esi + 0xc18], 0x10004978', 'mov dword ptr [ecx + esi + 4], 0x10004968', 'mov dword ptr [esi + 0xc88], ebx',
                     'mov dword ptr [esi + 0xc8c], ebx', 'mov byte ptr [esi + 0x694], 1', 'mov byte ptr [esi + 0x6a9], 1', 'mov byte ptr [esi + 0x9bd], 1']:
            self.assertIn(line, ctor)
        self.assertNotIn(0x1000400c, [int(l.split('[')[1].rstrip(']'), 16) for l in ctor if 'dword ptr [0x' in l and l.startswith('call')])  # no rand
        self.assertIn('push 0xcac', self.asm(0x2710))
        for table in (0x4aec, 0x4ad8):  # releasing XTSmartPtr: unlink, +c RET, clear
            self.assertEqual(self.asm(self.word(table + 0xc) - BASE, 1), ['ret '])
            body = self.asm(self.word(table) - BASE, 0x2f)
            self.assertIn('call dword ptr [edx + 0xc]', body)
            self.assertIn('mov dword ptr [esi + 0xc], 0', body)
        self.assertEqual(self.word(0x4968 + 8), BASE + 0x3360)
        self.assertEqual(self.asm(0x3360, 6), ['sub ecx, 0x1b8'])  # the head at +ca0 back to +ae8
        unlink = self.asm(0x16b0)
        self.assertIn('lea eax, [ecx + 0x1a8]', unlink)  # +ae8 + 0x1a8 = +c90
        self.assertIn('lea eax, [ecx + 0x184]', unlink)  # +ae8 + 0x184 = +c6c

    def test_regions_bounds_and_exit(self):
        regions = self.asm(0x19c0)
        self.assertEqual([l for l in regions if l.startswith('add ecx, 0x')], ['add ecx, 0x138', 'add ecx, 0xd0', 'add ecx, 0xd0'])
        for value in ['0x292', '0x77', '0x122', '0x300', '0x302', '0xaa']:
            self.assertTrue(any(line.endswith(', ' + value) for line in regions), value)
        self.assertIn('add eax, 0xfffffc18', self.asm(0x1a70))
        init = self.asm(0x1a90)
        self.assertIn('lea eax, [esi + 0xc6c]', init)
        self.assertIn('mov byte ptr [esi + 0xc84], dl', init)
        self.assertEqual(self.imports[0x100044d0], 0x4b0060)
        self.assertIn('call dword ptr [eax + 0x13c]', self.asm(0x1ae0))
        self.assertEqual(self.imports[0x100044d4], 0x4b0d50)

    def test_run_update(self):
        update = self.asm(0x18d0)
        for line in ['mov byte ptr [eax + 1], 0', 'mov eax, dword ptr [esi + 0xc88]', 'cmp edx, ecx', 'call dword ptr [edx + 0x2dc]', 'add eax, 0xf0',
                     'call dword ptr [edx + 0x130]', 'mov eax, dword ptr [esi + 0xc78]', 'cmp dword ptr [eax + 0x368], 0x32', 'call dword ptr [edx + 0x138]', 'call 0x10001720']:
            self.assertIn(line, update)
        self.assertEqual(update[update.index('cmp edx, ecx') - 2], 'mov ecx, 0x64')  # (rand>>2)%100 < 100: always
        self.assertNotIn('mov dword ptr [esi + 0xc88], 0', update)  # nothing sets the countdown, so it stays 0
        ambient = self.asm(0x1720)
        for line in ['cmp edx, 0x19', 'cmp edx, 0x14', 'add eax, 0xf2', 'and eax, 0x80000007', 'cmp edx, 6', 'cmp edx, 0xa', 'add eax, 0xf0', 'cmp edx, 7',
                     'add esi, 0xfc', 'cmp edx, 5', 'add esi, 0xfa', 'push -0x64']:
            self.assertIn(line, ambient)
        self.assertEqual(self.imports[0x100044c0], 0x490bc0)  # rand2

    def test_init_temp_and_toy_tables(self):
        temp = self.asm(0x1b00)
        for line in ['push 0x3c74', 'call 0x10001110', 'mov dword ptr [esi + 0xc8c], eax', 'push 0x3e8', 'call dword ptr [edi + 0x2d8]', 'lea ecx, [edx - 0xfa]',
                     'push -0x32', 'mov ecx, 0x12', 'div ecx', 'lea edi, [esi + 0xc90]', 'call dword ptr [eax + 0x18c]', 'cmp eax, 0x42', 'sub eax, 0x32',
                     'call 0x10001d60']:
            self.assertIn(line, temp)
        self.assertEqual(self.table(0x6150, 18), ['\\Resource\\Toyz\\' + n + '.toy' for n in [
            'Purple Feather', 'Red Feather', 'Blue Feather', 'DoubloonA', 'DoubloonB', 'DoubloonC', 'Coconut', 'Pirate Flag', 'Pirate Skull', 'Parrot Plush',
            'Treasure Chest', 'Mosquito', 'Beetle', 'Blue Butterfly', 'Red Butterfly', 'Green Message Bottle', 'Clear Message Bottle', 'Brown Message Bottle']])
        self.assertEqual(self.table(0x6198, 5), ['\\Resource\\Toyz\\DoubloonA.toy', '\\Resource\\Toyz\\DoubloonB.toy', '\\Resource\\Toyz\\DoubloonC.toy',
                                                 '\\Resource\\Toyz\\Coconut.toy', '\\Resource\\Toyz\\Pirate Skull'])  # the fifth lacks .toy
        self.assertEqual(self.table(0x61ac, 7), ['\\Resource\\Toyz\\' + n + '.toy' for n in ['Ruby', 'Diamond', 'Emerald', 'Sapphire', 'DoubloonA', 'DoubloonB', 'DoubloonC']])
        kill = self.asm(0x20d0)
        for line in ['mov ecx, dword ptr [esi + 0xc8c]', 'call dword ptr [eax]', 'mov eax, dword ptr [esi + 0xc9c]', 'cmp eax, esi', 'call dword ptr [edx + 0x6c]']:
            self.assertIn(line, kill)

    def test_maybe_make_hole(self):
        hole = self.asm(0x1d60)
        for line in ['mov dword ptr [esp + 0x1c], 0x10', 'mov dword ptr [eax], 2', 'cmp edx, 0x19', 'mov ecx, 0x193', 'mov ecx, 0x3ff', 'add edi, 0x12c',
                     'cmp eax, 2', 'mov esi, dword ptr [eax + 0x668]', 'mov ecx, dword ptr [esi + 0x2c]', 'call dword ptr [edx + 0x100]', 'mov ecx, 5',
                     'call dword ptr [eax + 0x14]', 'cmp edx, dword ptr [esi + 0x1c]', 'cmp edi, dword ptr [esi + 0x28]']:
            self.assertIn(line, hole)
        self.assertEqual(self.imports[0x10004538], 0x4c0c90)  # Host::GetHostList in the list builder 10002f50
        # region 0 (+668 offset 0) is never appended: SetAdjRegion adds only +138 and +d0.
        self.assertNotIn('add ecx, 0', self.asm(0x19c0))

    def test_host_bodies(self):
        make = self.asm(0x21c0)
        for line in ['cmp edx, 0x50', 'push 0x3ee', 'push 0x3f2', 'push 0x10006a30', 'call dword ptr [edx + 0x134]', 'mov byte ptr [ebp + 0xc84], 1',
                     'cmp edx, 0x32', 'cmp edx, 0xa', 'mov ecx, 7', 'call dword ptr [ebp + 0xe8]', 'call dword ptr [ebp + 0x394]', 'call dword ptr [eax + 0x274]',
                     'call dword ptr [edx + 0x34]', 'push 0x63', 'push 0x2a', 'call dword ptr [edx + 0x10]']:
            self.assertIn(line, make)
        # +e8 consumes only selector3 (RET4), leaving the preceding zero as
        # +394's unused third argument: gift, ball, 0, -1, 0, 1, 0.
        at = make.index('call dword ptr [ebp + 0x394]')
        self.assertEqual(make[at-12:at+1], [
            'mov ebp, dword ptr [edi]', 'push ebx', 'push 1', 'push ebx',
            'push -1', 'push ebx', 'push 3', 'mov ecx, edi',
            'call dword ptr [ebp + 0xe8]', 'push eax', 'push esi',
            'mov ecx, edi', 'call dword ptr [ebp + 0x394]'])
        ball = list(self.md.disasm(self.exe.get_data(0x17d6d0, 0x35), 0x57d6d0))
        self.assertEqual(next(i.op_str for i in ball if i.mnemonic == 'ret'), '4')
        self.assertEqual(self.imports[0x1000450c], 0x51a460)  # GoalToken
        self.assertEqual([self.text(BASE + x) for x in (0x6a30, 0x6a50, 0x6a64, 0x6a80, 0x6a9c, 0x6ab0, 0x6acc)],
                         ['\\Art\\Sprites\\Area\\SouthSeas\\', 'bd-southhost.lnz', 'BEvent_Dog_bd_southhost.txt', 'SouthSeas DogHostInfo Key',
                          'ta-southhost.lnz', 'BEvent_Cat_Ta_southhost.txt', 'SouthSeas CatHostInfo Key'])
        push_order = [l for l in make if l in ('push esi', 'push 0x3ee', 'push 0x3f2')]
        self.assertEqual(push_order[:5], ['push esi', 'push esi', 'push 0x3ee', 'push esi', 'push 0x3f2'])  # a saved register, then both mix flags 0
        kill = self.asm(0x2650)
        for line in ['push 0x29a', 'push 5', 'call dword ptr [eax + 0x3a0]', 'call dword ptr [edx + 0x6c]', 'mov byte ptr [esi + 0xc84], 0', 'push 0x85d']:
            self.assertIn(line, kill)
        info = self.asm(0x25c0)
        self.assertIn('call dword ptr [eax + 0x18]', info)
        self.assertEqual(self.imports[0x10004518], 0x477ab0)  # CDataFile::SetInstData

    def test_ship(self):
        self.assertEqual(self.table(0x6144, 3), ['OnscreenA', 'WaitA', 'OffscreenA'])
        self.assertEqual(self.text(0x10006920), '\\Art\\Sprites\\Area\\SouthSeas\\PirateShip.spr')
        self.assertEqual(self.text(0x1000694c), 'PirateShip')
        for slot, rva in {0x0: 0x1210, 0x188: 0x11f0, 0x2d8: 0x1250, 0x2dc: 0x1490, 0x2e0: 0x1200}.items():
            self.assertEqual(self.resolve(0x4640, slot), BASE + rva, hex(slot))
        self.assertEqual(self.resolve(0x4640, 0x74), 0x4ac7e0)  # AlpoSprite::Draw
        self.assertEqual(self.resolve(0x460c, 0x8), BASE + 0x1350)
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x492c, 8)), (-0x130, 0x3b38))
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x4924, 8)), (-4, 0x834))
        ctor = self.asm(0x1110)
        for line in ['mov dword ptr [esi + 0x130], 0x1000492c', 'mov dword ptr [esi + 0x3434], 0x10004924', 'lea eax, [esi + 0x3c68]',
                     'mov dword ptr [esi], 0x10004640', 'mov dword ptr [esi + 0x3430], 0x1000460c', 'mov dword ptr [esi + 0x364c], 0x100045fc',
                     'mov dword ptr [ecx + esi + 0x130], 0x100045ec', 'mov dword ptr [esi + 0x3c60], ebx']:
            self.assertIn(line, ctor)
        init = self.asm(0x1250)
        for line in ['push 0x1000694c', 'call dword ptr [esi + 0x1f4]', 'push 0x150', 'mov dword ptr [esi], 0x1000495c', 'mov dword ptr [esi + 8], 0x10004938',
                     'mov dword ptr [edi + 0x3c24], ecx', 'push 0x10006920']:
            self.assertIn(line, init)
        update = self.asm(0x1350)
        for line in ['push 0xf', 'call dword ptr [eax + 0x2b8]', 'mov dword ptr [esi + 0x830], 1', 'call dword ptr [eax + 0x1f8]', 'and edx, 0x80000001',
                     'push 0x10006958']:
            self.assertIn(line, update)
        # A failed draw (je 1000142d) pushes the state's own group again, "WaitA" from its first frame: the port's
        # waitTurn replaces only that push (original-game/bug-fixes.md, "The South Seas ship jumps back while it waits").
        at = update.index('call dword ptr [eax + 0x2b8]')
        self.assertEqual(update[at + 1:at + 3], ['test al, al', 'je 0x1000142d'])
        at = update.index('mov edx, dword ptr [esi + 0x830]')
        self.assertEqual(update[at + 1:at + 6], ['mov eax, dword ptr [edx*4 + 0x10006144]', 'push eax', 'jmp 0x1000144e', 'mov dword ptr [esi + 0x830], 1',
                                                 'mov ecx, dword ptr [0x10006148]'])
        self.assertEqual(update.count('call dword ptr [0x10004398]'), 1)
        self.assertEqual(self.imports[0x10004398], 0x4351a0)  # Petz5Filmstrip::PushGroup
        self.assertEqual(self.resolve(0x4640, 0x1f8), 0x4a7f70)  # AlpoSprite::UpdateFilmstripAndRect, on even ticks
        self.assertEqual(self.resolve(0x4640, 0x2b8), 0x420b90)  # AlpoSprite::percentChance
        start = self.asm(0x1490)
        for line in ['mov dword ptr [esi + 0x3c60], 0', 'mov byte ptr [esi + 0x3b78], 1']:
            self.assertIn(line, start)
        self.assertEqual(self.imports[0x100043b8], 0x435b00)  # Petz5Filmstrip::Reset
        self.assertEqual(self.imports[0x100043ac], 0x4cdec0)  # Oberon::MoveAlpoToHere

    def toy(self, name):
        return pefile.PE(data=self.assets.pe(self.assets.resource_root / f'Toyz/{name}.toy').data)

    def toy_asm(self, pe, rva, length):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(rva, length), BASE + rva)]

    def test_shel_toys(self):
        # DoubloonA..C share one code section: Sprite_Shel 4a2dc0 with tables 249c/2468/2458/2448, InitToy 10001110,
        # RunClicksDropped +19c 100011e0 and PlayFoleySound +2a8 10001240.
        code = {name: hashlib.sha256(self.toy(name).get_data(0x1000, 0xc93)).hexdigest() for name in ('DoubloonA', 'DoubloonB', 'DoubloonC')}
        self.assertEqual(len(set(code.values())), 1)
        pe = self.toy('DoubloonA')
        init = self.toy_asm(pe, 0x1110, 0xc7)
        self.assertEqual([l for l in init if l.startswith('push 0x') or l.startswith('push ') and l.split()[1].isdigit()][:6], ['push 0x1a', 'push 2', 'push 0', 'push 6', 'push 0xd', 'push 7'])
        for line in ['push 0x64', 'push 0x1c', 'push 0xa', 'add edx, 0x1c']:
            self.assertIn(line, init)
        drop = self.toy_asm(pe, 0x11e0, 0x52)
        self.assertEqual([l for l in drop if l.startswith('push 0x')], ['push 0xa', 'push 0x32'])
        self.assertEqual([pe.get_data(a, 9).split(b'\0')[0] for a in (0x307c, 0x3070, 0x3064)], [b'DroppedA', b'DroppedB', b'DroppedC'])
        self.assertIn('mov eax, 0x1000307c', drop)
        foley = self.toy_asm(pe, 0x1240, 0x56)
        self.assertIn('call dword ptr [edx + 0x2ac]', foley)
        self.assertEqual(sum(1 for l in foley if l == 'push 0'), 4)  # sound 0 with no draw
        for name, rva in (('Coconut', 0x11d0), ('Pirate Skull', 0x11f0)):
            self.assertEqual(len(self.toy_asm(self.toy(name), rva, 0x13)), 6, name)  # PlayFoleySound forwards to AlpoSprite's
        coconut = self.toy_asm(self.toy('Coconut'), 0x1110, 0xb7)
        self.assertEqual([l for l in coconut if l.startswith('push ') and l != 'push esi' and l not in ('push ebx', 'push edi', 'push edx')],
                         ['push 1', 'push 2', 'push 9', 'push 6', 'push 0xf', 'push 7', 'push 8', 'push 9', 'push 0xa', 'push 0x1a'])
        skull = self.toy_asm(self.toy('Pirate Skull'), 0x1110, 0xd3)
        self.assertEqual([l for l in skull if l.startswith('push ') and l != 'push esi' and l not in ('push ebx', 'push edi', 'push edx')],
                         ['push 1', 'push 2', 'push 0', 'push 6', 'push 0x17', 'push 7', 'push 8', 'push 9', 'push 0', 'push 0xb', 'push 0', 'push 0xc', 'push 0xa', 'push 0x1a'])

    def exe_asm(self, va, length):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(va - 0x400000, length), va)]

    def test_message_bottles(self):
        # EXE Sprite_Bttl: constructor 4955c0, InitToyResources 495770, RunClicksGrabbed 4957a0.
        ctor = self.exe_asm(0x4955c0, 0xec)
        for line in ['lea eax, [esi + 0x3c70]', 'call 0x4eb7d0', 'mov dword ptr [esi + 0x3c68], 0xffffffff', 'mov dword ptr [esi], 0x5acea8',
                     'mov dword ptr [esi + 0x3430], 0x5ace74', 'mov dword ptr [esi + 0x364c], 0x5ace64', 'mov dword ptr [ecx + esi + 0x130], 0x5ace54',
                     'mov byte ptr [esi + 0x3669], bl', 'mov byte ptr [esi + 0x365e], 0', 'mov byte ptr [esi + 0x3660], 0', 'mov dword ptr [esi + 0x366c], 5']:
            self.assertIn(line, ctor)
        res = self.exe_asm(0x495770, 0x28)
        for line in ['call 0x4eb900', 'mov edi, dword ptr [esi + 0x3654]', 'idiv edi', 'mov dword ptr [esi + 0x3c68], edx']:
            self.assertIn(line, res)
        grab = self.exe_asm(0x4957a0, 0x61)
        for line in ['call 0x4a76f0', 'push 1', 'call 0x435b00', 'mov edi, 0x64524c', 'call 0x4351a0', 'call dword ptr [eax + 0x1f8]', 'mov ecx, 0x90', 'mov edi, 0x647d28']:
            self.assertIn(line, grab)
        self.assertEqual(self.exe.get_data(0x24524c, 9), b'GrabbedA\0')
        for name, six in (('Green', '3'), ('Clear', '0xb'), ('Brown', '9')):
            pe = self.toy(f'{name} Message Bottle')
            init = self.toy_asm(pe, 0x1110, 0x9c)
            self.assertEqual([l for l in init if l.startswith('push ') and l not in ('push esi', 'push ebx', 'push edi', 'push edx')],
                             ['push 0x42', 'push 2', 'push ' + six, 'push 6', 'push 8', 'push 9', 'push 0xa', 'push 0x18', 'push 7'], name)
            for line in ['add edx, 0x1e', 'add edx, 0x46', 'mov ecx, 5']:
                self.assertIn(line, init)
            foley = self.toy_asm(pe, 0x11b0, 0x88)
            for line in ['cmp eax, 1', 'and eax, 0x80000001', 'mov ecx, 3', 'add edx, 2', 'call dword ptr [ebx + 0x2a4]']:
                self.assertIn(line, foley)
            used = self.toy_asm(pe, 0x1240, 0x39)
            self.assertIn('add edx, 2', used)
            self.assertIn('call dword ptr [edi + 0x2a4]', used)
            gs = self.toy_asm(pe, 0x12b0, 0xb0)
            for line in ['push 0x3c7c', 'mov dword ptr [esi], 0x1000249c', 'mov dword ptr [esi + 0x3430], 0x10002468']:
                self.assertIn(line, gs)


if __name__ == '__main__':
    unittest.main()
