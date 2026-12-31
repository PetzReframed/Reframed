"""Write a viewable Kitchen with a baby to pick up and drop from a local Babyz installation (babyz/kitchen.md)."""

import argparse
from html import escape
import json
import os
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.textures import indexed_bitmap, png_image
from server.petz.ui_assets import sprite_png
from tools.babyz.adoption import NewBaby
from tools.babyz.butterflies import butterfly_view
from tools.babyz.chest import storage_strips
from tools.babyz.closet import door_sounds
from tools.babyz.clothing import WHITE_DIAPER, saved_clothes
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.kitchen_closet import CARRIED, CLOSET, closet_script, closet_view
from tools.babyz.kitchen_feeding import (INSTRUCTIONS, SPOON_INSTRUCTIONS, bottle_view, care_output,
                                         draw_point, extra_spoon_views, feeding_scripts, portion_views, scene_attribute,
                                         script_sounds, sippy_cup_views, spoon_view)
from tools.babyz.kitchen_fridge import (CABINET, FIRST_CONTENTS, FOODS, FREEZER, FREEZER_SLOT_EDGES, SLOT_EDGES,
                                        WALL_CABINETS, food_colors, food_models, frame_image, fridge_scripts,
                                        fridge_view, rect_list, slug)
from tools.babyz.kitchen_preview import (KITCHEN_MODULE, TRAY_DROP, draw_layers, first_fill_magnets, first_fill_points,
                                         high_chair_layer, kitchen_layers, larger_layout)
from tools.babyz.kitchen_sink import sink_view
from tools.babyz.nursery_browser import (BOOK_INSTRUCTIONS, CARRIED_MODULES, FRAME_PICTURES, PLASTIC_DROP,
                                         PLASTIC_PICKUP, WINDOW_SCRIPT, container_models,
                                         HouseRoom, RoomParts, filmstrip_group, frame_source, held_audio, image_source,
                                         larger_layout_toys, matching_saved_appearance, movable_dolls,
                                         movable_toy_element, picture_tools, play_foley, room_page, room_toys, saved_baby_identity,
                                         saved_baby_portrait, saved_body_and_portraits, saved_center,
                                         saved_stains, saved_toy_placements, sound_bank, storage_panel, toy_banner, window_audio)
from tools.babyz.nursery_preview import DOLLS, PICTURE_BOOKS, named_frame
from tools.babyz.page_modules import BUTTERFLY_MODULE, ROOM_MODULES, inline_module
from tools.babyz.pose_preview import entry_center_overlay, entry_pose_view
from tools.babyz.restored_toys import RESTORED_SIPPY_CUPS, RESTORED_SPOONS, available_restored
from tools.babyz.room_inventory import ALPO_INFO_SIZE

SINK_INSTRUCTIONS = " Press either faucet to run the water. Turn both off to stop it."
MICROWAVE_INSTRUCTIONS = (" Press the microwave to open it. Release a jar, bowl or bottle slowly inside, then press"
                          " beside it to shut the door and heat it. Open the door again to take it out.")
SPONGE_INSTRUCTIONS = (" Drag the sponge out of the open food closet too, and release it slowly over the closet to put "
                       "it back. Hold it over a food stain until the mark disappears.")
RAG_INSTRUCTIONS = " Take the rag from the food closet too, and hold it over the baby to give the baby a wipe."
CRACKER_INSTRUCTIONS = (" Press the top of the cracker box to take out a cracker. The box always has another one. "
                        "Release a cracker slowly over the top of a box to put it back.")
COOKIE_INSTRUCTIONS = (" Take the cookie jar from the food closet too. Press the top of the jar to open or shut its "
                       "lid, and press just below the open lid to take out a cookie. Release a cookie slowly "
                       "there to put it back.")
WALL_INSTRUCTIONS = (" Press the left or middle cabinet door to open it. Drag an item out and let go slowly over an"
                     " empty shelf to store it there.")
FRIDGE_INSTRUCTIONS = (" Press the refrigerator door to open or shut it. The freezer opens separately above it."
                       " Drag a food out and release it slowly over an empty place in either open cabinet."
                       " Press either outer edge of an open door to close it.")
