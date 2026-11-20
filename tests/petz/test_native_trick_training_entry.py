"""Original-byte evidence for how trick training starts and how a trick is learned.

EventTreat (Pet +7d4) inserts the TrainTricks goal by its registry index 102, not by
its descriptor ID 0x4e88. The treat's pickup and release events, the HandleEvents
reward branch, LearnTrick and the new-pet refresher count are pinned here.
"""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original trick training evidence")
class NativeTrickTrainingEntryEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("trick training evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def code(self, start, end):
        return [(i.address, i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def text(self, address):
        data = self.read(address, 64)
        return data[:data.index(0)].decode("ascii")

    def test_exported_names(self):
        exports = {e.address + 0x400000: e.name.decode() for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
        self.assertEqual(exports[0x5035A0], "?EventTreat@PetSprite@@UAEXAAVEventToken@@H@Z")
        self.assertEqual(exports[0x54F9D0], "??0GoalTrainTricks@@QAE@XZ")
        self.assertEqual(exports[0x57A4A0], "?LearnTrick@PetSprite@@UAEX_N@Z")
        self.assertEqual(exports[0x57A6F0], "?GetCurrentLearningRate@PetSprite@@UAEH_N@Z")
        self.assertEqual(exports[0x57E7D0], "?InitNewPetSprite@PetSprite@@EAEXH@Z")

    def test_train_tricks_registry_index_is_102(self):
        # The constructor stores ID 0x4e88; RegisterDefaultGoals (50c390) registers the goals in
        # call order, and GoalToken carries that registry index (Goal::GetRegistryIndex).
        self.assertIn((0x54F9E0, "push", "0x4e88"), self.code(0x54F9D0, 0x54F9F4))
        calls = [int(op, 16) for _, name, op in self.code(0x50C390, 0x50C390 + 0x1C4A) if name == "call" and op.startswith("0x")]
        goals = [address for address in calls if address >= 0x530000]
        self.assertEqual(len(goals), 107)
        self.assertEqual(goals.index(0x54F9D0), 102)

    def test_event_treat_adds_train_tricks_for_dogginess_100(self):
        self.assertEqual([self.word(t + 0x7D4) for t in (0x5B7E28, 0x5B88C0, 0x5B92D8)], [0x5035A0] * 3)
        # 5035ee: GetTraitValue2(self, 16) must be exactly 100; trait 16 is Dogginess (name table 63a7b8).
        self.assertEqual(self.code(0x5035EE, 0x503604), [
            (0x5035EE, "mov", "edx, dword ptr [esi]"), (0x5035F0, "push", "0x10"), (0x5035F2, "push", "esi"),
            (0x5035F3, "mov", "ecx, esi"), (0x5035F5, "call", "dword ptr [edx + 0x414]"),
            (0x5035FB, "cmp", "eax, 0x64"), (0x5035FE, "jne", "0x5037a8")])
        self.assertEqual([self.word(t + 0x414) for t in (0x5B7E28, 0x5B88C0, 0x5B92D8)], [0x4B8CA0] * 3)
        self.assertEqual(self.text(self.word(0x63A7B8 + 16 * 4)), "Dogginess")
        # Events 0, 2, 4 and 20 reach the goal branch (byte map 5037cc -> table 5037c4).
        cases = list(self.read(0x5037CC, 21))
        self.assertEqual([event for event, case in enumerate(cases) if case == 0], [0, 2, 4, 20])
        self.assertEqual(self.word(0x5037C4), 0x50361F)
        # 5036b4: GoalToken(102, 99) through 51a460, then GoalManager +10.
        self.assertEqual(self.code(0x5036B4, 0x5036C8)[0:2], [(0x5036B4, "push", "0x63"), (0x5036B6, "push", "0x66")])
        self.assertIn((0x5036C3, "call", "0x51a460"), self.code(0x5036B4, 0x5036C8))
        self.assertIn("call dword ptr [edx + 0x10]", [f"{n} {o}" for _, n, o in self.code(0x5036C8, 0x5036E0)])

    def test_treat_pickup_and_release_events(self):
        # Alpo pickup base 4a76f0 sends Event 2 (sprite, holder); release 4a7720 sends Event 3
        # below speed 30 and Event 5 otherwise, with the last holder.
        pickup = self.code(0x4A76F0, 0x4A7717)
        self.assertIn((0x4A7709, "push", "2"), pickup)
        self.assertIn((0x4A770B, "call", "0x4cefd0"), pickup)
        release = self.code(0x4A7720, 0x4A7772)
        self.assertIn((0x4A7729, "fcomp", "qword ptr [0x5b5490]"), release)
        self.assertEqual(struct.unpack("<d", self.read(0x5B5490, 8))[0], 30.0)
        self.assertIn((0x4A774C, "push", "3"), release)
        self.assertIn((0x4A7764, "push", "5"), release)

    def test_handle_events_rewards_a_dropped_treat(self):
        # HandleEvents 500050..5000c1: Event 3 or 5 for the current goal 102's first target,
        # with a recorded row (+3e2c), stops the mouth script and, within twice the pet's
        # width (+3e04), calls LearnTrick(1).
        self.assertEqual(self.code(0x500050, 0x5000C1), [
            (0x500050, "mov", "eax, dword ptr [esp + 0x10]"), (0x500054, "cmp", "eax, 3"), (0x500057, "je", "0x50005e"),
            (0x500059, "cmp", "eax, 5"), (0x50005C, "jne", "0x5000c1"),
            (0x50005E, "mov", "ecx, dword ptr [esi + 0x3d50]"), (0x500064, "mov", "eax, dword ptr [ecx]"),
            (0x500066, "call", "dword ptr [eax + 0xc]"), (0x500069, "cmp", "dword ptr [eax + 4], 0x66"), (0x50006D, "jne", "0x5000c1"),
            (0x50006F, "mov", "ecx, dword ptr [esi + 0x3d50]"), (0x500075, "mov", "edx, dword ptr [ecx]"),
            (0x500077, "call", "dword ptr [edx + 0xc]"), (0x50007A, "mov", "ecx, dword ptr [eax + 0x14]"), (0x50007D, "add", "eax, 8"),
            (0x500080, "cmp", "ecx, edi"), (0x500082, "jne", "0x5000c1"),
            (0x500084, "cmp", "dword ptr [esi + 0x3e2c], -1"), (0x50008B, "je", "0x5000c1"),
            (0x50008D, "mov", "eax, dword ptr [esi]"), (0x50008F, "push", "0x29a"), (0x500094, "push", "-1"), (0x500096, "mov", "ecx, esi"),
            (0x500098, "call", "dword ptr [eax + 0x3a0]"), (0x50009E, "mov", "edx, dword ptr [esi]"), (0x5000A0, "push", "edi"),
            (0x5000A1, "mov", "ecx, esi"), (0x5000A3, "call", "dword ptr [edx + 0x314]"),
            (0x5000A9, "mov", "ecx, dword ptr [esi + 0x3e04]"), (0x5000AF, "shl", "ecx, 1"), (0x5000B1, "cmp", "eax, ecx"),
            (0x5000B3, "jge", "0x5000c1"), (0x5000B5, "mov", "edx, dword ptr [esi]"), (0x5000B7, "push", "1"), (0x5000B9, "mov", "ecx, esi"),
            (0x5000BB, "call", "dword ptr [edx + 0x89c]")])

    def test_new_pet_refresher_count(self):
        # InitNewPetSprite 57e7eb: PetzInfo +8 = rand2(1, 3), the refreshers TrainTricks spends.
        self.assertEqual(self.code(0x57E7EB, 0x57E7FD), [
            (0x57E7EB, "push", "3"), (0x57E7ED, "push", "1"), (0x57E7EF, "mov", "edi, dword ptr [esi + 0x4b64]"),
            (0x57E7F5, "call", "0x490bc0"), (0x57E7FA, "mov", "dword ptr [edi + 8], eax")])


if __name__ == "__main__":
    unittest.main()
