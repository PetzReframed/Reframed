"""Check the chicken pox spots in the stock appearances.

Set BABYZ_GAME_DIR to rebuilt files or an installation. With Babyz.exe present the installation checks
also decode the instructions documented in docs/babyz/illness.md.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile, lnz_sections, numbers

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
# The baby's routines of the illness by slot: HandleBiorhythms, GetTiredLevel, HandleSickness, SetChickenPoxLevel and
# PoxToggle.
SLOTS = {0x694: 0x55a218, 0x9d8: 0x59872f, 0x9dc: 0x55ae2a, 0xa1c: 0x597c16, 0xa20: 0x598431}
# The appearances whose paint balls are all spots (babyz/illness.md#the-spots).
SPOTTED = {"AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX", "BRB", "BRBX", "BRG", "BRGX", "WB", "WBX", "WG", "WGX"}
# Instructions naming the counters relative to the whole baby. RunUpdate increments them from its
# subobject at +0x3b50 instead (babyz/bugs/port/illness-in-play.md).
NEGLECT = [(0x539cb1, "mov", "dword ptr [edx + 0x46f8], 0"), (0x55a633, "cmp", "dword ptr [eax + 0x46f4], 0"),
           (0x55a642, "mov", "dword ptr [ecx + 0x46f4], 1"), (0x55a65a, "mov", "dword ptr [edx + 0x46f4], 0"),
           (0x55ae6c, "cmp", "dword ptr [ecx + 0x46f8], 0x6270"), (0x55ae7b, "cmp", "dword ptr [edx + 0x46f0], 0x6270"),
           (0x55ae8a, "cmp", "dword ptr [eax + 0x46f4], 0x6270"), (0x590c0c, "cmp", "dword ptr [edx + 0x46f0], 0"),
           (0x590c18, "mov", "dword ptr [eax + 0x46f0], 1"), (0x590c3d, "mov", "dword ptr [ecx + 0x46f0], 0"),
           (0x5ccde7, "mov", "dword ptr [ecx + 0x46f8], 0")]
# The baby's routines that answer event 20 and run the suckle plan, by slot: ResetStack, GotPlayedWith, DetachSprites,
# ResetLocomoteVariables0, LocomoteToSprite1, SetFreeToAutoLook, WaitAndWatchSprite2, IsSpriteBeingHeldByCursor1,
# IsLocomotionTargetReached, GetOtherSuitableChrz, GetBabyCurrentState1, SuckleSprite1, HandleRewarded,
# RequestBabyVocalization, PlayScript3 and IsSpriteInContainer1 (babyz/illness.md#the-medicine), then HandleEvents,
# and FilterCryingForIt, IsSpriteInStrongContainer1, IFeelOKAbout and IFeelFinickyAbout, which the suckle goal's
# filter asks (babyz/illness.md#the-medicine-on-the-pages).
SUCKLE_SLOTS = {0x98: 0x59129f, 0x8cc: 0x560c66, 0x4a8: 0x5d8114, 0x858: 0x52d84a, 0x7ec: 0x52c36c, 0x514: 0x5db136,
                0x840: 0x52d57e, 0x438: 0x5d60c9, 0x6b4: 0x563a63, 0x50c: 0x5dacb0, 0x848: 0x52dc1a, 0x82c: 0x52d1c9,
                0x8dc: 0x5cf0e8, 0x5b8: 0x434d05, 0x814: 0x52cdf1, 0x460: 0x5d6528, 0x8a0: 0x53012b, 0x588: 0x551748,
                0x464: 0x5d6646, 0x8d0: 0x560a68, 0x8d4: 0x560a9d}
# The case of plan 37 for each step value that has its own, from the index at 0x576bc9 into the jump table at
# 0x576ba5. Every other value up to 38 takes the common part at 0x5768d2.
SUCKLE_STEPS = {0: 0x576429, 4: 0x5764b1, 5: 0x5764e3, 6: 0x5766cb, 8: 0x576721, 12: 0x576769, 36: 0x5767fc,
                38: 0x57684f}
# Every instruction of the code whose first operand is a byte at displacement 0x4570. Of the Medicine Dropper's code
# only its constructor and SetMedicine write its dose there
# (babyz/bugs/original/a-dose-of-medicine-never-ends-the-suckle.md).
DOSE_WRITES = [(0x5dd672, "mov", "byte ptr [ecx + 0x4570], 1"), (0x5dd6c6, "mov", "byte ptr [edx + 0x4570], 0"),
               (0x612b86, "mov", "byte ptr [ecx + 0x4570], al"), (0x62443a, "mov", "byte ptr [eax + 0x4570], 1"),
               (0x6255eb, "mov", "byte ptr [eax + 0x4570], cl"), (0x63c71f, "mov", "byte ptr [ecx + 0x4570], 0"),
               (0x63e1d8, "mov", "byte ptr [eax + 0x4570], 0"), (0x63e39a, "mov", "byte ptr [edx + 0x4570], 1"),
               (0x69d90b, "mov", "byte ptr [edx + 0x4570], cl")]


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to the Babyz installation to compare the illness with Babyz.exe.")
class InstalledSicknessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size, image=None, base=IMAGE_BASE):
        image = image or self.exe
        offset = image.rva_offset(address - base, size)
        return image.data[offset:offset + size]

    def same(self, rows, image=None, base=IMAGE_BASE):
        """Each (address, mnemonic, operands) row decodes as written, in Babyz.exe or in `image` loaded at `base`."""
        found = [next(self.decoder.disasm(self.read(row[0], 15, image, base), row[0])) for row in rows]
        self.assertEqual([(item.address, item.mnemonic, item.op_str) for item in found], rows)

    def naming(self, field):
        """Every (address, mnemonic, operands) of Babyz.exe's code whose displacement is `field`."""
        start, size, offset = next(section for section in self.exe.sections
                                   if section[0] <= 0x55ae2a - IMAGE_BASE < section[0] + section[1])
        code, found = self.exe.data[offset:offset + size], set()
        at = code.find(field.to_bytes(4, "little"))
        while at >= 0:
            # The field is the displacement after an opcode and its ModR/M byte, and a SIB byte where there is one.
            for back in (2, 3):
                address = IMAGE_BASE + start + at - back
                item = next(self.decoder.disasm(code[at - back:at - back + 15], address), None)
                if item and item.size > back + 3 and hex(field) in item.op_str:
                    found.add((item.address, item.mnemonic, item.op_str))
                    break
            at = code.find(field.to_bytes(4, "little"), at + 1)
        return found

    def test_original_sliders_label_the_nine_care_values_in_order(self):
        dialog = self.exe.get("5", "111").decode("utf-16-le")
        labels = ["Energy", "Fullness", "Fatness", "Sickness", "Medicined", "Fever", "Chicken Pox", "Neglect", "Age"]
        positions = [dialog.index(label + ":\0") for label in labels]
        self.assertEqual(positions, sorted(positions))

    def test_the_baby_keeps_the_routines_of_the_illness_in_its_slots(self):
        for slot, address in SLOTS.items():
            with self.subTest(slot=hex(slot)):
                self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)

    def test_carried_and_dropped_states_share_the_baby_update_before_state_dispatch(self):
        # SwitchToNewEnvironment sets an arrival countdown. RunUpdate's early exit is for that delay
        # (+0x5214 from the baby, +0x16c4 from its subobject), before normal state processing resumes.
        self.same([(0x58e934, "mov", "dword ptr [ecx + 0x5214], eax"), (0x587a91, "sub", "ecx, 0x3b50"),
                   (0x587aaf, "cmp", "dword ptr [ecx + 0x16c4], 0"), (0x587ab6, "jle", "0x587dc9"),
                   (0x587c47, "mov", "dword ptr [ecx + 0x16c4], eax"), (0x587c5a, "jg", "0x587dc4"),
                   (0x587dc4, "jmp", "0x5885cc")])
        # There is no state test skipping HandleBiorhythms between vocalization and state dispatch.
        self.same([(0x5880d4, "call", "dword ptr [edx + 0x59c]"), (0x58814c, "call", "dword ptr [edx + 0x694]"),
                   (0x5881cd, "add", "ecx, 0xa60"), (0x5881df, "call", "dword ptr [edx + 0x10]")])
        start, end = 0x5880d4, 0x5881e2
        steps = list(self.decoder.disasm(self.read(start, end - start), start))
        self.assertEqual(steps[-1].address + steps[-1].size, end)
        self.assertFalse(any(step.mnemonic.startswith(("j", "ret")) for step in steps))
        # Every such call updates age and the diaper before the 140 skipped illness updates.
        self.same([(0x55a2ae, "cmp", "dword ptr [eax + 0x46e0], 0x127500"), (0x55a2d9, "push", "6"),
                   (0x55a4d2, "add", "ecx, 0x95458"), (0x55a4e6, "sub", "eax, 1"),
                   (0x55a524, "cmp", "dword ptr [eax + 0x46e4], 0"), (0x55a52b, "jle", "0x55a54d"),
                   (0x55a539, "sub", "edx, 1"), (0x55a548, "jmp", "0x55ae1c")])

    def test_the_biorhythms_block_calls_handle_sickness_first(self):
        self.same([(0x55a5a8, "mov", "dword ptr [eax + 0x46e4], 0x8c"), (0x55a5c0, "call", "dword ptr [edx + 0x9dc]")])

    def test_handle_sickness_counts_the_illness_moves_the_chicken_pox_on_and_sets_the_sickness(self):
        self.same([
            # The illness, value 5, counts up while the byte at PetzInfo + 0x95480 is set and it is at most 99, and down
            # otherwise.
            (0x55aeca, "mov", "cl, byte ptr [eax + 0x95480]"), (0x55aed4, "cmp", "dword ptr [ebp - 0x10], 0x64"),
            (0x55aedd, "add", "edx, 1"), (0x55aee8, "sub", "eax, 1"),
            # The chicken pox's level, value 6, goes up by 1 unless it is 0, 50 or 100, and SetChickenPoxLevel gets it.
            (0x55af4f, "cmp", "dword ptr [ebp - 8], 0"), (0x55af55, "cmp", "dword ptr [ebp - 8], 0x32"),
            (0x55af5b, "cmp", "dword ptr [ebp - 8], 0x64"), (0x55af64, "add", "ecx, 1"),
            (0x55af76, "call", "dword ptr [edx + 0xa1c]"),
            # The sickness, value 3, is the larger of the illness's size and twice the level's distance from 0 or 100,
            # less half the medicine, value 4, and at least 0.
            (0x55af85, "neg", "eax"), (0x55af98, "cmp", "dword ptr [ebp - 8], 0x32"), (0x55af9e, "mov", "eax, 0x64"),
            (0x55afa3, "sub", "eax, dword ptr [ebp - 8]"), (0x55afac, "shl", "ecx, 1"),
            (0x55afb4, "cmp", "edx, dword ptr [ebp - 8]"), (0x55afe1, "mov", "ecx, 4"), (0x55b00e, "cdq", ""),
            (0x55b00f, "sub", "eax, edx"), (0x55b011, "sar", "eax, 1"), (0x55b016, "sub", "ecx, eax"),
            (0x55b01b, "mov", "dword ptr [ebp - 0x20], 0"), (0x55b056, "mov", "edx, 3"),
            (0x55b074, "call", "dword ptr [eax + 0x10]"),
            # The energy, value 0, then stays at most 100 less the tired level.
            (0x55b0ac, "call", "dword ptr [edx + 0x9d8]"), (0x55b0b5, "mov", "eax, 0x64"),
            (0x55b0f2, "call", "dword ptr [edx + 0x10]")])

    def test_active_care_counters_can_start_illness_while_the_baby_plays(self):
        # RunUpdate counts time since being held or tickled every update. It advances dirty and
        # hungry only from a positive value. The same saved pointer needs -0x3b50 for the baby.
        self.same([(0x5874b8, "mov", "dword ptr [ebp - 0x4e4], ecx"),
                   (0x5874e4, "mov", "eax, dword ptr [ebp - 0x4e4]"),
                   (0x5874ea, "mov", "ecx, dword ptr [eax + 0xba8]"), (0x5874f0, "add", "ecx, 1"),
                   (0x5874f9, "mov", "dword ptr [edx + 0xba8], ecx"),
                   (0x587505, "cmp", "dword ptr [eax + 0xba0], 0"), (0x58750c, "jle", "0x587529"),
                   (0x587514, "mov", "edx, dword ptr [ecx + 0xba0]"), (0x58751a, "add", "edx, 1"),
                   (0x587523, "mov", "dword ptr [eax + 0xba0], edx"),
                   (0x58752f, "cmp", "dword ptr [ecx + 0xba4], 0"), (0x587536, "jle", "0x587553"),
                   (0x58753e, "mov", "eax, dword ptr [edx + 0xba4]"), (0x587544, "add", "eax, 1"),
                   (0x58754d, "mov", "dword ptr [ecx + 0xba4], eax"),
                   (0x58756f, "mov", "ecx, dword ptr [ebp - 0x4e4]"), (0x587575, "sub", "ecx, 0x3b50"),
                   (0x587581, "mov", "eax, dword ptr [edx - 0x3b50]")])
        # A food request skips the reset. Starting needs fullness below 10 and resetting needs above 10.
        self.same([(0x55a5e6, "cmp", "dword ptr [ebp - 0x40], 0xa"), (0x55a5ea, "jl", "0x55a611"),
                   (0x55a5ec, "cmp", "dword ptr [ebp - 0x40], 0x1e"), (0x55a5f0, "jge", "0x55a64e"),
                   (0x55a5f2, "push", "5"), (0x55a60f, "je", "0x55a64e"),
                   (0x55a621, "call", "dword ptr [edx + 0x604]"),
                   (0x55a627, "cmp", "dword ptr [ebp - 0x40], 0xa"), (0x55a62b, "jge", "0x55a64c"),
                   (0x55a63a, "jne", "0x55a64c"), (0x55a64c, "jmp", "0x55a664"),
                   (0x55a64e, "cmp", "dword ptr [ebp - 0x40], 0xa"), (0x55a652, "jle", "0x55a664"),
                   (0x590c13, "jne", "0x590c22")])
        # At zero fever, any counter strictly above 25,200 sets fever to one and the sick flag.
        # HandleSickness then increments the fever again in this same call.
        self.same([(0x55ae63, "cmp", "dword ptr [ebp - 0x10], 0"), (0x55ae67, "jne", "0x55aeb3"),
                   (0x55ae76, "jg", "0x55ae96"), (0x55ae85, "jg", "0x55ae96"), (0x55ae94, "jle", "0x55aeb3"),
                   (0x55ae96, "mov", "dword ptr [ebp - 0x10], 1"), (0x55aeac, "mov", "byte ptr [eax + 0x95480], 1"),
                   (0x55aeb3, "cmp", "dword ptr [ebp - 0x10], 0"), (0x55aeb7, "jle", "0x55af1f"),
                   (0x55aeda, "mov", "edx, dword ptr [ebp - 0x10]"), (0x55aedd, "add", "edx, 1"),
                   (0x55aee0, "mov", "dword ptr [ebp - 0x10], edx")])
        # Each of the four calls of the BabySprite constructor (VA 0x580438) takes the baby's 0x768c bytes through
        # PetzNew (VA 0x4a0bf2), which takes them from calloc, so the three fields start at 0.
        self.same([(0x519d13, "push", "0x768c"), (0x519d18, "call", "0x4a0ca4"), (0x519d3b, "call", "0x580438"),
                   (0x60ea9f, "push", "0x768c"), (0x60eaa4, "call", "0x4a0ca4"), (0x60eac7, "call", "0x580438"),
                   (0x60f476, "push", "0x768c"), (0x60f47b, "call", "0x4a0ca4"), (0x60f49e, "call", "0x580438"),
                   (0x6100f4, "push", "0x768c"), (0x6100f9, "call", "0x4a0ca4"), (0x61011c, "call", "0x580438"),
                   (0x4a0cab, "call", "0x4a0bf2"), (0x4a0c1b, "push", "1"), (0x4a0c23, "call", "dword ptr [0x6c83a8]")])
        name = struct.unpack("<I", self.read(0x6c83a8, 4))[0]
        self.assertEqual(self.read(IMAGE_BASE + name + 2, 7), b"calloc\0")
        self.assertEqual(sorted(self.naming(0x46f0) | self.naming(0x46f4) | self.naming(0x46f8)), NEGLECT)

    def test_the_saved_dirty_byte_precedes_the_spot_lists_and_resets_the_timers_on_load(self):
        self.same([
            # PetzInfo::StreamOut writes a countdown, one dirty byte and the time, then the list of sizes.
            (0x6013d8, "push", "4"), (0x6013dd, "add", "ecx, 0x95458"), (0x6013ed, "push", "1"),
            (0x6013f2, "add", "edx, 0x9545c"), (0x6013fc, "call", "dword ptr [0x6c8308]"),
            (0x601402, "push", "4"), (0x601407, "add", "eax, 0x95460"),
            (0x601410, "call", "dword ptr [0x6c8308]"), (0x601419, "mov", "edx, dword ptr [ecx + 0x95468]"),
            # After the illness draw, LoadBabyBiorhythms gives the saved flag to SetDiaperStatus.
            (0x58c72c, "mov", "al, byte ptr [edx + 0x9545c]"), (0x58c743, "push", "0x19"),
            (0x58c753, "call", "dword ptr [eax + 0x394]"), (0x58cbba, "mov", "cl, byte ptr [eax + 0x9545c]"),
            (0x58cbd5, "call", "dword ptr [eax + 0x164]"),
            (0x590bb5, "mov", "byte ptr [eax + 0x9545c], 1"), (0x590bbe, "call", "dword ptr [0x6c841c]"),
            (0x590bdc, "mov", "dword ptr [ecx + 0x95460], eax"), (0x590bf2, "call", "0x4f9165"),
            (0x590c03, "mov", "dword ptr [ecx + 0x95458], eax"), (0x590c33, "mov", "byte ptr [eax + 0x9545c], 0")])

    def test_short_visits_resume_the_diaper_countdown_until_181_whole_minutes(self):
        self.same([
            # PetzInfo::StreamIn reads a countdown, the dirty flag and the last time set by SetDiaperStatus.
            (0x601d79, "push", "4"), (0x601d81, "add", "edx, 0x95458"),
            (0x601d91, "push", "1"), (0x601d99, "add", "eax, 0x9545c"),
            (0x601da8, "push", "4"), (0x601db0, "add", "ecx, 0x95460"),
            # LoadBabyBiorhythms converts difftime / 60 to a signed integer before checking the threshold.
            (0x58c413, "call", "dword ptr [0x6c8420]"), (0x58c41c, "fdiv", "qword ptr [0x6c8b40]"),
            (0x58c422, "call", "0x6b4fe4"), (0x6b4fe4, "jmp", "dword ptr [0x6c8424]"),
            (0x58c42c, "cmp", "dword ptr [ebp - 0x74], 0xb4"), (0x58c433, "setg", "dl"),
            # Ordinary shell mode skips the redraw and goes straight to the dirty flag.
            (0x4cc485, "mov", "dword ptr [ecx + 0x594], 1"),
            (0x58c445, "je", "0x58c495"), (0x58c482, "jne", "0x58c495"),
            (0x58c48f, "je", "0x58cb90"), (0x58c5dc, "push", "0x14"),
            (0x58c625, "mov", "dword ptr [edx + 0x95458], eax"),
            (0x58c657, "mov", "dword ptr [edx + 0x95458], eax"),
            (0x58cbd5, "call", "dword ptr [eax + 0x164]"),
            (0x590ba0, "cmp", "dword ptr [ebp + 8], 1"), (0x590ba4, "jne", "0x590c24"),
            (0x590bee, "push", "0x5a"), (0x590bf0, "push", "0x1e"),
            (0x590bfa, "imul", "eax, eax, 0xe"), (0x590bfd, "imul", "eax, eax, 0x3c"),
            (0x55a4e6, "sub", "eax, 1"), (0x55a514, "mov", "dword ptr [edx + 0x95458], 0")])
        self.assertEqual(struct.unpack("<d", self.read(0x6c8b40, 8))[0], 60.0)
        entry, = struct.unpack("<I", self.read(0x6c8424, 4))
        self.assertEqual(self.read(IMAGE_BASE + entry + 2, 6), b"_ftol\0")

    def test_the_save_keeps_signed_spot_sizes_paint_indices_and_the_illness_byte(self):
        self.same([
            # PetzInfo::StreamOut writes two counted lists, a four-byte load count, then the illness byte.
            (0x601419, "mov", "edx, dword ptr [ecx + 0x95468]"), (0x601456, "mov", "edx, dword ptr [ecx + 0x95464]"),
            (0x601466, "call", "dword ptr [0x6c8308]"), (0x601471, "mov", "eax, dword ptr [edx + 0x95474]"),
            (0x6014ae, "mov", "eax, dword ptr [edx + 0x95470]"), (0x6014be, "call", "dword ptr [0x6c8308]"),
            (0x6014c6, "push", "4"), (0x6014cb, "add", "eax, 0x9547c"), (0x6014da, "push", "1"),
            (0x6014df, "add", "ecx, 0x95480"), (0x6014e9, "call", "dword ptr [0x6c8308]"),
            (0x6014f4, "add", "edx, 0x95484"),
            # SetChickenPoxLevel records paint indices in order and counts only positive sizes as visible.
            (0x597e39, "add", "ecx, 0x95470"), (0x597e3f, "call", "0x5e28f0"),
            (0x597e4a, "mov", "eax, dword ptr [ebp - 0x38]"), (0x597e4d, "mov", "dword ptr [edx], eax"),
            (0x598058, "mov", "eax, dword ptr [edx + 0x95464]"), (0x598061, "cmp", "dword ptr [eax + ecx*4], 0"),
            (0x598065, "jle", "0x598082"), (0x59829e, "mov", "edx, dword ptr [ecx + 0x95470]"),
            (0x5982d7, "mov", "ecx, dword ptr [eax + 0x95464]"), (0x5982ee, "call", "0x489240")])

    def test_set_chicken_pox_level_shows_a_share_of_seventeen_spots(self):
        self.same([
            # trunc(trunc(2 * 3 * near / 4) * 17 / 100) spots show, `near` being the level's distance from 0 or 100.
            (0x597c40, "cmp", "dword ptr [ebp - 0x30], 0x32"), (0x597c46, "mov", "ecx, 0x64"),
            (0x597c54, "shl", "edx, 1"), (0x597c5c, "imul", "eax, eax, 3"), (0x597c65, "sar", "eax, 2"),
            (0x5980a0, "imul", "eax, eax, 0x11"), (0x5980a4, "mov", "ecx, 0x64"), (0x5980a9, "idiv", "ecx"),
            # The set-up runs while fewer than 17 sizes are kept, from the second load on and not over a garment of a
            # kind from 2 to 20 (Clothing::IsBeingWorn). It keeps the paint balls of a negative size up to one of size 0
            # (XBallz::GetPaintBallDiam), seventeen of them.
            (0x597cee, "mov", "eax, dword ptr [edx + 0x95468]"), (0x597cf7, "cmp", "dword ptr [ebp - 0x68], 0x11"),
            (0x597cfb, "jge", "0x597fb0"), (0x597d13, "cmp", "dword ptr [eax + 0x9547c], 2"),
            (0x597d1a, "jge", "0x597d4c"), (0x597d47, "jmp", "0x598421"),
            (0x597d5e, "cmp", "dword ptr [ebp - 0x38], 0x15"),
            (0x597d6a, "cmp", "dword ptr [ebp - 0x40], 1"), (0x597d70, "cmp", "dword ptr [ebp - 0x40], 0"),
            (0x597d94, "call", "0x440afb"), (0x597e0d, "call", "0x4891a1"),
            (0x597e17, "cmp", "dword ptr [ebp - 0x44], 0"), (0x597e21, "cmp", "dword ptr [ebp - 0x44], 0"),
            (0x597e6e, "push", "0x11"),
            # A jumper, kind 3, keeps the spots as they are and the level unkept.
            (0x597fc2, "push", "0"), (0x597fc4, "push", "3"), (0x597fd2, "call", "0x440afb"),
            # A spot shows while its size is positive. PoxToggle shows or hides spots, XBallz::SetPaintBallDiam gives
            # the paint balls their sizes, and value 6 keeps the level.
            (0x598061, "cmp", "dword ptr [eax + ecx*4], 0"), (0x5980dc, "call", "dword ptr [edx + 0xa20]"),
            (0x5981be, "call", "dword ptr [eax + 0xa20]"), (0x5982ee, "call", "0x489240"),
            (0x59830b, "mov", "edx, 6"), (0x598335, "call", "dword ptr [eax + 0x10]")])

    def test_a_garment_taken_off_by_hand_or_in_the_tub_reapplies_the_current_level(self):
        self.same([
            # RunClicks and the bath both make a sprite of the garment. The tub draws the next direction after it.
            (0x586f86, "call", "dword ptr [eax + 0xa24]"), (0x5c4317, "call", "dword ptr [edx + 0xa24]"),
            (0x5c4343, "call", "0x4f9165"),
            # CreateClothingTakenOffBaby passes the current value of brain 6 to SetChickenPoxLevel.
            (0x598ae1, "mov", "edx, 6"), (0x598ae6, "imul", "edx, edx, 0x2c"),
            (0x598aec, "mov", "ecx, dword ptr [eax + 0x9b8]"), (0x598aff, "call", "dword ptr [eax + 0xc]"),
            (0x598b08, "push", "ecx"), (0x598b11, "call", "dword ptr [eax + 0xa1c]")])

    def test_the_baby_applies_its_level_as_it_starts_and_counts_its_loads(self):
        self.same([
            # InitBabySprite passes value 6 to SetChickenPoxLevel.
            (0x585d33, "mov", "edx, 6"), (0x585d5d, "call", "dword ptr [eax + 0xc]"),
            (0x585d6f, "call", "dword ptr [edx + 0xa1c]"),
            # InitNewBabySprite starts the load count at 0, and LoadBabyBiorhythms adds 1 at its end.
            (0x58f7b2, "mov", "dword ptr [eax + 0x9547c], 0"), (0x58cbf3, "add", "eax, 0x9547c"),
            (0x58cc06, "add", "edx, 1")])

    def test_the_medicine_drifts_and_the_other_values_of_the_illness_stay(self):
        self.same([
            # LoadBabyBiorhythms makes values 3, 5, 6 and 7 brains of type 1, which XBrain::Update leaves alone, and
            # value 4 a type 2 brain with centre 0 and rate 30, as energy and fullness.
            (0x58c145, "push", "3"), (0x58c147, "push", "1"), (0x58c170, "call", "dword ptr [edx + 4]"),
            (0x58c182, "push", "5"), (0x58c184, "push", "1"), (0x58c1bf, "push", "6"), (0x58c1c1, "push", "1"),
            (0x58c2af, "push", "7"), (0x58c2b1, "push", "1"), (0x58c2da, "call", "dword ptr [edx + 4]"),
            (0x58c1fc, "push", "4"), (0x58c1fe, "push", "2"), (0x58c227, "call", "dword ptr [eax + 4]"),
            (0x58c239, "push", "0"), (0x58c262, "call", "dword ptr [edx + 0x28]"), (0x58c274, "push", "0x1e"),
            (0x58c29d, "call", "dword ptr [eax + 0x2c]")])

    def test_the_held_baby_and_the_suckle_plan_read_the_sickness(self):
        self.same([
            # The held state's shake wakes a baby only while value 3 is below 20, and the suckle plan reads value 3
            # for a sprite with medicine.
            (0x53a77d, "push", "3"), (0x53a78b, "call", "dword ptr [eax + 0x84c]"), (0x53a791, "cmp", "eax, 0x14"),
            (0x57637d, "push", "3"), (0x57638b, "call", "dword ptr [edx + 0x84c]")])

    def test_play_lowers_value_7_loading_the_pets_raises_it_and_a_pet_runs_away_when_it_grows(self):
        self.same([
            # A successful tickle and events with the cursor second, except 19 and 8.
            (0x55b978, "call", "dword ptr [edx + 0x8cc]"),
            (0x57fef9, "mov", "eax, dword ptr [0x7c71a0]"), (0x57ff15, "call", "dword ptr [edx + 0x410]"),
            (0x53100e, "cmp", "ecx, dword ptr [0x7c71a0]"), (0x531014, "jne", "0x531036"),
            (0x531016, "cmp", "dword ptr [ebp - 0x2c], 0x13"), (0x53101a, "je", "0x531036"),
            (0x53101c, "cmp", "dword ptr [ebp - 0x2c], 8"), (0x531020, "je", "0x531036"),
            (0x531030, "call", "dword ptr [eax + 0x8cc]"),
            # GotPlayedWith tests whole days since field 0x38, and dates both fields even for a short visit.
            (0x560c8c, "mov", "eax, dword ptr [edx + 0x38]"), (0x560c94, "call", "dword ptr [0x6c8420]"),
            (0x560c9d, "fdiv", "qword ptr [0x6c8b50]"), (0x560caf, "jle", "0x560d13"),
            (0x560d15, "call", "dword ptr [0x6c841c]"), (0x560d33, "mov", "dword ptr [ecx + 0x38], eax"),
            (0x560d38, "call", "dword ptr [0x6c841c]"), (0x560d56, "mov", "dword ptr [edx + 0x4c], ecx"),
            # GotPlayedWith lowers value 7 by PetzInfo field 0x20 (XBrain::Decrement) and prints it.
            (0x560ccc, "mov", "ecx, dword ptr [eax + 0x20]"), (0x560cd0, "mov", "edx, 7"),
            (0x560cee, "call", "dword ptr [eax + 0x18]"), (0x560d06, "push", "0x791a8c"),
            # LoadAdoptedPets measures whole days from field 0x38 to field 0x3c and from field 0x3c to the present time,
            # and while value 7 is below field 0x28 it adds field 0x14 (XBrain::Increment) unless the pet is dependent,
            # GetIsDependent's byte 0x953da, or its field 0x95434 is not 0.
            (0x5fe946, "mov", "eax, dword ptr [edx + 0x38]"), (0x5fe950, "mov", "edx, dword ptr [ecx + 0x3c]"),
            (0x5fe954, "call", "dword ptr [0x6c8420]"), (0x5fe95d, "fdiv", "qword ptr [0x6c8b50]"),
            (0x5fe97d, "call", "dword ptr [0x6c841c]"), (0x5fe9f6, "mov", "eax, 7"),
            (0x5fea46, "call", "dword ptr [edx + 0xc]"), (0x5fea4f, "cmp", "eax, dword ptr [ecx + 0x28]"),
            (0x5fea76, "call", "0x6012b4"), (0x6012be, "mov", "al, byte ptr [eax + 0x953da]"),
            (0x5feab0, "mov", "eax, dword ptr [edx + 0x95434]"), (0x5feb01, "mov", "eax, dword ptr [edx + 0x14]"),
            (0x5feb05, "mov", "ecx, 7"), (0x5feb2f, "call", "dword ptr [edx + 0x14]"),
            # GetMostNeglectedPet reads value 7 of a pet whose field 0x4c lies a day or more back and compares it with
            # the pet's field 0x24.
            (0x60dece, "call", "dword ptr [0x6c841c]"), (0x60def8, "mov", "edx, dword ptr [ecx + 0x4c]"),
            (0x60df09, "fdiv", "qword ptr [0x6c8b50]"), (0x60df3c, "mov", "ecx, 7"),
            (0x60df5a, "call", "dword ptr [edx + 0xc]"), (0x60df7e, "mov", "ecx, dword ptr [eax + 0x24]"),
            (0x60dfb3, "cmp", "ecx, dword ptr [ebp - 8]"),
            # LoadAV2Pet sets it (XBrain::SetVal).
            (0x600893, "mov", "ecx, 7"), (0x6008ba, "call", "dword ptr [edx + 0x10]"),
            # GetIsRunaway compares it with PetzInfo field 0x30 and else puts it back to 0.
            (0x6012d1, "mov", "eax, 7"), (0x6012ef, "call", "dword ptr [edx + 0xc]"),
            (0x6012f5, "cmp", "eax, dword ptr [ecx + 0x30]"), (0x601315, "mov", "eax, dword ptr [edx + 0x95434]"),
            (0x60132d, "push", "0"), (0x60132f, "mov", "edx, 7"), (0x60134d, "call", "dword ptr [eax + 0x10]"),
            # A load clears it while the shell's field 0x594 is 0.
            (0x58c320, "cmp", "dword ptr [ecx + 0x594], 0"), (0x58c377, "push", "0"), (0x58c379, "mov", "edx, 7"),
            (0x58c3a0, "call", "dword ptr [eax + 0x10]")])
        self.assertEqual(self.read(0x791a8c, 30), b"\n### Feel less neglected: %d\n\x00")
        # The day is 86,400 seconds, and the two imports are time and difftime.
        self.assertEqual(struct.unpack("<d", self.read(0x6c8b50, 8))[0], 86400.0)
        for slot, name in ((0x6c841c, b"time\0"), (0x6c8420, b"difftime\0")):
            entry = struct.unpack("<I", self.read(slot, 4))[0]
            self.assertEqual(self.read(IMAGE_BASE + entry + 2, len(name)), name)

    def test_a_load_after_three_hours_away_moves_the_illness_and_the_chicken_pox_on(self):
        self.same([
            # More than 180 minutes away. The medicine becomes 0.
            (0x58c42c, "cmp", "dword ptr [ebp - 0x74], 0xb4"), (0x58c554, "push", "0"),
            (0x58c57d, "call", "dword ptr [edx + 0x10]"),
            # Fullness below 10, then a dirty diaper, each catch the illness at percentChance(25) (slot +0x394).
            (0x58c6e1, "cmp", "dword ptr [ebp - 0x14], 0xa"), (0x58c6f3, "push", "0x19"),
            (0x58c703, "call", "dword ptr [edx + 0x394]"), (0x58c72c, "mov", "al, byte ptr [edx + 0x9545c]"),
            (0x58c743, "push", "0x19"),
            # A well baby falls ill at percentChance(1) or when it has caught the illness, and the byte is set.
            (0x58c781, "cmp", "dword ptr [ebp - 0x10], 0"), (0x58c78b, "push", "1"), (0x58c7c9, "push", "1"),
            (0x58c810, "mov", "byte ptr [edx + 0x95480], 1"),
            # An ill baby whose byte is clear is well again, one whose byte is set clears it at percentChance(95), and
            # either has its fullness set to 50.
            (0x58c840, "mov", "al, byte ptr [edx + 0x95480]"), (0x58c84a, "push", "0x5f"),
            (0x58c881, "mov", "byte ptr [edx + 0x95480], 0"), (0x58c89c, "push", "0"), (0x58c8dd, "push", "0x32"),
            # The chicken pox: level 1 at percentChance(1) once seventeen sizes are kept, 50 for a level below 50, 51 at
            # percentChance(95) for 50, and for a higher level 100 at percentChance(75), else 25 more.
            (0x58c94e, "cmp", "dword ptr [ebp - 8], 0"), (0x58c97c, "cmp", "dword ptr [ebp - 0xbc], 0x11"),
            (0x58c985, "push", "1"), (0x58c9b6, "push", "1"), (0x58c9ea, "cmp", "dword ptr [ebp - 8], 0x32"),
            (0x58ca02, "push", "0x32"), (0x58ca3c, "push", "0x5f"), (0x58ca6d, "push", "0x33"),
            (0x58caab, "push", "0x4b"), (0x58cadc, "push", "0x64")])

    def test_the_medicine_raises_value_4_and_a_baby_that_needs_none_turns_it_down(self):
        self.same([
            # The suckle state adds 25 to value 4, up to 100, from a sprite with a positive medicine adjective.
            (0x58b42a, "mov", "edx, 4"), (0x58b454, "call", "dword ptr [eax + 0xc]"), (0x58b45d, "add", "ecx, 0x19"),
            (0x58b463, "cmp", "dword ptr [ebp - 0x20], 0x64"), (0x58b4ad, "call", "dword ptr [eax + 0x10]"),
            # Plan 37 goes to step 36 for such a sprite unless value 3 is above 0 and value 4 at most 50, and step 36
            # asks for a vocalization of the sound type PickFrom4(6, 21, 1, 8) draws and plays action 347.
            (0x576365, "push", "0x10"), (0x57636f, "call", "dword ptr [edx + 0x238]"), (0x57637d, "push", "3"),
            (0x576395, "push", "4"), (0x5763a9, "cmp", "eax, 0x32"), (0x5763ae, "push", "0x24"),
            (0x5767fe, "push", "8"), (0x576800, "push", "1"), (0x576802, "push", "0x15"), (0x576804, "push", "6"),
            (0x576806, "call", "0x4f8fdc"), (0x576817, "call", "dword ptr [edx + 0x5b8]"),
            (0x576837, "push", "0x15b"), (0x576844, "call", "dword ptr [edx + 0x814]"),
            # In the high chair plan 15 goes to its step 36, the suckle state, for such a sprite at the mouth only when
            # value 3 is above 0 and value 4 at most 50.
            (0x56d90a, "push", "0x10"), (0x56d91a, "call", "dword ptr [edx + 0x238]"), (0x56d922, "jle", "0x56d955"),
            (0x56d924, "push", "3"), (0x56d932, "call", "dword ptr [edx + 0x84c]"), (0x56d93a, "je", "0x56d977"),
            (0x56d93c, "push", "4"), (0x56d94a, "call", "dword ptr [edx + 0x84c]"), (0x56d950, "cmp", "eax, 0x32"),
            (0x56d953, "jg", "0x56d977"), (0x56d955, "push", "0x24"),
            # State 25, the seat, makes the same test before it ends for a sprite within 20 of the suckle ball, and a
            # medicine that the baby turns down clears its flag.
            (0x5c5821, "call", "dword ptr [eax + 0x408]"), (0x5c5827, "cmp", "eax, 0x14"), (0x5c582a, "jge", "0x5c5838"),
            (0x5c588f, "push", "0x10"), (0x5c589f, "call", "dword ptr [eax + 0x238]"), (0x5c58a7, "jle", "0x5c58de"),
            (0x5c58a9, "push", "3"), (0x5c58b7, "call", "dword ptr [eax + 0x84c]"), (0x5c58bf, "je", "0x5c58da"),
            (0x5c58c1, "push", "4"), (0x5c58cf, "call", "dword ptr [eax + 0x84c]"), (0x5c58d5, "cmp", "eax, 0x32"),
            (0x5c58d8, "jle", "0x5c58de"), (0x5c58da, "mov", "byte ptr [ebp - 0x1c], 0")])

    def test_the_medicine_dropper_is_a_toy_of_type_35_with_medicine(self):
        # A toy module is loaded at 0x10000000. The Medicine Bottle's sprite keeps its InitToyExtraCode (RVA 0x17e0) in
        # slot +0x3e8 of the vtable its constructor sets, and the Medicine Dropper's sprite keeps its own there.
        toyz, base = Path(GAME_DIR) / "Resource/Toyz", 0x10000000
        bottle, dropper = PeFile(toyz / "Medicine Bottle.toy"), PeFile(toyz / "Medicine Dropper.toy")
        self.same([(0x1000119a, "mov", "dword ptr [esi], 0x100035c4")], bottle, base)
        self.assertEqual(struct.unpack("<I", self.read(0x100035c4 + 0x3e8, 4, bottle, base))[0], 0x100017e0)
        self.same([(0x1000141f, "mov", "dword ptr [esi], 0x100025f0")], dropper, base)
        self.assertEqual(struct.unpack("<I", self.read(0x100025f0 + 0x3e8, 4, dropper, base))[0], 0x10001120)
        # For a new toy it sets adjective 2, the toy type, to 35 and adjective 16, the medicine, to 100 through slot
        # +0x23c, AlpoSprite::SetAdjValue (VA 0x40f360), which the baby's vtable also holds there.
        self.same([(0x10001145, "mov", "al, byte ptr [esp + 8]"), (0x1000114b, "je", "0x1000126b"),
                   (0x10001155, "push", "0x23"), (0x10001157, "push", "2"),
                   (0x1000115b, "call", "dword ptr [edx + 0x23c]"), (0x1000125d, "push", "0x64"),
                   (0x1000125f, "push", "0x10"), (0x10001263, "call", "dword ptr [edx + 0x23c]")], dropper, base)
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x23c, 4))[0], 0x40f360)

    def test_the_baby_keeps_the_routines_of_the_suckle_plan_in_its_slots(self):
        for slot, address in SUCKLE_SLOTS.items():
            with self.subTest(slot=hex(slot)):
                self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)

    def test_the_toy_in_the_hand_pushes_event_20_and_the_suckle_goal_answers_it(self):
        self.same([
            # In every fifth update the glance takes the sprite in the hand unless its slot +0x18 answers yes, and
            # pushes event 20 (slot +0x410) with it and the cursor, for the same toy not again within 70 shell frames.
            (0x57fa10, "mov", "ecx, 5"), (0x57fa1f, "mov", "dword ptr [ebp - 0x68], 0x14"),
            (0x57fa26, "mov", "edx, dword ptr [0x7c8574]"), (0x57fa4d, "call", "dword ptr [edx + 0x18]"),
            (0x57fa57, "jne", "0x57fb1d"), (0x57fea5, "mov", "eax, dword ptr [0x7c8574]"),
            (0x57fec4, "mov", "ecx, dword ptr [eax + 0x984]"), (0x57feea, "sub", "edx, dword ptr [ecx + 0x974]"),
            (0x57fef0, "cmp", "edx, 0x46"), (0x57fef9, "mov", "eax, dword ptr [0x7c71a0]"),
            (0x57ff03, "mov", "edx, dword ptr [ebp - 0x68]"), (0x57ff15, "call", "dword ptr [edx + 0x410]"),
            (0x57ff36, "mov", "dword ptr [ecx + 0x974], eax"),
            # HandleEvents keeps five frames of the action for the active goal 19 or 17 (ResetStack, slot +0x98),
            # counts the cursor's event as play (GotPlayedWith) and searches the goals of context 0.
            (0x5304df, "cmp", "dword ptr [ebp - 0x2c], 0x14"), (0x530502, "cmp", "dword ptr [eax + 4], 0x13"),
            (0x530525, "cmp", "dword ptr [eax + 4], 0x11"), (0x53052b, "push", "5"), (0x53052d, "push", "0"),
            (0x53053d, "call", "dword ptr [edx + 0x98]"), (0x53100e, "cmp", "ecx, dword ptr [0x7c71a0]"),
            (0x531016, "cmp", "dword ptr [ebp - 0x2c], 0x13"), (0x53101c, "cmp", "dword ptr [ebp - 0x2c], 8"),
            (0x531030, "call", "dword ptr [eax + 0x8cc]"), (0x531046, "push", "0"),
            (0x531062, "call", "dword ptr [eax + 0x3c]"),
            # The suckle goal answers in context 0 alone, for a baby 100 pixels inside the shell's left, right and
            # bottom edges, for event 20 alone and a sprite whose slot +0x350 answers yes, at priority 99, and its
            # Execute selects plan 37.
            (0x54d8eb, "cmp", "dword ptr [ebp + 0xc], 0"), (0x54d927, "add", "eax, 0x5c0"),
            (0x54d945, "add", "edx, 0x64"), (0x54d970, "sub", "edx, 0x64"), (0x54d99c, "sub", "edx, 0x64"),
            (0x54daa6, "cmp", "dword ptr [ebp + 0x10], 0x14"), (0x54db48, "call", "dword ptr [edx + 0x350]"),
            (0x54e238, "mov", "dword ptr [eax], 0x63"), (0x54e322, "mov", "dword ptr [eax + 0x44], 0x25")])

    def test_a_milk_bottle_or_dropper_can_interrupt_an_awake_pillow_sit(self):
        # The pillow's goal 18 keeps the base goal's clear flag at +0x19.
        # HandleEvents and SearchAndAddGoal both test it before the context 0 search.
        self.same([(0x5ca8a9, "push", "0x63"), (0x5ca8ab, "push", "0x12"),
                   (0x547814, "call", "0x5aa69f"), (0x5aa6ff, "mov", "byte ptr [edx + 0x19], 0"),
                   (0x547825, "mov", "byte ptr [edx + 0x18], 0"),
                   (0x53073c, "mov", "cl, byte ptr [eax + 0x19]"), (0x530753, "je", "0x53075a"),
                   (0x5ad153, "call", "dword ptr [edx + 0x928]"), (0x5ad15f, "mov", "cl, byte ptr [eax + 0x19]"),
                   (0x5ad170, "je", "0x5ad177"), (0x5ad388, "call", "dword ptr [edx + 0x40]")])
        # Suckling matches the sit's priority. At 98 or higher a tie puts the active goal on hold.
        self.same([(0x54e238, "mov", "dword ptr [eax], 0x63"), (0x5ab83f, "cmp", "dword ptr [ebp - 0x18], 0x62"),
                   (0x5ab85a, "cmp", "edx, dword ptr [eax + ecx + 0x38]"), (0x5ab85e, "jl", "0x5ab862"),
                   (0x5ab921, "mov", "dword ptr [edx + eax + 0x34], 2"), (0x56f712, "call", "dword ptr [edx + 0x7f8]")])
        # Both held toys compare mouth distances and keep the first closest baby.
        self.same([(0x67bf14, "call", "dword ptr [edx + 0x408]"), (0x67bf23, "jge", "0x67bf31"),
                   (0x62514e, "call", "dword ptr [eax + 0x408]"), (0x62515d, "jge", "0x62516b")])

    def test_plan_37_walks_to_the_sprite_and_enters_state_46_at_the_mouth(self):
        index, table = self.read(0x576bc9, 39), self.read(0x576ba5, 36)
        cases = {value: struct.unpack_from("<I", table, 4 * index[value])[0] for value in range(39)}
        self.assertEqual({value: case for value, case in cases.items() if case != 0x5768d2}, SUCKLE_STEPS)
        self.same([
            # The medicine test runs on the first run alone, and the dispatch takes step values up to 38.
            (0x576342, "cmp", "dword ptr [edx + 0x34], 0"), (0x57634f, "mov", "dword ptr [eax + 0x34], 1"),
            (0x5763c8, "call", "dword ptr [edx + 0x68]"), (0x57640d, "cmp", "dword ptr [ebp - 0x70], 0x26"),
            (0x57641c, "mov", "dl, byte ptr [eax + 0x576bc9]"), (0x576422, "jmp", "dword ptr [edx*4 + 0x576ba5]"),
            # Step 0: DetachSprites(-1, 666), then the walk with an angle tolerance of 64 and a turn from -64 to 64.
            (0x576447, "push", "0x29a"), (0x57644c, "push", "-1"), (0x576456, "call", "dword ptr [edx + 0x4a8]"),
            (0x576464, "call", "dword ptr [edx + 0x858]"), (0x57646d, "mov", "dword ptr [eax + 0x4614], 0x40"),
            (0x57647a, "mov", "dword ptr [ecx + 0x460c], 0xffffffc0"),
            (0x576487, "mov", "dword ptr [edx + 0x4610], 0x40"), (0x5764a6, "call", "dword ptr [edx + 0x7ec]"),
            # Step 4: SetFreeToAutoLook(0) and WaitAndWatchSprite2(sprite, 2).
            (0x5764b1, "push", "0"), (0x5764bb, "call", "dword ptr [edx + 0x514]"), (0x5764ca, "push", "2"),
            (0x5764d8, "call", "dword ptr [edx + 0x840]"),
            # While it runs the plan fails once the cursor no longer holds the sprite, walks again from step 0 after 5
            # seconds short of the sprite, and goes to step 8 once the sprite lies closer than 20 to the mouth of a
            # baby in neutral position 24 while the other baby is not in state 46.
            (0x5764f8, "call", "dword ptr [edx + 0x438]"), (0x57651b, "call", "dword ptr [edx + 0x58]"),
            (0x57655a, "cmp", "dword ptr [eax + 0x40], 5"), (0x576569, "push", "1"),
            (0x576577, "call", "dword ptr [edx + 0x6b4]"), (0x576582, "cmp", "eax, 1"), (0x576587, "push", "0"),
            (0x5765a1, "call", "dword ptr [edx + 0x68]"), (0x5765f8, "call", "dword ptr [edx + 0x408]"),
            (0x5765fe, "cmp", "eax, 0x14"), (0x57660a, "mov", "ecx, dword ptr [eax + 0x36c4]"),
            (0x576613, "cmp", "dword ptr [ebp - 0x48], 0x18"), (0x576621, "push", "-1"),
            (0x57662f, "call", "dword ptr [edx + 0x50c]"), (0x576650, "call", "dword ptr [eax + 0x848]"),
            (0x576659, "cmp", "dword ptr [ebp - 0x1c], 0x2e"), (0x576670, "push", "8"),
            (0x57668a, "call", "dword ptr [edx + 0x68]"),
            # A watch that ends starts step 4 again.
            (0x5766cb, "push", "4"), (0x5766e5, "call", "dword ptr [edx + 0x68]"),
            # Step 8 enters state 46 through SuckleSprite1.
            (0x576738, "mov", "byte ptr [eax + 0x15d], 0"), (0x57675e, "call", "dword ptr [edx + 0x82c]"),
            # Step 12 calls HandleRewarded and PlanSuccess.
            (0x57678f, "push", "0"), (0x576791, "push", "1"), (0x5767a6, "call", "dword ptr [edx + 0x8dc]"),
            (0x5767c0, "call", "dword ptr [edx + 0x54]"),
            # Step 36 goes on to step 12 once it has played.
            (0x57684f, "push", "0xc"), (0x576869, "call", "dword ptr [edx + 0x68]"),
            # A running step fails while the sprite lies in a container. A step in phase 2 ends with status 5 and
            # UpdatePlan, which moves to the next step, and a step in phase 3 calls PlanFailure.
            (0x576955, "cmp", "eax, 1"), (0x576973, "call", "dword ptr [edx + 0x460]"),
            (0x576996, "call", "dword ptr [edx + 0x58]"), (0x576a12, "cmp", "ecx, 2"),
            (0x576a1e, "mov", "dword ptr [edx + 0x34], 5"), (0x576a3d, "call", "dword ptr [edx + 0x50]"),
            (0x576ab9, "cmp", "ecx, 3"), (0x576ad2, "call", "dword ptr [eax + 0x58]")])

    def test_plan_37_waits_for_one_other_baby_to_finish_suckling(self):
        for slot, address in ((0x508, 0x5da8d6), (0x1b4, 0x426690)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)
        self.same([
            # GetOtherSuitableChrz calls GetOtherChrzSprites, excluding the caller.
            (0x5dad22, "call", "dword ptr [edx + 0x508]"), (0x5daaf3, "call", "dword ptr [eax + 0x18]"),
            (0x5dab0c, "cmp", "eax, dword ptr [ebp - 0xc4]"), (0x5dab12, "je", "0x5dac09"),
            # The constructor clears the preferred partner. With this field clear the first
            # nondependent baby in the list wins, using the dependent flag in the saved baby.
            (0x580541, "add", "ecx, 0x4578"), (0x580547, "call", "0x58a3f0"),
            (0x58a415, "mov", "dword ptr [edx + 0xc], 0"), (0x5dad42, "mov", "ecx, dword ptr [eax + 0x4584]"),
            (0x5dad58, "je", "0x5dadd9"), (0x5dae27, "call", "dword ptr [edx + 0x1b4]"),
            (0x4266a8, "call", "0x6012b4"), (0x6012be, "mov", "al, byte ptr [eax + 0x953da]"),
            (0x5dae34, "jne", "0x5daf21"), (0x5daeb3, "mov", "byte ptr [ebp - 0x24], 1"),
            (0x5daf1c, "jmp", "0x5db0ab"),
            # Step 5 may advance without a partner. A partner in state 46 clears the flag
            # and sends the plan back to the common update without starting step 8.
            (0x57663c, "je", "0x576663"), (0x52dc24, "mov", "eax, dword ptr [eax + 0x45b4]"),
            (0x576659, "cmp", "dword ptr [ebp - 0x1c], 0x2e"), (0x57665d, "jne", "0x576663"),
            (0x57665f, "mov", "byte ptr [ebp - 0x10], 0"), (0x57666e, "je", "0x5766c6"),
            (0x5766c6, "jmp", "0x5768d2")])

    def test_state_46_empties_the_dropper_and_ends_by_itself_only_at_100(self):
        self.same([
            # The suckle state ends with status 4 once the hand is more than 100 from the mouth
            # (GetHandDistFromChrzMouth, the sprite's slot +0x40c) or no longer holds the sprite.
            (0x58b2c1, "call", "dword ptr [eax + 0x40c]"), (0x58b2ca, "cmp", "dword ptr [ebp - 0x10], 0x64"),
            (0x58b2ce, "jg", "0x58b309"), (0x58b2ee, "call", "dword ptr [edx + 0x438]"),
            (0x58b2fb, "je", "0x58b309"), (0x58b329, "push", "4"),
            (0x58b33f, "call", "dword ptr [eax + 0x5c]"),
            # A sprite with a positive medicine adjective skips the meal, the full test and the eyes. One of toy type
            # 35 that holds its dose (GetMedicine, slot +0x448) is emptied (SetMedicine(false), slot +0x444), and the
            # state ends with status 3 once value 4 is 100.
            (0x58b390, "push", "0x10"), (0x58b3a0, "call", "dword ptr [eax + 0x238]"), (0x58b3a8, "jle", "0x58b4e9"),
            (0x58b3c9, "push", "2"), (0x58b3d9, "call", "dword ptr [edx + 0x238]"), (0x58b3df, "cmp", "eax, 0x23"),
            (0x58b3e2, "jne", "0x58b4e4"), (0x58b408, "call", "dword ptr [edx + 0x448]"), (0x58b415, "je", "0x58b4e4"),
            (0x58b4b0, "push", "0"), (0x58b4ba, "call", "dword ptr [edx + 0x444]"),
            (0x58b4c0, "cmp", "dword ptr [ebp - 0x20], 0x64"), (0x58b4c6, "push", "3"),
            (0x58b4dc, "call", "dword ptr [edx + 0x5c]"), (0x58b4e4, "jmp", "0x58b657"),
            # The state's exit plays the sprite's foley type 5 (slot +0x384).
            (0x58b1c3, "push", "-1"), (0x58b1c5, "push", "5"), (0x58b1d5, "call", "dword ptr [eax + 0x384]"),
            # SuckleSprite1 enters state 46, and plan 15's step 36 calls it as plan 37's step 8 does.
            (0x52d295, "push", "0x2e"), (0x52d29a, "call", "0x5885da"), (0x56db91, "call", "dword ptr [edx + 0x82c]"),
            # The Sprite_Dropper constructor sets the dose. SetMedicine sets it and gives balls 0 and 1 colour 68 with
            # the dose and 63 without (XBallz::SetBallColor), and GetMedicine reads it.
            (0x62443a, "mov", "byte ptr [eax + 0x4570], 1"), (0x6255eb, "mov", "byte ptr [eax + 0x4570], cl"),
            (0x625600, "and", "eax, 5"), (0x625603, "add", "eax, 0x3f"), (0x625619, "push", "0"),
            (0x62561e, "call", "0x48916f"), (0x625633, "push", "1"), (0x625638, "call", "0x48916f"),
            (0x58b7fa, "mov", "al, byte ptr [eax + 0x4570]")])
        # Sprite_Dropper's table (VA 0x6d363c) holds SetMedicine and GetMedicine in slots +0x444 and +0x448.
        self.assertEqual(struct.unpack("<2I", self.read(0x6d363c + 0x444, 8)), (0x6255dc, 0x58b7f0))
        # No other code of the dropper writes its dose, and only these two calls go through slot +0x82c.
        self.assertEqual(sorted(row for row in self.naming(0x4570) if row[2].startswith("byte ptr [")), DOSE_WRITES)
        self.assertEqual(sorted(self.naming(0x82c)), [(0x56db91, "call", "dword ptr [edx + 0x82c]"),
                                                      (0x57675e, "call", "dword ptr [edx + 0x82c]")])

    def test_the_events_are_handled_after_the_biorhythms_and_before_the_goals(self):
        # RunUpdate calls HandleBiorhythms, HandleEvents and the goal manager's UpdateGoals (slot +0x14, VA 0x5ab1f2).
        self.same([(0x58814c, "call", "dword ptr [edx + 0x694]"), (0x58816a, "call", "dword ptr [edx + 0x8a0]"),
                   (0x5881a7, "call", "dword ptr [edx + 0x14]")])
        self.assertEqual(struct.unpack("<I", self.read(0x6c9b30 + 0x14, 4))[0], 0x5ab1f2)

    def test_goal_23_answers_the_cursors_event_20_at_priority_98_with_half_its_weight(self):
        self.same([
            # In context 0 an event other than 20, 5, 6, 21 and 4 takes priority 25, and event 20 takes 98 when its
            # second sprite is the cursor and 75 otherwise.
            (0x54a640, "cmp", "dword ptr [ebp + 0xc], 0"), (0x54a646, "cmp", "dword ptr [ebp + 0x10], 0x14"),
            (0x54a664, "mov", "dword ptr [ebp - 0x1d8], 0x19"), (0x54a678, "cmp", "edx, dword ptr [0x7c71a0]"),
            (0x54a68a, "and", "eax, 0x17"), (0x54a68d, "add", "eax, 0x4b"),
            # A second sprite other than none and the empty sprite must be the cursor, and the weight is then halved.
            (0x54a71a, "cmp", "edx, dword ptr [0x7c8c10]"), (0x54a976, "cmp", "edx, dword ptr [0x7c71a0]"),
            (0x54ac14, "fmul", "qword ptr [0x6cae98]")])
        self.assertEqual(struct.unpack("<d", self.read(0x6cae98, 8)), (0.5,))

    def test_the_suckle_goal_checks_comfort_and_refuses_a_sprite_in_a_strong_container(self):
        self.same([
            # FilterCryingForIt, then IsSpriteInStrongContainer1 and IFeelOKAbout about the sprite, then a second sprite
            # that must be the cursor, IFeelOKAbout about it and IFeelFinickyAbout, which must answer no.
            (0x54d90c, "call", "dword ptr [edx + 0x588]"), (0x54db13, "call", "dword ptr [edx + 0x464]"),
            (0x54db79, "call", "dword ptr [edx + 0x8d0]"), (0x54ddc4, "cmp", "edx, dword ptr [0x7c71a0]"),
            (0x54ddf8, "call", "dword ptr [edx + 0x8d0]"), (0x54de05, "je", "0x54de31"),
            (0x54de22, "call", "dword ptr [edx + 0x8d4]"), (0x54de2f, "je", "0x54de38"),
            # The weight starts at 500, and Execute sets byte 0x15d with plan 37.
            (0x54e254, "mov", "dword ptr [ebp - 0x14], 0x1f4"), (0x54e318, "mov", "byte ptr [edx + 0x15d], 1"),
            # IFeelOKAbout answers yes about any sprite.
            (0x560a82, "mov", "al, 1"), (0x560a86, "mov", "byte ptr [ebp - 4], 0"), (0x560a96, "inc", "eax"),
            # IFeelFinickyAbout answers no while GetTraitValue2(5) is at most 50.
            (0x560ab3, "push", "5"), (0x560ac1, "call", "dword ptr [edx + 0x4fc]"), (0x560ac9, "cmp", "eax, 0x32"),
            (0x560acc, "setg", "cl"), (0x560adf, "xor", "al, al")])

    def test_the_offer_test_skips_goal_26_a_priority_of_99_and_a_sprite_to_suckle(self):
        # HandleMiscEnvironment (VA 0x5564a8) offers nothing while the active goal is 26 or its priority is 99 or more,
        # draws percentChance(75) for the offer and does not offer a sprite of toy type 35 or one that can suckle (slot
        # +0x350).
        self.same([(0x556713, "cmp", "dword ptr [eax + 4], 0x1a"), (0x55673a, "cmp", "dword ptr [eax + 0x38], 0x63"),
                   (0x55673e, "jge", "0x556e7c"), (0x5568a1, "cmp", "eax, 0x23"),
                   (0x5568d2, "call", "dword ptr [edx + 0x350]"), (0x556a29, "push", "0x4b"),
                   (0x556a39, "call", "dword ptr [edx + 0x394]"), (0x556b0d, "mov", "ecx, dword ptr [ebp - 0x30]"),
                   (0x556b18, "jne", "0x556b4c")])

    def test_a_set_second_argument_doubles_the_reach_without_the_shrink(self):
        # IsLocomotionTargetReached shrinks a reach from 1 to 100 only while its second argument is clear, and doubles
        # the reach while it is set, as plan 37's step 5 sets it.
        self.same([(0x563d18, "cmp", "dword ptr [ebp - 0x2c], 0x64"), (0x563d22, "mov", "ecx, dword ptr [ebp + 0xc]"),
                   (0x563d2d, "jne", "0x563dd1"), (0x563ddc, "je", "0x563de6"), (0x563de1, "shl", "eax, 1")])

    def test_state_46_tracks_the_hand_with_the_torso_and_turns_forward_on_exit(self):
        for slot, address in {0x14c: 0x4db4fc, 0xec: 0x4d9b8f, 0x108: 0x4dbbd5}.items():
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)
        self.same([
            # SetTorsoTracking(true, cursor, 400) on entry, then stop and TorsoForward on exit.
            (0x58aea5, "push", "0x190"), (0x58aeaa, "mov", "eax, dword ptr [0x7c71a0]"),
            (0x58aeb0, "push", "1"), (0x58aeba, "call", "dword ptr [edx + 0x14c]"),
            (0x58afe5, "push", "0"), (0x58afef, "call", "dword ptr [edx + 0x14c]"),
            (0x58affd, "call", "dword ptr [edx + 0x108]"),
            # InitBabySprite gives channels 12 and 13 a divisor of two, damping 90 and rate 700.
            (0x583136, "push", "0x5a"), (0x583138, "push", "2"), (0x58313a, "push", "0x2bc"),
            (0x58313f, "mov", "edx, 0xc"), (0x58315e, "push", "0x5a"), (0x583160, "push", "2"),
            (0x583162, "push", "0x2bc"), (0x583167, "mov", "ecx, 0xd"),
            # SetTorsoTarget caps the distance before it takes the two components.
            (0x4d9d36, "cmp", "dword ptr [ebp - 0x2c], 0x40"),
            (0x4d9d3c, "mov", "dword ptr [ebp - 0x2c], 0x40")])
        # The base balls in the arm areas, in addition to the head and the explicit torso list.
        areas = struct.unpack("<240i", self.read(0x6cc8cc, 960))[::2]
        self.assertEqual([index for index, area in enumerate(areas) if area in {4, 5, 9, 10}],
                         [30, 31, *range(47, 59), *range(88, 94), *range(98, 102), 116, 117, 119])

    def test_state_46_turns_talk_and_look_off_and_its_exit_makes_a_hungry_baby_cry(self):
        self.same([
            # Every update turns automatic talking off, and the entry tracks the torso, turns the automatic look off,
            # looks at the cursor and stops the crying.
            (0x58acf9, "call", "dword ptr [edx + 0x524]"), (0x58aeba, "call", "dword ptr [edx + 0x14c]"),
            (0x58aeca, "call", "dword ptr [edx + 0x514]"), (0x58aee0, "call", "dword ptr [edx + 0x7f4]"),
            (0x58af9e, "call", "dword ptr [edx + 0x878]"),
            # The exit frees both again. Below fullness 10, or below 30 at a percent draw below 30, the baby wants the
            # sprite's concept (slot +0x240) and cries for it, SetWhatICurrentlyWant and SetCryingStage(0, concept).
            (0x58afbe, "call", "dword ptr [edx + 0x524]"), (0x58afce, "call", "dword ptr [edx + 0x514]"),
            (0x58b0bf, "push", "1"), (0x58b0cd, "call", "dword ptr [eax + 0x84c]"),
            (0x58b0d6, "cmp", "dword ptr [ebp - 0x18], 0xa"), (0x58b0dc, "cmp", "dword ptr [ebp - 0x18], 0x1e"),
            (0x58b0f9, "cmp", "edx, 0x1e"), (0x58b137, "call", "dword ptr [edx + 0x240]"),
            (0x58b146, "call", "dword ptr [edx + 0x608]"), (0x58b17c, "push", "0"),
            (0x58b186, "call", "dword ptr [edx + 0x878]")])
        # SetFreeToAutoTalk, SetFreeToAutoLook, LookAtSprite1, SetCryingStage and SetWhatICurrentlyWant.
        for slot, address in {0x524: 0x5db168, 0x514: 0x5db136, 0x7f4: 0x52c47d, 0x878: 0x52ec68,
                              0x608: 0x52fbd0}.items():
            with self.subTest(slot=hex(slot)):
                self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)

    def test_the_thermometer_reads_the_brain_value_it_asks_for(self):
        # GetBabyBiorhythm2 (VA 0x52dc30), which the Thermometer's update asks for value 5, answers the brain value of
        # a sprite whose slot +0x1c answers true, and 50 for any other.
        self.same([(0x52dc41, "call", "dword ptr [edx + 0x1c]"), (0x52dc4d, "mov", "eax, 0x32"),
                   (0x52dc63, "imul", "edx, edx, 0x2c"), (0x52dc69, "mov", "ecx, dword ptr [eax + 0x9b8]"),
                   (0x52dc7c, "call", "dword ptr [eax + 0xc]")])


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltSicknessTests(unittest.TestCase):
    def test_the_stock_feeding_points_turn_with_the_arm_and_head_about_the_belly(self):
        from tools.babyz.baby_appearance import baby_head

        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        master = lnz_sections(module.get("LNZ", "BABYMASTER"))
        for name in sorted(SPOTTED | {"CU"}):
            with self.subTest(appearance=name):
                form = {**master, **lnz_sections(module.get("LNZ", name))}
                self.assertEqual(len(form["ballz info"]), 120)
                self.assertEqual(form["key balls"][9].split()[0], "4")
                self.assertEqual(form["key balls"][11].split()[0], "95")
                # Points 120 and 121 take the body area of ball 119. The mouth follows the head.
                grips = [numbers(row) for row in form["add ball"][:2]]
                self.assertEqual([(row[0], row[11]) for row in grips], [(119, 0), (119, 0)])
                self.assertEqual(tuple(grips[1][1:4]), (0, 0, 0))
                self.assertIn(123, baby_head(form, 120)["balls"])

    def test_the_spots_come_with_the_adoptable_appearances(self):
        # Seventeen paint balls, all of a negative size, which SetChickenPoxLevel keeps as the spots. No other
        # appearance has a paint ball of a negative size, so a baby drawn from the stock appearance shows no spots.
        sizes = {}
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        for resource in module.resources:
            if resource.kind == "LNZ":
                rows = lnz_sections(module.get("LNZ", resource.name)).get("paint ballz", [])
                sizes[resource.name] = [int(row.replace(",", " ").split()[1]) for row in rows]
        self.assertEqual({name for name, found in sizes.items() if any(size < 0 for size in found)}, SPOTTED)
        self.assertEqual({len(sizes[name]) for name in SPOTTED}, {17})
        self.assertTrue(all(size < 0 for name in SPOTTED for size in sizes[name]))
        self.assertEqual(sizes["CU"], [])


if __name__ == "__main__":
    unittest.main()
