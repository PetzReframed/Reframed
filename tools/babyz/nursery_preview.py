"""Write a local PNG preview of the Nursery backdrop from a Babyz installation."""

import argparse
import math
import os
from pathlib import Path
import xml.etree.ElementTree as ET

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap, png_image
from tools.babyz.ball_raster import Material, load_texture, run_pixels
from tools.babyz.milk_materials import doll_materials, toy_materials
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_lines import PoseLine, room_shapes
from tools.babyz.program import script_source
from tools.babyz.restored_toys import (RESTORED_3D_TOYS, RESTORED_DOLLS, RESTORED_RATTLES, RESTORED_SPOONS,
                                       restored_skeleton, restored_source_module)


CRIB_FRONT = ("NURSERY_CRIB", "Front")
STARTUP_PROPS = (
    ("NURSERY_L_WIND", "L_Wind_State0"),
    ("NURSERY_R_WIND", "R_Wind_State0"),
    CRIB_FRONT,
    ("NURSERY_SPACE_MOBILE", "Normal"),
)
# Each picture book has its own module and five spreads. The book's rest table (VA 0x7b4868) names the frame
# under the two pictures of a spread (babyz/toys.md#the-picture-books).
PICTURE_BOOKS = {f"{kind} Book": f"PICBOOK_X{number}" for number, kind in enumerate(
    ("Alphabet", "Color", "Number", "Shape", "Toy"), 1)}
BOOK_SPREADS = ("FrontRest", "MiddleRest", "MiddleRest", "MiddleRest", "BackRest")
# GetCurrentPageConcepts (slot +0x3f4) lists the words a spread accepts. GetCurrentPagePictureBookReaction
# (+0x3f8) chooses a separate reply. Shape Book's second spread accepts 12 but replies with 98. Number Book
# writes the page number to the reaction's count at +0x1c instead (RVA 0x1340).
BOOK_LESSONS = {
    "Alphabet Book": [{"concepts": [letter, picture], "reaction": picture}
                      for letter, picture in enumerate((9, 34, 107, 106, 10), 21)],
    "Color Book": [{"concepts": [color], "reaction": color} for color in range(26, 31)],
    "Number Book": [{"concepts": [15 + page], "count": page} for page in range(1, 6)],
    "Shape Book": [{"concepts": [11, 88], "reaction": 88}, {"concepts": [12], "reaction": 98},
                   {"concepts": [13, 96], "reaction": 96}, {"concepts": [14], "reaction": 14},
                   {"concepts": [15], "reaction": 15}],
    "Toy Book": [{"concepts": [toy], "reaction": toy} for toy in (88, 96, 98, 90, 89)],
}
# All five spreads have the same bounds for a saved book's place in the draw order.
RESTING_2D_TOYS = {"Rubber Star Ball": ("BALL_S1", "RestingA"), "Intercom": ("INTERCOM_X1", "OnResting"),
                   **{book: (name, BOOK_SPREADS[0]) for book, name in PICTURE_BOOKS.items()}}
# Model resource, element ID and resting roll (engine units, 256 per turn). Each toy's InitToyExtraCode names
# its model at toy module RVA 0x1120. babyz/nursery.md traces the rolls and the dolls' resting action.
RESTING_3D_TOYS = {"Milk Bottle": ("MILK", "milk-bottle", 64), "Rattle": ("RATTLE", "rattle", -64),
                   "Panda Bear": ("PANDA", "panda-bear", 0), "Pink Rag Doll": ("DOLLY", "pink-rag-doll", 0),
                   "Brown Rag Doll": ("DOLLY2", "brown-rag-doll", 0), "Teddy Bear": ("BROWNTEDDY", "teddy-bear", 0),
                   "Big Teddy Bear": ("BIGWHITETEDDY", "big-teddy-bear", 0), "Clown Doll": ("CLOWN", "clown-doll", 0),
                   # The Spoon draws each resting turn at random (the shared GetRestingX, Y and Z of Sprite_Spoon,
                   # VA 0x58b810 and 0x58b890), and the page draws it unturned.
                   "Spoon": ("SPOON", "spoon", 0),
                   "Food Blob": ("FOODBLOB", "food-blob", 0),
                   # The Medicine Dropper's GetRestingX, Y and Z are that shared code too, and its InitToyExtraCode
                   # loads the model Dropper (module RVA 0x1123-0x1131, babyz/toys.md#the-medicine-dropper).
                   "Medicine Dropper": ("DROPPER", "medicine-dropper", 0),
                   **RESTORED_3D_TOYS}
