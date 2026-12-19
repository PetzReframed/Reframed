"""Write a viewable Kitchen with a baby to pick up and drop from a local Babyz installation (babyz/kitchen.md)."""

import argparse
from html import escape
import json
import os
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.textures import indexed_bitmap, png_image
from server.petz.ui_assets import sprite_png
from tools.babyz.clothing import WHITE_DIAPER, saved_clothes
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.kitchen_closet import CARRIED, CLOSET, closet_script, closet_view
from tools.babyz.kitchen_feeding import (INSTRUCTIONS, SPOON_INSTRUCTIONS, bottle_view, care_output,
                                         draw_point, feeding_scripts, scene_attribute, script_sounds, spoon_view)
from tools.babyz.kitchen_fridge import CABINET, food_models, frame_image, fridge_scripts, fridge_view, layers_image
from tools.babyz.kitchen_preview import (KITCHEN_MODULE, MAGNET_FILMSTRIPS, TRAY_DROP, draw_layers, first_fill_points,
                                         kitchen_layers, larger_layout)
from tools.babyz.kitchen_sink import sink_view
from tools.babyz.nursery_browser import (TREATS, HouseRoom, RoomParts, held_audio, image_source,
                                         matching_saved_appearance, play_foley, room_page, room_toys,
                                         saved_baby_identity, saved_baby_portrait, saved_body_and_portraits,
                                         storage_panel)
from tools.babyz.page_modules import ROOM_MODULES
from tools.babyz.pose_preview import entry_center_overlay, entry_pose_view

SINK_INSTRUCTIONS = " Press either faucet to run the water. Turn both off to stop it."
SPONGE_INSTRUCTIONS = (" Drag the sponge out of the open food closet too, and release it slowly over the closet to put "
                       "it back.")
RAG_INSTRUCTIONS = " Take the rag from the food closet too, and hold it over the baby to give the baby a wipe."
CRACKER_INSTRUCTIONS = (" Press the top of the cracker box to take out a cracker. The box always has another one. "
                        "Release a cracker slowly over the top of a box to put it back.")
COOKIE_INSTRUCTIONS = (" Take the cookie jar from the food closet too. Press the top of the jar to open or shut its "
                       "lid, and press just below the open lid to take out a cookie. Release a cookie slowly "
                       "there to put it back.")
FRIDGE_INSTRUCTIONS = (" Press the refrigerator door to open or shut it, and drag a food out of the open refrigerator. "
                       "Release it slowly over an empty place on a shelf to put it back.")


def tray_view(layer: dict, colors: list[str], width: int, height: int) -> str:
    """The first chair's Banging sequence, with its last frame, RestingA, visible before a tap."""
    # DrawExtraHackedStacked offsets each frame by the first frame's dimensions less its own, so the lower right
    # corner stays in place (VA 0x62e95e-0x62ea36).
    first = layer["tray"][0]
    right = layer["rect"][0] + first["width"]
    bottom = layer["rect"][1] + TRAY_DROP + first["height"]
    images = []
    for index, frame in enumerate(layer["tray"]):
        dx, dy = right - frame["right"], bottom - frame["bottom"]
        attributes = f'data-chair-frame="{index}" transform="translate({dx} {dy})"'
        images.append(frame_image(frame, colors, attributes + (' display="none"' if index < 11 else "")))
    # The frames are defined once and drawn through <use>: here, below the baby's place, for the empty chair, and by
    # the playback again after the baby while the chair holds it (web/babyz/entry-playback.mjs drawParts,
    # babyz/kitchen.md#the-prepared-kitchen). The group carries its rendering to both places. Defined in <defs>, it
    # is not one of the layer's own groups, which the camera photographs as sprites (web/babyz/camera.mjs).
    return (f'<svg class="nursery-prop" aria-hidden="true" viewBox="0 0 {width} {height}"><defs>'
            f'<g id="chair-tray-frames" style="image-rendering:pixelated">{"".join(images)}</g></defs>'
            f'<use href="#chair-tray-frames"/></svg>')


