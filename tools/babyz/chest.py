"""The house's travelling Frog toy chest (babyz/rooms.md)."""

import json
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_browser import filmstrip_group, frame_source, sound_bank
from tools.babyz.nursery_preview import named_frame
from tools.babyz.page_modules import WEB, inline_module

CHEST_MODULE = WEB / "babyz/chest.mjs"
FROG = "Resource/ToyChestz/Frog.chest"
STRIP = "CHEST_H2"
# Frog.chest passes two arrays and their count to Sprite_Case (RVA 0x118a). The slot positions are
# relative to the top left of the current draw rectangle, which moves when the lid opens.
SLOTS = ((80, 134), (115, 134), (80, 136), (115, 136), (80, 138), (115, 138))
# PlayFoleySound in Frog.chest, switch at RVA 0x135c.
SOUNDS = {"open": range(5), "close": range(5, 10), "chomp": range(10, 15), "noise": range(15, 21)}


def chest_view(game_dir: Path, colors: list[str], width: int, height: int, language: str) -> tuple[str, dict]:
    """One chest for the house to move between rooms. Leave it out if the default module is absent."""
    if not (game_dir / FROG).is_file():
        return "", {}
    module = PeFile(game_dir / FROG)
    frames = frames_of(module, STRIP)
    groups = {name: filmstrip_group(frames, named_frame(frames, STRIP, name))
              for name in ("RestingA", "DroppedA", "Chomp", "Belch", "Open", "OpenFront")}
    left, top, right, bottom = bounds(groups["RestingA"][0])
    # InitCase starts at the closed frame's centre offset by the shell's bottom right minus (600,600).
    # Keep all frame and button coordinates relative to that closed image.
    x, y = left + width - 600, top + height - 600
    ax, ay, bx, by = bounds(groups["Open"][0])
    rect = f"{x},{y},{x + right - left},{y + bottom - top}"
    opened = f"{ax - left},{ay - top},{bx - left},{by - top}"
    # FixRects, VA 0x6829bd. Frog's two heights and horizontal insets are set at RVAs 0x118c and 0x11de.
    toggle = f"20,0,{right - left - 20},120"
    open_toggle = f"{ax - left + 30},{ay - top},{bx - left - 30},{ay - top + 130}"
    parts = [f'<svg id="babyz-chest" viewBox="0 0 {width} {height}" display="none">'
             f'<g data-chest="Frog" transform="translate({x} {y})" data-rect="{rect}" data-open-rect="{opened}" '
             f'data-toggle="{toggle}" data-open-toggle="{open_toggle}" data-slots="{json.dumps(SLOTS)}" '
             f'data-accept-closed="1" role="button" tabindex="0" aria-label="Frog toy chest" '
             f'aria-expanded="false" pointer-events="visiblePainted">']
    for name, group in groups.items():
        if name == "OpenFront":
            parts.append('<g data-chest-items=""></g>')
        for index, frame in enumerate(group):
            hidden = '' if name == "RestingA" and index == 0 else ' visibility="hidden"'
            parts.append(f'<image data-chest-frame="{name}" data-index="{index}" x="{frame["left"] - left}" '
                         f'y="{frame["top"] - top}" width="{frame["width"]}" height="{frame["height"]}" '
                         f'href="{frame_source(frame, colors)}"{hidden}/>')
    parts.append("</g></svg>")
    parts.append(inline_module(CHEST_MODULE))
    return "".join(parts), sound_bank(module, module, language, "SOUNDS_FROG", SOUNDS)
