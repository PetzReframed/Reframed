"""The Kitchen's four cabinets, their doors and slots, and the foods the hand takes out, sets down and puts back
(babyz/kitchen.md#the-refrigerator)."""

import json
from pathlib import Path

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.ui_assets import sprite_png
from tools.babyz.kitchen_preview import draw_layers
from tools.babyz.nursery_browser import filmstrip_group, frame_source, image_source, sound_bank, toy_banner, toy_class_setting
from tools.babyz.nursery_preview import draw_frame, named_frame
from tools.babyz.page_modules import inline_source
from tools.babyz.petz_shared_toys import petz_frames_of
from tools.babyz.restored_toys import thumbnail_frame

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
DOOR, CABINET = "KITCHEN_FRIDGE", "KITCHEN_FRIDGE_CABINET"
FREEZER = "KITCHEN_FREEZER_CABINET"
# Area_Kitchen::InitTempAlpo builds the refrigerator's SpriteCabinet with three slots to a row and three rows. Each
# slot's left, top, right and bottom edges count from the top-left of the EntireArea frame (Kitchen RVA 0x6590-0x6713,
# constructor call 0x67a8). The last argument gives each row's frame offset from AwayA (RVA 0x657e-0x6595).
COLUMNS = 3
SLOT_EDGES = tuple(zip((76, 137, 207, 79, 140, 210, 85, 145, 215), (20, 20, 19, 112, 110, 108, 208, 204, 200),
                       (136, 206, 268, 139, 209, 271, 144, 214, 278), (92, 91, 90, 183, 181, 179, 275, 271, 267)))
ROW_FRAMES = (1, 2, 2)
# The freezer has one row of three, initially empty (Kitchen RVA 0x641d–0x651b). Its row offset is zero.
# In browser storage its slots follow the refrigerator's nine, so earlier shelf numbers stay the same.
FREEZER_SLOT_EDGES = ((67, 3, 129, 77), (130, 3, 200, 77), (201, 3, 267, 77))
# The left and middle cabinets each have one slot, with row offset 2 (Kitchen RVAs 0x680f and 0x6917).
# Their initialization numbers 1 and 2 select the Medicine Bottle and Sponge (Babyz.exe VA 0x65c623, 0x65c6f6).
WALL_CABINETS = (("left", "L", (40, 26, 110, 128), "Medicine Bottle"),
                 ("middle", "M", (120, 55, 222, 125), "Sponge"))
# initfill_contained_sprites(0) fills the refrigerator on a first visit (Babyz.exe VA 0x65c44c).
FIRST_CONTENTS = ((0, "Milk Bottle"), (2, "Veggies Food Bowl"), (4, "Banana Food Jar"), (5, "Carrot Food Jar"))
# The filmstrip each module's string 1002 names. ToySprite::InitToyResources and its Sprite_Food_Container
# counterpart load "<name>.flm" and "<name>_Away.flm" (VA 0x6791ac, 0x69d990), and the cabinet draws a stored toy from
# the second.
FILMSTRIPS = {"Milk Bottle": "MILK_X1", "Veggies Food Bowl": "FOODBOWL_X3", "Banana Food Jar": "JAR_X1",
              "Carrot Food Jar": "JAR_X2", "Peas Food Jar": "JAR_X3", "Bowl of Meat With Gravy": "FOODBOWL_X2",
              "Oatmeal Food Bowl": "FOODBOWL_X1"}