MAGNET_INSTRUCTIONS = (" Drag a letter onto the middle of the shut refrigerator or freezer door to stick it there."
                       " Release it elsewhere to let it fall.")


def window_view(layer: dict, colors: list[str], width: int, height: int) -> str:
    """Both pictures start at the open frame's corner. Only the middle right window shortens the hit area."""
    name = layer["name"]
    label = {"KITCHEN_FR_WIND": "Far right", "KITCHEN_R_WIND": "Middle right", "KITCHEN_L_WIND": "Left"}[name]
    closed, opened = layer["window"]
    x, y, w, h = (opened[key] for key in ("left", "top", "width", "height"))
    # Sprite_Kitchen_Middle_Right_Window::RunClicks (RVA 0x12be–0x131f) cuts off the right third.
    hit = 2 * w // 3 if name == "KITCHEN_R_WIND" else w
    corner = f"left:{100 * x / width}%;top:{100 * y / height}%;"
    control = (f'<input type="checkbox" data-stain-area="{x},{y},{x + w},{y + h}" '
               f'aria-label="{label} Kitchen window" data-nursery-window="{name}" '
               f'data-window-audio="kitchen-window-audio" style="{corner}width:{100 * hit / width}%;height:{100 * h / height}%">')
    return control + "".join(
        f'<img style="{corner}width:{100 * frame["width"] / width}%;height:{100 * frame["height"] / height}%" '
        f'src="{frame_source(frame, colors)}" alt="">' for frame in (closed, opened))


def magnet_view(layer: dict, colors: list[str], width: int, height: int, *, larger_only=False) -> str:
    """Keep the preview's artwork origin across the magnet's four filmstrip groups."""
    name, frames = layer["name"], layer["magnet"]
    letter = name.removeprefix("KITCHEN_MAGNET_")
    location = "fridge" if layer["fridge"] else "freezer" if layer["stuck"] else "loose"
    settings = f' data-magnet="{location}"'
    if larger_only:
        settings += ' data-larger-only=""'
    record = layer["placement"]
    if record:
        key = f'{rect_list([layer["rect"]])},{record.friction},{record.elasticity}'
        if record.gravity != 50 or record.floor_offset:
            key += f",{record.gravity}"
        if record.floor_offset:
            key += f",{record.floor_offset}"
        settings += f' data-placement="{key},s{int(layer["stuck"])}" data-gravity="{record.gravity}"'
        settings += f' data-floor-offset="{record.floor_offset}" data-friction="{record.friction}"'
        settings += f' data-elasticity="{record.elasticity}"'
    settings += f' data-toy-size="{record.size if record else 20}"'
    initial = "Stuck" if layer["stuck"] else "RestingA"
    rest = frames[named_frame(frames, name, initial)]
    x, y = layer["rect"][:2]
    images = []
    for group in ("Stuck", "RestingA", "GrabbedA", "DroppedA"):
        for frame in filmstrip_group(frames, named_frame(frames, name, group)):
            hidden = "" if frame is rest else ' display="none"'
            images.append(frame_image(frame, colors, f'data-toy-frame="{group}"{hidden}'))
    return movable_toy_element(width, height, f"Kitchen Magnet {letter}", f"magnet-{letter.lower()}", layer["instance"],
                               "Kitchen", settings, x - rest["left"], y - rest["top"], images,
                               hidden=larger_only, kind="kitchen-magnet")


