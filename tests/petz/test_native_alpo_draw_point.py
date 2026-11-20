"""Original whole-body evidence for native actor positioning and clipping."""
from hashlib import sha256
import os
import struct
import unittest
from pathlib import Path
import pefile
from tests.petz import test_native_breed_startup_values as breed

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original executable unavailable')
class NativeAlpoDrawPointTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        breed.NativeBreedStartupValuesTests.setUpClass()
        cls.audit = breed.NativeBreedStartupValuesTests()
    def read(self, address, size):
        return self.audit.exe.get_data(address - 0x400000, size)
    def test_complete_bodies_and_wrapped_midpoint_sequence(self):
        for address, length, digest in [
            (0x4207b0, 133, 'bea21a7d36752f56fba13e54fe1b6df5f47f825c21692dcb7cde4cb607b00955'),
            (0x420840, 198, '65ed405b8b9282942d59c763222b9d21496cac55aad85223e26c0f22e847e827'),
            (0x4a8040, 95, 'fec8fbdba7811374a431deef9af264b06612a9e987a31cb41110032da3f990b4'),
            (0x4a80a0, 213, '9c4f8da668dfd40ef510822d217c3ae15e073081c697525c5edbd61dee8f2fbc'),
            (0x4a7d00, 254, '49b7357d8958924cf4390c4b14c0d5d767ade4925c9a2dc302b5df666bb14521'),
            (0x4a83a0, 574, '3b7a091899f9583f829605cfe373f49e25b4027ea165645654ed898ac0460f91'),
            (0x4aeab0, 85, '5af17e0b3c16de1050b611e90fc28cbae2091b1ce3c8026f46a9779a3f5c2af9'),
            (0x420970, 43, 'a998e7ca9c7d2bb9f47e08173bce618432d258e8a1e31fad38abd1ec60d8804c'),
            (0x4209a0, 35, '7e97f0a7798ae14b086543e42b8f7317ae9a11d7395be76667e0fd866fc97547'),
            (0x42c510, 51, '80ccfdb20087dd68fcedfb0cb0737bd8a8f0692e414d779296c6aa7f41ba9c87'),
            (0x4063a0, 31, '6cec5c626adc3d1d8f6614cf97bafa32a67aa30037a0815b8ddbe76b55e9485b')]:
            self.assertEqual(sha256(self.read(address, length)).hexdigest(), digest)
        ops = [(i.mnemonic, i.op_str) for i in self.audit.dis.disasm(self.read(0x4a80a0, 213), 0x4a80a0)]
        self.assertIn(('lea', 'eax, [ebx + ebp]'), ops)
        self.assertIn(('sub', 'eax, edx'), ops)
        self.assertEqual([operand for mnemonic, operand in ops if mnemonic == 'call'], ['dword ptr [eax + 0x4c]', 'dword ptr [edx + 0x208]'])
    def test_all32_module_virtuals_reach_the_recovered_bodies(self):
        slots = {0x28: 0x420c10, 0x2c: 0x4a8040, 0x4c: 0x4a7d00, 0x160: 0x420620, 0x208: 0x4a83a0, 0x228: 0x420970, 0x22c: 0x4209a0}
        for row, pe, _ in self.audit.modules():
            base = pe.OPTIONAL_HEADER.ImageBase
            imports = {item.address: self.audit.exports[item.ordinal][1]
                       for lib in pe.DIRECTORY_ENTRY_IMPORT for item in lib.imports if item.ordinal in self.audit.exports}
            with self.subTest(breed=row['name']):
                for slot, expected in slots.items():
                    pointer = struct.unpack('<I', pe.get_data(row['vtableRva'] + slot, 4))[0]
                    thunk = pe.get_data(pointer - base, 6)
                    self.assertEqual(thunk[:2], b'\xff\x25')
                    self.assertEqual(imports[struct.unpack('<I', thunk[2:])[0]], expected)
        for root in [0x5b5510, 0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5b64c8]:
            for slot, expected in slots.items():
                target = 0x4ba8c0 if root == 0x5b64c8 and slot == 0x2c else expected
                self.assertEqual(struct.unpack('<I', self.read(root + slot, 4))[0], target)
    def test_dirty_parent_rtti_and_clip_area_rtti_are_distinct(self):
        for table in [0x5b590c, 0x5b7c54]:
            self.assertEqual(struct.unpack('<I', self.read(table + 0xf0, 4))[0], 0x4aeab0)
        self.assertEqual(self.read(0x63bfb0 + 8, 17), b'.?AVAlpoSprite@@\x00')
        self.assertEqual(self.read(0x643c98 + 8, 11), b'.?AVArea@@\x00')
        self.assertEqual(self.read(0x420620, 7).hex(), '8a8165360000c3')
        self.assertEqual(self.read(0x420c10, 7).hex(), '8d8140010000c3')
    def test_family_room_inherits_area_clip_bounds(self):
        module=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Family Room.env'))
        self.assertEqual(sha256(module.__data__).hexdigest(),'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb')
        pointer=struct.unpack('<I',module.get_data(0x73e0+0xf0,4))[0]
        thunk=module.get_data(pointer-module.OPTIONAL_HEADER.ImageBase,6)
        self.assertEqual(thunk[:2],b'\xff\x25')
        imports={item.address:item.ordinal for lib in module.DIRECTORY_ENTRY_IMPORT for item in lib.imports}
        self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x4aeab0)

if __name__ == '__main__':
    unittest.main()
