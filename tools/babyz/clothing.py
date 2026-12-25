"""Convert the garments of the clothing modules to the form the pages dress the baby with
(babyz/clothing.md#in-the-browser).

A flat garment restyles balls the baby already has, and an added garment brings balls and lines of its own, which hang
from one of the baby's. dressed_sections gives the sections of a baby that wears some (tools/babyz/baby_appearance.py
baby_sections) the rows FlatClothingInfo::DoPutOn and AddClothingInfo::DoPutOn would write (Babyz.exe VA 0x43dd37,
0x43f8fd), which the prepared pictures are drawn from. The live frames' form holds the garments themselves
(tools/babyz/baby_model.py clothing_form), for the page to put them on and take them off (web/babyz/clothing.mjs).
saved_clothes names the garments a saved baby wears.
"""
from collections.abc import Sequence
from contextlib import suppress
import re
import struct
from pathlib import Path, PureWindowsPath
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile, default_scale_specs, numbers
from tools.babyz.ball_raster import paint_list

# The kinds of ClothingInfo::s_ClothType (VA 0x77c2a8), from 1 on: the flat ones, then those that add balls, and last
# the bubble suit's, 18 to 20, which only the suit puts on (babyz/clothing.md#the-bath-and-the-bubble-suit).
FLAT_KINDS = ("Diaper", "Coveralls", "Jumper", "Onesie", "Pants", "Shirt", "Socks")
KINDS = (*FLAT_KINDS, "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses", "EarringL", "EarringR", "EarringL2",
         "EarringR2", "Tail")
SUIT_KINDS = ("Bubble1", "Bubble2", "Bubble3")
SUIT_MODULES = ("Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants")
# The kinds over which a baby needs no diaper (BabySprite::ForceADiaperOnIfNeeded, VA 0x5975d7). Without one of them
# the diaper's balls have the color of ball 8 (BabySprite::CreateClothingTakenOffBaby, VA 0x598802).
DIAPERED = range(1, 6)
DIAPER_BALLS, SKIN_BALL = (66, 67, 70), 8
# The diaper a new baby wears, and one that wears nothing over the diaper's balls (VA 0x5975d7).
WHITE_DIAPER = "White Diaper"
# The colors of a garment's ball or line that the readers give another palette index (FlatClothingInfo::Parse,
# VA 0x43d40b, AddClothingInfo::Parse, VA 0x43ecae).
COLORS = {0: 0xf4, 0xff: 0xf5, 8: 0xf8, 9: 7}
# What Linez::ParseALineSpec gives the fields that a garment's line leaves out, from the third on: the fuzz, the color
# of its first ball, the two edge colors, the two widths, no outline mode of its own and the draw mode before the first
# of its balls (VA 0x4c1374).
LINE_DEFAULTS = (0, -1, 0xf4, 0xf4, 100, 100, -2, 0)
# The body areas AddClothingInfo gives a garment's balls: one that turns with the head when the ball it hangs from does
# (VA 0x43f8fd), and another.
HEAD_AREA, BODY_AREA = 20, 19
# What ends each of a save's two appearance caches, and the size of a garment's record, whose module path takes 64 bytes
# after its kind (LnzInfo::StreamOut, VA 0x5e89b9, babyz/clothing.md#what-the-game-saves).
CACHE_END, RECORD_SIZE, MODULE_SIZE = b"\0\xaa\xcc\xbb\x03", 196, 64


class Garment(NamedTuple):
    """A flat garment: its kind, its rows of [Texture List], for each ball it restyles the ball with its color, outline
    color, fuzz, outline mode, size difference, palette group and texture, and its rows of [Paint Ballz]."""
    kind: int
    textures: list[str]
    balls: list[tuple[int, ...]]
    paints: list[str]


class AddedGarment(NamedTuple):
    """An added garment: its kind, its rows of [Texture List], the ball of the baby it hangs from, its point scale, its
    ball scale and its base ball size, its balls, each with its offset from that ball, color, outline color, fuzz,
    outline mode, size, palette group and texture, and its lines, each with its two balls among the garment's own and
    the other eight fields of [Linez]."""
    kind: int
    textures: list[str]
    parent: int
    scales: tuple[int, int, int]
    balls: list[tuple[int, ...]]
    lines: list[tuple[int, ...]]


