"""Write a self-contained, interactive Nursery scene from a local Babyz installation."""

import argparse
from base64 import b64encode
from hashlib import sha256
from html import escape
import json
import os
import re
import struct
from pathlib import Path, PureWindowsPath
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile
from server.petz.audio import decode_wave
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap, png_image
from server.petz.ui_assets import sprite_png
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.nursery_crib import CRIB_SOUNDS, crib_attribute, energy_output
from tools.babyz.nursery_inventory import NURSERY_MODULE, WINDOW_FOLEY_SLOTS, sound_paths
from tools.babyz.nursery_picture import frame_photo
from tools.babyz.nursery_preview import (CRIB_FRONT, RESTING_3D_TOYS, STARTUP_PROPS, centering_offset, draw_frame,
                                        draw_red_picture_frame, draw_resting_toys, first_fill_points, named_frame,
                                        resting_2d_toy, resting_3d_toy, saved_frame_offset)
from tools.babyz.page_modules import ROOM_MODULES, SAVE_COPY_MODULE, STORAGE_MODULE, import_map, module_script
from tools.babyz.pose_preview import entry_center_overlay, entry_pose_view


def image_source(png: bytes) -> str:
    return "data:image/png;base64," + b64encode(png).decode("ascii")


def saved_window_states(data: bytes) -> dict[str, bool]:
    """Read the two Nursery values written by the reference build from a .reg export."""
    try:
        text = data.decode("utf-16") if data.startswith((b"\xff\xfe", b"\xfe\xff")) else data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="surrogateescape")
    roots = (r"HKEY_LOCAL_MACHINE\SOFTWARE", r"HKEY_CURRENT_USER\Software\Classes\VirtualStore\MACHINE\SOFTWARE")
    sections = {f"[{root}\\{view}PF.Magic\\Babyz\\1.00.00]".casefold()
                for root in roots for view in ("", "WOW6432Node\\")}
    selected = found = False
    states = {}
    for line in text.splitlines():
        line = line.strip().casefold()
        if line.startswith("["):
            selected = line in sections
            found |= selected
        elif selected:
            name, _, value = line.partition("=")
            for side in ("L", "R"):
                if name != f'"Area Nursery\'s Bi State Alpo {side}_Wind\'s State"'.casefold():
                    continue
                match = re.fullmatch(r"hex:(0[01]),00,00,00", value)
                if not match:
                    raise AssetError(f"Invalid Nursery {side}_Wind binary state")
                key = f"NURSERY_{side}_WIND"
                state = match[1] == "01"
                if key in states and states[key] != state:
                    raise AssetError(f"Conflicting Nursery {side}_Wind settings in the registry export")
                states[key] = state
    if not found:
        raise AssetError("No Babyz 1.00.00 settings key in the registry export")
    return states


def save_copy_panel() -> str:
    """The renaming form. Its module comes from the page's import map (ROOM_MODULES), shared with the storage."""
    return f"""<details><summary>Export a renamed .baby file</summary>
<form id="baby-save-copy"><label>Local baby file <input name="file" type="file" accept=".baby" required></label>
<label>Baby name <input name="babyName" maxlength="255" required disabled></label>
<button name="save" disabled>Download renamed copy</button> <output aria-live="polite"></output></form></details>
{module_script(SAVE_COPY_MODULE)}"""


def storage_panel(room: str, save: bytes | None) -> str:
    """Back Up and Restore in the page's text, and the save the page was prepared with, kept by its SHA-256
    (web/babyz/storage-page.mjs, babyz/storage.md)."""
    baby = ""
    if save is not None:
        record = {"id": sha256(save).hexdigest(), "save": b64encode(save).decode("ascii")}
        baby = f'<script type="application/json" id="babyz-saved-baby">{json.dumps(record)}</script>'
    return f"""<p id="babyz-storage" data-room="{room}"><button type="button" id="babyz-back-up" disabled>Back Up</button>
<button type="button" id="babyz-restore" disabled>Restore</button><input hidden id="babyz-restore-file" type="file" accept=".zip,application/zip">
<output id="babyz-storage-status" aria-live="polite"></output></p>{baby}
{module_script(STORAGE_MODULE)}"""


def saved_header_checksum(header: bytes | bytearray) -> int:
    return (sum(header[:0x31c]) + sum(header[0x31e:0x435])) & 0xffff


def saved_baby_identity(source: Path | bytes) -> tuple[str, int]:
    # LoadInfo::StreamIn consumes the packed prefix and four extension fields.
    if isinstance(source, Path):
        with source.open("rb") as stream:
            header = stream.read(0x435)
    else:
        header = source[:0x435]
    if len(header) != 0x435 or int.from_bytes(header[0x318:0x31c], "little") != 0x0acb0002:
        raise AssetError("Expected a Babyz 0x0acb0002 save header")
    checksum = saved_header_checksum(header)
    if checksum != int.from_bytes(header[0x31c:0x31e], "little"):
        raise AssetError("Babyz save header checksum failed")
    name, terminator, _ = header[2:0x102].partition(b"\0")
    if not name or not terminator:
        raise AssetError("Babyz save has no terminated baby name")
    return name.decode("cp1252", errors="replace"), int.from_bytes(header[0x431:0x435], "little", signed=True)


