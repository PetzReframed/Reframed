"""Restored Babyz toys and dolls that ship in BabyzRez.dll or Resource/Toyz without a closet entry.

BabyzRez.dll holds eleven unused 3D toy appearances (three dolls, two rattles, three sippy cups and three spoons),
and Resource/Toyz holds Surprise.toy (a gift box and separate lid with no closet category bit and a lid filmstrip
still indexed in the Petz palette). This module provides their catalogue definitions, LNZ normalizations, the
supplemental DOTS texture for RATTLE3, Petz-to-Babyz palette remapping for PRES_W2, and scaled shelf/chest frames.
"""

from functools import lru_cache
import json
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.petz.assets.pictures import unpack

TEXTURES_DIR = Path(__file__).resolve().parent / "textures"

# The 256-entry RGB palette of Petz (used by Surprise.toy's unconverted PRES_W2 and PRES_W2_AWAY lid filmstrips).
_PETZ_PALETTE_HEX = (
    "ffffff800000008000808000000080800080008080c0c0c0c0ccd8000000e7e2dde3ded8dfdad4dbd6d0d7d2ccd3cec7"
    "cfcac3cbc6bfc7c2bbc3beb67575756f6f6f6a6a6a6565656060605b5b5b5656565151514c4c4c4646464242423a3a3a"
    "3333332c2c2c2424241d1d1d1616160e0e0e070707000000dcc296d5bb90cfb58ac8af85c2a97fbba27ab59c74ae966f"
    "a89069a289638741227f3d2077391e70351c68311a612d185929165225144a2112421d10b47316af6d13aa6811a5630e"
    "a15e0c9c5809975307934e048e4902894400f09eb7e999b2e395addd91a8d68da3d0889eca8499c38094bd7c8fb7778b"
    "a82901a428019f27019b26019725019224018e23018a22018521018120016b4a0c65440b603e0b5b390b56330b512d0a"
    "4c270a47220a421c0a3c1609a68a38a285379e81379a7d379678369374368f70368b6b3587673584623562707d5d6976"
    "586370535d694e576349505d444a563f44503a3e4a3638439a8e73968a7093876d90846b8c8168897e66867b63827861"
    "7f755e7c715b55ab573ca147159917358336307b1c1079192762172f5e2b135c141041112b61c33846e3333bff3343ce"
    "161ad72e3cb6161ca92a4290192277111953d8f0fface0ff99d6ff82caff75b6e868c0ff5196dc189cce568bb91e89a9"
    "ebeda7eaeb90d1cc77f7f400ede832c3c40bc3c3349fa2179f9f436e7a2effffffc0e4e7acc6d5a7a7b1a0a0a874a0b6"
    "8399b18399b18098b08098b0e2beacd59390d7766eb873679f7773a26a5d89645898574d6a45425a3c31729e8c008080"
    "427a750080803978603d5a6326584721412b123930fffffffffffff4f6d8e9d8c22c5f59d3f4c5c4d39fffc71ab0b89b"
    "afb177a5948eaca98fd7a014c67f08ca6e46798e61997e4d808080659b2a00cb16a76c39ff420097644299652add346a"
    "2944755869b5426b8450648075594afe18146e5c2b9c4239b8324288444255447f7e8c86cf100c921914332f1211280e"
    "0d1029000000000000000000000000ffffff506480000000808080ff000000ff00ffff000000ffff00ff00ffff0e20ce"
)
_PETZ_RGB = tuple(
    (int(_PETZ_PALETTE_HEX[i:i + 2], 16), int(_PETZ_PALETTE_HEX[i + 2:i + 4], 16),
     int(_PETZ_PALETTE_HEX[i + 4:i + 6], 16))
    for i in range(0, len(_PETZ_PALETTE_HEX), 6)
)
TRANSPARENT = 253

