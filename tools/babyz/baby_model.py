"""Convert the baby's frames to the form the shared ball renderer draws in the browser
(web/babyz/ball-model-drawing.mjs, babyz/live-drawing.md).

The form is the dolls' (tools/babyz/doll_model.py) with the faces of [Polygons] and the eye and iris pairs of [Eyes]:
the base balls' records of each frame after BabyModifyRawBallzData's moves and projections, the LNZ fields the renderer
reads and the palette. It holds what the prepared picture of the same frame draws (tools/babyz/pose_preview.py
entry_pose_view), from the sections tools/babyz/baby_appearance.py reads for the stock baby or for a saved one: the
textures, the paint balls and, of the added balls, those of group 0 that are untextured or show their texture and the
tears, which the page shows while the baby's tears are up. The page places the added balls itself, from the base ball
and the offset that the form names for each, and draws the eyelids over the frame (web/babyz/eyes.mjs) and the lashes
of an appearance that has them, which the form then holds (babyz/live-drawing.md#the-lashes), and the spots of the
chicken pox of an appearance that has them, which the page shows by the level (babyz/illness.md#the-spots). live_frames
converts the frames a page draws live (babyz/live-drawing.md#on-the-pages): the fields they share once, with the
number of base balls and each added ball's group for the depth order, the head that the page turns, and each frame's
records by its number.
layer_form converts the frames the baby's layers show to the moves they add to a frame
(babyz/live-drawing.md#the-layers), and clothing_form the garments the page dresses the baby in
(babyz/clothing.md#in-the-browser).

Run as a program with BABYZ_GAME_DIR set, it writes the frames that the house page draws live, in the Nursery's
palette, as JSON for tools/babyz/benchmark_live_baby.mjs.
"""
import argparse
import base64
from contextlib import suppress
import json
import os
import struct
from pathlib import Path

from server.petz.assets import (AssetError, PeFile, _key_ball_references, default_scale_specs, draw_small_balls,
                                eye_specs, move_specs, numbers, project_ball_specs)
from server.petz.textures import indexed_bitmap
from tools.babyz.adoption import APPEARANCES, AdoptionCode, adoption_appearance
from tools.babyz.adoption_variants import (adoption_cache_runs, adoption_detail_rows, adoption_projections,
                                           adoption_variants)
from tools.babyz.baby_appearance import (FOOT_BALLS, baby_attachments, baby_eyelashes, baby_head, baby_paints,
                                         baby_sections, baby_spots, baby_textures, enlarged_sizes, fixed_textures,
                                         shown_texture)
from tools.babyz.ball_raster import TILE, load_texture, texture_list
from tools.babyz.base_pose import animation_layout
from tools.babyz.clothing import AddedGarment, Garment
from tools.babyz.doll_model import model_ball, model_line, texture_entry
from tools.babyz.entry_animation import candidate_poses, entry_animation, frame_poses
from tools.babyz.milk_materials import frame_angles
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_lines import base_lines, base_polygons
from tools.babyz.pose_preview import TOY_LANDING_BALL, added_ball, appearance_eyes, landing_ball, moved_pose_balls
from tools.babyz.pose_tears import AFTER_TILT_BASE, default_attachments, tear_balls
from tools.babyz.program import script_source

# The level TearsWellUp has moved the tears to when their balls are sized, the first from 0 (VA 0x52f857): the balls
# keep the sizes of that level while the tears are up (babyz/poses-and-saves.md).
TEAR_LEVEL = 10


def _model_lines(rows) -> list:
    lines = []
    for row in rows:
        # A line keeps its draw mode: before the first of its balls (0), after the last (1), right after its first
        # ball (2) or its second (3), and -1 takes [Draw Linez Before Ballz] (web/babyz/ball-model-drawing.mjs).
        line = model_line(row.start, row.end, row.fill, row.left, row.right, row.start_percent, row.end_percent,
                          row.outline, row.fuzz)
        if line is not None:
            lines.append({**line, "mode": row.mode})
    return lines


def _model_paint(paint: dict, texture) -> dict:
    return {"ball": paint["ball"], "size": paint["diameterPercent"], "direction": paint["direction"],
            "project": paint["project"], "fill": paint["fill"], "fuzz": paint["fuzz"],
            "texture": texture(paint["texture"], paint["fill"])}


