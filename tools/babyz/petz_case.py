"""Petz Reframed Carrying Case assets, toy catalog, and house options for Babyz Reframed."""

from __future__ import annotations

from functools import lru_cache
from html import escape
import json
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.ui_assets import decode_ui_sprite, sprite_png
from tools.babyz.chest import CHEST_TOYS
from tools.babyz.closet import TOY_KINDS
from tools.babyz.kitchen_fridge import FOODS, slug
from tools.babyz.nursery_browser import SEEDS, image_source, sound_bank
from tools.babyz.page_modules import PETZ_CASE_MODULE, module_script
from tools.babyz.restored_toys import KITCHEN_RESTORED, PLAYROOM_RESTORED, available_restored
from tools.babyz.room_inventory import catalogue, closet_names
from tools.petz.assets import pictures
from tools.petz.assets.kinds._graphics import png
from tools.petz.assets.pictures import colours

PETZ_TREE = Path(__file__).resolve().parents[2] / "resources/petz"
SKIN_ENTRIES = (
    ("Default", "Default.bmp", "Default", "skins/Default.jxl"),
    ("Mythos Case", "Mythos Case.bmp", "Mythos Case", "skins/Mythos Case.jxl"),
    ("Travel", "Travel.bmp", "Travel", "skins/Travel.jxl"),
)
DOOR_SEQUENCES = ("DoorA", "OpenForwA", "ForwA", "ShutForwA", "OpenBackA", "BackA", "ShutBackA", "LockA")
MENU_BITMAPS = (("dog", 504), ("cat", 505), ("runaway", 507))
BADGE_PALETTE_INDICES = (70, 72, 140, 147, 149, 152, 154, 224)

# Core household items kept unlocked when "Always keep default Toyz unlocked" is checked.
STARTER_TOYS = frozenset({
    "Rubber Star Ball", "Rattle", "Teddy Bear", "Milk Bottle", "Spoon", "Cracker Box",
    "Blue Brush", "Thermometer", "Medicine Bottle", "Daisy Seeds", "Tulip Seeds", "ABC Book",
})

CASE_SOUND_RANGES = {
    "button": range(0, 1),
    "open": range(1, 3),
    "shut": range(3, 5),
    "swat": range(5, 11),
    "thud": range(11, 12),
}
DOOR_SOUND_RANGES = {
    "bump": range(0, 8),
    "open": range(8, 16),
    "swat": range(16, 20),
    "lockOpen": range(20, 23),
    "lockShut": range(23, 26),
}


def _bmp_to_png_source(bmp_bytes: bytes) -> str:
    width, height, rgb = colours(bmp_bytes)
    rgba = bytearray(b"\xff" * (width * height * 4))
    for channel in range(3):
        rgba[channel::4] = rgb[channel::3]
    return image_source(png(width, height, rgba))


def _bgra_hex_to_colors(palette_hex: str) -> list[str]:
    raw = bytes.fromhex(palette_hex)
    if not raw or len(raw) > 1024 or len(raw) % 4 != 0:
        raise AssetError("Invalid UI palette in Petz asset index")
    padded = raw.ljust(1024, b"\x00")
    return [f"#{padded[i * 4 + 2]:02x}{padded[i * 4 + 1]:02x}{padded[i * 4]:02x}" for i in range(256)]


