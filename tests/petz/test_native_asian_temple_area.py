"""Original AsianTemple.env Area_AsianTemple bytes behind web/native-asian-temple-*.js.

Pins the module identity and resource closure (with the Sleeping Monkey strip
from Petz 5 Rez.dll), the Area bodies the port implements, the root table's own
and inherited slots, the vbtable and tables the constructor stores, the
regions, the first-fill toy, the chime ladder, the weather transition, the
mini-game rectangle, the three module sprite classes (Sprite_SleepingMonkey,
Sprite_AT_Weather, Sprite_DayToCloudy_AT), the deleting head, the empty
MakeHostCharacter and the unreferenced toy-name table."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_asian_temple_inventory import INVENTORY
from server.petz.native_asian_temple_resources import native_asian_temple_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (byte count, sha256)
    0x1dc0: (0x103, '496cb315424de8d394b92ad6eeb88ff04f67b14963bdb89ad7223992dd0145a7'),  # constructor
    0x2bb0: (0xc0, '46d9fc198623d0a90b8dc78db0f1181df9e85fe522163fd94ec221fd7594a5fe'),  # GetSprite
    0x2120: (0x69, 'cd58469c953b59eb109c3f475b0db2cf4d9cc10c9c45382b0311ed726ee36bba'),  # RunClicks
    0x2190: (0x2ff, '4163a9cc4821a24571c2738d55f5b297f4a071b9a880f6e4a13db253be2e3e81'),  # RunUpdate (with its jump table)
    0x2960: (0xe6, '282f236a27669f9c87f785dbe906ebf519b69802af2ed75dd4ce868077e9d300'),  # RealFillOnce
    0x2690: (0x44, '8c40207e3d843fbb1e2230679b9eb041211003301046ec29cdea202bd13fb23a'),  # RealInitArea
    0x2490: (0xac, '81353827ec8cccdeab7a9b1b3c1991ef5efc0492d5cb4690d92777de7ff52988'),  # SetAdjRegion
    0x2540: (0x1b, 'b45046cf8468d54c8895b25b2adb2d7e3171367acf645c66468f294d52fa16fe'),  # GetWorldBoundary
    0x2560: (0x130, 'd94fafedc4a4462dd09afcd9301168e8abcda943c01a77631a2aaadf6f9d515a'),  # RealGoToArea
    0x26e0: (0x15, 'd62f3b7a1751291741a15ff9042c9cb122f64307a47c31465c538a1aafe3d2c3'),  # RealExitArea
    0x2700: (0x1ff, 'd42646173a3ec8a4c1303f1a116ffe5c8389311a2bdd9bfb8214402e2452eedd'),  # InitTempAlpo
    0x2900: (0x53, '4e3081bcbf397f4929de5e449131248f2691aafdde11f3fafeb3e1eec4e91c80'),  # KillTempAlpo
    0x2a50: (0xb, '23faa56fa1ba251a63fae7c4e44da01ec9dd9737392ea627a7bfdb91e4868a37'),  # MakeHostCharacter (empty)
    0x2a60: (0x8d, '8c87ee479d040b42e2f3066722ee80deb048943505c6da64e3b9bd46c9de1321'),  # SetHostCharacterInfo
    0x2af0: (0x8c, 'e7c4cc23c30055bd40d560c61068ad1489a6ed83745cfeb5ba436aa1b6e7d7d7'),  # KillHostCharacter
    0x1ed0: (0x3, '01cb47d078b4841b8408ec4fe278efa83115c6f6e101972987507d2b2b57dcf0'),  # +cc: xor al,al; ret
    0x1ee0: (0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +e8: mov al,1; ret
    0x1620: (0xe0, '58a55cee953605f2b17cd7149b4338bf2092c4a566684e0794206b206708af4c'),  # Sprite_AT_Weather constructor
    0x17b0: (0x1cc, '4544539aeb79c37d98732089debaff91547399dd5b0d8855eeba23c1fae09f63'),  # weather Init
    0x1990: (0xc9, 'bbe0a65406c3b5c5ff03aa51307dd72b765d0a96cc8b6f1c5c3cf4e2b1c81bca'),  # weather Host RunUpdate
    0x1780: (0x27, 'df7112936e01a47bae8d03bfb5fb06b66b76b5a02d2d1870a0a8c70574d2a334'),  # weather Draw
    0x1700: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # GetClassID: mov ax,0xd1
    0x1710: (0x2b, 'a9dd4bce3a1f47cadb839bfa4fc9d253a6bfae46f4c3e7d39ced339029cdfb4b'),  # weather deleting destructor
    0x1740: (0x34, 'f15d9c4f1230ff7523997fde79473c7b5d151ef4cf159fab6f56566ebed1ef64'),
    0x1c20: (0x109, 'd481d079441b8432fc15097851c8116b066ca448eb5b36d298fdac5a28e59266'),  # DayToCloudy Init
    0x1d80: (0x12, 'd60ab5fd4b1865fa14ae9b9ec65cef60ff009a852b87fadf8ff5e2c6d2eec7b8'),  # DayToCloudy Host RunUpdate
    0x1da0: (0x1d, 'c5dedcce437203a18cb2968bcc8def9cc2524c3fc0cb21ad5eff858ab77d54e8'),  # DayToCloudy Draw
    0x1ba0: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),
    0x1bb0: (0x2b, '0b3abaa59ac1fadf5fb1d82b3a9991e575845295fefb5fd364a43ec1966389e8'),
    0x1be0: (0x34, '9e619932b74a7203a066b28c923d4d465a00a04b2f66a99fca38ea14d2e7c00a'),
    0x1270: (0x14f, 'e5b7dbb57acbb35903ccd4e7a10a9ed3d805198fded4ded09fa1c2ccca431a7c'),  # monkey Init (+2dc)
    0x1520: (0xd, '1002ae778f3f052cb33538ca6a7661558927a795ef016da743b425f1008bce78'),  # monkey SetVisible
    0x1530: (0x27, 'df7112936e01a47bae8d03bfb5fb06b66b76b5a02d2d1870a0a8c70574d2a334'),  # monkey Draw
    0x1560: (0xa6, '10a447b8babeb2890133ca65fe700187e3b87d7c8e774359ff27b9297687857b'),  # monkey Host RunUpdate
    0x11f0: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),
    0x1200: (0x2b, 'dbdcc5cdf3f37dc0338903c463ccddc3916a042fdbe101cc4d57c0838dee3031'),
    0x1230: (0x34, 'e3253b73ca1e34144863fe30b5a6033e36530b10feacee9bbc7a2f3b9624460b'),
    0x1ef0: (0x35, '57e7c390e1dede37d137508379428ad5fe9fc0a27d94c420167e7933297e2781'),  # Area deleting body
    0x1f30: (0xf1, '6203aeb41745b5b42c6587e3f79f74361ad5fc732ce95322d9af0cb3da4a09ef'),  # Area destructor
    0x2d00: (0x2f, '558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e'),  # XTSmartPtr unlink (406470 copy)
    0x2cf0: (0x1, 'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),  # XTSmartPtr release: RET
}
EXE_BODIES = {0x4204e0: (0xb7, 'cf63c32fce77b8cdfa4c82ab39f30fe3bf8f8dcc0712211673bc9302d21df8e4')}  # Sprite_AreaHost::Sprite_AreaHost
LOCAL = {0x0: 0x2120, 0x8: 0x2190, 0x1c: 0x2960, 0x30: 0x2690, 0x78: 0x2560, 0x7c: 0x26e0, 0x8c: 0x2700, 0x90: 0x2900,
         0xcc: 0x1ed0, 0xe8: 0x1ee0, 0xf0: 0x2540, 0xf4: 0x2490, 0xf8: 0x2a60, 0x138: 0x2a50, 0x13c: 0x2af0}
INHERITED = {0x14: 0x4c1c60, 0x20: 0x4c0a80, 0x3c: 0x4cfdb0, 0x40: 0x4cfdb0, 0x54: 0x4932b0, 0x70: 0x4ad4b0, 0x74: 0x4ad4c0,
             0x80: 0x4af5f0, 0x84: 0x4af810, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0x11c: 0x4207a0, 0x120: 0x4adb70, 0x130: 0x4b0dc0,
             0x134: 0x4b0e20}
# kind: (root, host, member, head, vbtable, host vbtable, own root slots, own host slots)
SPRITES = {'monkey': (0x45f0, 0x45bc, 0x45ac, 0x459c, (0x48dc, -0x130, 0x3b38), (0x48d4, -4, 0x834),
                      {0x0: 0x1200, 0x74: 0x1530, 0x188: 0x11f0, 0x2d8: 0x1520, 0x2dc: 0x1270, 0x2e0: 0x13e0}, {0x8: 0x1560}),
           'weather': (0x496c, 0x4938, 0x4928, 0x4918, (0x4c50, -0x130, 0x3b58), (0x4c48, -4, 0x854),
                       {0x0: 0x1710, 0x74: 0x1780, 0x188: 0x1700, 0x2d8: 0x17b0}, {0x8: 0x1990}),
           'cloudy': (0x4cb0, 0x4c7c, 0x4c6c, 0x4c5c, (0x4f94, -0x130, 0x3b30), (0x4f8c, -4, 0x82c),
                      {0x0: 0x1bb0, 0x74: 0x1da0, 0x188: 0x1ba0, 0x2d8: 0x1c20}, {0x8: 0x1d80})}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class AsianTempleAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/AsianTemple.env').data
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
        return self.env.get_data(va - BASE, 64).split(b'\0')[0].decode()

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_asian_temple_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(names), len(self.assets.pe(self.assets.resource_root / 'Area/AsianTemple.env').resources))
        for row in [('SPR', 'DAYTOCLOUDY'), ('SPR', 'TEMPLERAIN'), ('SPR', 'TEMPLESNOW'), ('TXT', 'SOUNDS_AREA_ASIANTEMPLE')]:
            self.assertIn(row, names)
        # The monkey's strip (\Art\Sprites\MiniGames\SleepinMonkey.spr) lives in Petz 5 Rez.dll.
        self.assertEqual([(m['container'], [r['name'] for r in m['resources']]) for m in packet['modules'][1:]],
                         [('Petz 5 Rez.dll', ['SLEEPINMONKEY'])])

    def test_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))
        for va, (length, digest) in EXE_BODIES.items():
            self.assertEqual(hashlib.sha256(self.exe.get_data(va - 0x400000, length)).hexdigest(), digest, hex(va))

    def test_root_table_overrides_and_inherited_slots(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x4fcc, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x4fcc, slot), target, hex(slot))
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x5120, 8)), (-4, 0xc90))
        # MakeHostCharacter 10002a50 stores a local and returns: the temple never makes a host.
        self.assertEqual(self.asm(0x2a50), ['push ecx', 'mov dword ptr [esp], 0', 'pop ecx', 'ret '])

    def test_constructor_and_get_sprite(self):
        text = self.asm(0x1dc0)
        for line in ['mov dword ptr [esi + 4], 0x10005120', 'lea eax, [esi + 0xc94]', 'lea eax, [esi + 0xc6c]', 'mov dword ptr [eax], 0x10005110',
                     'mov dword ptr [esi], 0x10004fcc', 'mov dword ptr [esi + 0xae8], 0x10004fc0', 'mov dword ptr [esi + 0xc18], 0x10004fb0',
                     'mov dword ptr [ecx + esi + 4], 0x10004fa0', 'mov dword ptr [esi + 0x21c], edi', 'mov dword ptr [esi + 0xc88], edi',
                     'mov dword ptr [esi + 0xc8c], edi', 'mov dword ptr [esi + 0xc90], edi', 'mov byte ptr [esi + 0x9d8], bl',
                     'mov dword ptr [esi + 0xae0], ebx', 'mov byte ptr [esi + 0x694], bl', 'mov byte ptr [esi + 0x6a9], bl',
                     'mov byte ptr [esi + 0x9bc], bl', 'mov byte ptr [esi + 0x9bd], bl', 'mov byte ptr [esi + 0x9be], bl', 'mov byte ptr [esi + 0x9bf], bl']:
            self.assertIn(line, text)
        get_sprite = self.asm(0x2bb0)
        self.assertIn('push 0xca0', get_sprite)
        self.assertEqual(get_sprite.count('mov dword ptr [esi], 0x1000512c'), 2)
        self.assertEqual([hex(self.word(0x2c58 + 4 * i)) for i in range(5)], ['0x10002bce', '0x10002bfc', '0x10002bfc', '0x10002bfc', '0x10002c1d'])

    def test_init_area_regions_and_world_boundary(self):
        init = self.asm(0x2690)
        self.assertIn('lea eax, [esi + 0xc6c]', init)
        self.assertIn('mov byte ptr [esi + 0xc84], dl', init)
        regions = self.asm(0x2490)
        self.assertEqual(regions.count('add ecx, 0xd0'), 3)
        for value in ['0x1e0', '0x400', '0x300', '0xbe', '0x1a9', '0x19f', '0x258', '0x316']:
            self.assertTrue(any(line.endswith(', ' + value) for line in regions), value)
        self.assertIn('add eax, 0xfffffc18', self.asm(0x2540))

    def test_fill_once_go_to_exit_and_temp_sprites(self):
        fill = self.asm(0x2960)
        self.assertIn('push 0x10007848', fill)
        self.assertEqual(self.text(0x10007848), 'Bacon Treat Box')
        for line in ['call dword ptr [edx + 0x20]', 'lea ecx, [esi - 0xfa]', 'ret 8', 'mov al, byte ptr [esp + 0x3c]']:
            self.assertIn(line, fill)
        go = self.asm(0x2560)
        for line in ['push 0x3c74', 'mov dword ptr [esi + 0x130], 0x100048dc', 'mov dword ptr [esi + 0x3434], 0x100048d4', 'mov dword ptr [esi], 0x100045f0',
                     'mov byte ptr [esi + 0x3c60], 1', 'mov dword ptr [edi + 0x21c], esi', 'push 0xfa0', 'call dword ptr [esi + 0x2dc]']:
            self.assertIn(line, go)
        self.assertIn('call dword ptr [eax + 0x13c]', self.asm(0x26e0))
        temp = self.asm(0x2700)
        self.assertEqual([self.text(v) for v in (0x10007840, 0x10007838)], ['Snow', 'Rain'])
        for line in ['push 0x3c94', 'mov dword ptr [esi + 0xc88], eax', 'push 0x10007840', 'mov dword ptr [esi + 0xc8c], eax', 'push 0x10007838',
                     'push 0x3c6c', 'mov dword ptr [edi + 0x130], 0x10004f94', 'mov dword ptr [edi], 0x10004cb0', 'mov dword ptr [esi + 0xc90], edi']:
            self.assertIn(line, temp)
        self.assertEqual(temp.count('sete cl') + temp.count('sete al'), 2)
        kill = self.asm(0x2900)
        self.assertEqual([l for l in kill if l.startswith('mov dword ptr [esi + 0xc')],
                         ['mov dword ptr [esi + 0xc88], 0', 'mov dword ptr [esi + 0xc8c], 0', 'mov dword ptr [esi + 0xc90], 0'])

    def test_run_clicks_run_update_and_weather(self):
        clicks = self.asm(0x2120)
        for value in ['0x1c6', '0x109', '0x235', '0x174']:
            self.assertTrue(any(line.endswith(', ' + value) for line in clicks), value)
        self.assertIn('call dword ptr [edx + 0x120]', clicks)
        self.assertEqual(sum('+ 0x2d8]' in line for line in clicks), 2)
        update = self.asm(0x2190)
        for line in ['mov byte ptr [eax + 1], 0', 'cmp edx, 0x19', 'cmp edx, 8', 'push 0xf2', 'cmp edx, 6', 'cmp edx, 0xa', 'and edi, 0x80000001',
                     'add edi, 0xf0', 'call dword ptr [edx + 0x138]', 'push 0x100077a0', 'mov dword ptr [esi + 0x9c0], 3', 'mov dword ptr [esi + 0x9c0], 4']:
            self.assertIn(line, update)
        self.assertEqual(self.text(0x100077a0), 'DayToCloudyanim')
        self.assertEqual([hex(self.word(0x247c + 4 * i)) for i in range(5)], ['0x100023ef', '0x10002335', '0x1000235d', '0x100023b8', '0x100023ef'])

    def test_sprite_tables(self):
        for kind, (root, host, member, head, vb, host_vb, own, own_host) in SPRITES.items():
            for slot, rva in own.items():
                self.assertEqual(self.word(root + slot), BASE + rva, (kind, hex(slot)))
            for slot, rva in own_host.items():
                self.assertEqual(self.word(host + slot), BASE + rva, (kind, hex(slot)))
            self.assertEqual((vb[1], vb[2]), struct.unpack('<2i', self.env.get_data(vb[0], 8)), kind)
            self.assertEqual((host_vb[1], host_vb[2]), struct.unpack('<2i', self.env.get_data(host_vb[0], 8)), kind)
        # The monkey's and the weather's Draw test +3c60; the cloud's draws always and its Host RunUpdate is only +1f8.
        for rva in (0x1780, 0x1530):
            self.assertEqual(self.asm(rva)[0], 'mov al, byte ptr [ecx + 0x3c60]')
        self.assertNotIn('mov al, byte ptr [ecx + 0x3c60]', self.asm(0x1da0))
        self.assertEqual(self.asm(0x1d80), ['mov eax, dword ptr [ecx - 0x3430]', 'add ecx, 0xffffcbd0', 'jmp dword ptr [eax + 0x1f8]'])
        # Sprite_SleepingMonkey derives from the EXE Sprite_AreaHost (4204e0), whose +3c60 starts clear.
        area_host = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x4204e0 - 0x400000, 0xb7), 0x4204e0)]
        self.assertIn('mov byte ptr [esi + 0x3c60], 0', area_host)

    def test_sprite_initialization_strings(self):
        weather = self.asm(0x17b0)
        for va, value in [(0x10007710, '%sAsianTemple\\Temple%s.spr'), (0x1000772c, '\\Art\\Sprites\\Area\\'), (0x100076f4, 'Temple%s%s'),
                          (0x10007708, 'cloudy'), (0x10007700, 'night'), (0x100076e8, 'ATWeather')]:
            self.assertEqual(self.text(va), value)
            self.assertTrue(any(hex(va) in line for line in weather), value)
        self.assertIn('mov dword ptr [ebx + 0x3b6c], 0xffff63c0', weather)
        self.assertIn('call dword ptr [edx + 0x1f8]', weather)
        cloudy = self.asm(0x1c20)
        self.assertEqual(self.text(0x10007764), '\\Art\\Sprites\\Area\\AsianTemple\\DayToCloudy.spr')
        self.assertIn('push 0x10007764', cloudy)
        self.assertEqual(self.text(0x10007794), 'DayToCloudy')
        monkey = self.asm(0x1270)
        self.assertEqual(self.text(0x10007688), '\\Art\\Sprites\\MiniGames\\SleepinMonkey.spr')
        self.assertIn('push 0x10007688', monkey)
        self.assertEqual(self.text(0x10007678), 'SleepIdleAnim')
        self.assertEqual(self.text(0x100076b4), 'SleepingMonkey')
        update = self.asm(0x1560)
        for line in ['push 5', 'call dword ptr [edx + 0x2b8]', 'mov al, byte ptr [esi + 0x830]']:
            self.assertIn(line, update)
        # The second Init (+2e0 100013e0, a null library) is referenced only by the table.
        self.assertEqual(self.env.get_memory_mapped_image().count(struct.pack('<I', 0x100013e0)), 1)

    def test_host_keys_kill_host_head_and_unused_toy_names(self):
        self.assertEqual([self.text(v) for v in (0x10007874, 0x10007858)], ['AsianTemple DogHostInfo Key', 'AsianTemple CatHostInfo Key'])
        kill = self.asm(0x2af0)
        for line in ['push 0x29a', 'call dword ptr [eax + 0x3a0]', 'call dword ptr [edx + 0x6c]', 'mov byte ptr [esi + 0xc84], 0', 'push 0x85d']:
            self.assertIn(line, kill)
        self.assertEqual(self.word(0x4fa0 + 8), 0x10002d90)
        self.assertEqual(self.asm(0x2d90, 0xb), ['sub ecx, 0x1ac', 'jmp 0x10001ef0'])
        destructor = self.asm(0x1f30)
        for line in ['mov ecx, dword ptr [esi + 0x1a0]', 'mov ecx, dword ptr [esi + 0x1a4]', 'mov ecx, dword ptr [esi + 0x1a8]', 'lea eax, [esi + 0x184]']:
            self.assertIn(line, destructor)
        # Five toy paths at 10007144 (Snake Basket, DoubloonB, Blue Tasselled, Red Round Pillow, Ruby)
        # are referenced by nothing: InitTempAlpo makes no themed toy.
        names = [self.text(self.word(0x7144 + 4 * i)) for i in range(5)]
        self.assertEqual(names[0], '\\Resource\\Toyz\\Snake Basket.toy')
        self.assertEqual(names[4], '\\Resource\\Toyz\\Ruby.toy')
        self.assertEqual(self.env.get_memory_mapped_image().find(struct.pack('<I', 0x10007144)), -1)


if __name__ == '__main__':
    unittest.main()