def baby_form(module: PeFile, colors: list[str], poses: list[dict],
              sections: dict | None = None) -> tuple[dict, list[dict]]:
    """The fields the frames of `poses` share, in the palette `colors`, and each pose's frame: its base balls' records
    and, where they differ from the first pose's, the balls' diameters. `sections` holds the appearance the baby is
    drawn from (tools/babyz/baby_appearance.py baby_sections), the stock baby's without it."""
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
    # The added balls are the same in every frame: `attached` names the base ball and the offset of each that has a
    # place, for the page to put it there (web/babyz/live-models.mjs). InitAddedBallz clears the balls of the groups
    # other than 0 until they are morphed (VA 0x4840b9). The pages keep the tears and landing point too. Prepared
    # pictures leave out fully transparent balls. They keep their places, such as the mouth's
    # ball 123, which food and drink are measured from.
    tears = {}
    with suppress(AssetError):
        tears = {ball.index: ball for ball in tear_balls(sections, count, colors, TEAR_LEVEL)
                 if ball.index not in omitted}
    added_balls, attached = [], {}
    for index, (row, group) in enumerate(zip(added, groups), count):
        fields, ball = numbers(row), attachments.get(index) or tears.get(index)
        added_balls.append(model_ball(0, False, -1, -1, -1, 0) if ball is None else
                           model_ball(ball.diameter, index not in omitted and index not in tears, int(fields[4]),
                                      ball.outline, int(fields[5]), ball.fuzz, texture(ball.texture, ball.color)))
        if ball and ball.size_reference >= 0:
            added_balls[-1]["sizeReference"] = ball.size_reference
        if index == TOY_LANDING_BALL:
            place = landing_ball(sections, count)
        else:
            place = added_ball(sections, count, index) if ball or group == 0 else None
        if place:
            attached[str(index)] = [place[0], *place[1]]
    balls, frames = None, []
    enlarge = "head enlargement" in sections or "feet enlargement" in sections
    for pose in poses:
        if count != len(pose["balls"]):
            raise AssetError("CU base-ball count differs from the baby entry pose")
        moved = moved_pose_balls(pose["balls"], moves, projections)
        sizes = enlarged_sizes(sections, (ball["size"] for ball in moved)) if enlarge else None
        # A frame's size changes add to the ball's size and its [Ballz Info] difference (DoDynamicBallSizeMods).
        changes = {change["ball"]: change["delta"] for change in pose["sizeChanges"]}
        pose_balls, frame = [], []
        for index, (ball, row) in enumerate(zip(moved, materials)):
            fill, edge, _, fuzz, outline, difference, _, listed = map(int, row)
            size = sizes[index] if enlarge else ball["size"]
            pose_balls.append(model_ball(size + difference + changes.get(index, 0), index not in omitted, fill,
                                         outline, edge, fuzz, texture(listed, fill)))
            frame.append([*ball["position"], *frame_angles(ball["words"])])
        pose_balls += added_balls
        balls = balls or pose_balls
        diameters = [ball["diameter"] for ball in pose_balls]
        frames.append({"frame": frame} if diameters == [ball["diameter"] for ball in balls]
                      else {"frame": frame, "diameters": diameters})
    rows = base_lines(sections, max([count, *(index + 1 for index in (*attachments, *tears))]))
    before = sections.get("draw linez before ballz", [])
    if rows and (len(before) != 1 or numbers(before[0]) not in ([0], [1])):
        raise AssetError("Missing or invalid BABYMASTER line draw order")
    lines = _model_lines(rows)
    paints = [_model_paint(paint, texture) for paint in baby_paints(sections, count + len(added), colors)]
    # The spots of the chicken pox, which the page draws among the paint balls where `at` places each, while the level
    # shows it (web/babyz/live-models.mjs spottedForm). A spot that neither side draws stays None.
    spots = [spot and {**_model_paint(spot, texture), "at": spot["at"]}
             for spot in baby_spots(sections, count + len(added), colors)]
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
    # The lashes of an appearance with [Eyelash Info], which the page draws with the lids and the prepared pictures
    # leave out with them.
    lashes = baby_eyelashes(sections, colors)
    fixed = fixed_textures(sections["no texture rotate"]) if "no texture rotate" in sections else []
    thin_fat = [list(map(int, numbers(row))) for row in sections.get("thin/fat", [])]
    # The baby's ball state asks for the outline around its whole shape, whatever its appearance
    # (BabySprite::InitBabySprite, VA 0x5831d8 and 0x5831e5, babyz/live-drawing.md#the-outline-around-the-baby), as a
    # doll's does (tools/babyz/doll_model.py toy_model). The prepared pictures take it on every frame.
    return {"name": "CU", "palette": list(colors), "roll": 0,
            "actorTilt": {"base": AFTER_TILT_BASE, "referenceBall": facer}, "scales": default_scale_specs(sections),
            "drawSmallBalls": draw_small_balls(sections), "drawLinesBeforeBalls": bool(rows and numbers(before[0])[0]),
            "balls": balls or [], "lines": lines, "paintBalls": paints, "textures": form_textures,
            "polygons": polygons, "eyes": eyes, "baseBallCount": count, "addedGroups": groups, "attached": attached,
            "tears": list(tears), "head": baby_head(sections, count), "outline": True,
            **({"fixedTextures": fixed} if fixed else {}),
            **({"thinFat": thin_fat} if thin_fat else {}),
            **({"eyelashes": lashes} if lashes else {}), **({"spots": spots} if spots else {})}, frames


