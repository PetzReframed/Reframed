"""The Family Room's fireplace on the room page from authored resources: the fire's frames and groups, the switch's
frame and rectangle, the fire's sounds and the module that lights the fire and puts it out (tools/babyz/fireplace.py,
babyz/rooms.md#the-fireplace)."""

import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, PeFile
from tests.babyz.test_kitchen_scene import filmstrip
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import bitmap
from tests.babyz.test_room_scenes import COLORS, FAMILY_ROOM
from tests.babyz.test_room_toys import Tags
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz import fireplace, room_browser
from tools.babyz.page_modules import inline_module
from tools.babyz.room_browser import FIRE_INSTRUCTIONS, write_room_page
from tools.petz.assets.kinds.surface_maps import encode as surface_map

POSE = '<section id="pose"></section>'
# The fire's groups in the installed order, each frame in its own palette color: FireA, FireOn and FireOff of two
# frames, FireB and FireNormal of one. Flag 2 starts a group and flag 4 ends it.
FIRE = (("FireA", (20, 2, 30, 8), 2, 2), ("", (20, 2, 30, 8), 3, 4), ("FireB", (20, 2, 30, 8), 4, 6),
        ("FireOn", (20, 3, 30, 8), 5, 2), ("", (20, 3, 30, 8), 6, 4), ("FireOff", (20, 3, 30, 8), 7, 2),
        ("", (20, 4, 30, 8), 8, 4), ("FireNormal", (20, 4, 30, 8), 13, 6))
GROUPS = "FireA,0,2;FireB,2,1;FireOn,3,2;FireOff,5,2;FireNormal,7,1"
# The fire's sound list: the lighting, the hiss, three crackles, the hiss fading out and three clicks of the switch.
RECORDINGS = ("light", "hiss", "crackle1", "crackle2", "crackle3", "fade", "click1", "click2", "click3")


class FireplaceTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Resource/Area").mkdir(parents=True)
        (self.root / "Resource/Toyz").mkdir()
        self.write_room()

    def write_room(self, fire=FIRE, sounds=True) -> None:
        """A 64 by 48 Family Room with its props, the fire `fire`, the switch and, with `sounds`, the fire's list and
        its recordings."""
        entries = {("BMP", "FAMILYROOM"): bitmap(64, 48, [bytes(64)] * 48),
                   ("SRF", "FAMILYROOM"): surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8,
                                                       "lowest": [0] * 8})}
        for name, frames in {**FAMILY_ROOM, fireplace.FIRE: fire}.items():
            entries.update(filmstrip(name, frames))
        if sounds:
            rows = ["Sounds root path=.", *(f"{name}.wav" for name in RECORDINGS), ""]
            entries["TXT", fireplace.SOUND_LIST] = "\r\n".join(rows).encode()
            for number, name in enumerate(RECORDINGS):
                entries["WAV", name.upper()] = pcm_clip(bytes([number, 40]))
        path = self.root / "Resource/Area/Family Room.env"
        path.write_bytes(resource_pe(entries)[0])
        self.room = PeFile(path)

    def page(self, output: Path, **options) -> list[str]:
        """Write the Family Room's page and answer the layers its one image above the backdrop draws."""
        drawn = []
        draw = room_browser.draw_layers

        def record(indices, width, height, layers):
            drawn.extend(layer["name"] for layer in layers)
            draw(indices, width, height, layers)

        with (patch("tools.babyz.room_browser.entry_pose_view", return_value=POSE),
              patch("tools.babyz.room_browser.larger_layout", return_value=False),
              patch("tools.babyz.room_browser.draw_layers", side_effect=record)):
            write_room_page(self.root, "Family Room", output, **options)
        return drawn

    def test_the_fire_rests_in_fire_normal_with_the_switch_off_and_the_fires_groups_and_sounds(self):
        layer, scripts = fireplace.fireplace_view(self.room, COLORS, 64, 48, "1033")
        # The groups by first frame and count, and the switch's rectangle, Key_State1's bounds.
        self.assertTrue(layer.startswith(f'<svg class="fireplace" id="family-room-fire" viewBox="0 0 64 48" '
                                         f'aria-hidden="true" data-fire-groups="{GROUPS}" data-switch="14,1,17,4">'))
        tags = Tags(layer).tags
        # Every frame at its own bounds, FireNormal's alone shown, then the switch's frame, hidden in state 0.
        self.assertEqual([(attrs["data-fire-frame"], attrs["x"], attrs["y"], attrs["width"], attrs["height"],
                           attrs.get("display")) for tag, attrs in tags if "data-fire-frame" in attrs],
                         [(str(index), "20", str(top), "10", str(8 - top), None if label == "FireNormal" else "none")
                          for index, (label, (_, top, _, _), *_) in enumerate(FIRE)])
        self.assertEqual([(attrs["data-switch-frame"], attrs["x"], attrs["y"], attrs["width"], attrs["height"],
                           attrs["display"]) for tag, attrs in tags if "data-switch-frame" in attrs],
                         [("Key_State1", "14", "1", "3", "3", "none")])
        self.assertEqual(len({attrs["href"] for tag, attrs in tags if tag == "image"}), len(FIRE) + 1)
        # The lighting, the hiss, the crackles, the fading hiss and the switch's clicks, by slot of the list.
        sounds = json.loads(re.search(r'<script type="application/json" id="fireplace-audio">(.*?)</script>',
                                      scripts)[1])
        self.assertIs(sounds.pop("areaSound"), True)
        self.assertEqual({key: value for key, value in sounds.items() if key != "clips"},
                         {"light": [0], "hiss": [1], "crackle": [2, 3, 4], "fade": [5], "switch": [6, 7, 8]})
        self.assertEqual(len(sounds["clips"]), len(RECORDINGS))
        # The listeners play the module's requests through playFoley, loop the hiss and stop it or every recording.
        for line in ('document.addEventListener("babyz-fireplace-sound", event => {',
                     "  const audio = playFoley(fireSounds, event.detail.action, event.detail.index);",
                     "  audio.loop = event.detail.loop;", "  if (audio.loop) fireHiss = audio;",
                     'document.addEventListener("babyz-fireplace-hush", () => {',
                     'document.addEventListener("babyz-fireplace-quiet", () => {'):
            self.assertEqual(scripts.count(line + "\n"), 1, line)
        # The module comes last and imports the shared closet by its name in the page's import map.
        module = inline_module(fireplace.WEB / "fireplace.mjs")
        self.assertTrue(scripts.endswith(module))
        self.assertIn('from "babyz-module/babyz/closet.mjs"', module)
        # Without the list the fire plays nothing.
        self.write_room(sounds=False)
        scripts = fireplace.fireplace_view(self.room, COLORS, 64, 48, "1033")[1]
        self.assertEqual(json.loads(re.search(r'id="fireplace-audio">(.*?)</script>', scripts)[1]), {})

    def test_a_fire_without_one_of_its_groups_is_refused(self):
        self.write_room(fire=FIRE[:5] + FIRE[7:])
        with self.assertRaisesRegex(AssetError, "FAMILYROOM_FIRE has no FireOff frame"):
            fireplace.fireplace_view(self.room, COLORS, 64, 48, "1033")

    def test_the_family_room_page_draws_the_fire_and_its_switch_above_the_room_and_hosts_their_files(self):
        output = self.root / "family-room.html"
        drawn = self.page(output)
        html = output.read_text(encoding="utf-8")
        # The fire leaves the room's image and draws above it with the switch, below the baby.
        self.assertNotIn(fireplace.FIRE, drawn)
        self.assertNotIn("FAMILYROOM_WIND", drawn)
        self.assertIn('data-nursery-window="FAMILYROOM_WIND"', html)
        self.assertEqual(html.count('id="family-room-fire"'), 1)
        self.assertLess(html.index('<img style="inset:0;width:100%;height:100%"'), html.index('class="fireplace"'))
        self.assertLess(html.index('class="fireplace"'), html.index('aria-label="Baby in the Family Room"'))
        self.assertIn(".scene .fireplace", html)
        self.assertIn(FIRE_INSTRUCTIONS, html)
        # The sounds and the module follow the page's script, whose playFoley they use, once each.
        places = [html.index(text) for text in ("function playFoley(", 'id="fireplace-audio"',
                                                'document.addEventListener("babyz-fireplace-sound"',
                                                "export function bindFireplace(")]
        self.assertEqual(places, sorted(places))
        self.assertEqual(html.count("export function bindFireplace("), 1)
        # The hosted page keeps the frames and the recordings as files, and the module as a file whose import names
        # the closet's file.
        site = self.root / "family-room"
        self.page(site, hosted=True)
        hosted = (site / "index.html").read_text(encoding="utf-8")
        fire = re.search(r'<svg class="fireplace".*?</svg>', hosted, re.DOTALL)[0]
        self.assertNotIn("data:", fire)
        pictures = re.findall(r'href="\./assets/([0-9a-f]{64}\.png)"', fire)
        self.assertEqual(len(pictures), len(FIRE) + 1)
        self.assertTrue(all((site / "assets" / picture).is_file() for picture in pictures))
        clips = json.loads(re.search(r'id="fireplace-audio">(.*?)</script>', hosted)[1])["clips"]
        self.assertEqual(len(clips), len(RECORDINGS))
        for clip in clips:
            self.assertRegex(clip, r"^\./assets/[0-9a-f]{64}\.(wav|flac)$")
            self.assertTrue((site / clip).is_file(), clip)
        module, = [path for path in (site / "assets").glob("*.mjs")
                   if "export function bindFireplace(" in path.read_text(encoding="utf-8")]
        self.assertIn(f'<script type="module" src="./assets/{module.name}"></script>', hosted)
        closet = re.search(r'from "\./([0-9a-f]{64}\.mjs)"', module.read_text(encoding="utf-8"))[1]
        self.assertIn("export function roomPoint(", (site / "assets" / closet).read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
