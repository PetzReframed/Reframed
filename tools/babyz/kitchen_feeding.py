"""The parts of the prepared Kitchen that feed the baby: the high chair's seat, the Milk Bottle the hand carries, the
fullness the page shows, and their sounds and modules (babyz/feeding.md#the-feeding-loop-in-the-browser)."""

import json
from pathlib import Path
import re

from server.petz.assets import AssetError, PeFile
from tools.babyz.care_fields import read_care_fields
from tools.babyz.nursery_browser import sound_bank
from tools.babyz.nursery_preview import resting_3d_toy

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
# Sprite_HighChair_X1::GetSitAlignPoint puts the seat 50 pixels above the chair's draw point (VA 0x62c3a0-0x62c3db).
SEAT_RISE = 50
# The hand holds the Milk Bottle at ball 0 (Sprite_Milk::GetHoldPoint, VA 0x6a0001). GetToyDistFromChrzMouth measures
# from ball 3, the ball the Sprite_Milk constructor stores at offset 0x4528 (VA 0x67c553, 0x69fe78), and the suckle
# state hides ball 3 while it runs (VA 0x58adf2-0x58ae1c).
BOTTLE_HOLD_BALL, BOTTLE_NIPPLE_BALL = 0, 3
# The reference installation's saved Kitchen holds the Milk Bottle with flavor 5 and medicine -1 (babyz/feeding.md).
BOTTLE_FLAVOR, BOTTLE_MEDICINE = 5, -1
# The Milk Bottle module's PlayFoleySound plays a slot of its own list: 0-2 for a pickup (type 0), 3-5 for a drop
# (types 1 and 4) and 6 for type 5, which the suckle state requests when it ends (module RVA 0x1270-0x1317, jump
# table 0x1330).
BOTTLE_SOUNDS = {"pickup": range(0, 3), "drop": range(3, 6), "popout": range(6, 7)}
# Without a save the page starts from the 50 that XBrain::XBrain gives a brain value (VA 0x492f1b) and the zero meal
# time that InitNewBabySprite stores.
FRESH_CARE = (50, 50, 0)
INSTRUCTIONS = (" Release the baby above the high chair to seat it, then carry the Milk Bottle to its mouth and hold "
                "it there to feed it. Lift the baby out to put it back on the floor.")


def draw_point(rect: tuple[int, int, int, int]) -> tuple[int, int]:
    # XSprite::GetDrawPoint halves the rectangle's sums toward zero (VA 0x42c6f7-0x42c718).
    left, top, right, bottom = rect
    return int((left + right) / 2), int((top + bottom) / 2)


def chair_seat(layers: list[dict]) -> tuple[int, int] | None:
    chair = next((layer for layer in layers if layer["name"] == "High Chair"), None)
    if chair is None:
        return None
    x, y = draw_point(chair["rect"])
    return x, y - SEAT_RISE


def bottle_view(game_dir: Path, colors: list[str], width: int, height: int, point: tuple[int, int] | None) -> str:
    """The Milk Bottle the hand carries: the whole bottle and the bottle without ball 3, at its first-fill point."""
    whole = resting_3d_toy(game_dir, colors, "Milk Bottle", point, width, height) if point else None
    if whole is None:
        return ""
    if len(whole["points"]) <= BOTTLE_NIPPLE_BALL:
        raise AssetError("The Milk Bottle model has no ball 3")
    suckled = resting_3d_toy(game_dir, colors, "Milk Bottle", point, width, height, hidden=(BOTTLE_NIPPLE_BALL,))
    left, top, right, bottom = whole["rect"]
    ox, oy = whole["origin"]
    hold, nipple = whole["points"][BOTTLE_HOLD_BALL], whole["points"][BOTTLE_NIPPLE_BALL]
    return (f'<svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="milk-bottle" role="img" '
            f'aria-label="Milk Bottle" data-hold-ball="{hold[0]},{hold[1]}" data-nipple-ball="{nipple[0]},{nipple[1]}" '
            f'data-flavor="{BOTTLE_FLAVOR}" data-medicine="{BOTTLE_MEDICINE}" transform="translate({ox} {oy})">'
            # AlpoSprite::RunClicks takes a grab inside the draw rectangle (VA 0x64029f).
            f'<rect x="{left - ox}" y="{top - oy}" width="{right - left}" height="{bottom - top}" fill="none" '
            f'pointer-events="all" cursor="grab"/><g data-bottle-pose="whole">{whole["shapes"]}</g>'
            f'<g data-bottle-pose="suckled" display="none">{suckled["shapes"]}</g></g></svg>')


def scene_attribute(seat: tuple[int, int] | None, pose_view: str) -> str:
    """The scene's seat, when the pose view holds the chair's frames."""
    return f' data-chair-sit="{seat[0]},{seat[1]}"' if seat and 'id="chair-drop-0"' in pose_view else ""


def script_sounds(pose_view: str) -> list[tuple[int, ...]]:
    """The slot lists of the soundPlay commands that the pose view's frames play."""
    return sorted({tuple(map(int, slots.split(","))) for slots in re.findall(r' data-sound="([^"]+)"', pose_view)})


def care_output(save: bytes | None = None) -> str:
    """The fullness, fatness and time of the last meal the meals start from, those of `save` when one is given."""
    if save is None:
        fullness, fatness, meal = FRESH_CARE
    else:
        care = read_care_fields(save)
        fullness, fatness, meal = care.brains[1], care.brains[2], care.last_meal_time
    return (f'<output id="baby-care" aria-live="polite" data-fullness="{fullness}" data-fatness="{fatness}" '
            f'data-last-meal-time="{meal}"></output>')


def feeding_scripts(game_dir: Path, language: str) -> str:
    """The bottle's sounds, the listeners that play the feeding's sounds, and the bottle and meal modules. They follow
    the page's script, whose playFoley and heldSounds they use."""
    milk = PeFile(game_dir / "Resource/Toyz/Milk Bottle.toy")
    sounds = sound_bank(milk, milk, language, "SOUNDS_MILK_X1", BOTTLE_SOUNDS)
    modules = "".join(f'<script type="module">{(WEB / name).read_text(encoding="utf-8")}</script>'
                      for name in ("milk-bottle.mjs", "meals.mjs"))
    return f"""<script type="application/json" id="bottle-audio">{json.dumps(sounds)}</script>
<script>
const bottleSounds = JSON.parse(document.getElementById("bottle-audio").textContent);
document.addEventListener("babyz-script-sound", event => playFoley(heldSounds.script ?? {{}}, event.detail));
document.addEventListener("babyz-milk-bottle-pickup", () => playFoley(bottleSounds, "pickup"));
document.addEventListener("babyz-milk-bottle-drop", () => playFoley(bottleSounds, "drop"));
document.addEventListener("babyz-suckle-end", () => playFoley(bottleSounds, "popout", 0));
</script>{modules}"""