def read_garment(path: Path) -> Garment | AddedGarment:
    """The garment of a clothing module. Raises AssetError for a description the pages cannot show."""
    module = PeFile(path)
    texts = [module.get("CLZ", entry.name).decode("cp1252") for entry in module.resources if entry.kind == "CLZ"]
    lines = [line for text in texts for line in (re.split(r";|//", row, maxsplit=1)[0].strip()
                                                for row in text.splitlines()) if line and line != "##"]
    flat = lines[:1] == ["[Flat Clothing]"]
    if (len(lines) < 2 or not flat and lines[0] != "[Add Clothing]" or lines[1] not in (*KINDS, *SUIT_KINDS)
            or flat != (lines[1] in FLAT_KINDS) or lines.count("end") < 2
            or any(line.startswith("#") for line in lines)):
        raise AssetError(f"Unsupported clothing description: {path.name}")
    # An "end" closes each part: the textures, the balls, the paint balls and the lines. The last one may be missing.
    parts = [[]]
    for line in lines[2:]:
        if line == "end":
            parts.append([])
        else:
            parts[-1].append(line)
    kind = (*KINDS, *SUIT_KINDS).index(lines[1]) + 1
    textures, rows, paints, *rest = parts
    if not flat:
        if any(rest):
            raise AssetError(f"Unsupported part in {path.name}")
        return added_garment(kind, textures, [list(map(int, numbers(row))) for row in rows],
                             [list(map(int, numbers(row))) for row in paints], path.name)
    balls = [tuple(map(int, numbers(row))) for row in rows]
    styled = {row[0] for row in balls if row}
    # A garment could also restyle lines of the baby. No installed one does.
    if any(rest) or any(len(row) != 8 or not -2 <= row[4] <= 1 for row in balls) or len(styled) != len(balls):
        raise AssetError(f"Unsupported balls or lines in {path.name}")
    if any(paint["ball"] not in styled for paint in paint_list(paints, max(styled, default=0) + 1, path.stem)):
        raise AssetError(f"{path.name} paints a ball it does not restyle")
    return Garment(kind, textures,
                   [(ball, COLORS.get(fill, fill), COLORS.get(edge, edge), *more) for ball, fill, edge, *more in balls],
                   paints)


def added_garment(kind: int, textures: list[str], rows: list[list[int]], lines: list[list[int]],
                  name: str) -> AddedGarment:
    """The added garment that the rows of a module's description give (AddClothingInfo::Parse, VA 0x43ecae). The first
    row holds the scales, and the counts of balls and lines to show, which no installed garment limits. The first ball
    hangs from a ball of the baby and each other one from an earlier ball of the garment, whose offset DoPutOn adds to
    its own (VA 0x43f8fd)."""
    scales, *rows = rows or [[]]
    # Parse reads eleven fields of a ball's row. One installed garment writes a twelfth.
    rows = [row[:11] for row in rows]
    if (len(scales) not in (3, 5) or any(count != -1 for count in scales[3:]) or min(scales[:3]) <= 0 or not rows
            or any(len(row) != 11 or not 0 <= row[0] < index for index, row in enumerate(rows[1:], 1))
            or len(rows[0]) != 11 or any(row[10] >= 0 and not 10 <= row[4] <= 229 for row in rows)):
        raise AssetError(f"Unsupported balls in {name}")
    balls = []
    for index, (base, x, y, z, fill, edge, fuzz, group, outline, size, texture) in enumerate(rows):
        x, y, z = (value + (balls[base][axis] if index else 0) for axis, value in enumerate((x, y, z)))
        balls.append((x, y, z, COLORS.get(fill, fill), COLORS.get(edge, edge), fuzz, outline, size, group, texture))
    drawn = []
    for fields in lines:
        if not 2 <= len(fields) <= 10 or not all(0 <= ball < len(balls) for ball in fields[:2]):
            raise AssetError(f"Unsupported line in {name}")
        start, end, fuzz, *colors, first, last, outline, mode = (*fields, *LINE_DEFAULTS[len(fields) - 2:])
        fill, left, right = (COLORS.get(color, color) for color in colors)
        if outline == -2:
            outline = -1 if left == right == -1 else 0
        drawn.append((start, end, fuzz, fill, left, right, first, last, outline, mode))
    return AddedGarment(kind, textures, abs(rows[0][0]), tuple(scales[:3]), balls, drawn)


def rounded(value: float) -> int:
    """The nearest whole number, a half away from zero (VA 0x492cb0)."""
    whole = int(value)
    return whole if abs(value - whole) < 0.5 else whole + (1 if value > 0 else -1)