# The foods the hand takes out of the refrigerator or the food closet are Sprite_Food_Container toys. Each module's
# PlayFoleySound plays a pickup (type 0) and a drop (type 1) from these slots of its own list (module RVA 0x1450).
# Their flavor, adjective 7, is the one each module's InitToyExtraCode gives a new toy (module RVA 0x115d in the bowls,
# 0x115e in the jars), which the reference installation's saved refrigerator also holds
# (babyz/feeding.md#what-a-meal-changes).
FOODS = {"Veggies Food Bowl": ({"pickup": range(8, 12), "drop": range(0, 8)}, 2),
         "Banana Food Jar": ({"pickup": range(6, 10), "drop": range(0, 6)}, 0),
         "Carrot Food Jar": ({"pickup": range(6, 10), "drop": range(0, 6)}, 0),
         "Peas Food Jar": ({"pickup": range(6, 10), "drop": range(0, 6)}, 0),
         "Bowl of Meat With Gravy": ({"pickup": range(8, 12), "drop": range(0, 8)}, 2),
         "Oatmeal Food Bowl": ({"pickup": range(8, 12), "drop": range(0, 8)}, 2)}
# Their GetHoldMagic gives (300, 300) (module RVA 0x16d0), the filmstrip point AlpoSprite::GetHoldPoint puts at the
# hand (VA 0x642140).
HOLD_MAGIC = (300, 300)
# A container nothing has been taken from shows level 0 of each group (get_food_level_comment_string, VA 0x69dd31):
# Grabbed0 in the hand, then Dropped0 and Resting0 once released.
FOOD_GROUPS = (("grabbed", "Grabbed0"), ("dropped", "Dropped0"), ("resting", "Resting0"))
# The spoon's portions raise the level (1 up to five taken, 2 up to eight, 3 beyond), and each portion plays the Eating
# group of the level below (VA 0x69dd4f-0x69de20, on_new_food_level VA 0x69de46). A filmstrip without one of these
# keeps the frame it shows, as PushGroup is skipped for a missing comment.
LEVEL_GROUPS = (*((f"{group}-{level}", f"{comment}{level}") for level in (1, 2, 3)
                  for group, comment in (("grabbed", "Grabbed"), ("dropped", "Dropped"), ("resting", "Resting"))),
                *((f"eating-{level}", f"Eating{level}") for level in (0, 1, 2)))
# Each food module's GetSprite stores a capacity of 10 portions at 0x455c (module RVA 0x1530, called at 0x1653).
CAPACITY = 10
# The spoon's dip requests foley type 5, which each module's PlayFoleySound plays from slot 10 + (rand >> 2) % 3 of a
# jar's list or 12 + (rand >> 2) % 3 of the bowl's (module RVA 0x1484-0x14b0).
FOOD_DIP_SOUNDS = {"Veggies Food Bowl": range(12, 15), "Banana Food Jar": range(10, 13),
                   "Carrot Food Jar": range(10, 13), "Peas Food Jar": range(10, 13),
                   "Bowl of Meat With Gravy": range(12, 15), "Oatmeal Food Bowl": range(12, 15)}
# A floor contact of a food's fall requests foley type 4, which each module's PlayFoleySound passes on to
# AlpoSprite::PlayFoleySound (module RVA 0x146e-0x1476). Its default case, which the foods' flavors 0 and 2 take, plays
# global slot 26 + (rand >> 2) % 2 (VA 0x643e18-0x643e4e, babyz/kitchen.md#the-fall-of-the-kitchens-toys).
FOOD_CONTACT_SOUNDS = {"contact": range(26, 28)}
# The palette index each module's InitToyExtraCode stores at 0x3da4 (module RVA 0x125b in the bowls, 0x1267 in the
# jars), which SetFood gives the spoon's food balls.
FOOD_COLORS = {"Veggies Food Bowl": 138, "Banana Food Jar": 160, "Carrot Food Jar": 209, "Peas Food Jar": 152,
               "Bowl of Meat With Gravy": 199, "Oatmeal Food Bowl": 192}
# Sprite_Bi_State_Alpo::PlayFoleySound plays slot (rand >> 2) % 4 for type 0 and 4 + (rand >> 2) % 3 for type 1
# (VA 0x659ab3). The door requests type 0 when it opens and type 1 when it shuts (Kitchen RVA 0x2540-0x2546,
# 0x2435-0x243b).
DOOR_SOUNDS = {"open": range(0, 4), "close": range(4, 7)}
# Area_Kitchen::RunUpdate uses the room's own sound list for the compressor (Kitchen RVA 0x4540–0x4735).
COMPRESSOR_SOUNDS = {"start": [259], "hum": [260], "stop": [261]}
MICROWAVE_SOUNDS = {"beep": [0], "close": [1, 2], "hum": [3], "off": [4], "on": [5], "open": [6, 7, 8]}


