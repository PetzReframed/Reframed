"""The prepared Family Room's records (babyz/songs.md#the-prepared-family-room): the record cabinet's records, the
records the hand takes out, puts on the player, sets down and puts back, the movable player, its needle and the songs
that tools/babyz/render_songs.mjs rendered."""

from base64 import b64encode
import json
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from tools.babyz.closet import Closet, closet_buttons, closet_search_bar, closet_sounds, scroll_limit
from tools.babyz.kitchen_fridge import bounds, frame_image, frames_of
from tools.babyz.nursery_browser import PLASTIC_DROP, PLASTIC_PICKUP, filmstrip_group, sound_bank, toy_banner, toy_class_setting
from tools.babyz.nursery_preview import named_frame
from tools.babyz.page_modules import inline_module
from tools.babyz.room_preview import NEEDLE_CORNER, NEEDLE_FILMSTRIP, RESTING_FILMSTRIPS

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
RECORD, PLAYER = "Resource/Toyz/Record.toy", "Resource/Toyz/Record Player.toy"
CABINET = "FAMILY_ROOM_CLOSET"
# The colours' suffixes in the order of the pointer table at VA 0x7a3930. Sprite_Record_X1::InitToyResources loads the
# filmstrip of the record's colour (VA 0x63b018), and SpriteRecordCloset::Draw draws the frame of RECORD_X1_AWAY that
# the colour names (VA 0x676116).
COLORS = ("DB", "LB", "MB", "Gy", "DG", "LG", "MG", "DO", "LO", "MO", "P", "DP", "LP", "MP", "DR", "MR", "W", "DY",
          "LY", "MY")
AWAY = "RECORD_X1_AWAY"
# A record shows GrabbedS in the hand, then DroppedS and RestingS on the floor (Sprite_Record_X1::RunClicksGrabbed,
# VA 0x63bb2e, RunClicksDropped, VA 0x63b93d). On the player it shows Resting (RemInHostExtraCode, VA 0x63b595), then
# Play, which its RunUpdate pushes again each time the group ends (VA 0x63b3b3).
HELD_GROUPS = (("grabbed", "GrabbedS"), ("dropped", "DroppedS"), ("resting", "RestingS"))
PLAYER_GROUPS = (("resting", "Resting"), ("play", "Play"))
# RunClicksGrabbed and RunClicksDropped move the player and, only while silent, the needle (VA 0x639fd9, 0x63a129).
# Otherwise the needle shows Playing (start_playing, VA 0x6392f8).
BODY_GROUPS = (("resting", "RestingA"), ("grabbed", "GrabbedA"), ("dropped", "DroppedA"))
NEEDLE_GROUPS = (*BODY_GROUPS, ("playing", "Playing"))
# Area_FamilyRoom::InitTempAlpo gives SpriteFamilyRoomRecordCabinet ten columns, two rows and each slot's left, top,
# right and bottom edges, counted from the top-left of EntireArea (Family Room RVA 0x2a69-0x2d6c), which
# SpriteContainer::FixRects adds (VA 0x6655fc-0x6657c5). Slot 10 * row + column.
COLUMNS, ROWS = 10, 2
SLOT_EDGES = tuple(zip((50, 61, 72, 83, 94, 105, 116, 127, 138, 149) * ROWS,
                       (10, 10, 11, 11, 14, 14, 14, 14, 14, 14, 96, 96, 97, 97, 98, 98, 99, 99, 100, 100),
                       (61, 72, 83, 94, 105, 116, 127, 138, 149, 160) * ROWS,
                       (85, 85, 86, 86, 89, 89, 89, 89, 89, 89, 178, 178, 179, 179, 180, 180, 181, 181, 182, 182)))
