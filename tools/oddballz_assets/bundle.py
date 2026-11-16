"""The Oddballz bundle: what the Oddballz page loads (web/oddballz/bundle.js), written from assets-oddballz/.

    python -m tools.oddballz_assets bundle        ->  build/assets-oddballz/bundle/

manifest.json (FORMAT) lists every item by name; an item is one content-addressed file, <SHA-256>.bin:
- a picture (a filmstrip's sheet, a playpen background) travels as a package of web/browser-picture-jxl.js: the
  tree's JPEG XL stream with its recipe ("picture": the size and SHA-256 of the bitmap it rebuilds). A filmstrip's row
  also names the size and SHA-256 of its FLM frames ("frames"), which the page cuts out of the sheet with the frame
  table and checks. No bitmap and no FLM bytes are written here: the page rebuilds them in memory.
- everything else (frame tables, the palette's text) travels as it is.
"eggs" lists each egg of the retail disk with its TAG (name, tray and slot, counted from 1 as the TAG does) and its
filmstrip, "downloads" the downloadable eggs the same way (the page's first start shows only "eggs"); both come from
the tree's catalogue (index.json "creatures"). "playpens" lists the playpen backgrounds. "creature" names what the
playpen's creature is drawn and moved from (milestone 4: Walret standing; milestone 5: animated by its scripts): its
LNZ and the default one at their padded length (the program reads a resource so; the row's "resource" is the tree's
record of the true bytes), the animations' header, its egg's script library and every animation of the header's set
(creature/animations: the BDTs one after another in the header's order, each from the library that holds it; the
row's "parts" are the tree's records of each), and its texture as a picture; the default LNZ, the header and the
animations serve every creature. "hatchable" lists the creatures that hatch (milestone 6), each with its LNZ (padded),
its egg's script library (creatures/<code>/...) and the textures it names; "cursors" the program's cursor resources by
number, the item "cursors" their .cur files one after another ("parts": the size and SHA-256 of each). The server sends
the folder only when the game chooser is on (petz/server.py).
"""

from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path
import struct

from tools.assets.pictures import expand, palettes
from tools.bundle_jxl import package
from tools.oddballz_assets.tree import BUILD_ROOT, TREE_ROOT, TreeError

FORMAT = "oddballz-bundle-v1"
BUNDLE_ROOT = BUILD_ROOT / "bundle"
# The base library's filmstrips the playpen draws: its default background, the shelf and the open funnel.
FILMSTRIPS = ("PLAY", "SHLF", "FUNL")
# The eggs whose creature hatches in the port (milestone 6): the disk's eggs whose creature the drawing ported so far
# draws (Honker needs whiskers, Dynaroo shown added balls; the downloadable eggs are not in the first start's crate).
# Each carries its LNZ (padded), its egg's script library and the textures its [Texture List] names.
HATCHABLE = ("QP", "AN", "WA", "AE", "LP")
PALETTE = ("common/base", "text/PAL.out")
# The creature of milestones 4 and 5 (the port's choice): Walret, the Starter Kit's creature; it stands at frame 0 of
# animation 1 of the shared ODD set before its first script; the texture its [Texture List] names.
CREATURE = {"egg": "WALRET", "code": "WA", "animation": 1, "frame": 0, "textures": ("HAIR10",)}
# The libraries the shared ODD animations are in (each in one of them).
ANIMATION_LIBRARIES = ("common/base", "common/retail")


def _module(tree: Path, folder: str) -> dict:
    return {entry["file"]: entry for entry in json.loads((tree / folder / "module.json").read_text(encoding="utf-8"))["entries"] if "file" in entry}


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


