"""Write a local PNG of the Attic, Back Yard, Clothes Closet, Family Room or Playroom as its first visit leaves it,
from a Babyz installation (babyz/rooms.md)."""

import argparse
import os
from pathlib import Path
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap, png_image
from tools.babyz.kitchen_preview import PROP_DEPTH, draw_layers, frame_layer, larger_layout
from tools.babyz.nursery_preview import (RESTING_3D_TOYS, centering_offset, draw_frame, draw_shapes, named_frame,
                                        resting_3d_toy, saved_frame_offset, toy_filmstrip)


class Prop(NamedTuple):
    """A prop that draws at rest: its filmstrip, the frame it draws and the frame whose bounds are its rectangle."""
    filmstrip: str
    frame: str
    bounds: str


class Room(NamedTuple):
    # The backdrop, which also names the surface map and the room's sound list.
    backdrop: str
    # The props that draw anything on a first visit, in the order InitTempAlpo creates them.
    props: tuple[Prop, ...]
    # RealFillOnce's toys and points in the larger layout and in the other one.
    larger: tuple[tuple[str, tuple[int, int]], ...]
    smaller: tuple[tuple[str, tuple[int, int]], ...]
    # The toys InitTempAlpo places on every entry while its field is empty, with the larger and the other point.
    entry: tuple[tuple[str, tuple[int, int], tuple[int, int]], ...] = ()


