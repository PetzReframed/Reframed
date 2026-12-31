"""Compare the causes of a cry and the voice off the floor on the Babyz pages with a supplied Babyz installation.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_cry_causes`. Each case decodes the
instructions at the addresses that `web/babyz/entry-playback.mjs`, `babyz/feeding.md#the-bottle-and-the-cry` and
`babyz/autonomous-play.md#the-voice-off-the-floor` cite, so a different build fails instead of passing silently.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
# The Milk Bottle module's image base and the vtable its GetSprite installs.
MILK_BASE = 0x10000000
MILK_VTABLE = 0x100025f0
TALK = "dword ptr [edx + 0x524]"
CRY = "dword ptr [edx + 0x878]"


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the causes of a cry.")
class InstalledCryCauseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size, pe=None, base=IMAGE_BASE):
        pe = pe or self.exe
        offset = pe.rva_offset(address - base, size)
        return pe.data[offset:offset + size]

    def same(self, rows, pe=None, base=IMAGE_BASE):
        """Each (address, mnemonic, operands) row decodes as written."""
        found = []
        for address, *_ in rows:
            instruction = next(self.decoder.disasm(self.read(address, 15, pe, base), address))
            found.append((address, instruction.mnemonic, instruction.op_str))
        self.assertEqual(found, [tuple(row) for row in rows])

    def slot(self, table, offset, pe=None, base=IMAGE_BASE):
        return struct.unpack("<I", self.read(table + offset, 4, pe, base))[0]

    def test_baby_slots_and_the_vocalization_in_every_update(self):
        # GetWordConceptIndex, SetFreeToAutoLook, SetFreeToAutoTalk, HandleVocalization, HandleCrying,
        # GotWhatIAmCryingAbout, SetWhatICurrentlyWant, GotWhatICurrentlyWant, ReachOutForCursorHeldSprite1,
        # GetBabyBiorhythm2, SetCryingStage and IsThisSpriteComforting.
        for offset, target in ((0x240, 0x40f570), (0x514, 0x5db136), (0x524, 0x5db168), (0x59c, 0x434098),
                               (0x5e4, 0x52efbe), (0x5ec, 0x52fa4d), (0x608, 0x52fbd0), (0x610, 0x52fc56),
                               (0x818, 0x52cf9c), (0x84c, 0x52dc30), (0x878, 0x52ec68), (0x9d0, 0x52fc6e)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # RunUpdate calls the voice after recognition, the environment and the face.
        # Interaction, care, event handling, goals and the state can then queue a sound for the next turn.
        self.same([(0x58807a, "call", "dword ptr [edx + 0x79c]"), (0x588098, "call", "dword ptr [edx + 0x688]"),
                   (0x5880b6, "call", "dword ptr [edx + 0x6a0]"), (0x5880d4, "call", "dword ptr [edx + 0x59c]"),
                   (0x5880f2, "call", "dword ptr [edx + 0x790]"), (0x588110, "call", "dword ptr [edx + 0x698]"),
                   (0x58812e, "call", "dword ptr [edx + 0x69c]"), (0x58814c, "call", "dword ptr [edx + 0x694]"),
                   (0x58816a, "call", "dword ptr [edx + 0x8a0]"), (0x5881a7, "call", "dword ptr [edx + 0x14]"),
                   (0x5881df, "call", "dword ptr [edx + 0x10]")])
        # SetWhatICurrentlyWant keeps the concept, the strength and the shell frame, and marks drama variable 4.
        self.same([(0x52fbdd, "mov", "dword ptr [eax + 0x74cc], ecx"),
                   (0x52fbe9, "mov", "dword ptr [edx + 0x74d0], eax"),
                   (0x52fbfe, "mov", "dword ptr [ecx + 0x74d4], eax"), (0x52fc04, "push", "4")])

    def test_the_milk_bottle_has_concept_108(self):
        # The Sprite_Milk constructor sets field 0x3e08 to 108, milkBottle, which GetWordConceptIndex returns.
        self.same([(0x69ffd0, "mov", "dword ptr [edx + 0x3e08], 0x6c"),
                   (0x40f57a, "mov", "eax, dword ptr [eax + 0x3e08]")])
        # The module's GetSprite calls that constructor through its import, then installs its vtable, whose slot +0x240
        # jumps through the import of AlpoSprite::GetWordConceptIndex.
        import pefile
        path = Path(GAME_DIR) / "Resource/Toyz/Milk Bottle.toy"
        milk = PeFile(path)
        self.same([(0x100013f3, "call", "dword ptr [0x10002268]"), (0x100013ff, "mov", "dword ptr [esi], 0x100025f0")],
                  milk, MILK_BASE)
        self.assertEqual(self.slot(MILK_VTABLE, 0x240, milk, MILK_BASE), 0x10001af2)
        self.same([(0x10001af2, "jmp", "dword ptr [0x10002000]")], milk, MILK_BASE)
        module = pefile.PE(str(path))
        imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        self.assertEqual(imports[0x10002000], b"?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ")
        self.assertEqual(imports[0x10002268], b"??0Sprite_Milk@@QAE@XZ")

    def test_the_suckle_state_ends_a_cry_and_starts_one_for_the_bottle(self):
        # Each update takes the freedom to talk. The entry, when the second argument is set, gets what a cry about the
        # bottle's concept is about, or clears a want of it, and every path ends the cry with SetCryingStage(-1, -1).
        self.same([(0x58acef, "push", "0"), (0x58acf9, "call", TALK),
                   (0x58ad6a, "mov", "edx, dword ptr [ebp + 0xc]"), (0x58ad75, "je", "0x58afa4"),
                   (0x58af0f, "call", "dword ptr [edx + 0x240]"), (0x58af35, "call", "dword ptr [edx + 0x5ec]"),
                   (0x58af66, "call", "dword ptr [edx + 0x240]"), (0x58af8c, "call", "dword ptr [edx + 0x610]"),
                   (0x58af92, "push", "-1"), (0x58af94, "push", "-1"), (0x58af9e, "call", CRY)])
        # The exit, when the third argument is set, frees the baby to talk. Below fullness 10, or below 30 at a
        # percentChance(30), it wants the bottle with strength 100 and cries about the bottle's concept.
        self.same([(0x58afa4, "mov", "eax, dword ptr [ebp + 0x10]"), (0x58afae, "je", "0x58b294"),
                   (0x58afb4, "push", "1"), (0x58afbe, "call", TALK), (0x58b0cd, "call", "dword ptr [eax + 0x84c]"),
                   (0x58b0d6, "cmp", "dword ptr [ebp - 0x18], 0xa"), (0x58b0dc, "cmp", "dword ptr [ebp - 0x18], 0x1e"),
                   (0x58b0f9, "cmp", "edx, 0x1e"), (0x58b127, "push", "0x64"),
                   (0x58b137, "call", "dword ptr [edx + 0x240]"), (0x58b146, "call", "dword ptr [edx + 0x608]"),
                   (0x58b175, "call", "dword ptr [edx + 0x240]"), (0x58b17c, "push", "0"), (0x58b186, "call", CRY)])

    def test_the_states_give_and_take_the_freedom_to_talk(self):
        # The crib: each update takes it from a baby asleep, byte 0x760c, and gives it to one awake; starting action
        # 628 takes it and leaving 628 for 577 gives it; the exit gives it.
        self.same([(0x5c846e, "mov", "cl, byte ptr [eax + 0x760c]"), (0x5c8476, "je", "0x5c84c5"),
                   (0x5c8488, "push", "0"), (0x5c8492, "call", TALK), (0x5c84d5, "push", "1"), (0x5c84df, "call", TALK),
                   (0x5c8a36, "mov", "dword ptr [ecx + 0x5420], 0x274"), (0x5c8a40, "push", "0"),
                   (0x5c8a4a, "call", "dword ptr [eax + 0x524]"), (0x5c8a9b, "mov", "dword ptr [ecx + 0x5420], 0x241"),
                   (0x5c8aa5, "push", "1"), (0x5c8aaf, "call", "dword ptr [eax + 0x524]"),
                   (0x5c8174, "push", "1"), (0x5c817e, "call", TALK)])
        # Sleep on the floor, state 43, in the same way, and its exit.
        self.same([(0x564c7d, "mov", "cl, byte ptr [eax + 0x760c]"), (0x564c85, "je", "0x564cd4"),
                   (0x564c97, "push", "0"), (0x564ca1, "call", TALK), (0x564ce4, "push", "1"), (0x564cee, "call", TALK),
                   (0x564c63, "push", "1"), (0x564c6d, "call", TALK)])
        # State 23, fed from the hand, takes it at its entry and gives it at its exit. State 25 gives it at its exit.
        self.same([(0x59e93d, "push", "0"), (0x59e947, "call", TALK), (0x59eaec, "push", "1"), (0x59eaf6, "call", TALK),
                   (0x5c5749, "push", "1"), (0x5c5753, "call", TALK)])
        # Each update of the held state gives it at a held sleep level of 60 or below.
        self.same([(0x53a716, "cmp", "dword ptr [edx + 0x4730], 0x3c"), (0x53a71d, "setle", "al"),
                   (0x53a729, "call", TALK)])

    def test_the_reach_and_the_high_chair_draw_once_for_a_cry(self):
        # Plan 29: step 0 clears byte 0x8c of the plan token after the reach; past 7 seconds step 1 sets it and, for a
        # sprite with a concept, cries at 50 percent when the sprite comforts the baby and 20 otherwise. A concept of -1
        # draws rand2(2, 4) at a percentChance(50), else rand2(3, 10). The plan fails after 10 seconds.
        self.same([(0x573529, "call", "dword ptr [edx + 0x818]"), (0x573532, "mov", "byte ptr [eax + 0x8c], 0"),
                   (0x573541, "cmp", "dword ptr [ecx + 0x3c], 7"), (0x573545, "jle", "0x573793"),
                   (0x573550, "mov", "al, byte ptr [edx + 0x8c]"), (0x573558, "jne", "0x573793"),
                   (0x573561, "mov", "byte ptr [ecx + 0x8c], 1"), (0x57358e, "call", "dword ptr [eax + 0x240]"),
                   (0x573594, "cmp", "eax, -1"), (0x5735b8, "call", "dword ptr [edx + 0x9d0]"),
                   (0x5735c7, "and", "eax, 0x1e"), (0x5735ca, "add", "eax, 0x14"), (0x57362f, "call", CRY),
                   (0x57364d, "cmp", "edx, 0x32"), (0x57365c, "push", "4"), (0x57365e, "push", "2"),
                   (0x573660, "call", "0x4f9165"), (0x573670, "push", "0xa"), (0x573672, "push", "3"),
                   (0x573674, "call", "0x4f9165"), (0x573796, "cmp", "dword ptr [edx + 0x3c], 0xa")])
        # Plan 15's steps 48 and 49 do the same for an offered sprite, by the seconds of the step.
        self.same([(0x56dcd8, "call", "dword ptr [edx + 0x514]"), (0x56dcf9, "call", "dword ptr [edx + 0x818]"),
                   (0x56dd02, "mov", "byte ptr [eax + 0x8c], 0"), (0x56dd11, "cmp", "dword ptr [ecx + 0x40], 7"),
                   (0x56dd31, "mov", "byte ptr [ecx + 0x8c], 1"), (0x56dd64, "cmp", "eax, -1"),
                   (0x56dd88, "call", "dword ptr [edx + 0x9d0]"), (0x56dd97, "and", "eax, 0x1e"),
                   (0x56dd9a, "add", "eax, 0x14"), (0x56ddff, "call", CRY)])
        # The tug of the hand and the seek for a wanted sprite.
        self.same([(0x55b33a, "call", "dword ptr [edx + 0x5b8]"), (0x55b37e, "call", CRY), (0x57a866, "call", CRY)])


if __name__ == "__main__":
    unittest.main()
