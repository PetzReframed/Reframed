"""The live baby drawing (web/babyz/ball-model-drawing.mjs) against the prepared picture of the same frame
(babyz/live-drawing.md). An authored baby is converted by tools/babyz/baby_model.py, drawn by the shared ball renderer
through Node and compared with the first frame of the Nursery page's prepared pose view: the drawn balls deepest first,
the color of every pixel and each iris with the pixels of its eye it shows on."""
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
import xml.etree.ElementTree as ET

from server.petz.assets import PeFile
from tests.babyz.test_doll_drawing import NODE, live_pictures
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import END, START, descriptors, fixture as script_fixture
from tools.babyz.baby_appearance import baby_sections
from tools.babyz.baby_model import live_frames, unpack_frame
from tools.babyz.ball_raster import run_pixels
from tools.babyz.clothing import WHITE_DIAPER, dressed_sections, read_garments
from tools.babyz.entry_animation import candidate_poses, entry_animation
from tools.babyz.pose_preview import entry_pose_view
from tools.babyz.pose_tears import attached_position
from tools.babyz.program import script_source

COLORS = [f"#{index:02x}{index:02x}{index:02x}" for index in range(256)]
# The authored baby's balls as x, y, z, the two frame words and the skeleton size. The points scale halves the
# positions. A body behind a head, two eyes in front of it with their irises, the right iris near its eye's center and
# the left one far enough out to be held within half the eye's radius, four mouth corners (one too small for a half
# width of its own), a hand whose frame words turn offsets a quarter turn in XY, an omitted ball and a ball that the
# frame's size change grows and BABYMASTER projects halfway to the body.
BALLS = ((0, 48, 20, 0, 0, 40), (0, -32, 0, 0, 0, 32), (-12, -36, -28, 0, 0, 10), (12, -36, -28, 0, 0, 10),
         (-10, -36, -30, 0, 0, 6), (28, -36, -30, 0, 0, 6), (-10, -16, -34, 0, 0, 2), (10, -16, -34, 0, 0, 2),
         (10, -10, -34, 0, 0, 1), (-10, -10, -34, 0, 0, 2), (-52, 20, -8, 0, 64, 10), (40, 20, 0, 0, 0, 10),
         (60, 40, 0, 0, 0, 10))
# BABYMASTER's [Move] is the one CU replaces with its own, and its [Project Ball] row applies, as CU has none.
MASTER = b"""[Default Scales]
128
256
[Draw Linez Before Ballz]
0
[Omissions]
11
15
[Move]
10, 40, 0, 0
[Project Ball]
0, 12, 50
"""
# Added ball 13 is in group 1, 14 lacks its bitmap, 15 is omitted and 16 hangs from the hand. The
# lines: under their balls, over them by BABYMASTER's order, to the omitted ball, to an iris, in an outline mode that
# draws nothing, to the hand's added ball in its color, to the group-1 ball, and from the right eye to the mouth over
# the eye's iris. The faces: the mouth, one with an omitted corner and one with an added ball for a corner.
CU = b"""[Ballz Info]
45, 244, -1, -1, -2, 0, 8, -1
45, 244, -1, -1, 0, 0, 8, -1
15, 244, -1, -1, 1, 0, 8, -1
15, 244, -1, -1, 1, 0, 8, -1
200, 244, -1, -1, 2, 0, 8, -1
200, 244, -1, -1, 2, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
44, 244, -1, -1, -1, 4, 8, -1
45, 244, -1, -1, -1, 0, 8, -1
46, -1, -1, -1, -1, 0, 8, -1
[Move]
10, 4, 0, 0
[Add Ball]
1, 0, 30, -60, 45, 244, 0, 0, 0, 1, 18, 0, 1, -1
1, -4, 8, 10, 150, 244, 0, 0, 0, -1, 20, 8, 0, 1
1, 0, 0, 0, 201, 244, 0, 0, 0, -1, 50, 8, 0, -1
10, 10, 0, -2, 47, 244, 0, 0, 0, -1, 12, 8, 0, -1
[Linez]
0, 1, -1, -1, 244, 244, 100, 100, 1, 0
0, 10, -1, 16, -1, -1, 30, 50, 1
10, 11, -1, -1, -1, -1, 100, 100, 1
1, 4, -1, -1, -1, -1, 100, 100, 1
0, 12, -1, -1, 244, 244, 100, 100, 2
1, 16, -1, -2, 244, 244, 20, 100, 1, 1
1, 13, -1, -1, -1, -1, 100, 100, 1
2, 6, -1, 240, -1, -1, 30, 100, 1, 1
[Polygons]
6, 7, 8, 9, 50, -1, -1, 0, -1
6, 7, 10, 11, 50, -1, -1, 0, -1
6, 7, 8, 16, 50, -1, -1, 0, -1
[Eyes]
2, 3
4, 5
"""
# What lets the baby's head turn (tools/babyz/baby_appearance.py baby_head): the key balls, of which the third is the
# neck, here the body, the base balls of the head, and how far it turns and nods.
HEAD = b"""[Key Balls]
1
1
0
[Head Balls]
1
2
3
4
5
6
7
8
9
[Head Rotation Limits]
-35, 35
[Head Tilt Limits]
-20 25
"""


