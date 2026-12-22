"""Read the appearance a baby is drawn from: the stock baby's, or a saved baby's own (babyz/poses-and-saves.md).

A baby's appearance text answers every section it declares, and BABYMASTER, its default file, the others: the LNZ
cache reads the appearance first and passes over each section of the default file that it already holds (Babyz.exe
VA 0x460094-0x4600fd, 0x46040d-0x460448). The stock baby's appearance is CU. A saved baby holds its own, the text
Linez::StreamOut wrote for it (VA 0x4ba42b). baby_sections answers the sections of either, and the other functions
read from them what the prepared pictures (tools/babyz/pose_preview.py) and the frames the browser draws
(tools/babyz/baby_model.py) both draw, so that a frame is the same picture on both sides: the textures, the paint
balls and the added balls. baby_eyelashes reads the lashes, which only the browser draws, with the lids.
"""
from contextlib import suppress
import re

from server.petz.assets import (AssetError, PeFile, _key_ball_references, default_scale_specs, draw_small_balls,
                                eye_specs, lnz_sections, move_specs, numbers, project_ball_specs)
from tools.babyz.ball_raster import TILE, Texture, load_texture, paint_list, texture_list
from tools.babyz.pose_lines import base_lines, base_polygons
from tools.babyz.pose_tears import AttachedBall, default_attachments, tear_balls

# The body areas the game marks as the head's: the head, the ears, the whiskers, the cheeks, one without a name, the
# brows and the extra head balls (Babyz.exe VA 0x6cc3f0).
HEAD_AREAS = {8, 11, 12, 14, 15, 16, 17, 18, 20}
# The baby has balls in body areas 4 and 5, none in 6 or 7 (InitBodyAreaDefaults, 0x6cc8cc).
FOOT_BALLS = (47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 88, 89, 90, 91, 92, 93, 98, 99, 100, 101, 119)
# The sections that bound the turn of the head and its nod.
HEAD_LIMITS = ("head rotation limits", "head tilt limits")
# The key balls the pages read: the head, the default glue ball, the neck, the belly and the after-tilt's facer.
KEY_BALLS = (0, 1, 2, 9, 12)
# What Linez keeps of [Eyelash Info]: 30 lengths, and a mark for each of 645 balls in each list of brows (Linez
# +0x22a08 and +0x22a8c, +0x22d11).
MAX_LASHES = 30
BROW_MARKS = 645
# An integer of a list row and the comma that may follow it, as Linez::ReallyLoadLinezFile reads them.
LASH_ITEM = re.compile(r"\s*([-+]?\d+)\s*,?")


def fixed_textures(rows: list[str]) -> list[int]:
    """Linez reserves 645 switches, with -1 alone applying to all of them."""
    if 0 < len(rows) <= 645 and all(re.fullmatch(r"[+-]?\d{1,6}", row) for row in rows):
        indices = list(map(int, rows))
        if indices == [-1] or all(0 <= index < 645 for index in indices):
            return indices
    raise AssetError("Invalid Babyz texture rotation list")


def enlargement(rows: list[str]) -> int:
    if len(rows) == 2 and all(re.fullmatch(r"[+-]?\d{1,6}", row) for row in rows):
        scale = sum(map(int, rows))
        if 50 <= scale <= 150:
            return scale
    raise AssetError("Invalid Babyz head or feet enlargement")


def enlarged_sizes(sections: dict, sizes) -> tuple[int, ...]:
    """FirstTimeBallMods applies only to the size in the animation header (0x47ff3c)."""
    sizes = list(sizes)
    for name, indices in (("head enlargement", (int(numbers(row)[0]) for row in sections.get("head balls", []))),
                          ("feet enlargement", FOOT_BALLS)):
        if name in sections:
            scale = enlargement(sections[name])
            for index in indices:
                if 0 <= index < len(sizes):
                    sizes[index] = int(sizes[index] * scale / 100)
    return tuple(sizes)


