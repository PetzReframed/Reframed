"""Inventory the Nursery PE resources in a supplied Babyz installation."""

import argparse
from hashlib import sha256
import json
import os
import struct
from pathlib import Path, PureWindowsPath

from server.petz.assets import AssetError, PeFile, palette
from server.petz.audio import decode_wave
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap
from tools.babyz.base_pose import decode_baby_animation_group, stock_base_poses
from tools.babyz.entry_animation import entry_animation
from tools.babyz.milk_materials import milk_materials

NURSERY_MODULE = "Resource/Area/Nursery.env"
PROP_SOUND_LISTS = {"SOUNDS_AREA_NURSERY_CRIB", "SOUNDS_AREA_NURSERY_WINDOW"}
WINDOW_FOLEY_SLOTS = {"open": [0, 1, 2, 3], "close": [4, 5, 6]}


def fingerprint(data: bytes) -> dict:
    return {"bytes": len(data), "sha256": sha256(data).hexdigest()}


def sound_paths(module: PeFile, entry) -> tuple[str, list[str]]:
    rows = module.data[entry.offset:entry.offset + entry.size].decode("cp1252").splitlines()
    if not rows or not rows[0].startswith("Sounds root path="):
        raise AssetError(f"Missing sound list header in {entry.name}")
    return rows[0].removeprefix("Sounds root path="), rows[1:]


def prop_sound_list(room: PeFile, entry, room_waves) -> dict:
    root, paths = sound_paths(room, entry)
    slots = []
    for index, row in enumerate(paths):
        name = PureWindowsPath(row.strip()).stem.upper()
        slots.append({"index": index, "path": row,
                      "roomWave": name if (name, entry.language) in room_waves else None})
    result = {"soundRoot": root, "soundSlots": slots}
    if entry.name == "SOUNDS_AREA_NURSERY_WINDOW":
        result["foleySlots"] = WINDOW_FOLEY_SLOTS
    return result


def rebuild_bookshelf(catalogue: bytes, saved: list[str]) -> dict:
    """Replay the Nursery filter and ordering over an ordered native LoadInfo snapshot."""
    if len(catalogue) % 0x538:
        raise AssetError("Incomplete bookshelf catalogue LoadInfo record")
    known_paths = set(saved)
    known, new = [], []
    for offset in range(0, len(catalogue), 0x538):
        load_id, = struct.unpack_from("<h", catalogue, offset)
        flags, = struct.unpack_from("<I", catalogue, offset + 0x314)
        if load_id >= 15000 or flags & 0x1000000 or not flags & 0x10000:
            continue
        path, terminator, _ = catalogue[offset + 0x202:offset + 0x306].partition(b"\0")
        if not terminator:
            raise AssetError("Unterminated bookshelf catalogue module path")
        module = path.decode("cp1252", errors="surrogateescape")
        existing = module in known_paths
        entry = {"catalogueIndex": offset // 0x538, "module": module,
                 "newMarker": not existing and not (flags & 1)}
        (known if existing else new).append(entry)
    split = (len(known) + 1) // 2
    return {"slots": known[:split] + new + known[split:],
            "updatedSavedModulePaths": saved + [entry["module"] for entry in new]}


def bookshelf_inventory(game_dir: Path, catalogue: Path | None = None) -> dict:
    """Read the shared closet's saved names and the stock Nursery module filter inputs."""
    keys = game_dir / "Resource/Keys/Toy Closet's NameInfo.lkv"
    saved = []
    if keys.exists():
        raw = keys.read_bytes()
        if len(raw) % 260:
            raise AssetError("Incomplete Toy Closet NameInfo record")
        for pos in range(0, len(raw), 260):
            record = raw[pos:pos + 260]
            path, terminator, _ = record.partition(b"\0")
            if not terminator:
                raise AssetError("Unterminated Toy Closet NameInfo path")
            saved.append(path.decode("cp1252", errors="surrogateescape"))

    candidates = []
    missing = []
    # Sort for repeatable inventory output. The game builds its own runtime list.
    directory = game_dir / "Resource/Toyz"
    for path in sorted(directory.iterdir(), key=lambda entry: entry.name):
        if not path.is_file() or path.suffix.lower() != ".toy":
            continue
        module = PeFile(path)
        native_path = "\\Resource\\Toyz\\" + path.name
        if not any((r.kind, r.name) == ("10", "1003") for r in module.resources):
            missing.append(native_path)
            continue
        info = module.get("10", "1003")
        if len(info) < 4 or len(info) != 4 + int.from_bytes(info[:4], "little") * 72:
            raise AssetError(f"{path.name}: invalid default LoadInfo records")
        for index, pos in enumerate(range(4, len(info), 72)):
            flags, = struct.unpack_from("<I", info, pos + 68)
            if flags & 0x10000:
                matches = [i for i, name in enumerate(saved) if name == native_path]
                candidates.append({"module": native_path, "loadInfoIndex": index, "flags": flags,
                                   "matchingSavedRows": matches})
    report = {"savedFilePresent": keys.is_file(), "savedModulePaths": saved,
              "nurseryCategoryCandidates": candidates, "modulesWithoutDefaultLoadInfo": missing}
    if catalogue is not None:
        report["catalogueRebuild"] = rebuild_bookshelf(catalogue.read_bytes(), saved)
    return report


