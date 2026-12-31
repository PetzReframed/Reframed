"""The house's travelling toy chests (babyz/rooms.md)."""

import json
from pathlib import Path
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile
from tools.babyz.closet import TOY_KINDS, module_string
from tools.babyz.kitchen_fridge import FOODS, bounds, frames_of, slug
from tools.babyz.nursery_browser import SEEDS, filmstrip_group, frame_source, image_source, sound_bank
from tools.babyz.nursery_preview import PICTURE_BOOKS, named_frame
from tools.babyz.page_modules import WEB, inline_module
from tools.babyz.restored_toys import (KITCHEN_RESTORED, PLAYROOM_RESTORED, RESTORED_SIPPY_CUPS, RESTORED_SPOONS,
                                       SURPRISE_TOYS, available_restored, surprise_away_frames, thumbnail_frame)
from tools.babyz.room_inventory import catalogue
from tools.petz.assets.kinds._graphics import png
from tools.petz.assets.pictures import colours

CHEST_MODULE = WEB / "babyz/chest.mjs"
CHEST_FOLDER = "Resource/ToyChestz"


class Chest(NamedTuple):
    strip: str
    slots: tuple[tuple[int, int], ...]
    closed_button: tuple[int, int]  # side inset and height
    open_button: tuple[int, int]
    accept_closed: bool
    sound_list: str
    sounds: dict[str, range]


# Each module passes two arrays and their count to Sprite_Case (RVA 0x118a). The pairs are relative
# to the current top left. PlayFoleySound uses each module's own switch and recording order.
SLOTS = ((80, 134), (115, 134), (80, 136), (115, 136), (80, 138), (115, 138))
CHESTS = {
    "Chest": Chest("CHEST_H3", ((64, 107), (89, 107), (77, 109), (102, 109)), (0, 60), (0, 70), False,
                   "SOUNDS_RED", {"close": range(4), "drop": range(4, 8), "open": range(8, 11), "pickup": range(11, 13)}),
    "Frog": Chest("CHEST_H2", SLOTS, (20, 120), (30, 130), True, "SOUNDS_FROG",
                  {"open": range(5), "close": range(5, 10), "chomp": range(10, 15), "noise": range(15, 21)}),
    "Hippo": Chest("CHEST_H1", ((70, 186), (100, 183), (130, 180), (75, 188), (105, 185), (135, 182),
                                (80, 190), (110, 187), (140, 184)), (0, 120), (0, 170), True, "SOUNDS_HIPPO",
                   {"open": range(6), "close": range(6, 11), "chomp": range(11, 17), "noise": range(17, 26)}),
}


# GetCaseable and the toy constructors in Babyz.exe and the individual modules (babyz/rooms.md).
CHEST_TOYS = (
    "Beach Ball", "Rubber Duo Ball", "Rubber Star Ball", "Blue Brush", "Catz Plush", "Dogz Plush", "Rubber Ducky",
    "Stuffed Man", "Teddy Bear", "Panda Bear", "Clown Doll", "Pink Rag Doll", "Brown Rag Doll", "Blue Picture Frame",
    "Red Picture Frame", "Yellow Picture Frame", "Blue Pillow", "White Pillow", "Rattle", "Watering Can",
    "Intercom", "Thermometer", "Rag", "Sponge", "Spoon", "Towel", "Cuckoo Clock", "Medicine Bottle",
    "Firetruck", "Train", "Plane", "Drum", "Block Bucket", "Cracker Box", "Cookie Jar", "Milk Bottle", *FOODS,
    "Floor Piano", "Red Toy Car", "Bubble Machine", "Flowers", "Tulip Seeds", "Daisy Seeds", "Rose Seeds", *SEEDS,
    *PICTURE_BOOKS,
)


