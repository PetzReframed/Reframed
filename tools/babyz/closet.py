"""The category closets of the prepared rooms (babyz/rooms.md#the-closets): each closet's catalogue in the order it
shows it, the away frame of each entry in every slot its scroll positions bring it to, and its Up and Down buttons. The
page's closet module (web/babyz/closet.mjs) shows the entries of the current position and scrolls."""

from collections.abc import Iterable, Mapping
from html import escape
import json
from pathlib import Path
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile
from tools.babyz.clothing import KINDS, AddedGarment, Garment
from tools.babyz.kitchen_fridge import bounds, frame_image, frames_of, rect_list, slug
from tools.babyz.nursery_browser import SEEDS, filmstrip_group, sound_bank
from tools.babyz.nursery_inventory import WINDOW_FOLEY_SLOTS
from tools.babyz.nursery_preview import PICTURE_BOOKS, named_frame
from tools.babyz.page_modules import CLOSET_MODULE, module_script
from tools.babyz.program import block_string
from tools.babyz.restored_toys import (KITCHEN_RESTORED, PLAYROOM_RESTORED, SURPRISE_TOYS, available_restored,
                                       surprise_away_frames, thumbnail_frame)
from tools.babyz.room_inventory import catalogue, closet_accepts, closet_names


class Closet(NamedTuple):
    """One closet's constructor values and the arrays its room passes."""
    filmstrip: str
    category: int
    columns: int
    rows: int
    clothing: bool
    # Justification 1 stands each frame on its slot's bottom, justification 0 hangs it from the slot's top.
    standing: bool
    # The frame past AwayA that each row shows.
    away: tuple[int, ...]
    # The slot edges, from the top-left of the EntireArea frame.
    slots: tuple[tuple[int, int, int, int], ...]
    # The Up and then the Down button's top, bottom, left and right insets, or None for a closet without buttons.
    insets: tuple[int, ...] | None = (0,) * 8
    # The closets whose position the buttons also move.
    linked: tuple[str, ...] = ()
    # For a closet behind doors, the frame it shows while they are shut and the frame whose bounds are the doors'
    # rectangle.
    door: tuple[str, str] | None = None
    # The second mask of a clothing closet, field 0x47fc, by which it also takes back what another one gives.
    also: int = 0


def edges(lefts, tops, rights, bottoms) -> tuple[tuple[int, int, int, int], ...]:
    return tuple(zip(lefts, tops, rights, bottoms))


