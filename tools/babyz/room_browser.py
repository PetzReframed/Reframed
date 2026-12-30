"""Write a viewable Attic, Back Yard, Clothes Closet, Family Room or Playroom with a baby to pick up and drop, from a
local Babyz installation (babyz/rooms.md)."""

import argparse
from html import escape
import json
import os
import re
from pathlib import Path

from server.petz.assets import AssetError
from server.petz.textures import indexed_bitmap, png_image
from server.petz.ui_assets import sprite_png
from tools.babyz.back_yard import back_yard_scripts
from tools.babyz.bathtub import bathtub_view
from tools.babyz.butterflies import butterfly_view
from tools.babyz.changing_table import table_attribute
from tools.babyz.closet import closet_scripts, closet_toys, door_closets, door_sounds, room_closets
from tools.babyz.clothing import KINDS, WHITE_DIAPER, read_garments, saved_clothes
from tools.babyz.diaper_genie import GENIE, genie_view
from tools.babyz.fireplace import FIRE, fireplace_view
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.kitchen_preview import draw_layers, larger_layout
from tools.babyz.mirror import mirror_view
from tools.babyz.nursery_browser import (BOOK_INSTRUCTIONS, CARRIED_MODULES, FRAME_PICTURES, WINDOW_SCRIPT, HouseRoom,
                                         RoomParts, container_models, food_stain_layer, frame_source, held_audio,
                                         image_source,
                                         larger_layout_toys, matching_saved_appearance,
                                         movable_dolls, picture_tools, play_foley, room_page, room_toys, saved_baby_identity,
                                         saved_baby_portrait, saved_body_and_portraits,
                                         saved_center, saved_stains, saved_toy_placements, script_sounds, storage_panel, window_audio)
from tools.babyz.nursery_preview import ALL_DOLLS, DOLLS, PICTURE_BOOKS
from tools.babyz.page_modules import BUNNY_MODULE, BUTTERFLY_MODULE, ROOM_MODULES, inline_module
from tools.babyz.pose_preview import entry_center_overlay, entry_pose_view, holds_frames
from tools.babyz.record_player import records_view, take_player
from tools.babyz.room_preview import MIRRORS, ROOMS, first_fill_points, room_layers, room_module

# The first-fill toys these rooms let the hand carry, each one module whichever room places it, carried as the
# Nursery's ball (babyz/toys.md#the-hand-and-a-toy), with the words the instructions call them by.
CARRIED = {"Rubber Star Ball": "the ball", "Firetruck": "the fire truck", "Rattle": "the rattle",
           "Floor Piano": "the piano", "Drum": "the drum", "Train": "the train", "Plane": "the plane",
           "Rubber Ducky": "the rubber ducky", "Rubber Duo Ball": "the duo ball", "Beach Ball": "the beach ball",
           "White Pillow": "the white pillow", "Blue Pillow": "the blue pillow", "Blue Brush": "the blue brush",
           "Rag": "the rag", "Towel": "the towel", "Watering Can": "the watering can",
           "Tulip Seeds": "the box of tulip seeds", "Cuckoo Clock": "the cuckoo clock",
           "Big Teddy Bear": "the big teddy bear", "Teddy Bear": "the teddy bear",
           "Brown Rag Doll": "the brown rag doll", "Tall Green Plant": "the tall green plant",
           "Stuffed Man": "the stuffed man"}
# The toys the pages carry from a closet or a saved room.
CLOSET_ONLY = {"Dogz Plush": "the Dogz plush", "Catz Plush": "the Catz plush",
               "Yellow Picture Frame": "the yellow picture frame", "Red Picture Frame": "the red picture frame",
               "Blue Picture Frame": "the blue picture frame", "Red Toy Car": "the red toy car",
               "Thermometer": "the thermometer", "Medicine Bottle": "the medicine bottle", "Intercom": "the intercom",
               "Daisy Seeds": "the box of daisy seeds", "Rose Seeds": "the box of rose seeds",
               "Bubble Machine": "the bubble machine", "Block Bucket": "the block bucket",
               "Flowers": "the bowl of flowers", "Panda Bear": "the panda bear",
               "Clown Doll": "the clown doll", "Pink Rag Doll": "the pink rag doll",
               "Yellow Flowers Plant": "the yellow flowers plant", "Sponge": "the sponge",
               "Cracker Box": "the cracker box", "Cookie Jar": "the cookie jar",
               "Piggy": "the piggy doll", "Santa Doll": "the Santa doll", "Witch Doll": "the witch doll",
               "Amoeba Rattle": "the amoeba rattle", "Polka Dot Rattle": "the polka dot rattle",
               "Surprise": "the surprise box", "Empty Surprise Box": "the empty surprise box",
               "Surprise Lid": "the surprise lid"}
