"""The Clothes Closet's diaper genie on the prepared pages (babyz/clothing.md#the-diaper-genie-on-the-pages): its two
frames, which the page draws above the room's image, its sounds and the module that opens and shuts it and takes a
dirty diaper."""

import json
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.kitchen_fridge import frame_image, frames_of
from tools.babyz.nursery_browser import sound_bank
from tools.babyz.nursery_inventory import WINDOW_FOLEY_SLOTS
from tools.babyz.nursery_preview import named_frame
from tools.babyz.page_modules import inline_module

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
GENIE = "CHANGEROOM_DIAPER_GENIE"
# DiaperGenie's state 0 shows Closed and state 1 Genie_State1 (Clothes Closet RVA 0x19d5-0x1a08).
FRAMES = ("Closed", "Genie_State1")
# Area_ClothesCloset builds the genie with the room's window sound list (Clothes Closet RVA 0x2c82-0x2d0f, string at
# RVA 0xf7a4). Sprite_Bi_State_Alpo::PlayFoleySound plays slot (rand() >> 2) % 4 of it as the genie opens, foley type 0,
# and 4 + (rand() >> 2) % 3 as it shuts, type 1 (VA 0x659b09, 0x659ad8), the Nursery window's slots.
SOUND_LIST = "SOUNDS_AREA_CLOTHESCLOSET_WINDOW"


def genie_view(room: PeFile, colors: list[str], width: int, height: int, language: str) -> tuple[str, str]:
    """The genie's layer of the scene, shut, and the data block and scripts that follow the page's script, whose
    playFoley they use."""
    frames = frames_of(room, GENIE)
    images = "".join(frame_image(frames[named_frame(frames, GENIE, name)], colors,
                                 f'data-genie-frame="{name}"' + ("" if name == FRAMES[0] else ' display="none"'))
                     for name in FRAMES)
    return genie_layer(images, width, height), genie_scripts(sound_bank(room, room, language, SOUND_LIST,
                                                                        WINDOW_FOLEY_SLOTS))


def genie_layer(images: str, width: int, height: int) -> str:
    """The layer that holds the genie's frames, `images`, in the element that diaper-genie.mjs binds."""
    return (f'<svg class="diaper-genie" viewBox="0 0 {width} {height}"><g id="diaper-genie" role="button" '
            f'tabindex="0" aria-label="Diaper pail" aria-pressed="false" pointer-events="all" cursor="pointer">'
            f'{images}</g></svg>')


def genie_scripts(sounds: dict) -> str:
    """The genie's sound bank, with its open and close slots, the listeners that play them and the genie module."""
    return f"""<script type="application/json" id="diaper-genie-audio">{json.dumps(sounds)}</script>
<script>
const genieSounds = JSON.parse(document.getElementById("diaper-genie-audio").textContent);
document.addEventListener("babyz-diaper-genie-open", () => playFoley(genieSounds, "open"));
document.addEventListener("babyz-diaper-genie-close", () => playFoley(genieSounds, "close"));
</script>{inline_module(WEB / "diaper-genie.mjs")}"""
