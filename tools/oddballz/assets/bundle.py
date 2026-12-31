"""The Oddballz bundle: what the Oddballz page loads (web/oddballz/bundle.js), written from resources/oddballz/.

    python -m tools.oddballz.assets bundle        ->  build/resources/oddballz/bundle/

manifest.json (FORMAT) lists every item by name; an item is one content-addressed file, <SHA-256>.bin:
- a picture (a filmstrip's sheet, a playpen background) travels as a package of web/shared/browser-picture-jxl.js: the
  tree's JPEG XL stream with its recipe ("picture": the size and SHA-256 of the bitmap it rebuilds). A filmstrip's row
  also names the size and SHA-256 of its FLM frames ("frames"), which the page cuts out of the sheet with the frame
  table and checks. No bitmap and no FLM bytes are written here: the page rebuilds them in memory.
- a PCM sound (a WAV resource, a Pop Box song) travels as a sound package of web/shared/browser-sound-flac.js where that
  is smaller (sound_packages): its row then has "sound", the size and SHA-256 of the WAV file the page rebuilds, and
  the WAV's bytes are not written. A sound whose package is not smaller travels as it is, with no "sound".
- a voice (cat-waves/<CODE>/voice, cat-waves/common; _voice_item) is the rest of what a creature's sound list names,
  many sounds joined in one item that the page reads when that egg is taken out: its row has "voice" (how many
  sounds, their WAV bytes in all), and the item starts with its own list of them.
- the help (help/oddballz-help.json) is the help file converted for the Help viewer both games share, each picture
  the package of the tree's JPEG XL picture of it (_help_packet); the help file itself does not travel.
- everything else (frame tables, the palette's text) travels as it is.
"eggs" lists the eggs of the crate, each with its TAG (name, tray and slot, counted from 1 as the TAG does) and its
filmstrip: the seven of the retail disk and then, in the playpen that is served (include_food), the six downloadable
ones (DOWNLOADED), so all thirteen of the project's tree; they come from the tree's catalogue (index.json
"creatures"). There is no choice of eggs and nothing to install afterwards. Without include_food (the bundle of the
earlier milestones, which only tests build) the crate is the retail seven, as it was. "playpens" lists the playpen
backgrounds.
"creature" names what the
playpen's creature is drawn and moved from (milestone 4: Walret standing; milestone 5: animated by its scripts): its
LNZ and the default one at their padded length (the program reads a resource so; the row's "resource" is the tree's
record of the true bytes), the animations' header, its egg's script library and every animation of the header's set
(creature/animations: the BDTs one after another in the header's order, each from the library that holds it; the
row's "parts" are the tree's records of each), and its texture as a picture; the default LNZ, the header and the
animations serve every creature. "hatchable" lists the creatures that hatch (every egg of "eggs"), each with its LNZ
(padded),
its egg's script library (creatures/<code>/...) and the textures it names; "cursors" the program's cursor resources by
number, the item "cursors" their .cur files one after another ("parts": the size and SHA-256 of each). The server sends
the folder only when the game chooser is on (server/shared/server.py).

With packets (the command line; _pack) the many small items every start reads do not travel one by one: they lie in a
few packets, one for each egg and one for the shared start set, each a byte file in Petz 5's packet form
(tools/petz/bundle_jxl.py form, read by web/shared/browser-packet-form.js). "packets" lists them ({file, size, sha256,
bytes}); a packed item's row has "packet" and "offset" and no "file", and its size and SHA-256 are of the bytes the
page gets (the bitmap, the WAV file, the resource), which the page checks when it cuts the item out.
"""

from __future__ import annotations

import base64
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile

from server.oddballz.help import HELP_FILE, HELP_ITEM, HELP_TREE, convert_oddballz_help
from server.oddballz.win16 import dialog_bytes, strings_bytes
from server.petz.assets import AssetError

from tools.petz.assets.pictures import expand, palettes
from tools.petz.assets.kinds import filmstrips as filmstrip_kind, scripts as script_kind, state_names
from tools.petz.bundle_jxl import FORMATS_BRIDGE, form, package
from tools.oddballz.assets.tree import BUILD_ROOT, TREE_ROOT, TreeError
from tools.oddballz.assets import module as ne_module

FORMAT = "oddballz-bundle-v1"
BUNDLE_ROOT = BUILD_ROOT / "bundle"
FILMSTRIPS = (
    ("common/base", ("PLAY", "SHLF", "FUNL", "RGUN", "VIEW", "MOLE")),
    ("common/retail", ("BALL", "FOOD", "MAGN", "JACK", "WIND", "FIRE", "DROP")),
)
# The seven retail eggs in the first-start crate, in tray order.
# Each carries its LNZ (padded), its egg's script library and the textures its [Texture List] names.
HATCHABLE = ("HK", "QP", "AN", "WA", "DI", "AE", "LP")
# The six downloadable eggs, in tray order: in the served playpen (include_food) those the tree holds join the crate
# after the retail seven (the project's tree holds all six). Unlike a retail egg, each brings its textures in its own
# ODD (textureOverrides), and Jester its own animation header and clips.
DOWNLOADED = ("NV", "JE", "SM", "PF", "DA", "GZ")
PALETTE = ("common/base", "text/PAL.out")
# The creature of milestones 4 and 5 (the port's choice): Walret, the Starter Kit's creature; it stands at frame 0 of
# animation 1 of the shared ODD set before its first script; the texture its [Texture List] names.
CREATURE = {"egg": "WALRET", "code": "WA", "animation": 1, "frame": 0, "textures": ("HAIR10",)}
# The libraries the shared ODD animations are in (each in one of them).
ANIMATION_LIBRARIES = ("common/base", "common/retail")
# Items that stay one file each when the start's items are packed (_pack): the four originals the image's check asks
# for by their own SHA-256 (deploy/check_oddballz_image.py), the animation set (one large item already), the cursors
# (a touch-only device reads them later, if at all), the two items of the earlier single creature (unused), and
# everything the page reads on demand (ON_DEMAND; a voice is told by its row). An egg's own items (EGG_ITEM: its code)
# go to its packet, everything else to the shared start packet.
WHOLE = ("creature/header", "creature/animations", "creature/lnz", "creature/scripts", "food/scripts", "brain/defaults", "cursors")
ON_DEMAND = re.compile(r"(?:help|about|startup|egg-info|playpens|program|photo)/|filmstrips/PLAY\.")
# The Photo window's pictures, which both games show (the postcards' pictures and the camera's, kept as shared assets
# in a shared folder). They are bitmap resources of Petz 5's program, kept once in
# the tracked trees, in PHOTO_TREE (resources/shared/photo/<number>.jxl): the Petz asset tool writes them there with
# index.json, the record of what each is and the recipe that rebuilds its bitmap, and rebuilds the original program
# from the same files (tools/petz/assets/tree.py OUTSIDE), so this tool needs no Petz 5 tree. The bundle carries
# each as a picture item of its own, read on demand: the camera picture of the Photo window's left box (234, Petz 5's
# photo dialog control 0x51e), the Postcards window's picture (233) and its four postcards in the window's order (230,
# 229, 227, 228: Petz 5's word table 63b478).
PHOTO_TREE = TREE_ROOT.parent / "shared" / "photo"
PHOTO_PICTURES = (("photo/camera", 234), ("photo/postcard-window", 233), ("photo/postcards/1", 230), ("photo/postcards/2", 229),
                  ("photo/postcards/3", 227), ("photo/postcards/4", 228))
EGG_ITEM = re.compile(r"(?:eggs|creatures|cat-waves|cat-sounds|egg-tips|brain/eggs|transforms(?:/textures)?)/([A-Z0-9]{1,8})(?:[/.]|$)")


def _bhd_balls(header: bytes) -> int | None:
    if len(header) >= 3830 and struct.unpack_from("<HHH", header, 0) == (3830, 14, 11):
        balls = struct.unpack_from("<H", header, 6)[0]
        if 1 <= balls <= 350:
            return balls
    return None