TOY_LABELS = CARRIED | CLOSET_ONLY
# The Red Toy Car drives by itself, and the arrow keys drive it (babyz/toys.md#the-red-toy-car).
CAR_INSTRUCTIONS = (" The red toy car drives around by itself. Hold the up or down arrow key to drive it forward or "
                    "back, and the left or right arrow key to turn it.")
# The Bubble Machine blows bubbles wherever it is, and a bubble pops under the pointer
# (babyz/toys.md#the-bubble-machine).
BUBBLE_INSTRUCTIONS = " The bubble machine blows bubbles. Move the pointer over a bubble to pop it."
# Once in a while a butterfly comes to the room's window (babyz/toys.md#the-flowers-and-the-butterflies).
BUTTERFLY_INSTRUCTIONS = (" Once in a while a butterfly comes to the window and flutters outside it."
                          " Open the window to let it land on the sill. It may even fly inside.")
BUNNY_INSTRUCTIONS = (" A rabbit visits the yard. Stroke it to pet it, right-drag or touch and hold to pick it up, "
                      "roll a ball for it to chase, or offer it a snack or milk bottle.")
YARD_BUTTERFLY_INSTRUCTIONS = " Once in a while a butterfly flies into the yard. It can land on a toy."
# The Back Yard plays birds and its other outdoor recordings now and then (babyz/rooms.md#the-outdoor-recordings).
YARD_INSTRUCTIONS = (" Now and then you hear birds and other sounds around the yard, such as a dog barking far "
                     "away or a lawnmower. They start after your first press on the page.")
RECORD_INSTRUCTIONS = (" Drag a record out of the cabinet and release it slowly over the record player to play its "
                       "song. Drag the record off the player to stop it, or right-click the player to play the song "
                       "again once it has ended. Drag the player by its edge to move it while the song plays. "
                       "Release a record slowly over the cabinet to put it back.")
# The switch on the wall lights the Family Room's fire and puts it out (babyz/rooms.md#the-fireplace).
FIRE_INSTRUCTIONS = (" Press the switch on the wall left of the fireplace to light the fire, and press it again to put "
                     "it out.")
CLOSET_INSTRUCTIONS = " Press the arrows beside a closet to see more of what it holds."
# The medicine cabinet's doors open at a press and shut at a press on their left or right edge
# (babyz/rooms.md#the-medicine-cabinet).
CABINET_INSTRUCTIONS = (" Press the medicine cabinet to open it, and press its left or right edge to shut it. A toy goes "
                        "back in only while it is open.")
# The cabinet's toys and the baby (babyz/toys.md#the-towel, babyz/toys.md#the-blue-brush,
# babyz/toys.md#the-medicine-bottle).
WIPE_INSTRUCTIONS = " Hold {} over the baby to give the baby a wipe."
BRUSH_INSTRUCTIONS = " Hold the blue brush over the top of the baby's head to brush its hair."
BOTTLE_INSTRUCTIONS = " Press the lower half of the medicine bottle to carry it."
# A press on the bottle's top takes its dropper out, and the dropper let go over the bottle goes back in
# (babyz/toys.md#the-medicine-dropper). A sick baby on the floor suckles the dropper from the hand where the pose view
# holds the suckle (babyz/illness.md#the-medicine-on-the-pages).
DROPPER_INSTRUCTIONS = (" Press the top of the medicine bottle to take out its dropper, and let the dropper go over "
                        "the bottle to put it back.")
MEDICINE_INSTRUCTIONS = " Hold the dropper near a sick baby on the floor to give it its medicine."
CLOSET_TOY_INSTRUCTIONS = (" Drag {} out of the closet to take one. Release a toy slowly over the closet to put it "
                           "back.")