# Restored 3D toys built from BabyzRez.dll appearances: (LNZ resource, element kind, resting roll).
RESTORED_DOLLS = {
    "Piggy": ("PIGGY", "piggy", 0),
    "Santa Doll": ("SANTA", "santa-doll", 0),
    "Witch Doll": ("WITCH", "witch-doll", 0),
}
RESTORED_RATTLES = {
    "Amoeba Rattle": ("RATTLE2", "amoeba-rattle", -64),
    "Polka Dot Rattle": ("RATTLE3", "polka-dot-rattle", -64),
}
RESTORED_SIPPY_CUPS = {
    "Blue Sippy Cup": ("SIPCUPBLUE", "blue-sippy-cup", 64),
    "Green Sippy Cup": ("SIPCUPGREEN", "green-sippy-cup", 64),
    "Purple Sippy Cup": ("SIPCUPPURP", "purple-sippy-cup", 64),
}
RESTORED_SPOONS = {
    "Green Spoon": ("SPOONGREEN", "green-spoon", 0),
    "White Spoon": ("SPOONWHITE", "white-spoon", 0),
    "Wooden Spoon": ("SPOONWOODEN", "wooden-spoon", 0),
}
RESTORED_3D_TOYS = {**RESTORED_DOLLS, **RESTORED_RATTLES, **RESTORED_SIPPY_CUPS, **RESTORED_SPOONS}


def restored_skeleton(toy: str) -> str | None:
    """The shared skeleton name for a restored 3D toy, or None for a stock toy whose model names its own skeleton."""
    if toy in RESTORED_DOLLS:
        return "DOLL"
    if toy in RESTORED_RATTLES:
        return "RATTLE"
    if toy in RESTORED_SIPPY_CUPS:
        return "MILK"
    if toy in RESTORED_SPOONS:
        return "SPOON"
    return None


def restored_source_module(toy: str) -> str | None:
    """The stock .toy module whose sounds/class/metadata a restored 3D toy shares, or None."""
    if toy in RESTORED_DOLLS:
        return "Teddy Bear"
    if toy in RESTORED_RATTLES:
        return "Rattle"
    if toy in RESTORED_SIPPY_CUPS:
        return "Milk Bottle"
    if toy in RESTORED_SPOONS:
        return "Spoon"
    if toy in SURPRISE_TOYS:
        return "Surprise"
    return None

# All restored items exposed in each closet, in shelf order after the stock catalogue.
PLAYROOM_RESTORED = (
    ("Piggy", "piggy"),
    ("Santa Doll", "santa-doll"),
    ("Witch Doll", "witch-doll"),
    ("Amoeba Rattle", "amoeba-rattle"),
    ("Polka Dot Rattle", "polka-dot-rattle"),
    ("Surprise", "surprise-box"),
    ("Empty Surprise Box", "surprise-box-open"),
    ("Surprise Lid", "surprise-lid"),
)
KITCHEN_RESTORED = (
    ("Blue Sippy Cup", "blue-sippy-cup"),
    ("Green Sippy Cup", "green-sippy-cup"),
    ("Purple Sippy Cup", "purple-sippy-cup"),
    ("Green Spoon", "green-spoon"),
    ("White Spoon", "white-spoon"),
    ("Wooden Spoon", "wooden-spoon"),
)
SURPRISE_TOYS = ("Surprise", "Empty Surprise Box", "Surprise Lid")
SURPRISE_KINDS = {"Surprise": "surprise-box", "Empty Surprise Box": "surprise-box-open", "Surprise Lid": "surprise-lid"}
SURPRISE_BOX_GROUPS = (
    "RestingA", "GrabbedA", "DroppedA", "TakeOutA", "UsedA",
    "RestingB", "GrabbedB", "DroppedB", "TakeOutB", "UsedB",
    "RestingC", "GrabbedC", "DroppedC", "UsedC",
)
SURPRISE_LID_GROUPS = ("RestingA", "GrabbedA", "DroppedA", "TakeOutA", "UsedA")
RESTORED_ADJECTIVES = {
    "Surprise": {2: 41, 6: 0, 7: 8},
    "Empty Surprise Box": {2: 41, 6: 0, 7: 8},
    "Surprise Lid": {2: 41, 6: 0, 7: 8},
}

