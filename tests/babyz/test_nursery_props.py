"""Authored 3D toys at their first-fill places in the Nursery preview and playable room."""

from html.parser import HTMLParser
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from server.petz.assets import AssetError, PeFile
from tests.babyz.baby_fixture import bitmap
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import END, START, descriptors, fixture as script_fixture
from tools.babyz.ball_raster import (LineFill, Material, Texture, TEXTURE_SHADES, ball_pixels, circle_block,
                                     circle_offsets, circle_rows, line_pixels, load_texture, paint_pixels, rect_block,
                                     run_path, run_pixels, svg_runs, texture_turn)
from tools.babyz.doll_model import doll_model, has_doll_actions
from tools.babyz.milk_materials import doll_materials, toy_materials
from tools.babyz.nursery_browser import SavedToyPlacement, movable_toy_view, write_browser_preview
from tools.babyz.nursery_preview import draw_resting_toys, draw_shapes, first_fill_points, resting_3d_toy
from tools.babyz.page_modules import LIVE_MODULE, module_script
from tools.babyz.pose_preview import SCRIPT_SOUND_LISTENER

COLORS = [f"#{index:02x}{index:02x}{index:02x}" for index in range(256)]


def drawn(shapes: str) -> list[tuple[str, dict]]:
    """Each drawn primitive's data attribute and pixel colors, as palette indices, in document order."""
    result = []
    for group in ET.fromstring(f"<g>{shapes}</g>"):
        pixels = {point: COLORS.index(path.get("fill")) for path in group.iter("path")
                  for point in run_pixels(path.get("d"))}
        result.append((next(f"{key[5:]} {value}" for key, value in group.attrib.items() if key.startswith("data-")),
                       pixels))
    return result


def picture(pixels: dict, letters: dict) -> list[str]:
    """Rows of a primitive's pixels from its top row, one letter per color and a dot where it draws nothing."""
    xs, ys = [x for x, _ in pixels], [y for _, y in pixels]
    return ["".join(letters.get(pixels.get((x, y)), ".") for x in range(min(xs), max(xs) + 1))
            for y in range(min(ys), max(ys) + 1)]


# Milk-like model: ball 0 omitted, ball 1 deeper than the tied balls 2 and 3, one line drawn after its balls.
MILK = b"""[Num Ballz]
4
[Default Scales]
256
512
[Omissions]
0
[Draw Linez Before Ballz]
0
[Ballz Info]
10, 244, -1, -1, -1, 0, 8, -1
10, 244, -1, -1, 2, -1, 8, -1
11, 244, -1, -1, 2, 0, 8, -1
11, 244, -1, -1, 1, 0, 8, -1
[Linez]
2, 1, 0, -1, 244, 244, 100, 50, 1
"""
# Rattle-like model without a draw-order section, so its line takes the Linez default and precedes the balls.
RATTLE = b"""[Num Ballz]
3
[Default Scales]
256
512
[Ballz Info]
20, 244, -1, -1, 1, 0, 0, -1
21, 244, -1, -1, 1, 0, 0, 1
22, 115, -1, -1, 1, 0, 0, -1
[Linez]
2, 1, -1, -1, 244, 244, 100, 100, 1
"""
# Doll-like model on four balls: a body, a head whose frame angles turn offsets a quarter in XY, a small hand moved in
# the head's frame and projected from the body, and an omitted origin. Added ball 4 is textured, 5 is in the dolls'
# group 1, 6 in group 2 and 7 is omitted. The head's paint balls lie in front, behind and projected near and far; the
# hand is too small for its paint. Without a draw-order section the line precedes its balls.
DOLL = b"""[Num Ballz]
4
[Default Scales]
256
256
[Move]
2, 0, 10, 0, 1
[Project Ball]
0, 2, 150
[Omissions]
3
7
[Ballz Info]
10, 244, -1, -1, -1, 0, 0, -1
11, 244, -1, -1, -1, 0, 0, 2
12, 244, -1, -1, -1, 0, 0, -1
13, 244, -1, -1, -1, 0, 0, -1
[Add Ball]
1, 0, -20, 0, 14, 244, 0, 0, 0, -1, 12, 0, 0, 3
1, 30, 0, -5, 15, 244, 0, 0, 0, -1, 6, 0, 1, -1
0, 0, 0, 0, 16, 244, 0, 0, 0, -1, 50, 0, 2, -1
0, 0, 30, 0, 17, 244, 0, 0, 0, -1, 10, 0, 0, -1
[Linez]
2, 4, -1, -1, -1, -1, 100, 100, 1
[Paint Ballz]
1, 20, 2, 0, -1, 20, -1, 0, -1, -1, -1, 0
1, 40, 2, 0, -1, 21, -1, 0, -1, -1, -1, 0
1, 20, 0, 7, 1, 22, -1, 0, -1, -1, -1, 0
1, 40, 2, 0, -1, 23, -1, 0, -1, -1, -1
1, 40, 0, 0, 1, 24, -1, 0, -1, -1, -1
2, 50, 0, 0, -1, 25, -1, 0, -1, -1, -1, 0
"""


def doll_skeleton(*frames):
    """A version-14 skeleton of four balls: frame 0 alone in group 0 and the given frames in group 1."""
    sizes = (40, 30, 4, 8)
    header = bytearray(0xd74 + 4 * len(frames))
    struct.pack_into("<4H", header, 0, 0xd70, 14, 14, len(sizes))
    struct.pack_into("<I", header, 12, 1 + len(frames))
    struct.pack_into("<3h", header, 0x1b6, 2, 1, 1 + len(frames))
    struct.pack_into(f"<{len(sizes)}H", header, 38, *sizes)
    poses = [struct.pack("<6hH", 0, 0, 0, 0, 0, 0, 0) + b"".join(struct.pack("<3h2H", *ball) for ball in frame)
             + bytes(2) for frame in frames]
    offset = 6
    for index, pose in enumerate(poses, start=1):
        struct.pack_into("<I", header, 0xd70 + 4 * index, offset)
        offset += len(pose)
    return bytes(header), struct.pack("<IH", offset, 14) + b"".join(poses)


