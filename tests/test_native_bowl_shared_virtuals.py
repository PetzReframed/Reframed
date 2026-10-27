"""Bowl modules import the same exe bodies as the brush for the slots a pet reaches while it eats."""

import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

BOWLS = ("Blue Dog Food Bowl", "Gray Dog Food Bowl", "Green Cat Food Bowl", "Red Cat Food Bowl",
         "Plate of Leftovers", "Brown Water Bowl", "White Water Bowl")
# ShiftSprite geometry, the head-draw hook +70 (48d230, as the brush), the bowl draw +74,
# and the carried-sprite class test +10 (4b2670) and grab hook +224 (4a88b0) shared with the brush.
EXPECTED = {0x10C: 0x47F510, 0x28: 0x420C10, 0x3C: 0x4A8180, 0x40: 0x4A82B0, 0x44: 0x420840, 0x48: 0x4207B0,
            0x70: 0x48D230, 0x74: 0x494F60, 0x10: 0x4B2670, 0x224: 0x4A88B0}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original bowl module evidence")
class NativeBowlSharedVirtualEvidenceTests(unittest.TestCase):
    def test_every_bowl_root_table_imports_the_shared_geometry_bodies(self):
        game = Path(os.environ["PETZ_GAME_DIR"])
        exe = pefile.PE(str(game / "Petz 5.exe"))
        exports = {e.ordinal: exe.OPTIONAL_HEADER.ImageBase + e.address for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        for name in BOWLS:
            module = pefile.PE(str(game / "Resource" / "Toyz" / f"{name}.toy"))
            base = module.OPTIONAL_HEADER.ImageBase
            iat = {s.address: s.ordinal for imp in module.DIRECTORY_ENTRY_IMPORT for s in imp.imports}
            for slot, body in EXPECTED.items():
                thunk = struct.unpack("<I", module.get_data(0x24B4 + slot, 4))[0]
                jump = next(disassembler.disasm(module.get_data(thunk - base, 6), thunk))
                self.assertEqual(jump.mnemonic, "jmp", (name, hex(slot)))
                entry = int(jump.op_str.split("[")[1].rstrip("]"), 16)
                self.assertEqual(exports[iat[entry]], body, (name, hex(slot)))


if __name__ == "__main__":
    unittest.main()
