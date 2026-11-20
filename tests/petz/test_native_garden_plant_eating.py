"""Read-only original-byte evidence that no pet eats a garden plant.

A rooted seed (Sprite_Seed) has its own Eat (4a2540) and the Flowers module's
flower is a Sprite_Bowl with its own eat offset, but neither is ever chosen as
food:

- The only call through a sprite's +254 (Eat) in Petz 5.exe and all 392
  modules is State 37 StateEatDrinkFromBowl (4fe2aa, in 4fe020..4fe535).
- State 37 is entered through Pet +680 (EatDrinkFromBowl1, 4f41c0), and the
  only +680 call is Plan 24 PlanEatDrinkFromBowl (5590ca).
- Plan 24 is chosen only by GoalEat::Execute (53c866 writes 0x18 to the
  token's plan, +44).
- GoalEat's food comes from its filter: a supplied target needs adjective 12
  above 50 (53c1ad..53c1b7 compares +18c(12) with 0x32 and refuses at or
  below), and with no target FindSomethingToEat (4fef80) searches for
  adjective 12 at least 50 (triplets 12,1,0x32). The plush toys' goal 7 takes
  FindAFoodProp's (+834) result, adjective 12 of 100 or at least 50.
- The seed packs set adjective 12 = 1 and the flower 12 = 0
  (tests/petz/test_native_garden_toys.py pins those bodies); no seed or bowl body
  writes an adjective afterwards.
"""

import glob
import os
from hashlib import sha256
from pathlib import Path
import re
import unittest

import capstone
import pefile

EXE_SHA256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
PATTERNS = {
    "eat": r"call dword ptr \[e[a-z]{2} \+ 0x254\]",
    "enter37": r"call dword ptr \[e[a-z]{2} \+ 0x680\]",
    "plan24": r"mov dword ptr \[e[a-z]{2} \+ 0x44\], 0x18",
}


def scan(path):
    pe = pefile.PE(str(path), fast_load=True)
    image, base = pe.get_memory_mapped_image(), pe.OPTIONAL_HEADER.ImageBase
    disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
    disassembler.skipdata = True
    hits = {key: [] for key in PATTERNS}
    for section in pe.sections:
        if not section.Characteristics & 0x20000000:
            continue
        code = image[section.VirtualAddress:section.VirtualAddress + section.Misc_VirtualSize]
        for instruction in disassembler.disasm(code, base + section.VirtualAddress):
            text = f"{instruction.mnemonic} {instruction.op_str}"
            for key, pattern in PATTERNS.items():
                if re.fullmatch(pattern, text):
                    hits[key].append(instruction.address)
    return hits, pe, image, base


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plant-eating evidence")
class NativeGardenPlantEatingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(os.environ["PETZ_GAME_DIR"])
        exe = cls.game / "Petz 5.exe"
        if sha256(exe.read_bytes()).hexdigest() != EXE_SHA256:
            raise AssertionError("Plant-eating evidence requires the verified original executable")
        cls.hits, pe, cls.image, cls.base = scan(exe)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def code(self, start, end):
        return [f"{i.mnemonic} {i.op_str}" for i in
                self.disassembler.disasm(self.image[start - self.base:end - self.base], start)]

    def test_eat_state_and_plan_are_single_sites_in_the_executable(self):
        self.assertEqual(self.hits["eat"], [0x4FE2AA])
        self.assertEqual(self.hits["enter37"], [0x5590CA])
        self.assertEqual(self.hits["plan24"], [0x53C866])
        self.assertTrue(0x4FE020 <= 0x4FE2AA < 0x4FE535)
        self.assertTrue(0x558DA0 <= 0x5590CA < 0x55933F)
        self.assertTrue(0x53C5F0 <= 0x53C866 < 0x53C5F0 + 727)

    def test_no_module_eats_enters_state_37_or_chooses_plan_24(self):
        modules = [p for p in glob.glob(str(self.game / "Resource" / "**" / "*"), recursive=True)
                   if re.search(r"\.(toy|dog|cat|env|clo)$", p, re.I)]
        self.assertEqual(len(modules), 392)
        for module in modules:
            hits = scan(module)[0]
            self.assertEqual(hits, {key: [] for key in PATTERNS}, os.path.basename(module))

    def test_goal_eat_food_needs_adjective_12_of_about_50(self):
        self.assertEqual(self.code(0x53C1AD, 0x53C1C0), ["push 0xc", "mov ecx, ebx", "call dword ptr [eax + 0x18c]",
                                                          "cmp eax, 0x32", "jle 0x53c3a5"])
        self.assertEqual(self.code(0x53C339, 0x53C33F), ["call dword ptr [edx + 0x4e0]"])
        search = self.code(0x4FEF80, 0x4FF03F)
        for start in (i for i, text in enumerate(search) if text == "push 0x32"):
            self.assertEqual(search[start:start + 3], ["push 0x32", "push 1", "push 0xc"])
        self.assertEqual(sum(text == "push 0x32" for text in search), 4)
        self.assertEqual(sum(text.endswith("+ 0x380]") for text in search), 4)


if __name__ == "__main__":
    unittest.main()
