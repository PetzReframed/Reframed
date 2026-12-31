"""The Clothes Closet's tub on the prepared pages: the sit point that a baby let go above it glides to, its front,
which shows the slosh and the drip above the room's image and again over a baby in the tub, its sounds, and the
bubbles that the tub and the bubble suit of a baby lifted out of it blow (babyz/clothing.md#the-bath-on-the-pages)."""
import json
from pathlib import Path

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.babyz.kitchen_fridge import frame_image
from tools.babyz.nursery_browser import BUBBLE_SOUNDS, bubble_layer, filmstrip_group, sound_bank
from tools.babyz.nursery_preview import centering_offset, named_frame, toy_filmstrip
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
# The drip of the tub's dripping: Sprite_Big_Drip::initialize loads \Art\Sprites\Drip\Bigdrip_X1.flm, the filmstrip
# BIGDRIP_X1 of BabyzRez.dll, and pushes its group Drip (BathTub RVA 0x1285-0x1357).
DRIP, DRIP_GROUP = "BIGDRIP_X1", "Drip"


def bathtub_view(game_dir: Path, colors: list[str], layers: list[dict], pose_view: str, width: int, height: int,
                 language: str) -> tuple[str, str, str]:
    """The scene's attributes that name the tub's sit point, the lengths of its slosh groups, its draw rectangle and
    the length of its drip's group, a layer that draws the tub's front, and the tub's sound bank and the listener that
    plays it, when the room's `layers` hold the tub and the pose view the bath's frames.
    Both pictures leave the room image. The back moves under the hand. The front, #bathtub-front, holds each frame of the
    three slosh groups at its place in the room, as bathtub-slosh-<state>-<index>, all but the first SloshSmall frame
    hidden, and, where BabyzRez.dll holds the drip's filmstrip, the hidden group #bathtub-drip of the drip's frames.
    The page shows the frame of the slosh that plays and of the drip that falls (web/babyz/entry-playback.mjs
    drawTubFront).
    Where the installation holds the bubbles' filmstrip and recordings, the layer also holds the room's bubble layer,
    and the scripts the bubbles' sound bank, the listeners that play their pops in this room and the bubble module,
    which blows the tub's and the bubble suit's bubbles (web/babyz/bubbles.mjs)."""
    tub = next((layer for layer in layers if layer["name"] == TUB), None)
    if tub is None or not holds_frames(pose_view, "bath-499-0-"):
        return "", "", ""
    # toy_layer draws the back, then the front. Keep the original Back frame and its initial translation
    # so the hand uses GetHoldMagic in filmstrip coordinates (BathTub RVA 0x16c0).
    back, back_x, back_y = tub["draws"][0][1]
    tub["draws"] = []
    picture = frame_image(back, colors, 'data-toy-frame="Back"')
    left, top, right, bottom = tub["rect"]
    fronts = toy_filmstrip(game_dir, TUB, BATHTUB_FRONT)
    groups = [filmstrip_group(fronts, named_frame(fronts, BATHTUB_FRONT, name)) for name in SLOSH]
    images = []
    for state, group in enumerate(groups):
        # Draw puts the first frame of the state's group 15 pixels below the tub's top-left, and each frame of the
        # group with its lower right corner where the first frame has it (BathTub RVA 0x305d-0x313e).
        corner_x, corner_y = left + group[0]["width"], top + BATHTUB_FRONT_DROP + group[0]["height"]
        for index, frame in enumerate(group):
            attributes = (f'id="bathtub-slosh-{state}-{index}" '
                          f'transform="translate({corner_x - frame["right"]} {corner_y - frame["bottom"]})"')
            images.append(frame_image(frame, colors, attributes + ("" if state == index == 0 else ' display="none"')))
    slosh = ",".join(str(len(group)) for group in groups)
    # Only the water moves with the tub. A drip that already started falls at its own draw point.
    images = [f'<g id="bathtub-water">{"".join(images)}</g>']
    # The tub's update makes its bubbles and its drip in its draw rectangle. The drip's frames lie in a group that
    # puts the middle of the first frame at the origin, each at its own bounds: initialize gives the drip the first
    # frame's bounds and moves their middle to the drip's draw point (AlpoSprite::SetDrawPoint, VA 0x641f9e), and
    # Filmstrip::Update moves each next frame as the filmstrip does (VA 0x4ab497). The page moves #bathtub-drip to the
    # draw point and shows the frame of each update (drawTubFront). Each frame is drawn after the slosh's: the drip is
    # a sprite of its own that Host::AddAlpo puts at the end of the room's list (VA 0x5e669c), and Host::FixZOrder
    # keeps it after the tub, which it overlaps or lies below (VA 0x5e6015).
    tub_attributes = f' data-bathtub-rect="{left},{top},{right},{bottom}"'
    resources = game_dir / "Resource"
    listing, waves = resources / "BabyzRez.dll", resources / "BabyzSnd.dll"
    library = PeFile(listing) if listing.is_file() else None
    if library and any((r.kind, r.name) == ("FLH", DRIP) for r in library.resources):
        frames = decode_legacy_filmstrip(library.get("FLH", DRIP), library.get("FLM", DRIP))["frames"]
        drip = filmstrip_group(frames, named_frame(frames, DRIP, DRIP_GROUP))
        dx, dy = centering_offset(drip[0], (0, 0))
        images.append(f'<g id="bathtub-drip" display="none"><g transform="translate({dx} {dy})">'
                      + "".join(frame_image(frame, colors, f'id="bathtub-drip-{index}" display="none"')
                                for index, frame in enumerate(drip)) + "</g></g>")
        tub_attributes += f' data-bathtub-drip="{len(drip)}"'
    module = PeFile(game_dir / "Resource/Toyz" / f"{TUB}.toy")
    sounds = sound_bank(module, module, language, SOUND_LIST, SOUNDS)
    # The back is the room sprite that sorts. The front follows its guests and the playback draws it
    # over a seated baby too. Keep both pictures available to the camera through their visible groups.
    layer = (f'<svg class="nursery-prop" viewBox="0 0 {width} {height}">'
             f'<g id="bathtub" data-room="{ROOM}" data-unsaved="" data-toy-size="100" role="button" '
             f'tabindex="0" aria-label="Bathtub" aria-pressed="false" transform="translate({back_x} {back_y})" '
             f'style="image-rendering:pixelated;pointer-events:all;cursor:grab;touch-action:none">{picture}</g></svg>'
             f'<svg class="nursery-prop" aria-hidden="true" viewBox="0 0 {width} {height}"><defs>'
             f'<g id="bathtub-front" style="image-rendering:pixelated">{"".join(images)}</g></defs>'
             f'<g id="bathtub-rim"><use href="#bathtub-front"/></g></svg>')
    scripts = f"""<script type="application/json" id="bathtub-audio">{json.dumps(sounds)}</script>
<script>
const bathSounds = JSON.parse(document.getElementById("bathtub-audio").textContent);
document.addEventListener("babyz-bathtub-sound",
                          event => playFoley(bathSounds, event.detail.sound, event.detail.index));
</script>"""
    # A bubble of the tub or the suit pops with the bubbles' list of BabyzRez.dll, whose recordings BabyzSnd.dll holds,
    # as the Bubble Machine's do (Sprite_Bubble::Pop, VA 0x65abd0). The listeners hear this room's scene alone, so that
    # on the house page the Playroom plays its own bubbles.
    if library and waves.is_file():
        bubbles = sound_bank(library, PeFile(waves), language, "SOUNDS_BUBBLE", BUBBLE_SOUNDS)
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
            f' data-bathtub-slosh="{slosh}"{tub_attributes}', layer, scripts)
