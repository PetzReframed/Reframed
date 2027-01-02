"""Build a frame-by-frame XY view of a baby entry action's base balls."""

from collections import Counter
from collections.abc import Sequence
from contextlib import suppress
from ctypes import c_int16, c_int32
from dataclasses import replace
from itertools import groupby
import json
from pathlib import Path
import struct

from server.petz.assets import (AssetError, PeFile, default_scale_specs, draw_small_balls, eye_specs, move_specs,
                                numbers, project_ball_specs)
from server.petz.assets import _key_ball_references
from tools.babyz.adoption import AdoptionCode, adoption_appearance, adoption_outfit
from tools.babyz.baby_appearance import (baby_attachments, baby_head, baby_paints, baby_sections, baby_textures,
                                         enlarged_sizes, fixed_textures, shown_texture)
from tools.babyz.ball_raster import Material, texture_turn
from tools.babyz.base_pose import animation_layout
from tools.babyz.clothing import WHITE_DIAPER, adoption_clothes, dressed_sections, read_garments, wardrobe_catalog
from tools.babyz.entry_animation import (BABBLE_ACTIONS, LANDING_STATES, LIFT_STATES, PLANNER_STATES,
                                        candidate_poses, entry_animation)
from tools.babyz.page_modules import LIVE_MODULE, WEB, inline_module, module_script
from tools.babyz.pose_lines import base_lines, base_polygons, room_shapes
from tools.babyz.pose_tears import (after_tilt, attached_position, offset_position, rotate_pair, rotation_coefficients,
                                    tear_balls, turned_head)
from tools.babyz.program import script_source
from tools.petz.assets.kinds.surface_maps import decode as decode_surface_map


# The baby's voice (babyz/autonomous-play.md#the-babys-voice): entry playback sends each recording of a vocal action as
# babyz-baby-voice, and every page whose pose view plays the baby takes it here, from the script sound bank that the
# page declares as heldSounds with its playFoley. A browser starts no audio before the player has acted on the page, so
# until then the baby's voice is skipped.
BABY_VOICE_LISTENER = """<script>
document.addEventListener("babyz-baby-voice", event => {
  if (navigator.userActivation?.hasBeenActive !== false) playFoley(heldSounds.script ?? {}, event.detail, undefined, "pets");
});
</script>"""
# The pose view's other soundPlay commands, which entry playback sends as babyz-script-sound (the held frames', the
# feeding's and the poop's farts, babyz/autonomous-play.md#poop-on-the-pages), play from the same bank on every such
# page. A page holds one pose view, so the house page plays each sound once.
SCRIPT_SOUND_LISTENER = """<script>
document.addEventListener("babyz-script-sound", event => playFoley(heldSounds.script ?? {}, event.detail, undefined, "pets"));
</script>"""
# The paws, universal balls 6 to 9, which BabySprite::MapFromUBall maps to balls 90, 91, 59 and 60 (table at
# VA 0x794694). ScriptSprite::GetIfPawIsInAir tests each against one bit of the frame's flags word, 0x8 to 0x40
# (VA 0x4e771f), and ScriptSprite::DoLocationClipping pushes the baby down to the horizon by the paws on the ground
# (VA 0x4e7031).
PAW_BALLS = (90, 91, 59, 60)
PAWS_IN_AIR = 0x78


def scaled_short(value: int, factor: int, shift: int) -> int:
    return c_int16(c_int32(value * factor).value >> shift).value


# ToySprite3D::GetSnapToUBall gives a toy whose slot +0x350 test passes, as the Milk Bottle module's does, universal
# ball 19 (Babyz.exe VA 0x67d1de-0x67d253). BabySprite::MapFromUBall maps it to ball 123 (table at 0x794694), an
# added ball of the CU appearance.
SUCKLE_BALL = 123
# BabyStatePickUpSprite attaches the toy at universal ball 20, ball 119, and measures the toy's distance and angle from
# universal ball 22, ball 120, an added ball of the CU appearance that lies in front of ball 119 between the hands
# (MapFromUBall's table at VA 0x794694, babyz/toys.md#playing-with-the-toy).
HOLD_BALL = 119
MEASURE_BALL = 120
# Universal ball 24 is the drum attachment and the glide point at a book or an instrument
# (MapFromUBall at 0x58b9c8, BabyStateDroppedAtBook at 0x5bc48b and BabyStateDroppedAtMusicalInstrument at 0x605179).
TOY_LANDING_BALL = 122
# Sprite_HighChair_X1::MoveAlpoInside gives a baby it takes in the chair and ball 4, the belly of BABYMASTER's
# [Key Balls], at fields 0x150 and 0x14c of its ball state (Babyz.exe VA 0x62d0ad-0x62d0d4). XBallz::DisplayBallzFrame
# draws that ball with its paint balls and faces, then the chair's tray, then the lines after the ball and the rest of
# the baby (VA 0x48dbf4-0x48dc37, babyz/kitchen.md#high-chairs).
TRAY_BALL = 4


def added_ball(appearance: dict, base_count: int, index: int) -> tuple[int, tuple[int, int, int]] | None:
    """The base-ball parent and offset of one [Add Ball] row, whatever its material."""
    rows = appearance.get("add ball", [])
    if not 0 <= index - base_count < len(rows):
        return None
    fields = numbers(rows[index - base_count])
    if len(fields) < 4 or not all(value.is_integer() for value in fields[:4]) or not 0 <= fields[0] < base_count:
        return None
    return int(fields[0]), tuple(int(value) for value in fields[1:4])


def landing_ball(appearance: dict, base_count: int) -> tuple[int, tuple[int, int, int]] | None:
    """The point for universal ball 24. An omission suppresses drawing, not placement."""
    place = added_ball(appearance, base_count, TOY_LANDING_BALL)
    if not place:
        return None
    # InitAddedBallz places group 0. InitBabySprite sets controller 0x34 to
    # 100 (0x5837d0), so UpdateFudgers also places group 1 (0x4e6f16).
    fields = numbers(appearance["add ball"][TOY_LANDING_BALL - base_count])
    return place if len(fields) >= 13 and fields[12] in (0, 1) else None


def gaze_target_offset(target, neck, center):
    # SetEyesTarget passes each signed screen delta divided by ten to its aim controller.
    offsets = []
    for point, anchor, origin in zip(target, neck[:2], center, strict=True):
        if not -(1 << 31) <= point < (1 << 31):
            raise AssetError("Gaze target exceeds the signed room coordinate range")
        delta = c_int32(anchor - origin - point).value
        native_float, = struct.unpack("<f", struct.pack("<f", delta))
        offsets.append(int(-native_float / 10))
    return tuple(offsets)


