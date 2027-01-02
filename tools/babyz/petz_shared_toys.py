"""Shared Petz 5 sprite and sound upgrades for Babyz toys (babyz/toys.md).

Babyz converted many shared 2D toys from Petz 3 into its room palettes and kept older
filmstrip scripts. Where the repository's tracked Petz 5 toy assets provide higher-color
unquantized sprites, 24-bit anti-aliased sprites, or fuller animations (such as eight-way
Beach Ball rolling, six-stage regrowing Flowers that call outdoor butterflies, Watering Can
plant growth rush, and the aerobatic Propeller Plane), these helpers decode them lazily at
page-preparation time while leaving synthetic single-section unit-test fixtures untouched.
"""

from __future__ import annotations

from base64 import b64encode
from functools import lru_cache
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.nursery_picture import frame_photo
from tools.babyz.restored_toys import _PETZ_RGB
from tools.petz.assets.kinds._graphics import png
from tools.petz.assets.kinds.sprites import frame_rgba, sequences

PETZ_TOYS_DIR = Path(__file__).resolve().parents[2] / "resources/petz/toys"

_PETZ_BGRA_PALETTE = bytes(channel for r, g, b in _PETZ_RGB for channel in (b, g, r, 0))

# Map Babyz filmstrip resource names to tracked Petz 5 .spr files and any coordinate/group adjustments:
# (relative_spr_path, offset_xy, rename_map, max_size, pick_last_only, right_spr_path).
_SHARED_SPRITES: dict[str, tuple[str, tuple[int, int], dict[str, str] | None, tuple[int, int] | None, bool, str | None]] = {
    "BALL_B2": ("Beach Ball/sprites/BALL_B2.spr", (0, 0), None, None, False, None),
    "BALL_B2_AWAY": ("Beach Ball/sprites/BALL_B2_AWAY.spr", (0, 0), {"Awaya": "AwayA"}, None, False, None),
    "BALL_S1": ("Rubber Star Ball/sprites/BALL_S1.spr", (0, 0), None, None, False, None),
    "BALL_S1_AWAY": ("Rubber Star Ball/sprites/BALL_S1_AWAY.spr", (0, 0), None, None, False, None),
    "PICT_R1": ("Red Picture Frame/sprites/PICT_R1.spr", (0, 0), None, None, False, None),
    "PICT_R1_AWAY": ("Red Picture Frame/sprites/PICT_R1_AWAY.spr", (0, 0), None, None, False, None),
    "PICT_Y1": ("Yellow Picture Frame/sprites/PICT_Y1.spr", (0, 0), None, None, False, None),
    "PICT_Y1_AWAY": ("Yellow Picture Frame/sprites/PICT_Y1_AWAY.spr", (0, 0), None, None, False, None),
    "PILL_B1": ("Blue Pillow/sprites/PILL_B1.spr", (0, 0), None, None, False, None),
    "PILL_B1_AWAY": ("Blue Pillow/sprites/PILL_B1_AWAY.spr", (0, 0), None, None, False, None),
    "PILL_W1": ("White Pillow/sprites/PILL_W1.spr", (0, 0), None, None, False, None),
    "PILL_W1_AWAY": ("White Pillow/sprites/PILL_W1_AWAY.spr", (0, 0), None, None, False, None),
    "CHEW_C1": ("Catz Plush/sprites/CHEW_C1.spr", (0, 0), None, None, False, None),
    "CHEW_C1_AWAY": ("Catz Plush/sprites/CHEW_C1_AWAY.spr", (0, 0), None, None, False, None),
    "CHEW_D1": ("Dogz Plush/sprites/CHEW_D1.spr", (0, 0), None, None, False, None),
    "CHEW_D1_AWAY": ("Dogz Plush/sprites/CHEW_D1_AWAY.spr", (0, 0), None, None, False, None),
    "CHEW_W1": ("Wool Chew Doll/sprites/CHEW_W1.spr", (0, 0), None, None, False, None),
    "CHEW_W1_AWAY": ("Wool Chew Doll/sprites/CHEW_W1_AWAY.spr", (0, 0), None, None, False, None),
    "CLOC_C1": ("Cuckoo Clock/sprites/CLOC_C1.spr", (0, 0), None, None, False, None),
    "CLOC_C1_AWAY": ("Cuckoo Clock/sprites/CLOC_C1_AWAY.spr", (0, 0), None, None, False, None),
    "SBOX_D1": ("Daisy Seeds/sprites/SBOX_D1.spr", (0, 0), None, None, False, None),
    "SBOX_D1_AWAY": ("Daisy Seeds/sprites/SBOX_D1_AWAY.spr", (0, 0), None, None, False, None),
    "SEED_D1": ("Daisy Seeds/sprites/SEED_D1.spr", (0, 0), None, None, False, None),
    "SEED_D1_AWAY": ("Daisy Seeds/sprites/SEED_D1_AWAY.spr", (0, 0), None, None, False, None),
    "SBOX_R1": ("Rose Seeds/sprites/SBOX_R1.spr", (0, 0), None, None, False, None),
    "SBOX_R1_AWAY": ("Rose Seeds/sprites/SBOX_R1_AWAY.spr", (0, 0), None, None, False, None),
    "SEED_R1": ("Rose Seeds/sprites/SEED_R1.spr", (0, 0), None, None, False, None),
    "SEED_R1_AWAY": ("Rose Seeds/sprites/SEED_R1_AWAY.spr", (0, 0), None, None, False, None),
    "SBOX_T1": ("Tulip Seeds/sprites/SBOX_T1.spr", (0, 0), None, None, False, None),
    "SBOX_T1_AWAY": ("Tulip Seeds/sprites/SBOX_T1_AWAY.spr", (0, 0), None, None, False, None),
    "SEED_T1": ("Tulip Seeds/sprites/SEED_T1.spr", (0, 0), None, None, False, None),
    "SEED_T1_AWAY": ("Tulip Seeds/sprites/SEED_T1_AWAY.spr", (0, 0), None, None, False, None),
    "BOWL_F1": ("Flowers/sprites/BOWL_F1.spr", (0, 0), None, None, False, None),
    "BOWL_F1_AWAY": ("Flowers/sprites/BOWL_F1_AWAY.spr", (0, 0), None, None, False, None),
    "BFLY_O1": ("Flowers/sprites/BFLY_O1.spr", (0, 0), None, None, False, None),
    "BFLY_Y1": ("Flowers/sprites/BFLY_Y1.spr", (0, 0), None, None, False, None),
    "WCAN_X1": ("Watering Can/sprites/WCAN_X1.spr", (0, 0), None, None, False, None),
    "WCAN_X1_AWAY": ("Watering Can/sprites/WCAN_X1_AWAY.spr", (0, 0), None, None, False, None),
    "AUTO_R1": ("Red Toy Car/sprites/AUTO_R1.spr", (0, 0), None, None, False, None),
    "AUTO_R1_AWAY": ("Red Toy Car/sprites/AUTO_R1_AWAY.spr", (0, 0), None, None, False, None),
    "PRES_W1": ("Surprise/sprites/PRES_W1.spr", (0, 0), None, None, False, None),
    "PRES_W1_AWAY": ("Surprise/sprites/PRES_W1_AWAY.spr", (0, 0), None, None, False, None),
    "PRES_W2": ("Surprise/sprites/PRES_W2.spr", (0, 0), None, None, False, None),
    "PRES_W2_AWAY": ("Surprise/sprites/PRES_W2_AWAY.spr", (0, 0), None, None, False, None),
    "MILK_X1_AWAY": ("Milk Bottle/sprites/MILK_X1_AWAY.spr", (0, 0), None, None, False, None),
    "SPONGE_X1": ("Sponge/sprites/SPON_S1.spr", (223, 243), {"UsedA": "Scrubbing"}, None, False, None),
    "SPONGE_X1_AWAY": ("Sponge/sprites/SPON_S1_AWAY.spr", (0, 0), None, (44, 32), False, None),
    "TOWEL_X1": ("Towel/sprites/TOWL_T1.spr", (215, 310), {"UsedA": "Scrubbing"}, None, False, None),
    "TOWEL_X1_AWAY": ("Towel/sprites/TOWL_T1_AWAY.spr", (0, 0), None, None, True, None),
    "PLANE_X1": ("Propeller Plane/sprites/PLAN_B1.spr", (172, 210), None, None, False,
                 "Propeller Plane/sprites/PLAN_B1B.spr"),
    "PLANE_X1_AWAY": ("Propeller Plane/sprites/PLAN_B1_AWAY.spr", (0, 0), None, None, False, None),
}