def tray_view(layer: dict, colors: list[str], width: int, height: int, tip: str, *, reverse: bool = False) -> str:
    """A high chair and its tray. The tray also draws between the seated baby's balls."""
    prefix = "second-chair" if reverse else "chair"
    attributes = ' id="second-chair" display="none"' if reverse else ""
    frame, dx, dy = layer["draws"][0][1]
    face = f'<use href="#{prefix}-tray-frames"/>'
    if frames := layer.get("chair_frames"):
        body = frame_image(frame, colors, 'data-chair-pose="RestingA"')
        for group in ("GrabbedA", "DroppedA"):
            for pose in filmstrip_group(frames, named_frame(frames, "High Chair", group)):
                body += frame_image(pose, colors, f'data-chair-pose="{group}" display="none"')
        # FixRects doubles the distance from the chair's top to the top of the tray's drop area.
        grab = (f'<rect data-chair-grab="" x="{frame["left"]}" y="{frame["top"]}" width="{frame["width"]}"'
                ' height="40" fill="none" pointer-events="all" style="cursor:grab;touch-action:none"/>')
        face = (f'<g id="{prefix}-body" style="image-rendering:pixelated"{tip}>'
                f'<g transform="translate({dx} {dy})">{body}{grab}</g>{face}</g>')
    elif reverse:
        face = frame_image(frame, colors, f'transform="translate({dx} {dy})" style="image-rendering:pixelated"') + face
    # DrawExtraHackedStacked offsets each frame by the first frame's dimensions less its own, so the lower right
    # corner stays in place (VA 0x62e95e-0x62ea36).
    first = layer["tray"][0]
    right = layer["tray_left"] + first["width"]
    bottom = layer["rect"][1] + TRAY_DROP + first["height"]
    images = []
    for index, frame in enumerate(layer["tray"]):
        dx, dy = right - frame["right"], bottom - frame["bottom"]
        placement = f'data-{prefix}-frame="{index}" transform="translate({dx} {dy})"'
        images.append(frame_image(frame, colors, placement + (' display="none"' if index < 11 else "")))
    # The frames are defined once and drawn through <use>: here, below the baby's place, for the empty chair, and by
    # the playback again after the baby while the chair holds it (web/babyz/entry-playback.mjs drawParts,
    # babyz/kitchen.md#the-prepared-kitchen). The group carries its rendering to both places. Defined in <defs>, it
    # is not one of the layer's own groups, which the camera photographs as sprites (web/babyz/camera.mjs).
    return (f'<svg class="nursery-prop"{attributes} aria-hidden="true" viewBox="0 0 {width} {height}"><defs>'
            f'<g id="{prefix}-tray-frames" style="image-rendering:pixelated">{"".join(images)}</g></defs>'
            f'{face}</svg>')


def saved_foods(room, cabinet: bytes | None, freezer: bytes | None = None, *,
                left: bytes | None = None, middle: bytes | None = None) -> list[dict]:
    """Seed the Kitchen's existing food records. A missing file keeps that part of the first fill."""
    def shelf_records(data, name, count, start):
        if len(data) != count * ALPO_INFO_SIZE:
            raise AssetError(f"Expected one saved Kitchen {name} record for each slot")
        saved = saved_toy_placements(data, ("Milk Bottle", *FOODS, *CARRIED, "Medicine Bottle", "Spoon"),
                                     f"Kitchen {name}")
        return sorted((start + row.record, toy) for toy, rows in saved.items() for row in rows)

    shelves = (list(FIRST_CONTENTS) if cabinet is None else
               shelf_records(cabinet, "refrigerator", len(SLOT_EDGES), 0))
    if freezer is not None:
        shelves.extend(shelf_records(freezer, "freezer", len(FREEZER_SLOT_EDGES), len(SLOT_EDGES)))
    # A missing wall file keeps that cabinet's own first item. An explicit blank slot empties just that cabinet.
    wall_saves = left is not None or middle is not None or any(
        name not in FOODS and name != "Milk Bottle" for _, name in shelves)
    if wall_saves:
        first_wall = len(SLOT_EDGES) + len(FREEZER_SLOT_EDGES)
        for index, ((name, _, _, first), data) in enumerate(zip(WALL_CABINETS, (left, middle)), first_wall):
            if data is None:
                shelves.append((index, first))
            else:
                shelves.extend(shelf_records(data, f"{name} cabinet", 1, index))
    milk = {"id": "milk-bottle", "slots": [slot for slot, name in shelves if name == "Milk Bottle"]}
    foods = [milk]
    if wall_saves:
        foods.append({"id": "cabinet-toys", "items": [{"kind": slug(name), "slot": slot} for slot, name in shelves
                                                      if name not in FOODS and name != "Milk Bottle"]})
    # The original shelf foods have room drawings. The other kinds begin as hidden models,
    # so even their first saved instance needs a copy, as with a take from the food closet.
    next_copy = {name: 1 for name in FOODS}
    for _, name in FIRST_CONTENTS:
        next_copy[name] = 0

    def food_id(name):
        number = next_copy[name]
        next_copy[name] += 1
        return slug(name) + (f"-closet-{number}" if number else "")

    for slot, name in shelves:
        if name in FOODS:
            foods.append({"id": food_id(name), "slot": slot})
    if room is not None:
        def positions(name):
            return [{"center": saved_center(row.rect, name), "gravity": row.gravity, "floorOffset": row.floor_offset,
                     "elasticity": row.elasticity, "friction": row.friction} for row in room.get(name, ())]

        milk["room"] = positions("Milk Bottle")
        if spoons := positions("Spoon"):
            foods.append({"id": "spoon", "room": spoons})
        for name in FOODS:
            for place in positions(name):
                foods.append({"id": food_id(name), **place})
    return foods


