"""The Family Room's fireplace on the prepared pages (babyz/rooms.md#the-fireplace): the fire's frames and the
switch's, which the page draws above the room's image, the fire's sounds and the module that lights the fire and puts
it out."""

import json
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.kitchen_fridge import bounds, frame_image, frames_of
from tools.babyz.nursery_browser import filmstrip_group, sound_bank
from tools.babyz.nursery_preview import named_frame
from tools.babyz.page_modules import inline_module

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
FIRE, SWITCH = "FAMILYROOM_FIRE", "FAMILYROOM_FIREPLACE_KEY"
# Area_FamilyRoom::InitTempAlpo starts the fire in FireNormal (Family Room RVA 0x2a1d-0x2a3d). The switch's callback
# pushes FireOn, turn_fire_place_off pushes FireOff and RunUpdate pushes FireA or FireB while the fire burns
# (RVA 0x179c-0x17c5, 0x132e-0x1357, 0x1436-0x1477).
GROUPS = ("FireA", "FireB", "FireOn", "FireOff", "FireNormal")
# Sprite_Bi_State_Alpo::Init takes the rectangle of the switch's Key_State1, the frame that its Draw draws in state 1
# (VA 0x658ba9, 0x659b41).
SWITCH_FRAME = "Key_State1"
# The Family Room binds the fire to Sounds_Area_Familyroom_Fire.txt (RVA 0x2a49-0x2a4e): the fire lighting, the hiss
# that loops while it burns, three crackles, the hiss fading out and three clicks of the switch.
SOUND_LIST = "SOUNDS_AREA_FAMILYROOM_FIRE"
SOUNDS = {"light": range(0, 1), "hiss": range(1, 2), "crackle": range(2, 5), "fade": range(5, 6),
          "switch": range(6, 9)}


def fireplace_view(room: PeFile, colors: list[str], width: int, height: int, language: str) -> tuple[str, str]:
    """The layer of the fire, out in FireNormal, and of the switch, off, then the data block and scripts that follow
    the page's script, whose playFoley they use."""
    frames = frames_of(room, FIRE)
    starts = {name: named_frame(frames, FIRE, name) for name in GROUPS}
    images = "".join(frame_image(frame, colors, f'data-fire-frame="{index}"'
                                 + ("" if index == starts["FireNormal"] else ' display="none"'))
                     for index, frame in enumerate(frames))
    keys = frames_of(room, SWITCH)
    key = keys[named_frame(keys, SWITCH, SWITCH_FRAME)]
    images += frame_image(key, colors, f'data-switch-frame="{SWITCH_FRAME}" display="none"')
    groups = ";".join(f"{name},{start},{len(filmstrip_group(frames, start))}" for name, start in starts.items())
    layer = (f'<svg class="fireplace" id="family-room-fire" viewBox="0 0 {width} {height}" aria-hidden="true" '
             f'data-fire-groups="{groups}" data-switch="{",".join(map(str, bounds(key)))}">{images}</svg>')
    return layer, fireplace_scripts(sound_bank(room, room, language, SOUND_LIST, SOUNDS))


def fireplace_scripts(sounds: dict) -> str:
    """The fire's sound bank, the listeners that play its recordings, the hiss looping, and stop them, and the
    fireplace module."""
    return f"""<script type="application/json" id="fireplace-audio">{json.dumps(sounds)}</script>
<script>
const fireSounds = JSON.parse(document.getElementById("fireplace-audio").textContent);
const fireRecordings = new Set();
let fireHiss = null;
document.addEventListener("babyz-fireplace-sound", event => {{
  const audio = playFoley(fireSounds, event.detail.action, event.detail.index);
  if (!audio) return;
  audio.loop = event.detail.loop;
  fireRecordings.add(audio);
  audio.addEventListener("ended", () => fireRecordings.delete(audio));
  if (audio.loop) fireHiss = audio;
}});
document.addEventListener("babyz-fireplace-hush", () => {{
  fireHiss?.pause();
  fireRecordings.delete(fireHiss);
  fireHiss = null;
}});
document.addEventListener("babyz-fireplace-quiet", () => {{
  for (const audio of fireRecordings) audio.pause();
  fireRecordings.clear();
  fireHiss = null;
}});
</script>{inline_module(WEB / "fireplace.mjs")}"""