def saved_body_and_portraits(save: bytes) -> tuple[bytes, tuple[bytes, ...]]:
    # A PFMAGIC2 trailer holds one XDib, with an optional second XDib.
    start = 0x435
    marker = b"pfmagic2\0"
    if not save.startswith(b"pfmagic1\0", start):
        return b"", ()
    checksum = int.from_bytes(save[0x31e:0x320], "little")
    summed_to = start
    total = 0
    boundary = save.find(marker, start)
    while boundary >= 0:
        total += sum(memoryview(save)[summed_to:boundary])
        summed_to = boundary
        pos = boundary + len(marker)
        size = int.from_bytes(save[pos:pos + 4], "little")
        first_end = pos + 4 + size
        if total & 0xffff == checksum and size and first_end <= len(save):
            second_size = int.from_bytes(save[first_end:first_end + 4], "little")
            if first_end == len(save) or (second_size and first_end + 4 + second_size == len(save)):
                portraits = (save[pos + 4:first_end],)
                if first_end < len(save):
                    portraits += (save[first_end + 4:],)
                return save[start:boundary], portraits
        boundary = save.find(marker, pos)
    return b"", ()


def saved_body_parts(save: bytes) -> tuple[bytes, bytes]:
    body, portraits = saved_body_and_portraits(save)
    return body, portraits[0] if portraits else b""


def saved_baby_portrait(dib: bytes) -> bytes | None:
    try:
        return png_image(*indexed_bitmap(dib)) if dib else None
    except AssetError:
        return None


def matching_saved_appearance(body: bytes) -> bytes | None:
    # LnzInfo::StreamIn reads two consecutive NUL-terminated Linez caches.
    marker = b"pfmagic1\0"
    delimiter = b"\0\xaa\xcc\xbb\x03"
    offset = body.find(marker + b"[Texture List]")
    if offset < 0:
        return None
    start = offset + len(marker)
    end = body.find(b"\0", start)
    if end < 0 or not body.startswith(delimiter, end):
        return None
    first = body[start:end]
    if body.startswith(first + delimiter, end + len(delimiter)):
        return first
    return None


def filmstrip_group(frames: list[dict], start: int) -> list[dict]:
    # GetCommentCount includes the first frame with the end flag, or returns one without it.
    for index in range(start, len(frames)):
        if frames[index]["flags"] & 4:
            return frames[start:index + 1]
    return [frames[start]]


class SavedToyPlacement(NamedTuple):
    session_id: int
    rect: tuple[int, int, int, int]
    friction: int
    elasticity: int
    gravity: int
    floor_offset: int


def saved_toy_placements(data: bytes) -> dict[str, list[SavedToyPlacement]]:
    if len(data) % 736:
        raise AssetError("Incomplete Nursery AlpoInfo record")
    placements = {}
    for offset in range(0, len(data), 736):
        path = data[offset:offset + 260].split(b"\0", 1)[0].lower()
        for name in ("Red Picture Frame", "Rubber Star Ball", "Intercom"):
            if path != f"\\resource\\toyz\\{name.lower()}.toy".encode("ascii"):
                continue
            instances = placements.setdefault(name, [])
            session_id, = struct.unpack_from("<h", data, offset + 0x20c)
            rect = struct.unpack_from("<4i", data, offset + 0x210)
            friction, = struct.unpack_from("<i", data, offset + 0x220 + 4 * 10)
            gravity, = struct.unpack_from("<i", data, offset + 0x220 + 4 * 21)
            floor_offset, = struct.unpack_from("<i", data, offset + 0x220 + 4 * 22)
            elasticity, = struct.unpack_from("<i", data, offset + 0x220 + 4 * 26)
            instances.append(SavedToyPlacement(session_id, rect, friction, elasticity, gravity, floor_offset))
    return placements


def toy_instances(records):
    seen = {}
    for record in records:
        session_id = record.session_id if record else 0
        occurrence = seen.get(session_id, 0) + 1
        seen[session_id] = occurrence
        suffix = f"-{session_id}" if record else ""
        if occurrence > 1:
            suffix += f"-{occurrence}"
        yield record, suffix


