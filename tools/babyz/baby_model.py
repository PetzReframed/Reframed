"""Convert the frame a fresh Nursery baby shows sitting on the floor to the form the shared ball renderer draws in the
browser (web/babyz/ball-model-drawing.mjs, babyz/live-drawing.md).

The form is the dolls' (tools/babyz/doll_model.py) with the faces of [Polygons] and the eye and iris pairs of [Eyes]:
the frame's ball records after BabyModifyRawBallzData's moves and projections and the added balls' attachment, the LNZ
fields the renderer reads and the palette. It holds what the prepared picture of the same frame draws
(tools/babyz/pose_preview.py entry_pose_view): of the added balls only the untextured ones of group 0, and no texture,
paint ball, tear or eyelid.
"""
from pathlib import Path

from server.petz.assets import (AssetError, PeFile, default_scale_specs, draw_small_balls, eye_specs, lnz_sections,
                                move_specs, numbers, project_ball_specs)
from tools.babyz.doll_model import model_ball, model_line
from tools.babyz.entry_animation import entry_animation
from tools.babyz.milk_materials import frame_angles
from tools.babyz.pose_lines import base_lines, base_polygons
from tools.babyz.pose_preview import moved_pose_balls
from tools.babyz.pose_tears import attached_position, default_attachments


def baby_model(game_dir: Path, colors: list[str]) -> dict:
    """The converted form of the first frame of the baby's entry into the Nursery, in the palette `colors`."""
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    # The Nursery page enters the baby as adopted index 0 with load type 0, whose entry is the sitting action 2, and
    # shows the action's first variant (babyz/poses-and-saves.md).
    entry = entry_animation(module, (game_dir / "Babyz.exe").read_bytes(), 0, 0, pose_variant=0)
    candidate = entry["candidates"][0]
    pose = candidate["poses"][0]
    master = lnz_sections(module.get("LNZ", "BABYMASTER"))
    appearance = lnz_sections(module.get("LNZ", "CU"))
    if not master.get("default scales"):
        raise AssetError("BABYMASTER does not declare reference scales")
    materials = [numbers(row) for row in appearance.get("ballz info", [])]
    count = len(materials)
    if count != len(pose["balls"]):
        raise AssetError("CU base-ball count differs from the baby entry pose")
    omitted = {int(numbers(row)[0]) for row in master.get("omissions", [])}
    added = appearance.get("add ball", [])
    moves = move_specs(appearance if "move" in appearance else master, count)
    projections = project_ball_specs(appearance if "project ball" in appearance else master, count + len(added))
    moved = moved_pose_balls(pose["balls"], moves, projections)
    # A frame's size changes add to the ball's size and its [Ballz Info] difference (DoDynamicBallSizeMods).
    changes = {change["ball"]: change["delta"] for change in pose["sizeChanges"]}
    balls, frame = [], []
    for index, (ball, row) in enumerate(zip(moved, materials)):
        fill, edge, _, fuzz, outline, difference, _, _ = map(int, row)
        balls.append(model_ball(ball["size"] + difference + changes.get(index, 0), index not in omitted, fill, outline,
                                edge, fuzz))
        frame.append([*ball["position"], *frame_angles(ball["words"])])
    attachments = {ball.index: ball for ball in default_attachments(appearance, count, colors)}
    if any(ball.size_reference >= 0 for ball in attachments.values()):
        raise AssetError("A CU added ball that takes its size from another ball is not converted")
    for index in range(count, count + len(added)):
        ball = attachments.get(index)
        if ball is None:
            # InitAddedBallz clears the balls of the other groups until they are morphed (VA 0x4840b9), and the
            # prepared pictures leave out a textured ball of group 0. Neither has a position.
            balls.append(model_ball(0, False, -1, -1, -1, 0))
            frame.append(None)
            continue
        fields = numbers(added[index - count])
        parent = moved[ball.parent]
        balls.append(model_ball(ball.diameter, index not in omitted, int(fields[4]), ball.outline, int(fields[5]),
                                ball.fuzz))
        # An added ball takes its parent's record and adds its offset turned by the parent's angles.
        frame.append([*attached_position(parent, ball.offset), *frame_angles(parent["words"])])
    rows = base_lines(appearance, max([count, *(index + 1 for index in attachments)]))
    before = master.get("draw linez before ballz", [])
    if rows and (len(before) != 1 or numbers(before[0]) not in ([0], [1])):
        raise AssetError("Missing or invalid BABYMASTER line draw order")
    lines = []
    for row in rows:
        # The shared draw order puts a line before the first of its balls (mode 0) or after the last (mode 1), and
        # mode -1 takes [Draw Linez Before Ballz].
        if row.mode > 1:
            raise AssetError(f"CU line draw mode {row.mode} is not converted")
        line = model_line(row.start, row.end, row.fill, row.left, row.right, row.start_percent, row.end_percent,
                          row.outline, row.fuzz)
        if line is not None:
            lines.append({**line, "mode": row.mode})
    # A face keeps its corners and its palette index. base_polygons refuses a face material the prepared pictures do
    # not draw and leaves out a face with an added ball for a corner, as they do.
    base_polygons(appearance, count, colors)
    polygons = [{"vertices": corners, "fill": fill}
                for *corners, fill in (list(map(int, numbers(row)[:5])) for row in appearance.get("polygons", []))
                if max(corners) < count]
    eyes = []
    if "eyes" in appearance or "eyes" in master:
        specs = eye_specs(master, appearance, [{"colorIndex": int(row[0])} for row in materials], colors)
        eyes = [{"eye": specs[side]["ball"], "iris": specs[side]["iris"]} for side in ("right", "left")]
    return {"name": "CU", "palette": list(colors), "roll": 0, "scales": default_scale_specs(master),
            "drawSmallBalls": draw_small_balls(master), "drawLinesBeforeBalls": bool(rows and numbers(before[0])[0]),
            "entry": {"action": entry["action"], "frame": candidate["frames"][0]},
            "frame": frame, "balls": balls, "lines": lines, "paintBalls": [], "textures": [], "polygons": polygons,
            "eyes": eyes}
