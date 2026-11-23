"""Original +6c SetShouldIBeDeleted bodies behind native-toy-delete-slot.test.mjs.

Every Family Room toy, ball, starter and picture-frame table holds AlpoSprite::SetShouldIBeDeleted
(Petz 5 4a85e0, ordinal 6251; a Petz 3 module at its +68) at +6c; Sprite_Spra and Sprite_Danc
(ordinals 6254 and 6253) share 499cc0. Callers that reach those tables through the toy router: the
held Vacuum (P4 module 14e0; its twelve adjective-2 tests include 3, the Flowers butterflies, and 74,
the Ruby, Emerald and Sapphire) and the dig state's exit (StateMetascript 5042df, StateSleepWalk
527d5d), which deletes the dug Sprite_Dirt (+4acc, built by DownloadArea::MakeDirtHere 4b0810).
Picking up a gem or shell runs its module PlayFoleySound, which plays through the imported
AlpoSprite::PlaySoundIndex 4a8c90 (ordinal 5675) at +2a4."""
import os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
MD = Cs(CS_ARCH_X86, CS_MODE_32)
DELETE, SPRA_DANC = 0x4a85e0, 0x499cc0
T = 'Toyz/'
# Root tables the router did not route at +6c before this change (probe-slot.mjs 0x6c), by RVA.
ROOTS = {
    0x2490: ['Art Deco Clock', 'School Clock', 'Short Stool', 'Tall Stool'],
    0x249c: ['Blue Dog Brush', 'Wood Cat Brush', 'Sponge', 'Burlap Scratching Post', 'Wool Scratching Post', 'Watering Can', 'Ruby', 'Diamond', 'Emerald', 'Sapphire', 'ScarabA', 'ScarabB',
             'Green Shell', 'Purple Shell', 'Red Shell', 'White Shell', 'DoubloonA', 'DoubloonB', 'DoubloonC', 'Coconut', 'Pirate Skull'],
    0x24a0: ['Cuckoo Clock'], 0x24ac: ['Snake Basket', 'Wicker Basket'],
    0x24b4: ['Blue Dog Food Bowl', 'Gray Dog Food Bowl', 'Green Cat Food Bowl', 'Red Cat Food Bowl', 'Brown Water Bowl', 'White Water Bowl', 'Plate of Leftovers', 'Catnip Plant'],
    0x24c0: ['Hearts Mug', 'Stars Mug', 'Striped Mug'],
    0x24fc: ['Blue Pillow', 'Blue Tasselled Pillow', 'Red Pillow', 'Red Round Pillow', 'Satin Pillow', 'White Pillow', 'Nest Bed'],
    0x3430: ['Feeder'], 0x34bc: ['Towel'], 0x34d0: ['Cat Night Light', 'Paw Night Light'], 0x34e0: ['Genie Lamp'], 0x3500: ['Treasure Chest'],
    0x351c: ['Water Spray Bottle', 'Flea Spray Bottle', 'Perfume Spray Bottle'], 0x3560: ['Love Potion Bottle'], 0x354c: ['Yellow Cat Dancer'],
    0x3860: ['Cheese'], 0x38b0: ['Bird Feeder'], 0x48f0: ['Coal Bag'], 0x5540: ['Sled'], 0x5580: ['Flowers'], 0x5980: ['Flowers'], 0x6598: ['Music Box']}
# Adoption ball, starter and picture-frame module roots.
OTHERS = {0x249c: ['Rubber Star Ball', 'Hair Ball', 'Tennis Ball', 'Jingle Ball', 'Soccer Ball', 'Rubber Duo Ball', 'Red And Yellow Circus Ball', 'Striped Circus Ball', 'Chewy Sneaker',
                   'Leprechaun', 'Wool Chew Doll', 'Hermit Crab', 'Green Message Bottle', 'Clear Message Bottle', 'Brown Message Bottle',
                   'Yellow Picture Frame', 'Blue Picture Frame', 'Brown Picture Frame', 'Green Picture Frame', 'Red Picture Frame'],
          0x34a0: ['Yarn Ball', 'Beach Ball'], 0x24ac: ['Green Flying Disk', 'Yellow Flying Disk'], 0x2490: ['Gold Hoop', 'Silver Hoop'], 0x34e0: ['Pirate Flag'],
          0x34c0: ['Red Boomerang'], 0x350c: ['Scarecrow Ragdoll', 'Unicorn'], 0x5568: ['Catz Plush'], 0x4548: ['Dogz Plush', 'Parrot Plush'],
          0x24dc: ['Milk Bottle', 'Tug Toy'], 0x24cc: ['Bone', 'Fish Bone'], 0x24e4: ['Stick', 'Driftwood'], 0x4530: ['Auto-Rolling Ball']}
