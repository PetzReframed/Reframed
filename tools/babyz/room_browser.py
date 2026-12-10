"""Write a viewable Attic, Back Yard, Clothes Closet, Family Room or Playroom with a baby to pick up and drop, from a
local Babyz installation (babyz/rooms.md)."""

import argparse
from html import escape
import json
import os
from pathlib import Path

from server.petz.assets import AssetError
from server.petz.textures import indexed_bitmap, png_image
from server.petz.ui_assets import sprite_png
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.kitchen_preview import draw_layers, larger_layout
from tools.babyz.nursery_browser import (HouseRoom, RoomParts, held_audio, image_source, matching_saved_appearance,
                                         play_foley, room_page, room_toys, saved_baby_identity, saved_baby_portrait,
                                         saved_body_and_portraits, storage_panel)
from tools.babyz.page_modules import ROOM_MODULES
from tools.babyz.pose_preview import entry_center_overlay, entry_pose_view
from tools.babyz.record_player import needleless_player, records_view
from tools.babyz.room_preview import ROOMS, first_fill_points, room_layers, room_module

# The first-fill toys these rooms let the hand carry, each one module whichever room places it, carried as the
# Nursery's ball (babyz/toys.md#the-hand-and-a-toy), with the words the instructions call them by.
CARRIED = {"Rubber Star Ball": "the ball", "Firetruck": "the fire truck", "Rattle": "the rattle",
           "Floor Piano": "the piano", "Drum": "the drum"}
RECORD_INSTRUCTIONS = (" Drag a record out of the cabinet and release it slowly over the record player to play its "
                       "song. Drag the record off the player to stop it, or right-click the player to play the song "
                       "again once it has ended. Release a record slowly over the cabinet to put it back.")