# These share the Sprite_Doll class with its DOLL skeleton and script.
DOLLS = {"Panda Bear", "Pink Rag Doll", "Brown Rag Doll", "Clown Doll", "Teddy Bear", "Big Teddy Bear"}
ALL_DOLLS = DOLLS | set(RESTORED_DOLLS)
# The toys whose ball state asks for the outline around the model: the dolls through Sprite_Doll::InitToyExtraCode
# (Babyz.exe VA 0x69c6d5 and 0x69c6df), and the Rattle, the Spoon and the Medicine Dropper through their modules' own
# (module VA 0x10001278 and 0x1000127e, 0x1000113d and 0x10001143, 0x10001139 and 0x1000113f). The Milk Bottle's
# module sets neither byte (babyz/live-drawing.md#the-outline-around-the-baby).
OUTLINED_TOYS = ALL_DOLLS | {"Rattle", "Spoon", "Medicine Dropper", *RESTORED_RATTLES, *RESTORED_SPOONS}


def first_fill_points(width: int, height: int) -> list[tuple[str, tuple[int, int]]]:
    # Area_Nursery::RealFillOnce creates the toys in this order (Nursery module RVA 0x1c90). It takes the
    # larger layout only for a shell rectangle wider than 1000 and taller than 680 pixels (RVA 0x1d22-0x1d54).
    points = [("Red Picture Frame", (639, 68)), ("Rubber Star Ball", (198, 271)),
              ("Milk Bottle", (249, 233)), ("Intercom", (465, 271))]
    if width > 1000 and height > 680:
        return points + [("Panda Bear", (425, 545)), ("Pink Rag Doll", (870, 492)), ("Rattle", (761, 570))]
    return points + [("Pink Rag Doll", (491, 419)), ("Rattle", (370, 429))]


def draw_frame(indices: bytearray | list[int | None], width: int, height: int, frame: dict, dx: int = 0, dy: int = 0) -> None:
    left, top = frame["left"] + dx, frame["top"] + dy
    # FLM scanlines are padded and bottom-up. Native DrawFilmstripImage masks index 253.
    for y in range(max(0, top), min(height, top + frame["height"])):
        row = (top + frame["height"] - 1 - y) * frame["stride"]
        for x in range(max(0, left), min(width, left + frame["width"])):
            pixel = frame["pixels"][row + x - left]
            if pixel != 253:
                indices[y * width + x] = pixel


def named_frame(frames: list[dict], name: str, comment: str) -> int:
    for index, frame in enumerate(frames):
        if frame["name"] == comment:
            return index
    raise AssetError(f"{name} has no {comment} frame")


def centering_offset(frame: dict, center: tuple[int, int]) -> tuple[int, int]:
    return (center[0] - int((frame["left"] + frame["right"]) / 2),
            center[1] - int((frame["top"] + frame["bottom"]) / 2))


def toy_filmstrip(game_dir: Path, toy: str, name: str) -> list[dict]:
    """The frames of one filmstrip of a toy module in Resource/Toyz."""
    module = PeFile(game_dir / "Resource/Toyz" / f"{toy}.toy")
    return decode_legacy_filmstrip(module.get("FLH", name), module.get("FLM", name))["frames"]


def resting_2d_toy(game_dir: Path, toy: str, center: tuple[int, int]) -> tuple[dict, int, int]:
    name, comment = RESTING_2D_TOYS[toy]
    frames = toy_filmstrip(game_dir, toy, name)
    frame = frames[named_frame(frames, name, comment)]
    return frame, *centering_offset(frame, center)


