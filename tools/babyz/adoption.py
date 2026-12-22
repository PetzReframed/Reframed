"""Read a supplied Babyz adoption code and resolve its appearance from BabyzRez.dll.

Names and child scripts come from PetModule::CreateBaby, outside the code. No adopted
baby, save header or local copy of a player's code is needed to read the appearance.
"""
from pathlib import PureWindowsPath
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


class NewBaby(NamedTuple):
    name: str
    code: AdoptionCode
    load_type: int
    disliked_foods: tuple[int, ...]


def new_baby(name: str, code: str) -> NewBaby:
    """Prepare one baby with the chosen name and its own draws for the child script and food."""
    if not name.strip() or len(name) > 255 or "\0" in name:
        raise AssetError("Choose a baby name of 1 to 255 characters without a NUL")
    try:
        name.encode("cp1252")
    except UnicodeEncodeError as exc:
        raise AssetError("The baby name must use Windows-1252 characters") from exc
    decoded = parse_adoption_code(code)
    # CreateBaby picks the child's script (0x6100b1). InitNewBabySprite can draw one disliked
    # food, but a draw of the bottle adds nothing (0x58f574-0x58f5c8).
    load_type = 1 + (randrange(32768) >> 2) % 3
    food = 108 + (randrange(32768) >> 2) % 9 if (randrange(32768) >> 2) % 100 < 75 else 108
    # Keep the generated appearance and its storage identity on the same seed.
    if decoded.seed == 0:
        decoded = decoded._replace(seed=max(1, randrange(32768)))
    return NewBaby(name, decoded, load_type, () if food == 108 else (food,))


_MIX_PARTS = ("Socks", "Hats", "Overalls", "Sweaters", "Pants")


def _clothing(text: str) -> tuple[dict[str, str], dict[str, PureWindowsPath]]:
    parts = re.split(r"^\[([^]]+)]\s*$", text, flags=re.MULTILINE)
    sections = dict(zip(parts[1::2], parts[2::2]))
    names = {}
    for row in sections["Clothing"].splitlines():
        if "=" in row:
            key, path = row.split("=", 1)
            names[key.strip()] = PureWindowsPath(path.strip())
    return sections, names


def _full_outfits(choices: str) -> list[str]:
    listing = choices.split("FullOutfits=", 1)[1].split("#", 1)[0].split("MixAndMatch", 1)[0]
    return re.findall(r"\{([^{}]*)\}", listing)


def _mix_list(choices: str, part: str) -> list[str]:
    match = re.search(r"MixAndMatch" + part + r"=\s*\d*\s*\{([^{}]*)\}", choices)
    if not match:
        raise AssetError(f"Missing adoption list for {part} in baby.dat")
    return match[1].split(",")


def adoption_catalog(text: str) -> dict:
    """The house's full outfits and five individual garment lists, in adoption code order."""
    try:
        sections, names = _clothing(text)

        def garments(items: list[str]) -> list[str]:
            paths = [names[item.strip()] for item in items]
            if any(path.suffix.lower() != ".clo" for path in paths):
                raise AssetError("An adoption garment in baby.dat is not a clothing module")
            return [path.stem for path in paths]

        catalog = {}
        for group in ("Boy", "Girl"):
            choices = sections[group + "Clothing"]
            full = [garments(row.split(",")) for row in _full_outfits(choices)]
            if not full:
                raise AssetError("Missing adoption outfits in baby.dat")
            catalog[group.lower()] = {"full": full, "mix": [garments(_mix_list(choices, part)) for part in _MIX_PARTS]}
        return catalog
    except (IndexError, KeyError) as exc:
        raise AssetError("Cannot read the adoption clothing lists from baby.dat") from exc


def adoption_outfit(text: str, code: AdoptionCode) -> list[str]:
    """Read the selected garment names from baby.dat, in dressing order."""
    if not code.outfit:
        return []
    # CreateBaby picks the list by LNZ (0x610419-0x610508), then indexes one full outfit
    # or the five MixAndMatch lists in order, skipping -1 (0x61052f-0x610f94).
    try:
        sections, names = _clothing(text)
        choices = sections["GirlClothing" if code.appearance.endswith(("G", "GX")) else "BoyClothing"]
        if len(code.outfit) == 1:
            index, = code.outfit
            items = _full_outfits(choices)[index].split(",") if index >= 0 else []
        else:
            items = [_mix_list(choices, part)[index]
                     for part, index in zip(_MIX_PARTS, code.outfit, strict=True) if index >= 0]
        return [names[item.strip()].stem for item in items if item.strip()]
    except (IndexError, KeyError) as exc:
        raise AssetError("Cannot read the adopted baby's outfit from baby.dat") from exc


def adoption_appearance(module: PeFile, code: AdoptionCode) -> dict[str, list[str]]:
    """Resolve the LNZ variations and apply the selected ball overrides in the original load order."""
    # LoadLinezFileStuff (0x58bd75) passes the fresh baby's numeric prefix to Linez. A zero
    # seed gets a new 15-bit draw (0x4bc279). _parseFile restarts the stream for the master.
    seed = code.seed or max(1, randrange(32768))
    own = lnz_sections(module.get("LNZ", code.appearance), variation_seed=seed)
    sections = {**lnz_sections(module.get("LNZ", "BABYMASTER"), variation_seed=seed), **own}
    base = sections["ballz info"]
    added = sections["add ball"]
    # A few hair tips omit the texture. ReallyLoadLinezFile initializes it to -1 (0x4bca6e).
    for i, row in enumerate(added):
        if len(numbers(row)) == 13:
            added[i] = row.rstrip(", ") + ", -1"
    # The LNZ rows can end in an extra zero. PaintBallInfo::Parse stops at the twelfth
    # field, the projection flag (0x4c3624-0x4c3631), as do the rows in a saved appearance.
    paint = sections.get("paint ballz", [])
    for i, row in enumerate(paint):
        fields = numbers(row)
        if len(fields) == 13 and fields[-1] == 0:
            paint[i] = ", ".join(map(str, fields[:12]))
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
            rows, column = base, base_column
            if index >= len(base):
                index -= len(base)
                rows, column = added, added_column
            fields = numbers(rows[index])
            if len(fields) <= column or not all(v.is_integer() for v in fields):
                raise AssetError(f"Invalid Babyz [{name}] target")
            fields[column] = value
            rows[index] = ", ".join(str(int(field)) for field in fields)
    return sections
