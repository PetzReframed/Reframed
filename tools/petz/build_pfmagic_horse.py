"""Generate the base Horsez (.horse) Mustang LNZ files in classic PF.Magic Petz 5 style.

Uses the stock Petz 256-color palette (no custom [Palette] block), classic single-color
Petz fur textures (hair6.bmp and hair4.bmp with mode 1), crisp outer silhouette outlines
without noisy interior joint seams, soft fur fuzz, animated pointed ears (8..11), warm
expressive eyes with movable irises, smooth barrel/croup geometry without humps in any
animation (including grazing), solid flared hooves, and cohesive overlapping Verlet hair
chains ([Horse Tail], [Horse Mane], [Horse Forelock]).

Run from repository root:
    python -m tools.petz.build_pfmagic_horse
"""

from __future__ import annotations

import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPECIES_DIR = ROOT / "resources" / "petz" / "species" / "horsez"
OUT_DIR = ROOT / "resources" / "petz" / "breeds" / "horsez" / "Mustang"
BASE_BALL_COUNT = 67

# Classic PF.Magic stock Petz 256-color palette indices.
COL_WHITE = 10        # bright cream-white (star, blaze, socks)
COL_EYE_WHITE = 245   # crisp sclera white
COL_HOOF = 30         # warm dark slate hoof
COL_HOOF_DARK = 32    # deeper hoof edge
COL_MUZZLE = 34       # soft velvet dark muzzle
COL_MUZZLE_DARK = 35  # dark bay leg points
COL_BLACK = 36        # rich dark charcoal-black mane, tail, forelock
COL_NOSTRIL = 38      # near-black nostril
COL_BAY = 53          # rich warm PF.Magic classic bay coat
COL_BAY_SHADE = 54    # subtle deeper bay shade
COL_BAY_LIGHT = 52    # warm highlight bay
COL_EAR_INNER = 75    # gentle warm pink inner ear
COL_TONGUE = 74       # warm pink tongue
COL_IRIS = 94         # warm soulful chestnut-amber iris ring
COL_OUTLINE = 244     # classic crisp dark Petz outline

# Coat textures from common/bitmaps (single-color mode 1 tints cleanly across all coat presets).
TEX_COAT = 0  # hair6.bmp 1
TEX_HAIR = 1  # hair4.bmp 1
TEX_NONE = -1

# Omitted base cat balls: cheeks (4, 5), front fingers (16..21), nose tip (37),
# trailing unused tail dock balls (47, 48 — replaced by Verlet tail chains),
# hind toes (49..54), whiskers (57..62), orientation utilities (65, 66),
# and Petz utility add balls (67..76).
# Base ears (8, 9, 10, 11), jaw (29), snout (40), jowls (30, 31), chin (7),
# and tail dock base (43..46) remain active for native animations.
OMISSIONS = [
    4, 5,
    16, 17, 18, 19, 20, 21,
    37,
    47, 48,
    49, 50, 51, 52, 53, 54,
    57, 58, 59, 60, 61, 62,
    65, 66,
    67, 68, 69, 70, 71, 72, 73, 74, 75, 76,
]


def _read_horse_frame0() -> tuple[list[tuple[int, int, int]], list[int]]:
    bhd = (SPECIES_DIR / "animations" / "HORSE.bhd").read_bytes()
    bdt0 = (SPECIES_DIR / "animations" / "HORSE0.bdt").read_bytes()
    hdr_off = struct.unpack_from("<H", bhd, 0)[0]
    f0_off = struct.unpack_from("<I", bhd, hdr_off)[0]
    sizes = list(struct.unpack_from(f"<{BASE_BALL_COUNT}i", bhd, 4))
    pts = [tuple(struct.unpack_from("<3h", bdt0, f0_off + 14 + i * 10)) for i in range(BASE_BALL_COUNT)]
    return pts, sizes