# Shelf/chest target heights matching stock AwayA pictures (doll ~54px, rattle ~24px, bottle ~42px, spoon ~21px).
THUMBNAIL_BOUNDS = {
    **{name: (50, 56) for name in RESTORED_DOLLS},
    **{name: (48, 28) for name in RESTORED_RATTLES},
    **{name: (36, 42) for name in RESTORED_SIPPY_CUPS},
    **{name: (48, 22) for name in RESTORED_SPOONS},
}

# Sound lists of Surprise.toy (SOUNDS_PRES_W1 and SOUNDS_PLID_W1).
SURPRISE_BOX_SOUNDS = {
    "pickup": range(0, 3),
    "drop": range(3, 5),
    "lidOff": range(5, 7),
    "lidOn": range(7, 9),
    "insert": range(9, 10),
}
SURPRISE_LID_SOUNDS = {
    "pickup": range(0, 2),
    "drop": range(2, 4),
}

# Four group-1 food balls copied from BabyzRez.dll's SPOON.lnz for the three restored spoons, whose original LNZs
# omitted the food-blob add-balls.
_SPOON_FOOD_ADD_BALLS = (
    b"15, 0, -15, 2, 156, 244, 0, 0, 0, 1, 30, 0, 1, -1\r\n"
    b"15, 10, -15, -2, 203, 244, 0, 0, 0, 1, 30, 0, 1, -1\r\n"
    b"15, -15, -15, -5, 198, 244, 0, 0, 0, 1, 30, 0, 1, -1\r\n"
    b"15, -12, -15, 4, 151, 244, 0, 0, 0, 1, 30, 0, 1, -1\r\n"
)


@lru_cache(maxsize=4)
def supplemental_texture_bmp(name: str) -> bytes | None:
    """Unpack a port-supplied lossless JPEG XL ball texture (such as DOTS for RATTLE3) back to 8-bit BMP bytes."""
    stem = name.upper()
    jxl_path = TEXTURES_DIR / f"{stem}.jxl"
    recipe_path = TEXTURES_DIR / f"{stem}.json"
    if not (jxl_path.is_file() and recipe_path.is_file()):
        return None
    recipe = json.loads(recipe_path.read_text(encoding="utf-8"))
    return unpack([(jxl_path.read_bytes(), recipe)])[0]


def normalized_lnz(module: PeFile, model: str) -> bytes:
    """Read an LNZ resource from BabyzRez.dll, applying minimal parse fixups for unused models whose original text
    had authoring omissions:
    - SIPCUPBLUE omits the trailing -1 texture column on its second [Paint Ballz] row.
    - SPOONGREEN, SPOONWHITE and SPOONWOODEN omit the four group-1 food scoop balls (19-22) that SPOON declares.
    - PIGGY puts its hidden Babyz grip point (ball 18: parent 2, offset -20, 0, 0) in a duplicate [Add Ball] section
      at the end of the file after a zero-size utility ball at index 18.
    """
    data = module.get("LNZ", model)
    key = model.upper()
    if key == "SIPCUPBLUE":
        lines = data.splitlines(keepends=True)
        fixed = []
        for line in lines:
            stripped = line.rstrip(b"\r\n")
            if stripped.startswith(b"3,") and stripped.rstrip(b" \t").endswith(b"-1,\t-1,"):
                ending = line[len(stripped):] or b"\r\n"
                line = stripped + b"-1" + ending
            fixed.append(line)
        return b"".join(fixed)
    if key in ("SPOONGREEN", "SPOONWHITE", "SPOONWOODEN"):
        marker = b"[Add Ball]"
        pos = data.find(marker)
        if pos != -1:
            end_of_line = data.find(b"\n", pos)
            insert_at = len(data) if end_of_line == -1 else end_of_line + 1
            prefix = b"" if end_of_line != -1 else b"\r\n"
            return data[:insert_at] + prefix + _SPOON_FOOD_ADD_BALLS + data[insert_at:]
        return data + b"\r\n[Add Ball]\r\n" + _SPOON_FOOD_ADD_BALLS
    if key == "PIGGY":
        # Replace the zero-size placeholder at ball 18 with the intended omitted grip point from the bottom of PIGGY.lnz.
        old = b"0\t-5,\t-30,\t1,\t15\t-1\t-1\t1\t0\t-1\t0\t0\t0\t1"
        grip = b"2,\t-20,\t0,\t0,\t156,\t244,\t0,\t0,\t0,\t1,\t50,\t0,\t1,\t-1"
        if old in data:
            return data.replace(old, grip, 1)
    return data


