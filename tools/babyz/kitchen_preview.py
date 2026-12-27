"""Write a local PNG of the Kitchen as its first visit leaves it, from a Babyz installation (babyz/kitchen.md)."""

import argparse
import os
from pathlib import Path
import struct

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap, png_image
from tools.babyz.nursery_preview import (RESTING_3D_TOYS, centering_offset, draw_frame, draw_shapes, named_frame,
                                        resting_3d_toy, saved_frame_offset, toy_filmstrip)
from tools.babyz.room_inventory import ALPO_INFO_SIZE

KITCHEN_MODULE = "Resource/Area/Kitchen.env"
# Sprite_Bi_State_Alpo::Init, SpriteContainer::initialize_container and Kitchen_Microwave::Init give a prop this depth
# offset (Babyz.exe VA 0x658c06 and 0x664ad5, Kitchen RVA 0x33d0). ToySprite::InitToy gives a toy 0 (VA 0x679118).
PROP_DEPTH = -50000
# The props that draw anything with their doors shut, in the order InitTempAlpo creates them (Kitchen RVA 0x55c0):
# the filmstrip, the frame drawn, the frame whose bounds are the draw rectangle, and the drawn frame's top-left in it.
# The door, faucet and water props draw nothing in state 0.
FRESH_PROPS = (
    # Kitchen_Microwave::Init takes MWave_Entire's bounds (RVA 0x3482-0x350a). Shut and off, Draw puts MWave_Closed
    # 37 pixels right and 8 down in them (RVA 0x3bc5-0x3c42).
    ("KITCHEN_MWAVE", "MWave_Closed", "MWave_Entire", (37, 8)),
    # Sprite_Window::Draw shows <name>_State0 in state 0 at the State1 rectangle (VA 0x67820a-0x67829d).
    ("KITCHEN_FR_WIND", "FR_Wind_State0", "FR_Wind_State1", (0, 0)),
    ("KITCHEN_R_WIND", "R_Wind_State0", "R_Wind_State1", (0, 0)),
    ("KITCHEN_L_WIND", "L_Wind_State0", "L_Wind_State1", (0, 0)),
    # While a door is shut, SpriteCloset::Draw and SpriteCabinet::Draw show CabClosed at the container's rectangle,
    # the EntireArea bounds (VA 0x662676-0x6626eb, 0x65cda7-0x65ce0d, 0x664c51-0x664cd5).
    ("KITCHEN_CLOSET", "CabClosed", "EntireArea", (0, 0)),
    ("KITCHEN_FREEZER_CABINET", "CabClosed", "EntireArea", (0, 0)),
    ("KITCHEN_FRIDGE_CABINET", "CabClosed", "EntireArea", (0, 0)),
    ("KITCHEN_L_CABINET", "CabClosed", "EntireArea", (0, 0)),
    ("KITCHEN_M_CABINET", "CabClosed", "EntireArea", (0, 0)),
)
# The 2D first-fill toys and the filmstrip each module's string 1002 names.
RESTING_FILMSTRIPS = {"Cracker Box": "CRACKER_BOX_X1", "Yellow Flowers Plant": "PLANT_X2"}
# The reference saved Kitchen holds the plant with its bottom on its point, the bottom of the counter ledge
# (295, 170)-(437, 190). Which routine moves it there after InitFillToyz centres it is not established.
BOTTOM_ON_POINT = {"Yellow Flowers Plant"}
# Sprite_Kitchen_Magnet::InitToyResources loads one filmstrip per letter type (VA 0x632a4a-0x632b3f).
MAGNET_FILMSTRIPS = ("KITCHEN_MAGNET_B1", "KITCHEN_MAGNET_B2", "KITCHEN_MAGNET_A", "KITCHEN_MAGNET_Y",
                     "KITCHEN_MAGNET_Z")
# RealFillOnce's five magnets in the larger layout: letter type and SetDrawPoint (Kitchen RVA 0x5000-0x5307).
MAGNETS = ((0, (136, 159)), (2, (160, 171)), (1, (189, 167)), (3, (219, 145)), (4, (239, 186)))
# create_necessary_highchairs puts the first chair here on every entry. The larger Kitchen adds the reversed
# chair for more than one adopted baby (Kitchen RVA 0x6b30-0x6ce7).
HIGH_CHAIR = (583, 421)
SECOND_CHAIR = (200, 550)
# While the chair shows RestingA, DrawExtraHackedStacked puts the tray's RestingA 47 pixels below the chair's top-left
# (Babyz.exe VA 0x62e65e-0x62e794, 0x62e8a2).
TRAY_DROP = 47
REVERSED_TRAY_SHIFT = 7


def larger_layout(width: int, height: int) -> bool:
    # RealFillOnce takes its larger layout for a shell wider than 1000 and taller than 680 (RVA 0x4ecb-0x4eeb).
    return width > 1000 and height > 680


