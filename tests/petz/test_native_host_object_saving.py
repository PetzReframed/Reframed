from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeHostObjectSavingTests(unittest.TestCase):
    def test_complete_save_snapshot_copy_append_and_eh(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        def read(a, n):
            at = pe.rva_offset(a - 0x400000, n)
            return pe.data[at:at+n]
        for start, end, digest in [
            (0x4c18d0, 0x4c1b8f, 'bc800d5b6d2b210782f352ef76acd6657f19fc0cfcd59e971839139f335edeef'),
            (0x4c0390, 0x4c0463, '26037a011aea0fc1bddea979c0c58172b7a2f205a2630802f3e7dee84e1d84bd'),
            (0x4c2490, 0x4c252f, '6e4deb2eacf89cf75db11c51e5209e7725149958c75606528db96e5eae576d72'),
            (0x4c26c0, 0x4c27ca, '9e5ad917f6736a8a09cbb911644e632f6e01f9aae2e14fff7887c475471963e3'),
        ]:
            self.assertEqual(sha256(read(start, end-start)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<III', read(0x5dddd0, 12)), (0x19930520, 3, 0x5dddf0))
        self.assertEqual(struct.unpack('<iIiIiI', read(0x5dddf0, 24)), (-1, 0x599ce0, 0, 0x599ceb, 1, 0x599cf6))
        self.assertEqual(read(0x5b68f4, 40), b"Host %s's ListSize\0\0Host %s's AlpoInfo\0\0")

    def test_known_toy_snapshot_slots_resolve_to_original_accessors(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {v.ordinal: v.address + 0x400000 for v in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name, rva in [('Cuckoo Clock', 0x24a0), ('White Pillow', 0x24fc),
                          ('Blue Pillow', 0x24fc), ('Wool Scratching Post', 0x249c),
                          ('Blue Dog Brush', 0x249c), ('Yellow Picture Frame', 0x249c),
                          ('Milk Bottle', 0x24dc), ('Bone', 0x24cc),
                          ('Rubber Star Ball', 0x249c), ('Yarn Ball', 0x34a0)]:
            module = pefile.PE(str(root / 'Resource' / 'Toyz' / (name + '.toy')))
            imports = {v.address: v.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for v in d.imports}
            for slot, expected in [(0x178, 0x420680), (0x28, 0x420c10), (0x18c, 0x4206c0)]:
                with self.subTest(toy=name, slot=slot):
                    target = struct.unpack('<I', module.get_data(rva + slot, 4))[0]
                    code = module.get_data(target - module.OPTIONAL_HEADER.ImageBase, 6)
                    self.assertEqual(code[:2], b'\xff\x25')
                    self.assertEqual(exports[imports[struct.unpack('<I', code[2:])[0]]], expected)
        for table in [0x5b0e28, 0x5ac3e8]:
            for slot, target in [(0x178, 0x420680), (0x28, 0x420c10), (0x18c, 0x4206c0)]:
                self.assertEqual(struct.unpack('<I', exe.get_data(table + slot - 0x400000, 4))[0], target)
        self.assertEqual(exe.get_data(0x420680 - 0x400000, 7), bytes.fromhex('8a816a360000c3'))
        self.assertEqual(exe.get_data(0x4206c0 - 0x400000, 14), bytes.fromhex('8b4424048b8481c43a0000c20400'))
        self.assertEqual(exe.get_data(0x420c10 - 0x400000, 7), bytes.fromhex('8d8140010000c3'))
