"""Read the declared materials and resting model-space coordinates of the 3D toys."""

from bisect import bisect_right
import math

from server.petz.assets import (AssetError, PeFile, _key_ball_references, default_scale_specs, draw_small_balls,
                                lnz_sections, move_specs, numbers, project_ball_specs)
from server.petz.scp import ScpFile, command_table, motion_frames
from tools.babyz.ball_raster import texture_list, texture_turn
from tools.babyz.base_pose import animation_layout, decode_animation_group, decode_base_pose
from tools.babyz.pose_preview import moved_pose_balls
from tools.babyz.pose_tears import (AFTER_TILT_BASE, after_tilt, attached_position, offset_position, rotate_pair,
                                    rotation_coefficients)

# GetCartesianCoordinates parks an added ball of an inactive group at this point (VA 0x487a00-0x487a1f).
PARKED_BALL = 0x5000
# Sprite_Doll::Sprite_Doll sets the resting action (VA 0x69c6a5).
DOLL_RESTING_ACTION = 4


def _signed(value: int, bits: int) -> int:
    sign_bit = 1 << (bits - 1)
    return (value + sign_bit) % (sign_bit * 2) - sign_bit


def _round(value: float) -> int:
    # The paint routines round halves away from zero (PaintBallInfo::Update and CalcBounds, VA 0x4c3a1f, 0x4c3db2).
    return int(math.copysign(math.floor(abs(value) + 0.5), value))


def frame_angles(words) -> list[int]:
    """A ball's frame angles, the signed bytes 6, 7 and 8 of its frame record, for the live renderer."""
    first, second = words
    return [_signed(first & 255, 8), _signed(first >> 8, 8), _signed(second & 255, 8)]


def resting_milk_points(pose: dict, point_scale: int, roll: int = 64, tilt: int = 0) -> list[dict]:
    trig, tilt_trig = rotation_coefficients(roll), rotation_coefficients(tilt)
    result = []
    for ball in pose["balls"]:
        if ball["position"] is None:
            parked = [PARKED_BALL] * 3
            result.append({"baseXYZ": parked, "scaledXYZ": parked, "restingXYZ": parked})
            continue
        # GetCartesianCoordinates uses the signed low DWORD of each product.
        x, y, z = [_signed(v * point_scale, 32) >> 8 for v in ball["position"]]
        # sRotatePoint turns XY by the BallState roll, then YZ by the after-tilt (VA 0x4885d6-0x48860d), and the frame
        # stores signed shorts.
        rx, ry = rotate_pair(x, y, trig)
        ry, rz = rotate_pair(ry, z, tilt_trig)
        result.append({"baseXYZ": ball["position"], "scaledXYZ": [x, y, z],
                       "restingXYZ": [_signed(rx, 16), _signed(ry, 16), _signed(rz, 16)]})
    return result


def _fields(row: str, count: int, section: str, label: str) -> list[int]:
    values = numbers(row)
    if len(values) != count or any(not v.is_integer() for v in values):
        raise AssetError(f"Invalid {label} [{section}] row")
    return [int(v) for v in values]


def resting_milk_frame(points: list[dict], balls: list[dict], ball_scale: int, draw_small: bool) -> dict:
    # GetCartesianCoordinates initializes the four extrema before visiting visible balls.
    left, top, right, bottom = 9999, 9999, -9999, -9999
    widths = []
    for point, ball in zip(points, balls, strict=True):
        if not ball.get("active", True):
            widths.append(0)
            continue
        diameter = ball["baseSize"] + ball["sizeDifference"]
        width = _signed(diameter * ball_scale, 32) >> 9
        if draw_small and diameter > 0 and width <= 0:
            width = 1
        # DoDynamicBallSizeMods clamps every half-width to 0-64 before the extrema (VA 0x488dec-0x488e72).
        width = min(max(_signed(width, 16), 0), 64)
        widths.append(width)
        if ball["omitted"]:
            continue
        x, y, _ = point["restingXYZ"]
        left, right = min(left, x - width), max(right, x + width)
        top, bottom = min(top, y - width), max(bottom, y + width)
    bounds = [_signed(edge, 16) for edge in (left - 5, top - 5, right + 5, bottom + 5)]
    # DisplayBallzFrame adds the active draw rectangle's top-left to these offsets.
    offsets = [[p["restingXYZ"][0] - bounds[0], p["restingXYZ"][1] - bounds[1]] for p in points]
    return {"ballHalfWidths": widths, "boundsLTRB": bounds, "ballOffsetsFromDrawTopLeft": offsets}