@lru_cache(maxsize=8)
def _petz_to_babyz_table(babyz_palette: tuple[str, ...]) -> bytes:
    """Nearest-RGB translation table from the 256-color Petz palette to Babyz's game palette, keeping 253 transparent."""
    target = [
        (int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16))
        for color in babyz_palette
    ]
    # Avoid mapping opaque Petz pixels to Babyz's transparent index 253.
    candidates = [(idx, rgb) for idx, rgb in enumerate(target) if idx != TRANSPARENT]
    mapping = bytearray(256)
    for src, (sr, sg, sb) in enumerate(_PETZ_RGB):
        if src == TRANSPARENT:
            mapping[src] = TRANSPARENT
            continue
        best = min(
            candidates,
            key=lambda item: (item[1][0] - sr) ** 2 + (item[1][1] - sg) ** 2 + (item[1][2] - sb) ** 2,
        )[0]
        mapping[src] = best
    return bytes(mapping)


def remap_petz_frames(frames: list[dict], colors: list[str]) -> list[dict]:
    """Return copies of filmstrip frames with pixel indices remapped from the Petz palette to `colors`."""
    table = _petz_to_babyz_table(tuple(colors))
    return [{**frame, "pixels": frame["pixels"].translate(table)} for frame in frames]


def surprise_frames(module: PeFile, strip: str, colors: list[str]) -> list[dict]:
    """Decode one Surprise.toy filmstrip, remapping the unconverted PRES_W2 lid strips from Petz's palette."""
    frames = decode_legacy_filmstrip(module.get("FLH", strip), module.get("FLM", strip))["frames"]
    if strip.upper().startswith("PRES_W2"):
        return remap_petz_frames(frames, colors)
    return frames


def surprise_away_frames(game_dir: Path, colors: list[str], name: str) -> tuple[list[dict], int]:
    """Return `(frames, start_index)` for a Surprise.toy shelf/chest away strip."""
    from tools.babyz.nursery_preview import named_frame

    module = PeFile(game_dir / "Resource/Toyz/Surprise.toy")
    if name == "Surprise Lid":
        frames = surprise_frames(module, "PRES_W2_AWAY", colors)
        return frames, named_frame(frames, name, "AwayA")
    frames = surprise_frames(module, "PRES_W1_AWAY", colors)
    label = "AwayB" if name == "Empty Surprise Box" else "AwayA"
    return frames, named_frame(frames, name, label)


