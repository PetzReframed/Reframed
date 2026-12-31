"""The Babyz asset bundle: content-addressed PZJF packets and manifest (web/babyz/bundle.mjs), written from resources/babyz/.

    python -m tools.babyz.assets bundle        ->  build/resources/babyz/bundle/

manifest.json (FORMAT) lists every item by name; each stored payload is one content-addressed file, <SHA-256>.bin:
- every BMP / RT_BITMAP picture (room backdrops, room icons, program bitmaps, shared textures) and every FLM filmstrip
  sheet travels as a PZJX JPEG XL package of web/shared/browser-picture-jxl.js built from the tree's .jxl stream and
  recipe ("picture": the size and SHA-256 of the bitmap it rebuilds; filmstrips also record "frames", the size and
  SHA-256 of the FLM bytes cut out of the sheet with the FLH frame table). No PNGs, bitmaps or unpacked FLM bytes are
  written.
- every tree .flac sound travels as a PZSF sound package of web/shared/browser-sound-flac.js built directly from its
  recorded recipe and .flac stream; unconverted PCM .wav resources travel as PZSF where smaller under Brotli-5; 4-bit
  ADPCM .wav resources keep their compact original ADPCM .wav bytes untouched (never expanded to 16-bit PCM).
- skeletal animations (all BHD headers and BDT clip sets in library/BabyzRez) pack version-14 BDT clips into PZAN
  (kind 3) delta-plane packages through tools/petz/bundle_formats.mjs whenever smaller under Brotli-5.
- with packets (the default), items are grouped into PZJF v1/v2 packets (tools/petz/bundle_jxl.py form, unpacked by
  web/shared/browser-packet-form.js): core, animations/BABY, animations/toys, rooms/<slug> for each room, clothes,
  toys (toys and toy chests), and on-demand sounds/<bank> packets.
"""

from __future__ import annotations

from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile

from tools.babyz.adoption import APPEARANCES
from tools.babyz.assets.tree import BUILD, FORMAT as TREE_FORMAT, TREE
from tools.babyz.baby_book import BOOK_BITMAPS
from tools.babyz.program import CERTIFICATE, HOUSE_HANDS, PLEDGE
from tools.petz.assets.build import write
from tools.petz.assets.kinds import filmstrips as filmstrip_kind, palettes as palette_kind, scripts as script_kind
from tools.petz.assets.kinds.sounds import restore as restore_sound
from tools.petz.assets.pictures import expand, palettes
from tools.petz.assets.sounds_flac import expand as expand_sound, packs as packs_pcm
from tools.petz.assets.tables import SCRIPT_COMMANDS as TABLE_SCRIPT_COMMANDS, script_commands_bytes
from tools.petz.bundle_jxl import FORMATS_BRIDGE, form, package

FORMAT = "babyz-bundle-v1"
BUNDLE_ROOT = BUILD / "bundle"
PZSF_MAGIC = b"PZSF\x01\x00\x00\x00"
DEFAULT_BALL_COUNTS = (1, 4, 5, 8, 18, 19, 67, 120)
ROOM_SLUGS = {
    "Playroom": "playroom",
    "Nursery": "nursery",
    "Kitchen": "kitchen",
    "Family Room": "family-room",
    "Clothes Closet": "clothes-closet",
    "Attic": "attic",
    "Back Yard": "back-yard",
}
ROOM_ORDER = ("playroom", "nursery", "kitchen", "family-room", "clothes-closet", "attic", "back-yard")
UI_FILMSTRIPS = ("BBAR_X1", "HOUSENAV", "FONTBAR", "HAND_X1", "STEAMLINES")
SOUND_LIBRARIES = frozenset({"BabyzSnd", "Babyz2Snd", "Babyz3Snd", "Babyz4Snd", "Babyz5Snd"})


class BundleError(ValueError):
    """An invalid or incomplete Babyz asset tree or bundle form."""