def live_frames(module: PeFile, colors: list[str], poses: dict[int, dict], sections: dict | None = None) -> dict:
    """The form of the frames a page draws live, in the palette `colors`: each frame of `poses`, its pose by its number
    (tools/babyz/entry_animation.py candidate_poses). `sections` holds the appearance the baby is drawn from
    (tools/babyz/baby_appearance.py baby_sections), the stock baby's without it."""
    form, frames = baby_form(module, colors, list(poses.values()), sections)
    return {**form, "frames": {str(number): frame for number, frame in zip(poses, frames)}}


def clothing_form(module: PeFile, colors: list[str], garments: dict[str, Garment | AddedGarment], worn: list[str],
                  sections: dict) -> dict:
    """The garments for the live form of a baby in the palette `colors`, whose sections without clothes are `sections`:
    the names of those it starts with, `worn`, each garment's kind, the balls it restyles, as [ball, color, outline
    color, fuzz, outline mode, size difference, texture], and the paint balls it brings, as the form's own, and the
    textures they show, each once for each mapping of its pixel values (baby_form). `module` holds the textures'
    bitmaps.

    An added garment restyles no ball. `added` holds the balls it brings, as [x, y, z, size, color, outline color, fuzz,
    outline mode, texture], `lines` its lines, as [start, end, color, left color, right color, two widths, outline mode,
    fuzz, draw mode] with its balls counted from 0, `parent` the baby's ball it hangs from, `head` whether it turns with
    the head, `size` the size of that ball without clothes, and `scales` the garment's point and ball scale by the
    baby's own and its base ball size, which the page fits it to the ball with (tools/babyz/clothing.py
    placed_balls)."""
    entries, textures, converted = {}, [], {}
    sizes = enlarged_sizes(sections, animation_layout(module.get("BHD", "BABY"))[0])
    scales = default_scale_specs(sections)
    heads = {int(numbers(row)[0]) for row in sections.get("head balls", [])}
    for name, garment in garments.items():
        bitmaps = baby_textures(module, colors, {"texture list": garment.textures})

        def texture(number: int, color: int) -> int:
            bitmap = shown_texture(bitmaps, number, color)
            if bitmap is None:
                return -1
            entry = texture_entry(bitmap, color)
            key = entry["pixels"], entry["width"], tuple(entry["colors"])
            if key not in entries:
                entries[key] = len(textures)
                textures.append(entry)
            return entries[key]

        if isinstance(garment, AddedGarment):
            parent, (points, balls, base) = garment.parent, garment.scales
            lines = [[start, end, *style, fuzz, mode] for start, end, fuzz, *style, mode in garment.lines]
            converted[name] = {
                "kind": garment.kind, "balls": [], "paintBalls": [], "parent": parent, "head": parent in heads,
                "size": sizes[parent] + int(numbers(sections["ballz info"][parent])[5]),
                "scales": [points / scales["points"], balls / scales["balls"], base], "lines": lines,
                "added": [[x, y, z, size, fill, edge, fuzz, outline, texture(number, fill)]
                          for x, y, z, fill, edge, fuzz, outline, size, _, number in garment.balls]}
            continue
        paints = baby_paints({"paint ballz": garment.paints}, max(row[0] for row in garment.balls) + 1, colors)
        converted[name] = {"kind": garment.kind, "balls": [
            [ball, fill, edge, fuzz, outline, difference, texture(number, fill)]
            for ball, fill, edge, fuzz, outline, difference, _, number in garment.balls], "paintBalls": [
            {"ball": paint["ball"], "size": paint["diameterPercent"], "direction": paint["direction"],
             "project": paint["project"], "fill": paint["fill"], "fuzz": paint["fuzz"],
             "texture": texture(paint["texture"], paint["fill"])} for paint in paints]}
    return {"worn": worn, "garments": converted, "textures": textures}