# Sprite_Window::Draw shows <name>_State0 in state 0 at the State1 rectangle (VA 0x67820a-0x6782a2).
# Sprite_Dumb_Alpo::Init and Sprite_Smart_Alpo_Prop::Init jump to the frame their name or group names and take its
# bounds (VA 0x667b2f-0x667c01, 0x676a0d-0x676a97). AlpoSprite::Draw draws the current frame there (VA 0x649942).
# A closet without a door draws EntireArea only when its constructor's fifteenth argument, stored at VA 0x65fd72,
# asks for it, and the closet of a shut door draws CabClosed (SpriteCloset::Draw, VA 0x662645-0x6626eb,
# 0x6626f0-0x662738). Two-state props in state 0 and tri-state buttons at rest draw nothing (VA 0x659b41, 0x676f67,
# 0x677c9d-0x677cc6), and so do the cabinet doors, whose closets draw them.
ROOMS = {
    # Area_Attic::InitTempAlpo builds the window, then the storage closet, which draws only its contents (RVA 0x1640).
    "Attic": Room("ATTIC", (Prop("ATTIC_WINDOW", "Window_State0", "Window_State1"),),
                  (("Stuffed Man", (793, 607)), ("Brown Rag Doll", (562, 458)), ("Blue Pillow", (641, 565)),
                   ("White Pillow", (268, 616))),
                  (("Brown Rag Doll", (473, 448)),)),
    # Area_BackYard::InitTempAlpo builds the dino (RVA 0x22e0).
    "Back Yard": Room("BACKYARD", (Prop("BACKYARD_DINO", "Dino", "Dino"),),
                      (("Beach Ball", (595, 606)), ("Watering Can", (933, 436)), ("Tulip Seeds", (822, 453)),
                       ("Rubber Duo Ball", (486, 630))),
                      (("Beach Ball", (456, 340)), ("Watering Can", (694, 296)), ("Tulip Seeds", (605, 330)),
                       ("Rubber Duo Ball", (561, 365)))),
    # Area_ClothesCloset::InitTempAlpo places the BathTub, then builds the mirror, the diaper genie and six closets with
    # the medicine cabinet's doors (RVA 0x2ae0). The socks, diaper and misc closets draw only their contents.
    "Clothes Closet": Room("CLOTHESCLOSET", (
        Prop("CHANGEROOM_MIRROR", "EntireArea", "EntireArea"),
        # DiaperGenie::Init shows Closed unless its saved state is 1 (RVA 0x19d5-0x1a08), and its Draw draws the
        # current frame in either state (RVA 0x17f0).
        Prop("CHANGEROOM_DIAPER_GENIE", "Closed", "Closed"),
        Prop("CHANGEROOM_CLOTHESCLOS", "EntireArea", "EntireArea"),
        Prop("CHANGEROOM_CLOTHESCLOS_BOTTOM", "EntireArea", "EntireArea"),
        Prop("CHANGEROOM_MEDCAB", "CabClosed", "EntireArea")),
        (("Blue Brush", (705, 580)), ("Rag", (340, 626)), ("Rubber Ducky", (657, 619)), ("Towel", (735, 620))),
        (("Blue Brush", (639, 391)), ("Rag", (601, 432)), ("Rubber Ducky", (575, 390))),
        (("BathTub", (500, 600), (402, 465)),)),
    # Area_FamilyRoom::InitTempAlpo places the Record Player, then builds the record closet mask, the window, the
    # fireplace switch, the fireplace and the record cabinet, which draws only its records (RVA 0x2510).
    "Family Room": Room("FAMILYROOM", (
        Prop("RECORD_CLOSET_MASK", "Mask", "Mask"),
        Prop("FAMILYROOM_WIND", "Window_State0", "Window_State1"),
        # The fire starts in its FireNormal group (RVA 0x2a1d-0x2a3d). Sprite_Family_Room_Fireplace::RunUpdate pushes
        # the burning groups only while the fire is lit (RVA 0x140e-0x1416). The constructor clears that flag and the
        # switch's callback sets it when the switch turns on (RVA 0x11ed, 0x17a7).
        Prop("FAMILYROOM_FIRE", "FireNormal", "FireNormal")),
        (("Teddy Bear", (225, 392)), ("Tall Green Plant", (939, 278)), ("Cuckoo Clock", (930, 48)),
         ("Train", (943, 513)), ("Plane", (870, 437))),
        (("Teddy Bear", (225, 392)),),
        (("Record Player", (629, 490), (445, 439)),)),
    # Area_Playroom::InitTempAlpo builds the window, the static window and the toy closet, which draws only its
    # contents (RVA 0x1600).
    "Playroom": Room("PLAYROOM", (Prop("PLAYROOM_WIND", "Window_State0", "Window_State1"),
                                  Prop("PLAYROOM_STATIC_WINDOW", "Static_Wind", "Static_Wind")),
                     (("Rubber Star Ball", (217, 600)), ("Rattle", (385, 640)), ("Floor Piano", (888, 517)),
                      ("Drum", (705, 524)), ("Firetruck", (586, 615)), ("Big Teddy Bear", (800, 275))),
                     (("Rubber Star Ball", (215, 462)), ("Rattle", (553, 482)), ("Drum", (100, 407)))),
}
# The 2D toys of these rooms and the filmstrip each module's string 1002 names. Sprite_BathTub_X1::InitToyResources
# adds _Back to the name for the tub and _Front for its front (BathTub RVA 0x1a81-0x1a9e, 0x1b66-0x1b83).
RESTING_FILMSTRIPS = {
    "Stuffed Man": "CHEW_W1", "Blue Pillow": "PILL_B1", "White Pillow": "PILL_W1", "Beach Ball": "BALL_B2",
    "Watering Can": "WCAN_X1", "Tulip Seeds": "SBOX_T1", "Rubber Duo Ball": "BALL_D1", "Blue Brush": "BRUS_D1",
    "Rag": "RAG_X1", "Rubber Ducky": "DUCKY_X1", "Towel": "TOWEL_X1", "BathTub": "BATHTUB_X1_BACK",
    "Tall Green Plant": "PLANT_X1", "Cuckoo Clock": "CLOC_C1", "Train": "TRAIN_X1", "Plane": "PLANE_X1",
    "Record Player": "RECORD_PLAYER_X1", "Rubber Star Ball": "BALL_S1", "Floor Piano": "PIANO_F1", "Drum": "DRUM_X1",
    "Firetruck": "TRUK_F1"}