# The constructors of Babyz.exe give each closet's values to SpriteCloset::SpriteCloset (VA 0x65fc81): the category bit,
# the slots of a row and the rows shown, the clothing flag, the justification and the away offset, which -1 turns
# into the row (SpriteContainer::get_away_frame_offset, VA 0x664d3d). Each room's InitTempAlpo passes the slot arrays
# and initialize_buttons the insets (VA 0x6607e4). The rooms.md table lists the addresses. The closets for clothes, for
# bottom clothes, for socks and for the rest give one second mask, the category bits of all four.
CLOTHES = 0x702000
CLOSETS = {
    # SpriteNurseryBookShelf (VA 0x67fc38), Nursery RVA 0x207a and 0x2110.
    "nursery-bookshelf": Closet("NURSERY_CLOSET", 0x10000, 1, 7, False, True, (0,) * 7, edges(
        (17, 62, 107, 152, 207, 252, 307), (13, 15, 17, 19, 21, 23, 25), (62, 107, 152, 207, 252, 307, 352),
        (88, 90, 92, 94, 96, 98, 100))),
    # SpriteAtticStorageCloset (VA 0x67d7b8), Attic RVA 0x1a35 and 0x1ac5.
    "attic-closet": Closet("ATTIC_CLOSET", 0x40000, 3, 3, False, True, (0, 1, 2), (
        (12, 4, 58, 81), (59, 4, 104, 81), (105, 4, 149, 81), (14, 88, 60, 165), (61, 88, 106, 164),
        (107, 88, 151, 163), (17, 173, 62, 239), (63, 172, 107, 237), (108, 171, 152, 235)), (0, 0, 0, 3, 0, 0, 3, 0)),
    # SpritePlayroomToyCloset (VA 0x67fff8), Playroom RVA 0x1a60 and 0x1ae5.
    "playroom-closet": Closet("PLAYROOM_CLOSET", 0x1000, 3, 4, False, True, (0, 1, 2, 3), (
        (42, 0, 102, 77), (102, 0, 162, 77), (162, 0, 222, 78), (42, 88, 102, 170), (102, 88, 162, 170),
        (162, 88, 222, 170), (42, 186, 102, 260), (102, 183, 162, 257), (162, 180, 222, 254), (42, 274, 102, 338),
        (102, 271, 162, 335), (162, 268, 222, 332))),
    # SpriteKitchenFoodCloset (VA 0x67f578), whose get_away_frame_offset gives 2 (VA 0x67f70e), Kitchen RVA 0x6391 and
    # 0x6417.
    "kitchen-closet": Closet("KITCHEN_CLOSET", 0x8000, 3, 2, False, True, (2, 2), (
        (17, 10, 70, 54), (70, 7, 123, 51), (123, 4, 176, 48), (15, 74, 68, 119), (68, 71, 121, 116),
        (121, 68, 174, 113)), (0, 3, 0, 0, 3, 0, 0, 0)),
    # SpriteChangeroomClothesCloset (VA 0x67deb8), Clothes Closet RVA 0x2df1 and 0x3676. The room gives its buttons
    # the socks closet as callback data 2 and the bottom clothes closet as 3 (Sprite_Tri_State_Button::
    # set_callback_data, RVA 0x367c-0x370e), and the callback scrolls every closet it holds in turn (VA 0x65fb85).
    "clothes-closet": Closet("CHANGEROOM_CLOTHESCLOS", 0x2000, 1, 4, True, False, (0,) * 4, edges(
        (0, 80, 156, 233), (14, 13, 13, 13), (80, 156, 233, 313), (133, 132, 132, 132)),
        linked=("socks-closet", "bottom-clothes-closet"), also=CLOTHES),
    # SpriteChangeroomBottomClothesCloset (VA 0x67db38), RVA 0x2f37, without buttons.
    "bottom-clothes-closet": Closet("CHANGEROOM_CLOTHESCLOS_BOTTOM", 0x100000, 1, 4, True, False, (0,) * 4, edges(
        (2, 78, 157, 231), (0, 0, 0, 0), (78, 156, 231, 311), (127, 127, 127, 127)), None, also=CLOTHES),
    # SpriteChangeroomSocksCloset (VA 0x67ee98), RVA 0x307e, without buttons.
    "socks-closet": Closet("CHANGEROOM_SOCKS_CLOSET", 0x200000, 1, 4, True, True, (0,) * 4, edges(
        (0, 80, 159, 238), (0, 0, 0, 0), (79, 158, 237, 313), (35, 35, 35, 35)), None, also=CLOTHES),
    # SpriteChangeroomDiaperCloset (VA 0x67e238), RVA 0x332c and 0x3757.
    "diaper-closet": Closet("CHANGEROOM_DIAPERCLOS", 0x800000, 1, 3, True, True, (0,) * 3, edges(
        (5, 68, 131), (5, 4, 3), (68, 131, 195), (58, 57, 56))),
    # SpriteChangeRoomMedicineCabinet (VA 0x67e788), RVA 0x371a, behind the Medicine_Cabinet_Doors prop. It stands its
    # toys on their bottoms with the away offset 0. Shut it shows CabClosed, and the doors take the bounds of
    # MedCab_State1 (Sprite_Bi_State_Alpo::Init, VA 0x658ba9).
    "medicine-cabinet": Closet("CHANGEROOM_MEDCAB", 0x4000, 1, 3, False, True, (0,) * 3, edges(
        (34, 91, 148), (6, 5, 4), (91, 148, 205), (59, 58, 56)), door=("CabClosed", "MedCab_State1")),
    # SpriteChangeroomMiscCloset (VA 0x67eb18), whose rows show AwayA plus 0, 0, 1, 2 and 2 (VA 0x7abb04),
    # RVA 0x35ed and 0x373e.
    "misc-closet": Closet("CHANGEROOM_MISCCLOS", 0x400000, 3, 5, True, True, (0, 0, 1, 2, 2), edges(
        (0, 56, 112) * 5, (13, 13, 13, 13, 83, 83, 83, 83, 153, 153, 153, 153, 223, 223, 223), (56, 112, 168) * 5,
        (74, 74, 74, 147, 147, 147, 217, 217, 217, 287, 287, 287, 351, 351, 351)), also=CLOTHES),
}
# The closets each room page shows. The Kitchen's food closet, which its own page binds, is not among them.
ROOM_CLOSETS = {"Nursery": ("nursery-bookshelf",), "Attic": ("attic-closet",), "Playroom": ("playroom-closet",),
                "Clothes Closet": ("clothes-closet", "bottom-clothes-closet", "socks-closet", "medicine-cabinet",
                                   "diaper-closet", "misc-closet")}