def write_room_page(game_dir: Path, room: str, output: Path | None, *, smaller_layout: bool = False, hosted: bool = False,
                    saved_baby: Path | None = None, house: list | None = None, pose_view: str | None = None,
                    songs: Path | None = None) -> None:
    """Write the room's page to `output`. With `house`, the list of the house page's rooms (house_browser.py), the
    room joins it instead, showing the house's `pose_view`. With `songs`, the folder of the songs render_songs.mjs
    rendered, the Family Room's records play on its Record Player (record_player.py)."""
    # A saved baby is named and drawn as the Nursery does it, and every room's page keeps it under one name.
    baby_name = save = saved_appearance = None
    load_type, portraits = 0, ()
    if saved_baby is not None:
        save = saved_baby.read_bytes()
        baby_name, load_type = saved_baby_identity(save)
        body, portraits = saved_body_and_portraits(save)
        saved_appearance = matching_saved_appearance(body)
    module = room_module(game_dir, room)
    backdrop_name = ROOMS[room].backdrop
    width, height, indices, colors = indexed_bitmap(module.get("BMP", backdrop_name))
    larger = not smaller_layout and larger_layout(width, height)
    language = next(r.language for r in module.resources if (r.kind, r.name) == ("BMP", backdrop_name))
    # A first-fill Rubber Star Ball, Firetruck, Rattle, Floor Piano or Drum is carried as the Nursery's ball.
    # Host::InitFillToyz creates no toy whose module is missing (VA 0x5e3709). The carried toys keep the order
    # Host::FixZOrder gives them (VA 0x5e61fc), above the room's image.
    layers = room_layers(game_dir, room, module, colors, width, height, larger)
    order = [layer["name"] for layer in layers]
    carried = sorted(((toy, point) for toy, point in first_fill_points(room, larger)
                      if toy in CARRIED and (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file()),
                     key=lambda toy: order.index(toy[0]))
    toy_layer = toy_data = toy_lines = ""
    if carried:
        toy_layer, toy_data, toy_lines = room_toys(game_dir, room, carried, width, height, colors, language)
    # The records draw above the room's image and the needle above the record on the player, so with the songs the
    # player's needle leaves that image.
    record_layer = record_scripts = ""
    if room == "Family Room" and songs is not None:
        record_layer, record_scripts = records_view(
            game_dir, module, songs, colors, width, height, language,
            needleless_player(game_dir, colors, layers, room, larger, width, height))
    # The other props and toys do not move, so they share one image above the backdrop.
    layers = [layer for layer in layers if layer["name"] not in dict(carried)]
    foreground = [None] * (width * height)
    draw_layers(foreground, width, height, layers)
    backdrop = image_source(png_image(width, height, indices, colors))
    props = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
    # The baby enters as the playable Nursery's does: adopted index 0 of one baby, action variant 0, unturned. It is
    # drawn above the toys, as in the Nursery.
    content = "\n".join([
        f'<img class="backdrop" width="{width}" height="{height}" src="{backdrop}" alt="{room}">',
        f'<img style="inset:0;width:100%;height:100%" src="{props}" alt="">',
        *([toy_layer] if toy_layer else []), *([record_layer] if record_layer else []),
        entry_center_overlay(module, width, height, 0, 1, room_pose=True, play_nursery=True, room_name=room)])
    if pose_view is None:
        pose_view = entry_pose_view(game_dir, colors, 0, load_type, 0, room_pose=True, interactive=True,
                                    saved_appearance=saved_appearance, reach=bool(carried))
    held_sounds = held_audio(game_dir, module, language, load_type, sound_list=f"SOUNDS_AREA_{backdrop_name}")
    instructions = (f"The {room} as its first visit leaves it, in the {'larger' if larger else 'smaller'} window "
                    "layout. Press the baby near the neck and drag to carry it. Release to let go.")
    if carried:
        # The hand takes the Floor Piano only by its top and the Drum only by its lower part, and a press on the
        # piano's keys plays them and one on the drum's top beats it (babyz/toys.md#the-floor-piano,
        # babyz/toys.md#the-drum).
        names = [CARRIED[toy] for toy, _ in carried if toy not in ("Floor Piano", "Drum")]
        if names:
            *others, last = names
            named = f"{', '.join(others)} or {last}" if others else last
            instructions += (f" Press {named} and drag to carry it. Let go to drop it, or let go while you move it to "
                             "throw it.")
        if "Rattle" in dict(carried):
            instructions += " Move the rattle quickly while you carry it to shake it."
        if "Floor Piano" in dict(carried):
            instructions += (f" Press the keys of {CARRIED['Floor Piano']} to play them, and keep pressing while you "
                             "slide along them to play one after another. Press its top edge and drag to carry it.")
        if "Drum" in dict(carried):
            instructions += (f" Press the top of {CARRIED['Drum']} to beat it. Press its lower part and drag to carry "
                             "it.")
    if record_layer:
        instructions += RECORD_INSTRUCTIONS
    portrait_image = "".join(
        f'<img src="{image_source(png)}" alt="Saved baby portrait {index}">'
        for index, dib in enumerate(portraits, start=1) if (png := saved_baby_portrait(dib)))
    scene = f'<div class="scene" data-room="{room}">{content}</div>'
    if house is not None:
        house.append(HouseRoom(RoomParts(room, (width, height), instructions, scene, data=toy_data, lines=toy_lines,
                                         scripts=record_scripts), pose_view, held_sounds))
        return
    main = f"""<main><h1>{room}</h1>{portrait_image}{f'<p>Baby: {escape(baby_name)}</p>' if baby_name else ''}<p>{instructions}</p>{storage_panel(room, save)}
{scene}<output id="baby-touch" aria-live="polite"></output>{pose_view}</main>"""
    tail = f"""{toy_data}<script type="application/json" id="held-audio" data-diaper-status="0">{json.dumps(held_sounds)}</script>
<script>
{play_foley(room)}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);
document.addEventListener("babyz-held-cue-24", event => playFoley(heldSounds, event.detail.group, event.detail.slot));
document.addEventListener("babyz-held-scuffle", event => playFoley(heldSounds.scuffle ?? {{}}, event.detail));
{toy_lines}
</script>{record_scripts}"""
    page = room_page(f"Babyz {room}", width, main, tail, ROOM_MODULES)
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
    parser.add_argument("--songs", type=Path,
                        help="Play the Family Room's records with the songs tools/babyz/render_songs.mjs rendered here")
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    if args.songs is not None and args.room != "Family Room":
        parser.error("Only the Family Room plays songs")
    try:
        write_room_page(args.game_dir, args.room, args.output, smaller_layout=args.smaller_layout, hosted=args.hosted,
                        saved_baby=args.saved_baby, songs=args.songs)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