def pack_frame(records: list) -> str:
    """A frame's base balls' records as text: for each ball, in order, its position as three signed 16-bit
    little-endian words and its frame angles as three signed bytes, in base64."""
    data = bytearray()
    for record in records:
        if (len(record) != 6 or any(type(value) is not int for value in record)
                or not all(-0x8000 <= value < 0x8000 for value in record[:3])
                or not all(-0x80 <= value < 0x80 for value in record[3:])):
            raise AssetError("A live frame's ball record does not fit its packed form")
        data += struct.pack("<3h3b", *record)
    return base64.b64encode(bytes(data)).decode("ascii")


def unpack_frame(text: str, count: int) -> list:
    """The records pack_frame packed, of a model of `count` base balls."""
    data = base64.b64decode(text)
    if len(data) != 9 * count:
        raise AssetError("A packed live frame does not hold its balls' records")
    return [list(record) for record in struct.iter_unpack("<3h3b", data)]


def packed_form(form: dict) -> dict:
    """The form live_frames gives as the pages carry it (babyz/live-drawing.md#the-size-of-the-pages): each frame's
    records packed by pack_frame. web/babyz/live-models.mjs unpacks a frame when it draws it."""
    return {**form, "frames": {number: {**frame, "frame": pack_frame(frame["frame"])}
                               for number, frame in form["frames"].items()}}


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


def layer_form(module: PeFile, groups: dict, face: dict | None, sections: dict | None = None) -> dict:
    """The baby's layers as a page that draws the baby live carries them beside its frames
    (babyz/live-drawing.md#the-layers): `layerScripts`, each script of the layered groups `groups`
    (tools/babyz/entry_animation.py layered_poses) as "<reference>:<frame>,<frame>,...", `face`, the mouth's and the
    brows' layer types with their scripts in the same form (face_poses), and `layers`, the moves of every frame those
    scripts show (layer_frames, of the appearance `sections` holds). Nothing for a page without such a script."""
    if not groups and not face:
        return {}
    listed = [*(script for scripts in groups.values() for script in scripts),
              *(face["scripts"].values() if face else ())]

    def text(script):
        return f"{script[0]}:{','.join(map(str, script[1]))}"

    form = {"layers": layer_frames(module, [(reference, frame) for reference, frames in listed for frame in frames],
                                   sections),
            "layerScripts": {name: [text(script) for script in scripts] for name, scripts in groups.items()}}
    if face:
        form["face"] = {**face, "scripts": {script: text(poses) for script, poses in face["scripts"].items()}}
    return form


