"""Inventory a Babyz room module, the installed content and the saved room records (babyz/rooms.md)."""

import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path, PureWindowsPath
import struct

from server.petz.assets import AssetError, PeFile
from server.petz.audio import decode_wave
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap

ROOMS = ("Attic", "Back Yard", "Clothes Closet", "Family Room", "Kitchen", "Nursery", "Playroom")
CONTENT_FOLDERS = {"Resource/Toyz": ".toy", "Resource/ToyChestz": ".chest", "Resource/Clothes": ".clo"}
ALPO_INFO_SIZE = 736
# Closet classes of Babyz.exe: the category bit tested against default LoadInfo flags, slots per scroll
# step, visible steps and whether the closet accepts clothing. Each constructor sets them before calling
# the shared closet constructor.
CLOSETS = {
    "SpriteNurseryBookShelf": (0x10000, 1, 7, False),
    "SpriteAtticStorageCloset": (0x40000, 3, 3, False),
    "SpritePlayroomToyCloset": (0x1000, 3, 4, False),
    "SpriteKitchenFoodCloset": (0x8000, 3, 2, False),
    "SpriteFamilyRoomRecordCabinet": (0x20000, 10, 2, False),
    "SpriteChangeroomClothesCloset": (0x2000, 1, 4, True),
    "SpriteChangeroomBottomClothesCloset": (0x100000, 1, 4, True),
    "SpriteChangeroomSocksCloset": (0x200000, 1, 4, True),
    "SpriteChangeroomDiaperCloset": (0x800000, 1, 3, True),
    "SpriteChangeRoomMedicineCabinet": (0x4000, 1, 3, False),
    "SpriteChangeroomMiscCloset": (0x400000, 3, 5, True),
}


def closet_accepts(entry: dict, bit: int, clothing: bool) -> bool:
    """The shared closet's catalogue test: the category bit, flag 0x1000000 clear, and clothing IDs above
    14999 only in a clothing closet."""
    return bool(entry["flags"] & bit) and not entry["flags"] & 0x1000000 and (clothing or entry["id"] <= 14999)


def fingerprint(data: bytes) -> dict:
    return {"bytes": len(data), "sha256": sha256(data).hexdigest()}


def executables(game_dir: Path) -> tuple[bytes, dict]:
    executable = (game_dir / "Babyz.exe").read_bytes()
    found = {"Babyz.exe": fingerprint(executable)}
    backup = game_dir / "Babyz_petzabackup.exe"
    if backup.is_file():
        found[backup.name] = fingerprint(backup.read_bytes())
    return executable, found


def sound_paths(module: PeFile, entry) -> tuple[str, list[str]]:
    rows = module.data[entry.offset:entry.offset + entry.size].decode("cp1252").splitlines()
    if not rows or not rows[0].startswith("Sounds root path="):
        raise AssetError(f"Missing sound list header in {entry.name}")
    return rows[0].removeprefix("Sounds root path="), rows[1:]


def sound_list(module: PeFile, entry, room_waves) -> dict:
    root, paths = sound_paths(module, entry)
    slots = []
    for index, row in enumerate(paths):
        name = PureWindowsPath(row.strip()).stem.upper()
        slots.append({"index": index, "path": row,
                      "roomWave": name if (name, entry.language) in room_waves else None})
    return {"soundRoot": root, "soundSlots": slots}