def frames_of(module: PeFile, name: str) -> list[dict]:
    petz_frames = petz_frames_of(module, name)
    if petz_frames is not None:
        return petz_frames
    return decode_legacy_filmstrip(module.get("FLH", name), module.get("FLM", name))["frames"]


def bounds(frame: dict) -> tuple[int, int, int, int]:
    return frame["left"], frame["top"], frame["right"], frame["bottom"]


def door_regions(rect: tuple[int, int, int, int], *, freezer: bool = False):
    """Where a press opens the shut door, and the two strips where one shuts the open door."""
    left, top, right, bottom = rect
    # Kitchen_Fridge::RunClicks: shut, from the right edge plus three quarters of (left - right), truncated, to the
    # right edge (Kitchen RVA 0x24a6-0x24fd). Open, the left and the right seventh, (right - left) / 7 truncated
    # (RVA 0x2304-0x23c4). Kitchen_Freezer::RunClicks opens over the last four fifths and closes over the same
    # sevenths (RVAs 0x1f26, 0x1dc2).
    start = int((left - right) * 4 / 5) if freezer else int((left - right) * 3 / 4)
    opening = (right + start, top, right, bottom)
    seventh = int((right - left) / 7)
    return opening, ((left, top, left + seventh, bottom), (right - seventh, top, right, bottom))


def slot_rects(area: dict, edges=SLOT_EDGES) -> list[tuple[int, int, int, int]]:
    """SpriteContainer::FixRects adds each slot's edges to EntireArea's top-left (VA 0x6655fc-0x6657c5)."""
    return [(area["left"] + left, area["top"] + top, area["left"] + right, area["top"] + bottom)
            for left, top, right, bottom in edges]


def away_place(frames: list[dict], slot: int, rect: tuple[int, int, int, int]) -> tuple[int, int, int]:
    """The frame a stored toy shows in a slot and the offset that puts it there."""
    # SpriteCabinet::Draw takes AwayA plus the row's offset, at most the last frame. With justification 1 it puts the
    # frame's bottom on the slot's bottom and its middle on the slot's, both halved toward zero (VA 0x65cf55-0x65d134).
    if slot < len(SLOT_EDGES):
        offset = ROW_FRAMES[slot // COLUMNS]
    else:
        offset = 0 if slot < len(SLOT_EDGES) + len(FREEZER_SLOT_EDGES) else 2
    index = min(named_frame(frames, "away filmstrip", "AwayA") + offset, len(frames) - 1)
    frame = frames[index]
    left, _, right, bottom = rect
    return index, int((left + right) / 2) - int((frame["left"] + frame["right"]) / 2), bottom - frame["bottom"]


def frame_image(frame: dict, colors: list[str], attributes: str) -> str:
    """An SVG image of one filmstrip frame at its own bounds."""
    w, h = frame["width"], frame["height"]
    src = frame_source(frame, colors)
    return f'<image {attributes} x="{frame["left"]}" y="{frame["top"]}" width="{w}" height="{h}" href="{src}"/>'


def layers_image(layers: list[dict], colors: list[str], width: int, height: int, attributes: str = "") -> str:
    """The layers drawn in order, cut to the part of the room they cover and scaled with the scene. Layers outside
    the room give no image."""
    left, top = max(0, min(layer["rect"][0] for layer in layers)), max(0, min(layer["rect"][1] for layer in layers))
    right = min(width, max(layer["rect"][2] for layer in layers))
    bottom = min(height, max(layer["rect"][3] for layer in layers))
    w, h = right - left, bottom - top
    if w <= 0 or h <= 0:
        return ""
    canvas = [None] * (width * height)
    draw_layers(canvas, width, height, layers)
    pixels = [canvas[(top + y) * width + left + x] for y in range(h) for x in range(w)]
    style = f"left:{100 * left / width}%;top:{100 * top / height}%;width:{100 * w / width}%;height:{100 * h / height}%"
    src = image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))
    return f'<img{attributes} style="{style}" src="{src}" alt="">'