def _ball_row(
    col: int,
    out_col: int = COL_OUTLINE,
    spkl: int = -1,
    fuzz: int = 1,
    otlnt: int = -1,
    size_dif: int = 0,
    group: int = 0,
    tex: int = TEX_COAT,
) -> str:
    return f"{col} {out_col} {spkl} {fuzz} {otlnt} {size_dif} {group} {tex}"


def _build_ballz_info() -> list[str]:
    rows = [_ball_row(COL_BAY) for _ in range(BASE_BALL_COUNT)]

    # Rear hocks (0, 1) — clean dark bay points without noisy interior arc seams
    for b in (0, 1):
        rows[b] = _ball_row(COL_MUZZLE_DARK, COL_OUTLINE, -1, 1, -1, -3, 3, TEX_COAT)

    # Core torso: smooth classic PF.Magic barrel (zero double-hump)
    rows[2] = _ball_row(COL_BAY, COL_OUTLINE, -1, 2, -1, -6, 1, TEX_COAT)      # belly (base 91 -> 85)
    rows[3] = _ball_row(COL_BAY, COL_OUTLINE, -1, 2, -1, -13, 3, TEX_COAT)     # butt/croup (base 102 -> 89)
    rows[6] = _ball_row(COL_BAY, COL_OUTLINE, -1, 2, -1, 5, 1, TEX_COAT)       # chest (base 77 -> 82)

    # Cheek (4, 5 omitted)
    for b in (4, 5):
        rows[b] = _ball_row(COL_BAY, COL_OUTLINE, -1, 0, -1, -40, 0, TEX_COAT)

    # Chin / soft rounded lower velvet lip (7)
    rows[7] = _ball_row(COL_MUZZLE, COL_OUTLINE, -1, 0, -1, -4, 0, TEX_NONE)

    # Animated pointed horse ears (8, 10 base; 9, 11 sleek tapered bay/dark-edged tips)
    rows[8] = _ball_row(COL_BAY, COL_OUTLINE, -1, 1, -1, -40, 0, TEX_COAT)     # earL1 (base 65 -> 25)
    rows[9] = _ball_row(COL_BAY_SHADE, COL_OUTLINE, -1, 0, -1, 8, 0, TEX_COAT) # earL2 (base 1 -> 9)
    rows[10] = _ball_row(COL_BAY, COL_OUTLINE, -1, 1, -1, -41, 0, TEX_COAT)    # earR1 (base 66 -> 25)
    rows[11] = _ball_row(COL_BAY_SHADE, COL_OUTLINE, -1, 0, -1, 8, 0, TEX_COAT)# earR2 (base 1 -> 9)

    # Front elbows (12, 13)
    for b in (12, 13):
        rows[b] = _ball_row(COL_BAY_SHADE, COL_OUTLINE, -1, 1, -1, -4, 1, TEX_COAT)

    # Eyes (14, 15 sclera) — warm, bright, slightly smaller than owl-like pass 1
    for b in (14, 15):
        rows[b] = _ball_row(COL_EYE_WHITE, COL_OUTLINE, -1, 0, 2, -11, -1, TEX_NONE)  # base 38 -> 27

    # Fingers (16..21 omitted)
    for b in range(16, 22):
        rows[b] = _ball_row(COL_HOOF, COL_OUTLINE, -1, 0, -1, 0, -1, TEX_NONE)

    # Front hooves (22, 23) — smooth dark slate, no internal X outline seam
    for b in (22, 23):
        rows[b] = _ball_row(COL_HOOF, COL_OUTLINE, -1, 0, -1, -3, 2, TEX_NONE)  # base 31 -> 28

    # Head (24)
    rows[24] = _ball_row(COL_BAY, COL_OUTLINE, -1, 1, -1, -32, 0, TEX_COAT)     # base 105 -> 73

    # Hind hips (25, 26)
    for b in (25, 26):
        rows[b] = _ball_row(COL_BAY_SHADE, COL_OUTLINE, -1, 2, -1, -24, 3, TEX_COAT)  # base 81 -> 57

    # Irises (27, 28) — warm chestnut-amber iris, larger for soulful friendly expression
    for b in (27, 28):
        rows[b] = _ball_row(COL_OUTLINE, COL_IRIS, COL_EYE_WHITE, 0, 4, 4, -1, TEX_NONE)  # base 16 -> 20

    # Jaw / rounded equine cheek (29)
    rows[29] = _ball_row(COL_BAY_SHADE, COL_OUTLINE, -1, 1, -1, 20, 0, TEX_COAT)  # base 21 -> 41

    # Jowls / plush dark velvet muzzle sides (30, 31)
    for b in (30, 31):
        rows[b] = _ball_row(COL_MUZZLE, COL_OUTLINE, -1, 0, -1, -6, 0, TEX_NONE)  # base 35 -> 29

    # Rear stifles / knees (32, 33)
    for b in (32, 33):
        rows[b] = _ball_row(COL_BAY_SHADE, COL_OUTLINE, -1, 1, -1, -11, 3, TEX_COAT)  # base 53 -> 42

    # Rear fetlocks / knuckles (34, 35) — dark bay points
    for b in (34, 35):
        rows[b] = _ball_row(COL_MUZZLE_DARK, COL_OUTLINE, -1, 1, -1, -8, 3, TEX_COAT)  # base 31 -> 23

    # Neck (36)
    rows[36] = _ball_row(COL_BAY, COL_OUTLINE, -1, 1, -1, 15, 1, TEX_COAT)      # base 45 -> 60

    # Nose (37 omitted)
    rows[37] = _ball_row(COL_NOSTRIL, COL_OUTLINE, -1, 0, -1, -10, -1, TEX_NONE)

    # Front shoulders (38, 39)
    for b in (38, 39):
        rows[b] = _ball_row(COL_BAY, COL_OUTLINE, -1, 2, -1, -2, 1, TEX_COAT)   # base 51 -> 49

    # Snout / smooth tapered nasal bridge (40)
    rows[40] = _ball_row(COL_BAY, COL_OUTLINE, -1, 1, -1, 0, 0, TEX_COAT)       # base 42 -> 42

    # Rear hooves (41, 42)
    for b in (41, 42):
        rows[b] = _ball_row(COL_HOOF, COL_OUTLINE, -1, 0, -1, -6, 2, TEX_NONE)  # base 34 -> 28

    # Tail dock base (43..46 active; 47, 48 omitted to eliminate floating tail dots)
    tail_difs = [-2, -3, -5, -7]
    for idx, b in enumerate(range(43, 47)):
        rows[b] = _ball_row(COL_BLACK, COL_OUTLINE, -1, 2, -1, tail_difs[idx], 4, TEX_HAIR)
    for b in (47, 48):
        rows[b] = _ball_row(COL_BLACK, COL_OUTLINE, -1, 0, -1, -12, 4, TEX_NONE)

    # Toes (49..54 omitted)
    for b in range(49, 55):
        rows[b] = _ball_row(COL_HOOF, COL_OUTLINE, -1, 0, -1, 0, -1, TEX_NONE)

    # Tongue (55, 56)
    for b in (55, 56):
        rows[b] = _ball_row(COL_TONGUE, COL_OUTLINE, -1, 0, -1, 0, -1, TEX_NONE)

    # Whiskers (57..62 omitted)
    for b in range(57, 63):
        rows[b] = _ball_row(COL_BLACK, COL_OUTLINE, -1, 0, -1, 0, -1, TEX_NONE)

    # Front knees / wrists (63, 64) — raised to true equine carpal knee height
    for b in (63, 64):
        rows[b] = _ball_row(COL_MUZZLE_DARK, COL_OUTLINE, -1, 1, -1, -8, 2, TEX_COAT)  # base 34 -> 26

    rows[65] = _ball_row(COL_BAY, COL_OUTLINE, -1, 0, -1, 0, -1, TEX_NONE)
    rows[66] = _ball_row(COL_BAY, COL_OUTLINE, -1, 0, -1, 0, -1, TEX_NONE)
    return rows