def _synthetic_bundle() -> dict:
    """Fallback bundle for sparse asset-free unit tests where resources/petz is absent."""
    skin_rgba = bytearray(800 * 600 * 4)
    # Fill body regions with yellow-gold and button crops with classic Case blue (#0b609e)
    # so toolbar sampling and geometry tests work identically without resources/petz.
    for y in range(600):
        row = y * 800 * 4
        for x in range(800):
            at = row + x * 4
            if (26 <= x < 156 and 324 <= y < 554) or (275 <= x < 582 and 64 <= y < 296) or (
                    603 <= x < 748 and 325 <= y < 378):
                skin_rgba[at:at + 4] = b"\xf4\xc8\x42\xff"
            else:
                skin_rgba[at:at + 4] = b"\x00\x00\x00\xff"
    for left, top, right, bottom in ((296, 109, 381, 178), (47, 368, 132, 438), (686, 339, 731, 363),
                                     (511, 480, 535, 565), (344, 389, 364, 470), (212, 438, 261, 488)):
        for y in range(top, bottom):
            for x in range(left, right):
                at = (y * 800 + x) * 4
                edge = x == left or y == top
                skin_rgba[at:at + 4] = b"\x58\xc2\xf3\xff" if edge else b"\x0b\x60\x9e\xff"
    skin_src = image_source(png(800, 600, skin_rgba))
    door_rgba = bytearray(b"\x8b\x5a\x2b\xff" * (84 * 98))
    door_src = image_source(png(84, 98, door_rgba))
    lock_rgba = bytearray(b"\xd4\xaf\x37\xff" * (42 * 28))
    lock_src = image_source(png(42, 28, lock_rgba))
    icon_rgba = bytearray(b"\xff\xff\xff\xff" * (16 * 16))
    for i in range(4, 12):
        for j in range(4, 12):
            icon_rgba[(i * 16 + j) * 4:(i * 16 + j) * 4 + 4] = b"\x00\x00\x00\xff"
    icon_src = image_source(png(16, 16, icon_rgba))
    stamp_rgba = bytearray(b"\x00\x00\x00\xff" * (115 * 100))
    for i in range(10, 20):
        for j in range(10, 105):
            stamp_rgba[(i * 115 + j) * 4:(i * 115 + j) * 4 + 4] = b"\xff\xff\xff\xff"
    stamp_src = image_source(png(115, 100, stamp_rgba))
    door_frame = [{"left": 30, "top": 124, "width": 84, "height": 98, "src": door_src}]
    lock_frames = [{"left": 21, "top": 189, "width": 42, "height": 28, "src": lock_src} for _ in range(10)]
    return {
        "skins": [{"id": "Default", "name": "Default.bmp", "label": "Default", "src": skin_src}],
        "door": {
            name: (lock_frames if name == "LockA" else door_frame)
            for name in DOOR_SEQUENCES
        },
        "menuIcons": {"dog": icon_src, "cat": icon_src, "runaway": stamp_src},
        "badgePalette": {
            "70": [234, 153, 216], "72": [196, 118, 178],
            "140": [11, 96, 158], "147": [8, 66, 112],
            "149": [14, 108, 174], "152": [173, 201, 244],
            "154": [132, 164, 214], "224": [42, 130, 192],
        },
    }


