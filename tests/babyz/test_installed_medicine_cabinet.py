"""Compare the medicine cabinet and its toys with a supplied Babyz installation (babyz/rooms.md#the-medicine-cabinet,
babyz/toys.md#the-towel, babyz/toys.md#the-blue-brush, babyz/toys.md#the-thermometer,
babyz/toys.md#the-medicine-bottle).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_medicine_cabinet`. Each case compares the
bytes at the addresses the pages cite, so a different build fails instead of passing silently. Nothing is written to
the installation.
"""
import json
import os
from pathlib import Path, PureWindowsPath
import re
import struct
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.babyz.closet import CLOSETS, closet_buttons, closet_entries, door_closets, door_regions, scroll_limit
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_browser import (BOTTLE_INSTRUCTIONS, BRUSH_INSTRUCTIONS, CABINET_INSTRUCTIONS,
                                      write_room_page)
from tools.babyz.room_inventory import catalogue, sound_paths

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
EXE_BASE = 0x400000
# The cabinet's frames in the Clothes Closet's module. MedCab_State1, the doors' frame, has EntireArea's rectangle.
FRAMES = {"CabClosed": (37, 249, 265, 327), "EntireArea": (37, 249, 290, 327), "MedCab_State1": (37, 249, 290, 327)}
# Each toy's LoadInfo ID and flags, which hold the cabinet's category 0x4000, its filmstrip and its resting frame.
TOYS = {"Towel": (10073, 0x4003, "TOWEL_X1", "RestingA"), "Thermometer": (10072, 0x4003, "THERMOMETER_X1", "RestingA"),
        "Medicine Bottle": (10042, 0x4003, "MEDBOTTLE_X1", "RestingCapOn"),
        "Blue Brush": (10010, 0x4003, "BRUS_D1", "RestingA")}
# The Medicine Bottle's module, by RVA.
BOTTLE_CODE = (
    # GetHoldMagic, whole: (300, 300).
    (0x1210, "8b442404b92c0100008bd18908895004c20400"),
    # RunUpdate, whole: ToySprite::RunUpdate, then byte 0x4528 takes byte 0x3dac.
    (0x12a0, "568bf1ff15583400108a865c0200008886d80900005ec3"),
)
BOTTLE_STRINGS = {0x843c: "\\Resource\\Toyz\\Medicine Dropper.toy", 0x8474: "GrabbedCapOff", 0x8484: "GrabbedCapOn",
                  0x8494: "RestingCapOff", 0x84a4: "RestingCapOn", 0x84b4: "DroppedCapOff", 0x84c4: "DroppedCapOn"}