def _build_moves() -> list[str]:
    return [
        # Neck arched comfortably forward/down
        "36 0 18 14",
        # Sleek upright pointed horse ears sitting naturally on the poll
        "8 -4 -26 -24",
        "10 4 -26 -24",
        "9 -42 -12 -40",
        "11 42 -12 -40",
        # Eyes spaced warmly and unobstructed
        "14 2 0 -13",
        "15 -2 0 -13",
        "27 2 0 -13",
        "28 -2 0 -13",
        # Smooth friendly horse muzzle & cheek line
        "29 0 -32 6",
        "40 0 -15 -3",
        "30 -4 -13 -5",
        "31 5 -13 -5",
        "7 0 -17 -9",
        # Raise front wrists (63/64) to carpal knee height
        "63 0 -28 -2",
        "64 0 -28 -2",
        # Slightly tuck hooves directly beneath cannons
        "22 0 0 -2",
        "23 0 0 -2",
        "41 0 0 2",
        "42 0 0 2",
    ]


def _add_ball(
    parent: int,
    dx: int,
    dy: int,
    dz: int,
    col: int,
    size: int,
    *,
    out_col: int = COL_OUTLINE,
    fuzz: int = 1,
    group: int = 0,
    otlnt: int = -1,
    body_area: int = 0,
    add_group: int = 0,
    tex: int = TEX_COAT,
) -> str:
    return f"{parent} {dx} {dy} {dz} {col} {out_col} 0 {fuzz} {group} {otlnt} {size} {body_area} {add_group} {tex}"