def storage_strips(game_dir: Path, *, cabinet=False, restored: bool = False, colors: list[str] | None = None):
    """The stock toys with chest permission and their Away frames, shared with the Kitchen shelves.
    With `restored` and `colors`, also includes restored Playroom and Kitchen toys."""
    # The Family Room already supplies the chest pictures for records. A cabinet also needs the
    # player's higher shelf frames and uses the disc's own colour strip (Sprite_Record_X1, 0x63b018).
    for name in (*CHEST_TOYS, "Record", "Record Player") if cabinet else CHEST_TOYS:
        if cabinet and (name in FOODS or name in ("Milk Bottle", "Spoon")):
            continue
        # A picked flower is the second sprite of its box module and has its own AwayA strip.
        source, kind = SEEDS.get(name, (name, None))
        path = game_dir / "Resource/Toyz" / f"{source}.toy"
        if not path.is_file():
            continue
        module = PeFile(path)
        # The cabinet tests the toy's LoadInfo flags against its category mask of all bits.
        # A picked flower is the second sprite of the seed box.
        if cabinet:
            records = catalogue(module) or []
            index = int(name in SEEDS)
            if index >= len(records) or not records[index]["flags"]:
                continue
        if name == "Record":
            from tools.babyz.record_player import COLORS
            for index, color in enumerate(COLORS):
                try:
                    frames = frames_of(module, color.upper() + "_AWAY")
                    first = named_frame(frames, name, "AwayA")
                except (AssetError, KeyError):
                    continue
                yield f"record-{index}", frames, first
            continue
        if kind is None:
            kind = slug(name) if name in FOODS or name == "Record Player" else TOY_KINDS[name]
        try:
            strip = f"SEED_{name[0]}1" if name in SEEDS else module_string(module, 1002).upper()
            frames = frames_of(module, strip + "_AWAY")
            first = named_frame(frames, name, "AwayA")
        except (AssetError, KeyError):
            # Only the chest has a fallback to the room drawing (SpriteCabinet::MoveAlpoInside, 0x65cbb3).
            if not cabinet:
                yield kind, [], None
        else:
            yield kind, frames, first
    if restored and colors is not None:
        entries = PLAYROOM_RESTORED if cabinet else (*PLAYROOM_RESTORED, *KITCHEN_RESTORED)
        available = available_restored(game_dir, entries)
        if any(name == "Surprise" for name, _ in available):
            available.append(("Surprise Lid", "surprise-lid"))
        for name, kind in available:
            if cabinet and (name in RESTORED_SIPPY_CUPS or name in RESTORED_SPOONS):
                continue
            try:
                if name in SURPRISE_TOYS:
                    frames, first = surprise_away_frames(game_dir, colors, name)
                    # For a Kitchen cabinet, away_place looks up "AwayA", so rebase the away group at index 0.
                    if cabinet and first:
                        group = filmstrip_group(frames, first)
                        frames = [{**group[0], "name": "AwayA"}, *group[1:]]
                        first = 0
                else:
                    frames, first = [thumbnail_frame(game_dir, colors, name)], 0
            except (AssetError, KeyError):
                if not cabinet:
                    yield kind, [], None
            else:
                yield kind, frames, first


def chest_pictures(game_dir: Path, colors: list[str], *, restored: bool = False) -> str:
    """One storage picture per kind for the whole house, including copies made later by the closets."""
    entries = []
    for kind, frames, first in storage_strips(game_dir, restored=restored, colors=colors):
        picture = ""
        if first is not None:
            frame = frames[first]
            picture = (f'<image x="0" y="0" width="{frame["width"]}" height="{frame["height"]}" '
                       f'href="{frame_source(frame, colors)}"/>')
        entries.append(f'<g id="chest-picture-{kind}">{picture}</g>')
    return "<defs>" + "".join(entries) + "</defs>"


def chest_choice(modules: dict[str, PeFile], selected: str) -> str:
    """General Options sorts the names and draws THUMBNAIL from the selected module (VA 0x45bbd1, 0x45b194)."""
    options, previews = [], []
    for name, module in modules.items():
        mark = " selected" if name == selected else ""
        options.append(f'<option value="{name}"{mark}>{name}</option>')
        # The animal thumbnails are 24-bit, the red chest uses its own 8-bit palette.
        width, height, rgb = colours(module.get("BMP", "THUMBNAIL"))
        rgba = bytearray(b"\xff" * (width * height * 4))
        for channel in range(3):
            rgba[channel::4] = rgb[channel::3]
        hidden = "" if name == selected else " hidden"
        previews.append(f'<img data-chest-preview="{name}" width="{width}" height="{height}" alt="" '
                        f'src="{image_source(png(width, height, rgba))}"{hidden}>')
    return ('<p><label for="babyz-chest-choice">Choose a ToyChest</label> '
            f'<select id="babyz-chest-choice">{"".join(options)}</select> {"".join(previews)}</p>')