def module_resources(module: PeFile, path: str, backdrop: str, sound_lists: dict | None = None,
                     audio: bool = False) -> list[dict]:
    """Fingerprint every resource and decode the backdrop, the filmstrips and the chosen sound lists."""
    film_pixels = {(r.name, r.language): r for r in module.resources if r.kind == "FLM"}
    room_waves = {(r.name.upper(), r.language) for r in module.resources if r.kind == "WAV"}
    resources = []
    found_backdrop = False
    for entry in module.resources:
        payload = module.data[entry.offset:entry.offset + entry.size]
        record = {"type": entry.kind, "name": entry.name, "language": entry.language,
                  "offset": entry.offset, **fingerprint(payload)}
        if sound_lists is not None and entry.kind == "TXT" and entry.name in sound_lists:
            record.update(sound_list(module, entry, room_waves), **sound_lists[entry.name])
        if audio and entry.kind == "WAV":
            metadata, pcm_wave = decode_wave(payload)
            record["audio"] = {**metadata, "decodedWaveSha256": sha256(pcm_wave).hexdigest()}
        if (entry.kind, entry.name) == ("BMP", backdrop):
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
            film = decode_legacy_filmstrip(payload, module.data[partner.offset:partner.offset + partner.size])
            record["filmstrip"] = {
                "version": film["version"], "maxWidth": film["maxWidth"], "maxHeight": film["maxHeight"],
                "frames": [{key: frame[key] for key in ("name", "left", "top", "right", "bottom",
                                                         "stride", "offset", "flags")} for frame in film["frames"]],
            }
        resources.append(record)
    if not found_backdrop:
        raise AssetError(f"{path} has no BMP/{backdrop} resource")
    return resources


def text(data: bytes) -> str:
    return data.decode("cp1252", errors="surrogateescape")


def catalogue(module: PeFile) -> list[dict] | None:
    """The default LoadInfo catalogue (numeric RCDATA 1003): a count, then 72-byte name, ID and flags records."""
    if not any((r.kind, r.name) == ("10", "1003") for r in module.resources):
        return None
    info = module.get("10", "1003")
    if len(info) < 4 or len(info) != 4 + int.from_bytes(info[:4], "little") * 72:
        raise AssetError("Invalid default LoadInfo records")
    records = []
    for pos in range(4, len(info), 72):
        ident, flags = struct.unpack_from("<iI", info, pos + 64)
        records.append({"name": text(info[pos:pos + 64].partition(b"\0")[0]), "id": ident, "flags": flags})
    return records