def _pack(files: dict, blobs: dict, codes: set, animations: dict[str, bytes] | None = None) -> dict:
    """Move the start's items into packets: the manifest's "packets" ({name: {file, size, sha256, bytes}}).

    A packet's byte file is its items one after another, each as the page reads it: an item that travels as a picture,
    sound or animation package is a place of the form (kind 0, 2 or 3) holding that package, the size and SHA-256 of
    what it rebuilds being the place's; any other item lies there as it is. Items of equal bytes share their place. The
    file is Petz 5's form of that byte file (tools/petz/bundle_jxl.py form), or the byte file itself when no item is a
    package ("bytes" is then absent). files' rows and blobs are changed in place: a packed row loses "file" and
    "sound" and names its packet and offset, and a file no row names any more is dropped."""
    groups = {}
    for key in sorted(files):
        if key in WHOLE or "voice" in files[key] or ON_DEMAND.match(key):
            continue
        egg = EGG_ITEM.match(key)
        groups.setdefault(f"eggs/{egg[1]}" if egg and egg[1] in codes else "start", []).append(key)
    packets = {}
    for name, keys in groups.items():
        data, places, packages, laid = bytearray(), [], {}, {}
        for key in keys:
            row = files[key]
            given = row.get("picture") or row.get("sound") or row
            identity = (given["size"], given["sha256"])
            if identity not in laid:
                laid[identity] = len(data)
                if given is row:
                    raw = blobs[row["file"]]
                    if animations and row["sha256"] in animations:
                        places.append((len(data), row["size"], row["sha256"]))
                        packages[row["sha256"]] = (3, animations[row["sha256"]])
                        data += bytes(row["size"])
                    elif animations and "parts" in row:
                        at = 0
                        for part in row["parts"]:
                            step = part["size"]
                            if part["sha256"] in animations:
                                places.append((len(data), step, part["sha256"]))
                                packages[part["sha256"]] = (3, animations[part["sha256"]])
                                data += bytes(step)
                            else:
                                data += raw[at:at + step]
                            at += step
                        data += raw[at:]
                    else:
                        data += raw
                else:
                    places.append((len(data), given["size"], given["sha256"]))
                    packages[given["sha256"]] = (0 if "picture" in row else 2, blobs[row["file"]])
                    data += bytes(given["size"])
            files[key] = {**{field: value for field, value in row.items() if field not in ("file", "sound")},
                          "packet": name, "offset": laid[identity], "size": given["size"], "sha256": given["sha256"]}
        made = form(bytes(data), places, {}, packages) if places else bytes(data)
        digest = sha256(made).hexdigest()
        blobs[digest + ".bin"] = made
        packets[name] = {"file": digest + ".bin", "size": len(made), "sha256": digest, **({"bytes": len(data)} if places else {})}
    named = {row["file"] for row in (*files.values(), *packets.values()) if "file" in row}
    for stale in [name for name in blobs if name not in named]:
        del blobs[stale]
    return packets


def format_packages(waves: dict[str, bytes], animations: dict[str, bytes] | None = None,
                    balls: list[int] | tuple[int, ...] = ()) -> tuple[dict[str, bytes], dict[str, bytes]]:
    """({name: sound package}, {name: animation package}) for RIFF/WAVE and version 11 BDT candidates.

    Node makes both kinds in one pass with the browser's own modules through tools/petz/bundle_formats.mjs, answering
    a package only where it unpacks byte for byte to the input and is smaller after brotli (quality 5) than the raw
    bytes after the same brotli. Node is started only when a RIFF/WAVE or version 11 BDT candidate is present."""
    wave_names = [name for name, data in waves.items() if data[:4] == b"RIFF" and data[8:12] == b"WAVE"]
    anim_items = animations or {}
    ball_counts = sorted({count for count in balls if 1 <= count <= 350}, reverse=True)
    anim_names = [name for name, data in anim_items.items()
                  if ball_counts and len(data) >= 7 and struct.unpack_from("<IH", data, 0) == (len(data), 11)]
    if not wave_names and not anim_names:
        return {}, {}
    node = shutil.which("node")
    if node is None:
        raise TreeError("The bundle's converted packages need Node.js (tools/petz/bundle_formats.mjs); install Node.js")
    with tempfile.TemporaryDirectory(prefix="oddballz-bundle-formats-") as temp:
        source, ranges, at = Path(temp) / "formats.bin", [], 0
        for name in wave_names:
            ranges.append([at, len(waves[name])])
            at += len(waves[name])
        for name in anim_names:
            ranges.append([at, len(anim_items[name])])
            at += len(anim_items[name])
        source.write_bytes(b"".join([*(waves[name] for name in wave_names), *(anim_items[name] for name in anim_names)]))
        job = Path(temp) / "job.json"
        job.write_text(json.dumps({"balls": ball_counts, "tasks": [{"file": str(source), "out": str(source) + ".packages", "ranges": ranges}]}), encoding="utf-8")
        done = subprocess.run([node, str(FORMATS_BRIDGE), str(job)], capture_output=True)
        if done.returncode:
            raise TreeError(f"tools/petz/bundle_formats.mjs failed: {done.stderr.decode('utf-8', 'replace').strip()[-400:]}")
        packed, made_waves, made_anims = Path(str(source) + ".packages").read_bytes(), {}, {}
        for index, kind, start, size in json.loads(done.stdout)["results"][0]:
            data = packed[start:start + size]
            if index < len(wave_names):
                if kind != 2 or len(data) != size or data[:4] != b"PZSF":
                    raise TreeError(f"tools/petz/bundle_formats.mjs answered no sound package for {wave_names[index]}")
                made_waves[wave_names[index]] = data
            else:
                name = anim_names[index - len(wave_names)]
                if kind != 3 or len(data) != size or data[:4] != b"PZAN":
                    raise TreeError(f"tools/petz/bundle_formats.mjs answered no animation package for {name}")
                made_anims[name] = data
    return made_waves, made_anims


def sound_packages(waves: dict[str, bytes]) -> dict[str, bytes]:
    """{name: sound package} for those of waves ({name: a file's bytes}) that travel as one."""
    return format_packages(waves)[0]


def _module(tree: Path, folder: str) -> dict:
    return {entry["file"]: entry for entry in json.loads((tree / folder / "module.json").read_text(encoding="utf-8"))["entries"] if "file" in entry}


def _egg_wave_stems(code: str, table: bytes, slots, pattern: str) -> list[str]:
    lines = table.decode('latin-1').splitlines()
    names = []
    for sound_id in slots:
        filename = lines[sound_id + 1].strip() if len(lines) > sound_id + 1 else ''
        match = re.fullmatch(rf'PTZFILES\\ODD\\{code}\\SOUNDS\\({code}_{pattern})\.WAV', filename, re.I)
        if not match:
            raise TreeError(f'{code}_SND slot {sound_id} has no matching egg Wave')
        stem = match[1].upper()
        if stem not in names:
            names.append(stem)
    return names


def _grub_meal_wave_stems(code: str, table: bytes) -> list[str]:
    # Action 719: one variation bites with 168..171, both swallow with
    # 131/132/133/275. Only 168..171 and 275 can refer to the egg's module.
    rows = table.decode('latin-1').splitlines()
    stems = []
    for slot in (168, 169, 170, 171, 275):
        name = rows[slot + 1].strip().upper() if len(rows) > slot + 1 else ''
        if re.fullmatch(r'SOUNDS\\(?:EATG[5-8]|EATS[78]|SWAL[2-4])\.WAV', name):
            continue
        match = re.fullmatch(rf'PTZFILES\\ODD\\{code}\\SOUNDS\\({code}_(?:EAT[GS]|SWAL)\d)\.WAV', name)
        if not match:
            raise TreeError(f'{code}_SND slot {slot} has no matching Grub meal Wave')
        stems.append(match[1])
    return stems


def _hatch_wave_stems(code: str, table: bytes) -> list[str]:
    # Both age-zero action 1020 variants call 720, whose soundPlay2 selects 180 or 181.
    return _egg_wave_stems(code, table, (180, 181), r'EGOT[12]')


def _zott_recall_wave_stems(table: bytes) -> list[str]:
    # AN.scp 997/0 requests 220/221. Variants 1 and 2 call 985/984,
    # which request 287/288/289 from the selected Cat's sound table.
    return (_egg_wave_stems('AN', table, (220, 221), r'ODDD[12]')
            + _egg_wave_stems('AN', table, (287, 288, 289), r'XTRA[345]'))


def _tray_wave_stems(code: str, table: bytes, entries: dict) -> list[str]:
    stems = _egg_wave_stems(code, table, (176, 177), r'EGGG[123]')
    stems.extend(_egg_wave_stems(code, table, range(214, 220), r'LAFF[1-9]'))
    # Grinnz's original table names GZ_LAFF5 at 218, but its ODD contains
    # no such Wave. Preserve the table and its silent failed open. A declared
    # resource still goes through normal identity, size and hash validation.
    if code == 'GZ' and not any(path.lower() == 'sounds/gz_laff5.wav' for path in entries):
        stems = [stem for stem in stems if stem != 'GZ_LAFF5']
    return stems


