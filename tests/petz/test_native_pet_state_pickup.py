import hashlib
import json
import os
from pathlib import Path
import re
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original modules required')
class PickupStateEvidence(unittest.TestCase):
    def test_complete_state_and_frame_event_helpers(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for address, size, digest in [
            (0x4fb880, 508, '8cb75fa7e5b15265ca73b0c8e5cd137260468ca43ec949373f708fb317389a42'),
            (0x47e620, 30, '2090f1acd56526d1b0fe6c40080f010090552ebc15cb1a3a45be014bc090371f'),
            (0x47e660, 30, '28a5e0dca16ea327813b2e7502d3bf0f4bd83eec3c1fe99f00fa6456002b17b4'),
            (0x4b55e0, 290, '7634851ac4e5c95b1c054246722625ba25f8c81a3c4cf2cd1bda442bc3272550'),
            (0x4b6b10, 177, '44ba61aecaf44510db51a44949b8a93e3455395fd9c5dd07bd9de1876a5d6e37'),
            (0x4b6bd0, 191, 'eace5a375032157195d8c9f26f268cf36db29ee165bbb7fdc8229670353059be'),
            (0x41b990, 359, 'be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58'),
            (0x49dc00, 12, 'f790ceb635b0b33f5408b6bd85c2a4a6b9209e036ebcac27fcefc1672d1eec22'),
            (0x4ba5a0, 6, '68804fa4e01cda3e9ecc46be5722b46a10827aac85ea819515e68797e53e840f'),
            (0x4b6c90, 578, '735d87e201f2b3474c363ed74edbf07ac9794527c8cf7f4951f51d0f8a97cc16'),
            (0x4f5d20, 350, 'cdb45ce600302b874d9d4c813f52f48cd2d2d7a8a3c16e0d2a47f243fbb75908'),
            (0x47f200, 403, 'b744a0c9bfae5b8eaff38b40455c23e66004aadde6f072b142b16de5b7ab9a25'),
            (0x47f3a0, 256, '65bb77e6aec45f9854984906298e251a254dae1b9555566646bbd5868d5abce4'),
            (0x454940, 290, '2ece86f02196a5b70e836b6340124cfe3b1c9bcd71aee22fddc8f905ba002791'),
            (0x454a70, 101, 'b47a42e3479ef15fe789d0b88db92caef0dd2d7cd12636226154a1d804f65e2b'),
            (0x420b60, 13, 'f6c048bbeb76cdab0726a2028d6011093e7528943a8f5044143332e3c7bdd3a0'),
            (0x420b80, 13, '6a0d581e7cba113593e3f7309b89ca967960e1810fa50f89f48f23c1042db65b'),
            (0x4cfdc0, 3, '3ad36c6eeda528589a7a06f48684d3318576059d93d51f445ab60d280620edc7'),
        ]:
            self.assertEqual(hashlib.sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<III', exe.get_data(0x5bdf3c - 0x400000, 12)), (0x575850, 0x4fb880, 0x4fb800))
        self.assertEqual(exe.get_data(0x4fb8e0 - 0x400000, 5), bytes.fromhex('6809020000'))
        self.assertEqual(exe.get_data(0x4fb90f - 0x400000, 4), bytes.fromhex('8d4c2410'))
        # A non-pet target's own +274(pet) after the attachment: each built toy's class body
        # (tests/petz/test_native_toy_shared_bodies.py pins them for the ball, chew, disc, doll, Plush and 3D modules).
        self.assertEqual(exe.get_data(0x4fba02 - 0x400000, 15), bytes.fromhex('8b8e1c4b0000568b11ff9274020000'))

    def test_canonical_pet_and_all32_breed_dependencies(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {x.ordinal: x.address + 0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        slots = [(0xc, 0x4cfdb0), (0xfc, 0x47f200), (0x104, 0x47f3a0),
                 (0x280, 0x420b60), (0x288, 0x420b80), (0x2b0, 0x4cfdc0),
                 (0x32c, 0x4b55e0), (0x318, 0x4b5130), (0x38c, 0x4b6b10), (0x390, 0x4b6bd0),
                 (0x394, 0x4b6c90), (0x738, 0x4f5d20), (0x8b4, 0x57d6a0),
                 (0x8c8, 0x57d5a0), (0x4a0, 0x4d35d0)]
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

    def test_character_candidate_predicate_and_noncharacter_classes(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        self.assertEqual(struct.unpack('<II', exe.get_data(0x5b154c - 0x400000, 8))[0], 0x49dc00)
        self.assertEqual(struct.unpack('<I', exe.get_data(0x5b7648 + 12 - 0x400000, 4))[0], 0x4cfdb0)
        for table in [0x5b5510, 0x5bbe20, 0x5b64c8, 0x5ba5c8, 0x5b0ac0,
                      0x5ab600, 0x5b0e28, 0x5ac3e8, 0x5bd990, 0x5bd63c,
                      0x5bc8ec, 0x5bcc40, 0x5bcf94, 0x5b9e98, 0x5bad18,
                      0x5bb3d8, 0x5b1998, 0x5ad5ac, 0x5b1d20, 0x5b2098, 0x5acb30]:
            self.assertEqual(struct.unpack('<I', exe.get_data(table + 12 - 0x400000, 4))[0], 0x4b2670)