def first_fill_points(larger: bool) -> list[tuple[str, tuple[int, int]]]:
    # Area_Kitchen::RealFillOnce creates these toys in order through Host::InitFillToyz (RVA 0x4eb0).
    if larger:
        return [("Cracker Box", (848, 407)), ("Pink Rag Doll", (799, 536)), ("Milk Bottle", (387, 518)),
                ("Yellow Flowers Plant", (343, 190))]
    return [("Cracker Box", (287, 364)), ("Milk Bottle", (364, 383))]


def frame_layer(name: str, frame: dict, dx: int, dy: int) -> dict:
    rect = (frame["left"] + dx, frame["top"] + dy, frame["right"] + dx, frame["bottom"] + dy)
    return {"name": name, "rect": rect, "key": rect[3], "draws": [(draw_frame, (frame, dx, dy))]}


def high_chair_layer(game_dir: Path, *, reverse: bool = False) -> dict:
    """The empty chair, its tray at rest, and the twelve frames for each tap."""
    name = "HIGHCHAIR_X1_REV" if reverse else "HIGHCHAIR_X1"
    frames = toy_filmstrip(game_dir, "High Chair", name)
    # InitToyResources shows RestingA from the start (Babyz.exe VA 0x62bfcb-0x62c007).
    chair = frames[named_frame(frames, name, "RestingA")]
    layer = frame_layer("High Chair", chair, *centering_offset(chair, SECOND_CHAIR if reverse else HIGH_CHAIR))
    if {"GrabbedA", "DroppedA"} <= {frame["name"] for frame in frames}:
        layer["chair_frames"] = frames
    trays = toy_filmstrip(game_dir, "High Chair", "HIGHCHAIR_TRAY_X1")
    resting = named_frame(trays, "HIGHCHAIR_TRAY_X1", "RestingARev" if reverse else "RestingA")
    tray = trays[resting]
    if resting >= 11 and trays[resting - 11]["name"] == ("BangingRev" if reverse else "Banging"):
        layer["tray"] = trays[resting - 11:resting + 1]
    left, top = layer["rect"][:2]
    layer["tray_left"] = left + (REVERSED_TRAY_SHIFT if reverse else 0)
    layer["draws"].append((draw_frame, (tray, layer["tray_left"] - tray["left"], top + TRAY_DROP - tray["top"])))
    return layer


def first_fill_magnets(game_dir: Path):
    """The larger Kitchen's five letters, also used to restore a moved letter in the smaller house."""
    if not (game_dir / "Resource/Toyz/Kitchen Magnet.toy").is_file():
        return
    for letter, point in MAGNETS:
        name = MAGNET_FILMSTRIPS[letter]
        frames = toy_filmstrip(game_dir, "Kitchen Magnet", name)
        # Leaving Limbo, the magnet shows RestingA centred on its point. on_drop_onto_fridge then pushes Stuck
        # (VA 0x632feb-0x633035), and Filmstrip::MoveFrameRect moves the rectangle by the change of artwork
        # origin (VA 0x4ab9be).
        dx, dy = centering_offset(frames[named_frame(frames, name, "RestingA")], point)
        layer = frame_layer(name, frames[named_frame(frames, name, "Stuck")], dx, dy)
        layer.update(magnet=frames, stuck=True, fridge=True, placement=None, instance="")
        yield layer