def movable_toy_view(game_dir: Path, width: int, height: int, colors: list[str], toy_name: str, placement=None,
                     instance: str = "", center: tuple[int, int] | None = None, room: str = "Nursery") -> str:
    """A toy the hand carries (web/babyz/intercom.mjs), centred on its Nursery first-fill point or on `center`. A toy of
    another `room` carries that room's name and starts its id with it, so that each room keeps its own toys and the
    house page holds each id once."""
    toys = {"Intercom": ("intercom", "INTERCOM_X1", (465, 271), ("OnResting", "OnGrabbed", "OnDropped")),
            "Rubber Star Ball": ("star-ball", "BALL_S1", (198, 271), ("RestingA", "GrabbedA", "DroppedA"))}
    toy_id, name, center_point, groups = toys[toy_name]
    center = center or center_point
    toy = PeFile(game_dir / "Resource/Toyz" / f"{toy_name}.toy")
    frames = decode_legacy_filmstrip(toy.get("FLH", name), toy.get("FLM", name))["frames"]
    rest = frames[named_frame(frames, name, groups[0])]
    dx, dy = centering_offset(rest, center)
    settings = ""
    if placement is not None:
        left, top, right, bottom = placement.rect
        friction, elasticity = placement.friction, placement.elasticity
        dx, dy = saved_frame_offset(rest, (left, top, right, bottom), width, height, toy_name, clip_to_playpen=True)
        placement_key = f"{left},{top},{right},{bottom},{friction},{elasticity}"
        if placement.gravity != 50 or placement.floor_offset:
            placement_key += f",{placement.gravity}"
        if placement.floor_offset:
            placement_key += f",{placement.floor_offset}"
        settings = f' data-placement="{placement_key}" data-gravity="{placement.gravity}"'
        settings += f' data-floor-offset="{placement.floor_offset}"'
        settings += f' data-friction="{friction}" data-elasticity="{elasticity}"'
    images = []
    for group in groups:
        for index, frame in enumerate(filmstrip_group(frames, named_frame(frames, name, group))):
            w, h = frame["width"], frame["height"]
            pixels = [None] * (w * h)
            draw_frame(pixels, w, h, frame, -frame["left"], -frame["top"])
            src = image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))
            visible = "" if group == groups[0] and index == 0 else ' display="none"'
            images.append(f'<image data-toy-frame="{group}" x="{frame["left"]}" y="{frame["top"]}" '
                          f'width="{w}" height="{h}" href="{src}"{visible}/>')
    element = f"{toy_id}{instance}"
    if room != "Nursery":
        element = f"{room.lower().replace(' ', '-')}-{element}"
        settings = f' data-room="{room}"' + settings
    return (f'<svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="{element}" data-toy-kind="{toy_id}" tabindex="0" '
            f'role="button" aria-label="{toy_name}" aria-pressed="false"{settings} transform="translate({dx} {dy})">'
            + "".join(images) + "</g></svg>")


def room_ball(game_dir: Path, room: str, point: tuple[int, int], width: int, height: int, colors: list[str],
              language: str) -> tuple[str, str, str]:
    """The Rubber Star Ball of a room's first fill beside the Nursery's, carried, thrown and kept as the Nursery's
    (babyz/toys.md#the-hand-and-a-toy): its layer with the module that binds it, the data block of its sounds and the
    page lines that play them. The lines listen on the room's own scene, so that on the house page each room plays its
    own toys."""
    view = movable_toy_view(game_dir, width, height, colors, "Rubber Star Ball", None, "", point, room)
    intercom = Path(__file__).resolve().parents[2] / "web/babyz/intercom.mjs"
    layer = f'{view}\n<script type="module">{intercom.read_text(encoding="utf-8")}</script>'
    resources = game_dir / "Resource"
    pickup = {}
    if (resources / "BabyzRez.dll").is_file() and (resources / "BabyzSnd.dll").is_file():
        pickup = sound_bank(PeFile(resources / "BabyzRez.dll"), PeFile(resources / "BabyzSnd.dll"), language,
                            "SOUNDS_GLOBAL", {"pickup": STAR_BALL_PICKUP})
    ball = PeFile(resources / "Toyz/Rubber Star Ball.toy")
    sounds = {"pickup": pickup, "ball": sound_bank(ball, ball, language, "SOUNDS_BALL_S1", {"drop": [0]})}
    slug = room.lower().replace(" ", "-")
    data = f'<script type="application/json" id="{slug}-toy-audio">{json.dumps(sounds)}</script>\n'
    lines = f"""{{
  const toyScene = document.querySelector('.scene[data-room="{room}"]');
  const toySounds = JSON.parse(document.getElementById("{slug}-toy-audio").textContent);
  toyScene.addEventListener("babyz-star-ball-pickup", () => playFoley(toySounds.pickup, "pickup"));
  toyScene.addEventListener("babyz-star-ball-drop", () => playFoley(toySounds.ball, "drop", 0));
  toyScene.addEventListener("babyz-star-ball-contact", () => playFoley(toySounds.ball, "drop", 0));
}}"""
    return layer, data, lines


def resting_toy_view(toy: dict, width: int, height: int) -> str:
    # AlpoSprite::RunClicks tests clicks and grabs against the draw rectangle, left and top inclusive.
    left, top, right, bottom = toy["rect"]
    x, y = toy["origin"]
    return (f'<svg class="nursery-prop" viewBox="0 0 {width} {height}"><g id="{toy["id"]}" role="img" '
            f'aria-label="{toy["name"]}" data-hit-rect="{left},{top},{right},{bottom}" '
            f'transform="translate({x} {y})">{toy["shapes"]}</g></svg>')


