"""The two faucets and the water of the prepared Kitchen (babyz/kitchen.md#sink-and-windows)."""

import json
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.kitchen_fridge import frame_image, frames_of
from tools.babyz.nursery_browser import filmstrip_group, sound_bank
from tools.babyz.nursery_preview import named_frame
from tools.babyz.page_modules import inline_module

FAUCET, WATER = "KITCHEN_FAUCET", "KITCHEN_FAUCET_WATER"
# Kitchen RVA 0x60fe-0x614d gives Water its transition groups. While either faucet is on it repeats Water_State1.
GROUPS = ("Water_Start", "Water_State1", "Water_Stop", "Water_Dripping", "Water_Fix")
# The sink's prop list holds only none.wav. The room's own update plays these slots (RVA 0x4735-0x4927).
SOUNDS = {"on": [262], "flow": [263], "off": [264, 265], "drip": [266, 267]}


def sink_view(room: PeFile, colors: list[str], width: int, height: int, language: str) -> tuple[str, str]:
    """The controls and their frames, then the sound bank and script, where the room holds a sink."""
    names = {r.name for r in room.resources if r.kind == "FLH"}
    if not {FAUCET, WATER} <= names:
        return "", ""
    faucets, water = frames_of(room, FAUCET), frames_of(room, WATER)
    controls, images = [], []
    for side, name in (("Left", "LFaucet"), ("Right", "RFaucet")):
        frame = faucets[named_frame(faucets, FAUCET, name + "_State1")]
        x, y, w, h = (frame[key] for key in ("left", "top", "width", "height"))
        hit = f"left:{100 * x / width}%;top:{100 * y / height}%;width:{100 * w / width}%;height:{100 * h / height}%"
        controls.append(f'<button type="button" data-faucet="{name}" aria-label="{side} faucet" aria-pressed="false" '
                        f'style="{hit}"></button>')
        images.append(frame_image(frame, colors, f'data-faucet-on="{name}" display="none"'))
    for group in GROUPS:
        attributes = f'data-water-frame="{group}" display="none"'
        for frame in filmstrip_group(water, named_frame(water, WATER, group)):
            # The two blank frames between the falling drop and its splash still take an update each.
            images.append(frame_image(frame, colors, attributes) if frame["width"] else f'<g {attributes}></g>')
    svg = (f'<svg class="nursery-prop" id="kitchen-sink" viewBox="0 0 {width} {height}" aria-hidden="true">'
           f'{"".join(images)}</svg>')
    sounds = sound_bank(room, room, language, "SOUNDS_AREA_KITCHEN", SOUNDS)
    bank = f'<script type="application/json" id="sink-audio">{json.dumps(sounds)}</script>'
    return "".join(controls) + svg, bank + inline_module(Path(__file__).resolve().parents[2] / "web/babyz/kitchen-sink.mjs")
