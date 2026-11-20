import hashlib
import json
import os
from pathlib import Path
import re
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original modules required')
class ScriptSpriteCloneEvidence(unittest.TestCase):
    def test_complete_bodies_and_reference_tables(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for address, size, digest in [
            (0x47c550, 118, '4634aefaa9f8ea044253debf26109d78acdb847e38c9bc96ac573ce7d23c8264'),
            (0x47c5d0, 13, 'afbf02f7e36fd5cb17d59c6fa23a81bc4ad2291e266cd288215834c805b10ee6'),
            (0x47c5e0, 911, '42a9b46d4da5d2f5e873315955345f450aacf9f74111b6cb7cdd2131ce34b346'),
            (0x48ce20, 471, '62176d5228e2cccbf83ce0f247a8563d576e9aec6efeba14418a16b885ce7c8d'),
            (0x48d360, 196, '70ccf557365fa97587aeb5c6be6dc941ea2eac7c5a1a9dc6dc35a570c9536c2a'),
            (0x47b910, 66, '8b3b5c9fb4f4f12d08728e6fc6a2474740176c2ff1cc2b5aa7dccce182bc65ac'),
            (0x4ca750, 181, 'b518e5431b271ee604a7889b923330df3421d8884685a221bab77a446afa35e0'),
            (0x49f220, 40, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'),
            (0x45aca0, 115, '276b09357938350dc81b045c0910b2b778c19b75d31825a312dfee30b67caabb'),
            (0x47c000, 41, '26c539839ec5e580e9fd14c2b44df17105917abf677eec53f57719b44aa09d06'),
            (0x4058d0, 111, 'f9c83992319f5c3406a50b0a2d953744ca4ccf95e1fca13a301c5a1e7346d947'),
        ]:
            self.assertEqual(hashlib.sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        for table in [0x5aa8d0, 0x5aa8e4]:
            self.assertEqual(struct.unpack('<II', exe.get_data(table - 0x400000, 8)), (0x406470, 0x403300))
            if table == 0x5aa8d0:
                self.assertEqual(struct.unpack('<I', exe.get_data(table + 8 - 0x400000, 4))[0], 0x4929b0)
            self.assertEqual(struct.unpack('<I', exe.get_data(table + 12 - 0x400000, 4))[0], 0x4098f0)
        self.assertEqual(struct.unpack('<I', exe.get_data(0x5aa794 - 0x400000, 4))[0], 0x47c000)

    def test_canonical_pet_and_all32_breed_bindings(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {x.ordinal: x.address + 0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        slots = [(0x7c, 0x47c550), (0x80, 0x47c5d0)]
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            for slot, target in slots:
                self.assertEqual(struct.unpack('<I', exe.get_data(table + slot - 0x400000, 4))[0], target)
        catalog = (Path(__file__).parents[2] / 'web/petz/native-breed-startup-values.js').read_text()
        rows = [json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}', catalog)]
        self.assertEqual(len(rows), 32)
        for row in rows:
            module = pefile.PE(str(root / 'Resource' / ('Catz' if row['name'].endswith('.cat') else 'Dogz') / row['name']))
            imports = {x.address: x.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports}
            for slot, target in slots:
                pointer = struct.unpack('<I', module.get_data(row['vtableRva'] + slot, 4))[0]
                code = module.get_data(pointer - 0x10000000, 6)
                self.assertEqual(code[:2], b'\xff\x25')
                self.assertEqual(exports[imports[struct.unpack('<I', code[2:])[0]]], target)
