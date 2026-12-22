"""Compare the crying baby's tears with the stock filmstrip.

Set BABYZ_GAME_DIR to rebuilt files or an installation. With Babyz.exe present the installation checks
also read the instructions cited in docs/babyz/live-drawing.md under "The falling tears".
"""
import os
from pathlib import Path
import re
import struct
import unittest

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.babyz.ball_raster import run_pixels
from tools.babyz.falling_tears import falling_tears

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
TEARS_VTABLE = 0x6cf954


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to the Babyz installation to compare the falling tears.")
class InstalledFallingTearsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")

    def read(self, address, size):
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def same(self, address, code):
        self.assertEqual(self.read(address, len(code) // 2).hex(), code, hex(address))

    def calls(self, address, target):
        # `call target`, or `call dword ptr [reg + slot]` for a slot of a table.
        code = self.read(address, 6)
        if target >= IMAGE_BASE:
            self.assertEqual((code[0], address + 5 + struct.unpack("<i", code[1:5])[0]), (0xe8, target), hex(address))
        else:
            self.assertEqual((code[0], code[1] & 0xf8, code[2:]), (0xff, 0x90, struct.pack("<I", target)), hex(address))

    def test_the_slots(self):
        for table, offset, target in ((BABY_VTABLE, 0x5f0, 0x52f71e), (TEARS_VTABLE, 0x3c8, 0x5c1f3e),
                                      (TEARS_VTABLE, 0x2d4, 0x641db8), (TEARS_VTABLE, 0x44, 0x641f9e)):
            self.assertEqual(struct.unpack("<I", self.read(table + offset, 4))[0], target, hex(offset))

    def test_the_eyes_the_tears_fall_from(self):
        # ShedTears: universal balls 0xb and 0xc, the left eye's first, with the angle of the turn and the head's yaw.
        self.same(0x52f78e, "0345e0")
        self.same(0x52f79d, "6a0b")
        self.same(0x52f7d3, "6a01")
        self.calls(0x52f7f1, 0x3c8)
        self.same(0x52f7f7, "6a0c")
        self.same(0x52f82d, "6a00")
        self.calls(0x52f84b, 0x3c8)
        self.assertEqual(struct.unpack("<2i", self.read(0x794694 + 4 * 0xb, 8)), (35, 36))

    def test_when_the_crying_baby_sheds(self):
        # HandleCrying: at its start while byte 0x54c4 is set, before the tears on the baby, no more once no layered
        # frame is left, and again with the sound 105 or 107 of sub-stage 2.
        self.same(0x52eff1, "8a88c4540000")
        self.calls(0x52f00d, 0x5f0)
        self.calls(0x52f03b, 0x394)
        self.calls(0x52f0cf, 0xa8)
        self.same(0x52f0e2, "8a88c4540000")
        self.same(0x52f372, "6a01")
        self.calls(0x52f37c, 0x5f0)

    def test_a_burst_starts_at_25_percent_unless_the_eye_is_turned_away(self):
        # Hidden: the left eye below -45 and the right one above 45.
        self.same(0x5c1f53, "837d14d3" "7c1c")
        self.same(0x5c1f66, "837d142d" "7f09")
        # The draw comes for a sprite that shows nothing, byte 0x4508, or whose frames have all been taken.
        self.same(0x5c1f87, "8a8808450000" "85c9" "7434")
        self.same(0x5c1fae, "3b8898000000" "0f9ec2")
        self.same(0x5c1fc5, "6a19")
        self.calls(0x5c1fcf, 0x394)
        # A hidden one then returns only while the sprite shows nothing.
        self.same(0x5c1ff3, "8a9108450000" "85d2" "7505")

    def test_a_burst_falls_10_pixels_beside_the_eye(self):
        self.same(0x5c2117, "83c20a")
        self.same(0x5c2122, "83e80a")
        self.same(0x5c213c, "ff5244")

    def test_the_sprite_leaves_before_it_would_step_past_the_last_frame(self):
        # Sprite_Tears::RunUpdate compares the frames pushed with the frames taken, and then takes the next.
        self.same(0x5c1ee0, "3b8898000000" "0f9ec2")
        self.calls(0x5c1f13, 0x5f3c95)
        self.same(0x5c1f1b, "c681b809000000")
        self.calls(0x5c1f34, 0x2d4)

    def test_the_sprites_run_from_the_front_and_are_sorted_after_it(self):
        # Host::RunUpdate counts down from the last sprite, and Oberon::Run calls FixZOrder after the updates.
        self.same(0x5e3a3e, "83ea01")
        self.same(0x5e3a49, "83e801")
        self.same(0x5e3a87, "ff5008")
        self.same(0x5f32e7, "ff5208")
        self.calls(0x5f32f8, 0x5e6015)
        # Animate places the sprite beside the baby in that order: 2, or 1 for a hidden one.
        self.same(0x5c21ff, "f7d9" "1bc9" "83c102")
        self.same(0x5c2218, "898218440000")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltFallingTearsTests(unittest.TestCase):
    def test_the_drawings_are_the_filmstrips_frames(self):
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        strip = (module.get(kind, "TEARS_X1") for kind in ("FLH", "FLM"))
        frames = decode_legacy_filmstrip(*strip)["frames"]
        colors = [f"#{index:06x}" for index in range(256)]
        drawings = re.split(r'(?=<(?:path|g) id=)', falling_tears(module, colors))[1:]
        self.assertEqual(len(drawings), len(frames))
        for at, (frame, drawing) in enumerate(zip(frames, drawings)):
            with self.subTest(frame=at):
                left, top, right, bottom = (frame[name] for name in ("left", "top", "right", "bottom"))
                name = f'{("left", "right")[at // 6]}-{at % 6}'
                self.assertIn(f'id="tear-{name}" data-rect="{left},{top},{right},{bottom}"', drawing)
                drawn = {}
                for fill, path in re.findall(r'fill="#([0-9a-f]{6})" d="([^"]+)"', drawing):
                    drawn |= {point: int(fill, 16) for point in run_pixels(path)}
                expected = {}
                for y in range(frame["height"]):
                    row = (frame["height"] - 1 - y) * frame["stride"]
                    for x in range(frame["width"]):
                        if frame["pixels"][row + x] != 253:
                            expected[left + x, top + y] = frame["pixels"][row + x]
                self.assertEqual(drawn, expected)


if __name__ == "__main__":
    unittest.main()
