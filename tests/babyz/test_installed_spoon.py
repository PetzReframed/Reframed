"""Compare the prepared Kitchen's spoon feeding and food closet with a supplied Babyz installation
(babyz/feeding.md#spoon-and-hand-feeding, babyz/kitchen.md#the-food-closet).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_spoon`. The live poses and eating
sounds also run against rebuilt files. The code comparisons need the original executable. Nothing is written.
"""
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from server.petz.assets import PeFile, lnz_sections, numbers
from server.petz.scp import ScpFile, command_table, motion_frames
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names
from tests.babyz.test_doll_drawing import NODE, ROOT, prepared_picture
from tools.babyz.entry_animation import SPOON_GROUPS, chair_frames, layered_actions, metascripts
from tools.babyz.kitchen_closet import AWAY_OFFSET, CLOSET, DOOR, SLOT_EDGES, catalogue_order, door_regions
from tools.babyz.kitchen_feeding import SPOON_BITTEN_BALLS, SPOON_DIP_BALL, SPOON_FOOD_BALLS, spoon_view
from tools.babyz.kitchen_fridge import CAPACITY, FOOD_COLORS, FOOD_DIP_SOUNDS, bounds, frames_of
from tools.babyz.kitchen_preview import KITCHEN_MODULE
from tools.babyz.program import script_source
from tools.babyz.nursery_preview import named_frame, resting_3d_toy
from tools.babyz.pose_tears import after_tilt, rotate_pair, rotation_coefficients
from tools.babyz.room_inventory import catalogue, sound_paths

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
# Babyz.exe code by virtual address.
EXE_CODE = (
    # A new Spoon starts with a dip time of zero. Only the Spoon in the hand goes on to the time test.
    (0x63c729, "c7827445000000000000"),
    (0x63c833, "8b0d74857c00898d1cffffff8b9584feffff81ea503b000039951cffffff0f85f2070000"),
    # Sprite_Spoon::RunUpdate dips once the shell counter at 0x67c is at least 28 past the spoon's dip time at 0x4574.
    (0x63c857, "a158487c008b8d84feffff8b907c0600002b91240a000083fa1c0f8cd2070000"),
    # It measures from the spoon's ball 18, asks each bowl's slot +0x3fc (IsThisAFoodContainer) and +0x3f8
    # (GetFoodRect), and the spoon's slot +0x448 (GetFood).
    (0x63c93a, "6a12"), (0x63c9d2, "ff92fc030000"), (0x63c9f4, "ff92f8030000"), (0x63ca89, "ff9248040000"),
    # An empty spoon needs a portion left, capacity 0x455c less taken 0x4558 above zero.
    (0x63caa2, "8b905c4500002b915845000085d27e09"),
    # SetFood (slot +0x44c) with the bowl's flavor, adjective 7, its color at 0x3da4 and its textures at 0x3d98, then
    # the bowl's on_grab_food (slot +0x400). A full spoon calls ClearFood (slot +0x444). Either way the bowl plays foley
    # type 5 and the spoon keeps the shell counter as its dip time.
    (0x63cae0, "6a078b45d48b108b4dd4ff9238020000" "508b45d48b88a43d0000518b55d481c2" "983d0000528b8d84feffff81e9503b00"
               "008b8584feffff8b90b0c4ffffff924c" "040000c645f0018b45d48b108b4dd4ff" "9200040000c645cc01eb228b8d84feff"
               "ff81e9503b00008b8584feffff8b90b0" "c4ffffff9244040000c645cc018b45cc" "25ff00000085c0742a6aff6a058b4dd4"
               "8b118b4dd4ff92840300008b8584feff" "ff8b0d58487c008b917c060000899024" "0a0000"),
    # HandleMiscEnvironment tests the held sprite on every 7th shell update ...
    (0x556516, "8b0d58487c008b817c06000099b907000000f7f985d20f85"),
    # ... grows the baby's GetSpriteDrawRect1 by 50 on each side ...
    (0x556583, "83e9328b95bcfdffff890a8b85bcfdffff8b480483e9328b95bcfdffff894a048b85bcfdffff8b480883c1328b95bcfdffff"
               "894a088b85bcfdffff8b480c83c1328b95bcfd"),
    # ... and tests the held sprite's GetSpriteLocation1 (slot +0x420) against it.
    (0x556603, "ff90200400008985b8fdffff8b8db8fdffff8b113b55e07c358b85b8fdffff8b083b4de87d288b95b8fdffff8b42043b45e4"
               "7c1a8b8db8fdffff8b51043b55ec7d0c"),
    # State 25 tests the offered sprite at 0x5430 for an edible adjective (12) of at least 99 ...
    (0x5c591d, "8b8230540000898508fdffff6a0c8b8d08fdffff8b118b8d08fdffffff923802000083f8637c0c"),
    # ... and after its third update ends with ResetStack(0, 5) and status 3.
    (0x5c5a70, "83b964750000037e306a056a008b55b88b028b4db8ff90980000006a038b4db88b89fc4500008b55b88b82fc4500008b10"
               "ff525c"),
    # Plan 15's step 4 calls HandFed1 (slot +0x7dc) with the plan token's sprite.
    (0x56da73, "8b450c8b4814898d70ffffff8b9570ffffff528b45ec8b108b4decff92dc070000e9240600"),
    # Step 6 goes to step 0 for either value of field 0x7624, and step 7 does as well.
    (0x56da99, "8b45ec83b8247600000275226a00"), (0x56dac2, "e9710600006a00"), (0x56dae9, "6a00"),
    # PetzInfo streams the favorite food and the counted dislike list. DoIHateConcept compares concepts
    # 108 to 116 with a favorite other than -1 and then searches the list.
    (0x60152d, "6a048b55b081c29054090052"), (0x60168b, "8b88c8540900"),
    (0x6016c3, "6a048b45b08b88c45409008b55fc8d049150"),
    (0x590ae1, "837d086c0f8c98000000837d08740f8f8e000000"), (0x590b04, "83b890540900ff741e"),
    (0x590b1c, "8b88905409003b4d087404b001eb5a"), (0x590b6c, "8b91c45409008b45f88b4d083b0c827504b001eb04"),
    # A dip copies the food's concept to the spoon. State 23 reads the feeder's concept on entry and
    # again every 14 updates at a 25 percent chance, storing the dislike in byte 0x760e.
    (0x63cad9, "ff924002000050"), (0x63e251, "8b4514508b4de08b118b4de0ff9244020000"),
    (0x59e9c0, "ff9040020000508b4de08b118b4de0ff92d40900008b4de088810e760000"),
    (0x59eef3, "8b817c06000099b90e000000f7f985d27569"), (0x59ef18, "83fa190f9cc025ff00000085c07447"),
    (0x59ef50, "ff9240020000508b45e08b108b4de0ff92d40900008b4de088810e760000"),
    # Before a request, emotion 2 about the player stays at strength 25 and priority 75 until opening
    # the mouth or leaving state 23.
    (0x59fb35, "83b920760000ff0f85e60000006a016a026a016a196a4b"), (0x59fb81, "8b15a0717c0052e883e5e8ff"),
    (0x59fb93, "6a028d4d88c745fcffffffffe84c290000"), (0x59fbd8, "ff50108b4d08898120760000"),
    (0x59fa03, "83b820760000ff742e"), (0x59fa2a, "ff52188b4508c78020760000ffffffff"), (0x59ea6e, "83ba20760000ff742e"),
    # A dislike changes the opening and closing draws, brows and eyes, voice and first refusal test.
    (0x59f951, "8a910e76000085d2750c"), (0x59fa4f, "8a880e760000f7d91bc983e1fe83c10351"),
    (0x59fa73, "8a910e760000f7da1bd283e20483c21352"), (0x59fed3, "8a820e76000085c074186a086a016a156a06"),
    (0x59f68d, "8a880e76000085c97537"), (0x5a0c81, "8a880e76000085c974598b1558487c008b827c06000099b90e000000f7f985d275416a0a"),
    # State 23's wait: without chews it counts updates, at most 20 x 14, or 10 x 14 in a chair.
    (0x59f223, "83b940750000007f4e8b55e08b821c76000083c0018b4de089811c7600008b55f8f7da1bd283e2f683c2146b"),
    # PossiblyChompDownOnFood bites below 10, pushes 279 or 443 and then 346 or 464, ...
    (0x5a001a, "837d100a0f8d250b0000"),
    (0x5a003d, "81e1a400000081c117010000518b55088b028b4d08ff90e8080000"),
    (0x5a0058, "8b4df0f7d91bc983e17681c15a010000518b55088b028b4d08ff90e8080000"),
    # ... empties the spoon with ClearFood, draws rand2(3, 7) + 1 chews, pushes layered action 343 and gives the Food
    # Blob the spoon's flavor read after ClearFood, ...
    (0x5a0130, "ff9044040000"), (0x5a017f, "6a076a03e8dd8ff5ff83c40883c001"),
    # The bites push actions 343 and 344 once on layer 4. PushLayeredScript passes script -1, so
    # PushLayeredAction draws from ScriptRand, as PushAction does for 464.
    (0x5a01de, "6a046a0168570100008b4d088b118b4d08ff92ec080000"),
    (0x5a030d, "6a046a0168580100008b45088b108b4d08ff92ec080000"),
    (0x58bb9f, "6aff8b4510508b4d0c516aff8b5508528b45fc8b108b4dfcff92d0000000"),
    (0x4d89e4, "837d0cff750d8b4dc8e83497ffff"), (0x4d8cbe, "837d0cff750d8b4db8e85a94ffff"),
    (0x5a02b7, "6a07"),
    # ... while a food held out by the hand keeps its own flavor.
    (0x5a0445, "6a07"),
    # ... closes the eyes at an 80 percent chance and starts the spoon's 15-update countdown.
    (0x5a0adf, "6a50"), (0x5a0b3f, "c780187600000f000000"),
    # HandleVocalization chews while chews remain and no layered frame is left, at a 90 percent chance: action 341,
    # and at the last action 342, layer 11 and BabyJustAteSomething (slot +0x65c) with the chewed sprite.
    (0x4340a4, "83b840750000000f8ec90000006a008b" "4dd88b118b4dd8ff92a800000085c00f" "8fac0000006a5a8b45d88b108b4dd8ff"
               "929403000025ff00000085c00f848f00" "00008b45d88b884075000083e9018b55" "d8898a407500008b45d883b840750000"
               "007e196a006a0168550100008b4dd88b" "118b4dd8ff92ec080000eb556a006a01" "68560100008b45d88b108b4dd8ff92ec"
               "0800006a0b8b45d88b108b4dd8ff928c" "0500008b45d88b8850750000894de48b" "55e4528b45d88b108b4dd8ff925c0600"
               "006a008b45d88b108b4dd8ff"),
    # A take calls XDownload::DLLNew, then SetGrabbing and the new toy's foley. The closet keeps 14
    # in a taken slot's count, and the food closet's away frame offset is 2.
    (0x661045, "e858ede3ff"), (0x6610a5, "ff9290020000"), (0x6610b7, "ff9284030000"),
    (0x661154, "c704820e000000"), (0x67f70e, "558bec51894dfcb8020000008be55dc20400"),
    # SortAndCheckLists sorts the toy list with the comparator below, which orders LoadInfo's first short (the ID,
    # which IsClothingSpec reads) from the highest.
    (0x5df5b3, "833dcc717c00017e2168d3f65d00"),
    (0x5df6d3, "558bec83ec088b45088945fc8b4d0c894df88b55fc0fbf028b4df80fbf112bc2f7d88be55dc3"),
    (0x5ebc23, "558bec51894dfc8b45fc0fbf08"),
)
# The Kitchen module's code by RVA: Area_Right_Cabinet::RunClicks needs a free hand, the click byte and a new press,
# and goes by the door's state ...
KITCHEN_CODE = (
    (0x1560, "8a83550a000084c00f84fc020000a1689400108b008a88f605000084c90f84e70200008a88f705000084c90f85d9020000"),
    (0x1591, "8b168bceff92d403000083e8000f842e020000480f85bf020000"),
    # ... open, it computes the left ninth and, from width / 2, width / 5, width / 4 and width / 14, two more strips ...
    (0x160a, "b8398ee338f7e9d1fa8bc2c1e81f03d08bc103d789542430992bc28be88bc19983e20303c28b542418d1fdc1f80203c503d0b8"
             "6ddbb66d89542418f7e92bd1c1fa038bc2c1e81f03d08b44242003c289442420b867666666f7e9d1fa8bcac1e91f03d103d55d"
             "03da"),
    # ... and shuts on a press in the left ninth, or inside the right part but outside the middle one ...
    (0x1672, "8b15689400108b028b88140600003bcf7c1e3b4c242c7d188b88180600008b5424283bca7c0a3b4c24300f8c860000008b88"
             "140600003bcb7c423b4c243c7d3c8b88180600008b5424383bca7c2e3b4c24407d288b88140600008b5424143bca7c543b4c"
             "241c7d4e8b80180600008b4c24183bc17c403b4424207d3a"),
    # ... shut, it opens on a press anywhere in its draw rectangle.
    (0x17d2, "a1689400108b168bce8b3881c714060000ff52388b0f8b103bca7c7c3b48087d778b7f048b48043bf97c6d3b780c7d688b8b"
             "c009000033c085c98d4c240fc644240f010f94c0518bce8983c0090000"),
)
# InitTempAlpo stores the food closet's slot lefts, tops, rights and bottoms before its constructor call.
CLOSET_ARRAYS = (0x6260, 0x634e)
# Each food module: GetSprite's capacity routine and its call, the dip's foley slots and the food color.
FOOD_CODE = {
    "capacity": (0x1530, "c7815c4500000a000000c78160450000e0000000c7816445000038000000c7816845000080030000c7816c4500007000"
                         "0000c3"),
    "call": (0x1653, "e8d8feffff"),
}
FOLEY = "8b3e6a006a006a646a00ff15a0340010c1f80299b903000000f7f98bce83c2{:02x}528d54241c52ff97800300005f5e83c43cc20800"
COLOR_AT = {"Veggies Food Bowl": 0x125b, "Banana Food Jar": 0x1267, "Carrot Food Jar": 0x1267,
            "Peas Food Jar": 0x1267, "Bowl of Meat With Gravy": 0x125b, "Oatmeal Food Bowl": 0x125b}
