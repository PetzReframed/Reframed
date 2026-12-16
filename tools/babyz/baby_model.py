"""Convert the baby's frames to the form the shared ball renderer draws in the browser
(web/babyz/ball-model-drawing.mjs, babyz/live-drawing.md).

The form is the dolls' (tools/babyz/doll_model.py) with the faces of [Polygons] and the eye and iris pairs of [Eyes]:
a frame's ball records after BabyModifyRawBallzData's moves and projections and the added balls' attachment, the LNZ
fields the renderer reads and the palette. It holds what the prepared picture of the same frame draws
(tools/babyz/pose_preview.py entry_pose_view), from the sections tools/babyz/baby_appearance.py reads for the stock
baby or for a saved one: the textures, the paint balls and, of the added balls, those of group 0 that are untextured
or show their texture, and no tear. The page draws the eyelids over the frame (web/babyz/eyes.mjs). baby_model
converts the first frame of the baby's entry into the Nursery. live_frames converts the frames the pages draw live
(babyz/live-drawing.md#on-the-pages): the fields they share once, with the number of base balls and each added ball's
group for the depth order, and each frame's records by its number. layer_form converts the frames the baby's layers
show to the moves they add to a frame (babyz/live-drawing.md#the-layers).

Run as a program with BABYZ_GAME_DIR set, it writes the frames that the playable Nursery page draws live, the crawl's
and those of the turned baby among them, in the Nursery's palette, as JSON for tools/babyz/benchmark_live_baby.mjs.
"""
import argparse
import base64
import json
import os
import struct
from pathlib import Path

from server.petz.assets import (AssetError, PeFile, _key_ball_references, default_scale_specs, draw_small_balls,
                                eye_specs, move_specs, numbers, project_ball_specs)
from server.petz.textures import indexed_bitmap
from tools.babyz.baby_appearance import baby_attachments, baby_paints, baby_sections, baby_textures, shown_texture
from tools.babyz.doll_model import model_ball, model_line, texture_entry
from tools.babyz.entry_animation import (crawl_frames, entry_animation, frame_poses, hold_frames, play_frames,
                                        spin_frames, tickle_frames, turned_frames, walk_frames)
from tools.babyz.milk_materials import frame_angles
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_lines import base_lines, base_polygons
from tools.babyz.pose_preview import moved_pose_balls
from tools.babyz.pose_tears import AFTER_TILT_BASE, attached_position