def placed_balls(garment: AddedGarment, size: int, scales: dict[str, int]) -> list[tuple[int, int, int, int]]:
    """The offset and the size of each ball of an added garment on a baby whose ball it hangs from has the size `size`
    and whose [Default Scales] are `scales`. Linez::FixupAddBalls fits the garment to that ball: the size its first
    ball stands for, the base ball size, becomes half of the ball's (VA 0x4c063b). web/babyz/clothing.mjs fits the
    garments of a live baby the same way."""
    points, balls, base = garment.scales
    first, by_ball = garment.balls[0][7], balls / scales["balls"]
    scale = int(size / 2) / ((base + first) * by_ball - first * by_ball)
    # FixupAddBalls stores both factors before multiplying the individual values (0x4c0770).
    by_point = points / scales["points"] * scale
    by_ball *= scale
    return [(*(rounded(value * by_point) for value in ball[:3]), rounded(ball[7] * by_ball))
            for ball in garment.balls]


def read_garments(game_dir: Path, names: list[str] | None = None) -> dict[str, Garment | AddedGarment]:
    """The garments of the installation by their modules' names, in the order of the names, or those of `names`. A
    module that does not convert is left out."""
    garments = {}
    for path in sorted((game_dir / "Resource/Clothes").glob("*.clo")):
        if names is None or path.stem in names:
            with suppress(AssetError):
                garments[path.stem] = read_garment(path)
    return garments


