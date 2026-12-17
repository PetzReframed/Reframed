"""The Clothes Closet's tub on the prepared pages: the sit point that a baby let go above it glides to, its front,
which the page draws again over a baby in the tub, its sounds, and the bubbles of the bubble suit that a baby lifted
out of it wears (babyz/clothing.md#the-bath-on-the-pages)."""
import json
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.kitchen_fridge import frame_image
from tools.babyz.nursery_browser import BUBBLE_SOUNDS, bubble_layer, filmstrip_group, sound_bank
from tools.babyz.nursery_preview import named_frame, toy_filmstrip
from tools.babyz.pose_preview import holds_frames
from tools.babyz.room_preview import BATHTUB_FRONT, BATHTUB_FRONT_DROP

TUB = "BathTub"
# The room the tub stands in, whose scene the bubble suit's bubbles pop in.
ROOM = "Clothes Closet"
# Sprite_BathTub_X1::GetSitAlignPoint gives the tub's draw point, the middle of its draw rectangle, 10 pixels lower
# (BathTub RVA 0x2b40, XSprite::GetDrawPoint VA 0x42c6e0).
SEAT_DROP = 10
# Sprite_BathTub_X1::Draw shows SloshSmall in slosh state 0, SloshInMid in state 1 and SloshBig in state 2, and stops
# the slosh once its count passes the group's number of frames (BathTub RVA 0x2fb0-0x305b).
SLOSH = ("SloshSmall", "SloshInMid", "SloshBig")
# The tub's own list: two hand splashes, two splashes and five sounds of moving water (PlayHandSplashSound,
# PlaySplashSound and PlayWaterMoveSound, BathTub RVA 0x2040, 0x2080, 0x20f0).
SOUND_LIST = "SOUNDS_BATHTUB_X1"
SOUNDS = {"hand": range(0, 2), "splash": range(2, 4), "water": range(4, 9)}


def bathtub_view(game_dir: Path, colors: list[str], layers: list[dict], pose_view: str, width: int, height: int,
                 language: str) -> tuple[str, str, str]:
    """The scene's attributes that name the tub's sit point and the lengths of its slosh groups, a layer that defines
    the tub's front as #bathtub-front in the room's coordinates, and the tub's sound bank and the listener that plays
    it, when the room's `layers` hold the tub and the pose view the bath's frames.
    The room's picture keeps the tub with its front, the first SloshSmall frame 15 pixels below the tub's top-left
    (tools/babyz/room_preview.py toy_layer). Defined in <defs>, the front is no sprite of the layer for the camera or
    the draw order (web/babyz/camera.mjs, web/babyz/draw-order.mjs).
    Where the installation holds the bubbles' filmstrip and recordings, the layer also holds the room's bubble layer,
    and the scripts the bubbles' sound bank, the listeners that play their pops in this room and the bubble module,
    which blows the bubble suit's bubbles (web/babyz/bubbles.mjs)."""
    tub = next((layer for layer in layers if layer["name"] == TUB), None)
    if tub is None or not holds_frames(pose_view, "bath-499-0-"):
        return "", "", ""
    left, top, right, bottom = tub["rect"]
    fronts = toy_filmstrip(game_dir, TUB, BATHTUB_FRONT)
    front = fronts[named_frame(fronts, BATHTUB_FRONT, "SloshSmall")]
    image = frame_image(front, colors, f'transform="translate({left - front["left"]} '
                                       f'{top + BATHTUB_FRONT_DROP - front["top"]})"')
    slosh = ",".join(str(len(filmstrip_group(fronts, named_frame(fronts, BATHTUB_FRONT, name)))) for name in SLOSH)
    module = PeFile(game_dir / "Resource/Toyz" / f"{TUB}.toy")
    sounds = sound_bank(module, module, language, SOUND_LIST, SOUNDS)
    layer = (f'<svg class="nursery-prop" aria-hidden="true" viewBox="0 0 {width} {height}"><defs>'
             f'<g id="bathtub-front" style="image-rendering:pixelated">{image}</g></defs></svg>')
    scripts = f"""<script type="application/json" id="bathtub-audio">{json.dumps(sounds)}</script>
<script>
const bathSounds = JSON.parse(document.getElementById("bathtub-audio").textContent);
document.addEventListener("babyz-bathtub-sound",
                          event => playFoley(bathSounds, event.detail.sound, event.detail.index));
</script>"""
    # A bubble of the suit pops with the bubbles' list of BabyzRez.dll, whose recordings BabyzSnd.dll holds, as the
    # Bubble Machine's do (Sprite_Bubble::Pop, VA 0x65abd0). The listeners hear this room's scene alone, so that on
    # the house page the Playroom plays its own bubbles.
    resources = game_dir / "Resource"
    listing, waves = resources / "BabyzRez.dll", resources / "BabyzSnd.dll"
    if listing.is_file() and waves.is_file():
        bubbles = sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_BUBBLE", BUBBLE_SOUNDS)
        blower = Path(__file__).resolve().parents[2] / "web/babyz/bubbles.mjs"
        layer += "\n" + bubble_layer(game_dir, ROOM, width, height, colors)
        scripts += f"""
<script type="application/json" id="bubble-suit-audio">{json.dumps(bubbles)}</script>
<script>
{{
  const suitScene = document.querySelector('.scene[data-room="{ROOM}"]');
  const suitSounds = JSON.parse(document.getElementById("bubble-suit-audio").textContent);
  suitScene.addEventListener("babyz-bubble-small-pop", () => playFoley(suitSounds, "smallPop"));
  suitScene.addEventListener("babyz-bubble-pop", () => playFoley(suitSounds, "pop"));
}}
</script>
<script type="module">{blower.read_text(encoding="utf-8")}</script>"""
    return (f' data-bathtub="{int((left + right) / 2)},{int((top + bottom) / 2) + SEAT_DROP}"'
            f' data-bathtub-slosh="{slosh}"', layer, scripts)