def baby_form(module: PeFile, colors: list[str], poses: list[dict],
              sections: dict | None = None) -> tuple[dict, list[dict]]:
    """The fields the frames of `poses` share, in the palette `colors`, and each pose's frame: its ball records and,
    where they differ from the first pose's, the balls' diameters. `sections` holds the appearance the baby is drawn
    from (tools/babyz/baby_appearance.py baby_sections), the stock baby's without it."""
    sections = sections or baby_sections(module, colors)
    if not sections.get("default scales"):
        raise AssetError("BABYMASTER does not declare reference scales")
    materials = [numbers(row) for row in sections.get("ballz info", [])]
    count = len(materials)
    omitted = {int(numbers(row)[0]) for row in sections.get("omissions", [])}
    added = sections.get("add ball", [])
    moves = move_specs(sections, count)
    projections = project_ball_specs(sections, count + len(added))
    textures = baby_textures(module, colors, sections)
    attachments = {ball.index: ball for ball in baby_attachments(sections, count, colors, textures)}
    if any(ball.size_reference >= 0 for ball in attachments.values()):
        raise AssetError("A CU added ball that takes its size from another ball is not converted")
    # The form's textures. A texture that recolors takes the palette indices of its pixel values from the color of
    # the ball that shows it, so the form holds each bitmap once for each such mapping, however many balls, paint
    # balls and frames show it (babyz/live-drawing.md#the-size-of-the-pages).
    entries, numbered, form_textures = {}, {}, []

    def texture(number: int, color: int) -> int | None:
        """The form's texture for a ball or paint ball of palette index `color` that names entry `number` of
        [Texture List], or None for one drawn plain."""
        if (number, color) not in numbered:
            bitmap = shown_texture(textures, number, color)
            entry = None if bitmap is None else texture_entry(bitmap, color)
            if entry is not None:
                key = number, tuple(entry["colors"])
                if key not in entries:
                    entries[key] = len(form_textures)
                    form_textures.append(entry)
                entry = entries[key]
            numbered[number, color] = entry
        return numbered[number, color]

    # Each added ball's group, whose level decides whether the depth order sorts it (InitAddedBallz, VA 0x4840b9).
    groups = []
    for row in added:
        fields = numbers(row)
        if len(fields) < 13 or not fields[12].is_integer() or not 0 <= fields[12] < 16:
            raise AssetError("A CU added ball names no group from 0 to 15")
        groups.append(int(fields[12]))
    balls, frames = None, []
    for pose in poses:
        if count != len(pose["balls"]):
            raise AssetError("CU base-ball count differs from the baby entry pose")
        moved = moved_pose_balls(pose["balls"], moves, projections)
        # A frame's size changes add to the ball's size and its [Ballz Info] difference (DoDynamicBallSizeMods).
        changes = {change["ball"]: change["delta"] for change in pose["sizeChanges"]}
        pose_balls, frame = [], []
        for index, (ball, row) in enumerate(zip(moved, materials)):
            fill, edge, _, fuzz, outline, difference, _, listed = map(int, row)
            pose_balls.append(model_ball(ball["size"] + difference + changes.get(index, 0), index not in omitted, fill,
                                         outline, edge, fuzz, texture(listed, fill)))
            frame.append([*ball["position"], *frame_angles(ball["words"])])
        for index in range(count, count + len(added)):
            ball = attachments.get(index)
            if ball is None:
                # InitAddedBallz clears the balls of the other groups until they are morphed (VA 0x4840b9), and the
                # prepared pictures leave out a ball of group 0 whose texture they do not draw
                # (tools/babyz/baby_appearance.py baby_attachments). Neither has a position.
                pose_balls.append(model_ball(0, False, -1, -1, -1, 0))
                frame.append(None)
                continue
            fields = numbers(added[index - count])
            parent = moved[ball.parent]
            pose_balls.append(model_ball(ball.diameter, index not in omitted, int(fields[4]), ball.outline,
                                         int(fields[5]), ball.fuzz, texture(ball.texture, ball.color)))
            # An added ball takes its parent's record and adds its offset turned by the parent's angles.
            frame.append([*attached_position(parent, ball.offset), *frame_angles(parent["words"])])
        balls = balls or pose_balls
        diameters = [ball["diameter"] for ball in pose_balls]
        frames.append({"frame": frame} if diameters == [ball["diameter"] for ball in balls]
                      else {"frame": frame, "diameters": diameters})
    rows = base_lines(sections, max([count, *(index + 1 for index in attachments)]))
    before = sections.get("draw linez before ballz", [])
    if rows and (len(before) != 1 or numbers(before[0]) not in ([0], [1])):
        raise AssetError("Missing or invalid BABYMASTER line draw order")
    lines = []
    for row in rows:
        # A line keeps its draw mode: before the first of its balls (0), after the last (1), right after its first
        # ball (2) or its second (3), and -1 takes [Draw Linez Before Ballz] (web/babyz/ball-model-drawing.mjs).
        line = model_line(row.start, row.end, row.fill, row.left, row.right, row.start_percent, row.end_percent,
                          row.outline, row.fuzz)
        if line is not None:
            lines.append({**line, "mode": row.mode})
    # A paint ball keeps what the renderer reads, as a doll's does (tools/babyz/doll_model.py toy_model).
    paints = [{"ball": paint["ball"], "size": paint["diameterPercent"], "direction": paint["direction"],
               "project": paint["project"], "fill": paint["fill"], "fuzz": paint["fuzz"],
               "texture": texture(paint["texture"], paint["fill"])}
              for paint in baby_paints(sections, count + len(added), colors)]
    # A face keeps its corners and its palette index. base_polygons refuses a face material the prepared pictures do
    # not draw and leaves out a face with an added ball for a corner, as they do.
    base_polygons(sections, count, colors)
    polygons = [{"vertices": corners, "fill": fill}
                for *corners, fill in (list(map(int, numbers(row)[:5])) for row in sections.get("polygons", []))
                if max(corners) < count]
    eyes = []
    if "eyes" in sections:
        specs = eye_specs({}, sections, [{"colorIndex": int(row[0])} for row in materials], colors)
        eyes = [{"eye": specs[side]["ball"], "iris": specs[side]["iris"]} for side in ("right", "left")]
    # The after-tilt's facer is key ball 12, which BABYMASTER names the "aftertilt facer ball" (XBallz::CalcAfterTilt,
    # VA 0x486fa7). The renderer reads its frame angles from each frame.
    facer = _key_ball_references({}, sections, count, (12,), "after-tilt facer")[0]
    # The baby's ball state asks for the outline around its whole shape, whatever its appearance
    # (BabySprite::InitBabySprite, VA 0x5831d8 and 0x5831e5, babyz/live-drawing.md#the-outline-around-the-baby), as a
    # doll's does (tools/babyz/doll_model.py toy_model). The prepared pictures take it on every frame.
    return {"name": "CU", "palette": list(colors), "roll": 0,
            "actorTilt": {"base": AFTER_TILT_BASE, "referenceBall": facer}, "scales": default_scale_specs(sections),
            "drawSmallBalls": draw_small_balls(sections), "drawLinesBeforeBalls": bool(rows and numbers(before[0])[0]),
            "balls": balls or [], "lines": lines, "paintBalls": paints, "textures": form_textures,
            "polygons": polygons, "eyes": eyes, "baseBallCount": count, "addedGroups": groups,
            "outline": True}, frames


