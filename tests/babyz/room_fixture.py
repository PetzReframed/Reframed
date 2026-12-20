"""Generated large-layout host, shelf and closet records for the room comparisons."""

from pathlib import Path
import struct
from tempfile import TemporaryDirectory

from tests.babyz.test_room_inventory import saved
from tools.babyz.kitchen_fridge import FIRST_CONTENTS, WALL_CABINETS
from tools.babyz.kitchen_preview import MAGNETS, first_fill_points
from tools.babyz.nursery_browser import FIRST_FILL_SIZES, NEW_TOY_GRAVITY, NEW_TOY_SIZES
from tools.babyz.nursery_preview import first_fill_points as nursery_points
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_preview import ROOMS

ATTIC_TOYS = ("White Pillow", "Blue Pillow", "Yellow Picture Frame", "Red Picture Frame", "Blue Picture Frame",
              "Watering Can", "Daisy Seeds", "Rose Seeds", "Tulip Seeds", "Cuckoo Clock", "Flowers")


# Fixed draws from the food modules' InitToyExtraCode ranges (babyz/feeding.md).
# Adjectives 2, 7, 12 and 16 are type, flavor, edibility and medicine.
FOOD_FIELDS = {"Milk Bottle": {2: 36, 7: 5, 12: 1, 16: -1}, "Veggies Food Bowl": {2: 8, 7: 2, 12: 75},
               "Banana Food Jar": {2: 8, 7: 0, 12: 80}, "Carrot Food Jar": {2: 8, 7: 0, 12: 85}}


def attic_names(_game):
    """The saved list shared by all closets after visiting the Attic."""
    return True, [fr"\Resource\Toyz\{name}.toy" for name in ATTIC_TOYS]


def room_records(room: str, *, adjectives=None, rectangles=None) -> bytes:
    # Before its first frame a toy can have just a point. Keep the two pillows and the plant at their resting bounds.
    placed = {"White Pillow": (209, 597, 328, 635), "Blue Pillow": (568, 541, 714, 589),
              "Yellow Flowers Plant": (311, 45, 376, 190)}
    placed.update(rectangles or {})
    rows = []
    if room == "Nursery":
        toys = nursery_points(1024, 768)
    elif room == "Kitchen":
        toys = first_fill_points(True)
    else:
        toys = ROOMS[room].larger
    for name, point in toys:
        data = bytearray(saved(fr"\Resource\Toyz\{name}.toy", name, len(rows) + 1, placed.get(name, point * 2)))
        size = FIRST_FILL_SIZES.get((room, name), NEW_TOY_SIZES.get(name, -1))
        values = {2: -1, 5: -1, 8: size, 12: -1, 21: NEW_TOY_GRAVITY.get(name, 50), 34: -1}
        if name in ("White Pillow", "Blue Pillow"):
            # InitToyExtraCode with fixed draws in the original friction and bounce ranges.
            values.update({2: 40, 6: 5 if name == "Blue Pillow" else 0, 7: 10, 9: 38, 10: 32, 19: 76,
                           23: 93, 24: 16, 26: 22})
        values.update(FOOD_FIELDS.get(name, {}))
        values.update((adjectives or {}).get(name, {}))
        for index, value in values.items():
            struct.pack_into("<i", data, 0x220 + 4 * index, value)
        rows.append(data)
    if room == "Kitchen":
        for letter, point in MAGNETS:
            data = bytearray(saved(r"\Resource\Toyz\Kitchen Magnet.toy", "Kitchen Magnet", len(rows) + 1, point * 2))
            struct.pack_into("<5i", data, 0x2bc, 33, 1, letter, *point)
            rows.append(data)
    return b"".join(rows)


def write_room_keys(root: Path) -> Path:
    keys = root / "Resource/Keys"
    keys.mkdir(parents=True)
    for room in (*ROOMS, "Kitchen"):
        (keys / f"Host {room}'s AlpoInfo.lkv").write_bytes(room_records(room))
    _, names = attic_names(root)
    (keys / "Toy Closet's NameInfo.lkv").write_bytes(b"".join(path.encode("ascii").ljust(260, b"\0") for path in names))

    # The two wall cabinets and refrigerator share their toys with Limbo by session ID.
    fridge = [bytes(736)] * 9
    limbo = []
    for slot, name in FIRST_CONTENTS:
        data = bytearray(saved(fr"\Resource\Toyz\{name}.toy", name, 100 + slot, (0, 0, 0, 0)))
        for index, value in FOOD_FIELDS[name].items():
            struct.pack_into("<i", data, 0x220 + 4 * index, value)
        fridge[slot] = data
        limbo.append(data)
    for session, (_, side, _, toy) in enumerate(WALL_CABINETS, 110):
        data = saved(fr"\Resource\Toyz\{toy}.toy", toy, session, (0, 0, 0, 0))
        (keys / f"C Kitchen_{side}_Cabinet.flm's Sprites.lkv").write_bytes(data)
        limbo.append(data)
    (keys / "C Kitchen_Fridge_Cabinet.flm's Sprites.lkv").write_bytes(b"".join(fridge))
    (keys / "C Kitchen_Freezer_Cabinet.flm's Sprites.lkv").write_bytes(bytes(736 * 3))
    (keys / "Host Limbo's AlpoInfo.lkv").write_bytes(b"".join(limbo))
    return keys


def playroom_toy_pages(game):
    """Build the closet and toys one layout at a time. The separate live entry check draws the baby."""
    with TemporaryDirectory() as folder:
        for layout in ("larger", "smaller"):
            page = Path(folder) / f"{layout}.html"
            write_room_page(game, "Playroom", page, smaller_layout=layout == "smaller", pose_view="")
            yield layout, page.read_text(encoding="utf-8")
