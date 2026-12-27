"""Butterflies at openable windows and in the Back Yard (babyz/toys.md#the-flowers-and-the-butterflies)."""

import json
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.kitchen_fridge import frame_image, frames_of
from tools.babyz.nursery_browser import filmstrip_group, toy_class_setting
from tools.babyz.nursery_preview import named_frame
from tools.babyz.page_modules import BUTTERFLY_MODULE, module_script

# InitTempAlpo appends a WindowFrameAndSill record to Area +0x238 for the working window only. Keep its first
# rectangle even where it extends beyond the screen. A visitor starts on either edge and aims for a point on the
# sill (babyz/rooms.md#props-built-on-entry). The points are the same in both layouts.
WINDOWS = {
    "Attic": ((395, 18, 631, 180), ((465, 176), (512, 176), (565, 176))),  # RVA 0x1737-0x18aa
    "Family Room": ((-50, 49, 91, 176), ((43, 176),)),  # RVA 0x2807-0x28f5
    "Playroom": ((927, 47, 1075, 192), ((976, 192),)),  # RVA 0x16f7-0x1809
}
# Kitchen adds two records in this order (RVAs 0x5903–0x5a36 and 0x5b6d–0x5cae). The second covers both
# middle panes but only the middle right window updates its open flag. The left gets no record of its own.
KITCHEN_WINDOWS = (
    ("KITCHEN_FR_WIND", (912, 0, 1075, 145), ((995, 139),)),
    ("KITCHEN_R_WIND", (310, 0, 721, 126), ((550, 125), (590, 125))),
)
# Sprite_BFly_X1::InitToyResources loads \Art\Sprites\Toyz\Bowl_F1\BFly_O1.flm for kind 0 and BFly_Y1.flm for kind 1
# (0x100013d0, strings at 0x1000b5e0 and 0x1000b608), the module's filmstrips BFLY_O1 and BFLY_Y1. The tables at
# 0x1000b124 and 0x1000b11c name the flying and resting groups.
KINDS = ("BFLY_O1", "BFLY_Y1")
GROUPS = ("FlyA", "FlyB", "RestingA", "RestingB")


def butterfly_view(game_dir: Path, room: str, colors: list[str], width: int, height: int) -> tuple[str, str]:
    """The room's butterfly layer and its script. A butterfly at a window has the depth -55,000, below the props' -50,000
    (0x10001809, babyz/rooms.md#the-draw-order-on-the-pages), so the layer lies between the room's picture and its
    props, and the window's frame covers a butterfly but for its glass. Each kind's model holds its flying and resting
    frames, hidden, each at its frame's rectangle."""
    toy = game_dir / "Resource/Toyz/Flowers.toy"
    if (room not in WINDOWS and room not in ("Back Yard", "Kitchen")) or not toy.is_file():
        return "", ""
    module = PeFile(toy)
    models = []
    for kind, name in enumerate(KINDS):
        frames = frames_of(module, name)
        images = "".join(frame_image(frame, colors, f'data-butterfly-frame="{group}" display="none"')
                         for group in GROUPS for frame in filmstrip_group(frames, named_frame(frames, name, group)))
        models.append(f'<g data-butterfly-variety="{kind}" display="none">{images}</g>')
    slug = room.lower().replace(" ", "-")
    view = f'viewBox="0 0 {width} {height}" aria-hidden="true"'
    foreground = f'<svg class="butterflies" data-butterfly-foreground {view}>'
    # Flowers.toy uses its first class for the bowl and its second for both kinds of visitor.
    layer = f'<g id="{slug}-butterflies" data-butterfly-layer="" data-room="{room}"{toy_class_setting(module, 1)}'
    if room in WINDOWS:
        (left, top, right, bottom), sill = WINDOWS[room]
        points = " ".join(f"{x},{y}" for x, y in sill)
        layer += f' data-window="{left},{top},{right},{bottom}" data-sill="{points}"'
    elif room == "Kitchen":
        layer += f" data-windows='{json.dumps(KITCHEN_WINDOWS, separators=(',', ':'))}'"
    if room != "Back Yard":
        svg = f'<svg class="butterflies" {view}>{layer}>{"".join(models)}</g></svg>{foreground}</svg>'
    else:
        # GetIsIndoor of the Back Yard answers false (RVA 0x1310). Its visitors fly in front from the start.
        svg = f'{foreground}{layer}>{"".join(models)}</g></svg>'
    return svg, module_script(BUTTERFLY_MODULE)
