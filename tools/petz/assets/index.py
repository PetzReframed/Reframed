"""resources/petz/index.json, index.md and README.md."""

from __future__ import annotations

import json

README = """# Game assets

Every asset of the game as a file you can open: pictures, sounds, text and data, in folders named for what
they are. `python -m tools.petz.assets build` makes the files the game reads from them (the original containers,
packets and the application bundle, byte for byte) in `build/resources/petz/`, which Git ignores; the server does it at
startup when this tree changed. `python -m tools.petz.assets verify` proves it. Full description: Petz5Reframed-Docs
`asset-layout.md`.

| Folder | What it holds |
| --- | --- |
| `program/` | Petz 5.exe's resources: dialogs, menus, strings, cursors, icons, bitmaps, palettes; `tables/` |
| `common/` | Art and data the whole game shares (Petz 5 Rez.dll): sprites, textures, animations, scripts, mini-games |
| `species/catz/`, `species/dogz/` | What every cat or dog breed shares: animations, behaviour scripts, base looks |
| `breeds/catz/<breed>/`, `breeds/dogz/<breed>/` | One folder per breed |
| `breeds/pigz/Pig/`, `breeds/bunnyz/Bunny/` | The pig and the bunny (port addition: the port makes them adoptable); `restored-rows.json` in each one's species folder restores its Petz 4 rows (their bitmaps: `restored-rows/`) |
| `sounds/` | The sound libraries (`common`, `catz`, `dogz`), the Editor's loose sounds, the bunny's own sounds (`bunnyz/`, port addition) |
| `intro/`, `editor/` | The intro; the Playscene Editor's area |
| `rooms/<room>/`, `toys/<toy>/`, `clothes/<garment>/` | One folder per room, toy and garment |
| `songs/`, `wallpaper/`, `textures/`, `skins/`, `help/`, `text/`, `links/` | Plain files as the game reads them |
| `fonts/` | The project's converted fonts, one file per font; the build joins them into the font packets |
| `voice/` | The speech engines and their models for voice commands (not part of this index) |

A folder with a `module.json` is one original module (a .dll, .env, .toy, .clo, .cat or .dog file): its
assets are in one folder per kind, `pe/` holds the parts that are not assets (code, headers, linker data) and
`module.json` says how they go back together. `index.json` lists every file with its original installation
path, resource and origin (the installation, a legacy download, or a port addition); `index.md` is the same as
tables. Every asset file is in its own module's folder; one with the same bytes as an earlier file is marked
`sameAs` in the index. The modules' identical `pe/` parts are stored once: `module.json` (`shared`) and the index
(`storedAt`) point to the stored copy. In the same way they point to the few module files kept outside this tree, in
`resources/shared/`, because another game of the project shows them too (the program's postcards and camera
picture, `../shared/photo/`; the `index.json` there records what each file is). `*.preview.png` files are pictures
made for viewing (`python -m tools.petz.assets previews` writes them); Git does not track them and the build never
reads them.

Pictures are JPEG XL files (`.jxl`), lossless, which image viewers and paint programs open. The game reads
Windows bitmaps: the build rebuilds each one byte for byte from its picture and the recipe kept in the record that
describes the file (`"picture"` in `module.json`, or in `index.json` for a plain file; the help's pictures and the
Petz 4 rows' bitmaps under `"pictures"` in their file's row), and checks it against the recorded SHA-256. A picture
of a 256-colour bitmap shows its palette colours and must keep to them.

Uncompressed (PCM) sounds are FLAC files (`.flac`), which audio players and editors open. The game reads RIFF/WAVE
files: the build rebuilds each `.wav` byte for byte from the stream and the recipe kept in the record that describes
the file (`"sound"` in `module.json`, or in `index.json` for a plain file), and checks it against the recorded SHA-256.
ADPCM sounds, and the few PCM ones FLAC does not make smaller, are `.wav` files.

To change an asset, edit its file here and run `python -m tools.petz.assets accept <file>`: it checks the file is
something the game reads, records it (index.json and module.json keep the original values under "edited") and the
next build makes the game's files from it; `python -m tools.petz.assets verify --game-dir <installation>` lists the
accepted edits. Many assets are still checked against their original bytes by the game's code; accept says so and
refuses them (asset-layout.md, Editing an asset). Legacy downloads are added with `python -m server.petz.additional_assets
--plan <plan.json>`. `python -m tools.petz.assets extract` writes this tree again from the original installation,
replacing edits made here.
"""


def write_index(index: dict, registered: list) -> dict:
    """{file name: bytes} of index.json, index.md and README.md."""
    sections = []
    for key, value in index.items():
        if key == "pictures":  # one colour table per line
            rows = ",\n".join(f"      {json.dumps(name)}: {json.dumps(table)}" for name, table in value["palettes"].items())
            sections.append(f'  "pictures": {{\n    "format": {json.dumps(value["format"])},\n    "palettes": {{\n{rows}\n    }}\n  }}')
        elif isinstance(value, list):
            rows = ",\n".join("    " + json.dumps(row, ensure_ascii=False) for row in value)
            sections.append(f"  {json.dumps(key)}: [\n{rows}\n  ]")
        else:
            sections.append(f"  {json.dumps(key)}: {json.dumps(value, ensure_ascii=False)}")
    result = {"index.json": ("{\n" + ",\n".join(sections) + "\n}\n").encode("utf-8")}
    lines = ["# Asset index", "", "Written by `python -m tools.petz.assets extract`. Paths are relative to `resources/petz/`.", "",
             "## Modules", "", "| Folder | Installation file | Origin |", "| --- | --- | --- |"]
    lines += [f"| `{m['tree']}/` | `{m['install']}` | {m['origin']} |" for m in index["modules"]]
    lines += ["", "## Plain files", "", "| File | Installation path | Origin | Bytes |", "| --- | --- | --- | ---: |"]
    for f in index["files"]:
        where = f"`{f['install']}`" if "install" in f else "project addition"
        same = f" (same bytes as `{f['sameAs']}`)" if "sameAs" in f else ""
        lines.append(f"| `{f['tree']}`{same} | {where} | {f['origin']} | {f['size']} |")
    lines += ["", "## Fonts", "", "Joined by the build into " + ", ".join(f"`{row['target']}`" for row in index["fonts"]["packets"]) + ":", ""]
    lines += [f"- `fonts/{path}`" for path in index["fonts"]["files"]]
    lines += ["", "## Module files", "", "| File | Kind | Resource | Label | Bytes |", "| --- | --- | --- | --- | ---: |"]
    for a in index["assets"]:
        resources = ", ".join("/".join(str(part) for part in r) for r in a.get("resources", []))
        stored = (f" (stored once, at `{a['storedAt']}`)" if "storedAt" in a
                  else f" (same bytes as `{a['sameAs']}`)" if "sameAs" in a else "")
        lines.append(f"| `{a['path']}`{stored} | {a['kind']} | {resources} | {a.get('label', '')} | {a['size']} |")
    result["index.md"] = ("\n".join(lines) + "\n").encode("utf-8")
    kinds = [f"- `{module.KIND}`: {' '.join(module.README.split())}" for module in registered if getattr(module, "README", None)]
    text = README + ("\n## File formats\n\n" + "\n".join(kinds) + "\n" if kinds else "")
    result["README.md"] = text.encode("utf-8")
    return result
