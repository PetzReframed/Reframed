"""Compile the stock adoption files' base-ball and projection choices for the house."""

import re

from server.petz.assets import AssetError, _lnz_color_index, lnz_sections, numbers, project_ball_specs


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


def adoption_variants(data: bytes, count: int, palette_size: int) -> list:
    """Group balls sharing [draw, field, ball numbers, values in branch order].

    Draws are zero-based indices or the first marker's letter. The house already has the seed-one form.
    A layout outside the stock files' independent choices keeps that form without any patches.
    """
    # All groups count, even those choosing only a texture or a single branch.
    try:
        sections = _marked_sections(data)
    except AssetError:
        return []
    base = list(map(numbers, sections.get("ballz info", [])))
    if len(base) != count or any(len(row) != 8 or not all(v.is_integer() for v in row) for row in base):
        return []

    sequential = 0
    edits = {}
    for name, rows in sections.items():
        if not any(row.startswith("@#") for row in rows):
            continue
        branch = 0
        for row in rows:
            if row == "@##":
                if branch > 1:
                    return []
                branch = 0
            elif row.startswith("@#"):
                marker = re.fullmatch(r"@#([1-9])(?:\.([A-Za-z]))?", row)
                if not marker:
                    return []
                choice = int(marker[1])
                if not branch:
                    length = choice
                    draw = marker[2].upper() if marker[2] else sequential
                    if not marker[2]:
                        sequential += 1
                elif choice != branch - 1:
                    return []
                branch = choice
            elif name in _FIELDS:
                field, column = _FIELDS[name]
                values = numbers(row)
                if not branch or not all(v.is_integer() for v in values):
                    return []
                if column is None:
                    if len(values) != 1:
                        return []
                    ball, value, default = None, _lnz_color_index(int(values[0])), None
                else:
                    if len(values) != 2 or values[0] < 0:
                        return []
                    ball, value = map(int, values)
                    if ball >= count:  # Added balls stay with the compiled hairstyle.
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
                choices[branch - 1] = value
        if branch:
            return []

    groups = {}
    for (field, ball), (draw, choices) in edits.items():
        if None in choices:
            return []
        if len(set(choices)) > 1:
            balls = groups.setdefault((draw, field, tuple(choices)), [])
            if ball is not None:
                balls.append(ball)
    return [[draw, field, balls, list(choices)] for (draw, field, choices), balls in groups.items()]