def nursery_inventory(game_dir: Path, *, base_poses: bool = False, include_milk_materials: bool = False,
                      prop_sounds: bool = False, baby_animation: int | None = None,
                      entry_index: int | None = None, load_type: int = 0, bookshelf: bool = False,
                      bookshelf_catalogue: Path | None = None) -> dict:
    executable = (game_dir / "Babyz.exe").read_bytes()
    executables = {"Babyz.exe": fingerprint(executable)}
    backup = game_dir / "Babyz_petzabackup.exe"
    if backup.is_file():
        executables[backup.name] = fingerprint(backup.read_bytes())

    room = PeFile(game_dir / NURSERY_MODULE)
    film_pixels = {(r.name, r.language): r for r in room.resources if r.kind == "FLM"}
    room_waves = {(r.name.upper(), r.language) for r in room.resources if r.kind == "WAV"}
    resources = []
    found_backdrop = False
    for entry in room.resources:
        payload = room.data[entry.offset:entry.offset + entry.size]
        record = {"type": entry.kind, "name": entry.name, "language": entry.language,
                  "offset": entry.offset, **fingerprint(payload)}
        if prop_sounds and entry.kind == "TXT" and entry.name in PROP_SOUND_LISTS:
            record.update(prop_sound_list(room, entry, room_waves))
        if prop_sounds and entry.kind == "WAV":
            metadata, pcm_wave = decode_wave(payload)
            record["audio"] = {**metadata, "decodedWaveSha256": sha256(pcm_wave).hexdigest()}
        if (entry.kind, entry.name) == ("BMP", "NURSERY"):
            width, height, indices, colors = indexed_bitmap(payload)
            rgb = b"".join(bytes.fromhex(color[1:]) for color in colors)
            record["backdrop"] = {"width": width, "height": height, "paletteEntries": len(colors),
                                  "paletteRgbSha256": sha256(rgb).hexdigest(),
                                  "topDownIndicesSha256": sha256(indices).hexdigest()}
            found_backdrop = True
        if entry.kind == "FLH":
            partner = film_pixels.get((entry.name, entry.language))
            if partner is None:
                raise AssetError(f"FLH/{entry.name}/{entry.language} has no matching FLM")
            film = decode_legacy_filmstrip(payload, room.data[partner.offset:partner.offset + partner.size])
            record["filmstrip"] = {
                "version": film["version"], "maxWidth": film["maxWidth"], "maxHeight": film["maxHeight"],
                "frames": [{key: frame[key] for key in ("name", "left", "top", "right", "bottom",
                                                         "stride", "offset", "flags")} for frame in film["frames"]],
            }
        resources.append(record)
    if not found_backdrop:
        raise AssetError(f"{NURSERY_MODULE} has no BMP/NURSERY resource")
    report = {"executables": executables,
              "room": {"path": NURSERY_MODULE, **fingerprint(room.data), "resources": resources}}
    if base_poses or include_milk_materials or baby_animation is not None or entry_index is not None:
        path = "Resource/BabyzRez.dll"
        module = PeFile(game_dir / path)
        if entry_index is not None:
            report["entryAnimation"] = entry_animation(module, executable, entry_index, load_type)
        if baby_animation is not None:
            name = f"BABY{baby_animation}"
            report["babyAnimation"] = {"path": path, "resource": name, **decode_baby_animation_group(
                module.get("BHD", "BABY"), module.get("BDT", name), baby_animation)}
        if base_poses:
            report["basePoses"] = {"path": path, **fingerprint(module.data), "models": stock_base_poses(module)}
        if include_milk_materials:
            report["milkMaterials"] = milk_materials(module, palette(room.get("BMP", "NURSERY")))
    if bookshelf or bookshelf_catalogue is not None:
        report["bookshelf"] = bookshelf_inventory(game_dir, bookshelf_catalogue)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    parser.add_argument("--base-poses", action="store_true", help="Include animation zero for the baby and first-fill toy models")
    parser.add_argument("--bookshelf", action="store_true", help="Inspect saved shared closet names and Nursery book category records")
    parser.add_argument("--bookshelf-catalogue", type=Path, help="Replay a raw ordered snapshot of the shared LoadInfo array")
    parser.add_argument("--baby-animation", type=int, metavar="GROUP", help="Include all raw frames of one baby animation group")
    parser.add_argument("--entry-index", type=int, metavar="INDEX", help="Trace the adopted-index entry action and first pose")
    parser.add_argument("--load-type", type=int, default=0, help="LoadInfo script selector for the entry action (2 SH, 3 CR, otherwise CU)")
    parser.add_argument("--milk-materials", action="store_true", help="Include Milk Bottle materials and resting model-space points")
    parser.add_argument("--prop-sounds", action="store_true", help="Resolve crib, mobile and window sound slots and inspect room WAVs")
    args = parser.parse_args()
    if not args.game_dir:
        parser.exit(2, "Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation.\n")
    try:
        report = nursery_inventory(args.game_dir, base_poses=args.base_poses, include_milk_materials=args.milk_materials,
                                   prop_sounds=args.prop_sounds, baby_animation=args.baby_animation,
                                   entry_index=args.entry_index, load_type=args.load_type, bookshelf=args.bookshelf,
                                   bookshelf_catalogue=args.bookshelf_catalogue)
    except (AssetError, OSError) as exc:
        parser.exit(1, f"{exc}\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
