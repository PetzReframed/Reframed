"""Convert a resting Babyz doll to the form the shared ball renderer draws in the browser
(web/babyz/ball-model-drawing.mjs, babyz/doll-models.md#in-the-browser).

The form holds the resting frame's ball records after ModifyRawBallzData and the added balls' attachment (position and
frame angles), the LNZ fields the renderer reads, the after-tilt's base and facer ball, each texture with the palette
index every pixel value takes on one ball color, and the palette. The browser does the rest: scale, turn, tilt, sizes,
bounds, draw order and every pixel. The baby's frame takes the same form (tools/babyz/baby_model.py).
"""
from base64 import b64encode
from pathlib import Path

from server.petz.assets import AssetError, PeFile, draw_small_balls, lnz_sections
from tools.babyz.ball_raster import TILE, Texture, load_texture
from tools.babyz.milk_materials import doll_materials
from tools.babyz.nursery_preview import DOLLS, OUTLINED_TOYS, RESTING_3D_TOYS


def _index(color: dict | None) -> int:
    return -1 if color is None else color["index"]


def model_ball(diameter: int, shown: bool, fill: int, outline: int, outline_color: int, fuzz: int,
               texture: int | None = None) -> dict:
    """One ball of the form: its diameter before the ball scale, its palette indices (-1 for none) and its texture."""
    if outline < -2:
        raise AssetError(f"Ball outline mode {outline} is not supported")
    return {"diameter": diameter, "shown": shown, "fill": fill, "outline": outline, "outlineColor": outline_color,
            "fuzz": fuzz, "texture": texture}


def model_line(start: int, end: int, fill: int, left: int, right: int, start_width: int, end_width: int, outline: int,
               fuzz: int) -> dict | None:
    """One [Linez] row of the form, or None for a line that draws nothing."""
    # XDrawLine draws nothing in another outline mode (babyz/nursery.md#drawing-balls-lines-and-paint).
    if outline not in (-1, 0, 1):
        return None
    return {"start": start, "end": end, "fill": fill, "left": left, "right": right, "startWidth": start_width,
            "endWidth": end_width, "outline": outline, "fuzz": fuzz}


def texture_entry(bitmap: Texture, color: int) -> dict:
    """One texture of the form: the bitmap's pixel values and the palette index each takes on a ball of palette
    index `color`, -1 where the texture is transparent."""
    return {"width": bitmap.width, "height": bitmap.height, "pixels": b64encode(bitmap.pixels).decode("ascii"),
            "colors": [-1 if index is None else index
                       for index in (bitmap.color(value, color) for value in range(256))]}


def doll_model(game_dir: Path, colors: list[str], toy: str) -> dict:
    """The converted form of one doll at its resting action, in the palette `colors`."""
    if toy not in DOLLS:
        raise AssetError(f"{toy} is not a doll")
    model, _, roll = RESTING_3D_TOYS[toy]
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    report = doll_materials(module, (game_dir / "Babyz.exe").read_bytes(), colors, model, toy, roll)
    return toy_model(module, colors, toy, report)


def toy_model(module: PeFile, colors: list[str], toy: str, report: dict) -> dict:
    """The resting model shared by the Nursery's dolls and the Kitchen's Spoon and Milk Bottle."""
    model, _, roll = RESTING_3D_TOYS[toy]
    loaded, entries, textures = {}, {}, []

    def texture(number: int, color: int) -> int | None:
        # A listed, loaded texture draws only on a ball color from 10 through 229 (SetBallTextureInfo, Babyz.exe VA
        # 0x48b36d-0x48b373). The renderer reads each bitmap with one palette index per pixel value and ball color.
        if not 0 <= number < len(report["textures"]) or not 10 <= color <= 229:
            return None
        row = report["textures"][number]
        if tuple(row["tile"]) != (TILE, TILE):
            raise AssetError(f"{toy} texture {row['name']} names a tile the shared renderer does not draw")
        key = row["name"], row["mode"]
        if key not in loaded:
            loaded[key] = load_texture(module, row["name"], row["mode"], (TILE, TILE), colors)
        bitmap = loaded[key]
        if bitmap is None:
            return None
        if (key, color) not in entries:
            entries[key, color] = len(textures)
            textures.append(texture_entry(bitmap, color))
        return entries[key, color]

    balls, frame = [], []
    for ball, point, angles in zip(report["balls"] + report["addedBalls"], report["restingModelPose"]["points"],
                                   report["frameAngles"], strict=True):
        active = ball.get("active", True)
        balls.append(model_ball(ball["baseSize"] + ball["sizeDifference"], active and not ball["omitted"],
                                ball["fill"]["index"], ball["outline"], _index(ball["outlineColor"]), ball["fuzz"],
                                texture(ball["texture"], ball["fill"]["index"])))
        # An added ball of an inactive group has no position (GetCartesianCoordinates parks it, VA 0x487a00).
        frame.append([*point["baseXYZ"], *angles] if active else None)
    lines = [entry for entry in (model_line(row["start"], row["end"], row["fillIndex"], _index(row["leftColor"]),
                                            _index(row["rightColor"]), row["startWidthPercent"], row["endWidthPercent"],
                                            row["fullOutline"], row["fuzz"]) for row in report["lines"])
             if entry is not None]
    paints = []
    for paint in report["paintBalls"]:
        if paint["outline"] != -1 or paint["diameterPercent"] > 100:
            raise AssetError(f"{toy} paint ball needs no outline and a size up to 100 percent")
        if paint["diameterPercent"] < 0:
            continue
        paints.append({"ball": paint["ball"], "size": paint["diameterPercent"], "direction": paint["direction"],
                       "project": paint["project"], "fill": paint["fill"]["index"], "fuzz": paint["fuzz"],
                       "texture": texture(paint["texture"], paint["fill"]["index"])})
    # A doll's ball state asks for the outline, and so do the Rattle's and the Spoon's (OUTLINED_TOYS).
    return {"name": toy, "palette": list(colors), "roll": roll, "actorTilt": report["actorTilt"],
            "scales": report["scales"], "drawSmallBalls": draw_small_balls(lnz_sections(module.get("LNZ", model))),
            "drawLinesBeforeBalls": report["drawLinesBeforeBalls"], "restingAction": report.get("restingAction"),
            "frame": frame, "balls": balls, "lines": lines, "paintBalls": paints, "textures": textures,
            "outline": toy in OUTLINED_TOYS}