def write_baby(root: Path, frames=(0,)) -> None:
    """An installation whose baby enters with action 2, the sitting action of a fresh Nursery baby, playing `frames` of
    the one frame of its skeleton: the authored balls with a size change of 6 on ball 12."""
    header = bytearray(0xd74)
    struct.pack_into("<4H", header, 0, 0xd70, 14, 14, len(BALLS))
    struct.pack_into("<I", header, 12, 1)
    struct.pack_into("<2h", header, 0x1b6, 1, 1)
    struct.pack_into(f"<{len(BALLS)}H", header, 38, *(ball[5] for ball in BALLS))
    struct.pack_into("<I", header, 0xd70, 11)
    frame = struct.pack("<6hH", 0, 0, 0, 0, 0, 0, 0) + b"".join(struct.pack("<3h2H", *ball[:5]) for ball in BALLS)
    frame += struct.pack("<h2h", 1, 12, 6)
    script = script_fixture([[START, *frames, END]])
    struct.pack_into("<I", script, 82, 2)
    (root / "Resource").mkdir()
    (root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
        ("SCP", "BABY"): bytes(script), ("BHD", "BABY"): bytes(header),
        ("BDT", "BABY0"): struct.pack("<IH", 11 + len(frame), 14) + bytes(5) + frame,
        ("LNZ", "BABYMASTER"): MASTER, ("LNZ", "CU"): CU})[0])
    (root / "Babyz.exe").write_bytes(descriptors())


def converted_entry(game_dir: Path, colors: list[str]) -> tuple[dict, int, int]:
    """The converted form of the frames the baby enters a fresh Nursery with, in the palette `colors` and in the White
    Diaper of an installation that has it, as the prepared frames show the baby, and the action they play and the number
    of the first. The page enters the baby as adopted index 0 with load type 0 and shows its entry action's first
    variant (babyz/poses-and-saves.md)."""
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    entry = entry_animation(module, script_source(game_dir), 0, 0, pose_variant=0)
    candidate = entry["candidates"][0]
    sections, worn = baby_sections(module, colors), [*read_garments(game_dir, [WHITE_DIAPER]).values()]
    if worn:
        sections = dressed_sections(sections, worn)
    return live_frames(module, colors, candidate_poses(candidate), sections), entry["action"], candidate["frames"][0]


def frame_words(record) -> tuple[int, int]:
    """A ball's frame record words, whose signed bytes 6, 7 and 8 its converted record keeps as angles."""
    first, second, third = (angle & 255 for angle in record[3:])
    return second << 8 | first, third


def all_records(form: dict, number) -> list:
    """The records of every ball of a converted or packed frame drawn without tears: the base balls' and, for each
    added ball the form has a place for, its base ball's moved by the ball's offset, which that record's frame angles
    turn. The tears and a ball without a place have none."""
    base = form["frames"][str(number)]["frame"]
    if isinstance(base, str):
        base = unpack_frame(base, form["baseBallCount"])
    records = [list(record) for record in base]
    for index in range(len(base), len(form["balls"])):
        parent, *offset = [None] if index in form["tears"] else form["attached"].get(str(index), [None])
        records.append(None if parent is None else
                       [*attached_position({"position": base[parent][:3], "words": frame_words(base[parent])}, offset),
                        *base[parent][3:]])
    return records