def linked(module: PeFile) -> str:
    stamp, = struct.unpack_from("<I", module.data, struct.unpack_from("<I", module.data, 60)[0] + 8)
    return datetime.fromtimestamp(stamp, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def at_rva(module: PeFile, rva: int, size: int) -> bytes:
    offset = module.rva_offset(rva, size)
    return module.data[offset:offset + size]


def coff_symbols(module: PeFile) -> list[dict]:
    """The COFF symbol table the room modules carry. Its values are RVAs, as the export table confirms."""
    data = module.data
    table, count = struct.unpack_from("<II", data, struct.unpack_from("<I", data, 60)[0] + 12)
    if not table:
        return []
    strings = table + 18 * count
    if strings + 4 > len(data):
        raise AssetError("Truncated COFF symbol table")
    symbols, index = [], 0
    while index < count:
        name, value, section, kind, _, aux = struct.unpack_from("<8sIhHBB", data, table + 18 * index)
        if name[:4] == b"\0\0\0\0":
            start = strings + struct.unpack_from("<I", name, 4)[0]
            end = data.find(b"\0", start)
            if end < 0:
                raise AssetError("Unterminated COFF symbol name")
            name = data[start:end]
        symbols.append({"name": text(name.rstrip(b"\0")), "rva": value, "section": section,
                        "function": kind == 0x20})
        index += 1 + aux
    return symbols


def is_thunk(module: PeFile, rva: int) -> bool:
    return at_rva(module, rva, 2) == b"\xff\x25"


def member_class(name: str) -> str | None:
    if name.startswith(("??0", "??1")):
        return name[3:].partition("@@")[0]
    if name.startswith("?") and not name.startswith("??"):
        return name[1:].partition("@@")[0].partition("@")[2] or None
    return None


def class_routines(module: PeFile, symbols: list[dict]) -> list[dict]:
    """Constructors, destructors and methods of the classes whose vtables this module defines."""
    classes = {s["name"][4:].partition("@@")[0] for s in symbols if s["name"].startswith("??_7")}
    return sorted(({"rva": s["rva"], "name": s["name"]} for s in symbols
                   if s["function"] and s["section"] > 0 and member_class(s["name"]) in classes
                   and not is_thunk(module, s["rva"])), key=lambda row: row["rva"])


def host_table(module: PeFile, symbols: list[dict], area_class: str) -> list[dict]:
    """The Area class's Host vtable, slot by slot, named by the module's function symbols."""
    table = next((s for s in symbols if s["name"] == f"??_7{area_class}@@6BHost@@@"), None)
    if table is None:
        raise AssetError(f"No Host vtable symbol for {area_class}")
    image_base, = struct.unpack_from("<I", module.data, struct.unpack_from("<I", module.data, 60)[0] + 52)
    names = {}
    for symbol in symbols:
        if symbol["function"]:
            names.setdefault(symbol["rva"], symbol["name"])
    slots = []
    while True:
        target = struct.unpack("<I", at_rva(module, table["rva"] + 4 * len(slots), 4))[0] - image_base
        if target not in names:
            return slots
        slots.append({"slot": 4 * len(slots), "rva": target, "routine": names[target],
                      "inherited": is_thunk(module, target)})


def string_literals(module: PeFile, symbols: list[dict]) -> list[dict]:
    found = []
    for symbol in symbols:
        if symbol["name"].startswith("??_C@") and symbol["section"] > 0:
            offset = module.rva_offset(symbol["rva"], 1)
            end = module.data.find(b"\0", offset)
            if end < 0:
                raise AssetError(f"Unterminated string literal at RVA {symbol['rva']:#x}")
            found.append({"rva": symbol["rva"], "text": text(module.data[offset:end])})
    return sorted(found, key=lambda row: row["rva"])


def literal_stem(literal: str) -> str:
    name = PureWindowsPath(literal).name
    return name[:-4] if name.lower().endswith(".toy") else name


def alpo_records(data: bytes) -> list[dict | None]:
    """Saved sprite records (AlpoInfo): module path, toy name, session ID at 0x20c and rectangle at 0x210."""
    if len(data) % ALPO_INFO_SIZE:
        raise AssetError("Incomplete AlpoInfo record")
    records = []
    for offset in range(0, len(data), ALPO_INFO_SIZE):
        module = data[offset:offset + 260].partition(b"\0")[0]
        if not module:
            records.append(None)
            continue
        session, = struct.unpack_from("<h", data, offset + 0x20c)
        records.append({"module": text(module), "name": text(data[offset + 260:offset + 0x20c].partition(b"\0")[0]),
                        "sessionId": session, "rect": list(struct.unpack_from("<4i", data, offset + 0x210))})
    return records


def closet_names(game_dir: Path) -> tuple[bool, list[str]]:
    """The closets' saved module names: complete 260-byte records that start with a NUL-terminated path."""
    keys = game_dir / "Resource/Keys/Toy Closet's NameInfo.lkv"
    if not keys.exists():
        return False, []
    raw = keys.read_bytes()
    if len(raw) % 260:
        raise AssetError("Incomplete Toy Closet NameInfo record")
    saved = []
    for pos in range(0, len(raw), 260):
        path, terminator, _ = raw[pos:pos + 260].partition(b"\0")
        if not terminator:
            raise AssetError("Unterminated Toy Closet NameInfo path")
        saved.append(text(path))
    return keys.is_file(), saved


def saved_keys(game_dir: Path) -> dict:
    """Host records (`Host <name>'s AlpoInfo`) and container records (`C <filmstrip>'s Sprites`)."""
    hosts, containers = {}, {}
    directory = game_dir / "Resource/Keys"
    for path in sorted(directory.iterdir(), key=lambda entry: entry.name) if directory.is_dir() else ():
        name = path.name
        if name.startswith("Host ") and name.endswith("'s AlpoInfo.lkv"):
            hosts[name[5:-len("'s AlpoInfo.lkv")]] = alpo_records(path.read_bytes())
        elif name.startswith("C ") and name.endswith("'s Sprites.lkv"):
            containers[name[2:-len("'s Sprites.lkv")]] = alpo_records(path.read_bytes())
    return {"hosts": hosts, "containers": containers}


def content_modules(game_dir: Path) -> dict:
    """Every module of the toy, toy chest and clothing folders with its catalogue and link time."""
    folders = {}
    for folder, suffix in CONTENT_FOLDERS.items():
        directory = game_dir / folder
        rows = []
        # Sort for repeatable output. The game builds its own runtime list.
        for path in sorted(directory.iterdir(), key=lambda entry: entry.name) if directory.is_dir() else ():
            if path.is_file() and path.suffix.lower() == suffix:
                module = PeFile(path)
                rows.append({"file": path.name, **fingerprint(module.data), "linked": linked(module),
                             "catalogue": catalogue(module)})
        folders[folder] = rows
    return folders


def room_inventory(game_dir: Path, room: str, *, sounds: bool = False) -> dict:
    path = f"Resource/Area/{room}.env"
    module = PeFile(game_dir / path)
    rows = catalogue(module) or []
    lists = {r.name: {} for r in module.resources if r.kind == "TXT" and r.name.startswith("SOUNDS_")}
    report = {"executables": executables(game_dir)[1],
              "room": {"path": path, **fingerprint(module.data), "linked": linked(module), "catalogue": rows,
                       "resources": module_resources(module, path, room.upper().replace(" ", ""),
                                                     lists if sounds else None, sounds)}}
    symbols = coff_symbols(module)
    literals = string_literals(module, symbols)
    content = content_modules(game_dir)
    toys = {Path(row["file"]).stem.lower(): Path(row["file"]).stem for row in content["Resource/Toyz"]}
    named = sorted({toys[literal_stem(row["text"]).lower()] for row in literals
                    if literal_stem(row["text"]).lower() in toys})
    if symbols:
        report["room"].update(routines=class_routines(module, symbols),
                              hostTable=host_table(module, symbols, rows[0]["name"]) if rows else [],
                              literals=literals)
    closets = []
    for symbol in symbols:
        constructed = symbol["name"].removeprefix("__imp_??0").partition("@@")[0]
        if symbol["name"].startswith("__imp_??0") and constructed in CLOSETS:
            bit, step, steps, clothing = CLOSETS[constructed]
            candidates = [row["file"] for folder in content.values() for row in folder
                          if any(closet_accepts(entry, bit, clothing) for entry in row["catalogue"] or ())]
            closets.append({"class": constructed, "categoryBit": bit, "slotsPerStep": step, "visibleSteps": steps,
                            "clothing": clothing, "categoryModules": candidates})
    keys = saved_keys(game_dir)
    flms = {PureWindowsPath(row["text"]).name.lower() for row in literals}
    lowered = {name.lower() for name in named}
    report.update(
        namedToys=named, closets=closets,
        savedRoom=[None if row is None else {**row, "namedByRoom": literal_stem(row["module"]).lower() in lowered}
                   for row in keys["hosts"].get(room, [])],
        savedContainers={name: records for name, records in keys["containers"].items() if name.lower() in flms})
    return report


def content_inventory(game_dir: Path) -> dict:
    """The installed content modules, which room modules name each toy, and every saved record."""
    named = {}
    for room in ROOMS:
        path = game_dir / f"Resource/Area/{room}.env"
        if path.is_file():
            module = PeFile(path)
            for row in string_literals(module, coff_symbols(module)):
                named.setdefault(literal_stem(row["text"]).lower(), set()).add(room)
    folders = content_modules(game_dir)
    for row in folders["Resource/Toyz"]:
        row["namedByRooms"] = sorted(named.get(Path(row["file"]).stem.lower(), ()))
    present, names = closet_names(game_dir)
    return {"executables": executables(game_dir)[1], "content": folders, "keys": saved_keys(game_dir),
            "closetNames": {"savedFilePresent": present, "savedModulePaths": names}}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--room", choices=ROOMS, help="Inventory one room module")
    choice.add_argument("--content", action="store_true", help="Inventory the toy, chest and clothing modules and the saved records")
    parser.add_argument("--sounds", action="store_true", help="Resolve the room's sound lists and decode its WAVs")
    args = parser.parse_args()
    if not args.game_dir:
        parser.exit(2, "Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation.\n")
    try:
        report = content_inventory(args.game_dir) if args.content else room_inventory(args.game_dir, args.room, sounds=args.sounds)
    except (AssetError, OSError) as exc:
        parser.exit(1, f"{exc}\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
