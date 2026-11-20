import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class EatFilterEvidence(unittest.TestCase):
    def test_complete_body_switch_descriptor_and_weight_constant(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: image.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x53c040, 1451)).hexdigest(),
                         'a6a5b6bdf468581ca298ed41dce7d1e25b7129456bceec901b4140c3ac3b3020')
        self.assertEqual(struct.unpack('<I', read(0x5be27c + 12, 4))[0], 0x53c040)
        self.assertEqual(struct.unpack('<d', read(0x5aa3a8, 8))[0], 10.0)
        self.assertEqual([i + 3 for i, value in enumerate(read(0x53c5d8, 19)) if value == 0],
                         [3, 5, 6, 19, 21])

    def test_known_food_asks_the_owner_pet_slot_4dc(self):
        # 53c524..53c52f: owner (esi) +4dc with the first target's sprite; every pet table holds
        # PetSprite::MeetFoodFinickinessRequirement (4fea20), the breed modules through their import.
        root = Path(os.environ['PETZ_GAME_DIR'])
        image = pefile.PE(str(root / 'Petz 5.exe'))
        self.assertEqual(image.get_data(0x53c524 - 0x400000, 11).hex(), '8b16508bceff92dc040000')
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            self.assertEqual(struct.unpack('<I', image.get_data(table + 0x4dc - 0x400000, 4))[0], 0x4fea20)
        exports = {item.ordinal: 0x400000 + item.address for item in image.DIRECTORY_ENTRY_EXPORT.symbols}
        module = pefile.PE(str(root / 'Resource/Catz/Alley Cat.cat'))
        imports = {item.address: item.ordinal for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        pointer, = struct.unpack('<I', module.get_data(0x3d20 + 0x4dc, 4))
        thunk = module.get_data(pointer - 0x10000000, 6)
        self.assertEqual(thunk[:2], bytes.fromhex('ff25'))
        self.assertEqual(exports[imports[struct.unpack('<I', thunk[2:])[0]]], 0x4fea20)