def baby_sections(module: PeFile, colors: list[str], saved: bytes | None = None) -> dict[str, list[str]]:
    """The sections a baby is drawn from, by lower-case name: BABYMASTER's, with those of the stock appearance CU in
    their place. For a baby with the saved appearance text `saved`, each of that text's sections that the pages draw
    from takes the place of the stock one when it reads without an error for the stock skeleton and the palette
    `colors`, and otherwise the stock section stays:

    - [Ballz Info] with a row of eight integers for each base ball, its colors in the palette.
    - [Thin/Fat] with the ball and its two signed diameter changes.
    - [Add Ball], which also holds the six tear balls (tools/babyz/pose_tears.py tear_balls). A saved section without
      them stays out where the stock section has them, so that one section answers the added balls and the tears.
    - [Project Ball], [Omissions] and [Linez], whose balls are the base balls and the added balls of the [Add Ball]
      taken, and [Move], [Key Balls], [Eyes] and [Polygons], whose balls are base balls.
    - [Default Scales], [Draw Small Balls] and [Draw Linez Before Ballz] with their numbers.
    - [256 Eyelid Color], the palette index of the upper eyelids.
    - [Head Rotation Limits] and [Head Tilt Limits], how far the head turns and nods.
    - [No Texture Rotate] with the balls to leave unturned, or -1 for all of them.
    - [Texture List] and [Paint Ballz] as baby_textures and baby_paints read them.
    - [Eyelash Info] as baby_eyelashes reads it.

    The texture, added-ball and paint indices of a section count in the sections taken, as the game counts them in
    the sections it holds."""
    sections = {**lnz_sections(module.get("LNZ", "BABYMASTER")), **lnz_sections(module.get("LNZ", "CU"))}
    try:
        own = lnz_sections(saved) if saved else {}
    except AssetError:
        own = {}
    stock = dict(sections)
    base = len(sections.get("ballz info", []))

    def require(holds) -> None:
        if not holds:
            raise AssetError("A saved appearance section does not fit the baby")

    def take(name: str, check) -> None:
        if name in own:
            with suppress(AssetError):
                check({**sections, name: own[name]})
                sections[name] = own[name]

    def tears(source: dict) -> bool:
        with suppress(AssetError):
            tear_balls(source, base, colors, 100)
            return True
        return False

    take("ballz info", lambda read: require(len(read["ballz info"]) == base and all(
        len(row) == 8 and all(value.is_integer() for value in row) and 0 <= row[0] < len(colors)
        and -1 <= row[1] < len(colors) and -32768 <= row[5] <= 32767 for row in map(numbers, read["ballz info"]))))
    take("add ball", lambda read: require(tears(read) or not tears(stock)))
    count = base + len(sections.get("add ball", []))
    take("thin/fat", lambda read: require(all(
        len(row) == 3 and all(value.is_integer() for value in row) and 0 <= row[0] < count
        and all(-32768 <= delta <= 32767 for delta in row[1:]) for row in map(numbers, read["thin/fat"]))))
    take("project ball", lambda read: project_ball_specs(read, count))
    take("omissions", lambda read: require(all(len(row) == 1 and row[0].is_integer() and 0 <= row[0] < count
                                               for row in map(numbers, read["omissions"]))))
    take("move", lambda read: move_specs(read, base))
    take("no texture rotate", lambda read: fixed_textures(read["no texture rotate"]))
    take("head enlargement", lambda read: enlargement(read["head enlargement"]))
    take("feet enlargement", lambda read: enlargement(read["feet enlargement"]))
    take("default scales", lambda read: require(read["default scales"]) or default_scale_specs(read))
    take("draw small balls", lambda read: require(read["draw small balls"]) or draw_small_balls(read))
    take("draw linez before ballz", lambda read: require(
        len(read["draw linez before ballz"]) == 1 and numbers(read["draw linez before ballz"][0]) in ([0], [1])))
    take("key balls", lambda read: _key_ball_references({}, read, base, KEY_BALLS, "key ball"))
    fills = [{"colorIndex": int(row[0])} for row in map(numbers, sections.get("ballz info", []))
             if row and row[0].is_integer()]
    take("eyes", lambda read: eye_specs({}, read, fills, colors))
    take("256 eyelid color", lambda read: eye_specs({}, read, fills, colors))
    for name in HEAD_LIMITS:
        take(name, lambda read, name=name: head_limits(read, name))
    take("linez", lambda read: require(all(
        -2 <= line.fill < len(colors) and -1 <= line.left < len(colors) and -1 <= line.right < len(colors)
        for line in base_lines(read, count))))
    take("polygons", lambda read: base_polygons(read, base, colors))
    take("texture list", lambda read: baby_textures(module, colors, read))
    take("paint ballz", lambda read: baby_paints(read, count, colors))
    take("eyelash info", lambda read: baby_eyelashes(read, colors))
    return sections


