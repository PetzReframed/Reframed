"""Compile stock adoption choices for the house and optional resolved appearance data."""

import re

from server.petz.assets import AssetError, PeFile, _lnz_color_index, lnz_sections, numbers, project_ball_specs
from tools.babyz.adoption import APPEARANCES


# Linez applies these overrides to [Ballz Info] after choosing the variations (adoption_appearance).
_FIELDS = {"color info override": ("fill", 0), "outline color override": ("outlineColor", 1),
           "ball size override": ("size", 5), "256 eyelid color": ("upper", None)}


def _marked_sections(data: bytes) -> dict:
    # Preserve variation markers as ordinary rows while reading headers, comments and blanks as usual.
    return lnz_sections(re.sub(rb"(?m)^[ \t]*#", b"@#", data))


def adoption_projections(data: bytes, count: int) -> tuple[int, list[list[str]]] | None:
    """The stock master's single draw changes the final projection of one base ball.

    Keep any fixed projections in front of each branch. More general rules, including a second
    draw or a projection that could move other balls afterwards, keep the seed-one animation.
    """
    try:
        sections = _marked_sections(data)
        rows = sections.get("project ball", [])
        if (rows[-7::2] != ["@#3", "@#2", "@#1", "@##"]
                or sum(row.startswith("@#") for group in sections.values() for row in group) != 4):
            return None
        choices = [rows[-2], rows[-4], rows[-6]]
        rules = project_ball_specs({"project ball": choices}, count)
    except AssetError:
        return None
    if len({rule["target"] for rule in rules}) != 1:
        return None
    return rules[0]["target"], [rows[:-7] + [choice] for choice in choices]


def _blocks(sections: dict) -> dict:
    """Read the variation blocks once in file order. Fixed runs have no draw and one list of rows."""
    blocks = {}
    sequential = 0
    for name, rows in sections.items():
        current = blocks[name] = []
        branch = 0
        for row in rows:
            if row == "@##":
                if branch > 1:
                    raise AssetError("Missing Babyz variation branch")
                branch = 0
            elif row.startswith("@#"):
                marker = re.fullmatch(r"@#([1-9])(?:\.([A-Za-z]))?", row)
                if not marker:
                    raise AssetError("Unsupported Babyz variation marker")
                choice = int(marker[1])
                if not branch:
                    draw = marker[2].upper() if marker[2] else sequential
                    if not marker[2]:
                        sequential += 1
                    current.append((draw, [[] for _ in range(choice)]))
                elif choice != branch - 1:
                    raise AssetError("Out-of-order Babyz variation branches")
                branch = choice
            elif branch:
                current[-1][1][branch - 1].append(row)
            else:
                if not current or current[-1][0] is not None:
                    current.append((None, [[]]))
                current[-1][1][0].append(row)
        if branch:
            raise AssetError("Unfinished Babyz variation block")
    return blocks


def adoption_cache_runs(module: PeFile) -> dict:
    """Pool the section runs once per stock file for web/babyz/adoption-cache.mjs.

    A fixed block is a run index. A variable block is [draw, run for choice 1, ...].
    Preserve empty sections and empty choices. Each file starts numbered draws at zero.
    """
    rows, runs = {}, {}

    def run(lines):
        indices = tuple(rows.setdefault(line, len(rows)) for line in lines)
        return runs.setdefault(indices, len(runs))

    def file(name):
        blocks = _blocks(_marked_sections(module.get("LNZ", name)))
        return {section: [run(choices[0]) if draw is None else [draw, *map(run, choices)]
                          for draw, choices in groups] for section, groups in blocks.items()}

    master = file("BABYMASTER")
    forms = {name: file(name) for name in APPEARANCES}
    return {"master": master, "forms": forms, "runs": list(runs), "rows": list(rows)}


