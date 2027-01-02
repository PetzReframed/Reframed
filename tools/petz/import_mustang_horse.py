"""Import and upgrade the Mustang export into a native Horsez (.horse) breed package.

Reads Mustang-Sun.zip, Mustang-Oak.zip, and Mustang-Classic.zip from --input-dir
(or the PETZ_MUSTANG_EXPORT_DIR environment variable). Never embeds machine paths.

Outputs:
- web/petz/horsez/Mustang.horse.zip (reframed-breed-v1, ID 1033, parent Tabby.cat)
- web/petz/horsez/MBaySun.bmp and web/petz/horsez/MBayOak.bmp (optional palettes)
- resources/petz/breeds/horsez/Mustang/*.jxl + pictures.json (when PETZ_JXL_TOOLS is set)

Run from repository root:
    python -m tools.petz.import_mustang_horse --input-dir <export-folder>
"""

from __future__ import annotations

import argparse
import io
import json
import os
import re
import struct
import zipfile
from pathlib import Path

from server.petz.assets import lnz_sections

ROOT = Path(__file__).resolve().parents[2]
SPECIES_DIR = ROOT / "resources" / "petz" / "species" / "horsez"
SOUNDS_DIR = ROOT / "resources" / "petz" / "sounds" / "horsez"
OUT_WEB_DIR = ROOT / "web" / "petz" / "horsez"
OUT_RES_DIR = ROOT / "resources" / "petz" / "breeds" / "horsez" / "Mustang"

MUSTANG_BREED_ID = 1033
BASE_BALL_COUNT = 67
TAIL_DOCK_BALLS = set(range(43, 49))

# Declarative Verlet hair chains derived from Mustang's 118 hair balls (228..343).
# Model-space axes: +Y down, -Z forward, X lateral.
HORSE_TAIL_ROWS = [
    # dockBall restLen stiffness swayGain ball0 [ball1 ...]
    "43 18 35 5 228 229 230 231",
    "43 18 30 6 232 233 234 235 236",
    "43 18 30 6 237 238 239 240 241",
    "43 18 30 6 242 243 244 245 246",
    "43 18 30 6 247 248 249 250 251",
    "43 18 30 6 252 253 254 255 256",
    "43 18 30 6 257 258 259 260 261",
]

HORSE_MANE_ROWS = [
    # crestT side restLen stiffness ball0 [ball1 ...]
    "15 0 14 45 262 263 264 265 266",
    "35 0 14 45 267 268",
    "25 -1 14 40 269 270 271",
    "25 1 14 40 272 273 274",
    "10 1 14 38 275 276 277",
    "20 1 14 38 278 279 280 281",
    "32 1 14 36 282 283 284",
    "44 1 14 36 285 286 287 288",
    "56 1 14 34 289 290 291",
    "68 1 14 34 292 293 294 295",
    "80 1 14 32 296 297 298",
    "10 -1 14 38 299 300 301",
    "20 -1 14 38 302 303 304 305",
    "32 -1 14 36 306 307 308",
    "44 -1 14 36 309 310 311 312",
    "56 -1 14 34 313 314 315",
    "68 -1 14 34 316 317 318 319",
    "80 -1 14 32 320 321 322",
]

HORSE_FORELOCK_ROWS = [
    # anchorBall restLen stiffness ball0 [ball1 ...]
    "24 12 42 323 324 325",
    "24 12 42 326 327 328",
    "24 12 42 329 330 331",
    "24 12 42 332 333 334",
    "24 12 42 335 336 337",
    "24 12 42 338 339 340",
    "24 12 42 341 342 343",
]


def _read_first_frame_points(bhd_bytes: bytes, bdt0_bytes: bytes) -> list[list[int]]:
    hdr_off = struct.unpack_from("<H", bhd_bytes, 0)[0]
    f0_off = struct.unpack_from("<I", bhd_bytes, hdr_off)[0]
    return [list(struct.unpack_from("<3h", bdt0_bytes, f0_off + 14 + i * 10)) for i in range(BASE_BALL_COUNT)]


