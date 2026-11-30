"""Compare the toys of the Nursery's and the Playroom's first fill, the offer test and the reach it leads to with a
supplied Babyz installation (babyz/toys.md).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_toys`. Each case compares the bytes at the
addresses the page cites, so a different build fails instead of passing silently. Nothing is written to the
installation.
"""
from html.parser import HTMLParser
import json
import os
from pathlib import Path, PureWindowsPath
import re
import struct
from tempfile import TemporaryDirectory
import unittest

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.scp import Expression, ScpFile, command_table
from tools.babyz.entry_animation import transition_action
from tools.babyz.nursery_browser import STAR_BALL_PICKUP
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import centering_offset, named_frame
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_inventory import coff_symbols, host_table, sound_paths
from tools.babyz.room_preview import ROOMS, room_module
from tools.petz.assets.kinds.surface_maps import decode as decode_surface_map

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
# Babyz.exe code by virtual address.
EXE_CODE = (
    # BabySprite::HandleMiscEnvironment leaves an asleep baby alone (AreWeAsleep, slot +0x418) ...
    (0x556540, "ff901804000025ff00000085c00f85790b0000"),
    # ... tests an offered sprite once the shell counter at 0x67c is 14 past the offer's time at 0x5434 ...
    (0x5566a1, "2b823454000083f80e0f8ccc070000"),
    # ... outside a custom listening context (slot +0x7b4) and in front of the baby's face (slot +0x998) ...
    (0x5566be, "ff92b407000025ff00000085c00f85ab070000"),
    (0x5566e3, "ff929809000025ff00000085c00f8486070000"),
    # ... while the active goal (goal manager slot +0xc) is not goal 26 and its priority, at 0x38, is below 99.
    (0x556710, "ff520c8378041a0f845f070000"), (0x556737, "ff520c837838630f8d38070000"),
    # AreWeAbleToGrasp (slot +0x62c), and GetCurrentGoalOf (goal manager slot +0x8) for goal 7 at priority 98 or more.
    (0x556752, "ff922c0600008845c46aff6a626a006a006a07"), (0x556783, "ff5208"),
    # An edible adjective, 12, above 0.
    (0x5567cb, "6a0c"), (0x5567db, "ff923802000033c985c00f9fc1"),
    # A toy type, adjective 2, of 50 or 35, or a sprite whose slot +0x350 answers.
    (0x55684e, "6a02"), (0x55685e, "ff903802000083f8320f8480000000"),
    (0x55688b, "6a02"), (0x55689b, "ff923802000083f8237447"), (0x5568d2, "ff925003000025ff00000085c0"),
    # An active goal 21, and a crying stage at 0x5490 with the sprite's word concept (slot +0x240) tested by
    # IsThisWhatIAmCryingAbout (slot +0x5e8) and IsThisSpriteComforting (slot +0x9d0).
    (0x55693f, "ff500c33c9837804150f94c1884dc0"), (0x556954, "83ba90540000ff0f8492000000"),
    (0x55698d, "ff9240020000"), (0x5569a2, "ff92e8050000"), (0x5569d8, "ff92d0090000"),
    # An active goal 39 or percentChance(75) (slot +0x394), and IsThisWhatICurrentlyWant (slot +0x60c).
    (0x556a20, "ff520c83780427741f6a4b"), (0x556a39, "ff9294030000"), (0x556a89, "ff920c060000"),
    # The tests together: no grasp, an edible sprite with the eat goal or at a 75 percent chance, a spoon or bottle,
    # goal 21, the crying test or the want test leaves the offer as it is.
    (0x556ab7, "8b4dc481e1ff00000085c90f84840000008b55d481e2ff00000085d2740c8b45c825ff00000085c0756b8b4dc881e1ff000000"
               "85c9741f6a4b8b9514fdffff8b028b8d14fdffffff909403000025ff00000085c0753f8b4dd081e1ff00000085c975328b55c081"
               "e2ff00000085d275258b45d825ff00000085c075198b4dbc81e1ff00000085c9750cc785e0fcffff00000000"),
    # Otherwise a size, adjective 8, of 100 picks goal 23 less a flag that stays clear: adjective 34 is read and its
    # value dropped. Any other size picks goal 26. DeleteAllGoalsBeyondIndex (slot +0x34) clears the goals first.
    (0x556b8d, "6a088b8ddcfcffff8b118b8ddcfcffffff923802000033c983f8640f94c1884db8c645b4008b958cfdffff8995d8fcffff8b85"
               "14fdffff8b8830540000898dd8fcffff6a228b95d8fcffff8b028b8dd8fcffffff90380200006a006aff8b8d14fdffff8b89fc45"
               "00008b9514fdffff8b82fc4500008b10ff52348b45b825ff00000085c074188b4db481e1ff000000f7d91bc983c117898dd4fc"
               "ffffeb0ac785d4fcffff1a000000"),
    # GoalToken(goal, 99) and AddGoal (goal manager slot +0x10), after which the offer's time is cleared. A sprite
    # first offered keeps the shell counter as that time.
    (0x556c90, "6a638b85d4fcffff50"), (0x556ce5, "ff5210"), (0x556e6d, "c7813454000000000000"),
    (0x556fa5, "8b917c060000899034540000"),
    # IsSpriteInFrontOfMyFace measures from universal ball 1 and needs a facing within 100 units, a distance of at most
    # 200 and an angle to the sprite within 40 units of the facing.
    (0x58dbcc, "6a018b45a48b108b4da4ff9254010000"), (0x58dceb, "ff907c040000"),
    (0x58dd51, "837d94647e0432c0eb6d817de4c8000000"), (0x58dd74, "ff90a8030000"), (0x58ddbd, "837ddc280f9cc0"),
    # BabyGoalReactToCursorHeldSprite::Execute: a new goal ends when processing resumes (byte 0x15c) and takes plan 29.
    (0x54c13e, "c6805c010000018b4d0cc6815d010000008b550cc6825f010000018b450cc740441d000000"),
    # After the plan, goal 21 for a sprite of type 6 and goal 23 otherwise, each at priority 98.
    (0x54c1c4, "ff903802000033c983f8060f94c1"), (0x54c235, "6a626a15"), (0x54c39b, "6a626a17"),
    # BabyPlanReachOutForCursorHeldSprite::Execute starts the reach (slot +0x818) and fails 10 seconds into the plan, or
    # beyond a distance of 400 (slot +0x41c) for a sprite whose adjective 35 is not positive.
    (0x573529, "ff9218080000"), (0x573796, "837a3c0a7f5a"), (0x5737b7, "ff921c0400003d900100007e4e"),
    (0x5737c4, "8b85e8feffff898580feffff8b4d0c8b5114899580feffff6a238b8580feffff8b108b8d80feffffff923802000085c07f1c"
               "8b45ec8b88fc4500008b55ec8b82fc4500008b10ff5258"),
    # While the reach runs, a sprite that neither the hand (g_CursorSprite) nor the baby holds (slot +0x444) fails the
    # plan, unless its adjective 35 is positive.
    (0x573b4f, "ff90440400003b05a0717c00"), (0x573b78, "ff92440400003b45ec"),
    (0x573b9b, "6a238b8568feffff8b108b8d68feffffff923802000085c07f198b45ec8b88fc4500008b55ec8b82fc4500008b10ff5258"),
    # ReachOutForCursorHeldSprite1 keeps the sprite at 0x5400 + 0xc, resets the stack with (0, 5) and enters state 40.
    (0x52cfa8, "0500540000"), (0x52d056, "6a056a008b4df48b118b4df4ff9298000000"), (0x52d068, "6a288b4df4e8"),
    # BabyStateReachOutForCursorHeldSprite: GetNearestActionForCorePose(0), 433 in a chair, 1 at a 25 percent chance ...
    (0x55de93, "6a008b45e48b108b4de4ff92940900008945e0837de8007409c745e0b1010000eb29ff152c846c00c1f80299b964000000f7f9"
               "33c083fa190f9cc025ff00000085c07407c745e001000000"),
    # ... and for 3, 2, 433 and any other the reach action at 0x5420, the reach state at 0x7624, the grab action at 0x7628
    # and the end state at 0x762c.
    (0x55df3e, "8b4de0898d24feffff83bd24feffff02745383bd24feffff03741181bd24feffffb10100007474e9a50000008b55e4c782205400"
               "006e0100008b45e4c780247600001c0000008b4de4c78128760000700100008b55e4c7822c76000007000000e9a00000008b45e4"
               "c78020540000740100008b4de4c781247600001e0000008b55e4c78228760000760100008b45e4c7802c76000023000000eb6a"
               "8b4de4c78120540000cc0100008b55e4c782247600002e0000008b45e4c78028760000ce0100008b4de4c7812c7600002c0000"
               "00eb348b55e4c782205400000c0100008b45e4c78024760000160000008b4de4c78128760000190100008b55e4c7822c760000"
               "09000000"),
    # In the reach state (script state 0x36c4 equal to 0x7624) it counts updates at 0x761c, and from the sixth tests
    # the point of ball MapFromUBall(7) (slot +0x154, GetBallPoint slot +0x16c) against the sprite's draw rectangle.
    (0x55e793, "8b4de48b91c43600008955d88b45e48b4dd83b88247600000f85000600008b55e48b821c76000083c0018b4de489811c760000"
               "8b55e483ba1c760000050f8edb050000"),
    (0x55e7d6, "837dc0000f84d10500006a078b45e48b108b4de4ff9254010000508d8518ffffff508b4de48b118b4de4ff926c0100008985"
               "74feffff8b45c08b108b4dc0ff5238898578feffff"),
    (0x55e81d, "8b8574feffff8b8d78feffff8b103b117c478b8574feffff8b8d78feffff8b103b51087d348b8574feffff8b8d78feffff8b50"
               "043b51047c208b8574feffff8b8d78feffff8b50043b510c7d0c"),
    # ShouldWeFumbleGrasp (slot +0x630): a fumble attaches the sprite at MapFromUBall(20) (AttachSprite, slot +0x49c)
    # and lets it go with DetachSprites(-1, 666) (slot +0x4a8). A grasp attaches it, resets the stack with (2, 5) and
    # pushes the grab action (slot +0x8e8).
    (0x55e8a6, "ff903006000025ff00000085c0744d6a006a016a006aff6a006a016a148b4de48b118b4de4ff9254010000508b45c0508b4de4"
               "8b118b4de4ff929c040000689a0200006aff8b45e48b108b4de4ff92a8040000c6458801e9300300006a006a016a006aff6a00"
               "6a016a148b45e48b108b4de4ff9254010000508b45c0508b4de48b118b4de4ff929c0400006a056a028b45e48b108b4de4ff92"
               "980000008b45e48b4de48b91287600008990205400008b45e48b8820540000518b55e48b028b4de4ff90e8080000"),
    # Either way the hand lets go of what it holds: AlpoSprite::s_UserGrab, at 0x7c8574, becomes empty.
    (0x55ecac, "c78564feffff000000008b8d64feffff3b0d74857c00"), (0x55ed30, "891574857c00"),
    # A vocalization (slot +0x5b8), then a fumble sets the plan step's status to 4 (goal manager slot +0x5c) ...
    (0x55ed75, "6a016a088b4de48b118b4de4ff92b80500008b458825ff00000085c0741e6a048b4de48b89fc4500008b55e48b82fc450000"
               "8b10ff525c"),
    # ... and a completed action in the end state sets it to 3.
    (0x55f112, "3b822c760000751e6a038b4de48b89fc4500008b55e48b82fc4500008b10ff525c"),
    # AreWeAbleToGrasp answers true. ShouldWeFumbleGrasp answers true at development stage 0 in skill 3, at a 50 percent
    # chance from 1 to 3, at 20 percent from 4 to 6 and false from 7 to 9.
    (0x44a0bb, "558bec51894dfcb0018be55dc3"),
    (0x44a0c8, "558bec83ec0c894df4c645f8016a038b45f48b108b4df4ff92240600008945fc837dfc017c1b837dfc037f156a328b45f48b10"
               "8b4df4ff92940300008845f8eb31837dfc047c1b837dfc067f156a148b45f48b108b4df4ff92940300008845f8eb10837dfc07"
               "7c0a837dfc097f04c645f8008a45f88be55dc3"),
    # AttachSprite refuses a sprite of type 31, and one of size 100 or whose slot +0x294 refuses when its seventh
    # argument is set.
    (0x5d7d05, "6a028b4d088b118b4d08ff923802000083f81f74386a088b45088b108b4d08ff923802000083f86474178b45088b108b4d08ff"
               "929402000025ff00000085c07511"),
    # BabyGoalPlayWithSprite::Execute, first phase: plan 38 for a size of 100, an empty shell field 0x30, a baby that
    # cannot grasp or a 20 percent chance, and plan 23 otherwise ...
    (0x54b044, "6a088b8d3cffffff8b118b8d3cffffffff923802000033c983f8640f94c1884dec8b55ec81e2ff00000085d27544a158487c00"
               "8378300074398b4df08b118b4df0ff922c06000025ff00000085c07422ff152c846c00c1f80299b964000000f7f933c083fa14"
               "0f9cc025ff00000085c0740c8b4d0cc7414426000000eb148b550cc7424417000000"),
    # ... plan 27 with metascript 53 below a size of 75 and 289 otherwise, plan 41 and plan 2.
    (0x54b129, "c740441b000000"),
    (0x54b145, "6a088b8d38ffffff8b118b8d38ffffffff923802000033c983f84b0f9cc14981e1ec00000083c1358b550c894a68"),
    (0x54b187, "c7404429000000"), (0x54b70e, "c7404402000000"),
    # BabyPlanPlayWithHeldSprite::Execute plays that metascript through PlayScript3 (slot +0x814).
    (0x572555, "8b450c8b4828518b55f88b028b4df8ff9014080000"),
)
# The vtable slots the code above calls, by the exported routine each holds.
VTABLES = {
    "??_7BabySprite@@6BXSound@@@": {
        0x154: "?MapFromUBall@BabySprite@@UAEHW4UBall@@@Z",
        0x16c: "?GetBallPoint@ScriptSprite@@UAE?AU?$XTPoint@H@@H@Z",
        0x3a8: "?PtToPtAngle@AlpoSprite@@UBEHPAU?$XTPoint@H@@0@Z",
        0x418: "?AreWeAsleep@BabySprite@@UBE_NXZ",
        0x41c: "?GetDistanceToSprite1@CharacterSprite@@UBEHPAVAlpoSprite@@@Z",
        0x444: "?GetSpriteHoldingSprite1@CharacterSprite@@UBEPAVAlpoSprite@@PAV2@@Z",
        0x47c: "?GetSpriteRotation1@CharacterSprite@@UBEHPAVAlpoSprite@@@Z",
        0x49c: "?AttachSprite@CharacterSprite@@UAEXPAVAlpoSprite@@H_NW4E3DToyAttach@@H01W4EStackMode@@@Z",
        0x4a8: "?DetachSprites@CharacterSprite@@UAEXHH@Z",
        0x62c: "?AreWeAbleToGrasp@BabySprite@@UAE_NXZ",
        0x630: "?ShouldWeFumbleGrasp@BabySprite@@UAE_NXZ",
        0x7b4: "?InCustomListeningContext@BabySprite@@UAE_NXZ",
        0x818: "?ReachOutForCursorHeldSprite1@BabySprite@@UAEXPAVAlpoSprite@@@Z",
        0x994: "?GetNearestActionForCorePose@BabySprite@@UAEHW4ECorePose@@@Z",
        0x998: "?IsSpriteInFrontOfMyFace@BabySprite@@UAE_NPAVAlpoSprite@@@Z",
    },
    "??_7GoalManager@@6B@": {
        0x8: "?GetCurrentGoalOf@GoalManager@@UAEHAAPAVGoalToken@@HPAVAlpoSprite@@1HW4EToyz@@@Z",
        0xc: "?GetActiveGoalToken@GoalManager@@UAEPAVGoalToken@@XZ",
        0x10: "?AddGoal@GoalManager@@UAEXABVGoalToken@@@Z",
        0x34: "?DeleteAllGoalsBeyondIndex@GoalManager@@UAEXH_N@Z",
        0x58: "?PlanFailure@GoalManager@@UAEXXZ",
        0x5c: "?SetPlanStepStatus@GoalManager@@UAEXW4PlanStatus@@@Z",
    },
}
# MapFromUBall's table: universal balls 1, 7, 17 and 20 are balls 63, 91, 70 and 119.
UBALL_TABLE = 0x794694
UBALLS = {1: 63, 7: 91, 17: 70, 20: 119}
# The plan name table, by plan number.
PLAN_NAMES = 0x7925a8
PLANS = {2: "bringSpriteToSprite", 23: "pickUpSprite", 27: "playWithHeldSprite", 29: "reachOutForCursorHeldSprite",
         38: "swatSprite", 41: "throwSpriteAtSprite"}
