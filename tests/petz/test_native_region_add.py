import hashlib
import os
from pathlib import Path
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeRegionAddTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').read_bytes()
        assert hashlib.sha256(raw).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(data=raw)

    def read(self, address, length):
        return self.pe.get_data(address - 0x400000, length)

    def test_complete_region_and_vector_bodies(self):
        for address, length, digest in [
            (0x47b240, 990, 'b4e30df03b1a432d9070e5d41b3786c1a16c8aa46130cbda48d455ad185a6f23'),
            (0x47b620, 144, '7fe1dbf31164b827a59c719cf3c99476e11af4fd07fe7fa3762f46512e4245b3'),
            (0x47b6b0, 131, '0432aa5fa6c933cfa74ed51dbd42b1187f77cd52267f2fdfb55e5e71f5cd2224'),
            (0x47b740, 194, 'b248084d8840dcf49606cc626eabd7892fca71d125eda1474c27fe170793cdde'),
            (0x47b960, 342, '6a7ed1d730efcb29c10f494578db83a234b4b14075a4fff5dfd95da374b053a1'),
            (0x47bac0, 137, '9984d37fe648fe9b7a725b929540407998229459f435136843a73b0f20956d23'),
            (0x4b9240, 173, 'a604addc72fbf69131c0a55b90d46f5583c54a474b8e5559e03196c5f6847716'),
            (0x4efa00, 86, '9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c'),
            (0x41b260, 72, 'd66bb980308d7f5c7d894d8faf0a66eff19c99ef524e7389ddb343272ae78ad2'),
        ]:
            self.assertEqual(hashlib.sha256(self.read(address, length)).hexdigest(), digest)

    def test_real_merge_recursion_two_shell_reads_and_trivial_row_destruction(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x47b240, 990), 0x47b240))
        calls = [i.op_str for i in instructions if i.mnemonic == 'call' and i.op_str.startswith('0x')]
        self.assertEqual(calls, ['0x47b740', '0x4b9240', '0x47b620', '0x4783f0', '0x4783f0',
                                 '0x519180', '0x519180', '0x47b6b0', '0x41b260', '0x47b240', '0x47b960'])
        self.assertEqual(self.read(0x519180, 3), bytes.fromhex('c20800'))


if __name__ == '__main__':
    unittest.main()
