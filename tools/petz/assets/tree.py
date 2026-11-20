"""Where each file of the installation (and each project addition) lives in resources/petz/, by what it is."""

from __future__ import annotations

import json
from pathlib import Path, PurePosixPath

# The tree of named asset files is resources/petz/ itself. The files the runtime reads are built from it into the
# asset directory (server.petz.asset_root.ASSET_ROOT, build/resources/petz by default), never into resources/petz/.
GAME_ROOT = Path(__file__).resolve().parents[3] / "resources" / "petz"

# Whole modules with a fixed place. Order = storage order for duplicates (an earlier module keeps the copy).
MODULES = {
    "Petz 5.exe": "program",
    "Resource/Petz 5 Rez.dll": "common",
    "Resource/Catz 5 Rez.dll": "species/catz",
    "Resource/Dogz 5 Rez.dll": "species/dogz",
    "Resource/Petz 5 Snd.dll": "sounds/common",
    "Resource/Catz 5 Snd.dll": "sounds/catz",
    "Resource/Dogz 5 Snd.dll": "sounds/dogz",
    "Resource/Intro Retail.dll": "intro",
    "Resource/Area/Editor.env": "editor",
    # The pig and the bunny: original modules of the Dogz and Catz engines that the port makes adoptable.
    "Resource/Dogz/Pig.dog": "breeds/pigz/Pig",
    "Resource/Catz/Bunny.cat": "breeds/bunnyz/Bunny",
}
# Folders of modules: one module folder per file, named after the file without its extension.
MODULE_FOLDERS = {
    "Resource/Area": ("rooms", ".env"),
    "Resource/Toyz": ("toys", ".toy"),
    "Resource/Clothes": ("clothes", ".clo"),
    "Resource/Catz": ("breeds/catz", ".cat"),
    "Resource/Dogz": ("breeds/dogz", ".dog"),
}
# Folders of plain files, kept under their own names.
PLAIN_FOLDERS = {
    "Resource/Playscene Editor": "sounds/editor",
    "Resource/Songz": "songs",
    "Resource/Wallpaper": "wallpaper",
    "Resource/Downloaded_Textures": "textures",
    "Resource/Online": "links",
    "Skinz": "skins",
    "bunny-sounds": "sounds/bunny",
}
PLAIN_FILES = {
    "Petz5.hlp": "help/Petz5.hlp",
    "Petz5.cnt": "help/Petz5.cnt",
    "petz4-breed-resources.json": "breeds/petz4-breed-resources.json",
}
TEXT_FOLDER = "text"  # loose Resource/*.txt
# Converted font packets (the bundle reads native-application-fonts.json), stored in fonts/ one file per font by
# tools/petz/assets/fonts.py and joined back by the build.
FONTS = ("native-fonts.json", "native-splash-fonts.json", "native-application-fonts.json")
ORDER = ("program", "common", "species", "sounds", "intro", "rooms", "editor", "toys", "clothes", "breeds")
# Everything of the tree directly under resources/petz/. Other entries there (voice/: the speech engines) are not the tree's.
TOP = ("program", "common", "species", "breeds", "sounds", "intro", "rooms", "editor", "toys", "clothes", "textures",
       "songs", "wallpaper", "skins", "help", "text", "links", "fonts", "README.md", "index.json", "index.md")


def tree_path(install: str) -> str:
    """The tree path of an installation (or project source) path: a module folder or a plain file."""
    if install in MODULES:
        return MODULES[install]
    if install in PLAIN_FILES:
        return PLAIN_FILES[install]
    path = PurePosixPath(install)
    parent = path.parent.as_posix()
    if parent in MODULE_FOLDERS:
        folder, suffix = MODULE_FOLDERS[parent]
        if path.suffix.lower() == suffix:
            return f"{folder}/{path.stem}"
    if parent in PLAIN_FOLDERS:
        return f"{PLAIN_FOLDERS[parent]}/{path.name}"
    if parent == "Resource" and path.suffix.lower() == ".txt":
        return f"{TEXT_FOLDER}/{path.name}"
    raise ValueError(f"No place in resources/petz/ for {install!r}; add it to tools/petz/assets/tree.py")


def order_key(tree: str) -> tuple:
    """Storage order of module folders and files: the ORDER table, then by path."""
    head = tree.split("/", 1)[0]
    return (ORDER.index(head) if head in ORDER else len(ORDER), tree.lower())


def tree_files(root: Path = GAME_ROOT):
    """Every file of the tree (TOP entries only), sorted."""
    for name in TOP:
        path = root / name
        if path.is_file():
            yield path
        elif path.is_dir():
            yield from sorted(p for p in path.rglob("*") if p.is_file())


def indexed_files(root: Path = GAME_ROOT) -> list:
    """The files the tree's index.json says it holds, with index.json, index.md and README.md ([] without an index).
    Previews and files of other tools in the same folders are not among them."""
    if not (root / "index.json").is_file():
        return []
    index = json.loads((root / "index.json").read_text(encoding="utf-8"))
    names = {"README.md", "index.json", "index.md"}
    names |= {f"{row['tree']}/module.json" for row in index["modules"]}
    names |= {row["path"] for row in index["assets"] if "storedAt" not in row}
    names |= {row["tree"] for row in index["files"]}
    names |= {item["file"] for row in index["files"] for item in row.get("pictures", ())}  # the help's, the Petz 4 rows'
    names |= {f"fonts/{path}" for path in index.get("fonts", {}).get("files", [])}
    return sorted(root / name for name in names)