# Each toy's own sound list.
SOUND_LISTS = {
    "Towel": ("SOUNDS_TOWEL_X1", [*(f"toweldrop{n}.wav" for n in range(1, 6)),
                                  *(f"towelwipe{n}.wav" for n in range(1, 7))]),
    "Blue Brush": ("SOUNDS_BRUS_D1", [f"tbrush{n}.wav" for n in range(1, 5)]),
    "Thermometer": ("SOUNDS_THERMOMETER_X1", ["thermbeep.wav"]),
}


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the medicine cabinet.")
class InstalledMedicineCabinetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.room = PeFile(cls.game / "Resource/Area/Clothes Closet.env")

    @staticmethod
    def code(module: PeFile, rva: int, size: int) -> bytes:
        offset = module.rva_offset(rva, size)
        return module.data[offset:offset + size]

    def test_frames_door_regions_buttons_and_catalogue(self):
        closet = CLOSETS["medicine-cabinet"]
        frames = frames_of(self.room, closet.filmstrip)
        self.assertEqual({name: bounds(frames[named_frame(frames, closet.filmstrip, name)]) for name in FRAMES}, FRAMES)
        self.assertEqual(door_closets("Clothes Closet", self.room), [closet.filmstrip])
        # Open, a press in the left or the right seventh of the doors' width, 253 // 7 = 36, shuts them.
        self.assertEqual(door_regions(FRAMES["MedCab_State1"]),
                         (FRAMES["MedCab_State1"], ((37, 249, 73, 327), (254, 249, 290, 327))))
        # The room gives the cabinet's buttons no inset (RVA 0x371a).
        self.assertEqual(self.code(self.room, 0x371a, 16).hex(), "55555555555555555555ff90f4030000")
        buttons = closet_buttons(self.room, ["#000000"] * 256, closet)
        self.assertIn('<g data-closet-button="up" data-hit="126,225,151,254">', buttons)
        self.assertIn('<g data-closet-button="down" data-hit="151,225,178,254">', buttons)
        # Seven modules hold the category 0x4000, listed by falling ID and shown three at a time.
        entries = closet_entries(self.game, closet)
        self.assertEqual((len(entries), scroll_limit(len(entries), closet)), (7, 5))
        self.assertEqual([(entry.path.stem, entry.id) for entry in entries],
                         [("Towel", 10073), ("Thermometer", 10072), ("Rag", 10060), ("Medicine Bottle", 10042),
                          ("Intercom", 10037), ("Rubber Ducky", 10031), ("Blue Brush", 10010)])

    def test_toy_modules(self):
        for name, (ident, flags, filmstrip, resting) in TOYS.items():
            with self.subTest(toy=name):
                toy = PeFile(self.game / "Resource/Toyz" / f"{name}.toy")
                record, = catalogue(toy)
                self.assertEqual((record["id"], record["flags"]), (ident, flags))
                frames = decode_legacy_filmstrip(toy.get("FLH", filmstrip), toy.get("FLM", filmstrip))["frames"]
                self.assertIsNotNone(named_frame(frames, filmstrip, resting))
        for name, (listing, expected) in SOUND_LISTS.items():
            with self.subTest(sounds=name):
                toy = PeFile(self.game / "Resource/Toyz" / f"{name}.toy")
                own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", listing))
                self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                                 expected)
        bottle = PeFile(self.game / "Resource/Toyz/Medicine Bottle.toy")
        for rva, expected in BOTTLE_CODE:
            with self.subTest(rva=hex(rva)):
                self.assertEqual(self.code(bottle, rva, len(expected) // 2).hex(), expected)
        for rva, expected in BOTTLE_STRINGS.items():
            with self.subTest(rva=hex(rva)):
                self.assertEqual(self.code(bottle, rva, len(expected) + 1), expected.encode("ascii") + b"\0")
        frames = decode_legacy_filmstrip(bottle.get("FLH", "MEDBOTTLE_X1"), bottle.get("FLM", "MEDBOTTLE_X1"))["frames"]
        self.assertEqual(bounds(frames[named_frame(frames, "MEDBOTTLE_X1", "RestingCapOn")]), (275, 278, 310, 359))
        # Entry 11 of the table that MapFromUBall reads (VA 0x794694), the ball over the top of the baby's head that
        # Sprite_Brus::IsBrushingTopOfHead asks for, is ball 35.
        exe = PeFile(self.game / "Babyz.exe")
        self.assertEqual(struct.unpack("<i", self.code(exe, 0x794694 + 4 * 11 - EXE_BASE, 4)), (35,))

    def test_clothes_closet_page(self):
        with TemporaryDirectory() as temp:
            page = Path(temp) / "clothes-closet.html"
            write_room_page(self.game, "Clothes Closet", page)
            html = page.read_text(encoding="utf-8")
        start = html.index('id="medicine-cabinet"')
        cabinet = html[html.rindex("<svg", 0, start):html.index("</svg>", start)]
        # The cabinet starts shut, with its regions, its three slots, its limit and the toys it takes back.
        for attribute in ('data-door-closet="" data-open="false"', 'data-opening="37,249,290,327"',
                          'data-closing="37,249,73,327;254,249,290,327"',
                          'data-slots="71,255,128,308;128,254,185,307;185,253,242,305"', 'data-columns="1"',
                          'data-limit="5"', 'data-keeps="blue-brush,ducky,medicine-bottle,rag,thermometer,towel"',
                          'data-drop="37,249,290,327"'):
            with self.subTest(attribute=attribute):
                self.assertIn(attribute, cabinet)
        self.assertEqual(cabinet.count('data-door-shown="shut"'), 1)
        self.assertEqual(cabinet.count('data-door-shown="open" display="none"'), 2)
        # Its slots give the hand each toy the page carries.
        self.assertLessEqual({"towel", "thermometer", "medicine-bottle", "blue-brush"},
                             set(re.findall(r'data-takes="([^"]+)"', cabinet)))
        # The page carries each toy with the groups the hand shows.
        groups = {"towel": ["RestingA", "GrabbedA", "DroppedA", "Scrubbing"],
                  "blue-brush": ["RestingA", "GrabbedA", "DroppedA", "UsedA"],
                  "thermometer": ["RestingA", "Off", "DroppedA"],
                  "medicine-bottle": ["RestingCapOn", "GrabbedCapOn", "DroppedCapOn"]}
        for kind, expected in groups.items():
            with self.subTest(kind=kind):
                at = html.index(f'data-toy-kind="{kind}"')
                element = html[at:html.index("</svg>", at)]
                self.assertEqual(list(dict.fromkeys(re.findall(r'data-toy-frame="([^"]+)"', element))), expected)
        sounds = json.loads(re.search(r'id="clothes-closet-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["towel"]["own"], sounds["towel"]["wipe"], sounds["blueBrush"]["stroke"]),
                         ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9, 10], [0, 1, 2, 3]))
        self.assertEqual(len(sounds["flavor13"]["pickup"]), 3)
        for event in ("towel-scrub", "blue-brush-stroke", "thermometer-pickup", "medicine-bottle-pickup",
                      "closet-door-open", "closet-door-close"):
            with self.subTest(event=event):
                self.assertIn(f'"babyz-{event}"', html)
        for text in (CABINET_INSTRUCTIONS, BRUSH_INSTRUCTIONS, BOTTLE_INSTRUCTIONS):
            self.assertIn(text.strip(), html)


if __name__ == "__main__":
    unittest.main()