def adoption_detail_rows(data: bytes, count: int, palette_size: int) -> dict | None:
    """Separate the hair, paint and texture choices that follow the stock utility balls.

    Only one block may change the number of balls. All the lines that refer to them
    use the same letter draw. The trailing belly-button block has no active rows.
    """
    blocks = _blocks(_marked_sections(data))
    added, lines = blocks.get("add ball", []), blocks.get("linez", [])
    if (len(added) < 2 or added[0][0] is not None or any(any(choices) for _, choices in added[2:])
            or len(lines) != 3 or lines[0][0] is not None or lines[2][0] is not None):
        return None
    fixed = added[0][1][0]
    start = count + len(fixed)
    draw, shapes = added[1]
    line_draw, strands = lines[1]
    if (not isinstance(draw, str) or draw != line_draw or not 1 <= len(shapes) <= 6
            or len(shapes) != len(strands) or len(fixed) > 18
            or any(len(rows) > 16 for rows in (*shapes, *strands))):
        return None

    # The first paint rows are the illness spots. Later draws select freckles, hair
    # paint and rosy cheeks. A single-choice block still consumes its numbered draw.
    paints = [(key if key is not None else 0, choices)
              for key, choices in blocks.get("paint ballz", []) if any(choices)]
    if (len(paints) > 4 or any(len(choices) > 8 or any(len(rows) > 17 for rows in choices)
                               for _, choices in paints)):
        return None
    slots = []
    for key, choices in blocks.get("texture list", []):
        if key is None:
            slots.extend((0, [row]) for row in choices[0])
        elif len(choices) <= 6 and all(len(rows) == 1 for rows in choices):
            slots.append((key, [rows[0] for rows in choices]))
        else:
            return None
    if len(slots) > 6:
        return None

    # Balls on the nose can share the skin draw. They precede the variable suffix.
    fills = []
    for key, choices in blocks.get("color info override", []):
        if key is None:
            continue
        by_ball = {}
        for index, rows in enumerate(choices):
            for row in rows:
                fields = numbers(row)
                if len(fields) != 2 or not all(field.is_integer() for field in fields):
                    return None
                ball, value = map(int, fields)
                if ball >= count:
                    if ball >= start or not 0 <= value < palette_size:
                        return None
                    by_ball.setdefault(ball, [None] * len(choices))[index] = value
        for ball, values in by_ball.items():
            if None in values:
                return None
            fills.append([key, [ball], values])
    return {"start": start, "draw": draw, "shapes": shapes, "strands": strands,
            "before": lines[0][1][0], "after": lines[2][1][0], "paints": paints, "slots": slots, "fills": fills}


def adoption_variants(data: bytes, count: int, palette_size: int) -> list:
    """Group balls sharing [draw, field, ball numbers, values in branch order].

    Draws are zero-based indices or the first marker's letter. The house already has the seed-one form.
    A layout outside the stock files' independent choices keeps that form without any patches.
    """
    try:
        sections = _marked_sections(data)
        blocks = _blocks(sections)
    except AssetError:
        return []
    base = list(map(numbers, sections.get("ballz info", [])))
    if len(base) != count or any(len(row) != 8 or not all(v.is_integer() for v in row) for row in base):
        return []

    edits = {}
    for name, groups in blocks.items():
        if name not in _FIELDS or not any(draw is not None for draw, _ in groups):
            continue
        for draw, branches in groups:
            if draw is None:
                return []
            length = len(branches)
            for branch, rows in enumerate(branches):
                for row in rows:
                    field, column = _FIELDS[name]
                    values = numbers(row)
                    if not all(v.is_integer() for v in values):
                        return []
                    if column is None:
                        if len(values) != 1:
                            return []
                        ball, value, default = None, _lnz_color_index(int(values[0])), None
                    else:
                        if len(values) != 2 or values[0] < 0:
                            return []
                        ball, value = map(int, values)
                        if ball >= count:  # The fixed extra balls have their own color choices.
                            continue
                        default = int(base[ball][column])
                    if field == "size":
                        if not -32768 <= value <= 32767:
                            return []
                    elif not (-1 if field == "outlineColor" else 0) <= value < palette_size:
                        return []
                    # An empty branch restores the unmodified row, even when seed one changed it.
                    source, choices = edits.setdefault((field, ball), (draw, [default] * length))
                    if source != draw or len(choices) != length:
                        return []
                    choices[branch] = value

    groups = {}
    for (field, ball), (draw, choices) in edits.items():
        if None in choices:
            return []
        if len(set(choices)) > 1:
            balls = groups.setdefault((draw, field, tuple(choices)), [])
            if ball is not None:
                balls.append(ball)
    return [[draw, field, balls, list(choices)] for (draw, field, choices), balls in groups.items()]
