"""Byte evidence for the EXE Sprite_Cabn class as Kitchen.env builds its cabinets."""
import hashlib, os, struct, unittest
import capstone, pefile

GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = [  # address, size, SHA-256
    (0x4df240, 331, '975bc04fb56d6c0bcc5c3de1c58658ad86ac44ab7654252906bc9c7b824ed0c3'),  # Sprite_Cabn ctor
    (0x4df390, 13, '145a6e3410d5b0b4cc2b715ba2bacd20f1b09b1397f0f627ce6b5986d5beab0d'),  # SetDoDropSound
    (0x4df3a0, 41, '7bfc190c7049c911fa6d861070c2261050504b0a2f7aff74fb5b469064e10f62'),  # deleting dtor
    (0x4df3d0, 273, 'be223a4a47984f5ec49ab2c9cef011dd07b6513cccf38ecedbe15f8b671645f7'),  # ~Sprite_Cabn
    (0x4df4f0, 885, '51bd63c4962f526b6830cc2fa035953433b03442598f950c12da247a6aa7bb91'),  # InitCabn
    (0x4df870, 485, 'b72695af3e76f3a7b948142ac8a0db22c4ae64166d91ec62d536ca5b777da25a'),  # RunClicks
    (0x4dfa60, 41, '43a716b701cfdb8a08446d92d7eef37a7cb124ff5bc646c0c637858d86904793'),  # RunUpdate
    (0x4dfa90, 354, '18c4dc9960fe9a83b75d8e86c5b49db86e642f3f38dd4d4b446b31c514bc522f'),  # GetDropTest
    (0x4dfc00, 1338, '90a57506915b37a38f19f5013fa8e832b00e74076df5ff71091a3c897275b95c'),  # MoveAlpoInside
    (0x4e0140, 744, 'ab78e7cda90413bb78b33937aeda699ec5a076816935a631c95f261c6a41c201'),  # FixRects
    (0x4e0430, 229, 'e757add3f32c3640bfda0c91d67ae7a14c6b1894fe3110a61f222c5af3d70144'),  # RealFillOnce
    (0x4e0530, 124, '38d2484d696c94e180af6b4c6632202b086087b23e00107444bc776ba5e1b892'),  # PlayFoleySound
    (0x4e05b0, 318, '6869e7ea3cfa54f17485c1e63516e6c9d3d1c11cc1496e5100b96a1cb4ffd374'),  # Draw
    (0x4e06f0, 46, '1853379bcd54f44ec3f0a8f8ec4c610440615e6179c3b2f119bfea023c846549'),  # offset-row copy
    (0x4e0720, 200, 'd9a87921c685ca179a743391987e19ac44a3cb0f55c4d6628596749bfc61978c'),  # offset SetSize
    (0x4e07f0, 36, '2996f81d6e56b01209bc081fee01c5088c235c9f444930af905eb8bb5747b3d6'),  # offset-row clear
    (0x4e3f80, 80, '91a0d3b72fcb3ed28177dc328b8d0182cc26f3b9acee42736e71b2f58ceb03be'),  # Host +28 (shared with the Case)
    (0x4ebd50, 84, '62954831873db75e2c514aa45184e2077c6af852b03a882bdda3a6cc7d16c8b0'),  # ToySprite::DrawAwayFrameTo
    (0x4c09c0, 176, '9538c636332733de71a36ace9bb6c20e74f85c0f89e48f97f98fbc6c5dd4ebd0'),  # Host::InitFillToyz (+24)
]
FILL_TOYS = {'Plate of Leftovers': 0x24b4, 'Cheese': 0x3860, 'Flea Spray Bottle': 0x3870, 'Chicken Treat Box': 0x3870,
             'Fish Treat Box': 0x3870, 'Milk Bottle': 0x24dc, 'Bone': 0x24cc}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class KitchenCabinetEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        cls.env = pefile.PE(os.path.join(GAME, 'Resource', 'Area', 'Kitchen.env'))
        cls.exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def word(self, pe, address):
        return struct.unpack('<I', pe.get_data(address - pe.OPTIONAL_HEADER.ImageBase, 4))[0]

    def resolve(self, pe, table, slot):
        target = self.word(pe, table + slot)
        code = pe.get_data(target - pe.OPTIONAL_HEADER.ImageBase, 6)
        if code[:2] != b'\xff\x25':
            return ('local', target)
        iat = struct.unpack('<I', code[2:])[0]
        for module in pe.DIRECTORY_ENTRY_IMPORT:
            for entry in module.imports:
                if entry.address == iat:
                    return self.exports[entry.ordinal]
        self.fail(hex(iat))

    def text(self, address, size):
        return '\n'.join(f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(address - 0x400000, size), address))

    def test_complete_bodies(self):
        for address, size, digest in BODIES:
            self.assertEqual(hashlib.sha256(self.exe.get_data(address - 0x400000, size)).hexdigest(), digest, hex(address))

    def test_exe_tables_and_virtual_base_offsets(self):
        expected_root = {0: 0x4df3a0, 0x74: 0x4e05b0, 0x188: 0x584210, 0x1a4: 0x4dfa90, 0x1ac: 0x4e0140, 0x2a8: 0x4e0530,
                         0x2d8: 0x4df4f0, 0x2dc: 0x4df390, 0x28: 0x420c10, 0x2c: 0x4a8040, 0x4c: 0x4a7d00, 0x1f4: 0x4a6e00,
                         0x21c: 0x420960, 0x238: 0x420aa0, 0x23c: 0x420ab0, 0x2a4: 0x4a8c90}
        for slot, target in expected_root.items():
            self.assertEqual(self.word(self.exe, 0x5ba224 + slot), target, hex(slot))
        expected_host = [0x4df870, 0x4a7500, 0x4dfa60, 0x4c15d0, 0x4c18d0, 0x4dfc00, 0x4c08e0, 0x4e0430, 0x4c0a80, 0x4c09c0, 0x4e3f80, 0x4a7e00]
        self.assertEqual([self.word(self.exe, 0x5ba1f0 + 4 * i) for i in range(12)], expected_host)
        self.assertEqual(self.exe.get_data(0x584210 - 0x400000, 5), bytes.fromhex('66b8d100c3'))  # GetClassID 0xd1
        self.assertEqual(struct.unpack('<ii', self.exe.get_data(0x5ba50c - 0x400000, 8)), (-0x130, 0x3b98))
        self.assertEqual(struct.unpack('<ii', self.exe.get_data(0x5ba504 - 0x400000, 8)), (-4, 0x894))
        ctor = self.text(0x4df240, 331)
        for needle in ['mov dword ptr [esi + 0x130], 0x5ba50c', 'mov dword ptr [esi + 0x3434], 0x5ba504', 'mov dword ptr [esi], 0x5ba224',
                       'mov dword ptr [esi + 0x3430], 0x5ba1f0', 'mov dword ptr [esi + 0x364c], 0x5ba1e0', 'call 0x4a6700']:
            self.assertIn(needle, ctor)

    def test_kitchen_tables_inherit_every_cabinet_slot_but_the_deleting_destructor(self):
        for slot in range(4, 0x2e0, 4):
            self.assertEqual(self.resolve(self.env, 0x100061c0, slot), self.word(self.exe, 0x5ba224 + slot), hex(slot))
        self.assertEqual(self.resolve(self.env, 0x100061c0, 0), ('local', 0x10003160))
        self.assertEqual(self.resolve(self.env, 0x100061b0, 0), ('local', 0x10003590))
        body = self.env.get_data(0x3160, 0x2a)
        self.assertEqual(hashlib.sha256(body).hexdigest(), 'e97e618db13f8d025d054dadbcfc9aac78ee7983ce573d0ce8f25c57776b6cce')
        self.assertEqual(self.env.get_data(0x3590, 11), bytes.fromhex('81e94c360000e9c5fbffff'))  # sub ecx,0x364c; jmp 10003160

    def test_kitchen_init_temp_alpo_builds_five_cabinets(self):
        self.assertEqual(hashlib.sha256(self.env.get_data(0x2dd0, 0xe0)).hexdigest(), '8de82255b0deaa19e3c7213c00370e26dddfc84451194ad717442fbdb8eb9de9')
        text = '\n'.join(f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.env.get_data(0x2dd0, 0xe0), 0x10002dd0))
        for needle in ['push 0x3cd4', 'mov dword ptr [ebx], 0x100061c0', 'mov dword ptr [ebx + 0x364c], 0x100061b0',
                       'mov dword ptr [ebx + 0x3cc8], 0x100061a0', 'lea eax, [edi + 0x1388]', 'call dword ptr [edx + 0x2d8]',
                       'call dword ptr [edx + 0x2dc]', 'push -1']:
            self.assertIn(needle, text)
        string = lambda a: self.env.get_data(a - 0x10000000, 80).split(b'\0')[0].decode()
        rows = lambda base: [self.word(self.env, base + 4 * i) for i in range(5)]
        self.assertEqual([string(a) for a in rows(0x10008144)], [f'Kitchen_Cabinet {c}' for c in 'ABCDE'])
        self.assertEqual([string(a) for a in rows(0x10008158)], [f'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Cabinet{c}.spr' for c in 'ABCDE'])
        self.assertEqual(rows(0x10005610), [3, 2, 2, 2, 2])
        self.assertEqual(rows(0x10005624), [3, 1, 1, 2, 2])
        self.assertEqual([string(a).rsplit('\\', 1)[1] for a in rows(0x1000816c)], ['Sounds_Area_Kitchen_Fridge.txt'] + ['Sounds_Area_Kitchen_Cabinet.txt'] * 4)

    def test_key_instructions(self):
        init = self.text(0x4df4f0, 885)
        for needle in ['push 0x64a6ac', 'push 0x63e230', 'mov ecx, 6', 'sub edx, 3', 'mov dword ptr [edx + edi*8 - 4], 0xfffffffb',
                       'push 0x5ba1b8', 'call 0x477e40', 'call 0x4c0790', 'mov byte ptr [esi + 0x353a], 1', 'call 0x4cdca0', 'call 0x48ba90']:
            self.assertIn(needle, init)
        self.assertEqual(self.exe.get_data(0x5ba1b8 - 0x400000, 17), b"%s %d's Openness\0")
        clicks = self.text(0x4df870, 485)
        for needle in ['cmp dword ptr [esi + 0x10c], 2', 'push 0x12', 'push 0x11', 'mov dword ptr [eax + 0x514], 0xa', 'call dword ptr [edx + 0x2a8]', 'push 0x85d']:
            self.assertIn(needle, clicks)
        move = self.text(0x4dfc00, 1338)
        for needle in ['mov dword ptr [esp + 0x20], 0x40df4000', 'fsqrt', 'call 0x4c0c90', 'call 0x4cdf00', 'add eax, 7', 'call dword ptr [ebx + 0x2cc]', 'push 0x1e']:
            self.assertIn(needle, move)
        fix = self.text(0x4e0140, 744)
        for needle in ['push 0x64a6f0', 'push 0x64a6e8', 'push 0x63e230', 'mov dword ptr [esp + 0x2c], 0x5b696c', 'call dword ptr [ebx + 0x2cc]']:
            self.assertIn(needle, fix)
        for address, name in [(0x64a6ac, b'DoorA'), (0x63e230, b'ToyzA'), (0x64a6f0, b'OpenA'), (0x64a6e8, b'ShutA')]:
            self.assertEqual(self.exe.get_data(address - 0x400000, len(name) + 1), name + b'\0')
        targets = struct.unpack('<5I', self.exe.get_data(0x4e0518 - 0x400000, 20))
        self.assertEqual(targets, (0x4e044a, 0x4e0490, 0x4e04fc, 0x4e04aa, 0x4e04c5))  # cabinet C (index 2) gets nothing
        names = [self.exe.get_data(a - 0x400000, 24).split(b'\0')[0] for a in (0x64a74c, 0x64a740, 0x64a738, 0x64a724, 0x64a71c, 0x64a70c, 0x64a6f8)]
        self.assertEqual(names, [b'Plate of Leftovers', b'Milk Bottle', b'Cheese', b'Flea Spray Bottle', b'Bone', b'Fish Treat Box', b'Chicken Treat Box'])
        draw = self.text(0x4e05b0, 318)
        for needle in ['cmp eax, 2', 'call 0x4ac7e0', 'call dword ptr [edx + 0x2d4]']:
            self.assertIn(needle, draw)
        self.assertIn('push 0xfd', self.text(0x4ebd50, 84))
        self.assertIn('call 0x435540', self.text(0x4ebd50, 84))

    def test_fill_toys_import_the_toy_bodies_the_cabinet_reaches(self):
        defaults = {0x20: 0x4cfdb0, 0x28: 0x420c10, 0x34: 0x48d490, 0x68: 0x420c90, 0x144: 0x4205b0, 0x18c: 0x4206c0,
                    0x1cc: 0x4098f0, 0x210: 0x4a8620, 0x2cc: 0x4ebbe0, 0x2d4: 0x4ebd50}
        for name, root in FILL_TOYS.items():
            toy = pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', name + '.toy'))
            for slot, target in defaults.items():
                self.assertEqual(self.resolve(toy, 0x10000000 + root, slot), target, (name, hex(slot)))
            self.assertEqual(self.resolve(toy, 0x10000000 + root, 0x1a8), 0x4cfdb0 if 'Treat Box' in name else 0x4b2670, name)


    # MoveAlpoInside ends with the placed toy's +1cc (after +2cc). A Sprite_Bask (Wicker Basket,
    # Nest Bed) has PutStuffInShelf 493560 there, and the cabinet's GetDropTest admits it: its
    # +144 GetCaseable reads +365d, which Sprite_Bask 4931e0 sets, and +210 is GetContainsPet.
    def test_basket_in_a_cabinet_cell_runs_put_stuff_in_shelf(self):
        move = [l for l in self.text(0x4dfc00, 1338).splitlines() if 'call dword ptr' in l]
        at = move.index('call dword ptr [ebx + 0x2cc]')
        self.assertEqual(move[at + 1], 'call dword ptr [eax + 0x1cc]')
        self.assertIn('mov byte ptr [esi + 0x365d], 1', self.text(0x4931e0, 0xc0))
        for name, root in [('Wicker Basket', 0x24ac), ('Nest Bed', 0x24fc)]:
            toy = pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', name + '.toy'))
            got = {slot: self.resolve(toy, 0x10000000 + root, slot) for slot in (0x144, 0x1cc, 0x210)}
            self.assertEqual(got, {0x144: 0x4205b0, 0x1cc: 0x493560, 0x210: 0x4a8620}, name)
        self.assertEqual(self.word(self.exe, 0x5abcd0 + 0x1cc), 0x493560)

if __name__ == '__main__':
    unittest.main()