def posed_3d_toys(game_dir: Path, colors: list[str], toy: str, rolls, hidden: tuple[int, ...] = (),
                  groups: tuple[int, ...] = (0,), fills: dict[int, int] | None = None,
                  skeleton_frame: int | None = None) -> list[dict]:
    """Draw a single-pose 3D toy at each of `rolls`, in engine units of 256 a turn, without the `hidden` balls, with
    the added balls of `groups` and the palette index `fills` gives a ball instead of its own, in `skeleton_frame` or
    the model's single base pose. Each drawing holds its frame `bounds` and every ball's position in `points`, both
    relative to the model origin, and its `shapes` drawn around that origin."""
    model = RESTING_3D_TOYS[toy][0]
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    commands = script_source(game_dir) if toy in ALL_DOLLS else None
    skeleton = restored_skeleton(toy)
    loaded = {}
    poses = []
    for roll in rolls:
        if toy in ALL_DOLLS:
            report = doll_materials(module, commands, colors, model, toy, roll)
        else:
            report = toy_materials(module, colors, model, toy, roll, skeleton=skeleton, groups=groups, frame=skeleton_frame)
        frame = report["restingFrame"]
        textures = []
        for texture in report["textures"]:
            key = texture["name"], texture["mode"], tuple(texture["tile"])
            if key not in loaded:
                loaded[key] = load_texture(module, *key, colors)
            textures.append(loaded[key])
        turns = report["textureTurns"]

        def material(ball, turn):
            # A texture index outside the toy's list draws the ball untextured.
            texture = textures[ball["texture"]] if 0 <= ball["texture"] < len(textures) else None
            edge = ball["outlineColor"]["rgb"] if ball["outlineColor"] else None
            return Material(ball["outline"], edge, ball["fuzz"], ball["fill"]["index"], texture, tuple(turn))

        balls, materials = {}, {}
        every_ball = report["balls"] + report["addedBalls"]
        for index, (point, ball) in enumerate(zip(report["restingModelPose"]["points"], every_ball, strict=True)):
            half = frame["ballHalfWidths"][index]
            # DisplayBallzFrame draws an active, unomitted ball with a positive half-width (VA 0x48d346-0x48d527).
            if not ball["omitted"] and ball.get("active", True) and half > 0 and index not in hidden:
                bx, by, bz = point["restingXYZ"]
                if fills and index in fills:
                    # XBallz::SetBallColor gives the ball another palette color.
                    ball = {**ball, "fill": {"index": fills[index], "rgb": colors[fills[index]]}}
                # XBallz::ZOrder draws larger depths first and keeps ball order for ties. room_shapes sorts ascending.
                balls[index] = (-bz, bx, by, half, ball["fill"]["rgb"])
                materials[index] = material(ball, turns[index])
        paints = {}
        for paint in report["restingPaint"]:
            spec = report["paintBalls"][paint["paint"]]
            parent = materials.get(paint["parent"])
            # DrawPaintBallz moves a paint texture with its textured parent's angles (VA 0x48bb79-0x48bbd4).
            turn = parent.turn if parent and parent.textured() else (0, 0)
            paints.setdefault(paint["parent"], []).append(
                (paint["rect"], paint["fill"]["rgb"], material(spec, turn)))
        lines = [PoseLine(line["start"], line["end"], line["fillIndex"], line["startWidthPercent"],
                          line["endWidthPercent"], fuzz=line["fuzz"], outline=line["fullOutline"],
                          left=line["leftColor"]["index"] if line["leftColor"] else -1,
                          right=line["rightColor"]["index"] if line["rightColor"] else -1)
                 for line in report["lines"]]
        # A doll, the Rattle and the Spoon are drawn with the outline (OUTLINED_TOYS).
        poses.append({"bounds": tuple(frame["boundsLTRB"]),
                      "points": [tuple(point["restingXYZ"][:2]) for point in report["restingModelPose"]["points"]],
                      "shapes": room_shapes(balls, lines, report["drawLinesBeforeBalls"], colors, 0, 0,
                                            paints=paints, materials=materials, outline=toy in OUTLINED_TOYS)})
    return poses


