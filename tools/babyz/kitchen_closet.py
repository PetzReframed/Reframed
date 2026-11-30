"""The prepared Kitchen's food closet: the right cabinet door a press opens and shuts, the toys of the closet's first
scroll step, and the Spoon the hand takes from it (babyz/kitchen.md#the-food-closet)."""

from pathlib import Path
import struct

from server.petz.assets import AssetError, PeFile
from tools.babyz.kitchen_fridge import bounds, frame_image, frames_of, layers_image, rect_list, slug
from tools.babyz.nursery_preview import draw_frame, named_frame
from tools.babyz.room_inventory import catalogue, closet_accepts

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
DOOR, CLOSET = "KITCHEN_R_CAB", "KITCHEN_CLOSET"
# SpriteKitchenFoodCloset::SpriteKitchenFoodCloset gives the closet category bit 0x8000 and three slots in each of the
# two scroll steps it shows, takes no clothing and stands its toys on their bottoms (VA 0x67f578).
CATEGORY, COLUMNS, ROWS = 0x8000, 3, 2
# Area_Kitchen::InitTempAlpo passes the slot edges from the top-left of the EntireArea frame (constructor call at
# Kitchen RVA 0x6391), and SpriteContainer::FixRects adds that corner (VA 0x6650ae, the food closet's slot +0x268).
SLOT_EDGES = ((17, 10, 70, 54), (70, 7, 123, 51), (123, 4, 176, 48), (15, 74, 68, 119), (68, 71, 121, 116),
              (121, 68, 174, 113))
# SpriteKitchenFoodCloset::get_away_frame_offset gives 2 in every slot (VA 0x67f70e).
AWAY_OFFSET = 2
# The one toy the page lets the hand take from the closet.
TAKEN = "Spoon"


def module_string(module: PeFile, number: int) -> str:
    """String `number` of a module's string table, which keeps sixteen strings to a block."""
    block, at = module.get("6", str(number // 16 + 1)), 0
    for _ in range(number % 16):
        at += 2 + 2 * struct.unpack_from("<H", block, at)[0]
    length, = struct.unpack_from("<H", block, at)
    return block[at + 2:at + 2 + 2 * length].decode("utf-16-le")


def door_regions(rect: tuple[int, int, int, int]):
    """Where a press opens the shut door, and the three strips where one shuts the open door."""
    left, top, right, bottom = rect
    width = right - left
    # Area_Right_Cabinet::RunClicks: shut, anywhere in the rectangle (Kitchen RVA 0x17d2-0x1800). Open, the left ninth
    # (RVA 0x160a-0x161e, 0x1680-0x169c), and the part from left + width / 2 + width / 5 to the right edge that lies
    # outside left + width / 2 + width / 4 to right - width / 14 (RVA 0x1622-0x1670, 0x16a2-0x16ec), each width
    # truncated.
    half = width // 2
    return rect, ((left, top, left + width // 9, bottom),
                  (left + half + width // 5, top, left + half + width // 4, bottom),
                  (right - width // 14, top, right, bottom))


def slot_rects(area: dict) -> list[tuple[int, int, int, int]]:
    return [(area["left"] + left, area["top"] + top, area["left"] + right, area["top"] + bottom)
            for left, top, right, bottom in SLOT_EDGES]


def catalogue_order(game_dir: Path) -> list[str]:
    """The installed toy modules the closet lists, in its order. LoadToyzData keeps the order of the shared toy list
    for toys missing from the saved closet names (VA 0x661a59), and SortAndCheckLists sorts that list by ID, highest
    first (qsort comparator VA 0x5df6d3; the ID is LoadInfo's first field, VA 0x5ebc23). Equal IDs, which the
    reference installation does not have, keep the order of the module names."""
    entries = []
    for path in sorted((game_dir / "Resource/Toyz").glob("*.toy")):
        try:
            records = catalogue(PeFile(path)) or ()
        except AssetError:
            continue
        entries.extend((-record["id"], path.stem) for record in records if closet_accepts(record, CATEGORY, False))
    return [toy for _, toy in sorted(entries)]


def closet_items(game_dir: Path, colors: list[str], slots: list[tuple[int, int, int, int]]) -> list[str]:
    """The toys of the first scroll step, each in its away frame at its slot."""
    items = []
    for slot, toy in enumerate(catalogue_order(game_dir)[:COLUMNS * ROWS]):
        try:
            module = PeFile(game_dir / "Resource/Toyz" / f"{toy}.toy")
            away = frames_of(module, module_string(module, 1002).upper() + "_AWAY")
            start = named_frame(away, toy, "AwayA")
        except (AssetError, KeyError):
            # SpriteCloset::Draw leaves out a toy whose away filmstrip is not loaded (VA 0x66262f).
            continue
        # Draw shows AwayA plus the offset, at most the last frame, with the frame's bottom on the slot's bottom and
        # its middle on the slot's middle, each halved toward zero.
        frame = away[min(start + AWAY_OFFSET, len(away) - 1)]
        left, _, right, bottom = slots[slot]
        dx = int((left + right) / 2) - int((frame["left"] + frame["right"]) / 2)
        takes = f' data-takes="{slug(toy)}"' if toy == TAKEN else ""
        items.append(f'<g data-closet-item="{slug(toy)}" data-slot="{slot}"{takes} '
                     f'transform="translate({dx} {bottom - frame["bottom"]})">{frame_image(frame, colors, "")}</g>')
    return items


def closet_view(game_dir: Path, room: PeFile, colors: list[str], width: int, height: int, closet: dict) -> str:
    """The food closet's parts of the page: shut (its layer of the first visit), open with the toys of its first scroll
    step, and the slots and door regions the closet module reads. Empty when the room has no right cabinet door or the
    installation no Spoon."""
    if (not any((r.kind, r.name) == ("FLH", DOOR) for r in room.resources)
            or not (game_dir / "Resource/Toyz" / f"{TAKEN}.toy").is_file()):
        return ""
    frames = frames_of(room, CLOSET)
    area = frames[named_frame(frames, CLOSET, "EntireArea")]
    door = frames_of(room, DOOR)
    # The door's rectangle is the bounds of its R_Cab_State1 frame (Sprite_Bi_State_Alpo::Init, VA 0x658d11-0x658dde).
    opening, closing = door_regions(bounds(door[named_frame(door, DOOR, "R_Cab_State1")]))
    slots = slot_rects(area)
    # Open, SpriteCloset::Draw shows EntireArea at the closet's rectangle, then the toys clipped to it (VA 0x66262f).
    left, top, right, bottom = container = bounds(area)
    shut = layers_image([closet], colors, width, height, ' data-closet-shown="shut"')
    opened = layers_image([{"rect": container, "draws": [(draw_frame, (area, 0, 0))]}], colors, width, height,
                          ' data-closet-shown="open" hidden')
    return (f'{shut}{opened}<svg class="closet-contents" id="kitchen-closet" viewBox="0 0 {width} {height}" '
            f'data-open="false" data-opening="{rect_list([opening])}" data-closing="{rect_list(closing)}" '
            f'data-slots="{rect_list(slots)}"><defs><clipPath id="closet-clip"><rect x="{left}" y="{top}" '
            f'width="{right - left}" height="{bottom - top}"/></clipPath></defs><g data-closet-shown="open" '
            f'display="none" clip-path="url(#closet-clip)">{"".join(closet_items(game_dir, colors, slots))}</g></svg>')


def closet_script() -> str:
    return f'<script type="module">{(WEB / "kitchen-closet.mjs").read_text(encoding="utf-8")}</script>'
