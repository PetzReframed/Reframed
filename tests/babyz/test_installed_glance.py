"""Compare what a Babyz page's baby notices by itself with a supplied Babyz installation.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_glance`. Each case reads the bytes at the
addresses of the glance and greetings in `web/babyz/entry-playback.mjs` (`babyz/live-drawing.md` and
`babyz/autonomous-play.md`), so a different build fails instead of passing silently.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
RAND2 = 0x4f9165


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the glance.")
class InstalledGlanceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")

    def read(self, address, size):
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def same(self, address, code):
        self.assertEqual(self.read(address, len(code) // 2).hex(), code, hex(address))

    def calls(self, address, slot):
        # `call dword ptr [reg + slot]`, whichever register holds the table.
        code = self.read(address, 6)
        self.assertEqual((code[0], code[1] & 0xf8, code[2:]), (0xff, 0x90, struct.pack("<I", slot)), hex(address))

    def draws(self, address, low, high):
        # `push high; push low; call rand2`.
        self.same(address, struct.pack("<BbBb", 0x6a, high, 0x6a, low).hex())
        target = address + 9 + struct.unpack("<xi", self.read(address + 4, 5))[0]
        self.assertEqual(target, RAND2, hex(address))

    def test_the_slots_and_the_place_in_every_update(self):
        # SetDivertedAttentionToSprite, HasDiversionBeenOverriden and HandleSocialAwareness, and the looks they ask for:
        # LookForward, LookAtUserEarCock, SetHeadTracking and LookAtSprite1.
        for offset, target in ((0x788, 0x57ed8f), (0x78c, 0x57f3ca), (0x790, 0x57f421), (0x7f4, 0x52c47d)):
            found = struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0]
            self.assertEqual(found, target, hex(offset))
        # RunUpdate calls HandleSocialAwareness after HandleMiscEnvironment and before HandleTickling.
        self.calls(0x588098, 0x688)
        self.calls(0x5880f2, 0x790)
        self.calls(0x58812e, 0x69c)

    def test_the_distances_and_the_first_wait(self):
        # SocialAwareness::Init keeps 300 for the player, 150 for a toy and 70 for the wait, which is also the first
        # wait, and no span.
        self.same(0x5c0ec4, "c700" "2c010000")
        self.same(0x5c0ecd, "c74104" "96000000")
        self.same(0x5c0ed7, "c74208" "46000000")
        self.same(0x5c0ee4, "8b510889500c")
        self.same(0x5c0eed, "c74010" "00000000")

    def test_a_glance_ends_after_its_span_or_once_overridden(self):
        self.calls(0x57f5d7, 0x78c)
        self.calls(0x57f5f8, 0x788)
        # The updates since the notice stay at or below the span while the glance goes on.
        self.same(0x57f65b, "3b5010" "7e1a")
        self.calls(0x57f672, 0x788)
        # HasDiversionBeenOverriden: a sprite followed by the look, 0x3a74, that is not the one diverted to, 0x5170.
        self.same(0x57f3e1, "8b91743a0000")
        self.same(0x57f3f0, "837dfc00" "741d")
        self.same(0x57f3f9, "8b9194090000")
        self.same(0x57f402, "8b45fc" "3b45f0" "7409")

    def test_the_player_is_noticed_at_ten_percent_or_near_the_baby(self):
        self.same(0x57f6d9, "3b500c" "7e2e")
        self.same(0x57f6de, "6a0a")
        self.calls(0x57f6ee, 0x394)

    def test_other_characters_are_checked_before_the_cursor_and_toys(self):
        # The character list uses ChrzMatch (Test calls GetIsChrz at +0x18), then appends the cursor.
        self.same(0x57f75f, "c78550ffffff" "24886c00")
        self.same(0x6c8824 + 0x14, struct.pack("<I", 0x4118a0).hex())
        self.same(0x4118af, "ff5218")
        self.same(0x57f7a4, "e89769f8ff")
        self.same(0x57f7bb, "8b0da0717c00")
        self.same(0x57f7c7, "8d4dc0" "e821310600")
        # Stop at the first match, skip self and check the wait since GetFrameLastNoticed.
        self.same(0x57f80d, "837d9400" "0f8538010000")
        self.same(0x57f820, "3b8564feffff" "0f841e010000")
        self.calls(0x57f8ea, 0x794)
        self.same(0x57f901, "3b500c" "7e44")
        # A character other than the cursor also queues event 19, with the character second.
        # Any match skips the toy loop, including a character too far away to follow.
        self.same(0x57f90f, "3b05a0717c00" "7427")
        self.same(0x57f920, "50" "8b0d108c7c00" "51" "6a13")
        self.calls(0x57f938, 0x410)
        self.same(0x57fb1d, "837d9400" "0f85fe040000")

    def test_the_saved_impression_and_time_use_the_other_babys_identifier(self):
        # LoadInfo::StreamIn reads 16 bytes in version 0x0acb0002. SetLoadInfo copies
        # the four words unchanged to +0x4130, including the final word.
        self.same(0x5ebd77, "81b9180300000200cb0a")
        self.same(0x5ebd83, "6a10" "8b55f4" "81c220030000")
        self.same(0x63ffad, "81c120030000" "8b55fc" "81c230410000")
        self.same(0x63ffbc, "8b01" "8902" "8b4104" "894204" "8b4108" "894208" "8b490c" "894a0c")
        # PetzInfo::StreamOut and StreamIn use +0x954d0 and 24 bytes per record.
        self.same(0x6016e3, "8b91d4540900")
        self.same(0x60171b, "6a18")
        self.same(0x601726, "8b82d0540900")
        self.same(0x601732, "ff1508836c00")
        self.same(0x60289b, "6a18")
        self.same(0x6028a9, "8b91d0540900")
        self.same(0x6028b5, "ff1504836c00")
        # Both getters compare the UUID at +0x4130 with UuidEqual, then select
        # the signed value at +20 or the last interaction at +16.
        self.same(0x57df82, "0530410000")
        self.same(0x57dfbf, "8b88d4540900")
        self.same(0x57dfdf, "6bd218")
        self.same(0x57dfe5, "8b88d0540900")
        self.same(0x57e010, "ff15b4846c00")
        self.same(0x57e040, "8b440214")
        self.same(0x57e04b, "83c8ff")
        self.same(0x57e3f8, "81c130410000")
        self.same(0x57e436, "8b91d4540900")
        self.same(0x57e45a, "6bc018")
        self.same(0x57e48b, "ff15b4846c00")
        self.same(0x57e4bb, "8b4c0810")

    def test_the_first_meeting_creates_one_impression_and_invites_the_other_baby(self):
        # HandleEvents checks the second sprite for another baby. With shell field +0x30 set,
        # the first encounter asks for both relationship values. Draw only if both return -1.
        self.same(0x530a4a, "83783000" "0f8481040000")
        self.same(0x530a66, "ff521c")
        self.same(0x530a79, "3b85c8fdffff" "0f8444030000")
        self.calls(0x530aa7, 0x75c)
        self.same(0x530aad, "83f8ff" "0f8513030000")
        self.calls(0x530acb, 0x75c)
        self.same(0x530ad4, "837dc0ff" "755c" "6a4b")
        self.calls(0x530aea, 0x394)
        self.same(0x530af9, "83e064")
        for address in (0x530b15, 0x530b2e, 0x530b52):
            self.calls(address, 0x760)
        # New relationships start with no previous interaction.
        self.same(0x57e17b, "c745d000000000" "8b55d0" "8955f4")
        self.same(0x57e19a, "81c2d0540900")
        # Value 664 plus one if unhappy. Goal 10, priority 98, then event 24 for the partner.
        self.same(0x530b61, "837dbc00" "0f9ec0" "0598020000")
        self.same(0x530bb8, "6a62" "6a0a")
        self.same(0x530db4, "6a18")
        self.calls(0x530dbe, 0x410)
        # Events 24 to 26 bypass AlreadyInvolvedWith. Event 24 gives the partner the same choice.
        self.same(0x5605e1, "837d0c18" "7c0a" "837d0c1a" "0f8ec1000000")
        self.same(0x531268, "c745e062000000")
        self.same(0x5322ef + (24 - 19) * 4, struct.pack("<I", 0x5317ef).hex())
        self.same(0x5317f8, "837de400" "0f9ec0" "0598020000")
        self.same(0x531858, "6a0a")
        self.same(0x5318a6, "ff5210")

    def test_familiar_babies_compare_launch_and_current_time_before_a_second_greeting(self):
        # The shell records time(0) at +0x670. EventBaby compares it with the last
        # meeting, then takes the elapsed time to the present separately.
        self.same(0x4cb8cf, "6a00" "ff151c846c00")
        self.same(0x4cb8e6, "898170060000")
        self.calls(0x531254, 0x8c4)
        self.same(0x56064e, "837c103862" "7c58")
        self.calls(0x5312be, 0x764)
        self.same(0x5312cf, "81c170060000")
        self.same(0x5312e8, "ff1520846c00")
        self.same(0x5312fe, "83bd50f4ffff00" "0f9fc2")
        self.same(0x53130b, "6a00" "ff151c846c00")
        self.same(0x531321, "ff1520846c00")
        # Event 19 skips an existing goal with the same partner. A meeting
        # before launch uses 664/665 and sends the partner event 24 again.
        self.same(0x5322ef, struct.pack("<I", 0x531367).hex())
        self.same(0x5313a0, "ff5208" "837ddc00" "7405")
        self.same(0x5313b8, "0f845d010000")
        self.same(0x5313ce, "81c198020000")
        self.same(0x531506, "6a18")
        self.calls(0x531510, 0x410)
        # Over 45 seconds, 4 percent, then 80 percent for a familiar greeting.
        self.same(0x53151b, "837df02d" "0f8ec5020000" "6a04")
        self.calls(0x531535, 0x394)
        self.same(0x531542, "0f84a2020000" "6a50")
        self.calls(0x531558, 0x394)
        self.same(0x531565, "0f845e010000")
        self.same(0x5316b4, "6a19")
        self.calls(0x5316be, 0x410)
        self.same(0x5322ef + (25 - 19) * 4, struct.pack("<I", 0x531927).hex())
        # Each partner chooses 667 for positive, 668 otherwise, and adds goal 10.
        for choice, goal, add in ((0x531574, 0x5315d4, 0x531622), (0x531930, 0x531990, 0x5319de)):
            self.same(choice, "837de400" "0f9ec0" "059b020000")
            self.same(goal, "6a0a")
            self.same(add, "ff5210")

    def test_the_other_familiar_approach_looks_for_a_small_toy_and_carries_it_to_the_partner(self):
        # EventBaby uses the partner as the second sprite and leaves the first empty.
        self.same(0x5316cf, "8b4508" "83c018")
        self.same(0x53170a, "8b15108c7c00" "52")
        self.same(0x53171c, "8b45e0" "50" "6a02")
        self.same(0x53176e, "ff5210")
        self.calls(0x5433da, 0xa04)
        self.same(BABY_VTABLE + 0xa04, struct.pack("<I", 0x596ec7).hex())
        # FindSmallDesktopToy uses adjective 8, comparison 2, limits 40 then 80.
        self.same(0x596f45, "c7856cffffff28000000" "c78570ffffff02000000" "c78574ffffff08000000")
        self.same(0x5970dd, "c7854cffffff50000000" "c78550ffffff02000000" "c78554ffffff08000000")
        self.same(0x5eddfe + 2 * 4, struct.pack("<I", 0x5edcf8).hex())
        self.calls(0x5edd1c, 0x238)
        self.same(0x5edd27, "3b01" "0f9ec2")
        for address in (0x596fbe, 0x597149):
            self.calls(address, 0x9e4)
        self.calls(0x594964, 0x978)  # RemoveRootedSprites
        self.same(0x594a46, "ff152c846c00" "c1f802" "99" "f77de0")
        # Reject a toy inside a container and size 100. Pickup uses plan 23,
        # delivery sets +0x15c and uses plan 2. Retry at most three failures.
        self.calls(0x5434bc, 0x464)
        self.same(0x54351f, "83f864" "750f")
        self.calls(0x543548, 0x460)
        self.same(0x5435eb, "c7424417000000")
        self.same(0x543604, "c6815c01000001")
        self.same(0x54360e, "c7424402000000")
        self.calls(0x5436a7, 0x46c)
        self.same(0x5436ce, "83b85801000003" "7e0c")

    def test_the_recipient_can_talk_about_the_gift_and_play_with_it_in_place(self):
        # The delivery and its speech loop are in test_installed_toys. Event 26
        # is sent to the other baby, carrying the toy first and the sender second.
        self.same(0x56932a, "8b4814")
        self.same(0x569330, "8b55f8" "52" "8b45c4" "50" "6a1a")
        self.calls(0x569342, 0x410)
        self.same(0x5322ef + (26 - 19) * 4, struct.pack("<I", 0x531a5f).hex())
        # Priority 100, byte +0x15f, sleep and crying block a reply before deleting any goals.
        self.same(0x531a7c, "83783864" "0f8d66040000")
        self.same(0x531aa5, "8a885f010000")
        self.same(0x531aad, "0f8539040000")
        self.calls(0x531ac1, 0x418)
        self.same(0x531ace, "0f8518040000")
        self.same(0x531ada, "83b990540000ff" "0f8505040000" "6a00" "6aff")
        self.same(0x531b05, "ff5034")
        self.calls(0x531b47, 0x240)
        self.same(0x531b4f, "83f81e" "0f9fc1")
        self.same(0x531bdc, "6a63" "6a23")  # TalkAboutSprite, priority 99
        self.same(0x531d2d, "6a01")
        self.same(0x531d7b, "6a62" "6a17")  # PlayWithSprite, priority 98
        # A goal value of one skips relocation even after a draw below 30.
        self.same(0x54b179, "8b5128" "89506c")
        self.same(0x5723e9, "83fa1e" "0f9cc0")
        self.same(0x5723ff, "83792c00" "0f8594000000")

    def test_face_to_face_approaches_then_plays_the_greeting_and_watches_the_reply(self):
        # The goal copies its action to plan 12. Step 0 approaches within 200 at tolerance 50.
        self.same(0x546108, "c740440c000000")
        self.same(0x546115, "8b4228" "894168")
        self.assertEqual(struct.unpack("<9I", self.read(0x56cce6, 36)),
                         (0x56c70f, 0x56c95c, 0x56c95c, 0x56c95c, 0x56c757, 0x56c7be, 0x56c8a2, 0x56c95c, 0x56c8f1))
        self.same(0x56c6d9, "6a01")
        self.calls(0x56c6e3, 0x514)
        self.calls(0x56c717, 0x858)
        self.same(0x56c720, "c7801446000032000000")
        self.same(0x56c72d, "c78108460000c8000000")
        self.calls(0x56c74c, 0x7ec)
        # Step 4 dates the meeting and passes the other baby to PlayScript3. Cue 5 follows it.
        self.calls(0x56c77e, 0x768)
        self.same(0x56c787, "8b5124")
        self.same(0x56c7a7, "8b5128")
        self.calls(0x56c7b3, 0x814)
        self.same(0x539897, "6a05" "8b4df8" "e8d3aef9ff")
        self.same(0x5398db, "8b881c540000")
        self.calls(0x539900, 0x13c)
        # Step 5 marks a matching reply. Losing it fails the plan. Step 6 repeats before ten
        # seconds or at 80 percent. A running step has a one percent chance of changing emotion.
        self.same(0x56c7ea, "8378040a")
        self.same(0x56c81b, "3b4dec")
        self.same(0x56c869, "c6818c00000001")
        self.same(0x56c895, "ff5258")
        self.same(0x56c8a5, "8378400a" "7c22")
        self.same(0x56c8be, "83fa50")
        self.same(0x56c8cd, "6a04")
        self.same(0x56c8e7, "ff5068")
        self.same(0x56c9a4, "83fa01")
        self.same(0x56c9db, "837ddc00")
        self.same(0x56c9e1, "c78550ffffff02000000")
        self.same(0x56ca00, "83fa5a")
        self.same(0x56ca29, "c7854cffffff01000000")
        self.draws(0x56ca35, 1, 75)

    def test_a_character_has_two_distances_and_a_longer_glance(self):
        # The two copies of the baby's draw rectangle grow by fields 0 and 4 (300 and 150).
        self.calls(0x57f46f, 0x430)
        self.calls(0x57f4a8, 0x430)
        self.same(0x57f4cb, "2b08" "894de4")
        self.same(0x57f4f7, "2b4204" "8945b0")
        # Test the outer box to notice the character, then the inner one to turn.
        # Both need strict overlap on all four edges.
        for call, edges in ((0x57f84b, 0x57f860), (0x580099, 0x5800ae)):
            self.calls(call, 0x430)
            self.same(edges, "3b5108" "7d35")
            self.same(edges + 14, "3b480c" "7d27")
            self.same(edges + 28, "3b02" "7e1a")
            self.same(edges + 41, "3b5104" "7e0c")
        self.calls(0x58005a, 0x784)
        self.same(0x580070, "ff5218")
        self.same(0x58007a, "0f8487000000")
        self.same(0x580103, "85c0" "741a")
        # GetIsChrz selects the 28 to 70 span. LookAtSprite1 calls SetHeadTracking.
        self.same(0x57ee5b, "ff5218")
        self.same(0x57ee63, "85c0" "7414")
        self.calls(0x52c4f6, 0x13c)

    def test_when_the_toys_are_looked_through(self):
        # All toys in every 42nd update, and the sprite in the hand in every 5th.
        self.same(0x57f9b8, "b92a000000" "f7f9")
        self.calls(0x57f9dd, 0x488)
        self.same(0x57fa10, "b905000000" "f7f9")
        # A toy on a shelf or in a container is passed over, and the place asked for is the sprite's location.
        self.calls(0x57fba8, 0x450)
        self.calls(0x57fbdf, 0x464)
        self.calls(0x57fc5e, 0x420)
        # An adjective 37 above 50 gives a toy the player's distance.
        self.same(0x57fcc5, "6a25")
        self.same(0x57fcdb, "83f832")
        # The wait holds for the toys of the 42nd update alone, whose kind of search is neither 0x14 nor 0x15.
        self.same(0x57fdc5, "3b500c" "7f10" "837d9814" "740a" "837d9815" "0f85bc000000")
        self.same(0x57fa1f, "c74598" "14000000")

    def test_the_first_toy_is_kept(self):
        # A later toy replaces the one found only when the baby cries about its word or wants it.
        self.same(0x57fdda, "837d9400" "0f84a2000000")
        self.calls(0x57fe26, 0x5e8)
        self.calls(0x57fe77, 0x60c)
        self.same(0x57fe84, "7410")

    def test_the_glance_needs_mode_2(self):
        self.calls(0x58003d, 0x510)
        self.same(0x580043, "83f802" "0f85d5000000")
        self.same(0x580107, "6a00")
        self.calls(0x58011b, 0x788)

    def test_the_span_and_the_wait_drawn_for_a_glance(self):
        # rand2(28, 70) for another character and rand2(28, 56) for anything else.
        self.draws(0x57ee67, 28, 70)
        self.draws(0x57ee7b, 28, 56)
        # The wait is 70 + rand2(-1, 4) x 14.
        self.draws(0x57f0f0, -1, 4)
        self.same(0x57f0fc, "6bc00e" "8b4df0" "8b5108" "03d0" "8b45f0" "89500c")

    def test_what_a_glance_asks_the_look_for(self):
        self.same(0x57eee3, "8b91743a0000")
        self.calls(0x57efe2, 0xf8)
        self.calls(0x57f001, 0x7f4)
        # A word about it needs a concept the baby is sure of and percentChance(30).
        self.calls(0x57f024, 0x3d4)
        self.same(0x57f031, "0f85b9000000" "6a1e")
        self.calls(0x57f047, 0x394)

    def test_the_end_clears_the_diverted_sprite_before_it_asks_about_it(self):
        # The end stores 0 for the diverted sprite, asks for mode 2 and HasDiversionBeenOverriden, and leaves the look
        # as it is when that answers yes. A baby that still follows the toy it glanced at therefore goes on doing so
        # (babyz/bugs/original/a-glance-at-a-toy-does-not-end.md).
        self.same(0x57f137, "c7857cffffff" "00000000")
        self.same(0x57f1c0, "8b957cffffff" "89510c")
        self.calls(0x57f20e, 0x510)
        self.same(0x57f214, "83f802" "0f859a000000")
        self.calls(0x57f22b, 0x78c)
        self.same(0x57f231, "25ff000000" "85c0" "7402" "eb7b")
        self.calls(0x57f29b, 0x13c)
        self.calls(0x57f2b1, 0xf0)

    def test_who_turns_the_automatic_look_on_and_off(self):
        # SetFreeToAutoLook, slot +0x514, with the mode pushed before it: held, let go, put in the high chair, the
        # bottle, the hand-feeding, the ledge, the changing table, the crib awake and asleep, sleep on the floor and the
        # look round at the toys.
        for address, mode in ((0x539ece, 0), (0x53be40, 2), (0x56dcd8, 0), (0x58aeca, 0), (0x58afce, 2), (0x59e957, 0),
                              (0x59eb06, 2), (0x5c33ca, 1), (0x5c35bb, 2), (0x5c3db7, 2), (0x5c4a75, 0), (0x5c4bb0, 2),
                              (0x5c84cf, 2), (0x5c8482, 1), (0x564cde, 2), (0x564c91, 0), (0x53d2d6, 1)):
            near = self.read(address - 24, 48)
            at = near.find(struct.pack("<I", 0x514), 24)
            self.assertNotEqual(at, -1, hex(address))
            self.assertIn(bytes([0x6a, mode]), near[:at], hex(address))


if __name__ == "__main__":
    unittest.main()