def _table_wave_stems(table: bytes, slots: set[int] | None = None) -> list[str]:
    """The base names of the sound files a sound list names (upper case, in its order, each once). 1018:07b1 reads the
    rows up to the first empty line; 1020:14fc finds a row's file by its base name, whatever folder the row gives."""
    stems = []
    for slot, line in enumerate(table.decode('latin-1').split('\n')[1:]):
        words = line.split()
        if not words:
            break
        if slots is not None and slot not in slots:
            continue
        match = re.fullmatch(r'(?:.*[\\/])?([A-Za-z0-9_]{1,8})\.WAV', words[0], re.I)
        if match and match[1].upper() not in stems:
            stems.append(match[1].upper())
    return stems


def _voice_item(rows: list[tuple[str, str, dict, bytes]], packages: dict[str, bytes]) -> bytes:
    """A voice: rows are (name, the module's folder, the tree's record, the WAV file), packages {SHA-256 of a WAV: its
    sound package}. The item is a 32-bit little-endian length, that many bytes of JSON ({"waves": [{"name", "module",
    "size", "packed", "wave": {"size", "sha256"}}]}), then each sound in the list's order, "size" bytes: its package
    ("packed": true) or the WAV file itself; "wave" is the size and SHA-256 of the WAV file. The manifest names the item
    by the SHA-256 of all of it, so the list needs no rows of its own there."""
    listed, bodies = [], []
    for name, folder, entry, data in rows:
        body = packages.get(entry['sha256'], data)
        listed.append({'name': name, 'module': folder, 'size': len(body), 'packed': entry['sha256'] in packages,
                       'wave': {'size': entry['size'], 'sha256': entry['sha256']}})
        bodies.append(body)
    head = json.dumps({'waves': listed}, separators=(',', ':'), sort_keys=True).encode('utf-8')
    return struct.pack('<I', len(head)) + head + b''.join(bodies)


def _singing_wave_stems(code: str, table: bytes) -> list[str]:
    # Local 86 selects layer 764 or 870..878. Their retail soundPlay verbs use exactly 254..262.
    return _egg_wave_stems(code, table, range(254, 263), r'[A-Z0-9_]{1,5}')


def _texture_stems(lnz: bytes) -> list[str]:
    """The texture files an LNZ's [Texture List] names (the first section of that name, up to its first empty line),
    as the stems of art/textures (\\art\\textures\\hair10.bmp is HAIR10), in order, each once."""
    lines = lnz.decode("latin-1").split("\n")
    start = next((i for i, line in enumerate(lines) if line.startswith("[Texture List]")), None)
    stems: list[str] = []
    if start is None:
        return stems
    for line in lines[start + 1:]:
        text = line.split(";")[0].strip()
        if not text:
            break
        name = text.split()[0]
        stem = name.replace("/", "\\").split("\\")[-1].rsplit(".", 1)[0].upper()
        if stem not in stems:
            stems.append(stem)
    return stems


def _little_one(lnz: bytes) -> str | None:
    #1058:28fb reads only the first line after the first exact section, as %s.
    lines = lnz.decode('latin-1').split('\n')
    at = next((i for i, line in enumerate(lines) if line.startswith('[Little one]')), None)
    words = lines[at + 1].split() if at is not None and at + 1 < len(lines) else []
    return words[0] if words else None


def _startup_template(folder, entries, number, caption, put, key):
    path = f'dialogs/{number} {caption}.json'
    entry = entries.get(path, {})
    if (entry.get('type'), entry.get('name'), entry.get('kind')) != (5, number, 'dialogs'):
        raise TreeError(f'Missing retail {caption} dialog {number}')
    template = (folder / path).read_bytes()
    original = dialog_bytes(json.loads(template))
    if len(original) != entry['size'] or sha256(original).hexdigest() != entry['sha256']:
        raise TreeError(f'{caption} dialog differs from the original retail resource')
    put(key, template, source={'module': 'startup/retail', 'type': 5, 'name': number,
        'path': path, 'size': entry['size'], 'sha256': entry['sha256']})


def _startup_resources(tree, program_entries, put, picture):
    folder = tree / 'startup/retail'
    if not (folder / 'module.json').is_file():
        return
    entries = _module(tree, 'startup/retail')
    _startup_template(folder, entries, 2005, 'How To Order', put, 'startup/retail/order')
    if not (folder / 'strings.json').is_file():
        return
    # Command 101 passes mode 2: 11b8:1dea reads the page list from DLL string 1004.
    table = json.loads((folder / 'strings.json').read_text(encoding='utf-8'))
    block = strings_bytes([table.get(str(n), '') for n in range(992, 1008)])
    entry = entries['strings.json']
    if (entry['type'], entry['name'], len(block), sha256(block).hexdigest()) != (6, 63, entry['size'], entry['sha256']):
        raise TreeError('Retail startup strings differ from the original resource')
    put('startup/retail/strings/63', block, resource={'size':entry['size'],'sha256':entry['sha256']},
        source={'module':'startup/retail','type':6,'name':63,'path':'strings.json'})
    for number, caption in enumerate(('Welcome to Oddballz', 'Oddballz Characters', 'Oddballz Toys', 'Catz and Dogz'), 2001):
        _startup_template(folder, entries, number, caption, put, f'startup/retail/dialogs/{number}')
    # WM_PAINT (11b8:227c..22ed) searches the startup DLL and then ODDBALLZ.WAD.
    # This retail DLL contains no RT_BITMAPs. Picture recipes reconstruct a BMP header + the original DIB.
    for number in (2000, 2100, 2200, 2300, 2301):
        _program_bitmap(tree, program_entries, picture, f'startup/retail/art/{number}', number)


def _program_bitmap(tree, entries, picture, key, number):
    path = f'bitmaps/{number}.jxl'
    found = [row for row in entries if (row.get('type'), row.get('name'), row.get('file')) == (2, number, path)]
    if len(found) != 1 or found[0].get('picture', {}).get('size') != found[0]['size'] + 14:
        raise TreeError(f'Missing retail bitmap {number}')
    entry = found[0]
    picture(key, tree / 'program' / path, entry['picture'],
            source={'module':'program','type':2,'name':number,'path':path,'size':entry['size'],'sha256':entry['sha256']})


def _help_packet(tree: Path, row: dict, data: bytes, table: dict) -> bytes:
    """The help as the page reads it (web/oddballz/bundle.js loadOddballzHelp): the help file converted
    (server/oddballz/help.py), each picture's BMP ("data") given way to the package of the tree's picture recorded for
    it in the help file's row ("jxl", base64; extract.py help_pictures), as in Petz 5's help packet
    (tools/petz/bundle_jxl.py help_pictures). The page rebuilds each BMP and checks its SHA-256."""
    try:
        value = convert_oddballz_help(data)
    except AssetError as error:
        raise TreeError(f'The Oddballz Help file does not convert ({error})') from error
    held = {item['sha256']: item for item in row.get('pictures', ())}
    for picture in value['bitmaps']:
        bitmap = base64.b64decode(picture.pop('data'), validate=True)
        item = held.get(sha256(bitmap).hexdigest())
        if item is None or not (tree / item['file']).is_file():
            raise TreeError(f"The tree holds no picture of the help's {picture['name']}: python -m tools.oddballz.assets "
                            "pictures --jxl-tools DIR stores them")
        picture['jxl'] = base64.b64encode(package(expand(item['picture'], table), (tree / item['file']).read_bytes())).decode('ascii')
    return json.dumps(value, separators=(',', ':')).encode('utf-8')


def _photo_pictures(tree: Path) -> list:
    """[(item name, resource number, the picture's file, its recipe, where Petz 5's program has it)] of PHOTO_PICTURES
    in their folder (tree), by the record the Petz asset tool writes beside them (index.json). Each is a 24-bit bitmap
    resource: its recipe rebuilds the resource behind a BMP file header."""
    if not (tree / "index.json").is_file():
        raise TreeError(f"{tree} is not the folder the Photo window's pictures come from (no index.json)")
    rows, found = json.loads((tree / "index.json").read_text(encoding="utf-8")).get("files", []), []
    for key, number in PHOTO_PICTURES:
        row = next((row for row in rows if (row.get("module"), row.get("type"), row.get("name")) == ("program", 2, number)), {})
        record = row.get("picture")
        if (not isinstance(record, dict) or record.get("bits") != 24 or record.get("size") != row.get("size", 0) + 14
                or not (tree / str(row.get("file"))).is_file()):
            raise TreeError(f"{tree} has no program bitmap {number} for the Photo window")
        found.append((key, number, tree / row["file"], record, row["path"]))
    return found