def single_pose(sizes, positions):
    """A version-14 BHD/BDT pair holding one group with one pose."""
    header = bytearray(0xd74)
    struct.pack_into("<4H", header, 0, 0xd70, 14, 14, len(sizes))
    struct.pack_into("<I", header, 12, 1)
    struct.pack_into("<2h", header, 0x1b6, 1, 1)
    struct.pack_into(f"<{len(sizes)}H", header, 38, *sizes)
    struct.pack_into("<I", header, 0xd70, 11)
    pose = struct.pack("<6hH", 0, 0, 0, 0, 0, 0, 7)
    pose += b"".join(struct.pack("<3h2H", *position, 0, 0) for position in positions) + bytes(2)
    return bytes(header), struct.pack("<IH", 11 + len(pose), 14) + bytes(5) + pose


def filmstrip_toy(path: Path, name: str, label: bytes, rect, color: int) -> None:
    left, top, right, bottom = rect
    width, height = right - left, bottom - top
    header = struct.pack("<I4H", 101, 1, width, height, 0)
    header += struct.pack("<4h8x16sII", left, top, right, bottom, label, 0, 0)
    pixels = bytes([color]) * (((width + 3) & ~3) * height)
    path.write_bytes(resource_pe({("FLH", name): header, ("FLM", name): pixels})[0])


class NurseryPropTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir(parents=True)
        entries = {("LNZ", "MILK"): MILK, ("LNZ", "RATTLE"): RATTLE}
        # The resting roll and after-tilt bring balls 2 and 3 to one depth, -5.
        entries["BHD", "MILK"], entries["BDT", "MILK0"] = single_pose(
            (4, 6, 3, 2), ((0, 0, 0), (-10, 0, 0), (8, 0, -2), (4, 0, -3)))
        entries["BHD", "RATTLE"], entries["BDT", "RATTLE0"] = single_pose(
            (4, 6, 2), ((0, 0, 0), (0, -20, 0), (0, -8, 0)))
        self.entries = entries
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(entries)[0])
        # The generator needs only the module files. The model resources come from BabyzRez.dll.
        for toy in ("Milk Bottle", "Rattle"):
            (self.toys / f"{toy}.toy").write_bytes(resource_pe({("TXT", "AUTHORED"): b"toy"})[0])

    def write_dolls(self, resting_action=4):
        # Both dolls share the model. The resting action shows frame 1, then frame 2.
        script = script_fixture([[START, 1, 2, END]])
        struct.pack_into("<I", script, 82, resting_action)
        self.entries["SCP", "DOLL"] = bytes(script)
        self.entries["BHD", "DOLL"], self.entries["BDT", "DOLL1"] = doll_skeleton(
            ((99, 99, 99, 0, 0),) * 4, ((0, 0, 0, 0, 0), (0, -40, 0, 0, 64), (30, -10, -10, 0, 0), (0, 10, 0, 0, 0)))
        self.entries["LNZ", "PANDA"] = self.entries["LNZ", "DOLLY"] = DOLL
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(self.entries)[0])
        (self.root / "Babyz.exe").write_bytes(descriptors())
        for toy in ("Panda Bear", "Pink Rag Doll"):
            (self.toys / f"{toy}.toy").write_bytes(resource_pe({("TXT", "AUTHORED"): b"toy"})[0])

    def playable_layers(self, width, height, **options):
        room = self.root / "Resource/Area/Nursery.env"
        room.parent.mkdir(parents=True)
        room.write_bytes(resource_pe({("BMP", "NURSERY"): b"authored backdrop"})[0])
        page = self.root / "nursery.html"
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.indexed_bitmap",
                    return_value=(width, height, bytes(width * height), COLORS)),
              patch("tools.babyz.nursery_browser.png_image", return_value=b"png"),
              patch("tools.babyz.nursery_browser.sprite_png", return_value=b"png"),
              patch("tools.babyz.nursery_browser.draw_red_picture_frame", return_value=((0, 0, 1, 1), (0, 0, 1, 1))),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
              patch("tools.babyz.nursery_browser.entry_pose_view", return_value=""),
              patch("tools.babyz.nursery_browser.movable_toy_view",
                    side_effect=lambda *args: f'<svg class="movable-toy" data-toy="{args[4]}"></svg>')):
            write_browser_preview(self.root, page, play_nursery=True, **options)
        layers = []

        class Layers(HTMLParser):
            def handle_starttag(self, tag, attrs):
                attrs = dict(attrs)
                if "data-toy" in attrs:
                    layers.append(attrs["data-toy"])
                elif "data-hit-rect" in attrs:
                    layers.append((attrs["id"], attrs["role"], attrs["aria-label"], attrs["data-hit-rect"],
                                   attrs["transform"]))

        Layers().feed(page.read_text(encoding="utf-8"))
        return layers

    def test_first_fill_layout_follows_both_shell_thresholds(self):
        def names(width, height):
            return [name for name, _ in first_fill_points(width, height)]

        larger = ["Red Picture Frame", "Rubber Star Ball", "Milk Bottle", "Intercom", "Panda Bear", "Pink Rag Doll", "Rattle"]
        self.assertEqual(names(1001, 681), larger)
        for width, height in ((1000, 681), (1001, 680), (480, 275)):
            with self.subTest(width=width, height=height):
                self.assertEqual(names(width, height), [name for name in larger if name != "Panda Bear"])
        self.assertEqual(dict(first_fill_points(1024, 768))["Rattle"], (761, 570))
        self.assertEqual(dict(first_fill_points(800, 600))["Rattle"], (370, 429))
        self.assertEqual(dict(first_fill_points(800, 600))["Milk Bottle"], (249, 233))

    def test_milk_rests_upright_centered_with_native_ball_and_line_order(self):
        toy = resting_3d_toy(self.root, COLORS, "Milk Bottle", (249, 233), 1024, 768)
        # The +64 roll maps (x, y) to (y, -x): ball 1 at (-10, 0) comes to (0, 10). The after-tilt of a resting toy,
        # -13, then turns Y and Z by (243, -80), and ball 1 rests at (0, 9) at depth 3.
        self.assertEqual((toy["rect"], toy["origin"], toy["id"]), ((239, 216, 259, 250), (249, 231), "milk-bottle"))
        shapes = drawn(toy["shapes"])
        # Depth 3 before depth -5, tied balls in ball order, and the line after its later endpoint. Each primitive
        # keeps the pixels that no later one draws over.
        self.assertEqual([name for name, _ in shapes], ["ball 1", "ball 2", "line 2 1", "ball 3"])
        body, top, line, nipple = (pixels for _, pixels in shapes)
        letters = {244: "#", 10: "a", 11: "b"}
        # Outline mode 2 rings ball 1 with one pixel, two where the inner circle narrows faster.
        self.assertEqual(picture(body, letters)[-3:], [".#aaaaa#.", ".##aaa##.", "..#####.."])
        # The line from ball 2 (half-width 3) to ball 1 (5) is 5 and 4 pixels wide. Its full outline walks both
        # long sides in the edge colors, with ball 2's color between them.
        self.assertEqual(picture(line, letters)[0], "#bbb#")
        self.assertEqual((min(line)[0], max(line)[0], min(y for _, y in line), max(y for _, y in line)), (-3, 1, -8, 8))
        # Outline mode 1 edges each row on both sides.
        self.assertEqual(picture(nipple, letters), ["#b#"] * 3)
        self.assertEqual(picture(top, letters), [".###.", "#bbb#"])

    def test_rattle_rests_at_minus_64_and_clips_into_a_small_room(self):
        toy = resting_3d_toy(self.root, COLORS, "Rattle", (761, 570), 1024, 768)
        # The -64 roll maps (x, y) to (-y, x): ball 1 at (0, -20) rests at (20, 0).
        self.assertEqual((toy["rect"], toy["origin"]), ((741, 559, 781, 581), (750, 570)))
        shapes = drawn(toy["shapes"])
        # The Rattle's module asks for the outline around the model, drawn after the balls in color 244.
        self.assertEqual([name for name, _ in shapes], ["ball 0", "line 2 1", "ball 1", "ball 2", "outline "])
        knob, line, _, handle, outline = (pixels for _, pixels in shapes)
        self.assertEqual(set(outline.values()), {244})
        letters = {244: "#", 20: "a", 22: "c", 115: "e"}
        # Outline mode 1 puts one outline pixel at both ends of each row, so the top and bottom rows keep fill.
        self.assertEqual(picture(knob, letters), ["..#a#..", ".#aaa#.", "#aaaaa#", "#aaaaa#", "#aaaaa#", ".#aaa#.",
                                                  "..#a#.."])
        self.assertEqual(picture(handle, letters), ["ece"] * 3)
        # The quadrilateral (7,0) (7,-2) (19,-6) (19,4) keeps ball 2's color; its full outline walks both long
        # sides. Ball 1, drawn later, covers the line's right end.
        self.assertEqual((line[9, -3], line[15, -5], line[9, -2], line[15, 3]), (244, 244, 22, 244))
        clipped = resting_3d_toy(self.root, COLORS, "Rattle", (370, 429), 480, 275)
        self.assertEqual((clipped["rect"], clipped["origin"]), ((350, 253, 390, 275), (359, 264)))
        (self.toys / "Rattle.toy").unlink()
        self.assertIsNone(resting_3d_toy(self.root, COLORS, "Rattle", (370, 429), 480, 275))

    def test_toy_materials_default_to_lines_before_balls(self):
        module = PeFile(self.root / "Resource/BabyzRez.dll")
        rattle = toy_materials(module, COLORS, "RATTLE", "Rattle", -64)
        self.assertTrue(rattle["drawLinesBeforeBalls"])
        self.assertEqual(rattle["restingModelPose"]["rotationXYZ"], [0, 0, -64])
        self.assertEqual(rattle["restingFrame"]["boundsLTRB"], [-9, -11, 31, 11])
        self.assertFalse(toy_materials(module, COLORS, "MILK", "Milk Bottle", 64)["drawLinesBeforeBalls"])
        with self.assertRaisesRegex(AssetError, "Rattle color index"):
            toy_materials(module, COLORS[:22], "RATTLE", "Rattle", -64)

    def test_png_preview_draws_runs_and_a_clipped_iris_in_document_order(self):
        indices = bytearray(8 * 6)
        eye = {(x, y): COLORS[5] for x in range(4) for y in range(4)}
        shapes = (svg_runs(eye, 'data-ball="0"') + svg_runs({(0, 3): COLORS[7], (1, 3): COLORS[7]}, 'data-ball="1"')
                  + f'<clipPath id="c"><path d="{run_path(eye)}"/></clipPath>'
                  + f'<g clip-path="url(#c)"><circle cx="4" cy="2" r="2" fill="{COLORS[9]}"/></g>')
        draw_shapes(indices, 8, 6, shapes, COLORS, (1, 1))
        # Runs fill their own pixels. The iris fills pixel centers inside its circle that lie in the eye's pixels.
        self.assertEqual([list(indices[row * 8:row * 8 + 8]) for row in range(6)], [
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 5, 5, 5, 9, 0, 0, 0],
            [0, 5, 5, 9, 9, 0, 0, 0],
            [0, 5, 5, 9, 9, 0, 0, 0],
            [0, 7, 7, 5, 9, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
        ])

    def test_runs_on_overlapping_rows_share_one_outline_of_exactly_their_pixels(self):
        # Three rows of a disc: one outline down the right ends and up the left ends, its vertical edges those of the
        # three runs, so a fill paints the same pixels.
        disc = {(1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (3, 1), (1, 2), (2, 2)}
        self.assertEqual(run_path(disc), "M1 0h2v1h1v1h-1v1h-2v-1h-1v-1h1z")
        # Runs that touch only at a corner start outlines of their own, each later one moving from the previous start.
        self.assertEqual(run_path({(0, 0), (1, 1)}), "M0 0h1v1h-1zm1 1h1v1h-1z")
        # A minus sign separates the numbers.
        self.assertEqual(run_path({(-3, -2)}), "M-3-2h1v1h-1z")
        # A ring: the right run of its middle row starts an outline, the rows above and below join the left one.
        ring = {(x, y) for x in range(5) for y in range(3)} - {(1, 1), (2, 1), (3, 1)}
        self.assertEqual(run_path(ring), "M0 0h5v1h-4v1h4v1h-5v-2zm4 1h1v1h-1z")
        shapes = {(x, y) for x in range(-6, 7) for y in range(-6, 7) if 9 <= x * x + y * y <= 30 or x == y}
        for pixels in (disc, ring, shapes):
            drawn = list(run_pixels(run_path(pixels)))
            self.assertEqual((len(drawn), set(drawn)), (len(pixels), pixels))
        # A path of single runs, as earlier pages wrote them, reads the same.
        self.assertEqual(set(run_pixels("M1 0h2v1h-2zm-1 1h4v1h-4zm1 1h2v1h-2z")), disc)
        # One color is one path that carries the primitive's attribute; several share a group.
        self.assertEqual(svg_runs({(0, 0): COLORS[1]}, 'data-ball="2"'),
                         f'<path data-ball="2" fill="{COLORS[1]}" d="M0 0h1v1h-1z"/>')
        self.assertEqual(svg_runs({(0, 0): COLORS[1], (1, 0): COLORS[2]}, 'data-ball="2"'),
                         f'<g data-ball="2"><path fill="{COLORS[1]}" d="M0 0h1v1h-1z"/>'
                         f'<path fill="{COLORS[2]}" d="M1 0h1v1h-1z"/></g>')

    def test_native_circles_take_rows_at_least_half_inside(self):
        # XDrawPort::_initStaticCircleLookup starts each row at the first pixel the circle covers at least half.
        self.assertEqual([circle_offsets(size) for size in (1, 3, 4, 5, 7)],
                         [(0,), (0, 0, 0), (1, 0, 0, 1), (1, 0, 0, 0, 1), (2, 1, 0, 0, 0, 1, 2)])
        # A ball's rectangle spans its half-width about its center, and the circle is one pixel narrower.
        block = circle_block(5, 7, 3, 0)
        self.assertEqual((block.left, block.top, block.size, block.rows[0]), (2, 4, 5, (1, 4)))
        self.assertIsNone(rect_block(0, 0, 1, 1, 0))
        # Fuzz clamps to 0-7, and a circle wider than the tables shrinks about its center.
        self.assertEqual(circle_block(0, 0, 3, -5).fuzz, 0)
        wide = rect_block(-64, -64, 64, 64, 9)
        self.assertEqual((wide.left, wide.top, wide.size, wide.fuzz), (-60, -60, 120, 7))

    def test_ball_outline_modes_follow_the_native_fill_routines(self):
        def rows(outline):
            pixels, _ = ball_pixels(0, 0, 4, "fill", Material(outline, "edge"), COLORS)
            return picture(pixels, {"fill": "f", "edge": "e"})

        self.assertEqual(rows(-1), ["..fff..", ".fffff.", "fffffff", "fffffff", "fffffff", ".fffff.", "..fff.."])
        # Modes 0 and -2 edge the left or the right end of each row, and mode 1 both.
        self.assertEqual(rows(0), ["..eff..", ".effff.", "effffff", "effffff", "effffff", ".effff.", "..eff.."])
        self.assertEqual(rows(-2), ["..ffe..", ".ffffe.", "ffffffe", "ffffffe", "ffffffe", ".ffffe.", "..ffe.."])
        self.assertEqual(rows(1), ["..efe..", ".efffe.", "efffffe", "efffffe", "efffffe", ".efffe.", "..efe.."])
        # Thicker modes ring the circle with an inner circle (mode minus 1) pixels in.
        self.assertEqual(rows(2), ["..eee..", ".efffe.", "efffffe", "efffffe", "efffffe", ".efffe.", "..eee.."])
        self.assertEqual(rows(3), ["..eee..", ".eeeee.", "eefffee", "eefffee", "eefffee", ".eeeee.", "..eee.."])
        self.assertEqual(rows(4), ["..eee..", ".eeeee.", "eeeeeee", "eeefeee", "eeeeeee", ".eeeee.", "..eee.."])
        # A ring as thick as the circle fills it with the outline color.
        self.assertEqual(rows(5), ["..eee..", ".eeeee.", "eeeeeee", "eeeeeee", "eeeeeee", ".eeeee.", "..eee.."])
        with self.assertRaisesRegex(AssetError, "outline mode -3"):
            rows(-3)
        with self.assertRaisesRegex(AssetError, "outline color"):
            ball_pixels(0, 0, 4, "fill", Material(1), COLORS)

    def test_ball_textures_sample_a_centered_window_of_the_repeated_bitmap(self):
        texture = Texture(2, 2, bytes([1, 2, 3, 4]), False, False, False, (4, 4))
        # The tile is bottom-up: its first memory row holds the bitmap's bottom row.
        self.assertEqual([texture.value(i) for i in range(8)], [3, 4, 3, 4, 1, 2, 1, 2])

        def pixel(**material):
            return ball_pixels(5, 5, 1, "fill", Material(**{"texture": texture, "color": 20, **material}), COLORS)[0]

        # A one-pixel circle samples the window centered on the tile.
        self.assertEqual(pixel(), {(4, 4): COLORS[2]})
        # Texture angles move the window by angle times its size over 128, wrapping by half the bitmap's repeats.
        self.assertEqual([pixel(turn=turn) for turn in ((128, 0), (384, 0), (-256, 0), (0, 128))],
                         [{(4, 4): COLORS[1]}, {(4, 4): COLORS[1]}, {(4, 4): COLORS[2]}, {(4, 4): COLORS[4]}])
        # With a texture, outline mode 1 writes its right edge after the copied run, past a one-pixel row.
        self.assertEqual(pixel(outline=1, edge="edge"), {(4, 4): "edge", (5, 4): "edge"})
        self.assertEqual(ball_pixels(5, 5, 1, "fill", Material(1, "edge"), COLORS)[0], {(4, 4): "edge"})
        # A ball color outside 10-229 draws its plain fill.
        self.assertEqual(pixel(color=9), {(4, 4): "fill"})

    def test_texture_pixels_follow_the_list_modes(self):
        recolor = Texture(1, 1, bytes(1), True, False, True)
        # Mode 1 shades a 10-229 pixel through the row of the ball's shade, then adds the ball's group as a byte.
        self.assertEqual((TEXTURE_SHADES[40:50], TEXTURE_SHADES[54]), (bytes(range(10)), 5))
        self.assertEqual([recolor.color(value, 65) for value in (64, 245, 3, 253)], [65, 39, 53, None])
        # Mode 0 keeps the texture's own indices, and index 253 is opaque in a texture without it.
        own = Texture(1, 1, bytes(1), False, False, False)
        self.assertEqual([own.color(value, 65) for value in (64, 245, 253)], [64, 245, 253])
        # A mode from 2 up moves only indices below 10, into the group after the ball's.
        partial = Texture(1, 1, bytes(1), True, True, False)
        self.assertEqual([partial.color(value, 65) for value in (3, 64)], [63, 64])

    def test_loaded_textures_use_room_indices_and_mark_index_253_transparent(self):
        path = self.root / "textures.dll"
        path.write_bytes(resource_pe({("BMP", "SPOTS"): bitmap(3, 2, [bytes([0, 64, 253]), bytes([3, 4, 5])])})[0])
        module = PeFile(path)
        texture = load_texture(module, "SPOTS", 1, (256, 256), COLORS)
        # The filmstrip loader always looks up index 0; in this gray palette that finds the last reserved black.
        self.assertEqual((texture.width, texture.height, texture.pixels), (3, 2, bytes([9, 64, 253, 3, 4, 5])))
        self.assertEqual((texture.remap, texture.partial, texture.transparent), (True, False, True))
        self.assertIsNone(load_texture(module, "MISSING", 0, (256, 256), COLORS))
        with self.assertRaisesRegex(AssetError, "larger than its tile"):
            load_texture(module, "SPOTS", 0, (2, 2), COLORS)

    def test_texture_angles_follow_the_ball_z_axis(self):
        self.assertEqual(texture_turn((0, 0)), (0, 0))
        # A quarter XZ turn in byte 7 of the frame record points the Z axis along X.
        self.assertEqual(texture_turn((0x4000, 0)), (64, 0))
        # The sprite's roll then turns that lean to Y; a roll alone leaves the Z axis in place.
        self.assertEqual(texture_turn((0x4000, 0), xy=64), (0, -64))
        self.assertEqual(texture_turn((0, 0), xy=64), (0, 0))

    def test_fuzzy_circles_shift_rows_from_the_seeded_rand_sequence(self):
        zero = circle_rows(9, 0)
        for level in range(1, 8):
            rows = circle_rows(9, level)
            span = min(level, 4)
            # Each row keeps its zero-fuzz width and moves by (rand() >> 2) % (span + 1) - span / 2.
            self.assertEqual([end - start for start, end in rows], [end - start for start, end in zero])
            self.assertTrue(all(-(span // 2) <= start - base <= span - span // 2
                                for (start, _), (base, _) in zip(rows, zero)))
        self.assertNotEqual(circle_rows(9, 3), zero)
        seed, draws = 1, []
        for _ in range(28):
            seed = (seed * 214013 + 2531011) & 0xffffffff
            draws.append((seed >> 16) & 0x7fff)
        # One draw per size, row and level: sizes 1 and 2 take 21 draws without moving a row, and the first row of
        # size 3 takes the next seven.
        self.assertEqual([circle_rows(3, level)[0][0] for level in range(1, 8)],
                         [(draw >> 2) % 2 for draw in draws[21:]])

    def test_connecting_lines_fill_their_quadrilateral_in_the_native_outline_modes(self):
        def rows(outline, left="left", right="right"):
            pixels = line_pixels((0, 0), (6, 0), (5, 5), LineFill("fill"), left, right, outline, 0, COLORS)
            return picture(pixels, {"fill": "f", "left": "l", "right": "r"}) if pixels else []

        # Widths of 5 put the corners two pixels to either side of the endpoints.
        self.assertEqual(rows(-1), ["fffffff"] * 5)
        # Mode 0 edges each row with the left and right colors.
        self.assertEqual(rows(0), ["lfffffr"] * 5)
        # Mode 1 fills, then walks the long sides in the left and right colors.
        self.assertEqual(rows(1), ["rrrrrrr", "fffffff", "fffffff", "fffffff", "lllllll"])
        self.assertEqual(rows(1, None, None), ["fffffff"] * 5)
        self.assertEqual(rows(2), [])
        # Rows narrower than three pixels take the left color.
        thin = line_pixels((0, 0), (0, 4), (1, 1), LineFill("fill"), "left", "right", 0, 0, COLORS)
        self.assertEqual(thin, {(0, y): "left" for y in range(5)})
        # A line inheriting a textured ball centers the texture on its bounds.
        texture = Texture(2, 2, bytes([1, 2, 3, 4]), False, False, False, (4, 4))
        textured = line_pixels((0, 0), (1, 0), (1, 1), LineFill("fill", Material(texture=texture, color=20)), None,
                               None, -1, 0, COLORS)
        self.assertEqual(textured, {(0, 0): COLORS[2], (1, 0): COLORS[1]})

    def test_textured_toy_ball_samples_its_listed_texture(self):
        self.entries["BMP", "SPOTS"] = bitmap(4, 4, [bytes(30 + x + 4 * y for x in range(4)) for y in range(4)])
        self.entries["LNZ", "RATTLE"] = RATTLE.replace(
            b"[Ballz Info]", b"[Texture List]\n\\art\\spots.bmp 1\n\\art\\spots.bmp 0\n[Ballz Info]")
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(self.entries)[0])
        toy = resting_3d_toy(self.root, COLORS, "Rattle", (761, 570), 1024, 768)
        head = dict(drawn(toy["shapes"]))["ball 1"]
        # Ball 1 (half-width 6) samples an 11-pixel window of the 256-pixel tile at column 122 and, moved by the
        # after-tilt's lean of -13 (-13 * 11 / 128 truncates to -1), at row 121. Row k from the bottom of the circle
        # reads bitmap row (132 - k) % 4 and column (122 + x - 14) % 4.
        self.assertEqual((head[20, 0], head[15, 0], head[15, -2], head[14, 0]), (38, 41, 33, 244))

    def write_resting_2d_toys(self):
        # Centered on (198, 271) the ball covers x 138-258 and y 241-301. The Intercom covers y 267-275.
        filmstrip_toy(self.toys / "Rubber Star Ball.toy", "BALL_S1", b"RestingA", (0, 0, 120, 60), 30)
        filmstrip_toy(self.toys / "Intercom.toy", "INTERCOM_X1", b"OnResting", (0, 0, 200, 8), 40)

    def test_resting_toys_draw_by_rectangle_bottom_then_creation_order(self):
        self.write_resting_2d_toys()
        width, height = 480, 275
        indices = bytearray(width * height)
        draw_resting_toys(self.root, indices, width, height, COLORS)

        def at(x, y):
            return indices[y * width + x]

        # Milk bottom 250 precedes the ball's 301, so the ball covers the milk's lowest ball. The milk's line, its
        # left edge and ball 1's fill show above it.
        self.assertEqual((at(249, 223), at(246, 238), at(245, 239), at(249, 243)), (11, 244, 10, 30))
        # The Intercom and the clipped Rattle both end at 275. Creation order draws the Rattle last, its outline too.
        self.assertEqual((at(379, 267), at(379, 268), at(366, 269), at(359, 264)), (21, 244, 40, 20))

    def test_playable_nursery_hands_the_pose_view_s_script_sounds_to_the_baby_s_sounds(self):
        # The baby's voice and the other soundPlay commands of the pose view play from the script bank
        # (tools/babyz/pose_preview.py), as on the Kitchen's page.
        self.write_resting_2d_toys()
        room = self.root / "Resource/Area/Nursery.env"
        room.parent.mkdir(parents=True)
        room.write_bytes(resource_pe({("BMP", "NURSERY"): b"authored backdrop"})[0])
        pose = ('<section id="pose"><g data-sound="118"></g><g data-sound="2395,2396"></g><g data-sound="118"></g></section>'
                + SCRIPT_SOUND_LISTENER)
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.indexed_bitmap", return_value=(40, 30, bytes(40 * 30), COLORS)),
              patch("tools.babyz.nursery_browser.png_image", return_value=b"png"),
              patch("tools.babyz.nursery_browser.sprite_png", return_value=b"png"),
              patch("tools.babyz.nursery_browser.draw_red_picture_frame", return_value=((0, 0, 1, 1), (0, 0, 1, 1))),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
              patch("tools.babyz.nursery_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.nursery_browser.movable_toy_view",
                    side_effect=lambda *args: f'<svg class="movable-toy" data-toy="{args[4]}"></svg>'),
              patch("tools.babyz.nursery_browser.held_audio", return_value={}) as held):
            write_browser_preview(self.root, self.root / "nursery.html", play_nursery=True)
        self.assertEqual(held.call_args.kwargs["script_sounds"], [(118,), (2395, 2396)])
        # The page plays babyz-script-sound, the poop's farts among them, through its pose view's one listener.
        html = (self.root / "nursery.html").read_text(encoding="utf-8")
        self.assertEqual(html.count('document.addEventListener("babyz-script-sound"'), 1)
        self.assertIn(SCRIPT_SOUND_LISTENER, html)

    def test_playable_first_fill_orders_toy_layers_and_exposes_prop_hit_rectangles(self):
        self.write_resting_2d_toys()
        # The Rattle is carried as the ball and the Intercom are, in its place in the order.
        self.assertEqual(self.playable_layers(480, 275), [
            ("milk-bottle", "img", "Milk Bottle", "239,216,259,250", "translate(249 231)"),
            "Intercom",
            "Rattle",
            "Rubber Star Ball",
        ])

        page = (self.root / "nursery.html").read_text(encoding="utf-8")
        self.assertIn('nurseryToys.addEventListener("babyz-rattle-drop", () => playFoley(rattleSounds, "drop"));', page)
        self.assertIn('nurseryToys.addEventListener("babyz-rattle-plastic", () => playFoley(propSounds, "intercomDrop"));',
                      page)

    def test_saved_rattle_comes_back_about_its_rectangle_with_its_record(self):
        # A saved rectangle holds the roll the Rattle was saved at, here upright, 22 by 40 pixels. The page shows the
        # resting roll, 40 by 22, about that rectangle's midpoint, with the record's size, friction and bounce, and the
        # placement keeps the browser's record of this toy apart from another import's.
        placement = SavedToyPlacement(9, (100, 200, 122, 240), 40, 50, 50, 0, 50)
        group = ET.fromstring(movable_toy_view(self.root, 480, 275, COLORS, "Rattle", placement, "-9", (370, 429)))[0]
        self.assertEqual((group.get("id"), group.get("transform"), group.get("data-toy-size"),
                          group.get("data-placement"), group.get("data-friction"), group.get("data-elasticity")),
                         ("rattle-9", "translate(111 220)", "50", "100,200,122,240,40,50", "40", "50"))
        model = json.loads(group.attrib["data-rattle-model"])
        self.assertEqual((model["name"], model["roll"], len(model["balls"])), ("Rattle", -64, 3))
        self.assertTrue(model["outline"])
        # A rectangle of the resting frame's size keeps its place, as the other saved toys do, and an inverted one is
        # refused.
        placement = placement._replace(rect=(300, 100, 340, 122))
        group = ET.fromstring(movable_toy_view(self.root, 480, 275, COLORS, "Rattle", placement, "-9", (370, 429)))[0]
        self.assertEqual(group.get("transform"), "translate(320 111)")
        with self.assertRaisesRegex(AssetError, "Unsupported saved draw rectangle for Rattle"):
            movable_toy_view(self.root, 480, 275, COLORS, "Rattle", placement._replace(rect=(122, 240, 100, 200)),
                             "-9", (370, 429))

    def test_doll_rests_on_its_resting_action_with_moves_projections_and_added_balls(self):
        self.write_dolls()
        module = PeFile(self.root / "Resource/BabyzRez.dll")
        doll = doll_materials(module, descriptors(), COLORS, "DOLLY", "Pink Rag Doll", 0)
        # The last frame of action 4 stays.
        self.assertEqual(doll["restingAction"], {"action": 4, "frame": 2})
        # The head's quarter turn maps offsets (x, y) to (y, -x). The hand moves 10 along the head's Y axis, then the
        # body projects it to 150 percent. Added balls turn with their parent, and the group-2 ball stays parked. The
        # after-tilt of a resting toy, -13, then turns every point in Y and Z: the head at (0, -40, 0) rests at
        # (0, -38, -13) and the hand at (60, -15, -15) at (60, -10, -19).
        self.assertEqual(doll["restingModelPose"]["tilt"], -13)
        self.assertEqual([point["restingXYZ"] for point in doll["restingModelPose"]["points"]], [
            [0, 0, 0], [0, -38, -13], [60, -10, -19], [0, 9, 3], [-20, -38, -13], [0, -65, -27], [0x5000] * 3,
            [0, 28, 9]])
        self.assertEqual(doll["restingFrame"]["ballHalfWidths"], [20, 15, 2, 4, 6, 3, 0, 5])
        # The omitted origin and added ball 7 stay out of the frame. The group-1 ball sets its top edge.
        self.assertEqual(doll["restingFrame"]["boundsLTRB"], [-31, -73, 67, 25])
        plain = toy_materials(module, COLORS, "DOLLY", "Pink Rag Doll", 0, skeleton="DOLL", frame=2)
        self.assertEqual(plain["restingFrame"]["boundsLTRB"], [-31, -58, 67, 25])
        self.assertEqual(doll["lines"][0]["fill"], {"index": 12, "rgb": COLORS[12]})
        self.write_dolls(resting_action=5)
        with self.assertRaisesRegex(AssetError, "resting action 4"):
            doll_materials(PeFile(self.root / "Resource/BabyzRez.dll"), descriptors(), COLORS, "DOLLY", "Doll", 0)

    def test_doll_paint_draws_from_its_last_row_on_the_near_side_or_at_the_rim(self):
        self.write_dolls()
        doll = doll_materials(PeFile(self.root / "Resource/BabyzRez.dll"), descriptors(), COLORS, "DOLLY",
                              "Pink Rag Doll", 0)
        # The head spans 29 pixels, so offsets reach 14, and the after-tilt turns them with the head. From the last
        # row: the projected far-side ball is skipped; the projected near-side ball at depth -10 shrinks from 11 to 7;
        # the unprojected far-side ball, at depth 1, moves out to the rim 15 pixels right and one up; then the two
        # front balls. The hand is too small for its paint.
        self.assertEqual([(paint["parent"], paint["rect"], paint["fill"]["index"]) for paint in doll["restingPaint"]], [
            (1, [-4, -53, 4, -45], 23), (1, [12, -42, 18, -36], 22), (1, [-6, -55, 6, -43], 21),
            (1, [-3, -52, 3, -46], 20)])
        self.assertEqual([paint["project"] for paint in doll["paintBalls"]], [False, False, False, True, True, False])

    def test_doll_shapes_draw_each_paint_after_its_ball_inside_its_circle(self):
        self.write_dolls()
        toy = resting_3d_toy(self.root, COLORS, "Pink Rag Doll", (870, 492), 1024, 768)
        self.assertEqual((toy["rect"], toy["origin"], toy["id"]), ((821, 443, 919, 541), (852, 516), "pink-rag-doll"))
        shapes = drawn(toy["shapes"])
        # The head's paint follows it from the last row. Color 23 lies wholly under the larger color 21 drawn after
        # it and keeps no pixels. The hand's line precedes added ball 4, the first of its endpoints drawn, and the
        # nearer balls follow. The outline comes last.
        self.assertEqual([name for name, _ in shapes], ["ball 0", "ball 1", "paint 1", "paint 1", "paint 1",
                                                        "line 2 4", "ball 4", "ball 2", "ball 5", "outline "])
        # A doll's ball state asks for the outline (babyz/live-drawing.md#the-outline-around-the-baby): palette color
        # 244 on every pixel of the doll's shape that has none of the shape to one of its sides.
        whole = set().union(*(pixels for _, pixels in shapes[:-1]))
        self.assertEqual(set(shapes[-1][1].values()), {244})
        self.assertEqual(set(shapes[-1][1]), {(x, y) for x, y in whole
                                              if {(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)} - whole})
        paints = [pixels for name, pixels in shapes if name == "paint 1"]
        self.assertEqual([set(pixels.values()) for pixels in paints], [{22}, {21}, {20}])
        # XDrawClipCircle keeps each paint ball inside the head's rows; the one moved out to the rim keeps two columns.
        head, _ = ball_pixels(0, -38, 15, COLORS[11], Material(), COLORS)
        self.assertTrue(all(point in head for pixels in paints for point in pixels))
        self.assertEqual(sorted(paints[0]), [(12, -41), (12, -40), (12, -39), (13, -42), (13, -41), (13, -40),
                                             (13, -39), (13, -38)])

    def test_paint_stays_inside_the_parent_ring(self):
        # XDrawClipCircle keeps a paint ball inside its parent's rows, inset by the parent's outline thickness.
        parent = circle_block(0, 0, 4, 0, 3)
        self.assertEqual(sorted(paint_pixels(parent, (-2, -2, 4, 4), "paint", Material(), COLORS)), [
            (-2, -1), (-2, 0), (-1, -2), (-1, -1), (-1, 0), (0, -2), (0, -1), (0, 0)])
        self.assertEqual(paint_pixels(parent, (3, 3, 6, 6), "paint", Material(), COLORS), {})
        outlined = paint_pixels(parent, (-2, -2, 4, 4), "paint", Material(1, "edge"), COLORS)
        self.assertEqual(sorted(outlined), [
            (-2, -1), (-2, 0), (-1, -2), (-1, -1), (-1, 0), (0, -2), (0, -1), (0, 0)])
        self.assertEqual(outlined[-2, -1], "edge")
        self.assertEqual(outlined[-1, -1], "paint")

    def test_full_doll_script_gives_the_nursery_two_movable_models_and_centres_a_saved_copy(self):
        self.write_resting_2d_toys()
        self.write_dolls()

        # One variant of each action. The short script with only action 4 still supplies the resting pictures.
        def write_actions(numbers):
            script = script_fixture([[START, 2, END] for _ in numbers])
            for index, number in enumerate(numbers):
                struct.pack_into("<I", script, 82 + 32 * index, number)
            self.entries["SCP", "DOLL"] = bytes(script)
            (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(self.entries)[0])

        self.assertFalse(has_doll_actions(self.root))
        write_actions([3, 4, 7])
        with self.assertRaisesRegex(AssetError, "DOLL script is missing"):
            has_doll_actions(self.root)
        write_actions([*range(3, 10), *range(11, 25)])
        layers = self.playable_layers(1024, 768)
        self.assertEqual(layers[-3:], ["Pink Rag Doll", "Rattle", "Panda Bear"])
        html = (self.root / "nursery.html").read_text(encoding="utf-8")
        self.assertNotIn('id="live-dolls"', html)
        self.assertEqual(html.count('id="movable-dolls"'), 1)
        data = json.loads(html.split('id="movable-dolls">')[1].split("</script>")[0])
        self.assertEqual(set(data["models"]), {"Pink Rag Doll", "Panda Bear"})
        self.assertEqual(data["actions"]["7"], [2])
        self.assertEqual(html.count('toyScene.addEventListener("babyz-panda-bear-pickup"'), 1)
        placement = SavedToyPlacement(8, (99, 201, 122, 240), 40, 85, 50, 0, 75)
        toy = ET.fromstring(movable_toy_view(self.root, 480, 275, COLORS, "Panda Bear", placement, "-8", (425, 545)))[0]
        self.assertEqual((toy.get("id"), toy.get("data-doll"), toy.get("transform"), toy.get("data-toy-size")),
                         ("panda-bear-8", "Panda Bear", "translate(110 220)", "75"))

    def test_playable_dolls_join_the_first_fill_order_with_their_hit_rectangles(self):
        self.write_resting_2d_toys()
        self.write_dolls()
        # Bottoms: Milk Bottle 250, Intercom 275, ball 301, Pink Rag Doll 541, Rattle 581 and Panda Bear 594.
        self.assertEqual(self.playable_layers(1024, 768), [
            ("milk-bottle", "img", "Milk Bottle", "239,216,259,250", "translate(249 231)"),
            "Intercom", "Rubber Star Ball",
            ("pink-rag-doll", "img", "Pink Rag Doll", "821,443,919,541", "translate(852 516)"),
            "Rattle",
            ("panda-bear", "img", "Panda Bear", "376,496,474,594", "translate(407 569)"),
        ])

    def test_playable_dolls_leave_their_drawing_to_the_page(self):
        # The page draws each resting doll from its converted model in the element that held its prepared shapes
        # (babyz/doll-models.md#on-the-nursery-page), which keeps its place, its hit rectangle and its place in the
        # order. The page carries the models once, with their palette, and the module that draws them.
        self.write_resting_2d_toys()
        self.write_dolls()
        self.playable_layers(1024, 768)
        html = (self.root / "nursery.html").read_text(encoding="utf-8")
        for toy, name in (("pink-rag-doll", "Pink Rag Doll"), ("panda-bear", "Panda Bear")):
            with self.subTest(toy=name):
                start = html.index(f'<g id="{toy}" ')
                self.assertTrue(html[start:html.index(">", start)].endswith(f' data-live-model="{name}"'))
                self.assertEqual(html[html.index(">", start):html.index("</svg>", start)], "></g>")
        start = html.index('<script type="application/json" id="live-dolls">')
        data = html[html.index(">", start) + 1:html.index("</script>", start)]
        models = {name: {key: value for key, value in doll_model(self.root, COLORS, name).items() if key != "palette"}
                  for name in ("Panda Bear", "Pink Rag Doll")}
        self.assertEqual(json.loads(data), {"palette": COLORS, "models": json.loads(json.dumps(models))})
        self.assertEqual(html.count(module_script(LIVE_MODULE)), 1)

    def test_playable_smaller_layout_places_the_other_first_fill_on_the_whole_backdrop(self):
        self.write_resting_2d_toys()
        self.write_dolls()
        # The first fill of a shell no wider than 1000 or no taller than 680 pixels on the 1024 by 768 backdrop: no
        # Panda Bear, and the Rattle (bottom 440) and the Pink Rag Doll (468) in their other places.
        self.assertEqual(self.playable_layers(1024, 768, smaller_layout=True), [
            ("milk-bottle", "img", "Milk Bottle", "239,216,259,250", "translate(249 231)"),
            "Intercom", "Rubber Star Ball", "Rattle",
            ("pink-rag-doll", "img", "Pink Rag Doll", "442,370,540,468", "translate(473 443)"),
        ])


if __name__ == "__main__":
    unittest.main()