def slug(toy: str) -> str:
    return toy.lower().replace(" ", "-")


def rect_list(rects) -> str:
    return ";".join(",".join(map(str, rect)) for rect in rects)


def stored_toys(game_dir: Path, colors: list[str], slots: list[tuple[int, int, int, int]]):
    """The first contents in their slots, and the foods among them that the hand takes out. A toy whose module is
    missing is left out, as Host::InitFillToyz leaves out a first-fill toy."""
    stored, foods = [], []
    for slot, toy in FIRST_CONTENTS:
        path = game_dir / "Resource/Toyz" / f"{toy}.toy"
        if not path.is_file():
            continue
        module = PeFile(path)
        name = FILMSTRIPS[toy]
        away = frames_of(module, name + "_AWAY")
        places = [away_place(away, index, rect) for index, rect in enumerate(slots)]
        food = toy in FOODS
        # Both food and bottles can move to another row. Keep each shelf frame once.
        shown = sorted({index for index, _, _ in places})
        images = "".join(frame_image(away[index], colors, f'data-away-frame="{index}"' +
                                     ("" if index == places[slot][0] else ' display="none"')) for index in shown)
        _, dx, dy = places[slot]
        data = f' data-food="{slug(toy)}"' if food else ""
        data += f' data-places="{json.dumps(places, separators=(",", ":"))}"'
        stored.append(f'<g data-stored="{slug(toy)}" data-slot="{slot}"{data} transform="translate({dx} {dy})">'
                      f'{images}</g>')
        if food:
            foods.append((toy, module, name))
    return stored, foods


def food_view(toy: str, module: PeFile, name: str, colors: list[str], width: int, height: int, model: str = "") -> str:
    """A food out of the refrigerator: hidden until the hand takes it, then carried at its hold magic. With `model`,
    the markup of its stored frames, the food is a model the food closet copies (food_models)."""
    frames = frames_of(module, name)
    comments = {frame["name"] for frame in frames}
    groups = (*FOOD_GROUPS, *((group, comment) for group, comment in LEVEL_GROUPS if comment in comments))
    images = "".join(frame_image(frame, colors, f'data-food-frame="{group}" display="none"')
                     for group, comment in groups
                     for frame in filmstrip_group(frames, named_frame(frames, name, comment)))
    left, top, right, bottom = bounds(frames[named_frame(frames, name, "Resting0")])
    _, flavor = FOODS[toy]
    marked = ' data-food-model=""' if model else ""
    # AlpoSprite::RunClicks takes a grab inside the draw rectangle (VA 0x64029f).
    return (f'<svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="{slug(toy)}" role="img" '
            f'aria-label="{toy}" data-hold-magic="{HOLD_MAGIC[0]},{HOLD_MAGIC[1]}" data-flavor="{flavor}" '
            f'data-capacity="{CAPACITY}" data-taken="0" data-food-kind="{slug(toy)}"{marked} display="none" '
            f'transform="translate(0 0)"{toy_class_setting(module)}{toy_banner(module)}>'
            f'<rect x="{left}" y="{top}" width="{right - left}" '
            f'height="{bottom - top}" fill="none" pointer-events="all" cursor="grab"/>{images}</g>{model}</svg>')


def cabinet_model(game_dir: Path, toy: str, colors: list[str], slots: list) -> str:
    """A shelf copy uses the Away strip. On pickup the room's hand uses the toy's ordinary drawing."""
    # The closet reader shares the frame helpers in this module.
    from tools.babyz.closet import module_string
    module = PeFile(game_dir / "Resource/Toyz" / f"{toy}.toy")
    away = frames_of(module, module_string(module, 1002).upper() + "_AWAY")
    return shelf_picture(away, colors, slots, f'data-caseable="{slug(toy)}"')