@lru_cache(maxsize=4)
def petz_case_bundle(petz_tree: Path = PETZ_TREE) -> dict:
    """Decode the bundled Petz 5 Case skins, pet door sprite, and Pick A Pet menu bitmaps."""
    index_path = petz_tree / "index.json"
    common_path = petz_tree / "common/module.json"
    program_path = petz_tree / "program/module.json"
    door_path = petz_tree / "common/sprites/CASEDOOR.spr"
    if not (index_path.is_file() and common_path.is_file() and program_path.is_file() and door_path.is_file()):
        return _synthetic_bundle()

    index = json.loads(index_path.read_text(encoding="utf-8"))
    common = json.loads(common_path.read_text(encoding="utf-8"))
    program = json.loads(program_path.read_text(encoding="utf-8"))
    palette_table = index.get("pictures", {}).get("palettes", {})

    files_by_tree = {row["tree"]: row for row in index.get("files", ())}
    program_bitmaps = {
        entry["name"]: entry
        for entry in program.get("entries", ())
        if entry.get("type") == 2 and "picture" in entry
    }

    jobs: list[tuple[str, bytes, dict]] = []
    for skin_id, _, _, tree_rel in SKIN_ENTRIES:
        row = files_by_tree.get(tree_rel)
        jxl_file = petz_tree / tree_rel
        if row and "picture" in row and jxl_file.is_file():
            jobs.append((f"skin:{skin_id}", jxl_file.read_bytes(), pictures.expand(row["picture"], palette_table)))

    for key, resource_id in MENU_BITMAPS:
        entry = program_bitmaps.get(resource_id)
        jxl_file = petz_tree / "program" / entry["file"] if entry else None
        if entry and jxl_file and jxl_file.is_file():
            jobs.append((f"menu:{key}", jxl_file.read_bytes(), pictures.expand(entry["picture"], palette_table)))

    if len(jobs) < len(SKIN_ENTRIES) + len(MENU_BITMAPS):
        return _synthetic_bundle()

    unpacked = dict(zip((tag for tag, _, _ in jobs), pictures.unpack([(data, recipe) for _, data, recipe in jobs]), strict=True))

    skins = [
        {
            "id": skin_id,
            "name": file_name,
            "label": label,
            "src": _bmp_to_png_source(unpacked[f"skin:{skin_id}"]),
        }
        for skin_id, file_name, label, _ in SKIN_ENTRIES
    ]
    menu_icons = {key: _bmp_to_png_source(unpacked[f"menu:{key}"]) for key, _ in MENU_BITMAPS}

    petzcorner = next(
        (entry for entry in common.get("entries", ()) if entry.get("type") == "BMP" and entry.get("name") == "PETZCORNER"),
        None,
    )
    palette_key = petzcorner.get("picture", {}).get("palette") if petzcorner else None
    if not palette_key or palette_key not in palette_table:
        return _synthetic_bundle()
    door_colors = _bgra_hex_to_colors(palette_table[palette_key])
    decoded_door = decode_ui_sprite(door_path.read_bytes())
    door = {}
    for sequence in DOOR_SEQUENCES:
        frames = decoded_door.get(sequence)
        if not frames:
            raise AssetError(f"Missing {sequence} sequence in CASEDOOR.spr")
        door[sequence] = [
            {
                "left": frame["left"],
                "top": frame["top"],
                "width": frame["width"],
                "height": frame["height"],
                "src": image_source(sprite_png(frame, door_colors)) if frame["width"] and frame["height"] else "",
            }
            for frame in frames
        ]

    badge_palette = {}
    for idx in BADGE_PALETTE_INDICES:
        color = door_colors[idx].removeprefix("#")
        badge_palette[str(idx)] = [int(color[0:2], 16), int(color[2:4], 16), int(color[4:6], 16)]

    return {
        "skins": skins,
        "door": door,
        "menuIcons": menu_icons,
        "badgePalette": badge_palette,
    }


def petz_case_catalog(game_dir: Path) -> list[dict]:
    """Ordered catalog of primary caseable Babyz toys for the 3x3 Carrying Case grid."""
    _, saved_list = closet_names(game_dir)
    saved_paths = {path.lower() for path in saved_list}
    items: list[dict] = []
    seen: set[str] = set()

    for name in CHEST_TOYS:
        # Picked flowers are secondary sprites of their seed boxes and only appear when stowed from a room.
        if name in SEEDS:
            continue
        path = game_dir / "Resource/Toyz" / f"{name}.toy"
        if not path.is_file():
            continue
        kind = slug(name) if name in FOODS or name == "Record Player" else TOY_KINDS[name]
        if kind in seen:
            continue
        seen.add(kind)
        records = catalogue(PeFile(path)) or []
        flags = records[0]["flags"] if records else 0
        native_path = f"\\resource\\toyz\\{name.lower()}.toy"
        items.append({
            "id": kind,
            "name": name,
            "kind": kind,
            "unique": bool(flags & 0x20),
            "starter": name in STARTER_TOYS or native_path in saved_paths,
        })

    for name, kind in available_restored(game_dir, (*PLAYROOM_RESTORED, *KITCHEN_RESTORED)):
        if kind in seen:
            continue
        seen.add(kind)
        items.append({
            "id": kind,
            "name": name,
            "kind": kind,
            "unique": False,
            "starter": False,
        })

    return items


