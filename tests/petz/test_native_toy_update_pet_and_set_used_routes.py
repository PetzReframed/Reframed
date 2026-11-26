"""Original evidence for toy update routes (tests/petz/native-paint-brush-pet-added.test.mjs and
tests/petz/native-toy-update-set-used-routes.test.mjs).

A pet that carries the Paint Brush holds it in its Host. Sprite_PBru::AddInHostExtraCode 49dc10 then casts that Host
to AlpoSprite and screens it with AdjMatch(adjective 2 == 20): ManyMatch::ScreenAlpo 4ca170 asks the pet's +68 and
AdjMatch::Test 4ca4b0 its +18c. Every breed class derives from AlpoSprite and holds the shared
XSprite::GetShouldIBeDeleted 420c90 and AlpoSprite::GetAdjValue 4206c0 there.
StateSwatting62 (578bb0) asks the swatted toy's +274 at 5794af. Sprite_Cloc (its six modules: Bird Feeder, Cuckoo,
Art Deco and School Clock, Cat and Paw Night Light), Sprite_Pict (five frames), Sprite_Dirt and Sprite_Clot_More (with
every More garment module) keep AlpoSprite::SetUsed 4a88f0; Sprite_Dirt's +2a8 is PlayFoleySound 4a8ce0.
StateTosseeCatch (State 81, 4fb5d0) asks the caught toy's +274 at 4fb6a6; each ball and starter module's +274 is an
import of AlpoSprite::SetUsed 4a88f0, Sprite_Chew 495aa0, Sprite_Crab 4975b0, Sprite_Fthr 49b790 or Sprite_FBug
49aec0, or a body of the module's own."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
CLOC_PICT = {'Bird Feeder.toy': 0x38b0, 'Cuckoo Clock.toy': 0x24a0, 'Art Deco Clock.toy': 0x2490,
             'School Clock.toy': 0x2490, 'Cat Night Light.toy': 0x34d0, 'Paw Night Light.toy': 0x34d0,
             'Yellow Picture Frame.toy': 0x249c, 'Blue Picture Frame.toy': 0x249c, 'Brown Picture Frame.toy': 0x249c,
             'Green Picture Frame.toy': 0x249c, 'Red Picture Frame.toy': 0x249c}
# The root table RVA of each ball and starter module (web/petz/native-adoption-ball-construction.js and
# web/petz/native-adoption-starter-toy-construction.js).
BALL_AND_STARTER_ROOTS = {
    0x249c: ['Rubber Star Ball', 'Hair Ball', 'Tennis Ball', 'Jingle Ball', 'Soccer Ball', 'Rubber Duo Ball',
             'Red And Yellow Circus Ball', 'Striped Circus Ball', 'Chewy Sneaker', 'Leprechaun', 'Wool Chew Doll',
             'Hermit Crab', 'Green Message Bottle', 'Clear Message Bottle', 'Brown Message Bottle'],
    0x34a0: ['Yarn Ball', 'Beach Ball'], 0x24ac: ['Green Flying Disk', 'Yellow Flying Disk'],
    0x350c: ['Scarecrow Ragdoll', 'Unicorn'], 0x34c0: ['Red Boomerang'], 0x5568: ['Catz Plush'],
    0x4548: ['Dogz Plush', 'Parrot Plush'], 0x4520: ['Snowballz'], 0x34e0: ['Pirate Flag'],
    0x2490: ['Gold Hoop', 'Silver Hoop'],
    0x248c: ['Purple Feather', 'Red Feather', 'Blue Feather', 'Mosquito', 'Beetle', 'Blue Butterfly', 'Red Butterfly'],
    0x24dc: ['Milk Bottle', 'Tug Toy'], 0x24cc: ['Bone', 'Fish Bone'], 0x24e4: ['Stick', 'Driftwood'],
    0x4530: ['Auto-Rolling Ball']}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class BrushPetAndClocSetUsedEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (GAME / 'Petz 5.exe').read_bytes()
        assert sha256(raw).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = pefile.PE(data=raw)
        cls.ordinals = {s.ordinal: 0x400000 + s.address for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, start, end):
        return {i.address: (i.mnemonic, i.op_str) for i in self.md.disasm(self.exe.get_data(start - 0x400000, end - start), start)}

    def dword(self, va):
        return struct.unpack('<I', self.exe.get_data(va - 0x400000, 4))[0]

    def test_brush_added_screens_the_host_cast_to_alpo_sprite(self):
        self.assertEqual(self.exe.get_data(0x20c90, 7), bytes.fromhex('8a81c8010000c3'))                  # 420c90: al = byte [this+1c8]
        self.assertEqual(self.exe.get_data(0x206c0, 14), bytes.fromhex('8b4424048b8481c43a0000c20400'))   # 4206c0: [this+3ac4+i*4], ret 4
        self.assertEqual((self.ordinals[4883], self.ordinals[4111]), (0x420c90, 0x4206c0))
        added = self.asm(0x49dc10, 0x49ddc6)
        for address, expected in [(0x49dc97, ('push', '0x14')), (0x49dc9a, ('push', '2')), (0x49dca5, ('mov', 'dword ptr [esp + 0x1c], 0x5b1554')),
                                  (0x49dcb7, ('push', '0x63bfb0')), (0x49dcbc, ('push', '0x63bf30')), (0x49dcc2, ('push', 'ebx')),
                                  (0x49dccb, ('call', '0x59430c')), (0x49dcd7, ('push', 'eax')), (0x49dcdc, ('call', 'dword ptr [eax + 0xc]')),
                                  (0x49dd83, ('cmp', 'ebp, esi')), (0x49dd85, ('je', '0x49ddb1')), (0x49dda2, ('call', 'dword ptr [edx + 0x2ec]'))]:
            self.assertEqual(added[address], expected, hex(address))
        # AdjMatch 5b1554: +c ManyMatch::ScreenAlpo asks +68 first, +14 AdjMatch::Test asks +18c.
        self.assertEqual((self.dword(0x5b1554 + 0xc), self.dword(0x5b1554 + 0x14)), (0x4ca170, 0x4ca4b0))
        self.assertEqual(self.asm(0x4ca170, 0x4ca1ff)[0x4ca189], ('call', 'dword ptr [edx + 0x68]'))
        self.assertEqual(self.asm(0x4ca4b0, 0x4ca500)[0x4ca4e7], ('call', 'dword ptr [edi + 0x18c]'))

    def test_every_breed_class_is_an_alpo_sprite_with_the_shared_getters(self):
        import json
        import test_native_alpo_sprite_tables as tables
        source = Path('web/petz/native-breed-startup-values.js').read_text()
        rows = json.loads(source.split('Object.freeze(', 1)[1].split('.map(row', 1)[0])
        self.assertEqual(len(rows), 32)
        saved, tables.SHARED = tables.SHARED, {0x68: 0, 0x18c: 0}
        try:
            for row in rows:
                path = GAME / 'Resource' / ('Catz' if row['name'].endswith('.cat') else 'Dogz') / row['name']
                classes = tables.alpo_tables(path, 'module', self.ordinals)
                self.assertEqual(len(classes), 1, row['name'])
                (table, targets), = classes.values()
                # The AlpoSprite table of the one breed class is the vtable the port registers for the pet.
                self.assertEqual(table, row['vtableRva'], row['name'])
                self.assertEqual(targets, {0x68: 0x420c90, 0x18c: 0x4206c0}, row['name'])
        finally:
            tables.SHARED = saved

    def test_swatting_contact_asks_the_target_set_used(self):
        contact = self.asm(0x5794a6, 0x5794c8)
        self.assertEqual(contact[0x5794a6], ('mov', 'ecx, dword ptr [esi + 0x4b1c]'))   # the swatted target
        self.assertEqual(contact[0x5794ac], ('push', 'esi'))                            # SetUsed(this pet)
        self.assertEqual(contact[0x5794af], ('call', 'dword ptr [eax + 0x274]'))
        self.assertEqual(contact[0x5794bb], ('push', '2'))
        self.assertEqual(contact[0x5794bf], ('call', 'dword ptr [edx + 0x18c]'))
        # AlpoSprite::SetUsed 4a88f0..4a898c (web/petz/native-toy-use.js use): UsedA/RestingA and +2a8(1,-1), else
        # +220(0, user) and +2a8(1,-1) at speed 30 or more.
        self.assertEqual(self.ordinals[6290], 0x4a88f0)
        self.assertEqual(sha256(self.exe.get_data(0xa88f0, 0x9c)).hexdigest(), 'b2c5460660b3233a9de6a9b6e88abf1df9f159b66aa65837c98a914aaf5962db')
        used = self.asm(0x4a88f0, 0x4a898c)
        for address, expected in [(0x4a88fd, ('push', '0x64510c')), (0x4a894c, ('call', 'dword ptr [eax + 0x2a8]')), (0x4a895d, ('push', '0')),
                                  (0x4a8961, ('call', 'dword ptr [edx + 0x220]')), (0x4a8982, ('call', 'dword ptr [edx + 0x2a8]')), (0x4a8989, ('ret', '4'))]:
            self.assertEqual(used[address], expected, hex(address))

    def test_cloc_and_pict_classes_keep_alpo_set_used(self):
        # EXE Sprite_Cloc 5ad5ac and Sprite_Pict 5b1998, then every module table through its import thunk.
        for table in (0x5ad5ac, 0x5b1998):
            self.assertEqual(self.dword(table + 0x274), 0x4a88f0, hex(table))
        for name, rva in CLOC_PICT.items():
            pe = pefile.PE(str(GAME / 'Resource' / 'Toyz' / name))
            imports = {i.address: i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal}
            target = pe.get_dword_at_rva(rva + 0x274)
            thunk = pe.get_data(target - pe.OPTIONAL_HEADER.ImageBase, 6)
            self.assertEqual(thunk[:2], b'\xff\x25', name)
            self.assertEqual(self.ordinals[imports[struct.unpack('<I', thunk[2:])[0]]], 0x4a88f0, name)

    def test_catch_hands_the_caught_toy_its_set_used(self):
        # StateTosseeCatch (State 81) 4fb5d0, on its second update: the toy it took (+4b1c) gets SetUsed(this pet).
        catch = self.asm(0x4fb69d, 0x4fb6ac)
        self.assertEqual(catch[0x4fb69d], ('mov', 'ecx, dword ptr [esi + 0x4b1c]'))
        self.assertEqual(catch[0x4fb6a3], ('push', 'esi'))
        self.assertEqual(catch[0x4fb6a6], ('call', 'dword ptr [edx + 0x274]'))
        # web/petz/native-pet-state-toss.js sends it through the toy router, which holds each of these bodies.
        bodies = {}
        for rva, names in BALL_AND_STARTER_ROOTS.items():
            for name in names:
                pe = pefile.PE(str(GAME / 'Resource' / 'Toyz' / (name + '.toy')))
                imports = {i.address: i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal}
                target = pe.get_dword_at_rva(rva + 0x274) - pe.OPTIONAL_HEADER.ImageBase
                thunk = pe.get_data(target, 6)
                body = self.ordinals[imports[struct.unpack('<I', thunk[2:])[0]]] if thunk[:2] == b'\xff\x25' else ('module', target)
                bodies.setdefault(body, []).append(name)
        self.assertEqual((self.ordinals[6294], self.ordinals[6295], self.ordinals[1550]), (0x495aa0, 0x4975b0, 0x49b790))
        self.assertEqual(bodies, {
            0x4a88f0: ['Rubber Star Ball', 'Hair Ball', 'Tennis Ball', 'Jingle Ball', 'Soccer Ball', 'Rubber Duo Ball',
                       'Red And Yellow Circus Ball', 'Striped Circus Ball', 'Yarn Ball', 'Beach Ball', 'Green Flying Disk',
                       'Yellow Flying Disk', 'Snowballz', 'Pirate Flag', 'Gold Hoop', 'Silver Hoop', 'Milk Bottle',
                       'Tug Toy', 'Bone', 'Fish Bone', 'Stick', 'Driftwood', 'Auto-Rolling Ball'],
            0x495aa0: ['Chewy Sneaker', 'Leprechaun', 'Wool Chew Doll', 'Scarecrow Ragdoll', 'Unicorn'],
            0x4975b0: ['Hermit Crab'],
            ('module', 0x1240): ['Green Message Bottle', 'Clear Message Bottle', 'Brown Message Bottle'],
            ('module', 0x1960): ['Red Boomerang'], ('module', 0x1970): ['Catz Plush'], ('module', 0x1830): ['Dogz Plush'],
            ('module', 0x1810): ['Parrot Plush'],
            0x49b790: ['Purple Feather', 'Red Feather', 'Blue Feather'],
            0x49aec0: ['Mosquito', 'Beetle', 'Blue Butterfly', 'Red Butterfly']})

    def test_dirt_and_more_garments_keep_alpo_set_used(self):
        # Sprite_Dirt 5aeec0: SetUsed 4a88f0, SetGrabbing 4a86e0 and PlayFoleySound 4a8ce0 (ordinal 5666), which
        # SetUsed asks at speed 30 or more. Sprite_Clot_More 5adcac: SetUsed 4a88f0.
        self.assertEqual([self.dword(0x5aeec0 + slot) for slot in (0x274, 0x220, 0x2a8)], [0x4a88f0, 0x4a86e0, 0x4a8ce0])
        self.assertEqual(self.ordinals[5666], 0x4a8ce0)
        self.assertEqual(self.dword(0x5adcac + 0x274), 0x4a88f0)
        import test_native_alpo_sprite_tables as tables
        saved, tables.SHARED = tables.SHARED, {0x274: 0}
        try:
            garments = {}
            for path in sorted((GAME / 'Resource' / 'Clothes').glob('*.clo')):
                garments.update({(path.name, n): row for n, row in tables.alpo_tables(path, 'module', self.ordinals).items()})
        finally:
            tables.SHARED = saved
        self.assertEqual(len(garments), 187)
        self.assertEqual({t[0x274] for _, t in garments.values()}, {0x4a88f0})

    def test_other_brush_hosts_keep_the_shared_getters(self):
        # The other Hosts the Brush can enter keep 420c90 at +68 and 4206c0 at +18c: Sprite_Cabn (EXE 5ba224 and
        # Kitchen.env 61c0), MouseSprite 5b7124, the Treasure Chest (3500), the Surprise present (Sprite_Pres 5b2768,
        # module 5038) and the Coal Bag (48f0).
        for table in (0x5ba224, 0x5b7124, 0x5b2768):
            self.assertEqual((self.dword(table + 0x68), self.dword(table + 0x18c)), (0x420c90, 0x4206c0), hex(table))
        for path, rva in (('Area/Kitchen.env', 0x61c0), ('Toyz/Treasure Chest.toy', 0x3500), ('Toyz/Surprise.toy', 0x5038), ('Toyz/Coal Bag.toy', 0x48f0)):
            pe = pefile.PE(str(GAME / 'Resource' / path))
            imports = {i.address: i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal}
            for slot, body in ((0x68, 0x420c90), (0x18c, 0x4206c0)):
                thunk = pe.get_data(pe.get_dword_at_rva(rva + slot) - pe.OPTIONAL_HEADER.ImageBase, 6)
                self.assertEqual(thunk[:2], b'\xff\x25', path)
                self.assertEqual(self.ordinals[imports[struct.unpack('<I', thunk[2:])[0]]], body, (path, hex(slot)))
        # An open cabinet takes a caseable toy: GetDropTest 4dfa90 asks the dropped toy's +144 (GetCaseable, byte +365d,
        # which the Brush constructor sets at 49d45a) and answers 2; MoveAlpoInside 4dfc00 then moves it into the
        # cabinet's Host (Oberon::MoveToArea 4cdf00 on the manager 66a810), which runs the Brush's +1fc Added.
        drop = self.asm(0x4dfa90, 0x4dfbd8)
        self.assertEqual(drop[0x4dfb11], ('call', 'dword ptr [edx + 0x144]'))
        self.assertEqual(drop[0x4dfba8], ('mov', 'eax, 2'))
        move = self.asm(0x4dfc00, 0x4e0140)
        self.assertEqual(move[0x4dfee5], ('mov', 'ecx, 0x66a810'))
        self.assertEqual(move[0x4dfeee], ('call', '0x4cdf00'))
        ctor = self.asm(0x49d3b0, 0x49d4c0)
        self.assertEqual((ctor[0x49d3de], ctor[0x49d45a]), (('mov', 'ebx, 1'), ('mov', 'byte ptr [esi + 0x365d], bl')))


if __name__ == '__main__':
    unittest.main()
