"""The parts of the prepared Kitchen that feed the baby: the high chair's seat, the Milk Bottle the hand carries, the
fullness the page shows, and their sounds and modules (babyz/feeding.md#the-feeding-loop-in-the-browser)."""

import json
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.babyz.care_fields import read_care_fields
from tools.babyz.doll_model import toy_model
from tools.babyz.milk_materials import milk_materials, toy_materials
# The Kitchen page reads the pose view's script sounds through this module.
from tools.babyz.nursery_browser import filmstrip_group, frame_source, script_sounds, sound_bank, toy_banner, toy_class_setting  # noqa: F401
from tools.babyz.nursery_preview import named_frame, resting_3d_toy
from tools.babyz.page_modules import inline_module
from tools.babyz.pose_preview import holds_frames
from tools.babyz.restored_toys import RESTORED_SIPPY_CUPS, RESTORED_SPOONS, available_restored

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
# Sprite_HighChair_X1::GetSitAlignPoint puts the seat 50 pixels above the chair's draw point (VA 0x62c3a0-0x62c3db).
SEAT_RISE = 50
# The hand holds the Milk Bottle at ball 0 (Sprite_Milk::GetHoldPoint, VA 0x6a0001). GetToyDistFromChrzMouth measures
# from ball 3, the ball the Sprite_Milk constructor stores at offset 0x4528 (VA 0x67c553, 0x69fe78), and the suckle
# state hides ball 3 while it runs (VA 0x58adf2-0x58ae1c). The Milk Bottle module's GetIsSuckleable (slot +0x350,
# module RVA 0x14a0) returns true for the floor's goal 34.
BOTTLE_HOLD_BALL, BOTTLE_NIPPLE_BALL = 0, 3
# The reference installation's saved Kitchen holds the Milk Bottle with flavor 5 and medicine -1 (babyz/feeding.md).
BOTTLE_FLAVOR, BOTTLE_MEDICINE = 5, -1
# The Milk Bottle module's PlayFoleySound plays a slot of its own list: 0-2 for a pickup (type 0), 3-5 for a drop
# (types 1 and 4) and 6 for type 5, which the suckle state requests when it ends (module RVA 0x1270-0x1317, jump
# table 0x1330). Type 4 is a floor contact of the bottle's fall, which therefore plays the drop's recordings
# (babyz/kitchen.md#the-fall-of-the-kitchens-toys).
BOTTLE_SOUNDS = {"pickup": range(0, 3), "drop": range(3, 6), "popout": range(6, 7)}
# Sprite_HighChair_X1::PlayFoleySound takes types 5, 0 and 1 for a tray tap, pickup and drop (VA 0x62c1bb).
CHAIR_SOUNDS = {"tray": range(7, 13), "pickup": range(3, 7), "drop": range(3)}
# The Spoon forwards to AlpoSprite::PlayFoleySound. Empty, it has flavor 13. With any of the Kitchen foods
# it takes the default case for flavor 0 or 2 (VA 0x643bf0, 0x643c27, 0x643d2c, 0x643d67). A floor contact, type 4,
# plays the drop's slots in both cases (VA 0x643cca, 0x643e18).
SPOON_SOUNDS = {"pickup": range(39, 42), "drop": range(23, 26), "food": range(26, 28)}
# Both Cracker Box and Cookie Jar initialize their treats with this palette index (RVA 0x1324).
TREAT_COLOR = 184
# Without a save the page starts from the 50 that XBrain::XBrain gives a brain value (VA 0x492f1b) and the zero meal
# time that InitNewBabySprite stores.
FRESH_CARE = (50, 50, 0)
INSTRUCTIONS = (" Release the baby above the high chair to seat it, then carry the Milk Bottle to its mouth and hold "
                "it there to feed it. Release the bottle slowly over the tray to set it down. Lift the baby out "
                "to put it back on the floor. Drag the top of the high chair to move it with its tray and baby.")
SPOON_INSTRUCTIONS = (" Open the food closet under the microwave and drag out a Milk Bottle, the Spoon or a jar or bowl "
                      "of food. Release it slowly over the open closet to put it away. Dip the Spoon into a food set "
                      "down on the floor, then hold it at the seated baby's mouth until the baby bites.")