def baby_model(game_dir: Path, colors: list[str]) -> dict:
    """The converted form of the first frame of the baby's entry into the Nursery, in the palette `colors`."""
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    # The Nursery page enters the baby as adopted index 0 with load type 0, whose entry is the sitting action 2, and
    # shows the action's first variant (babyz/poses-and-saves.md).
    entry = entry_animation(module, (game_dir / "Babyz.exe").read_bytes(), 0, 0, pose_variant=0)
    candidate = entry["candidates"][0]
    form, (first,) = baby_form(module, colors, candidate["poses"][:1])
    return {**form, "entry": {"action": entry["action"], "frame": candidate["frames"][0]}, "frame": first["frame"]}


def live_frames(module: PeFile, executable: bytes, colors: list[str], crawl: bool = False,
                tickle: bool = False, chair_poses: dict[int, dict] | None = None,
                sections: dict | None = None) -> dict:
    """The form of the frames the pages draw live, in the palette `colors`: those of the first script of the sitting
    action 2, which a fresh baby enters with and the idle goal, the babble and the crib's sitting group play again. The
    baby's master script holds the action for every load type. With `crawl` they include the frames of the idle goal's
    crawl, the transitions to state 5 and back and the scripts of action 15 (babyz/autonomous-play.md#the-crawl),
    those the baby idles with at another turn (TURNED_GROUPS, babyz/autonomous-play.md#turning-back-into-the-room) and
    those of the spins that turn it in place, actions 363 and 364 (babyz/autonomous-play.md#turning-in-place), and
    those of the walk toward a toy, action 432 and the transitions to its state 26 and back
    (babyz/autonomous-play.md#walking-toward-a-toy), those of the pick-up and the swat that follow the walk and those
    the baby plays with the toy in its hands and puts it down with (babyz/toys.md#playing-with-the-toy). With `tickle`
    they include the frames of the tickle's actions 686, 683 and 689 and of the transitions to their states and back
    (babyz/autonomous-play.md#tickling). The Kitchen supplies the high chair's poses so the baby can turn toward
    the seat and keep that turn while feeding. `sections` holds the appearance the baby is drawn from
    (tools/babyz/baby_appearance.py baby_sections), the stock baby's without it."""
    entry = entry_animation(module, executable, 0, 0, pose_variant=0)
    candidate = entry["candidates"][0]
    numbers, poses = list(candidate["frames"]), list(candidate["poses"])
    crawling = crawl_frames(module, executable) if crawl else []
    if crawling:
        turned = turned_frames(module, executable)
        spins = spin_frames(module, executable)
        walk = walk_frames(module, executable) if spins else []
        play = play_frames(module, executable) if walk else []
        hold = hold_frames(module, executable) if play else []
        added = [number for number in dict.fromkeys([*crawling, *turned, *spins, *walk, *play, *hold])
                 if number not in numbers]
        numbers += added
        poses += frame_poses(module, added)
    if tickle:
        added = [number for number in tickle_frames(module, executable) if number not in numbers]
        numbers += added
        poses += frame_poses(module, added)
    if chair_poses:
        added = [number for number in chair_poses if number not in numbers]
        numbers += added
        poses += [chair_poses[number] for number in added]
    form, frames = baby_form(module, colors, poses, sections)
    return {**form, "frames": {str(number): frame for number, frame in zip(numbers, frames)}}