# The toys that do not rest in RestingA.
# - Sprite_Cloc's constructor clears the physical flag (VA 0x6977eb). For a clock that is not physical,
#   Sprite_Cloc::InitToyExtraCode pushes HangingA with the depth offset -40,000 and RemInHostExtraCode makes HangingA
#   the resting group (VA 0x697ad8-0x697b46, 0x69833d-0x6983a8).
# - Sprite_BathTub_X1::RemInHostExtraCode makes Back the resting group (BathTub RVA 0x27fe-0x282e).
RESTING_GROUPS = {"Cuckoo Clock": "HangingA", "BathTub": "Back"}
HANGING_DEPTH = -40000
# Sprite_Record_Player_X1::RemInHostExtraCode rests the player and, while it does not play, its needle in RestingA
# (VA 0x63a478, 0x63a4bd-0x63a4fa). Its Draw puts the needle's top-right corner 54 pixels right of and 35 above the
# player's draw point, the middle of its rectangle (VA 0x63a637-0x63a697, XSprite::GetDrawPoint VA 0x42c6e0).
NEEDLE_FILMSTRIP = "RECORD_PLAYER_NEEDLE_X1"
NEEDLE_CORNER = (54, -35)
# Sprite_BathTub_X1::InitToyExtraCode stops the slosh counter and clears the slosh state (BathTub RVA 0x18ee-0x18fe).
# Draw then draws the tub, the toys it holds and the first SloshSmall frame of the front 15 pixels below the tub's
# top-left (RVA 0x2f44, 0x2f8c-0x2fb0, 0x2fb0-0x308c, 0x30fa-0x3144).
BATHTUB_FRONT = "BATHTUB_X1_FRONT"
BATHTUB_FRONT_DROP = 15
# Mirror::Init gives the mirror the Reflective adjective (38) at 100 and keeps its EntireArea frame, index 253
# included, as a mask (Clothes Closet RVA 0x128e-0x1297, 0x138c-0x13bb). Mirror::Draw draws the frame, keeps the strip
# 215 pixels to its left as its reflected rectangle (RVA 0x1455-0x14a3) and copies its own port into the pixels where
# the mask holds 253, left to right flipped (RVA 0x14b4-0x14ea, XDrawPort::XCopyBitsMask VA 0x47a185-0x47a1cf). After
# every draw Oberon::Run copies the screen's strip into that port (VA 0x5f3347-0x5f33e5).
MIRRORS = {"CHANGEROOM_MIRROR"}
MIRROR_STRIP = 215


def room_module(game_dir: Path, room: str) -> PeFile:
    return PeFile(game_dir / f"Resource/Area/{room}.env")


def draw_mirror(indices: bytearray | list[int | None], width: int, height: int, frame: dict, backdrop: bytes) -> None:
    """The mirror's frame, then its glass: the strip to its left as drawn so far, flipped left to right. A pixel
    nothing has drawn on shows the backdrop."""
    draw_frame(indices, width, height, frame)
    left, top, w = frame["left"], frame["top"], frame["width"]
    for y in range(max(0, top), min(height, top + frame["height"])):
        row = (top + frame["height"] - 1 - y) * frame["stride"]
        for x in range(max(0, left), min(width, left + w)):
            source = left - MIRROR_STRIP + w - 1 - (x - left)
            if frame["pixels"][row + x - left] == 253 and 0 <= source < width:
                drawn = indices[y * width + source]
                indices[y * width + x] = backdrop[y * width + source] if drawn is None else drawn


def first_fill_points(room: str, larger: bool) -> list[tuple[str, tuple[int, int]]]:
    """RealFillOnce's toys in creation order, then the toys InitTempAlpo places on every entry."""
    spec = ROOMS[room]
    entry = [(toy, point if larger else other) for toy, point, other in spec.entry]
    return [*(spec.larger if larger else spec.smaller), *entry]