def write_kitchen_page(game_dir: Path, output: Path | None, *, smaller_layout: bool = False, hosted: bool = False,
                       saved_baby: Path | None = None, house: list | None = None, crib: bool = False) -> None:
    """Write the Kitchen's page to `output`. With `house`, the list of the house page's rooms (house_browser.py), the
    Kitchen joins it instead. With `crib` its pose view also holds the frames of the Nursery's crib and of sleep, the
    reach for an offered toy and the Clothes Closet's changing table, for a page that holds those rooms too, and the
    crawl, the walk toward a toy and the play with it, as the playable Nursery's does
    (babyz/autonomous-play.md#the-crawl)."""
    # A saved baby is named and drawn as the Nursery does it, and the two pages keep it under one name.
    baby_name = save = saved_appearance = None
    load_type, portraits, worn = 0, (), [WHITE_DIAPER]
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
    layers = kitchen_layers(game_dir, room, colors, width, height, larger)
    # The refrigerator's cabinet is the last prop, so the other props draw below it. The magnets, the first toys in
    # the order, draw only while its door is shut, then the toys the hand does not carry (babyz/kitchen.md).
    index = next(i for i, layer in enumerate(layers) if layer["name"] == CABINET)
    after = [layer for layer in layers[index + 1:] if layer["name"] != "Milk Bottle"]
    magnets = [layer for layer in after if layer["name"] in MAGNET_FILMSTRIPS]
    toys = [layer for layer in after if layer["name"] not in MAGNET_FILMSTRIPS]
    fridge = fridge_view(game_dir, room, colors, width, height, language, layers[index])
    sink, sink_script = sink_view(room, colors, width, height, language)
    bottle_point = dict(first_fill_points(larger)).get("Milk Bottle")
    chair_rect = next((layer["rect"] for layer in layers if layer["name"] == "High Chair"), None)
    chair = chair_rect if bottle_point else None
    pose_view = entry_pose_view(game_dir, colors, 0, load_type, 0, room_pose=True, interactive=True,
                                saved_appearance=saved_appearance, chair=chair is not None, crib=crib, reach=crib,
                                table=crib, live=True, crawl=crib, music=crib, books=crib, worn=worn)
    live = 'id="baby-live"' in pose_view
    bottle = bottle_view(game_dir, colors, width, height, bottle_point, live=live)
    feeding = scene_attribute(chair, pose_view) if bottle else ""
    # The spoon feeding needs the chair, the bite and layered actions in the pose view, the Spoon and the food closet
    # the hand takes it from. The closet then draws apart from the other props, which it does not overlap, so drawing
    # it after them keeps the room's look (babyz/kitchen.md#the-food-closet).
    closet_layer = next((layer for layer in layers[:index] if layer["name"] == CLOSET), None)
    spoon = (spoon_view(game_dir, colors, width, height, draw_point(closet_layer["rect"]), fridge["colors"], live=live)
             if feeding and closet_layer and 'id="layered-bite"' in pose_view else "")
    closet = closet_view(game_dir, room, colors, width, height, closet_layer) if spoon else ""
    # The foods the closet gives that the refrigerator does not hold come as models (babyz/kitchen.md#the-food-closet).
    models = food_models(game_dir, room, colors, width, height, language) if closet else {"foods": "", "sounds": {}}
    fridge["sounds"]["foods"].update(models["sounds"])
    # The closet's toys the hand carries as the other rooms' toys come as hidden models of the closet's copies
    # (babyz/kitchen.md#the-food-closet).
    carried = [toy for toy in CARRIED if f'data-takes="{CARRIED[toy]}"' in closet]
    # The first fill's Cracker Box is then the room's own box, carried at its point and left out of the image of the
    # other toys, and the model of the closet's copies. The treats of each carried box come as hidden models
    # (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
    box = [("Cracker Box", dict(first_fill_points(larger))["Cracker Box"])] if "Cracker Box" in carried else []
    hidden = ([toy for toy in carried if toy != "Cracker Box"] +
              [treat for treat, (module, _) in TREATS.items() if module in carried])
    toy_layer, toy_data, toy_lines = (room_toys(game_dir, "Kitchen", box, width, height, colors, language, hidden)
                                      if carried else ("", "", ""))
    backdrop = image_source(png_image(width, height, indices, colors))
    below = [None] * (width * height)
    draw_layers(below, width, height, [layer for layer in layers[:index] if not closet or layer is not closet_layer])
    props = image_source(sprite_png({"width": width, "height": height, "indices": below}, colors))
    foreground = [None] * (width * height)
    tray = ""
    if feeding:
        for layer in toys:
            if "tray" in layer:
                tray = tray_view(layer, colors, width, height)
                # Only the chair remains in the static image, so a moving frame can uncover the room behind it.
                layer["draws"] = layer["draws"][:1]
    draw_layers(foreground, width, height, [layer for layer in toys if layer["name"] not in carried])
    toy_image = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
    # The baby enters as the playable Nursery's does: adopted index 0 of one baby, action variant 0, unturned.
    content = "\n".join([
        f'<img class="backdrop" width="{width}" height="{height}" src="{backdrop}" alt="Kitchen">',
        f'<img style="inset:0;width:100%;height:100%" src="{props}" alt="">', sink, closet, fridge["images"],
        layers_image(magnets, colors, width, height, ' data-fridge-shown="shut"') if magnets else "",
        f'<img style="inset:0;width:100%;height:100%" src="{toy_image}" alt="">', tray,
        entry_center_overlay(room, width, height, 0, 1, room_pose=True, play_nursery=True, room_name="Kitchen"),
        bottle, fridge["foods"], models["foods"], toy_layer, spoon if closet else ""])
    held_sounds = held_audio(game_dir, room, language, load_type, sound_list="SOUNDS_AREA_KITCHEN",
                             script_sounds=script_sounds(pose_view))
    # How this page prepared the room. The house page, whose rooms are the game's, leaves it out.
    prepared = (f"The Kitchen after its first fill in the {'larger' if larger else 'smaller'} window layout, "
                "with its doors shut and one high chair. ")
    instructions = ("Press the baby near the neck and drag to carry it. Release to let go." +
                    (INSTRUCTIONS if feeding else "") + FRIDGE_INSTRUCTIONS + (SPOON_INSTRUCTIONS if closet else "") +
                    (SINK_INSTRUCTIONS if sink else "") +
                    (SPONGE_INSTRUCTIONS if "Sponge" in carried else "") +
                    (RAG_INSTRUCTIONS if "Rag" in carried else "") +
                    (CRACKER_INSTRUCTIONS if box else "") +
                    (COOKIE_INSTRUCTIONS if "Cookie Jar" in carried else ""))
    portrait_image = "".join(
        f'<img src="{image_source(png)}" alt="Saved baby portrait {index}">'
        for index, dib in enumerate(portraits, start=1) if (png := saved_baby_portrait(dib)))
    # The high chair sorts before every toy (its offset is -50,000), so a toy that falls over it falls in front of it
    # (AlpoSprite::DoDefaultPhysics, VA 0x644e3c-0x645151, babyz/nursery.md#what-a-falling-toy-meets).
    case = f' data-chair-rect="{",".join(map(str, chair_rect))}"' if chair_rect else ""
    # The care line starts from the saved baby's fields when the page is prepared with one.
    scene = f'<div class="scene" data-room="Kitchen"{feeding}{case}>{content}</div>'
    below = care_output(save) if feeding else ""
    scripts = (f'{feeding_scripts(game_dir, language, spoon=bool(closet)) if feeding else ""}{fridge_scripts(fridge["sounds"])}'
               f'{closet_script(game_dir, room, language) if closet else ""}{sink_script}')
    if not carried:
        # The Milk Bottle, the Spoon and the foods fall by the movable toys' module, which the closet's carried toys
        # bring with them (room_toys, babyz/kitchen.md#the-fall-of-the-kitchens-toys). A Kitchen without them holds the
        # module alone.
        motion = Path(__file__).resolve().parents[2] / "web/babyz/intercom.mjs"
        scripts += f'<script type="module">{motion.read_text(encoding="utf-8")}</script>'
    if house is not None:
        house.append(HouseRoom(RoomParts("Kitchen", (width, height), instructions, scene, below=below, data=toy_data,
                                         lines=toy_lines, scripts=scripts), pose_view, held_sounds))
        return
    main = f"""<main><h1>Kitchen</h1>{portrait_image}{f'<p>Baby: {escape(baby_name)}</p>' if baby_name else ''}<p>{prepared}{instructions}</p>{storage_panel("Kitchen", save)}
{scene}<output id="baby-touch" aria-live="polite"></output>{below}{pose_view}</main>"""
    tail = f"""{toy_data}<script type="application/json" id="held-audio" data-diaper-status="0">{json.dumps(held_sounds)}</script>
<script>
{play_foley("Kitchen")}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);
document.addEventListener("babyz-held-cue-24", event => playFoley(heldSounds, event.detail.group, event.detail.slot));
document.addEventListener("babyz-held-scuffle", event => playFoley(heldSounds.scuffle ?? {{}}, event.detail));
{toy_lines}
</script>{scripts}"""
    page = room_page("Babyz Kitchen", width, main, tail, ROOM_MODULES)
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
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    try:
        write_kitchen_page(args.game_dir, args.output, smaller_layout=args.smaller_layout, hosted=args.hosted,
                           saved_baby=args.saved_baby)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