def resting_3d_toy(game_dir: Path, colors: list[str], toy: str, center: tuple[int, int],
                   width: int, height: int, hidden: tuple[int, ...] = (), groups: tuple[int, ...] = (0,),
                   fills: dict[int, int] | None = None) -> dict | None:
    """Place a single-pose 3D toy at its first-fill point in its resting orientation, without the `hidden` balls,
    with the added balls of `groups` and the palette index `fills` gives a ball instead of its own.
    `points` holds every ball's resting position relative to `origin`."""
    # Host::InitFillToyz creates no toy when the module cannot be loaded (VA 0x5e3709).
    source_mod = restored_source_module(toy) or toy
    if not (game_dir / "Resource/Toyz" / f"{source_mod}.toy").is_file():
        return None
    if toy in RESTORED_3D_TOYS:
        rez_path = game_dir / "Resource/BabyzRez.dll"
        if not rez_path.is_file() or not any((r.kind, r.name.upper()) == ("LNZ", RESTORED_3D_TOYS[toy][0])
                                             for r in PeFile(rez_path).resources):
            return None
    _, element, roll = RESTING_3D_TOYS[toy]
    pose, = posed_3d_toys(game_dir, colors, toy, (roll,), hidden, groups, fills)
    left, top, right, bottom = pose["bounds"]
    w, h = right - left, bottom - top
    # The first PopScript keeps the zeroed sprite rectangle's top-left and takes the frame size. SetDrawPoint
    # centers it on the point, and each later update holds its midpoint.
    x, y = centering_offset({"left": 0, "top": 0, "right": w, "bottom": h}, center)
    if w <= width and h <= height:
        # ClipToPlaypen moves the rectangle inside the room on the toy's first update.
        x, y = max(0, min(x, width - w)), max(0, min(y, height - h))
    return {"name": toy, "id": element, "rect": (x, y, x + w, y + h), "origin": (x - left, y - top),
            "points": pose["points"], "shapes": pose["shapes"]}


def draw_shapes(indices: bytearray | list[int | None], width: int, height: int, shapes: str,
                colors: list[str], origin: tuple[int, int]) -> None:
    """Draw room shapes in document order with their palette indices.

    A run path fills its own pixels. An iris circle fills each pixel whose center lies inside it and inside the
    pixels of its group's clip path."""
    palette_index = {}
    for index, color in enumerate(colors):
        palette_index.setdefault(color, index)
    ox, oy = origin
    clips = {}

    def draw(shape, clip=None):
        if shape.tag == "g":
            for child in shape:
                draw(child, clips.get(shape.get("clip-path"), clip))
            return
        if shape.tag == "clipPath":
            clips[f"url(#{shape.get('id')})"] = set(run_pixels(shape[0].get("d")))
            return
        fill = palette_index[shape.get("fill")]
        if shape.tag == "path":
            for x, y in run_pixels(shape.get("d")):
                if 0 <= x + ox < width and 0 <= y + oy < height:
                    indices[(y + oy) * width + x + ox] = fill
            return
        cx, cy, r = (float(shape.get(key)) for key in ("cx", "cy", "r"))
        for y in range(max(0, math.floor(cy - r) + oy), min(height, math.ceil(cy + r) + oy)):
            for x in range(max(0, math.floor(cx - r) + ox), min(width, math.ceil(cx + r) + ox)):
                inside = (x + 0.5 - ox - cx) ** 2 + (y + 0.5 - oy - cy) ** 2 <= r * r
                if inside and (clip is None or (x - ox, y - oy) in clip):
                    indices[y * width + x] = fill

    for shape in ET.fromstring(f"<g>{shapes}</g>"):
        draw(shape)


def draw_resting_toys(game_dir: Path, indices: bytearray | list[int | None], width: int, height: int,
                      colors: list[str]) -> None:
    toys = []
    for creation, (toy, center) in enumerate(first_fill_points(width, height)):
        if toy in RESTING_2D_TOYS:
            frame, dx, dy = resting_2d_toy(game_dir, toy, center)
            toys.append((frame["bottom"] + dy, creation, draw_frame, (frame, dx, dy)))
        elif toy in RESTING_3D_TOYS and (placed := resting_3d_toy(game_dir, colors, toy, center, width, height)):
            toys.append((placed["rect"][3], creation, draw_shapes, (placed["shapes"], colors, placed["origin"])))
    # Host::FixZOrder sorts new toys by rectangle bottom. Equal bottoms keep creation order (VA 0x5e61fc).
    for _, _, draw, arguments in sorted(toys, key=lambda toy: toy[:2]):
        draw(indices, width, height, *arguments)


