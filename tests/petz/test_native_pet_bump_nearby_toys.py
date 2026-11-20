"""Read-only original evidence for Pet +954 PetSprite::BumpNearbyToys (5808c0..580a87).

StateDropped (State 10) calls it at the landing's cue 6 when +414(self, 5) is 0 and
no pillow (+408) is under the pet. Owner report RF-AEB996B5 (Snow Scene): the port
had no route for the slot and stopped at invokeUnknownNativeBounceDockVirtual.
Every Pet table, EXE or breed module, holds 5808c0 at +954. The body asks each listed
sprite for +214, +288, +280 and +274; the first three are one AlpoSprite body each in
all 612 AlpoSprite classes (GetGrabable 420940, SetAngle 420b80, SetSpeed 420b60)."""
from collections import Counter
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class BumpNearbyToysEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (GAME / 'Petz 5.exe').read_bytes()
        assert sha256(raw).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(data=raw)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, va, size):
        return self.pe.get_data(va - 0x400000, size)

    def asm(self, start, end):
        return [(i.address, i.mnemonic, i.op_str) for i in self.md.disasm(self.read(start, end - start), start)]

    def test_body_order_constants_and_the_single_state10_call(self):
        self.assertEqual(sha256(self.read(0x5808c0, 0x1c8)).hexdigest(),
                         '5160355582cb690676952d002ebafc735a469bbde76b1fb2fb919c93a48bc390')
        body = self.asm(0x5808c0, 0x580a88)
        self.assertEqual(body[-1], (0x580a87, 'ret', ''))
        calls = [op for _, m, op in body if m == 'call']
        self.assertEqual(calls, ['0x463ff0', 'dword ptr [eax + 0x384]', 'dword ptr [edx + 0x314]', '0x59430c',
                                 'dword ptr [edx + 0x214]', 'dword ptr [edx + 0x318]', 'dword ptr [edx + 0x318]',
                                 'dword ptr [edx + 0x288]', 'dword ptr [edx + 0x280]', 'dword ptr [edx + 0x274]',
                                 'dword ptr [edx + 8]', '0x463fe0'])
        ops = [(m, op) for _, m, op in body]
        self.assertIn(('cmp', 'eax, 0x64'), ops)                       # +314 distance must be below 100
        self.assertIn(('jge', '0x580a32'), ops)
        self.assertIn(('push', '0x643c98'), ops)                       # Area type descriptor
        self.assertIn(('push', '0x63bf30'), ops)                       # Host type descriptor
        self.assertIn(('push', '0x40140000'), ops)                     # high DWORD of 5.0
        self.assertIn(('fpatan', ''), ops)
        self.assertEqual(struct.unpack('<f', self.read(0x5a9590, 4))[0], 0.0)
        # +384(1, 0, &vector, 1, 0): pushes in reverse.
        self.assertEqual([op for a, m, op in body if 0x580901 <= a <= 0x58090a and m == 'push'], ['ebx', '1', 'ecx', 'ebx', '1'])
        # StateDropped is the only caller: one +954 call in the executable, after the cue-6, trait-5 and +408 tests.
        text = next(s for s in self.pe.sections if s.Name.rstrip(b'\0') == b'.text')
        data, base = text.get_data(), 0x400000 + text.VirtualAddress
        sites = [base + i - 1 for i in range(1, len(data) - 4)
                 if data[i - 1] == 0xff and 0x90 <= data[i] <= 0x97 and data[i] != 0x94 and data[i + 1:i + 5] == b'\x54\x09\x00\x00']
        self.assertEqual(sites, [0x50a50a])
        branch = self.asm(0x50a472, 0x50a510)
        self.assertEqual(branch[0][1:], ('push', '6'))
        self.assertIn((0x50a486, 'push', '5'), branch)
        self.assertIn((0x50a48b, 'call', 'dword ptr [edx + 0x414]'), branch)
        self.assertIn((0x50a4ff, 'call', 'dword ptr [edx + 0x3a0]'), branch)

    def test_alpo_bodies_the_bump_reaches(self):
        self.assertEqual(self.read(0x420940, 7).hex(), '8a8167360000c3')                  # GetGrabable: byte +3667
        self.assertEqual(self.read(0x420b60, 13).hex(), 'dd442404dd91d03b0000c20800')     # SetSpeed: double +3bd0
        self.assertEqual(self.read(0x420b80, 13).hex(), 'dd442404dd91d83b0000c20800')     # SetAngle: double +3bd8

    def test_every_pet_table_holds_bump_nearby_toys(self):
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            self.assertEqual(struct.unpack('<I', self.read(table + 0x954, 4))[0], 0x5808c0)
        from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
        NativeBreedStartupValuesTests.setUpClass()
        audit = NativeBreedStartupValuesTests()
        count = 0
        for row, module, _ in audit.modules():
            imports = {i.address: i.ordinal for library in module.DIRECTORY_ENTRY_IMPORT for i in library.imports}
            address = struct.unpack('<I', module.get_data(row['vtableRva'] + 0x954, 4))[0]
            thunk = module.get_data(address - 0x10000000, 6)
            self.assertEqual(thunk[:2], b'\xff\x25')
            self.assertEqual(audit.exports[imports[struct.unpack('<I', thunk[2:])[0]]][1], 0x5808c0, row['name'])
            count += 1
        self.assertEqual(count, 32)

    def test_all_612_alpo_sprite_classes_share_grabable_speed_and_angle(self):
        import test_native_alpo_sprite_tables as tables
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        saved, tables.SHARED = tables.SHARED, {0x214: 0x420940, 0x280: 0x420b60, 0x288: 0x420b80}
        try:
            classes = dict(tables.alpo_tables(GAME / 'Petz 5.exe', 'EXE', ordinals))
            for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
                for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                    classes.update({(folder, path.name, n): row for n, row in tables.alpo_tables(path, f'{folder}/{path.name}', ordinals).items()})
        finally:
            tables.SHARED = saved
        self.assertEqual(len(classes), 612)
        found = Counter((slot, target) for _, targets in classes.values() for slot, target in targets.items())
        self.assertEqual(found, Counter({(0x214, 0x420940): 612, (0x280, 0x420b60): 612, (0x288, 0x420b80): 612}))

    def test_set_used_inventory_matches_the_table_driven_route(self):
        """The bump's +274: 541 classes keep SetUsed 4a88f0 (whose +220 is SetGrabbing 4a86e0 in all 612);
        web/petz/native-alpo-sprite-tables.js lists the other 71 exactly."""
        import re
        import test_native_alpo_sprite_tables as tables
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        saved, tables.SHARED = tables.SHARED, {0x274: 0, 0x220: 0}
        try:
            classes = {('EXE', n): row for n, row in tables.alpo_tables(GAME / 'Petz 5.exe', 'EXE', ordinals).items()}
            for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
                for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                    label = f'{folder}/{path.name}'
                    classes.update({(label, n): row for n, row in tables.alpo_tables(path, label, ordinals).items()})
        finally:
            tables.SHARED = saved
        self.assertEqual(len(classes), 612)
        self.assertEqual(Counter(t[0x220] for _, t in classes.values()), Counter({0x4a86e0: 612}))
        own = {(label, table) for (label, _), (table, t) in classes.items() if t[0x274] != 0x4a88f0}
        self.assertEqual(len(own), 71)
        source = Path('web/petz/native-alpo-sprite-tables.js').read_text()
        exe_own = {('EXE', int(a, 16)) for a in re.search(r'OWN_SET_USED_EXE=new Set\(\[([^\]]*)\]', source).group(1).split(',')}
        modules = re.search(r'const OWN_SET_USED=\{(.*?)\};', source).group(1)
        module_own = {(c, int(r, 16)) for c, rvas in re.findall(r'"([^"]+)":\[([^\]]*)\]', modules) for r in rvas.split(',')}
        self.assertEqual(exe_own | module_own, own)
        # No Area or Clothes class has its own SetUsed, and none of their modules names a UsedA film,
        # so 4a88f0 there never reaches the class's +2a8 (it asks it only with UsedA, or at speed 30+,
        # and BumpNearbyToys has just set 5.0).
        self.assertFalse({c for c, _ in own if c.startswith(('Area/', 'Clothes/'))})
        for folder, pattern in (('Area', '*.env'), ('Clothes', '*.clo')):
            for path in (GAME / 'Resource' / folder).glob(pattern):
                self.assertNotIn(b'UsedA', path.read_bytes(), path.name)


if __name__ == '__main__':
    unittest.main()