def pack_frame(records: list, recorded: list[int]) -> str:
    """A frame's ball records as text: for each ball of `recorded`, in order, its position as three signed 16-bit
    little-endian words and its frame angles as three signed bytes, in base64. The balls it leaves out have no
    record."""
    if [index for index, record in enumerate(records) if record is not None] != recorded:
        raise AssetError("A live frame gives other balls a record than the first one")
    data = bytearray()
    for index in recorded:
        record = records[index]
        if (len(record) != 6 or any(type(value) is not int for value in record)
                or not all(-0x8000 <= value < 0x8000 for value in record[:3])
                or not all(-0x80 <= value < 0x80 for value in record[3:])):
            raise AssetError("A live frame's ball record does not fit its packed form")
        data += struct.pack("<3h3b", *record)
    return base64.b64encode(bytes(data)).decode("ascii")


def unpack_frame(text: str, recorded: list[int], count: int) -> list:
    """The ball records pack_frame packed, for a model of `count` balls."""
    data = base64.b64decode(text)
    if len(data) != 9 * len(recorded):
        raise AssetError("A packed live frame does not hold its balls' records")
    records = [None] * count
    for place, index in enumerate(recorded):
        records[index] = list(struct.unpack_from("<3h3b", data, 9 * place))
    return records


def packed_form(form: dict) -> dict:
    """The form live_frames gives as the pages carry it (babyz/live-drawing.md#the-size-of-the-pages): each frame's
    records packed by pack_frame, and `recorded`, the balls that have a record, which are the same in every frame.
    web/babyz/live-models.mjs unpacks a frame when it draws it."""
    frames = form["frames"]
    if not frames:
        return form
    first = next(iter(frames.values()))["frame"]
    recorded = [index for index, record in enumerate(first) if record is not None]
    return {**form, "recorded": recorded,
            "frames": {number: {**frame, "frame": pack_frame(frame["frame"], recorded)}
                       for number, frame in frames.items()}}


def pack_layer(moves: list[tuple[int, int, int, int]]) -> str:
    """A layer frame's moves as text: for each ball it moves, the ball's index as a byte and its move along X, Y and Z
    as three signed bytes, in base64."""
    data = bytearray()
    for index, *move in moves:
        if not 0 <= index < 0x100 or len(move) != 3 or not all(-0x80 <= value < 0x80 for value in move):
            raise AssetError("A layer frame's move does not fit its packed form")
        data += struct.pack("<B3b", index, *move)
    return base64.b64encode(bytes(data)).decode("ascii")


