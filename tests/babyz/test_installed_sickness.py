"""Compare the documented rules of the baby's illness and chicken pox with an installed Babyz.exe and its appearances.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_sickness`. Each case decodes the
instructions at addresses named in `docs/babyz/illness.md`, so a different build fails instead of passing silently.
The installation is read, never written.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile, lnz_sections

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
# The baby's routines of the illness by slot: HandleBiorhythms, GetTiredLevel, HandleSickness, SetChickenPoxLevel and
# PoxToggle.
SLOTS = {0x694: 0x55a218, 0x9d8: 0x59872f, 0x9dc: 0x55ae2a, 0xa1c: 0x597c16, 0xa20: 0x598431}
# The appearances whose paint balls are all spots (babyz/illness.md#the-spots).
SPOTTED = {"AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX", "BRB", "BRBX", "BRG", "BRGX", "WB", "WBX", "WG", "WGX"}
# Every instruction of the code that names baby field 0x46f0, 0x46f4 or 0x46f8: SetDiaperStatus and HandleBiorhythms
# set the first two to 1 or 0, the held and the tickled states clear the third, and HandleSickness compares all three
# with 25,200 (babyz/bugs/original/the-baby-never-falls-ill-while-it-plays.md).
NEGLECT = [(0x539cb1, "mov", "dword ptr [edx + 0x46f8], 0"), (0x55a633, "cmp", "dword ptr [eax + 0x46f4], 0"),
           (0x55a642, "mov", "dword ptr [ecx + 0x46f4], 1"), (0x55a65a, "mov", "dword ptr [edx + 0x46f4], 0"),
           (0x55ae6c, "cmp", "dword ptr [ecx + 0x46f8], 0x6270"), (0x55ae7b, "cmp", "dword ptr [edx + 0x46f0], 0x6270"),
           (0x55ae8a, "cmp", "dword ptr [eax + 0x46f4], 0x6270"), (0x590c0c, "cmp", "dword ptr [edx + 0x46f0], 0"),
           (0x590c18, "mov", "dword ptr [eax + 0x46f0], 1"), (0x590c3d, "mov", "dword ptr [ecx + 0x46f0], 0"),
           (0x5ccde7, "mov", "dword ptr [ecx + 0x46f8], 0")]


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the illness with Babyz.exe.")
class InstalledSicknessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")

    def read(self, address, size, image=None, base=IMAGE_BASE):
        image = image or self.exe
        offset = image.rva_offset(address - base, size)
        return image.data[offset:offset + size]

    def same(self, rows, image=None, base=IMAGE_BASE):
        """Each (address, mnemonic, operands) row decodes as written, in Babyz.exe or in `image` loaded at `base`."""
        found = [next(self.decoder.disasm(self.read(row[0], 15, image, base), row[0])) for row in rows]
        self.assertEqual([(item.address, item.mnemonic, item.op_str) for item in found], rows)

    def test_the_baby_keeps_the_routines_of_the_illness_in_its_slots(self):
        for slot, address in SLOTS.items():
            with self.subTest(slot=hex(slot)):
                self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)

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

    def test_the_illness_never_starts_while_the_baby_plays(self):
        # A well baby falls ill when one of the three fields is above 25,200, and none of them is ever set above 1.
        self.same([(0x55aeac, "mov", "byte ptr [eax + 0x95480], 1")])
        # Each of the four calls of the BabySprite constructor (VA 0x580438) takes the baby's 0x768c bytes through
        # PetzNew (VA 0x4a0bf2), which takes them from calloc, so the three fields start at 0.
        self.same([(0x519d13, "push", "0x768c"), (0x519d18, "call", "0x4a0ca4"), (0x519d3b, "call", "0x580438"),
                   (0x60ea9f, "push", "0x768c"), (0x60eaa4, "call", "0x4a0ca4"), (0x60eac7, "call", "0x580438"),
                   (0x60f476, "push", "0x768c"), (0x60f47b, "call", "0x4a0ca4"), (0x60f49e, "call", "0x580438"),
                   (0x6100f4, "push", "0x768c"), (0x6100f9, "call", "0x4a0ca4"), (0x61011c, "call", "0x580438"),
                   (0x4a0cab, "call", "0x4a0bf2"), (0x4a0c1b, "push", "1"), (0x4a0c23, "call", "dword ptr [0x6c83a8]")])
        name = struct.unpack("<I", self.read(0x6c83a8, 4))[0]
        self.assertEqual(self.read(IMAGE_BASE + name + 2, 7), b"calloc\0")
        start, size, offset = next(section for section in self.exe.sections
                                   if section[0] <= 0x55ae2a - IMAGE_BASE < section[0] + section[1])
        code, found = self.exe.data[offset:offset + size], set()
        for field in (0x46f0, 0x46f4, 0x46f8):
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
        self.assertEqual(sorted(found), NEGLECT)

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
            (0x597d13, "cmp", "dword ptr [eax + 0x9547c], 2"), (0x597d5e, "cmp", "dword ptr [ebp - 0x38], 0x15"),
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
            (0x56d90a, "push", "0x10"), (0x56d91a, "call", "dword ptr [edx + 0x238]"), (0x56d924, "push", "3"),
            (0x56d932, "call", "dword ptr [edx + 0x84c]"), (0x56d93c, "push", "4"), (0x56d950, "cmp", "eax, 0x32"),
            (0x56d955, "push", "0x24"),
            # State 25, the seat, makes the same test before it ends for a sprite within 20 of the suckle ball, and a
            # medicine that the baby turns down clears its flag.
            (0x5c588f, "push", "0x10"), (0x5c589f, "call", "dword ptr [eax + 0x238]"), (0x5c58a9, "push", "3"),
            (0x5c58b7, "call", "dword ptr [eax + 0x84c]"), (0x5c58c1, "push", "4"), (0x5c58d5, "cmp", "eax, 0x32"),
            (0x5c58da, "mov", "byte ptr [ebp - 0x1c], 0")])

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

    def test_the_thermometer_reads_the_brain_value_it_asks_for(self):
        # GetBabyBiorhythm2 (VA 0x52dc30), which the Thermometer's update asks for value 5, answers the brain value of
        # a sprite whose slot +0x1c answers true, and 50 for any other.
        self.same([(0x52dc41, "call", "dword ptr [edx + 0x1c]"), (0x52dc4d, "mov", "eax, 0x32"),
                   (0x52dc63, "imul", "edx, edx, 0x2c"), (0x52dc69, "mov", "ecx, dword ptr [eax + 0x9b8]"),
                   (0x52dc7c, "call", "dword ptr [eax + 0xc]")])

    def test_the_spots_come_with_the_adoptable_appearances(self):
        # Seventeen paint balls, all of a negative size, which SetChickenPoxLevel keeps as the spots. No other
        # appearance has a paint ball of a negative size, so a baby drawn from the stock appearance shows no spots.
        sizes = {}
        for resource in self.module.resources:
            if resource.kind == "LNZ":
                rows = lnz_sections(self.module.get("LNZ", resource.name)).get("paint ballz", [])
                sizes[resource.name] = [int(row.replace(",", " ").split()[1]) for row in rows]
        self.assertEqual({name for name, found in sizes.items() if any(size < 0 for size in found)}, SPOTTED)
        self.assertEqual({len(sizes[name]) for name in SPOTTED}, {17})
        self.assertTrue(all(size < 0 for name in SPOTTED for size in sizes[name]))
        self.assertEqual(sizes["CU"], [])


if __name__ == "__main__":
    unittest.main()