def moved_pose_balls(balls: list[dict], moves: list[dict], projections=()) -> list[dict]:
    result = balls.copy()
    for move in moves:
        index = move["target"]
        target = result[index]
        position = offset_position(target["position"], balls[move["reference"]]["words"], move["offset"])
        result[index] = {**target, "position": position}
    for rule in projections:
        anchor, target = rule["anchor"], rule["target"]
        if anchor >= len(balls) or target >= len(balls):
            continue
        start, end = result[anchor]["position"], result[target]["position"]
        position = tuple(c_int16(a + int(c_int32((b - a) * rule["percent"]).value / 100)).value
                         for a, b in zip(start, end))
        result[target] = {**result[target], "position": position}
    return result


def entry_trig(angle: int) -> tuple[int, int]:
    if not -32 <= angle <= 32:
        raise AssetError("Baby entry rotation must be between -32 and 32")
    return rotation_coefficients(angle)


def entry_point(position, scale: int, turn: tuple[tuple[int, int], tuple[int, int]]) -> tuple[int, int, int]:
    """A ball's point as GetCartesianCoordinates places it (VA 0x4885d6-0x48860d): scaled, turned in X and Z by the
    baby's turn and then in Y and Z by its after-tilt, `turn` holding both angles' cosine and sine."""
    yaw, tilt = turn
    x, y, z = (c_int32(v * scale).value >> 8 for v in position)
    x, z = rotate_pair(x, z, yaw)
    y, z = rotate_pair(y, z, tilt)
    return c_int16(x).value, c_int16(y).value, c_int16(z).value


# The short ledges each room's RealInitArea appends to the Area's ledge list at offset 0x784, in that order, as
# (left, top, right, bottom) (babyz/rooms.md#ledges-and-adjacency-regions). AlpoSprite::DoDefaultPhysics lands a
# falling toy on them (VA 0x645741-0x64593d, 0x64642f-0x6465a1, 0x6479fa-0x647d06,
# babyz/nursery.md#what-a-falling-toy-meets). The Nursery, the Playroom and the Back Yard append none.
SHORT_LEDGES = {
    "Attic": ((158, 90, 313, 110), (433, 161, 580, 181), (818, 225, 867, 245)),
    "Clothes Closet": ((56, 203, 218, 223),),
    "Family Room": ((444, 246, 634, 266), (637, 254, 827, 274), (146, 266, 251, 286), (81, 279, 188, 299),
                    (26, 300, 126, 320), (0, 323, 62, 343)),
    "Kitchen": ((712, 54, 832, 74), (641, 164, 704, 184), (295, 170, 437, 190)),
}

# Port addition: Petz-style room ledges mapped across the seven playable rooms for movable non-baby items
# and the Back Yard's visiting Petz rabbit, leaving Babyz strictly on their own furniture seats.
PORT_LEDGES = {
    "Attic": ((0, 228, 52, 248), (52, 184, 136, 204), (418, 198, 584, 218), (714, 168, 782, 188),
              (860, 174, 952, 194)),
    "Back Yard": ((12, 86, 120, 106), (348, 134, 500, 154), (505, 152, 785, 172), (915, 150, 1016, 170),
                  (825, 122, 895, 142), (925, 76, 985, 96)),
    "Family Room": ((248, 236, 312, 256),),
    "Kitchen": ((0, 192, 56, 212), (340, 124, 668, 144), (826, 164, 888, 184), (928, 136, 1024, 156)),
    "Nursery": ((180, 178, 505, 198), (136, 238, 526, 258)),
    "Playroom": ((0, 185, 86, 205), (132, 190, 240, 210), (885, 198, 1024, 218)),
}

ROOM_LEDGES = {
    room: (*SHORT_LEDGES.get(room, ()), *PORT_LEDGES.get(room, ()))
    for room in ("Attic", "Back Yard", "Clothes Closet", "Family Room", "Kitchen", "Nursery", "Playroom")
    if SHORT_LEDGES.get(room) or PORT_LEDGES.get(room)
}


def entry_center_overlay(room: PeFile, width: int, height: int, entry_index: int, adopted_count: int,
                         *, room_pose: bool = False, play_nursery: bool = False, room_name: str = "Nursery") -> str:
    """Possible draw-point centers in the unscrolled, full-backdrop shell rectangle."""
    try:
        # A room's surface map is named after the room without spaces, as its backdrop is (SRF/FAMILYROOM).
        surface = decode_surface_map(room.get("SRF", room_name.upper().replace(" ", "")))
    except (ValueError, struct.error) as exc:
        raise AssetError(f"Invalid {room_name} surface map: {exc}") from exc
    cell, horizon = surface["cellSize"], surface["horizon"]
    if cell <= 0 or width > cell * len(horizon):
        raise AssetError(f"{room_name} backdrop width exceeds the surface map")
    if entry_index == 1:
        offset = 150 if adopted_count == 2 else -150
    elif entry_index == 2:
        offset = 150
    else:
        offset = -150 if adopted_count == 2 else 0
    middle = width // 2 + offset

    def horizon_at(x):
        column = min(max(x, 0), width - 1) // cell
        return max(0, horizon[column])

    strips = []
    columns = range(middle - 25, middle + 26)
    placement = ""
    if play_nursery:
        floors = ",".join(str(horizon_at(x)) for x in columns)
        room_floors = ",".join(str(horizon_at(x)) for x in range(0, width, cell))
        materials = ",".join(surface["materials"])
        ledges = ";".join(",".join(map(str, ledge)) for ledge in ROOM_LEDGES.get(room_name, ()))
        placement = (f'data-first-x="{columns.start}" data-entry-floors="{floors}" '
                     f'data-floor-cell="{cell}" data-room-floors="{room_floors}" data-room-materials="{materials}" '
                     + (f'data-room-ledges="{ledges}" ' if ledges else ""))
    else:
        for floor, positions in groupby(columns, horizon_at):
            span = list(positions)
            strips.append(f'<rect x="{span[0]}" y="{floor + 40}" width="{len(span)}" height="41" fill="#176be6" opacity=".45"/>')
    if room_pose:
        strips.append(f'<use id="room-entry-pose" {placement}href="#entry-reference-0" '
                      f'transform="translate({middle} {horizon_at(middle) + 60})"/>')
    label = f"Baby in the {room_name}" if play_nursery else f"Possible baby entry centers for adopted index {entry_index} with {adopted_count} adopted"
    return (f'<svg class="entry-centers" viewBox="0 0 {width} {height}" role="img" aria-label="{label}">'
            + "".join(strips) + "</svg>")


def holds_frames(pose_view: str, prefix: str) -> bool:
    """Whether the pose view holds the group of frames `prefix`: as prepared frames, or in the list of those the page
    makes itself (babyz/live-drawing.md#on-the-pages). Both name the group's first frame in quotes."""
    return f'"{prefix}0"' in pose_view


BABYZ_BUNDLE_ROUTE = "/api/babyz/bundle/"
_BABY_LIVE_SCRIPT = '<script type="application/json" id="baby-live">'