_PROPELLER_PLANE_CLIPS = (
    "PLANE-FLY01.flac",
    "PLANE-FLY02.flac",
    "PLANE-FLY03.flac",
    "PLANE-BANK01.flac",
    "PLANE-BANK02.flac",
    "PLANE-STOP01.flac",
    "PLANE-STOP02.flac",
)

_FLOWERS_GROUPS = (
    "RestingC",
    *(f"Grabbed{stage}" for stage in "ABCDEF"),
    *(f"Dropped{stage}" for stage in "ABCDEF"),
    *(f"Resting{stage}" for stage in "ABDEF"),
    *(f"Used{stage}" for stage in "ABCDEF"),
    "GrowB",
    "GrowA",
)

_PLANE_GROUPS = (
    "RestingA", "GrabbedA", "DroppedA",
    "FlyA", "BankUpA", "BankDownA", "UTurnA", "BarrelRollA", "LoopA", "LandA",
    "RestingR", "GrabbedR", "DroppedR",
    "FlyR", "BankUpR", "BankDownR", "UTurnR", "BarrelRollR", "LoopR", "LandR",
    "UsedA",
)


def is_stock_babyz_toy_pe(module: PeFile) -> bool:
    """Distinguish real multi-section .toy DLLs from compact 1-section synthetic test fixtures."""
    return len(getattr(module, "sections", ())) >= 3 and len(getattr(module, "data", b"")) >= 32768