def _line(start: int, end: int, fuzz: int = 1, col: int = -1, s_thk: int = 100, e_thk: int = 100, otlnt: int = 0) -> str:
    return f"{start} {end} {fuzz} {col} {COL_OUTLINE} {COL_OUTLINE} {s_thk} {e_thk} -1 {otlnt}"


def _build_geometry() -> tuple[list[str], list[str], list[str], list[str], list[str], list[str]]:
    """Return (add_balls, project_balls, lines, horse_tail, horse_mane, horse_forelock)."""
    add_balls: list[str] = [
        # Petz utility add balls 67..76 (kept omitted)
        "2 3 -12 -258 55 244 0 0 -1 -1 50 0 1 -1 -1",
        "19 20 -20 -125 65 244 0 0 -1 -1 50 0 1 -1 -1",
        "2 0 0 -230 75 244 0 0 -1 -1 50 0 1 -1 -1",
        "19 50 40 -60 85 244 0 0 -1 -1 50 0 1 -1 -1",
        "42 50 40 250 95 244 0 0 -1 -1 50 0 1 -1 -1",
        "2 0 80 0 105 244 0 0 -1 -1 50 0 1 -1 -1",
        "19 50 150 -80 115 244 0 0 -1 -1 50 0 1 -1 -1",
        "2 0 0 0 15 244 0 0 -1 -1 50 0 1 -1 -1",
        "2 0 0 0 15 244 0 0 -1 -1 50 0 1 -1 -1",
        "2 0 0 0 15 244 0 0 -1 -1 50 0 1 -1 -1",
    ]
    next_id = 77
    proj_balls: list[str] = []
    lines: list[str] = []

    def push_add(*args, **kwargs) -> int:
        nonlocal next_id
        add_balls.append(_add_ball(*args, **kwargs))
        bid = next_id
        next_id += 1
        return bid

    # --- Sleek Pointed Ear Cups (inner ear tucked cleanly inside the ear triangle!) ---
    ear_mid_l = push_add(8, -1, -13, -1, COL_BAY, 18, fuzz=0, group=0, otlnt=-1, body_area=8, tex=TEX_COAT)
    ear_mid_r = push_add(10, 1, -13, -1, COL_BAY, 18, fuzz=0, group=0, otlnt=-1, body_area=8, tex=TEX_COAT)
    ear_in_l = push_add(8, 0, -16, -3, COL_EAR_INNER, 9, fuzz=0, group=0, otlnt=-1, body_area=8, tex=TEX_NONE)
    ear_in_r = push_add(10, 0, -16, -3, COL_EAR_INNER, 9, fuzz=0, group=0, otlnt=-1, body_area=8, tex=TEX_NONE)

    # --- Clean Soft Muzzle Nostrils ---
    push_add(30, 2, -2, -13, COL_NOSTRIL, 7, fuzz=0, group=-1, otlnt=-1, body_area=8, tex=TEX_NONE)
    push_add(31, -2, -2, -13, COL_NOSTRIL, 7, fuzz=0, group=-1, otlnt=-1, body_area=8, tex=TEX_NONE)

    # --- Nasal Bridge & Smooth Neck Collar (parented to neck 36 so grazing NEVER creates a withers hump!) ---
    bridge = push_add(40, 0, -13, 12, COL_BAY, 40, fuzz=1, group=0, otlnt=-1, body_area=8, tex=TEX_COAT)
    neck_base = push_add(36, 0, 20, 14, COL_BAY, 64, fuzz=2, group=1, otlnt=-1, body_area=1, tex=TEX_COAT)
    chest_front = push_add(6, 0, 4, -17, COL_BAY_LIGHT, 62, fuzz=2, group=1, otlnt=-1, body_area=1, tex=TEX_COAT)

    # --- Front Fetlocks (dark bay points below raised knees 63/64) ---
    fet_l = push_add(63, 0, 26, 2, COL_MUZZLE_DARK, 22, fuzz=1, group=2, otlnt=-1, body_area=2, tex=TEX_COAT)
    fet_r = push_add(64, 0, 26, 2, COL_MUZZLE_DARK, 22, fuzz=1, group=2, otlnt=-1, body_area=2, tex=TEX_COAT)

    # --- Solid Flared Flat-Bottomed PF.Magic Hooves (otlnt=-1 eliminates internal circle seams!) ---
    hooves: list[tuple[int, int, int]] = []
    for foot_ball in (22, 23, 41, 42):
        toe = push_add(foot_ball, 0, 4, -8, COL_HOOF_DARK, 18, fuzz=0, group=2, otlnt=-1, body_area=4, tex=TEX_NONE)
        heel = push_add(foot_ball, 0, 4, 6, COL_HOOF, 16, fuzz=0, group=2, otlnt=-1, body_area=4, tex=TEX_NONE)
        hooves.append((foot_ball, toe, heel))

    # --- Structural Lines (with crisp outer contour outlines matching Great Dane) ---
    lines.extend([
        # Smooth barrel
        _line(6, 2, 2, -1, 100, 100),
        _line(2, 3, 2, -1, 100, 100),
        _line(6, chest_front, 2, -1, 100, 96),
        # Smooth arched neck (no hump when grazing!)
        _line(6, neck_base, 2, -1, 100, 98),
        _line(neck_base, 36, 2, -1, 98, 96),
        _line(36, 24, 1, -1, 96, 100),
        # Equine head & gentle muzzle
        _line(24, bridge, 1, -1, 100, 96),
        _line(bridge, 40, 1, -1, 96, 94),
        _line(24, 29, 1, -1, 95, 95),
        _line(29, 40, 1, -1, 95, 90),
        _line(29, 7, 1, -1, 90, 90),
        _line(40, 30, 1, -1, 95, 95),
        _line(40, 31, 1, -1, 95, 95),
        _line(30, 31, 1, -1, 95, 95),
        _line(30, 7, 1, -1, 90, 90),
        _line(31, 7, 1, -1, 90, 90),
        # Sleek pointed upright horse ears
        _line(8, ear_mid_l, 0, COL_BAY, 100, 92),
        _line(ear_mid_l, 9, 0, COL_BAY_SHADE, 92, 68),
        _line(8, 9, 0, COL_BAY, 96, 62),
        _line(ear_in_l, ear_mid_l, 0, COL_EAR_INNER, 85, 70),
        _line(10, ear_mid_r, 0, COL_BAY, 100, 92),
        _line(ear_mid_r, 11, 0, COL_BAY_SHADE, 92, 68),
        _line(10, 11, 0, COL_BAY, 96, 62),
        _line(ear_in_r, ear_mid_r, 0, COL_EAR_INNER, 85, 70),
        # Front legs
        _line(6, 38, 2, -1, 100, 100),
        _line(6, 39, 2, -1, 100, 100),
        _line(38, 12, 1, -1, 100, 96),
        _line(39, 13, 1, -1, 100, 96),
        _line(12, 63, 1, -1, 95, 88),
        _line(13, 64, 1, -1, 95, 88),
        _line(63, fet_l, 1, -1, 94, 92),
        _line(64, fet_r, 1, -1, 94, 92),
        _line(fet_l, 22, 1, -1, 92, 100),
        _line(fet_r, 23, 1, -1, 92, 100),
        # Hind legs
        _line(3, 25, 2, -1, 100, 100),
        _line(3, 26, 2, -1, 100, 100),
        _line(25, 32, 2, -1, 100, 96),
        _line(26, 33, 2, -1, 100, 96),
        _line(32, 0, 1, -1, 94, 88),
        _line(33, 1, 1, -1, 94, 88),
        _line(0, 34, 1, -1, 92, 90),
        _line(1, 35, 1, -1, 92, 90),
        _line(34, 41, 1, -1, 92, 100),
        _line(35, 42, 1, -1, 92, 100),
        # Tail dock (smoothly bridged)
        _line(3, 43, 2, COL_BLACK, 92, 100),
        _line(43, 44, 2, COL_BLACK, 100, 100),
        _line(44, 45, 2, COL_BLACK, 100, 100),
        _line(45, 46, 2, COL_BLACK, 100, 92),
        # Tongue
        _line(55, 56, 0, COL_TONGUE, 100, 100),
    ])
    for foot_ball, toe, heel in hooves:
        lines.append(_line(foot_ball, toe, 0, COL_HOOF, 100, 96))
        lines.append(_line(foot_ball, heel, 0, COL_HOOF, 100, 96))
        lines.append(_line(toe, heel, 0, COL_HOOF_DARK, 100, 100))

    # --- Chunky, Bouncy PF.Magic Verlet Hair Chains ---
    # 1. Forelock: cute V-tapered wispy tuft between the ears (keeps star & eyes 100% clear!)
    horse_forelock: list[str] = []
    forelock_specs = [
        # (dx, dy0, dz0, dy1, dz1, dy2, dz2, s0, s1, s2)
        (-11, -28, -16, -21, -25, -16, -28, 12, 9, 5),
        (-6,  -30, -17, -21, -27, -14, -30, 14, 11, 6),
        (1,   -31, -18, -20, -29, -12, -32, 15, 11, 7),
        (7,   -30, -17, -22, -27, -15, -30, 13, 10, 6),
        (12,  -28, -16, -22, -25, -17, -28, 11, 8, 5),
    ]
    for dx, dy0, dz0, dy1, dz1, dy2, dz2, s0, s1, s2 in forelock_specs:
        b0 = push_add(24, dx, dy0, dz0, COL_BLACK, s0, fuzz=2, group=0, otlnt=-1, body_area=8, tex=TEX_HAIR)
        b1 = push_add(24, dx, dy1, dz1, COL_BLACK, s1, fuzz=2, group=0, otlnt=-1, body_area=8, tex=TEX_HAIR)
        b2 = push_add(24, dx, dy2, dz2, COL_BLACK, s2, fuzz=2, group=0, otlnt=-1, body_area=8, tex=TEX_HAIR)
        lines.append(_line(b0, b1, 2, COL_BLACK, 100, 92))
        lines.append(_line(b1, b2, 2, COL_BLACK, 92, 65))
        horse_forelock.append(f"24 10 42 {b0} {b1} {b2}")

    # 2. Mane: 10 overlapping crest locks draping cleanly down the right side of the neck
    horse_mane: list[str] = []
    mane_roots: list[int] = []
    mane_specs = [
        (8,  0,   0, -32, -7,  22, 18, 12),
        (16, 1,   9, -28,  2,  22, 18, 13),
        (25, 1,  12, -24, 10,  23, 19, 13),
        (34, 1,  14, -20, 18,  23, 19, 13),
        (43, 1,  15, -16, 26,  23, 19, 14),
        (52, 1,  16, -11, 35,  22, 18, 13),
        (61, 1,  16,  -6, 43,  22, 18, 13),
        (70, 1,  15,   0, 51,  21, 17, 12),
        (79, 1,  14,   6, 58,  20, 16, 11),
        (88, 1,  11,  12, 65,  18, 14, 10),
    ]
    for crest_t, side, dx, dy, dz, s0, s1, s2 in mane_specs:
        b0 = push_add(36, dx, dy, dz, COL_BLACK, s0, fuzz=2, group=0, otlnt=-1, body_area=1, tex=TEX_HAIR)
        b1 = push_add(36, dx + side * 6, dy + 22, dz + 6, COL_BLACK, s1, fuzz=2, group=0, otlnt=-1, body_area=1, tex=TEX_HAIR)
        b2 = push_add(36, dx + side * 9, dy + 40, dz + 10, COL_BLACK, s2, fuzz=3, group=0, otlnt=-1, body_area=1, tex=TEX_HAIR)
        lines.append(_line(b0, b1, 2, COL_BLACK, 100, 96))
        lines.append(_line(b1, b2, 2, COL_BLACK, 96, 72))
        mane_roots.append(b0)
        horse_mane.append(f"{crest_t} {side} 14 36 {b0} {b1} {b2}")

    for a, b in zip(mane_roots, mane_roots[1:]):
        lines.append(_line(a, b, 2, COL_BLACK, 100, 100))

    # 3. Tail: 5 lush, cohesive overlapping Verlet locks (thick tapered lines, zero gaps or dots!)
    horse_tail: list[str] = []
    tail_offsets = [
        (0,  15, 16),
        (-8, 16, 18),
        (8,  16, 18),
        (-4, 18, 22),
        (4,  18, 22),
    ]
    for idx, (ox, dy_step, dz_base) in enumerate(tail_offsets):
        sizes = [27, 25, 22, 19, 14] if idx < 3 else [25, 23, 20, 16, 12]
        chain: list[int] = []
        for seg, sz in enumerate(sizes):
            bx = ox + (0 if seg == 0 else (-1 if ox < 0 else (1 if ox > 0 else 0)))
            by = 4 + seg * dy_step
            bz = dz_base + seg * 5
            chain.append(push_add(43, bx, by, bz, COL_BLACK, sz, fuzz=3, group=4, otlnt=-1, body_area=13, tex=TEX_HAIR))
        for a, b in zip(chain, chain[1:]):
            lines.append(_line(a, b, 3, COL_BLACK, 100, 96))
        lines.append(_line(43, chain[0], 3, COL_BLACK, 100, 100))
        horse_tail.append(f"43 16 32 6 {' '.join(str(b) for b in chain)}")

    return add_balls, proj_balls, lines, horse_tail, horse_mane, horse_forelock


