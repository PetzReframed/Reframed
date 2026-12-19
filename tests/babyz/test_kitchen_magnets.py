"""The Kitchen's saved letters, doll and plant on authored resources (babyz/kitchen.md)."""

from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, PeFile
from tests.babyz.test_kitchen_scene import COLORS, PROPS, filmstrip, module
from tests.babyz.test_nursery_props import bitmap
from tests.babyz.test_room_inventory import saved
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.kitchen_browser import write_kitchen_page
from tools.babyz.kitchen_preview import MAGNET_FILMSTRIPS, draw_layers, kitchen_layers
from tools.petz.assets.kinds.surface_maps import encode as surface_map


def magnet(letter, point, *, stuck=1, rect=(4, 5, 14, 11), kind=33):
    data = bytearray(saved(r"\Resource\Toyz\Kitchen Magnet.toy", "Kitchen Magnet", 7, rect))
    struct.pack_into("<5i", data, 0x2bc, kind, stuck, letter, *point)
    return data


class KitchenMagnetTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir(parents=True)
        module(self.toys / "Kitchen Magnet.toy", {
            name: (("RestingA", (0, 20, 10, 26), 30 + letter), ("Stuck", (2, 0, 8, 12), 40 + letter))
            for letter, name in enumerate(MAGNET_FILMSTRIPS)})
        room = self.root / "Resource/Area/Kitchen.env"
        room.parent.mkdir()
        resources = {("BMP", "KITCHEN"): bitmap(64, 48, [bytes(64)] * 48),
                     ("SRF", "KITCHEN"): surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8,
                                                       "lowest": [0] * 8})}
        for name, frames in PROPS.items():
            resources.update(filmstrip(name, frames))
        room.write_bytes(resource_pe(resources)[0])
        self.room = PeFile(room)

    def layers(self, data, larger=False):
        layers = kitchen_layers(self.root, self.room, COLORS, 64, 48, larger, saved=data)
        return [layer for layer in layers if layer["name"] not in PROPS]

    def test_attached_letters_keep_the_separate_draw_point_and_loose_letters_keep_the_rectangle(self):
        # On the refrigerator, including the top left, and on the freezer just above it. The other B is loose.
        data = (magnet(0, (20, 22), stuck=-1) + magnet(1, (20, 22), stuck=0) +
                magnet(2, (24, 21)) + magnet(0, (29, 30)))
        layers = self.layers(data)
        self.assertEqual([(layer["name"], layer["rect"], layer["fridge"]) for layer in layers], [
            ("KITCHEN_MAGNET_B2", (4, 5, 14, 11), False), ("KITCHEN_MAGNET_A", (21, 15, 27, 27), False),
            ("KITCHEN_MAGNET_B1", (17, 16, 23, 28), True), ("KITCHEN_MAGNET_B1", (26, 24, 32, 36), True)])
        pixels = bytearray(64 * 48)
        draw_layers(pixels, 64, 48, layers)
        self.assertEqual([pixels[y * 64 + x] for x, y in ((8, 7), (25, 16), (17, 16), (31, 35))], [31, 42, 40, 40])

    def test_only_the_refrigerator_letters_disappear_when_the_door_opens(self):
        host = self.root / "host.lkv"
        # The loose magnet's rectangle also lies on the door. Only the attached one follows the door.
        host.write_bytes(magnet(4, (24, 26)) + magnet(3, (26, 20)) +
                         magnet(0, (0, 0), stuck=0, rect=(20, 23, 30, 29)))
        page = self.root / "kitchen.html"
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value='<section id="pose"></section>'),
              patch("tools.babyz.kitchen_browser.layers_image", return_value="") as magnets,
              patch("tools.babyz.kitchen_browser.draw_layers", wraps=draw_layers) as drawn):
            write_kitchen_page(self.root, page, toy_placements=host)
        self.assertEqual([layer["name"] for layer in magnets.call_args.args[0]], ["KITCHEN_MAGNET_Z"])
        self.assertEqual(magnets.call_args.args[4], ' data-fridge-shown="shut"')
        self.assertEqual([layer["name"] for layer in drawn.call_args.args[3]], ["KITCHEN_MAGNET_Y", "KITCHEN_MAGNET_B1"])

    def test_empty_host_skips_first_fill_and_bad_letters_do_not_alias_a_valid_filmstrip(self):
        module(self.toys / "Yellow Flowers Plant.toy", {"PLANT_X2": (("RestingA", (0, 0, 6, 20), 22),)})
        self.assertEqual(self.layers(b"", larger=True), [])
        bad = magnet(4, (23, 26), kind=0) + magnet(-1, (23, 26)) + magnet(5, (23, 26))
        self.assertEqual(self.layers(bad), [])
        with self.assertRaisesRegex(AssetError, "Incomplete Kitchen AlpoInfo record"):
            self.layers(bad[:-1])

    def test_saved_plant_and_doll_replace_the_first_fill_but_the_chair_still_enters(self):
        module(self.toys / "Yellow Flowers Plant.toy", {"PLANT_X2": (("RestingA", (0, 0, 6, 20), 22),)})
        module(self.toys / "High Chair.toy", {"HIGHCHAIR_X1": (("RestingA", (0, 0, 20, 40), 51),),
                                              "HIGHCHAIR_TRAY_X1": (("RestingA", (0, 0, 12, 4), 53),)})
        data = bytearray()
        for name, rect in (("Yellow Flowers Plant", (10, 11, 16, 31)), ("Pink Rag Doll", (20, 19, 41, 30)),
                           ("Yellow Flowers Plant", (2, 13, 2, 13)), ("Milk Bottle", (0, 0, 0, 0)),
                           ("Cracker Box", (0, 0, 0, 0))):
            data += saved(rf"\Resource\Toyz\{name}.toy", name, 2, rect)
            if name != "Yellow Flowers Plant":
                (self.toys / f"{name}.toy").touch()
        doll = {"rect": (20, 19, 41, 30), "shapes": "", "origin": (30, 24)}
        with patch("tools.babyz.kitchen_preview.resting_3d_toy", return_value=doll) as render:
            layers = self.layers(data)
        render.assert_called_once_with(self.root, COLORS, "Pink Rag Doll", (30, 24), 64, 48)
        self.assertEqual([(layer["name"], layer["rect"]) for layer in layers], [
            ("Yellow Flowers Plant", (0, 3, 6, 23)), ("Pink Rag Doll", (20, 19, 41, 30)),
            ("Yellow Flowers Plant", (10, 11, 16, 31)), ("High Chair", (573, 401, 593, 441))])