def _downscale_rgba(width: int, height: int, rgba: bytes, max_size: tuple[int, int]) -> tuple[int, int, bytes]:
    max_w, max_h = max_size
    if width <= max_w and height <= max_h:
        return width, height, rgba
    scale = min(max_w / width, max_h / height)
    tw, th = max(1, round(width * scale)), max(1, round(height * scale))
    out = bytearray(tw * th * 4)
    for ty in range(th):
        y0 = ty * height / th
        y1 = (ty + 1) * height / th
        iy0, iy1 = int(y0), min(height, int(y1) + (1 if y1 % 1 else 0))
        for tx in range(tw):
            x0 = tx * width / tw
            x1 = (tx + 1) * width / tw
            ix0, ix1 = int(x0), min(width, int(x1) + (1 if x1 % 1 else 0))
            pr = pg = pb = pa = weight_sum = 0.0
            for sy in range(iy0, max(iy0 + 1, iy1)):
                wy = min(sy + 1.0, y1) - max(float(sy), y0)
                if wy <= 0:
                    continue
                for sx in range(ix0, max(ix0 + 1, ix1)):
                    wx = min(sx + 1.0, x1) - max(float(sx), x0)
                    if wx <= 0:
                        continue
                    w = wx * wy
                    at = (sy * width + sx) * 4
                    a = rgba[at + 3]
                    pr += rgba[at] * a * w
                    pg += rgba[at + 1] * a * w
                    pb += rgba[at + 2] * a * w
                    pa += a * w
                    weight_sum += w
            dst = (ty * tw + tx) * 4
            if weight_sum > 0 and pa > 0:
                alpha = min(255, round(pa / weight_sum))
                if alpha > 0:
                    out[dst] = min(255, round(pr / pa))
                    out[dst + 1] = min(255, round(pg / pa))
                    out[dst + 2] = min(255, round(pb / pa))
                    out[dst + 3] = alpha
    return tw, th, bytes(out)