def _extract_lnz_blocks(pet_bytes: bytes) -> tuple[bytes, bytes]:
    blocks = [m.group(0) for m in re.finditer(rb"\[[^\]]+\][\x09\x0a\x0d\x20-\x7e]{200,}", pet_bytes)]
    if len(blocks) < 2:
        raise ValueError(f"Expected adult and juvenile LNZ blocks in Mustang.pet, found {len(blocks)}")
    return blocks[0], blocks[1]


def _compute_orig_positions(
    sections: dict[str, list[str]],
    base_pts: list[list[int]],
) -> list[list[int]]:
    """Compute exact native frame-0 3D positions (0..66+added) including Move, Add Ball, and Project Ball."""
    pts = [list(p) for p in base_pts]
    for row in sections.get("move", []):
        toks = [int(x) for x in re.findall(r"-?\d+", row)]
        if len(toks) < 4:
            continue
        ball, dx, dy, dz = toks[:4]
        if 0 <= ball < BASE_BALL_COUNT:
            pts[ball][0] += dx
            pts[ball][1] += dy
            pts[ball][2] += dz

    base_rules: list[tuple[int, int, int]] = []
    added_rules: list[tuple[int, int, int]] = []
    for row in sections.get("project ball", []):
        toks = [int(x) for x in re.findall(r"-?\d+", row)]
        if len(toks) < 3:
            continue
        anchor, target, pct = toks[:3]
        if anchor < BASE_BALL_COUNT and target < BASE_BALL_COUNT:
            base_rules.append((anchor, target, pct))
        else:
            added_rules.append((anchor, target, pct))

    def apply_proj(rules: list[tuple[int, int, int]]) -> None:
        for anchor, target, pct in rules:
            if 0 <= anchor < len(pts) and 0 <= target < len(pts):
                ox, oy, oz = pts[anchor]
                for a, origin in enumerate((ox, oy, oz)):
                    pts[target][a] = origin + int((pts[target][a] - origin) * pct / 100)

    apply_proj(base_rules)
    for row in sections.get("add ball", []):
        toks = [int(x) for x in re.findall(r"-?\d+", row)]
        if len(toks) < 4:
            pts.append([0, 0, 0])
            continue
        parent, dx, dy, dz = toks[:4]
        px, py, pz = pts[parent] if 0 <= parent < len(pts) else (0, 0, 0)
        pts.append([px + dx, py + dy, pz + dz])
    apply_proj(added_rules)
    return pts