def _digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def slug(name: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    if not value:
        raise BundleError(f"Cannot derive a bundle slug from {name!r}")
    return value


def _room_slug(name: str) -> str:
    return ROOM_SLUGS.get(name) or slug(name)


def _read_tree_file(tree: Path, relative: str) -> bytes:
    path = tree / relative
    if path.is_symlink() or not path.resolve().is_relative_to(tree.resolve()) or not path.is_file():
        raise BundleError(f"Missing or unsafe Babyz asset file: {relative}")
    return path.read_bytes()


def _read_module_file(tree: Path, folder: str, file: str, shared: dict) -> bytes:
    return _read_tree_file(tree, shared.get(file, f"{folder}/{file}"))


def _sound_package(record: dict, flac: bytes) -> tuple[dict, bytes]:
    recipe = expand_sound(record)
    text = json.dumps(recipe, separators=(",", ":")).encode("utf-8")
    return {"size": recipe["size"], "sha256": recipe["sha256"]}, PZSF_MAGIC + struct.pack("<I", len(text)) + text + flac


def _workers(count: int) -> int:
    return max(1, min(count, (os.cpu_count() or 2) // 2, 4))


def _converted_packages(candidates: dict[str, bytes], ball_counts: set[int]) -> dict[str, tuple[int, bytes]]:
    """Pack unconverted PCM WAVs (kind 2, PZSF) and v14 BDT animations (kind 3, PZAN) via tools/petz/bundle_formats.mjs.

    Only candidates that rebuild their exact bytes and shrink under Brotli-5 come back. Invokes Node only when at
    least one real PCM WAV or BDT candidate is supplied, so synthetic unit-test trees without them run pure-Python.
    """
    if not candidates:
        return {}
    node = shutil.which("node")
    if node is None:
        raise BundleError("The Babyz bundle's animation and PCM sound packages need Node.js (tools/petz/bundle_formats.mjs); install Node.js")
    ordered = sorted(candidates, key=lambda key: -len(candidates[key]))
    count = _workers(len(ordered)) if len(ordered) >= 8 else 1
    shares = [ordered[worker::count] for worker in range(count)]
    balls = sorted(ball_counts | set(DEFAULT_BALL_COUNTS))
    made: dict[str, tuple[int, bytes]] = {}
    with tempfile.TemporaryDirectory(prefix="babyz-bundle-formats-") as temp:
        running = []
        for number, share in enumerate(shares):
            if not share:
                continue
            source = Path(temp) / f"part-{number}.bin"
            ranges, parts, at = [], [], 0
            for digest_hex in share:
                blob = candidates[digest_hex]
                ranges.append([at, len(blob)])
                parts.append(blob)
                at += len(blob)
            source.write_bytes(b"".join(parts))
            out_path = str(source) + ".packages"
            job = Path(temp) / f"job-{number}.json"
            job.write_text(json.dumps({"balls": balls, "sounds": {}, "tasks": [{"file": str(source), "out": out_path, "ranges": ranges}]}),
                           encoding="utf-8")
            running.append((share, out_path, subprocess.Popen([node, str(FORMATS_BRIDGE), str(job)],
                                                              stdout=subprocess.PIPE, stderr=subprocess.PIPE)))
        failures = []
        for share, out_path, process in running:
            out, err = process.communicate()
            if process.returncode:
                failures.append(f"tools/petz/bundle_formats.mjs failed: {err.decode('utf-8', 'replace').strip()[-400:]}")
                continue
            rows = json.loads(out)["results"][0]
            if not rows:
                continue
            packed = Path(out_path).read_bytes()
            for index, kind, start, size in rows:
                body = packed[start:start + size]
                if len(body) != size or (kind == 2 and body[:4] != b"PZSF") or (kind == 3 and body[:4] != b"PZAN") or kind not in (2, 3):
                    failures.append(f"Unexpected package kind {kind} from tools/petz/bundle_formats.mjs")
                    continue
                made[share[index]] = (kind, body)
        if failures:
            raise BundleError("; ".join(failures))
    return made


def _pack(files: dict[str, dict], blobs: dict[str, bytes], assignments: dict[str, str]) -> dict[str, dict]:
    """Group items into PZJF v1/v2 packets (or plain concatenated byte packets when no converted package lies inside)."""
    groups: dict[str, list[str]] = {}
    for key in sorted(files):
        target = assignments.get(key)
        if target:
            groups.setdefault(target, []).append(key)
    packets: dict[str, dict] = {}
    for name in sorted(groups):
        keys = groups[name]
        data, places, packages, laid = bytearray(), [], {}, {}
        for key in keys:
            row = files[key]
            given = row.get("picture") or row.get("sound") or row.get("animation") or row
            identity = (given["size"], given["sha256"])
            if identity not in laid:
                laid[identity] = len(data)
                if given is row:
                    data += blobs[row["file"]]
                else:
                    kind = 0 if "picture" in row else 2 if "sound" in row else 3
                    places.append((len(data), given["size"], given["sha256"]))
                    packages[given["sha256"]] = (kind, blobs[row["file"]])
                    data += bytes(given["size"])
            kept = {field: value for field, value in row.items() if field not in ("file", "sound", "animation")}
            files[key] = {**kept, "packet": name, "offset": laid[identity], "size": given["size"], "sha256": given["sha256"]}
        built = form(bytes(data), places, {}, packages) if places else bytes(data)
        digest = _digest(built)
        blobs[digest + ".bin"] = built
        packets[name] = {"file": digest + ".bin", "size": len(built), "sha256": digest,
                         **({"bytes": len(data)} if places else {})}
    referenced = {row["file"] for row in (*files.values(), *packets.values()) if "file" in row}
    for stale in [filename for filename in blobs if filename not in referenced]:
        del blobs[stale]
    return packets


def _bhd_layout(model: str, header: bytes, available_bdts: dict[str, dict]) -> tuple[int, int]:
    """Return (ball_count, clip_count) from a version-14 Babyz BHD header (or a compact synthetic test BHD)."""
    if len(header) < 8:
        raise BundleError(f"Truncated Babyz BHD header for {model}")
    table_offset, _, version, balls = struct.unpack_from("<4H", header, 0)
    if version != 14 or not 1 <= balls <= 256:
        raise BundleError(f"Unsupported Babyz BHD header for {model} (version {version}, balls {balls})")
    if table_offset == 0xd70 and len(header) >= 0xd70:
        frame_count, = struct.unpack_from("<I", header, 12)
        group_count, = struct.unpack_from("<h", header, 0x1b6)
        if not 1 <= group_count <= 500 or table_offset + 4 * frame_count > len(header):
            raise BundleError(f"Invalid Babyz BHD group table for {model}")
        ends = struct.unpack_from(f"<{group_count}h", header, 0x1b8)
        if ends[0] < 1 or ends[-1] != frame_count or any(a > b for a, b in zip(ends, ends[1:])):
            raise BundleError(f"Invalid Babyz BHD frame ranges for {model}")
        return balls, group_count
    clip_count = 0
    while f"{model}{clip_count}" in available_bdts:
        clip_count += 1
    if clip_count < 1:
        raise BundleError(f"No BDT animation clips found for {model}")
    return balls, clip_count


def bundle(tree: Path = TREE, out: Path = BUNDLE_ROOT, *, packets: bool = True, songs: Path | None = None,
           formats_bridge: bool = True) -> dict:
    """Build the content-addressed Babyz bundle in `out` from `tree` and return its manifest."""
    tree, out = Path(tree), Path(out)
    index_path = tree / "index.json"
    if not index_path.is_file():
        raise BundleError(f"{tree} is not a Babyz asset tree (no index.json)")
    index = json.loads(index_path.read_text(encoding="utf-8"))
    if index.get("format") != TREE_FORMAT:
        raise BundleError(f"Expected {TREE_FORMAT} in {index_path}")
    table = palettes(tree)
    files: dict[str, dict] = {}
    blobs: dict[str, bytes] = {}
    assignments: dict[str, str] = {}
    sound_banks: dict[str, list[str]] = {}
    pcm_keys_by_digest: dict[str, list[str]] = {}
    bdt_keys_by_digest: dict[str, list[str]] = {}
    format_candidates: dict[str, bytes] = {}
    ball_counts: set[int] = set()

    def put(key: str, data: bytes, packet_name: str, **more) -> str:
        if key in files:
            raise BundleError(f"Duplicate Babyz bundle item key: {key}")
        digest = _digest(data)
        blobs[digest + ".bin"] = data
        files[key] = {"file": digest + ".bin", "size": len(data), "sha256": digest, **more}
        assignments[key] = packet_name
        return key

    def put_picture(key: str, jxl_bytes: bytes, record: dict, packet_name: str, **more) -> str:
        recipe = expand(record, table)
        packed = package(recipe, jxl_bytes)
        return put(key, packed, packet_name, picture={"size": recipe["size"], "sha256": recipe["sha256"]}, **more)

    def put_bitmap_entry(key: str, folder: str, entry: dict, shared: dict, packet_name: str) -> str:
        record = entry.get("picture")
        if not isinstance(record, dict):
            raise BundleError(f"{folder}/{entry.get('file')} is missing its JPEG XL picture recipe")
        if entry["type"] == "BMP":
            if (record.get("size"), record.get("sha256")) != (entry["size"], entry["sha256"]):
                raise BundleError(f"Invalid BMP picture record in {folder}/{entry['file']}")
        elif entry["type"] == 2:
            if record.get("size") not in (entry["size"], entry["size"] + 14):
                raise BundleError(f"Invalid RT_BITMAP picture record in {folder}/{entry['file']}")
        else:
            raise BundleError(f"Unsupported bitmap resource type {entry['type']!r} in {folder}")
        jxl = _read_module_file(tree, folder, entry["file"], shared)
        return put_picture(key, jxl, record, packet_name,
                           source={"module": folder, "type": entry["type"], "name": entry["name"],
                                   "path": entry["file"], "size": entry["size"], "sha256": entry["sha256"]})

    def put_verified_entry(key: str, folder: str, entry: dict, shared: dict, packet_name: str) -> bytes:
        if "tail" in entry:
            raise BundleError(f"{folder}/{entry['file']} has unexpected non-zero tail padding")
        data = _read_module_file(tree, folder, entry["file"], shared)
        if entry["file"].lower().endswith(".json"):
            etype = entry.get("type")
            try:
                if etype == "FLH":
                    data = filmstrip_kind.encode_flh(json.loads(data))
                elif etype == "SCP":
                    data = script_kind.encode_scp(json.loads(data))
                elif etype == "ACT":
                    data = palette_kind.encode_act(json.loads(data))
            except (ValueError, KeyError, TypeError) as exc:
                raise BundleError(f"{folder}/{entry['file']} failed to encode {etype} JSON: {exc}") from exc
        if len(data) != entry["size"] or _digest(data) != entry["sha256"]:
            raise BundleError(f"{folder}/{entry['file']} differs from its recorded bytes")
        put(key, data, packet_name,
            source={"module": folder, "type": entry["type"], "name": entry["name"],
                    "path": entry["file"], "size": entry["size"], "sha256": entry["sha256"]})
        return data

    def put_json_entry(key: str, folder: str, file: str, shared: dict, packet_name: str, *, kind: str) -> str:
        data = _read_module_file(tree, folder, file, shared)
        json.loads(data.decode("utf-8"))
        return put(key, data, packet_name, source={"module": folder, "kind": kind, "path": file})

    def put_filmstrips(prefix: str, folder: str, entries: list[dict], shared: dict, packet_name: str) -> list[str]:
        flh_by_name = {str(e["name"]): e for e in entries if e.get("type") == "FLH"}
        flm_entries = sorted((e for e in entries if e.get("type") == "FLM"), key=lambda e: str(e["name"]))
        used_flh: set[str] = set()
        stems: list[str] = []
        for entry in flm_entries:
            name = str(entry["name"])
            if "picture" in entry:
                flh = flh_by_name.get(name)
                if flh is None:
                    raise BundleError(f"{folder} has FLM {name} with a sheet recipe but no matching FLH")
                used_flh.add(name)
                put_verified_entry(f"{prefix}/filmstrips/{name}.flh", folder, flh, shared, packet_name)
                jxl = _read_module_file(tree, folder, entry["file"], shared)
                put_picture(f"{prefix}/filmstrips/{name}.flm", jxl, entry["picture"], packet_name,
                            frames={"size": entry["size"], "sha256": entry["sha256"]},
                            source={"module": folder, "type": "FLM", "name": entry["name"],
                                    "path": entry["file"], "size": entry["size"], "sha256": entry["sha256"]})
                stems.append(f"{prefix}/filmstrips/{name}")
            else:
                put_verified_entry(f"{prefix}/filmstrips/{name}.raw", folder, entry, shared, packet_name)
        unused = sorted(set(flh_by_name) - used_flh)
        for name in unused:
            put_verified_entry(f"{prefix}/filmstrips/{name}.flh", folder, flh_by_name[name], shared, packet_name)
        return stems

    def put_sound_entry(key: str, bank: str, folder: str, entry: dict, shared: dict) -> str:
        packet_name = f"sounds/{bank}"
        note = entry.get("note") or {}
        source = {"module": folder, "type": "WAV", "name": entry["name"],
                  "path": entry["file"], "size": entry["size"], "sha256": entry["sha256"]}
        if "sound" in entry:
            flac = _read_module_file(tree, folder, entry["file"], shared)
            record = entry["sound"]
            expected_wav_sha = note.get("wavSha256", entry["sha256"])
            if not isinstance(record, dict) or record.get("sha256") != expected_wav_sha:
                raise BundleError(f"{folder}/{entry['file']} sound recipe disagrees with its WAV SHA-256")
            sound_meta, packed = _sound_package(record, flac)
            put(key, packed, packet_name, sound=sound_meta, source=source)
        elif entry["file"].lower().endswith(".wav"):
            wav = _read_module_file(tree, folder, entry["file"], shared)
            wav_sha = _digest(wav)
            expected_wav_sha = note.get("wavSha256", entry["sha256"])
            if wav_sha != expected_wav_sha:
                raise BundleError(f"{folder}/{entry['file']} differs from its recorded WAV SHA-256")
            if "shipped" in note:
                restored = restore_sound(wav, note["shipped"])
                if len(restored) != entry["size"] or _digest(restored) != entry["sha256"]:
                    raise BundleError(f"{folder}/{entry['file']} does not restore its shipped WAV resource")
            elif len(wav) != entry["size"]:
                raise BundleError(f"{folder}/{entry['file']} differs from its recorded WAV length")
            put(key, wav, packet_name, source=source)
            # Only uncompressed PCM WAVs are candidates for FLAC sound packing; 4-bit ADPCM WAVs stay compact as-is.
            if packs_pcm(wav) and len(wav) >= 180:
                pcm_keys_by_digest.setdefault(wav_sha, []).append(key)
                format_candidates.setdefault(wav_sha, wav)
        else:
            put_verified_entry(key, folder, entry, shared, packet_name)
        sound_banks.setdefault(bank, []).append(key)
        return key

    rooms_catalog: list[dict] = []
    clothes_catalog: list[dict] = []
    toys_catalog: list[dict] = []
    chests_catalog: list[dict] = []
    animations_catalog: dict[str, dict] = {}
    appearances_catalog: dict[str, str] = {}
    cursors_catalog: dict = {"ids": [], "houseHands": []}
    book_bitmaps: list[int] = []

    modules_by_tree = {row["tree"]: row for row in index.get("modules", ())}
    for folder in sorted(modules_by_tree):
        mod_row = modules_by_tree[folder]
        doc = json.loads(_read_tree_file(tree, f"{folder}/module.json").decode("utf-8"))
        if any(doc.get(k) != mod_row.get(k) for k in ("install", "size", "sha256")):
            raise BundleError(f"{folder}/module.json disagrees with index.json")
        shared = doc.get("shared") or {}
        entries = doc.get("entries") or []

        if folder == "program":
            for tbl in doc.get("tables") or ():
                if tbl.get("file") == TABLE_SCRIPT_COMMANDS:
                    raw_json = _read_module_file(tree, folder, TABLE_SCRIPT_COMMANDS, shared)
                    rebuilt = script_commands_bytes(raw_json)
                    if len(rebuilt) != tbl["size"] or _digest(rebuilt) != tbl["sha256"]:
                        raise BundleError("program/tables/script commands.json does not rebuild its descriptor table")
                    put("program/script commands.json", raw_json, "core",
                        source={"module": "program", "path": TABLE_SCRIPT_COMMANDS,
                                "size": tbl["size"], "sha256": tbl["sha256"]})
            has_strings = False
            seen_icons: set[str] = set()
            cursor_ids: list[int] = []
            for entry in entries:
                etype, ename, efile = entry.get("type"), entry.get("name"), entry.get("file", "")
                if etype == "OUT" and ename == "PAL":
                    put_verified_entry("program/palette", folder, entry, shared, "core")
                elif etype == "BMP":
                    put_bitmap_entry(f"program/bitmaps/{ename}", folder, entry, shared, "core")
                elif etype == 2:
                    put_bitmap_entry(f"program/bitmaps/{ename}", folder, entry, shared, "core")
                    if ename in BOOK_BITMAPS or ename == CERTIFICATE:
                        book_bitmaps.append(int(ename))
                elif etype == "STBL":
                    put_json_entry(f"program/state names/{ename}.json", folder, efile, shared, "core", kind="state names")
                elif etype == 12:
                    data = _read_module_file(tree, folder, efile, shared)
                    put(f"program/cursors/{ename}.cur", data, "core",
                        source={"module": "program", "type": 12, "name": ename, "path": efile})
                    if isinstance(ename, int):
                        cursor_ids.append(ename)
                elif etype == 1:
                    continue  # packed inside its RT_GROUP_CURSOR .cur file
                elif etype in (3, 14):
                    if efile and efile not in seen_icons:
                        seen_icons.add(efile)
                        stem_name = Path(efile).stem
                        put(f"program/icons/{stem_name}.ico", _read_module_file(tree, folder, efile, shared), "core",
                            source={"module": "program", "kind": "icons", "path": efile})
                elif etype == 4:
                    put_json_entry(f"program/menus/{ename}.json", folder, efile, shared, "core", kind="menus")
                elif etype == 5:
                    put_json_entry(f"program/dialogs/{ename}.json", folder, efile, shared, "core", kind="dialogs")
                elif etype == 9:
                    put_json_entry(f"program/accelerators/{ename}.json", folder, efile, shared, "core", kind="accelerators")
                elif etype == 6:
                    has_strings = True
                elif etype == "WAV":
                    put_sound_entry(f"sounds/program/{ename}.wav", "program", folder, entry, shared)
            if has_strings:
                raw_strings = _read_module_file(tree, folder, "strings.json", shared)
                parsed_strings = json.loads(raw_strings.decode("utf-8"))
                put("program/strings.json", raw_strings, "core",
                    source={"module": "program", "kind": "strings", "path": "strings.json"})
                if str(PLEDGE) in parsed_strings:
                    put("program/pledge", parsed_strings[str(PLEDGE)].encode("utf-8"), "core",
                        source={"module": "program", "type": 6, "string": PLEDGE, "path": "strings.json"})
            cursors_catalog["ids"] = sorted(cursor_ids)
            cursors_catalog["houseHands"] = [hid for hid in HOUSE_HANDS if hid in set(cursor_ids)]
            continue

        if folder == "library/BabyzRez":
            bhd_entries = {str(e["name"]): e for e in entries if e.get("type") == "BHD"}
            bdt_entries = {str(e["name"]): e for e in entries if e.get("type") == "BDT"}
            for model in sorted(bhd_entries):
                bhd_entry = bhd_entries[model]
                header_key = f"animations/{model}.bhd"
                header_packet = "core" if model == "BABY" else "animations/toys"
                clip_packet = "animations/BABY" if model == "BABY" else "animations/toys"
                header_bytes = put_verified_entry(header_key, folder, bhd_entry, shared, header_packet)
                balls, clip_count = _bhd_layout(model, header_bytes, bdt_entries)
                ball_counts.add(balls)
                clip_keys: list[str] = []
                for idx in range(clip_count):
                    bdt_name = f"{model}{idx}"
                    bdt_entry = bdt_entries.pop(bdt_name, None)
                    if bdt_entry is None:
                        raise BundleError(f"library/BabyzRez is missing animation clip {bdt_name}")
                    clip_key = f"animations/{model}/{idx}.bdt"
                    bdt_bytes = put_verified_entry(clip_key, folder, bdt_entry, shared, clip_packet)
                    if (len(bdt_bytes) >= 64 and struct.unpack_from("<I", bdt_bytes, 0)[0] == len(bdt_bytes)
                            and struct.unpack_from("<H", bdt_bytes, 4)[0] in (11, 14, 15)):
                        bdt_sha = _digest(bdt_bytes)
                        bdt_keys_by_digest.setdefault(bdt_sha, []).append(clip_key)
                        format_candidates.setdefault(bdt_sha, bdt_bytes)
                    clip_keys.append(clip_key)
                animations_catalog[model] = {
                    "header": header_key,
                    "balls": balls,
                    "count": clip_count,
                    "packet": clip_packet,
                    "clips": clip_keys,
                }
            if bdt_entries:
                raise BundleError(f"Unmatched BDT resources in library/BabyzRez: {', '.join(sorted(bdt_entries)[:5])}")

            put_filmstrips("library/BabyzRez", folder, entries, shared, "core")
            has_strings = False
            for entry in entries:
                etype, ename, efile = entry.get("type"), entry.get("name"), entry.get("file", "")
                if etype in ("BHD", "BDT", "FLH", "FLM"):
                    continue
                if etype == "BMP":
                    put_bitmap_entry(f"library/BabyzRez/bitmaps/{ename}.bmp", folder, entry, shared, "core")
                elif etype == 2:
                    put_bitmap_entry(f"library/BabyzRez/rt-bitmaps/{ename}.bmp", folder, entry, shared, "core")
                elif etype == "LNZ":
                    key = f"library/BabyzRez/lnz/{ename}.lnz"
                    put_verified_entry(key, folder, entry, shared, "core")
                    if str(ename) in APPEARANCES or str(ename) in ("CU", "CR", "SH"):
                        appearances_catalog[str(ename)] = key
                elif etype == "SCP":
                    put_verified_entry(f"library/BabyzRez/scripts/{ename}.scp", folder, entry, shared, "core")
                elif etype == "TXT":
                    put_verified_entry(f"library/BabyzRez/text/{ename}.txt", folder, entry, shared, "core")
                elif etype == "WAV":
                    put_sound_entry(f"sounds/BabyzRez/{ename}.wav", "BabyzRez", folder, entry, shared)
                elif etype == 6:
                    has_strings = True
                elif etype == 10 and entry.get("kind") == "load info":
                    put_json_entry("library/BabyzRez/load info.json", folder, efile, shared, "core", kind="load info")
            if has_strings:
                put_json_entry("library/BabyzRez/strings.json", folder, "strings.json", shared, "core", kind="strings")
            continue

        if folder.startswith("library/"):
            lib_name = folder.removeprefix("library/")
            bank_name = lib_name if lib_name in SOUND_LIBRARIES else slug(lib_name)
            has_strings = False
            for entry in entries:
                etype, ename = entry.get("type"), entry.get("name")
                if etype == "WAV":
                    put_sound_entry(f"sounds/{bank_name}/{ename}.wav", bank_name, folder, entry, shared)
                elif etype == 6:
                    has_strings = True
                elif etype == "TXT":
                    put_verified_entry(f"{folder}/text/{ename}.txt", folder, entry, shared, "core")
            if has_strings:
                put_json_entry(f"{folder}/strings.json", folder, "strings.json", shared, "core", kind="strings")
            continue

        if folder.startswith("rooms/"):
            room_name = folder.removeprefix("rooms/")
            rslug = _room_slug(room_name)
            prefix = f"rooms/{rslug}"
            room_packet = f"rooms/{rslug}"
            sound_bank_name = f"rooms/{rslug}"
            filmstrips = put_filmstrips(prefix, folder, entries, shared, room_packet)
            backdrop_key: str | None = None
            icon_key: str | None = None
            surface_maps: list[str] = []
            texts: list[str] = []
            room_sounds: list[str] = []
            has_strings = False
            load_info_key: str | None = None
            for entry in entries:
                etype, ename, efile = entry.get("type"), entry.get("name"), entry.get("file", "")
                if etype in ("FLH", "FLM"):
                    continue
                if etype == "BMP":
                    key = put_bitmap_entry(f"{prefix}/bitmaps/{ename}.bmp", folder, entry, shared, room_packet)
                    if str(ename).upper().startswith("ICON_"):
                        icon_key = key
                    elif backdrop_key is None:
                        backdrop_key = key
                elif etype == 2:
                    put_bitmap_entry(f"{prefix}/rt-bitmaps/{ename}.bmp", folder, entry, shared, room_packet)
                elif etype == "SRF":
                    surface_maps.append(put_json_entry(f"{prefix}/surface maps/{ename}.json", folder, efile, shared,
                                                       room_packet, kind="surface maps"))
                elif etype == "TXT":
                    tkey = f"{prefix}/text/{ename}.txt"
                    put_verified_entry(tkey, folder, entry, shared, room_packet)
                    texts.append(tkey)
                elif etype == "WAV":
                    room_sounds.append(put_sound_entry(f"sounds/rooms/{rslug}/{ename}.wav", sound_bank_name, folder, entry, shared))
                elif etype == 6:
                    has_strings = True
                elif etype == 10 and entry.get("kind") == "load info":
                    load_info_key = put_json_entry(f"{prefix}/load info.json", folder, efile, shared,
                                                   room_packet, kind="load info")
            strings_key = put_json_entry(f"{prefix}/strings.json", folder, "strings.json", shared,
                                         room_packet, kind="strings") if has_strings else None
            room_record = {
                "slug": rslug,
                "name": room_name,
                "install": mod_row["install"],
                "packet": room_packet,
                "backdrop": backdrop_key,
                "icon": icon_key,
                "surfaceMaps": surface_maps,
                "filmstrips": filmstrips,
                "texts": texts,
            }
            if strings_key:
                room_record["strings"] = strings_key
            if load_info_key:
                room_record["loadInfo"] = load_info_key
            if room_sounds:
                room_record["soundBank"] = sound_bank_name
            rooms_catalog.append(room_record)
            continue

        if folder.startswith(("clothes/", "toys/", "chests/")):
            category, mod_name = folder.split("/", 1)
            item_slug = slug(mod_name)
            prefix = f"{category}/{mod_name}"
            target_packet = "clothes" if category == "clothes" else "toys"
            filmstrips = put_filmstrips(prefix, folder, entries, shared, target_packet)
            clz_keys: list[str] = []
            lnz_keys: list[str] = []
            scp_keys: list[str] = []
            bitmaps: list[str] = []
            texts: list[str] = []
            mod_sounds: list[str] = []
            has_strings = False
            load_info_key = None
            for entry in entries:
                etype, ename, efile = entry.get("type"), entry.get("name"), entry.get("file", "")
                if etype in ("FLH", "FLM"):
                    continue
                if etype == "CLZ":
                    ckey = f"{prefix}/lnz/{ename}.clz"
                    put_verified_entry(ckey, folder, entry, shared, target_packet)
                    clz_keys.append(ckey)
                elif etype == "LNZ":
                    lkey = f"{prefix}/lnz/{ename}.lnz"
                    put_verified_entry(lkey, folder, entry, shared, target_packet)
                    lnz_keys.append(lkey)
                elif etype == "SCP":
                    skey = f"{prefix}/scripts/{ename}.scp"
                    put_verified_entry(skey, folder, entry, shared, target_packet)
                    scp_keys.append(skey)
                elif etype == "BMP":
                    bitmaps.append(put_bitmap_entry(f"{prefix}/bitmaps/{ename}.bmp", folder, entry, shared, target_packet))
                elif etype == 2:
                    bitmaps.append(put_bitmap_entry(f"{prefix}/rt-bitmaps/{ename}.bmp", folder, entry, shared, target_packet))
                elif etype == "TXT":
                    tkey = f"{prefix}/text/{ename}.txt"
                    put_verified_entry(tkey, folder, entry, shared, target_packet)
                    texts.append(tkey)
                elif etype == "WAV":
                    mod_sounds.append(put_sound_entry(f"sounds/{category}/{item_slug}/{ename}.wav", category, folder, entry, shared))
                elif etype == 6:
                    has_strings = True
                elif etype == 10 and entry.get("kind") == "load info":
                    load_info_key = put_json_entry(f"{prefix}/load info.json", folder, efile, shared,
                                                   target_packet, kind="load info")
            strings_key = put_json_entry(f"{prefix}/strings.json", folder, "strings.json", shared,
                                         target_packet, kind="strings") if has_strings else None
            catalog_entry: dict = {
                "slug": item_slug,
                "name": mod_name,
                "install": mod_row["install"],
                "packet": target_packet,
                "filmstrips": filmstrips,
            }
            if clz_keys:
                catalog_entry["clz"] = clz_keys
            if lnz_keys:
                catalog_entry["lnz"] = lnz_keys
            if scp_keys:
                catalog_entry["scripts"] = scp_keys
            if bitmaps:
                catalog_entry["bitmaps"] = bitmaps
            if texts:
                catalog_entry["texts"] = texts
            if load_info_key:
                catalog_entry["loadInfo"] = load_info_key
            if strings_key:
                catalog_entry["strings"] = strings_key
            if mod_sounds:
                catalog_entry["soundBank"] = category
                catalog_entry["sounds"] = mod_sounds
            if category == "clothes":
                clothes_catalog.append(catalog_entry)
            elif category == "toys":
                toys_catalog.append(catalog_entry)
            else:
                chests_catalog.append(catalog_entry)
            continue

        raise BundleError(f"Unsupported Babyz module path in index.json: {folder}")

    songs_catalog: list[dict] = []
    songs_dir = Path(songs) if songs is not None else None
    for row in index.get("files", ()):
        rel = row["tree"]
        data = _read_tree_file(tree, row.get("storedAt", rel))
        if "picture" in row:
            put_picture(rel, data, row["picture"], "core",
                        source={"install": row["install"], "size": row["size"], "sha256": row["sha256"]})
            continue
        if "sound" in row:
            sound_meta, packed = _sound_package(row["sound"], data)
            put(rel, packed, "sounds/files", sound=sound_meta,
                source={"install": row["install"], "size": row["size"], "sha256": row["sha256"]})
            sound_banks.setdefault("files", []).append(rel)
            continue
        if len(data) != row["size"] or _digest(data) != row["sha256"]:
            raise BundleError(f"{rel} differs from its recorded bytes")
        put(rel, data, "core", source={"install": row["install"], "origin": row.get("origin", "installation")})
        if rel.startswith("songs/") and rel.lower().endswith(".mid"):
            song_name = Path(rel).stem
            song_slug = slug(song_name)
            song_entry: dict = {"slug": song_slug, "name": song_name, "midi": rel}
            if songs_dir is not None:
                rendered_flac = songs_dir / f"{song_name}.flac"
                rendered_wav = songs_dir / f"{song_name}.wav"
                if rendered_flac.is_file():
                    audio_key = f"sounds/records/{song_slug}.flac"
                    put(audio_key, rendered_flac.read_bytes(), "sounds/records")
                    sound_banks.setdefault("records", []).append(audio_key)
                    song_entry["audio"] = audio_key
                elif rendered_wav.is_file():
                    wav = rendered_wav.read_bytes()
                    audio_key = f"sounds/records/{song_slug}.wav"
                    put(audio_key, wav, "sounds/records")
                    if packs_pcm(wav) and len(wav) >= 180:
                        wav_sha = _digest(wav)
                        pcm_keys_by_digest.setdefault(wav_sha, []).append(audio_key)
                        format_candidates.setdefault(wav_sha, wav)
                    sound_banks.setdefault("records", []).append(audio_key)
                    song_entry["audio"] = audio_key
            songs_catalog.append(song_entry)

    if formats_bridge and format_candidates:
        converted = _converted_packages(format_candidates, ball_counts)
        for digest_hex, (kind, packed_body) in converted.items():
            packed_sha = _digest(packed_body)
            blobs[packed_sha + ".bin"] = packed_body
            if kind == 2:
                for key in pcm_keys_by_digest.get(digest_hex, ()):
                    old = files[key]
                    files[key] = {**old, "file": packed_sha + ".bin", "size": len(packed_body), "sha256": packed_sha,
                                  "sound": {"size": old["size"], "sha256": old["sha256"]}}
            elif kind == 3:
                for key in bdt_keys_by_digest.get(digest_hex, ()):
                    old = files[key]
                    files[key] = {**old, "file": packed_sha + ".bin", "size": len(packed_body), "sha256": packed_sha,
                                  "animation": {"size": old["size"], "sha256": old["sha256"]}}
        referenced = {row["file"] for row in files.values()}
        for stale in [filename for filename in blobs if filename not in referenced]:
            del blobs[stale]

    rooms_catalog.sort(key=lambda r: (ROOM_ORDER.index(r["slug"]) if r["slug"] in ROOM_ORDER else len(ROOM_ORDER), r["slug"]))
    clothes_catalog.sort(key=lambda c: c["name"])
    toys_catalog.sort(key=lambda t: t["name"])
    chests_catalog.sort(key=lambda c: c["name"])
    songs_catalog.sort(key=lambda s: s["name"].upper())

    packed = _pack(files, blobs, assignments) if packets else {}
    sound_banks_catalog = {
        bank: {
            **({"packet": f"sounds/{bank}"} if f"sounds/{bank}" in packed else {}),
            "sounds": sorted(keys),
        }
        for bank, keys in sorted(sound_banks.items())
    }
    ui_strips = [f"library/BabyzRez/filmstrips/{stem}" for stem in UI_FILMSTRIPS
                 if f"library/BabyzRez/filmstrips/{stem}.flm" in files]

    manifest = {
        "format": FORMAT,
        **({"packets": packed} if packed else {}),
        "rooms": rooms_catalog,
        "clothes": clothes_catalog,
        "toys": toys_catalog,
        "chests": chests_catalog,
        "animations": animations_catalog,
        "appearances": appearances_catalog,
        "soundBanks": sound_banks_catalog,
        "songs": songs_catalog,
        "cursors": cursors_catalog,
        "ui": {
            "filmstrips": ui_strips,
            "bookBitmaps": sorted(set(book_bitmaps)),
            **({"babyMaster": "library/BabyzRez/lnz/BABYMASTER.lnz"}
               if "library/BabyzRez/lnz/BABYMASTER.lnz" in files else {}),
            **({"babyScript": "library/BabyzRez/scripts/BABY.scp"}
               if "library/BabyzRez/scripts/BABY.scp" in files else {}),
            **({"adoption": "adoption/baby.txt"} if "adoption/baby.txt" in files else {}),
            **({"scriptCommands": "program/script commands.json"}
               if "program/script commands.json" in files else {}),
            **({"pledge": "program/pledge"} if "program/pledge" in files else {}),
            **({"palette": "program/palette"} if "program/palette" in files else {}),
        },
        "files": dict(sorted(files.items())),
    }

    if out.exists():
        manifest_file = out / "manifest.json"
        if any(out.iterdir()):
            if not manifest_file.is_file():
                raise BundleError(f"Choose a clean Babyz bundle output directory: {out}")
            previous = json.loads(manifest_file.read_text(encoding="utf-8"))
            if previous.get("format") != FORMAT:
                raise BundleError(f"Refusing to overwrite non-Babyz bundle directory: {out}")
            for entry in out.iterdir():
                if entry.is_symlink() or not entry.is_file() or (
                        entry.name != "manifest.json" and not re.fullmatch(r"[0-9a-f]{64}\.bin", entry.name)):
                    raise BundleError(f"Unexpected file in Babyz bundle output directory: {entry}")
            wanted = {*blobs, "manifest.json"}
            for entry in list(out.iterdir()):
                if entry.name not in wanted:
                    entry.unlink()
    out.mkdir(parents=True, exist_ok=True)
    for name, body in sorted(blobs.items()):
        write(out / name, body)
    write(out / "manifest.json", (json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode("utf-8"))
    return manifest