def resting_paint(paint: list[dict], points: list[dict], widths: list[int], words: list, shown: list[bool],
                  roll: int, tilt: int) -> list[dict]:
    """Place each paint ball on its drawn parent circle, listed in the order DrawPaintBallz draws them."""
    trig, tilt_trig = rotation_coefficients(roll), rotation_coefficients(tilt)
    result = []
    for parent in sorted({spec["ball"] for spec in paint}):
        half = widths[parent]
        # A drawn ball's block spans twice its half-width. DrawPaintBallz paints a block at least five wide and
        # walks the ball's list from its last row (VA 0x48b8a0-0x48b8f6).
        size = 2 * half - 1
        if not shown[parent] or size < 4:
            continue
        cx, cy, _ = points[parent]["restingXYZ"]
        for number, spec in reversed([item for item in enumerate(paint) if item[1]["ball"] == parent]):
            if spec["diameterPercent"] < 0:
                continue
            # PaintBallInfo::Update scales the diameter and the unit direction to the parent (VA 0x4c3a3c-0x4c3ab1).
            diameter, radius = size * spec["diameterPercent"] // 100, size // 2
            ux, uy, uz = spec["direction"]
            scale = radius / math.sqrt(ux * ux + uy * uy + uz * uz)
            # RotateBallPoint turns the offset by the parent's frame angles, then by the sprite's roll and its
            # after-tilt (VA 0x4871c2).
            x, y, z = offset_position((0, 0, 0), words[parent], [_round(value * scale) for value in (ux, uy, uz)])
            x, y = rotate_pair(x, y, trig)
            y, z = rotate_pair(y, z, tilt_trig)
            if spec["project"]:
                # CalcBounds draws a projected paint ball on the near side only and shrinks it toward the rim.
                if z >= 0:
                    continue
                diameter = diameter * min(radius, -z) // radius
                if diameter < 2:
                    continue
            elif z > 0:
                # A far-side paint ball moves out to the rim along its screen direction (VA 0x4c3f2e-0x4c418a).
                if not x and not y:
                    continue
                reach, length = radius + z, math.sqrt(x * x + y * y)
                x, y = _round(reach * x / length), _round(reach * y / length)
            # XFillCircleEx draws a block at least two wide (VA 0x4a5ba9-0x4a5bb1).
            side = diameter + 1
            if side < 2:
                continue
            left, top = cx - side // 2 + x, cy - side // 2 + y
            result.append({"parent": parent, "rect": [left, top, left + side, top + side], "fill": spec["fill"],
                           "paint": number})
    return result


def _resting_pose(module: PeFile, skeleton: str, frame: int | None, label: str) -> dict:
    header = module.get("BHD", skeleton)
    if frame is None:
        return decode_base_pose(header, module.get("BDT", skeleton + "0"))
    _, ends = animation_layout(header)
    if not 0 <= frame < ends[-1]:
        raise AssetError(f"{label} resting frame {frame} is outside the {skeleton} skeleton")
    group = bisect_right(ends, frame)
    animation = decode_animation_group(header, module.get("BDT", f"{skeleton}{group}"), group)
    pose = animation["frames"][frame - animation["firstFrame"]]
    if pose["sizeChanges"]:
        raise AssetError(f"{label} resting frame changes ball sizes")
    return pose


