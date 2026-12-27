"""Compare the baby's search of context 0 for sprite events with a supplied Babyz installation
(babyz/autonomous-play.md#other-events).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_event_search`. Each case decodes the
instructions at the addresses that `searchEventGoals` in `web/babyz/entry-playback.mjs`, `web/babyz/bubbles.mjs` and the
section cite in `Babyz.exe` and the toy modules.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tools.babyz.entry_animation import INVESTIGATE_METASCRIPTS, metascripts
from tools.babyz.nursery_browser import toy_class_setting

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
MODULE_BASE = 0x10000000
MACHINE = "Resource/Toyz/Bubble Machine.toy"
FLOWERS = "Resource/Toyz/Flowers.toy"
BABY_VTABLE = 0x6ce744
BUBBLE_VTABLE = 0x6dc134
BUTTERFLY_VTABLE = 0x10005684


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the search of the events.")
class InstalledEventSearchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        import pefile
        game = Path(GAME_DIR)
        cls.exe = PeFile(game / "Babyz.exe")
        cls.machine = PeFile(game / MACHINE)
        cls.flowers = PeFile(game / FLOWERS)
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        module = pefile.PE(str(game / MACHINE))
        cls.machine_imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                               for item in entry.imports if item.name}
        exe = pefile.PE(str(game / "Babyz.exe"), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"]])
        cls.exports = {}
        for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols:
            if symbol.name:
                cls.exports.setdefault(IMAGE_BASE + symbol.address, []).append(symbol.name.decode())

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

    def slot(self, table, offset):
        return struct.unpack("<I", self.read(table + offset, 4))[0]

    def test_goal_4_chases_a_flying_sprite_at_priority_98(self):
        # BabyGoalChaseSprite::Filter refuses a sprite whose adjective 0 is 4 or 5 before AmIOKToDoStuff, and after it a
        # baby whose energy, GetBabyBiorhythm2(0), lies below 25. It answers a sprite of toy type 12, of Mouselike,
        # adjective 37, above 50 or of Flies, adjective 35, above 0 at priority 98 with 500 times 1.0.
        self.same([(0x543867, "mov", "dword ptr [ebp - 0x18], 0x3ff00000"), (0x5438f1, "cmp", "eax, 4"),
                   (0x543921, "cmp", "eax, 5"), (0x543953, "call", "dword ptr [edx + 0x8c8]"),
                   (0x543977, "call", "dword ptr [edx + 0x84c]"), (0x54397d, "cmp", "eax, 0x19"),
                   (0x5439df, "push", "2"), (0x5439f5, "cmp", "eax, 0xc"), (0x543a0f, "push", "0x25"),
                   (0x543a25, "cmp", "eax, 0x32"), (0x543a3f, "push", "0x23"), (0x543a57, "jg", "0x543a60"),
                   (0x543c3b, "mov", "dword ptr [eax], 0x62"), (0x543c41, "mov", "dword ptr [ebp - 0x14], 0x1f4")])
        # Its Execute selects plan 4 for a baby below development stage 1 in skill 0 (GetDevelopmentStageForSkill,
        # slot +0x624), and for any other plan 29 at a draw below 50 for a flying sprite.
        self.same([(0x543d34, "push", "0"), (0x543d3e, "call", "dword ptr [edx + 0x624]"),
                   (0x543d47, "cmp", "dword ptr [ebp - 8], 1"), (0x543d4d, "call", "dword ptr [0x6c842c]"),
                   (0x543d60, "cmp", "edx, 0x32"), (0x543d7e, "push", "0x23"),
                   (0x543d92, "mov", "dword ptr [ebp - 0x1c], 0x1d"), (0x543d9b, "mov", "dword ptr [ebp - 0x1c], 4"),
                   (0x543da8, "mov", "dword ptr [eax + 0x44], ecx")])
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x8c8, 0x84c, 0x624)],
                         [0x560933, 0x52dc30, 0x44a03c])

    def test_the_red_toy_car_qualifies_for_a_chase_even_in_the_hand(self):
        # The car announces itself when turning or beeping. Its Mouselike of 60 clears
        # the strict 50 in BabyGoalChaseSprite, independently of the event number.
        car = PeFile(Path(GAME_DIR) / "Resource/Toyz/Red Toy Car.toy")
        self.same([(0x10001288, "mov", "dword ptr [esi + 0x3e08], 0x69"),
                   (0x100014aa, "push", "1"), (0x100014ac, "push", "2"),
                   (0x10001585, "push", "0x3c"), (0x10001587, "push", "0x25"),
                   (0x1000158b, "call", "dword ptr [edx + 0x23c]"),
                   (0x10002121, "push", "0x13"), (0x10002123, "call", "dword ptr [0x10005490]"),
                   (0x100021e8, "cmp", "dword ptr [esi + 0x9e4], 0xb"),
                   (0x100021fc, "mov", "cl, byte ptr [eax + 0x2b]"),
                   (0x10002203, "mov", "eax, 9"), (0x1000220a, "mov", "eax, 0x13"),
                   (0x1000221c, "call", "dword ptr [0x10005490]")], car, MODULE_BASE)
        self.same([(0x543a0f, "push", "0x25"), (0x543a1f, "call", "dword ptr [edx + 0x238]"),
                   (0x543a25, "cmp", "eax, 0x32"), (0x543a28, "jg", "0x543a60")])
        # Plan 4 ends the chase for IsSpriteInContainer1. A cursor holder answers false to
        # GetIsChrz. The next check casts the car's host to AlpoSprite. That cast fails for
        # the room (test_installed_toys), so only GetRooted could stop the chase. The car
        # keeps AlpoSprite's GetRooted at slot 0x334 (test_installed_toy_car).
        self.assertEqual(self.slot(BABY_VTABLE, 0x460), 0x5d6528)
        self.assertIn("??_7CursorSprite@@6BXSound@@@", self.exports[0x6d034c])
        self.assertEqual(self.slot(0x6d034c, 0x18), 0x419810)
        self.assertIn("?GetIsChrz@XSprite@@UBE_NXZ", self.exports[0x419810])
        self.assertIn("?GetRooted@AlpoSprite@@UAE_NXZ", self.exports[0x419810])
        self.same([(0x569a6b, "call", "dword ptr [edx + 0x460]"), (0x569a78, "je", "0x569a96"),
                   (0x569a8e, "call", "dword ptr [edx + 0x58]"), (0x5d6542, "call", "0x649b88"),
                   (0x5d655b, "call", "dword ptr [edx + 0x18]"), (0x5d6565, "je", "0x5d656e"),
                   (0x5d659e, "call", "0x6b4fde"), (0x5d65b6, "je", "0x5d6616"),
                   (0x5d660a, "call", "dword ptr [eax + 0x18]"), (0x419817, "xor", "al, al"),
                   (0x5d6614, "je", "0x5d6636"), (0x5d661e, "call", "dword ptr [edx + 0x334]"),
                   (0x5d662b, "jne", "0x5d6636"), (0x5d662d, "mov", "dword ptr [ebp - 0x28], 0"),
                   (0x5d6636, "mov", "dword ptr [ebp - 0x28], 1")])

    def test_a_chase_at_stage_zero_walks_at_least_once_watches_and_goes_again_below_200(self):
        # BabyGoalChaseSprite sets byte 0x15c. The plan dispatches by its step counter. It turns automatic
        # talking off, sets automatic look mode 1 and walks with tolerance 32 and the reset reach of 100.
        self.assertEqual(struct.unpack("<9I", self.read(0x569ccf, 36)),
                         (0x5698eb, 0x569a2b, 0x569a2b, 0x569a2b, 0x569930, 0x569961, 0x5699aa, 0x569a2b, 0x5699cc))
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x858, 0x7ec, 0x994, 0x840, 0x41c)],
                         [0x52d84a, 0x52c36c, 0x5942ad, 0x52d57e, 0x5d582e])
        self.same([(0x543d2d, "mov", "byte ptr [eax + 0x15c], 1"), (0x543d4b, "jl", "0x543d9b"),
                   (0x5698ae, "push", "0"), (0x5698b8, "call", "dword ptr [eax + 0x524]"),
                   (0x5698be, "push", "1"), (0x5698c8, "call", "dword ptr [edx + 0x514]"),
                   (0x5698e4, "jmp", "dword ptr [edx*4 + 0x569ccf]"), (0x5698f3, "call", "dword ptr [edx + 0x858]"),
                   (0x52d856, "mov", "dword ptr [eax + 0x4608], 0x64"),
                   (0x5698fc, "mov", "dword ptr [eax + 0x4614], 0x20"),
                   (0x569909, "mov", "byte ptr [ecx + 0x461f], 1"), (0x569925, "call", "dword ptr [eax + 0x7ec]")])
        # State 33 skips completion until the walk count at 0x7564 is nonzero.
        self.same([(0x56172a, "mov", "dword ptr [eax + 0x7564], 0"),
                   (0x562bb8, "mov", "al, byte ptr [edx + 0x461f]"), (0x562bc0, "je", "0x562bd2"),
                   (0x562bc5, "cmp", "dword ptr [ecx + 0x7564], 0"), (0x562bcc, "je", "0x562d53"),
                   (0x562cd6, "push", "3"), (0x562cec, "call", "dword ptr [eax + 0x5c]"),
                   (0x5634ca, "mov", "edx, dword ptr [ecx + 0x7564]"), (0x5634d0, "add", "edx, 1"),
                   (0x5634d6, "mov", "dword ptr [eax + 0x7564], edx")])
        # WaitAndWatchSprite2 with GetNearestActionForCorePose(0). Step 5 goes to 0 below 200, step 6 to 4.
        self.same([(0x569939, "push", "0"), (0x569943, "call", "dword ptr [edx + 0x994]"),
                   (0x569956, "call", "dword ptr [edx + 0x840]"), (0x569976, "call", "dword ptr [edx + 0x41c]"),
                   (0x56997c, "cmp", "eax, 0xc8"), (0x569981, "jge", "0x5699a5"),
                   (0x569983, "push", "0"), (0x56999d, "call", "dword ptr [edx + 0x68]"),
                   (0x5699aa, "push", "4"), (0x5699c4, "call", "dword ptr [edx + 0x68]")])
        # The running phase can succeed from 15 seconds on every 14th update. Otherwise it draws for a word.
        self.same([(0x569a99, "cmp", "dword ptr [eax + 0x3c], 0xf"), (0x569a9d, "jl", "0x569b40"),
                   (0x569aa9, "mov", "eax, dword ptr [ecx + 0x67c]"), (0x569ab0, "mov", "ecx, 0xe"),
                   (0x569ab9, "jne", "0x569b40"), (0x569ad2, "cmp", "edx, 5"),
                   (0x569b38, "call", "dword ptr [edx + 0x54]")])

    def test_a_chase_or_swat_can_name_a_target_the_baby_knows(self):
        # A successful timeout skips the 1 percent draw. Otherwise both plans need a target,
        # a concept above 30 and a negative answer from IsUnsureOfWordForConcept.
        self.same([(0x569adf, "je", "0x569b40"), (0x569b3b, "jmp", "0x569cc9"),
                   (0x569b40, "call", "dword ptr [0x6c842c]"), (0x569b53, "cmp", "edx, 1"),
                   (0x569b60, "je", "0x569c5b"), (0x569b6f, "cmp", "dword ptr [ebp - 0x2c], 0"),
                   (0x569b73, "je", "0x569c5b"), (0x569b90, "call", "dword ptr [edx + 0x240]"),
                   (0x569b98, "cmp", "eax, 0x1e"), (0x569b9b, "setg", "cl"), (0x569ba6, "je", "0x569c5b"),
                   (0x569bd2, "call", "dword ptr [edx + 0x3d4]"), (0x569bdf, "jne", "0x569c5b")])
        self.same([(0x576f41, "cmp", "eax, dword ptr [edx + 0x50]"), (0x576f44, "jle", "0x576fa5"),
                   (0x576fa0, "jmp", "0x57713e"), (0x576fa5, "call", "dword ptr [0x6c842c]"),
                   (0x576fb8, "cmp", "edx, 1"), (0x576fc5, "je", "0x5770d0"),
                   (0x576fd4, "cmp", "dword ptr [ebp - 0x5c], 0"), (0x576fd8, "je", "0x5770d0"),
                   (0x576ff5, "call", "dword ptr [edx + 0x240]"), (0x576ffd, "cmp", "eax, 0x1e"),
                   (0x577000, "setg", "cl"), (0x57700b, "je", "0x5770d0"),
                   (0x577037, "call", "dword ptr [edx + 0x3d4]"), (0x577044, "jne", "0x5770d0")])
        # GetABabyVocalization prepares the token at +0x7598 in tone 0 below 50, otherwise 4.
        # RequestBabyVocalization takes that token with drama 1. Only a free voice adjusts it again.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x5a0, 0x5a8, 0x5c0)],
                         [0x434849, 0x43530f, 0x434a5d])
        for start, concept in ((0x569bf0, 0x569c24), (0x57705f, 0x577099)):
            self.same([(start, "push", "0"), (start + 2, "push", "0"), (start + 4, "call", "dword ptr [0x6c842c]"),
                       (start + 0x17, "cmp", "edx, 0x32"), (start + 0x1a, "setl", "al"),
                       (start + 0x26, "and", "al, 0xfc"), (start + 0x28, "add", "eax, 4"),
                       (concept, "call", "dword ptr [edx + 0x240]"), (concept + 0xa, "add", "eax, 0x7598"),
                       (concept + 0x18, "call", "dword ptr [edx + 0x5a0]"), (concept + 0x1e, "push", "1"),
                       (concept + 0x23, "add", "eax, 0x7598"), (concept + 0x31, "call", "dword ptr [edx + 0x5a8]")])
        self.same([(0x434a3a, "call", "dword ptr [edx + 0x5c0]"), (0x43531f, "call", "0x5993e8"),
                   (0x43532d, "jmp", "0x435364"), (0x43535e, "call", "dword ptr [edx + 0x5c0]")])

    def test_a_reward_for_a_target_draws_once_without_soothing_or_learning(self):
        # Both exits of the chase and swat, the picture book, reacting to music, playing an instrument,
        # reaching, pickup, play in hand, hoarding, food fights, talking about a sprite and
        # teaching call HandleRewarded on the goal's sprite
        # with an empty partner and flags true, false before PlanSuccess.
        for sprite, flags, reward in [(0x5699ec, 0x5699f2, 0x569a09), (0x569b01, 0x569b07, 0x569b1e),
                                      (0x576ece, 0x576ed4, 0x576eeb), (0x576f66, 0x576f6c, 0x576f83),
                                      (0x570113, 0x57011c, 0x570136), (0x56b340, 0x56b349, 0x56b363),
                                      (0x571fbb, 0x571fc4, 0x571fde), (0x57383d, 0x573846, 0x573860),
                                      (0x56fa8c, 0x56fa92, 0x56faa9), (0x5725de, 0x5725e4, 0x5725fb),
                                      (0x56e359, 0x56e35f, 0x56e376), (0x56ce3b, 0x56ce41, 0x56ce58),
                                      (0x577678, 0x577681, 0x57769b), (0x578142, 0x57814b, 0x578165)]:
            self.same([(sprite, "mov", "ecx, dword ptr [eax + 0xc]"), (flags, "push", "0"), (flags + 2, "push", "1"),
                       (flags + 4, "mov", "edx, dword ptr [0x7c8c10]"), (reward, "call", "dword ptr [edx + 0x8dc]"),
                       (reward + 0x1a, "call", "dword ptr [edx + 0x54]")])
        # Argument 3 skips IncrementSoothed. Either nonempty sprite reaches percentChance(95).
        # Only a failed draw reaches LearnByReinforcement, whose entire body returns immediately.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x8dc, 0x87c, 0x394, 0x8e4)],
                         [0x5cf0e8, 0x52f68f, 0x4113d0, 0x5cfd9e])
        self.same([(0x5cf10c, "mov", "eax, dword ptr [ebp + 0x10]"), (0x5cf116, "jne", "0x5cf149"),
                   (0x5cf128, "call", "dword ptr [edx + 0x87c]"), (0x5cf152, "jne", "0x5cf164"),
                   (0x5cf15d, "jne", "0x5cf164"), (0x5cf15f, "jmp", "0x5cf51d"),
                   (0x5cf164, "mov", "edx, dword ptr [ebp + 0x10]"), (0x5cf16f, "je", "0x5cf195"),
                   (0x5cf171, "push", "0x5f"), (0x5cf181, "call", "dword ptr [edx + 0x394]"),
                   (0x4113d7, "call", "dword ptr [0x6c842c]"), (0x4113ea, "cmp", "edx, dword ptr [ebp + 8]"),
                   (0x5cf18e, "je", "0x5cf195"), (0x5cf190, "jmp", "0x5cf51d"),
                   (0x5cf1d1, "call", "dword ptr [edx + 0x8e4]"), (0x5cf384, "call", "dword ptr [edx + 0x8e4]")])
        self.assertEqual(self.read(0x5cfd9e, 13).hex(), "558bec51894dfc8be55dc21000")

    def test_state_40_names_an_offer_or_requests_a_sound_after_the_pop(self):
        # Plan 29 asks for an opening sound before entering state 40, except while crying.
        self.same([(0x5734c6, "cmp", "dword ptr [ecx + 0x5490], -1"), (0x5734cd, "jne", "0x57350e"),
                   (0x5734e2, "cmp", "edx, 0x32"), (0x5734f3, "push", "0x6f"), (0x5734f5, "push", "0x17"),
                   (0x5734f7, "call", "0x4f8f5f"), (0x573508, "call", "dword ptr [edx + 0x5bc]"),
                   (0x573529, "call", "dword ptr [edx + 0x818]")])
        # The first tone is 0 or 4. A refused pop returns before the word test. A block request
        # uses the wanted concept, while a toy uses its concept and the sprite overload at 100%.
        self.same([(0x55e1a8, "cmp", "edx, 0x4b"), (0x55e1b7, "and", "al, 0xfc"),
                   (0x55e1b9, "add", "eax, 4"), (0x55e1bf, "mov", "dword ptr [ecx + 0x7620], eax"),
                   (0x55edbd, "call", "dword ptr [edx + 0x578]"), (0x55edca, "je", "0x55edd1"),
                   (0x55edd4, "cmp", "dword ptr [eax + 0x7620], -1"), (0x55ee22, "call", "dword ptr [edx + 0x240]"),
                   (0x55ee33, "mov", "ecx, dword ptr [eax + 0x74cc]"),
                   (0x55ee4e, "call", "dword ptr [edx + 0x3d4]"), (0x55ee5b, "jne", "0x55efcb"),
                   (0x55eea4, "push", "0x64"), (0x55eebc, "call", "dword ptr [eax + 0x5a4]"),
                   (0x55eeeb, "call", "dword ptr [edx + 0x5a0]"), (0x55eef1, "push", "-1"),
                   (0x55ef02, "call", "dword ptr [edx + 0x5a8]")])
        # An uncertain word takes sound type 4 or 8. A take and a fumble both ask for 8.
        self.same([(0x55efcd, "push", "8"), (0x55efcf, "push", "4"), (0x55efd1, "call", "0x4f8f5f"),
                   (0x55efe2, "call", "dword ptr [edx + 0x5b8]"),
                   (0x55efeb, "mov", "dword ptr [eax + 0x7620], 0xffffffff"),
                   (0x55ed77, "push", "8"), (0x55ed81, "call", "dword ptr [edx + 0x5b8]"),
                   (0x434d8b, "call", "dword ptr [edx + 0x5d0]"), (0x434de2, "mov", "dword ptr [edx + 0x7518], 0x6d")])
        self.assertEqual([self.slot(0x434ee4, 4 * (kind - 1)) for kind in (4, 8)], [0x434d83, 0x434ddf])
        # Cue 2 with a second grip asks again at tone 4. Repeating the reach can queue tone 0.
        self.same([(0x55f082, "call", "dword ptr [eax + 0x448]"), (0x55f08b, "push", "2"),
                   (0x55f0a7, "cmp", "dword ptr [ecx + 0x3da8], 0"), (0x55f0ae, "jle", "0x55f0ec"),
                   (0x55f0e2, "mov", "dword ptr [ecx + 0x7620], 4"), (0x55f163, "cmp", "edx, 0x1e"),
                   (0x55f175, "mov", "dword ptr [ecx + 0x7620], 0")])
        for name, offset in (("Rubber Star Ball", 0x128a), ("Rubber Duo Ball", 0x128a), ("Block", 0x120b),
                             ("Stuffed Man", 0x1255), ("Pink Rag Doll", 0x127f), ("Brown Rag Doll", 0x127f),
                             ("Clown Doll", 0x127f), ("Panda Bear", 0x127f), ("Teddy Bear", 0x127f)):
            toy = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{name}.toy")
            self.same([(MODULE_BASE + offset, "mov", "dword ptr [esi + 0x3da8], 1")], toy, MODULE_BASE)

    def test_state_40_aims_the_right_arm_from_the_shoulder_before_the_grasp(self):
        # IsAnArmRBall includes areas 9 and 4. Key ball 11 anchors this arm's turn.
        self.same([(0x4273e9, "cmp", "dword ptr [eax], 9"), (0x4273f1, "cmp", "dword ptr [ecx], 4"),
                   (0x55e372, "mov", "edx, 0xb"), (0x55e3ba, "call", "0x4857c4"),
                   (0x55e45d, "cmp", "dword ptr [ebp - 0x68], 0x40")])
        areas = struct.unpack("<240i", self.read(0x6cc8cc, 960))[::2]
        self.assertEqual([i for i, area in enumerate(areas) if area in {4, 9}],
                         [31, 48, 50, 52, 54, 56, 58, 89, 91, 93, 99, 101, 117, 119])
        for defaults, aim, reset in [(0x55e0bf, 0x55e67f, 0x55e241), (0x55e0fa, 0x55e69d, 0x55e25b),
                                     (0x55e135, 0x55e6e6, 0x55e275)]:
            self.same([(defaults, "push", "0"), (defaults + 2, "push", "0x5a"), (defaults + 4, "push", "3"),
                       (defaults + 6, "push", "0x1f4"), (defaults + 0x20, "call", "0x4ae569"),
                       (aim, "call", "0x4ae505"), (reset, "call", "0x4ae49d")])
        # Each of yaw and pitch draws first for a new offset and otherwise for a change to it.
        for draw in (0x55e4f0, 0x55e56b):
            self.same([(draw, "cmp", "edx, 5"), (draw + 0x13, "call", "0x4f9165"),
                       (draw + 0x39, "cmp", "edx, 0x14"), (draw + 0x4c, "call", "0x4f9165")])
        # Subtract torso channels 12 and 13 and add 30 to pitch. Roll gets its own draw.
        self.same([(0x55e603, "mov", "edx, 0xc"), (0x55e621, "sub", "edx, dword ptr [ebp - 0x180]"),
                   (0x55e633, "mov", "eax, 0xd"), (0x55e651, "sub", "eax, dword ptr [ebp - 0x184]"),
                   (0x55e657, "add", "eax, 0x1e"), (0x55e66a, "mov", "edx, 9"), (0x55e688, "mov", "edx, 0xa"),
                   (0x55e6b5, "cmp", "edx, 0x14"), (0x55e6d1, "mov", "ecx, 0xb")])
        # Except for action 366 the torso tracks the cursor at rate 400. A grab ends tracking
        # and returns both arm aims to zero even before the three resets on state exit.
        self.assertEqual(self.slot(BABY_VTABLE, 0x14c), 0x4db4fc)
        self.same([(0x55f04e, "cmp", "dword ptr [eax + 0x5420], 0x16e"), (0x55f058, "je", "0x55f076"),
                   (0x55f05a, "push", "0x190"), (0x55f05f, "mov", "ecx, dword ptr [0x7c71a0]"),
                   (0x55f066, "push", "1"), (0x55f070, "call", "dword ptr [eax + 0x14c]"),
                   (0x55ec3c, "push", "0"), (0x55ec53, "call", "0x4ae505"),
                   (0x55ec58, "push", "0"), (0x55ec6f, "call", "0x4ae505"),
                   (0x55ec85, "push", "0"), (0x55ec8f, "call", "dword ptr [edx + 0x14c]")])

    def test_a_baby_that_can_crawl_can_reach_for_a_flying_sprite_without_taking_it(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x624, 0x818, 0x49c, 0x9d0, 0x5ec)],
                         [0x44a03c, 0x52cf9c, 0x5d7cea, 0x52fc6e, 0x52fa4d])
        # Goal 4 requires stage 1 in skill 0, draws below 50 and then tests adjective 35, Flies.
        self.same([(0x543d34, "push", "0"), (0x543d3e, "call", "dword ptr [edx + 0x624]"),
                   (0x543d47, "cmp", "dword ptr [ebp - 8], 1"), (0x543d4b, "jl", "0x543d9b"),
                   (0x543d60, "cmp", "edx, 0x32"), (0x543d6d, "je", "0x543d9b"),
                   (0x543d7e, "push", "0x23"), (0x543d88, "call", "dword ptr [edx + 0x238]"),
                   (0x543d90, "jle", "0x543d9b"), (0x543d92, "mov", "dword ptr [ebp - 0x1c], 0x1d"),
                   (0x543d9b, "mov", "dword ptr [ebp - 0x1c], 4")])
        # Plan 29 can cry once for a named target after seven seconds. A flying sprite is exempt from both
        # the distance and holder tests, but the ten-second limit still applies.
        self.same([(0x573529, "call", "dword ptr [edx + 0x818]"), (0x573541, "cmp", "dword ptr [ecx + 0x3c], 7"),
                   (0x573561, "mov", "byte ptr [ecx + 0x8c], 1"), (0x57358e, "call", "dword ptr [eax + 0x240]"),
                   (0x573594, "cmp", "eax, -1"), (0x5735b8, "call", "dword ptr [edx + 0x9d0]"),
                   (0x5735c7, "and", "eax, 0x1e"), (0x5735ca, "add", "eax, 0x14"),
                   (0x57362f, "call", "dword ptr [edx + 0x878]"), (0x573796, "cmp", "dword ptr [edx + 0x3c], 0xa"),
                   (0x57379a, "jg", "0x5737f6"), (0x5737bd, "cmp", "eax, 0x190"),
                   (0x5737dc, "push", "0x23"), (0x5737f4, "jg", "0x573812"), (0x573b9b, "push", "0x23"),
                   (0x573bb3, "jg", "0x573bce")])
        # State 40 passes 1 as argument 7 on either outcome of ShouldWeFumbleGrasp. AttachSprite then returns
        # without taking a sprite whose GetGrabable is false. The successful reach can still soothe a cry.
        self.same([(0x55e8a6, "call", "dword ptr [eax + 0x630]"), (0x55e8b3, "je", "0x55e902"),
                   (0x55e8b7, "push", "1"), (0x55e8de, "call", "dword ptr [edx + 0x49c]"),
                   (0x55e904, "push", "1"), (0x55e92b, "call", "dword ptr [edx + 0x49c]"),
                   (0x5d7d37, "call", "dword ptr [edx + 0x294]"), (0x5d7d44, "jne", "0x5d7d57"),
                   (0x5d7d46, "mov", "eax, dword ptr [ebp + 0x20]"), (0x5d7d50, "je", "0x5d7d57"),
                   (0x5d7d52, "jmp", "0x5d810d"), (0x55e989, "call", "dword ptr [edx + 0x9d0]"),
                   (0x55e9c6, "call", "dword ptr [edx + 0x5ec]"), (0x52fa63, "mov", "dword ptr [ecx + 0x5494], 4"),
                   (0x55ea16, "push", "0xf"), (0x55ea18, "push", "5")])

    def test_a_pillow_sit_keeps_a_greeting_waiting_but_a_peer_tickle_can_match_its_priority(self):
        # Goal 18 at 99. The pillow constructor changes +0x18, leaving the HandleEvents
        # exclusion at +0x19 clear. The awake baby can still introduce a playmate.
        self.same([(0x5ca8a9, "push", "0x63"), (0x5ca8ab, "push", "0x12"),
                   (0x547814, "call", "0x5aa69f"), (0x5aa6ff, "mov", "byte ptr [edx + 0x19], 0"),
                   (0x547825, "mov", "byte ptr [edx + 0x18], 0"), (0x530712, "call", "dword ptr [edx + 0x928]"),
                   (0x53073c, "mov", "cl, byte ptr [eax + 0x19]"), (0x530753, "je", "0x53075a"),
                   (0x530bb8, "push", "0x62"), (0x530bba, "push", "0xa"), (0x530db4, "push", "0x18")])
        # EventBaby replies 24 and 25 pass 98. Event 27 keeps the current priority
        # above 98, with a look at 100 or on a 20 percent draw. At 98 and above an
        # equal priority goes first and the interrupted goal waits.
        self.same([(0x531268, "mov", "dword ptr [ebp - 0x20], 0x62"),
                   (0x531854, "mov", "eax, dword ptr [ebp - 0x20]"), (0x531857, "push", "eax"),
                   (0x531858, "push", "0xa"), (0x53198c, "mov", "eax, dword ptr [ebp - 0x20]"),
                   (0x53198f, "push", "eax"), (0x531990, "push", "0xa"),
                   (0x531f12, "mov", "eax, dword ptr [eax + 0x38]"), (0x531f15, "mov", "dword ptr [ebp - 0x34], eax"),
                   (0x531f18, "cmp", "dword ptr [ebp - 0x34], 0x64"), (0x531f27, "cmp", "dword ptr [ebp - 0x34], 0x62"),
                   (0x531f2b, "jge", "0x531f34"), (0x531f34, "push", "0x14"),
                   (0x531fc1, "mov", "eax, dword ptr [ebp - 0x34]"), (0x531fc4, "push", "eax"),
                   (0x531fc5, "push", "0xa"), (0x5ab83f, "cmp", "dword ptr [ebp - 0x18], 0x62"),
                   (0x5ab85a, "cmp", "edx, dword ptr [eax + ecx + 0x38]"), (0x5ab85e, "jl", "0x5ab862"),
                   (0x5ab921, "mov", "dword ptr [edx + eax + 0x34], 2")])

    def test_the_first_note_from_an_unfamiliar_musician_starts_a_meeting_before_toy_search(self):
        # The Drum and Floor Piano send the musician on ordinary hits as well as every third hit.
        self.same([(0x6260cb, "mov", "edx, dword ptr [ebp + 8]"), (0x6260d3, "push", "0x11"),
                   (0x6260d5, "call", "0x5f4c66"), (0x6260e1, "mov", "ecx, dword ptr [ebp + 8]"),
                   (0x6260e9, "push", "0xd"), (0x6260eb, "call", "0x5f4c66"),
                   (0x6343fa, "mov", "edx, dword ptr [ebp + 0xc]"), (0x634402, "push", "0x11"),
                   (0x634404, "call", "0x5f4c66"), (0x634410, "mov", "ecx, dword ptr [ebp + 0xc]"),
                   (0x634418, "push", "0xd"), (0x63441a, "call", "0x5f4c66")])
        # HandleEvents first looks at the instrument. Events 13 and 17 fall outside the 28 to 32
        # exception. A first meeting posts event 24 and skips the rest of the current event.
        self.same([(0x5308c6, "cmp", "dword ptr [ebp - 0x2c], 0xd"),
                   (0x5308cc, "cmp", "dword ptr [ebp - 0x2c], 0x11"), (0x53094a, "call", "dword ptr [edx + 0x7f4]"),
                   (0x530a66, "call", "dword ptr [edx + 0x1c]"), (0x530a7f, "je", "0x530dc9"),
                   (0x530a85, "cmp", "dword ptr [ebp - 0x2c], 0x1c"), (0x530a89, "jl", "0x530a95"),
                   (0x530a8b, "cmp", "dword ptr [ebp - 0x2c], 0x20"), (0x530a8f, "jle", "0x530dc9"),
                   (0x530aa7, "call", "dword ptr [eax + 0x75c]"), (0x530ab0, "jne", "0x530dc9"),
                   (0x530bb8, "push", "0x62"), (0x530bba, "push", "0xa"), (0x530db4, "push", "0x18"),
                   (0x530dbe, "call", "dword ptr [eax + 0x410]"), (0x530dc4, "jmp", "0x53039e"),
                   (0x530f76, "call", "dword ptr [edx + 0x8bc]"), (0x531062, "call", "dword ptr [eax + 0x3c]")])

    def test_unfamiliar_toys_use_their_class_and_queue_one_investigation(self):
        # Normal shell, toy, no trainable treat, unknown, awake, quiet and outside the high chair type.
        self.assertEqual(self.slot(BABY_VTABLE, 0x8a4), 0x531126)
        self.assertEqual(self.slot(BABY_VTABLE, 0x76c), 0x57e5bb)
        self.assertEqual(self.slot(BABY_VTABLE, 0x8c0), 0x532750)
        self.same([(0x530a14, "mov", "cl, byte ptr [eax + 0x2b]"), (0x530a3f, "jne", "0x530ed5"),
                   (0x530a4a, "cmp", "dword ptr [eax + 0x30], 0"), (0x530a4e, "je", "0x530ed5"),
                   (0x530dd9, "cmp", "eax, 6"), (0x530e15, "call", "dword ptr [edx + 0x8a4]"),
                   (0x531137, "push", "0xc"), (0x531149, "cmp", "eax, 0x64"),
                   (0x530e2d, "push", "1"), (0x530e45, "call", "dword ptr [eax + 0x76c]"),
                   (0x530e56, "jne", "0x530e63"), (0x530e63, "cmp", "dword ptr [ebp - 0x2c], 0x16"),
                   (0x530e77, "call", "dword ptr [edx + 0x418]"), (0x530e8c, "cmp", "dword ptr [eax + 0x5490], -1"),
                   (0x530ea5, "cmp", "eax, 0x1e"), (0x530ea8, "je", "0x530ed5"),
                   (0x530ecf, "call", "dword ptr [edx + 0x8c0]")])
        # HandleEvents asks silently. Only an unknown sprite on the non-silent path
        # can trigger event 22 in the ordinary shell, and the play partner is a character.
        self.assertEqual(self.slot(BABY_VTABLE, 0x50c), 0x5dacb0)
        self.same([(0x57e677, "je", "0x57e6b1"), (0x57e6ab, "je", "0x57e785"),
                   (0x57e6ce, "mov", "ecx, dword ptr [ebp + 0x10]"), (0x57e6d9, "jne", "0x57e780"),
                   (0x57e74d, "push", "0x1e"), (0x57e770, "push", "0x16"),
                   (0x57e77a, "call", "dword ptr [eax + 0x410]"),
                   (0x59739d, "call", "dword ptr [edx + 0x76c]")])
        # GetSpriteRelationship returns DoIKnowOfSprite at +4. An ordinary toy checks the signed
        # class in the 36-byte key record, without reading the association score.
        self.same([(0x57e62e, "call", "0x5b547e"), (0x57e636, "mov", "byte ptr [ecx + 4], al"),
                   (0x5b549e, "call", "0x5b4c75"), (0x5b54bb, "mov", "ecx, dword ptr [eax + 0x10]"),
                   (0x5b54c7, "jge", "0x5b55b2"), (0x5b556f, "imul", "eax, eax, 0x24"),
                   (0x5b5578, "mov", "ax, word ptr [edx + eax + 0x20]"),
                   (0x5b5590, "movsx", "esi, word ptr [ebp - 0x2c]"),
                   (0x5b559c, "call", "dword ptr [edx + 0x234]"), (0x5b55a5, "cmp", "esi, eax"),
                   (0x5b55a9, "mov", "al, 1"), (0x5b55b2, "xor", "al, al")])
        # GetCurrentGoalOf(16, ..., 75) skips a second investigation except for event 20.
        self.same([(0x532798, "mov", "dword ptr [ebp - 0x1c], 0x4b"), (0x5327b0, "push", "0x10"),
                   (0x5327d0, "call", "dword ptr [eax + 8]"), (0x5327df, "je", "0x532808"),
                   (0x5327e4, "cmp", "dword ptr [ecx + 4], 0x14"), (0x532803, "jmp", "0x532b0d"),
                   (0x532861, "push", "0x10"), (0x5328af, "call", "dword ptr [edx + 0x10]")])

    def test_discovery_identifies_the_tool_plant_or_visitor_in_its_own_right(self):
        # Seeds and butterflies have their own LoadInfo entries alongside their boxes or bowl.
        for name, ids in (("Spoon", (10071,)), ("Milk Bottle", (10043,)), ("Medicine Dropper", (10029,)),
                          ("Tulip Seeds", (10068, 10069)), ("Daisy Seeds", (10064, 10065)),
                          ("Rose Seeds", (10066, 10067)), ("Flowers", (10008, 10009))):
            with self.subTest(name=name):
                module = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{name}.toy")
                self.assertEqual([toy_class_setting(module, index) for index in range(len(ids))],
                                 [f' data-toy-class="{ident}"' for ident in ids])

    def test_investigation_approaches_watches_then_learns_before_event_21(self):
        # Goal 16 allows a rooted plant through both container checks. Phase 1 starts plan 18.
        self.same([(0x547129, "call", "dword ptr [edx + 0x464]"), (0x54714f, "call", "dword ptr [edx + 0x334]"),
                   (0x54715c, "jne", "0x54716d"), (0x547182, "call", "dword ptr [edx + 0x460]"),
                   (0x5471a8, "call", "dword ptr [edx + 0x334]"), (0x5471b5, "jne", "0x5471c3"),
                   (0x5471c6, "mov", "dword ptr [ecx + 0x3c], 1"), (0x5471f3, "mov", "dword ptr [edx + 0x44], 0x12")])
        self.assertEqual(list(self.read(0x56ef8b, 21)), [0, 1, 2, 7, 3, 4, 5] + [7] * 13 + [6])
        self.assertEqual(struct.unpack("<8I", self.read(0x56ef6b, 32)),
                         (0x56e906, 0x56e965, 0x56e9b9, 0x56e9fb, 0x56eb26, 0x56eb86, 0x56ec3d, 0x56ee0b))
        # GetIsSuckleable, Spoon and Dropper go straight to step 20 before the random draw.
        self.same([(0x56e827, "call", "dword ptr [edx + 0x350]"), (0x56e834, "jne", "0x56e8ac"),
                   (0x56e855, "cmp", "eax, 0x32"), (0x56e858, "je", "0x56e8ac"),
                   (0x56e885, "cmp", "eax, 0x23"), (0x56e888, "je", "0x56e8ac"),
                   (0x56e89d, "cmp", "edx, 0x1e"), (0x56e8ac, "push", "0x14"),
                   (0x56e90e, "call", "dword ptr [edx + 0x858]"), (0x56e917, "mov", "dword ptr [eax + 0x4614], 0x20"),
                   (0x56e924, "mov", "byte ptr [ecx + 0x461c], 1"), (0x56e92e, "mov", "byte ptr [edx + 0x4629], 1"),
                   (0x56e95a, "call", "dword ptr [edx + 0x7ec]"),
                   (0x56e968, "cmp", "dword ptr [eax + 0x40], 0xf"), (0x56e96c, "jle", "0x56e9b4"),
                   (0x56e983, "call", "dword ptr [edx + 0x344]"), (0x56ea0e, "cmp", "edx, 0x19"),
                   (0x56ea36, "push", "8"), (0x56ea4c, "cmp", "eax, 0x64"), (0x56ea74, "call", "dword ptr [edx + 0x334]"),
                   (0x56ea81, "jne", "0x56eac4"), (0x56ea98, "call", "dword ptr [edx + 0x444]"),
                   (0x56eaa2, "push", "0x14"),
                   (0x56eac7, "mov", "dword ptr [eax + 0x4c], 0"), (0x56eafa, "cmp", "edx, 0x32"),
                   (0x56eb09, "and", "al, 0xfe"), (0x56eb0b, "add", "eax, 0x33"),
                   (0x56eb1b, "call", "dword ptr [eax + 0x840]"), (0x56eb3d, "call", "dword ptr [edx + 0x6b4]"),
                   (0x56eb5f, "push", "0"), (0x56eb99, "cmp", "edx, 0x32"),
                   (0x56ebf9, "push", "0x14"), (0x56ec1b, "push", "0x14"),
                   (0x56ed22, "call", "0x5b55bb"), (0x5b5631, "call", "0x5b547e"),
                   (0x5b56bb, "push", "0"), (0x5b56fd, "call", "0x5b6cff"),
                   (0x56ed9c, "push", "0x15"), (0x56eda6, "call", "dword ptr [edx + 0x410]"),
                   (0x56edc0, "call", "dword ptr [edx + 0xc]"), (0x56edcc, "mov", "ecx, dword ptr [eax + 0xc]"),
                   (0x56edd2, "push", "0"), (0x56edd4, "push", "1"),
                   (0x56ede9, "call", "dword ptr [edx + 0x8dc]"), (0x56ee03, "call", "dword ptr [edx + 0x54]")])

    def test_investigation_watches_reuse_the_cry_and_sitting_actions(self):
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table(self.exe.data)
        sources = [(key, ScpFile(module.get("SCP", key), specs)) for key in ("BABY", "CU")]
        turn = [["setFudgerTarget2", 5, ["rand2", -20, 20]], ["playAction2", 3, 1]]
        watch = [[["startBlockLoop1", ["rand2", 2, 4]], ["playAction2", 50, 1], *turn, *turn, ["endBlock0"]]]
        self.assertEqual(metascripts(sources, INVESTIGATE_METASCRIPTS), {"49": watch, "51": watch})

    def test_a_held_toy_keeps_the_watch_after_the_investigation_approach(self):
        # GetSpriteHoldingSprite1 returns the cursor for a toy grabbed by the hand.
        self.assertEqual(self.slot(BABY_VTABLE, 0x444), 0x5d6979)
        self.same([(0x5d698e, "call", "0x649b88"), (0x649bf0, "call", "dword ptr [edx + 0x28c]"),
                   (0x649bf6, "cmp", "eax, dword ptr [0x7c71a0]"), (0x649bfc, "jne", "0x649c50"),
                   (0x649bfe, "mov", "eax, dword ptr [0x7c71a0]"), (0x649c03, "mov", "dword ptr [ebp - 0x20], eax"),
                   (0x649c48, "mov", "eax, dword ptr [ebp - 0x20]")])
        # Plan 18 step 4 skips the watch only below 25 percent for a small, unrooted toy with no holder.
        # Step 5 rechecks reach. If it has changed, reset the queue and approach the toy again.
        self.same([(0x56ea1b, "je", "0x56eac4"), (0x56ea4f, "jge", "0x56eac4"), (0x56ea81, "jne", "0x56eac4"),
                   (0x56ea98, "call", "dword ptr [edx + 0x444]"), (0x56ea9e, "test", "eax, eax"),
                   (0x56eaa0, "jne", "0x56eac4"), (0x56eaa2, "push", "0x14"),
                   (0x56eb2f, "push", "1"), (0x56eb3d, "call", "dword ptr [edx + 0x6b4]"),
                   (0x56eb48, "cmp", "eax, 1"), (0x56eb4b, "je", "0x56eb81"), (0x56eb4d, "push", "5"),
                   (0x56eb4f, "push", "0"), (0x56eb59, "call", "dword ptr [edx + 0x98]"), (0x56eb5f, "push", "0")])

    def test_handle_events_takes_neither_the_distant_dog_nor_a_bubble_for_a_toy_a_mouse_or_a_baby(self):
        # A sprite of adjective 0 of 6 goes the way of an unfamiliar sprite, and any other only when IsThisAMouse, slot
        # +0x344, answers yes, which asks the sprite's GetIsMice, slot +0x2c. XSprite's answers no, and the bubble keeps
        # it. A second sprite whose GetIsBaby, slot +0x1c, answers yes calls EventBaby, slot +0x8ac.
        self.same([(0x530dd9, "cmp", "eax, 6"), (0x530df0, "call", "dword ptr [edx + 0x344]"),
                   (0x530ecf, "call", "dword ptr [edx + 0x8c0]"), (0x530f84, "call", "dword ptr [edx + 0x1c]"),
                   (0x530fb5, "call", "dword ptr [edx + 0x8ac]"), (0x4110f7, "call", "dword ptr [edx + 0x2c]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x344), 0x4110e0)
        self.assertEqual(self.slot(BUBBLE_VTABLE, 0x2c), 0x419810)
        self.assertIn("?GetIsMice@XSprite@@UBE_NXZ", self.exports[0x419810])

    def test_the_four_crackers_and_the_cookie_are_type_55_with_edible_100(self):
        for name, count in (("Cracker Box", 4), ("Cookie Jar", 1)):
            toy = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{name}.toy")
            for index in range(count):
                with self.subTest(toy=name, index=index):
                    start = 0x1000121b + index * 0x3d0
                    self.same([(start, "push", "0x37"), (start + 2, "push", "2"),
                               (start + 4, "call", "dword ptr [eax + 0x23c]"),
                               (start + 0x99, "push", "0x64"), (start + 0x9b, "push", "0xc"),
                               (start + 0x9f, "call", "dword ptr [edx + 0x23c]")], toy, MODULE_BASE)

    def test_an_eating_goal_of_priority_at_least_98_blocks_reaching_for_an_edible_offer(self):
        # HandleMiscEnvironment samples the offer every seven shell updates. After fourteen updates with the
        # same offer it checks the face and looks up goal 7, with either sprite allowed and minimum priority 98.
        self.assertEqual(self.slot(0x6c9b30, 8), 0x5ac3fa)  # GoalManager::GetCurrentGoalOf
        self.same([(0x55651c, "mov", "eax, dword ptr [ecx + 0x67c]"), (0x556523, "mov", "ecx, 7"),
                   (0x55652c, "jne", "0x5570cc"), (0x556540, "call", "dword ptr [eax + 0x418]"),
                   (0x5566a1, "sub", "eax, dword ptr [edx + 0x5434]"), (0x5566a7, "cmp", "eax, 0xe"),
                   (0x5566aa, "jl", "0x556e7c"), (0x5566e3, "call", "dword ptr [edx + 0x998]"),
                   (0x55675d, "push", "0x62"), (0x55675f, "push", "0"), (0x556761, "push", "0"),
                   (0x556763, "push", "7"), (0x556783, "call", "dword ptr [edx + 8]"),
                   (0x5ac571, "mov", "edx, dword ptr [ecx + edx + 0x38]"),
                   (0x5ac575, "cmp", "edx, dword ptr [ebp + 0x18]"), (0x5ac578, "jl", "0x5ac5a3")])
        # A positive Edible blocks the reach with that goal, or at another 75 percent draw without it.
        # The ordinary offer can still add goal 26 at priority 99.
        self.same([(0x55678f, "mov", "byte ptr [ebp - 0x2c], al"), (0x5567cb, "push", "0xc"),
                   (0x5567e5, "setg", "cl"), (0x55680e, "mov", "byte ptr [ebp - 0x38], dl"),
                   (0x556a29, "push", "0x4b"), (0x556a89, "call", "dword ptr [edx + 0x60c]"),
                   (0x556ac8, "mov", "edx, dword ptr [ebp - 0x2c]"), (0x556ad3, "je", "0x556ae1"),
                   (0x556ad5, "mov", "eax, dword ptr [ebp - 0x38]"), (0x556adf, "jne", "0x556b4c"),
                   (0x556aec, "je", "0x556b0d"), (0x556aee, "push", "0x4b"),
                   (0x556afe, "call", "dword ptr [eax + 0x394]"), (0x556b0b, "jne", "0x556b4c"),
                   (0x556c2b, "mov", "dword ptr [ebp - 0x32c], 0x1a"), (0x556c90, "push", "0x63"),
                   (0x556ce5, "call", "dword ptr [edx + 0x10]")])

    def test_goal_7_refuses_a_fixture_a_sprite_in_a_strong_container_and_one_that_is_not_food(self):
        # BabyGoalEat::Filter asks FilterCryingForIt first and refuses a sprite whose adjective 0 is 4 or 5, one in a
        # strong container and one whose Edible, adjective 12, lies below 99, without a draw.
        self.same([(0x544587, "call", "dword ptr [eax + 0x588]"), (0x544635, "cmp", "eax, 4"),
                   (0x544668, "cmp", "eax, 5"), (0x5447af, "call", "dword ptr [edx + 0x464]"),
                   (0x5447d6, "push", "0xc"), (0x5447ec, "cmp", "eax, 0x63")])

    def test_the_baby_can_be_finicky_about_the_hand_offering_food_or_medicine(self):
        # Both Eat and SuckleSprite require the cursor as the second sprite and stop on a refusal.
        self.assertEqual(self.slot(BABY_VTABLE, 0x8d4), 0x560a9d)
        self.same([(0x544a43, "cmp", "edx, dword ptr [0x7c8c10]"), (0x544a57, "jmp", "0x5451fe"),
                   (0x544a64, "cmp", "edx, dword ptr [0x7c71a0]"), (0x544a78, "jmp", "0x5451fe"),
                   (0x544ac2, "call", "dword ptr [edx + 0x8d4]"), (0x544ad3, "jmp", "0x5451fe"),
                   (0x54ddc4, "cmp", "edx, dword ptr [0x7c71a0]"), (0x54ddd8, "jmp", "0x54e2dd"),
                   (0x54de22, "call", "dword ptr [edx + 0x8d4]"), (0x54de33, "jmp", "0x54e2dd")])
        # IFeelFinickyAbout requires GetTraitValue2(5) > 50. Fullness above 90 skips the 10 percent draw.
        self.same([(0x560ab3, "push", "5"), (0x560ac1, "call", "dword ptr [edx + 0x4fc]"),
                   (0x560ac9, "cmp", "eax, 0x32"), (0x560acc, "setg", "cl"), (0x560adf, "xor", "al, al"),
                   (0x560ae6, "push", "1"), (0x560af4, "call", "dword ptr [edx + 0x84c]"),
                   (0x560afc, "cmp", "eax, 0x5a"), (0x560aff, "setg", "cl"),
                   (0x560b08, "cmp", "edx, dword ptr [0x7c71a0]"), (0x560b1a, "jne", "0x560b35"),
                   (0x560b1c, "push", "0xa"), (0x560b26, "call", "dword ptr [edx + 0x394]"),
                   (0x560b33, "je", "0x560b55"), (0x560b35, "push", "0x19"),
                   (0x560b3f, "call", "dword ptr [edx + 0x394]"), (0x560b4c, "je", "0x560b55"),
                   (0x560b4e, "mov", "al, 1")])
        # The cursor fails all three remaining sprite checks, so they consume no extra draws.
        self.assertEqual([self.slot(0x6d034c, slot) for slot in (0x30, 0x2c, 0x1c)], [0x419810] * 3)
        self.same([(0x560b5d, "call", "dword ptr [edx + 0x30]"), (0x560bb2, "call", "dword ptr [edx + 0x2c]"),
                   (0x560bd8, "call", "dword ptr [edx + 0x1c]"), (0x419817, "xor", "al, al")])

    def test_the_next_hand_food_replaces_the_cursor_after_a_treat(self):
        # PossiblyChompDownOnFood gives the cursor to the feeder, goal and plan. The final
        # GoalManager call only displays the watch window (GetActiveGoalToken, PrintOutGoals).
        self.assertEqual([self.slot(0x6c9b30, slot) for slot in (0xc, 0x28)], [0x5ac5ba, 0x5ac5f7])
        self.same([(0x5a061b, "add", "ecx, 0x5400"), (0x5a067c, "mov", "dword ptr [eax + 0xc], ecx"),
                   (0x5a0721, "mov", "ecx, dword ptr [0x7c71a0]"), (0x5a07ee, "call", "dword ptr [eax + 0xc]"),
                   (0x5a07f1, "add", "eax, 8"), (0x5a084f, "mov", "dword ptr [edx + 0xc], eax"),
                   (0x5a08f6, "mov", "eax, dword ptr [0x7c71a0]"), (0x5a09c1, "call", "dword ptr [edx + 0xc]"),
                   (0x5a09c4, "add", "eax, 0x48"), (0x5a0a21, "mov", "dword ptr [ecx + 0xc], edx"),
                   (0x5a0acb, "mov", "ecx, dword ptr [eax + 0x45fc]"), (0x5a0adc, "call", "dword ptr [edx + 0x28]")])
        # State 23 takes a changed goal target only while the feeder is the cursor.
        # A type 50 target also becomes the spoon before the periodic dislike check.
        self.same([(0x59ebac, "mov", "ecx, dword ptr [eax + 0x540c]"),
                   (0x59ebb4, "cmp", "ecx, dword ptr [0x7c71a0]"), (0x59ebc5, "je", "0x59eecc"),
                   (0x59ebea, "call", "dword ptr [edx + 0xc]"), (0x59ebed, "add", "eax, 8"),
                   (0x59ec12, "je", "0x59eecc"), (0x59ec2c, "call", "dword ptr [edx + 0xc]"),
                   (0x59ec3b, "add", "eax, 0x5400"), (0x59ec9b, "mov", "dword ptr [edx + 0xc], eax"),
                   (0x59ed0c, "call", "dword ptr [edx + 0x238]"), (0x59ed12, "cmp", "eax, 0x32"),
                   (0x59ed15, "jne", "0x59edc9"), (0x59ed1e, "add", "eax, 0x5370"),
                   (0x59ed7e, "mov", "dword ptr [edx + 0xc], eax"), (0x59ee86, "mov", "dword ptr [eax + 0xc], ecx")])

    def test_goal_7_answers_the_glance_at_food_in_the_hand_before_testing_fullness(self):
        # HandleSocialAwareness can send event 20 every fifth update, with a 70 shell frame wait for a repeat.
        # The cursor is the second sprite. HandleEvents searches context zero.
        self.same([(0x57fa10, "mov", "ecx, 5"), (0x57fa1f, "mov", "dword ptr [ebp - 0x68], 0x14"),
                   (0x57fa26, "mov", "edx, dword ptr [0x7c8574]"), (0x57fec4, "mov", "ecx, dword ptr [eax + 0x984]"),
                   (0x57feea, "sub", "edx, dword ptr [ecx + 0x974]"), (0x57fef0, "cmp", "edx, 0x46"),
                   (0x57fef3, "jl", "0x580025"), (0x57fef9, "mov", "eax, dword ptr [0x7c71a0]"),
                   (0x57ff15, "call", "dword ptr [edx + 0x410]"), (0x531046, "push", "0"),
                   (0x531062, "call", "dword ptr [eax + 0x3c]")])
        # BabyGoalEat::Filter requires an awake baby, IFeelOKAbout the food and the cursor, and a negative
        # IFeelFinickyAbout for the cursor. An existing goal with the cursor first gets its food replaced in
        # both the goal and its plan. Otherwise the weight starts at 2000 with priority 98.
        self.same([(0x544548, "cmp", "dword ptr [ebp + 0xc], 0"), (0x54455d, "call", "dword ptr [edx + 0x418]"),
                   (0x5447ef, "jge", "0x5447f8"), (0x544813, "call", "dword ptr [edx + 0x8d0]"),
                   (0x544963, "call", "0x5b647e"), (0x544a64, "cmp", "edx, dword ptr [0x7c71a0]"),
                   (0x544a98, "call", "dword ptr [edx + 0x8d0]"), (0x544ac2, "call", "dword ptr [edx + 0x8d4]"),
                   (0x544cc3, "call", "0x5b647e"), (0x544e2b, "cmp", "dword ptr [ebp + 0x10], 0x14"),
                   (0x544e2f, "jne", "0x544fe3"), (0x544e3b, "mov", "eax, dword ptr [0x7c71a0]"),
                   (0x544e41, "push", "7"), (0x544e5b, "call", "dword ptr [eax + 8]"),
                   (0x544e62, "je", "0x544fce"), (0x544e6b, "add", "ecx, 8"),
                   (0x544ec6, "mov", "dword ptr [eax + 0xc], ecx"), (0x544f0f, "add", "ecx, 0x48"),
                   (0x544f6a, "mov", "dword ptr [eax + 0xc], ecx"), (0x544fc7, "xor", "eax, eax"),
                   (0x544fd1, "mov", "dword ptr [eax], 0x62"), (0x544fd7, "mov", "dword ptr [ebp - 0x14], 0x7d0"),
                   (0x544fde, "jmp", "0x54517c"), (0x5451cc, "mov", "esi, 3"), (0x5451d1, "idiv", "esi"),
                   (0x5451df, "mov", "edi, 3"), (0x5451e4, "idiv", "edi")])

    def test_food_still_in_the_hand_selects_phase_3_and_plan_14_enters_state_23(self):
        # BabyGoalEat::Execute asks who holds the food when the baby does not hold it.
        self.assertEqual(self.slot(0x5459f0, 3 * 4), 0x5454a7)
        self.same([(0x5453f1, "jne", "0x5453ff"), (0x545414, "call", "dword ptr [edx + 0x444]"),
                   (0x54541a, "cmp", "eax, dword ptr [0x7c71a0]"), (0x545420, "jne", "0x54542e"),
                   (0x545425, "mov", "dword ptr [eax + 0x3c], 3"), (0x5454aa, "mov", "dword ptr [eax + 0x44], 0xe")])
        # BabyPlanHandFed::Execute goes straight to step 4 below distance 500. Only the longer approach
        # calls DetachSprites(-1, 666), resets the walk and calls LocomoteToSprite1.
        steps = self.read(0x56d627, 5)
        self.assertEqual([self.slot(0x56d603, steps[i] * 4) for i in (0, 4)], [0x56cfea, 0x56d0bc])
        self.assertEqual([self.slot(BABY_VTABLE, i) for i in (0x444, 0x41c, 0x4a8, 0x858, 0x7ec, 0x7dc)],
                         [0x5d6979, 0x5d582e, 0x5d8114, 0x52d84a, 0x52c36c, 0x52c093])
        self.same([(0x56cfff, "call", "dword ptr [edx + 0x41c]"), (0x56d005, "cmp", "eax, 0x1f4"),
                   (0x56d00a, "jge", "0x56d02e"), (0x56d00c, "push", "4"), (0x56d026, "call", "dword ptr [edx + 0x68]"),
                   (0x56d045, "mov", "byte ptr [eax + 0x15d], 1"), (0x56d04c, "push", "0x29a"), (0x56d051, "push", "-1"),
                   (0x56d05b, "call", "dword ptr [edx + 0x4a8]"), (0x56d069, "call", "dword ptr [edx + 0x858]"),
                   (0x56d072, "mov", "dword ptr [eax + 0x4614], 0x40"),
                   (0x56d07f, "mov", "dword ptr [ecx + 0x460c], 0xffffffc0"),
                   (0x56d08c, "mov", "dword ptr [edx + 0x4610], 0x40"), (0x56d0b1, "call", "dword ptr [edx + 0x7ec]"),
                   (0x56d0d3, "mov", "byte ptr [eax + 0x15d], 0"), (0x56d0dd, "mov", "dword ptr [eax + 0x4c], 0"),
                   (0x56d0ff, "call", "dword ptr [edx + 0x7dc]")])
        # HandFed1 keeps the food, calls ResetStack(0, 5) and enters state 23.
        self.same([(0x52c09f, "add", "eax, 0x5400"), (0x52c11c, "mov", "dword ptr [eax + 0xc], ecx"),
                   (0x52c14d, "push", "5"), (0x52c14f, "push", "0"), (0x52c159, "call", "dword ptr [edx + 0x98]"),
                   (0x52c15f, "push", "0x17"), (0x52c164, "call", "0x5885da")])

    def test_floor_bite_and_its_follow_up_are_available_for_each_child_script(self):
        from server.petz.scp import ScpFile, command_table
        from tools.babyz.entry_animation import chair_frames, metascripts

        library = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table(self.exe.data)
        master = ScpFile(library.get("SCP", "BABY"), specs)
        for child in ("CU", "SH", "CR"):
            sources = [("BABY", master), (child, ScpFile(library.get("SCP", child), specs))]
            groups = chair_frames(sources, master, (("floor-bite-", 279, 3, 3),))
            self.assertEqual(len(groups[0][3]), 19, child)
            self.assertEqual(len(metascripts(sources, (346,))["346"]), 3, child)

    def test_state_28_draws_the_toy_before_testing_priority_and_posts_only_to_this_baby(self):
        # No host or optional filters. GetAllToys scans kind 6 except type 31 in
        # the current area, then appends the possessions of its characters.
        self.assertEqual(self.slot(BABY_VTABLE, 0x488), 0x5d7043)
        self.same([(0x53d292, "push", "0"), (0x53d294, "push", "0"),
                   (0x53d2a0, "push", "0"), (0x53d2a2, "push", "0"), (0x53d2ac, "call", "dword ptr [edx + 0x488]"),
                   (0x5d70e7, "mov", "dword ptr [ebp - 0x88], 6"), (0x5d712c, "mov", "dword ptr [ebp - 0x94], 0x1f"),
                   (0x5d721d, "cmp", "dword ptr [ebp + 0xc], 0"), (0x5d7221, "jne", "0x5d73e0"),
                   (0x5d73ba, "add", "ecx, 0x3b50"), (0x5d73c0, "call", "0x5e458f")])
        # (rand() >> 2) % count indexes the list from GetAllToys. The event precedes
        # SetPlanStepStatus(3), but HandleEvents already ran before this state's update.
        self.assertEqual(self.slot(BABY_VTABLE, 0x410), 0x52fe98)
        self.assertEqual(self.slot(BABY_VTABLE, 0x8a0), 0x53012b)
        self.same([(0x53d5fe, "mov", "ecx, dword ptr [eax + 0x5188]"), (0x53d60b, "jle", "0x53d6c4"),
                   (0x53d611, "call", "dword ptr [0x6c842c]"), (0x53d617, "sar", "eax, 2"),
                   (0x53d61b, "idiv", "dword ptr [ebp - 0x1c]"), (0x53d62a, "mov", "ecx, dword ptr [eax + 0x5184]"),
                   (0x53d638, "mov", "eax, dword ptr [edx + 0xc]"), (0x53d6e4, "call", "dword ptr [eax + 0xc]"),
                   (0x53d6e9, "cmp", "dword ptr [eax + 0x38], 0x4b"), (0x53d6ed, "setle", "cl"),
                   (0x53d6f8, "je", "0x53d71a"), (0x53d700, "mov", "eax, dword ptr [0x7c8c10]"),
                   (0x53d70a, "push", "0x15"), (0x53d714, "call", "dword ptr [eax + 0x410]"),
                   (0x53d71a, "push", "3"), (0x53d730, "call", "dword ptr [edx + 0x5c]"),
                   (0x530015, "call", "0x5a3954"), (0x58816a, "call", "dword ptr [edx + 0x8a0]"),
                   (0x5881a7, "call", "dword ptr [edx + 0x14]"), (0x5881df, "call", "dword ptr [edx + 0x10]")])

    def test_the_hand_sends_the_toy_and_holder_on_a_pickup_a_drop_and_a_throw(self):
        # RunClicks works on the Host part. Its +0x990 is the current holder at +0x44e0.
        # Writing the next link's target at +0x994 + 12 sets the previous holder at +0x44f0.
        self.same([(0x64030e, "mov", "ecx, dword ptr [eax + 0x990]"), (0x64031b, "add", "ecx, 0x994"),
                   (0x640321, "call", "0x611ef0"), (0x640352, "add", "ecx, 0x994"), (0x640358, "call", "0x611ef0"),
                   (0x611f6e, "mov", "dword ptr [edx + 0xc], eax"), (0x4100c8, "mov", "ecx, dword ptr [eax + 0x44f0]"),
                   (0x640be3, "call", "dword ptr [edx + 0x2a0]"), (0x640c5e, "cmp", "dword ptr [ebp - 0x114], 3"),
                   (0x640c71, "sub", "ecx, 0x3b50"), (0x640c83, "call", "dword ptr [eax + 0x254]")])
        # ToySprite3D runs ToySprite, which runs AlpoSprite. A drop at the speed boundary skips the foley.
        self.same([(0x67ae41, "call", "0x679cce"), (0x67af37, "call", "0x679dc1"),
                   (0x679ce0, "call", "0x6411e3"), (0x679dd5, "call", "0x641224"),
                   (0x641201, "mov", "ecx, dword ptr [eax + 0x44e0]"), (0x641214, "push", "2"),
                   (0x641216, "call", "0x5f4c66"), (0x641230, "fld", "qword ptr [eax + 0x4460]"),
                   (0x641236, "fcomp", "qword ptr [0x6daa08]"), (0x641241, "je", "0x641277"),
                   (0x64124f, "call", "dword ptr [edx + 0x384]"), (0x641258, "mov", "ecx, dword ptr [eax + 0x44f0]"),
                   (0x64126b, "push", "3"), (0x64126d, "call", "0x5f4c66"),
                   (0x64127a, "mov", "edx, dword ptr [ecx + 0x44f0]"), (0x64128d, "push", "5"),
                   (0x64128f, "call", "0x5f4c66")])
        self.assertEqual(struct.unpack("<d", self.read(0x6daa08, 8))[0], 30)

    def test_waving_a_toy_sends_event_four_and_pickup_can_clear_the_cursor_grip(self):
        # RunUpdate calls HandleCursorWiggling once, before the next pointer sample.
        self.assertEqual(self.slot(0x6d034c, 0x3d0), 0x5dd5f5)
        self.same([(0x5dcb5c, "mov", "dword ptr [ecx], 0x6d034c"),
                   (0x5dd461, "call", "dword ptr [eax + 0x3d0]"),
                   (0x5dd654, "cmp", "dword ptr [eax + 0x4508], 0x14"),
                   (0x5dd6ad, "cmp", "dword ptr [ebp - 0x18], 4"),
                   (0x5dd6da, "cmp", "dword ptr [ebp - 0x14], 0xa"),
                   (0x5dd800, "mov", "ecx, dword ptr [0x7c8574]"),
                   (0x5dd886, "mov", "eax, dword ptr [0x7c71a0]"),
                   (0x5dd890, "push", "4"), (0x5dd892, "call", "0x5f4c66"),
                   (0x5dd89d, "mov", "dword ptr [edx + 0x4508], 0"),
                   (0x5dd8af, "call", "dword ptr [edx + 0x3d4]"),
                   (0x5dd90c, "mov", "dword ptr [ebp - 0x10], 5"),
                   (0x5dd943, "mov", "dword ptr [eax + 0x4508], 0xf"),
                   (0x5ddad9, "mov", "dword ptr [edx + ecx*4 + 0x450c], 1"),
                   (0x5ddaf2, "mov", "dword ptr [edx + ecx*4 + 0x450c], 3"),
                   (0x5ddb19, "mov", "dword ptr [ecx + eax*4 + 0x450c], 2"),
                   (0x5ddb32, "mov", "dword ptr [ecx + eax*4 + 0x450c], 4")])
        # Goal 23 takes the same priority branch as a throw. At close range the
        # ordinary pickup calls AttachSprite, whose SetGrabbing clears s_UserGrab.
        self.same([(0x54a65e, "cmp", "dword ptr [ebp + 0x10], 4"), (0x54a662, "je", "0x54a670"),
                   (0x55ca87, "call", "dword ptr [eax + 0x49c]"),
                   (0x5d8096, "call", "dword ptr [edx + 0x290]"),
                   (0x642b6c, "cmp", "ecx, dword ptr [0x7c71a0]"),
                   (0x642b83, "mov", "dword ptr [ebp - 8], 0"),
                   (0x642bfe, "mov", "dword ptr [0x7c8574], ecx")])

    def test_a_hand_throw_raises_play_priority_and_the_cursor_halves_play_weight(self):
        # HandleEvents passes over the baby's own pickups and gentle drops.
        self.same([(0x5306c8, "cmp", "dword ptr [ebp - 0x2c], 2"), (0x5306ce, "cmp", "dword ptr [ebp - 0x2c], 3"),
                   (0x5306ec, "cmp", "ecx, dword ptr [ebp - 0x238]"), (0x5306ff, "jmp", "0x53039e")])
        # Goal 23, building and music all take event 5 to the second sprite check.
        self.same([(0x54a64c, "cmp", "dword ptr [ebp + 0x10], 5"), (0x54a650, "je", "0x54a670"),
                   (0x54a664, "mov", "dword ptr [ebp - 0x1d8], 0x19"), (0x54a678, "cmp", "edx, dword ptr [0x7c71a0]"),
                   (0x54a68a, "and", "eax, 0x17"), (0x54a68d, "add", "eax, 0x4b"),
                   (0x54a976, "cmp", "edx, dword ptr [0x7c71a0]"), (0x54ac14, "fmul", "qword ptr [0x6cae98]"),
                   (0x548878, "cmp", "dword ptr [ebp + 0x10], 5"), (0x54887c, "je", "0x54889c"),
                   (0x549cb0, "cmp", "dword ptr [ebp + 0x10], 5"), (0x549cb4, "je", "0x549cd4")])
        self.assertEqual(struct.unpack("<d", self.read(0x6cae98, 8))[0], 0.5)
        # Goal 7's trainable food table admits a gentle drop and a throw, starting at event 3.
        self.same([(0x5450bd, "sub", "edx, 3"), (0x5450db, "mov", "al, byte ptr [ecx + 0x545218]")])
        self.assertEqual(self.read(0x545218, 3), bytes([0, 1, 0]))

    def test_event_21_with_the_empty_sprite_is_distinct_from_a_cursor_glance(self):
        # EventList compares the event name and both sprites. HandleEvents visits the list
        # from index 0, skips the cursor's GotPlayedWith and still searches context 0.
        self.same([(0x5a3a32, "call", "0x5a393b"), (0x5a3949, "call", "0x5a8cb2"),
                   (0x5a8cc4, "cmp", "edx, dword ptr [ecx + 4]"), (0x5a8cda, "cmp", "eax, dword ptr [ebp - 4]"),
                   (0x5a8cfb, "cmp", "edx, dword ptr [ebp - 8]"),
                   (0x530395, "mov", "dword ptr [ebp - 0x10], 0"), (0x5303a1, "add", "ecx, 1"),
                   (0x5303ad, "mov", "eax, dword ptr [edx + 0x545c]"),
                   (0x5304df, "cmp", "dword ptr [ebp - 0x2c], 0x14"), (0x5304e3, "jne", "0x530543"),
                   (0x53100e, "cmp", "ecx, dword ptr [0x7c71a0]"), (0x531014, "jne", "0x531036"),
                   (0x531046, "push", "0"), (0x531062, "call", "dword ptr [eax + 0x3c]")])
        # Like building and ordinary play, an instrument gets 75 plus 23 only for the cursor.
        self.same([(0x549cbc, "cmp", "dword ptr [ebp + 0x10], 0x15"), (0x549cc0, "je", "0x549cd4"),
                   (0x549cdc, "cmp", "edx, dword ptr [0x7c71a0]"), (0x549ce2, "sete", "al"),
                   (0x549cee, "and", "eax, 0x17"), (0x549cf1, "add", "eax, 0x4b")])

    def test_the_glance_checks_all_toys_every_42_updates_or_when_the_baby_is_put_down(self):
        # HandleSocialAwareness takes event 19 or, with the release flag, 21. Only 19 must wait until after
        # the last notice plus the interval. A later toy that the baby cries for or wants replaces the first.
        self.same([(0x57f9a1, "mov", "dl, byte ptr [ecx + 0x51e4]"), (0x57f9a9, "jne", "0x57f9c3"),
                   (0x57f9b8, "mov", "ecx, 0x2a"), (0x57f9c1, "jne", "0x57fa03"),
                   (0x57f9dd, "call", "dword ptr [edx + 0x488]"), (0x57f9f5, "and", "ecx, 2"),
                   (0x57f9f8, "add", "ecx, 0x13"), (0x57fba8, "call", "dword ptr [eax + 0x450]"),
                   (0x57fbdf, "call", "dword ptr [eax + 0x464]"), (0x57fc5e, "call", "dword ptr [edx + 0x420]"),
                   (0x57fdae, "call", "dword ptr [eax + 0x794]"), (0x57fdc5, "cmp", "edx, dword ptr [eax + 0xc]"),
                   (0x57fdc8, "jg", "0x57fdda"), (0x57fdd0, "cmp", "dword ptr [ebp - 0x68], 0x15"),
                   (0x57fdd4, "jne", "0x57fe96"), (0x57fdde, "je", "0x57fe86"),
                   (0x57fe26, "call", "dword ptr [edx + 0x5e8]"), (0x57fe33, "jne", "0x57fe86"),
                   (0x57fe77, "call", "dword ptr [edx + 0x60c]"), (0x57fe84, "je", "0x57fe96")])
        # A loose toy goes straight to PushEvent. No spoken word is required.
        self.same([(0x57fe93, "mov", "dword ptr [ebp - 0x6c], edx"), (0x57fe9f, "je", "0x580025"),
                   (0x57febf, "jne", "0x57fef9"), (0x57fef9, "mov", "eax, dword ptr [0x7c71a0]"),
                   (0x57feff, "mov", "ecx, dword ptr [ebp - 0x6c]"), (0x57ff03, "mov", "edx, dword ptr [ebp - 0x68]"),
                   (0x57ff15, "call", "dword ptr [edx + 0x410]")])

    def test_the_glance_can_find_and_watch_a_toy_in_another_babys_hand(self):
        # The second argument to GetAllToys is null. Include possessions of the
        # characters after the room list. A character passes the strong container check.
        self.assertEqual(self.slot(BABY_VTABLE, 0x488), 0x5d7043)
        self.same([(0x57f9cb, "push", "0"), (0x57f9dd, "call", "dword ptr [edx + 0x488]"),
                   (0x5d721d, "cmp", "dword ptr [ebp + 0xc], 0"), (0x5d7221, "jne", "0x5d73e0"),
                   (0x5d73ba, "add", "ecx, 0x3b50"), (0x5d73c0, "call", "0x5e458f"),
                   (0x57fbdf, "call", "dword ptr [eax + 0x464]"), (0x5d6660, "call", "0x649b88"),
                   (0x5d6679, "call", "dword ptr [edx + 0x18]"), (0x5d6685, "xor", "al, al")])
        # After checking the cursor, GetSpriteHoldingThis compares each character's
        # control sprite by identity and returns the matching character. Plan 18
        # keeps its watch even on a draw below 25 while that character has the toy.
        self.assertEqual(self.slot(BABY_VTABLE, 0x174), 0x42d760)
        self.same([(0x649d13, "call", "dword ptr [edx + 0x174]"), (0x42d76c, "mov", "ecx, dword ptr [eax + 0x39ec]"),
                   (0x649d19, "cmp", "eax, dword ptr [ebp + 8]"), (0x649d1c, "jne", "0x649d84"),
                   (0x649d24, "mov", "edx, dword ptr [ecx + eax*4]"), (0x649d27, "mov", "dword ptr [ebp - 0x34], edx"),
                   (0x649d7f, "mov", "eax, dword ptr [ebp - 0x34]"), (0x5d698e, "call", "0x649b88"),
                   (0x56ea98, "call", "dword ptr [edx + 0x444]"), (0x56eaa0, "jne", "0x56eac4")])

    def test_a_glance_can_name_a_known_sprite_before_drawing_the_next_wait(self):
        # HandleSocialAwareness runs after HandleVocalization. A cocked-ear look at the player jumps
        # straight to the wait. Other glances check the word before the 30 percent draw.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x790, 0x788, 0x3d4, 0x394)],
                         [0x57f421, 0x57ed8f, 0x43563b, 0x4113d0])
        self.same([(0x5880d4, "call", "dword ptr [edx + 0x59c]"), (0x5880f2, "call", "dword ptr [edx + 0x790]"),
                   (0x57efb7, "mov", "ecx, dword ptr [eax + 0x53fc]"), (0x57efc3, "cmp", "edx, dword ptr [ebp - 0x68]"),
                   (0x57efc6, "jne", "0x57efed"), (0x57efd2, "je", "0x57efed"),
                   (0x57efe2, "call", "dword ptr [edx + 0xf8]"), (0x57efe8, "jmp", "0x57f0f0"),
                   (0x57f001, "call", "dword ptr [edx + 0x7f4]"), (0x57f00f, "call", "dword ptr [edx + 0x240]"),
                   (0x57f024, "call", "dword ptr [edx + 0x3d4]"), (0x57f031, "jne", "0x57f0f0"),
                   (0x57f037, "push", "0x1e"), (0x57f047, "call", "dword ptr [edx + 0x394]"),
                   (0x57f054, "je", "0x57f0f0")])
        # The sprite overload takes the current tone and chance 100. The request marks no drama variable.
        self.same([(0x57f069, "push", "-1"), (0x57f06b, "push", "0x64"),
                   (0x57f06d, "mov", "eax, dword ptr [ebp + 8]"), (0x57f083, "call", "dword ptr [eax + 0x5a4]"),
                   (0x57f089, "push", "-1"), (0x57f09d, "call", "dword ptr [eax + 0x5a8]"),
                   (0x57f0f0, "push", "4"), (0x57f0f2, "push", "-1"), (0x57f0f4, "call", "0x4f9165")])

    def test_a_glance_prepares_the_word_even_with_a_waiting_sound_but_only_adjusts_it_on_acceptance(self):
        # GetABabyVocalization draws even at 100 percent. The known word keeps the current tone, zero,
        # and skips the training path. The vocalization still holds the original pronunciation.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x5a4, 0x5c4, 0x5a8, 0x5c0)],
                         [0x434643, 0x434a50, 0x43530f, 0x434a5d])
        self.same([(0x434661, "mov", "eax, dword ptr [ebp + 0x10]"), (0x43466d, "call", "dword ptr [edx + 0x394]"),
                   (0x4346a1, "call", "dword ptr [edx + 0x240]"), (0x4346aa, "cmp", "dword ptr [ebp + 0x14], -1"),
                   (0x4346b8, "call", "dword ptr [edx + 0x5c4]"), (0x434a57, "xor", "eax, eax"),
                   (0x4346d9, "push", "0"), (0x4346ee, "call", "0x44e500"),
                   (0x43470c, "call", "dword ptr [eax + 0x3d4]"), (0x434719, "jne", "0x4347d7"),
                   (0x43474b, "call", "0x59969a"), (0x43475a, "call", "0x47500e"),
                   (0x434765, "mov", "dword ptr [eax + 0x20], ecx"), (0x4347d5, "jmp", "0x434839")])
        # RequestBabyVocalization returns on IsSet before copying the token, setting drama or adjusting it.
        self.same([(0x435319, "add", "ecx, 0x7514"), (0x43531f, "call", "0x5993e8"),
                   (0x43532b, "je", "0x43532f"), (0x43532d, "jmp", "0x435364"),
                   (0x43533c, "call", "0x5992e4"), (0x435347, "mov", "dword ptr [ecx + 0x753c], edx"),
                   (0x43535e, "call", "dword ptr [edx + 0x5c0]"), (0x435367, "ret", "8")])

    def test_goal_7_raises_priority_for_hunger_and_for_a_treat_already_targeted(self):
        # After the shared food and cursor checks, any event except 20 reaches the biorhythms. Fullness < 10
        # and energy > 10 give priority 99. Otherwise a cursor holding the food with fullness < 95 gives 98.
        self.same([(0x544fe3, "push", "1"), (0x544ff1, "call", "dword ptr [eax + 0x84c]"),
                   (0x544ffa, "push", "0"), (0x545008, "call", "dword ptr [eax + 0x84c]"),
                   (0x545011, "cmp", "dword ptr [ebp - 0x44], 0xa"), (0x545015, "jge", "0x545037"),
                   (0x545017, "cmp", "dword ptr [ebp - 0x40], 0xa"), (0x54501b, "jle", "0x545037"),
                   (0x545020, "mov", "dword ptr [ecx], 0x63"), (0x545029, "fmul", "qword ptr [0x6cbcc8]"),
                   (0x545037, "cmp", "dword ptr [ebp - 0x44], 0x5f"), (0x54503b, "jge", "0x545080"),
                   (0x545058, "call", "dword ptr [eax + 0x444]"), (0x54505e, "cmp", "eax, dword ptr [0x7c71a0]"),
                   (0x545064, "jne", "0x545080"), (0x545069, "mov", "dword ptr [ecx], 0x62"),
                   (0x545072, "fmul", "qword ptr [0x6cbcc8]")])
        # IsThisATrainableTreat means Edible exactly 100. A loose treat qualifies even when the baby is full.
        # Its weight gets the same factor of ten if it is the active goal's first sprite. Other food needs
        # fullness below 20. All these weights start at 50 before adding the thirds of the two attitudes.
        self.assertEqual(self.slot(BABY_VTABLE, 0x8a4), 0x531126)
        self.assertEqual(struct.unpack("<d", self.read(0x6cbcc8, 8))[0], 10)
        self.same([(0x531137, "push", "0xc"), (0x531141, "call", "dword ptr [edx + 0x238]"),
                   (0x531149, "cmp", "eax, 0x64"), (0x53114c, "sete", "cl"),
                   (0x54509b, "call", "dword ptr [eax + 0x8a4]"), (0x5450a8, "je", "0x54515d"),
                   (0x5450bd, "sub", "edx, 3"), (0x5450c6, "cmp", "dword ptr [ebp - 0x180], 0x12"),
                   (0x5450cd, "ja", "0x545154"), (0x545108, "call", "dword ptr [edx + 0xc]"),
                   (0x54510b, "add", "eax, 8"), (0x54511f, "cmp", "ecx, dword ptr [ebp - 0x140]"),
                   (0x545130, "je", "0x545149"), (0x545135, "mov", "dword ptr [eax], 0x63"),
                   (0x54513e, "fmul", "qword ptr [0x6cbcc8]"), (0x54514c, "mov", "dword ptr [ecx], 0x4b"),
                   (0x545154, "xor", "eax, eax"), (0x54515d, "cmp", "dword ptr [ebp - 0x44], 0x14"),
                   (0x545161, "jge", "0x54516e"), (0x545166, "mov", "dword ptr [edx], 0x4b"),
                   (0x545175, "mov", "dword ptr [ebp - 0x14], 0x32"), (0x5451f6, "fmul", "qword ptr [ebp - 0x1c]")])
        events = self.read(0x545218, 19)
        self.assertEqual([event for event, index in enumerate(events, 3)
                          if self.slot(0x545210, index * 4) == 0x5450e8], [3, 5, 6, 19, 21])

    def test_goal_7_picks_up_a_loose_treat_then_rechecks_who_holds_it(self):
        # A loose treat uses the ordinary walk and pickup plan in phase 1. A successful pickup resets
        # the attempt count. A failure retries without the reset. A fourth attempt ends the goal.
        self.assertEqual([self.slot(0x5459f0, i * 4) for i in (1, 2)], [0x54546d, 0x545498])
        self.same([(0x545291, "cmp", "dword ptr [eax + 0x3c], 2"), (0x5452a0, "add", "edx, 1"),
                   (0x5452af, "cmp", "dword ptr [ecx + 0x158], 3"), (0x5452b6, "jle", "0x5452c7"),
                   (0x5452bb, "mov", "dword ptr [edx + 0x34], 5"), (0x545330, "call", "dword ptr [eax + 0x464]"),
                   (0x545389, "call", "dword ptr [edx + 0x460]"), (0x545396, "je", "0x5453d6"),
                   (0x5453f6, "mov", "dword ptr [eax + 0x3c], 2"), (0x545431, "mov", "dword ptr [ecx + 0x3c], 1"),
                   (0x54546d, "push", "5"), (0x54546f, "push", "0"), (0x545479, "call", "dword ptr [edx + 0x98]"),
                   (0x545482, "mov", "dword ptr [eax + 0x44], 0x17"), (0x54548c, "mov", "dword ptr [ecx + 0x68], 0"),
                   (0x54549b, "mov", "dword ptr [edx + 0x44], 9"), (0x56f9d3, "call", "dword ptr [eax + 0x7ec]"),
                   (0x56fa64, "call", "dword ptr [edx + 0x800]"), (0x545940, "cmp", "dword ptr [eax + 0x3c], 2"),
                   (0x545949, "mov", "dword ptr [ecx + 0x158], 0"), (0x54596a, "mov", "dword ptr [eax + 0x34], 0"),
                   (0x545985, "call", "dword ptr [edx + 0x14]"), (0x545999, "cmp", "dword ptr [ecx + 0x3c], 2"),
                   (0x5459b6, "mov", "dword ptr [eax + 0x34], 0"), (0x5459d1, "call", "dword ptr [edx + 0x14]")])

    def test_goal_23_competes_for_a_glanced_at_treat_unless_eating_already_has_priority_98(self):
        # BabyGoalPlayWithSprite refuses any edible, a spoon or a bottle with goal 7 at priority 98 or above.
        # Otherwise a baby below fullness 30 can still answer for an edible when AmIOKToDoStuff fails.
        self.same([(0x54a008, "push", "0x62"), (0x54a00e, "push", "7"),
                   (0x54a028, "call", "dword ptr [edx + 8]"), (0x54a03b, "je", "0x54a0f9"),
                   (0x54a072, "push", "0xc"), (0x54a08a, "jg", "0x54a0f2"), (0x54a0ba, "cmp", "eax, 0x32"),
                   (0x54a0bd, "je", "0x54a0f2"), (0x54a0ed, "cmp", "eax, 0x23"), (0x54a0f2, "xor", "eax, eax"),
                   (0x54a13d, "push", "0xc"), (0x54a157, "setg", "cl"), (0x54a164, "cmp", "dword ptr [ebp - 0x2c], 0x1e"),
                   (0x54a168, "jge", "0x54a176"), (0x54a186, "mov", "byte ptr [ebp - 0x24], dl"),
                   (0x54a191, "call", "dword ptr [edx + 0x8c8]"), (0x54a1a0, "mov", "eax, dword ptr [ebp - 0x24]")])
        # With the cursor second, 19 starts at priority 25 and 20 and 21 at 98. A wanted concept raises
        # the priority to 98. The cursor halves the weight for all three events.
        self.assertEqual(struct.unpack("<d", self.read(0x6cae98, 8))[0], 0.5)
        self.same([(0x54a646, "cmp", "dword ptr [ebp + 0x10], 0x14"), (0x54a64a, "je", "0x54a670"),
                   (0x54a658, "cmp", "dword ptr [ebp + 0x10], 0x15"), (0x54a65c, "je", "0x54a670"),
                   (0x54a664, "mov", "dword ptr [ebp - 0x1d8], 0x19"), (0x54a678, "cmp", "edx, dword ptr [0x7c71a0]"),
                   (0x54a68a, "and", "eax, 0x17"), (0x54a68d, "add", "eax, 0x4b"),
                   (0x54a6d6, "call", "dword ptr [edx + 0x60c]"), (0x54a6e8, "mov", "dword ptr [eax], 0x62"),
                   (0x54a976, "cmp", "edx, dword ptr [0x7c71a0]"), (0x54ac14, "fmul", "qword ptr [0x6cae98]")])

    def test_block_play_ordinary_play_sleep_and_speech_check_the_toy_separately(self):
        # IFeelFinickyAbout follows a block or toy selection in an idle search. Sleep asks before
        # checking Soft or energy. TalkAboutSprite asks after the event draw and before finding a word.
        self.same([(0x548427, "call", "dword ptr [edx + 0x9f4]"), (0x548613, "call", "dword ptr [eax + 0x464]"),
                   (0x54866e, "call", "dword ptr [edx + 0x8d4]"), (0x54867f, "jmp", "0x548ff6"),
                   (0x54a2a5, "call", "dword ptr [edx + 0x9f0]"), (0x54a3b5, "call", "dword ptr [edx + 0x464]"),
                   (0x54a410, "call", "dword ptr [edx + 0x8d4]"), (0x54a421, "jmp", "0x54ae0e"),
                   (0x54d0ee, "call", "dword ptr [edx + 0x8d4]"), (0x54d0ff, "jmp", "0x54d6fc"),
                   (0x54d324, "push", "0x17"), (0x54d625, "call", "dword ptr [edx + 0x84c]"),
                   (0x54e43e, "cmp", "edx, 0x5a"), (0x54e78c, "call", "dword ptr [edx + 0x8d4]"),
                   (0x54e79d, "jmp", "0x54ef7b"), (0x54eb7d, "call", "dword ptr [edx + 0x240]")])
        # GetIsToyz at +0x30. Vain or Groom above zero skips the 50 percent refusal.
        self.same([(0x560b0e, "jne", "0x560b55"), (0x560b5d, "call", "dword ptr [edx + 0x30]"),
                   (0x560b67, "je", "0x560baa"), (0x560b69, "push", "0x1e"),
                   (0x560b73, "call", "dword ptr [edx + 0x238]"), (0x560b7b, "jg", "0x560b91"),
                   (0x560b7d, "push", "0x20"), (0x560b87, "call", "dword ptr [edx + 0x238]"),
                   (0x560b8d, "test", "eax, eax"), (0x560b8f, "jle", "0x560b98"), (0x560b91, "xor", "al, al"),
                   (0x560b98, "push", "0x32"), (0x560ba2, "call", "dword ptr [edx + 0x394]")])
        # ToySprite, Block, Doll, Bunny and Record Player answer yes. Bubbles lack all three flags.
        tables = [0x6e141c, 0x6d2734, 0x6ea790, 0x6d3080, 0x6d9b48]
        self.assertEqual([self.slot(table, 0x30) for table in tables], [0x67e920] * len(tables))
        self.assertEqual([self.slot(BUBBLE_VTABLE, slot) for slot in (0x30, 0x2c, 0x1c)], [0x419810] * 3)
        self.same([(0x67e927, "mov", "al, 1"), (0x419817, "xor", "al, al")])
        # The butterfly uses the ToySprite import in Flowers.toy.
        self.butterfly_imports([(0x30, 0x10005414, b"?GetIsToyz@ToySprite@@UBE_NXZ")])

    def butterfly_imports(self, slots):
        import pefile
        module = pefile.PE(str(Path(GAME_DIR) / FLOWERS), fast_load=True)
        module.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_IMPORT"]])
        imports = {item.address: item.name for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        for slot, address, name in slots:
            method = module.get_dword_at_rva(BUTTERFLY_VTABLE - MODULE_BASE + slot)
            self.same([(method, "jmp", f"dword ptr [{address:#x}]")], self.flowers, MODULE_BASE)
            self.assertEqual(imports[address], name)

    def test_goals_20_21_23_27_and_32_refuse_a_fixture_and_a_sprite_in_a_strong_container(self):
        # Goals 20, 21, 27 and 23 refuse a sprite whose adjective 0 is 4 or 5, goal 23 after AmIOKToDoStuff, and goal 23
        # then one in a strong container (IsSpriteInStrongContainer1, slot +0x464).
        self.same([(0x547d54, "cmp", "eax, 4"), (0x547d78, "cmp", "eax, 5"), (0x5482c2, "cmp", "eax, 4"),
                   (0x5482f5, "cmp", "eax, 5"), (0x54c71f, "cmp", "eax, 4"), (0x54c743, "cmp", "eax, 5"),
                   (0x54a191, "call", "dword ptr [edx + 0x8c8]"), (0x54a1f7, "cmp", "eax, 4"),
                   (0x54a22a, "cmp", "eax, 5"), (0x54a3b5, "call", "dword ptr [edx + 0x464]")])
        # IsSpriteInStrongContainer1 answers yes for a sprite that the hand cannot take (GetGrabable, slot +0x294) and
        # whose GetNonGrabbableFlyingSprite, slot +0x338, answers no. AlpoSprite's answers no, and the butterfly's yes.
        self.assertEqual(self.slot(BABY_VTABLE, 0x464), 0x5d6646)
        self.same([(0x5d66ce, "call", "dword ptr [edx + 0x294]"), (0x5d66e5, "call", "dword ptr [edx + 0x338]"),
                   (0x5d66f2, "je", "0x5d6868"), (0x5d6868, "mov", "dword ptr [ebp - 0x3c], 1")])
        self.assertIn("?GetNonGrabbableFlyingSprite@AlpoSprite@@UAE_NXZ", self.exports[0x419810])
        butterfly, = struct.unpack("<I", self.read(BUTTERFLY_VTABLE + 0x338, 4, self.flowers, MODULE_BASE))
        self.assertEqual(self.read(butterfly, 3, self.flowers, MODULE_BASE).hex(), "b001c3")
        # Goal 32 refuses a sprite whose adjective 0 is 4 or 5, one in a strong container and one whose Soft,
        # adjective 23, lies below 75.
        self.same([(0x54cf2d, "cmp", "eax, 4"), (0x54cf60, "cmp", "eax, 5"),
                   (0x54d093, "call", "dword ptr [eax + 0x464]"), (0x54d324, "push", "0x17"),
                   (0x54d33a, "cmp", "eax, 0x4b")])

    def test_the_crawl_dodges_a_picture_book_and_goal_23_refuses_its_events(self):
        # Sprite_Picture_Book_Base clears bumpable and sets dodgeable. The crawl skips dodgeable toys.
        self.same([(0x6a4303, "mov", "byte ptr [eax + 0x3dd7], 0"),
                   (0x6a4317, "mov", "byte ptr [edx + 0x3dd9], 1")])
        # After its comfort test, goal 23 rules out type 39 before AmIOKToDoStuff.
        self.same([(0x549fb6, "call", "dword ptr [eax + 0x588]"), (0x549fe4, "push", "2"),
                   (0x549ff4, "call", "dword ptr [edx + 0x238]"), (0x549ffa, "cmp", "eax, 0x27"),
                   (0x549ffd, "jne", "0x54a006"), (0x549fff, "xor", "eax, eax"),
                   (0x54a191, "call", "dword ptr [edx + 0x8c8]")])

    def test_held_sleep_gates_spontaneous_talk_after_pending_sounds(self):
        # Holding pauses the goal manager. RunUpdate still handles the voice before goals and the state.
        # BabyStateHeld sets the same byte GetFreeToAutoTalk reads, allowing speech through sleep level 60.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x59c, 0x520, 0x524)],
                         [0x434098, 0x419ba0, 0x5db168])
        self.same([(0x539ccb, "push", "0"), (0x539ce1, "call", "dword ptr [edx + 0x2c]"),
                   (0x5880d4, "call", "dword ptr [edx + 0x59c]"), (0x5881a7, "call", "dword ptr [edx + 0x14]"),
                   (0x5881df, "call", "dword ptr [edx + 0x10]"), (0x53a716, "cmp", "dword ptr [edx + 0x4730], 0x3c"),
                   (0x53a71d, "setle", "al"), (0x53a729, "call", "dword ptr [edx + 0x524]"),
                   (0x5db175, "mov", "byte ptr [eax + 0x4599], cl"), (0x419baa, "mov", "al, byte ptr [eax + 0x4599]")])
        # A chew or a cry takes the update. An empty request slot reaches the automatic talk check.
        # The wait counts down to zero before the baby can copy its own sound into the waiting slot.
        self.same([(0x4340a4, "cmp", "dword ptr [eax + 0x7540], 0"), (0x434175, "jmp", "0x43463f"),
                   (0x43419d, "call", "dword ptr [edx + 0x5e4]"), (0x4341a3, "jmp", "0x43463f"),
                   (0x4341b1, "call", "0x5993e8"), (0x4341bd, "je", "0x434392"), (0x43438d, "jmp", "0x43463f"),
                   (0x43439a, "call", "dword ptr [edx + 0x520]"), (0x4343a7, "je", "0x43463f"),
                   (0x4343c0, "mov", "edx, dword ptr [ecx + 0x74e4]"), (0x4343c6, "sub", "edx, 1"),
                   (0x4343cc, "mov", "dword ptr [eax + 0x74e4], edx"), (0x4343dc, "jg", "0x43463f"),
                   (0x434609, "add", "edx, 0x74e8"), (0x434613, "add", "ecx, 0x7514"), (0x434619, "call", "0x5992e4")])

    def test_releasing_the_baby_over_a_book_or_an_instrument(self):
        # BabyStateHeld asks for a Drum and a Floor Piano before it asks for a book.
        # Both skip the drop when the held sleep level is 100.
        self.same([(0x53abf3, "push", "0x19"), (0x53ac12, "push", "0x25"),
                   (0x53ac38, "cmp", "dword ptr [eax + 0x4730], 0x64"), (0x53ad3d, "push", "0xb"),
                   (0x53af46, "call", "dword ptr [edx + 0x9a4]"),
                   (0x53af62, "cmp", "dword ptr [eax + 0x4730], 0x64"), (0x53b067, "push", "9")])
        # Special drops and soft landings search the Area without entering the high chair's host.
        # GetBookWeAreDroppedAt uses GetAllToys with the same unflagged room order.
        self.same([(0x592fc2, "mov", "edx, dword ptr [0x7c7420]"), (0x592fce, "push", "0"),
                   (0x592fd0, "push", "0"), (0x592fe4, "call", "0x506140"),
                   (0x5da38a, "push", "0"), (0x5da38c, "push", "0"), (0x5da39d, "call", "0x506140"),
                   (0x593329, "push", "0"), (0x59332b, "push", "0"), (0x593331, "push", "0"),
                   (0x593333, "push", "0"), (0x593343, "call", "dword ptr [edx + 0x488]")])

        # GetSpecialSpriteDroppedOn checks the draw point and another holder of the instrument.
        self.same([(0x5930fa, "sub", "eax, 0x64"), (0x593103, "add", "ecx, 0x64"),
                   (0x59310c, "sub", "edx, 0xc8"), (0x593118, "add", "eax, 0xa"),
                   (0x593124, "jl", "0x59314a"), (0x59312c, "jge", "0x59314a"),
                   (0x593134, "jl", "0x59314a"), (0x59313c, "jge", "0x59314a"),
                   (0x593180, "call", "dword ptr [edx + 0x444]")])
        # GetBookWeAreDroppedAt tests type 39, IsSpriteInShelf1, the two bottom edges, center x and
        # GetDistanceToSprite1. A tie leaves the first book in place.
        self.same([(0x5933c8, "cmp", "eax, 0x27"), (0x5933f9, "call", "dword ptr [eax + 0x450]"),
                   (0x59354a, "cmp", "dword ptr [ebp - 0x54], -0x64"), (0x59354e, "jle", "0x5935c2"),
                   (0x593550, "cmp", "dword ptr [ebp - 0x54], 0xc8"), (0x593557, "jge", "0x5935c2"),
                   (0x593559, "cmp", "dword ptr [ebp - 0x50], 0xc8"), (0x593560, "jge", "0x5935c2"),
                   (0x59358a, "call", "dword ptr [eax + 0x41c]"), (0x5935a6, "jge", "0x5935c2")])
        # Both states push action 538 and start the 25-update glide by ball 122 on cue 0.
        self.assertEqual(struct.unpack("<I", self.read(0x794694 + 24 * 4, 4)), (122,))
        self.same([(0x5bbd4d, "push", "0x21a"), (0x5bbd76, "push", "0x7f"), (0x5bbd78, "push", "0x78"),
                   (0x5bbd8a, "push", "-0x78"), (0x5bbd8c, "push", "-0x7f"), (0x5bbe0f, "add", "eax, 0x1e"),
                   (0x5bc44c, "push", "0"), (0x5bc451, "call", "0x4d4774"), (0x5bc481, "push", "0x18"),
                   (0x5bc4fb, "mov", "dword ptr [eax + 0x7474], 0x19"),
                   (0x604f39, "push", "0x21a"), (0x604f7a, "call", "dword ptr [eax + 0x424]"),
                   (0x604f8e, "mov", "dword ptr [edx + 0x7614], 0xfffffff6"),
                   (0x6050f2, "push", "0"), (0x6050f7, "call", "0x4d4774"), (0x605163, "sub", "eax, 0x32"),
                   (0x60516f, "push", "0x18"), (0x6051e6, "mov", "dword ptr [eax + 0x7474], 0x19"),
                   (0x605238, "call", "dword ptr [edx + 0x49c]"), (0x6050d1, "call", "dword ptr [edx + 0x4a8]")])
        # The book's parameter 1 starts plan 24 at step 4. The instrument at +0x47b8 starts plan 26 at step 12.
        self.same([(0x5bc5fe, "push", "1"), (0x5bc652, "push", "0x63"), (0x5bc654, "push", "0x14"),
                   (0x56fcaa, "cmp", "dword ptr [edx + 0x28], 0"), (0x56fcb0, "push", "4"),
                   (0x60533d, "push", "0x63"), (0x60533f, "push", "0x16"),
                   (0x571740, "mov", "eax, dword ptr [edx + 0x47b8]"), (0x57175b, "push", "0xc")])

    def test_shared_book_landing_checks_the_other_babies_before_the_glide(self):
        # State 9 takes the book's draw point x and bottom + 30. It asks for the Area's direct
        # BabyMatch list, skips itself and keeps up to two other babies' draw rectangles.
        self.same([(0x5bbdd8, "call", "dword ptr [edx + 0x40]"), (0x5bbe09, "call", "dword ptr [edx + 0x38]"),
                   (0x5bbe77, "mov", "dword ptr [ebp - 0x8c], 0x6c8840"), (0x5bbe98, "mov", "edx, dword ptr [0x7c7420]"),
                   (0x5bbea4, "push", "0"), (0x5bbea6, "push", "0"), (0x5bbeba, "call", "0x4543f0"),
                   (0x5bbf1b, "cmp", "dword ptr [ebp - 0x22c], 1"), (0x5bbf22, "jle", "0x5bc293"),
                   (0x5bbf5f, "cmp", "eax, dword ptr [ebp - 0x18]"), (0x5bbf62, "je", "0x5bc03d"),
                   (0x5bbf92, "call", "dword ptr [eax + 0x38]"), (0x5bc005, "call", "dword ptr [edx + 0x38]")])
        # Right and bottom are outside. Each blocked point starts a new pair of draws from
        # the original point. Try left, then right, then further down without testing again.
        self.same([(0x5bc048, "jl", "0x5bc06e"), (0x5bc050, "jge", "0x5bc06e"),
                   (0x5bc058, "jl", "0x5bc06e"), (0x5bc060, "jge", "0x5bc06e"), (0x5bc0cb, "je", "0x5bc293"),
                   (0x5bc0dd, "push", "0x6e"), (0x5bc0df, "push", "0x5a"), (0x5bc0ec, "sub", "edx, eax"),
                   (0x5bc0f1, "push", "0x1e"), (0x5bc0f3, "push", "0x14"), (0x5bc18e, "je", "0x5bc287"),
                   (0x5bc1a0, "push", "0x6e"), (0x5bc1a2, "push", "0x5a"), (0x5bc1af, "add", "edx, eax"),
                   (0x5bc1b4, "push", "0x1e"), (0x5bc1b6, "push", "0x14"), (0x5bc251, "je", "0x5bc287"),
                   (0x5bc25f, "push", "0x64"), (0x5bc261, "push", "-0x64"),
                   (0x5bc273, "push", "0x50"), (0x5bc275, "push", "0x32")])
        self.same([(address, "call", "0x4f9165") for address in
                   (0x5bc0e1, 0x5bc0f5, 0x5bc1a4, 0x5bc1b8, 0x5bc263, 0x5bc277)])
        self.same([(0x5bc299, "mov", "dword ptr [ecx + 0x75d4], edx"),
                   (0x5bc2a2, "mov", "dword ptr [ecx + 0x75d8], eax"),
                   (0x5bc466, "mov", "eax, dword ptr [edx + 0x75d4]"),
                   (0x5bc46c, "mov", "ecx, dword ptr [edx + 0x75d8]")])

    def test_the_picture_book_events_and_plan(self):
        # BabyGoalPictureBook checks the baby's energy, event and toy type. Both events give priority 98,
        # parameter 0, weight 500 and plan 24.
        self.same([(0x547da1, "call", "dword ptr [edx + 0x8c8]"), (0x547dcb, "cmp", "eax, 0x19"),
                   (0x547dd7, "cmp", "dword ptr [ebp + 0x10], 0x11"),
                   (0x547ddd, "cmp", "dword ptr [ebp + 0x10], 0xd"), (0x547e56, "cmp", "eax, 0x27"),
                   (0x54803d, "mov", "dword ptr [eax], 0x62"), (0x548046, "mov", "dword ptr [ecx], 0"),
                   (0x54804c, "mov", "dword ptr [ebp - 0x14], 0x1f4"),
                   (0x54812e, "mov", "dword ptr [edx + 0x44], 0x18")])
        # A landing jumps directly to step 4. On foot, step 0 answers a matching cry first and only
        # otherwise a matching want. Then it approaches the book, regardless of the answer.
        self.assertEqual([self.slot(BABY_VTABLE, i) for i in (0x5e8, 0x5ec, 0x60c, 0x610)],
                         [0x52fa05, 0x52fa4d, 0x52fc1a, 0x52fc56])
        self.same([(0x56fcaa, "cmp", "dword ptr [edx + 0x28], 0"), (0x56fcae, "je", "0x56fcd2"),
                   (0x56fcb0, "push", "4"), (0x56fcca, "call", "dword ptr [edx + 0x68]"),
                   (0x56fd46, "call", "dword ptr [edx + 0x240]"), (0x56fd55, "call", "dword ptr [edx + 0x5e8]"),
                   (0x56fd62, "je", "0x56fd74"), (0x56fd6c, "call", "dword ptr [edx + 0x5ec]"),
                   (0x56fd72, "jmp", "0x56fdc6"), (0x56fd9a, "call", "dword ptr [edx + 0x240]"),
                   (0x56fda9, "call", "dword ptr [edx + 0x60c]"), (0x56fdb6, "je", "0x56fdc6"),
                   (0x56fdc0, "call", "dword ptr [edx + 0x610]"), (0x56fdce, "call", "dword ptr [edx + 0x858]")])
        # BabyPlanPictureBook walks to 200 pixels, starts state 37 and checks the turn and both rectangles.
        # Step 36 watches once, then step 38 goes to 8.
        self.assertEqual(struct.unpack("<8I", self.read(0x570297, 32)),
                         (0x56fd20, 0x56fe11, 0x56ffc9, 0x56ffef, 0x5700ed, 0x570158, 0x57018c, 0x5701ae))
        self.assertEqual([i for i, case in enumerate(self.read(0x5702b7, 39)) if case != 7], [0, 1, 4, 5, 8, 36, 38])
        self.same([(0x56fdd7, "mov", "dword ptr [eax + 0x4608], 0xc8"), (0x56fe06, "call", "dword ptr [eax + 0x7ec]"),
                   (0x56fe37, "cmp", "edx, 5"), (0x56fe4c, "push", "0x6f"), (0x56fe4e, "push", "0x17"),
                   (0x56fe50, "push", "0x17"), (0x56fe77, "push", "0x2a"),
                   (0x56ffe4, "call", "dword ptr [eax + 0x804]"), (0x52c91e, "push", "0x25"),
                   (0x570066, "cmp", "dword ptr [ebp - 0x38], -0x5a"), (0x57006c, "cmp", "dword ptr [ebp - 0x38], 0x5a"),
                   (0x570075, "sub", "eax, 0x32"), (0x570080, "add", "ecx, 0xc8"), (0x57008e, "sub", "edx, 0x32"),
                   (0x570099, "add", "eax, 0x32"), (0x5700bc, "call", "dword ptr [edx + 0x444]"),
                   (0x5700c6, "push", "0x24"), (0x570184, "call", "dword ptr [eax + 0x840]"), (0x57018c, "push", "8")])

    def test_reading_and_turning_the_pages(self):
        # BabyStatePictureBook counts updates on the page and updates without speech. A page turn resets
        # only the first count and, with fewer than ten entries left, draws 675 or 401.
        self.same([(0x5bc958, "push", "2"), (0x5bc9a4, "call", "dword ptr [edx + 0x3f0]"),
                   (0x5bc9ce, "mov", "dword ptr [edx + 0x7620], 0"), (0x5bc9db, "mov", "dword ptr [eax + 0x7624], 0"),
                   (0x5bcd82, "cmp", "edx, dword ptr [ecx + 0x761c]"),
                   (0x5bcd99, "mov", "dword ptr [edx + 0x7620], 0"), (0x5bcda6, "call", "0x4dbfde"),
                   (0x5bcdae, "cmp", "dword ptr [ebp - 0x7c], 0xa"),
                   (0x5bcdb4, "push", "0x191"), (0x5bcdb9, "push", "0x2a3")])
        # The three looks, the two time limits at the end of the stack and the draw to keep sitting or react.
        self.same([(0x5bd244, "cmp", "edx, 0x32"), (0x5bd272, "cmp", "edx, 0x19"),
                   (0x5bd326, "sub", "ecx, 0x32"), (0x5bd337, "add", "edx, 0x32"), (0x5bd3ba, "cmp", "edx, 1"),
                   (0x5bd412, "cmp", "dword ptr [ecx + 0x7620], 0xd2"), (0x5bd41c, "jle", "0x5bd47b"),
                   (0x5bd421, "cmp", "dword ptr [edx + 0x7624], 0x1a4"), (0x5bd42b, "jle", "0x5bd47b"),
                   (0x5bd440, "cmp", "edx, 0x19"), (0x5bd4bf, "cmp", "edx, 0xa"),
                   (0x5bd4da, "mov", "dword ptr [ebp - 0x18c], 0x191"),
                   (0x5bd4ce, "mov", "dword ptr [ebp - 0x18c], 2")])

    def test_picture_book_can_name_a_picture_from_update_14_at_strength_50(self):
        # The 3 percent draw before update 56 can skip the 2 percent draw. Both precede the page change check.
        self.same([(0x5bca00, "add", "eax, 1"), (0x5bca06, "mov", "dword ptr [ecx + 0x7620], eax"),
                   (0x5bca6c, "cmp", "dword ptr [eax + 0x7620], 0x38"), (0x5bca73, "jge", "0x5bca97"),
                   (0x5bca88, "cmp", "edx, 3"), (0x5bca95, "jne", "0x5bcabd"), (0x5bcaaa, "cmp", "edx, 2"),
                   (0x5bcab7, "je", "0x5bcd08"), (0x5bcac4, "cmp", "dword ptr [ecx + 0x7620], 0xe"),
                   (0x5bcacb, "jl", "0x5bccb6"), (0x5bcafe, "call", "dword ptr [edx + 0x3f8]"),
                   (0x5bcb04, "cmp", "dword ptr [ebp - 0x58], -1"), (0x5bcb08, "je", "0x5bcc2a")])
        # GetBabyTalkWordForConcept without variation, then GetWord in personal memory. Requesting the
        # concept in tone 1, 0, 4 or 4 suppresses the 50 percent sound draw even if the voice is busy.
        self.same([(0x5bcb1d, "push", "-1"), (0x5bcb1f, "push", "0"), (0x5bcb37, "call", "0x44e500"),
                   (0x5bcb3f, "cmp", "dword ptr [ebp - 0x5c], -1"), (0x5bcb43, "je", "0x5bcc2a"),
                   (0x5bcb78, "call", "0x59969a"), (0x5bcb7d, "cmp", "dword ptr [ebp - 0x60], 0x32"),
                   (0x5bcb81, "jl", "0x5bcbb2"), (0x5bcb83, "push", "4"), (0x5bcb85, "push", "4"),
                   (0x5bcb87, "push", "0"), (0x5bcb89, "push", "1"), (0x5bcb8b, "call", "0x4f8fdc"),
                   (0x5bcb96, "push", "1"), (0x5bcba8, "call", "dword ptr [edx + 0x5ac]"),
                   (0x5bcbae, "mov", "byte ptr [ebp - 0x34], 1"), (0x5bccc1, "jne", "0x5bcd06"),
                   (0x5bccd6, "cmp", "edx, 0x32"), (0x5bcce7, "push", "0x6f"), (0x5bcce9, "push", "0x19"),
                   (0x5bcceb, "push", "0x16"), (0x5bcced, "push", "0x16"),
                   (0x5bcd00, "call", "dword ptr [edx + 0x5bc]")])

    def test_picture_book_can_answer_a_recent_phrase_for_14_frames(self):
        # GetPhrase(0) supplies the frame for GetSecondsSinceFrame. Only a failed naming draw reaches
        # the zero-second check and the 10 percent chance of sound 22 or 25.
        self.assertEqual(self.slot(BABY_VTABLE, 0x44c), 0x5d69f0)
        self.same([(0x5bca30, "mov", "dword ptr [ebp - 0x18], 0x3e8"), (0x5bca3b, "push", "0"),
                   (0x5bca46, "call", "0x599055"), (0x5bca52, "je", "0x5bca69"),
                   (0x5bca60, "call", "dword ptr [edx + 0x44c]"), (0x5d6a02, "sub", "eax, dword ptr [ebp + 8]"),
                   (0x5d6a06, "mov", "ecx, 0xe"), (0x5d6a0b, "idiv", "ecx"),
                   (0x5bca66, "mov", "dword ptr [ebp - 0x18], eax"), (0x5bcd06, "jmp", "0x5bcd4d"),
                   (0x5bcd08, "cmp", "dword ptr [ebp - 0x18], 0"), (0x5bcd0c, "jne", "0x5bcd4d"),
                   (0x5bcd21, "cmp", "edx, 0xa"), (0x5bcd2e, "je", "0x5bcd4d"), (0x5bcd32, "push", "0x19"),
                   (0x5bcd34, "push", "0x16"), (0x5bcd36, "call", "0x4f8f5f"),
                   (0x5bcd47, "call", "dword ptr [edx + 0x5bc]"), (0x5bcd5b, "call", "dword ptr [edx + 0x3f0]")])

    def test_picture_book_resets_quiet_time_on_a_fresh_word_and_trains_each_match(self):
        # HandleVoiceRecognition clears +0x5474 every update. Outside a reaction any new concept restarts
        # the quiet clock, even when the latest word matches none of the current page's concepts.
        self.same([(0x599b14, "mov", "dword ptr [eax + 0x5474], 0xffffffff"), (0x599bec, "call", "0x44e3cd"),
                   (0x599bfa, "mov", "dword ptr [edx + 0x5474], eax"), (0x5bc96b, "mov", "byte ptr [eax + 0x760c], 0"),
                   (0x5bcdda, "mov", "cl, byte ptr [eax + 0x760c]"), (0x5bcde2, "jne", "0x5bd208"),
                   (0x5bcdeb, "cmp", "dword ptr [edx + 0x5474], -1"), (0x5bcdf2, "je", "0x5bd208"),
                   (0x5bcdfb, "mov", "dword ptr [eax + 0x7624], 0"), (0x5bce25, "push", "0"),
                   (0x5bce30, "call", "0x599055"), (0x5bce45, "call", "0x44e3cd"),
                   (0x5bceab, "call", "dword ptr [eax + 0x3f4]"), (0x5bcefc, "cmp", "eax, dword ptr [edx + ecx*4]"),
                   (0x5bceff, "jne", "0x5bd173"), (0x5bd173, "jmp", "0x5bcebd")])
        # The dictionary's paired word and speech stage 1 or higher enable positive training. Both
        # failure branches still reach the page's reaction.
        self.same([(0x5bcf11, "call", "0x44eb6f"), (0x5bcf1c, "cmp", "dword ptr [ebp - 0xa4], -1"),
                   (0x5bcf23, "je", "0x5bcf58"), (0x5bcf25, "push", "1"),
                   (0x5bcf2f, "call", "dword ptr [eax + 0x624]"), (0x5bcf35, "cmp", "eax, 1"),
                   (0x5bcf38, "jl", "0x5bcf58"), (0x5bcf4c, "push", "1"), (0x5bcf53, "call", "0x44df3f"),
                   (0x5bcf94, "call", "dword ptr [eax + 0x3f8]")])

    def test_picture_book_holds_the_page_reaction_until_the_stack_empties(self):
        # The reaction draws its tone and sets the flag before choosing a concept, token, repeated
        # script 478 or single script. The page supplies the reaction independently of the matching word.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x5ac, 0x5b0, 0x5bc)],
                         [0x4351e4, 0x435053, 0x434cc7])
        self.same([(0x5bcf9a, "push", "4"), (0x5bcf9c, "push", "4"), (0x5bcf9e, "push", "0"),
                   (0x5bcfa0, "push", "1"), (0x5bcfa2, "call", "0x4f8fdc"),
                   (0x5bcfb3, "mov", "byte ptr [ecx + 0x760c], 1"), (0x5bcfba, "cmp", "dword ptr [ebp - 0xcc], -1"),
                   (0x5bcfc1, "je", "0x5bcfe6"), (0x5bcfdb, "call", "dword ptr [edx + 0x5ac]"),
                   (0x5bcff9, "jle", "0x5bd034"), (0x5bd029, "call", "dword ptr [edx + 0x5b0]"),
                   (0x5bd034, "cmp", "dword ptr [ebp - 0xb0], 0"), (0x5bd03b, "jle", "0x5bd08f"),
                   (0x5bd03d, "push", "5"), (0x5bd03f, "push", "0"), (0x5bd049, "call", "dword ptr [edx + 0x98]"),
                   (0x5bd070, "cmp", "ecx, dword ptr [ebp - 0xb0]"), (0x5bd076, "jge", "0x5bd08d"),
                   (0x5bd078, "push", "0x1de"), (0x5bd085, "call", "dword ptr [eax + 0x8e8]"),
                   (0x5bd08b, "jmp", "0x5bd05b"), (0x5bd08f, "cmp", "dword ptr [ebp - 0xac], -1"),
                   (0x5bd096, "je", "0x5bd0bf"), (0x5bd0b9, "call", "dword ptr [edx + 0x8e8]")])
        # With an empty stack the flag gives action 401 an extra 50 percent draw before the usual 10.
        self.same([(0x5bd3d5, "call", "dword ptr [edx + 0x578]"), (0x5bd3e2, "je", "0x5bd3f7"),
                   (0x5bd3f2, "jmp", "0x5bd53c"),
                   (0x5bd480, "mov", "cl, byte ptr [eax + 0x760c]"),
                   (0x5bd488, "je", "0x5bd4ac"),
                   (0x5bd49d, "cmp", "edx, 0x32"), (0x5bd4aa, "jne", "0x5bd4da"),
                   (0x5bd4f3, "call", "dword ptr [eax + 0x8e8]"), (0x5bd4fc, "mov", "byte ptr [ecx + 0x760c], 0")])

    def test_picture_book_reactions(self):
        from server.petz.scp import ScpFile, command_table
        from tools.babyz.entry_animation import BOOK_GROUPS, BOOK_METASCRIPTS, SITTING_52, chair_frames, metascripts

        library = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table(self.exe.data)
        sources = [(name, ScpFile(library.get("SCP", name), specs)) for name in ("BABY", "CU")]
        groups = chair_frames(sources, sources[0][1], (*SITTING_52, *BOOK_GROUPS))
        self.assertEqual([len(frames) for _, _, _, frames in groups], [4, 15, 5, 8, 8])
        self.assertEqual([frames[4][3] for *_, frames in groups[3:]], [(198, 199, 200, 201), (202, 203, 204)])
        scripts = metascripts(sources, BOOK_METASCRIPTS)
        self.assertEqual([ops[0] for ops in scripts["401"]],
                         [["playTransitionToAction1", 391], ["playTransitionToAction1", 64]])
        self.assertEqual(scripts["675"], [[["playAction2", 676, 1], ["playAction2", action, count]]
                                          for action, count in [(46, 1), (64, 1), (390, 1), (504, ["rand2", 2, 4])]])
        self.assertEqual(scripts["676"], [[["playLayeredVocalAction3", sound, 1, 0] for sound in sounds]
                                          for sounds in [(23,), (26,), (26, 26)]])

    def test_goal_35_draws_for_event_19_and_refuses_a_baby_below_stage_1(self):
        # BabyGoalTalkAboutSprite::Filter refuses a crying baby, lets event 20 on, draws (rand() >> 2) % 100 for event
        # 19 and refuses it below 90, and then refuses a baby below development stage 1 in skill 1.
        self.same([(0x54e40f, "cmp", "dword ptr [ecx + 0x5490], -1"),
                   (0x54e41f, "cmp", "dword ptr [ebp + 0x10], 0x14"),
                   (0x54e425, "cmp", "dword ptr [ebp + 0x10], 0x13"), (0x54e42b, "call", "dword ptr [0x6c842c]"),
                   (0x54e43e, "cmp", "edx, 0x5a"), (0x54e57a, "push", "1"),
                   (0x54e584, "call", "dword ptr [edx + 0x624]"), (0x54e58d, "cmp", "dword ptr [ebp - 0x58], 1"),
                   (0x54e591, "jge", "0x54e59a"), (0x54e593, "xor", "eax, eax")])

    def test_goal_35_requires_a_remembered_word_and_keeps_its_concept_for_plan_39(self):
        # GetGoalToken for any talk goal and for eating at priority 98, then the tests for a
        # playing record, the shell inset, AmIOKToDoStuff and props. The speech check is above.
        self.same([(0x54e45c, "push", "0x23"), (0x54e488, "push", "0x62"), (0x54e48e, "push", "7"),
                   (0x54e4f3, "push", "0xc"), (0x54e509, "test", "eax, eax"), (0x54e50b, "jg", "0x54e573"),
                   (0x54e53b, "cmp", "eax, 0x32"), (0x54e56e, "cmp", "eax, 0x23"),
                   (0x54e5a2, "call", "dword ptr [edx + 0xa0c]"), (0x54e5d6, "add", "edx, 0x64"),
                   (0x54e601, "sub", "edx, 0x64"), (0x54e62d, "sub", "edx, 0x64"),
                   (0x54e644, "call", "dword ptr [edx + 0x8c8]"), (0x54e69e, "cmp", "eax, 4"),
                   (0x54e6d1, "cmp", "eax, 5")])
        # GetBabyTalkWordForConcept, then a copy of the personal entry into [ebp - 0x54].
        # Its strength is at +0x14, as in GetWordStrength below. A zero gives no weight.
        self.same([(0x54e8dc, "call", "0x5b647e"), (0x54eb7d, "call", "dword ptr [edx + 0x240]"),
                   (0x54eb86, "cmp", "dword ptr [ebp - 0x34], -1"), (0x54ebbc, "call", "0x44e500"),
                   (0x54ebf6, "call", "0x59969a"), (0x5996dd, "imul", "eax, eax, 0x18"),
                   (0x599749, "mov", "eax, dword ptr [edx + eax + 0x14]"),
                   (0x54ecbd, "cmp", "dword ptr [ebp - 0x40], 0"), (0x54ecc1, "jle", "0x54ee6b"),
                   (0x54eccd, "mov", "dword ptr [ecx], edx"), (0x54ed1a, "and", "edx, 0x17"),
                   (0x54ed1d, "add", "edx, 0x4b"), (0x54ed31, "mov", "dword ptr [ebp - 0x1c], 0x32"),
                   (0x54ed88, "mov", "esi, 3"), (0x54efc0, "mov", "dword ptr [eax + 0x44], 0x27"),
                   (0x54efcd, "mov", "eax, dword ptr [edx + 0x28]"),
                   (0x54efd0, "mov", "dword ptr [ecx + 0x68], eax")])

    def test_plan_39_adjusts_the_word_once_and_waits_between_attempts(self):
        # Core pose, best pronunciation, personal memory, tone 2 for a disliked concept,
        # strength, AdjustVocalization. The plan turns automatic speech and looks off.
        self.same([(0x577232, "call", "dword ptr [eax + 0x994]"), (0x577267, "call", "0x44e500"),
                   (0x57726f, "cmp", "dword ptr [ebp - 0x18], -1"), (0x5772bd, "call", "0x59969a"),
                   (0x577367, "call", "dword ptr [edx + 0x9d4]"), (0x57739d, "and", "ecx, 2"),
                   (0x5773a3, "mov", "dword ptr [edx + 0x75b8], ecx"), (0x5773c2, "call", "0x5996fe"),
                   (0x5773e0, "call", "dword ptr [eax + 0x7ac]"), (0x577471, "call", "dword ptr [eax + 0x524]"),
                   (0x577481, "call", "dword ptr [edx + 0x514]"), (0x57748d, "sub", "ecx, 1")])
        self.assertEqual(struct.unpack("<5I", self.read(0x577744, 20)),
                         (0x5774bc, 0x577510, 0x577609, 0x5776ba, 0x577658))
        self.same([(0x5774e8, "call", "dword ptr [eax + 0x814]"), (0x577505, "call", "dword ptr [edx + 0x7f4]"),
                   (0x577513, "cmp", "dword ptr [eax + 0x78], 0"), (0x57752c, "cmp", "edx, 3"),
                   (0x577566, "call", "dword ptr [eax + 0x5a8]"), (0x57756f, "mov", "dword ptr [ecx + 0x78], 0x1c"),
                   (0x577582, "cmp", "ecx, 3"), (0x57759a, "cmp", "edx, 5"),
                   (0x5775b1, "call", "dword ptr [edx + 0xf8]"), (0x5775d8, "cmp", "edx, 1"),
                   (0x5775fe, "call", "dword ptr [edx + 0x7f4]"), (0x57760c, "cmp", "dword ptr [eax + 0x3c], 5"),
                   (0x577625, "cmp", "edx, 0x4b"), (0x57764e, "call", "dword ptr [eax + 0x68]"),
                   (0x57769b, "call", "dword ptr [edx + 0x8dc]"), (0x5776b5, "call", "dword ptr [edx + 0x54]")])

    def test_both_plush_types_give_fifty_for_comforting(self):
        for name, toy_type in (("Dogz Plush", 23), ("Catz Plush", 13)):
            plush = PeFile(Path(GAME_DIR) / "Resource/Toyz" / (name + ".toy"))
            self.same([(0x1000124d, "push", hex(toy_type)), (0x10001353, "push", "0x32"),
                       (0x10001355, "push", "0x1d")], plush, MODULE_BASE)

    def test_the_milk_bottle_passes_the_food_and_cry_tests(self):
        # The bottle sets Edible to 1. Below fullness 10 this skips the extra draw.
        milk = PeFile(Path(GAME_DIR) / "Resource/Toyz/Milk Bottle.toy")
        self.same([(0x100011db, "push", "1"), (0x100011dd, "push", "0xc"),
                   (0x100011e1, "call", "dword ptr [edx + 0x23c]")], milk, MODULE_BASE)
        self.same([(0x52fd0f, "jle", "0x52fd17"), (0x52fd15, "jl", "0x52fd3f"),
                   (0x52fd3f, "mov", "dword ptr [ebp - 0x28], 1")])
        # Goal 23 allows food below fullness 30 even when the baby's tests fail.
        self.same([(0x54a13d, "push", "0xc"), (0x54a157, "setg", "cl"), (0x54a164, "cmp", "dword ptr [ebp - 0x2c], 0x1e"),
                   (0x54a191, "call", "dword ptr [edx + 0x8c8]"), (0x54a1a0, "mov", "eax, dword ptr [ebp - 0x24]"),
                   (0x54a1aa, "je", "0x54a254")])
        # A cry for concept 108 matches the bottle. Below full urgency the cry goal skips a matching active sprite.
        self.same([(0x69ffd0, "mov", "dword ptr [edx + 0x3e08], 0x6c"), (0x52fa2f, "cmp", "eax, dword ptr [ebp + 8]"),
                   (0x551907, "jne", "0x55190d"), (0x543f86, "call", "dword ptr [edx + 0x5e8]"),
                   (0x543f95, "xor", "eax, eax")])

    def test_the_instruments_and_dropper_leave_edible_and_comforting_unset(self):
        # SetAdjValue, slot +0x23c, in each toy's InitToyExtraCode. Like the Record Player (test_installed_music_goal),
        # each leaves Edible (12) and Comforting (29) at the AlpoSprite constructor's -1.
        music = [2, 6, 7, 8, 9, 10, 19, 23, 24, 26, 34]
        for name, start, end, expected in (
            ("Drum", 0x17d0, 0x18df, music),
            ("Floor Piano", 0x1b70, 0x1c1b, music),
            ("Medicine Dropper", 0x1120, 0x126f, [2, 6, 7, 8, 9, 10, 11, 19, 20, 26, 14, 16]),
        ):
            toy = PeFile(Path(GAME_DIR) / "Resource/Toyz" / (name + ".toy"))
            code = self.read(MODULE_BASE + start, end - start, toy, MODULE_BASE)
            found = []
            index = None
            for instruction in self.decoder.disasm(code, MODULE_BASE + start):
                if instruction.mnemonic == "push":
                    index = instruction.op_str
                if instruction.mnemonic == "call" and instruction.op_str.endswith(" + 0x23c]"):
                    # The dropper reuses the divisor of its random draw as the index.
                    if index == "ecx":
                        self.assertEqual(instruction.address, 0x100011e1)
                        self.same([(0x100011d3, "mov", "ecx, 0xb"), (0x100011de, "push", "ecx")], toy, MODULE_BASE)
                        index = "0xb"
                    found.append(int(index, 0))
            self.assertEqual(found, expected, name)

    def test_initial_choices_only_run_for_arrivals_after_counting_the_babies_in_play(self):
        # CheckForAdoptedBabyz counts the room and adds the crib count outside the Nursery.
        self.same([(0x60efbc, "call", "0x506140"), (0x60efd3, "mov", "edx, dword ptr [ebp - 0x1c]"),
                   (0x60efd6, "mov", "dword ptr [ebp - 0x24], edx"), (0x60f000, "je", "0x60f015"),
                   (0x60f008, "call", "0x5de240"), (0x60f010, "add", "edx, eax"),
                   (0x60f012, "mov", "dword ptr [ebp - 0x24], edx")])
        # The construction loop starts at that count and stops at the adopted total.
        self.same([(0x60f44b, "mov", "ecx, dword ptr [ebp - 0x24]"),
                   (0x60f44e, "mov", "dword ptr [ebp - 0x10], ecx"),
                   (0x60f45c, "mov", "eax, dword ptr [0x7c75cc]"),
                   (0x60f461, "mov", "dword ptr [ebp - 0x3ec], eax"),
                   (0x60f467, "mov", "ecx, dword ptr [ebp - 0x10]"),
                   (0x60f46a, "cmp", "ecx, dword ptr [ebp - 0x3ec]"), (0x60f470, "jge", "0x60f70b"),
                   (0x60f49e, "call", "0x580438"), (0x60f6be, "call", "dword ptr [eax + 0x538]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x538), 0x58261f)

    def test_an_initial_want_or_the_biorhythm_block_can_pick_a_favorite_toy(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x604, 0x608, 0x9b8, 0x9d4)],
                         [0x52fa71, 0x52fbd0, 0x58f822, 0x590a30])
        # The initial 20 percent draw and the urgency and 20 percent draws at the end of the block.
        self.same([(0x585450, "push", "0x14"), (0x585460, "call", "dword ptr [edx + 0x394]"),
                   (0x58546f, "push", "0"), (0x58547f, "call", "dword ptr [edx + 0x604]"),
                   (0x55ad3a, "push", "4"), (0x55ad48, "call", "0x453851"),
                   (0x55ad62, "call", "dword ptr [edx + 0x394]"), (0x55ad6f, "je", "0x55ada6"),
                   (0x55ad71, "push", "0x14"), (0x55ad81, "call", "dword ptr [edx + 0x394]"),
                   (0x55ad90, "push", "0"), (0x55ada0, "call", "dword ptr [edx + 0x604]")])
        self.same([(0x52fc04, "push", "4"), (0x52fc0f, "call", "0x453870"),
                   (0x453a35, "mov", "dword ptr [edx + eax + 0x14], 0x258"),
                   (0x453a4e, "mov", "dword ptr [edx + eax + 0x18], 1"),
                   (0x453a67, "mov", "dword ptr [edx + eax + 0x1c], 2")])
        # PickSomethingToWant(0) tries the player, checks fullness for the food branch and
        # can try a toy after an empty food list. A fresh pick can replace even a known concept.
        self.same([(0x52fa94, "push", "0x3c"), (0x52faad, "mov", "dword ptr [ebp - 4], 0x1f"),
                   (0x52fac1, "push", "1"), (0x52facf, "call", "dword ptr [edx + 0x84c]"),
                   (0x52fad5, "cmp", "eax, 0x46"), (0x52fad8, "jge", "0x52faed"), (0x52fada, "push", "0xa"),
                   (0x52fb35, "push", "1"), (0x52fb3f, "call", "dword ptr [eax + 0x9c4]"),
                   (0x52fb4e, "push", "0x14"), (0x52fb65, "je", "0x52fbb6"),
                   (0x52fb85, "push", "1"), (0x52fb8f, "call", "dword ptr [edx + 0x9b8]")])
        # DoIHateConcept rejects other toys while a favorite is set, and listed dislikes independently.
        self.same([(0x58f87a, "mov", "dword ptr [ebp - 0x10], 0x58"),
                   (0x58f88c, "cmp", "dword ptr [ebp - 0x10], 0x6b"), (0x58f8a4, "call", "dword ptr [edx + 0x9d4]"),
                   (0x590a5c, "cmp", "dword ptr [edx + 0x95488], -1"),
                   (0x590a74, "mov", "eax, dword ptr [edx + 0x95488]"),
                   (0x590ac7, "mov", "ecx, dword ptr [eax + 0x954b8]"),
                   (0x590ad3, "cmp", "eax, dword ptr [ecx + edx*4]"), (0x58f91d, "call", "0x4f9165")])

    def test_initial_food_draw_uses_the_time_of_the_last_toy_choice(self):
        # PickNewFavoriteCurrentToy(0) sets -1 and records the time just as an actual pick does.
        self.same([(0x58f532, "push", "0"), (0x58f542, "call", "dword ptr [edx + 0x9b8]"),
                   (0x58f900, "je", "0x58f938"), (0x58f938, "mov", "dword ptr [ebp - 0x60], 0xffffffff"),
                   (0x58f951, "mov", "dword ptr [ecx + 0x95488], edx"), (0x58f959, "call", "dword ptr [0x6c841c]"),
                   (0x58f977, "mov", "dword ptr [eax + 0x9548c], edx"), (0x60151d, "add", "ecx, 0x9548c")])
        self.assertEqual(struct.unpack("<d", self.read(0x6c8b50, 8))[0], 86400)
        self.same([(0x585c86, "mov", "ecx, dword ptr [eax + 0x9548c]"),
                   (0x585c94, "call", "dword ptr [0x6c8420]"), (0x585c9d, "fdiv", "qword ptr [0x6c8b50]"),
                   (0x585cae, "cmp", "dword ptr [ebp - 0x6c0], 0"), (0x585cb5, "jle", "0x585d01"),
                   (0x585cb7, "push", "0x1e"), (0x585cd6, "push", "0x32"),
                   (0x585cfb, "call", "dword ptr [edx + 0x9bc]")])

    def test_wanting_a_toy_raises_play_priority_and_a_successful_grab_answers_it(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x60c, 0x610)], [0x52fc1a, 0x52fc56])
        self.same([(0x54a6d6, "call", "dword ptr [edx + 0x60c]"), (0x54a6e8, "mov", "dword ptr [eax], 0x62"),
                   (0x556a29, "push", "0x4b"), (0x556a89, "call", "dword ptr [edx + 0x60c]"),
                   (0x556a96, "jne", "0x556aa4")])
        # A pickup on the floor, a take from the hand and a lift for a baby that wanted the player.
        self.same([(0x55cb59, "call", "dword ptr [edx + 0x60c]"), (0x55cb70, "call", "dword ptr [edx + 0x610]"),
                   (0x55e9e9, "call", "dword ptr [edx + 0x60c]"), (0x55ea00, "call", "dword ptr [edx + 0x610]"),
                   (0x539d5e, "push", "0x1f"), (0x539d7f, "call", "dword ptr [edx + 0x610]")])

    def test_ordinary_play_and_both_favorite_draws_search_the_possessions_of_characters(self):
        # FindPlayToy, GetAFavoriteConcept and GetAFavoriteSprite pass a null host to
        # GetAllToys. Only the two favorite lists request the size and type limits.
        self.assertEqual(self.slot(BABY_VTABLE, 0x488), 0x5d7043)
        self.same([(0x54a2a5, "call", "dword ptr [edx + 0x9f0]"),
                   (0x594609, "push", "0"), (0x59460f, "push", "0"), (0x59461b, "call", "dword ptr [edx + 0x488]"),
                   (0x58ff2b, "push", "1"), (0x58ff31, "push", "0"), (0x58ff43, "call", "dword ptr [edx + 0x488]"),
                   (0x590483, "push", "1"), (0x590489, "push", "0"), (0x59049b, "call", "dword ptr [edx + 0x488]")])
        # The null-host path adds the room, then each ChrzMatch host. Goal 23 and the
        # pickup plan exclude containers, with a character exempt from both tests.
        self.same([(0x5d721d, "cmp", "dword ptr [ebp + 0xc], 0"), (0x5d7221, "jne", "0x5d73e0"),
                   (0x5d727b, "call", "0x5401e0"), (0x5d7348, "call", "0x5dbf40"),
                   (0x5d73ba, "add", "ecx, 0x3b50"), (0x5d73c0, "call", "0x5e458f"), (0x5d73c5, "jmp", "0x5d737a"),
                   (0x54aeaa, "call", "dword ptr [edx + 0x464]"), (0x54af1c, "call", "dword ptr [eax + 0x460]"),
                   (0x56fb4f, "call", "dword ptr [edx + 0x460]"),
                   (0x5d655b, "call", "dword ptr [edx + 0x18]"), (0x5d6567, "xor", "al, al"),
                   (0x5d6679, "call", "dword ptr [edx + 0x18]"), (0x5d6685, "xor", "al, al")])

    def test_a_named_gift_can_clear_a_pillow_sit_and_a_waiting_greeting(self):
        # A familiar glance adds BringSpriteToSprite with the event's second sprite
        # and the usual 98. AlreadyInvolvedWith skips the queue check for events 24–26.
        self.assertEqual(self.slot(BABY_VTABLE, 0x8c4), 0x5605d8)
        self.same([(0x531254, "call", "dword ptr [eax + 0x8c4]"), (0x5605e1, "cmp", "dword ptr [ebp + 0xc], 0x18"),
                   (0x5605e7, "cmp", "dword ptr [ebp + 0xc], 0x1a"), (0x5605eb, "jle", "0x5606b2"),
                   (0x531268, "mov", "dword ptr [ebp - 0x20], 0x62"), (0x5316d2, "add", "eax, 0x18"),
                   (0x53171c, "mov", "eax, dword ptr [ebp - 0x20]"), (0x53171f, "push", "eax"),
                   (0x531720, "push", "2"), (0x53176e, "call", "dword ptr [edx + 0x10]")])
        # Goal 18 at 99 starts plan 22 with the token's +0x15f still clear.
        # For an awake baby that is not crying, event 26 deletes all goals before
        # testing the toy's concept. DeleteAllGoalsBeyondIndex starts at slot 9.
        self.same([(0x5ca8a9, "push", "0x63"), (0x5ca8ab, "push", "0x12"),
                   (0x5aa29f, "mov", "byte ptr [ecx + 0x15f], 0"), (0x547855, "je", "0x547865"),
                   (0x547868, "mov", "dword ptr [edx + 0x44], 0x16"),
                   (0x531a7c, "cmp", "dword ptr [eax + 0x38], 0x64"), (0x531a80, "jge", "0x531eec"),
                   (0x531aa5, "mov", "cl, byte ptr [eax + 0x15f]"), (0x531aad, "jne", "0x531eec"),
                   (0x531ac1, "call", "dword ptr [eax + 0x418]"), (0x531ace, "jne", "0x531eec"),
                   (0x531ada, "cmp", "dword ptr [ecx + 0x5490], -1"), (0x531ae1, "jne", "0x531eec"),
                   (0x531ae7, "push", "0"), (0x531ae9, "push", "-1"), (0x531b05, "call", "dword ptr [eax + 0x34]"),
                   (0x5acd38, "mov", "dword ptr [ebp - 4], 9"), (0x5acd76, "call", "dword ptr [eax + 0x24]"),
                   (0x531b4f, "cmp", "eax, 0x1e")])

    def test_a_named_gift_queues_speech_then_play_with_the_same_toy_before_the_drop(self):
        # BringSpriteToSprite sends event 26 before the watch at step 4. EventBaby copies
        # the event's first sprite into both goals, with value 1 on the play goal.
        self.same([(0x569338, "push", "0x1a"), (0x569342, "call", "dword ptr [edx + 0x410]"),
                   (0x569348, "push", "4"), (0x531b4f, "cmp", "eax, 0x1e"),
                   (0x531bc0, "add", "ecx, 8"), (0x531bdc, "push", "0x63"), (0x531bde, "push", "0x23"),
                   (0x531c2c, "call", "dword ptr [eax + 0x10]"), (0x531d2d, "push", "1"),
                   (0x531d61, "add", "edx, 8"), (0x531d7b, "push", "0x62"), (0x531d7d, "push", "0x17"),
                   (0x531dcb, "call", "dword ptr [eax + 0x10]")])

    def test_favorites_in_the_room_can_precede_the_ordinary_play_toy_search(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x9f0, 0x9e0, 0x9c8, 0x9c4, 0x460)],
                         [0x5952d4, 0x59454b, 0x5903f9, 0x58fc91, 0x5d6528])
        # PetzInfo::StreamOut writes the single concept before the counted list. IsThisSpriteAFavorite
        # accepts either when the baby asks whether the sprite comforts it.
        self.same([(0x601509, "add", "eax, 0x95488"), (0x601583, "mov", "ecx, dword ptr [eax + 0x954a4]"),
                   (0x6015c0, "mov", "ecx, dword ptr [eax + 0x954a0]"),
                   (0x5908b2, "cmp", "dword ptr [ecx + 0x95488], eax"),
                   (0x590952, "mov", "esi, dword ptr [edx + 0x954a0]"),
                   (0x590969, "cmp", "dword ptr [esi + ecx*4], eax")])
        # FindPlayToy enables favorites. GenericFindToyMatch skips its ordinary search if the selected
        # favorite is outside a container and its 25 percent draw fails.
        self.same([(0x595508, "push", "1"), (0x59551c, "call", "dword ptr [edx + 0x9e0]"),
                   (0x5945b6, "push", "1"), (0x5945c0, "call", "dword ptr [edx + 0x9c8]"),
                   (0x5945db, "call", "dword ptr [edx + 0x460]"), (0x5945e8, "jne", "0x594607"),
                   (0x5945ea, "push", "0x19"), (0x5945f4, "call", "dword ptr [edx + 0x394]"),
                   (0x594601, "je", "0x5947e2")])
        # GetAFavoriteConcept marks a toy once on its first matching concept. GetAFavoriteSprite
        # makes a second draw among copies sharing the chosen concept.
        self.same([(0x59041d, "push", "1"), (0x590431, "call", "dword ptr [edx + 0x9c4]"),
                   (0x58fd11, "add", "eax, 0x954a0"), (0x58fd31, "cmp", "dword ptr [eax + 0x95488], -1"),
                   (0x58fd5a, "mov", "edx, dword ptr [ecx + 0x95488]"),
                   (0x58ff43, "call", "dword ptr [edx + 0x488]"), (0x59005f, "call", "dword ptr [edx + 0x240]"),
                   (0x5900ad, "cmp", "eax, dword ptr [edx + ecx*4]"), (0x5900cb, "mov", "byte ptr [ebp - 0x48], 1"),
                   (0x590185, "call", "0x4f9165"), (0x59049b, "call", "dword ptr [edx + 0x488]"),
                   (0x590566, "call", "dword ptr [edx + 0x240]"), (0x590578, "cmp", "eax, dword ptr [ebp - 0x24]"),
                   (0x590647, "call", "0x4f9165")])

    def test_personality_favorite_checks_the_first_copy_per_class_then_tests_the_winner(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x774, 0x488, 0x9cc)],
                         [0x57ea6b, 0x5d7043, 0x590866])
        # GetFavoriteSprite starts at zero. Look up the signed class in the live sprite list,
        # stop on its first match and skip pets, babies, the wrong kind and toy types 8 and 5.
        self.same([(0x5b51b8, "mov", "dword ptr [ebp - 0x14], 0"), (0x5b51c2, "call", "0x5b4c75"),
                   (0x5b51f4, "imul", "ecx, ecx, 0x24"), (0x5b51fd, "mov", "cx, word ptr [eax + ecx + 0x20]"),
                   (0x5b520d, "mov", "dword ptr [ebp - 0x44], 0x7c7450"),
                   (0x5b524d, "call", "dword ptr [edx + 0x234]"), (0x5b5253, "movsx", "eax, ax"),
                   (0x5b5256, "movsx", "ecx, word ptr [ebp - 0x3c]"), (0x5b525c, "jne", "0x5b526e"),
                   (0x5b526c, "jmp", "0x5b5277"), (0x5b526e, "jmp", "0x5b521d"),
                   (0x5b52aa, "call", "dword ptr [eax + 0x340]"), (0x5b52b7, "jne", "0x5b5466"),
                   (0x5b52c5, "call", "dword ptr [edx + 0x1c]"), (0x5b52cf, "jne", "0x5b5466"),
                   (0x5b52d5, "push", "0"), (0x5b52df, "call", "dword ptr [edx + 0x238]"),
                   (0x5b52e5, "cmp", "eax, dword ptr [ebp + 8]"), (0x5b52e8, "jne", "0x5b5466"),
                   (0x5b52ee, "push", "2"), (0x5b52fe, "cmp", "eax, 8"), (0x5b5301, "je", "0x5b5466"),
                   (0x5b5307, "push", "2"), (0x5b5317, "cmp", "eax, 5"), (0x5b531a, "je", "0x5b5466")])
        # A tie keeps the first winner. GetFavoriteAssociation asks for kind 6, then checks
        # that exact pointer in GetAllToys with the additional type 55 and size 99 filters.
        self.same([(0x5b53e9, "call", "0x5b4f3e"), (0x5b5455, "cmp", "edx, dword ptr [ebp - 0x14]"),
                   (0x5b5458, "jle", "0x5b5466"), (0x5b5463, "mov", "dword ptr [ebp - 0x18], ecx"),
                   (0x5b5466, "jmp", "0x5b51d3"), (0x5b546b, "mov", "eax, dword ptr [ebp - 0x18]"),
                   (0x57ea89, "push", "6"), (0x57ea94, "call", "0x5b5193"),
                   (0x57ead8, "push", "1"), (0x57eae0, "push", "1"),
                   (0x57eaea, "call", "dword ptr [eax + 0x488]"), (0x57eb20, "cmp", "edx, dword ptr [ebp - 0x10]"),
                   (0x57eb23, "sete", "al"), (0x5d7181, "je", "0x5d721d"),
                   (0x5d7187, "mov", "dword ptr [ebp - 0xa0], 0x37"), (0x5d7191, "mov", "dword ptr [ebp - 0x9c], 3"),
                   (0x5d719b, "mov", "dword ptr [ebp - 0x98], 2"), (0x5d71d2, "mov", "dword ptr [ebp - 0xac], 0x63"),
                   (0x5d71dc, "mov", "dword ptr [ebp - 0xa8], 2"), (0x5d71e6, "mov", "dword ptr [ebp - 0xa4], 8")])
        # GetAFavoriteConcept appends a toy's word when present. IsThisSpriteAFavorite
        # compares the pointer directly, even when the winner has no word.
        self.same([(0x58fd70, "call", "dword ptr [edx + 0x774]"), (0x58fd87, "call", "dword ptr [edx + 0x30]"),
                   (0x58fd91, "je", "0x58fdca"), (0x58fd9b, "call", "dword ptr [edx + 0x240]"),
                   (0x58fda1, "cmp", "eax, -1"), (0x58fda4, "je", "0x58fdca"),
                   (0x58fdba, "call", "0x5e28f0"), (0x5909df, "call", "dword ptr [eax + 0x774]"),
                   (0x5909e7, "cmp", "dword ptr [ebp + 8], eax"), (0x5909ea, "sete", "cl"),
                   (0x590a14, "jne", "0x590a1f")])

    def test_intercom_uses_the_same_six_trait_ranges_as_the_block_bucket(self):
        # InitToyExtraCode draws each adjective in order. The bucket's initializer is in test_installed_block_bucket.
        intercom = PeFile(Path(GAME_DIR) / "Resource/Toyz/Intercom.toy")
        for index, (slot, low, count) in enumerate([("9", 60, "0xb"), ("0xa", 60, "5"), ("0x13", 50, "0xb"),
                                                    ("0x17", 15, "0xb"), ("0x18", 20, "0xb"), ("0x1a", 50, "0xb")]):
            start = 0x100019d1 + index * 0x1d
            self.same([(start, "sar", "eax, 2"), (start + 4, "mov", "ecx, " + count), (start + 9, "idiv", "ecx"),
                       (start + 13, "add", f"edx, {low:#x}"), (start + 17, "push", slot),
                       (start + 19, "call", "dword ptr [ebx + 0x23c]")], intercom, MODULE_BASE)

    def test_find_play_toy_uses_an_all_match_for_the_four_upper_limits(self):
        # FindPlayToy builds a mode-zero selector. A failed percentChance(50) gives it
        # four triples of value, operator and adjective index instead of kind 6.
        self.same([(0x59533d, "mov", "dword ptr [ebp - 0x40], 0x6c8a7c"),
                   (0x595344, "mov", "dword ptr [ebp - 0x34], 0"), (0x595352, "push", "0x32"),
                   (0x595362, "call", "dword ptr [edx + 0x394]"), (0x59536f, "je", "0x5953bd"),
                   (0x595371, "mov", "dword ptr [ebp - 0x58], 6"), (0x595378, "mov", "dword ptr [ebp - 0x54], 0"),
                   (0x59537f, "mov", "dword ptr [ebp - 0x50], 0")])
        for start, step, offset, index in [(0x5953bd, 7, 0x6c, 15), (0x595404, 7, 0x80, 16),
                                           (0x59544b, 10, 0x94, 18), (0x5954b0, 10, 0xa4, 31)]:
            self.same([(start, "mov", f"dword ptr [ebp - {offset:#x}], 0"),
                       (start + step, "mov", f"dword ptr [ebp - {offset - 4:#x}], 2"),
                       (start + 2 * step, "mov", f"dword ptr [ebp - {offset - 8:#x}], {index:#x}")])
        # Match each sprite through slot +0xc. Mode zero rejects it at the first failed
        # test in slot +0x14. Operator 2 is a signed comparison with the upper limit.
        self.assertEqual(self.slot(0x6c8a7c, 0xc), 0x5ed82b)
        self.assertEqual(self.slot(0x6c8a7c, 0x14), 0x5edc56)
        self.assertEqual(self.slot(0x5eddfe, 2 * 4), 0x5edcf8)
        self.same([(0x594742, "call", "0x5ec20e"), (0x5ec39e, "call", "dword ptr [edx + 0xc]"),
                   (0x5ec3a3, "je", "0x5ec401"), (0x5ed86e, "mov", "ecx, dword ptr [eax + 0xc]"),
                   (0x5ed874, "cmp", "dword ptr [ebp - 0x10], 0"), (0x5ed878, "je", "0x5ed88f"),
                   (0x5ed8b9, "call", "dword ptr [edx + 0x14]"), (0x5ed8c3, "jne", "0x5ed8cc"),
                   (0x5ed8c5, "xor", "eax, eax"), (0x5ed8ce, "mov", "eax, dword ptr [ebp + 8]"),
                   (0x5edd1c, "call", "dword ptr [eax + 0x238]"), (0x5edd27, "cmp", "eax, dword ptr [ecx]"),
                   (0x5edd29, "setle", "dl")])

    def test_ordinary_idle_play_keeps_only_the_toy_classes_this_baby_knows(self):
        # After the favorite and shelf chances, GenericFindToyMatch removes unknown then rooted sprites.
        # An empty list returns before the adjective match and the random index.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x974, 0x978)], [0x59396a, 0x593be3])
        self.same([(0x59461b, "call", "dword ptr [edx + 0x488]"), (0x594634, "call", "dword ptr [edx + 0x394]"),
                   (0x59468f, "call", "dword ptr [edx + 0x488]"), (0x5946a4, "call", "dword ptr [edx + 0x974]"),
                   (0x5946b9, "call", "dword ptr [edx + 0x978]"), (0x5946c2, "cmp", "dword ptr [ebp - 0x20], 0"),
                   (0x5946c6, "jne", "0x594739"), (0x594734, "jmp", "0x59484d"), (0x594742, "call", "0x5ec20e"),
                   (0x59474e, "jne", "0x5947c1"), (0x5947c1, "call", "dword ptr [0x6c842c]"),
                   (0x5947c7, "sar", "eax, 2"), (0x5947cb, "idiv", "dword ptr [ebp - 0x20]")])
        # The same DoIKnowOfSprite as for an investigation. Each hit appends a copy in list order.
        # Any miss resizes the source list to the hit count, even zero.
        self.same([(0x59398f, "mov", "dword ptr [ebp - 0x18], 0"), (0x5939cf, "mov", "eax, dword ptr [ebp - 0x10]"),
                   (0x5939d2, "add", "eax, 1"), (0x5939fe, "mov", "ecx, dword ptr [ecx + 0x767c]"),
                   (0x593a04, "call", "0x5b547e"), (0x593a10, "je", "0x593a87"),
                   (0x593a4b, "add", "edx, 1"), (0x593a4e, "mov", "dword ptr [ebp - 0x18], edx"),
                   (0x593a80, "call", "0x611ef0"), (0x593a87, "mov", "byte ptr [ebp - 0x20], 1"),
                   (0x593a9a, "je", "0x593b65"), (0x593aa0, "mov", "ecx, dword ptr [ebp - 0x18]"),
                   (0x593aa7, "call", "0x430b90")])

    def test_favorite_toys_use_the_word_concept_in_each_module(self):
        # Sprite_Ball and Sprite_Picture_Book_Base in the executable supply their shared concepts.
        self.same([(0x691c6f, "mov", "dword ptr [eax + 0x3e08], 0x58"),
                   (0x6a43c5, "mov", "dword ptr [ecx + 0x3e08], 0x67")])
        for name, offset, concept in (
            ("Teddy Bear", 0x1130, 89), ("Rattle", 0x126e, 90), ("Panda Bear", 0x1130, 91),
            ("Clown Doll", 0x1130, 92), ("Pink Rag Doll", 0x1130, 93), ("Brown Rag Doll", 0x1130, 94),
            ("Rubber Ducky", 0x125b, 95), ("Block", 0x1215, 96),
            ("Floor Piano", 0x120f, 97), ("Drum", 0x1211, 98), ("Firetruck", 0x11e0, 99),
            ("Record Player", 0x15bf, 104), ("Red Toy Car", 0x1288, 105),
            ("Dogz Plush", 0x1239, 106), ("Catz Plush", 0x1239, 107),
        ):
            with self.subTest(toy=name):
                toy = PeFile(Path(GAME_DIR) / "Resource/Toyz" / (name + ".toy"))
                self.same([(MODULE_BASE + offset, "mov", f"dword ptr [esi + 0x3e08], {concept:#x}")],
                          toy, MODULE_BASE)

    def test_eat_and_suckle_weigh_the_toy_and_cursor_separately(self):
        # CursorSprite class 100 has kind 4. InitAlpoSprite sets adjective
        # zero, leaving the other 38 at the constructor's unknown value.
        self.assertEqual(self.slot(0x6d034c, 0x234), 0x41ae30)
        self.assertEqual(self.slot(0x6d034c, 0x2c8), 0x63ff03)
        self.same([(0x41ae37, "mov", "ax, 0x64"), (0x5dcbf1, "push", "4"),
                   (0x5dcc17, "call", "dword ptr [edx + 0x2c8]"),
                   (0x63f1b2, "cmp", "dword ptr [ebp - 0x10], 0x27"),
                   (0x63f1c1, "mov", "dword ptr [eax + edx*4 + 0x4348], 0xffffffff"),
                   (0x63ff16, "mov", "ecx, dword ptr [ebp + 0xc]"),
                   (0x63ff19, "push", "ecx"), (0x63ff1a, "push", "0"),
                   (0x63ff24, "call", "dword ptr [eax + 0x23c]")])
        # Each Personality::MatchAttitude result goes to its own local. Both
        # filters divide each by three before summing and scaling the weight.
        for toy, hand, weight in [(0x544963, 0x544cc3, 0x5451bf), (0x54dcc6, 0x54e0d6, 0x54e29e)]:
            self.same([(toy, "call", "0x5b647e"), (toy + 17, "mov", "dword ptr [ebp - 0x24], ecx"),
                       (hand, "call", "0x5b647e"), (hand + 17, "mov", "dword ptr [ebp - 0x28], eax"),
                       (weight + 9, "mov", "eax, dword ptr [ebp - 0x24]"),
                       (weight + 13, "mov", "esi, 3"), (weight + 18, "idiv", "esi"),
                       (weight + 28, "mov", "eax, dword ptr [ebp - 0x28]"),
                       (weight + 32, "mov", "edi, 3"), (weight + 37, "idiv", "edi"),
                       (weight + 39, "add", "esi, ecx"), (weight + 41, "add", "eax, esi"),
                       (weight + 55, "fmul", "qword ptr [ebp - 0x1c]")])
        self.same([(0x545029, "fmul", "qword ptr [0x6cbcc8]"), (0x545175, "mov", "dword ptr [ebp - 0x14], 0x32"),
                   (0x54e254, "mov", "dword ptr [ebp - 0x14], 0x1f4")])
        self.assertEqual(struct.unpack("<d", self.read(0x6cbcc8, 8))[0], 10)

    def test_favorite_feeding_toys_pass_the_type_and_size_filters_and_supply_a_word(self):
        # GetFavoriteAssociation rejects types 31 and 55 and sizes over 99. Both
        # kitchen tools also pass the personality check for types other than 5 and 8.
        for name, kind, register, size in (("Milk Bottle", 0x1147, "edx", 0x1177), ("Spoon", 0x115f, "eax", 0x118f)):
            with self.subTest(toy=name):
                module = PeFile(Path(GAME_DIR) / "Resource/Toyz" / (name + ".toy"))
                start, draw = MODULE_BASE + kind, MODULE_BASE + size
                self.same([(start, "push", "0x24" if name == "Milk Bottle" else "0x32"),
                           (start + 2, "push", "2"), (start + 6, "call", f"dword ptr [{register} + 0x23c]"),
                           (draw + 2, "sar", "eax, 2"), (draw + 6, "mov", "ecx, 0xb"),
                           (draw + 11, "idiv", "ecx"), (draw + 15, "add", "edx, 0x37"),
                           (draw + 19, "push", "8"), (draw + 21, "call", "dword ptr [ebx + 0x23c]")],
                          module, MODULE_BASE)
        # The bottle starts with word 108. SetFood copies the concept to the Spoon.
        # ClearFood changes Edible and flavor without calling SetWordConceptIndex.
        self.same([(0x69ffd0, "mov", "dword ptr [edx + 0x3e08], 0x6c"),
                   (0x63e251, "mov", "eax, dword ptr [ebp + 0x14]"), (0x63e254, "push", "eax"),
                   (0x63e25d, "call", "dword ptr [edx + 0x244]")])
        calls = [op.op_str for op in self.decoder.disasm(self.read(0x63e1cc, 0x55), 0x63e1cc) if op.mnemonic == "call"]
        self.assertEqual(calls, ["dword ptr [edx + 0x23c]", "0x48488c", "dword ptr [eax + 0x23c]"])

    def test_records_and_the_player_pass_hand_events_to_the_base_sprite(self):
        for name, ident, table, grab, drop in (
                ("Record", 10063, 0x6da064, 0x63bb2e, 0x63b93d),
                ("Record Player", 10062, 0x6d9b48, 0x639fd9, 0x63a129)):
            with self.subTest(name=name):
                module = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{name}.toy")
                self.assertEqual(toy_class_setting(module), f' data-toy-class="{ident}"')
                self.assertEqual([self.slot(table, offset) for offset in (0x250, 0x254)], [grab, drop])
        self.same([(0x63bb49, "call", "0x6411e3"), (0x63b95a, "call", "0x641224"),
                   (0x639feb, "call", "0x6411e3"), (0x63a13d, "call", "0x641224")])
        # InitToyExtraCode supplies the disc's adjectives as value and index, then calls +0x23c.
        for index, (key, value) in enumerate(((2, 48), (6, 5), (7, 8), (8, 100), (9, 50), (10, 50),
                                               (19, 10), (23, 10), (24, 10), (26, 10))):
            address = 0x63bef8 + 18 * index
            self.assertEqual(self.read(address, 4), bytes([0x6a, value, 0x6a, key]))
            self.same([(address + 12, "call", "dword ptr [edx + 0x23c]")])

    def test_loose_records_share_the_player_word_and_pass_the_lesson_search(self):
        disc = PeFile(Path(GAME_DIR) / "Resource/Toyz/Record.toy")
        self.same([(MODULE_BASE + 0x1273, "mov", "dword ptr [ebp + 0x3e08], 0x68")], disc, MODULE_BASE)
        # The disc's word getter and SetUsed. The latter leaves the holder alone.
        self.assertEqual([self.slot(0x6da064, offset) for offset in (0x240, 0x354)], [0x40f570, 0x63bcfa])
        self.same([(0x40f57a, "mov", "eax, dword ptr [eax + 0x3e08]"),
                   (0x63bef8, "push", "0x30"), (0x63befa, "push", "2"),
                   (0x63bf2e, "push", "0x64"), (0x63bf30, "push", "8")])
        self.assertEqual(self.read(0x63bcfa, 13).hex(), "558bec51894dfc8be55dc20400")
        # Teaching, the second search after a lesson and the request all use
        # GenericFindDesktopConceptMatch. It skips GetAllToys' optional size limit.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x9e8, 0x488)], [0x594b40, 0x5d7043])
        self.same([(0x59a4bc, "call", "dword ptr [edx + 0x9e8]"), (0x54f108, "call", "dword ptr [eax + 0x9e8]"),
                   (0x57a67f, "call", "dword ptr [edx + 0x9e8]"), (0x594bb4, "push", "0"),
                   (0x594bcc, "call", "dword ptr [edx + 0x488]"), (0x5d7177, "mov", "eax, dword ptr [ebp + 0x14]"),
                   (0x5d7181, "je", "0x5d721d"), (0x594c56, "call", "dword ptr [edx + 0x240]"),
                   (0x594c5c, "cmp", "eax, dword ptr [ebp + 8]"), (0x594e23, "jge", "0x594e31")])

    def test_a_floor_pickup_and_a_swat_use_the_toy(self):
        self.assertEqual((self.slot(0x6cdcb4, 4), self.slot(0x6cdd64, 4)), (0x55c443, 0x55f9d6))
        # The 50 percent draw in BabyStatePickUpSprite skips the emotion only. Both routes
        # give the interactor at +0x540c the baby as the argument to SetUsed.
        self.same([(0x55ca87, "call", "dword ptr [eax + 0x49c]"), (0x55cb89, "cmp", "edx, 0x32"),
                   (0x55cb96, "je", "0x55cd5f"), (0x55cd6e, "mov", "eax, dword ptr [edx + 0x540c]"),
                   (0x55cd7d, "push", "ecx"), (0x55cd8c, "call", "dword ptr [eax + 0x354]")])
        # BabyStateSwatSprite tests cue 6, contact and a draw below 90. GetRooted skips
        # SetVelocity but still reaches SetUsed.
        self.same([(0x55fa52, "push", "6"), (0x55fa57, "call", "0x4d4774"), (0x55fa63, "je", "0x55fc86"),
                   (0x55fb40, "je", "0x55fc86"), (0x55fb59, "cmp", "edx, 0x5a"), (0x55fb66, "je", "0x55fc86"),
                   (0x55fb86, "call", "dword ptr [edx + 0x334]"), (0x55fb93, "jne", "0x55fc56"),
                   (0x55fc50, "call", "dword ptr [edx + 0x374]"), (0x55fc62, "mov", "edx, dword ptr [ecx + 0x540c]"),
                   (0x55fc71, "push", "eax"), (0x55fc80, "call", "dword ptr [edx + 0x354]")])

    def test_goal_21_finds_the_nearest_loose_block_when_no_sprite_is_offered(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x62c, 0x9f4)], [0x44a0bb, 0x5955c3])
        self.same([(0x548217, "cmp", "dword ptr [ebp + 0xc], 0"), (0x54821d, "cmp", "dword ptr [ebp + 0xc], 3"),
                   (0x548327, "call", "dword ptr [edx + 0x8c8]"), (0x548345, "push", "0x15"),
                   (0x54835f, "call", "dword ptr [edx + 8]"), (0x548383, "call", "dword ptr [eax + 0x588]"),
                   (0x5483a1, "call", "dword ptr [edx + 0x62c]"), (0x44a0c2, "mov", "al, 1"),
                   (0x5483cb, "cmp", "eax, 0xf"), (0x5483ce, "jge", "0x5483d7"),
                   (0x54841b, "push", "0"), (0x54841d, "push", "0"), (0x548427, "call", "dword ptr [edx + 0x9f4]"),
                   (0x548506, "cmp", "eax, 6"), (0x5485be, "call", "0x5e4978"),
                   (0x548613, "call", "dword ptr [eax + 0x464]")])
        # FindBlockToy screens the room's toys for type 6 and skips a block holding other blocks.
        # The first result survives a tie in rounded draw-point distance.
        self.same([(0x595633, "mov", "dword ptr [ebp - 0xac], 6"),
                   (0x595647, "mov", "dword ptr [ebp - 0xa4], 2"),
                   (0x5956db, "call", "dword ptr [edx + 0x488]"), (0x5957ad, "call", "0x5ec20e"),
                   (0x595909, "call", "0x40b660"), (0x59592a, "je", "0x59597e"),
                   (0x5959b6, "call", "dword ptr [edx + 0x40]"), (0x595a16, "call", "dword ptr [edx + 0x40]"),
                   (0x595a88, "call", "0x6b50fe"), (0x595aa4, "call", "0x492cb0"), (0x595ab5, "jge", "0x595ac3")])

    def test_the_block_filter_rejects_the_bucket_and_blocks_with_sprite_hosts(self):
        # Adjective 2 is 7 for the bucket. Its InitToyHostStuff fills it with a block, type 6.
        self.same([(0x615a2a, "push", "7"), (0x615a2c, "push", "2"), (0x615b66, "add", "ecx, 0x3b50"),
                   (0x615b74, "call", "0x615f84"), (0x6164e2, "push", "6"), (0x6164e4, "push", "2"),
                   (0x616450, "mov", "dword ptr [ecx + 0x3e08], 0x60")])
        # A successful cast from Host to AlpoSprite excludes a block before the host-size test.
        self.assertEqual(self.read(0x77b750, 10), b".?AVHost@@")
        self.assertEqual(self.read(0x77b7b0, 16), b".?AVAlpoSprite@@")
        self.same([(0x548506, "cmp", "eax, 6"), (0x54852a, "mov", "ecx, dword ptr [eax + 0x43f0]"),
                   (0x548550, "push", "0x77b7a8"), (0x548555, "push", "0x77b748"), (0x548563, "call", "0x6b4fde"),
                   (0x548584, "jne", "0x5485f1"), (0x5485f1, "xor", "eax, eax")])

    def test_a_falling_tower_sends_event_17_with_the_checking_block_and_empty_sprite(self):
        self.assertIn("?CheckStability@Sprite_Block_X1@@QAEXH@Z", self.exports[0x61b352])
        self.assertIn("?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z", self.exports[0x5f4c66])
        self.assertIn("?g_EmptySprite@@3PAVSprite_Util@@A", self.exports[0x7c8c10])
        self.same([(0x61b370, "mov", "dword ptr [ebp - 0x668], ecx"), (0x61cf69, "call", "0x61b352"),
                   (0x61cf79, "je", "0x61cf94"), (0x61cf7b, "push", "0"),
                   (0x61cf7d, "mov", "eax, dword ptr [0x7c8c10]"),
                   (0x61cf83, "mov", "ecx, dword ptr [ebp - 0x668]"),
                   (0x61cf8a, "push", "0x11"), (0x61cf8c, "call", "0x5f4c66")])
        # Only context 0 can give priorities of 25. With the empty sprite second both goals
        # jump past the cursor's halving of the weight.
        self.same([(0x54886c, "cmp", "dword ptr [ebp + 0xc], 0"), (0x548870, "jne", "0x54889c"),
                   (0x548946, "cmp", "edx, dword ptr [0x7c8c10]"), (0x548b51, "jmp", "0x548e0e"),
                   (0x54a640, "cmp", "dword ptr [ebp + 0xc], 0"), (0x54a644, "jne", "0x54a670"),
                   (0x54a71a, "cmp", "edx, dword ptr [0x7c8c10]"), (0x54a969, "jmp", "0x54ac26")])

    def test_a_fall_during_plan_25_sets_a_flag_instead_of_searching_the_goals(self):
        # HandleEvents tests the active plan, event 17 and type 6. It then skips SearchAndAddGoal.
        self.same([(0x530fd8, "cmp", "dword ptr [eax + 0x44], 0x19"), (0x530fdc, "jne", "0x53100b"),
                   (0x530fde, "cmp", "dword ptr [ebp - 0x2c], 0x11"), (0x530fe4, "push", "2"),
                   (0x530ff4, "cmp", "eax, 6"), (0x530fff, "mov", "byte ptr [eax + 0x7611], 1"),
                   (0x531006, "jmp", "0x53039e"), (0x531062, "call", "dword ptr [eax + 0x3c]")])
        # Entry, the reach for another block and the start of play clear the flag. Steps 1 and 9 test it.
        self.assertEqual([self.slot(0x571577, self.read(0x57159b + step, 1)[0] * 4) for step in (0, 1, 8, 9)],
                         [0x570806, 0x570954, 0x570f9e, 0x571029])
        self.same([(0x570508, "mov", "byte ptr [eax + 0x7611], 0"), (0x570933, "mov", "byte ptr [eax + 0x7611], 0"),
                   (0x570fe9, "mov", "byte ptr [ecx + 0x7611], 0"), (0x570c35, "mov", "dl, byte ptr [ecx + 0x7611]"),
                   (0x570c3d, "je", "0x570dbe"), (0x57102e, "mov", "dl, byte ptr [ecx + 0x7611]"),
                   (0x571036, "je", "0x5712af")])
        # Both request a sound, remove the old emotion, add emotion 2 and fail the plan.
        self.same([(0x570c43, "push", "1"), (0x570c45, "push", "1"), (0x570c47, "push", "1"),
                   (0x570c49, "push", "0x15"), (0x570c4b, "push", "6"), (0x570c4d, "call", "0x4f8fdc"),
                   (0x570c5e, "call", "dword ptr [edx + 0x5b8]"), (0x570c7f, "call", "dword ptr [eax + 0x18]"),
                   (0x570c86, "push", "5"), (0x570c88, "push", "3"), (0x570c8a, "call", "0x4f9165"),
                   (0x570c92, "imul", "eax, eax, 0xe"), (0x570c96, "push", "0x4b"), (0x570c98, "push", "1"),
                   (0x570c9a, "call", "0x4f9165"), (0x570ca3, "push", "0x4b"), (0x570cf2, "push", "2"),
                   (0x570d3a, "call", "dword ptr [eax + 0x10]"), (0x570db6, "call", "dword ptr [eax + 0x58]"),
                   (0x571046, "call", "0x4f8fdc"), (0x571057, "call", "dword ptr [edx + 0x5b8]"),
                   (0x571078, "call", "dword ptr [eax + 0x18]"), (0x571083, "call", "0x4f9165"),
                   (0x571093, "call", "0x4f9165"), (0x5710eb, "push", "2"),
                   (0x571133, "call", "dword ptr [eax + 0x10]"), (0x5712a7, "call", "dword ptr [edx + 0x58]")])

    def test_play_goals_compare_three_saved_traits_and_keep_a_separate_toy_weight(self):
        # Both filters average traits 1 and 0, each matched against (100, 75). Trait 2 uses (0, 50)
        # and contributes a third. A separate third comes from the sprite, even when a cry replaces the traits.
        self.same([(0x54a560, "call", "0x5b647e"), (0x54ac33, "mov", "dword ptr [ebp - 0x18], 0xc8"),
                   (0x54ac48, "push", "1"), (0x54ac4a, "push", "0x4b"), (0x54ac4c, "push", "0x64"),
                   (0x54ac89, "call", "0x5b6404"), (0x54acb1, "push", "0"), (0x54acb3, "push", "0x4b"),
                   (0x54acb5, "push", "0x64"), (0x54acf2, "call", "0x5b6404"), (0x54ad1a, "push", "2"),
                   (0x54ad1c, "push", "0x32"), (0x54ad1e, "push", "0"), (0x54ad5b, "call", "0x5b6404"),
                   (0x54ada2, "idiv", "dword ptr [ebp - 0x44]"), (0x54adc0, "imul", "ecx, ecx, 3"),
                   (0x54adc7, "idiv", "ecx"), (0x54addc, "mov", "esi, 3"), (0x54ade1, "idiv", "esi"),
                   (0x54ae06, "fmul", "qword ptr [ebp - 0x20]"), (0x54ae09, "call", "0x6b4fe4")])
        self.same([(0x5487bb, "call", "0x5b647e"), (0x548e71, "call", "0x5b6404"), (0x548eda, "call", "0x5b6404"),
                   (0x548f43, "call", "0x5b6404"), (0x548f8a, "idiv", "dword ptr [ebp - 0x40]"),
                   (0x548fa8, "imul", "ecx, ecx, 3"), (0x548faf, "idiv", "ecx"),
                   (0x548fc9, "idiv", "esi"), (0x548ff1, "call", "0x6b4fe4")])

    def test_only_the_blue_brush_sets_vain_or_groom_above_zero(self):
        # AlpoSprite starts its 39 adjectives at -1. The brush draws both from 90 through 100.
        self.same([(0x63f1b2, "cmp", "dword ptr [ebp - 0x10], 0x27"),
                   (0x63f1c1, "mov", "dword ptr [eax + edx*4 + 0x4348], 0xffffffff")])
        for index, name in [(30, b"Vain"), (32, b"Groom")]:
            address = self.slot(0x77b0c8, 4 * index)
            self.assertEqual(self.read(address, len(name) + 1), name + b"\0")
        brush = PeFile(Path(GAME_DIR) / "Resource/Toyz/Blue Brush.toy")
        for start, index in [(0x1000122c, 30), (0x10001249, 32)]:
            self.same([(start + 2, "sar", "eax, 2"), (start + 6, "mov", "ecx, 0xb"),
                       (start + 11, "idiv", "ecx"), (start + 15, "add", "edx, 0x5a"),
                       (start + 18, "push", "edx"), (start + 19, "push", hex(index)),
                       (start + 21, "call", "dword ptr [ebx + 0x23c]")], brush, MODULE_BASE)

        # The final push before SetAdjValue is its index. Some modules reuse the divisor
        # in ecx as index 11 after drawing a value with (rand() >> 2) % 11.
        import capstone
        import pefile
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        decoder.skipdata = True
        found = set()
        # Keep the fixed assignments from this pass for the attributes on a fresh copy.
        from tools.babyz.nursery_browser import FRESH_TOY_ADJECTIVES
        fixed = {name: {} for name in FRESH_TOY_ADJECTIVES}
        for path in (Path(GAME_DIR) / "Resource/Toyz").glob("*.toy"):
            with pefile.PE(str(path), fast_load=True) as module:
                for section in module.sections:
                    if not section.Characteristics & 0x20000000:
                        continue
                    code = list(decoder.disasm_lite(section.get_data(), section.VirtualAddress))
                    for i, (address, _, op, args) in enumerate(code):
                        if op != "call" or not args.endswith("+ 0x23c]"):
                            continue
                        prior = code[max(0, i - 8):i]
                        pushes = [args for _, _, op, args in prior if op == "push"]
                        index = pushes[-1]
                        if index == "ecx":
                            self.assertTrue(any(op == "mov" and args == "ecx, 0xb" for _, _, op, args in prior))
                        elif int(index, 0) in (30, 32):
                            found.add((path.name, address))
                        elif path.stem in fixed and int(index, 0) in FRESH_TOY_ADJECTIVES[path.stem]:
                            if len(pushes) >= 2 and (pushes[-2].isdigit() or pushes[-2].startswith("0x")):
                                fixed[path.stem][int(index, 0)] = int(pushes[-2], 0)
        self.assertEqual(found, {("Blue Brush.toy", 0x1241), ("Blue Brush.toy", 0x125e)})
        self.assertEqual(fixed, FRESH_TOY_ADJECTIVES)

    def test_toy_attitude_combines_adjective_similarity_and_the_class_association(self):
        # Blocks, music, ordinary play, sleep and talking compare the sprite to (100, 100).
        for start, match in [(0x548770, 0x5487bb), (0x54991b, 0x549969),
                             (0x54a512, 0x54a560), (0x54d1f0, 0x54d23e), (0x54e88e, 0x54e8dc)]:
            self.same([(start, "push", "0x64"), (start + 2, "push", "0x64"), (match, "call", "0x5b647e")])
        self.same([(0x5b649c, "push", "0"), (0x5b64a5, "call", "0x5b4f3e"),
                   (0x5b64ae, "call", "0x5e1fd1"), (0x5b64c1, "call", "0x5e21aa"),
                   (0x5b5025, "call", "0x5b9216"), (0x5b504a, "call", "0x5b4d34"),
                   (0x5b5051, "call", "0x5b8f60"), (0x5b5099, "call", "0x5b79bd"),
                   (0x5b50a9, "call", "0x5b596d"), (0x5b5974, "add", "eax, dword ptr [ebp + 0xc]"),
                   (0x5b5980, "mov", "dword ptr [ebp - 4], 0x64"), (0x5b598d, "mov", "dword ptr [ebp - 4], 0")])
        # The common values in a new instrument come from AlpoSprite and InitToy. SpriteDescriptor
        # treats the first eight as state masks, the remaining 31 as point values.
        self.same([(0x63f94d, "mov", "eax, 0x15"), (0x63f95b, "mov", "dword ptr [ecx + eax + 0x4348], 0x32"),
                   (0x63f966, "mov", "edx, 0x16"), (0x63f974, "mov", "dword ptr [eax + edx + 0x4348], 0"),
                   (0x63f97f, "mov", "ecx, 0x26"), (0x63f98d, "mov", "dword ptr [edx + ecx + 0x4348], 0"),
                   (0x6790fc, "push", "6"), (0x63ff1a, "push", "0"), (0x63ff24, "call", "dword ptr [eax + 0x23c]"),
                   (0x5b926c, "cmp", "dword ptr [ebp - 0x10], 0x27"), (0x5b9276, "cmp", "dword ptr [ebp - 0x10], 8"),
                   (0x5b92bb, "cmp", "eax, -1"), (0x5b92e7, "call", "dword ptr [edx + 0x238]"),
                   (0x5b92f1, "call", "0x5e1983"), (0x5e19ac, "shl", "edx, cl"), (0x5b934e, "cmp", "eax, -1"),
                   (0x5b9368, "push", "0"), (0x5b9386, "call", "0x5e1fd1")])
        # A live numeric trait uses its drift. Similarity skips zero weights and unknowns, scales
        # each remaining weight by overlap and takes the complement for mode 2 before the mean.
        self.same([(0x5e21b7, "call", "0x5e20c6"), (0x5e20e3, "jne", "0x5e21a6"),
                   (0x4121d0, "add", "eax, dword ptr [edx + 0x14]"),
                   (0x5b8fb8, "cmp", "dword ptr [ebp - 0x20], 0"), (0x5b8fd0, "call", "0x5e1947"),
                   (0x5b8fec, "call", "0x5e1947"), (0x5b9017, "call", "0x5e21aa"),
                   (0x5b9031, "call", "0x5e1e56"), (0x5e1e7a, "imul", "eax, dword ptr [ebp - 8]"),
                   (0x5e1e7f, "mov", "ecx, 0x64"), (0x5e1e84, "idiv", "ecx"), (0x5e1e9b, "cmp", "ecx, 2"),
                   (0x5e1eac, "sub", "ecx, dword ptr [ebp - 4]"), (0x5b9045, "imul", "edx, dword ptr [ebp - 0x14]"),
                   (0x5b9075, "idiv", "dword ptr [ebp - 0x10]"), (0x5b9080, "mov", "eax, dword ptr [0x6d077c]")])
        self.assertEqual(struct.unpack("<i", self.read(0x6d077c, 4)), (50,))
        # AssociationMatrix uses the toy class ID from LoadInfo, not the host's per-copy session.
        self.same([(0x63ff6e, "mov", "dx, word ptr [ecx]"), (0x63ff71, "mov", "word ptr [eax + 0x3e0c], dx"),
                   (0x45deda, "call", "0x640177"), (0x640181, "mov", "ax, word ptr [eax + 0x3e0c]"),
                   (0x5b7a9d, "call", "dword ptr [edx + 0x234]"), (0x5b7abe, "call", "0x5b7902"),
                   (0x5b7b28, "add", "eax, dword ptr [ecx + edx*4]"), (0x5b7b64, "idiv", "dword ptr [ebp - 0x30]")])

    def test_goal_attitude_overlap_uses_the_base_value_and_range_or_a_state_mask(self):
        # MatchAttitude(index) uses a temporary copy with zero drift. Both kinds of Allele use -1
        # for DontCare. Numeric distances use abs and integer division before subtraction from 100.
        self.same([(0x5b6426, "shl", "esi, 5"), (0x5b642c, "call", "0x5b4df3"),
                   (0x5b6440, "call", "0x5e2065"), (0x5e2073, "call", "0x5e18be"),
                   (0x5e191b, "mov", "ecx, dword ptr [eax + 4]"), (0x5e191e, "mov", "edx, dword ptr [eax + 8]"),
                   (0x5e207b, "mov", "dword ptr [ecx + 0x14], 0"), (0x5b6453, "call", "0x5e21aa"),
                   (0x5e21bf, "call", "0x5e1947"), (0x5e1961, "cmp", "dword ptr [edx + 4], -1"),
                   (0x5e1972, "cmp", "dword ptr [ecx + 4], -1"), (0x5e21de, "mov", "eax, 0x32"),
                   (0x5e21eb, "mov", "cl, byte ptr [eax + 0x12]"), (0x5e2213, "and", "ecx, dword ptr [ebp - 0x10]"),
                   (0x5e221c, "and", "eax, 0x64"), (0x5e224e, "sub", "esi, eax"), (0x5e2251, "call", "0x6b4ffc"),
                   (0x5e2259, "imul", "eax, eax, 0x64"), (0x5e2262, "lea", "ecx, [edx + ecx + 1]"),
                   (0x5e2267, "idiv", "ecx"), (0x5e2269, "mov", "edx, 0x64"), (0x5e226e, "sub", "edx, eax"),
                   (0x5e2279, "mov", "dword ptr [ebp - 4], 0")])

    def test_a_glance_halves_the_block_weight_and_event_21_raises_its_priority(self):
        # Priority 25 for event 19, 75 + 23 with event 21 and the cursor. A matching want gets 98 too.
        self.same([(0x548884, "cmp", "dword ptr [ebp + 0x10], 0x15"),
                   (0x548890, "mov", "dword ptr [ebp - 0x1c4], 0x19"),
                   (0x5488a4, "cmp", "edx, dword ptr [0x7c71a0]"), (0x5488b6, "and", "eax, 0x17"),
                   (0x5488b9, "add", "eax, 0x4b"), (0x548902, "call", "dword ptr [edx + 0x60c]"),
                   (0x548914, "mov", "dword ptr [eax], 0x62"), (0x548dfc, "fmul", "qword ptr [0x6cae98]")])
        self.assertEqual(struct.unpack("<d", self.read(0x6cae98, 8)), (0.5,))
        # A cry match replaces the three attitude terms with 200. The toy's own term remains.
        self.same([(0x548e1b, "mov", "dword ptr [ebp - 0x18], 0xc8"), (0x548e25, "mov", "dword ptr [edx], 0x62"),
                   (0x548e30, "push", "1"), (0x548e32, "push", "0x4b"), (0x548e34, "push", "0x64"),
                   (0x548e99, "push", "0"), (0x548f02, "push", "2"), (0x548f04, "push", "0x32"),
                   (0x548f06, "push", "0"), (0x548fc4, "mov", "esi, 3"), (0x548fee, "fmul", "qword ptr [ebp - 0x20]")])

    def test_an_unheld_block_takes_plan_23_before_the_building_phase(self):
        self.same([(0x549132, "mov", "dword ptr [eax + 0x3c], 1"), (0x54913e, "mov", "dword ptr [ecx + 0x3c], 2"),
                   (0x549174, "mov", "byte ptr [edx + 0x15d], 1"), (0x54917e, "mov", "dword ptr [eax + 0x44], 0x17"),
                   (0x549188, "mov", "dword ptr [ecx + 0x68], 0"), (0x549197, "mov", "byte ptr [edx + 0x15c], 1"),
                   (0x5491a1, "mov", "byte ptr [eax + 0x15f], 1"), (0x5491c3, "cmp", "dword ptr [eax + 0x3c], 2"),
                   (0x5491e0, "mov", "dword ptr [eax + 0x34], 0"), (0x5491fb, "call", "dword ptr [edx + 0x14]")])
        self.same([(0x56f9d3, "call", "dword ptr [eax + 0x7ec]"), (0x56fa64, "call", "dword ptr [edx + 0x800]"),
                   (0x56fb4f, "call", "dword ptr [edx + 0x460]"), (0x56fb72, "call", "dword ptr [edx + 0x58]")])

    def test_taking_a_block_starts_goal_21_and_turns_for_plan_25(self):
        # Goal 26 tests toy type 6, then adds goal 21 at priority 98. That goal raises its priority
        # to 99 and enters plan 25 directly when the block is the held sprite.
        self.same([(0x54c1c4, "call", "dword ptr [eax + 0x238]"), (0x54c1cc, "cmp", "eax, 6"),
                   (0x54c235, "push", "0x62"), (0x54c237, "push", "0x15"),
                   (0x549059, "mov", "dword ptr [eax + 0x38], 0x63"),
                   (0x549115, "mov", "edx, dword ptr [ecx + 0x39fc]"),
                   (0x5491b5, "mov", "dword ptr [edx + 0x44], 0x19")])
        # The held block takes step 4. Locomotion mode 11 uses either 55..60 or -60..-55.
        self.same([(0x570753, "push", "4"), (0x57076d, "call", "dword ptr [edx + 0x68]"),
                   (0x570f22, "mov", "dword ptr [eax + 0x462c], 0xb"),
                   (0x570f45, "mov", "dword ptr [ecx + 0x460c], 0x37"),
                   (0x570f52, "mov", "dword ptr [edx + 0x4610], 0x3c"),
                   (0x570f61, "mov", "dword ptr [eax + 0x460c], 0xffffffc4"),
                   (0x570f6e, "mov", "dword ptr [ecx + 0x4610], 0xffffffc9"),
                   (0x570f93, "call", "dword ptr [eax + 0x7ec]"), (0x57101e, "call", "dword ptr [eax + 0x808]")])

    def test_plan_25_asks_for_concept_96_and_waits_for_it_in_state_22(self):
        # After PlayBlocks2 the baby can return to step 0 and wait for another block. After 20 seconds
        # a draw below 2 tests the timeout. A block held nearby buys more time until 30 seconds.
        self.same([(0x5712d9, "cmp", "dword ptr [eax + 0x3c], 0x2d"), (0x5712f2, "cmp", "edx, 0x14"),
                   (0x571447, "push", "0"), (0x571461, "call", "dword ptr [edx + 0x68]"),
                   (0x57090e, "push", "0x32"), (0x570910, "push", "0x60"),
                   (0x57091a, "call", "dword ptr [edx + 0x608]"), (0x57092a, "call", "dword ptr [edx + 0x818]"),
                   (0x570a7c, "cmp", "eax, 0x14"), (0x570a98, "cmp", "edx, 2"),
                   (0x570ac3, "cmp", "eax, 0x1e"), (0x570b1f, "cmp", "eax, 6"),
                   (0x570b45, "cmp", "eax, 0x190"), (0x570b4a, "jl", "0x570b68")])
        self.same([(0x55df08, "cmp", "dword ptr [ecx + 0x74cc], 0x60"),
                   (0x55e012, "mov", "dword ptr [edx + 0x5420], 0x10c"),
                   (0x55e01f, "mov", "dword ptr [eax + 0x7624], 0x16"),
                   (0x55e02c, "mov", "dword ptr [ecx + 0x7628], 0x119"),
                   (0x55e039, "mov", "dword ptr [edx + 0x762c], 9"),
                   (0x55e770, "call", "dword ptr [edx + 0x240]"),
                   (0x55e779, "cmp", "eax, dword ptr [ecx + 0x74cc]"),
                   (0x55e7c9, "cmp", "dword ptr [edx + 0x761c], 5")])

    def test_the_baby_chooses_a_block_action_and_limits_the_height_by_skill_3(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in range(0x6e4, 0x6fc, 4)],
                         [0x5bfdb6, 0x5bfa4c, 0x5bfbd4, 0x5c0a54, 0x5c0ab6, 0x5c0d71])
        self.same([(0x5bdcfa, "push", "8"), (0x5bdd25, "mov", "dword ptr [eax + 0x75dc], ecx"),
                   (0x5bdf5b, "call", "dword ptr [edx + 0x6e4]"), (0x5bdf97, "push", "6"),
                   (0x5bdfd6, "push", "0x23"), (0x55f5ef, "push", "0x26"),
                   (0x5c0191, "push", "0x5a"), (0x5c01b0, "and", "eax, 0xa7"),
                   (0x5c01b5, "add", "eax, 0x188"), (0x5c0537, "call", "dword ptr [edx + 0x6f0]"),
                   (0x5c0634, "call", "dword ptr [eax + 0x6f8]"), (0x5c063a, "sub", "eax, 1"),
                   (0x5c067e, "push", "0x5a"), (0x5c069d, "push", "0x4b"),
                   (0x5c06e3, "push", "0x14"), (0x5c0723, "call", "dword ptr [edx + 0x630]"),
                   (0x5c0739, "mov", "dword ptr [eax], 0x228"), (0x5c0881, "push", "0x19"),
                   (0x5c08ab, "mov", "dword ptr [ebp - 0xc], 0x26c")])
        self.same([(0x5c0d7a, "push", "3"), (0x5c0d84, "call", "dword ptr [edx + 0x624]"),
                   (0x5c0d8d, "cmp", "dword ptr [ebp - 4], 1"), (0x5c0d93, "mov", "eax, 2"),
                   (0x5c0d9a, "cmp", "dword ptr [ebp - 4], 4"), (0x5c0da0, "mov", "eax, 3"),
                   (0x5c0da7, "mov", "eax, 6")])

    def test_the_block_pickup_and_release_choose_the_row_then_check_the_cue(self):
        # Row 0 is the default. Each jump table gives the five other mov instructions.
        for table, first, actions in [(0x5be6a5, 0x5be247, [552, 553, 554, 556, 557, 558]),
                                      (0x5beea5, 0x5be804, [559, 560, 561, 563, 564, 565])]:
            rows = [first, *struct.unpack("<5I", self.read(table, 20))]
            values = [next(self.decoder.disasm(self.read(addr, 7), addr)).op_str.split(", ")[1] for addr in rows]
            self.assertEqual([int(value, 16) for value in values], actions)
        self.same([(0x5be358, "push", "2"), (0x5be463, "push", "0x1e"),
                   (0x5be482, "call", "dword ptr [eax + 0x490]"), (0x5be4ad, "push", "0x17"),
                   (0x5be4ca, "call", "dword ptr [edx + 0x49c]"), (0x5be87b, "push", "3"),
                   (0x5be8b2, "call", "dword ptr [edx + 0x4a8]"), (0x5be8e8, "push", "-5"),
                   (0x5be8ea, "push", "-8"), (0x5be8fe, "push", "8"), (0x5be900, "push", "5"),
                   (0x5be921, "sub", "ecx, 5"), (0x5be93b, "call", "dword ptr [eax + 0x44]"),
                   (0x5beb62, "call", "0x617bb9"), (0x5beb77, "call", "0x6182d8")])

    def test_offering_a_toy_and_taking_it_check_comfort_separately(self):
        # The offer checks for the cry's concept before drawing for Comforting. The 75 percent
        # refusal draw precedes the branch that tests both results.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x5e8, 0x9d0, 0x5ec)],
                         [0x52fa05, 0x52fc6e, 0x52fa4d])
        self.same([(0x556954, "cmp", "dword ptr [edx + 0x5490], -1"), (0x5569a2, "call", "dword ptr [edx + 0x5e8]"),
                   (0x5569af, "jne", "0x5569f3"), (0x5569d8, "call", "dword ptr [edx + 0x9d0]"),
                   (0x5569e5, "jne", "0x5569f3"), (0x556a29, "push", "0x4b"),
                   (0x556a39, "call", "dword ptr [edx + 0x394]"), (0x556b31, "jne", "0x556b4c")])
        # Taking the toy or picking it up checks comfort first. A match calls GotWhatIAmCryingAbout.
        self.same([(0x55e974, "cmp", "dword ptr [ecx + 0x5490], -1"), (0x55e989, "call", "dword ptr [edx + 0x9d0]"),
                   (0x55e9af, "call", "dword ptr [edx + 0x5e8]"), (0x55e9c6, "call", "dword ptr [edx + 0x5ec]"),
                   (0x55ea16, "push", "0xf"), (0x55ea18, "push", "5"), (0x55ea1a, "call", "0x4f9165"),
                   (0x55ca90, "cmp", "dword ptr [ecx + 0x5490], -1"), (0x55cabb, "call", "dword ptr [eax + 0x9d0]"),
                   (0x55cb02, "call", "dword ptr [edx + 0x5e8]"), (0x55cb19, "call", "dword ptr [edx + 0x5ec]"),
                   (0x52fa63, "mov", "dword ptr [ecx + 0x5494], 4")])
        for name, offset in (("Rubber Ducky", 0x1248), ("Dogz Plush", 0x1353), ("Catz Plush", 0x1353)):
            toy = PeFile(Path(GAME_DIR) / "Resource/Toyz" / (name + ".toy"))
            self.same([(MODULE_BASE + offset, "push", "0x32"), (MODULE_BASE + offset + 2, "push", "0x1d")],
                      toy, MODULE_BASE)

    def test_the_babys_initial_doll_grip_is_the_draw_center(self):
        import pefile
        # Both the grab and pickup pass -1 as the toy ball. The doll leaves the initial value
        # untouched through the base GetFreeBallToAttachTo. All six have Comforting 100.
        for name in ("Teddy Bear", "Big Teddy Bear", "Panda Bear", "Clown Doll", "Pink Rag Doll", "Brown Rag Doll"):
            with self.subTest(toy=name):
                module = pefile.PE(str(Path(GAME_DIR) / "Resource/Toyz" / (name + ".toy")))
                table, comfort = (0x264c, 0x122e) if name == "Big Teddy Bear" else (0x2644, 0x1273)
                self.assertEqual(module.get_data(comfort, 4), bytes.fromhex("6a646a1d"))
                imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                for offset in (0x38c, 0x48, 0x4c):
                    thunk = module.get_dword_at_rva(table + offset) - MODULE_BASE
                    self.assertEqual(module.get_data(thunk, 2), bytes.fromhex("ff25"))
                    self.assertIn(imports[module.get_dword_at_rva(thunk + 2)], self.exports[self.slot(0x6ea790, offset)])
        self.assertEqual([self.slot(0x6ea790, offset) for offset in (0x38c, 0x48, 0x4c)],
                         [0x45f260, 0x642140, 0x642436])
        self.same([(0x55e908, "push", "-1"), (0x55e92b, "call", "dword ptr [edx + 0x49c]"),
                   (0x55ca61, "push", "-1"), (0x55ca87, "call", "dword ptr [eax + 0x49c]"),
                   (0x583b90, "mov", "dword ptr [edx + 0x455c], 0xffffffff"), (0x5d7f31, "add", "ecx, 0x455c"),
                   (0x5d7f4e, "call", "dword ptr [eax + 0x38c]"), (0x45f26a, "ret", "0x10"),
                   (0x5d7f57, "mov", "edx, dword ptr [ecx + 0x455c]"), (0x5d80d8, "call", "dword ptr [eax + 0x170]"),
                   (0x4d6036, "mov", "dword ptr [edx + 0x3a00], eax"), (0x64241b, "call", "0x4d5df6"),
                   (0x4d5e10, "cmp", "dword ptr [eax + 0x3a00], -1"), (0x4d5e17, "jle", "0x4d5e64"),
                   (0x4d5e67, "add", "eax, 0x140"), (0x4d5e7e, "sar", "eax, 1"), (0x4d5e91, "sar", "eax, 1")])

    def test_the_rattle_aligns_ball_zero_with_the_babys_hand_after_the_initial_attach(self):
        import pefile
        module = pefile.PE(str(Path(GAME_DIR) / "Resource/Toyz/Rattle.toy"))
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        for offset, target in ((0x38c, 0x6a8449), (0x3f4, 0x67b41f)):
            thunk = module.get_dword_at_rva(0x3600 + offset) - MODULE_BASE
            self.assertEqual(module.get_data(thunk, 2), bytes.fromhex("ff25"))
            self.assertIn(imports[module.get_dword_at_rva(thunk + 2)], self.exports[target])
        # GetFreeBallToAttachTo initially supplies ball 2. AttachSprite selects mode 2 for either hand.
        self.assertEqual(self.slot(BABY_VTABLE, 0x18), 0x67e920)
        self.same([(0x6a8118, "mov", "dword ptr [ecx + 0x4528], 2"), (0x6a8125, "mov", "dword ptr [edx + 0x452c], 0"),
                   (0x6a8450, "cmp", "dword ptr [ebp + 8], 1"), (0x6a8454, "jne", "0x6a8496"),
                   (0x6a849c, "mov", "eax, dword ptr [edx + 0x4528]"), (0x5d7f4e, "call", "dword ptr [eax + 0x38c]"),
                   (0x5d7f81, "call", "dword ptr [edx + 0x18]"), (0x67e927, "mov", "al, 1"),
                   (0x5d7f8d, "push", "0x14"), (0x5d7fa2, "push", "0x17"), (0x5d7fda, "and", "ecx, 2"),
                   (0x5d7fec, "mov", "dword ptr [eax + 0x4568], ecx")])
        # After UpdateShiftSprite the baby calls AlignToChrz. The Rattle keeps ToySprite3D's set flag.
        # It aligns ball 0 with the baby's attached ball and moves the toy's rectangle by the difference.
        self.same([(0x588256, "call", "dword ptr [eax + 0x17c]"), (0x588394, "call", "dword ptr [edx + 0x3f4]"),
                   (0x67b434, "cmp", "dword ptr [eax + 0x4568], 2"), (0x67a54c, "mov", "byte ptr [ecx + 0x456c], 1"),
                   (0x67b449, "mov", "dl, byte ptr [ecx + 0x456c]"), (0x67b451, "je", "0x67b5c4"),
                   (0x67b5b6, "mov", "ecx, dword ptr [eax + 0x452c]"), (0x67b5bf, "jmp", "0x67b657"),
                   (0x67b6b0, "call", "0x4857c4"), (0x67b6b8, "mov", "ecx, dword ptr [eax + 0x3a00]"),
                   (0x67b6fa, "call", "0x4857c4"), (0x67b759, "call", "dword ptr [edx + 0x3c]")])

        # MapFromUBall(7) gives 91 even when the attachment uses ball 119. Add the baby's turn only
        # to the first signed frame angle. The other two set YZ and XY. ScriptSprite::UpdateFudgers
        # maps fudger 2 to BallState +0x44 (YZ), and fudger 1 to +0x48 (XY).
        self.assertEqual(self.slot(BABY_VTABLE, 0x154), 0x58b9c8)
        self.assertEqual(self.slot(0x794694, 7 * 4), 91)
        self.same([(0x58b9d4, "mov", "ecx, dword ptr [eax*4 + 0x794694]"),
                   (0x67b4ea, "mov", "ecx, dword ptr [eax + 0x38bc]"), (0x67b502, "push", "7"),
                   (0x67b50c, "call", "dword ptr [edx + 0x154]"), (0x67b529, "call", "0x4858b3"),
                   (0x67b541, "movsx", "eax, byte ptr [ebp - 0x2a]"),
                   (0x67b545, "add", "eax, dword ptr [ebp - 0x3c]"), (0x67b549, "call", "0x4f8c16"),
                   (0x67b567, "call", "0x4ae3f7"), (0x67b56c, "movsx", "eax, byte ptr [ebp - 0x29]"),
                   (0x67b571, "mov", "ecx, 2"), (0x67b589, "call", "0x4ae3f7"),
                   (0x67b58e, "movsx", "eax, byte ptr [ebp - 0x28]"), (0x67b593, "mov", "ecx, 1"),
                   (0x67b5ab, "call", "0x4ae3f7"),
                   (0x4e5c00, "mov", "eax, 1"), (0x4e5c68, "mov", "dword ptr [eax + 0x48], ecx"),
                   (0x4e5c7a, "mov", "ecx, 2"), (0x4e5ce1, "mov", "dword ptr [ecx + 0x44], edx")])

    def test_dolls_aim_at_the_baby_and_use_a_separate_grip_after_attachment(self):
        import pefile
        for name in ("Panda Bear", "Pink Rag Doll", "Brown Rag Doll", "Teddy Bear", "Clown Doll"):
            with self.subTest(name=name):
                module = pefile.PE(str(Path(GAME_DIR) / "Resource/Toyz" / (name + ".toy")))
                imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                thunk = module.get_dword_at_rva(0x2644 + 0x3f4) - MODULE_BASE
                self.assertEqual(module.get_data(thunk, 2), bytes.fromhex("ff25"))
                self.assertIn(imports[module.get_dword_at_rva(thunk + 2)], self.exports[0x67b41f])
        # InitDoll sets adjective 5 to 100. RunUpdate aligns this toy after UpdateShiftSprite.
        self.same([(0x69c7b0, "push", "0x64"), (0x69c7b2, "push", "5"),
                   (0x69c7c2, "call", "dword ptr [edx + 0x23c]"), (0x5882aa, "cmp", "eax, 0x64"),
                   (0x5882ad, "jne", "0x58839a"), (0x588394, "call", "dword ptr [edx + 0x3f4]")])
        # Unlike the Rattle, the doll clears the flag and aims its three rotations at the baby's.
        self.same([(0x69c660, "mov", "byte ptr [ecx + 0x456c], 0"),
                   (0x69c677, "mov", "dword ptr [eax + 0x4528], 0x12"),
                   (0x69c684, "mov", "dword ptr [ecx + 0x452c], 6"),
                   (0x67b449, "mov", "dl, byte ptr [ecx + 0x456c]"), (0x67b451, "je", "0x67b5c4"),
                   (0x67b5c7, "mov", "eax, dword ptr [edx + 0x38bc]"),
                   (0x67b5d3, "mov", "edx, dword ptr [ecx + 0x38c0]"),
                   (0x67b5df, "mov", "ecx, dword ptr [eax + 0x38c4]"),
                   (0x67b601, "call", "0x4ae505"), (0x67b622, "call", "0x4ae505"),
                   (0x67b643, "call", "0x4ae505"), (0x67b64e, "mov", "eax, dword ptr [edx + 0x4528]"),
                   (0x67b6b0, "call", "0x4857c4"), (0x67b6fa, "call", "0x4857c4")])

    def test_the_comfort_test_for_a_crying_baby(self):
        # FilterCryingForIt asks a crying baby's IsThisSpriteComforting, which draws percentChance of the sprite's
        # Comforting, adjective 29, and for a baby whose fullness, GetBabyBiorhythm2(1), lies below 30
        # percentChance(10).
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x588, 0x9d0, 0x9cc, 0x5e8)],
                         [0x551748, 0x52fc6e, 0x590866, 0x52fa05])
        # A failed comfort check compares the supplied sprite's word with any nonempty cry concept.
        self.same([(0x551754, "cmp", "dword ptr [eax + 0x5490], -1"), (0x5518c5, "call", "dword ptr [edx + 0x9d0]"),
                   (0x5518d2, "jne", "0x55190d"), (0x5518eb, "call", "dword ptr [edx + 0x240]"),
                   (0x5518fa, "call", "dword ptr [edx + 0x5e8]"), (0x551907, "jne", "0x55190d"),
                   (0x551909, "mov", "al, 1"), (0x55190d, "xor", "al, al"),
                   (0x52fa11, "cmp", "dword ptr [eax + 0x5490], -1"), (0x52fa18, "je", "0x52fa3d"),
                   (0x52fa1d, "cmp", "dword ptr [ecx + 0x54b0], -1"), (0x52fa24, "je", "0x52fa3d"),
                   (0x52fa2f, "cmp", "eax, dword ptr [ebp + 8]"), (0x52fa32, "jne", "0x52fa3d"),
                   (0x52fa34, "mov", "dword ptr [ebp - 8], 1"), (0x52fa3d, "mov", "dword ptr [ebp - 8], 0")])
        # Goals 21, 22, 23 and 34 ask it as well.
        self.same([(0x548383, "call", "dword ptr [eax + 0x588]"), (0x549364, "call", "dword ptr [eax + 0x588]"),
                   (0x549fb6, "call", "dword ptr [eax + 0x588]"), (0x54d90c, "call", "dword ptr [edx + 0x588]")])
        self.same([(0x52fc90, "call", "dword ptr [edx + 0x9cc]"), (0x52fc99, "push", "0x1d"),
                   (0x52fcdd, "call", "dword ptr [edx + 0x394]"), (0x52fce6, "push", "1"),
                   (0x52fcf4, "call", "dword ptr [edx + 0x84c]"), (0x52fcfd, "push", "0xc"),
                   (0x52fd11, "cmp", "dword ptr [ebp - 8], 0xa"), (0x52fd17, "cmp", "dword ptr [ebp - 8], 0x1e"),
                   (0x52fd1d, "push", "0xa"), (0x52fd27, "call", "dword ptr [edx + 0x394]")])
        # The checks for a favorite, the first draw and the hunger result all come after the second chance.
        self.same([(0x52fd57, "jne", "0x52fd7b"), (0x52fd64, "jne", "0x52fd7b"), (0x52fd70, "jne", "0x52fd7b"),
                   (0x52fd7b, "mov", "dword ptr [ebp - 0x2c], 1")])

    def test_an_empty_play_search_finds_the_toy_the_baby_cries_for(self):
        # FilterCryingForIt fills a null or empty sprite from GenericFindDesktopConceptMatch.
        self.assertEqual(self.slot(BABY_VTABLE, 0x9e8), 0x594b40)
        self.same([(0x55177d, "jne", "0x55179d"), (0x551787, "cmp", "edx, dword ptr [0x7c8c10]"),
                   (0x551797, "je", "0x551874"), (0x5517a0, "cmp", "dword ptr [ecx + 0x54b0], -1"),
                   (0x5517a7, "je", "0x551874"), (0x5517bf, "call", "dword ptr [edx + 0x9e8]"),
                   (0x55183d, "mov", "dword ptr [edx + 0xc], eax"), (0x551871, "mov", "byte ptr [eax], 1")])
        # GetAllToys lists the room before possessions of characters. Keep the first
        # match on a tie. The strong container check passes a toy held by a character.
        self.assertEqual(self.slot(BABY_VTABLE, 0x488), 0x5d7043)
        self.same([(0x594bba, "push", "0"), (0x594bcc, "call", "dword ptr [edx + 0x488]"),
                   (0x5d721d, "cmp", "dword ptr [ebp + 0xc], 0"), (0x5d7221, "jne", "0x5d73e0"),
                   (0x5d73ba, "add", "ecx, 0x3b50"), (0x5d73c0, "call", "0x5e458f"),
                   (0x594e20, "cmp", "edx, dword ptr [ebp - 0x3c]"), (0x594e23, "jge", "0x594e31"),
                   (0x594e58, "call", "dword ptr [edx + 0x460]"), (0x54a3b5, "call", "dword ptr [edx + 0x464]"),
                   (0x5d6660, "call", "0x649b88"), (0x5d6679, "call", "dword ptr [edx + 0x18]"),
                   (0x5d6683, "je", "0x5d668c"), (0x5d6685, "xor", "al, al")])
        # Goal 23 uses the flag to skip its ordinary trait terms and set priority 98.
        self.same([(0x54ac31, "je", "0x54ac48"), (0x54ac3d, "mov", "dword ptr [edx], 0x62"),
                   (0x54ac43, "jmp", "0x54ad83")])

    def test_an_event_is_listed_only_for_a_character_whose_host_is_an_area(self):
        # EventList::PushEvent casts the character's host, field 0x43f0, to an Area (its type descriptor at 0x77b8d0)
        # and lists nothing when the cast fails.
        self.same([(0x5a39ac, "mov", "ecx, dword ptr [eax + 0x43f0]"), (0x5a39c9, "push", "0x77b8d0"),
                   (0x5a39d9, "call", "0x6b4fde"), (0x5a39f1, "je", "0x5a3c1d")])

    def test_couch_table_slide_and_floor_sleep_allow_feedback_without_a_voice_goal(self):
        # Held stores the ledge and enters state 14. The landing reads the Area name from the
        # same host field as EventList::PushEvent. The slide still reads it during the ride.
        self.same([(0x53aae8, "call", "dword ptr [eax + 0x96c]"), (0x53ab21, "add", "eax, 0x5448"),
                   (0x53aba1, "push", "0xe"), (0x53aba6, "call", "0x5885da"),
                   (0x5c35f7, "mov", "edx, dword ptr [ecx + 0x43f0]"), (0x5c361d, "push", "0x77b8d0"),
                   (0x5c3630, "call", "0x6b4fde"), (0x5c3650, "add", "eax, 0x34e"),
                   (0x5c39c2, "push", "0x64"), (0x5c39d2, "mov", "ecx, dword ptr [eax + 0x1c]"),
                   (0x5c39e3, "call", "0x5a9f57"), (0x564fbe, "mov", "ecx, dword ptr [eax + 0x43f0]"),
                   (0x564fdb, "push", "0x77b8d0"), (0x564feb, "call", "0x6b4fde"), (0x565002, "add", "edx, 0x34e")])
        # Goal 31, 3, 33 and 32 respectively. No can still discipline the baby before the goal gate.
        self.same([(0x54cd59, "mov", "byte ptr [ecx + 0x15e], 0"), (0x54379b, "mov", "byte ptr [ecx + 0x15e], 0"),
                   (0x54d801, "mov", "byte ptr [edx + 0x15e], 0"), (0x54d74b, "mov", "byte ptr [ecx + 0x15e], 0"),
                   (0x599cdd, "mov", "al, byte ptr [eax + 0x15e]"), (0x59a174, "call", "dword ptr [eax + 0x8e0]"),
                   (0x59a185, "je", "0x59a345"), (0x59a3f2, "push", "3"), (0x59a402, "call", "dword ptr [edx + 0x87c]")])
        # The ledge landing restores look mode 2. The table and floor sleep set it to zero, so
        # praise still soothes the baby but skips the giggle. A queued sound keeps its place.
        self.same([(0x5c35b1, "push", "2"), (0x5c35bb, "call", "dword ptr [edx + 0x514]"),
                   (0x5c4a6b, "push", "0"), (0x5c4a75, "call", "dword ptr [eax + 0x514]"),
                   (0x564c87, "push", "0"), (0x564c91, "call", "dword ptr [eax + 0x514]"),
                   (0x59a14c, "call", "dword ptr [edx + 0x8dc]"), (0x59a353, "call", "dword ptr [edx + 0x510]"),
                   (0x59a35b, "je", "0x59a3ed"), (0x59a3ac, "call", "dword ptr [edx + 0x5d4]"),
                   (0x59a3c1, "call", "dword ptr [edx + 0x5bc]"), (0x434cd7, "call", "0x5993e8"),
                   (0x434ce5, "jmp", "0x434cff"), (0x434ced, "mov", "dword ptr [eax + 0x7518], ecx")])

    def test_a_visible_butterfly_sends_event_19_every_56_updates(self):
        import pefile
        module = pefile.PE(str(Path(GAME_DIR) / FLOWERS))
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual(imports[0x100054e0], "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z")
        self.assertEqual(imports[0x100054e4], "?g_EmptySprite@@3PAVSprite_Util@@A")
        # Sprite_BFly_X1::RunUpdate skips the event for a butterfly already leaving. Otherwise its draw
        # rectangle must strictly overlap the shell's. The event's second sprite is the empty sprite.
        self.same([(0x10001c70, "mov", "al, byte ptr [esi + 0xa0c]"), (0x10001c78, "jne", "0x1000250e"),
                   (0x10001d05, "mov", "ecx, 0x38"), (0x10001d0a, "mov", "eax, dword ptr [edi + 0x67c]"),
                   (0x10001d11, "idiv", "ecx"), (0x10001d15, "jne", "0x10001d70"),
                   (0x10001d1d, "lea", "ebx, [esi - 0x3b50]"), (0x10001d25, "call", "dword ptr [edx + 0x38]"),
                   (0x10001d32, "jge", "0x10001d70"), (0x10001d3f, "jge", "0x10001d70"),
                   (0x10001d4c, "jle", "0x10001d70"), (0x10001d59, "jle", "0x10001d70"),
                   (0x10001d5b, "mov", "eax, dword ptr [0x100054e4]"), (0x10001d63, "push", "ecx"),
                   (0x10001d64, "push", "ebx"), (0x10001d65, "push", "0x13"),
                   (0x10001d67, "call", "dword ptr [0x100054e0]")], self.flowers, MODULE_BASE)

    def test_the_butterfly_flies_comforts_and_has_a_word_concept(self):
        # The hand cannot take it. The constructor sets concept 101, and InitToyExtraCode sets toy type 5,
        # Flies 10 and Comforting 100. ToySprite::InitToy gives kind 6.
        self.same([(0x1000113e, "xor", "ebx, ebx"), (0x100011f0, "mov", "byte ptr [esi + 0x3ddd], bl"),
                   (0x100012ae, "mov", "dword ptr [esi + 0x3e08], 0x65"),
                   (0x10001546, "push", "5"), (0x10001548, "push", "2"),
                   (0x10001599, "mov", "ecx, 0xb"), (0x100015a2, "add", "edx, 0xa"),
                   (0x100015a5, "push", "edx"), (0x100015a6, "push", "8"),
                   (0x100015e8, "push", "0xa"), (0x100015ea, "push", "0x23"),
                   (0x100015f6, "push", "0x64"), (0x100015f8, "push", "0x1d")], self.flowers, MODULE_BASE)
        self.same([(0x6790fc, "push", "6"), (0x67910f, "call", "dword ptr [edx + 0x2c8]")])
        # On a word draw the chase skips a word the baby is unsure of. At stage 0 in skill 1 this is every word.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x3d4, 0x5c8)], [0x43563b, 0x435764])
        self.same([(0x435691, "cmp", "dword ptr [ebp - 0x10], -1"), (0x435697, "mov", "al, 1"),
                   (0x4356db, "call", "dword ptr [edx + 0x5c8]"), (0x43576d, "push", "1"),
                   (0x435777, "call", "dword ptr [edx + 0x624]"), (0x43578a, "je", "0x435794"),
                   (0x435794, "mov", "al, 1")])

    def test_a_butterfly_can_draw_play_but_the_baby_cannot_hold_it(self):
        # The butterfly passes the flying exception in IsSpriteInStrongContainer1. Event 19 misses the
        # priority exceptions for 20, 5, 6, 21 and 4, so the ordinary 25 reaches the result before the want check.
        self.same([(0x54a3c2, "je", "0x54a3cb"), (0x54a652, "cmp", "dword ptr [ebp + 0x10], 6"),
                   (0x54a656, "je", "0x54a670"), (0x54a65e, "cmp", "dword ptr [ebp + 0x10], 4"),
                   (0x54a662, "je", "0x54a670"), (0x54a66e, "jmp", "0x54a696"),
                   (0x54a69f, "mov", "dword ptr [ecx], edx")])
        # It is neither a baby nor rooted. Its GetGrabable reads the byte the constructor clears.
        self.butterfly_imports([(0x1c, 0x10005428, b"?GetIsBaby@XSprite@@UBE_NXZ"),
                                (0x294, 0x100051b0, b"?GetGrabable@AlpoSprite@@UBE_NXZ"),
                                (0x334, 0x10005110, b"?GetRooted@AlpoSprite@@UAE_NXZ"),
                                (0x374, 0x100050dc, b"?SetVelocity@AlpoSprite@@UAE?AU?$XTPoint@N@@U?$XTPoint@H@@@Z")])
        self.assertIn("?GetGrabable@AlpoSprite@@UBE_NXZ", self.exports[0x40fe40])
        # Play checks the strong container even for a direct goal after a lesson.
        # A non-flying, ungrabbable visitor such as the bunny ends the goal at status 5.
        # Plan 23 takes the same target to the walk and the pickup. State 36 sets argument 7 of AttachSprite
        # just as state 40 does, so GetGrabable blocks attachment. Even the second reach needs an existing hold.
        self.same([(0x54aeaa, "call", "dword ptr [edx + 0x464]"), (0x54aeb7, "je", "0x54aefa"),
                   (0x54aedc, "call", "dword ptr [edx + 0x334]"), (0x54aeee, "mov", "dword ptr [eax + 0x34], 5"),
                   (0x56f9c1, "mov", "eax, dword ptr [edx + 0x14]"), (0x56fa4e, "mov", "ecx, dword ptr [eax + 0x14]"),
                   (0x55c596, "call", "dword ptr [edx + 0x1c]"), (0x55c5a0, "jne", "0x55c915"),
                   (0x55ca5d, "push", "1"), (0x55cdc4, "call", "dword ptr [edx + 0x448]"),
                   (0x55cdd0, "jne", "0x55ce31"), (0x55ce01, "push", "1")])
        # At the end, a different held sprite or no hold takes status 4. A failed goal checks the horizon
        # before another attempt. Neither a reach nor a swat changes the butterfly through SetUsed.
        self.assertEqual(self.slot(BABY_VTABLE, 0x448), 0x5d699c)
        self.same([(0x55ce63, "call", "dword ptr [edx + 0x448]"), (0x55ce69, "cmp", "eax, dword ptr [ebp - 0x14c]"),
                   (0x55ce6f, "jne", "0x55ce8f"), (0x55cea5, "call", "dword ptr [edx + 0x5c]"),
                   (0x54ba2f, "call", "dword ptr [edx + 0x46c]"), (0x54ba3c, "jne", "0x54ba5f")])
        used, = struct.unpack("<I", self.read(BUTTERFLY_VTABLE + 0x354, 4, self.flowers, MODULE_BASE))
        self.same([(used, "ret", "4")], self.flowers, MODULE_BASE)

    def test_a_bubble_s_adjectives_and_its_event_19(self):
        # The constructor clears byte 0x3ddd, which GetGrabable answers.
        self.same([(0x659e34, "mov", "byte ptr [edx + 0x3ddd], 0"), (0x40fe4a, "mov", "al, byte ptr [eax + 0x3ddd]")])
        # InitBubble sets adjective 2, the toy type, to 10, Mouselike, 37, to 20, Flies, 35, to 10 and Comforting, 29,
        # to 100 (SetAdjValue(index, value), slot +0x23c).
        self.same([(0x65a072, "push", "0xa"), (0x65a074, "push", "2"), (0x65a084, "call", "dword ptr [eax + 0x23c]"),
                   (0x65a22c, "push", "0x14"), (0x65a22e, "push", "0x25"), (0x65a244, "push", "0xa"),
                   (0x65a246, "push", "0x23"), (0x65a25c, "push", "0x64"), (0x65a25e, "push", "0x1d")])
        # percentChance, GetGrabable, GetNonGrabbableFlyingSprite and GetDrawRect of the bubble. The third is
        # AlpoSprite's, which answers no.
        self.assertEqual([self.slot(BUBBLE_VTABLE, offset) for offset in (0x394, 0x294, 0x338, 0x38)],
                         [0x4113d0, 0x40fe40, 0x419810, 0x42c660])
        self.same([(0x419817, "xor", "al, al")])
        # Sprite_Bubble::RunUpdate: in an update whose shell count, g_ShlGlobals + 0x67c, is a multiple of 42, a
        # percentChance(10) and a draw rectangle that overlaps the shell's rectangle at g_ShlGlobals + 0x5c0 push
        # event 19 about the bubble with the empty sprite, before the first draw of its walk.
        self.same([(0x65a335, "mov", "eax, dword ptr [eax + 0x67c]"), (0x65a33c, "mov", "ecx, 0x2a"),
                   (0x65a34b, "push", "0xa"), (0x65a35f, "call", "dword ptr [eax + 0x394]"),
                   (0x65a378, "add", "ecx, 0x5c0"), (0x65a393, "call", "dword ptr [eax + 0x38]"),
                   (0x65a3a1, "cmp", "eax, dword ptr [edx + 8]"), (0x65a3a4, "jge", "0x65a3d8"),
                   (0x65a3bf, "jle", "0x65a3d8"), (0x65a3cd, "jle", "0x65a3d8"),
                   (0x65a3f4, "mov", "edx, dword ptr [0x7c8c10]"), (0x65a404, "push", "0x13"),
                   (0x65a406, "call", "0x5f4c66"), (0x65a40e, "call", "dword ptr [0x6c842c]")])

    def test_the_bubble_machine_sends_event_5_about_its_new_bubble(self):
        # After the bubble's draws and its place, the machine's percentChance(20) pushes event 5 about the bubble with
        # the machine as the second sprite.
        rows = [(0x100015fb, "push", "0x14"), (0x100015ff, "call", "dword ptr [eax + 0x394]"),
                (0x10001609, "push", "0"), (0x1000160b, "push", "edi"), (0x1000160c, "push", "esi"),
                (0x1000160d, "push", "5"), (0x1000160f, "call", "dword ptr [0x100034d4]")]
        self.same(rows, self.machine, MODULE_BASE)
        self.assertEqual(self.machine_imports[0x100034d4], "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z")


if __name__ == "__main__":
    unittest.main()