def layer_frames(module: PeFile, pairs, sections: dict | None = None) -> dict[str, str]:
    """The moves of the baby's layer frames (babyz/live-drawing.md#the-layers): for each (reference, frame) of
    `pairs`, under "<reference>:<frame>", how far the frame moves each base ball from where the reference has it,
    packed by pack_layer. XBallz::GenerateDiffFrame adds that move, turned by the ball's own frame angles in the frame
    the layer lies on, to each ball it is not zero for (VA 0x4864e5-0x48669e), and it reads both frames as
    GetRawFramePtr gives them, after BabyModifyRawBallzData's moves and projections (VA 0x4823ec). A pair that moves
    no ball is left out. A frame that changes a ball's size is not converted: GenerateDiffFrame adds the difference
    of the two frames' size changes too (VA 0x48603f-0x4860e5), and none of the installed layer frames has one.
    The moves and the projections are those of the appearance `sections` holds, which a saved baby has of its own
    (tools/babyz/baby_appearance.py baby_sections), the stock baby's without it."""
    # The moves and the projections of the stock appearance do not depend on a palette.
    sections = sections or baby_sections(module, [])
    count = len(sections.get("ballz info", []))
    moves = move_specs(sections, count)
    projections = project_ball_specs(sections, count + len(sections.get("add ball", [])))
    frames = sorted({number for pair in pairs for number in pair})
    positions = {}
    for number, pose in zip(frames, frame_poses(module, frames)):
        if count != len(pose["balls"]):
            raise AssetError("CU base-ball count differs from a baby layer frame")
        if pose["sizeChanges"]:
            raise AssetError("A layer frame that changes a ball's size is not converted")
        positions[number] = [ball["position"] for ball in moved_pose_balls(pose["balls"], moves, projections)]
    layers = {}
    for reference, frame in dict.fromkeys(pairs):
        moved = []
        for index, (before, after) in enumerate(zip(positions[reference], positions[frame])):
            move = [to - start for to, start in zip(after, before)]
            if any(move):
                moved.append((index, *move))
        if moved:
            layers[f"{reference}:{frame}"] = pack_layer(moved)
    return layers


def layer_form(module: PeFile, groups: dict, face: dict | None, parents: dict, sections: dict | None = None) -> dict:
    """The baby's layers as a page that draws the baby live carries them beside its frames
    (babyz/live-drawing.md#the-layers): `layerScripts`, each script of the layered groups `groups`
    (tools/babyz/entry_animation.py layered_poses) as "<reference>:<frame>,<frame>,...", `face`, the mouth's and the
    brows' layer types with their scripts in the same form (face_poses), `layers`, the moves of every frame those
    scripts show (layer_frames, of the appearance `sections` holds), and `layerParents`, `parents`: the base ball that
    each added ball with a record, and the mouth's point, is attached to and moves with. Nothing for a page without
    such a script."""
    if not groups and not face:
        return {}
    listed = [*(script for scripts in groups.values() for script in scripts),
              *(face["scripts"].values() if face else ())]

    def text(script):
        return f"{script[0]}:{','.join(map(str, script[1]))}"

    form = {"layers": layer_frames(module, [(reference, frame) for reference, frames in listed for frame in frames],
                                   sections),
            "layerParents": parents,
            "layerScripts": {name: [text(script) for script in scripts] for name, scripts in groups.items()}}
    if face:
        form["face"] = {**face, "scripts": {script: text(poses) for script, poses in face["scripts"].items()}}
    return form


def main() -> None:
    parser = argparse.ArgumentParser(description="Write the baby's frames the pages draw live, converted in the "
                                                 "Nursery's palette, as JSON for tools/babyz/benchmark_live_baby.mjs")
    parser.add_argument("output", type=Path)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    try:
        module = PeFile(args.game_dir / "Resource/BabyzRez.dll")
        colors = indexed_bitmap(PeFile(args.game_dir / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        # A Nursery page that holds the crawl draws the crawl's frames and those the turned baby idles with live too.
        form = packed_form(live_frames(module, (args.game_dir / "Babyz.exe").read_bytes(), colors, crawl=True))
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")
    args.output.write_text(json.dumps(form, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
