import os, unittest
from pathlib import Path
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

# StatePerformLocomote::Execute (524f70), the random follow-up at 5267c3..5267f4: action 20
# (+3dc0 == 0x14) with trait 8 (+72c(this, 8)) below 25 becomes PickFrom3(0x17, 0x18, 0x18)
# and the body goes on to 5267fa; other actions jump to 526e8a (action 19 enters state 7).
# PickFrom3 (490a30) returns its first, second or third argument by (rand >> 2) % 3.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original game')
class State4AlternateActionEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'), fast_load=True)

    def code(self, start, end):
        return self.exe.get_data(start - 0x400000, end - start)

    def test_action20_branch(self):
        body = self.code(0x5267c3, 0x5267fa)
        self.assertEqual(body.hex(), '83bec03d0000140f85ba0600008b066a08568bceff902c07000083f8190f8da40600006a186a186a17e83fa2f6ff83c40c8986c03d0000')
        ins = [(i.address, i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(body, 0x5267c3)]
        self.assertIn((0x5267c3, 'cmp', 'dword ptr [esi + 0x3dc0], 0x14'), ins)
        self.assertIn((0x5267ca, 'jne', '0x526e8a'), ins)
        self.assertIn((0x5267dd, 'cmp', 'eax, 0x19'), ins)
        self.assertIn((0x5267ec, 'call', '0x490a30'), ins)
        self.assertIn((0x5267f4, 'mov', 'dword ptr [esi + 0x3dc0], eax'), ins)
        self.assertEqual(self.code(0x526e8a, 0x526e97).hex(), '83bec03d0000130f8563f9ffff')

    def test_pick_from3(self):
        self.assertEqual(self.code(0x490a30, 0x490a5b).hex(), 'ff15a8735a00c1f80299b903000000f7f983ea0074104a74084a750a8b44240cc38b442408c38b442404c3')


if __name__ == '__main__':
    unittest.main()