# The cabinet as a category closet (SpriteRecordCloset, VA 0x675220): its scroll limit and its buttons, whose insets
# Area_FamilyRoom::InitTempAlpo leaves at 0 (Family Room RVA 0x2dfd).
CABINET_CLOSET = Closet(CABINET, 0x20000, COLUMNS, ROWS, False, True, (0, 1), SLOT_EDGES)
# SpriteRecordCloset::Draw centres a record's away frame on its slot, both middles halved toward zero, then puts its
# bottom this far above the slot's bottom, from the table at VA 0x6dfbe8 at the slot's number divided by the rows
# (VA 0x6763c4).
LIFT = (7, 8, 10, 10, 10, 10, 10, 10, 10, 10)
# Sprite_Record_Player_X1::Draw puts the record's draw point 25 pixels left of and 17 above the player's
# (VA 0x63a561-0x63a570).
RECORD_OFFSET = (-25, -17)
# A record's GetHoldMagic gives (300, 300) (VA 0x598b90), the frame point AlpoSprite::GetHoldPoint puts at the hand.
HOLD_MAGIC = (300, 300)
PLAYER_HOLD_MAGIC = (300, 310)  # Sprite_Record_Player_X1::GetHoldMagic, VA 0x554cf0
# A record plays flavor 8's foley, a pickup one of global slots 42 to 44 and a drop one of 29 to 31. The player plays
# slot (rand >> 2) % 2 of its own list for its foley 5, the scratch of start_playing (PlayFoleySound, VA 0x639f7a), and
# SpriteCloset::RunAlways plays slot 1 of SOUNDS_CASE when a taken slot's count reaches one (VA 0x660cd4).
RECORD_SOUNDS = {"pickup": PLASTIC_PICKUP, "drop": PLASTIC_DROP}
SCRATCH_SOUNDS = {"scratch": range(2)}
CASE_SOUNDS = {"refill": range(1, 2)}


def banner(file: str) -> str:
    """The banner that names a record's song. The fifth character from the end of the text becomes its closing quote
    when it is the dot of a three-letter extension (SpriteRecordCloset::check_run_over_rect, VA 0x675aaa,
    Sprite_Record_X1::update_banner_info, VA 0x63aef5)."""
    text = f'Song: "{file}"'
    return text[:-5] + '"' if len(text) > 5 and text[-5] == "." else text


def song_files(game_dir: Path) -> list[str]:
    """The installed songs, every *.mid file of Resource/Songz (FUN_00674b7f, VA 0x674b7f), in name order without
    regard to case, as render_songs.mjs lists them."""
    folder = game_dir / "Resource/Songz"
    files = sorted((path.name for path in folder.iterdir() if path.suffix.lower() == ".mid"), key=str.upper)
    if not files:
        raise AssetError(f"{folder} holds no MIDI file")
    return files


def song_audio(songs: Path, file: str) -> str:
    """The rendered song of a MIDI file as a data URL."""
    path = songs / f"{file[:-4]}.flac"
    if not path.is_file():
        raise AssetError(f"{path} is missing: render the songs with tools/babyz/render_songs.mjs")
    data = path.read_bytes()
    if not data.startswith(b"fLaC"):
        raise AssetError(f"{path} is not a FLAC stream")
    return "data:audio/flac;base64," + b64encode(data).decode("ascii")