def toy_materials(module: PeFile, palette: list[str], model: str, label: str, roll: int, *,
                  skeleton: str | None = None, frame: int | None = None, groups: tuple[int, ...] = (0,)) -> dict:
    """Pair one toy's LNZ rows with a skeleton pose at its resting roll.

    Without a frame the pose is the skeleton's single base pose. Added balls of the listed groups are active."""
    sections = lnz_sections(module.get("LNZ", model))
    pose = _resting_pose(module, skeleton or model, frame, label)
    rows = sections.get("ballz info", [])
    counts = sections.get("num ballz", [])
    if (len(counts) != 1 or _fields(counts[0], 1, "Num Ballz", label) != [len(rows)]
            or len(rows) != len(pose["balls"])):
        raise AssetError(f"{label} ball count differs between LNZ and BHD")

    def color(index: int) -> dict:
        if not 0 <= index < len(palette):
            raise AssetError(f"{label} color index exceeds the Nursery palette")
        return {"index": index, "rgb": palette[index]}

    added = []
    for row in sections.get("add ball", []):
        values = numbers(row)
        if len(values) not in (14, 15) or any(not v.is_integer() for v in values):
            raise AssetError(f"Invalid {label} [Add Ball] row")
        parent, x, y, z, fill, edge = map(int, values[:6])
        if not 0 <= parent < len(rows) or (len(values) == 15 and values[14] != -1):
            raise AssetError(f"{label} added ball needs a base-ball parent and no size reference")
        # InitAddedBallz keeps group 0 at 100 and clears the other groups until they are morphed (VA 0x4840b9).
        # Linez::InitAddedBallz gives an added ball its row's outline color, fuzz, outline mode and texture
        # (VA 0x4c0ff3-0x4c10e5).
        added.append({"parent": parent, "offset": [x, y, z], "baseSize": int(values[10]), "sizeDifference": 0,
                      "group": int(values[12]), "active": int(values[12]) in groups, "fill": color(fill),
                      "outlineColor": color(edge) if edge != -1 else None, "fuzz": int(values[7]),
                      "outline": int(values[9]), "texture": int(values[13])})
    count = len(rows) + len(added)
    omitted = {_fields(row, 1, "Omissions", label)[0] for row in sections.get("omissions", [])}
    if any(not 0 <= index < count for index in omitted):
        raise AssetError(f"{label} omission refers to a missing ball")
    balls = []
    for index, (row, base) in enumerate(zip(rows, pose["balls"])):
        fill, edge, speckle, fuzz, outline, delta, group, texture = _fields(row, 8, "Ballz Info", label)
        balls.append({"baseSize": base["size"], "sizeDifference": delta, "omitted": index in omitted,
                      "fill": color(fill), "outlineColor": color(edge) if edge != -1 else None,
                      "speckleColor": color(speckle) if speckle != -1 else None,
                      "fuzz": fuzz, "outline": outline, "group": group, "texture": texture})
    for index, ball in enumerate(added, start=len(rows)):
        ball["omitted"] = index in omitted
    every_ball = balls + added
    lines = []
    for row in sections.get("linez", []):
        start, end, fuzz, fill, left, right, start_width, end_width, full_outline = _fields(row, 9, "Linez", label)
        if not 0 <= start < count or not 0 <= end < count:
            raise AssetError(f"{label} line refers to a missing ball")
        inherited = {-1: start, -2: end}.get(fill)
        lines.append({"start": start, "end": end, "fuzz": fuzz, "fillIndex": fill,
                      "fill": every_ball[inherited]["fill"] if inherited is not None else color(fill),
                      "inheritsFromBall": inherited, "leftColor": color(left) if left != -1 else None,
                      "rightColor": color(right) if right != -1 else None,
                      "startWidthPercent": start_width, "endWidthPercent": end_width, "fullOutline": full_outline})
    paint = []
    for row in sections.get("paint ballz", []):
        values = numbers(row)
        if (len(values) not in (11, 12) or not all(math.isfinite(v) for v in values)
                or any(not values[i].is_integer() for i in (0, 1, *range(5, len(values))))):
            raise AssetError(f"Invalid {label} [Paint Ballz] row")
        ux, uy, uz = values[2:5]
        length = math.sqrt(ux * ux + uy * uy + uz * uz)
        if not 0 <= values[0] < count or not length:
            raise AssetError(f"{label} paint ball needs an existing ball and a direction")
        # PaintBallInfo::Parse reads the color, outline color, fuzz, outline mode, group and texture, normalizes
        # the direction and projects unless a twelfth field clears it (VA 0x4c32da).
        paint.append({"ball": int(values[0]), "diameterPercent": int(values[1]),
                      "direction": [value / length for value in (ux, uy, uz)], "fill": color(int(values[5])),
                      "fuzz": int(values[7]), "outline": int(values[8]), "texture": int(values[10]),
                      "project": bool(values[11]) if len(values) == 12 else True})
    before = sections.get("draw linez before ballz", [])
    if len(before) > 1 or not sections.get("default scales"):
        raise AssetError(f"{label} is missing its declared scale or has several line draw orders")
    # Linez::SetDefaults draws lines before balls when the LNZ omits the section (VA 0x4b9052).
    draw_before = _fields(before[0], 1, "Draw Linez Before Ballz", label)[0] if before else 1
    scales = default_scale_specs(sections)
    # ModifyRawBallzData applies the moves, then the projections between base balls, to the raw frame (VA 0x47fe60).
    moved = moved_pose_balls(pose["balls"], move_specs(sections, len(rows)), project_ball_specs(sections, count))
    # An added ball copies its parent's record and adds its offset turned by the parent's angles (VA 0x487a29-0x487b07).
    raw = [*({"position": ball["position"]} for ball in moved),
           *({"position": attached_position(moved[ball["parent"]], ball["offset"]) if ball["active"] else None}
             for ball in added)]
    # A resting toy is not turned about its upright axis, and its after-tilt takes the facer of its own [Key Balls]
    # (XBallz::CalcAfterTilt, VA 0x486fa7). No 3D toy of the installation declares one, which leaves the tilt at -13.
    facer = _key_ball_references({}, sections, len(rows), (12,), f"{label} after-tilt facer")[0]
    tilt = after_tilt(0, moved[facer]["words"] if facer >= 0 else None)
    points = resting_milk_points({"balls": raw}, scales["points"], roll, tilt)
    resting_frame = resting_milk_frame(points, every_ball, scales["balls"], draw_small_balls(sections))
    words = [ball["words"] for ball in moved] + [moved[ball["parent"]]["words"] for ball in added]
    shown = [not ball["omitted"] and ball.get("active", True) for ball in every_ball]
    textures = [{"name": name, "mode": mode, "tile": list(tile)}
                for name, mode, tile in texture_list(sections.get("texture list", []))]
    return {"scales": scales, "drawLinesBeforeBalls": bool(draw_before), "balls": balls, "addedBalls": added,
            "lines": lines, "paintBalls": paint,
            "restingModelPose": {"rotationXYZ": [0, 0, roll], "tilt": tilt, "points": points},
            # The after-tilt's base and facer ball, as the live renderer reads them (-1 for none).
            "actorTilt": {"base": AFTER_TILT_BASE, "referenceBall": facer},
            "restingFrame": resting_frame, "textures": textures,
            # Each ball's texture angles at its first drawing (added balls take their parent's frame angles).
            "textureTurns": [list(texture_turn(ball_words, xy=roll, tilt=tilt)) for ball_words in words],
            "frameAngles": [frame_angles(ball_words) for ball_words in words],
            "restingPaint": resting_paint(paint, points, resting_frame["ballHalfWidths"], words, shown, roll, tilt)}