# The toys the pages carry, by module, and the kind of the room's toy that a closet copies for the hand
# (web/babyz/intercom.mjs). No closet lists the Medicine Dropper or the Surprise Lid, which the Medicine Bottle and
# Surprise Box give the hand, and the medicine cabinet and Playroom toy closet take them back
# (babyz/toys.md#the-medicine-dropper, babyz/toys.md#restored-playroom-toys).
TOY_KINDS = {"Rubber Star Ball": "star-ball", "Firetruck": "firetruck", "Rattle": "rattle",
             "Floor Piano": "floor-piano", "Drum": "drum", "Train": "train", "Plane": "plane",
             "Rubber Duo Ball": "duo-ball", "Beach Ball": "beach-ball",
             "Dogz Plush": "dogz-plush", "Catz Plush": "catz-plush", "Stuffed Man": "stuffed-man",
             "Teddy Bear": "teddy-bear", "Panda Bear": "panda-bear", "Clown Doll": "clown-doll",
             "Pink Rag Doll": "pink-rag-doll", "Brown Rag Doll": "brown-rag-doll",
             "Sponge": "sponge", "Rag": "rag", "Spoon": "spoon", "Cracker Box": "cracker-box", "Cookie Jar": "cookie-jar",
             "White Pillow": "white-pillow", "Blue Pillow": "blue-pillow",
             "Yellow Picture Frame": "yellow-picture-frame", "Red Picture Frame": "red-picture-frame",
             "Blue Picture Frame": "blue-picture-frame", "Red Toy Car": "toy-car", "Rubber Ducky": "ducky",
             "Towel": "towel", "Blue Brush": "blue-brush", "Thermometer": "thermometer", "Intercom": "intercom",
             "Milk Bottle": "milk-bottle", "Medicine Bottle": "medicine-bottle", "Medicine Dropper": "medicine-dropper",
             "Surprise Lid": "surprise-lid",
             "Watering Can": "watering-can", "Tulip Seeds": "tulip-seeds",
             "Daisy Seeds": "daisy-seeds", "Rose Seeds": "rose-seeds", "Bubble Machine": "bubble-machine",
             "Block Bucket": "block-bucket", "Cuckoo Clock": "cuckoo-clock", "Flowers": "flowers",
             **{book: slug(book) for book in PICTURE_BOOKS},
             **dict(PLAYROOM_RESTORED), **dict(KITCHEN_RESTORED)}
# The folders of the shared toy list, which the original fills from the toy and clothing modules.
FOLDERS = (("Resource/Toyz", "*.toy"), ("Resource/Clothes", "*.clo"))
# SpriteCloset::on_depressed_up_button and on_depressed_down_button play slot 0 of SOUNDS_CASE, CaseButt01.wav, when
# the position moves (VA 0x65f962, 0x65fa73), and RunAlways plays slot 1, CaseOpen01.wav, when a taken slot's count
# is 1 (VA 0x660e24).
CASE_SOUNDS = {"scroll": range(0, 1), "refill": range(1, 2)}

# Port addition: Petz-style closet search strips and clothing categories (web/babyz/closet.mjs).
HEAD_BALL = 63
CLOTHES_CATEGORIES = (
    ("shirts", "Shirts"),
    ("onesies", "Onesies"),
    ("pants", "Pants"),
    ("jumpers", "Jumpers"),
    ("coveralls", "Coveralls"),
    ("socks", "Socks"),
    ("diapers", "Diapers"),
    ("hats", "Hats"),
    ("glasses", "Glasses"),
    ("accessories", "Accessories"),
    ("other", "Other"),
)
_FLAT_CATEGORY = {
    "Diaper": "diapers",
    "Coveralls": "coveralls",
    "Jumper": "jumpers",
    "Onesie": "onesies",
    "Pants": "pants",
    "Shirt": "shirts",
    "Socks": "socks",
}


def garment_category(garment: Garment | AddedGarment) -> str:
    """The search-dropdown category of a garment from its ClothingInfo kind and attachment ball."""
    if not 1 <= garment.kind <= len(KINDS):
        return "other"
    slot = KINDS[garment.kind - 1]
    if slot in _FLAT_CATEGORY:
        return _FLAT_CATEGORY[slot]
    if slot == "Glasses":
        return "glasses"
    if slot in ("Hat", "Hat2"):
        return "accessories" if isinstance(garment, AddedGarment) and garment.parent != HEAD_BALL else "hats"
    if slot in ("Tail", "NoseThing", "NoseThing2", "EarringL", "EarringR", "EarringL2", "EarringR2"):
        return "accessories"
    return "other"


class SearchBar(NamedTuple):
    id: str
    targets: tuple[str, ...]
    theme: str
    # Toggle button (left, top, width, height), open popover bar (left, top, width, height),
    # and empty-status center (cx, cy) in the 1024x768 room coordinates.
    toggle: tuple[int, int, int, int]
    bar: tuple[int, int, int, int]
    empty_center: tuple[int, int]
    label: str
    empty: str
    door: str = ""


CLOSET_SEARCH = {
    "Playroom": SearchBar(
        "playroom-closet-search", ("playroom-closet",), "playroom",
        (667, 162, 24, 24), (454, 6, 208, 24), (543, 176),
        "Find a toy in the closet", "No toys match"),
    "Clothes Closet": SearchBar(
        "clothes-closet-search",
        ("clothes-closet", "bottom-clothes-closet", "socks-closet", "misc-closet", "diaper-closet"), "clothes",
        (454, 292, 22, 22), (264, 266, 310, 24), (418, 145),
        "Find clothes in the closet", "No clothes match"),
    "Kitchen": SearchBar(
        "kitchen-closet-search", ("kitchen-closet",), "kitchen",
        (875, 320, 24, 24), (696, 214, 162, 23), (775, 272),
        "Find food in the closet", "No food matches", door="kitchen-closet"),
    "Attic": SearchBar(
        "attic-closet-search", ("attic-closet",), "attic",
        (270, 125, 21, 21), (168, 150, 151, 23), (244, 269),
        "Find an item in the closet", "No items match"),
    "Family Room": SearchBar(
        "family-room-records-search", ("family-room-records",), "records",
        (388, 107, 18, 18), (236, 8, 142, 22), (326, 96),
        "Find a song in the cabinet", "No songs match"),
}
SEARCHABLE_CLOSETS = frozenset(target for spec in CLOSET_SEARCH.values() for target in spec.targets)