def _house_details(module: PeFile, colors: list[str], data: bytes, sections: dict, form: dict, pool: dict) -> dict | None:
    """Convert the base textures, the added suffix of each hairstyle and the independently chosen paint rows.

    Texture choices are a separate list. All stock hair materials use mode zero, so every
    displayed ball color uses the same palette mapping and every house can share one bitmap.
    """
    count = form["baseBallCount"]
    rows = adoption_detail_rows(data, count, len(colors))
    if not rows:
        return None
    start = rows["start"]
    before = _model_lines(base_lines({"linez": rows["before"]}, start))
    after = _model_lines(base_lines({"linez": rows["after"]}, start))
    end = len(form["lines"]) - len(after)
    if end < len(before) or form["lines"][:len(before)] != before or form["lines"][end:] != after:
        return None

    selected, textures = {}, []

    def texture(number: int, color: int) -> int | None:
        if number < 0 or not 10 <= color <= 229:
            return None
        if number >= len(rows["slots"]):
            raise AssetError("An adoption detail names a missing texture slot")
        if number not in selected:
            draw, choices = rows["slots"][number]
            indices = []
            for name, mode, tile in texture_list(choices):
                if mode != 0 or tile != (TILE, TILE):
                    raise AssetError("Unsupported adoption detail texture mode or tile")
                if name not in pool:
                    if len(pool) >= 17:
                        raise AssetError("Too many stock adoption detail textures")
                    bitmap = load_texture(module, name, mode, tile, colors)
                    if (bitmap is None or max(bitmap.width, bitmap.height) > 128
                            or not any(bitmap.color(value, 10) is not None for value in bitmap.pixels)):
                        raise AssetError("Unsupported adoption detail bitmap")
                    pool[name] = (len(pool), texture_entry(bitmap, 10))
                indices.append(pool[name][0])
            selected[number] = len(textures)
            textures.append([draw, indices])
        return selected[number]

    shapes = []
    omitted = {int(numbers(row)[0]) for row in sections.get("omissions", [])}
    for additions, strands in zip(rows["shapes"], rows["strands"], strict=True):
        # Some hair tips omit their final texture field, as in adoption_appearance.
        additions = [row.rstrip(", ") + ", -1" if len(numbers(row)) == 13 else row for row in additions]
        balls = default_attachments({"add ball": additions}, count, colors,
                                    lambda slot, fill: texture(slot, fill) is not None)
        if len(balls) != len(additions):
            return None
        changes = {"balls": [], "attached": {}, "groups": [0] * len(balls)}
        for index, (ball, row) in enumerate(zip(balls, additions), start):
            changes["balls"].append(model_ball(ball.diameter, index not in omitted, ball.color, ball.outline,
                                               int(numbers(row)[5]), ball.fuzz, texture(ball.texture, ball.color)))
            if ball.size_reference >= 0:
                changes["balls"][-1]["sizeReference"] = ball.size_reference
            changes["attached"][str(index)] = [ball.parent, *ball.offset]
        head = baby_head({**sections, "add ball": sections["add ball"][:start - count] + additions}, count)
        changes["head"] = [index for index in head["balls"] if index >= start] if head else []
        lines = base_lines({"linez": strands}, start + len(balls))
        if len(lines) != len(strands):
            return None
        changes["lines"] = _model_lines(lines)
        shapes.append(changes)

    def paints(branch):
        # A trailing zero after the projection flag is outside the twelve paint fields.
        normalized = []
        for row in branch:
            fields = numbers(row)
            normalized.append(", ".join(map(str, fields[:12])) if len(fields) == 13 and fields[-1] == 0 else row)
        return [_model_paint(paint, texture) for paint in baby_paints({"paint ballz": normalized}, start, colors)]

    groups = []
    for draw, choices in rows["paints"]:
        options = [paints(branch) for branch in choices]
        if any(options):
            groups.append([draw, options])
    # The eyebrows are base balls. Resolve their original [Texture List] slots
    # through the same draws as the hair, even when only the brows use a slot.
    base = []
    for index, row in enumerate(sections["ballz info"]):
        ball = form["balls"][index]
        if ball["texture"] is not None:
            base.append([index, texture(int(numbers(row)[7]), ball["fill"])])
    result = {"start": start, "lineAt": len(before), "lineCount": end - len(before),
              "hair": [rows["draw"], shapes], "paints": groups, "textures": textures, "fills": rows["fills"]}
    if base:
        result["baseTextures"] = base
    return result