# The Spoon: the hand holds ball 2 (Sprite_Spoon::GetHoldPoint, VA 0x63d727), GetToyDistFromChrzMouth
# measures from ball 4 (Sprite_Spoon::Sprite_Spoon stores 4 at 0x4528, VA 0x63c5f8) and the dip tests ball 18
# (Sprite_Spoon::RunUpdate, VA 0x63c774). SetFood morphs added-ball group 1, the four food balls 19 to 22, to 100 and
# colors them (VA 0x63e221), and the bite hides balls 5 to 18 until RestoreSpoon (VA 0x59ff67, 0x5a1722).
SPOON_HOLD_BALL, SPOON_MOUTH_BALL, SPOON_DIP_BALL = 2, 4, 18
SPOON_FOOD_BALLS = range(19, 23)
SPOON_BITTEN_BALLS = tuple(range(5, 19))


def draw_point(rect: tuple[int, int, int, int]) -> tuple[int, int]:
    # XSprite::GetDrawPoint halves the rectangle's sums toward zero (VA 0x42c6f7-0x42c718).
    left, top, right, bottom = rect
    return int((left + right) / 2), int((top + bottom) / 2)


def live_toy(name: str, model: dict, *, attr: str | None = None) -> str:
    data = json.dumps(model, separators=(",", ":")).replace("'", "\\u0027").replace("<", "\\u003c")
    ident = f'{attr}=""' if attr else f'id="{name}-live"'
    return f'<g {ident} data-model=\'{data}\' display="none"></g>'


def bottle_view(game_dir: Path, colors: list[str], width: int, height: int, point: tuple[int, int] | None,
                *, live: bool = False) -> str:
    """The Kitchen's first Milk Bottle, also the model for a new one from the food closet or refrigerator."""
    whole = resting_3d_toy(game_dir, colors, "Milk Bottle", point, width, height) if point else None
    return carried_bottle(game_dir, colors, width, height, whole, live=live) if whole else ""


