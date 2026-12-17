"""Convert the flat garments of the clothing modules to the form the pages dress the baby with
(babyz/clothing.md#in-the-browser).

A flat garment restyles balls the baby already has. dressed_sections gives the sections of a baby that wears some
(tools/babyz/baby_appearance.py baby_sections) the rows FlatClothingInfo::DoPutOn would write (Babyz.exe VA 0x43dd37),
which the prepared pictures are drawn from. The live frames' form holds the garments themselves
(tools/babyz/baby_model.py clothing_form), for the page to put them on and take them off (web/babyz/clothing.mjs).
saved_clothes names the garments a saved baby wears.
"""
from contextlib import suppress
import re
from pathlib import Path, PureWindowsPath
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile, numbers
from tools.babyz.ball_raster import paint_list

# The flat kinds of ClothingInfo::s_ClothType (VA 0x77c2a8), from 1 on.
KINDS = ("Diaper", "Coveralls", "Jumper", "Onesie", "Pants", "Shirt", "Socks")
# The kinds over which a baby needs no diaper (BabySprite::ForceADiaperOnIfNeeded, VA 0x5975d7). Without one of them
# the diaper's balls have the color of ball 8 (BabySprite::CreateClothingTakenOffBaby, VA 0x598802).
DIAPERED = range(1, 6)
DIAPER_BALLS, SKIN_BALL = (66, 67, 70), 8
# The diaper a new baby wears, and one that wears nothing over the diaper's balls (VA 0x5975d7).
WHITE_DIAPER = "White Diaper"
# The colors of a ball row that the reader gives another palette index (FlatClothingInfo::Parse, VA 0x43d40b).
COLORS = {0: 0xf4, 0xff: 0xf5, 8: 0xf8, 9: 7}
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


def read_garment(path: Path) -> Garment | None:
    """The flat garment of a clothing module, or None for an added garment, which the pages do not dress a baby in."""
    module = PeFile(path)
    texts = [module.get("CLZ", entry.name).decode("cp1252") for entry in module.resources if entry.kind == "CLZ"]
    lines = [line for text in texts for line in (re.split(r";|//", row, maxsplit=1)[0].strip()
                                                for row in text.splitlines()) if line and line != "##"]
    if len(lines) < 2 or lines[0] != "[Flat Clothing]":
        return None
    if lines[1] not in KINDS or lines.count("end") < 2 or any(line.startswith("#") for line in lines):
        raise AssetError(f"Unsupported clothing description: {path.name}")
    # An "end" closes each part: the textures, the balls, the paint balls and the lines. The last one may be missing.
    parts = [[]]
    for line in lines[2:]:
        if line == "end":
            parts.append([])
        else:
            parts[-1].append(line)
    textures, rows, paints, *rest = parts
    balls = [tuple(map(int, numbers(row))) for row in rows]
    styled = {row[0] for row in balls if row}
    # A garment could also restyle lines of the baby. No installed one does.
    if any(rest) or any(len(row) != 8 or not -2 <= row[4] <= 1 for row in balls) or len(styled) != len(balls):
        raise AssetError(f"Unsupported balls or lines in {path.name}")
    if any(paint["ball"] not in styled for paint in paint_list(paints, max(styled, default=0) + 1, path.stem)):
        raise AssetError(f"{path.name} paints a ball it does not restyle")
    return Garment(KINDS.index(lines[1]) + 1, textures,
                   [(ball, COLORS.get(fill, fill), COLORS.get(edge, edge), *more) for ball, fill, edge, *more in balls],
                   paints)


def read_garments(game_dir: Path, names: list[str] | None = None) -> dict[str, Garment]:
    """The flat garments of the installation by their modules' names, in the order of the names, or those of `names`.
    A module that does not convert is left out."""
    garments = {}
    for path in sorted((game_dir / "Resource/Clothes").glob("*.clo")):
        if names is None or path.stem in names:
            with suppress(AssetError):
                garment = read_garment(path)
                if garment:
                    garments[path.stem] = garment
    return garments


def saved_clothes(body: bytes, appearance: bytes | None) -> list[str]:
    """The names of the flat garments a saved baby wears, from its body and its appearance cache
    (tools/babyz/nursery_browser.py matching_saved_appearance). A baby that wears no diaper and nothing else over the
    diaper's balls gets the White Diaper, as one that arrives in a room does (VA 0x58e93a)."""
    worn, kinds = [], []
    if appearance:
        caches = (appearance + CACHE_END) * 2
        # Four bytes, field 0x93cf0, and 21 records follow the caches, one for each kind.
        first = body.index(caches) + len(caches) + 4
        for kind in range(1, len(KINDS) + 1):
            record = body[first + kind * RECORD_SIZE:][:RECORD_SIZE]
            path = record[4:4 + MODULE_SIZE].partition(b"\0")[0].decode("cp1252", errors="replace")
            if int.from_bytes(record[:4], "little") == kind and path:
                worn.append(PureWindowsPath(path).stem)
                kinds.append(kind)
    return worn if any(kind in DIAPERED for kind in kinds) else [*worn, WHITE_DIAPER]


def dressed_sections(sections: dict, worn: list[Garment]) -> dict:
    """The sections of a baby that wears the garments `worn`. Each garment puts its textures at the end of the
    baby's list and gives its balls its own colors, outline, fuzz, palette group and texture, adds its difference to
    their sizes and puts its paint balls in the place of theirs (VA 0x43dd37). The garments a baby can wear together
    restyle different balls, so their order changes nothing (babyz/clothing.md#putting-clothes-on)."""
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
    for garment in worn:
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
    kept = [row for row in sections.get("paint ballz", []) if int(numbers(row)[0]) not in covered]
    return {**sections, "ballz info": [", ".join(map(str, row)) for row in rows], "texture list": textures,
            "paint ballz": kept + painted}