def chest_group(module: PeFile, kind: str, colors: list[str], width: int, height: int, selected: str) -> str:
    chest = CHESTS[kind]
    frames = frames_of(module, chest.strip)
    names = ["RestingA", "DroppedA"]
    if kind != "Frog":
        names.append("GrabbedA")
    if kind == "Hippo":
        # on_draw_case_closed uses these two overlays, never the two Wiggle groups (Hippo RVA 0x1230).
        names.extend(("RestingEar", "GrabEar"))
    if chest.accept_closed:
        names.append("Chomp")
    if kind == "Frog":
        names.append("Belch")
    names.extend(("Open", "OpenFront"))
    groups = {name: filmstrip_group(frames, named_frame(frames, chest.strip, name)) for name in names}
    left, top, right, bottom = bounds(groups["RestingA"][0])
    # InitCase starts at the closed frame's centre offset by the shell's bottom right minus (600,600).
    # Keep all frame and button coordinates relative to that closed image.
    x, y = left + width - 600, top + height - 600
    ax, ay, bx, by = bounds(groups["Open"][0])
    rect = f"{x},{y},{x + right - left},{y + bottom - top}"
    opened = f"{ax - left},{ay - top},{bx - left},{by - top}"
    # FixRects, VA 0x6829bd.
    inset, h = chest.closed_button
    toggle = f"{inset},0,{right - left - inset},{h}"
    inset, h = chest.open_button
    open_toggle = f"{ax - left + inset},{ay - top},{bx - left - inset},{ay - top + h}"
    counts = {name: len(slots) for name, slots in chest.sounds.items()}
    inactive = "" if kind == selected else ' display="none"'
    parts = [f'<g data-chest="{kind}" transform="translate({x} {y})" data-rect="{rect}" data-open-rect="{opened}" '
             f'data-toggle="{toggle}" data-open-toggle="{open_toggle}" data-slots="{json.dumps(chest.slots)}" '
             f"data-sounds='{json.dumps(counts)}' "
             f'data-accept-closed="{int(chest.accept_closed)}" role="button" tabindex="0" aria-label="{kind} toy chest" '
             f'aria-expanded="false" pointer-events="visiblePainted"{inactive}>']
    for name, group in groups.items():
        if name == "OpenFront":
            parts.append('<g data-chest-items=""></g>')
        for index, frame in enumerate(group):
            hidden = "" if name in ("RestingA", "RestingEar") and index == 0 else ' visibility="hidden"'
            parts.append(f'<image data-chest-frame="{name}" data-index="{index}" x="{frame["left"] - left}" '
                         f'y="{frame["top"] - top}" width="{frame["width"]}" height="{frame["height"]}" '
                         f'href="{frame_source(frame, colors)}"{hidden}/>')
    parts.append("</g>")
    return "".join(parts)


def chest_view(game_dir: Path, colors: list[str], width: int, height: int, language: str) -> tuple[str, dict]:
    """Keep one view travelling between rooms. The Frog is the original first choice."""
    modules = {}
    for name in CHESTS:
        path = game_dir / CHEST_FOLDER / f"{name}.chest"
        if path.is_file():
            modules[name] = PeFile(path)
    if not modules:
        return "", {}
    selected = "Frog" if "Frog" in modules else next(iter(modules))
    choice = chest_choice(modules, selected) if len(modules) > 1 else ""
    parts = [choice, f'<svg id="babyz-chest" viewBox="0 0 {width} {height}" display="none">']
    parts.append(chest_pictures(game_dir, colors, restored=True))
    banks = {}
    for name, module in modules.items():
        parts.append(chest_group(module, name, colors, width, height, selected))
        spec = CHESTS[name]
        banks[name] = sound_bank(module, module, language, spec.sound_list, spec.sounds)
    parts.extend(("</svg>", inline_module(CHEST_MODULE)))
    return "".join(parts), banks