def saved_frame_offset(frame, rect, width: int, height: int, name: str, *, clip_to_playpen: bool = False) -> tuple[int, int]:
    left, top, right, bottom = rect
    if left == right and top == bottom:
        dx, dy = centering_offset(frame, (left, top))
    elif (right - left, bottom - top) == (frame["width"], frame["height"]):
        dx, dy = left - frame["left"], top - frame["top"]
    elif clip_to_playpen and left < right and top < bottom:
        # Filmstrip::Update centers the first active frame on the existing draw rectangle.
        dx, dy = centering_offset(frame, (int((left + right) / 2), int((top + bottom) / 2)))
    else:
        raise AssetError(f"Unsupported saved draw rectangle for {name}")
    x, y = dx + frame["left"], dy + frame["top"]
    if clip_to_playpen and frame["width"] <= width and frame["height"] <= height:
        x = max(0, min(x, width - frame["width"]))
        y = max(0, min(y, height - frame["height"]))
        return x - frame["left"], y - frame["top"]
    if x < 0 or y < 0 or x + frame["width"] > width or y + frame["height"] > height:
        raise AssetError(f"Saved {name} lies outside the prepared Nursery")
    return dx, dy


def draw_red_picture_frame(game_dir: Path, indices: bytearray | list[int | None], width: int, height: int,
                           palette: list[str], center: tuple[int, int], *, saved_rect=None) -> tuple[tuple[int, ...], tuple[int, ...]]:
    toy = PeFile(game_dir / "Resource/Toyz/Red Picture Frame.toy")
    frames = decode_legacy_filmstrip(toy.get("FLH", "PICT_R1"), toy.get("FLM", "PICT_R1"))["frames"]
    index = named_frame(frames, "PICT_R1", "HangingA")
    if index + 9 >= len(frames):
        raise AssetError("PICT_R1 is missing the hanging picture inset")
    frame, inset = frames[index], frames[index + 9]
    dx, dy = (centering_offset(frame, center) if saved_rect is None else
              saved_frame_offset(frame, saved_rect, width, height, "Red Picture Frame", clip_to_playpen=True))
    draw_frame(indices, width, height, frame, dx, dy)

    stock = PeFile(game_dir / "Resource/BabyzRez.dll")
    pw, ph, photo, colors = indexed_bitmap(stock.get("BMP", "PICTURE2"))
    if (pw, ph) != (inset["width"], inset["height"]) or colors != palette:
        raise AssetError("PICTURE2 requires scaling or palette conversion for this Nursery")
    left, top = inset["left"] + dx, inset["top"] + dy
    start, stop = max(0, left), min(width, left + pw)
    if start < stop:
        for y in range(max(0, top), min(height, top + ph)):
            src = (y - top) * pw + start - left
            indices[y * width + start:y * width + stop] = photo[src:src + stop - start]
    return ((frame["left"] + dx, frame["top"] + dy, frame["width"], frame["height"]),
            (left, top, pw, ph))


def write_preview(game_dir: Path, output: Path, *, crib_front: bool = False, startup_props: bool = False,
                  red_picture_frame: bool = False, first_fill_toys: bool = False) -> None:
    room = PeFile(game_dir / NURSERY_MODULE)
    width, height, indices, colors = indexed_bitmap(room.get("BMP", "NURSERY"))
    composite = bytearray(indices)
    layers = ()
    if startup_props:
        layers = STARTUP_PROPS
    elif crib_front:
        layers = (CRIB_FRONT,)
    for name, comment in layers:
        frames = decode_legacy_filmstrip(room.get("FLH", name), room.get("FLM", name))["frames"]
        draw_frame(composite, width, height, frames[named_frame(frames, name, comment)])
    if red_picture_frame or first_fill_toys:
        draw_red_picture_frame(game_dir, composite, width, height, colors, (639, 68))
    if first_fill_toys:
        draw_resting_toys(game_dir, composite, width, height, colors)
    png = png_image(width, height, bytes(composite), colors)
    with output.open("xb") as file:
        file.write(png)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--crib-front", action="store_true", help="Draw the crib's Front frame on the backdrop")
    mode.add_argument("--startup-props", action="store_true", help="Draw the fresh windows, crib front and space mobile")
    parser.add_argument("--red-picture-frame", action="store_true", help="Include the first-entry frame and stock picture")
    parser.add_argument("--first-fill-toys", action="store_true",
                        help="Include the red picture frame, star ball, milk bottle, intercom, both dolls and rattle")
    parser.add_argument("output", type=Path, help="Path for a new PNG file")
    args = parser.parse_args()
    if not args.game_dir:
        parser.exit(2, "Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation.\n")
    try:
        write_preview(args.game_dir, args.output, crib_front=args.crib_front, startup_props=args.startup_props,
                      red_picture_frame=args.red_picture_frame, first_fill_toys=args.first_fill_toys)
    except (AssetError, OSError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