def wardrobe_catalog(game_dir: Path, garments: dict[str, Garment | AddedGarment]) -> dict:
    """The installed module and art names that fit the two paths in a ClothingSpec."""
    from tools.babyz.closet import module_string

    catalog = {}
    for name, garment in garments.items():
        # CreateBubbleSuit names these three modules explicitly (0x5cb4f6, 0x5cb568, 0x5cb5d1).
        if garment.kind > len(KINDS) and name != SUIT_MODULES[garment.kind - len(KINDS) - 1]:
            continue
        path = game_dir / "Resource/Clothes" / f"{name}.clo"
        if not path.is_file():
            continue
        with suppress(AssetError, UnicodeDecodeError, struct.error):
            module = PeFile(path)
            art = module_string(module, 1002)
            # Clot::InitClot (0x698e82) uses the art name twice. Limit the transfer to plain
            # components and ASCII names, which the browser can write as Windows-1252 bytes.
            if (not all(re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_ .&'()-]*", part) for part in (name, art))
                    or len(fr"\Resource\Clothes\{name}.clo") >= MODULE_SIZE
                    or len(fr"\Art\Sprites\Toyz\{art}\{art}.clz") >= RECORD_SIZE - 4 - MODULE_SIZE
                    or [entry.name for entry in module.resources if entry.kind == "CLZ"] != [art.upper()]):
                continue
            catalog[name] = {"kind": garment.kind, "art": art}
    return catalog


def adoption_clothes(names: Sequence[str], garments: dict[str, Garment | AddedGarment]) -> list[str]:
    """Which pieces of an adoption outfit fit, in the order CreateBaby tries them."""
    # PutOnNearestEmptySlot (0x441d49) asks IsBeingWorn (0x440afb) about the kind and the kinds
    # it conflicts with. These are the same rules as web/babyz/clothing.mjs for dressing by hand.
    refused = {1: DIAPERED, 2: range(2, 7), 3: range(2, 7), 4: range(2, 7),
               5: range(2, 6), 6: (2, 3, 4, 6), 7: (3, 7)}
    worn = {}
    for name in names:
        if name not in garments:
            continue
        kind = garments[name].kind
        if any(other in worn for other in refused.get(kind, (kind,))):
            continue
        # A lower garment takes off the diaper, and a jumper also the socks (0x441e74, 0x441f2c).
        if 2 <= kind <= 5:
            worn.pop(1, None)
        if kind == 3:
            worn.pop(7, None)
        worn[kind] = name
    # CreateBaby finishes with ForceADiaperOnIfNeeded (0x610fa4).
    if WHITE_DIAPER in garments and not any(kind in worn for kind in DIAPERED):
        worn[1] = WHITE_DIAPER
    return list(worn.values())


def saved_clothes(body: bytes, appearance: bytes | None) -> list[str]:
    """The names of the garments a saved baby wears, from its body and its appearance cache
    (tools/babyz/nursery_browser.py matching_saved_appearance). A baby that wears no diaper and nothing else over the
    diaper's balls gets the White Diaper. InitBabySprite calls ForceADiaperOnIfNeeded for a loaded
    baby, which also removes the bubble suit (0x585d01, 0x597764)."""
    worn, kinds = [], []
    if appearance:
        caches = (appearance + CACHE_END) * 2
        # Four bytes, field 0x93cf0, and 21 records follow the caches, one for each kind. The bubble suit's are not
        # read.
        first = body.index(caches) + len(caches) + 4
        for kind in range(1, len(KINDS) + 1):
            record = body[first + kind * RECORD_SIZE:][:RECORD_SIZE]
            path = record[4:4 + MODULE_SIZE].partition(b"\0")[0].decode("cp1252", errors="replace")
            if int.from_bytes(record[:4], "little") == kind and path:
                worn.append(PureWindowsPath(path).stem)
                kinds.append(kind)
    return worn if any(kind in DIAPERED for kind in kinds) else [*worn, WHITE_DIAPER]


def dressed_sections(sections: dict, worn: list[Garment | AddedGarment], sizes: Sequence[int] = ()) -> dict:
    """The sections of a baby that wears the garments `worn` and whose base balls have the default sizes `sizes`, which
    an added garment alone needs. Each garment puts its textures at the end of the baby's list. A flat one gives its
    balls its own colors, outline, fuzz, palette group and texture, adds its difference to their sizes and puts its
    paint balls in the place of theirs (VA 0x43dd37). The flat garments a baby can wear together restyle different
    balls, so their order changes nothing (babyz/clothing.md#putting-clothes-on). An added one puts its balls at the
    end of the added balls and its lines at the end of the lines (VA 0x43f8fd), after every flat one has changed the
    sizes, as Clothing::PutOnAll dresses a baby (VA 0x44023e)."""
    rows = [list(map(int, numbers(row))) for row in sections["ballz info"]]
    textures = list(sections.get("texture list", []))
    # A ball that names an entry past the baby's list is drawn plain, as CU's balls 37 to 46 are
    # (tools/babyz/baby_appearance.py shown_texture), and stays so when a garment's texture takes that entry's place.
    for row in rows:
        if row[7] >= len(textures):
            row[7] = -1
    if not any(garment.kind in DIAPERED for garment in worn):
        for ball in DIAPER_BALLS:
            if ball < len(rows):
                rows[ball][0] = rows[SKIN_BALL][0]
    covered, painted = set(), []
    for garment in (garment for garment in worn if garment.kind <= len(FLAT_KINDS)):
        first = len(textures)
        textures += garment.textures
        for ball, fill, edge, fuzz, outline, difference, group, texture in garment.balls:
            if not 0 <= ball < len(rows):
                raise AssetError("A garment restyles a ball the baby does not have")
            rows[ball] = [fill, edge, rows[ball][2], fuzz, outline, rows[ball][5] + difference, group,
                          first + texture if texture >= 0 else -1]
            covered.add(ball)
        for paint in garment.paints:
            fields = numbers(paint)
            # The eleventh field is the paint ball's texture (tools/babyz/ball_raster.py paint_list).
            if fields[10] >= 0:
                fields[10] += first
            painted.append(", ".join(f"{field:g}" for field in fields))
    added, lines = list(sections.get("add ball", [])), list(sections.get("linez", []))
    heads = {int(numbers(row)[0]) for row in sections.get("head balls", [])}
    for garment in (garment for garment in worn if garment.kind > len(FLAT_KINDS)):
        if garment.parent >= len(rows):
            raise AssetError("A garment hangs from a ball the baby does not have")
        first, start, parent = len(textures), len(rows) + len(added), garment.parent
        textures += garment.textures
        area = HEAD_AREA if parent in heads else BODY_AREA
        placed = placed_balls(garment, sizes[parent] + rows[parent][5], default_scale_specs(sections))
        for (x, y, z, size), (*_, fill, edge, fuzz, outline, _, group, texture) in zip(placed, garment.balls):
            # The speckle color, the sixth field after the ball it hangs from, is not drawn.
            added.append(", ".join(map(str, (parent, x, y, z, fill, edge, 0, fuzz, group, outline, size, area, 0,
                                             first + texture if texture >= 0 else -1))))
        lines += [", ".join(map(str, (start + one, start + other, *fields))) for one, other, *fields in garment.lines]
    kept = [row for row in sections.get("paint ballz", []) if int(numbers(row)[0]) not in covered]
    return {**sections, "ballz info": [", ".join(map(str, row)) for row in rows], "texture list": textures,
            "paint ballz": kept + painted, "add ball": added, "linez": lines}