def decode_petz_spr_bytes(
    data: bytes,
    *,
    offset: tuple[int, int] = (0, 0),
    rename: dict[str, str] | None = None,
    right_variant: bool = False,
    max_size: tuple[int, int] | None = None,
    pick_last_only: bool = False,
) -> list[dict]:
    """Decode a Petz .spr resource into Babyz-compatible frame dicts carrying lossless RGBA PNGs."""
    dx, dy = offset
    frames: list[dict] = []
    for seq in sequences(data):
        raw_name = seq["name"].decode("ascii")
        if raw_name == "Awaya":
            raw_name = "AwayA"
        if rename and raw_name in rename:
            raw_name = rename[raw_name]
        if right_variant and raw_name.endswith("A"):
            raw_name = raw_name[:-1] + "R"
        records = seq["frames"]
        if not records:
            continue
        if pick_last_only:
            records = [records[-1]]
        payload = seq["payload"]
        last_idx = len(records) - 1
        for idx, record in enumerate(records):
            left = record[0] + dx
            top = record[1] + dy
            height, width = record[4], record[5]
            decoded = frame_rgba(record, payload, _PETZ_BGRA_PALETTE)
            if decoded is None:
                w, h, rgba_bytes = max(1, width), max(1, height), bytes(max(1, width) * max(1, height) * 4)
            else:
                w, h, rgba = decoded
                rgba_bytes = bytes(rgba)
            if max_size is not None:
                nw, nh, rgba_bytes = _downscale_rgba(w, h, rgba_bytes, max_size)
                cx = (2 * left + w) // 2
                bottom = top + h
                left = cx - nw // 2
                top = bottom - nh
                w, h = nw, nh
            frames.append({
                "left": left,
                "top": top,
                "right": left + w,
                "bottom": top + h,
                "width": w,
                "height": h,
                "name": raw_name if idx == 0 else "",
                "flags": 4 if idx == last_idx else 0,
                "rgba": rgba_bytes,
                "png": png(w, h, rgba_bytes),
            })
    return frames


# Preserve exact resting bounds where Babyz .lkv room saves center restored copies on the stock resting box.
_PAD_GROUP_RECTS: dict[tuple[str, str], tuple[int, int, int, int]] = {
    ("PILL_W1", "RestingA"): (65, 167, 184, 205),
}


def _pad_frame_to_rect(frame: dict, rect: tuple[int, int, int, int]) -> dict:
    left, top, right, bottom = rect
    if (frame["left"], frame["top"], frame["right"], frame["bottom"]) == rect:
        return frame
    nw, nh = right - left, bottom - top
    out = bytearray(nw * nh * 4)
    fw, fh, rgba = frame["width"], frame["height"], frame["rgba"]
    dx, dy = frame["left"] - left, frame["top"] - top
    for row in range(fh):
        ty = dy + row
        if 0 <= ty < nh:
            sx = max(0, -dx)
            ex = min(fw, nw - dx)
            if sx < ex:
                src = (row * fw + sx) * 4
                dst = (ty * nw + dx + sx) * 4
                span = (ex - sx) * 4
                out[dst:dst + span] = rgba[src:src + span]
    rgba_bytes = bytes(out)
    return {
        **frame,
        "left": left,
        "top": top,
        "right": right,
        "bottom": bottom,
        "width": nw,
        "height": nh,
        "rgba": rgba_bytes,
        "png": png(nw, nh, rgba_bytes),
    }


@lru_cache(maxsize=64)
def _cached_petz_frames(strip_key: str) -> tuple[dict, ...] | None:
    spec = _SHARED_SPRITES.get(strip_key)
    if spec is None:
        return None
    rel_path, offset, rename, max_size, pick_last, right_rel = spec
    spr_path = PETZ_TOYS_DIR / rel_path
    if not spr_path.is_file():
        return None
    frames = decode_petz_spr_bytes(
        spr_path.read_bytes(),
        offset=offset,
        rename=rename,
        max_size=max_size,
        pick_last_only=pick_last,
    )
    current_group = ""
    for idx, frame in enumerate(frames):
        if frame["name"]:
            current_group = frame["name"]
        pad_rect = _PAD_GROUP_RECTS.get((strip_key, current_group))
        if pad_rect is not None:
            frames[idx] = _pad_frame_to_rect(frame, pad_rect)
    if right_rel is not None:
        right_path = PETZ_TOYS_DIR / right_rel
        if right_path.is_file():
            frames.extend(decode_petz_spr_bytes(right_path.read_bytes(), offset=offset, right_variant=True))
        # Alias FlyA as UsedA so babies holding and using the plane animate its propeller.
        fly_start = next((i for i, f in enumerate(frames) if f["name"] == "FlyA"), None)
        if fly_start is not None:
            for idx in range(fly_start, len(frames)):
                copy_frame = dict(frames[idx])
                if idx == fly_start:
                    copy_frame["name"] = "UsedA"
                frames.append(copy_frame)
                if copy_frame["flags"] & 4:
                    break
    return tuple(frames)