def hosted_stock_pose_view(pose_view: str, bundle_route: str = BABYZ_BUNDLE_ROUTE) -> str:
    """Drop pre-baked pose and layer frame tables when the hosted stock house hydrates them from /api/babyz/bundle/."""
    if _BABY_LIVE_SCRIPT not in pose_view:
        return pose_view
    before, rest = pose_view.split(_BABY_LIVE_SCRIPT, 1)
    raw, after = rest.split("</script>", 1)
    data = json.loads(raw)
    data.pop("frames", None)
    data.pop("layers", None)
    appearances = data.get("appearances")
    if isinstance(appearances, dict):
        appearances = {key: value for key, value in appearances.items() if key not in ("positions", "layers")}
        projection = appearances.get("projection")
        if isinstance(projection, dict):
            slim_projection = {
                **projection,
                "choices": [None if choice is None else {} for choice in projection.get("choices", ())],
            }
            geometry = projection.get("geometry")
            if isinstance(geometry, dict):
                slim_projection["geometry"] = {key: value for key, value in geometry.items() if key != "frames"}
            appearances["projection"] = slim_projection
        data["appearances"] = appearances
    slim = json.dumps(data, separators=(",", ":")).replace("<", "\\u003c")
    return f'{before}<script type="application/json" id="baby-live" data-babyz-bundle="{bundle_route}">{slim}</script>{after}'


def appearance_eyes(sections: dict, materials: list, colors: list[str]) -> tuple[dict, dict]:
    """The iris pairs and the colors for the lids, including the head's skin color from key ball 0."""
    specs = eye_specs({}, sections, [{"colorIndex": int(row[0])} for row in materials], colors)
    head = _key_ball_references({}, sections, len(materials), (0,), "head")[0]
    lids = {"upper": specs["lidColor"], "skin": colors[int(materials[head][0])],
            "left": specs["left"]["ball"]} if head >= 0 else {}
    return specs, lids


def transition_pickups(groups, held):
    """Pair the two lifts when ResetStack can change the pickup within an action."""
    # Partial views might only carry the chair's lifts or share the crib's
    # instead of having their own. Use the groups this page actually prepared.
    lifts = {start: prefix for prefix, group in groups.items()
             for start, end in (group["states"],) if end == 6 and start not in (6, 62)}
    changes = {}
    for prefix, group in groups.items():
        first, last = (lifts.get(LIFT_STATES.get(state, state), held) for state in group["states"])
        if first != last:
            changes[prefix] = (first, last)
    return changes


def interrupted_lift(first, last, shown: int, total: int):
    """ResetStack(2, 5) selects the start state only with more frames ahead than shown (0x4d5034)."""
    return first if shown < total - shown else last