def baby_textures(module: PeFile, colors: list[str], sections: dict) -> list[Texture | None]:
    """Each [Texture List] entry as the pages draw with it, in the palette `colors`, or None for an entry they draw
    nothing with: one whose bitmap is missing, whose balls the game leaves untextured (tools/babyz/ball_raster.py
    load_texture), and one that names another tile than 256 by 256 pixels, which the shared renderer does not
    draw."""
    return [load_texture(module, name, mode, tile, colors) if tile == (TILE, TILE) else None
            for name, mode, tile in texture_list(sections.get("texture list", []))]


def shown_texture(textures: list, number: int, color: int) -> Texture | None:
    """The texture that a ball, an added ball or a paint ball of palette index `color` is drawn with when it names
    entry `number` of the list, or None. XBallz::SetBallTextureInfo draws a texture only on a color from 10 through
    229 (VA 0x48b36d-0x48b373). An index outside the list names no texture: CU's balls 37 to 46 name entry 2 of a
    list of two, and the pages draw them plain."""
    return textures[number] if 0 <= number < len(textures) and 10 <= color <= 229 else None


def baby_attachments(sections: dict, count: int, colors: list[str], textures: list) -> list[AttachedBall]:
    """A missing bitmap or a plain color leaves the added ball visible.
    A loaded texture with no visible pixels, such as CLEAR on ball 123, hides it."""
    def visible(number: int, color: int) -> bool:
        texture = shown_texture(textures, number, color)
        return texture is None or any(texture.color(value, color) is not None for value in set(texture.pixels))

    return default_attachments(sections, count, colors, visible)


def head_limits(sections: dict, name: str) -> list[int]:
    """The least and the most that the section `name` of HEAD_LIMITS gives, in 256ths of a turn."""
    rows = list(map(numbers, sections.get(name, [])))
    if (len(rows) != 1 or len(rows[0]) != 2 or not all(value.is_integer() for value in rows[0])
            or not -128 <= rows[0][0] <= 0 <= rows[0][1] <= 128):
        raise AssetError(f"Invalid baby [{name}] section")
    return list(map(int, rows[0]))


def baby_head(sections: dict, count: int) -> dict | None:
    """The head of a baby of `count` base balls, which the game turns apart from its body
    (babyz/live-drawing.md#the-turn-of-the-head): `neck`, the ball it turns about, which is key ball 2, `balls`, the
    balls that turn with it, and how far it turns, `yaw`, and nods, `pitch`. None for an appearance without a neck or
    without the limits, whose head the pages leave as the frames have it.

    XBallz::GetCartesianCoordinates turns the balls whose body area is marked as the head's (VA 0x487475, the marks at
    0x6cc3f0). Of the base balls the game's table gives those of BABYMASTER's [Head Balls] such an area (VA 0x6cc8c8).
    An added ball has the area its row names, or its parent's where the row names none, and an omitted one has none
    (Linez::SetBodyAreaDefaults, VA 0x4b89b2). That routine also takes an added ball out of the head that a line joins
    to an arm or a leg, which none of the installed babies has."""
    neck = _key_ball_references({}, sections, count, (2,), "neck")[0]
    if neck < 0 or not all(name in sections for name in HEAD_LIMITS):
        return None
    balls = {int(numbers(row)[0]) for row in sections.get("head balls", [])}
    omitted = {int(numbers(row)[0]) for row in sections.get("omissions", [])}
    for index, row in enumerate(sections.get("add ball", []), count):
        parent, area = (int(numbers(row)[field]) for field in (0, 11))
        if index not in omitted and (area in HEAD_AREAS or not area and parent in balls):
            balls.add(index)
    yaw, pitch = (head_limits(sections, name) for name in HEAD_LIMITS)
    return {"neck": neck, "balls": sorted(balls), "yaw": yaw, "pitch": pitch}


