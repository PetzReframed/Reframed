"""Read the Milk Bottle's declared materials and resting model-space coordinates."""

from server.petz.assets import AssetError, PeFile, default_scale_specs, draw_small_balls, lnz_sections, numbers
from tools.babyz.base_pose import decode_base_pose


def _signed(value: int, bits: int) -> int:
    sign_bit = 1 << (bits - 1)
    return (value + sign_bit) % (sign_bit * 2) - sign_bit


def resting_milk_points(pose: dict, point_scale: int) -> list[dict]:
    result = []
    for ball in pose["balls"]:
        # GetCartesianCoordinates uses the signed low DWORD of each product.
        x, y, z = [_signed(v * point_scale, 32) >> 8 for v in ball["position"]]
        # The stock roll is +64. sRotatePoint rotates XY, then the frame stores signed shorts.
        result.append({"baseXYZ": ball["position"], "scaledXYZ": [x, y, z],
                       "restingXYZ": [_signed(y, 16), _signed(-x, 16), _signed(z, 16)]})
    return result


def _fields(row: str, count: int, section: str) -> list[int]:
    values = numbers(row)
    if len(values) != count or any(not v.is_integer() for v in values):
        raise AssetError(f"Invalid Milk Bottle [{section}] row")
    return [int(v) for v in values]


def resting_milk_frame(points: list[dict], balls: list[dict], ball_scale: int, draw_small: bool) -> dict:
    # GetCartesianCoordinates initializes the four extrema before visiting visible balls.
    left, top, right, bottom = 9999, 9999, -9999, -9999
    widths = []
    for point, ball in zip(points, balls, strict=True):
        diameter = ball["baseSize"] + ball["sizeDifference"]
        width = _signed(diameter * ball_scale, 32) >> 9
        if draw_small and diameter > 0 and width <= 0:
            width = 1
        width = _signed(width, 16)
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


def milk_materials(module: PeFile, palette: list[str]) -> dict:
    sections = lnz_sections(module.get("LNZ", "MILK"))
    pose = decode_base_pose(module.get("BHD", "MILK"), module.get("BDT", "MILK0"))
    rows = sections.get("ballz info", [])
    counts = sections.get("num ballz", [])
    if len(counts) != 1 or _fields(counts[0], 1, "Num Ballz") != [len(rows)] or len(rows) != len(pose["balls"]):
        raise AssetError("Milk Bottle ball count differs between LNZ and BHD")

    def color(index: int) -> dict:
        if not 0 <= index < len(palette):
            raise AssetError("Milk Bottle color index exceeds the Nursery palette")
        return {"index": index, "rgb": palette[index]}

    omitted = {_fields(row, 1, "Omissions")[0] for row in sections.get("omissions", [])}
    if any(not 0 <= index < len(rows) for index in omitted):
        raise AssetError("Milk Bottle omission refers to a missing ball")
    balls = []
    for index, (row, base) in enumerate(zip(rows, pose["balls"])):
        fill, edge, speckle, fuzz, outline, delta, group, texture = _fields(row, 8, "Ballz Info")
        balls.append({"baseSize": base["size"], "sizeDifference": delta, "omitted": index in omitted,
                      "fill": color(fill), "outlineColor": color(edge) if edge != -1 else None,
                      "speckleColor": color(speckle) if speckle != -1 else None,
                      "fuzz": fuzz, "outline": outline, "group": group, "texture": texture})
    lines = []
    for row in sections.get("linez", []):
        start, end, fuzz, fill, left, right, start_width, end_width, full_outline = _fields(row, 9, "Linez")
        if not 0 <= start < len(balls) or not 0 <= end < len(balls):
            raise AssetError("Milk Bottle line refers to a missing ball")
        inherited = {-1: start, -2: end}.get(fill)
        lines.append({"start": start, "end": end, "fuzz": fuzz, "fillIndex": fill,
                      "fill": balls[inherited]["fill"] if inherited is not None else color(fill),
                      "inheritsFromBall": inherited, "leftColor": color(left) if left != -1 else None,
                      "rightColor": color(right) if right != -1 else None,
                      "startWidthPercent": start_width, "endWidthPercent": end_width, "fullOutline": full_outline})
    before = sections.get("draw linez before ballz", [])
    if len(before) != 1 or not sections.get("default scales"):
        raise AssetError("Milk Bottle is missing its declared draw order or scale")
    draw_before, = _fields(before[0], 1, "Draw Linez Before Ballz")
    scales = default_scale_specs(sections)
    points = resting_milk_points(pose, scales["points"])
    return {"scales": scales, "drawLinesBeforeBalls": bool(draw_before), "balls": balls, "lines": lines,
            "restingModelPose": {"rotationXYZ": [0, 0, 64], "points": points},
            "restingFrame": resting_milk_frame(points, balls, scales["balls"], draw_small_balls(sections))}