def petz_case_sounds(game_dir: Path, language: str) -> dict:
    """Extract SOUNDS_CASE and SOUNDS_DOOR from BabyzRez.dll and BabyzSnd.dll."""
    rez_path = game_dir / "Resource/BabyzRez.dll"
    snd_path = game_dir / "Resource/BabyzSnd.dll"
    if not (rez_path.is_file() and snd_path.is_file()):
        return {}
    rez = PeFile(rez_path)
    waves = PeFile(snd_path)
    result = {}
    try:
        case_bank = sound_bank(rez, waves, language, "SOUNDS_CASE", CASE_SOUND_RANGES)
        if case_bank:
            result["case"] = case_bank
    except AssetError:
        pass
    try:
        door_bank = sound_bank(rez, waves, language, "SOUNDS_DOOR", DOOR_SOUND_RANGES)
        if door_bank:
            result["door"] = door_bank
    except AssetError:
        pass
    return result


def petz_case_view(game_dir: Path, language: str, *, petz_tree: Path = PETZ_TREE) -> tuple[str, dict]:
    """Markup and audio bank for the Petz Reframed Carrying Case and Tools > Toy Case dialog."""
    bundle = petz_case_bundle(petz_tree)
    catalog = petz_case_catalog(game_dir)
    skin_options = "".join(
        f'<option value="{escape(skin["id"])}">{escape(skin["label"])}</option>'
        for skin in bundle["skins"]
    )
    payload = json.dumps({
        "skins": bundle["skins"],
        "door": bundle["door"],
        "menuIcons": bundle["menuIcons"],
        "badgePalette": bundle["badgePalette"],
        "catalog": catalog,
    }, separators=(",", ":")).replace("<", "\\u003c")

    html = f"""<div id="babyz-petz-case-options" hidden>
<label class="house-check"><input id="babyz-petz-case-enabled" type="checkbox"> Use Petz Reframed Carrying Case</label>
<p id="babyz-petz-case-appearance-row"><label for="babyz-petz-case-skin">Case Skin</label>
<select id="babyz-petz-case-skin">{skin_options}</select>
<button type="button" id="babyz-petz-case-colors">Button Colors...</button></p>
<label class="house-check" id="babyz-petz-door-row"><input id="babyz-petz-door-locked" type="checkbox"> Petz Door Locked</label>
</div>
<dialog id="house-toy-case" class="house-panel" aria-labelledby="house-toy-case-title">
<h2 id="house-toy-case-title">Toy Case</h2>
<p id="babyz-toy-case-status" role="status" aria-live="polite">Manage which toys appear in the Petz Reframed Carrying Case.</p>
<fieldset><legend>Toy Case</legend>
<p id="babyz-toy-case-count"></p>
<label class="house-check"><input id="babyz-toy-case-unlock-all" type="checkbox" checked> Always unlock all Toyz</label>
<div class="house-button-row" id="babyz-toy-case-item-row" style="align-items:center">
<label for="babyz-toy-case-select" style="display:flex;align-items:center;gap:6px;flex:1 1 200px;min-width:0"><span>Toy</span>
<select id="babyz-toy-case-select" style="flex:1;min-width:0"></select></label>
<button type="button" id="babyz-toy-case-toggle">Lock</button>
</div>
<div class="house-button-row">
<button type="button" id="babyz-toy-case-unlock-many">Unlock All</button>
<button type="button" id="babyz-toy-case-lock-many">Lock All</button>
</div>
<label class="house-check"><input id="babyz-toy-case-keep-defaults" type="checkbox" checked> Always keep default Toyz unlocked</label>
</fieldset>
<footer class="house-dialog-footer">
<button type="button" id="babyz-toy-case-refresh">Refresh</button>
<form method="dialog"><button autofocus>Close</button></form>
</footer></dialog>
<script type="application/json" id="babyz-petz-case">{payload}</script>{module_script(PETZ_CASE_MODULE)}"""
    return html, petz_case_sounds(game_dir, language)