def toy_layer(game_dir: Path, colors: list[str], toy: str, point: tuple[int, int], width: int,
              height: int, *, with_needle: bool = True, saved_rect=None) -> dict | None:
    """One toy leaving Limbo at its point: its drawn rectangle, sort key and drawing calls. Without `with_needle` the
    Record Player leaves its needle to the page that moves it (record_player.py)."""
    # Host::InitFillToyz creates no toy whose module is missing (VA 0x5e3709).
    if not (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file():
        return None
    if toy in RESTING_3D_TOYS:
        placed = resting_3d_toy(game_dir, colors, toy, point, width, height)
        return {"name": toy, "rect": placed["rect"], "key": placed["rect"][3],
                "draws": [(draw_shapes, (placed["shapes"], colors, placed["origin"]))]}
    if toy not in RESTING_FILMSTRIPS:
        raise AssetError(f"The prepared rooms do not draw the {toy}")
    name = RESTING_FILMSTRIPS[toy]
    frames = toy_filmstrip(game_dir, toy, name)
    # Leaving Limbo, an unheld toy shows its resting group (ToySprite::RemInHostExtraCode, VA 0x67a2fc), centred on the
    # point InitFillToyz gave it. ToySprite::InitToy gives a toy the depth offset 0 (VA 0x679118).
    frame = frames[named_frame(frames, name, RESTING_GROUPS.get(toy, "RestingA"))]
    offset = (centering_offset(frame, point) if saved_rect is None else
              saved_frame_offset(frame, saved_rect, width, height, toy, clip_to_playpen=True))
    layer = frame_layer(toy, frame, *offset)
    if toy == "Cuckoo Clock":
        layer["key"] += HANGING_DEPTH
    if toy == "BathTub":
        fronts = toy_filmstrip(game_dir, toy, BATHTUB_FRONT)
        front = fronts[named_frame(fronts, BATHTUB_FRONT, "SloshSmall")]
        left, top = layer["rect"][:2]
        layer["draws"].append((draw_frame, (front, left - front["left"], top + BATHTUB_FRONT_DROP - front["top"])))
    if toy == "Record Player" and with_needle:
        needles = toy_filmstrip(game_dir, toy, NEEDLE_FILMSTRIP)
        needle = needles[named_frame(needles, NEEDLE_FILMSTRIP, "RestingA")]
        left, top, right, bottom = layer["rect"]
        corner_x, corner_y = int((left + right) / 2) + NEEDLE_CORNER[0], int((top + bottom) / 2) + NEEDLE_CORNER[1]
        layer["draws"].append((draw_frame, (needle, corner_x - needle["right"], corner_y - needle["top"])))
    return layer


def room_layers(game_dir: Path, room: str, module: PeFile, colors: list[str], width: int, height: int,
                larger: bool, *, saved=None) -> list[dict]:
    """The props and toys in draw order. An optional list of saved (name, centre, rectangle) triples replaces the
    first fill, keeping the Record Player or BathTub that InitTempAlpo places on every entry."""
    layers = []
    for prop in ROOMS[room].props:
        frames = decode_legacy_filmstrip(module.get("FLH", prop.filmstrip), module.get("FLM", prop.filmstrip))["frames"]
        frame = frames[named_frame(frames, prop.filmstrip, prop.frame)]
        bounds = frames[named_frame(frames, prop.filmstrip, prop.bounds)]
        # DrawFilmstripImage puts a frame's top-left at the top-left of the rectangle it is given
        # (VA 0x4abd77-0x4abdbd).
        layer = frame_layer(prop.filmstrip, frame, bounds["left"] - frame["left"], bounds["top"] - frame["top"])
        if prop.frame == "Window_State0":
            # The playable page swaps the two frames at this same position.
            layer["window"] = frame, bounds
        if prop.filmstrip in MIRRORS:
            # The mirror reflects what is drawn before it. Nothing drawn after it reaches its strip in a first visit,
            # so this is the copy Oberon::Run takes once the whole room is drawn.
            layer["draws"] = [(draw_mirror, (frame, indexed_bitmap(module.get("BMP", ROOMS[room].backdrop))[2]))]
        # Host::FixZOrder sorts by the draw rectangle's bottom plus the depth offset (VA 0x5e61fc).
        layer["key"] = bounds["bottom"] + PROP_DEPTH
        layers.append(layer)
    entry = {toy for toy, _, _ in ROOMS[room].entry}
    toys = [(toy, point, None) for toy, point in first_fill_points(room, larger) if saved is None or toy in entry]
    for toy, point, rect in [*(saved or ()), *toys]:
        if layer := toy_layer(game_dir, colors, toy, point, width, height, saved_rect=rect):
            layers.append(layer)
    # FixZOrder swaps neighbours only when the later key is smaller, so equal keys keep creation order (VA 0x5e6250).
    return sorted(layers, key=lambda layer: layer["key"])


def write_preview(game_dir: Path, room: str, output: Path, *, smaller_layout: bool = False) -> None:
    module = room_module(game_dir, room)
    width, height, indices, colors = indexed_bitmap(module.get("BMP", ROOMS[room].backdrop))
    composite = bytearray(indices)
    larger = not smaller_layout and larger_layout(width, height)
    draw_layers(composite, width, height, room_layers(game_dir, room, module, colors, width, height, larger))
    png = png_image(width, height, bytes(composite), colors)
    with output.open("xb") as file:
        file.write(png)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    parser.add_argument("--room", required=True, choices=sorted(ROOMS))
    parser.add_argument("--smaller-layout", action="store_true",
                        help="Place the first fill of a shell no wider than 1000 or no taller than 680 pixels")
    parser.add_argument("output", type=Path, help="Path for a new PNG file")
    args = parser.parse_args()
    if not args.game_dir:
        parser.exit(2, "Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation.\n")
    try:
        write_preview(args.game_dir, args.room, args.output, smaller_layout=args.smaller_layout)
    except (AssetError, OSError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
