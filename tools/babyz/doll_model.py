"""Convert a resting Babyz doll to the form the shared ball renderer draws in the browser
(web/babyz/ball-model-drawing.mjs, babyz/doll-models.md#in-the-browser).

The form holds the resting frame's ball records after ModifyRawBallzData and the added balls' attachment (position and
frame angles), the LNZ fields the renderer reads, the after-tilt's base and facer ball, each texture with the palette
index every pixel value takes on one ball color, and the palette. The browser does the rest: scale, turn, tilt, sizes,
bounds, draw order and every pixel. The baby's frame takes the same form (tools/babyz/baby_model.py).
"""
from base64 import b64encode
from bisect import bisect_right
from pathlib import Path

from server.petz.assets import AssetError, PeFile, draw_small_balls, lnz_sections, move_specs, project_ball_specs
from server.petz.scp import ScpFile, command_table, motion_frames
from tools.babyz.ball_raster import TILE, Texture, load_texture
from tools.babyz.base_pose import animation_layout, decode_animation_group
from tools.babyz.milk_materials import doll_materials, frame_angles
from tools.babyz.pose_preview import moved_pose_balls
from tools.babyz.nursery_preview import ALL_DOLLS, OUTLINED_TOYS, RESTING_3D_TOYS
from tools.babyz.program import script_source
from tools.babyz.restored_toys import normalized_lnz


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
    if toy not in ALL_DOLLS:
        raise AssetError(f"{toy} is not a doll")
    model, _, roll = RESTING_3D_TOYS[toy]
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    report = doll_materials(module, script_source(game_dir), colors, model, toy, roll)
    return toy_model(module, colors, toy, report)


# 0 is empty. 1, 2 and 10 are idle variants, separate from the poses and their transitions.
DOLL_ACTIONS = tuple(n for n in range(3, 25) if n != 10)


def has_doll_actions(game_dir: Path) -> bool:
    """A resting-only model can still be shown on a Nursery page. A partial movement script is an error."""
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    script = ScpFile(module.get("SCP", "DOLL"), command_table(script_source(game_dir)))
    if set(script.actions) == {4}:
        return False
    if not all(n in script.actions and script.actions[n].scripts for n in DOLL_ACTIONS):
        raise AssetError("The DOLL script is missing a pose or transition")
    return True


def playable_dolls(game_dir: Path, colors: list[str], names) -> dict:
    """Keep only the resting, carried and transition scripts, with each pose stored once per appearance."""
    from tools.babyz.baby_model import pack_frame

    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    commands = script_source(game_dir)
    script = ScpFile(module.get("SCP", "DOLL"), command_table(commands))
    actions = {n: motion_frames(script.scripts[script.actions[n].scripts[0]]) for n in DOLL_ACTIONS}
    header = module.get("BHD", "DOLL")
    _, ends = animation_layout(header)
    poses = {}
    previous = None
    for number in sorted({frame for sequence in actions.values() for frame in sequence}):
        group = bisect_right(ends, number)
        if group != previous:
            animation = decode_animation_group(header, module.get("BDT", f"DOLL{group}"), group)
            previous = group
        pose = animation["frames"][number - animation["firstFrame"]]
        if pose["sizeChanges"]:
            raise AssetError(f"Doll frame {number} changes ball sizes")
        poses[number] = pose["balls"]

    models = {}
    for toy in sorted(set(names)):
        if toy not in ALL_DOLLS:
            raise AssetError(f"{toy} is not a doll")
        name, _, roll = RESTING_3D_TOYS[toy]
        report = doll_materials(module, commands, colors, name, toy, roll)
        model = toy_model(module, colors, toy, report)
        del model["palette"], model["frame"]
        sections = lnz_sections(normalized_lnz(module, name))
        moves = move_specs(sections, len(report["balls"]))
        projects = project_ball_specs(sections, len(model["balls"]))
        frames = {number: pack_frame([[*ball["position"], *frame_angles(ball["words"])]
                                      for ball in moved_pose_balls(pose, moves, projects)])
                  for number, pose in poses.items()}
        attached = [[ball["parent"], *ball["offset"]] if ball["active"] else None
                    for ball in report["addedBalls"]]
        models[toy] = {**model, "frames": frames, "attached": attached}
    return {"palette": colors, "models": models, "actions": actions}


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
        if paint["diameterPercent"] > 100:
            raise AssetError(f"{toy} paint ball needs a size up to 100 percent")
        if paint["diameterPercent"] < 0:
            continue
        entry = {"ball": paint["ball"], "size": paint["diameterPercent"], "direction": paint["direction"],
                 "project": paint["project"], "fill": paint["fill"]["index"], "fuzz": paint["fuzz"],
                 "texture": texture(paint["texture"], paint["fill"]["index"])}
        if paint["outline"] != -1:
            entry["outline"] = paint["outline"]
            entry["outlineColor"] = _index(paint["outlineColor"])
        paints.append(entry)
    # A doll's ball state asks for the outline, and so do the Rattle's and the Spoon's (OUTLINED_TOYS).
    return {"name": toy, "palette": list(colors), "roll": roll, "actorTilt": report["actorTilt"],
            "scales": report["scales"], "drawSmallBalls": draw_small_balls(lnz_sections(normalized_lnz(module, model))),
            "drawLinesBeforeBalls": report["drawLinesBeforeBalls"], "restingAction": report.get("restingAction"),
            "frame": frame, "balls": balls, "lines": lines, "paintBalls": paints, "textures": textures,
            "outline": toy in OUTLINED_TOYS}