def doll_materials(module: PeFile, executable: bytes, palette: list[str], model: str, label: str, roll: int) -> dict:
    """Resting materials of a doll: the last frame of the DOLL script's resting action."""
    script = ScpFile(module.get("SCP", "DOLL"), command_table(executable))
    action = script.actions.get(DOLL_RESTING_ACTION)
    if action is None or len(action.scripts) != 1:
        raise AssetError(f"The DOLL script needs a resting action {DOLL_RESTING_ACTION} with one variant")
    # StateDollResting pops one frame per update until the script reports completion (VA 0x69ce4d-0x69ce74).
    frame = motion_frames(script.scripts[action.scripts[0]])[-1]
    # Sprite_Doll::InitToyExtraCode also morphs added-ball group 1 to 100 (VA 0x69c714-0x69c71d).
    report = toy_materials(module, palette, model, label, roll, skeleton="DOLL", frame=frame, groups=(0, 1))
    return {**report, "restingAction": {"action": DOLL_RESTING_ACTION, "frame": frame}}


def milk_materials(module: PeFile, palette: list[str]) -> dict:
    # The Milk Bottle's resting Z rotation is +64 (Sprite_Milk::GetRestingZ, VA 0x649e80).
    return toy_materials(module, palette, "MILK", "Milk Bottle", 64)
