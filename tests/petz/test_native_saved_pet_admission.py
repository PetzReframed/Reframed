from hashlib import sha256
import os
from pathlib import Path
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for native evidence')
class SavedPetAdmissionEvidence(unittest.TestCase):
    def test_peer_reaction_preserves_prelude_and_event19_default_arm(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'), fast_load=True)
        self.assertEqual(exe.get_dword_at_rva(0x5b88c0 - 0x400000 + 0x7d0), 0x502a20)
        self.assertEqual(sha256(exe.get_data(0x502a20 - 0x400000, 0xb76)).hexdigest(),
                         'af6d4b88e0f6f656ce734515ad34137f4b946bb989488e053f647deef576d4ac')
        table = exe.get_data(0x503564 - 0x400000, 47)
        self.assertEqual([i for i, arm in enumerate(table) if arm != 10],
                         [0, 1, 4, 38, 39, 40, 41, 43, 44, 46])
        self.assertEqual(exe.get_dword_at_rva(0x503538 - 0x400000 + table[19] * 4), 0x50351c)
        self.assertEqual(exe.get_dword_at_rva(0x503538 - 0x400000 + table[0] * 4), 0x502a8e)
        # Event0 chooses goal10/99 for a dependent,36/98 for self,
        # and33/98 for another pet. These are fixed priorities, not arg2.
        self.assertEqual(exe.get_data(0x502ae5 - 0x400000, 4), bytes.fromhex('6a636a0a'))
        self.assertEqual(exe.get_data(0x502b86 - 0x400000, 4), bytes.fromhex('6a626a24'))
        self.assertEqual(exe.get_data(0x502c35 - 0x400000, 4), bytes.fromhex('6a626a21'))

    def test_empty_utility_species_predicates_are_false(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'), fast_load=True)
        for slot in (0x14, 0x18):
            self.assertEqual(exe.get_dword_at_rva(0x5bbe20 - 0x400000 + slot), 0x4b2670)
        self.assertEqual(exe.get_data(0x4b2670 - 0x400000, 3), bytes.fromhex('32c0c3'))

    def test_bw_scalar_delete_uses_pet_body_reference_head_and_allocator(self):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Resource/Catz/B+W Shorthair.cat'
        self.assertEqual(sha256(path.read_bytes()).hexdigest(),
                         'a6347932404e9b704170e2cfc06146a2cd9166c4ce596b1fb76f117c5f1f6fa9')
        pe = pefile.PE(str(path), fast_load=True)
        pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
        self.assertEqual(pe.get_dword_at_rva(0x3b70), 0x10001510)
        self.assertEqual(pe.get_data(0x1510, 43), bytes.fromhex(
            '568bf1e8280000008d8ed84b0000ff15383a0010f644240801740a56ff15303a001083c4048bc65ec20400'))
        self.assertEqual(pe.get_data(0x1540, 6), bytes.fromhex('ff253c3a0010'))
        imports = {item.address: item.ordinal for entry in pe.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        self.assertEqual([imports[address] for address in [0x10003a30, 0x10003a38, 0x10003a3c]],
                         [5638, 1532, 1233])
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
        exports = {item.ordinal: item.address + exe.OPTIONAL_HEADER.ImageBase for item in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual([exports[ordinal] for ordinal in [5638, 1532, 1233]],
                         [0x463fe0, 0x4058d0, 0x4d0220])
