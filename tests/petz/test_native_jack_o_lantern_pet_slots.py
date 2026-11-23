"""Original facts behind the Jack O'Lantern's pet routing.

The Jack's reaction 1890..210d calls, through each live snapshot candidate's own
table, +10 (IsPet), +47c, +414 (GetTraitValue), +410 (MapTraitToRange), +18
(IsDog) and +3a0; its update 1440 calls each pet's +314 (distance). The snapshot
predicate 5a76e0 admits only sprites whose +10 is true, so every candidate is a
PetSprite. Every PetSprite class, in Petz 5.exe and in each Catz/Dogz breed
module (which keep their own table copies), holds the EXE bodies below at those
slots, except +18 in Bunny.cat (11f0) and Pig.dog (1f40), both xor al,al. The
port's Jack virtual routes these slots by class (tests/petz/native-jack-o-lantern-pet-routing.test.mjs).
A pet holding the Jack reaches its inherited ShiftSprite and tugging bodies (last test)."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from test_native_startup_area_host_rtti import host_classes
from tools.petz.assets.source import game_file

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
JACK = game_file('Resource/Toyz') / "Jack O'Lantern.toy"
SHARED = {0x10: 0x4cfdb0, 0x314: 0x4b5050, 0x3a0: 0x4b6ee0, 0x410: 0x4b8b40, 0x414: 0x4b8ca0, 0x47c: 0x4cfdf0}
IS_DOG = {'PetSprite': 0x594306, 'CatSprite': 0x4b9230, 'DogSprite': 0x4fa790}
OWN_IS_DOG = {'Bunny.cat': 0x11f0, 'Pig.dog': 0x1f40}
JMP = b'\xff\x25'  # jmp dword ptr [import thunk]
XOR_AL_RET = b'\x32\xc0\xc3'
MOV_AL1_RET = b'\xb0\x01\xc3'
# Register-indirect call displacements, in order (GoalManager +10 and EmotionManager +14 included).
JACK_CALLS = {0x1890: (2174, [0, 0x10, 0x47c, 0x414, 0x410, 0x2b8, 0x410, 0x2b8, 0x10, 0x10, 0x10, 0x14, 0x2b8, 0x18, 0x10, 0x10, 0x3a0, 0x14]),
              0x1440: (683, [0x21c, 0x2b8, 0x2a4, 0x2b8, 0x2a4, 0x2b8, 0, 0x314, 0x2a8, 0x1f8])}
SHIFT = {0x10: 0x4b2670, 0x224: 0x4a88b0, 0x10c: 0x47f510, 0x28: 0x420c10, 0x3c: 0x4a8180, 0x40: 0x4a82b0, 0x44: 0x420840, 0x48: 0x4207b0}


def module_thunks(pe, ordinals):
    return {i.address: ordinals[i.ordinal] for e in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []) for i in e.imports if i.name is None and i.ordinal in ordinals}


def pet_tables(path, label, ordinals):
    """{class: {slot: EXE address or 'rva..'}} for every PetSprite class (module import thunks resolved)."""
    pe = pefile.PE(data=path.read_bytes()); base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()
    thunks = module_thunks(pe, ordinals) if label != 'EXE' else {}

    def target(va):
        rva = va - base
        if label != 'EXE' and image[rva:rva + 2] == JMP:
            return thunks[struct.unpack_from('<I', image, rva + 2)[0]]
        return va if label == 'EXE' else f'rva{rva:#x}'
    out = {}
    for name, (bases, _m, _p, tables, displacements) in host_classes(path).items():
        if 'PetSprite' not in bases and name != 'PetSprite':
            continue
        table = [va for va, offset in tables if offset == displacements.get('PetSprite', 0)][0] - base
        out[name] = {slot: target(struct.unpack_from('<I', image, table + slot)[0]) for slot in (*SHARED, 0x18)}
    return out


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class JackOLanternPetSlots(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        cls.ordinals = {s.ordinal: s.address + 0x400000 for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32); cls.md.detail = True

    def test_jack_calls_exactly_these_candidate_slots(self):
        self.assertEqual(sha256(JACK.read_bytes()).hexdigest(), '59b817249e88868fc71fa7cb98e0a26475933cb9527090ccfd250018a4bc5235')
        jack = pefile.PE(data=JACK.read_bytes())
        for start, (size, expected) in JACK_CALLS.items():
            with self.subTest(body=hex(start)):
                calls = [i for i in self.md.disasm(jack.get_data(start, size), 0x10000000 + start) if i.mnemonic == 'call' and '[e' in i.op_str]
                self.assertEqual([i.operands[0].mem.disp for i in calls], expected)

    def test_every_pet_class_holds_the_routed_bodies(self):
        self.assertEqual(sha256(self.exe.__data__).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        exe = pet_tables(GAME / 'Petz 5.exe', 'EXE', self.ordinals)
        self.assertEqual(sorted(exe), ['CatSprite', 'DogSprite', 'PetSprite'])
        for name, slots in exe.items():
            self.assertEqual(slots, {**SHARED, 0x18: IS_DOG[name]}, name)
        modules = [p for folder in ('Catz', 'Dogz') for p in sorted((GAME / 'Resource' / folder).iterdir()) if p.suffix in ('.cat', '.dog')]
        self.assertEqual(len(modules), 32)
        for path in modules:
            with self.subTest(module=path.name):
                classes = pet_tables(path, path.name, self.ordinals)
                self.assertEqual(len(classes), 1, classes)
                slots = next(iter(classes.values()))
                own = OWN_IS_DOG.get(path.name)
                self.assertEqual(slots, {**SHARED, 0x18: f'rva{own:#x}' if own else IS_DOG['DogSprite' if path.suffix == '.dog' else 'CatSprite']})
                if own:
                    self.assertEqual(pefile.PE(data=path.read_bytes(), fast_load=True).get_data(own, 3), XOR_AL_RET)

    def test_shared_boolean_and_age_bodies(self):
        data = lambda va, n: self.exe.get_data(va - 0x400000, n)
        self.assertEqual(data(0x4cfdb0, 3), MOV_AL1_RET)  # IsPet
        self.assertEqual(data(0x4b9230, 3), XOR_AL_RET)  # CatSprite IsDog
        self.assertEqual(data(0x4fa790, 3), MOV_AL1_RET)  # DogSprite IsDog
        self.assertEqual(data(0x4cfdf0, 11), b'\x8b\x89\x64\x4b\x00\x00\xe9' + struct.pack('<i', 0x4db1a0 - 0x4cfdfb))  # +47c: [this+4b64] -> 4db1a0

    def test_jack_keeps_the_shift_sprite_bodies(self):
        """A pet holding the Jack: ShiftSprite update 47f4a0 reaches its +28 (+10c/+3c/+40/+44/+48 when carried); UserTugging 51e910 its +10 and +224."""
        jack = pefile.PE(data=JACK.read_bytes()); image = jack.get_memory_mapped_image(); base = jack.OPTIONAL_HEADER.ImageBase
        thunks = module_thunks(jack, self.ordinals); got = {}
        for slot in SHIFT:
            rva = struct.unpack_from('<I', image, 0x44f0 + slot)[0] - base
            self.assertEqual(image[rva:rva + 2], JMP)
            got[slot] = thunks[struct.unpack_from('<I', image, rva + 2)[0]]
        self.assertEqual(got, SHIFT)


if __name__ == '__main__':
    unittest.main()
