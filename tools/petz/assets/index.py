"""resources/petz/index.json, index.md and README.md."""

from __future__ import annotations

import json

README = """# Petz 5 assets

This directory holds the pictures, sounds, text and data used by Petz 5. Run these commands from the repository root to rebuild the original containers, packets and application bundle, then check that the files match byte for byte.

```sh
python -m tools.petz.assets build
python -m tools.petz.assets verify
```

The build writes to `build/resources/petz/`, which Git ignores. The server rebuilds these files at startup if the source assets have changed. See the [asset layout](../../docs/formats/asset-layout.md) for the full build and editing workflow.

## Where to find an asset

| Folder | Contents |
| --- | --- |
| `program/` | Dialogs, menus, strings, cursors, icons, bitmaps and palettes from `Petz 5.exe`, plus `tables/` |
| `common/` | Sprites, textures, animations, scripts and mini-games shared across the game, from `Petz 5 Rez.dll` |
| `species/catz/`, `species/dogz/` | Animations, behaviour scripts and base looks shared by breeds of the same species |
| `breeds/catz/<breed>/`, `breeds/dogz/<breed>/` | Assets for individual cat and dog breeds |
| `breeds/pigz/Pig/`, `breeds/bunnyz/Bunny/` | Breeds the port makes adoptable. Each species folder has a `restored-rows.json` file for the restored Petz 4 rows and a `restored-rows/` folder for their bitmaps. |
| `sounds/` | The common, catz and dogz sound libraries, loose Editor sounds and the bunny sounds added by the port in `bunnyz/` |
| `intro/`, `editor/` | The game introduction and the Playscene Editor area |
| `rooms/<room>/`, `toys/<toy>/`, `clothes/<garment>/` | One folder per room, toy or garment |
| `songs/`, `wallpaper/`, `textures/`, `skins/`, `help/`, `text/`, `links/` | Standalone files the game reads directly |
| `fonts/` | One converted file per font. The build combines them into font packets. |
| `voice/` | Speech engines and models for voice commands, maintained outside the asset index |

## Modules and indexes

Each `module.json` describes how to rebuild one original module (`.dll`, `.env`, `.toy`, `.clo`, `.cat` or `.dog`). Its folder groups assets by type. The `pe/` subfolder holds code, headers and linker data.

Use [index.md](index.md) to look up a file by its installation path, resource or origin. Origins distinguish installed files, legacy downloads and port additions. [index.json](index.json) contains the same information in machine-readable form. A `sameAs` entry identifies an earlier file with identical bytes. Each module keeps its own asset files, with a few shared pictures described below.

Modules with identical `pe/` parts share a single copy. The `shared` field in `module.json` and the `storedAt` field in the index give its location. The same fields locate the program's postcards and camera picture in [resources/shared/photo/](../shared/photo/), where other games can use them. The [photo index](../shared/photo/index.json) describes each picture.

## Pictures and sounds

Pictures use lossless JPEG XL (`.jxl`). To rebuild a Windows bitmap, the build reads the image and its `picture` record from `module.json`, or from `index.json` for a standalone file. Help illustrations and restored Petz 4 bitmaps use the `pictures` field in the corresponding file record. The build checks each reconstructed bitmap against its recorded SHA-256. When editing a 256-colour bitmap, use only colours from its palette.

Most PCM sounds use FLAC (`.flac`). The build reconstructs each original RIFF/WAVE file from the audio stream and the `sound` record in `module.json` or `index.json`, then checks its SHA-256. ADPCM sounds and PCM sounds that are smaller or the same size as WAV stay in `.wav` format.

Run `python -m tools.petz.assets previews` to generate `*.preview.png` images for browsing. Git ignores them and the build reads the source assets directly.

## Editing and importing

After editing an asset, run `python -m tools.petz.assets accept <file>`. The command checks whether the game can read the file and the port can use the change. It refuses edits to assets whose original bytes the game code checks. For accepted edits, `index.json` and `module.json` keep the original values under `edited`. The next build uses the edited asset. Run `python -m tools.petz.assets verify --game-dir <installation>` to list accepted edits against an original installation.

Use `python -m server.petz.additional_assets --plan <plan.json>` to import legacy downloads. To recreate this entire tree from an original installation, run `python -m tools.petz.assets extract`. Extraction replaces local asset edits.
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
    rows = [kind.README for kind in registered if getattr(kind, "README", None)]
    text = README
    if rows:
        text += "\n## File formats\n\n| Files | Contents |\n| --- | --- |\n" + "\n".join(rows) + "\n"
    result["README.md"] = text.encode("utf-8")
    return result
