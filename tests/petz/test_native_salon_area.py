"""Original Salon.env bytes behind web/native-salon-*.js and the EXE clothes closet behind
web/petz/native-clothes-closet.js.

Pins the module identity and resource closure, every ported Area and sprite body, the root
table's own and inherited slots (it ends at +134: no host, no mini-game), the constructor's
tables and field writes, the tub ledge and the region, the closet subclass (equal to the EXE
Sprite_CClo tables but for the deleting destructors), the shower groups and input box, the
resources no code names, and the EXE Sprite_CClo bodies with their tables and strings."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_salon_inventory import INVENTORY
from server.petz.native_salon_resources import native_salon_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (byte count, sha256)
    0x51e0: (0xbc, 'f42d51a58fb5e4334207b29ddb94660c971972d629e3e7f2680adda0b5ad94c3'),
    0x42c0: (0x118, '6825443f5406634ef462da36b10bd7d4c3754d58b3a2bbc9f55de04a5bb81258'),
    0x43e0: (0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),
    0x43f0: (0x35, 'a7d7c88443d1f9eac35ed9ca63a9fb3a50658b771ecf1a302d5c057fff951965'),
    0x4430: (0x148, '455430959c4af2067faaaac33346a8f161e9c2f4f53eaef729fe01709d7a235e'),
    0x4580: (0x16e, '7129fdaced2cfe5c0b3c2fe8b4eb1e026b9cbdf9df33860c491d622875de89c5'),
    0x46f0: (0x20, 'f713203a27ef44980d017096fa4fbc96cd4bacbf2419ecaef76d6b4ae32040de'),
    0x4710: (0x2c, '8a06a92d0fc0c4fd17bd8280b563b1a75e7744051f755eeb783d78435b178449'),
    0x4740: (0x42f, '90cce58b21a50ee7ec324349e028d98b873798c578bcfbfa2f83a57f28e8c990'),
    0x4b70: (0xcf, '113bd98a4a8c22499677986bcdf29b3554a748ce920a4b6f450a528e7ea18aff'),
    0x4c40: (0x3e, '9c3d0c0c71b31d991e865dea06024f4afb850f16a705bbf4e5fd09c1d74e273b'),
    0x4c80: (0x1b, '0a67063daa71f181a79a882d450c62bb3f0932313b1ea3c3e3dd668f33c73af2'),
    0x4ca0: (0x93, 'd610078c5faf4a74ef7ed5eda93ff660a71cc26bfd11be1632c68b08f179f4cf'),
    0x4d40: (0xeb, 'd2d0b7054771d032cb5c989388bb10e476a6bb2297b4eb058529efe0fcc70a35'),
    0x4e30: (0x2a8, 'cbea544ef6a9d15e04931601add73ccbb8844b9ea85d2e645c7c935c624b772e'),
    0x50e0: (0xc4, '34b301d9fedcc87214bd77589fc362b01d3d3917d92a1c790fbd7e7684fd999f'),
    0x53d0: (0x2d, '3e5342bab672594715d114877448888fe0a91863607407e2c0aa92e0c50a7d3a'),
    0x5860: (0xb, '7ad19a54f5837c915182f2e2d8fe61c57d4d63735af5f0c9bcef19cad191f19c'),
    0x5800: (0xb, '4aa14c0100bf94916909bc13e9729077bae58080a4bca2e667a75cb2e1d2b952'),
    0x5810: (0xb, 'b1211bb5a55214384056114879d137b5e77ff55c70e8cd2b415e7bdeb4c522ba'),
    0x1110: (0xe0, '30547c9f3cff6e4f672026f336b1ad7b0206da9857f897a7ddefcad98918f64e'),
    0x1200: (0x2b, 'af0b64be75562cb6db1579b671265ec2b84a45ace9bd2cbbdc23f292cf5569da'),
    0x1230: (0x34, 'fa26195eb7a011228cb0d4bd8db8dfe7832b7f2dac061da274a0514519e2979f'),
    0x1270: (0x27, '61c451def7059463fe786a0dca8b067830b97872120d697023f9f5d0e696388a'),
    0x12a0: (0x1cb, 'da05085b3acdd9e4b5a5b0826b79151a92123548251d7c85f3cc7e04b7996d98'),
    0x14a0: (0xc6, 'cf68bb02e25f6cb2c102e4c9616276c01d632afe23bfc6574fc9f340cfb52e4f'),
    0x15d0: (0xda, '181228a74d1b62259baf55a4216e3f420a9374082a777c60a0be5c379fc401de'),
    0x16c0: (0x7, 'b803a63196143941133bc5e7b6e88b31b18d58e065b1283881b4884c5981cb59'),
    0x16d0: (0x2b, '065214299e257c05b18289dfb0f942c27d1a53fe555f6b70c050f0cb3df0f2fa'),
    0x1700: (0xc2, '3215d097b513f20a93ad4b657ebbae406c982eb78f07d5da815fc2cf3789932d'),
    0x17d0: (0x1a8, '8abd5014d186984d925c46c29472256ce99873568b83221ce8ca3c2b7d0aac00'),
    0x1980: (0x13a, '0a78cc3aa5eb41461e66945f805ea44ccccbfca8a853d49b2ac4bb7a89cf8dd1'),
    0x1ac0: (0xac, '1766b34e15fd2057bde5bf0d1f257b1cd524c7db90adb47d672209644b1c9a69'),
    0x1b70: (0x1d, '7ad37b55192f5862b234771a9afb80c49a45ffc949f5330089ffaa07bb6c8109'),
    0x1cf0: (0x109, '9c31b699fc28b041f45929433305d4952beffba997d2f2e71229c9492b94cb2e'),
    0x1e50: (0x3e, '7abd6ecfbe975ab1cdc65f0ab2b3ceb9b63282ac136badd648610a931fd4ff41'),
    0x1eb0: (0x147, '3c6f1698c9624285798604cd71df1f68e5bccbccd70f0384147f70be07ad31fa'),
    0x2010: (0x2b, '065214299e257c05b18289dfb0f942c27d1a53fe555f6b70c050f0cb3df0f2fa'),
    0x2040: (0xfd, 'f612e4a6b0c9a4ba7525bfd2841e91040d5edd1bcb66e9a31ddf5f0e7a9d37af'),
    0x2140: (0xfe, '44eb8f69518aa9cd1effb5c78153882ef8497f8afd640fd60ce7f5b5e8d0f280'),
    0x2240: (0x1fb, 'd8426ca6d04d93907788c4a7a7aac56dc79469088bea50449f71165dad6a5ca4'),
    0x2470: (0x30, '5785e52d85b9da523510e633f8d20e1a2df2eea9970bbf352e7afa8ecd9950cd'),
    0x2680: (0xfe, '39deb6a11e980ebb92969bb5ef2d02280f6a0e8f813ff31a04830b0022355b6b'),
    0x2780: (0x1d, 'c56c00ebbf1f902ff91b151b824ae3e19ca08c772fdc8ac55f7a200a08e094f7'),
    0x27d0: (0x3c, '7f0e86f0a19d9ffd0475c0254103ce3d0f9d8dfe1a3cfa59f43b9a2e63c91fab'),
    0x2810: (0xa4, '29a1966e9109d591cde95eb9511262eeb309238183b67b04146ca1a8b908d948'),
    0x2a30: (0xfe, '930356e86faa1308192d9c795e7b9a599b9996bc7e3a5d5d9765256d554d1f2c'),
    0x2bc0: (0x94, '5d31556a7ad421637ee74095c06746737871d858cae50dbd620bd015f7873693'),
    0x2dd0: (0xfe, '7580860c81367d93e7c7c270809bf293f824836f0c7c75b1918cb5813b8a0da6'),
    0x2f20: (0x44, '71b5138008c261f0d1f32698b58197d99b95948857d05269c63525206fe232cf'),
    0x2f70: (0xac, 'bd3a373abd3ea4d9cd81742a0e13030fd4810b5fc1be513492ad13c78feed150'),
    0x3190: (0x10b, '48ebbc0054d13e5597af73cf5600f984751fae65ed7c3693ad0b5a37424495fb'),
    0x3300: (0x74, '41f6abeb0259de2674e7d6076f448e33a17dfe86f61c34b175ce2ad3fa570838'),
    0x3380: (0xd0, 'b933e4e451e422eed3beb92313aedce03c1d18a8865789481eab9f1e6a4fabce'),
    0x3470: (0x8c, '54ea27f303e6617c725630982967a73066218f2beb7f661dbccbd4b6dc13e072'),
    0x3500: (0x3d2, '03b4173b17a015419862c8b90ae3a0989ad2a6cf878ead39789b5d078d869c14'),
    0x39e0: (0x8d8, 'ac63e797791d0b247737ec707a6514b2a4f392073f190e0e6ada6e9920db62ba'),
}
EXE_BODIES = {  # va: (byte count, sha256)
    0x4e54a0: (0x2b8, '48136cd3b1430421c558803196b8fac82035339bf06cd8db1fee4411907cdd9a'),  # Sprite_CClo::Sprite_CClo
    0x4e54a0: (0x2b8, '48136cd3b1430421c558803196b8fac82035339bf06cd8db1fee4411907cdd9a'),  # Sprite_CClo::Sprite_CClo
    0x4e5760: (0x5, '32de96ff963faa11baea55a8fe78c57908cc97c9b6caac6eed520cc932695325'),  # Sprite_CClo::GetClassID
    0x4e5770: (0x29, '5514c1fcdda470647e4c0a7509e1d835093bf34b582f92ee6034adebaa9edfee'),  # FUN_004e5770
    0x4e57a0: (0x182, '1deecd7692542dabaf3943f3cd859fee44148435c37955be9d0b6599dd5b3222'),  # Sprite_CClo::~Sprite_CClo
    0x4e5930: (0x1ae, '2d2047ab1986cf7dce33b3d0aa36c31ba9d19ae8ef3f86d93b51e9ea1d4693bb'),  # Sprite_CClo::InitCClo
    0x4e5ae0: (0x10c, '3ae945f2ecc21da4b65d35259852f448c6f96a4fc0c93e234d42d5b8f03972fd'),  # Sprite_CClo::RunAlways
    0x4e5bf0: (0x5c5, '8a5a04cfb1166cc8a11563e8570e626091a0b150fa8812288ba4443768f292b5'),  # Sprite_CClo::RunClicks
    0x4e61c0: (0x1e, '30c4b772d8a49448348a68af6b477af5ced25668ce5e4301d62b11c0bdf8c244'),  # Sprite_CClo::RunUpdate
    0x4e61e0: (0x240, 'd6570a1b825671412b9abfe8193efe70a457916e404faf82fc9e2a36bfa7f04d'),  # Sprite_CClo::FixRects
    0x4e6420: (0xee, '5f384e26896482fb36860ac2684d26810b31ae2a30dbca41cd0147d89c83e971'),  # Sprite_CClo::GetDropTest
    0x4e6510: (0x158, 'fce7387b01d73cd567794299497004ca3f8669f00745394d6ede38c8c79215a6'),  # Sprite_CClo::MoveAlpoInside
    0x4e6670: (0x543, 'ec541ce7bb4a61491374dc45634572116dffeb35b603689f0722e09be09dc4b5'),  # Sprite_CClo::LoadClotData
    0x4e6c20: (0x10b, '494edc26f5b076bae71cc3c60a189a2728afe76709419e71ca37da2c6a535772'),  # Sprite_CClo::NukeClot
    0x4e6df0: (0xc, '3a503d2f4a4b6bfeb167b9bdf60420c632558f46d229c9ef7babe2a2769ba105'),  # ClotMatch::Test
    0x4e6e00: (0x23e, '91f97d9754c8f238135497b1876624dab842271712ff5a5597a3130873c80d7f'),  # Sprite_CClo::Draw
}
LOCAL = {0x8: 0x4e30, 0x1c: 0x4d40, 0x30: 0x4580, 0x78: 0x4ca0, 0x7c: 0x50e0, 0x8c: 0x4740, 0x90: 0x4b70, 0xcc: 0x43e0, 0xf4: 0x4c40}
INHERITED = {0x0: 0x4c0b50, 0x4: 0x4c0bc0, 0x14: 0x4c1c60, 0x20: 0x4c0a80, 0x3c: 0x4cfdb0, 0x40: 0x4cfdb0, 0x54: 0x4932b0, 0x70: 0x4ad4b0,
             0x74: 0x4ad4c0, 0x84: 0x4af810, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0xe8: 0x4b2670, 0xf0: 0x4aeab0, 0xf8: 0x4ad580,
             0x120: 0x4adb70, 0x130: 0x4b0dc0, 0x134: 0x4b0e20}
# kind: (root, Host, +2d8 Init, Host +8)
SPRITES = {'weather': (0x7670, 0x763c, 0x12a0, 0x14a0), 'door': (0x79e4, 0x79b0, 0x17d0, 0x1ac0), 'cloudy': (0x7d28, 0x7cf4, 0x1cf0, 0x1e50),
           'tub': (0x806c, 0x8038, 0x2140, 0x2240), 'handle': (0x83c4, 0x8390, 0x2680, 0x2780), 'bubbles': (0x8708, 0x86d4, 0x2a30, 0x2b30),
           'suds': (0x8a4c, 0x8a18, 0x2dd0, 0x2ed0), 'head': (0x8d90, 0x8d5c, 0x3190, 0x32a0)}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class SalonAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/Salon.env').data
        cls.env = pefile.PE(data=cls.raw)
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.env.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def word(self, rva):
        return struct.unpack('<I', self.env.get_data(rva, 4))[0]

    def exe_word(self, va):
        return struct.unpack('<I', self.exe.get_data(va - 0x400000, 4))[0]

    def resolve(self, table, slot):
        target = self.word(table + slot)
        code = self.env.get_data(target - BASE, 6)
        return self.imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target - BASE

    def asm(self, rva, length=None):
        length = length or BODIES[rva][0]
        return '\n'.join(f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.env.get_data(rva, length), BASE + rva))

    def text(self, va):
        return self.env.get_data(va - BASE, 64).split(b'\0')[0].decode('latin-1')

    def exe_text(self, va):
        return self.exe.get_data(va - 0x400000, 64).split(b'\0')[0].decode('latin-1')

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_salon_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(packet['modules']), 1)
        self.assertEqual(len(names), len(self.assets.pe(self.assets.resource_root / 'Area/Salon.env').resources))
        for row in [('SPR', 'CLOSETBUTTONS'), ('SPR', 'SHOWERHEAD'), ('SPR', 'SUDS'), ('SPR', 'BUBBLES'), ('SPR', 'BATHTUBFRONT'),
                    ('SPR', 'SALONSHOWERHANDLE'), ('SPR', 'SALONLEFTWINDOW'), ('SPR', 'SALONRIGHTWINDOW'), ('SPR', 'SALONSNOW'),
                    ('SPR', 'SALONRAIN'), ('SPR', 'DAYTOCLOUDY'), ('TXT', 'SOUNDS_AREA_SALON_DOORS'), ('TXT', 'SOUNDS_AREA_SALON_SHOWER')]:
            self.assertIn(row, names)

    def test_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))
        for va, (length, digest) in EXE_BODIES.items():
            self.assertEqual(hashlib.sha256(self.exe.get_data(va - 0x400000, length)).hexdigest(), digest, hex(va))

    def test_root_table(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x90b4, slot), rva, hex(slot))
        for slot, va in INHERITED.items():
            self.assertEqual(self.resolve(0x90b4, slot), va, hex(slot))
        # +138 is the next table's vbtable word: the root table ends at +134.
        self.assertEqual(self.word(0x90b4 + 0x138), 0xfffffffc)
        self.assertEqual((self.word(0x91ec), self.word(0x91f0)), (0xfffffffc, 0xc90))

    def test_constructor_and_get_sprite(self):
        code = self.asm(0x42c0)
        for value in ['0x100090b4', '0x100090a8', '0x10009098', '0x10009088', '0x100091ec']:
            self.assertIn(value, code)
        for field in ['0x694', '0x6a9', '0x9bc', '0x9bd', '0x9be', '0x9bf', '0xc84', '0xc88', '0xc74', '0xc78', '0xc7c', '0xc80', '0xc6c', '0xc70', '0xc90', '0xc8c', '0x664']:
            self.assertIn(f'+ {field}]', code)
        self.assertIn('0xca0', self.asm(0x51e0))
        self.assertIn('0x10009504', self.asm(0x51e0))

    def test_real_init_area_ledge_closet_and_region(self):
        code = self.asm(0x4580)
        for value in ['0x6e', '0x181', '0x190', '0x195', '0x100094f4', '0x3d34', '0x10009218', '0x10009208', '0x100091f8', '0x3e8', '0x664']:
            self.assertIn(value, code)
        for value in ['0x4b', '0x15e', '0x3b6', '0x28a', '0xd0']:
            self.assertIn(value, self.asm(0x4c40))
        # The closet subclass equals the EXE Sprite_CClo tables but for the deleting destructors.
        for module_table, exe_table, length, own in [(0x9218, 0x5ba99c, 0x2d8, {0: 0x4710}), (0x9208, 0x5ba958, 12, {0: 0x5800}), (0x91f8, 0x5ba948, 12, {8: 0x5810})]:
            for slot in range(0, length, 4):
                expected = own.get(slot, self.exe_word(exe_table + slot))
                self.assertEqual(self.resolve(module_table, slot), expected, (hex(module_table), hex(slot)))
        ctor = '\n'.join(f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x4e54a0 - 0x400000, 0x2b8), 0x4e54a0))
        for value in ['0x5ba99c', '0x5ba968', '0x5ba958', '0x5ba948', '0x5bac7c', '0x5bac74', '0x3cc8', '0x3cf0', '0x3cf4']:
            self.assertIn(value, ctor)
        self.assertEqual((self.exe_word(0x5bac7c), self.exe_word(0x5bac80), self.exe_word(0x5bac74), self.exe_word(0x5bac78)), (0xfffffed0, 0x3bf8, 0xfffffffc, 0x8f4))
        self.assertEqual((self.exe_text(0x64aac4), self.exe_text(0x64aa4c)), ('\\Art\\Sprites\\Area\\Salon\\ClosetButtons.spr', '\\Art\\Sprites\\Case\\Sounds_Case.txt'))
        self.assertEqual([self.exe_text(self.exe_word(0x64aa9c + 4 * i)) for i in range(2)], ['ButtA', 'ButtB'])
        self.assertEqual((self.exe_text(0x64aaf0), self.exe_text(0x64a4e8)), ('ToysA', 'SizeA'))

    def test_temp_alpo_strings_and_sprite_tables(self):
        self.assertEqual([self.text(v) for v in [0x1000ba78, 0x1000ba5c, 0x1000ba54, 0x1000ba4c, 0x1000ba44, 0x1000ba3c, 0x1000ba94]],
                         ['Salon\\SalonLeftWindow.spr', 'Salon\\SalonRightWindow.spr', 'Snow', 'Rain', 'Sponge', 'Towel', 'Wood Cat Brush'])
        for kind, (root, host, init, update) in SPRITES.items():
            self.assertEqual(self.resolve(root, 0x2d8), init, kind)
            self.assertEqual(self.resolve(host, 8), update, kind)
        groups = {0xb144: ['TubFrontStill'], 0xb148: ['showerhandleoff', 'showerhandleon'], 0xb150: ['BubbleA', 'BubbleB'],
                  0xb158: ['FoamA', 'FoamB', 'FoamC'], 0xb164: ['CycleA', 'DripA', 'EndA', 'StartA']}
        for table, names in groups.items():
            self.assertEqual([self.text(self.word(table + 4 * i)) for i in range(len(names))], names, hex(table))
        # The shower's input box is the fixed [0,300) x [0,300), not the handle's rectangle.
        self.assertEqual(self.asm(0x39e0).count('0x12c'), 2)

    def test_resources_named_by_no_code(self):
        code = self.raw[0x400:0xb000].upper() + bytes(self.exe.__data__).upper()
        for name in [b'SALONBUBBLEBATH', b'SALONLEFTDOOR', b'SALONRIGHTDOOR']:
            self.assertNotIn(name, code)


    def test_window_target_class_query(self):
        """Sprite_SalonDoor's +1e4 (100016c0) answers its open byte +3c60, which a pet on a
        ledge asks of the sprites around it (native-goal-target-class-queries.js)."""
        base = self.env.OPTIONAL_HEADER.ImageBase
        body = self.env.get_dword_at_rva(0x79e4 + 0x1e4)
        self.assertEqual(body - base, 0x16c0)
        ops = [f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.env.get_data(0x16c0, 7), body)]
        self.assertEqual(ops, ['mov al, byte ptr [ecx + 0x3c60]', 'ret'])

if __name__ == '__main__':
    unittest.main()