def closet_catalog_script(key: str, standing: bool, catalog: list[dict]) -> str:
    """The JSON catalog block a searchable closet reads when filtering entries."""
    payload = json.dumps({"standing": standing, "entries": catalog}, separators=(",", ":")).replace("<", "\\u003c")
    return f'<script type="application/json" data-closet-catalog="{key}">{payload}</script>'


def closet_search_bar(room_name: str, categories: Iterable[str] = ()) -> str:
    """Cabinet-mounted search toggle button, collapsible filter popover and empty-match badge for a browsable closet."""
    spec = CLOSET_SEARCH.get(room_name)
    if spec is None:
        return ""
    tx, ty, tw, th = spec.toggle
    x, y, w, h = spec.bar
    cx, cy = spec.empty_center
    toggle_style = (f"left:{100 * tx / 1024:.4f}%;top:{100 * ty / 768:.4f}%;"
                    f"width:{100 * tw / 1024:.4f}%;height:{100 * th / 768:.4f}%")
    bar_style = (f"left:{100 * x / 1024:.4f}%;top:{100 * y / 768:.4f}%;"
                 f"width:{100 * w / 1024:.4f}%;height:{100 * h / 768:.4f}%")
    empty_style = f"left:{100 * cx / 1024:.4f}%;top:{100 * cy / 768:.4f}%"
    door_attr = f' data-closet-door="{spec.door}" hidden' if spec.door else ""
    present = set(categories)
    kind_html = ""
    if room_name == "Clothes Closet" and present:
        options = ['<option value="">All clothes</option>', *(
            f'<option value="{value}">{label}</option>' for value, label in CLOTHES_CATEGORIES if value in present)]
        kind_html = (f'<span class="closet-search-kind">'
                     f'<select aria-label="Kind of clothes">{"".join(options)}</select>'
                     f'<span class="closet-search-arrow" aria-hidden="true"></span></span>')
    toggle_icon = (
        '<svg class="closet-search-toggle-icon" viewBox="0 0 12 12" aria-hidden="true">'
        '<path fill="currentColor" fill-rule="evenodd" '
        'd="M4.5 1a3.5 3.5 0 1 0 2.12 6.29l3.3 3.3 1.08-1.08-3.3-3.3A3.5 3.5 0 0 0 4.5 1Zm0 1.6a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Z"/>'
        '</svg>'
    )
    return (f'<search class="closet-search" id="{spec.id}" data-closet-search="{",".join(spec.targets)}" '
            f'data-closet-theme="{spec.theme}"{door_attr}>'
            f'<span role="button" tabindex="0" class="closet-search-toggle" data-closet-search-toggle="" '
            f'aria-expanded="false" aria-label="{escape(spec.label)}" title="{escape(spec.label)}" '
            f'style="{toggle_style}">{toggle_icon}</span>'
            f'<span class="closet-search-bar" data-closet-search-panel="" style="{bar_style}" hidden>'
            f'<span class="closet-search-field">'
            f'<input type="text" spellcheck="false" autocomplete="off" placeholder="Search..." aria-label="{escape(spec.label)}">'
            f'<span class="closet-search-icon" aria-hidden="true"></span>'
            f'<button type="button" class="closet-search-clear" data-closet-search-clear="" '
            f'aria-label="Clear the search"><span class="closet-search-clear-icon" aria-hidden="true"></span></button>'
            f'</span>{kind_html}</span></search>'
            f'<output class="closet-search-empty" data-closet-search-empty="{spec.id}" '
            f'data-closet-theme="{spec.theme}" style="{empty_style}" hidden>{escape(spec.empty)}</output>')


class Entry(NamedTuple):
    path: Path
    native: str
    id: int
    flags: int
    number: int = 0
    sprite: str = ""

    def kind(self, takes: dict[str, str]) -> str | None:
        primary = takes.get(self.path.stem)
        if not self.number or not primary:
            return primary
        # The three seeds have their own movable models beside the boxes. An extra class without a model
        # must never give the hand a copy of the module's first class.
        for flower, (box, seed) in SEEDS.items():
            if self.path.stem == box and self.sprite == f"Sprite_Seed_{flower[0]}1":
                return seed
        return None


def module_entries(game_dir: Path, path: Path, closet: Closet | None = None) -> list[Entry]:
    # ExtraToyDllItem increments LoadInfo+0x308 before the closet filters and sorts the records (VA 0x5ebbf9).
    native = "\\" + path.relative_to(game_dir).as_posix().replace("/", "\\")
    return [Entry(path, native, record["id"], record["flags"], index, record["name"])
            for index, record in enumerate(catalogue(PeFile(path)) or ())
            if closet is None or closet_accepts(record, closet.category, closet.clothing)]