def baby_paints(sections: dict, count: int, colors: list[str]) -> list[dict]:
    """The paint balls of [Paint Ballz] that the pages draw on a baby of `count` balls, in the section's order, as
    tools/babyz/ball_raster.py paint_list reads them. XBallz::DrawPaintBallz passes over a paint ball of a negative
    size (VA 0x48b894): an adoptable baby holds seventeen, the spots that BabySprite::SetChickenPoxLevel switches on
    by the level of its chicken pox (VA 0x597c16), which baby_spots reads and the page shows by the level. The pages
    also leave out the paint balls that neither side draws: with an outline mode, or wider than their ball."""
    paints = paint_list(sections.get("paint ballz", []), count, "Baby")
    if not all(0 <= paint["fill"] < len(colors) for paint in paints):
        raise AssetError("Baby paint ball color exceeds the room palette")
    return [paint for paint in paints if paint["outline"] == -1 and 0 <= paint["diameterPercent"] <= 100]


def baby_spots(sections: dict, count: int, colors: list[str]) -> list[dict | None]:
    """The spots of the chicken pox on a baby of `count` balls (babyz/illness.md#the-spots): the paint balls of a
    negative size that BabySprite::SetChickenPoxLevel finds, in the order of [Paint Ballz] up to the first one of size
    0, which ends its search (VA 0x597dd4-0x597e4f), and seventeen at most, as it keeps seventeen sizes
    (0x597e51-0x597fab). Each is the paint ball as baby_paints reads it, at the size it shows at, with `at`, the
    number of the paint balls baby_paints answers that come before it, or None for one that neither side draws."""
    paints = paint_list(sections.get("paint ballz", []), count, "Baby")
    if not all(0 <= paint["fill"] < len(colors) for paint in paints):
        raise AssetError("Baby paint ball color exceeds the room palette")
    spots, at = [], 0
    for paint in paints:
        size = paint["diameterPercent"]
        if size == 0:
            break
        drawn = paint["outline"] == -1 and abs(size) <= 100
        if size < 0:
            spots.append({**paint, "diameterPercent": -size, "at": at} if drawn else None)
        elif drawn:
            at += 1
    return spots[:17]


def baby_eyelashes(sections: dict, colors: list[str]) -> dict | None:
    """The lashes of [Eyelash Info] as the browser draws them (babyz/live-drawing.md#the-lashes): `lengths`, the length
    of each lash in pixels, `angle`, how far the outer lashes spread, in 256ths of a turn, `spacing`, how far apart
    they lie in percent of the eye's width, `color`, a palette index, and `brows`, the balls that the draw order
    passes before it draws the lashes of the second ball of [Eyes], and those before the lashes of the first. None
    for an appearance without the section, without a lash or with a negative color, for which XBallz::DrawEyelashes
    draws nothing (VA 0x48fa56, 0x48fa72).

    Linez::ReallyLoadLinezFile reads the six rows in that order (VA 0x4bc096, the section at 0x4bead8). A list takes
    integers, a comma after each passed over, up to -1 or to the first item that is not an integer. A single value
    keeps -1 unless its row starts with an integer. The section is refused, and gives no lashes, where the game would
    read or draw past its bounds or where its reading was not followed: with fewer than six rows, a single lash,
    which divides by zero (VA 0x48fd7f), more lengths than the 30 the game keeps, a spread of more than 64 either
    way, which reads past the cosine table (VA 0x490050), a color outside the palette, or a ball of a list outside
    its 645 marks."""
    rows = sections.get("eyelash info")
    if rows is None:
        return None
    if len(rows) < 6:
        raise AssetError("A baby's [Eyelash Info] needs six rows")

    def items(row: str) -> list[int]:
        values, at = [], 0
        while (item := LASH_ITEM.match(row, at)) and int(item[1]) != -1:
            values.append(int(item[1]))
            at = item.end()
        return values

    def value(row: str) -> int:
        item = re.match(r"\s*([-+]?\d+)", row)
        return int(item[1]) if item else -1

    lengths, angle, spacing, color, left, right = (
        items(rows[0]), value(rows[1]), value(rows[2]), value(rows[3]), items(rows[4]), items(rows[5]))
    if (len(lengths) == 1 or len(lengths) > MAX_LASHES or abs(angle) > 64 or color >= len(colors)
            or not all(0 <= ball < BROW_MARKS for ball in left + right)):
        raise AssetError("A baby's [Eyelash Info] cannot be drawn")
    if color < 0 or not lengths:
        return None
    return {"lengths": lengths, "angle": angle, "spacing": spacing, "color": color, "brows": [left, right]}
