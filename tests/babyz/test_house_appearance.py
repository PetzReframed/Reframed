"""A stock house shares one animation between the original adoption choices."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import PeFile
from tests.babyz.clothing_fixture import HAT, write_garment
from tests.babyz.test_baby_drawing import COLORS, CU, HEAD, MASTER, write_baby
from tests.babyz.test_face_layers import write_layer_frames
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.adoption import APPEARANCES, AdoptionCode
from tools.babyz.adoption_variants import adoption_projections, adoption_variants
from tools.babyz.baby_model import house_appearances, live_frames, pack_layer, unpack_frame
from tools.babyz.entry_animation import frame_poses
from tools.babyz.pose_preview import entry_pose_view


class HouseAppearanceTests(unittest.TestCase):
    def test_seeded_choices_share_letter_draws_and_count_even_a_single_texture_choice(self):
        # The head and body change together. The added ball stays with the stock hairstyle.
        data = CU + b"""[Paint Ballz]
#3.F
#2.E
#1.D
##
#2
#1
##
[Texture List]
#1
##
[256 Eyelid Color]
#2.W
47
#1.X
48
##
[Color Info Override]
#2.W
0, 42
1, 42
13, 19
#1.X
0, 43
1, 43
##
[Ball Size Override]
#3
10, 12
#2
10, -1
#1
##
[Outline Color Override]
#2
4, 134
5, 134
#1
##
"""
        self.assertEqual(adoption_variants(data, 13, len(COLORS)), [
            ["W", "upper", [], [48, 47]], ["W", "fill", [0, 1], [43, 42]],
            [2, "size", [10], [4, -1, 12]], [3, "outlineColor", [4, 5], [244, 134]],
        ])

    def test_unsupported_variations_leave_the_prepared_house_appearance_intact(self):
        for rows in (b"#2\n0, 42\n##", b"#2\n0, 256\n#1\n##", b"#2.1\n0, 42\n#1\n##",
                     b"#2\n0, 42\n#1\n##\n#2\n0, 43\n#1\n##"):
            with self.subTest(rows=rows):
                self.assertEqual(adoption_variants(CU + b"[Color Info Override]\n" + rows, 13, len(COLORS)), [])

    def test_projection_only_compiles_one_final_draw_for_one_base_ball(self):
        rows = b"#3\n0, 12, 0\n#2\n0, 12, 50\n#1\n0, 12, 100\n##"
        for branch in (rows + b"\n0, 3, 50", rows.replace(b"12, 0", b"13, 0"),
                       rows.replace(b"12, 0", b"11, 0"), rows.replace(b"#3", b"#3.W"),
                       b"#1\n0, 2, 50\n##\n" + rows):
            with self.subTest(branch=branch):
                self.assertIsNone(adoption_projections(MASTER + branch, 13))

    def test_projected_frames_restore_the_original_point_and_can_clear_one_layer_move(self):
        with TemporaryDirectory() as temp:
            path = write_layer_frames(Path(temp))
            module = PeFile(path)
            parts = {(r.kind, r.name): module.get(r.kind, r.name) for r in module.resources}
            # The fixed projection to an added ball stays in every branch.
            rows = b"0, 13, 250\n#3\n0, 12, 0\n#2\n0, 12, 50\n#1\n0, 12, 100\n##"
            parts["LNZ", "BABYMASTER"] = MASTER.replace(b"0, 12, 50", rows) + HEAD
            for name in APPEARANCES:
                parts["LNZ", name] = CU + b"[256 Eyelid Color]\n41\n"
            path.write_bytes(resource_pe(parts)[0])
            module = PeFile(path)
            pose, = frame_poses(module, [1])
            stock = live_frames(module, COLORS, {1: pose})
            candidate = {"frames": [1], "poses": [pose], "layerPoses": {"face": [(1, (2, 3))]}}
            house = house_appearances(module, COLORS, candidate, stock)

        # Frame 2 moves ball 12 by eight before projection. Frame 3 only moves other balls.
        self.assertEqual(house["positions"], {"1": {12: [30, 44, 10]}})
        self.assertEqual(house["layers"]["1:2"], pack_layer([(12, 4, 0, 0)]))
        self.assertIn("1:3", house["layers"])
        self.assertEqual(house["projection"], {"ball": 12, "choices": [
            {"positions": {"1": [60, 40, 0]}, "layers": {"1:2": pack_layer([(12, 8, 0, 0)])}},
            None,
            {"positions": {"1": [0, 48, 20]}, "layers": {"1:2": None}},
        ]})

    def test_the_stock_choices_share_projected_positions_and_keep_their_own_materials(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            write_baby(root)
            path = root / "Resource/BabyzRez.dll"
            module = PeFile(path)
            parts = {(r.kind, r.name): module.get(r.kind, r.name) for r in module.resources}
            # The unseeded CU form skips the variation. Each seeded form projects ball 12 halfway to ball 0.
            parts["LNZ", "BABYMASTER"] = MASTER.replace(b"0, 12, 50", b"#1\n0, 12, 50\n##") + HEAD
            for index, name in enumerate(APPEARANCES):
                parts["LNZ", name] = CU + (f"[256 Eyelid Color]\n41\n[Color Info Override]\n1, {80 + index}\n"
                                           "[Ball Size Override]\n1, 4\n"
                                           "[Outline Color Override]\n#2\n4, 134\n5, 134\n#1\n##\n").encode("ascii")
            path.write_bytes(resource_pe(parts)[0])
            (root / "baby.dat").write_bytes(b"")

            def model(**options):
                page = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True, live=True, **options)
                return json.loads(page.split('id="baby-live">', 1)[1].split("</script>", 1)[0])

            original = model()
            house = model(stock_house=True)
            adopted = model(adoption=AdoptionCode(APPEARANCES[0], 1, (), 50, False))

            write_garment(root, "Party Hat", "Clot_Hat", "Hat", **HAT)
            room = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True, live=True,
                                   table=True, stock_house=True)
            self.assertTrue('id="babyz-wardrobe"' in room, "The stock house needs the catalog to read imported outfits")
            catalog = json.loads(room.split('id="babyz-wardrobe">', 1)[1].split("</script>", 1)[0])
            self.assertEqual(catalog["Party Hat"]["art"], "Clot_Hat")

        choices = house.pop("appearances")
        self.assertEqual(house, original)
        self.assertNotIn("appearances", adopted)
        self.assertNotIn("projection", choices)
        self.assertEqual(list(choices["forms"]), list(APPEARANCES))
        self.assertEqual(choices["positions"], {"0": {"12": [30, 44, 10]}})
        self.assertEqual(unpack_frame(original["frames"]["0"]["frame"], 13)[12][:3], [60, 40, 0])
        self.assertEqual(unpack_frame(adopted["frames"]["0"]["frame"], 13)[12][:3], [30, 44, 10])
        for index, choice in enumerate(choices["forms"].values()):
            self.assertNotIn("frames", choice["form"])
            self.assertNotIn("palette", choice["form"])
            self.assertEqual(choice["form"]["balls"][1]["diameter"], 36)
            self.assertEqual(choice["sizeDifferences"][1], 4)
            self.assertEqual(choice["variants"], [[0, "outlineColor", [4, 5], [244, 134]]])
            self.assertEqual(choice["headBall"], 1)
            self.assertEqual(choice["lids"], {"upper": COLORS[41], "skin": COLORS[80 + index], "left": 3})
        self.assertEqual(choices["forms"][APPEARANCES[0]]["form"]["balls"], adopted["balls"])