def scroll_step(count: int) -> int:
    """SpriteRecordCloset::LoadToyzData's first scroll step: the steps of `count` songs at ten a step, less the rows
    but one, halved toward zero (VA 0x675cce)."""
    return int((-(-count // COLUMNS) - (ROWS - 1)) / 2)


def slot_places(area: dict, away: dict) -> tuple[list[tuple[int, int, int, int]], list[tuple[int, int]]]:
    """The cabinet's slots and the offset that puts a record's away frame in each."""
    slots, places = [], []
    for slot, (left, top, right, bottom) in enumerate(SLOT_EDGES):
        rect = (area["left"] + left, area["top"] + top, area["left"] + right, area["top"] + bottom)
        slots.append(rect)
        places.append((int((rect[0] + rect[2]) / 2) - int((away["left"] + away["right"]) / 2),
                       rect[3] - LIFT[slot // ROWS] - away["bottom"]))
    return slots, places


def centred(frame: dict, point: tuple[int, int]) -> tuple[int, int]:
    """The offset that puts the middle of a frame, halved toward zero, at a point (AlpoSprite::SetDrawPoint,
    VA 0x641f9e)."""
    return point[0] - int((frame["left"] + frame["right"]) / 2), point[1] - int((frame["top"] + frame["bottom"]) / 2)


def group_indices(frames: list[dict], name: str, groups) -> dict[str, list[int]]:
    found = {}
    for group, comment in groups:
        start = named_frame(frames, name, comment)
        found[group] = list(range(start, start + len(filmstrip_group(frames, start))))
    return found


def take_player(layers: list[dict], room: str) -> tuple[int, int, int, int]:
    """Move the player from the background to the records' layer at its original rectangle."""
    index = next((index for index, layer in enumerate(layers) if layer["name"] == "Record Player"), None)
    if index is None:
        raise AssetError(f"The {room} has no Record Player to play the songs")
    return layers.pop(index)["rect"]


def records_view(game_dir: Path, room: PeFile, songs: Path, colors: list[str], width: int, height: int, language: str,
                 player_rect: tuple[int, int, int, int]) -> tuple[str, str]:
    """The records' layer of the scene, and the data blocks and scripts that follow the page's script, whose
    playFoley they use."""
    record, player = PeFile(game_dir / RECORD), PeFile(game_dir / PLAYER)
    files = song_files(game_dir)
    cabinet = frames_of(room, CABINET)
    area = cabinet[named_frame(cabinet, CABINET, "EntireArea")]
    aways = frames_of(record, AWAY)
    away_frames = [aways[named_frame(aways, AWAY, color)] for color in COLORS]
    if len({bounds(frame) for frame in away_frames}) != 1:
        raise AssetError(f"The frames of {AWAY} do not share one rectangle")
    slots, places = slot_places(area, away_frames[0])
    # Every colour's filmstrip has the same groups at the same rectangles, so the page keeps them once.
    strips = [frames_of(record, color.upper()) for color in COLORS]
    first = strips[0]
    held, on_player = group_indices(first, COLORS[0], HELD_GROUPS), group_indices(first, COLORS[0], PLAYER_GROUPS)
    shown = sorted({index for group in (*held.values(), *on_player.values()) for index in group})
    for color, frames in zip(COLORS, strips):
        if (group_indices(frames, color, HELD_GROUPS) != held or
                group_indices(frames, color, PLAYER_GROUPS) != on_player or
                any(bounds(frames[index]) != bounds(first[index]) for index in shown)):
            raise AssetError(f"The record's {color} filmstrip does not match its {COLORS[0]} filmstrip")
    name = RESTING_FILMSTRIPS["Record Player"]
    body = frames_of(player, name)
    body_groups = group_indices(body, name, BODY_GROUPS)
    body_indices = sorted(index for indices in body_groups.values() for index in indices)
    resting_body, = body_groups["resting"]
    left, top, right, bottom = player_rect
    body_x, body_y = left - body[resting_body]["left"], top - body[resting_body]["top"]
    point = (int((left + right) / 2), int((top + bottom) / 2))
    record_point = (point[0] + RECORD_OFFSET[0], point[1] + RECORD_OFFSET[1])
    # The needle's top-right corner keeps its place beside the player's draw point (Sprite_Record_Player_X1::Draw,
    # VA 0x63a645-0x63a697).
    corner = (point[0] + NEEDLE_CORNER[0], point[1] + NEEDLE_CORNER[1])
    needles = frames_of(player, NEEDLE_FILMSTRIP)
    needle_groups = group_indices(needles, NEEDLE_FILMSTRIP, NEEDLE_GROUPS)
    mask_image = ""
    mask_rect = None
    if any(resource.kind == "FLH" and resource.name == "RECORD_CLOSET_MASK" for resource in room.resources):
        mask_frames = frames_of(room, "RECORD_CLOSET_MASK")
        mask_frame = mask_frames[named_frame(mask_frames, "RECORD_CLOSET_MASK", "Mask")]
        mask_rect = list(bounds(mask_frame))
        mask_image = frame_image(mask_frame, colors, 'data-record-closet-mask="" pointer-events="none"')
    data = {
        "rects": {index: [first[index]["left"], first[index]["top"], first[index]["width"], first[index]["height"]]
                  for index in shown},
        "groups": held,
        "body": {"rects": {i: [body[i]["left"], body[i]["top"], body[i]["width"], body[i]["height"]]
                           for i in body_indices},
                 "groups": body_groups, "holdMagic": list(PLAYER_HOLD_MAGIC)},
        "onPlayer": {group: [[index, *centred(first[index], record_point)] for index in indices]
                     for group, indices in on_player.items()},
        "needle": {group: [[index, corner[0] - needles[index]["right"], corner[1] - needles[index]["top"]]
                           for index in indices] for group, indices in needle_groups.items()},
        "cabinet": list(bounds(area)),
        **({"mask": mask_rect} if mask_rect is not None else {}),
        "slots": [list(rect) for rect in slots], "columns": COLUMNS,
        "scroll": scroll_step(len(files)), "limit": scroll_limit(len(files), CABINET_CLOSET),
        "player": list(player_rect), "holdMagic": list(HOLD_MAGIC),
        "colors": len(COLORS), "songs": [{"file": file, "banner": banner(file)} for file in files]}
    library = "".join(
        [*(frame_image(frames[index], colors, f'id="record-{color}-{index}"')
           for color, frames in enumerate(strips) for index in shown),
         *(frame_image(frame, colors, f'id="record-away-{color}"') for color, frame in enumerate(away_frames)),
         *(frame_image(body[index], colors, f'id="record-player-{index}"') for index in body_indices),
         *(frame_image(needles[index], colors, f'id="record-needle-{index}"')
           for index in sorted(i for indices in needle_groups.values() for i in indices))])
    # The chest takes AwayA from the player's strip or the individual colour's _Away.flm (VA 0x683046,
    # 0x63b25a). A room-only installation without these pictures can still play the records.
    for kind, module, strip in (("player", player, name), *((i, record, color.upper()) for i, color in enumerate(COLORS))):
        away = strip + "_AWAY"
        if not any(resource.kind == "FLH" and resource.name == away for resource in module.resources):
            continue
        frames = frames_of(module, away)
        picture = frame_image(frames[named_frame(frames, away, "AwayA")], colors, "")
        library += f'<g id="chest-picture-record-{kind}">{picture}</g>'
    cabinet_records = "".join(
        f'<g data-slot="{slot}" display="none" pointer-events="all" cursor="grab" transform="translate({dx} {dy})">'
        f'<title></title><use/></g>' for slot, (dx, dy) in enumerate(places))
    # Both music toys are too large for a baby's pickup. Each song uses the same disc class
    # and adjectives (Sprite_Record_X1::InitToyExtraCode, 0x63bee1).
    record_class = toy_class_setting(record) + toy_banner(record)
    disc = {0: 6, 2: 48, 6: 5, 7: 8, 8: 100, 9: 50, 10: 50, 19: 10, 23: 10, 24: 10, 26: 10}
    disc_adjectives = ",".join(str(disc.get(i, -1)) for i in range(39))
    loose = "".join(
        f'<g data-record="{index}" data-audio="{song_audio(songs, file)}"{record_class} '
        f'data-toy-adjectives="{disc_adjectives}" display="none" pointer-events="all" '
        f'cursor="grab" transform="translate(0 0)"><title></title><use/></g>' for index, file in enumerate(files))
    [resting_needle, dx, dy], = data["needle"]["resting"]
    # Sprite_Record_Player_X1::InitToyExtraCode (0x639d9b).
    values = {**disc, 2: 47, 21: 50, 22: 0, 38: 0}
    adjectives = ",".join(str(values.get(i, -1)) for i in range(39))
    layer = (f'<svg class="closet-contents" id="family-room-records" viewBox="0 0 {width} {height}">'
             f'<defs>{library}</defs><g data-cabinet-records="">{cabinet_records}</g>{mask_image}'
             f'<g id="record-player" data-record-player="" data-toy-kind="record-player" '
             f'data-toy-size="{values[8]}"{toy_class_setting(player)}{toy_banner(player)} data-toy-adjectives="{adjectives}" '
             f'data-draw-rect="{left},{top},{right},{bottom}" pointer-events="all" '
             f'cursor="grab" transform="translate({body_x} {body_y})"><use href="#record-player-{resting_body}"/></g>'
             f'<g data-records="">{loose}</g>'
             f'<g data-needle="" transform="translate({dx} {dy})"><use href="#record-needle-{resting_needle}"/></g>'
             f'{closet_buttons(room, colors, CABINET_CLOSET)}</svg>{closet_search_bar("Family Room")}')
    resources = game_dir / "Resource"
    listing, waves = resources / "BabyzRez.dll", resources / "BabyzSnd.dll"
    shared = listing.is_file() and waves.is_file()
    sounds = {"record": sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL", RECORD_SOUNDS)
              if shared else {},
              "player": sound_bank(player, player, language, "SOUNDS_RECORD_PLAYER_X1", SCRATCH_SOUNDS),
              "cabinet": sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_CASE", CASE_SOUNDS)
              if shared else {}}
    scripts = f"""<script type="application/json" id="family-room-record-data">{json.dumps(data)}</script>
<script type="application/json" id="record-audio">{json.dumps(sounds)}</script>
<script>
const recordSounds = JSON.parse(document.getElementById("record-audio").textContent);
document.addEventListener("babyz-record-pickup", () => playFoley(recordSounds.record, "pickup"));
document.addEventListener("babyz-record-drop", () => playFoley(recordSounds.record, "drop"));
document.addEventListener("babyz-record-scratch", () => playFoley(recordSounds.player, "scratch"));
document.addEventListener("babyz-record-cabinet", () => playFoley(recordSounds.cabinet, "refill", 0));
</script>{inline_module(WEB / "records.mjs")}"""
    # The cabinet's scroll plays the closets' sound (closet.py).
    return layer, closet_sounds(game_dir, language) + scripts