def bundle(tree: Path = TREE_ROOT, out: Path = BUNDLE_ROOT, *, include_food: bool = False, packets: bool = False,
           photo_tree: Path | None = None) -> dict:
    """Write the bundle; the manifest. packets: the start's items travel in packets (_pack), as the command line
    writes them; without it every item is one file. photo_tree: the folder the Photo window's pictures come from
    (PHOTO_PICTURES; the command line names PHOTO_TREE); without it the bundle has none of them."""
    tree, out = Path(tree), Path(out)
    if not (tree / "index.json").is_file():
        raise TreeError(f"{tree} is not an Oddballz asset tree (no index.json)")
    photo_pictures = _photo_pictures(Path(photo_tree)) if photo_tree is not None else []  # refused before anything is built
    table, files, blobs, sounds, voices = palettes(tree), {}, {}, [], {}
    bhd_balls, bdt_blobs = set(), {}

    def put(name: str, data: bytes, **more) -> None:
        digest = sha256(data).hexdigest()
        blobs[digest + ".bin"] = data
        files[name] = {"file": digest + ".bin", "size": len(data), "sha256": digest, **more}

    def picture(name: str, path: Path, record: dict, **more) -> None:
        recipe = expand(record, table)
        put(name, package(recipe, path.read_bytes()), picture={"size": recipe["size"], "sha256": recipe["sha256"]}, **more)

    def module_bitmap(key, folder, stem, entry):
        path = f'bitmaps/{stem}.jxl'
        recipe = entry.get('picture', {})
        if (entry.get('type'), entry.get('name'), entry.get('size'), entry.get('sha256')) != ('BMP', stem, recipe.get('size'), recipe.get('sha256')):
            raise TreeError(f'Invalid bitmap record {folder}/{path}')
        if key not in files:
            picture(key, tree / folder / path, recipe, source={'module': folder, 'type': 'BMP', 'name': stem, 'path': path})

    def filmstrip(name: str, folder: str, stem: str) -> None:
        entries = _module(tree, folder)
        flh_entry = entries.get(f"filmstrips/{stem}.json") or entries.get(f"filmstrips/{stem}.flh")
        if flh_entry is None or f"filmstrips/{stem}.jxl" not in entries:
            raise TreeError(f"{folder} has no filmstrip {stem}")
        sheet = entries[f"filmstrips/{stem}.jxl"]
        flh_raw = (tree / folder / flh_entry["file"]).read_bytes()
        if flh_entry["file"].endswith(".json"):
            try:
                flh_data = filmstrip_kind.encode_flh(json.loads(flh_raw))
            except (ValueError, KeyError, TypeError) as exc:
                raise TreeError(f"{folder}/{flh_entry['file']} is not a valid FLH JSON table: {exc}") from exc
        else:
            flh_data = flh_raw
        if len(flh_data) != flh_entry["size"] or sha256(flh_data).hexdigest() != flh_entry["sha256"]:
            raise TreeError(f"{folder}/{flh_entry['file']} is not the file its record names")
        put(f"{name}.flh", flh_data)
        picture(f"{name}.flm", tree / folder / sheet["file"], sheet["picture"], frames={"size": sheet["size"], "sha256": sheet["sha256"]})

    index = json.loads((tree / "index.json").read_text(encoding="utf-8"))
    #A newly imported recognized program may carry the fixed native data
    #packet. The existing resource-only tree stays valid without it.
    program_path = tree / 'program/module.json'
    program = json.loads(program_path.read_text(encoding='utf-8')) if program_path.is_file() else {}
    # RT_STRING packs sixteen length-prefixed ANSI strings per numbered block.
    tip_table = tree / 'program/strings.json'
    program_entries = program.get('entries', [])
    if tip_table.is_file() or any(e.get('kind') == 'strings' for e in program_entries):
        if not tip_table.is_file():
            raise TreeError('program has no TextTips strings.json')
        table_values = json.loads(tip_table.read_text(encoding='utf-8'))
        blocks = {}
        numbers = list(range(564, 571))
        info_blocks = {441, 442, 444, 445, 447, 582}  # 7055..7057, 7100..7105, 7150, 9311
        popup_blocks = (583, 588, 589)  # Type 31 also uses the shared Egg Info block 582.
        about_blocks = range(88, 96)  # AboutDlgProc loads 1400..1510, stopping at empty 1511.
        form_blocks = range(576, 580)
        if include_food or all(any(e.get('type') == 6 and e.get('name') == n for e in program_entries) for n in form_blocks):
            numbers.extend(form_blocks)
        if include_food:
            numbers.extend(sorted(info_blocks))
            if any(e.get('type') == 6 and e.get('name') in popup_blocks for e in program_entries):
                numbers.extend(popup_blocks)
            if any(e.get('type') == 6 and e.get('name') in about_blocks for e in program_entries):
                numbers.extend(about_blocks)
        elif {582, *popup_blocks}.issubset({e.get('name') for e in program_entries if e.get('type') == 6}):
            numbers.extend((582, *popup_blocks))
        for number in numbers:
            matches = [e for e in program_entries if e.get('type') == 6 and e.get('name') == number
                       and e.get('file') == 'strings.json' and e.get('kind') == 'strings']
            if len(matches) != 1:
                raise TreeError(f'program has no unique RT_STRING block {number}')
            blocks[number] = matches[0]
        for number, entry in blocks.items():
            data = strings_bytes([table_values.get(str((number - 1) * 16 + i), '') for i in range(16)])
            if len(data) != entry['size'] or sha256(data).hexdigest() != entry['sha256']:
                raise TreeError(f'program RT_STRING block {number} differs from its original record')
            group = 'egg-info/strings' if number in info_blocks else 'tips' if number < 576 else 'transforms/names'
            if number in about_blocks:
                group = 'about/strings'
            elif number in popup_blocks:
                group = 'popup/strings'
            put(f'{group}/{number}', data, resource={'size': entry['size'], 'sha256': entry['sha256']},
                source={'module': 'program', 'type': 6, 'name': number, 'path': 'strings.json'})
    if include_food:
        _startup_resources(tree, program_entries, put, picture)
    originals = [row for row in index.get('modules', []) if row.get('tree') == 'program']
    try:
        brain = ne_module.brain_packet(program, originals[0] if len(originals) == 1 else None,
                                       lambda path: (tree / 'program' / path).read_bytes(), index.get('assets', []))
    except ne_module.ModuleError as error:
        raise TreeError(str(error)) from error
    if brain is not None:
        record, data = brain
        put('brain/defaults', data, tables=record['tables'], source={
            'module': 'program', 'install': program['install'], 'path': record['file'],
            'size': program['size'], 'sha256': program['sha256'], **record['source']})
    put("palette", (tree / PALETTE[0] / PALETTE[1]).read_bytes())
    for folder, stems in FILMSTRIPS:
        for stem in stems:
            filmstrip(f"filmstrips/{stem}", folder, stem)
    eggs, downloaded = [], {}
    for row in sorted(index["creatures"], key=lambda row: row["egg"]):  # an egg's filmstrip has its TAG's code
        if f"eggs/{row['code']}.flh" in files:
            raise TreeError(f"two eggs have the code {row['code']}")
        filmstrip(f"eggs/{row['code']}", f"{row['egg']}/odd", row["code"])
        sources = [entry for entry in index.get('modules', []) if entry.get('tree') == row['egg'] + '/odd']
        if len(sources) != 1 or not isinstance(sources[0].get('install'), str) or not re.fullmatch(r'[A-Za-z0-9_]+(?:/[A-Za-z0-9_]+)*\.[Oo][Dd][Dd]', sources[0]['install']):
            raise TreeError(f"{row['egg']}: no unique safe original module identity")
        egg = {**{key: row[key] for key in ("code", "name", "tray", "slot")}, 'sourceModule': sources[0]['install']}
        if row["origin"] == "retail":
            eggs.append(egg)
        else:
            downloaded[row["code"]] = egg
    added = tuple(code for code in DOWNLOADED if code in downloaded) if include_food else ()
    hatch_codes = (*HATCHABLE, *added)
    for code in added:
        selected = downloaded[code]
        if any((row['tray'], row['slot']) == (selected['tray'], selected['slot']) for row in eggs):
            raise TreeError(f'{code} has an occupied egg tray slot')
        eggs.append(selected)
    playpens = []
    for row in index["files"]:
        if row.get("tree", "").startswith("playpens/") and "picture" in row:
            stem = Path(row["tree"]).stem
            picture(f"playpens/{stem}.bmp", tree / row["tree"], row["picture"])
            playpens.append(stem)
    for key, number, path, record, where in photo_pictures:
        picture(key, path, record, source={"game": "petz", "module": "program", "type": 2, "name": number, "path": where})

    modules = {}

    def module_entries(folder):
        if folder not in modules:
            modules[folder] = _module(tree, folder)
        return modules[folder]

    def record(folder: str, file: str) -> tuple[dict, bytes] | None:
        entries_map = module_entries(folder)
        actual_file = file
        entry = entries_map.get(actual_file)
        if entry is None and file.endswith((".scp", ".flh")):
            alt = file[:-4] + ".json"
            entry = entries_map.get(alt)
            if entry is not None:
                actual_file = alt
        if entry is None:
            return None
        if "tail" in entry:
            raise TreeError(f"{folder}/{actual_file} has padding that is not zeros")
        data = (tree / folder / actual_file).read_bytes()
        if actual_file.endswith(".json"):
            try:
                if entry.get("type") == "SCP":
                    data = script_kind.encode_scp(json.loads(data))
                elif entry.get("type") == "FLH":
                    data = filmstrip_kind.encode_flh(json.loads(data))
            except (ValueError, KeyError, TypeError) as exc:
                raise TreeError(f"{folder}/{actual_file} failed to encode {entry.get('type')} JSON: {exc}") from exc
        if len(data) != entry["size"] or sha256(data).hexdigest() != entry["sha256"]:
            raise TreeError(f"{folder}/{actual_file} is not the file its record names")
        return entry, data

    def resource(name: str, folder: str, file: str, padded: bool) -> bytes:
        found = record(folder, file)
        if found is None:
            raise TreeError(f"{folder} has no {file}")
        entry, data = found
        put(name, data + bytes(entry["padded"] - len(data)) if padded else data, resource={"size": entry["size"], "sha256": entry["sha256"]})
        return data

    def model_resource(key: str, folder: str, name: str) -> bytes:
        #Resolve the resource actually named by the authored filename. The
        #six supported retail links are bare filenames; other native disk
        #lookup paths need their own recovered resolver before exporting.
        if not re.fullmatch(r'[A-Za-z0-9_]+\.[Ll][Nn][Zz]', name):
            raise TreeError(f'Little one filename {name!r} needs an unsupported resource path lookup')
        stem = name.rsplit('.', 1)[0].upper()
        matches = [entry for entry in module_entries(folder).values()
                   if entry.get('type') == 'LNZ' and isinstance(entry.get('name'), str) and entry['name'].upper() == stem]
        if len(matches) != 1 or not re.fullmatch(r'lnz/[A-Za-z0-9_]+\.lnz', matches[0]['file']) or Path(matches[0]['file']).stem.upper() != stem:
            raise TreeError(f'{folder}: no unique LNZ resource for {name}')
        entry = matches[0]
        data = resource(key, folder, entry['file'], True)
        files[key]['source'] = {'module': folder, 'type': 'LNZ', 'name': entry['name'], 'path': entry['file']}
        return data

    egg = next((row for row in index["creatures"] if row["code"] == CREATURE["code"]), None)
    if egg is None:
        raise TreeError(f"the tree has no creature {CREATURE['code']}")
    resource("creature/lnz", f"{egg['egg']}/odd", f"lnz/{CREATURE['code']}.lnz", True)
    resource("creature/master", "common/base", "lnz/MASTER.lnz", True)
    header = resource("creature/header", "common/base", "animations/ODD.bhd", False)
    if (balls := _bhd_balls(header)) is not None:
        bhd_balls.add(balls)
    resource("creature/scripts", f"{egg['egg']}/odd", f"scripts/{CREATURE['code']}.scp", False)
    parts, blob = [], bytearray()
    for n in range(struct.unpack_from("<H", header, 1428)[0]):
        found = next(filter(None, (record(folder, f"animations/ODD{n}.bdt") for folder in ANIMATION_LIBRARIES)), None)
        if found is None:
            raise TreeError(f"no library holds the animation ODD{n}")
        parts.append({"size": found[0]["size"], "sha256": found[0]["sha256"]})
        bdt_blobs.setdefault(found[0]["sha256"], found[1])
        blob += found[1]
    put("creature/animations", bytes(blob), parts=parts)

    def texture(stem: str) -> None:
        if f"textures/{stem}.bmp" in files:
            return
        row = next((row for row in index["files"] if row.get("tree") == f"textures/{stem}.jxl" and "picture" in row), None)
        if row is None:
            raise TreeError(f"the tree has no texture {stem}")
        picture(f"textures/{stem}.bmp", tree / row["tree"], row["picture"])

    for stem in CREATURE["textures"]:
        texture(stem)
    creature = {"code": CREATURE["code"], "name": egg["name"], "animation": CREATURE["animation"], "frame": CREATURE["frame"], "textures": list(CREATURE["textures"])}
    hatchable = []
    for code in hatch_codes:
        row = next((row for row in index["creatures"] if row["code"] == code), None)
        if row is None:
            raise TreeError(f"the tree has no creature {code}")
        folder = f"{row['egg']}/odd"
        lnz = model_resource(f"creatures/{code}/lnz", folder, code + '.lnz')
        resource(f"creatures/{code}/scripts", f"{row['egg']}/odd", f"scripts/{code}.scp", False)
        stems = _texture_stems(lnz)
        little = _little_one(lnz)
        entry = {"code": code, "name": row["name"], "textures": stems}
        if little is not None:
            key = f'creatures/{code}/little_one'
            secondary = model_resource(key, folder, little)
            entry['littleOne'] = {'name': little, 'file': key}
            for stem in _texture_stems(secondary):
                if stem not in stems:
                    stems.append(stem)
        for stem in stems:
            bitmap = module_entries(folder).get(f'bitmaps/{stem}.jxl') if code in added else None
            if bitmap is None:
                texture(stem)
            else:
                texture_key = f'creatures/{code}/textures/{stem}'
                module_bitmap(texture_key, folder, stem, bitmap)
                entry.setdefault('textureOverrides', {})[stem] = texture_key
        hatchable.append(entry)
    def named_record(folder: str, path: str, kind: str, name: str | int):
        entries_map = module_entries(folder)
        actual_path = path
        entry = entries_map.get(actual_path)
        if entry is None and path.endswith((".scp", ".flh")):
            alt = path[:-4] + ".json"
            if alt in entries_map:
                actual_path = alt
                entry = entries_map[alt]
        if entry is None or entry.get("type") != kind or entry.get("name") != name:
            raise TreeError(f"{folder}/{path} is not resource {kind}/{name}")
        if kind == "STBL":
            if "tail" in entry:
                raise TreeError(f"{folder}/{actual_path} has padding that is not zeros")
            data = state_names.encode(json.loads((tree / folder / actual_path).read_text(encoding="utf-8")))
            if len(data) != entry["size"] or sha256(data).hexdigest() != entry["sha256"]:
                raise TreeError(f"{folder}/{actual_path} is not the file its record names")
        else:
            _, data = record(folder, actual_path)
        return entry, data, {"module": folder, "type": kind, "name": name, "path": actual_path}

    def named_resource(key: str, folder: str, path: str, kind: str, name: str | int, padded: bool = False):
        entry, data, source = named_record(folder, path, kind, name)
        if entry["padded"] < len(data):
            raise TreeError(f"{folder}/{path} has invalid padding")
        put(key, data + bytes(entry["padded"] - len(data)) if padded else data,
            resource={"size": entry["size"], "sha256": entry["sha256"]}, source=source)
        if kind == "WAV" and not padded:
            sounds.append(key)
        elif kind == "BDT" and not padded:
            bdt_blobs.setdefault(entry["sha256"], data)
        elif kind == "BHD" and (balls := _bhd_balls(data)) is not None:
            bhd_balls.add(balls)
        return data

    def held_wave(folder: str, stem: str) -> tuple[dict, bytes] | None:
        """A module's WAV resource of that name with its file, checked; None when the module has none or the tree does
        not hold its file (the program then opens nothing and plays nothing)."""
        path = f'sounds/{stem}.wav'
        entry = module_entries(folder).get(path) if (tree / folder / 'module.json').is_file() else None
        if entry is None or (entry.get('type'), entry.get('name')) != ('WAV', stem) or not (tree / folder / path).is_file():
            return None
        return record(folder, path)

    # 1030:427a opens each BDT beside the model first, then from the shared
    # animation library. Jester also supplies the BHD that indexes both sets.
    if 'JE' in hatch_codes:
        jester = next(row for row in hatchable if row['code'] == 'JE')
        folder = next(row['egg'] + '/odd' for row in index['creatures'] if row['code'] == 'JE')
        key = 'creatures/JE/header'
        local_header = named_resource(key, folder, 'animations/ODD.bhd', 'BHD', 'ODD')
        if len(parts) != 340 or len(local_header) < 3830 or struct.unpack_from('<H', local_header, 1428)[0] != 341:
            raise TreeError('Jester requires its 341-animation BHD and the 340-animation shared library')
        clips = {}
        for number in (10, 339, 340):
            path = f'animations/ODD{number}.bdt'
            clip = f'creatures/JE/animations/{number}'
            named_resource(clip, folder, path, 'BDT', f'ODD{number}')
            clips[str(number)] = clip
        jester['animationOverrides'] = {'header': key, 'clips': clips}

    # 1130:030e loads ODDSND for named physical owners, including shelf toys and food.
    named_resource("common/default_sounds", "common/base", "text/ODDSND.txt", "TXT", "ODDSND", True)
    for key, stem in (("lollipop", "LOLP"), ("snow", "SNOW")):
        lnz = named_resource(f"{key}/model", "common/retail", f"lnz/{stem}.lnz", "LNZ", stem, True)
        for material in _texture_stems(lnz):
            texture(material)
        header = named_resource(f"{key}/header", "common/retail", f"animations/{stem}.bhd", "BHD", stem)
        if len(header) < 1430 or struct.unpack_from("<H", header, 1428)[0] != 2:
            raise TreeError(f"The retail {stem} header must name two animations")
        named_resource(f"{key}/scripts", "common/retail", f"scripts/{stem}.scp", "SCP", stem)
        for n in range(2):
            named_resource(f"{key}/animation{n}", "common/retail", f"animations/{stem}{n}.bdt", "BDT", f"{stem}{n}")
    for stem in ("EC_OPEN1", "EC_CLOS1", "EC_SUCK1"):
        named_resource(f"sounds/{stem}", "sounds/base", f"sounds/{stem}.wav", "WAV", stem)
    if include_food or 'sounds/CAMERA.wav' in module_entries('sounds/base'):
        named_resource('sounds/CAMERA', 'sounds/base', 'sounds/CAMERA.wav', 'WAV', 'CAMERA')
    # Wind's hand edges use the shared pickup and put-away sounds. Its floor
    # handler uses the retail WU group, checked as a group by the web loader.
    for edition, stems in (('base', ('PULL1', 'PUT2')),
                           ('base', ('RG_EMPT1', 'RG_FIRE1', 'RG_HIT1')),
                           ('base', ('MO_FDOT1', 'MO_HIGH1', 'MO_LOW1', 'MO_MDHT1', 'MO_MED1')),
                           ('retail', ('BB_FDIN1', 'BB_FDOT1', 'BB_HIT1', 'BB_MOVE2', 'BB_ROLL4', 'BB_THUD2')),
                           ('retail', ('FE_SPRA1',)),
                           ('retail', ('POP',)),
                           ('retail', ('POP1',)),
                           ('retail', ('LS_OFF1', 'LS_ON1')),
                           ('base', ('EXPLODE1',)),
                           ('base', ('EC_IRSO1', 'EC_IRSC1')),
                           ('base', ('EC_MAX1', 'EC_MIN1')),
                           ('base', ('EC_BUTA1', 'SS_BUTA1')),
                           ('base', ('EC_BUTB1', 'SS_BUTB1')),
                           ('base', ('EC_ROTA1',)),
                           ('retail', ('SF_PICK1', 'SF_PICK2', 'SF_PUT1', 'SF_PUT2')),
                           ('retail', ('WU_HOP1', 'WU_HOP2', 'WU_OFF1', 'WU_ON1', 'WU_POKE1', 'WU_SOFT2', 'WU_WIND1'))):
        folder = 'sounds/' + edition
        if include_food or ((tree / folder / 'module.json').is_file()
                            and all(f'sounds/{stem}.wav' in module_entries(folder) for stem in stems)):
            for stem in stems:
                named_resource(f'sounds/{stem}', folder, f'sounds/{stem}.wav', 'WAV', stem)
    # 1158:3925 and 1158:3b9b use the Magnet's ODDSND table for its field and creature-size changes.
    magnet_waves = {
        'sounds/retail': ('MA_CRAK1', 'MA_FDOT1', 'MA_FDOT2', 'MA_HIT3', 'MA_NUET1', 'MA_ON1',
                          'MA_PICK1', 'MA_STUK1', 'MUTATE17', 'MUTATE3', 'MUTATE7', 'MUTATE5'),
        'sounds/base': ('MUTATE18',),
    }
    # The Flavorizer's Dropper (+f4) and six-swatch viewer use ODDSND 24..26 and 97.
    flavorizer_waves = {'sounds/retail': ('DY_DROP2', 'DY_PICK1', 'DY_PUT1'), 'sounds/base': ('POP2',)}
    for group in (magnet_waves, flavorizer_waves):
        if not include_food and not all((tree / folder / 'module.json').is_file()
                                        and all(f'sounds/{stem}.wav' in module_entries(folder) for stem in stems)
                                        for folder, stems in group.items()):
            continue
        for folder, stems in group.items():
            for stem in stems:
                named_resource(f'sounds/{stem}', folder, f'sounds/{stem}.wav', 'WAV', stem)
    # 1150:3349 plays slot 85 for an unavailable egg independently of the Magnet.
    if 'sounds/MUTATE18' not in files and 'sounds/MUTATE18.wav' in module_entries('sounds/base'):
        named_resource('sounds/MUTATE18', 'sounds/base', 'sounds/MUTATE18.wav', 'WAV', 'MUTATE18')
    foods = []
    # Older compact trees can lack a launcher's companion strip.
    base_entries = module_entries('common/base')
    for stem in ('RBUL', 'QURK'):
        if include_food or (f'filmstrips/{stem}.jxl' in base_entries and (
                f'filmstrips/{stem}.json' in base_entries or f'filmstrips/{stem}.flh' in base_entries)):
            filmstrip(f'filmstrips/{stem}', 'common/base', stem)
    # Earlier compact source trees may predate the loose installed songs.
    song_paths = [f"songs/JB_TUNE{number}.WAV" for number in range(1, 5)]
    song_rows = {row['tree']: row for row in index['files'] if row.get('tree') in song_paths}
    if include_food or len(song_rows) == len(song_paths):
        # 11b0:05d4 enumerates the installed Songs directory. The fourth
        # loose WAV has one more byte than the identically named DLL entry.
        for path in song_paths:
            row = song_rows.get(path)
            if not row or row['install'] != path or row['source'] != {'archive': 'ODDBALLZ.Z', 'path': path}:
                raise TreeError(f"Missing stock Pop Box song {path}")
            data = (tree / path).read_bytes()
            if len(data) != row['size'] or sha256(data).hexdigest() != row['sha256']:
                raise TreeError(f"Invalid installed Pop Box song {path}")
            put(path, data, source=row['source'])
            sounds.append(path)
        for stem in ('JB_POP1', 'JB_RSET1'):
            named_resource(f'sounds/{stem}', 'sounds/retail', f'sounds/{stem}.wav', 'WAV', stem)
    if 'transforms/names/576' in files:
        stems = []
        for number in range(9200, 9251):
            match = re.fullmatch(r'\\ptzfiles\\odd\\([a-z0-9_]+)\.lnz', table_values.get(str(number), ''), re.I)
            if not match:
                raise TreeError(f'Invalid transformation model path in program string {number}')
            stems.append(match[1].upper())
        # 1020:14fc searches the selected ODX/ODD before ODDZREZX/ODDZREZ.
        # Identical stems in a different egg may have different models or bitmaps.
        for code in hatch_codes:
            egg = next(row for row in index['creatures'] if row['code'] == code)
            scopes = [(f'{code}/{ext}', f"{egg['egg']}/{ext}") for ext in ('odx', 'odd')]
            scopes.extend([(scope, 'common/' + scope) for scope in ('retail', 'base')])
            scopes = [(scope, folder) for scope, folder in scopes if (tree / folder / 'module.json').is_file()]
            materials = set()
            for stem in stems:
                path = f'lnz/{stem}.lnz'
                for scope, folder in scopes:
                    if path in module_entries(folder):
                        key = f'transforms/{scope}/{stem}'
                        raw = named_resource(key, folder, path, 'LNZ', stem, True)
                        materials.update(_texture_stems(raw))
                        break
            for stem in sorted(materials):
                path = f'bitmaps/{stem}.jxl'
                for scope, folder in scopes:
                    entry = module_entries(folder).get(path)
                    if entry is None:
                        continue
                    key = f'transforms/textures/{scope}/{stem}'
                    module_bitmap(key, folder, stem, entry)
                    break
                else:
                    raise TreeError(f'{code} has no transformation texture {stem}')
    # A compact tray uses the same egg-specific tutorial text as the full stage.
    # Earlier source trees may have none of these tables.
    tip_codes = {egg['code'] for egg in eggs}
    tip_eggs = [row for row in index['creatures'] if include_food or row['code'] in tip_codes]
    if include_food or all(f"text/{row['code']}.stb" in module_entries(row['egg'] + '/odd') for row in tip_eggs):
        for row in tip_eggs:
            code = row['code']
            named_resource(f'egg-tips/{code}', row['egg'] + '/odd', f'text/{code}.stb', 'STB', code)
    catalog = 'transforms/names/576' in files
    listed_waves = []
    if include_food or catalog:
        installed_folders = {egg['code']: egg['egg'] for egg in index['creatures']}
        for creature_row in hatchable:
            code = creature_row['code']
            if not include_food:
                folder = installed_folders[code] + '/odd'
                sound_table = f'text/{code}_SND.txt'
                if sound_table in module_entries(folder):
                    table = named_resource(f'cat-sounds/{code}', folder, sound_table, 'TXT', code + '_SND')
                    # Cat +5d4 (10f8:0981) selects the form rows. Suckling at 1190:1087 uses the egg's slot 95.
                    slots = {6, 10, 15, 16, 17, 18, 23, 52, 54, 90, 91, 93, 95, 100, 101, 115, 137, *range(295, 315)}
                    listed_waves.append((code, installed_folders[code], _table_wave_stems(table, slots)))
                if brain is None:
                    continue
            for kind, extension in (('SDB', 'odd'), ('RDB', 'odx')):
                folder = f'{installed_folders[code]}/{extension}'
                path = f'text/{code}.{kind.lower()}'
                available = (tree / folder / 'module.json').is_file()
                if extension == 'odx' and not available and any(entry.get('tree') == folder for entry in index.get('modules', [])):
                    raise TreeError(f'Missing indexed egg module {folder}')
                if available and path in module_entries(folder):
                    key = f'brain/eggs/{code}/{kind.lower()}'
                    named_resource(key, folder, path, kind, code)
                    creature_row.setdefault('brainTables', {})[kind] = key
            # 1118:0e83 records the selected slot's RDB open result. The
            # reduced egg supplies its own SDB in the base ODD.
            if include_food and set(creature_row.get('brainTables', {})) == {'SDB'}:
                next(egg for egg in eggs if egg['code'] == code)['demoEggOnly'] = True
    if include_food:
        if any(egg.get('demoEggOnly') for egg in eggs):
            path = 'dialogs/618 Demo Egg Only.json'
            entry = next((row for row in program_entries if row.get('file') == path), {})
            if (entry.get('type'), entry.get('name'), entry.get('kind')) != (5, 618, 'dialogs'):
                raise TreeError('Missing original Demo Egg Only dialog')
            template = (tree / 'program' / path).read_bytes()
            original = dialog_bytes(json.loads(template))
            if len(original) != entry['size'] or sha256(original).hexdigest() != entry['sha256']:
                raise TreeError('Invalid original Demo Egg Only dialog')
            put('program/dialogs/618', template, source={'module': 'program', 'type': 5, 'name': 618,
                'path': path, 'size': entry['size'], 'sha256': entry['sha256']})
        if 'egg-info/strings/441' in files:
            for number in (2000, 56):
                key = f'egg-info/art/{number}'
                startup = files.get(f'startup/retail/art/{number}')
                if startup:
                    files[key] = startup
                else:
                    _program_bitmap(tree, program_entries, picture, key, number)
            for stem in ('ODDBALLZ', 'HOW2CLCT'):
                for kind in ('inf', 'def'):
                    named_resource(f'egg-info/common/{stem}/{kind}', 'common/base',
                                   f'text/{stem}.{kind}', kind.upper(), stem)
            # Installed eggs supply their own text. A base-library TAG can
            # advertise an uncollected slot without installing its ODD.
            common_entries = module_entries('common/base')
            pages = {r['name']: 'common/base' for r in common_entries.values() if r.get('type') == 'TAG'}
            # Dialog 602 can open a PTZFILES model for a slot that has no installed egg.
            # An egg of the tree then overlays that slot's book page with its own.
            retail_codes = {row['code'] for row in index['creatures'] if row['origin'] == 'retail'}
            for code in sorted(pages.keys() - retail_codes):
                path = f'lnz/{code}.lnz'
                if path not in common_entries:
                    continue
                model = named_resource(f'egg-info/portraits/common/{code}/lnz', 'common/base', path, 'LNZ', code, True)
                for stem in _texture_stems(model):
                    bitmap = common_entries.get(f'bitmaps/{stem}.jxl')
                    if bitmap is None:
                        raise TreeError(f'Missing common portrait texture {stem} for {code}')
                    module_bitmap(f'egg-info/portraits/common/textures/{stem}', 'common/base', stem, bitmap)
            installed_codes = {row['code'] for row in eggs}
            pages.update({r['code']: r['egg']+'/odd' for r in index['creatures'] if r['code'] in installed_codes})
            for code, folder in sorted(pages.items()):
                for kind in ('tag', 'inf', 'def'):
                    path = f'text/{code}.{kind}'
                    if kind != 'tag' and path not in module_entries(folder):
                        continue
                    named_resource(f'egg-info/entries/{code}/{kind}', folder, path, kind.upper(), code)

        help_rows = [row for row in index['files'] if row.get('tree') == HELP_TREE]
        if help_rows:
            row, = help_rows
            if row.get('install') != HELP_FILE or row.get('source') != {'disk': HELP_FILE}:
                raise TreeError('Invalid original Oddballz Help file source')
            data = (tree / HELP_TREE).read_bytes()
            if len(data) != row['size'] or sha256(data).hexdigest() != row['sha256']:
                raise TreeError('Invalid original Oddballz Help file bytes')
            put(HELP_ITEM, _help_packet(tree, row, data, table), source=row['source'])
        # 1158:06e9 asks the Cat for a voice before the egg hatches, even
        # when only its tray filmstrip is available.
        for egg in index['creatures']:
            code = egg['code']
            name = code + '_SND'
            sound_table = named_resource(f'cat-sounds/{code}', egg['egg'] + '/odd', f'text/{name}.txt', 'TXT', name)
            listed_waves.append((code, egg['egg'], _table_wave_stems(sound_table)))
            stems = _tray_wave_stems(code, sound_table, module_entries(egg['egg'] + '/odd'))
            if code in hatch_codes:
                stems.extend(_grub_meal_wave_stems(code, sound_table))
                stems.extend({'HK': ('COW',), 'WA': ('COW',), 'LP': ('TURKEY1',)}.get(code, ()))
                # The selected ODD table names the voice; Walret's recording
                # ships in its retail extension. Snowbo names two absent WAVs.
                for stem in _egg_wave_stems(code, sound_table, (244, 245), r'ROAR[12]'):
                    extension = 'odx' if code == 'WA' and stem == 'WA_ROAR1' else 'odd'
                    folder = egg['egg'] + '/' + extension
                    path = f'sounds/{stem}.wav'
                    if extension == 'odx' and not (tree / folder / 'module.json').is_file() and any(
                            row['code'] == code and row.get('demoEggOnly') for row in eggs):
                        continue
                    if code == 'SM' and path not in module_entries(folder):
                        continue
                    named_resource(f'cat-waves/{code}/{stem}', folder, path, 'WAV', stem)
                stems.extend(_hatch_wave_stems(code, sound_table))
                if code == 'AN':
                    stems.extend(_zott_recall_wave_stems(sound_table))
                singing = _singing_wave_stems(code, sound_table)
                if code == 'GZ':
                    # GZ_SND slots 261 and 262 name absent files, just as
                    # its tray slot 218 does. Keep the original slot names.
                    paths = {path.lower() for path in module_entries(egg['egg'] + '/odd')}
                    singing = [stem for stem in singing if stem not in ('GZ_SING8', 'GZ_IDL21')
                               or f'sounds/{stem.lower()}.wav' in paths]
                stems.extend(singing)
            for stem in dict.fromkeys(stems):
                named_resource(f'cat-waves/{code}/{stem}', egg['egg'] + '/odd', f'sounds/{stem}.wav', 'WAV', stem)
        for stem in ('CAMOFLG1', 'STRETCH1', 'STRETCH2', 'ZZ_XTR1', 'ZZ_XTR2', 'LO_TRIP1', 'WHISTLE2',
                     'SLIDE2', 'SPLAT1', 'BONK', 'BONK8', 'BOING', 'MUTATE13', 'EATS7', 'EATS8', 'SWAL3', 'SWAL4'):
            named_resource(f'sounds/{stem}', 'sounds/retail', f'sounds/{stem}.wav', 'WAV', stem)
        for stem in ('THUD1', 'GROW2', 'MUTATE11', 'WHISTLE1', 'PAW1', 'PAW2',
                     'EATG5', 'EATG6', 'EATG7', 'EATG8', 'SWAL2'):
            named_resource(f'sounds/{stem}', 'sounds/base', f'sounds/{stem}.wav', 'WAV', stem)
        for stem, edition in (("GR_FEAR1", "retail"), ("GR_FEAR3", "base"), ("GR_FEAR4", "retail"), ("GR_FEAR5", "base"),
                              ("EY_IDLE1", "base"), ("EY_IDLE2", "base"), ("EY_IDLE3", "base"),
                              ("EY_IDLE4", "retail"), ("EY_IDLE5", "retail"), ("EY_IDLE6", "retail"),
                              ("GR_IDL10", "base"), ("GR_IDL11", "base"), ("GR_IDL12", "base"),
                              ("GR_IDLE1", "retail"), ("GR_IDLE2", "retail"), ("GR_IDLE3", "retail"),
                              ("GR_IDLE4", "retail"), ("GR_IDLE5", "retail"), ("GR_IDLE6", "retail"), ("GR_FEAR2", "retail")):
            named_resource(f"sounds/{stem}", f"sounds/{edition}", f"sounds/{stem}.wav", "WAV", stem)
        header = named_resource("food/header", "common/base", "animations/GRUB.bhd", "BHD", "GRUB")
        if len(header) < 1430 or not 1 <= (count := struct.unpack_from("<H", header, 1428)[0]) <= 1200:
            raise TreeError("GRUB has an invalid animation count")
        parts, blob = [], bytearray()
        for n in range(count):
            entry, data, source = named_record("common/base", f"animations/GRUB{n}.bdt", "BDT", f"GRUB{n}")
            parts.append({"size": entry["size"], "sha256": entry["sha256"], "source": source})
            bdt_blobs.setdefault(entry["sha256"], data)
            blob += data
        put("food/animations", bytes(blob), parts=parts)
        named_resource("food/scripts", "common/base", "scripts/GRUB.scp", "SCP", "GRUB")
        named_resource("food/states", "program", "state names/2000.json", "STBL", 2000, True)
        named_resource("food/behavior_states", "program", "state names/4000.json", "STBL", 4000, True)
        models = {}
        for model, sound in [("GRUB1", "GR_SND"), ("GRUB2", "GR_SND"), ("GRUB3", "GR_SND"), ("EYE", "EY_SND")]:
            lnz = named_resource(f"food/lnz/{model}", "common/base", f"lnz/{model}.lnz", "LNZ", model, True)
            stems = _texture_stems(lnz)
            for stem in stems:
                texture(stem)
            models[model] = {"model": model, "sound": sound, "textures": stems}
        for name in ("GR_SND", "EY_SND"):
            named_resource(f"food/sounds/{name}", "common/base", f"text/{name}.txt", "TXT", name, True)
        foods = [{"type": kind, **models[model]} for kind, model in
                 [(9, "GRUB1"), (10, "GRUB2"), (11, "GRUB3"), (12, "EYE"), (13, "EYE")]]
    # The program's cursors (resources 1000 + n), each as the tree keeps it (a .cur file: what a browser shows as a
    # cursor, as the site's icons are .ico and .png), one after another in number order; "parts" are their records.
    cursor_files = sorted((tree / "program" / "cursors").glob("*.cur"), key=lambda path: int(path.stem))
    cursor_ids = [int(path.stem) for path in cursor_files]
    cursor_blob = [path.read_bytes() for path in cursor_files]
    put("cursors", b"".join(cursor_blob), parts=[{"size": len(data), "sha256": sha256(data).hexdigest()} for data in cursor_blob])
    manifest = {"format": FORMAT, "files": files, "eggs": eggs, "playpens": sorted(playpens), "creature": creature,
                "hatchable": hatchable, "cursors": cursor_ids}
    if include_food:
        manifest["foods"] = foods
        manifest["stageContents"] = 1
        if 'egg-info/strings/441' in files:
            manifest['eggInfo'] = 1
        # 11b0:0489 enumerates the installed art/textures/*.bmp independently
        # of textures referenced by the current egg. Keep a stable browser order.
        patterns = sorted(
            Path(row["install"]).stem.upper() for row in index["files"]
            if re.fullmatch(r"art/textures/[A-Z0-9_]{1,8}\.bmp", row.get("install", ""), re.IGNORECASE)
        )
        for stem in patterns:
            texture(stem)
        manifest["paintPatterns"] = patterns
    if brain is not None:
        manifest['brain'] = {'file': 'brain/defaults'}
    # The rest of what a creature's list names (1018:1580 opens a row's file through 1020:14fc: by its base name,
    # in the egg's ODX, its ODD, then the shared libraries). The sounds above are single items the page reads at
    # its start; the others of a creature that hatches are one voice of its egg, read when the egg is taken out.
    # Shared-library sounds that no sounds/<STEM> item holds are one common voice, of every egg's list.
    common = {}
    for code, folder, stems in listed_waves:
        own = []
        for stem in stems:
            for extension in ('odx', 'odd'):
                held = held_wave(f'{folder}/{extension}', stem)
                if held is not None:
                    if f'cat-waves/{code}/{stem}' not in files:
                        own.append((stem, f'{folder}/{extension}', *held))
                    break
            else:
                if f'sounds/{stem}' in files or stem in common:
                    continue
                for library in ('sounds/retail', 'sounds/base', 'common/retail'):
                    held = held_wave(library, stem)
                    if held is not None:
                        common[stem] = (stem, library, *held)
                        break
        if own and code in hatch_codes:
            voices[f'cat-waves/{code}/voice'] = own
    if common:
        voices['cat-waves/common'] = [common[stem] for stem in sorted(common)]
    # The sounds' packages replace their WAV files: a WAV no row names any more is not written.
    sounds = list(dict.fromkeys(sounds))
    waves = {files[name]["sha256"]: blobs[files[name]["file"]] for name in sounds}
    for rows in voices.values():
        for _, _, entry, data in rows:
            waves.setdefault(entry["sha256"], data)
    packages, animation_packs = format_packages(waves, bdt_blobs, sorted(bhd_balls, reverse=True))
    for digest, packed in packages.items():
        if not any(files[name]["sha256"] == digest for name in sounds):
            continue  # only a voice has this sound: its package is written inside the voice's item
        identity = sha256(packed).hexdigest()
        blobs[identity + ".bin"] = packed
        for name in sounds:
            if files[name]["sha256"] == digest:
                files[name] = {**files[name], "file": identity + ".bin", "size": len(packed), "sha256": identity,
                               "sound": {"size": files[name]["size"], "sha256": digest}}
        if not any(row["file"] == digest + ".bin" for row in files.values()):
            del blobs[digest + ".bin"]
    for name, rows in voices.items():
        put(name, _voice_item(rows, packages), voice={"waves": len(rows), "size": sum(entry["size"] for _, _, entry, _ in rows)})
    anim_row = files["creature/animations"]
    raw_anim = blobs[anim_row["file"]]
    anim_places, anim_converted, at = [], {}, 0
    for part in anim_row["parts"]:
        part_digest = part["sha256"]
        if part_digest in animation_packs:
            anim_places.append((at, part["size"], part_digest))
            anim_converted[part_digest] = (3, animation_packs[part_digest])
        at += part["size"]
    if anim_places:
        packed_anim = form(raw_anim, anim_places, {}, anim_converted)
        packed_digest = sha256(packed_anim).hexdigest()
        blobs[packed_digest + ".bin"] = packed_anim
        files["creature/animations"] = {**anim_row, "file": packed_digest + ".bin", "size": len(packed_anim),
                                        "sha256": packed_digest,
                                        "animations": {"size": anim_row["size"], "sha256": anim_row["sha256"]}}
        if not any(row.get("file") == anim_row["file"] for row in files.values()):
            del blobs[anim_row["file"]]
    if packets:
        manifest["packets"] = _pack(files, blobs, {egg["code"] for egg in eggs}, animation_packs)
    out.mkdir(parents=True, exist_ok=True)
    for name, data in blobs.items():
        if not (out / name).is_file() or (out / name).read_bytes() != data:
            (out / name).write_bytes(data)
    for stale in out.glob("*.bin"):
        if stale.name not in blobs:
            stale.unlink()
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
    return manifest
