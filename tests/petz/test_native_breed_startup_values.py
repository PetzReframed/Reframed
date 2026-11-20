"""Independent PE/Capstone audit of every supported shipped concrete breed module."""
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBreedStartupValuesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source = Path('web/petz/native-breed-startup-values.js').read_text()
        cls.rows = json.loads(source.split('Object.freeze(', 1)[1].split('.map(row', 1)[0])
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        assert sha256(cls.exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exports = {x.ordinal: (x.name, x.address + 0x400000) for x in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.dis = Cs(CS_ARCH_X86, CS_MODE_32)
    def modules(self):
        for row in self.rows:
            path = Path(os.environ['PETZ_GAME_DIR']) / 'Resource' / ('Catz' if row['name'].endswith('.cat') else 'Dogz') / row['name']
            yield row, pefile.PE(str(path)), path.read_bytes()
    def test_all32_complete_module_hashes_getsprite_vtables_and_full_virtual_bodies(self):
        self.assertEqual(len(self.rows), 32)
        for row, pe, original in self.modules():
            with self.subTest(module=row['name']):
                self.assertEqual(sha256(original).hexdigest(), row['sha256'])
                self.assertEqual(pe.OPTIONAL_HEADER.ImageBase, 0x10000000)
                export = next(x for x in pe.DIRECTORY_ENTRY_EXPORT.symbols if x.name == b'GetSprite')
                self.assertEqual(export.address, row['getSpriteRva'])
                instructions = list(self.dis.disasm(pe.get_data(export.address, 500), export.address + 0x10000000))
                table = next(int(x.op_str.split(', ')[1], 16) for x in instructions if x.mnemonic == 'mov' and x.op_str.startswith('dword ptr [esi], 0x'))
                self.assertEqual(table, row['vtableRva'] + 0x10000000)
                self.assertEqual(struct.unpack('<I', pe.get_data(row['vtableRva'] + 0x46c, 4))[0], row['bodyRva'] + 0x10000000)
                body = pe.get_data(row['bodyRva'], row['bodySize'])
                self.assertEqual(sha256(body).hexdigest(), row['bodySha256'])
                self.assertEqual(body[-1], 0xc3)
                if row['kind'] == 'noop': self.assertEqual(body, b'\xc3')
    def test_verified_imports_chance_and_personality_thunks(self):
        self.assertEqual(self.exports[6832], (b'?rand2@@YAHHH@Z', 0x490bc0))
        for row, pe, _original in self.modules():
            imports = {x.address: x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
            for slot, target in [(0x2b8, 0x420b90), (0x2ec, 0x4cfde0)]:
                with self.subTest(module=row['name'], slot=slot):
                    address = struct.unpack('<I', pe.get_data(row['vtableRva'] + slot, 4))[0]
                    thunk = pe.get_data(address - 0x10000000, 6)
                    self.assertEqual(thunk[:2], b'\xff\x25')
                    ordinal = imports[struct.unpack('<I', thunk[2:])[0]]
                    self.assertEqual(self.exports[ordinal][1], target)
            if row['kind'] not in ('noop', 'bunny'):
                body = pe.get_data(row['bodyRva'], row['bodySize'])
                rand_imports = [struct.pack('<I', address) for address, ordinal in imports.items() if ordinal == 6832]
                self.assertTrue(any(address in body for address in rand_imports), row['name'])
    def test_rng_shift_and_range_arithmetic_in_imported_executable_bodies(self):
        def read(address, length): return self.exe.get_data(address - 0x400000, length)
        self.assertEqual(read(0x490bd5, 9), bytes.fromhex('ff15a8735a00c1f802'))
        self.assertEqual(read(0x490bdf, 7), bytes.fromhex('46f7fe8bc203c7'))
        self.assertEqual(read(0x420b90, 9), bytes.fromhex('ff15a8735a00c1f802'))
        self.assertEqual(read(0x420ba7, 8), bytes.fromhex('3bd10f9cc0c20400'))

if __name__ == '__main__': unittest.main()
