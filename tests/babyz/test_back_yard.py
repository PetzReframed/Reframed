"""The Back Yard's outdoor recordings on the prepared pages from authored resources: the recordings of the room's
sound list by kind, the listeners that play them at their pans and stop them, and the module that chooses them
(tools/babyz/back_yard.py, babyz/rooms.md#the-outdoor-recordings)."""

from base64 import b64encode
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile
from server.petz.audio import decode_wave
from tests.babyz.test_kitchen_scene import filmstrip
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import bitmap, doll_skeleton
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import END, START, descriptors, fixture
from tools.babyz import back_yard
from tools.babyz.baby_model import unpack_frame
from tools.babyz.bunny import bunny_form
from tools.babyz.page_modules import BUNNY_MODULE, HOUSE_MODULES, bare_name, inline_module
from tools.babyz.room_browser import BUNNY_INSTRUCTIONS, YARD_INSTRUCTIONS, write_room_page
from tools.petz.assets.kinds.surface_maps import encode as surface_map

POSE = '<section id="pose"></section>'
# The slots that Area_BackYard::RunUpdate plays, after the 259 that every room's list shares.
SLOTS = range(259, 295)


def recording(slot: int) -> bytes:
    """The authored recording of a slot: two samples of its own."""
    return pcm_clip(bytes([slot - 259, 40]))


class BackYardTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Resource/Area").mkdir(parents=True)
        (self.root / "Resource/Toyz").mkdir()
        self.write_room()

    def write_room(self, sounds=True) -> None:
        """A 16 by 8 Back Yard with its Dino and, with `sounds`, the room's sound list, whose slots 259 to 294 name
        recordings of the module."""
        surface = surface_map({"cellSize": 8, "materials": ["00"], "horizon": [6, 2], "lowest": [0, 0]})
        entries = {("BMP", "BACKYARD"): bitmap(16, 8, [bytes(16)] * 8), ("SRF", "BACKYARD"): surface,
                   **filmstrip("BACKYARD_DINO", (("Dino", (2, 2, 6, 6), 9),))}
        if sounds:
            rows = ["Sounds root path=.", *(f"Shared{slot}.wav" for slot in range(259)),
                    *(rf"Art\Sprites\Area\BackYard\Sounds\Env_slot{slot}.wav" for slot in SLOTS), ""]
            entries["TXT", back_yard.SOUND_LIST] = "\r\n".join(rows).encode()
            for slot in SLOTS:
                entries["WAV", f"ENV_SLOT{slot}"] = recording(slot)
        path = self.root / "Resource/Area/Back Yard.env"
        path.write_bytes(resource_pe(entries)[0])
        self.room = PeFile(path)

    def page(self, output: Path | None, **options) -> None:
        with patch("tools.babyz.room_browser.entry_pose_view", return_value=POSE):
            write_room_page(self.root, "Back Yard", output, **options)

    def test_the_yard_plays_the_recordings_of_its_slots_by_kind_through_the_pages_player(self):
        scripts = back_yard.back_yard_scripts(self.room, "1033")
        sounds = json.loads(re.search(r'<script type="application/json" id="back-yard-audio">(.*?)</script>',
                                      scripts)[1])
        # The 13 and the 5 birds, the six barks, the frogs, the insects, the wind, the chainsaw, the hammering, the
        # lawnmower, the plane and the sprinkler by slot of the list: clip k is the recording of slot 259 + k.
        self.assertIs(sounds.pop("areaSound"), True)
        self.assertEqual({key: value for key, value in sounds.items() if key != "clips"},
                         {"birds": list(range(13)), "other-birds": list(range(13, 18)), "barks": list(range(18, 24)),
                          "frogs": [24], "insects": [25, 26], "wind": [27, 28], "chainsaw": [29],
                          "hammering": [30, 31, 32], "lawnmower": [33], "plane": [34], "sprinkler": [35]})
        waves = [b64encode(decode_wave(recording(slot))[1]).decode("ascii") for slot in SLOTS]
        self.assertEqual(sounds["clips"], [f"data:audio/wav;base64,{wave}" for wave in waves])
        # A keyboard press or pointer release unlocks the same context. The listeners play each recording
        # at its channels' gains, hand it to the module and stop the yard's recordings as the player leaves.
        for line in ("let yardAudio = null;",
                     "function unlockYardAudio() {",
                     "  (yardAudio ??= new AudioContext()).resume();",
                     'document.addEventListener("pointerup", unlockYardAudio, {capture: true});',
                     'document.addEventListener("keydown", unlockYardAudio, {capture: true});',
                     "  if (!yardAudio) return;",
                     'document.addEventListener("babyz-back-yard-sound", event => {',
                     '  const audio = playFoley(yardSounds, event.detail.action, event.detail.index, "area");',
                     "    source.connect(new GainNode(yardAudio, {gain})).connect(merger, 0, channel));",
                     '  audio.addEventListener("ended", () => hushYardRecording(audio));',
                     "  event.detail.recording = audio;",
                     'document.addEventListener("babyz-back-yard-quiet", () => {',
                     "  for (const audio of [...yardRecordings.keys()]) hushYardRecording(audio);"):
            self.assertEqual(scripts.count(line + "\n"), 1, line)
        # The module comes last and imports the bunny by its name in the page's import map.
        module = inline_module(back_yard.WEB / "back-yard.mjs")
        self.assertTrue(scripts.endswith(module))
        self.assertIn('from "babyz-module/babyz/bunny.mjs"', module)
        # Without the list the yard has nothing to play.
        self.write_room(sounds=False)
        self.assertEqual(back_yard.back_yard_scripts(self.room, "1033"), "")

    def test_the_back_yard_pages_carry_the_recordings_and_the_module_after_the_pages_player(self):
        output = self.root / "back-yard.html"
        self.page(output)
        html = output.read_text(encoding="utf-8")
        self.assertIn(YARD_INSTRUCTIONS, html)
        self.assertEqual(html.count("<img data-slide-front "), 1)
        # The recordings, the listeners and the module follow the page's script, whose playFoley they use, once each.
        places = [html.index(text) for text in ("function playFoley(", 'id="back-yard-audio"',
                                                'document.addEventListener("babyz-back-yard-sound"',
                                                "export function bindBackYard(")]
        self.assertEqual(places, sorted(places))
        self.assertEqual(html.count("export function bindBackYard("), 1)
        # The house page's Back Yard carries the same scripts and sentence.
        rooms = []
        self.page(None, house=rooms, pose_view=POSE)
        self.assertEqual(rooms[0].parts.scripts.count(back_yard.back_yard_scripts(self.room, "1033")), 1)
        self.assertIn(YARD_INSTRUCTIONS, rooms[0].parts.instructions)
        # The hosted page keeps the recordings as files, and the module as a file whose import names the bunny's
        # file.
        site = self.root / "back-yard"
        self.page(site, hosted=True)
        hosted = (site / "index.html").read_text(encoding="utf-8")
        clips = json.loads(re.search(r'id="back-yard-audio">(.*?)</script>', hosted)[1])["clips"]
        self.assertEqual(len(clips), len(SLOTS))
        for clip in clips:
            self.assertRegex(clip, r"^\./assets/[0-9a-f]{64}\.(wav|flac)$")
            self.assertTrue((site / clip).is_file(), clip)
        module, = [path for path in (site / "assets").glob("*.mjs")
                   if "export function bindBackYard(" in path.read_text(encoding="utf-8")]
        self.assertIn(f'<script type="module" src="./assets/{module.name}"></script>', hosted)
        bunny = re.search(r'from "\./([0-9a-f]{64}\.mjs)"', module.read_text(encoding="utf-8"))[1]
        self.assertIn("export function bindBunny(", (site / "assets" / bunny).read_text(encoding="utf-8"))

    def test_bunny_model_in_a_room_and_in_the_house_even_without_the_recordings(self):
        self.write_room(sounds=False)
        # Two frames in the second group of a four-ball skeleton. Only the second is used.
        header, group = doll_skeleton(((0, 0, 0, 0, 0),) * 4, ((0, 0, -4, 0, 0),) * 4)
        appearance = (b"[Num Ballz]\n4\n[Species]\n0\n[Default Scales]\n75\n75\n"
                      b"[Key Balls]\n0\n1\n2\n-1\n-1\n-1\n-1\n-1\n-1\n3\n-1\n-1\n0\n"
                      b"[Ballz Info]\n" + b"10 244 -1 0 -1 0 0 -1\n" * 4 +
                      b"[Linez]\n0 1 1 -1 -1 -1 90 90\n1 2 1 -1 244 244 90 90\n")
        entries = {("LNZ", "BUNNY"): appearance, ("BHD", "BUNNY"): header, ("BDT", "BUNNY1"): group,
                   ("SCP", "BUNNY"): bytes(fixture([[START, 2, END]]))}
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(entries)[0])
        (self.root / "Babyz.exe").write_bytes(descriptors())
        (self.root / "Resource/Toyz/Bunny.toy").write_bytes(resource_pe({("TXT", "AUTHORED"): b"toy"})[0])
        actions = {"start": 79, "actions": {2: [60, 60]}, "transitions": [], "scripts": {"2": [[2]]}}
        output, rooms = self.root / "visits.html", []
        with patch("tools.babyz.bunny.bunny_actions", return_value=actions):
            self.page(output)
            self.page(None, house=rooms, pose_view=POSE)
        html = output.read_text(encoding="utf-8")
        self.assertIn(bare_name(BUNNY_MODULE), html)
        self.assertIn(BUNNY_MODULE, HOUSE_MODULES)
        self.assertIn(BUNNY_INSTRUCTIONS, html)
        self.assertNotIn(YARD_INSTRUCTIONS, html)
        parts = rooms[0].parts
        self.assertIn(BUNNY_INSTRUCTIONS, parts.instructions)
        for page in (html, parts.scene + parts.data + parts.scripts):
            self.assertNotIn("unlockYardAudio", page)
            self.assertEqual(page.count('id="yard-bunny"'), 1)
            self.assertEqual(page.count('id="yard-bunny-model"'), 1)
            self.assertEqual(page.count("export function bindBackYard("), 1)
            form = json.loads(re.search(r'id="yard-bunny-model">(.*?)</script>', page)[1])
            self.assertEqual((form["glue"], form["belly"]), (1, 3))
            self.assertEqual(form["eyes"], [])
            self.assertNotIn("lidColors", form)
            self.assertEqual([line["outline"] for line in form["lines"]], [-1, 0])
            self.assertTrue(form["outline"] and form["drawLinesBeforeBalls"])
            self.assertEqual(list(form["frames"]), ["2"])
            self.assertEqual(unpack_frame(form["frames"]["2"]["frame"], 4)[0][:3], [0, 0, -4])

        # The same skeleton with both eye pairs gets its upper and lower lids from the room palette.
        entries["LNZ", "BUNNY"] += b"[Eyes]\n0,1\n2,3\n[256 Eyelid Color]\n62\n"
        module = self.root / "Resource/BabyzRez.dll"
        module.write_bytes(resource_pe(entries)[0])
        colors = [f"#{i:06x}" for i in range(256)]
        form = bunny_form(PeFile(module), colors, actions)
        self.assertEqual(form["lidColors"], {"upper": colors[62], "skin": colors[10], "left": 1})

    def test_a_back_yard_without_its_sound_list_carries_no_recordings(self):
        self.write_room(sounds=False)
        output = self.root / "back-yard.html"
        self.page(output)
        html = output.read_text(encoding="utf-8")
        for text in ('id="back-yard-audio"', "unlockYardAudio", "export function bindBackYard(", YARD_INSTRUCTIONS):
            self.assertNotIn(text, html)


if __name__ == "__main__":
    unittest.main()