def module_string(module: PeFile, number: int) -> str:
    """String `number` of a module's string table, which keeps sixteen strings to a block."""
    return block_string(module.get("6", str(number // 16 + 1)), number)


def closet_order(entries: list, saved: list[str]) -> list:
    """SpriteCloset::LoadToyzData's order (VA 0x661a59): of the entries whose module the saved names hold, the first
    half, rounded up, then every other entry, then the rest of the saved ones, each part in the list's order."""
    known = [entry for entry in entries if entry.native in saved]
    new = [entry for entry in entries if entry.native not in saved]
    half = (len(known) + 1) // 2
    return known[:half] + new + known[half:]


def closet_entries(game_dir: Path, closet: Closet) -> list[Entry]:
    """The closet's catalogue in its order. The shared toy list is sorted by ID, highest first (qsort comparator
    VA 0x5df6d3). Equal IDs, which the reference installation does not have, keep the order of the module names."""
    entries = []
    for folder, pattern in FOLDERS:
        for path in sorted((game_dir / folder).glob(pattern)):
            try:
                entries.extend(module_entries(game_dir, path, closet))
            except AssetError:
                continue
    entries.sort(key=lambda entry: -entry.id)
    return closet_order(entries, closet_names(game_dir)[1])


def scroll_limit(count: int, closet: Closet) -> int:
    """LoadToyzData's limit: the rows of the catalogue, rounded up, less the rows shown but one (VA 0x6622d8). The
    position runs from 0 to the limit less one."""
    return -(-count // closet.columns) - (closet.rows - 1)


def slot_rects(area: dict, closet: Closet) -> list[tuple[int, int, int, int]]:
    # SpriteContainer::FixRects adds EntireArea's top-left to the slot edges (VA 0x6650ae).
    return [(area["left"] + left, area["top"] + top, area["left"] + right, area["top"] + bottom)
            for left, top, right, bottom in closet.slots]


def placed(frame: dict, slot: tuple[int, int, int, int], standing: bool) -> tuple[int, int]:
    """Draw puts the frame's middle on the slot's middle, each halved toward zero, and its bottom on the slot's bottom
    or its top on the slot's top (VA 0x66262f)."""
    left, top, right, bottom = slot
    dx = int((left + right) / 2) - int((frame["left"] + frame["right"]) / 2)
    return dx, bottom - frame["bottom"] if standing else top - frame["top"]


def closet_items(game_dir: Path, colors: list[str], key: str, slots: list[tuple[int, int, int, int]],
                 takes: dict[str, str], *, extra: Iterable[tuple[str, str]] = (),
                 catalog: list[dict] | None = None,
                 categories: Mapping[str, str] | None = None) -> tuple[str, str, int]:
    """The away frames the closet draws, and its entry in every slot that a position brings it to, shown at position
    0. `takes` maps a module's name to what the hand takes from its slot. `extra` appends restored entries after the
    stock catalogue. When `catalog` is passed, every row away frame is defined and each entry's metadata is appended.
    With the limit."""
    closet = CLOSETS[key]
    entries = closet_entries(game_dir, closet)
    extra_entries = list(extra)
    limit = scroll_limit(len(entries) + len(extra_entries), closet)
    defs, items = [], []
    for number, entry in enumerate(entries):
        try:
            module = PeFile(entry.path)
            # GetFilmstrip indexes the module's Sprite_* table by class number. GetFilmstripFromDLL skips
            # the seven-byte prefix (VA 0x4a0a23). String 1002 names only the first class.
            name = entry.sprite[7:] if entry.number else module_string(module, 1002)
            away = frames_of(module, name.upper() + "_AWAY")
            start = named_frame(away, entry.path.stem, "AwayA")
        except (AssetError, KeyError):
            # SpriteCloset::Draw leaves out an entry whose away filmstrip is not loaded.
            continue
        drawn = set()
        item = slug(entry.path.stem) + (f"-{entry.number}" if entry.number else "")
        kind = entry.kind(takes)
        taken = f' data-takes="{kind}"' if kind else ""
        if kind and entry.flags & 0x20:
            taken += ' data-unique=""'
        for position in range(max(limit, 1)):
            slot = number - position * closet.columns
            if not 0 <= slot < len(slots):
                continue
            # Each row shows AwayA plus its offset, at most the last frame.
            index = min(start + closet.away[slot // closet.columns], len(away) - 1)
            if index not in drawn:
                drawn.add(index)
                defs.append(f'<g id="{key}-{number}-{index}">{frame_image(away[index], colors, "")}</g>')
            dx, dy = placed(away[index], slots[slot], closet.standing)
            shown = "" if position == 0 else ' display="none"'
            items.append(f'<use data-closet-item="{item}" data-slot="{slot}" data-entry="{number}"'
                         f'{taken} href="#{key}-{number}-{index}" transform="translate({dx} {dy})"{shown}/>')
        if catalog is not None:
            row_frames = [min(start + offset, len(away) - 1) for offset in closet.away]
            for index in dict.fromkeys(row_frames):
                if index not in drawn:
                    drawn.add(index)
                    defs.append(f'<g id="{key}-{number}-{index}">{frame_image(away[index], colors, "")}</g>')
            row = {"entry": number, "name": entry.path.stem, "item": item,
                   "frames": [row_frames[0]] if len(set(row_frames)) == 1 else row_frames}
            if kind:
                row["takes"] = kind
            if kind and entry.flags & 0x20:
                row["unique"] = True
            if categories and entry.path.stem in categories:
                row["category"] = categories[entry.path.stem]
            catalog.append(row)
    for offset, (name, kind) in enumerate(extra_entries):
        number = len(entries) + offset
        try:
            if name in SURPRISE_TOYS:
                away, start = surprise_away_frames(game_dir, colors, name)
                last = start + len(filmstrip_group(away, start)) - 1
            else:
                away, start, last = [thumbnail_frame(game_dir, colors, name)], 0, 0
        except (AssetError, KeyError):
            continue
        drawn = set()
        item = slug(name)
        taken = f' data-takes="{kind}"' if name in takes else ""
        for position in range(max(limit, 1)):
            slot = number - position * closet.columns
            if not 0 <= slot < len(slots):
                continue
            index = min(start + closet.away[slot // closet.columns], last)
            if index not in drawn:
                drawn.add(index)
                defs.append(f'<g id="{key}-{number}-{index}">{frame_image(away[index], colors, "")}</g>')
            dx, dy = placed(away[index], slots[slot], closet.standing)
            shown = "" if position == 0 else ' display="none"'
            items.append(f'<use data-closet-item="{item}" data-slot="{slot}" data-entry="{number}"'
                         f'{taken} href="#{key}-{number}-{index}" transform="translate({dx} {dy})"{shown}/>')
        if catalog is not None:
            row_frames = [min(start + off, last) for off in closet.away]
            for index in dict.fromkeys(row_frames):
                if index not in drawn:
                    drawn.add(index)
                    defs.append(f'<g id="{key}-{number}-{index}">{frame_image(away[index], colors, "")}</g>')
            row = {"entry": number, "name": name, "item": item,
                   "frames": [row_frames[0]] if len(set(row_frames)) == 1 else row_frames}
            if name in takes:
                row["takes"] = kind
            catalog.append(row)
    return "".join(defs), "".join(items), limit


def closet_buttons(room: PeFile, colors: list[str], closet: Closet) -> str:
    """The Up and Down buttons, each with its lit and depressed frames and the rectangle a press takes. A closet
    without buttons, or a room without their filmstrip, gives none."""
    name = closet.filmstrip + "_BUTTONS"
    if closet.insets is None or not any((r.kind, r.name) == ("FLH", name) for r in room.resources):
        return ""
    frames = frames_of(room, name)
    buttons = []
    for number, button in enumerate(("Up", "Down")):
        lit = frames[named_frame(frames, name, f"{button}_Lit")]
        depressed = frames[named_frame(frames, name, f"{button}_Depressed")]
        # Initialize_Button takes the lit frame's bounds as the draw rectangle, and FixRects moves its edges in by the
        # insets (VA 0x677053, 0x677a65).
        top, bottom, left, right = closet.insets[4 * number:4 * number + 4]
        hit = (lit["left"] + left, lit["top"] + top, lit["right"] - right, lit["bottom"] - bottom)
        images = (frame_image(lit, colors, 'data-button-state="1" display="none"') +
                  frame_image(depressed, colors, 'data-button-state="2" display="none"'))
        buttons.append(f'<g data-closet-button="{button.lower()}" data-hit="{rect_list([hit])}">{images}</g>')
    return "".join(buttons)


def closet_keeps(game_dir: Path, closet: Closet, area: dict, takes: dict[str, str], *,
                 extra_kinds: Iterable[str] = ()) -> str:
    """The attributes that let the closet take back the carried toys and the garments whose kinds `takes` gives.
    SpriteCloset::GetDropTest (VA 0x6618b3) takes one whose draw point lies in the closet's drop rectangle
    (GetContainerDropTestRect, slot +0x3f0), and whose LoadInfo flags (AlpoSprite::SetLoadInfo,
    VA 0x63ff80) share a bit with the closet's category or with its second mask. The diaper closet's own test refuses a
    dirty diaper (VA 0x67e3cc), which has a kind of its own here that no closet's `takes` holds."""
    kinds = []
    for stem in takes:
        path = next((path for folder, pattern in FOLDERS
                     if (path := game_dir / folder / f"{stem}{pattern[1:]}").is_file()), None)
        if path:
            for entry in module_entries(game_dir, path):
                if entry.flags & (closet.category | closet.also) and (kind := entry.kind(takes)):
                    kinds.append(kind)
    for kind in extra_kinds:
        if kind not in kinds:
            kinds.append(kind)
    # SpriteContainer uses EntireArea (VA 0x52b190, 0x6650ae). SpriteNurseryBookShelf widens only the
    # return target (VA 0x67fdcc). The clip and pickup slots still use the original frame.
    drop = bounds(area)
    if closet is CLOSETS["nursery-bookshelf"]:
        left, top, right, bottom = drop
        drop = (left - 30, top - 50, right + 30, bottom + 50)
    return f' data-keeps="{",".join(sorted(kinds))}" data-drop="{rect_list([drop])}"' if kinds else ""


def door_regions(rect: tuple[int, int, int, int]):
    """Where a press opens the medicine cabinet's shut doors, and the two strips where one shuts the open doors.
    Medicine_Cabinet_Doors::RunClicks: shut, anywhere in the doors' rectangle. Open, its left and its right seventh,
    the width divided toward zero (Clothes Closet RVA 0x1e50-0x21ed)."""
    left, top, right, bottom = rect
    seventh = (right - left) // 7
    return rect, ((left, top, left + seventh, bottom), (right - seventh, top, right, bottom))


# The parts a closet behind doors shows while the doors are shut and while they are open (web/babyz/closet.mjs).
DOOR_SHUT, DOOR_OPEN = 'data-door-shown="shut"', 'data-door-shown="open" display="none"'


def closet_view(game_dir: Path, room: PeFile, colors: list[str], width: int, height: int, key: str,
                takes: dict[str, str], *, categories: Mapping[str, str] | None = None,
                seen_categories: set[str] | None = None) -> str:
    """A closet drawn above the room's image: the entries of its first position, clipped to its EntireArea frame, and
    its buttons. A closet without a door that has neither gives nothing. A closet behind doors starts shut."""
    closet = CLOSETS[key]
    frames = frames_of(room, closet.filmstrip)
    area = frames[named_frame(frames, closet.filmstrip, "EntireArea")]
    slots = slot_rects(area, closet)
    extra = ([(name, kind) for name, kind in available_restored(game_dir, PLAYROOM_RESTORED) if name in takes]
             if key == "playroom-closet" else [])
    extra_kinds = [kind for _, kind in extra]
    if key == "playroom-closet" and "Surprise Lid" in takes:
        extra_kinds.append(takes["Surprise Lid"])
    catalog = [] if key in SEARCHABLE_CLOSETS else None
    defs, items, limit = closet_items(game_dir, colors, key, slots, takes, extra=extra,
                                      catalog=catalog, categories=categories)
    buttons = closet_buttons(room, colors, closet)
    if not items and not buttons and not closet.door:
        return ""
    if seen_categories is not None and catalog:
        seen_categories.update(row["category"] for row in catalog if "category" in row)
    left, top, right, bottom = bounds(area)
    linked = f' data-linked="{",".join(closet.linked)}"' if closet.linked else ""
    keeps = closet_keeps(game_dir, closet, area, takes, extra_kinds=extra_kinds)
    catalog_script = closet_catalog_script(key, closet.standing, catalog) if catalog is not None else ""
    if closet.door:
        # Shut, the closet draws its shut frame at the EntireArea corner. Open, it draws EntireArea, then its entries
        # clipped to it (SpriteCloset::Draw, VA 0x66262f). The doors draw nothing of their own.
        shut, door = (frames[named_frame(frames, closet.filmstrip, name)] for name in closet.door)
        opening, closing = door_regions(bounds(door))
        return (f'<svg class="closet-contents" id="{key}" data-door-closet="" data-open="false" '
                f'viewBox="0 0 {width} {height}" data-opening="{rect_list([opening])}" '
                f'data-closing="{rect_list(closing)}" data-slots="{rect_list(slots)}" '
                f'data-columns="{closet.columns}" data-limit="{limit}"{keeps}>'
                f'<defs>{defs}<clipPath id="{key}-clip"><rect x="{left}" y="{top}" width="{right - left}" '
                f'height="{bottom - top}"/></clipPath></defs>{frame_image(shut, colors, DOOR_SHUT)}'
                f'{frame_image(area, colors, DOOR_OPEN)}<g {DOOR_OPEN} clip-path="url(#{key}-clip)">{items}</g>'
                f'{buttons}</svg>{catalog_script}')
    return (f'<svg class="closet-contents" id="{key}" data-room-closet="" viewBox="0 0 {width} {height}" '
            f'data-slots="{rect_list(slots)}" data-columns="{closet.columns}" data-limit="{limit}"{linked}'
            f'{keeps}>'
            f'<defs>{defs}<clipPath id="{key}-clip"><rect x="{left}" y="{top}" width="{right - left}" '
            f'height="{bottom - top}"/></clipPath></defs><g clip-path="url(#{key}-clip)">{items}</g>{buttons}</svg>'
            f'{catalog_script}')


def shown_closets(room_name: str, room: PeFile) -> list[str]:
    """The keys of the closets the room's page shows: those whose filmstrip the room holds, with the frames of its
    doors for a closet behind doors."""
    held = [key for key in ROOM_CLOSETS.get(room_name, ())
            if any((r.kind, r.name) == ("FLH", CLOSETS[key].filmstrip) for r in room.resources)]
    return [key for key in held if not CLOSETS[key].door or
            set(CLOSETS[key].door) <= {frame["name"] for frame in frames_of(room, CLOSETS[key].filmstrip)}]


def door_closets(room_name: str, room: PeFile) -> list[str]:
    """The filmstrips of the room's closets behind doors, which the page draws apart from the room's image."""
    return [CLOSETS[key].filmstrip for key in shown_closets(room_name, room) if CLOSETS[key].door]


def closet_toys(game_dir: Path, room_name: str, room: PeFile) -> list[str]:
    """The toys the pages carry that the room's closets hold, whose modules are installed, in TOY_KINDS' order."""
    shown = shown_closets(room_name, room)
    held = {entry.path.stem for key in shown for entry in closet_entries(game_dir, CLOSETS[key])}
    if "playroom-closet" in shown:
        held.update(name for name, _ in available_restored(game_dir, PLAYROOM_RESTORED))
    return [toy for toy in TOY_KINDS if toy in held]


def room_closets(game_dir: Path, room_name: str, room: PeFile, colors: list[str], width: int, height: int,
                 carried: list[str], garments: Iterable[str] = ()) -> str:
    """The room's closets, whose slots give the hand the `carried` toys that the room's page carries and the
    `garments`, by their modules' names."""
    takes = {toy: TOY_KINDS[toy] for toy in carried if toy in TOY_KINDS} | {name: slug(name) for name in garments}
    categories = ({name: garment_category(garment) for name, garment in garments.items()
                   if isinstance(garment, (Garment, AddedGarment))}
                  if isinstance(garments, Mapping) else {})
    seen_categories: set[str] = set()
    rendered = []
    search_targets = set(CLOSET_SEARCH[room_name].targets) if room_name in CLOSET_SEARCH else set()
    has_search_target = False
    for key in shown_closets(room_name, room):
        markup = closet_view(game_dir, room, colors, width, height, key, takes,
                             categories=categories or None, seen_categories=seen_categories)
        if markup:
            rendered.append(markup)
            if key in search_targets:
                has_search_target = True
    if has_search_target:
        rendered.append(closet_search_bar(room_name, seen_categories))
    return "".join(rendered)


def closet_sounds(game_dir: Path, language: str) -> str:
    """The closets' sounds, once on a page: the scroll and a taken slot filling again. It follows the page's script,
    whose playFoley it uses, and only its first copy on a page listens."""
    listing, waves = game_dir / "Resource/BabyzRez.dll", game_dir / "Resource/BabyzSnd.dll"
    sounds = (sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_CASE", CASE_SOUNDS)
              if listing.is_file() and waves.is_file() else {})
    return f"""<script type="application/json" id="closet-audio">{json.dumps(sounds)}</script>
<script>
if (!document.documentElement.hasAttribute("data-closet-sounds")) {{
  document.documentElement.setAttribute("data-closet-sounds", "");
  const closetSounds = JSON.parse(document.getElementById("closet-audio").textContent);
  document.addEventListener("babyz-closet-scroll", () => playFoley(closetSounds, "scroll", 0));
  document.addEventListener("babyz-closet-refill", () => playFoley(closetSounds, "refill", 0));
}}
</script>"""


# Area_ClothesCloset builds the medicine cabinet's doors with the room's window sound list (Clothes Closet RVA 0x1d00,
# string at RVA 0xf7a4), the diaper genie's. Area_Kitchen::InitTempAlpo binds the right cabinet door, the food
# closet's, to the Kitchen's cabinet list (Kitchen RVA 0x6218-0x6245). Sprite_Bi_State_Alpo::PlayFoleySound, slot
# +0x384 of both doors, plays slot (rand() >> 2) % 4 of the list as the doors open, foley type 0, and
# 4 + (rand() >> 2) % 3 as they shut, type 1 (VA 0x659ab3).
DOOR_SOUND_LISTS = {"Clothes Closet": "SOUNDS_AREA_CLOTHESCLOSET_WINDOW", "Kitchen": "SOUNDS_AREA_KITCHEN_CABINET"}


def door_sounds(room_name: str, room: PeFile, language: str) -> str:
    """The sounds of the doors of a room's closet. It follows the page's script, whose playFoley it uses, and listens
    on the room's own scene."""
    slug = room_name.lower().replace(" ", "-")
    sounds = sound_bank(room, room, language, DOOR_SOUND_LISTS[room_name], WINDOW_FOLEY_SLOTS)
    return f"""<script type="application/json" id="{slug}-door-audio">{json.dumps(sounds)}</script>
<script>
{{
  const doorScene = document.querySelector('.scene[data-room="{room_name}"]');
  const doorSounds = JSON.parse(document.getElementById("{slug}-door-audio").textContent);
  doorScene.addEventListener("babyz-closet-door-open", () => playFoley(doorSounds, "open"));
  doorScene.addEventListener("babyz-closet-door-close", () => playFoley(doorSounds, "close"));
}}
</script>"""


def closet_scripts(game_dir: Path, language: str) -> str:
    """The sounds and the module of a room's closets."""
    return closet_sounds(game_dir, language) + module_script(CLOSET_MODULE)