def entry_pose_view(game_dir: Path, colors: list[str], entry_index: int, load_type: int, variant: int,
                    *, room_pose: bool = False, entry_rotation: int = 0, tear_level: int = 0,
                    look_at_user: bool = False, gaze_target: tuple[int, int] | None = None,
                    head_turn: tuple[int, int, int] = (0, 0, 0), interactive: bool = False,
                    saved_appearance: bytes | None = None, chair: bool = False, crib: bool = False,
                    reach: bool = False, table: bool = False, live: bool = False, crawl: bool = False,
                    music: bool = False, books: bool = False, blocks: bool = False, slide: bool = False,
                    couch: bool = False, pillow: bool = False, speech: bool = False, standing: bool = False,
                    worn: Sequence[str] = (WHITE_DIAPER,),
                    adoption: AdoptionCode | None = None, stock_house: bool = False,
                    inspect: bool = True) -> str:
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    commands = script_source(game_dir)
    if adoption:
        undressed = adoption_appearance(module, adoption)
        worn = adoption_outfit((game_dir / "baby.dat").read_text(encoding="cp1252"), adoption)
    else:
        undressed = baby_sections(module, colors, saved_appearance)
    # The prepared frames show the baby in the garments `worn`, by their modules' names. The live frames' form
    # keeps the baby without clothes and the garments beside it, every one where the baby can change them, on the
    # Clothes Closet's `table` (tools/babyz/clothing.py, babyz/clothing.md#in-the-browser).
    garments = read_garments(game_dir, None if table or adoption else worn)
    worn = adoption_clothes(worn, garments) if adoption else [name for name in worn if name in garments]
    enlarge = "head enlargement" in undressed or "feet enlargement" in undressed
    base_sizes = enlarged_sizes(undressed, animation_layout(module.get("BHD", "BABY"))[0]) if garments else ()
    sections = dressed_sections(undressed, [garments[name] for name in worn], base_sizes) if garments else undressed
    # With `live` the page draws the baby's frames itself, unturned and without a gaze the frames do not convert
    # (below). The crawl turns the baby back into the room, and the prepared frames exist at turn 0 only, so a
    # pose view that draws live holds the crawl only for a baby it draws live
    # (babyz/autonomous-play.md#turning-back-into-the-room).
    drawn_live = (live and room_pose and interactive and not entry_rotation and not tear_level
                  and not look_at_user and gaze_target is None and not any(head_turn))
    if drawn_live and saved_appearance:
        # A saved baby is drawn live when the frames convert its appearance, and keeps the prepared frames when they
        # do not. baby_model imports this module, so it is imported here.
        from tools.babyz.baby_model import baby_form
        try:
            baby_form(module, colors, [], undressed)
        except AssetError:
            drawn_live = False
    # A fresh baby can learn to grasp during play, so prepare the grab before it reaches stage 1.
    grab = reach and crawl and (drawn_live or not live)
    entry = entry_animation(module, commands, entry_index, load_type,
                            pose_variant=variant, include_held=interactive, include_chair=chair, include_crib=crib,
                            include_reach=reach, include_table=table, include_crawl=crawl and (drawn_live or not live),
                            include_grab=grab, include_blocks=blocks and grab and drawn_live, include_slide=slide,
                            include_tray=chair and (drawn_live or not live), include_couch=couch, include_pillow=pillow,
                            # As the crawl, the tickle joins a pose view asked to draw live only where it draws the
                            # baby live: as prepared shapes its frames would add about fourteen times as much to the
                            # page (babyz/live-drawing.md#the-size-of-the-pages).
                            include_tickle=reach and (drawn_live or not live),
                            # The reaction to music joins the walk, which only a pose view with the crawl holds.
                            include_music=music, include_books=books, include_speech=speech,
                            include_standing=standing and drawn_live, include_greetings=stock_house and drawn_live,
                            include_carry=stock_house and drawn_live, include_voices=stock_house and drawn_live,
                            include_entry_choices=stock_house and drawn_live)
    candidate = entry["candidates"][variant]
    # A sleeping baby landing on a pillow glides by universal ball 16, ball 4 (VA 0x5ca34c-0x5ca36b).
    pillow_point = candidate.get("scripts", {}).get("pillow", False)
    reference_frames, lids = [], ""
    if room_pose:
        trig = entry_trig(entry_rotation)
        if not sections.get("default scales"):
            raise AssetError("BABYMASTER does not declare reference scales")
        scales = default_scale_specs(sections)
        small = draw_small_balls(sections)
    omitted = set()
    for row in sections.get("omissions", []):
        fields = numbers(row)
        if not fields or not fields[0].is_integer():
            raise AssetError("Invalid BABYMASTER omission")
        omitted.add(int(fields[0]))
    materials = [numbers(row) for row in sections.get("ballz info", [])]
    moves = move_specs(sections, len(materials))
    projections = project_ball_specs(sections, len(materials) + len(sections.get("add ball", [])))
    if len(materials) != len(candidate["firstPose"]["balls"]):
        raise AssetError("CU base-ball count differs from the baby entry pose")
    for row in materials:
        if (len(row) != 8 or not all(value.is_integer() for value in row) or not 0 <= row[0] < len(colors)
                or not -1 <= row[1] < len(colors)):
            raise AssetError("Invalid CU base-ball material")
    # [Ballz Info] gives each base ball its outline color, fuzz, outline mode and texture (Linez,
    # VA 0x4be044-0x4be19b). A ball shows the texture of [Texture List] it names on a color from 10 through 229.
    textures = baby_textures(module, colors, sections) if room_pose else []
    drawn = {ball: Material(int(row[4]), colors[int(row[1])] if row[1] >= 0 else None, int(row[3]), int(row[0]),
                            shown_texture(textures, int(row[7]), int(row[0])))
             for ball, row in enumerate(materials)}
    if room_pose:
        eyes = {}
        neck = _key_ball_references({}, sections, len(materials), (2,), "neck")[0]
        if neck < 0 and gaze_target is not None:
            raise AssetError("The baby gaze target requires a neck key ball")
        # The balls that turn with the head by `head_turn`, its yaw, its nod and its tilt to the side
        # (babyz/live-drawing.md#the-turn-of-the-head).
        head = baby_head(sections, len(materials)) if any(head_turn) else None
        heads = dict.fromkeys(head["balls"], head_turn) if head else {}
        # The after-tilt's facer, key ball 12, which BABYMASTER names the "aftertilt facer ball" (XBallz::CalcAfterTilt,
        # VA 0x486fa7).
        facer = _key_ball_references({}, sections, len(materials), (12,), "after-tilt facer")[0]
        # Where the pose view holds the crawl, the playback moves the baby with its frames and keeps it on the floor
        # (babyz/autonomous-play.md#the-crawl): it reads the default glue ball, key ball 1, which BABYMASTER names the
        # chest (ScriptSprite::GetGlueBall, XBallz::MoveFrameRectBall, VA 0x485294), and the paws, universal balls 6
        # to 9 (MapFromUBall's table at VA 0x794694).
        glue = -1
        if candidate.get("crawl") and len(materials) > max(PAW_BALLS):
            glue = _key_ball_references({}, sections, len(materials), (1,), "glue ball")[0]
        # The balls the spins turn the baby about, whose points the frames carry beside the glue ball's
        # (babyz/autonomous-play.md#turning-in-place).
        pivot_balls = candidate.get("scripts", {}).get("pivotBalls", [])
        if glue < 0 or any(ball >= len(materials) for ball in pivot_balls):
            pivot_balls = []
        # The walk toward a toy aims the baby from key ball 9, which BABYMASTER names the belly
        # (ScriptSprite::SetTargetLocation, VA 0x4d8ee7, babyz/autonomous-play.md#walking-toward-a-toy). The frames
        # carry its point with the pivot balls', and the page's scripts name it.
        walk = candidate.get("scripts", {}).get("walk")
        if walk and pivot_balls:
            belly = _key_ball_references({}, sections, len(materials), (9,), "belly")[0]
            if belly >= 0:
                pivot_balls = sorted({*pivot_balls, belly})
                candidate["scripts"]["pivotBalls"] = pivot_balls
                walk["aimBall"] = belly
        # The frames the script queue reads for the alignment only: the first frame of each action it plays
        # (babyz/autonomous-play.md#the-script-queue). The frames of the landing's goal hold transition 286 and action 2.
        aligned = {"planner-0", f'planner-{candidate.get("plannerSit", 0)}'}
        if candidate.get("states"):
            aligned.add("entry-reference-0")
        # The last frame of each group, which the alignment of the next action compares its first frame with.
        ids = [f"entry-reference-{index}" for index in range(len(candidate["frames"]))] + candidate.get("heldIds", [])
        last_frames = {name for name, after in zip(ids, [*ids[1:], ""])
                       if name.rstrip("0123456789") != after.rstrip("0123456789")}
        if "eyes" in sections:
            specs, lid_colors = appearance_eyes(sections, materials, colors)
            eyes = {specs[side]["ball"]: specs[side]["iris"] for side in ("right", "left")}
            # What the page draws the eyelids with, live or prepared as the frames are (web/babyz/live-models.mjs
            # bindLiveModels, babyz/live-drawing.md#the-eyelids): the upper lid's color, [256 Eyelid Color], the color
            # of key ball 0, the head, for the other lids, and the second ball of [Eyes].
            if live and interactive and not entry_rotation and lid_colors:
                lids = (f'<g id="baby-eyes" data-upper="{lid_colors["upper"]}" '
                        f'data-skin="{lid_colors["skin"]}" data-left="{lid_colors["left"]}"></g>')
        tears = tear_balls(sections, len(materials), colors, tear_level)
        # The added balls of group 0 that are untextured or show their texture, then the tears of `tear_level`. An
        # added ball is drawn with its own outline, fuzz and texture, and turns with the base ball it is attached to.
        attachments = baby_attachments(sections, len(materials), colors, textures) + tears
        drawn |= {ball.index: Material(ball.outline, ball.edge, ball.fuzz, ball.color,
                                       shown_texture(textures, ball.texture, ball.color)) for ball in attachments}
        carriers = {ball.index: ball.parent for ball in attachments}
        fixed = set(fixed_textures(sections["no texture rotate"])) if "no texture rotate" in sections else set()
        textured = [ball for ball, material in drawn.items() if material.textured() and -1 not in fixed and ball not in fixed]
        # The paint balls the pages draw. milk_materials imports this module, so it is imported here.
        from tools.babyz.milk_materials import frame_angles, resting_paint
        paint_specs = baby_paints(sections, len(materials) + len(sections.get("add ball", [])), colors)
        suckle_ball = added_ball(sections, len(materials), SUCKLE_BALL) if chair else None
        # The pick-up's balls: the frames carry their points with the pivot balls', and the page's scripts name them.
        # The live frames place the added ball as one of the appearance's own (tools/babyz/baby_model.py).
        measure_ball = added_ball(sections, len(materials), MEASURE_BALL)
        pivot_offsets = {MEASURE_BALL: measure_ball}
        drum = candidate.get("scripts", {}).get("drum")
        landing = candidate.get("scripts", {}).get("toyLanding")
        if (drum or landing) and pivot_balls:
            pivot_offsets[TOY_LANDING_BALL] = landing_ball(sections, len(materials))
            if pivot_offsets[TOY_LANDING_BALL]:
                pivot_balls = sorted({*pivot_balls, TOY_LANDING_BALL})
                candidate["scripts"]["pivotBalls"] = pivot_balls
                for action in (drum, landing):
                    if action:
                        action["ball"] = TOY_LANDING_BALL
        pick = candidate.get("scripts", {}).get("pickUp")
        if (pick and pivot_balls and measure_ball and len(materials) > HOLD_BALL
                and any(ball.index == MEASURE_BALL for ball in attachments)):
            pivot_balls = sorted({*pivot_balls, HOLD_BALL, MEASURE_BALL})
            candidate["scripts"]["pivotBalls"] = pivot_balls
            pick.update(holdBall=HOLD_BALL, measureBall=MEASURE_BALL)
        elif ("446" in candidate.get("chairScripts", {}).get("variants", {}) and len(materials) > HOLD_BALL):
            # The standalone Kitchen has no floor pick-up or spin pivots. A tray slot selects the reach directly.
            pivot_balls = sorted({*pivot_balls, HOLD_BALL})
            candidate["chairScripts"].update(holdBall=HOLD_BALL, pivotBalls=pivot_balls)
        line_ball_count = max([len(materials), *(ball.index + 1 for ball in attachments)])
        lines = base_lines(sections, line_ball_count)
        polygons = base_polygons(sections, len(materials), colors)
        before = sections.get("draw linez before ballz", [])
        if lines and (len(before) != 1 or numbers(before[0]) not in ([0], [1])):
            raise AssetError("Missing or invalid BABYMASTER line draw order")
        draw_before = bool(lines and numbers(before[0])[0])

    # State 40 tests ball 91 against the offered toy in a high chair as well as on the floor.
    hand_point = bool(candidate.get("reachGroups")) or "460" in candidate.get("chairScripts", {}).get("variants", {})
    # Ball 63 guides a hand during pickup and gives the direction of an offer or a food refusal.
    head_point = len(materials) > 63 and (candidate.get("initialPickupAction") or candidate.get("reachGroups") or
                                         "463" in candidate.get("chairScripts", {}).get("actions", {}))
    # With `live` the page draws the baby's frames itself (tools/babyz/baby_model.py live_frames,
    # web/babyz/live-models.mjs, babyz/live-drawing.md#on-the-pages): of the appearance the baby is drawn from, unturned
    # and without a gaze the frames do not convert. The page makes the group of each frame from the data the form lists
    # for it and the frame's balls. The first entry frame's group, which the page shows before its modules run, keeps
    # its shapes and its data. Without the form, for a baby it does not convert, every frame keeps its own.
    live_form = None
    if drawn_live:
        # baby_model imports this module, so it is imported here.
        from tools.babyz.baby_model import clothing_form, live_frames
        with suppress(AssetError):
            live_form = live_frames(module, colors, candidate_poses(candidate), undressed)
            if garments:
                live_form["clothing"] = clothing_form(module, colors, garments, worn, undressed)
    # The groups the page makes, each as [id, frame number, data that does not depend on where its balls lie].
    live_groups = []
    poses = list(zip(candidate["frames"], candidate["poses"], strict=True))
    entry_count = len(poses)
    poses.extend(candidate.get("heldFrames", []))
    # The high chair's, the crib's, the changing table's, the tub's, the reach's and the idle goal's groups, by their
    # prefix followed by the frame's number.
    seat_groups = {**candidate.get("chairGroups", {}), **candidate.get("cribGroups", {}),
                   **candidate.get("tableGroups", {}), **candidate.get("bathGroups", {}),
                   **candidate.get("reachGroups", {}), **candidate.get("idleGroups", {})}

    transitions = transition_pickups(seat_groups, candidate.get("stateSixPickup"))
    lengths = Counter(name.rpartition("-")[0] + "-" for name in candidate.get("heldIds", ()))

    def group_data(index: int, pose: dict) -> tuple[str, dict[str, str]]:
        """The id of a frame's group and the group's data that does not depend on where its balls lie, by attribute."""
        pose_id = f"entry-reference-{index}" if index < entry_count else candidate["heldIds"][index-entry_count]
        chair_group = next((prefix for prefix in seat_groups
                            if pose_id.startswith(prefix) and pose_id[len(prefix):].isdigit()), None)
        fixed = {}
        if chair_group:
            group = seat_groups[chair_group]
            if chair_group in transitions:
                shown = int(pose_id[len(chair_group):]) + 1
                fixed["data-pickup-sequence"] = interrupted_lift(*transitions[chair_group], shown, lengths[chair_group])
            else:
                fixed["data-pickup-sequence"] = group["pickup"]
            if pose_id == chair_group + "0":
                fixed["data-states"] = f'{group["states"][0]},{group["states"][1]}'
            if chair_group in candidate.get("chairGroups", {}):
                # The ball the chair's tray is drawn after. The frame's drawing keeps what follows that ball in a
                # group of its own, which the page draws again over the tray while the chair holds the baby
                # (web/babyz/entry-playback.mjs drawParts).
                fixed["data-tray-ball"] = str(TRAY_BALL)
        elif pose_id.startswith(("held-still-", "held-moving-", "landing-")) and candidate.get("stateSixPickup"):
            fixed["data-pickup-sequence"] = candidate["stateSixPickup"]
            # The crib's drop pushes the landing behind the queue's transitions, which need its states, and the
            # reach starts from them.
            if pose_id == "landing-0" and (candidate.get("cribGroups") or candidate.get("reachGroups")):
                fixed["data-states"] = f"{LANDING_STATES[0]},{LANDING_STATES[1]}"
        elif pose_id == "planner-0" and candidate.get("reachGroups"):
            # A fumble's next goal pushes these frames behind the transition from the reach state.
            fixed["data-states"] = f"{PLANNER_STATES[0]},{PLANNER_STATES[1]}"
        elif pose_id == "entry-reference-0" and candidate.get("states"):
            # The goal drawn after the entry starts from the entry action's end state.
            fixed["data-states"] = f'{candidate["states"][0]},{candidate["states"][1]}'
        elif pose_id.startswith("held-reference-"):
            if candidate.get("stateSixPickup"):
                shown = int(pose_id[len("held-reference-"):]) + 1
                fixed["data-pickup-sequence"] = interrupted_lift(
                    "held-reference-", candidate["stateSixPickup"], shown, lengths["held-reference-"])
            elif candidate["initialPickupAction"] == 17:
                fixed["data-pickup-sequence"] = "held-reference-"
        elif pose_id.startswith("held-repickup-"):
            fixed["data-pickup-sequence"] = "held-repickup-"
        # The queue reads an action's first frame for the alignment only, and where the page holds the crawl it
        # compares the heading of that frame with the heading of the frame before, the last of its action
        # (XBallzData::CheckAlignment, VA 0x4826b6). A frame without a heading carries none.
        if interactive and (pose_id in aligned or chair_group and pose_id == chair_group + "0"):
            fixed["data-align"] = ""
        if (glue >= 0 and pose.get("alignment") is not None
                and ("data-align" in fixed or pose_id in last_frames)):
            fixed["data-heading"] = str(pose["alignment"])
        if glue >= 0 and (air := pose["flags"] & PAWS_IN_AIR):
            fixed["data-air"] = str(air)
        if index >= entry_count and (cue_mask := candidate["heldCueMasks"][index-entry_count]):
            fixed["data-cue-mask"] = str(cue_mask)
        if index >= entry_count and candidate["heldScuffles"][index-entry_count]:
            fixed["data-scuffle"] = "true"
        if index >= entry_count and (sound := candidate["heldSounds"][index-entry_count]):
            fixed["data-sound"] = ",".join(map(str, sound))
        return pose_id, fixed

    bounds = []
    layers = []
    for index, (number, pose) in enumerate(poses):
        pose_id, fixed = group_data(index, pose) if room_pose else (None, {})
        # The pose inspector follows either entry strip. The room only needs one prepared first frame.
        alternate = bool(pose_id and pose_id.startswith("entry-alternate-"))
        prepared = room_pose and not (live_form and index)
        if room_pose and not prepared:
            live_groups.append([pose_id, number, fixed])
            if index >= entry_count and not alternate:
                continue
        adjustments = {item["ball"]: item["delta"] for item in pose["sizeChanges"]}
        circles = []
        reference = {}
        base_half_widths = []
        moved = moved_pose_balls(pose["balls"], moves, projections)
        sizes = enlarged_sizes(undressed, (ball["size"] for ball in moved)) if enlarge else None
        if prepared:
            # The baby's turn and the after-tilt that the turn and this frame's facer give it.
            tilt = after_tilt(entry_rotation, moved[facer]["words"] if facer >= 0 else None)
            turn = trig, rotation_coefficients(tilt)

            def placed(ball: int, position=None) -> tuple[int, int, int]:
                """A ball's point: its place in the frame, or an added ball's place `position`, turned about the neck
                with the head and then as the baby is."""
                position = position or moved[ball]["position"]
                if ball in heads:
                    position = turned_head(position, heads[ball], moved[neck]["position"])
                return entry_point(position, scales["points"], turn)
        for ball_id, ball in enumerate(moved):
            x, y, z = ball["position"]
            row = materials[ball_id]
            size = sizes[ball_id] if enlarge else ball["size"]
            diameter = size + int(row[5]) + adjustments.get(ball_id, 0)
            if prepared:
                raw_half = c_int32(diameter * scales["balls"]).value >> 9
                half = c_int16(1 if small and raw_half <= 0 and diameter > 0 else raw_half).value
                base_half_widths.append(half)
            radius = diameter / 2
            if ball_id in omitted or radius <= 0:
                continue
            if index < entry_count or alternate:
                bounds.append((x - radius, y - radius, x + radius, y + radius))
            circles.append((z, f'<circle data-ball="{ball_id}" cx="{x}" cy="{y}" r="{radius:g}" fill="{colors[int(row[0])]}"/>'))
            if prepared:
                sx, sy, sz = placed(ball_id)
                if half > 0:
                    # XBallz::ZOrder draws deeper balls first, keeping ball order for equal depths
                    # (VA 0x48a8d7-0x48a915); room_shapes draws ascending keys.
                    reference[ball_id] = (-sz, sx, sy, min(64, half), colors[int(row[0])])
        if prepared:
            for attachment in attachments:
                if attachment.index in omitted:
                    continue
                sx, sy, sz = placed(attachment.index, attached_position(moved[attachment.parent], attachment.offset))
                if attachment.size_reference >= 0:
                    offset = c_int32(attachment.diameter * scales["balls"]).value >> 8
                    half = c_int16(base_half_widths[attachment.size_reference] + offset).value
                else:
                    half = scaled_short(attachment.diameter, scales["balls"], 9)
                    if small and half <= 0 and attachment.diameter > 0:
                        half = 1
                if half > 0:
                    reference[attachment.index] = (-sz, sx, sy, min(64, half), attachment.fill)
            if not reference:
                raise AssetError("Baby reference pose has no visible base balls")
            # A textured ball's texture turns with the ball: by its frame angles, an added ball's by those of the base
            # ball it is attached to, then by the head's turn where the ball turns with it, and by the baby's turn and
            # its after-tilt (XBallz::SetBallTextureInfo, VA 0x48b33a).
            angles = {ball: moved[carriers.get(ball, ball)]["words"] for ball in reference}
            frame_materials = drawn | {
                ball: replace(drawn[ball], turn=texture_turn(angles[ball], xz=entry_rotation, tilt=tilt,
                                                             head=heads.get(ball, (0, 0, 0))))
                for ball in textured if ball in reference}
            # A drawn ball's paint balls, placed on its circle by the same angles (tools/babyz/milk_materials.py
            # resting_paint). A paint ball's texture takes the angles of a textured ball and none on a plain one
            # (XBallz::DrawPaintBallz, VA 0x48bb79-0x48bbd4).
            hosted = [spec for spec in paint_specs if spec["ball"] in reference]
            centers = {ball: {"restingXYZ": (*item[1:3], 0)} for ball, item in reference.items()}
            frame_paints = {}
            for paint in resting_paint(hosted, centers, {ball: item[3] for ball, item in reference.items()}, angles,
                                       dict.fromkeys(reference, True), 0, tilt, entry_rotation, heads):
                spec, host = hosted[paint["paint"]], frame_materials[paint["parent"]]
                texture = shown_texture(textures, spec["texture"], spec["fill"])
                frame_paints.setdefault(paint["parent"], []).append((
                    paint["rect"], colors[spec["fill"]],
                    Material(-1, None, spec["fuzz"], spec["fill"], texture, host.turn if host.textured() else (0, 0))))
            if not index or interactive:
                left = min(x - r for _, x, _, r, _ in reference.values()) - 5
                right = max(x + r for _, x, _, r, _ in reference.values()) + 5
                top = min(y - r for _, _, y, r, _ in reference.values()) - 5
                bottom = max(y + r for _, _, y, r, _ in reference.values()) + 5
                frame_cx, frame_cy = int((left + right) / 2), int((top + bottom) / 2)
                if not index:
                    cx, cy = frame_cx, frame_cy
            gaze_offset = (0, 0)
            if gaze_target is not None:
                gaze_offset = gaze_target_offset(gaze_target, placed(neck), (cx, cy))
            hit_attribute = ""
            if interactive:
                hits = [[ball, x-cx, y-cy, radius] for ball, (_, x, y, radius, _) in
                        sorted(reference.items(), key=lambda item: item[1][0])]
                hit_attribute = f" data-hit-balls='{json.dumps(hits, separators=(',', ':'))}'"
                hit_attribute += f' data-hold-center="{frame_cx-cx},{frame_cy-cy}"'
                if len(moved) > 70:
                    lx, ly, _ = placed(70)
                    hit_attribute += f' data-landing-ball="{lx-cx},{ly-cy}" data-frame-height="{bottom-top}"'
                if pillow_point and len(moved) > 4:
                    px, py, _ = placed(4)
                    hit_attribute += f' data-pillow-ball="{px-cx},{py-cy}"'
                # BabySprite::MapFromUBall(2) maps the pickup center to base ball 81.
                if len(moved) > 81:
                    gx, gy, _ = placed(81)
                    hit_attribute += f' data-grab-center="{gx-cx},{gy-cy}"'
                # The offer measures from universal ball 1, ball 63, and the reach grasps with universal ball 7, ball
                # 91 (MapFromUBall's table at VA 0x794694, babyz/toys.md#reaching-for-the-toy).
                if head_point:
                    hx, hy, _ = placed(63)
                    hit_attribute += f' data-head-ball="{hx-cx},{hy-cy}"'
                if hand_point and len(moved) > 91:
                    ax, ay, _ = placed(91)
                    hit_attribute += f' data-hand-ball="{ax-cx},{ay-cy}"'
                    wrist = ",".join(map(str, frame_angles(moved[91]["words"])))
                    hit_attribute += f' data-hand-angles="{wrist}"'
                if glue >= 0:
                    gx, gy, _ = placed(glue)
                    paws = " ".join(f"{px-cx},{py-cy}" for px, py, _ in map(placed, PAW_BALLS))
                    hit_attribute += f' data-glue-ball="{gx-cx},{gy-cy}" data-paws="{paws}"'
                # The standalone Kitchen uses the hold ball even without the crawl's glue ball.
                if pivot_balls:
                    pivots = " ".join(f"{px-cx},{py-cy}" for px, py, _ in (
                        placed(ball, None if ball < len(moved)
                               else attached_position(moved[pivot_offsets[ball][0]], pivot_offsets[ball][1]))
                        for ball in pivot_balls))
                    hit_attribute += f' data-pivots="{pivots}"'
                # Ball 123, which food and drink are measured from in the high chair. The stock one shows no pixel of
                # its texture, so no frame draws it (tools/babyz/baby_appearance.py baby_attachments).
                if suckle_ball:
                    sx, sy, _ = placed(SUCKLE_BALL, attached_position(moved[suckle_ball[0]], suckle_ball[1]))
                    hit_attribute += f' data-suckle-ball="{sx-cx},{sy-cy}"'
                # The way the eyes look, which the eyelids follow: the rows of the two eyes' average basis that give the
                # up and the across direction, each component truncated as XBallz::DrawEyeball truncates it
                # (VA 0x48e3ba, babyz/live-drawing.md#the-eyelids).
                if eyes:
                    rows = [[entry_point(turned_head(offset_position((0, 0, 0), moved[eye]["words"], unit),
                                                     heads.get(eye, (0, 0, 0))), 256, turn)
                             for eye in eyes] for unit in ((0, 256, 0), (256, 0, 0))]
                    basis = " ".join(",".join(str(int((a + b) / 2)) for a, b in zip(*row)) for row in rows)
                    hit_attribute += f' data-eye-basis="{basis}"'
            hit_attribute += "".join(f' {name}="{value}"' for name, value in fixed.items())
            if live_form:
                hit_attribute += f' data-live-frame="{number}"'
            # BabySprite::InitBabySprite sets both outline bytes of the baby's ball state (VA 0x5831d8 and 0x5831e5),
            # so every frame is drawn with the outline (babyz/live-drawing.md#the-outline-around-the-baby).
            balls = room_shapes(reference, lines, draw_before, colors, cx, cy, polygons, eyes=eyes, frame=index,
                                look_at_user=look_at_user, gaze_offset=gaze_offset, outline=True, paints=frame_paints,
                                materials=frame_materials,
                                over=(TRAY_BALL, f"{pose_id}-over-tray") if "data-tray-ball" in fixed else None)
            reference_frames.append(f'<g id="{pose_id}"{hit_attribute}>{balls}</g>')
        if index >= entry_count and not alternate:
            continue
        circles.sort(key=lambda item: item[0])
        display = ' display="none"' if index else ""
        field = "data-alternate-frame" if alternate else "data-frame"
        body = "".join(circle for _, circle in circles) if inspect else ""
        layers.append(f'<g {field}="{number}"{display}>{body}</g>')
    if not bounds:
        raise AssetError("Baby entry sequence has no visible base balls")
    lefts, tops, rights, bottoms = zip(*bounds)
    left, top, right, bottom = min(lefts), min(tops), max(rights), max(bottoms)
    view_box = f"{left:g} {top:g} {right-left:g} {bottom-top:g}"
    first = candidate["frames"][0]
    # The eating and vocal actions carry a frame count for each script and each sound marked with its script.
    # Action 631 and hand feeding call for voices even on a Kitchen page without automatic speech.
    voices = {**candidate.get("chairVocal", {}), **candidate.get("vocalActions", {}),
              **candidate.get("otherVoices", {})}
    for name, scripts in {**candidate.get("layeredActions", {}), **voices}.items():
        voice = ' data-voice=""' if name in voices else ""
        prefix = name.split("-", 1)[0] + ":" if name in candidate.get("otherVoices", {}) else ""
        reference_frames.append(
            f'<g id="layered-{name}" data-frames="{",".join(str(count) for count, _ in scripts)}"{voice}>'
            + "".join(f'<g data-layer-frame="{at}" data-sound="{prefix}{",".join(map(str, slots))}" data-script="{index}"></g>'
                      for index, (_, sounds) in enumerate(scripts) for at, slots in sounds) + "</g>")
    if candidate.get("vocalActions"):
        phonemes = ""
        if "phonemeActions" in candidate:
            actions = json.dumps(candidate["phonemeActions"], separators=(",", ":"))
            phonemes = f' data-phonemes="{actions}"'
        reference_frames.append(f'<g id="baby-voice" data-babble="{",".join(map(str, BABBLE_ACTIONS))}"{phonemes}></g>')
        # falling_tears imports this module through the Nursery's preview, so it is imported here.
        from tools.babyz.falling_tears import falling_tears
        reference_frames.append(falling_tears(module, colors))
    # The commands between the frames of the poop's and the cry's actions, by action and script, each with the index of
    # the frame it comes before: a sound's slots, a vocal action with its count or its rand2 range, the look forward or
    # a fudger with its target (babyz/autonomous-play.md#poop-on-the-pages). A throw from the tray plays an
    # ordinary layered action even when the baby cannot talk.
    def event(kind, *rest):
        if kind == "sound":
            return f'data-sound="{",".join(map(str, rest[0]))}"'
        if kind == "look":
            return 'data-look="scriptForward"'
        if kind == "cue24":
            return f'data-cue24="{rest[0]}"'
        if kind == "aim":
            return f'data-aim="{",".join(map(str, rest))}"'
        count = ",".join(map(str, rest[1][1:])) if isinstance(rest[1], tuple) else rest[1]
        return f'data-layered-{kind}="{rest[0]}" data-count="{count}"'

    for name, events in candidate.get("frameEvents", {}).items():
        reference_frames.append(f'<g id="events-{name}">' + "".join(
            f'<g data-at="{at}" {event(*command)}></g>' for at, *command in events) + "</g>")
    if candidate.get("chairScripts"):
        reference_frames.append(f"<g id=\"chair-scripts\" data-scripts='"
                                f"{json.dumps(candidate['chairScripts'], separators=(',', ':'))}'></g>")
    # The groups of each script of the changing table's actions (babyz/clothing.md#the-changing-table-on-the-pages).
    if candidate.get("tableActions"):
        reference_frames.append(f"<g id=\"table-actions\" data-actions='"
                                f"{json.dumps(candidate['tableActions'], separators=(',', ':'))}'></g>")
    # The couch shares actions 294 and 535 with the bath (babyz/rooms.md#the-family-room-couch).
    if candidate.get("couchActions"):
        reference_frames.append(f"<g id=\"couch-actions\" data-actions='"
                                f"{json.dumps(candidate['couchActions'], separators=(',', ':'))}'></g>")
    # And of the tub's (babyz/clothing.md#the-bath-on-the-pages).
    if candidate.get("bathActions"):
        reference_frames.append(f"<g id=\"bath-actions\" data-actions='"
                                f"{json.dumps(candidate['bathActions'], separators=(',', ':'))}'></g>")
    reference_frames.append(lids)
    # The idle goal's metascripts and the groups of the actions they play (babyz/autonomous-play.md#metascripts).
    if candidate.get("scripts"):
        reference_frames.append(f"<g id=\"baby-scripts\" data-scripts='"
                                f"{json.dumps(candidate['scripts'], separators=(',', ':'))}'></g>")
    reference_defs =('<svg width="0" height="0" aria-hidden="true"><defs>' +
                      "".join(reference_frames) + '</defs></svg>') if room_pose else ""
    # The live frames' form, drawn about the first entry frame's center as the prepared frames are, and its module,
    # which comes before the playback's so that it sees every frame the playback gives the baby.
    live_data = ""
    if live_form:
        # The balls whose points a group's data gives, as the prepared groups' data above gives them: the landing ball
        # with the frame's height, the pickup center, with the reach the head and the hand, with the crawl the glue
        # ball and the paws, with the spins their pivot balls, and with the high chair the mouth's ball.
        ball_points = {name: ball for name, ball, wanted in (
            ("data-landing-ball", 70, len(materials) > 70), ("data-grab-center", 81, len(materials) > 81),
            ("data-pillow-ball", 4, pillow_point and len(materials) > 4),
            ("data-head-ball", 63, head_point),
            ("data-hand-ball", 91, hand_point and len(materials) > 91),
            ("data-glue-ball", glue, glue >= 0), ("data-paws", list(PAW_BALLS), glue >= 0),
            ("data-pivots", list(pivot_balls), bool(pivot_balls)),
            ("data-suckle-ball", SUCKLE_BALL, bool(suckle_ball))) if wanted}
        # The page carries each frame's records packed (tools/babyz/baby_model.py packed_form).
        from tools.babyz.baby_model import house_appearances, layer_form, packed_form
        if stock_house:
            # One set of source rows for all rooms. Keep it out of the live pose so only
            # a native download parses it. A partial preview may lack the portrait pose.
            choices = house_appearances(module, colors, candidate, live_form,
                                        include_cache=table and "1123" in live_form["frames"])
            cache = choices.pop("cache", None)
            live_form["appearances"] = choices
        # The baby's layers (babyz/live-drawing.md#the-layers): the frames of the layered actions' scripts and of the
        # mouth's and the brows' scripts, with the moves each frame adds to the frame it lies on. A page whose layer
        # frames do not convert carries none of them, and its frames are drawn without layers.
        layered = {}
        with suppress(AssetError):
            layered = layer_form(module, candidate.get("layerPoses", {}), candidate.get("facePoses"), sections)
        # The form asks for the outline that the prepared frames take (tools/babyz/baby_model.py baby_form,
        # web/babyz/ball-model-drawing.mjs drawBallModel).
        form = json.dumps({**packed_form(live_form), **layered, "origin": [cx, cy], "groups": live_groups,
                           "ballPoints": ball_points},
                          separators=(",", ":")).replace("<", "\\u003c")
        live_data = f'<script type="application/json" id="baby-live">{form}</script>'
        if table and (stock_house or saved_appearance) and live_form.get("clothing"):
            catalog = json.dumps(wardrobe_catalog(game_dir, garments), separators=(",", ":"))
            live_data += f'<script type="application/json" id="babyz-wardrobe">{catalog}</script>'
            if stock_house and cache:
                rows = json.dumps(cache, separators=(",", ":")).replace("<", "\\u003c")
                live_data += f'<script type="application/json" id="babyz-adoption-cache">{rows}</script>'
    if live_form or lids:
        # The module also draws the eyelids of a baby whose frames stay prepared.
        live_data += module_script(LIVE_MODULE)
    playback = inline_module(WEB / "babyz/entry-playback.mjs")
    # A room also orders the baby among its toys (babyz/rooms.md#the-draw-order-on-the-pages).
    room_scripts = (BABY_VOICE_LISTENER + SCRIPT_SOUND_LISTENER + inline_module(WEB / "babyz/draw-order.mjs")
                    if room_pose and interactive else "")
    if not inspect:
        return (f'<svg id="baby-pose" width="0" height="0" aria-hidden="true">{"".join(layers)}</svg>'
                f'{reference_defs}{live_data}\n{playback}{room_scripts}')
    gaze_control = ('<label><input id="pose-gaze" type="checkbox"> Look at me</label>'
                    if interactive and room_pose and eyes and not look_at_user else "")
    return f"""<section aria-labelledby="baby-pose-heading"><h2 id="baby-pose-heading">Baby entry pose</h2>
<p>Base balls in model coordinates · action {entry['action']}, variant <span id="pose-variant">{variant}</span></p>
<svg id="baby-pose" viewBox="{view_box}" width="320" height="320" style="max-width:100%" role="img" aria-label="Baby entry pose">{''.join(layers)}</svg>
<div><label>Frame <input id="pose-frame" type="range" min="0" max="{entry_count-1}" value="0"></label>
<output for="pose-frame" id="pose-number">{first}</output>
<button type="button" id="pose-play">Play entry</button>{gaze_control}</div>{reference_defs}{live_data}</section>
{playback}{room_scripts}"""