def sound_bank(list_module: PeFile, wave_module: PeFile, language: str, list_name: str, actions: dict) -> dict:
    listing = next((r for r in list_module.resources
                    if (r.kind, r.name, r.language) == ("TXT", list_name, language)), None)
    if listing is None:
        return {}
    waves = {r.name.upper(): r for r in wave_module.resources if r.kind == "WAV" and r.language == language}
    _, paths = sound_paths(list_module, listing)
    names = [PureWindowsPath(row.strip()).stem.upper() for row in paths]
    clips = []
    clip_ids = {}
    groups = {}
    for action, slots in actions.items():
        groups[action] = []
        for slot in slots:
            name = names[slot] if slot < len(names) else None
            if name in waves and name not in clip_ids:
                wave = waves[name]
                _, pcm = decode_wave(wave_module.data[wave.offset:wave.offset + wave.size])
                clip_ids[name] = len(clips)
                clips.append("data:audio/wav;base64," + b64encode(pcm).decode("ascii"))
            groups[action].append(clip_ids.get(name))
    return {"clips": clips, **groups}


def window_audio(room: PeFile) -> dict:
    language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
    return sound_bank(room, room, language, "SOUNDS_AREA_NURSERY_WINDOW", WINDOW_FOLEY_SLOTS)


def held_audio(game_dir: Path, room: PeFile, language: str, load_type: int = 0,
               sound_list: str = "SOUNDS_AREA_NURSERY", script_sounds=()) -> dict:
    """The baby's movement sounds. Each of `script_sounds`, the slot list of a script's soundPlay command, becomes a
    group of the "script" bank under its slots joined by commas."""
    # Every room's sound list starts with the same 259 shared slots, so the baby's slots match in each room.
    waves = game_dir / "Resource/Babyz2Snd.dll"
    if not waves.is_file():
        return {}
    library = PeFile(waves)
    bank = sound_bank(room, library, language, sound_list,
                      {"diaper": range(240, 255), "squish": range(255, 259)})
    listing = game_dir / "Resource/BabyzRez.dll"
    if listing.is_file():
        name = {2: "SHSND", 3: "CRSND"}.get(load_type, "CUSND")
        bank["scuffle"] = sound_bank(PeFile(listing), library, language, name,
                                     {"first": range(2445, 2449), "otherwise": range(2449, 2452)})
        if script_sounds:
            bank["script"] = sound_bank(PeFile(listing), library, language, name,
                                        {",".join(map(str, slots)): slots for slots in script_sounds})
    return bank


def play_foley(room: str) -> str:
    """The page's player for one recording of a sound bank action, or a random one of its slots."""
    return f"""function playFoley(bank, action, index) {{
  const slots = bank[action];
  if (!slots) return;
  const clip = slots[index ?? ((Math.floor(Math.random() * 32768) >> 2) % slots.length)];
  if (clip !== null) new Audio(bank.clips[clip]).play().catch(error => console.warn("{room} audio:", error));
}}"""


class RoomParts(NamedTuple):
    """One room as a prepared page shows it: its size, its instructions, its scene and the outputs below the scene,
    then its data blocks, the lines it adds to the page's script after the baby's sounds, and its own scripts."""
    room: str
    size: tuple[int, int]
    instructions: str
    scene: str
    below: str = ""
    data: str = ""
    lines: str = ""
    scripts: str = ""


class HouseRoom(NamedTuple):
    """A room of the house page (house_browser.py), with the pose view and the baby's sounds it was prepared with."""
    parts: RoomParts
    pose_view: str
    held_sounds: dict


def room_page(title: str, width: int, main: str, tail: str, modules=()) -> str:
    """A prepared room's page: the import map of its modules that import others, the shared style, the room's main
    element, then its data blocks and scripts. The map comes first: a browser can refuse one added after a module."""
    return f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{import_map(modules) if modules else ""}<title>{title}</title>
