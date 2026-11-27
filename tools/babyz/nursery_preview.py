"""Write a local PNG preview of the Nursery backdrop from a Babyz installation."""

import argparse
import os
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap, png_image
from tools.babyz.nursery_inventory import NURSERY_MODULE


CRIB_FRONT = ("NURSERY_CRIB", "Front")
STARTUP_PROPS = (
    ("NURSERY_L_WIND", "L_Wind_State0"),
    ("NURSERY_R_WIND", "R_Wind_State0"),
    CRIB_FRONT,
    ("NURSERY_SPACE_MOBILE", "Normal"),
)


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


def draw_resting_toys(game_dir: Path, indices: bytearray | list[int | None], width: int, height: int) -> None:
    for toy, name, comment, center in (
        ("Rubber Star Ball", "BALL_S1", "RestingA", (198, 271)),
        ("Intercom", "INTERCOM_X1", "OnResting", (465, 271)),
    ):
        module = PeFile(game_dir / "Resource/Toyz" / f"{toy}.toy")
        frames = decode_legacy_filmstrip(module.get("FLH", name), module.get("FLM", name))["frames"]
        frame = frames[named_frame(frames, name, comment)]
        draw_frame(indices, width, height, frame, *centering_offset(frame, center))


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
        draw_resting_toys(game_dir, composite, width, height)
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
    parser.add_argument("--first-fill-toys", action="store_true", help="Include the red picture frame, star ball and intercom")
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