def write_kitchen_page(game_dir: Path, output: Path | None, *, smaller_layout: bool = False, hosted: bool = False,
                       saved_baby: Path | None = None, house: list | None = None, crib: bool = False,
                       toy_placements: Path | None = None, fridge_placements: Path | None = None,
                       freezer_placements: Path | None = None, left_cabinet_placements: Path | None = None,
                       middle_cabinet_placements: Path | None = None, adoption: NewBaby | None = None,
                       speech: bool = False) -> None:
    """Write the Kitchen's page to `output`. With `house`, the list of the house page's rooms (house_browser.py), the
    Kitchen joins it instead. With `crib` its pose view also holds the frames of the Nursery's crib and of sleep, the
    reach for an offered toy and the Clothes Closet's changing table, for a page that holds those rooms too, and the
    crawl, the walk toward a toy and the play with it, as the playable Nursery's does
    (babyz/autonomous-play.md#the-crawl)."""
    # A saved baby is named and drawn as the Nursery does it, and the two pages keep it under one name.
    baby_name = save = saved_appearance = None
    load_type, portraits, worn = adoption.load_type if adoption else 0, (), [WHITE_DIAPER]
    if saved_baby is not None:
        save = saved_baby.read_bytes()
        baby_name, load_type = saved_baby_identity(save)
        body, portraits = saved_body_and_portraits(save)
        saved_appearance = matching_saved_appearance(body)
        worn = saved_clothes(body, saved_appearance)
    room = PeFile(game_dir / KITCHEN_MODULE)
    width, height, indices, colors = indexed_bitmap(room.get("BMP", "KITCHEN"))
    language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", "KITCHEN"))
    larger = not smaller_layout and larger_layout(width, height)
    host = toy_placements.read_bytes() if toy_placements is not None else None
    placements = (saved_toy_placements(host, (*CARRIED_MODULES, "Milk Bottle", "Spoon", *FOODS), "Kitchen")
                  if host is not None else None)
    restored = [toy for toy in placements or {} if toy in CARRIED_MODULES
                and (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file()]
    books = [name for name in restored if name in PICTURE_BOOKS]
    has_blocks = "Block Bucket" in restored and (game_dir / "Resource/Toyz/Block.toy").is_file()
    layers = kitchen_layers(game_dir, room, colors, width, height, larger, saved=host)
    # The refrigerator's cabinet is the last prop. Each magnet draws separately above it so it can move between doors.
    index = next(i for i, layer in enumerate(layers) if layer["name"] == CABINET)
    after = [layer for layer in layers[index + 1:] if layer["name"] != "Milk Bottle"]
    hidden_letters = house is not None and not larger and placements is None
    letters = (sorted(first_fill_magnets(game_dir), key=lambda layer: layer["key"]) if hidden_letters else
               [layer for layer in after if "magnet" in layer])
    magnets = "".join(magnet_view(layer, colors, width, height, larger_only=hidden_letters) for layer in letters)
    toys = [layer for layer in after if "magnet" not in layer]
    freezer = next(layer for layer in layers if layer["name"] == FREEZER)
    strips = {r.name for r in room.resources if r.kind == "FLH"}
    walls = []
    if all(f"KITCHEN_{letter}_CAB" in strips for _, letter, _, _ in WALL_CABINETS):
        walls = [next(layer for layer in layers if layer["name"] == f"KITCHEN_{letter}_CABINET")
                 for _, letter, _, _ in WALL_CABINETS]
    sink, sink_script = sink_view(room, colors, width, height, language)
    bottle_point = dict(first_fill_points(larger)).get("Milk Bottle")
    chair_rect = next((layer["rect"] for layer in layers if layer["name"] == "High Chair"), None)
    chair = chair_rect if bottle_point else None
    stock_house = house is not None and saved_baby is None and adoption is None
    pose_view = entry_pose_view(game_dir, colors, 0, load_type, 0, room_pose=True, interactive=True,
                                saved_appearance=saved_appearance, chair=chair is not None, crib=crib,
                                reach=crib or bool(restored), table=crib, live=True, crawl=crib or has_blocks, music=crib,
                                books=crib or bool(books), blocks=crib or has_blocks, slide=crib, couch=crib, pillow=crib,
                                speech=speech, standing=crib, worn=worn,
                                adoption=adoption.code if adoption else None,
                                stock_house=stock_house, inspect=house is None)
    live = 'id="baby-live"' in pose_view
    bottle = bottle_view(game_dir, colors, width, height, bottle_point, live=live)
    feeding = scene_attribute(chair, pose_view) if bottle else ""
    # The spoon feeding needs the chair, the bite and layered actions in the pose view, the Spoon and the food closet
    # the hand takes it from. The closet then draws apart from the other props, which it does not overlap, so drawing
    # it after them keeps the room's look (babyz/kitchen.md#the-food-closet).
    closet_layer = next((layer for layer in layers[:index] if layer["name"] == CLOSET), None)
    foods = food_colors(game_dir)
    spoon = (spoon_view(game_dir, colors, width, height, draw_point(closet_layer["rect"]), foods,
                       live=live)
             if feeding and closet_layer and 'id="layered-bite"' in pose_view else "")
    closet = closet_view(game_dir, room, colors, width, height, closet_layer) if spoon else ""
    carried = [toy for toy in CARRIED if f'data-takes="{CARRIED[toy]}"' in closet]
    if walls:
        for _, _, _, toy in WALL_CABINETS:
            if toy not in carried and (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file():
                carried.append(toy)
    caseable = carried + (["Spoon"] if closet else [])
    restored_bottles = (available_restored(game_dir, tuple((n, k) for n, (_, k, _) in RESTORED_SIPPY_CUPS.items()))
                        if closet else ())
    restored_spoons = (available_restored(game_dir, tuple((n, k) for n, (_, k, _) in RESTORED_SPOONS.items()))
                       if closet else ())
    sippy_cups = sippy_cup_views(game_dir, colors, width, height, live=live) if closet else ""
    extra_spoons = (extra_spoon_views(game_dir, colors, width, height, draw_point(closet_layer["rect"]), foods,
                                      live=live)
                    if closet and spoon else "")
    microwave = next((layer["microwave"] for layer in layers if "microwave" in layer), ())
    fridge = fridge_view(game_dir, room, colors, width, height, language, layers[index], freezer,
                         walls=walls, caseable=caseable if walls else (), microwave=microwave,
                         visitors=storage_strips(game_dir, cabinet=True, restored=True, colors=colors) if house is not None else (),
                         restored_bottles=restored_bottles, restored_spoons=restored_spoons if walls else ())
    # The foods the closet gives that the refrigerator does not hold come as models (babyz/kitchen.md#the-food-closet).
    models = (food_models(game_dir, fridge["slots"], colors, width, height, language)
              if closet else {"foods": "", "sounds": {}})
    fridge["sounds"]["foods"].update(models["sounds"])
    # The closet's toys the hand carries as the other rooms' toys come as hidden models of the closet's copies
    # (babyz/kitchen.md#the-food-closet).
    # The first-fill Cracker Box doubles as the closet model. A saved box has its own
    # identity and physics, so keep a clean model for each new take in that case.
    if placements is None:
        loose = [("Cracker Box", dict(first_fill_points(larger))["Cracker Box"])] if "Cracker Box" in carried else []
        hidden = [toy for toy in carried if toy != "Cracker Box"]
    else:
        # The host can contain a toy carried from another room. It belongs on the floor,
        # without becoming a new choice in the Food Closet or a cabinet.
        loose = [(toy, saved_center(placements[toy][0].rect, toy)) for toy in restored]
        hidden = list(carried)
        carried.extend(toy for toy in restored if toy not in carried)
    seeds, blocks, droppers, treats, lids = container_models(game_dir, set(carried))
    hidden += treats + droppers + seeds + blocks + lids
    # The preview puts the Yellow Flowers Plant on the counter. Draw each carried toy only once.
    plant = next((layer for layer in toys if layer["name"] == "Yellow Flowers Plant"), None)
    if placements is None:
        if plant:
            loose.append((plant["name"], draw_point(plant["rect"])))
            carried.append(plant["name"])
        for name, center in first_fill_points(larger):
            if name in DOLLS and (game_dir / "Resource/Toyz" / f"{name}.toy").is_file():
                loose.append((name, center))
                carried.append(name)
    dolls = tuple(name for name in carried if name in DOLLS)
    larger_only = (larger_layout_toys(game_dir, first_fill_points(True), first_fill_points(False))
                   if house is not None and not larger and placements is None else [])
    toy_layer, toy_data, toy_lines = (room_toys(game_dir, "Kitchen", loose, width, height, colors, language, hidden,
                                                placements=placements, larger_only=larger_only)
                                       if carried or larger_only else ("", "", ""))
    if house is None:
        if set(FRAME_PICTURES).intersection(restored):
            toy_layer = picture_tools(colors) + toy_layer
        toy_data += movable_dolls(game_dir, colors, dolls)
    zones = ""
    if magnets:
        # Kitchen_Freezer and Kitchen_Fridge keep these insets at +0x4738 (Kitchen RVAs 0x1c53 and 0x21d3).
        left, top, right, bottom = freezer["door"]
        freezer_inset = (left + 70, top + 15, right - 40, bottom - 15)
        left, top, right, bottom = layers[index]["door"]
        door = (left + 90, top + 15, right - 50, bottom - 80)
        zones = f' data-magnet-zones="{rect_list([freezer_inset, door])}"'
        listing, waves = game_dir / "Resource/BabyzRez.dll", game_dir / "Resource/BabyzSnd.dll"
        if listing.is_file() and waves.is_file():
            # Flavor 8 uses the global plastic pickup and drop (Kitchen Magnet RVA 0x14ff).
            sounds = sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                {"pickup": PLASTIC_PICKUP, "drop": PLASTIC_DROP})
            toy_data += f'<script type="application/json" id="magnet-audio">{json.dumps(sounds)}</script>'
            toy_lines += """
{
  const sounds = JSON.parse(document.getElementById("magnet-audio").textContent);
  for (const action of ["pickup", "drop", "contact"]) {
    document.addEventListener("babyz-kitchen-magnet-" + action,
      () => playFoley(sounds, action === "contact" ? "drop" : action));
  }
}"""
    windows = "".join(window_view(layer, colors, width, height) for layer in layers if "window" in layer)
    toy_data += (f'<script type="application/json" id="kitchen-window-audio">'
                 f'{json.dumps(window_audio(room, "KITCHEN"))}</script>')
    visitors, visitor_script = butterfly_view(game_dir, "Kitchen", colors, width, height)
    backdrop = image_source(png_image(width, height, indices, colors))
    below = [None] * (width * height)
    draw_layers(below, width, height, [layer for layer in layers[:index]
                                       if layer is not freezer and layer not in walls and "microwave" not in layer
                                       and "window" not in layer and (not closet or layer is not closet_layer)])
    props = image_source(sprite_png({"width": width, "height": height, "indices": below}, colors))
    foreground = [None] * (width * height)
    tray = ""
    if feeding:
        chair = game_dir / "Resource/Toyz/High Chair.toy"
        tip = toy_banner(PeFile(chair)) if chair.is_file() else ""
        for layer in toys:
            if "tray" in layer:
                tray = tray_view(layer, colors, width, height, tip)
                # A partial scene with no grab or drop frames keeps the chair in the backdrop.
                layer["draws"] = [] if "chair_frames" in layer else layer["draws"][:1]
        if larger and stock_house:
            second = high_chair_layer(game_dir, reverse=True)
            tray += tray_view(second, colors, width, height, tip, reverse=True)
            feeding += scene_attribute(second["rect"], pose_view, reverse=True)
            feeding += f' data-second-chair-rect="{",".join(map(str, second["rect"]))}"'
    draw_layers(foreground, width, height, [layer for layer in toys if layer["name"] not in carried])
    toy_image = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
    # The baby enters as the playable Nursery's does: adopted index 0 of one baby, action variant 0, unturned.
    content = "\n".join([
        f'<img class="backdrop" width="{width}" height="{height}" src="{backdrop}" alt="Kitchen">',
        visitors, windows,
        f'<img style="inset:0;width:100%;height:100%" src="{props}" alt="">', sink, closet, fridge["images"],
        portion_views(game_dir, colors, width, height, foods) if feeding and (foods or closet) else "",
        magnets,
        f'<img style="inset:0;width:100%;height:100%" src="{toy_image}" alt="">', tray,
        entry_center_overlay(room, width, height, 0, 1, room_pose=True, play_nursery=True, room_name="Kitchen"),
        bottle, sippy_cups, fridge["foods"], models["foods"], toy_layer, spoon if closet else "", extra_spoons])
    held_sounds = held_audio(game_dir, room, language, load_type, sound_list="SOUNDS_AREA_KITCHEN",
                             script_sounds=script_sounds(pose_view),
                             other_voices={tag: script_sounds(pose_view, tag) for tag in ("SH", "CR")}
                             if stock_house else None)
    # How this page prepared the room. The house page, whose rooms are the game's, leaves it out.
    prepared = (f"The Kitchen after its first fill in the {'larger' if larger else 'smaller'} window layout, "
                "with its doors shut and one high chair. ")
    has_saved_foods = host is not None or any((fridge_placements, freezer_placements,
                                                left_cabinet_placements, middle_cabinet_placements))
    if has_saved_foods:
        prepared = "The Kitchen with the supplied toy or shelf records and one high chair. "
    instructions = ("Press the baby near the neck and drag to carry it. Release to let go." +
                    " Press a window to open or close it." +
                    (" Butterflies can land at the middle right and far right windows when open." if visitors else "") +
                    (INSTRUCTIONS if feeding else "") + FRIDGE_INSTRUCTIONS + (SPOON_INSTRUCTIONS if closet else "") +
                    (WALL_INSTRUCTIONS if walls else "") + (MICROWAVE_INSTRUCTIONS if microwave else "") +
                    (MAGNET_INSTRUCTIONS if magnets and not hidden_letters else "") + (SINK_INSTRUCTIONS if sink else "") +
                    (SPONGE_INSTRUCTIONS if closet and "Sponge" in carried else "") +
                    (RAG_INSTRUCTIONS if "Rag" in carried else "") +
                    (" Drag the yellow flowers plant to move it off the counter or put it back." if plant else "") +
                    (" Drag a doll to carry it. Let go to drop or throw it." if dolls else "") +
                    (BOOK_INSTRUCTIONS if books else "") +
                    (CRACKER_INSTRUCTIONS if "Cracker Box" in carried else "") +
                    (COOKIE_INSTRUCTIONS if "Cookie Jar" in carried else ""))
    portrait_image = "".join(
        f'<img src="{image_source(png)}" alt="Saved baby portrait {index}">'
        for index, dib in enumerate(portraits, start=1) if (png := saved_baby_portrait(dib)))
    # The high chair sorts before every toy (its offset is -50,000), so a toy that falls over it falls in front of it
    # (AlpoSprite::DoDefaultPhysics, VA 0x644e3c-0x645151, babyz/nursery.md#what-a-falling-toy-meets).
    case = f' data-chair-rect="{",".join(map(str, chair_rect))}"' if chair_rect else ""
    # The care line starts from the saved baby's fields when the page is prepared with one.
    foods = ""
    if has_saved_foods:
        cabinet = fridge_placements.read_bytes() if fridge_placements is not None else None
        frozen = freezer_placements.read_bytes() if freezer_placements is not None else None
        left = left_cabinet_placements.read_bytes() if left_cabinet_placements is not None else None
        middle = middle_cabinet_placements.read_bytes() if middle_cabinet_placements is not None else None
        data = json.dumps(saved_foods(placements, cabinet, frozen, left=left, middle=middle), separators=(",", ":"))
        foods = f' data-kitchen-foods="{escape(data)}"'
    scene = f'<div class="scene" data-room="Kitchen"{feeding}{case}{foods}{zones}{saved_stains(host, width, height)}>{content}</div>'
    below = care_output(save, adoption.code.fatness if adoption else None) if feeding else ""
    scripts = (f'{feeding_scripts(game_dir, language, spoon=bool(closet)) if feeding else ""}{fridge_scripts(fridge["sounds"])}'
               f'{closet_script(game_dir, room, language) if closet else ""}{sink_script}')
    scripts += visitor_script
    if house is None:
        scripts += inline_module(WINDOW_SCRIPT)
    if walls and not closet:
        scripts += door_sounds("Kitchen", room, language)
    if not carried and not larger_only:
        # The Milk Bottle, the Spoon and the foods fall by the movable toys' module, which the closet's carried toys
        # bring with them (room_toys, babyz/kitchen.md#the-fall-of-the-kitchens-toys). A Kitchen without them holds the
        # module alone.
        motion = Path(__file__).resolve().parents[2] / "web/babyz/intercom.mjs"
        scripts += f'<script type="module">{motion.read_text(encoding="utf-8")}</script>'
    if house is not None:
        dolls += tuple(name for name in larger_only if name in DOLLS)
        house.append(HouseRoom(RoomParts("Kitchen", (width, height), instructions, scene, care=below, data=toy_data,
                                         lines=toy_lines, scripts=scripts, dolls=dolls), pose_view, held_sounds))
        return
    main = f"""<main><h1>Kitchen</h1>{portrait_image}{f'<p>Baby: {escape(baby_name)}</p>' if baby_name else ''}<p>{prepared}{instructions}</p>{storage_panel("Kitchen", save)}
{scene}<output id="baby-touch" aria-live="polite"></output>{below}{pose_view}</main>"""
    tail = f"""{toy_data}<script type="application/json" id="held-audio" data-diaper-status="0">{json.dumps(held_sounds)}</script>
<script>
{play_foley("Kitchen")}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);
document.addEventListener("babyz-held-cue-24", event => playFoley(heldSounds, event.detail.group, event.detail.slot, "pets"));
document.addEventListener("babyz-held-scuffle", event => playFoley(heldSounds.scuffle ?? {{}}, event.detail, undefined, "pets"));
{toy_lines}
</script>{scripts}"""
    modules = (*ROOM_MODULES, BUTTERFLY_MODULE) if visitors else ROOM_MODULES
    page = room_page("Babyz Kitchen", width, main, tail, modules)
    if hosted:
        write_hosted_nursery(page, output)
    else:
        with output.open("x", encoding="utf-8") as file:
            file.write(page)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--hosted", action="store_true",
                        help="Prepare a static HTTP directory with separately cacheable resources")
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    parser.add_argument("--smaller-layout", action="store_true",
                        help="Place the first fill of a shell no wider than 1000 or no taller than 680 pixels")
    parser.add_argument("--saved-baby", type=Path, help="Open the Kitchen with the name, appearance and child script of a local .baby")
    parser.add_argument("--toy-placements", type=Path, help="Load the Kitchen host's saved AlpoInfo records")
    parser.add_argument("--fridge-placements", type=Path, help="Load the nine saved Kitchen refrigerator slots")
    parser.add_argument("--freezer-placements", type=Path, help="Load the three saved Kitchen freezer slots")
    parser.add_argument("--left-cabinet-placements", type=Path, help="Load the Kitchen's saved left cabinet slot")
    parser.add_argument("--middle-cabinet-placements", type=Path, help="Load the Kitchen's saved middle cabinet slot")
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    try:
        write_kitchen_page(args.game_dir, args.output, smaller_layout=args.smaller_layout, hosted=args.hosted,
                           saved_baby=args.saved_baby, toy_placements=args.toy_placements,
                           fridge_placements=args.fridge_placements, freezer_placements=args.freezer_placements,
                           left_cabinet_placements=args.left_cabinet_placements,
                           middle_cabinet_placements=args.middle_cabinet_placements)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
