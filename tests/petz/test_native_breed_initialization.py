import json
import os
from pathlib import Path
import struct
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as breed_evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original modules')
class NativeBreedInitializationEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        breed_evidence.NativeBreedStartupValuesTests.setUpClass()
        cls.audit = breed_evidence.NativeBreedStartupValuesTests()
        source = Path('web/petz/native-breed-initialization-evidence.js').read_text()
        cls.rows = json.loads(source.split('Object.freeze(', 1)[1].split('.map(row', 1)[0])

    def test_all32_native_prefixes_imports_and_exact_path_bytes(self):
        self.assertEqual(len(self.rows), 32)
        for breed, pe, _ in self.audit.modules():
            row = next(r for r in self.rows if r['name'] == breed['name'])
            imports = {x.address: self.audit.exports.get(x.ordinal)
                       for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
            with self.subTest(breed=breed['name']):
                for kind, slot in [('normal', 0x468), ('alternate', 0x464)]:
                    rva = struct.unpack('<I', pe.get_data(breed['vtableRva'] + slot, 4))[0] - 0x10000000
                    self.assertEqual(rva, row[kind + 'Rva'])
                    body = pe.get_data(rva, row[kind + 'PrefixSize'])
                    self.assertEqual(sha256(body).hexdigest(), row[kind + 'PrefixSha256'])
                    ins = list(self.audit.dis.disasm(body, rva + 0x10000000))
                    if kind == 'alternate' and row['alternateKind'] == 'noop':
                        self.assertEqual(ins[0].mnemonic, 'jmp')
                        self.assertEqual(imports[int(ins[0].op_str[11:-1], 16)][1], 0x4cfdc0)
                        self.assertEqual(self.audit.exe.get_data(0xcfdc0, 3), bytes.fromhex('c21000'))
                        continue
                    calls = [i for i in ins if i.mnemonic == 'call']
                    self.assertEqual(len(calls), 1)
                    self.assertEqual(imports[int(calls[0].op_str[11:-1], 16)][1], 0x4d1a50)
                    paths = []
                    for i in ins:
                        if i.mnemonic == 'push' and i.op_str.startswith('0x1000'):
                            text = pe.get_string_at_rva(int(i.op_str, 16) - 0x10000000)
                            if text.startswith(b'\\'):
                                paths.append(text.decode('ascii'))
                    expected = [row['breedScript'], row['primaryScript']] if kind == 'normal' else [row['alternateBreedScript'], row['alternatePrimaryScript']]
                    if kind == 'normal' or row['alternateKind'] == 'fixed':
                        expected.append(row['lnz'])
                        self.assertIn(('push', hex(row['ratio'])), [(i.mnemonic, i.op_str) for i in ins])
                    else:
                        self.assertIn(('and', 'eax, 0x64'), [(i.mnemonic, i.op_str) for i in ins])
                    self.assertEqual(paths, expected)
                    self.assertIn(('push', str(row['species'])), [(i.mnemonic, i.op_str) for i in ins])
                # This is BannerAble banner loading, not a separate AI behavior
                # interpreter. Bind the actual embedded receiver's virtual8.
                target = struct.unpack('<I', pe.get_data(breed['vtableRva'] - 0x44 + 8, 4))[0] - 0x10000000
                thunk = pe.get_data(target, 6)
                self.assertEqual(thunk[:2], b'\xff\x25')
                self.assertEqual(imports[struct.unpack('<I', thunk[2:])[0]][1], 0x4b3af0)
                prefix_end = row['normalRva'] + row['normalPrefixSize']
                tail = list(self.audit.dis.disasm(pe.get_data(prefix_end, 100), 0x10000000 + prefix_end))
                paths = []
                for instruction in tail:
                    if instruction.mnemonic == 'push' and instruction.op_str.startswith('0x1000'):
                        text = pe.get_string_at_rva(int(instruction.op_str, 16) - 0x10000000)
                        if text.lower().endswith(b'.txt'):
                            paths.append(text.decode('ascii'))
                self.assertEqual(paths, row['events'])
                if len(paths) == 2:
                    self.assertTrue(any(i.mnemonic == 'mov' and 'byte ptr [' in i.op_str and '+ 0x30]' in i.op_str for i in tail))

    def test_poodle_normal_does_not_randomize_or_select_raw_entry(self):
        row = next(r for r in self.rows if r['name'] == 'Poodle.dog')
        self.assertEqual(row['lnz'], r'\PtzFiles\dog\pd\pd.lnz')
        self.assertEqual(row['alternateKind'], 'noop')