# The adjective name table, by adjective.
ADJECTIVE_NAMES = 0x77b0c8
ADJECTIVES = {0: "Type", 2: "Toyz", 5: "3D", 7: "Flavor", 8: "Size", 10: "Friction", 12: "Edible", 26: "Bounce",
              29: "Comforting", 34: "NiceNoisy", 35: "Flies", 38: "Reflective"}
# The reach and grab actions of the BABY script with their states, and the transitions from the sitting states.
REACH_ACTIONS = {268: (22, 22), 281: (22, 9), 366: (28, 28), 368: (28, 7), 372: (30, 30), 374: (30, 35),
                 460: (46, 46), 462: (46, 44)}
TRANSITIONS = {(3, 30): 371, (24, 3): 287, (3, 2): 357, (2, 22): 267}
# The saved first-fill records of the reference installation: the toy type, size, edible and nice noisy adjectives.
SAVED = {
    "Nursery": {"Rubber Star Ball": (2, 41, -1, -1), "Intercom": (32, 100, -1, -1), "Milk Bottle": (36, 58, 1, -1),
                "Panda Bear": (24, 75, -1, -1), "Pink Rag Doll": (24, 75, -1, -1), "Rattle": (45, 50, -1, -1),
                "Red Picture Frame": (38, 100, -1, -1)},
    "Playroom": {"Rubber Star Ball": (2, 50, -1, -1), "Rattle": (45, 41, -1, -1), "Floor Piano": (37, 100, -1, 100),
                 "Drum": (25, 100, -1, 100), "Firetruck": (57, 100, -1, -1), "Big Teddy Bear": (24, 100, -1, -1)},
}
PLAYROOM_BALL = (199, 582, 235, 618)