def _convert_lnz(
    raw_lnz: bytes,
    *,
    is_juvenile: bool,
    cat0_pts: list[list[int]],
    horse0_pts: list[list[int]],
    palette_name: str | None = None,
) -> str:
    sections = lnz_sections(raw_lnz)

    # Exact sculpted frame-0 positions on CAT0.bdt (before dropping Move 37..41 and Project Ball 15..103).
    orig_pos = _compute_orig_positions(sections, cat0_pts)

    # Accumulate original Move[0..36] deltas per base ball (skipping tail-hack moves on ball 43).
    orig_delta = [[0, 0, 0] for _ in range(BASE_BALL_COUNT)]
    for row in sections.get("move", []):
        toks = [int(x) for x in re.findall(r"-?\d+", row)]
        if len(toks) < 4:
            continue
        ball, dx, dy, dz = toks[:4]
        if ball == 43:
            continue
        if 0 <= ball < BASE_BALL_COUNT:
            orig_delta[ball][0] += dx
            orig_delta[ball][1] += dy
            orig_delta[ball][2] += dz

    # Recompute [Move] relative to HORSE0.bdt so every non-hair ball lands at its exact sculpted CAT0+Move position.
    new_moves: list[str] = []
    horse_base_pos = [list(p) for p in horse0_pts]
    for ball in range(BASE_BALL_COUNT):
        if ball in TAIL_DOCK_BALLS:
            continue
        target = [cat0_pts[ball][a] + orig_delta[ball][a] for a in range(3)]
        delta = [target[a] - horse0_pts[ball][a] for a in range(3)]
        if any(delta):
            new_moves.append(f"{ball} {delta[0]} {delta[1]} {delta[2]}")
            horse_base_pos[ball] = target

    # Bake sculpted rest coordinates into [Add Ball] for hair balls 228..343 (re-parent tail 228..261 to dock root 43).
    new_add_balls: list[str] = []
    for idx, row in enumerate(sections.get("add ball", [])):
        abs_ball = BASE_BALL_COUNT + idx
        if abs_ball >= 228 and abs_ball <= 343:
            toks = re.findall(r"-?\d+", row)
            if len(toks) >= 4:
                new_parent = 43 if 228 <= abs_ball <= 261 else int(toks[0])
                px, py, pz = horse_base_pos[new_parent]
                ox, oy, oz = orig_pos[abs_ball]
                toks[0] = str(new_parent)
                toks[1] = str(ox - px)
                toks[2] = str(oy - py)
                toks[3] = str(oz - pz)
                new_add_balls.append(" ".join(toks))
                continue
        new_add_balls.append(row)

    # Un-omit tail dock 43..48; keep all other omissions intact.
    new_omissions = [
        row for row in sections.get("omissions", [])
        if int(re.findall(r"-?\d+", row)[0]) not in TAIL_DOCK_BALLS
    ]

    # Keep anatomy [Project Ball] rows (0..14); drop static hair hack rows (15..103 on ball 43 or 228..343).
    new_proj: list[str] = []
    for row in sections.get("project ball", []):
        toks = [int(x) for x in re.findall(r"-?\d+", row)]
        if len(toks) < 3:
            continue
        anchor, ball, _pct = toks[:3]
        if anchor == 43 or ball >= 228:
            continue
        new_proj.append(row)

    # Color tail dock 43..48 with dark mane hair index (36) and mane texture (1) so dock blends invisibly into tail plume.
    new_ballz = list(sections.get("ballz info", []))
    for b in TAIL_DOCK_BALLS:
        if b < len(new_ballz):
            toks = re.findall(r"-?\d+", new_ballz[b])
            if len(toks) >= 8:
                toks[0] = "36"
                toks[1] = "244"
                toks[7] = "1"
                new_ballz[b] = " ".join(toks[:8])

    # Keep texture paths referencing embedded BMP resource stems (lowercase).
    new_tex = list(sections.get("texture list", []))

    ordered: list[tuple[str, list[str]]] = [
        ("Default Linez File", ["\\ptzfiles\\cat\\horsemaster.lnz"]),
        ("Little one", ["\\ptzfiles\\cat\\tb\\tbbaby.lnz"]) if not is_juvenile else None,
        ("Species", ["3"]),
        ("Num Ballz", ["67"]),
        ("LNZ Version", sections.get("lnz version", ["3"])),
        ("Sounds", ["\\ptzfiles\\cat\\horsesnd.txt"]),
        ("Breed Name", ["Mustang"]),
        ("Palette", [palette_name]) if palette_name else None,
        ("Texture List", new_tex),
        ("Default Scales", ["251", "251"] if is_juvenile else ["365", "365"]),
        ("Draw Linez Before Ballz", sections.get("draw linez before ballz", ["1"])),
        ("Circle Render Mode", sections.get("circle render mode", ["0"])),
        ("Line Render Mode", sections.get("line render mode", ["0"])),
        ("Default Glue Ball", sections.get("default glue ball", ["-1"])),
        ("Z Shade Slope", sections.get("z shade slope", ["0"])),
        ("Draw Small Balls", sections.get("draw small balls", ["1"])),
        ("Body Extension", sections.get("body extension", ["0"])),
        ("Face Extension", sections.get("face extension", ["0"])),
        ("Ear Extension", sections.get("ear extension", ["100"])),
        ("Leg Extension", sections.get("leg extension", ["0", "0"])),
        ("Head Enlargement", sections.get("head enlargement", ["100", "0"])),
        ("Feet Enlargement", sections.get("feet enlargement", ["100", "0"])),
        ("Head Rotation Limits", sections.get("head rotation limits", ["-180", "180"])),
        ("Head Tilt Limits", sections.get("head tilt limits", ["-45", "45"])),
        ("Head Shot", sections.get("head shot", ["0", "0"])),
        ("256 Eyelid Color", sections.get("256 eyelid color", ["53 -1"])),
        ("Eyes", sections.get("eyes", ["15 14", "28 27"])),
        ("Key Balls", sections.get("key balls", [])),
        ("Omissions", new_omissions),
        ("Ball Size Override", ["-12" if False else f"{b} -18" for b in sorted(TAIL_DOCK_BALLS)]),
        ("Ballz Info", new_ballz),
        ("Add Ball", new_add_balls),
        ("Move", new_moves),
        ("Project Ball", new_proj),
        ("Linez", sections.get("linez", [])),
        ("Whiskers", sections.get("whiskers", [])),
        ("Paint Ballz", sections.get("paint ballz", [])),
        ("Horse Tail", HORSE_TAIL_ROWS),
        ("Horse Mane", HORSE_MANE_ROWS),
        ("Horse Forelock", HORSE_FORELOCK_ROWS),
    ]

    lines: list[str] = []
    for item in ordered:
        if item is None:
            continue
        header, rows = item
        if header in ("Key Balls", "Whiskers", "Paint Ballz") and not rows:
            continue
        lines.append(f"[{header}]")
        lines.extend(rows)
        lines.append("")
    return "\n".join(lines)