# A toy let go gently over a pillow presses the pillow down (babyz/toys.md#the-white-and-blue-pillow).
PILLOWS = ("White Pillow", "Blue Pillow")
PILLOW_INSTRUCTIONS = " Let a toy go gently over a pillow to squash the pillow."
# The clothes of the Clothes Closet (babyz/clothing.md#in-the-browser).
CLOTHES_INSTRUCTIONS = (" Drag clothes out of the closets and let go of them over the baby to dress it. Press "
                        "something the baby wears to take it off, and release it slowly over a closet to put it away.")
TABLE_INSTRUCTIONS = (" Release the baby above the changing table to lay it there. There you can press its diaper to "
                      "take it off and put another one on. A baby you lift off the table without a diaper gets a clean "
                      "one.")
# The tub (babyz/clothing.md#the-bath-on-the-pages).
BATH_INSTRUCTIONS = (" Release the baby above the bathtub to give it a bath. The bath takes its clothes off, and when "
                     "you lift it out it wears a suit of soap bubbles. Now and then a bubble floats off the suit. "
                     "Move the pointer over a bubble to pop it. Gently release a Rubber Ducky in the water to float "
                     "it on either side of the tub. Drag the tub and its floating toys while the baby is out.")
GENIE_INSTRUCTIONS = (" Keep pressing after the diaper comes off to carry it. Carry a dirty diaper over the diaper pail to "
                      "open it, and release it slowly there to throw it away. Press the pail to open or close it.")
# The Watering Can pours while the hand holds it over the baby or a toy (babyz/toys.md#the-watering-can).
CAN_INSTRUCTIONS = " Hold the watering can over the baby or over a toy to pour water on it."
# A seed box gives a seed at a press on its top and takes back one that has not sprouted. A seed sprouts only on the
# ground of a room that has some, and the hand takes the plant only in bloom
# (babyz/toys.md#the-seed-boxes-and-their-seeds).
SEED_BOX_INSTRUCTIONS = (" Press the top of a box of seeds to take a seed out, and press its lower part and drag to "
                         "carry the box. Let a seed go slowly over the top of a box to put it back.")
SEED_INSTRUCTIONS = (" Drop a seed on the grass and leave it there. After a while it sprouts, and it grows a little at "
                     "a time until it blooms. Once it is in bloom you can pick the flower.")
NO_GROUND_INSTRUCTIONS = " A seed does not grow in this room."
# The Block Bucket gives a block at a press on the 35 rows below its top and takes back one let go over it, and a block
# let go gently on or beside another one stands there (babyz/toys.md#the-blocks).
BLOCK_INSTRUCTIONS = (" Press the top of the block bucket to take a block out, and press its lower part and drag to "
                      "carry the bucket. Let a block go gently on top of another block or right beside it to build with "
                      "them. Let a block go gently over the bucket to put it back.")
# The ground a seed sprouts on: the rectangles of the room's region row 2, which only the Back Yard fills (Back Yard
# RVA 0x19e0, babyz/rooms.md#ledges-and-adjacency-regions, babyz/toys.md#the-seed-boxes-and-their-seeds).
SEED_GROUND = {"Back Yard": ((0, 464, 1023, 767), (0, 273, 113, 463), (423, 326, 790, 463), (938, 329, 1023, 463))}
# SetAdjRegion row 3 holds both frames and clocks. The Nursery sets its own wall. The Attic
# and Kitchen leave this row empty (babyz/rooms.md#ledges-and-adjacency-regions).
WALLS = {
    "Back Yard": ((355, 176, 533, 273), (534, 227, 834, 298), (927, 181, 1023, 302)),
    "Clothes Closet": ((814, 0, 901, 327), (786, 0, 925, 154)),
    "Family Room": ((410, -100, 760, 102), (761, -100, 1023, 265), (857, 266, 1023, 366)),
    "Playroom": ((267, 0, 424, 313), (685, 0, 835, 308)),
}
# The clock hangs where the walls hold it, shows the computer's local time and sends its cuckoo out at each quarter of
# an hour (babyz/toys.md#the-cuckoo-clock).
CLOCK_INSTRUCTIONS = (" The cuckoo clock shows your computer's time, and while it hangs its cuckoo comes out every "
                      "quarter of an hour.")
WALL_INSTRUCTIONS = (" Hold the cuckoo clock still high on the wall, toward the right of the room and clear of the baby "
                     "and the toys, and let go to hang it there. Anywhere else it falls.")
NO_WALL_INSTRUCTIONS = " This room has no wall to hang it on, so it falls when you let it go."