class Tags(HTMLParser):
    def __init__(self, html: str):
        super().__init__()
        self.tags = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the toys.")
class InstalledToyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.exe = PeFile(cls.game / "Babyz.exe")

    def code(self, address: int, size: int) -> bytes:
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def text(self, address: int) -> str:
        data = self.code(address, 64)
        return data[:data.index(b"\0")].decode("ascii")

    def test_executable_code_of_the_offer_the_reach_and_the_play(self):
        for address, expected in EXE_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(address, len(expected) // 2).hex(), expected)

    def test_vtables_hold_the_routines_the_offer_and_the_reach_call(self):
        exe = pefile.PE(str(self.game / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for table, slots in VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")

    def test_tables_name_the_reach_balls_the_plans_and_the_adjectives(self):
        for ball, mapped in UBALLS.items():
            self.assertEqual(struct.unpack("<i", self.code(UBALL_TABLE + 4 * ball, 4))[0], mapped, ball)
        for plan, name in PLANS.items():
            self.assertEqual(self.text(struct.unpack("<I", self.code(PLAN_NAMES + 4 * plan, 4))[0]), name, plan)
        for adjective, name in ADJECTIVES.items():
            self.assertEqual(self.text(struct.unpack("<I", self.code(ADJECTIVE_NAMES + 4 * adjective, 4))[0]), name,
                             adjective)

    def test_script_holds_the_reach_and_the_play_with_a_held_toy(self):
        specs = command_table((self.game / "Babyz.exe").read_bytes())
        master = ScpFile(PeFile(self.game / "Resource/BabyzRez.dll").get("SCP", "BABY"), specs)
        for action, states in REACH_ACTIONS.items():
            self.assertEqual((master.actions[action].start_state, master.actions[action].end_state), states, action)
        for (start, end), action in TRANSITIONS.items():
            self.assertEqual(transition_action(master, start, end), action, (start, end))
        # The table keeps no transition from state 24 to state 30 or from state 3 to state 22, so those reaches start
        # behind 287 and 371, or behind 357 and 267.
        self.assertIsNone(transition_action(master, 24, 30))
        self.assertIsNone(transition_action(master, 3, 22))
        # Metascripts 53 and 289 play action 52 or 288 two to five times, or once around action 670.
        for metascript, action in ((53, 52), (289, 288)):
            first, second = (master.scripts[offset] for offset in master.actions[metascript].scripts)
            self.assertEqual([(op.command, op.arguments) for op in first.instructions[1:-1]],
                             [("playAction2", (action, Expression("rand2", (2, 5))))])
            self.assertEqual([(op.command, op.arguments) for op in second.instructions[1:-1]],
                             [("playAction2", (action, Expression("rand2", (0, 1)))),
                              ("playAction2", (670, Expression("rand2", (1, 3)))),
                              ("playAction2", (action, Expression("rand2", (0, 1))))])

    def test_saved_rooms_hold_the_toys_adjectives(self):
        for room, toys in SAVED.items():
            data = (self.game / f"Resource/Keys/Host {room}'s AlpoInfo.lkv").read_bytes()
            found = {}
            for offset in range(0, len(data), 736):
                name = data[offset + 260:offset + 0x20c].partition(b"\0")[0].decode("ascii")
                adjectives = struct.unpack_from("<39i", data, offset + 0x220)
                found[name] = (adjectives[2], adjectives[8], adjectives[12], adjectives[34])
                if (room, name) == ("Playroom", "Rubber Star Ball"):
                    self.assertEqual(struct.unpack_from("<4i", data, offset + 0x210), PLAYROOM_BALL)
            self.assertEqual(found, toys, room)

    def test_playroom_ball_rolls_on_the_nursery_s_surfaces_and_physics(self):
        tables = {}
        modules = {"Nursery": PeFile(self.game / NURSERY_MODULE), "Playroom": room_module(self.game, "Playroom")}
        for room, module in modules.items():
            materials = decode_surface_map(module.get("SRF", room.upper()))["materials"]
            self.assertEqual(set("".join(materials)), {"5", "d"}, room)
            slot = host_table(module, coff_symbols(module), f"Area_{room}")[0xb8 // 4]
            tables[room] = (slot["routine"], slot["inherited"])
        self.assertEqual(tables["Playroom"], tables["Nursery"])
        self.assertEqual(tables["Playroom"], ("?DoPhysics@Area@@UBEXPAVAlpoSprite@@@Z", True))

    def test_playroom_page_carries_the_ball_from_its_first_fill(self):
        ball = PeFile(self.game / "Resource/Toyz/Rubber Star Ball.toy")
        frames = decode_legacy_filmstrip(ball.get("FLH", "BALL_S1"), ball.get("FLM", "BALL_S1"))["frames"]
        rest = frames[named_frame(frames, "BALL_S1", "RestingA")]
        with TemporaryDirectory() as temp:
            for smaller, point in ((False, ROOMS["Playroom"].larger[0][1]), (True, ROOMS["Playroom"].smaller[0][1])):
                with self.subTest(smaller=smaller):
                    page = Path(temp) / f"playroom-{smaller}.html"
                    write_room_page(self.game, "Playroom", page, smaller_layout=smaller)
                    html = page.read_text(encoding="utf-8")
                    group, = [attrs for tag, attrs in Tags(html).tags if attrs.get("id") == "playroom-star-ball"]
                    self.assertEqual((group["data-room"], group["data-toy-kind"]), ("Playroom", "star-ball"))
                    dx, dy = map(int, re.fullmatch(r"translate\((-?\d+) (-?\d+)\)", group["transform"]).groups())
                    self.assertEqual((dx, dy), centering_offset(rest, point))
                    if not smaller:
                        # The larger layout's ball lies exactly at its saved rectangle.
                        self.assertEqual((rest["left"] + dx, rest["top"] + dy, rest["right"] + dx, rest["bottom"] + dy),
                                         PLAYROOM_BALL)
                    sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
                    self.assertEqual((sounds["pickup"]["pickup"], len(sounds["pickup"]["clips"])), ([0, 1], 2))
                    self.assertEqual((sounds["ball"]["drop"], len(sounds["ball"]["clips"])), ([0], 1))
        # The pickup's slots 26 and 27 of the global list and the ball's slot 0.
        library = PeFile(self.game / "Resource/BabyzRez.dll")
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        self.assertEqual([PureWindowsPath(sound_paths(library, listing)[1][slot].strip()).name.lower()
                          for slot in STAR_BALL_PICKUP], ["dropplain.wav", "dropplain2.wav"])
        own = next(r for r in ball.resources if (r.kind, r.name) == ("TXT", "SOUNDS_BALL_S1"))
        self.assertEqual(sound_paths(ball, own)[1][0].strip().lower(), "ball.wav")


if __name__ == "__main__":
    unittest.main()