def bundle(tree: Path = TREE_ROOT, out: Path = BUNDLE_ROOT) -> dict:
    """Write the bundle; the manifest."""
    tree, out = Path(tree), Path(out)
    if not (tree / "index.json").is_file():
        raise TreeError(f"{tree} is not an Oddballz asset tree (no index.json)")
    table, files, blobs = palettes(tree), {}, {}

    def put(name: str, data: bytes, **more) -> None:
        digest = sha256(data).hexdigest()
        blobs[digest + ".bin"] = data
        files[name] = {"file": digest + ".bin", "size": len(data), "sha256": digest, **more}

    def picture(name: str, path: Path, record: dict, **more) -> None:
        recipe = expand(record, table)
        put(name, package(recipe, path.read_bytes()), picture={"size": recipe["size"], "sha256": recipe["sha256"]}, **more)

    def filmstrip(name: str, folder: str, stem: str) -> None:
        entries = _module(tree, folder)
        if f"filmstrips/{stem}.flh" not in entries or f"filmstrips/{stem}.jxl" not in entries:
            raise TreeError(f"{folder} has no filmstrip {stem}")
        frames, sheet = entries[f"filmstrips/{stem}.flh"], entries[f"filmstrips/{stem}.jxl"]
        put(f"{name}.flh", (tree / folder / frames["file"]).read_bytes())
        picture(f"{name}.flm", tree / folder / sheet["file"], sheet["picture"], frames={"size": sheet["size"], "sha256": sheet["sha256"]})

    index = json.loads((tree / "index.json").read_text(encoding="utf-8"))
    put("palette", (tree / PALETTE[0] / PALETTE[1]).read_bytes())
    for stem in FILMSTRIPS:
        filmstrip(f"filmstrips/{stem}", "common/base", stem)
    eggs, downloads = [], []
    for row in sorted(index["creatures"], key=lambda row: row["egg"]):  # an egg's filmstrip has its TAG's code
        if f"eggs/{row['code']}.flh" in files:
            raise TreeError(f"two eggs have the code {row['code']}")
        filmstrip(f"eggs/{row['code']}", f"{row['egg']}/odd", row["code"])
        (eggs if row["origin"] == "retail" else downloads).append({key: row[key] for key in ("code", "name", "tray", "slot")})
    playpens = []
    for row in index["files"]:
        if row.get("tree", "").startswith("playpens/") and "picture" in row:
            stem = Path(row["tree"]).stem
            picture(f"playpens/{stem}.bmp", tree / row["tree"], row["picture"])
            playpens.append(stem)

    modules = {}

    def record(folder: str, file: str) -> tuple[dict, bytes] | None:
        entry = modules.setdefault(folder, _module(tree, folder)).get(file)
        if entry is None:
            return None
        if "tail" in entry:
            raise TreeError(f"{folder}/{file} has padding that is not zeros")
        data = (tree / folder / file).read_bytes()
        if len(data) != entry["size"] or sha256(data).hexdigest() != entry["sha256"]:
            raise TreeError(f"{folder}/{file} is not the file its record names")
        return entry, data

    def resource(name: str, folder: str, file: str, padded: bool) -> bytes:
        found = record(folder, file)
        if found is None:
            raise TreeError(f"{folder} has no {file}")
        entry, data = found
        put(name, data + bytes(entry["padded"] - len(data)) if padded else data, resource={"size": entry["size"], "sha256": entry["sha256"]})
        return data

    egg = next((row for row in index["creatures"] if row["code"] == CREATURE["code"]), None)
    if egg is None:
        raise TreeError(f"the tree has no creature {CREATURE['code']}")
    resource("creature/lnz", f"{egg['egg']}/odd", f"lnz/{CREATURE['code']}.lnz", True)
    resource("creature/master", "common/base", "lnz/MASTER.lnz", True)
    header = resource("creature/header", "common/base", "animations/ODD.bhd", False)
    resource("creature/scripts", f"{egg['egg']}/odd", f"scripts/{CREATURE['code']}.scp", False)
    parts, blob = [], bytearray()
    for n in range(struct.unpack_from("<H", header, 1428)[0]):
        found = next(filter(None, (record(folder, f"animations/ODD{n}.bdt") for folder in ANIMATION_LIBRARIES)), None)
        if found is None:
            raise TreeError(f"no library holds the animation ODD{n}")
        parts.append({"size": found[0]["size"], "sha256": found[0]["sha256"]})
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
    for code in HATCHABLE:
        row = next((row for row in index["creatures"] if row["code"] == code), None)
        if row is None:
            raise TreeError(f"the tree has no creature {code}")
        lnz = resource(f"creatures/{code}/lnz", f"{row['egg']}/odd", f"lnz/{code}.lnz", True)
        resource(f"creatures/{code}/scripts", f"{row['egg']}/odd", f"scripts/{code}.scp", False)
        stems = _texture_stems(lnz)
        for stem in stems:
            texture(stem)
        hatchable.append({"code": code, "name": row["name"], "textures": stems})
    # The program's cursors (resources 1000 + n), each as the tree keeps it (a .cur file: what a browser shows as a
    # cursor, as the site's icons are .ico and .png), one after another in number order; "parts" are their records.
    cursor_files = sorted((tree / "program" / "cursors").glob("*.cur"), key=lambda path: int(path.stem))
    cursor_ids = [int(path.stem) for path in cursor_files]
    cursor_blob = [path.read_bytes() for path in cursor_files]
    put("cursors", b"".join(cursor_blob), parts=[{"size": len(data), "sha256": sha256(data).hexdigest()} for data in cursor_blob])
    manifest = {"format": FORMAT, "files": files, "eggs": eggs, "downloads": downloads, "playpens": sorted(playpens), "creature": creature,
                "hatchable": hatchable, "cursors": cursor_ids}
    out.mkdir(parents=True, exist_ok=True)
    for name, data in blobs.items():
        if not (out / name).is_file() or (out / name).read_bytes() != data:
            (out / name).write_bytes(data)
    for stale in out.glob("*.bin"):
        if stale.name not in blobs:
            stale.unlink()
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
    return manifest