def _pack_jxl_assets(bitmaps: dict[str, bytes]) -> None:
    """Pack BMP textures/palettes into lossless .jxl + pictures.json when PETZ_JXL_TOOLS is set."""
    from tools.petz.assets import pictures

    if pictures.encoder() is None:
        print("note: PETZ_JXL_TOOLS not set; skipping .jxl packing in resources/petz/breeds/horsez/Mustang/")
        return

    OUT_RES_DIR.mkdir(parents=True, exist_ok=True)
    names = sorted(bitmaps)
    packed = pictures.pack([bitmaps[n] for n in names])
    records: dict[str, dict] = {}
    for name, (recipe, jxl_bytes) in zip(names, packed):
        stem = Path(name).stem
        out_jxl = OUT_RES_DIR / f"{stem}.jxl"
        out_jxl.write_bytes(jxl_bytes)
        records[name] = {
            "file": out_jxl.name,
            "format": pictures.FORMAT,
            "recipe": recipe,
        }
    (OUT_RES_DIR / "pictures.json").write_text(
        json.dumps({"format": pictures.FORMAT, "pictures": records}, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"Packed {len(records)} JXL pictures into {OUT_RES_DIR}")


def build_mustang_package(input_dir: Path) -> Path:
    sun_zip = input_dir / "Mustang-Sun.zip"
    oak_zip = input_dir / "Mustang-Oak.zip"
    for p in (sun_zip, oak_zip):
        if not p.is_file():
            raise FileNotFoundError(f"Missing required Mustang export archive: {p.name}")

    with zipfile.ZipFile(sun_zip) as zf:
        pet_bytes = zf.read("Adopted Petz/Mustang.pet")
        sleek_bmp = zf.read("Art/Textures/MBaySleek.bmp")
        mane_bmp = zf.read("Art/Textures/MBayMane.bmp")
        sun_pal = zf.read("Resource/Palettes/MBaySun.bmp")
    with zipfile.ZipFile(oak_zip) as zf:
        oak_pal = zf.read("Resource/Palettes/MBayOak.bmp")

    cat_bhd = next((ROOT / "resources" / "petz").rglob("CAT.bhd")).read_bytes()
    cat_bdt0 = next((ROOT / "resources" / "petz").rglob("CAT0.bdt")).read_bytes()
    horse_bhd = (SPECIES_DIR / "animations" / "HORSE.bhd").read_bytes()
    horse_bdt0 = (SPECIES_DIR / "animations" / "HORSE0.bdt").read_bytes()
    horse_master = (SPECIES_DIR / "lnz" / "HORSEMASTER.lnz").read_bytes()
    horse_scp = (SPECIES_DIR / "scripts" / "HORSE.scp").read_bytes()
    horse_snd_txt = (SOUNDS_DIR / "HORSESND.txt").read_bytes()

    cat0_pts = _read_first_frame_points(cat_bhd, cat_bdt0)
    horse0_pts = _read_first_frame_points(horse_bhd, horse_bdt0)
    raw_adult, raw_juv = _extract_lnz_blocks(pet_bytes)

    adult_lnz = _convert_lnz(raw_adult, is_juvenile=False, cat0_pts=cat0_pts, horse0_pts=horse0_pts, palette_name="MBaySun")
    juv_lnz = _convert_lnz(raw_juv, is_juvenile=True, cat0_pts=cat0_pts, horse0_pts=horse0_pts, palette_name="MBaySun")

    OUT_WEB_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_WEB_DIR / "MBaySun.bmp").write_bytes(sun_pal)
    (OUT_WEB_DIR / "MBayOak.bmp").write_bytes(oak_pal)

    manifest = {
        "format": "reframed-breed-v1",
        "species": "cat",
        "animal": "horse",
        "parent": "Tabby.cat",
        "id": MUSTANG_BREED_ID,
        "breedName": "Mustang",
        "petName": "Mustang",
        "listedName": "Mustang",
        "removed": ["SCP:TB"],
    }

    out_zip = OUT_WEB_DIR / "Mustang.horse.zip"
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        def add(path: str, data: bytes) -> None:
            info = zipfile.ZipInfo(path, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, data)

        add("breed.json", (json.dumps(manifest, indent=2) + "\n").encode("utf-8"))
        add("lnz/TB.lnz", adult_lnz.encode("latin1"))
        add("lnz/TBBABY.lnz", juv_lnz.encode("latin1"))
        add("lnz/HORSEMASTER.lnz", horse_master)
        add("bitmaps/MBAYSLEEK.bmp", sleek_bmp)
        add("bitmaps/MBAYMANE.bmp", mane_bmp)
        add("headers/HORSE.bhd", horse_bhd)
        for bdt in sorted((SPECIES_DIR / "animations").glob("HORSE*.bdt")):
            add(f"animations/{bdt.name}", bdt.read_bytes())
        add("scripts/HORSE.scp", horse_scp)
        add("texts/HORSESND.txt", horse_snd_txt)
        for wav in sorted(SOUNDS_DIR.glob("HS_*.wav")):
            add(f"sounds/{wav.name}", wav.read_bytes())

    _pack_jxl_assets({
        "MBaySleek.bmp": sleek_bmp,
        "MBayMane.bmp": mane_bmp,
        "MBaySun.bmp": sun_pal,
        "MBayOak.bmp": oak_pal,
    })

    print(f"Wrote {out_zip} ({out_zip.stat().st_size} bytes)")
    return out_zip


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, help="Folder containing Mustang export zips (or set PETZ_MUSTANG_EXPORT_DIR)")
    args = parser.parse_args(argv)
    input_dir = args.input_dir or (Path(os.environ["PETZ_MUSTANG_EXPORT_DIR"]) if os.environ.get("PETZ_MUSTANG_EXPORT_DIR") else None)
    if input_dir is None:
        raise SystemExit("Specify --input-dir or set PETZ_MUSTANG_EXPORT_DIR to the Mustang export folder.")
    build_mustang_package(input_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