def entry_frame(html: str) -> ET.Element:
    """The first frame of the baby's entry in a prepared pose view."""
    defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
    return defs.find("g[@id='entry-reference-0']")


def primitives(group: ET.Element):
    """A frame's primitives in drawing order. A group with an id, the part of a high chair frame drawn after the
    chair's tray (babyz/kitchen.md#the-prepared-kitchen), holds primitives of its own."""
    for item in group:
        if item.tag == "g" and item.get("id"):
            yield from primitives(item)
        else:
            yield item


def prepared_frame(group: ET.Element) -> dict:
    """A prepared frame's drawn balls deepest first, its pixels' colors, later primitives over earlier ones, and its
    irises, each with its eye's half-width and its own, its ring's color and width and the pixels of its eye that no
    primitive drawn after it paints. An iris with a ring is a circle whose stroke is the ring, inside the iris's
    half-width."""
    pixels, clips, irises = {}, {}, []
    for item in primitives(group):
        if item.tag == "clipPath":
            clips[item.get("id")] = {f"{x},{y}" for x, y in run_pixels(item.find("path").get("d"))}
        elif item.get("data-eye"):
            # The group of an eye: the iris, clipped with whatever else the page draws there.
            (iris,), (eye, half) = item, map(int, item.get("data-eye").split())
            clip = item.get("clip-path").removeprefix("url(#").removesuffix(")")
            ring = int(iris.get("stroke-width", 0))
            irises.append({"eye": eye, "half": half, "iris": int(iris.get("data-iris")),
                           "eyeCenter": iris.get("data-eye-center"), "from": iris.get("data-iris-from"),
                           "x": int(iris.get("cx")),
                           "y": int(iris.get("cy")), "radius": float(iris.get("r")) + ring / 2,
                           "color": iris.get("fill"), "ring": (iris.get("stroke"), ring), "clip": set(clips[clip])})
        else:
            for path in item.iter("path"):
                for x, y in run_pixels(path.get("d")):
                    pixels[f"{x},{y}"] = path.get("fill")
                    for iris in irises:
                        iris["clip"].discard(f"{x},{y}")
    return {"hits": json.loads(group.get("data-hit-balls")), "pixels": pixels, "irises": irises}


def live_frame(live: dict, hits: list) -> dict:
    """A live picture from live_pictures in the form of prepared_frame. The prepared frame is drawn about its own
    center, so the live one moves by the offset between the two pictures' deepest drawn balls."""
    _, x, y, _ = live["balls"][0]
    dx, dy = x - hits[0][1], y - hits[0][2]

    def moved(point: str) -> str:
        px, py = map(int, point.split(","))
        return f"{px - dx},{py - dy}"

    return {"hits": [[ball, bx - dx, by - dy, half] for ball, bx, by, half in live["balls"]],
            "pixels": {moved(point): color for point, color in live["pixels"].items()},
            "irises": [{"eye": iris["eye"], "half": iris["half"], "iris": iris["iris"],
                        "eyeCenter": f"{iris['eyeX'] - dx},{iris['eyeY'] - dy}",
                        "from": ",".join(map(str, iris["from"])), "x": iris["x"] - dx,
                        "y": iris["y"] - dy, "radius": iris["radius"], "color": iris["color"],
                        "ring": (iris.get("ringColor"), iris.get("ring", 0)),
                        "clip": {moved(point) for point in iris["clip"]}} for iris in live["irises"]]}