# EXE roots: ToySprite, Sprite_Ball/Chew/Toss/Crab/Bttl/Hoop/Fthr/FBug, Milk/Bone/Stic/Tugs/Dirt, Edible, Hole, Brush, Can, Pres and its lid.
EXE_ROOTS = (0x5ab954, 0x5ab600, 0x5ad220, 0x5b4a30, 0x5ae078, 0x5acea8, 0x5b03b8, 0x5afcc8, 0x5af280, 0x5b0e28, 0x5ac3e8, 0x5b3c18, 0x5b4da8, 0x5aeec0, 0x5bc1c8,
             0x5b0040, 0x5b1218, 0x5b15e8, 0x5b2768, 0x5b2410)
GEMS_AND_SHELLS = ROOTS[0x249c][6:]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class ToyDeleteSlotEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        cls.exports = {e.ordinal: (e.address + 0x400000, e.name) for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}

    def module(self, name):
        return pefile.PE(data=self.assets.pe(self.assets.resource_root / (T + name + '.toy')).data)

    def slot(self, pe, table, offset):
        target = struct.unpack('<I', pe.get_data(table + offset, 4))[0]
        code = pe.get_data(target - BASE, 6)
        if code[:2] != b'\xff\x25':
            return ('module', target)
        thunk = struct.unpack('<I', code[2:])[0]
        return ('import', next(i.ordinal for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.address == thunk))

    def exe_word(self, address):
        return struct.unpack('<I', self.exe.get_data(address - 0x400000, 4))[0]

    def asm(self, address, length):
        return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(self.exe.get_data(address - 0x400000, length), address)]

    def test_every_toy_table_holds_set_should_i_be_deleted(self):
        self.assertEqual(self.exports[6251], (DELETE, b'?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z'))
        self.assertEqual(self.exports[6253], (SPRA_DANC, b'?SetShouldIBeDeleted@Sprite_Danc@@UAE_N_N@Z'))
        self.assertEqual(self.exports[6254], (SPRA_DANC, b'?SetShouldIBeDeleted@Sprite_Spra@@UAE_N_N@Z'))
        for group in (ROOTS, OTHERS):
            for table, names in group.items():
                for name in names:
                    self.assertEqual(self.slot(self.module(name), table, 0x6c), ('import', 6251), (name, hex(table)))
        for table in EXE_ROOTS:
            self.assertEqual(self.exe_word(table + 0x6c), DELETE, hex(table))
        self.assertEqual(self.slot(self.module('Yellow Cat Dancer'), 0x38a8, 0x6c), ('import', 6253))
        for name, table in (('Water Spray Bottle', 0x3870), ('Flea Spray Bottle', 0x3870), ('Perfume Spray Bottle', 0x3870), ('Love Potion Bottle', 0x38b4)):
            self.assertEqual(self.slot(self.module(name), table, 0x6c), ('import', 6254), name)

    def test_vacuum_deletes_twelve_adjective_types(self):
        pe = self.module('Vacuum')
        asm = [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(pe.get_data(0x1620, 0x51), BASE + 0x1620)]
        self.assertEqual(asm[:4], ['mov edx, dword ptr [esi]', 'push 2', 'mov ecx, esi', 'call dword ptr [edx + 0x18c]'])
        self.assertEqual([int(line.split(', ')[1], 16) for line in asm if line.startswith('cmp eax, 0x') or line.startswith('cmp eax, 3')],
                         [31, 3, 13, 15, 46, 47, 51, 53, 64, 74, 33, 75])
        self.assertEqual(asm[-4:], ['mov eax, dword ptr [esi]', 'push 1', 'mov ecx, esi', 'call dword ptr [eax + 0x6c]'])

    def test_dig_state_exit_deletes_the_dug_dirt(self):
        for start, call in ((0x5042d1, 0x5042df), (0x527d4f, 0x527d5d)):
            asm = self.asm(start, call + 3 - start)
            self.assertEqual(asm[0], 'mov ecx, dword ptr [esi + 0x4acc]')
            self.assertEqual(asm[-3:], ['mov eax, dword ptr [ecx]', 'push 1', 'call dword ptr [eax + 0x6c]'])
        self.assertIn('call 0x499ef0', self.asm(0x4b0810, 0x120))  # MakeDirtHere constructs Sprite_Dirt

    def test_gem_and_shell_foley_plays_through_play_sound_index(self):
        self.assertEqual(self.exports[5675], (0x4a8c90, b'?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z'))
        self.assertEqual(self.exe_word(0x5b31c8 + 0x2a4), 0x4a8c90)  # Sprite_Shel
        for name in GEMS_AND_SHELLS:
            self.assertEqual(self.slot(self.module(name), 0x249c, 0x2a4), ('import', 5675), name)


if __name__ == '__main__':
    unittest.main()