def _build_paint_balls() -> list[str]:
    # Visible cream-white forehead star (on head 24) & crisp nasal blaze (on snout 40)
    # base diameter(%) dirX dirY dirZ color outCol fuzz otlnt group tex
    return [
        f"24 44 0 -0.22 -0.97 {COL_WHITE} -1 1 -1 -1 -1",
        f"40 42 0 -0.20 -0.98 {COL_WHITE} -1 1 -1 -1 -1",
    ]


def _build_thin_fat() -> list[str]:
    return [
        "2 -12 22",
        "6 -10 18",
        "3 -10 18",
        "36 -6 10",
        "25 -6 12",
        "26 -6 12",
        "38 -6 10",
        "39 -6 10",
    ]


def _render_lnz(is_juvenile: bool) -> str:
    ballz = _build_ballz_info()
    moves = _build_moves()
    add_balls, proj_balls, lines, tail, mane, forelock = _build_geometry()
    paints = _build_paint_balls()
    thin_fat = _build_thin_fat()

    # Adult ~218px tall (vs Great Dane 166px). Foal ~145px tall with leggy cute proportions.
    scales = ["132", "138"] if is_juvenile else ["212", "204"]
    head_enl = ["118", "5"] if is_juvenile else ["106", "0"]
    leg_ext = ["14", "14"] if is_juvenile else ["0", "0"]
    feet_enl = ["108", "0"] if is_juvenile else ["104", "0"]
    ear_ext = ["112"] if is_juvenile else ["104"]

    sections: list[tuple[str, list[str]]] = [
        ("Default Linez File", ["\\ptzfiles\\cat\\horsemaster.lnz"]),
    ]
    if not is_juvenile:
        sections.append(("Little one", ["\\ptzfiles\\cat\\tb\\tbbaby.lnz"]))

    sections.extend([
        ("Species", ["3"]),
        ("Num Ballz", [str(BASE_BALL_COUNT)]),
        ("LNZ Version", ["2"]),
        ("Sounds", ["\\ptzfiles\\cat\\horsesnd.txt"]),
        ("Breed Name", ["Mustang"]),
        ("Texture List", [
            "\\art\\textures\\hair6.bmp 1",
            "\\art\\textures\\hair4.bmp 1",
        ]),
        ("Default Scales", scales),
        ("Draw Linez Before Ballz", ["1"]),
        ("Circle Render Mode", ["0"]),
        ("Line Render Mode", ["0"]),
        ("Default Glue Ball", ["6"]),
        ("Z Shade Slope", ["0"]),
        ("Draw Small Balls", ["1"]),
        ("Body Extension", ["0"]),
        ("Face Extension", ["0"]),
        ("Ear Extension", ear_ext),
        ("Leg Extension", leg_ext),
        ("Head Enlargement", head_enl),
        ("Feet Enlargement", feet_enl),
        ("Head Rotation Limits", ["-40 40"]),
        ("Head Tilt Limits", ["-30 30"]),
        ("Head Shot", [
            "0",
            "44",
            "0",
            "0",
            "-18",
            "2",
            "0",
            "18 18",
            "10 10",
            "0 0",
        ]),
        ("256 Eyelid Color", [f"{COL_BAY} -1"]),
        ("Eyes", ["15 14", "28 27"]),
        ("Key Balls", ["24", "6", "36", "-1", "55", "56", "-1", "37", "3", "2"]),
        ("Omissions", [str(b) for b in OMISSIONS]),
        ("Ballz Info", ballz),
        ("Add Ball", add_balls),
        ("Move", moves),
        ("Project Ball", proj_balls),
        ("Default Linez Thickness", ["90"]),
        ("Linez", lines),
        ("Paint Ballz", paints),
        ("Thin/Fat", thin_fat),
        ("Horse Tail", tail),
        ("Horse Mane", mane),
        ("Horse Forelock", forelock),
    ])

    chunks = [f"[{name}]\n" + "\n".join(rows) for name, rows in sections]
    return "\n\n".join(chunks) + "\n"


def main() -> int:
    _read_horse_frame0()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    adult = _render_lnz(is_juvenile=False)
    juvenile = _render_lnz(is_juvenile=True)
    (OUT_DIR / "adult.lnz").write_text(adult, encoding="latin1", newline="\n")
    (OUT_DIR / "juvenile.lnz").write_text(juvenile, encoding="latin1", newline="\n")
    print(f"wrote adult.lnz ({adult.count(chr(10))} lines) and juvenile.lnz ({juvenile.count(chr(10))} lines)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