@unittest.skipUnless(NODE, "Node.js draws the converted baby with web/babyz/ball-model-drawing.mjs")
class AuthoredBabyDrawingTests(unittest.TestCase):
    def test_the_live_baby_matches_the_prepared_picture_of_its_entry_frame(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_baby(root)
            model, action, number = converted_entry(root, COLORS)
            group = entry_frame(entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True))
        self.assertEqual((action, number), (2, 0))
        self.assertEqual((model["scales"], model["drawSmallBalls"], model["drawLinesBeforeBalls"]),
                         ({"points": 128, "balls": 256}, True, False))
        # The hand moved by CU's [Move] in its own frame and ball 12 projected.
        self.assertEqual(model["frames"]["0"]["frame"][10:],
                         [[-52, 16, -8, 0, 0, 64], [40, 20, 0, 0, 0, 0], [30, 44, 10, 0, 0, 0]])
        # Both the ball without a bitmap and the omitted ball retain their attachment points.
        self.assertEqual(model["attached"], {"14": [1, -4, 8, 10], "15": [1, 0, 0, 0], "16": [10, 10, 0, -2]})
        self.assertEqual((model["baseBallCount"], model["addedGroups"], model["tears"]), (13, [1, 0, 0, 0], []))
        records = all_records(model, 0)
        # The omitted one lies at its parent, and the hand's is turned by the hand's frame words.
        self.assertEqual(records[13:], [None, [-4, -24, 10, 0, 0, 0], [0, -32, 0, 0, 0, 0], [-52, 6, -10, 0, 0, 64]])
        self.assertEqual([(ball["diameter"], ball["shown"]) for ball in model["balls"][10:]],
                         [(14, True), (10, False), (16, True), (0, False), (20, True), (50, False), (12, True)])
        self.assertEqual((model["balls"][14]["fill"], model["balls"][14]["texture"]), (150, None))
        self.assertEqual(model["balls"][16], {"diameter": 12, "shown": True, "fill": 47, "outline": -1,
                                              "outlineColor": 244, "fuzz": 0, "texture": None})
        # The line in outline mode 2 draws nothing and is left out. The drawing leaves out the line to the iris.
        self.assertEqual([(line["start"], line["end"], line["fill"], line["mode"]) for line in model["lines"]],
                         [(0, 1, -1, 0), (0, 10, 16, -1), (10, 11, -1, -1), (1, 4, -1, -1), (1, 16, -2, 1),
                          (1, 13, -1, -1), (2, 6, 240, 1)])
        self.assertEqual(model["polygons"], [{"vertices": [6, 7, 8, 9], "fill": 50},
                                             {"vertices": [6, 7, 10, 11], "fill": 50}])
        self.assertEqual(model["eyes"], [{"eye": 2, "iris": 4}, {"eye": 3, "iris": 5}])

        prepared = prepared_frame(group)
        # The after-tilt of the unturned baby, -13 as BABYMASTER names no facer, turns its top toward the viewer: the
        # hand now lies deeper than the head, and the lower mouth corners deeper than the eyes.
        self.assertEqual(model["actorTilt"], {"base": -7, "referenceBall": -1})
        self.assertEqual([hit[0] for hit in prepared["hits"]], [0, 12, 14, 10, 16, 1, 8, 9, 2, 3, 6, 7, 4, 5])
        self.assertIsNotNone(group.find("*[@data-face='0']"))
        # The right iris sits one pixel right of its eye's center, the left one is held two pixels out, and the line
        # from the right eye to the mouth hides part of the right iris.
        self.assertEqual([(iris["iris"], iris["x"] - int(iris["eyeCenter"].split(",")[0]))
                          for iris in prepared["irises"]], [(4, 1), (5, 2)])
        eye = {f"{x},{y}" for x, y in run_pixels(group.find("clipPath/path").get("d"))}
        self.assertLess(prepared["irises"][0]["clip"], eye)
        # The baby's ball state asks for the outline (babyz/live-drawing.md#the-outline-around-the-baby): the frame
        # ends with it, in palette color 244, on every pixel of the baby's shape that has none of the shape to one of
        # its sides.
        self.assertEqual((group[-1].get("data-outline"), group[-1].get("fill")), ("", COLORS[244]))
        drawn = prepared["pixels"]
        sides = lambda x, y: (f"{x - 1},{y}", f"{x + 1},{y}", f"{x},{y - 1}", f"{x},{y + 1}")
        self.assertEqual({f"{x},{y}" for x, y in run_pixels(group[-1].get("d"))},
                         {point for point in drawn
                          if any(side not in drawn for side in sides(*map(int, point.split(","))))})

        # The converted form asks for the outline too (tools/babyz/baby_model.py baby_form).
        self.assertIs(model["outline"], True)
        live, = live_pictures([{**model, "frame": records}])
        moved = live_frame(live, prepared["hits"])
        self.assertEqual(moved["hits"], prepared["hits"])
        self.assertEqual(moved["pixels"], prepared["pixels"])
        self.assertEqual(moved["irises"], prepared["irises"])


if __name__ == "__main__":
    unittest.main()