def _face_geometry(module, candidate, poses, sections, moves, rows, ball):
    """Only the stock head, eye pairs and fixed projection anchor before MoveBallz.
    Reversing an already rounded projection loses a coordinate on some frames.
    """
    count = len(sections["ballz info"])
    targets = [move["target"] for move in moves]
    if (not 1 <= len(targets) <= 5 or ball not in targets or len(set(targets)) != len(targets)
            or any(move["target"] != move["reference"] for move in moves)):
        return None
    # A fixed projection to an added ball is skipped by moved_pose_balls.
    rules = [project_ball_specs({"project ball": row}, count + len(sections["add ball"])) for row in rows]
    anchor = rules[0][-1]["anchor"]
    if (anchor in targets or any(branch[-1]["anchor"] != anchor or
                                any(rule["target"] < count for rule in branch[:-1]) for branch in rules)):
        return None
    indices = [anchor, *targets]
    # Include the endpoints of the voice and face layers even when the stock
    # points coincide. Moving an eye can give that pair a nonzero difference.
    scripts = [script for group in candidate.get("layerPoses", {}).values() for script in group]
    scripts.extend((candidate.get("facePoses") or {}).get("scripts", {}).values())
    pairs = sorted({(start, end) for start, frames in scripts for end in frames})
    extra = sorted({frame for pair in pairs for frame in pair} - poses.keys())
    raw = dict(poses)
    if extra:
        raw.update(zip(extra, frame_poses(module, extra), strict=True))
    frames = {str(n): pack_frame([[*pose["balls"][i]["position"], *frame_angles(pose["balls"][i]["words"])]
                                  for i in indices]) for n, pose in raw.items()}
    return {"indices": indices, "moves": [[move["target"], *move["offset"]] for move in moves],
            "percentages": [branch[-1]["percent"] for branch in rules], "frames": frames, "pairs": pairs}


def _house_projection(module: PeFile, candidate: dict, sections: dict, stock: dict, house: dict) -> dict | None:
    """Changes from the seed-one positions and layer moves for each draw of BABYMASTER."""
    count = len(sections["ballz info"])
    projection = adoption_projections(module.get("LNZ", "BABYMASTER"), count)
    if not projection:
        return None
    ball, rows = projection
    moves = move_specs(sections, count)
    poses = candidate_poses(candidate)
    layers = house["layers"]
    choices = []
    for selected in rows:
        if selected == sections["project ball"]:
            choices.append(None)
            continue
        variant = {**sections, "project ball": selected}
        rules = project_ball_specs(variant, count + len(sections["add ball"]))
        positions = {}
        for number, pose in poses.items():
            key = str(number)
            original = house["positions"].get(key, {}).get(ball, stock["frames"][key]["frame"][ball][:3])
            point = list(moved_pose_balls(pose["balls"], moves, rules)[ball]["position"])
            if point != original:
                positions[key] = point
        # Project both endpoints before subtracting. Integer rounding can remove a layer move
        # entirely, in which case a null entry clears the move from the seed-one layer.
        converted = layer_form(module, candidate.get("layerPoses", {}), candidate.get("facePoses"), variant)
        changed = converted.get("layers", {})
        patches = {key: changed.get(key) for key in sorted(layers.keys() | changed.keys())
                   if changed.get(key) != layers.get(key)}
        choices.append({"positions": positions, "layers": patches})
    result = {"ball": ball, "choices": choices}
    geometry = _face_geometry(module, candidate, poses, sections, moves, rows, ball)
    if geometry:
        result["geometry"] = geometry
    return result


