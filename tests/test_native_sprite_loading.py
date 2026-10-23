import hashlib
import os
from pathlib import Path
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeSpriteLoadingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        cls.pe = pefile.PE(data=raw)

    def read(self, address, length):
        return self.pe.get_data(address - 0x400000, length)

    def test_complete_constructor_destructor_and_loader(self):
        for address, length, digest in [
            (0x43a7d0, 85, "cdbd8af1baddc665b3db64c0058e4f09c951011628ebb4d1578c5afacf993f24"),
            (0x43a830, 146, "0afde00f46ea789e82cbe20671069530acf823e2d28c4095dc8c4be3becaf5ae"),
            (0x43b040, 453, "724f91c01ad3ea3b7ecb5717e492c55fa8ee4128f846963bc9080d708cb55a24"),
        ]:
            self.assertEqual(hashlib.sha256(self.read(address, length)).hexdigest(), digest)
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x43b040, 453), 0x43b040))
        self.assertEqual([i.op_str for i in instructions if i.mnemonic == "call"],
                         ["0x463fe0", "0x463fe0", "0x463fe0", "0x463ff0", "0x463ff0",
                          "0x43b890", "0x48ad00", "0x463ff0"])

    def test_frame_copy_is_forward_six_dwords_and_growth_frees_old_storage(self):
        self.assertEqual(self.read(0x43b8ad, 19).hex(), "b90600000083c01883c2184bf3a575ec5f5e5b")
        self.assertEqual(self.read(0x48ad0b, 15).hex(), "50e8cf92fdff83c404c70600000000")
        # Destructor ErrorType cleanup releases the vector embedded at+18.
        cleanup = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x595ad0, 11), 0x595ad0))
        self.assertEqual([(i.mnemonic, i.op_str) for i in cleanup],
                         [("mov", "ecx, dword ptr [ebp - 0x10]"), ("add", "ecx, 0x18"), ("jmp", "0x482160")])


if __name__ == "__main__":
    unittest.main()