def petz_frames_of(module: PeFile, strip_name: str) -> list[dict] | None:
    """Return upgraded Petz 5 frames for a stock Babyz .toy strip, or None if unmapped or synthetic."""
    if not is_stock_babyz_toy_pe(module):
        return None
    cached = _cached_petz_frames(strip_name.upper())
    return [dict(frame) for frame in cached] if cached is not None else None


def petz_toy_groups_and_attrs(module: PeFile, toy_name: str, groups: tuple[str, ...]) -> tuple[tuple[str, ...], str]:
    """Return `(upgraded_groups, extra_html_attrs)` when a stock Babyz toy upgrades its runtime logic to Petz 5."""
    if not is_stock_babyz_toy_pe(module):
        return groups, ""
    if toy_name == "Beach Ball" and (PETZ_TOYS_DIR / "Beach Ball/sprites/BALL_B2.spr").is_file():
        all_rolls = tuple(f"Used{letter}" for letter in "ABCDEFGH")
        merged = tuple(dict.fromkeys((*groups, *all_rolls)))
        return merged, ' data-petz-beach="true"'
    if toy_name in ("Tulip", "Daisy", "Rose") and (PETZ_TOYS_DIR / f"{toy_name} Seeds/sprites/SEED_{toy_name[0]}1.spr").is_file():
        merged = tuple(dict.fromkeys((*groups, "PlantedAE", "PlantedAF")))
        return merged, ' data-petz-seed="true"'
    if toy_name == "Flowers" and (PETZ_TOYS_DIR / "Flowers/sprites/BOWL_F1.spr").is_file():
        return _FLOWERS_GROUPS, ' data-petz-flowers="true"'
    if toy_name == "Plane" and (PETZ_TOYS_DIR / "Propeller Plane/sprites/PLAN_B1.spr").is_file():
        return _PLANE_GROUPS, ' data-petz-plane="true"'
    return groups, ""


@lru_cache(maxsize=2)
def _cached_propeller_plane_sounds() -> dict | None:
    sounds_dir = PETZ_TOYS_DIR / "Propeller Plane/sounds"
    clips: list[str] = []
    for filename in _PROPELLER_PLANE_CLIPS:
        path = sounds_dir / filename
        if not path.is_file():
            return None
        clips.append("data:audio/flac;base64," + b64encode(path.read_bytes()).decode("ascii"))
    return {
        "clips": clips,
        "fly": [0, 1, 2],
        "fly5": [0, 1, 2, 3, 4],
        "bank": [3, 4],
        "uturn": [0, 1],
        "stop": [5, 6],
    }


def petz_propeller_plane_sounds(module: PeFile) -> dict | None:
    """Return the Petz 5 Propeller Plane sound bank for a stock Plane.toy module, or None."""
    if not is_stock_babyz_toy_pe(module):
        return None
    bank = _cached_propeller_plane_sounds()
    return dict(bank) if bank is not None else None


def composite_rgba_framed_picture(frame: dict, inset: dict, picture: bytes, palette: list[str]) -> bytes:
    """Composite a Babyz framed photo into an unquantized RGBA Petz picture-frame sprite."""
    w, h = inset["width"], inset["height"]
    photo = frame_photo(picture, w, h, palette)
    rgb_table = [(int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16)) for color in palette]
    fw, fh = frame["width"], frame["height"]
    rgba = bytearray(frame["rgba"])
    left, top = inset["left"] - frame["left"], inset["top"] - frame["top"]
    for row in range(max(0, -top), min(h, fh - top)):
        for col in range(max(0, -left), min(w, fw - left)):
            r, g, b = rgb_table[photo[row * w + col]]
            dst = ((top + row) * fw + left + col) * 4
            rgba[dst] = r
            rgba[dst + 1] = g
            rgba[dst + 2] = b
            rgba[dst + 3] = 255
    return png(fw, fh, bytes(rgba))