def shelf_picture(away: list, colors: list[str], slots: list, attributes: str) -> str:
    places = [away_place(away, index, rect) for index, rect in enumerate(slots)]
    images = "".join(frame_image(away[index], colors, f'data-away-frame="{index}"')
                     for index in sorted({index for index, _, _ in places}))
    return (f'<g {attributes} data-places="{json.dumps(places, separators=(",", ":"))}">'
            f'{images}</g>')


def food_colors(game_dir: Path) -> dict:
    """The spoon's colors for the installed foods, including the food closet's."""
    return {slug(toy): FOOD_COLORS[toy] for toy in FOODS if (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file()}


def steam_view(library: PeFile, colors: list[str]) -> str:
    """SteamSprite uses one shared filmstrip for the start, loop and finish (Babyz.exe VA 0x678778)."""
    if not any(r.kind == "FLH" and r.name == "STEAMLINES" for r in library.resources):
        return ""
    frames = frames_of(library, "STEAMLINES")
    groups = []
    for name in ("Start", "Loop", "Stop"):
        for frame in filmstrip_group(frames, named_frame(frames, "STEAMLINES", name)):
            groups.append(frame_image(frame, colors, f'data-steam-frame="{name}" pointer-events="none"'))
    return f'<g data-steam-lines="">{"".join(groups)}</g>'


def microwave_view(frames: list[dict], colors: list[str]) -> str:
    """Kitchen_Microwave::Draw puts the food behind the door and in front of the light (RVA 0x3a20–0x3c48)."""
    parts = {frame["name"]: frame for frame in frames}
    rect = bounds(parts["MWave_Entire"])

    def picture(name, dx):
        frame = parts["MWave_" + name]
        x, y = rect[0] + dx - frame["left"], rect[1] + 8 - frame["top"]
        hidden = ' display="none"' if name != "Closed" else ""
        return frame_image(frame, colors, f'data-oven-frame="{name}" transform="translate({x} {y})"{hidden}')

    return (f'<g data-microwave="{rect_list([rect])}" data-mode="off">{picture("On", 37)}'
            f'<g data-oven-food=""></g>{picture("Open", 4)}{picture("Closed", 37)}</g>')


def fridge_view(game_dir: Path, room: PeFile, colors: list[str], width: int, height: int, language: str,
                cabinet: dict, freezer: dict, *, walls=(), caseable=(), microwave=(), visitors=(),
                restored_bottles=(), restored_spoons=()) -> dict:
    """The doors, their shelf places, the stored and movable foods, and the recordings of the doors and foods."""
    frames = frames_of(room, CABINET)
    area = frames[named_frame(frames, CABINET, "EntireArea")]
    door = frames_of(room, DOOR)
    # The door's rectangle is the bounds of its Fridge_State1 frame (Sprite_Bi_State_Alpo::Init,
    # VA 0x658d11-0x658dde).
    opening, closing = door_regions(bounds(door[named_frame(door, DOOR, "Fridge_State1")]))
    slots = slot_rects(area)
    frames = frames_of(room, FREEZER)
    ice = frames[named_frame(frames, FREEZER, "EntireArea")]
    # The freezer's EntireArea also gives the bounds of Freezer_State1.
    top_open, top_close = door_regions(bounds(ice), freezer=True)
    top_slots = slot_rects(ice, FREEZER_SLOT_EDGES)
    all_slots = slots + top_slots
    # Open, SpriteCabinet::Draw shows EntireArea at the cabinet's rectangle, that frame's bounds, then each stored toy
    # clipped to it (VA 0x65ce12-0x65cec6, 0x65d212).
    left, top, right, bottom = container = bounds(area)

    def door_images(name, layer, frame):
        shut = layers_image([layer], colors, width, height, f' data-{name}-shown="shut"')
        opened = layers_image([{"rect": bounds(frame), "draws": [(draw_frame, (frame, 0, 0))]}], colors, width, height,
                              f' data-{name}-shown="open" hidden')
        return shut + opened

    images = door_images("freezer", freezer, ice) + door_images("fridge", cabinet, area)
    attributes, clips, shelves = "", "", ""
    for layer, (name, letter, edges, first) in zip(walls, WALL_CABINETS):
        door_name = f"KITCHEN_{letter}_CAB"
        strip = door_name + "INET"
        frames = frames_of(room, strip)
        frame = frames[named_frame(frames, strip, "EntireArea")]
        door = frames_of(room, door_name)
        # Both take the whole shut door, then the outer sevenths when open (Kitchen RVAs 0x2b20 and 0x26f0).
        rect = bounds(door[named_frame(door, door_name, f"{letter}_Cab_State1")])
        _, strips = door_regions(rect)
        shelf = slot_rects(frame, [edges])
        all_slots.extend(shelf)
        images += door_images(name, layer, frame)
        attributes += (f' data-{name}-open="false" data-{name}-container="{rect_list([bounds(frame)])}" '
                       f'data-{name}-opening="{rect_list([rect])}" data-{name}-closing="{rect_list(strips)}" '
                       f'data-{name}-slots="{rect_list(shelf)}" data-{name}-first="{slug(first)}"')
        clips += (f'<clipPath id="kitchen-{name}-clip"><rect x="{frame["left"]}" y="{frame["top"]}" '
                  f'width="{frame["width"]}" height="{frame["height"]}"/></clipPath>')
        shelves += f'<g data-{name}-shown="open" display="none" clip-path="url(#kitchen-{name}-clip)"></g>'
    listing, waves = game_dir / "Resource/BabyzRez.dll", game_dir / "Resource/BabyzSnd.dll"
    library = PeFile(listing) if listing.is_file() and (microwave or waves.is_file()) else None
    steam = steam_view(library, colors) if microwave and library else ""
    oven = microwave_view(microwave, colors) if microwave else ""
    models = "".join(cabinet_model(game_dir, toy, colors, all_slots) for toy in caseable)
    models += "".join(shelf_picture([thumbnail_frame(game_dir, colors, name)], colors, all_slots,
                                    f'data-caseable="{kind}"')
                      for name, kind in restored_spoons)
    models += "".join(shelf_picture([thumbnail_frame(game_dir, colors, name)], colors, all_slots,
                                    f'data-bottle-shelf="{kind}"')
                      for name, kind in restored_bottles)
    local = {slug(toy) for toy in caseable} | {kind for _, kind in restored_spoons} | {kind for _, kind in restored_bottles}
    models += "".join(shelf_picture(away, colors, all_slots, f'data-shelf-kind="{kind}"')
                      for kind, away, _ in visitors if kind not in local)
    stored, foods = stored_toys(game_dir, colors, all_slots)
    contents = (f'<svg class="fridge-contents" id="kitchen-fridge" viewBox="0 0 {width} {height}" data-open="false" '
                f'data-container="{rect_list([container])}" data-opening="{rect_list([opening])}" '
                f'data-closing="{rect_list(closing)}" data-slots="{rect_list(slots)}" data-freezer-open="false" '
                f'data-freezer-container="{rect_list([bounds(ice)])}" data-freezer-opening="{rect_list([top_open])}" '
                f'data-freezer-closing="{rect_list(top_close)}" data-freezer-slots="{rect_list(top_slots)}"{attributes}>'
                f'<defs><clipPath id="fridge-clip">'
                f'<rect x="{left}" y="{top}" width="{right - left}" height="{bottom - top}"/></clipPath>'
                f'<clipPath id="freezer-clip"><rect x="{ice["left"]}" y="{ice["top"]}" width="{ice["width"]}" '
                f'height="{ice["height"]}"/></clipPath>{clips}{models}{steam}</defs>{oven}{shelves}'
                f'<g data-freezer-shown="open" display="none" clip-path="url(#freezer-clip)"></g>'
                f'<g data-fridge-shown="open" display="none" clip-path="url(#fridge-clip)">{"".join(stored)}</g></svg>')
    sounds = {"door": sound_bank(room, room, language, "SOUNDS_AREA_KITCHEN_FRIDGE", DOOR_SOUNDS),
              "compressor": sound_bank(room, room, language, "SOUNDS_AREA_KITCHEN", COMPRESSOR_SOUNDS),
              "foods": {slug(toy): sound_bank(module, module, language, f"SOUNDS_{name}",
                                              {**FOODS[toy][0], "dip": FOOD_DIP_SOUNDS[toy]})
                        for toy, module, name in foods},
              "contact": (sound_bank(library, PeFile(waves), language, "SOUNDS_GLOBAL", FOOD_CONTACT_SOUNDS)
                          if library and waves.is_file() else {})}
    if microwave:
        sounds["microwave"] = sound_bank(room, room, language, "SOUNDS_AREA_KITCHEN_MICROWAVE", MICROWAVE_SOUNDS)
    return {"images": images + contents, "sounds": sounds, "slots": all_slots,
            "foods": "".join(food_view(toy, module, name, colors, width, height) for toy, module, name in foods)}


def food_models(game_dir: Path, slots: list[tuple[int, int, int, int]], colors: list[str], width: int, height: int,
                language: str) -> dict:
    """The foods the food closet gives that the refrigerator's first contents leave out: a hidden model of each,
    which the refrigerator module copies into the hand with its stored frames, and their sounds. The closet copies the
    refrigerator's own foods from the room's first food of their kind (web/babyz/kitchen-fridge.mjs)."""
    views, sounds = [], {}
    for toy in FOODS:
        path = game_dir / "Resource/Toyz" / f"{toy}.toy"
        if toy in dict(FIRST_CONTENTS).values() or not path.is_file():
            continue
        module, name = PeFile(path), FILMSTRIPS[toy]
        away = frames_of(module, name + "_AWAY")
        places = [away_place(away, index, rect) for index, rect in enumerate(slots)]
        images = "".join(frame_image(away[index], colors, f'data-away-frame="{index}" display="none"')
                         for index in sorted({index for index, _, _ in places}))
        stored = (f'<g data-food="{slug(toy)}" data-places="{json.dumps(places, separators=(",", ":"))}" '
                  f'display="none">{images}</g>')
        views.append(food_view(toy, module, name, colors, width, height, stored))
        sounds[slug(toy)] = sound_bank(module, module, language, f"SOUNDS_{name}",
                                       {**FOODS[toy][0], "dip": FOOD_DIP_SOUNDS[toy]})
    return {"foods": "".join(views), "sounds": sounds}


def fridge_scripts(sounds: dict) -> str:
    """The door's and the foods' sounds and the refrigerator module. They follow the page's script, whose playFoley
    they use."""
    module = inline_source(WEB / "kitchen-fridge.mjs")
    return f"""<script type="application/json" id="fridge-audio">{json.dumps(sounds)}</script>
<script>
const fridgeSounds = JSON.parse(document.getElementById("fridge-audio").textContent);
const foodSounds = event => fridgeSounds.foods[event.detail.food] ?? {{}};
document.addEventListener("babyz-fridge-door", event => playFoley(fridgeSounds.door, event.detail.open ? "open" : "close"));
document.addEventListener("babyz-microwave", ({{detail}}) => {{
  detail.recording = playFoley(fridgeSounds.microwave, detail.action, detail.index);
}});
document.addEventListener("babyz-fridge-food-pickup", event => playFoley(foodSounds(event), "pickup"));
document.addEventListener("babyz-fridge-food-drop", event => playFoley(foodSounds(event), "drop"));
document.addEventListener("babyz-fridge-food-contact", () => playFoley(fridgeSounds.contact, "contact"));
document.addEventListener("babyz-food-dip", event => playFoley(foodSounds(event), "dip"));
</script><script type="module">{module}\nbindCompressor(document, fridgeSounds.compressor);</script>"""