def available_restored(game_dir: Path, entries: tuple[tuple[str, str], ...]) -> list[tuple[str, str]]:
    """Return restored `(name, kind)` items whose underlying BabyzRez.dll LNZ or Surprise.toy module is present."""
    rez_path = game_dir / "Resource/BabyzRez.dll"
    lnz_names: set[str] = set()
    has_doll = has_rattle = has_milk = has_spoon = False
    if rez_path.is_file():
        try:
            rez = PeFile(rez_path)
            lnz_names = {r.name.upper() for r in rez.resources if r.kind == "LNZ"}
            bhd_names = {r.name.upper() for r in rez.resources if r.kind == "BHD"}
            scp_names = {r.name.upper() for r in rez.resources if r.kind == "SCP"}
            has_doll = "DOLL" in bhd_names and "DOLL" in scp_names
            has_rattle = "RATTLE" in bhd_names
            has_milk = "MILK" in bhd_names
            has_spoon = "SPOON" in bhd_names
        except AssetError:
            pass
    has_surprise = (game_dir / "Resource/Toyz/Surprise.toy").is_file()
    out = []
    for name, kind in entries:
        if name in RESTORED_DOLLS:
            if has_doll and RESTORED_DOLLS[name][0] in lnz_names and (game_dir / "Resource/Toyz/Teddy Bear.toy").is_file():
                out.append((name, kind))
        elif name in RESTORED_RATTLES:
            if has_rattle and RESTORED_RATTLES[name][0] in lnz_names and (game_dir / "Resource/Toyz/Rattle.toy").is_file():
                out.append((name, kind))
        elif name in RESTORED_SIPPY_CUPS:
            if has_milk and RESTORED_SIPPY_CUPS[name][0] in lnz_names and (game_dir / "Resource/Toyz/Milk Bottle.toy").is_file():
                out.append((name, kind))
        elif name in RESTORED_SPOONS:
            if has_spoon and RESTORED_SPOONS[name][0] in lnz_names and (game_dir / "Resource/Toyz/Spoon.toy").is_file():
                out.append((name, kind))
        elif name in SURPRISE_TOYS:
            if has_surprise:
                out.append((name, kind))
    return out


@lru_cache(maxsize=32)
def _cached_thumbnail(game_dir_str: str, colors: tuple[str, ...], name: str,
                      max_size: tuple[int, int] | None) -> dict:
    from tools.babyz.nursery_preview import draw_shapes, posed_3d_toys

    palette = list(colors)
    _, _, roll = RESTORED_3D_TOYS[name]
    [pose] = posed_3d_toys(Path(game_dir_str), palette, name, (roll,))
    left, top, right, bottom = pose["bounds"]
    w, h = right - left, bottom - top
    indices = [None] * (w * h)
    draw_shapes(indices, w, h, pose["shapes"], palette, (-left, -top))

    # Crop tightly to drawn pixels.
    xs = [x for y in range(h) for x in range(w) if indices[y * w + x] is not None]
    ys = [y for y in range(h) for x in range(w) if indices[y * w + x] is not None]
    if not xs:
        raise AssetError(f"Restored toy {name} rendered no visible pixels")
    x0, x1, y0, y1 = min(xs), max(xs) + 1, min(ys), max(ys) + 1
    cw, ch = x1 - x0, y1 - y0
    max_w, max_h = max_size or THUMBNAIL_BOUNDS[name]
    scale = min(1.0, max_w / cw, max_h / ch)
    tw, th = max(1, round(cw * scale)), max(1, round(ch * scale))

    # Nearest-neighbor sample onto bottom-up padded 8-bit FLM rows (index 253 transparent).
    stride = (tw + 3) & ~3
    rows = bytearray([TRANSPARENT] * (stride * th))
    for ty in range(th):
        sy = y0 + min(ch - 1, int(ty * ch / th))
        dst_row = (th - 1 - ty) * stride
        for tx in range(tw):
            sx = x0 + min(cw - 1, int(tx * cw / tw))
            val = indices[sy * w + sx]
            if val is not None:
                rows[dst_row + tx] = val
    return {
        "name": "AwayA",
        "left": 0,
        "top": 0,
        "right": tw,
        "bottom": th,
        "width": tw,
        "height": th,
        "stride": stride,
        "pixels": bytes(rows),
    }


def thumbnail_frame(game_dir: Path, colors: list[str], name: str, *,
                    max_size: tuple[int, int] | None = None) -> dict:
    """Build a compact AwayA-style filmstrip frame dict for a restored 3D toy by rendering and scaling its resting pose."""
    return dict(_cached_thumbnail(str(game_dir.resolve()), tuple(colors), name, max_size))