def house_appearances(module: PeFile, colors: list[str], candidate: dict, stock: dict, *,
                      include_cache: bool = False) -> dict:
    """The original adoption forms for the stock house, sharing CU's animation and garment data.

    The seed-one forms share projected positions and layer moves relative to unseeded CU.
    Other seeds can change one projected ball, with sparse patches shared by every appearance.
    """
    poses = candidate_poses(candidate)
    first = next(iter(poses.values()))
    parents = {garment["parent"] for garment in stock.get("clothing", {}).get("garments", {}).values()
               if "parent" in garment}
    sizes = animation_layout(module.get("BHD", "BABY"))[0]
    forms, positions, texture_pool = {}, {}, {}
    geometry = None
    shared_projection = True
    for name in APPEARANCES:
        sections = adoption_appearance(module, AdoptionCode(name, 1, (), 50, False))
        # Frame-specific size changes apply equally to all appearances. Keep the first frame's sizes
        # with each form so the page can add the other frames' changes relative to those sizes.
        form, _ = baby_form(module, colors, [first], sections)
        del form["palette"]
        form["name"] = name
        materials = [numbers(row) for row in sections["ballz info"]]
        _, lids = appearance_eyes(sections, materials, colors)
        forms[name] = {"form": form, "lids": lids,
                       "headBall": _key_ball_references({}, sections, len(materials), (0,), "head")[0],
                       "sizeDifferences": [int(row[5]) for row in materials],
                       "garmentSizes": {parent: sizes[parent] + int(materials[parent][5]) for parent in parents}}
        count = form["baseBallCount"]
        data = module.get("LNZ", name)
        if b"[project ball]" in data.lower():
            shared_projection = False
        variants = adoption_variants(data, count, len(colors))
        if variants:
            forms[name]["variants"] = variants
        # Publish the new textures only if the whole appearance converted successfully.
        with suppress(AssetError):
            pool = texture_pool.copy()
            details = _house_details(module, colors, data, sections, form, pool)
            if details:
                forms[name]["details"] = details
                texture_pool = pool
        rules = move_specs(sections, count), project_ball_specs(sections, len(form["balls"]))
        if geometry is not None:
            if rules != geometry:
                raise AssetError("The house appearances need different skeletal moves or projections")
            continue
        geometry = rules
        for number, pose in poses.items():
            moved = moved_pose_balls(pose["balls"], *rules)
            original = stock["frames"][str(number)]["frame"]
            changed = {index: list(ball["position"]) for index, ball in enumerate(moved)
                       if list(ball["position"]) != original[index][:3]}
            if changed:
                positions[str(number)] = changed
        layered = layer_form(module, candidate.get("layerPoses", {}), candidate.get("facePoses"), sections)
    result = {"forms": forms, "positions": positions, "layers": layered.get("layers", {}),
              "baseSizes": sizes, "feet": FOOT_BALLS}
    if include_cache:
        result["cache"] = adoption_cache_runs(module)
    if texture_pool:
        # A saved line can join two transparent balls. The stock hairstyles
        # never select CLEAR themselves, so keep one shared tile for imports.
        clear = load_texture(module, "CLEAR", 0, (TILE, TILE), colors)
        if clear and not any(clear.color(value, 10) is not None for value in set(clear.pixels)):
            texture_pool["CLEAR"] = (len(texture_pool), texture_entry(clear, 10))
        result["textureNames"] = list(texture_pool)
        result["textures"] = [entry for _, entry in texture_pool.values()]
    if shared_projection:
        # An unsupported alternate layer must not invalidate the prepared house.
        with suppress(AssetError):
            projection = _house_projection(module, candidate, sections, stock, result)
            if projection:
                result["projection"] = projection
    # Saved forms can attach the landing point at a different offset than CU.
    if all(str(TOY_LANDING_BALL) in item["form"]["attached"] for item in forms.values()):
        result["landingBall"] = TOY_LANDING_BALL
    return result


def house_form(game_dir: Path) -> dict:
    """The packed form of every frame the house page shows of a fresh baby, in the Nursery's palette."""
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    colors = indexed_bitmap(PeFile(game_dir / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
    entry = entry_animation(module, script_source(game_dir), 0, 0, pose_variant=0, include_held=True,
                            include_chair=True, include_crib=True, include_reach=True, include_table=True,
                            include_crawl=True, include_tickle=True, include_music=True)
    return packed_form(live_frames(module, colors, candidate_poses(entry["candidates"][0])))


def main() -> None:
    parser = argparse.ArgumentParser(description="Write the baby's frames the house page draws live, converted in the "
                                                 "Nursery's palette, as JSON for tools/babyz/benchmark_live_baby.mjs")
    parser.add_argument("output", type=Path)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    try:
        form = house_form(args.game_dir)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")
    args.output.write_text(json.dumps(form, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
