"""Compare the tickling rules of the Babyz pages with a supplied Babyz installation.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_tickling`. Each case reads the bytes at
the addresses that `web/babyz/entry-playback.mjs` and the sections Tickling and Bubbles and the baby of
`babyz/autonomous-play.md` cite, so a different build fails instead of passing silently.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744


def balls(*ranges):
    return {ball for low, high in ranges for ball in range(low, high + 1)}


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the tickling rules.")
class InstalledTicklingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")

    def read(self, address, size):
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def same(self, address, code):
        self.assertEqual(self.read(address, len(code) // 2).hex(), code, hex(address))

    def test_baby_slots_and_the_place_of_the_tickling_in_every_update(self):
        # HandleMiscEnvironment, HandleBiorhythms, HandleTickling, CheckForScrubbingOrTickling, WhichBallBeingPet,
        # PetRegionSwitch, SetTicklingMode, GetTicklingModeHistory, IsPetGettingMoreIntimate, WhichRegionBeingPet,
        # GetCursorMovement, HasUserStoppedTickling, CleanUpAfterTickling, UpdateTicklingCursor, AmITickling and
        # GetTiredLevel.
        for offset, target in ((0x688, 0x5564a8), (0x694, 0x55a218), (0x69c, 0x55b5e3), (0x714, 0x5cb095),
                               (0x720, 0x5ce666), (0x728, 0x5ceb52), (0x72c, 0x5ce46c), (0x730, 0x5ce4bd),
                               (0x734, 0x5ce4d7), (0x738, 0x5ce90d), (0x73c, 0x5cea10), (0x740, 0x5cebc2),
                               (0x744, 0x5ced53), (0x74c, 0x5cee54), (0x758, 0x5cef82), (0x9d8, 0x59872f)):
            found = struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0]
            self.assertEqual(found, target, hex(offset))
        # RunUpdate calls the environment, then the tickling, then the biorhythms, each through its slot.
        self.same(0x588098, "ff9288060000")
        self.same(0x58812e, "ff929c060000")
        self.same(0x58814c, "ff9294060000")

    def test_petting_cursor_actions_and_four_recordings(self):
        # UpdateTicklingCursor waits for XCursor's empty stack and skips the brush-like toys. Byte 0x5366
        # alternates. The second touch gives action 10 for a petting region, or actions 4 and 5 off it.
        self.same(0x5cee61, "e8d1a9ecff25ff00000085c00f84f3000000")
        self.same(0x5cee7b, "ff92ec04000025ff00000085c00f85d8000000")
        self.same(0x5cef04, "8a886653000085c9750c8b55fcc6826653000001eb4c8b45fcc6806653000000")
        self.same(0x5cef27, "83b9685300000074186a0a")
        self.same(0x5cef40, "ff90cc030000eb1e6a016a04")
        self.same(0x5cef52, "e800a2ecff6a016a05")
        self.same(0x5cef61, "e8f1a1ecff")
        # XCursor stores the initial state first in each 30-word row. Resource IDs start at 1000.
        self.same(0x499247, "6bd278")
        self.same(0x49924d, "8b8c8200297800")
        self.same(0x499715, "05e8030000")
        for action, frames in ((4, (0, 204, 6)), (5, (6, 200, 0)), (8, (0, 120, 121, 122, 123, 2)),
                               (9, (2, 123, 122, 121, 120, 0)),
                               (10, (2, 140, 141, 142, 143, 144, 145, 146, 145, 144, 143, 142, 141, 140, 2))):
            row = struct.unpack("<30i", self.read(0x782900 + action * 120, 120))
            self.assertEqual(row[:row.index(-1)], frames)
            for frame in frames:
                self.assertTrue(self.exe.get("12", str(1000 + frame)))
        # PlayCursorAnimation(10) picks slot 10 + ((rand() >> 2) & 3) in the cursor list.
        self.same(0x5dd562, "837dd00a7443")
        self.same(0x5dd5b3, "ff152c846c00c1f802250300008079054883c8fc4083c00a")
        self.same(0x5dd5d8, "ff9080030000")
        library = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        names = library.get("TXT", "SOUNDS_CURSOR").decode("ascii").upper().splitlines()[11:15]
        self.assertEqual(names, [f"FO_PETFUR0{number}.WAV" for number in (1, 4, 2, 3)])
        for name in names:
            self.assertTrue(library.get("WAV", name[:-4]))

    def test_a_spoon_or_milk_bottle_carried_from_the_tray_or_floor_uses_the_tug_check(self):
        # State 36 attaches the toy with argument seven true. AttachSprite converts that to
        # shift mode zero. SetControlSprite then writes the grip that HandleUserTugging tests.
        for offset, target in ((0x49c, 0x5d7cea), (0x170, 0x4d5f6d)):
            self.assertEqual(self.read(BABY_VTABLE + offset, 4), struct.pack("<I", target), hex(offset))
        self.same(0x55ca5b, "6a006a016a006aff6a006a006a14")
        self.same(0x55ca87, "ff909c040000")
        self.same(0x5d80bc, "8b452025ff000000f7d81bc0f7d84850")
        self.same(0x5d80d8, "ff9070010000")
        self.same(0x4d6003, "8b450c8945d0837dd000740f")
        self.same(0x4d603c, "8b4dd481c1f0390000894dec")
        self.same(0x4d6072, "8b4dec8b550889510c")
        # Both toys answer false to the character check and continue to the grip at +0x39fc.
        for table in (0x6da504, 0x6ec2d4):  # Sprite_Spoon, Sprite_Milk
            self.assertEqual(self.read(table + 0x18, 4), struct.pack("<I", 0x419810), hex(table))
        self.same(0x419817, "32c0")
        self.same(0x55b148, "ff521825ff00000085c07415")
        self.same(0x55b16f, "8b91fc390000899560ffffff83bd60ffffff007505")

    def test_tugging_a_toy_from_the_baby_takes_ten_updates_and_can_start_a_cry(self):
        for offset, target in ((0x698, 0x55b0f9), (0x174, 0x42d760), (0x420, 0x5d5961), (0x430, 0x5d5d69),
                               (0x4a8, 0x5d8114), (0x5b8, 0x434d05), (0x878, 0x52ec68)):
            self.assertEqual(self.read(BABY_VTABLE + offset, 4), struct.pack("<I", target), hex(offset))
        # RunUpdate calls HandleUserTugging before tickling. No control sprite clears the count.
        self.same(0x588110, "ff9298060000")
        self.same(0x55b12b, "ff9274010000")
        self.same(0x55b15a, "c7805874000000000000")
        self.same(0x55b16f, "8b91fc390000")
        # Start on a new press. Continue on a held press if the count is positive.
        self.same(0x55b193, "83b858740000007523")
        self.same(0x55b1a4, "8a91f605000085d27411")
        self.same(0x55b1b5, "8a88f705000085c97428")
        self.same(0x55b1d9, "8a88f605000085c90f849e000000")
        # GetSpriteLocation1(cursor) inside GetSpriteDrawRect1(toy), excluding the right and bottom edges.
        self.same(0x55b200, "ff9220040000")
        self.same(0x55b227, "ff9030040000")
        self.same(0x55b247, "3b45dc7c24")
        self.same(0x55b24f, "3b4de47d1c")
        self.same(0x55b257, "3b55e07c14")
        self.same(0x55b25f, "3b45e87d0c")
        # Release resets the count. Before ten the cursor follows the toy's draw point.
        self.same(0x55b28b, "c7825874000000000000")
        self.same(0x55b2ab, "8b915874000083c201")
        self.same(0x55b2ba, "899058740000")
        self.same(0x55b2c6, "83b9587400000a7d30")
        self.same(0x55b2db, "ff5240")
        self.same(0x55b2f7, "ff5244e9d6020000")
        # DetachSprites(-1,666), AttachedToGrabbing, then RequestBabyVocalization(8,1).
        self.same(0x55b2ff, "689a0200006aff")
        self.same(0x55b314, "ff92a8040000")
        self.same(0x55b322, "ff92f80200006a016a08")
        self.same(0x55b33a, "ff92b80500006a4b")
        # At 75 percent start a cry about the toy. Otherwise add emotion 2 for a while.
        self.same(0x55b350, "ff929403000025ff00000085c0742a")
        self.same(0x55b367, "ff9240020000506a00")
        self.same(0x55b37e, "ff9278080000")
        self.same(0x55b389, "6a32")
        self.same(0x55b3a8, "6a046a02e8b4ddf9ff")
        self.same(0x55b3bc, "6a0a6a03e8a0ddf9ff")
        self.same(0x55b3d8, "6bc00e506a196a4b")
        self.same(0x55b41b, "8b55ec52e8ec2cedff")
        self.same(0x55b42a, "6a02")
        self.same(0x55b439, "e8b2700400")
        # A positive count skips tickling. The eighth sound type maps to action 109.
        self.same(0x55b5f5, "83b858740000007f12")
        self.same(0x434d33, "83e901")
        self.same(0x434d46, "ff2495e44e4300")
        self.same(0x434f00, "df4d4300")
        self.same(0x434de2, "c782187500006d000000")

    def test_the_empty_hand_touches_the_baby_and_renews_a_crying_touch(self):
        # WhichBallBeingPet accepts an empty hand, skipping the toy type checks, but requires the mouse button.
        self.same(0x5ce66f, "a174857c008945b48b4db4894dfcc645f801837dfc007458")
        self.same(0x5ce6df, "a158487c0033c98a88f605000085c90f8405020000")
        # HandleTickling refuses the empty hand in state 46 (BabyStateSuckleSprite), accepts it in any other.
        self.same(0x55b7c7, "837dd400751b8b459c83b8b44500002e7506c645d001eb04c645d000")
        # UpdateTicklingCursor reads the region (slot +0x738). Region 0 with the crying touch byte set clears
        # that byte and returns. Otherwise it keeps the current update at +0x7454.
        self.same(0x5cee8e, "8b45fc8b108b4dfcff92380700008b4dfc898168530000")
        self.same(0x5ceea5, "8b55fc83ba6853000000751e")
        self.same(0x5ceeb1, "8b45fc33c98a886c53000085c9740f8b55fcc6826c53000000e997000000")
        self.same(0x5ceecf, "8b45fc8b0d58487c008b917c060000899054740000")

    def test_a_stroke_can_interrupt_a_floor_nap_after_the_landing(self):
        # The sleeping landing adds goal 32 at 99 and finishes with ResumeAfterHeld(true).
        # It sets processing at +0x20, the flag HandleTickling checks after the tug count.
        self.same(0x53c2e6, "6a636a20")
        self.same(0x53cb4d, "8b55e483ba304700006475126a018b45e48b108b4de4ff926c060000")
        self.same(BABY_VTABLE + 0x66c, "d9df5300")
        self.same(0x53dff7, "8a422085c0751b6a018b4dfc8b89fc4500008b55fc8b82fc4500008b10ff522c")
        self.same(0x5acb25, "8a4d08884820")
        self.same(0x55b5f5, "83b858740000007f128b4d9c8b91fc45000033c08a422085c07505e937050000")
        # AmITickling excludes only 49, 30, 1 and 53. The lock at +0x51e5 still applies in state 43.
        self.same(0x5cef8e, "83b8b445000031742d8b4dfc83b9b44500001e74218b55fc83bab4450000017415"
                            "8b45fc83b8b4450000357409c745f800000000")
        self.same(0x55b71e, "8b559c33c08a82e551000085c00f8500030000")
        # GetCurrentGoalOf skips a goal below 100. The crib at 100 prevents the switch.
        self.same(0x55b77f, "6aff6a646a006a006aff8d45d8508b4d9c8b89fc4500008b559c8b82fc4500008b10ff5208")
        self.same(0x5ac571, "8b5411383b55187c29")
        # ResetStack(0, 5) precedes PetRegionSwitch and NewState(49). The exit of state 43
        # removes the sleeping emotion and frees automatic looking and talking.
        self.same(0x55ba08, "6a056a008b459c8b108b4d9cff92980000008b45c8508b4d9c8b118b4d9cff9228070000")
        self.same(0x5cebb2, "6a318b4dfce81e9afbff")
        self.same(0x564c50, "ff52186a028b45ec8b108b4decff92140500006a018b45ec8b108b4decff9224050000")
        # Sleep sets +0x15c. CleanUpAfterTickling deletes that goal and runs UpdateGoals.
        self.same(0x54d737, "c6825c01000001")
        self.same(0x5cedaa, "8a885c01000085c974438b55fc33c08a826453000085c075346a016a00")
        self.same(0x5ceddb, "ff52248b45fc8b88fc4500008b55fc8b82fc4500008b10ff5214")

    def test_the_high_chair_limits_the_same_bare_touch_to_the_upper_half(self):
        # The changing table, bath and couch pass false to CheckForScrubbingOrTickling and keep its answer.
        self.same(0x5c4dec, "6a008b45c48b108b4dc4ff92140700008845d0")
        self.same(0x5c949c, "6a008b4dc48b118b4dc4ff92140700008845d0")
        self.same(0x5c79b0, "6a008b55c88b028b4dc8ff90140700008845d4")
        # High chair state 25 passes true and reads its count next, discarding the answer.
        self.same(0x5c577f, "6a018b4db88b118b4db8ff92140700008b45b88b8864750000")
        # True replaces the bottom of the baby's rectangle with the midpoint between top and bottom.
        self.same(0x5cb0c1, "8b450825ff00000085c0743a8b45f80345f0992bc2d1f88945d4")
        self.same(0x5cb0ef, "8b55d48955e08b45dc8945e48b4de0894de88b55e88955f8")
        # The empty hand branches to the cursor sprite rectangle test, which false skips.
        self.same(0x5cb107, "a174857c008945d08b4dd0894dfc837dfc000f84e3000000")
        self.same(0x5cb202, "8b4d0881e1ff00000085c974758b15a0717c008b028b0da0717c00ff50388945c8")
        self.same(0x5cb223, "8b4dc88b113b55f47d2a8b45c88b48043b4df87d1f8b55c88b42083b45ec7e148b4dc88b510c3b55f07e09")
        # Both paths need a hit ball. A hit calls UpdateTicklingCursor and returns true.
        self.same(0x5cb284, "8b4dc08b118b4dc0ff92200700008bf06a008b45c08b108b4dc0ff92540100003bf00f84bd000000")
        self.same(0x5cb35f, "ff924c070000b001")

    def test_the_regions_of_the_balls(self):
        # WhichRegionBeingPet reads a byte for ball + 1 and jumps through five cases, which give regions 0, 3, 7, 1
        # and 6 in the order of the byte's values.
        self.same(0x5ce94e, "ff249587e95c00")
        cases = struct.unpack("<5I", self.read(0x5ce987, 20))
        self.assertEqual(cases, (0x5ce955, 0x5ce967, 0x5ce970, 0x5ce95e, 0x5ce979))
        for address, region in ((0x5ce955, 0), (0x5ce95e, 1), (0x5ce967, 3), (0x5ce970, 7), (0x5ce979, 6)):
            self.same(address, "c745f8" + struct.pack("<I", region).hex())
        table = self.read(0x5ce99b, 117)
        self.assertEqual(table[0], 0)
        found = {}
        for ball in range(116):
            found.setdefault((0, 3, 7, 1, 6)[table[ball + 1]], set()).add(ball)
        head = balls((0, 3), (5, 6), (59, 62), (64, 65), (71, 72), (102, 107))
        diaper = balls((4, 4), (66, 67), (70, 70))
        body = balls((7, 29), (35, 46), (63, 63), (68, 69), (73, 80), (82, 86), (96, 97), (110, 115))
        self.assertEqual(found, {3: head, 7: diaper, 1: body, 6: set(range(116)) - head - diaper - body})

    def test_the_actions_of_the_three_regions(self):
        # State 49 pushes action 686 for region 1, 683 for region 7 and 689 for region 3.
        self.same(0x5cdb4b, "68ae020000")
        self.same(0x5cdb8b, "68ab020000")
        self.same(0x5cdbcb, "68b1020000")

    def test_personality_sets_the_stroke_history_before_a_forward_look(self):
        # IsPetGettingMoreIntimate compares adjacent modes up to MapTraitToRange(1, 10, 6) - 1.
        self.same(BABY_VTABLE + 0x4f8, "bda65d00")
        self.same(0x5ce4e5, "6a066a0a6a018b45e88b108b4de8ff92f8040000")
        self.same(0x5ce50e, "8b4df483e901394df87d52")
        self.same(0x5ce532, "ff92300700008bf0")
        self.same(0x5ce53a, "8b45f883c001508b4de88b118b4de8ff92300700003bf07509")
        # Map0To100ToRange gets value + drift, reverses the fraction for descending
        # bounds and adds the lower bound after conversion to an integer.
        self.same(0x5da71d, "8b4dcc034de851e828000000")
        self.same(0x5da76c, "8955108b45dc89450cc645e001")
        self.same(0x5da788, "db4508dc35f09d6c00")
        self.same(0x5da7a1, "dd05e8ae6c00dc65f8")
        self.assertEqual(struct.unpack("<d", self.read(0x6c9df0, 8))[0], 100)
        self.assertEqual(struct.unpack("<d", self.read(0x6caee8, 8))[0], 1)
        self.same(0x5da7ad, "dd45f8dc4df0dd55e4e829a80d0003450c")
        # Mode 2 draws 15 percent. State 49 looks forward if the hand kept
        # stroking. A brush-type toy also records mode 2.
        self.same(0x5ce64b, "6a0f8b45e88b108b4de8ff9294030000")
        self.same(0x5cda39, "ff903407000025ff00000085c0741d")
        self.same(0x5cda48, "8b4da881e1ff00000085c975108b55e88b028b4de8ff90f0000000")
        self.same(0x5cdaa6, "6a028b4de88b118b4de8ff922c070000")

    def test_the_sitting_pose_and_movement_choose_the_tickle_gesture(self):
        # State 49 keeps GetNearestActionForCorePose(0) at +0x7614, replacing anything but 2 and 1 with 2.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x994, 4))[0], 0x5942ad)
        self.same(0x5ccfa1, "6a008b4de88b118b4de8ff92940900008b4de8898114760000")
        self.same(0x5ccfbd, "83ba147600000274198b45e883b81476000001740d8b4de8c7811476000002000000")
        # Region 0 pushes the pose directly. A general response uses the pose below 10 percent.
        self.same(0x5cdb00, "837dec00751d8b4de88b911476000052")
        self.same(0x5cdb18, "ff92e8080000e9af010000")
        self.same(0x5cdbf6, "83fa0a0f9cc025ff00000085c07414")
        self.same(0x5cdc0b, "8b8214760000898120540000eb4f")
        # Below 10 pixels the choice is 46 minus 3 unless the pose is 2, otherwise 64 minus 4 by the same rule.
        self.same(0x5cdc19, "837de40a7d1e")
        self.same(0x5cdc22, "8b911476000083ea02f7da1bd283e2fd83c22e")
        self.same(0x5cdc40, "8b881476000083e902f7d91bc983e1fc83c140")
        # Push +0x5420, then below 5 percent draw again. Below 50 gives pose 2, the rest pose 1.
        self.same(0x5cdc6b, "8b9120540000528b45e88b108b4de8ff92e8080000ff152c846c00")
        self.same(0x5cdc93, "83fa050f9cc025ff00000085c07430ff152c846c00")
        self.same(0x5cdcb5, "83fa320f9cc025ff000000f7d81bc0f7d883c0018b4de8898114760000")
        # Every entry mode from 2 to 6 in state 30 uses the retained pose.
        self.same(0x5ce16a, "83e802898564ffffff83bd64ffffff047759")
        self.assertEqual(struct.unpack("<5I", self.read(0x5ce213, 20)), (0x5ce189, 0x5ce1a3) + (0x5ce1bd,) * 3)
        self.same(0x5ce18c, "8b821476000050")
        self.same(0x5ce1a6, "8b881476000051")
        self.same(0x5ce1c0, "8b911476000052")

    def test_tickling_can_ask_for_a_dirty_diaper_to_be_changed(self):
        # BabyStateTickling::Execute checks layer 0 before PetzInfo's dirty diaper byte.
        self.same(0x5cd386, "6a00")
        self.same(0x5cd390, "ff92a800000085c00f8f4e020000")
        self.same(0x5cd3b5, "8a825c54090085c00f849e010000")
        # Only a draw below 30 skips the giggle at 0x5cd561. WhichBallBeingPet must
        # then return 70, 66 or 67. Ball 4 shares their region but skips the word.
        self.same(0x5cd3c3, "ff152c846c00c1f80299b964000000f7f933c083fa1e0f9cc0")
        self.same(0x5cd3e3, "0f8478010000")
        self.same(0x5cd3f1, "ff92200700008945d8")
        self.same(0x5cd3fa, "837dd8467410837dd842740a837dd8430f854c010000")
        # GetBabyTalkWordForConcept(33, memory, false, -1), then GetWord.
        self.same(0x5cd41f, "6aff6a00")
        self.same(0x5cd429, "81c23c540900526a21b9d0727b00e8c410e8ff")
        self.same(0x5cd46b, "81c13c540900e824c2fcff")
        # Clear the token, copy the word, set tone 0 and request it with drama variable 1.
        self.same(0x5cd479, "81c198750000e827bffcff")
        self.same(0x5cd48b, "81c1a0750000e8787beaff")
        self.same(0x5cd499, "c782b8750000000000006a01")
        self.same(0x5cd4a8, "059875000050")
        self.same(0x5cd4b6, "ff92a8050000")
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x5a8, 4))[0], 0x43530f)

    def test_tickling_tells_other_babies_to_greet_or_look_at_the_player_and_call(self):
        for offset, target in ((0x578, 0x588a4d), (0x410, 0x52fe98), (0x8c4, 0x5605d8), (0x394, 0x4113d0),
                               (0x510, 0x419a80), (0x788, 0x57ed8f), (0x5b8, 0x434d05)):
            self.assertEqual(self.read(BABY_VTABLE + offset, 4), struct.pack("<I", target), hex(offset))
        # BabyStateTickling counts accepted PopScript calls. The first skips the one percent draw.
        self.same(0x5cce37, "c7821876000000000000")
        self.same(0x5cd166, "ff907805000025ff00000085c07405e9980b0000")
        self.same(0x5cd17d, "8b911876000083c2018b45e8899018760000")
        self.same(0x5cd6a2, "83ba18760000017426")
        self.same(0x5cd6ab, "ff152c846c00c1f80299b964000000f7f933c083fa010f9cc0")
        self.same(0x5cd6cb, "0f846d020000")
        # Direct BabyMatch on the Area, as for a shared book. The ledges stay in that Area.
        self.same(0x5cd757, "c785f0feffff40886c00")
        self.same(0x5cd77b, "8b0d20747c00")
        self.same(0x5cd787, "6a006a00")
        self.same(0x5cd79d, "e84e6ce8ff")
        # Skip itself and PushEvent(27) with the tickled baby as the second sprite.
        self.same(0x5cd891, "3b45e874308b4de8518b15108c7c00526a1b")
        self.same(0x5cd8c0, "ff9210040000")
        # HandleEvents excludes only 28 through 32 from the first impression check.
        # With a known character in the second slot it calls EventBaby.
        self.same(0x530a85, "837dd41c7c0a837dd4200f8e34030000")
        self.same(0x530f84, "ff521c")
        self.same(0x530fb5, "ff92ac080000")
        # EventBaby checks AlreadyInvolvedWith, then jumps by event minus 19.
        self.same(0x531254, "ff90c408000025ff00000085c07405e977100000")
        self.same(0x531344, "83e913")
        self.same(0x531360, "ff2495ef225300")
        self.assertEqual(self.read(0x5322ef + 4 * (27 - 19), 4), struct.pack("<I", 0x531ef1))
        # A ledge landing adds its goal with priority 100. The awake crib baby can look and talk.
        self.same(0x5c39c2, "6a64")
        self.same(0x5c39e3, "e86f65feff")
        self.same(0x5c84c5, "6a02")
        self.same(0x5c84cf, "ff92140500006a01")
        self.same(0x5c84df, "ff9224050000")
        # Active priority 100 skips the draw. Otherwise a failed 20 percent draw
        # gives goal 10 at priority at least 98, action 667 or 668 by the impression.
        self.same(0x531f12, "8b40388945cc837dcc647509c645d001e93d030000")
        self.same(0x531f27, "837dcc627d07c745cc620000006a14")
        self.same(0x531f44, "ff929403000025ff00000085c07409c645d001e908030000")
        self.same(0x531f63, "33c0837de4000f9ec0059b020000")
        self.same(0x531fc1, "8b45cc506a0a")
        # GetFreeToAutoLook, player with ear cock, sound type 5 or 1 with drama 1.
        self.same(0x53227f, "ff901005000085c07456")
        self.same(0x53228f, "8b91fc530000")
        self.same(0x53229b, "6a01")
        self.same(0x5322b2, "ff92880700006a0133c0837de4000f9ec04883e00483c00150")
        self.same(0x5322d9, "ff92b8050000")
        self.assertEqual(self.read(0x434ee4 + 4 * (5 - 1), 4), struct.pack("<I", 0x434d9f))
        self.same(0x434da2, "c7821875000017000000")
        self.assertEqual(self.read(0x434ee4, 4), struct.pack("<I", 0x434d4d))
        self.same(0x434d50, "c7801875000076000000")

    def test_crawling_checks_the_house_clock_and_the_record_and_feeding_flags(self):
        # HandleCollisions reads the shell frame modulo four. AlpoSprite starts
        # bumpable, usable on contact and clear of the dodge list.
        self.same(0x5594d1, "a158487c008b887c06000081e103000080")
        self.same(0x63f143, "c680d73d0000018b8d24ffffffc681d83d0000018b9524ffffffc682d93d000000")
        # Record and Record Player both clear the first flag. Only the player sets the third.
        self.same(0x63ad87, "c682d73d0000008b45e8c680d83d0000018b4de8c681d93d000000")
        self.same(0x638ccc, "c681d73d0000008b55d4c682d83d0000018b45d4c680d93d000001")
        # Food container, Spoon, Milk Bottle, Record and Record Player read the
        # same three flags. Only the utensils share the base SetUsed handler.
        for table, use in ((0x6eb54c, 0x69dfe9), (0x6da504, 0x642f7b), (0x6ec2d4, 0x642f7b),
                           (0x6da064, 0x63bcfa), (0x6d9b48, 0x638e2e)):
            self.assertEqual(struct.unpack("<III", self.read(table + 0x224, 12)), (0x40f0b0, 0x40f0d0, 0x40f0f0))
            self.assertEqual(struct.unpack("<I", self.read(table + 0x354, 4))[0], use)

    def test_the_collision_list_excludes_bubbles(self):
        # HandleCollisions passes zero for all four options to GetAllToys. Its selector needs both adjective 0
        # equal to 6 and adjective 2 different from 31 (babyz/autonomous-play.md#bubbles-and-the-baby).
        self.same(0x559656, "6a006a008d55a4526a006a00")
        self.same(0x559670, "ff9288040000")
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x488, 4))[0], 0x5d7043)
        self.same(0x5d70d5, "c745bc7c8a6c00c745c800000000")
        self.same(0x5d70e7, "c78578ffffff06000000c7857cffffff00000000c7458000000000")
        self.same(0x5d712c, "c7856cffffff1f000000c78570ffffff03000000c78574ffffff02000000")
        # The selector's mode 0 stops at the first failed test. Its operators 0 and 3 compare GetAdjValue.
        self.assertEqual(struct.unpack("<I", self.read(0x6c8a7c + 0xc, 4))[0], 0x5ed82b)
        self.assertEqual(struct.unpack("<I", self.read(0x6c8a7c + 0x14, 4))[0], 0x5edc56)
        self.same(0x5ed86b, "8b45f48b480c894df0837df0007415")
        self.same(0x5ed8b9, "ff521425ff00000085c0750733c0")
        self.assertEqual(struct.unpack("<4I", self.read(0x5eddfe, 16))[::3], (0x5edc82, 0x5edd33))
        self.same(0x5edca6, "ff92380200008b4dfc33d23b010f94c2")
        self.same(0x5edd57, "ff90380200008b4df033d23b010f95c2")
        # InitBubble sets kind -1 through slot +0x2c8. Its 10 is the toy type, adjective 2.
        self.same(0x659f52, "6aff")
        self.same(0x659f78, "ff92c8020000")
        self.assertEqual(struct.unpack("<I", self.read(0x6dc134 + 0x2c8, 4))[0], 0x63ff03)
        self.same(0x63ff16, "8b4d0c516a008b55fc8b028b4dfcff903c020000")
        self.same(0x65a072, "6a0a6a02")

    def test_the_bubble_use_and_the_babys_collision_calls(self):
        # babyz/autonomous-play.md#bubbles-and-the-baby. The bubble's GetBumpable, GetBumpuseable, SetUsed and Pop.
        for offset, target in ((0x224, 0x40f0b0), (0x228, 0x40f0d0), (0x354, 0x65ab10), (0x3d0, 0x65abd0)):
            found = struct.unpack("<I", self.read(0x6dc134 + offset, 4))[0]
            self.assertEqual(found, target, hex(offset))
        # SetUsed pops when byte 0x4508 is clear, and otherwise only when percentChance(90) fails.
        self.same(0x65ab10, "558bec51894dfc8b45fc33c98a880845000085c9741b6a5a8b55fc8b028b4dfcff9094030000"
                            "25ff00000085c07402eb0e8b4dfc8b118b4dfcff92d00300008be55dc20400")
        # Only the bubble suit marks a bubble it makes.
        self.same(0x65b443, "c68108450000" "01")
        # HandleCollisions asks slot +0x334 and GetBumpable before the velocity, and GetBumpuseable and
        # percentChance(80) before SetUsed.
        for address, code in ((0x559f89, "ff9234030000"), (0x559fc9, "ff9224020000"), (0x55a0e0, "ff9274030000"),
                              (0x55a113, "ff9228020000"), (0x55a122, "6a50"), (0x55a175, "ff9054030000")):
            self.same(address, code)

    def test_an_update_with_the_primary_button_up_clears_the_tickle_lock(self):
        # HandleTickling reads byte 0x51e5. The reach's grab, HandleBeingHelpedToStand and
        # PossiblyChompDownOnFood set it. InitBabySprite starts the baby with it clear.
        self.same(0x55b723, "8a82e5510000")
        for address in (0x55ec98, 0x59df37, 0x5a04c7):
            self.same(address, "c680e551000001")
        self.same(0x583df3, "c682e551000000")
        # DoWM_LBUTTONDOWN and DoWM_LBUTTONUP set and clear PetzApp +0x20.
        # PrepareDrawFrame copies that button into the current sample at g_ShlGlobals +0x5f6.
        self.same(0x50daea, "8b45fcc6402001")
        self.same(0x50db93, "8b45fcc6402000")
        self.same(0x50af40, "8b0d58487c008b55b48a42208881f6050000")
        # RunUpdate keeps the AlpoSprite pointer at [ebp-0x4e4]. It subtracts 0x3b50
        # before calling HandleTickling, so its earlier +0x1695 is the same +0x51e5.
        self.same(0x5874b8, "898d1cfbffff")
        self.same(0x588116, "8b8d1cfbffff81e9503b00008b851cfbffff8b90b0c4ffff" "ff929c060000")
        # A zero lock or a pressed button skips the clear.
        self.same(0x58775e, "8b8d1cfbffff33d28a919516000085d2741e"
                            "a158487c0033c98a88f605000085c9750d"
                            "8b951cfbffffc6829516000000")
