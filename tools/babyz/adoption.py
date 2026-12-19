"""Read a supplied Babyz adoption code and resolve its appearance from BabyzRez.dll.

Names and child scripts come from PetModule::CreateBaby, outside the code. No adopted
baby, save header or local copy of a player's code is needed to read the appearance.
"""
from random import randrange
import re
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile, lnz_sections, numbers


# BabySprite::InitBabySprite (0x582691) maps the first decoded value through the switch at
# 0x4fa370. The entries are resource names in the same order as the [Linez Files] in baby.dat.
APPEARANCES = ("AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX",
               "BRB", "BRBX", "BRG", "BRGX", "WB", "WBX", "WG", "WGX")
# The table at 0x78912c starts with the empty clothing slot, -1 (0x4f9752).
ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789"


class AdoptionCode(NamedTuple):
    appearance: str
    seed: int
    # No clothes, a full outfit index or the five separate garment indices.
    outfit: tuple[int, ...]
    fatness: int
    twins: bool


def parse_adoption_code(code: str) -> AdoptionCode:
    """Read one complete code. Reject unsupported selections before looking up resources."""
    match = re.fullmatch(r"([0-9]{1,10})-([A-Za-z0-9]{4})-([A-Za-z0-9]{4})-([A-Za-z0-9]{3})", code.strip())
    if not match:
        raise AssetError("Invalid Babyz adoption code")
    seed = int(match[1])
    symbols = match[2] + match[3] + match[4]
    if any(letter not in ALPHABET for letter in symbols):
        raise AssetError("Invalid Babyz adoption code")
    style, mode, *clothes, check, tens, units, version = (ALPHABET.index(c) - 1 for c in symbols)
    # The final group supplies brain value 2 (0x610247) and the twin name prompt (0x518f36).
    # The original reader checks all five garment values even for a single outfit (0x4fa182).
    fatness = 10 * tens + units
    twins = bool(version & 1)
    total = seed + style + mode + sum(map(abs, clothes)) + fatness + twins
    if (seed > 0x7fffffff or not 0 <= style < len(APPEARANCES) or mode not in (0, 1, 2)
            or not 0 <= fatness <= 100 or version >> 1 != 1 or total % 41 != check):
        raise AssetError("Invalid Babyz adoption code")
    return AdoptionCode(APPEARANCES[style], seed, tuple(clothes[:(0, 1, 5)[mode]]), fatness, twins)


def adoption_appearance(module: PeFile, code: AdoptionCode) -> dict[str, list[str]]:
    """Resolve the LNZ variations and apply the selected ball overrides in the original load order."""
    # LoadLinezFileStuff (0x58bd75) passes the fresh baby's numeric prefix to Linez. A zero
    # seed gets a new 15-bit draw (0x4bc279). _parseFile restarts the stream for the master.
    seed = code.seed or max(1, randrange(32768))
    own = lnz_sections(module.get("LNZ", code.appearance), variation_seed=seed)
    sections = {**lnz_sections(module.get("LNZ", "BABYMASTER"), variation_seed=seed), **own}
    base = sections["ballz info"]
    added = sections["add ball"]
    # ReallyLoadLinezFile sets the fill on base and added balls (0x4be688, 0x4be6f3).
    # DoGenOverride replaces the size and outline fields directly (0x4c1b4e, 0x4c1b83).
    for name, base_column, added_column in (("color info override", 0, 4), ("ball size override", 5, 10),
                                            ("outline color override", 1, 5)):
        for row in sections.pop(name, []):
            values = numbers(row)
            if len(values) != 2 or not all(v.is_integer() for v in values):
                raise AssetError(f"Invalid Babyz [{name}]")
            index, value = map(int, values)
            if not 0 <= index < len(base) + len(added):
                raise AssetError(f"Invalid Babyz [{name}] ball")
            rows, column = (base, base_column) if index < len(base) else (added, added_column)
            if rows is added:
                index -= len(base)
            fields = numbers(rows[index])
            if len(fields) <= column or not all(v.is_integer() for v in fields):
                raise AssetError(f"Invalid Babyz [{name}] target")
            fields[column] = value
            rows[index] = ", ".join(str(int(field)) for field in fields)
    return sections