def sippy_cup_views(game_dir: Path, colors: list[str], width: int, height: int, *, live: bool = False) -> str:
    """Hidden models of the three restored sippy cups from BabyzRez.dll for the Kitchen food closet."""
    entries = available_restored(game_dir, tuple((name, kind) for name, (_, kind, _) in RESTORED_SIPPY_CUPS.items()))
    if not entries:
        return ""
    bottle = game_dir / "Resource/Toyz/Milk Bottle.toy"
    class_setting = toy_class_setting(PeFile(bottle)) if bottle.is_file() else ""
    module = PeFile(game_dir / "Resource/BabyzRez.dll") if live else None
    views = []
    center = (width // 2, height // 2)
    for name, kind in entries:
        whole = resting_3d_toy(game_dir, colors, name, center, width, height)
        if not whole or len(whole["points"]) <= BOTTLE_NIPPLE_BALL:
            continue
        suckled = resting_3d_toy(game_dir, colors, name, draw_point(whole["rect"]), width, height,
                                 hidden=(BOTTLE_NIPPLE_BALL,))
        left, top, right, bottom = whole["rect"]
        ox, oy = whole["origin"]
        hold, nipple = whole["points"][BOTTLE_HOLD_BALL], whole["points"][BOTTLE_NIPPLE_BALL]
        drawing = ""
        if live and module is not None:
            lnz_name, _, roll = RESTORED_SIPPY_CUPS[name]
            report = toy_materials(module, colors, lnz_name, name, roll, skeleton="MILK")
            drawing = live_toy(f"bottle-{kind}", toy_model(module, colors, name, report), attr="data-bottle-live")
        views.append(
            f'<svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="{kind}" data-bottle-kind="{kind}" '
            f'data-bottle-model="" role="img"{class_setting} aria-label="{name}" display="none" '
            f'data-hold-ball="{hold[0]},{hold[1]}" data-nipple-ball="{nipple[0]},{nipple[1]}" '
            f'data-suckle="" data-flavor="{BOTTLE_FLAVOR}" data-medicine="{BOTTLE_MEDICINE}" '
            f'transform="translate({ox} {oy})">'
            f'<rect x="{left - ox}" y="{top - oy}" width="{right - left}" height="{bottom - top}" fill="none" '
            f'pointer-events="all" cursor="grab"/><g data-bottle-pose="whole">{whole["shapes"]}</g>'
            f'<g data-bottle-pose="suckled" display="none">{suckled["shapes"]}</g>{drawing}</g></svg>')
    return "".join(views)


def carried_bottle(game_dir: Path, colors: list[str], width: int, height: int, whole: dict, *,
                   live: bool = False, settings: str = "") -> str:
    """The bottle the hand carries and its pose without ball 3. The house shares one live model between rooms."""
    if len(whole["points"]) <= BOTTLE_NIPPLE_BALL:
        raise AssetError("The Milk Bottle model has no ball 3")
    suckled = resting_3d_toy(game_dir, colors, "Milk Bottle", draw_point(whole["rect"]), width, height,
                             hidden=(BOTTLE_NIPPLE_BALL,))
    left, top, right, bottom = whole["rect"]
    ox, oy = whole["origin"]
    hold, nipple = whole["points"][BOTTLE_HOLD_BALL], whole["points"][BOTTLE_NIPPLE_BALL]
    bottle = game_dir / "Resource/Toyz/Milk Bottle.toy"
    if bottle.is_file():
        resource = PeFile(bottle)
        settings += toy_class_setting(resource) + toy_banner(resource)
    drawing = ""
    if live:
        module = PeFile(game_dir / "Resource/BabyzRez.dll")
        drawing = live_toy("bottle", toy_model(module, colors, "Milk Bottle", milk_materials(module, colors)))
    return (f'<svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="{whole["id"]}" role="img"{settings} '
            f'aria-label="Milk Bottle" data-hold-ball="{hold[0]},{hold[1]}" data-nipple-ball="{nipple[0]},{nipple[1]}" '
            f'data-suckle="" data-flavor="{BOTTLE_FLAVOR}" data-medicine="{BOTTLE_MEDICINE}" '
            f'transform="translate({ox} {oy})">'
            # AlpoSprite::RunClicks takes a grab inside the draw rectangle (VA 0x64029f).
            f'<rect x="{left - ox}" y="{top - oy}" width="{right - left}" height="{bottom - top}" fill="none" '
            f'pointer-events="all" cursor="grab"/><g data-bottle-pose="whole">{whole["shapes"]}</g>'
            f'<g data-bottle-pose="suckled" display="none">{suckled["shapes"]}</g>{drawing}</g></svg>')


def _single_spoon_view(game_dir: Path, colors: list[str], width: int, height: int, point: tuple[int, int],
                       foods: dict[str, int], *, name: str = "Spoon", kind: str = "spoon",
                       lnz_name: str = "SPOON", skeleton: str | None = None, live: bool = False) -> str:
    empty = resting_3d_toy(game_dir, colors, name, point, width, height)
    if empty is None:
        return ""
    if len(empty["points"]) <= SPOON_DIP_BALL:
        raise AssetError(f"The {name} model has no ball 18")
    poses = [("empty", empty), ("bitten", resting_3d_toy(game_dir, colors, name, point, width, height,
                                                          hidden=SPOON_BITTEN_BALLS))]
    poses += [(f"full-{food}", resting_3d_toy(game_dir, colors, name, point, width, height, groups=(0, 1),
                                              fills=dict.fromkeys(SPOON_FOOD_BALLS, color)))
              for food, color in [*foods.items(), ("treat", TREAT_COLOR)]]
    left, top, right, bottom = empty["rect"]
    ox, oy = empty["origin"]
    balls = {key: empty["points"][ball] for key, ball in (("hold", SPOON_HOLD_BALL), ("mouth", SPOON_MOUTH_BALL),
                                                           ("dip", SPOON_DIP_BALL))}
    hidden = ' display="none"'
    shapes = "".join(f'<g data-spoon-pose="{pose_name}"{"" if pose_name == "empty" else hidden}>{pose["shapes"]}</g>'
                     for pose_name, pose in poses)
    if live:
        # Group 1 gives all four food balls their positions. The drawing hides them until a dip fills the Spoon.
        module = PeFile(game_dir / "Resource/BabyzRez.dll")
        report = toy_materials(module, colors, lnz_name, name, 0, groups=(0, 1), skeleton=skeleton)
        model = {**toy_model(module, colors, name, report), "foods": {**foods, "cookie": TREAT_COLOR, "cracker": TREAT_COLOR}}
        shapes += live_toy("spoon", model) if kind == "spoon" else live_toy(f"spoon-{kind}", model, attr="data-spoon-live")
    spoon = game_dir / "Resource/Toyz/Spoon.toy"
    settings = ""
    if spoon.is_file():
        resource = PeFile(spoon)
        settings = toy_class_setting(resource) + toy_banner(resource)
    kind_attr = "" if kind == "spoon" else f' data-spoon-kind="{kind}"'
    return (f'<svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="{kind}"{kind_attr} role="img"{settings} '
            f'aria-label="{name}" display="none" data-hold-ball="{balls["hold"][0]},{balls["hold"][1]}" '
            f'data-mouth-ball="{balls["mouth"][0]},{balls["mouth"][1]}" '
            f'data-dip-ball="{balls["dip"][0]},{balls["dip"][1]}" '
            f'data-draw-rect="{left - ox},{top - oy},{right - ox},{bottom - oy}" data-food="" '
            f'transform="translate({ox} {oy})">'
            # AlpoSprite::RunClicks takes a grab inside the draw rectangle (VA 0x64029f).
            f'<rect x="{left - ox}" y="{top - oy}" width="{right - left}" height="{bottom - top}" fill="none" '
            f'pointer-events="all" cursor="grab"/>{shapes}</g></svg>')


def spoon_view(game_dir: Path, colors: list[str], width: int, height: int, point: tuple[int, int],
               foods: dict[str, int], *, live: bool = False) -> str:
    """The Spoon the hand takes from the food closet: hidden until then, with its empty and bitten poses and one full
    pose for each food slug in `foods`, colored with that food's palette index."""
    return _single_spoon_view(game_dir, colors, width, height, point, foods, live=live)


def extra_spoon_views(game_dir: Path, colors: list[str], width: int, height: int, point: tuple[int, int],
                      foods: dict[str, int], *, live: bool = False) -> str:
    """Hidden models of the three restored spoons from BabyzRez.dll for the Kitchen food closet."""
    entries = available_restored(game_dir, tuple((name, kind) for name, (_, kind, _) in RESTORED_SPOONS.items()))
    return "".join(
        _single_spoon_view(game_dir, colors, width, height, point, foods, name=name, kind=kind,
                           lnz_name=RESTORED_SPOONS[name][0], skeleton="SPOON", live=live)
        for name, kind in entries
    )


def stain_view(module: PeFile, colors: list[str], width: int, height: int, foods: dict[str, int]) -> str:
    """Sprite_Stain::InitStain queues a drip followed by its Last frame, or one static splat (0x628044–0x628aa9)."""
    name = "SPLAT_X1"
    if not any(r.kind == "FLH" and r.name == name for r in module.resources):
        return ""
    frames = decode_legacy_filmstrip(module.get("FLH", name), module.get("FLM", name))["frames"]

    def group(label):
        return filmstrip_group(frames, named_frame(frames, name, label))

    variants = [group(f"AnimDrip{i}") + group(f"AnimDrip{i}Last") for i in range(1, 4)]
    variants += [group(f"Splat{i}") for i in range(1, 7)]
    variants += [group(f"FloorSplat{i}") for i in range(1, 3)]
    pictures = {}
    for color in sorted({*foods.values(), TREAT_COLOR}):
        # RemapColor replaces 135 to 144 in sequence (0x628adb, 0x4ad746). Build the palette backwards so
        # an overlapping target picks up its later replacements, too.
        palette = colors.copy()
        for src in reversed(range(135, 145)):
            palette[src] = palette[color + src - 135]
        pictures[color] = [[[frame["left"], frame["top"], frame["width"], frame["height"], frame_source(frame, palette)]
                            for frame in variant] for variant in variants]
    return (f'<svg id="kitchen-stains" class="food-stains" viewBox="0 0 {width} {height}" aria-hidden="true"></svg>'
            f'<script type="application/json" id="food-stain-frames">{json.dumps(pictures, separators=(",", ":"))}</script>')


def portion_views(game_dir: Path, colors: list[str], width: int, height: int, foods: dict[str, int]) -> str:
    """One detached model per food. SetFood colors all five base balls and six additions (VA 0x627bb8)."""
    models = []
    path = game_dir / "Resource/Toyz/Food Blob.toy"
    tip = toy_banner(PeFile(path)) if path.is_file() else ""
    for kind, color in [*foods.items(), ("treat", TREAT_COLOR)]:
        blob = resting_3d_toy(game_dir, colors, "Food Blob", (0, 0), width, height,
                              fills=dict.fromkeys(range(11), color))
        if not blob:
            break
        x, y = blob["origin"]
        left, top, right, bottom = blob["rect"]
        models.append(f'<template data-food-portion="{kind}">'
                      f'<svg class="movable-toy" viewBox="0 0 {width} {height}">'
                      f'<g data-toy-kind="food-blob" data-edible="100" data-food-color="{color}"{tip} transform="translate(0 0)" '
                      f'data-draw-rect="{left - x},{top - y},{right - x},{bottom - y}">'
                      f'<rect data-serving-hit="" x="{left - x}" y="{top - y}" width="{right - left}" '
                      f'height="{bottom - top}" fill="none" pointer-events="none" cursor="grab"/>'
                      f'{blob["shapes"]}</g></svg></template>')
    if not models:
        return ""
    # RunUpdate changes both scales of the same model after it lands. Each serving keeps its own palette index.
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    report = toy_materials(module, colors, "FOODBLOB", "Food Blob", 0)
    model = json.dumps(toy_model(module, colors, "Food Blob", report), separators=(",", ":")).replace("<", "\\u003c")
    return (stain_view(module, colors, width, height, foods) +
            f'<script type="application/json" id="food-blob-live">{model}</script>' + "".join(models))


def scene_attribute(chair: tuple[int, int, int, int] | None, pose_view: str, *, reverse: bool = False) -> str:
    """The reversed tray starts 30 pixels inside the chair, the first 30 outside (FixRects, 0x62df45-0x62e096)."""
    if not chair or not holds_frames(pose_view, "chair-drop-"):
        return ""
    x, y = draw_point(chair)
    left, top, right, _ = chair
    prefix = "second-chair" if reverse else "chair"
    return (f' data-{prefix}-sit="{x},{y - SEAT_RISE}"'
            f' data-{prefix}-tray="{left + (30 if reverse else -30)},{top + 20},{right},{top + 80}"')



def care_output(save: bytes | None = None, initial_fatness: int | None = None) -> str:
    """The meal fields from a save or a fresh baby, with the adoption code's fatness when supplied."""
    if save is None:
        fullness, fatness, meal = FRESH_CARE
        if initial_fatness is not None:
            fatness = initial_fatness
    else:
        care = read_care_fields(save)
        fullness, fatness, meal = care.brains[1], care.brains[2], care.last_meal_time
    return (f'<output id="baby-care" aria-live="polite" data-fullness="{fullness}" data-fatness="{fatness}" '
            f'data-last-meal-time="{meal}"></output>')


def feeding_scripts(game_dir: Path, language: str, *, spoon=False) -> str:
    """The chair, bottle and spoon sounds and the feeding modules. They follow the page's
    script, whose playFoley they use. The feeding's script sounds play through the pose view's listener
    (pose_preview.py SCRIPT_SOUND_LISTENER)."""
    milk = PeFile(game_dir / "Resource/Toyz/Milk Bottle.toy")
    sounds = sound_bank(milk, milk, language, "SOUNDS_MILK_X1", BOTTLE_SOUNDS)
    chair = PeFile(game_dir / "Resource/Toyz/High Chair.toy")
    tray = sound_bank(chair, chair, language, "SOUNDS_HIGHCHAIR_X1", CHAIR_SOUNDS)
    blob = game_dir / "Resource/Toyz/Food Blob.toy"
    portions = {}
    if blob.is_file():
        module = PeFile(blob)
        portions = sound_bank(module, module, language, "SOUNDS_FOODBLOB_X1",
                              {"grab": range(3), "splat": range(3, 9)})
    waves = game_dir / "Resource/BabyzSnd.dll"
    spoon_sounds = (sound_bank(PeFile(game_dir / "Resource/BabyzRez.dll"), PeFile(waves), language, "SOUNDS_GLOBAL",
                               SPOON_SOUNDS) if spoon and waves.is_file() else {})
    modules = "".join(inline_module(WEB / name) for name in ("milk-bottle.mjs", "spoon.mjs", "meals.mjs"))
    return f"""<script type="application/json" id="bottle-audio">{json.dumps(sounds)}</script>
<script type="application/json" id="chair-audio">{json.dumps(tray)}</script>
<script type="application/json" id="portion-audio">{json.dumps(portions)}</script>
<script type="application/json" id="spoon-audio">{json.dumps(spoon_sounds)}</script>
<script>
const bottleSounds = JSON.parse(document.getElementById("bottle-audio").textContent);
const chairSounds = JSON.parse(document.getElementById("chair-audio").textContent);
const portionSounds = JSON.parse(document.getElementById("portion-audio").textContent);
const spoonSounds = JSON.parse(document.getElementById("spoon-audio").textContent);
document.addEventListener("babyz-spoon-sound", event => playFoley(spoonSounds, event.detail));
document.addEventListener("babyz-chair-tray", () => playFoley(chairSounds, "tray"));
document.addEventListener("babyz-chair-pickup", () => playFoley(chairSounds, "pickup"));
document.addEventListener("babyz-chair-drop-sound", () => playFoley(chairSounds, "drop"));
document.addEventListener("babyz-food-grab", () => playFoley(portionSounds, "grab"));
document.addEventListener("babyz-food-splat", () => playFoley(portionSounds, "splat"));
document.addEventListener("babyz-milk-bottle-pickup", () => playFoley(bottleSounds, "pickup"));
document.addEventListener("babyz-milk-bottle-drop", () => playFoley(bottleSounds, "drop"));
document.addEventListener("babyz-milk-bottle-contact", () => playFoley(bottleSounds, "drop"));
document.addEventListener("babyz-suckle-end", () => playFoley(bottleSounds, "popout", 0));
</script>{modules}"""