# The Spoon module's InitToyExtraCode names its model, then calls ClearFood (slot +0x444), and the model's name.
SPOON_CODE = ((0x1120, "568bf16a0068844500008b066804730010ff90240400008b16b0018bce888681390000888682390000ff9244040000"),
              (0x7304, "53706f6f6e00"))
FIRST_STEP = ["Spoon", "Sponge", "Rag", "Milk Bottle", "Peas Food Jar", "Carrot Food Jar"]


def register_stores(code: bytes) -> dict[int, int]:
    """The dwords a run of mov reg, imm32, push imm32 and mov [esp + disp], imm32 or reg instructions stores, by offset
    from the stack pointer before the run."""
    registers = {0xb8: "eax", 0xb9: "ecx", 0xba: "edx", 0xbe: "esi"}
    sources = {0x84: "eax", 0x8c: "ecx", 0x94: "edx", 0xb4: "esi"}
    values, stores, pushed, at = {}, {}, 0, 0
    while at < len(code):
        if code[at] in registers:
            values[registers[code[at]]], = struct.unpack_from("<I", code, at + 1)
            at += 5
        elif code[at] == 0x68:
            pushed, at = pushed + 4, at + 5
        elif code[at:at + 3] == b"\xc7\x84\x24":
            disp, value = struct.unpack_from("<II", code, at + 3)
            stores[disp - pushed] = value
            at += 11
        elif code[at:at + 3] == b"\xc7\x44\x24":
            stores[code[at + 3] - pushed], = struct.unpack_from("<I", code, at + 4)
            at += 8
        elif code[at] == 0x89 and code[at + 1] in sources and code[at + 2] == 0x24:
            stores[struct.unpack_from("<I", code, at + 3)[0] - pushed] = values[sources[code[at + 1]]]
            at += 7
        else:
            raise AssertionError(f"Unexpected instruction at +{at:#x}")
    return stores


class SpoonInputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.room = PeFile(cls.game / KITCHEN_MODULE)

    @staticmethod
    def code(module: PeFile, rva: int, size: int) -> bytes:
        offset = module.rva_offset(rva, size)
        return module.data[offset:offset + size]


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledSpoonTests(SpoonInputs):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.exe = PeFile(cls.game / "Babyz.exe")

    def test_executable_code_of_the_dip_the_bite_and_the_closet(self):
        for address, expected in EXE_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(self.exe, address - IMAGE_BASE, len(expected) // 2).hex(), expected)

    def test_loaded_and_new_spoons_clear_the_food_before_the_new_toy_test(self):
        # ToySprite::InitToy passes the new-toy flag to slot +0x3e8 in either case.
        self.assertEqual(self.code(self.exe, 0x679148 - IMAGE_BASE, 22).hex(),
                         "8b450c508a4d08518b55fc8b028b4dfcff90e8030000")
        spoon = PeFile(self.game / "Resource/Toyz/Spoon.toy")
        # The module installs the table at 0x10002600. InitToyExtraCode calls slot +0x444 before testing
        # the flag. Its imported ClearFood clears the food byte at 0x4570 and sets adjective 12 to zero.
        self.assertEqual(self.code(spoon, 0x137f, 6).hex(), "c70600260010")
        self.assertEqual(self.code(spoon, 0x2600 + 0x3e8, 4).hex(), "20110010")
        self.assertEqual(self.code(spoon, 0x1149, 18).hex(), "ff92440400008a44240884c00f840c010000")
        self.assertEqual(self.code(spoon, 0x2600 + 0x444, 4).hex(), "90170010")
        self.assertEqual(self.code(spoon, 0x1790, 6).hex(), "ff2580200010")
        name = int.from_bytes(self.code(spoon, 0x2080, 4), "little") + 2
        self.assertEqual(self.code(spoon, name, 64).partition(b"@@")[0], b"?ClearFood@Sprite_Spoon")
        self.assertEqual(self.code(self.exe, 0x63e1d8 - IMAGE_BASE, 11).hex(), "c68070450000006a006a0c")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltSpoonTests(SpoonInputs):
    def test_kitchen_code_of_the_right_cabinet_door_and_the_closet_slots(self):
        for rva, expected in KITCHEN_CODE:
            with self.subTest(rva=hex(rva)):
                self.assertEqual(self.code(self.room, rva, len(expected) // 2).hex(), expected)
        start, end = CLOSET_ARRAYS
        stores = register_stores(self.code(self.room, start, end - start))
        # The constructor receives the arrays at these offsets as its first four arguments: lefts, tops, rights and
        # bottoms.
        lefts, tops, rights, bottoms = ([stores[base + 4 * index] for index in range(6)]
                                        for base in (0xa4, 0x80, 0xc8, 0x68))
        self.assertEqual(tuple(zip(lefts, tops, rights, bottoms)), SLOT_EDGES)
        door = frames_of(self.room, DOOR)
        rect = bounds(door[named_frame(door, DOOR, "R_Cab_State1")])
        self.assertEqual(rect, (681, 210, 923, 358))
        self.assertEqual(door_regions(rect),
                         (rect, ((681, 210, 707, 358), (850, 210, 862, 358), (906, 210, 923, 358))))
        closet = frames_of(self.room, CLOSET)
        self.assertEqual(bounds(closet[named_frame(closet, CLOSET, "EntireArea")]), (681, 210, 923, 358))

    def test_spoon_foods_and_treats_set_their_own_word_concepts(self):
        foods = {"Cracker Box": (109, (0x1201, 0x15d1, 0x19a1, 0x1d71)), "Cookie Jar": (110, (0x1201,)),
                 "Banana Food Jar": (111, (0x1132,)), "Peas Food Jar": (112, (0x1132,)),
                 "Carrot Food Jar": (113, (0x1132,)), "Oatmeal Food Bowl": (114, (0x1131,)),
                 "Bowl of Meat With Gravy": (115, (0x1131,)), "Veggies Food Bowl": (116, (0x1131,))}
        for toy, (concept, stores) in foods.items():
            module = PeFile(self.game / "Resource/Toyz" / f"{toy}.toy")
            for rva in stores:
                with self.subTest(toy=toy, rva=hex(rva)):
                    store = self.code(module, rva, 10)
                    self.assertIn(store[:2], (bytes.fromhex("c783"), bytes.fromhex("c785")))
                    self.assertEqual(struct.unpack_from("<II", store, 2), (0x3e08, concept))

    def test_food_modules_keep_ten_portions_their_dip_sounds_and_colors(self):
        self.assertEqual(CAPACITY, 10)
        for toy, slots in FOOD_DIP_SOUNDS.items():
            module = PeFile(self.game / "Resource/Toyz" / f"{toy}.toy")
            with self.subTest(toy=toy):
                for rva, expected in FOOD_CODE.values():
                    self.assertEqual(self.code(module, rva, len(expected) // 2).hex(), expected)
                foley = FOLEY.format(slots.start)
                self.assertEqual(self.code(module, 0x1484, len(foley) // 2).hex(), foley)
                self.assertEqual(slots, range(slots.start, slots.start + 3))
                store = self.code(module, COLOR_AT[toy], 10)
                self.assertEqual((store[:6].hex(), struct.unpack_from("<I", store, 6)[0]),
                                 ("c783a43d0000", FOOD_COLORS[toy]))

    def test_spoon_module_and_model(self):
        spoon = PeFile(self.game / "Resource/Toyz/Spoon.toy")
        for rva, expected in SPOON_CODE:
            self.assertEqual(self.code(spoon, rva, len(expected) // 2).hex(), expected)
        sections = lnz_sections(PeFile(self.game / "Resource/BabyzRez.dll").get("LNZ", "SPOON"))
        self.assertEqual(len(sections["ballz info"]), 19)
        # The four added balls are the food, in added-ball group 1.
        self.assertEqual([int(numbers(row)[12]) for row in sections["add ball"]], [1, 1, 1, 1])
        self.assertEqual(list(SPOON_FOOD_BALLS), [19, 20, 21, 22])
        self.assertEqual((SPOON_DIP_BALL, SPOON_BITTEN_BALLS), (18, tuple(range(5, 19))))
        _, _, _, colors = indexed_bitmap(self.room.get("BMP", "KITCHEN"))
        empty = resting_3d_toy(self.game, colors, "Spoon", (500, 300), 1024, 768)
        full = resting_3d_toy(self.game, colors, "Spoon", (500, 300), 1024, 768, groups=(0, 1),
                              fills=dict.fromkeys(SPOON_FOOD_BALLS, FOOD_COLORS["Banana Food Jar"]))
        self.assertEqual(len(empty["points"]), 23)
        self.assertNotEqual(full["shapes"], empty["shapes"])

    def test_scripts_hold_the_bite_and_the_layered_eating_actions(self):
        module = PeFile(self.game / "Resource/BabyzRez.dll")
        specs = command_table(script_source(self.game))
        master = ScpFile(module.get("SCP", "BABY"), specs)
        sources = [("BABY", master), ("CU", ScpFile(module.get("SCP", "CU"), specs))]
        (prefix, start, end, frames), = chair_frames(sources, master, SPOON_GROUPS)
        self.assertEqual((prefix, start, end), ("spoon-bite-", 42, 42))
        self.assertEqual([frame for frame, *_ in frames], list(range(2563, 2582)))
        self.assertEqual(metascripts(sources, (464,)), {"464": [
            [["playAction2", 433, ["rand2", 1, 3]]],
            [["startBlockLoop1", ["rand2", 1, 2]], ["lookAtUserEarCock0"],
             ["playAction2", 433, ["rand2", 1, 2]], ["endBlock0"]],
            [["playAction2", 433, 1], ["startBlockLoop1", ["rand2", 1, 2]], ["lookAtRandomPt0"],
             ["playAction2", 433, ["rand2", 1, 2]], ["endBlock0"]]]})
        self.assertEqual(motion_frames(master.scripts[master.actions[433].scripts[0]]), list(range(2940, 2956)))
        # A bite from the hand plays action 344, the chomp alone (babyz/feeding.md#a-treat-from-the-hand).
        chomp = (0, (2420, 2421, 2422, 2423))
        chews = [(12, 2400), (12, 2405), (11, 2410), (11, 2400), (11, 2405), (11, 2410),
                 (8, 2405), (8, 2400), (8, 2410)]
        self.assertEqual(layered_actions(sources), {
            "bite": [(0, ((0, (2430, 2431, 2432, 2433)), chomp)), (0, ((0, (2434, 2435, 2436)), chomp))],
            "chew": [(count, ((1 if count == 8 else 2, tuple(range(slot, slot + 5))),)) for count, slot in chews],
            "swallow": [(13, ((2, (2440,)),))] * 2, "hand-bite": [(0, (chomp,))]})

    def test_food_closet_lists_the_spoon_first(self):
        order = catalogue_order(self.game)
        self.assertEqual(order[:6], FIRST_STEP)
        self.assertEqual(len(order), 12)
        ids = [next(record["id"] for record in catalogue(PeFile(self.game / "Resource/Toyz" / f"{toy}.toy"))
                    if record["flags"] & 0x8000) for toy in order]
        self.assertEqual(ids[:6], [10071, 10070, 10060, 10043, 10040, 10039])
        self.assertEqual(ids, sorted(ids, reverse=True))
        self.assertEqual(AWAY_OFFSET, 2)

    @unittest.skipUnless(NODE, "Node.js draws the converted Spoon")
    def test_the_held_spoon_projects_the_same_balls_as_its_prepared_poses(self):
        game = Path(GAME_DIR)
        _, _, _, colors = indexed_bitmap(PeFile(game / KITCHEN_MODULE).get("BMP", "KITCHEN"))
        view = spoon_view(game, colors, 400, 300, (200, 150),
                          {"banana-food-jar": FOOD_COLORS["Banana Food Jar"]}, live=True)
        spoon = ET.fromstring(view).find("./g")
        encoded = spoon.find("./g[@id='spoon-live']").get("data-model")
        script = """
import {spoonFrame} from %s;
import {drawBallModel} from %s;
let text = "";
for await (const chunk of process.stdin) text += chunk;
const model = JSON.parse(text), rest = {yaw: 0, rotationYZ: 0};
process.stdout.write(JSON.stringify({
  balls: drawBallModel(model).balls,
  empty: spoonFrame(model, rest, null, false),
  bitten: spoonFrame(model, rest, null, true),
  "full-banana-food-jar": spoonFrame(model, rest, "banana-food-jar", false),
  "full-treat": spoonFrame(model, rest, "cookie", false),
  turned: spoonFrame(model, {yaw: 30, rotationYZ: 6}, null, false).data,
  near: spoonFrame(model, {yaw: 30, rotationYZ: 6, distance: 16}, null, false).data
}));
"""
        module = json.dumps((ROOT / "web/babyz/spoon.mjs").as_uri())
        drawing = json.dumps((ROOT / "web/babyz/ball-model-drawing.mjs").as_uri())
        done = subprocess.run([NODE, "--input-type=module", "-e", script % (module, drawing)], input=encoded, cwd=ROOT,
                              capture_output=True, text=True, check=True, timeout=30)
        live = json.loads(done.stdout)
        poses = spoon.findall("./g[@data-spoon-pose]")
        self.assertEqual([node.get("data-spoon-pose") for node in poses], ["empty", "bitten", "full-banana-food-jar", "full-treat"])
        for node in poses:
            with self.subTest(pose=node.get("data-spoon-pose")):
                prepared = prepared_picture(ET.tostring(node, encoding="unicode"))
                self.assertEqual(prepared_picture(live[node.get("data-spoon-pose")]["markup"]), prepared)
        self.assertEqual(live["empty"]["data"]["drawRect"], spoon.get("data-draw-rect"))
        # A visible food pixel must be reachable inside the resting Spoon's input rectangle.
        # XBallz::HitTest tests in reverse draw order and excludes all four edges.
        left, top, right, bottom = map(int, spoon.get("data-draw-rect").split(","))
        empty = prepared_picture(live["empty"]["markup"])
        full = prepared_picture(live["full-banana-food-jar"]["markup"])
        hits = set()
        for point, color in full.items():
            x, y = map(int, point.split(","))
            if empty.get(point) == color or not (left <= x < right and top <= y < bottom):
                continue
            for index, bx, by, radius in reversed(live["balls"]):
                if abs(x - bx) < radius and abs(y - by) < radius:
                    hits.add(index)
                    break
        self.assertTrue(hits.intersection(range(19, 23)), hits)
        model = json.loads(encoded)

        def turned(index, depth):
            x, y, z = model["frame"][index][:3]
            x, y, z = x * 100 >> 8, y * 100 >> 8, z * depth >> 8
            x, z = rotate_pair(x, z, rotation_coefficients(30))
            y, z = rotate_pair(y, z, rotation_coefficients(6))
            y, _ = rotate_pair(y, z, rotation_coefficients(after_tilt(30)))
            return f"{x},{y}"

        # The projected length rounds to 26 at both 100 and 61. A hand 16 away therefore takes the Z
        # scale to 61 on the first pass and 37 on the second, leaving the other two axes at 100.
        self.assertEqual(model["scales"]["points"], 100)
        for name, index in (("hold", 2), ("mouth", 4), ("dip", 18)):
            self.assertEqual(live["empty"]["data"][name + "Ball"], spoon.get(f"data-{name}-ball"))
            self.assertEqual(live["turned"][name + "Ball"], turned(index, 100))
            self.assertEqual(live["near"][name + "Ball"], turned(index, 37))

    def test_eating_slots_name_recordings_of_the_baby_sound_library(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        entry = next(r for r in module.resources if (r.kind, r.name) == ("TXT", "CUSND"))
        _, rows = sound_paths(module, entry)
        self.assertEqual({slot: rows[slot].strip() for slot in (2400, 2404, 2420, 2423, 2430, 2433, 2440)}, {
            2400: "shared\\chewsoft01.wav", 2404: "shared\\chewsoft05.wav", 2420: "shared\\chomp01.wav",
            2423: "shared\\chomp04.wav", 2430: "shared\\spoonmouth01.wav", 2433: "shared\\spoonmouth04.wav",
            2440: "shared\\swallow01.wav"})
        waves = {r.name for r in PeFile(game / "Resource/Babyz2Snd.dll").resources if r.kind == "WAV"}
        self.assertLessEqual({"CHEWSOFT01", "CHOMP01", "SPOONMOUTH01", "SWALLOW01"}, waves)