<style>
body {{ margin:0; padding:1rem; background:#f6f2e9; color:#332c24; font:1rem system-ui,sans-serif }}
main {{ max-width:{width}px; margin:auto }}
h1 {{ font:normal 2rem Georgia,serif; margin:.25em 0 }}
p {{ margin:.4em 0 1em }}
.scene {{ position:relative; overflow:hidden; isolation:isolate }}
.scene img {{ display:block; position:absolute; pointer-events:none; image-rendering:pixelated }}
.scene .backdrop {{ position:static; width:100%; height:auto }}
.scene input[type=checkbox], .scene button {{ position:absolute; appearance:none; cursor:pointer; background:transparent; padding:0; border:0; margin:0 }}
.scene :focus-visible {{ outline:3px solid #235adb; outline-offset:-3px; z-index:1 }}
.scene img[hidden] {{ display:none }}
.scene canvas {{ position:absolute; pointer-events:none; image-rendering:pixelated }}
.scene .movable-toy {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; image-rendering:pixelated }}
.movable-toy image {{ pointer-events:all; cursor:grab }}
.movable-toy [aria-pressed=true] image {{ cursor:grabbing }}
.scene .nursery-prop {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; shape-rendering:crispEdges }}
.scene .fridge-contents, .scene .closet-contents {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; image-rendering:pixelated }}
.scene .entry-centers {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; shape-rendering:crispEdges }}
.scene .house-bar, .scene .house-nav {{ position:absolute }}
.scene .house-nav {{ overflow:hidden }}
.scene:has([data-held="true"]) {{ cursor:grabbing }}
.scene:has(#room-entry-pose[data-entry-floors]) {{ touch-action:none }}
.scene input[type=checkbox]:checked + img, .scene input[type=checkbox]:not(:checked) + img + img {{ display:none }}
</style>
{main}
{tail}</html>
"""


# The Rubber Star Ball's flavor 9 picks its pickup from global slots 26 and 27 (babyz/nursery.md).
STAR_BALL_PICKUP = range(26, 28)


def global_prop_audio(game_dir: Path, language: str, *, mobile: bool, movable_toys: bool) -> dict:
    actions = {}
    if mobile:
        actions["spin"] = range(63, 67)
    if movable_toys:
        actions["intercomPickup"] = range(42, 45)
        actions["intercomDrop"] = range(29, 32)
        actions["starBallPickup"] = STAR_BALL_PICKUP
    resources = game_dir / "Resource"
    listing, waves = resources / "BabyzRez.dll", resources / "BabyzSnd.dll"
    if not actions or not listing.is_file() or not waves.is_file():
        return {}
    return sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL", actions)


def write_browser_preview(game_dir: Path, output: Path | None, *, first_fill_toys: bool = False,
                          entry_index: int | None = None, load_type: int = 0, variant: int = 0,
                          adopted_count: int | None = None, room_pose: bool = False, entry_rotation: int = 0,
                          tear_level: int = 0, look_at_user: bool = False,
                          gaze_target: tuple[int, int] | None = None, play_nursery: bool = False,
                          diaper_status: int = 0, saved_baby: Path | None = None,
                          hosted: bool = False, toy_placements: Path | None = None,
                          frame_pictures: dict[int, Path] | None = None, window_settings: Path | None = None,
                          house: list | None = None, pose_view: str | None = None) -> None:
    """Write the Nursery's page to `output`. With `house`, the list of the house page's rooms (house_browser.py), the
    Nursery joins it instead, showing the house's `pose_view`."""
    play_nursery = play_nursery or hosted or toy_placements is not None
    placements = saved_toy_placements(toy_placements.read_bytes()) if toy_placements is not None else {}
    frame_pictures = frame_pictures or {}
    window_states = saved_window_states(window_settings.read_bytes()) if window_settings is not None else {}
    for session_id in frame_pictures:
        matches = [p for p in placements.get("Red Picture Frame", []) if p.session_id == session_id]
        if len(matches) != 1:
            raise AssetError(f"Frame picture ID {session_id} must match one Red Picture Frame in --toy-placements")
    baby_name = save = None
    portraits = ()
    saved_appearance = None
    if saved_baby is not None:
        save = saved_baby.read_bytes()
        baby_name, load_type = saved_baby_identity(save)
        body, portraits = saved_body_and_portraits(save)
        saved_appearance = matching_saved_appearance(body)
        play_nursery = True
    if diaper_status and not play_nursery:
        raise AssetError("Choose --play-nursery to set the baby's diaper status")
    if play_nursery:
        room_pose = first_fill_toys = True
        if entry_index is None:
            entry_index = 0
    if room_pose and entry_index is None:
        raise AssetError("Choose an entry index for the room pose")
    if entry_rotation and not room_pose:
        raise AssetError("Choose --room-pose to set the baby entry rotation")
    if tear_level and not room_pose:
        raise AssetError("Choose --room-pose to show the baby tear level")
    if look_at_user and not room_pose:
        raise AssetError("Choose --room-pose to preview the baby looking at the user")
    if gaze_target is not None and (not room_pose or look_at_user):
        raise AssetError("Choose --room-pose and a single gaze mode to preview a target")
    room = PeFile(game_dir / NURSERY_MODULE)
    width, height, indices, colors = indexed_bitmap(room.get("BMP", "NURSERY"))
    backdrop = image_source(png_image(width, height, indices, colors))
    layers = [f'<img class="backdrop" width="{width}" height="{height}" src="{backdrop}" alt="Nursery">']

    def placement(left, top, w, h):
        return f"left:{100 * left / width}%;top:{100 * top / height}%;width:{100 * w / width}%;height:{100 * h / height}%"

    def frame_image(frame, attributes=""):
        w, h = frame["width"], frame["height"]
        pixels = [None] * (w * h)
        draw_frame(pixels, w, h, frame, -frame["left"], -frame["top"])
        src = image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))
        return f'<img {attributes} style="{placement(frame["left"], frame["top"], w, h)}" src="{src}" alt="">'

    has_spin = False
    for name, comment in STARTUP_PROPS:
        frames = decode_legacy_filmstrip(room.get("FLH", name), room.get("FLM", name))["frames"]
        index = named_frame(frames, name, comment)
        initial = frames[index]
        if name == "NURSERY_SPACE_MOBILE" and any(frame["name"] == "Spin" for frame in frames):
            has_spin = True
            for group, start in (("normal", index), ("spin", named_frame(frames, name, "Spin"))):
                for part, frame in enumerate(filmstrip_group(frames, start)):
                    hidden = "" if group == "normal" and part == 0 else " hidden"
                    layers.append(frame_image(frame, f'data-mobile-frame="{group}"{hidden}'))
            hit = placement(initial["left"], initial["top"] + 20, initial["width"], max(0, initial["height"] - 20))
            layers.append(f'<button type="button" id="spin-mobile" aria-label="Spin the mobile" style="{hit}"></button>')
            continue
        if not comment.endswith("_State0"):
            # A baby in the crib is drawn before the crib's front (babyz/sleep.md#putting-the-baby-to-bed).
            layers.append(frame_image(initial, "data-crib-front" if play_nursery and name == CRIB_FRONT[0] else ""))
            continue
        alternate = frames[named_frame(frames, name, comment.removesuffix("0") + "1")]
        # Sprite_Bi_State_Alpo initializes its draw (and click) rectangle from State1.
        hit = placement(alternate["left"], alternate["top"], alternate["width"], alternate["height"])
        side = "Left" if name == "NURSERY_L_WIND" else "Right"
        saved_window = f' data-nursery-window="{name}"' if play_nursery else ""
        if window_settings is not None:
            imported = int(window_states[name]) if name in window_states else "missing"
            saved_window += f' data-imported-window="{imported}"'
            if window_states.get(name):
                saved_window += " checked"
        layers.append(f'<input type="checkbox" aria-label="{side} window"{saved_window} style="{hit}">')
        for frame in (initial, alternate):
            layers.append(frame_image(frame))

    window_script = ((Path(__file__).resolve().parents[2] / "web/babyz/window-state.mjs").read_text(encoding="utf-8")
                     if play_nursery else "")
    picture_controls = picture_script = ""
    has_picture = first_fill_toys and (toy_placements is None or "Red Picture Frame" in placements)
    movable_toys = [name for name in ("Rubber Star Ball", "Intercom")
                    if play_nursery and (toy_placements is None or name in placements)]
    picture_records = placements.get("Red Picture Frame", [None]) if has_picture else []
    for number, (picture, suffix) in enumerate(toy_instances(picture_records), start=1):
        photo_key = f"babyz:Nursery:picture:red{suffix}"
        foreground = [None] * (width * height)
        frame, inset = draw_red_picture_frame(game_dir, foreground, width, height, colors, (639, 68),
                                              saved_rect=picture.rect if picture else None)
        if picture and picture.session_id in frame_pictures:
            x, y, w, h = inset
            source = frame_pictures[picture.session_id].read_bytes()
            photo = frame_photo(source, w, h, colors)
            photo_key += ":import:" + sha256(source).hexdigest()
            for row in range(h):
                start = (y + row) * width + x
                foreground[start:start + w] = photo[row * w:(row + 1) * w]
        frame_png = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
        layers.append(f'<img style="inset:0;width:100%;height:100%" src="{frame_png}" alt="">')
        picture_key = f' data-storage-key="{photo_key}"' if play_nursery else ""
        layers.append(f'<canvas hidden id="chosen-picture{suffix}"{picture_key} width="{inset[2]}" height="{inset[3]}" '
                      f'data-mat="{colors[40]}" data-border="{colors[96]}" data-palette="{",".join(colors)}" '
                      f'style="{placement(*inset)}"></canvas>')
        label = "Choose a picture for the red frame" + (f" {number}" if len(picture_records) > 1 else "")
        layers.append(f'<button id="choose-picture{suffix}" data-picture-frame="{suffix}" type="button" aria-label="{label}" '
                      f'style="{placement(*frame)}"></button>')
        picture_controls += (f'<input hidden id="picture-file{suffix}" type="file" accept=".bmp,image/bmp">'
                             f'<span role="status" id="picture-status{suffix}"></span>')
    if has_picture:
        picture_script = Path(__file__).with_name("picture_frame.mjs").read_text(encoding="utf-8")
    if movable_toys:
        views = {}
        for toy_name in movable_toys:
            instances = placements.get(toy_name, [None])
            for placement_data, suffix in toy_instances(instances):
                views.setdefault(toy_name, []).append(
                    movable_toy_view(game_dir, width, height, colors, toy_name, placement_data, suffix))
        if toy_placements is None:
            # A first fill draws each toy in the order Host::FixZOrder gives it (VA 0x5e61fc).
            toys = []
            for creation, (toy_name, center) in enumerate(first_fill_points(width, height)):
                if toy_name in views:
                    frame, _, dy = resting_2d_toy(game_dir, toy_name, center)
                    toys.append((frame["bottom"] + dy, creation, views[toy_name][0]))
                elif toy_name in RESTING_3D_TOYS and (toy := resting_3d_toy(game_dir, colors, toy_name, center,
                                                                            width, height)):
                    # On the house page the Kitchen's carried Milk Bottle has the bottle's own id.
                    if house is not None:
                        toy = {**toy, "id": "nursery-" + toy["id"]}
                    toys.append((toy["rect"][3], creation, resting_toy_view(toy, width, height)))
            layers.extend(view for _, _, view in sorted(toys, key=lambda toy: toy[:2]))
        else:
            layers.extend(view for toy_name in movable_toys for view in views[toy_name])
        intercom = Path(__file__).resolve().parents[2] / "web/babyz/intercom.mjs"
        layers.append(f'<script type="module">{intercom.read_text(encoding="utf-8")}</script>')
    elif first_fill_toys and not play_nursery:
        foreground = [None] * (width * height)
        draw_resting_toys(game_dir, foreground, width, height, colors)
        props = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
        layers.append(f'<img style="inset:0;width:100%;height:100%" src="{props}" alt="">')
    if entry_index is not None:
        if adopted_count is None:
            adopted_count = max(1, entry_index + 1)
        layers.append(entry_center_overlay(room, width, height, entry_index, adopted_count,
                                           room_pose=room_pose, play_nursery=play_nursery))
    content = "\n".join(layers)
    if pose_view is None:
        pose_view = (entry_pose_view(game_dir, colors, entry_index, load_type, variant,
                                     room_pose=room_pose, entry_rotation=entry_rotation,
                                     tear_level=tear_level, look_at_user=look_at_user,
                                     gaze_target=gaze_target, interactive=play_nursery,
                                     saved_appearance=saved_appearance, crib=play_nursery)
                     if entry_index is not None else "")
    # The crib takes the baby when the pose view holds its frames (babyz/sleep.md).
    crib = crib_attribute(pose_view) if play_nursery else ""
    instructions = "Select either window to change its state." + (" Select the mobile to spin it." if has_spin else "")
    if has_picture:
        instructions += " Select the red frame to choose an 8-bit BMP picture."
    if play_nursery:
        instructions += " Press the baby near the neck and drag to carry it. Release to let go."
    if crib:
        instructions += (" Release the baby above the crib to put it to bed. A tired baby falls asleep there, and the "
                         "line below the room shows its energy. Press the baby to lift it out.")
    if entry_index is not None and not play_nursery:
        instructions += f" The shaded area shows possible baby entry centers for adopted index {entry_index} with {adopted_count} adopted."
    if room_pose:
        location = "a sampled entry position" if play_nursery else "the midpoint of the entry range"
        instructions += (f" The room pose uses the model’s default scales and a rotation of {entry_rotation} "
                         f"units (256 per turn) at {location}.")
        if tear_level:
            instructions += f" The eyes show tears at {tear_level}%."
        if look_at_user:
            instructions += " The baby is looking at the user."
        if gaze_target is not None:
            instructions += f" Gaze target relative to the entry center: ({gaze_target[0]}, {gaze_target[1]}) pixels."
    language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
    prop_sounds = global_prop_audio(game_dir, language, mobile=has_spin, movable_toys=bool(movable_toys))
    star_sounds = {}
    if "Rubber Star Ball" in movable_toys:
        star_ball = PeFile(game_dir / "Resource/Toyz/Rubber Star Ball.toy")
        star_sounds = sound_bank(star_ball, star_ball, language, "SOUNDS_BALL_S1", {"drop": [0]})
    held_sounds = held_audio(game_dir, room, language, load_type) if play_nursery else {}
    portrait_image = "".join(
        f'<img src="{image_source(png)}" alt="Saved baby portrait {index}">'
        for index, dib in enumerate(portraits, start=1) if (png := saved_baby_portrait(dib))
    )
    save_controls = save_copy_panel() if play_nursery else ""
    storage_controls = storage_panel("Nursery", save) if play_nursery else ""
    mobile_script = (Path(__file__).resolve().parents[2] / "web/babyz/mobile.mjs").read_text(encoding="utf-8") if has_spin else ""
    scene = f'<div class="scene" data-room="Nursery"{crib}>{content}</div>'
    energy = energy_output(save) if crib else ""
    data = f"""<script type="application/json" id="window-audio">{json.dumps(window_audio(room))}</script>
<script type="application/json" id="prop-audio">{json.dumps(prop_sounds)}</script>
<script type="application/json" id="star-ball-audio">{json.dumps(star_sounds)}</script>
"""
    if crib:
        crib_sounds = sound_bank(room, room, language, "SOUNDS_AREA_NURSERY_CRIB", CRIB_SOUNDS)
        data += f'<script type="application/json" id="crib-audio">{json.dumps(crib_sounds)}</script>\n'
    # The Nursery's own sounds, which follow the baby's in the page's script. Its toys' sounds are played for the
    # Nursery's scene, so that on the house page another room's toys play their own (room_ball).
    lines = """const sounds = JSON.parse(document.getElementById("window-audio").textContent);
const propSounds = JSON.parse(document.getElementById("prop-audio").textContent);
const nurseryToys = document.querySelector('.scene[data-room="Nursery"]');
nurseryToys.addEventListener("babyz-intercom-pickup", () => playFoley(propSounds, "intercomPickup"));
nurseryToys.addEventListener("babyz-intercom-drop", () => playFoley(propSounds, "intercomDrop"));
nurseryToys.addEventListener("babyz-intercom-contact", () => playFoley(propSounds, "intercomDrop"));
nurseryToys.addEventListener("babyz-star-ball-pickup", () => playFoley(propSounds, "starBallPickup"));
const starSounds = JSON.parse(document.getElementById("star-ball-audio").textContent);
nurseryToys.addEventListener("babyz-star-ball-drop", () => playFoley(starSounds, "drop", 0));
nurseryToys.addEventListener("babyz-star-ball-contact", () => playFoley(starSounds, "drop", 0));
for (const control of document.querySelectorAll(".scene input[type=checkbox]")) {
  control.addEventListener("change", () => {
    playFoley(sounds, control.checked ? "open" : "close");
  });
}
document.addEventListener("babyz-mobile-spin", () => playFoley(propSounds, "spin"));"""
    if crib:
        lines += """
const cribSounds = JSON.parse(document.getElementById("crib-audio").textContent);
document.addEventListener("babyz-crib-sound", event => playFoley(cribSounds, "crib", event.detail));"""
    scripts = (f'<script type="module">{mobile_script}</script><script type="module">{picture_script}</script>'
               f'<script type="module">{window_script}</script>')
    if house is not None:
        house.append(HouseRoom(RoomParts("Nursery", (width, height), instructions, scene, below=energy + picture_controls,
                                         data=data, lines=lines, scripts=scripts), pose_view, held_sounds))
        return
    main = f"""<main><h1>Nursery</h1>{portrait_image}{f'<p>Baby: {escape(baby_name)}</p>' if baby_name else ''}<p>{instructions}</p>{storage_controls}
{scene}{'<output id="baby-touch" aria-live="polite"></output>' if play_nursery else ''}{energy}{picture_controls}{pose_view}{save_controls}</main>"""
    tail = f"""{data}<script type="application/json" id="held-audio" data-diaper-status="{int(diaper_status)}">{json.dumps(held_sounds)}</script>
<script>
{play_foley("Nursery")}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);
document.addEventListener("babyz-held-cue-24", event => playFoley(heldSounds, event.detail.group, event.detail.slot));
document.addEventListener("babyz-held-scuffle", event => playFoley(heldSounds.scuffle ?? {{}}, event.detail));
{lines}
</script>{scripts}"""
    page = room_page("Babyz Nursery", width, main, tail, ROOM_MODULES if play_nursery else ())
    if hosted:
        write_hosted_nursery(page, output)
    else:
        with output.open("x", encoding="utf-8") as file:
            file.write(page)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--hosted", action="store_true",
                        help="Prepare a playable static HTTP directory with separately cacheable resources")
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    parser.add_argument("--first-fill-toys", action="store_true",
                        help="Include the red picture frame, star ball, milk bottle, intercom, both dolls and rattle")
    parser.add_argument("--entry-index", type=int, help="Show the selected adopted-index entry pose below the Nursery")
    parser.add_argument("--room-pose", action="store_true", help="Draw a reference pose at the model's default scales in the Nursery")
    parser.add_argument("--play-nursery", action="store_true", help="Open the first-fill Nursery with a baby at a sampled entry position")
    parser.add_argument("--toy-placements", type=Path, help="Place the picture frame, ball and Intercom from a local Nursery AlpoInfo.lkv")
    parser.add_argument("--window-settings", type=Path, metavar="REG", help="Restore Nursery windows from an exported Babyz registry key")
    parser.add_argument("--frame-picture", nargs=2, action="append", default=[], metavar=("SESSION_ID", "BMP"),
                        help="Prepare a saved Red Picture Frame with its local 8-bit BMP (repeat for other frames)")
    parser.add_argument("--diaper-status", type=int, choices=(0, 1), default=0,
                        help="Set the diaper status for Nursery movement sounds (default 0)")
    parser.add_argument("--entry-rotation", type=int, default=0, help="Initial room pose rotation in engine units (-32 to 32)")
    parser.add_argument("--tear-level", type=int, default=0, help="Show the eye attachments at a tear level from 0 to 100 in steps of ten")
    gaze = parser.add_mutually_exclusive_group()
    gaze.add_argument("--look-at-user", action="store_true", help="Center both irises using the immediate look-at-user gaze")
    gaze.add_argument("--gaze-target", nargs=2, type=int, metavar=("X", "Y"),
                      help="Preview the gaze aim target in pixels relative to the room entry center")
    parser.add_argument("--adopted-count", type=int, help="Adopted baby count used for entry placement (defaults to the minimum for the index)")
    child = parser.add_mutually_exclusive_group()
    child.add_argument("--load-type", type=int, default=0, help="Select the baby child script (2 SH, 3 CR, otherwise CU)")
    child.add_argument("--saved-baby", type=Path, help="Open the Nursery with the name and child script from a local .baby header")
    parser.add_argument("--variant", type=int, default=0, help="Select a zero-based entry action variant")
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    try:
        pictures = {}
        for raw_id, bmp in args.frame_picture:
            try:
                session_id = int(raw_id)
            except ValueError:
                parser.error("Frame picture session IDs must be integers")
            if session_id in pictures:
                parser.error(f"Multiple pictures for frame session ID {session_id}")
            pictures[session_id] = Path(bmp)
        write_browser_preview(args.game_dir, args.output, first_fill_toys=args.first_fill_toys,
                              entry_index=args.entry_index, load_type=args.load_type, variant=args.variant,
                              adopted_count=args.adopted_count, room_pose=args.room_pose, entry_rotation=args.entry_rotation,
                              tear_level=args.tear_level, look_at_user=args.look_at_user, gaze_target=args.gaze_target,
                              play_nursery=args.play_nursery, diaper_status=args.diaper_status,
                              saved_baby=args.saved_baby, hosted=args.hosted, toy_placements=args.toy_placements,
                              frame_pictures=pictures, window_settings=args.window_settings)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
