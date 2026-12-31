"""The prepared Kitchen's food closet: the right cabinet door a press opens and shuts, the closet's toys and buttons,
which it shares with every category closet (closet.py), and the Spoon, Milk Bottle and foods the hand takes from it
(babyz/kitchen.md#the-food-closet)."""

from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.closet import (CLOSETS, TOY_KINDS, closet_buttons, closet_catalog_script, closet_entries,
                                closet_items, closet_keeps, closet_search_bar, closet_sounds, door_sounds)
# The voice words read a module's strings through this module.
from tools.babyz.closet import module_string  # noqa: F401
from tools.babyz.closet import slot_rects as closet_slots
from tools.babyz.kitchen_fridge import FOODS, bounds, frames_of, layers_image, rect_list, slug
from tools.babyz.nursery_preview import draw_frame, named_frame
from tools.babyz.page_modules import inline_module
from tools.babyz.restored_toys import KITCHEN_RESTORED, available_restored

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
KEY = "kitchen-closet"
DOOR, CLOSET = "KITCHEN_R_CAB", CLOSETS[KEY].filmstrip
# SpriteKitchenFoodCloset::SpriteKitchenFoodCloset gives the closet category bit 0x8000 and three slots in each of the
# two scroll steps it shows, takes no clothing and stands its toys on their bottoms (VA 0x67f578).
CATEGORY, COLUMNS, ROWS = CLOSETS[KEY].category, CLOSETS[KEY].columns, CLOSETS[KEY].rows
# Area_Kitchen::InitTempAlpo passes the slot edges from the top-left of the EntireArea frame (constructor call at
# Kitchen RVA 0x6391), and SpriteContainer::FixRects adds that corner (VA 0x6650ae, the food closet's slot +0x268).
SLOT_EDGES = CLOSETS[KEY].slots
# SpriteKitchenFoodCloset::get_away_frame_offset gives 2 in every slot (VA 0x67f70e).
AWAY_OFFSET = 2
# The food closet needs the Spoon for the feeding loop.
TAKEN = "Spoon"
# The closet's toys that the hand carries as the other rooms' toys (web/babyz/intercom.mjs): the Sponge, whose update
# scrubs only stains (babyz/toys.md#the-sponge), the Rag, whose update scrubs the baby (babyz/toys.md#the-rag), and the
# Cracker Box and the Cookie Jar, which give the hand their treats (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
CARRIED = {toy: TOY_KINDS[toy] for toy in ("Sponge", "Rag", "Cracker Box", "Cookie Jar")}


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
    return closet_slots(area, CLOSETS[KEY])


def catalogue_order(game_dir: Path) -> list[str]:
    """The installed toy modules the closet lists, in its order (closet.py)."""
    return [entry.path.stem for entry in closet_entries(game_dir, CLOSETS[KEY])]


def closet_view(game_dir: Path, room: PeFile, colors: list[str], width: int, height: int, closet: dict) -> str:
    """The food closet's parts of the page: shut (its layer of the first visit), open with its toys and buttons, and
    the slots and door regions the closet module reads. Empty when the room has no right cabinet door or the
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
    restored = available_restored(game_dir, KITCHEN_RESTORED)
    takes = {TAKEN: TOY_KINDS[TAKEN], "Milk Bottle": "milk-bottle", **CARRIED,
             **{toy: slug(toy) for toy in FOODS}, **dict(restored)}
    catalog = []
    defs, items, limit = closet_items(game_dir, colors, KEY, slots, takes, extra=restored, catalog=catalog)
    keeps = closet_keeps(game_dir, CLOSETS[KEY], area, takes, extra_kinds=[kind for _, kind in restored])
    return (f'{shut}{opened}<svg class="closet-contents" id="kitchen-closet" viewBox="0 0 {width} {height}" '
            f'data-open="false" data-opening="{rect_list([opening])}" data-closing="{rect_list(closing)}" '
            f'data-slots="{rect_list(slots)}" data-columns="{COLUMNS}" data-limit="{limit}"'
            f'{keeps}><defs>{defs}'
            f'<clipPath id="closet-clip"><rect x="{left}" y="{top}" width="{right - left}" height="{bottom - top}"/>'
            f'</clipPath></defs><g data-closet-shown="open" display="none" clip-path="url(#closet-clip)">{items}</g>'
            f'{closet_buttons(room, colors, CLOSETS[KEY])}</svg>'
            f'{closet_catalog_script(KEY, CLOSETS[KEY].standing, catalog)}{closet_search_bar("Kitchen")}')


def closet_script(game_dir: Path, room: PeFile, language: str) -> str:
    """The closets' sounds, the right cabinet door's and the food closet's module. It follows the page's script,
    whose playFoley it uses."""
    return closet_sounds(game_dir, language) + door_sounds("Kitchen", room, language) + inline_module(
        WEB / "kitchen-closet.mjs")
