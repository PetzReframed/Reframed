import json
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile


# Pet +bc is SupressNextAutoTransition (480a60), not ResetAllLayeredActions
# (480620, Pet +b0). BounceDock's aligned prediction (57e0f0), Plan61 nudged
# (561bc0) and the action state's peer reset (527ef9) all call +84(2,5) then
# +bc before queueing an action, so that action plays without the automatic
# transition prefix.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original modules required')
class SuppressAutoTransitionRouteEvidence(unittest.TestCase):
    def test_pet_slots_bodies_and_all32_breed_bindings(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        read = lambda address, size: exe.get_data(address - 0x400000, size)
        self.assertEqual(read(0x480a60, 8), bytes.fromhex('c6811530000001c3'))
        self.assertEqual(read(0x480620, 5), bytes.fromhex('568bf15733'))
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            self.assertEqual(struct.unpack('<I', read(table + 0xbc, 4))[0], 0x480a60)
            self.assertEqual(struct.unpack('<I', read(table + 0xb0, 4))[0], 0x480620)
        exports = {x.ordinal: x.address + 0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        catalog = (Path(__file__).parents[2] / 'web/petz/native-breed-startup-values.js').read_text()
        rows = [json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}', catalog)]
        self.assertEqual(len(rows), 32)
        for row in rows:
            module = pefile.PE(str(root / 'Resource' / ('Catz' if row['name'].endswith('.cat') else 'Dogz') / row['name']))
            imports = {x.address: x.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports}
            pointer = struct.unpack('<I', module.get_data(row['vtableRva'] + 0xbc, 4))[0]
            code = module.get_data(pointer - 0x10000000, 6)
            self.assertEqual(code[:2], b'\xff\x25')
            self.assertEqual(exports[imports[struct.unpack('<I', code[2:])[0]]], 0x480a60)

    def test_reset_then_suppress_call_sites(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        for start, size, reset, suppress in [
            (0x57e138, 0x18, 0x57e140, 0x57e14a),
            (0x527ef9, 0x20, 0x527f05, 0x527f13),
            (0x561c30, 0x18, 0x561c38, 0x561c42),
        ]:
            code = {i.address: (i.mnemonic, i.op_str) for i in disassembler.disasm(exe.get_data(start - 0x400000, size), start)}
            self.assertEqual(code[reset][0], 'call')
            self.assertTrue(code[reset][1].endswith('+ 0x84]'), code[reset])
            self.assertEqual(code[suppress][0], 'call')
            self.assertTrue(code[suppress][1].endswith('+ 0xbc]'), code[suppress])
            pushes = [code[a] for a in sorted(code) if a < reset and code[a][0] == 'push']
            self.assertEqual(pushes[-2:], [('push', '5'), ('push', '2')])


if __name__ == '__main__':
    unittest.main()