def either(names: list[str]) -> str:
    """The names as the instructions list them: "a, b or c"."""
    *others, last = names
    return f"{', '.join(others)} or {last}" if others else last


def write_room_page(game_dir: Path, room: str, output: Path | None, *, smaller_layout: bool = False, hosted: bool = False,
                    saved_baby: Path | None = None, house: list | None = None, pose_view: str | None = None,
                    songs: Path | None = None, toy_placements: Path | None = None, load_type: int = 0) -> None:
    """Write the room's page to `output`. With `house`, the list of the house page's rooms (house_browser.py), the
    room joins it instead, showing the house's `pose_view`. With `songs`, the folder of the songs render_songs.mjs
    rendered, the Family Room's records play on its Record Player (record_player.py)."""
    # A saved baby is named and drawn as the Nursery does it, and every room's page keeps it under one name.
    baby_name = save = saved_appearance = None
    portraits, worn = (), [WHITE_DIAPER]
    if saved_baby is not None:
        save = saved_baby.read_bytes()
        baby_name, load_type = saved_baby_identity(save)
        body, portraits = saved_body_and_portraits(save)
        saved_appearance = matching_saved_appearance(body)
        worn = saved_clothes(body, saved_appearance)
    module = room_module(game_dir, room)
    backdrop_name = ROOMS[room].backdrop
    width, height, indices, colors = indexed_bitmap(module.get("BMP", backdrop_name))
    larger = not smaller_layout and larger_layout(width, height)
    language = next(r.language for r in module.resources if (r.kind, r.name) == ("BMP", backdrop_name))
    # A first-fill toy of CARRIED is carried as the Nursery's ball.
    # Host::InitFillToyz creates no toy whose module is missing (VA 0x5e3709). The carried toys keep the order
    # Host::FixZOrder gives them (VA 0x5e61fc), above the room's image.
    host = toy_placements.read_bytes() if toy_placements is not None else None
    placements = None
    if host is None:
        layers = room_layers(game_dir, room, module, colors, width, height, larger)
        order = [layer["name"] for layer in layers]
        carried = sorted(((toy, point) for toy, point in first_fill_points(room, larger)
                          if toy in CARRIED and (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file()),
                         key=lambda toy: order.index(toy[0]))
    else:
        # Host::load_contained_sprites replaces the first fill. Keep the room's still toys in the foreground
        # image and let room_toys draw each saved copy of a movable toy separately.
        spec = ROOMS[room]
        still = {toy for toy, _ in (*spec.larger, *spec.smaller) if toy not in CARRIED}
        placements = saved_toy_placements(host, (*CARRIED_MODULES, *still), room)
        carried = [(toy, saved_center(records[0].rect, toy)) for toy, records in placements.items()
                   if toy in CARRIED_MODULES and (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file()]
        saved = sorted((p.record, toy, p.rect) for toy, records in placements.items() if toy in still for p in records)
        layers = room_layers(game_dir, room, module, colors, width, height, larger,
                             saved=[(toy, saved_center(rect, toy), rect) for _, toy, rect in saved])
    # A toy that the room's closets give the hand and its first fill does not place comes as a hidden model of the
    # closet's copies (babyz/rooms.md#the-closets).
    held = closet_toys(game_dir, room, module)
    books = any(toy in PICTURE_BOOKS for toy, _ in carried)
    models = [toy for toy in held if placements is not None or toy not in dict(carried)]
    larger_only = (larger_layout_toys(game_dir, ROOMS[room].larger, ROOMS[room].smaller)
                   if house is not None and not larger and placements is None else [])
    seeds, blocks, droppers, treats = container_models(game_dir, {*dict(carried), *models})
    # The Clothes Closet's closets and the baby give the hand garments, and the diaper genie takes a dirty diaper
    # (babyz/clothing.md#in-the-browser, babyz/clothing.md#the-diaper-genie-on-the-pages). The bubble suit's garments
    # never come into the hand (babyz/clothing.md#the-bath-on-the-pages).
    garments = ({name: garment for name, garment in read_garments(game_dir).items() if garment.kind <= len(KINDS)}
                if room == "Clothes Closet" else {})
    toy_layer = toy_data = toy_lines = ""
    if carried or models or garments or larger_only:
        toy_layer, toy_data, toy_lines = room_toys(game_dir, room, carried, width, height, colors, language,
                                                   models + seeds + blocks + droppers + treats, garments,
                                                   placements=placements, larger_only=larger_only)
    pictures = set(FRAME_PICTURES) & {*dict(carried), *models}
    # The Attic is the first section in the house. Install one chooser before intercom.mjs binds the
    # rooms' toys, including restored copies, and even if only the camera can supply a frame.
    if (house is None and pictures) or (house is not None and room == "Attic"):
        toy_layer = picture_tools(colors) + toy_layer
    dolls = tuple(sorted({*dict(carried), *models, *larger_only} & ALL_DOLLS))
    if house is None:
        toy_data += movable_dolls(game_dir, colors, dolls)
    # With the songs the records' layer draws the movable player, the record on it and the needle above both.
    record_layer = record_scripts = ""
    if room == "Family Room" and songs is not None:
        record_layer, record_scripts = records_view(
            game_dir, module, songs, colors, width, height, language, take_player(layers, room))
    # The closets show their catalogues above the room's image, and their slots give the hand the toys the page
    # carries (babyz/rooms.md#the-closets).
    closets = room_closets(game_dir, room, module, colors, width, height, [*dict(carried), *models, *droppers],
                           garments)
    # A closet behind doors shows its shut and its open frame itself, so it leaves the room's image.
    doors = door_closets(room, module) if closets else []
    if closets:
        record_scripts += closet_scripts(game_dir, language)
    if doors:
        record_scripts += door_sounds(room, module, language)
    # The diaper genie opens and shuts, so it leaves the room's image and draws above it, where nothing drawn after it
    # reaches its rectangle.
    genie_layer = ""
    if garments:
        genie_layer, genie_scripts = genie_view(module, colors, width, height, language)
        record_scripts += genie_scripts
    # The mirror stays in the room's image, with a drawing above it for what moves in front of its glass.
    mirror = next((layer for layer in layers if layer["name"] in MIRRORS), None)
    mirror_layer = ""
    if mirror:
        mirror_layer, mirror_script = mirror_view(mirror["draws"][0][1][0], width, height)
        record_scripts += mirror_script
    # Butterflies visit the working windows and the Back Yard (babyz/toys.md#the-flowers-and-the-butterflies).
    butterfly_layer, butterfly_script = butterfly_view(game_dir, room, colors, width, height)
    record_scripts += butterfly_script
    # Sprite_Window draws both frames at the open frame's top-left (VA 0x67820a). The Playroom's static window
    # stays in the room's picture. The house already runs the window script once, with the Nursery.
    window = next((layer for layer in layers if "window" in layer), None)
    window_layer = ""
    if window:
        closed, opened = window["window"]
        x, y, w, h = (opened[key] for key in ("left", "top", "width", "height"))
        hit = f"left:{100 * x / width}%;top:{100 * y / height}%;width:{100 * w / width}%;height:{100 * h / height}%"
        audio = f"{backdrop_name}-window-audio"
        toy_data += f'<script type="application/json" id="{audio}">{json.dumps(window_audio(module, backdrop_name))}</script>'
        window_layer = (f'<input type="checkbox" aria-label="{room} window" data-nursery-window="{window["name"]}" '
                        f'data-window-audio="{audio}" data-stain-area="{x},{y},{x + w},{y + h}" style="{hit}">'
                        + "".join(f'<img style="{hit}" src="{frame_source(frame, colors)}" alt="">'
                                  for frame in (closed, opened)))
        if house is None:
            record_scripts += inline_module(WINDOW_SCRIPT)
    # The fire burns and goes out at its switch, so it leaves the room's image and draws above it with the switch.
    # No other prop of the room reaches either (babyz/rooms.md#the-fireplace).
    fire_layer = ""
    if any(layer["name"] == FIRE for layer in layers):
        fire_layer, fire_scripts = fireplace_view(module, colors, width, height, language)
        record_scripts += fire_scripts
    # The Back Yard plays its outdoor recordings (babyz/rooms.md#the-outdoor-recordings) and hosts the visiting rabbit.
    bunny_layer = yard_scripts = ""
    if room == "Back Yard":
        if (game_dir / "Resource/Toyz/Bunny.toy").is_file():
            bunny_layer = (f'<canvas id="yard-rabbit" class="nursery-prop" data-yard-rabbit '
                           f'width="{width}" height="{height}" hidden></canvas>')
        yard_scripts = back_yard_scripts(module, language, bunny=bool(bunny_layer))
        record_scripts += yard_scripts
    # The other props and toys do not move, so they share one image above the backdrop.
    layers = [layer for layer in layers
              if layer["name"] not in dict(carried) and not (genie_layer and layer["name"] == GENIE)
              and layer["name"] not in doors and layer["name"] != FIRE and layer is not window]
    if pose_view is None:
        reach = bool(carried or models or room in ("Back Yard", "Family Room"))
        pose_view = entry_pose_view(game_dir, colors, 0, load_type, 0, room_pose=True, interactive=True,
                                    saved_appearance=saved_appearance, reach=reach, books=books,
                                    table=room == "Clothes Closet", live=True, crawl=bool(blocks),
                                    blocks=bool(blocks), slide=room == "Back Yard", couch=room == "Family Room",
                                    pillow=room == "Attic", worn=worn)
    # The Clothes Closet's changing table takes the baby when the pose view holds its frames
    # (babyz/clothing.md#the-changing-table-on-the-pages), and so does its tub, whose sounds the bath plays. The tub's
    # back and front then move separately from the room picture (babyz/clothing.md#the-bath-on-the-pages).
    table = table_attribute(room, pose_view)
    bathtub, tub_front, tub_scripts = bathtub_view(game_dir, colors, layers, pose_view, width, height, language)
    if bathtub and not toy_layer:
        # A room prepared with only the tub still needs its hand and motion handlers.
        intercom = Path(__file__).resolve().parents[2] / "web/babyz/intercom.mjs"
        toy_layer = f'<script type="module">{intercom.read_text(encoding="utf-8")}</script>'
    record_scripts += tub_scripts
    foreground = [None] * (width * height)
    draw_layers(foreground, width, height, layers)
    backdrop = image_source(png_image(width, height, indices, colors))
    props = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
    # The Dino is the Back Yard's only fixed prop. Use its transparent layer in the ride's draw order.
    slide_front = " data-slide-front" if room == "Back Yard" else ""
    # The baby enters as the playable Nursery's does: adopted index 0 of one baby, action variant 0, unturned. It is
    # drawn above the toys, as in the Nursery.
    content = "\n".join([
        f'<img class="backdrop" width="{width}" height="{height}" src="{backdrop}" alt="{room}">',
        *([butterfly_layer] if butterfly_layer else []),
        *([window_layer] if window_layer else []),
        f'<img{slide_front} style="inset:0;width:100%;height:100%" src="{props}" alt="">', *([mirror_layer] if mirror_layer else []),
        *([tub_front] if tub_front else []),
        *([genie_layer] if genie_layer else []),
        *([fire_layer] if fire_layer else []),
        *([bunny_layer] if bunny_layer else []),
        *([closets] if closets else []),
        *([food_stain_layer(width, height)] if house is not None else []),
        *([toy_layer] if toy_layer else []), *([record_layer] if record_layer else []),
        entry_center_overlay(module, width, height, 0, 1, room_pose=True, play_nursery=True, room_name=room)])
    # The pose view's soundPlay commands, the baby's voice among them, play from the script bank
    # (tools/babyz/pose_preview.py), as on the Kitchen's page.
    held_sounds = held_audio(game_dir, module, language, load_type, sound_list=f"SOUNDS_AREA_{backdrop_name}",
                             script_sounds=script_sounds(pose_view))
    # How this page prepared the room. The house page, whose rooms are the game's, leaves it out.
    toys = "as its first visit leaves it" if placements is None else "with its saved toys"
    prepared = f"The {room} {toys}, in the {'larger' if larger else 'smaller'} window layout. "
    instructions = "Press the baby near the neck and drag to carry it. Release to let go."
    if carried:
        # The hand takes the Floor Piano only by its top and the Drum only by its lower part, and a press on the
        # piano's keys plays them and one on the drum's top beats it (babyz/toys.md#the-floor-piano,
        # babyz/toys.md#the-drum). It takes a seed box only by its lower part
        # (babyz/toys.md#the-seed-boxes-and-their-seeds).
        if books:
            instructions += BOOK_INSTRUCTIONS
        names = [TOY_LABELS[toy] for toy, _ in carried
                 if toy not in PICTURE_BOOKS and toy not in ("Floor Piano", "Drum", "Medicine Bottle", "Block Bucket")
                 and not toy.endswith(" Seeds")]
        if names:
            instructions += (f" Press {either(names)} and drag to carry it. Let go to drop it, or let go while you move "
                             "it to throw it.")
        if "Rattle" in dict(carried):
            instructions += " Move the rattle quickly while you carry it to shake it."
        if "Floor Piano" in dict(carried):
            instructions += (f" Press the keys of {CARRIED['Floor Piano']} to play them, and keep pressing while you "
                             "slide along them to play one after another. Press its top edge and drag to carry it."
                             " Tab to the piano and press 1 through 7 to play a note.")
        if "Drum" in dict(carried):
            instructions += (f" Press the top of {CARRIED['Drum']} to beat it. Press its lower part and drag to carry "
                             "it. Tab to the drum and press 1 to beat it.")
    if record_layer:
        instructions += RECORD_INSTRUCTIONS
    if fire_layer:
        instructions += FIRE_INSTRUCTIONS
    # The arrows move a closet that holds more than it shows.
    if any(int(limit) > 1 for limit in re.findall(r'data-limit="(-?\d+)"', closets)):
        instructions += CLOSET_INSTRUCTIONS
    if held and closets:
        instructions += CLOSET_TOY_INSTRUCTIONS.format(either([TOY_LABELS[toy] for toy in held]))
    if garments and closets:
        instructions += CLOTHES_INSTRUCTIONS
    if doors:
        instructions += CABINET_INSTRUCTIONS
    wipes = [CARRIED[toy] for toy in ("Rag", "Towel") if toy in {*dict(carried), *models}]
    if wipes:
        instructions += WIPE_INSTRUCTIONS.format(either(wipes))
    if "Blue Brush" in {*dict(carried), *models}:
        instructions += BRUSH_INSTRUCTIONS
    if "Medicine Bottle" in {*dict(carried), *models}:
        instructions += BOTTLE_INSTRUCTIONS
    if droppers:
        instructions += DROPPER_INSTRUCTIONS
        if holds_frames(pose_view, "suckle-a-"):
            instructions += MEDICINE_INSTRUCTIONS
    if set(PILLOWS) & {*dict(carried), *models}:
        instructions += PILLOW_INSTRUCTIONS
        if '"pillow":true' in pose_view:
            instructions += " Lower the baby close to the floor over a pillow and let go to sit or sleep there."
    if pictures:
        instructions += " Right-click a picture frame to choose an indexed 8-bit BMP."
    if "Red Toy Car" in {*dict(carried), *models}:
        instructions += CAR_INSTRUCTIONS
        if house is not None:
            instructions += " On a touch screen, put the car down and hold an arrow below the room to steer."
    if "Bubble Machine" in {*dict(carried), *models}:
        instructions += BUBBLE_INSTRUCTIONS
    if "Watering Can" in {*dict(carried), *models}:
        instructions += CAN_INSTRUCTIONS
    if seeds:
        instructions += SEED_BOX_INSTRUCTIONS + (SEED_INSTRUCTIONS if room in SEED_GROUND else NO_GROUND_INSTRUCTIONS)
        if room == "Attic" and house is not None:
            instructions += " Put the whole box into the toy chest and take it out in the Back Yard to plant its seeds."
    if blocks:
        instructions += BLOCK_INSTRUCTIONS
    clock = "Cuckoo Clock" in {*dict(carried), *models}
    if clock:
        instructions += CLOCK_INSTRUCTIONS + (WALL_INSTRUCTIONS if room in WALLS else NO_WALL_INSTRUCTIONS)
    if window:
        instructions += " Press the window to open or close it."
    if butterfly_layer:
        instructions += YARD_BUTTERFLY_INSTRUCTIONS if room == "Back Yard" else BUTTERFLY_INSTRUCTIONS
    if bunny_layer:
        instructions += BUNNY_INSTRUCTIONS
    couch = room == "Family Room" and 'id="couch-actions"' in pose_view
    if couch:
        instructions += " Let go of the baby over the couch to sit it down. Lift it again when it wants out."
    slide = room == "Back Yard" and holds_frames(pose_view, "slide-down-")
    if slide:
        instructions += " Let go of the baby over the top of the dinosaur slide for a ride."
    if 'id="back-yard-audio"' in yard_scripts:
        instructions += YARD_INSTRUCTIONS
    if table:
        instructions += TABLE_INSTRUCTIONS
        if genie_layer:
            instructions += GENIE_INSTRUCTIONS
    if bathtub:
        instructions += BATH_INSTRUCTIONS
    portrait_image = "".join(
        f'<img src="{image_source(png)}" alt="Saved baby portrait {index}">'
        for index, dib in enumerate(portraits, start=1) if (png := saved_baby_portrait(dib)))
    # A box can arrive in the travelling chest even when the saved yard has no seeds.
    ground = (f' data-seed-ground="{";".join(",".join(map(str, rect)) for rect in SEED_GROUND[room])}"'
              if room in SEED_GROUND and (seeds or house is not None) else "")
    # Family Room RealInitArea appends three overlapping ledges. The first match takes the baby.
    if couch:
        ground += ' data-couch="100,120,290,300,195,275,-26;0,135,200,315,105,290,-32;0,170,140,350,50,325,-36"'
    # Back Yard RealInitArea's tall ledge, with its sit point and turn (babyz/rooms.md).
    if slide:
        ground += ' data-slide="150,100,325,225,250,220,-26"'
    # A frame or clock can arrive in the chest. Toys drawn into the room image block
    # hanging over them just as movable toys do.
    if room in WALLS and (clock or house is not None):
        placed = {toy for toy, _ in first_fill_points(room, larger)}
        if placements is not None:
            placed.update(placements)
        walls, blockers = (";".join(",".join(map(str, rect)) for rect in rows)
                           for rows in (WALLS[room], [layer["rect"] for layer in layers if layer["name"] in placed]))
        ground += f' data-wall="{walls}" data-wall-blockers="{blockers}"'
    # The Clothes Closet names its mirror's draw rectangle, which a baby in new clothes goes to look at
    # (babyz/clothing.md#the-reaction-on-the-pages).
    if mirror:
        ground += f' data-mirror="{",".join(map(str, mirror["rect"]))}"'
    scene = f'<div class="scene" data-room="{room}"{table}{bathtub}{ground}{saved_stains(host, width, height)}>{content}</div>'
    if house is not None:
        house.append(HouseRoom(RoomParts(room, (width, height), instructions, scene, data=toy_data, lines=toy_lines,
                                         scripts=record_scripts, dolls=dolls), pose_view, held_sounds))
        return
    main = f"""<main><h1>{room}</h1>{portrait_image}{f'<p>Baby: {escape(baby_name)}</p>' if baby_name else ''}<p>{prepared}{instructions}</p>{storage_panel(room, save)}
{scene}<output id="baby-touch" aria-live="polite"></output>{pose_view}</main>"""
    tail = f"""{toy_data}<script type="application/json" id="held-audio" data-diaper-status="0">{json.dumps(held_sounds)}</script>
<script>
{play_foley(room)}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);
document.addEventListener("babyz-held-cue-24", event => playFoley(heldSounds, event.detail.group, event.detail.slot));
document.addEventListener("babyz-held-scuffle", event => playFoley(heldSounds.scuffle ?? {{}}, event.detail));
{toy_lines}
</script>{record_scripts}"""
    modules = (*ROOM_MODULES, BUTTERFLY_MODULE) if butterfly_layer else ROOM_MODULES
    page = room_page(f"Babyz {room}", width, main, tail, (*modules, BUNNY_MODULE) if yard_scripts else modules)
    if hosted:
        write_hosted_nursery(page, output)
    else:
        with output.open("x", encoding="utf-8") as file:
            file.write(page)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--room", required=True, choices=sorted(ROOMS))
    parser.add_argument("--hosted", action="store_true",
                        help="Prepare a static HTTP directory with separately cacheable resources")
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    parser.add_argument("--smaller-layout", action="store_true",
                        help="Place the first fill of a shell no wider than 1000 or no taller than 680 pixels")
    parser.add_argument("--saved-baby", type=Path, help="Open the room with the name, appearance and child script of a local .baby")
    parser.add_argument("--toy-placements", type=Path, help="Use this room's Host AlpoInfo.lkv for its saved toys")
    parser.add_argument("--songs", type=Path,
                        help="Play the Family Room's records with the songs tools/babyz/render_songs.mjs rendered here")
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    if args.songs is not None and args.room != "Family Room":
        parser.error("Only the Family Room plays songs")
    try:
        write_room_page(args.game_dir, args.room, args.output, smaller_layout=args.smaller_layout, hosted=args.hosted,
                        saved_baby=args.saved_baby, songs=args.songs, toy_placements=args.toy_placements)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