def kitchen_layers(game_dir: Path, room: PeFile, colors: list[str], width: int, height: int,
                   larger: bool, *, saved: bytes | None = None) -> list[dict]:
    """The props and toys in draw order. With a host file, the page supplies the movable toys separately and this
    layer draws the saved plant, doll and magnets. The chair belongs to every visit."""
    layers = []
    for name, comment, area, (ox, oy) in FRESH_PROPS:
        frames = decode_legacy_filmstrip(room.get("FLH", name), room.get("FLM", name))["frames"]
        frame, bounds = frames[named_frame(frames, name, comment)], frames[named_frame(frames, name, area)]
        # DrawFilmstripImage puts a frame's top-left at the top-left of the rectangle it is given
        # (VA 0x4abd77-0x4abdbd).
        dx, dy = bounds["left"] + ox - frame["left"], bounds["top"] + oy - frame["top"]
        layer = frame_layer(name, frame, dx, dy)
        # Host::FixZOrder sorts by the draw rectangle's bottom plus the depth offset (VA 0x5e61fc).
        layer["key"] = bounds["bottom"] + PROP_DEPTH
        layers.append(layer)
        if name.endswith("_WIND"):
            layer["window"] = frame, bounds
        if name == "KITCHEN_MWAVE" and {"MWave_Open", "MWave_On"} <= {f["name"] for f in frames}:
            layer["microwave"] = frames
        if name in ("KITCHEN_FRIDGE_CABINET", "KITCHEN_FREEZER_CABINET"):
            # EntireArea matches the door's State1 bounds. CabClosed can extend beyond them.
            layer["door"] = bounds["left"], bounds["top"], bounds["right"], bounds["bottom"]
            if name == "KITCHEN_FRIDGE_CABINET":
                fridge = layer["door"]
    toys = game_dir / "Resource/Toyz"
    if saved is None:
        entries = [(toy, point, None, "") for toy, point in first_fill_points(larger)]
    else:
        from tools.babyz.nursery_browser import saved_center, saved_toy_placements, toy_instances
        placements = saved_toy_placements(saved, ("Yellow Flowers Plant", "Pink Rag Doll", "Kitchen Magnet"), "Kitchen")
        entries = [(toy, None, record, suffix) for toy, copies in placements.items()
                   for record, suffix in toy_instances(copies)]
        entries.sort(key=lambda entry: entry[2].record)
    # A toy whose module is missing is not created (Host::InitFillToyz, VA 0x5e3709).
    for toy, point, record, suffix in entries:
        if not (toys / f"{toy}.toy").is_file():
            continue
        if toy == "Kitchen Magnet":
            # Host::load_contained_sprites, type 33 (VA 0x5e4f20). Only a stuck magnet restores the extra
            # SetDrawPoint after pushing Stuck. A loose magnet keeps its ordinary draw rectangle.
            kind, stuck, letter, x, y = struct.unpack_from("<5i", saved, record.record * ALPO_INFO_SIZE + 0x2bc)
            if kind != 33 or not 0 <= letter < len(MAGNET_FILMSTRIPS):
                continue
            name = MAGNET_FILMSTRIPS[letter]
            frames = toy_filmstrip(game_dir, toy, name)
            frame = frames[named_frame(frames, name, "Stuck" if stuck else "RestingA")]
            rect = (x, y, x, y) if stuck else record.rect
            layer = frame_layer(name, frame, *saved_frame_offset(frame, rect, width, height, toy, clip_to_playpen=True))
            # Sprite_Kitchen_Magnet::Draw hides only the stuck letters on the door that opens (VA 0x633422).
            x, y = saved_center(layer["rect"], toy)
            layer.update(magnet=frames, stuck=bool(stuck), placement=record, instance=suffix,
                         fridge=bool(stuck and fridge[0] <= x < fridge[2] and fridge[1] <= y < fridge[3]))
            layers.append(layer)
        elif toy in RESTING_FILMSTRIPS:
            name = RESTING_FILMSTRIPS[toy]
            frames = toy_filmstrip(game_dir, toy, name)
            # Leaving Limbo, an unheld toy shows RestingA (ToySprite::RemInHostExtraCode, VA 0x67a2fc), centred on
            # the point InitFillToyz gave it.
            frame = frames[named_frame(frames, name, "RestingA")]
            if record is None:
                dx, dy = centering_offset(frame, point)
                if toy in BOTTOM_ON_POINT:
                    dy = point[1] - frame["bottom"]
            else:
                dx, dy = saved_frame_offset(frame, record.rect, width, height, toy, clip_to_playpen=True)
            layers.append(frame_layer(toy, frame, dx, dy))
        elif toy in RESTING_3D_TOYS:
            if record is not None:
                point = saved_center(record.rect, toy)
            if placed := resting_3d_toy(game_dir, colors, toy, point, width, height):
                layers.append({"name": toy, "rect": placed["rect"], "key": placed["rect"][3],
                               "draws": [(draw_shapes, (placed["shapes"], colors, placed["origin"]))]})
    if saved is None and larger:
        layers.extend(first_fill_magnets(game_dir))
    if (toys / "High Chair.toy").is_file():
        layers.append(high_chair_layer(game_dir))
    # FixZOrder swaps neighbours only when the later key is smaller, so equal keys keep creation order (VA 0x5e6250).
    return sorted(layers, key=lambda layer: layer["key"])


def draw_layers(indices: bytearray | list[int | None], width: int, height: int, layers: list[dict]) -> None:
    for layer in layers:
        for draw, arguments in layer["draws"]:
            draw(indices, width, height, *arguments)


def write_preview(game_dir: Path, output: Path, *, smaller_layout: bool = False) -> None:
    room = PeFile(game_dir / KITCHEN_MODULE)
    width, height, indices, colors = indexed_bitmap(room.get("BMP", "KITCHEN"))
    composite = bytearray(indices)
    larger = not smaller_layout and larger_layout(width, height)
    draw_layers(composite, width, height, kitchen_layers(game_dir, room, colors, width, height, larger))
    png = png_image(width, height, bytes(composite), colors)
    with output.open("xb") as file:
        file.write(png)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    parser.add_argument("--smaller-layout", action="store_true",
                        help="Place the first fill of a shell no wider than 1000 or no taller than 680 pixels")
    parser.add_argument("output", type=Path, help="Path for a new PNG file")
    args = parser.parse_args()
    if not args.game_dir:
        parser.exit(2, "Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation.\n")
    try:
        write_preview(args.game_dir, args.output, smaller_layout=args.smaller_layout)
    except (AssetError, OSError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
