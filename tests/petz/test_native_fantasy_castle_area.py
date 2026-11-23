"""Original Fantasy Castle.env Area_FantasyCastle bytes behind web/native-fantasy-castle-*.js.

Pins the module identity and resource closure (with the two knight strips from
Petz 5 Rez.dll), the Area bodies the port implements, the root table's own and
inherited slots (it ends at +134, so the castle never makes a host), the
vbtable and tables the constructor stores, the region, the themed-toy choice,
the book groups, the mini-game rectangle, the four module sprite classes
(Sprite_Armor with KnightHostArm and KnightHostHead, Sprite_SpellBook), the
deleting head and the code and data referenced by nothing."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_fantasy_castle_inventory import INVENTORY
from server.petz.native_fantasy_castle_resources import native_fantasy_castle_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (byte count, sha256)
    0x11f0: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # KnightHostHead GetClassID: mov ax,0xd1
    0x1200: (0x29, '913e45c92fe27f7c06b0cfd9a62cd4db3d2f193571fc1fbabc6e73b99ab6d2b4'),  # head deleting destructor
    0x1230: (0x34, '031e7cff1507f6b52dbe727ee01352f64247ef2b6d4bb92993e47c8b0e2ca3bb'),
    0x1270: (0x14f, '7dff5fbd0c905db0746e95ae2ca43d16b763df250ea0120224c92c91496a2cb9'),  # KnightHostHead Init (+2d8)
    0x1530: (0x27, '05479b351fafdf3f24e84b685ec5f58eded68ba32800810185ee8ec7ab6f0245'),  # head Draw
    0x1560: (0x1d, 'f69803fd80eab4ebbbc2fdd51bf47539e7a8ee0fe22998f8dfd42c8cf07f4214'),  # head Host RunUpdate
    0x1670: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # KnightHostArm GetClassID
    0x1680: (0x29, '913e45c92fe27f7c06b0cfd9a62cd4db3d2f193571fc1fbabc6e73b99ab6d2b4'),  # arm deleting destructor
    0x16b0: (0x34, '86cc2eca9c335c2cf0ebb0548b4fcc85a1957554075e53a245f333f1b8028ff5'),
    0x16f0: (0x14f, '355c6137110c4dd398a9370442b318ed868d48eb5b7b3b50456e91fe3edf9e14'),  # KnightHostArm Init (+2d8)
    0x1990: (0x27, '05479b351fafdf3f24e84b685ec5f58eded68ba32800810185ee8ec7ab6f0245'),  # arm Draw
    0x19c0: (0x1d, 'f69803fd80eab4ebbbc2fdd51bf47539e7a8ee0fe22998f8dfd42c8cf07f4214'),  # arm Host RunUpdate
    0x19f0: (0xda, '5456dbe082fe603f38346d6554e6aa067c1d9546acab649644b2595998942acc'),  # Sprite_Armor constructor
    0x1ad0: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # armor GetClassID
    0x1ae0: (0x29, 'a09ba6a7d7c8b8f24a4e75938c7e48d51e4202106099a27118d9086ebf97d706'),  # armor deleting destructor
    0x1b10: (0xb7, 'f0dd5e12b114e06519bc59c99346cfb4e9ce6d669d0f666d46b1289950dc5ff7'),  # armor destructor body
    0x1bd0: (0x20c, '6fc69349f633d7ae07ac566a9efec34cf822cf8eaac0e7fd588365c64a05aa8f'),  # armor Init (+2dc)
    0x1de0: (0x3, 'e598d0c3ba86d917b177d7adde0556aa99bc355543c57aee0a3e50b684dd7e99'),  # armor +2e0: ret 4
    0x1df0: (0x6, 'ebb2f31cfbfc817b67f87b6b60da9d491a6e60dc25249ebc46ceda88d6626980'),  # armor Host +8: jmp AlpoSprite::RunUpdate
    0x1e10: (0x3, '3ad36c6eeda528589a7a06f48684d3318576059d93d51f445ab60d280620edc7'),  # armor Draw: ret 0x10
    0x1e20: (0x23, 'ade777ff7b2e643a6a0103a8f1dc16897ea6990020de6e7363fe32b04fdd713a'),  # armor SetVisible (+2d8)
    0x1f20: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # SpellBook GetClassID
    0x1f30: (0x29, '6ae5e183334be59bee40d0e1fdafc4ec7afdb33cf28338e5b4dd8d298b274829'),  # book deleting destructor
    0x1f60: (0x34, 'faa012a47c89a3eec28dc5673f238e115b5eab2dcb1ec8152b49ae3783aa180d'),
    0x1fa0: (0x1d, 'f69803fd80eab4ebbbc2fdd51bf47539e7a8ee0fe22998f8dfd42c8cf07f4214'),  # book Host RunUpdate
    0x1fd0: (0x152, '5d4e7bc3ff0673afe79ea005b3ec0de8da3e612492a7ec9c0a550cb30d506c2d'),  # SpellBook Init (+2d8)
    0x21a0: (0x11a, '77aca5710c428f1f3f35c8ec93f1db3c5a136b693a833fe5c1e1f86f001a182e'),  # constructor
    0x22c0: (0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +cc: mov al,1; ret
    0x22d0: (0x35, '8ca03fd9c05218ba21557dbbb13a063919b555cb9335ffd1b238a855b39fcf5a'),  # Area deleting body
    0x2310: (0xed, '5ced2a64ed225b4c34246761878f7336b0a06de8ec82f326d73684dc4719e7cb'),  # Area destructor
    0x2400: (0x2e9, 'ff367d14ad0e6a29d5eec9dff604b6fa1fd2234326206319853d58d979811112'),  # InitTempAlpo
    0x26f0: (0xa7, 'cdf8ff23113fd8ad501d29c6c12e8d3ed4d6a8729e75ef4baacef279f80f319e'),  # KillTempAlpo
    0x27a0: (0x6, '19a83d80c953e199a710352ead43b4d479ffc224afce221905bc677d037d3699'),  # RealInitArea: jmp 4b0060
    0x27b0: (0x27, '630516186ff71d6ed462ad30265d541fbd66e0a3817df324842c10f9ffab23ea'),  # RealExitArea
    0x27e0: (0xf6, 'a80fc75b5f91be4d4b9331d09bb9ba8c4f6310e30f6852ace1ddc8c2e9d5439d'),  # MakeHostCharacter (unreferenced)
    0x28e0: (0x8c, 'c91f4f4d1b4e26c1f3bc0c62ed3ad93cd6a597a03d5f2168aea0a9d447e2cfca'),  # KillHostCharacter (unreferenced)
    0x2970: (0x8d, 'df17e92db49f474491c5c2ad1d7428627765d75e3cf8c25b54fcf10b896e6648'),  # SetHostCharacterInfo
    0x2a00: (0x3e, 'c67299c7f247a05b2fa9a9cd94b4534f9c42ac9240b1db83d5fd5df59658ab3e'),  # SetAdjRegion
    0x2a40: (0xe, '4fd11239eef87fae6b7710940d41b6aea34e0e0af7aaecba8d04d6b54afeaf29'),  # GetWorldBoundry (unreferenced)
    0x2a50: (0x181, 'f0d72ac6b3d9d56b34fbecc7a8866b7e1f58f88e6960c0d5d2af36c199f4fb34'),  # RealGoToArea
    0x2be0: (0x3, '1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a'),  # RealFillOnce: ret 8
    0x2bf0: (0xd9, '8e1d266e3b4803c8204460fcf3e7e8dc598677611c6ab0ecad53812cb3c2911b'),  # RunClicks
    0x2cd0: (0x1f8, '22395bf7a0a8232a83f8c01ef3f6faa62b7c54fd5def1f6090089153cbc9038b'),  # RunUpdate
    0x2f00: (0xbc, 'abc5ff6b1e09ba7ff065c9568b12594e3e603c640579eb50dca3ffe04d64c8e5'),  # GetSprite (with its jump table)
    0x3160: (0x2d, '3e5342bab672594715d114877448888fe0a91863607407e2c0aa92e0c50a7d3a'),  # InflateRect(-50,-50) helper
    0x31e0: (0xb, '52b79cbb531103ad1ea4b1447875d61e8f66d8b40125f773945f2352db858c2e'),  # deleting head thunk
}
LOCAL = {0x0: 0x2bf0, 0x8: 0x2cd0, 0x1c: 0x2be0, 0x78: 0x2a50, 0x7c: 0x27b0, 0x8c: 0x2400, 0x90: 0x26f0, 0xcc: 0x22c0, 0xf4: 0x2a00, 0xf8: 0x2970}
INHERITED = {0x14: 0x4c1c60, 0x20: 0x4c0a80, 0x30: 0x4b0060, 0x3c: 0x4cfdb0, 0x40: 0x4cfdb0, 0x54: 0x4932b0, 0x70: 0x4ad4b0, 0x74: 0x4ad4c0,
             0x84: 0x4af810, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0xe8: 0x4b2670, 0xf0: 0x4aeab0, 0x11c: 0x4207a0, 0x120: 0x4adb70, 0x130: 0x4b0dc0,
             0x134: 0x4b0e20}
# kind: (root, host, member, head, vbtable, host vbtable, own root slots, own host slots)
SPRITES = {'armor': (0x4cc0, 0x4c8c, 0x4c7c, 0x4c6c, (0x4fac, -0x130, 0x3b40), (0x4fa4, -4, 0x83c),
                     {0x0: 0x1ae0, 0x74: 0x1e10, 0x188: 0x1ad0, 0x2d8: 0x1e20, 0x2dc: 0x1bd0, 0x2e0: 0x1de0}, {0x8: 0x1df0}),
           'arm': (0x4978, 0x4944, 0x4934, 0x4924, (0x4c60, -0x130, 0x3b38), (0x4c58, -4, 0x834),
                   {0x0: 0x1680, 0x74: 0x1990, 0x188: 0x1670, 0x2d8: 0x16f0, 0x2dc: 0x1840}, {0x8: 0x19c0}),
           'knight': (0x4600, 0x45cc, 0x45bc, 0x45ac, (0x48e8, -0x130, 0x3b38), (0x48e0, -4, 0x834),
                      {0x0: 0x1200, 0x74: 0x1530, 0x188: 0x11f0, 0x2d8: 0x1270, 0x2dc: 0x13e0}, {0x8: 0x1560}),
           'book': (0x500c, 0x4fd8, 0x4fc8, 0x4fb8, (0x52f0, -0x130, 0x3b30), (0x52e8, -4, 0x82c),
                    {0x0: 0x1f30, 0x188: 0x1f20, 0x2d8: 0x1fd0}, {0x8: 0x1fa0})}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class FantasyCastleAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/Fantasy Castle.env').data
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

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_fantasy_castle_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(names), len(self.assets.pe(self.assets.resource_root / 'Area/Fantasy Castle.env').resources))
        for row in [('SPR', 'MAGICBOOK'), ('BMP', 'FANTASYCASTLE'), ('BMP', 'FANTASYCASTLEN'), ('TXT', 'SOUNDS_AREA_FANTASYCASTLE')]:
            self.assertIn(row, names)
        # The knight's strips (\Art\Sprites\MiniGames\Knight_Arm.spr and Knight_Head.spr) live in Petz 5 Rez.dll.
        self.assertEqual([(m['container'], [r['name'] for r in m['resources']]) for m in packet['modules'][1:]],
                         [('Petz 5 Rez.dll', ['KNIGHT_ARM', 'KNIGHT_HEAD'])])

    def test_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))

    def test_root_table_overrides_inherited_slots_and_end(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x5328, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x5328, slot), target, hex(slot))
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x5488, 8)), (-4, 0xc98))
        # +138 is the next table's locator, not code: the castle has no MakeHostCharacter slot.
        text = self.env.sections[0]
        self.assertFalse(BASE + text.VirtualAddress <= self.word(0x5328 + 0x138) < BASE + text.VirtualAddress + text.Misc_VirtualSize)
        self.assertEqual(self.word(0x52fc + 8), BASE + 0x31e0)
        self.assertEqual(self.asm(0x31e0), ['sub ecx, 0x1b4', 'jmp 0x100022d0'])

    def test_constructor_and_get_sprite(self):
        text = self.asm(0x21a0)
        for line in ['mov dword ptr [esi + 4], 0x10005488', 'lea eax, [esi + 0xc9c]', 'lea eax, [esi + 0xc70]', 'mov dword ptr [eax], 0x10005478',
                     'lea ecx, [esi + 0xc8c]', 'mov dword ptr [ecx], 0x10005464', 'mov dword ptr [esi], 0x10005328', 'mov dword ptr [esi + 0xae8], 0x1000531c',
                     'mov dword ptr [esi + 0xc18], 0x1000530c', 'mov dword ptr [edx + esi + 4], 0x100052fc', 'mov byte ptr [esi + 0x694], bl',
                     'mov byte ptr [esi + 0xc80], bl', 'mov dword ptr [esi + 0xc6c], ebx', 'mov byte ptr [esi + 0x9d8], 1',
                     'mov dword ptr [esi + 0xae0], 7', 'mov dword ptr [esi + 0x21c], ebx']:
            self.assertIn(line, text)
        get_sprite = self.asm(0x2f00, 0xa8)
        self.assertIn('push 0xca8', get_sprite)
        self.assertEqual(get_sprite.count('mov dword ptr [esi], 0x10005494'), 2)
        self.assertEqual([hex(self.word(0x2fa8 + 4 * i)) for i in range(5)], ['0x10002f1e', '0x10002f4c', '0x10002f4c', '0x10002f4c', '0x10002f6d'])

    def test_region_exit_and_destructor(self):
        regions = self.asm(0x2a00)
        self.assertIn('add ecx, 0xd0', regions)
        for value in ['0x4b', '0x226', '0x3b6', '0x28a']:
            self.assertTrue(any(line.endswith(', ' + value) for line in regions), value)
        self.assertIn('call dword ptr [eax]', self.asm(0x27b0))
        self.assertIn('mov dword ptr [esi + 0xc6c], 0', self.asm(0x27b0))
        destructor = self.asm(0x2310)
        # 10002310: the spell book (+c6c is +184 from +ae8) is deleted first, then the toy link (+1a4) and the host link (+188).
        self.assertLess(destructor.index('mov ecx, dword ptr [esi + 0x184]'), destructor.index('lea eax, [esi + 0x1a4]'))
        self.assertLess(destructor.index('lea eax, [esi + 0x1a4]'), destructor.index('lea eax, [esi + 0x188]'))

    def test_themed_toy_choice(self):
        temp = self.asm(0x2400)
        self.assertEqual(self.text(0x10007860), 'Unicorn')
        self.assertEqual(self.text(self.word(0x7154)), '\\Resource\\Toyz\\Cat Night Light.toy')
        for line in ['mov ecx, dword ptr [eax + 0x278]', 'cmp dword ptr [eax + 0x278], 1', 'cmp dword ptr [eax + 0x278], 2', 'and eax, 0x80000001',
                     'cmp eax, 1', 'mov eax, dword ptr [0x10007154]', 'push 2', 'call dword ptr [edx + 0x2d8]', 'call dword ptr [edi + 0x38]',
                     'lea ecx, [edx - 0xfa]', 'push -0x32']:
            self.assertIn(line, temp)
        self.assertEqual(temp.count('push 0x10007860'), 2)
        self.assertEqual(self.asm(0x2be0), ['ret 8'])
        kill = self.asm(0x26f0)
        for line in ['mov eax, dword ptr [esi + 0xc98]', 'call dword ptr [eax + 0x6c]', 'mov dword ptr [eax + 0xc], 0']:
            self.assertIn(line, kill)

    def test_go_to_run_clicks_and_book(self):
        go = self.asm(0x2a50)
        for line in ['call dword ptr [0x100044dc]', 'push 0x3c7c', 'mov dword ptr [edi + 0x21c], eax', 'call dword ptr [esi + 0x2dc]', 'push 0x3c6c',
                     'mov dword ptr [esi + 0x130], 0x100052f0', 'mov dword ptr [esi], 0x1000500c', 'mov dword ptr [edi + 0xc6c], esi', 'call dword ptr [esi + 0x2d8]']:
            self.assertIn(line, go)
        self.assertEqual(self.imports[0x100044dc], 0x4aefd0)
        clicks = self.asm(0x2bf0)
        for value in ['0x2fd', '0x32', '0x339', '0x12c']:
            self.assertTrue(any(line.endswith(', ' + value) for line in clicks), value)
        for line in ['call dword ptr [edx + 0x120]', 'mov ecx, dword ptr [0x1000714c]']:
            self.assertIn(line, clicks)
        self.assertEqual([self.text(self.word(0x7144 + 4 * i)) for i in range(4)], ['magicBookclose', 'magicBookdance', 'magicBookopen', 'magicBookclosestill'])
        update = self.asm(0x2cd0)
        for line in ['mov byte ptr [eax + 1], 0', 'mov esi, dword ptr [0x10007150]', 'mov esi, dword ptr [0x10007144]', 'cmp ecx, eax']:
            self.assertIn(line, update)
        self.assertNotIn('call dword ptr [edx + 0x138]', update)

    def test_sprite_tables(self):
        for kind, (root, host, member, head, vb, host_vb, own, own_host) in SPRITES.items():
            for slot, rva in own.items():
                self.assertEqual(self.word(root + slot), BASE + rva, (kind, hex(slot)))
            for slot, rva in own_host.items():
                self.assertEqual(self.word(host + slot), BASE + rva, (kind, hex(slot)))
            self.assertEqual((vb[1], vb[2]), struct.unpack('<2i', self.env.get_data(vb[0], 8)), kind)
            self.assertEqual((host_vb[1], host_vb[2]), struct.unpack('<2i', self.env.get_data(host_vb[0], 8)), kind)
        self.assertEqual(self.resolve(0x500c, 0x74), 0x4ac7e0)  # the book draws through AlpoSprite::Draw
        self.assertEqual(self.resolve(0x4c8c, 0x8), 0x4a7670)  # the armor's Host RunUpdate is AlpoSprite::RunUpdate
        for rva in (0x1990, 0x1530):
            self.assertEqual(self.asm(rva)[0], 'mov al, byte ptr [ecx + 0x3c60]')
        self.assertEqual(self.asm(0x1e10), ['ret 0x10'])
        armor = self.asm(0x19f0)
        self.assertIn('call dword ptr [0x100043b0]', armor)
        self.assertEqual(self.imports[0x100043b0], 0x4204e0)
        init = self.asm(0x1bd0)
        for line in ['mov dword ptr [esi], 0x10004978', 'mov dword ptr [edi + 0x3c68], esi', 'mov dword ptr [esi], 0x10004600',
                     'mov dword ptr [edi + 0x3c6c], esi', 'mov byte ptr [esi + 0x3c60], 1']:
            self.assertIn(line, init)
        visible = self.asm(0x1e20)
        self.assertEqual(sum('+ 0x3c60], al' in line for line in visible), 3)

    def test_sprite_initialization_strings(self):
        for rva, name, path, layer, group in [(0x16f0, 'KnightHostArm', '\\Art\\Sprites\\MiniGames\\Knight_Arm.spr', '0xffff63c0', 'reststill'),
                                              (0x1270, 'KnightHostHead', '\\Art\\Sprites\\MiniGames\\Knight_Head.spr', '0xffff63c0', 'AsleepHoldstill'),
                                              (0x1fd0, 'SpellBook', '\\Art\\Sprites\\Area\\FantasyCastle\\MagicBook.spr', '0xffff3cb0', None)]:
            code = self.asm(rva)
            strings = [self.text(int(line.split()[-1], 16)) for line in code if line.startswith('push 0x1000')]
            self.assertIn(name, strings)
            self.assertIn(path, strings)
            if group:
                self.assertIn(group, strings)
            self.assertIn(f'mov dword ptr [esi + 0x3b6c], {layer}', code)
            self.assertIn('mov byte ptr [esi + 0x3b78], 1', code)
        self.assertIn('mov eax, dword ptr [0x10007150]', self.asm(0x1fd0))

    def test_unreferenced_code_and_data(self):
        code = b''.join(self.env.get_data(s.VirtualAddress, s.Misc_VirtualSize) for s in self.env.sections[:3])
        md = self.md
        text = self.env.sections[0]
        targets = set()
        for i in md.disasm(self.env.get_data(text.VirtualAddress, text.Misc_VirtualSize), BASE + text.VirtualAddress):
            if i.mnemonic in ('call', 'jmp') and i.op_str.startswith('0x'):
                targets.add(int(i.op_str, 16))
        # MakeHostCharacter, KillHostCharacter, GetWorldBoundry, the book's play-group-n helper
        # (10002130) and its own constructor (10001e50) are neither called nor in a table; the
        # Unicorn.toy path entry (10007158) and "magicBookdance" (10007148) are read by nothing.
        for va in (0x100027e0, 0x100028e0, 0x10002a40, 0x10002130, 0x10001e50, 0x10007158, 0x10007148):
            self.assertNotIn(va, targets, hex(va))
            self.assertNotIn(struct.pack('<I', va), code, hex(va))
        self.assertIn(0x100019f0, targets)  # the armor constructor is called by RealGoToArea


if __name__ == '__main__':
    unittest.main()
