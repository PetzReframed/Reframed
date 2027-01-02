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
    "Resource/Petz 5 Snd.dll": "sounds/common",
    "Resource/Intro Retail.dll": "intro",
    "Resource/Area/Editor.env": "editor",
}
# The species, one row each. A species' folders are species/<name>/ (what its breeds share), sounds/<name>/ (its
# sounds) and breeds/<name>/<breed>/ (one module folder per breed file); a new species is a row here and its folders.
# install, suffix: the installation folder of its breed files and their ending. shared, library: the installation
# modules of species/<name> and sounds/<name>. breeds: its breed files, for a species the installation keeps in
# another's folder (the pig is a breed file of the Dogz engine, the bunny of the Catz engine; the port makes them
# adoptable). sounds: the project's folder of loose sounds of its own. A species' restored rows
# (restored-breed-rows/<name>.json, server/petz/native_restored_breed_rows.py) are breeds/<name>/restored-rows.json.
RESTORED_ROWS = "restored-breed-rows"
SPECIES = {
    "catz": {"install": "Resource/Catz", "suffix": ".cat", "shared": "Resource/Catz 5 Rez.dll",
             "library": "Resource/Catz 5 Snd.dll"},
    "dogz": {"install": "Resource/Dogz", "suffix": ".dog", "shared": "Resource/Dogz 5 Rez.dll",
             "library": "Resource/Dogz 5 Snd.dll"},
    "pigz": {"install": "Resource/Dogz", "suffix": ".dog", "breeds": ("Pig",)},
    "bunnyz": {"install": "Resource/Catz", "suffix": ".cat", "breeds": ("Bunny",), "sounds": "bunny-sounds"},
    "horsez": {"install": "Resource/Catz", "suffix": ".cat", "port": True},
}
# Folders of modules: one module folder per file, named after the file without its extension.
MODULE_FOLDERS = {
    "Resource/Area": ("rooms", ".env"),
    "Resource/Toyz": ("toys", ".toy"),
    "Resource/Clothes": ("clothes", ".clo"),
}
# Folders of plain files, kept under their own names.
PLAIN_FOLDERS = {
    "Resource/Playscene Editor": "sounds/editor",
    "Resource/Songz": "songs",
    "Resource/Wallpaper": "wallpaper",
    "Resource/Downloaded_Textures": "textures",
    "Resource/Online": "links",
    "Skinz": "skins",
}
PLAIN_FILES = {
    "Petz5.hlp": "help/Petz5.hlp",
    "Petz5.cnt": "help/Petz5.cnt",
}
TEXT_FOLDER = "text"  # loose Resource/*.txt
# Module files kept once outside the tree, {tree path: where the file is, relative to the tree}: what another game of
# the project shows too lives in resources/shared/. The module's module.json ("shared") and the file's index row
# ("storedAt") name the place, as they do for the pe/ parts stored once, and index.json in the place's folder records
# what each file is (extract.outside_records), for a reader without this tree.
# photo/: the program's four postcards (227-230), the Postcards window's picture (233) and the camera tile of the photo
# window (234), which Oddballz's photo and Postcards windows show too.
OUTSIDE = {f"program/bitmaps/{number}.jxl": f"../shared/photo/{number}.jxl" for number in (227, 228, 229, 230, 233, 234)}
# Converted font packets (the bundle reads native-application-fonts.json), stored in fonts/ one file per font by
# tools/petz/assets/fonts.py and joined back by the build.
FONTS = ("native-fonts.json", "native-splash-fonts.json", "native-application-fonts.json")
ORDER = ("program", "common", "species", "sounds", "intro", "rooms", "editor", "toys", "clothes", "breeds")
# Everything of the tree directly under resources/petz/. Other entries there (voice/: the speech engines) are not the tree's.
TOP = ("program", "common", "species", "breeds", "sounds", "intro", "rooms", "editor", "toys", "clothes", "textures",
       "songs", "wallpaper", "skins", "help", "text", "links", "fonts", "README.md", "index.json", "index.md")


def species_path(install: str) -> str | None:
    """The tree path of a species' file by the SPECIES table (None: not a species' file)."""
    path = PurePosixPath(install)
    parent = path.parent.as_posix()
    for name, row in sorted(SPECIES.items(), key=lambda item: "breeds" not in item[1]):  # named breed files first
        if row.get("port"):
            continue
        if install == row.get("shared"):
            return f"species/{name}"
        if install == row.get("library"):
            return f"sounds/{name}"
        if parent == row.get("sounds"):
            return f"sounds/{name}/{path.name}"
        if install == f"{RESTORED_ROWS}/{name}.json":
            return f"breeds/{name}/restored-rows.json"
        if parent == row["install"] and path.suffix.lower() == row["suffix"] and path.stem in row.get("breeds", (path.stem,)):
            return f"breeds/{name}/{path.stem}"
    return None


def tree_path(install: str) -> str:
    """The tree path of an installation (or project source) path: a module folder or a plain file."""
    if install in MODULES:
        return MODULES[install]
    if install in PLAIN_FILES:
        return PLAIN_FILES[install]
    species = species_path(install)
    if species:
        return species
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
    names |= {row.get("storedAt", row["path"]) for row in index["assets"]}  # a copy stored once; a file kept outside
    names |= {row["tree"] for row in index["files"]}
    names |= {item["file"] for row in index["files"] for item in row.get("pictures", ())}  # the help's, the Petz 4 rows'
    names |= {f"fonts/{path}" for path in index.get("fonts", {}).get("files", [])}
    return sorted(root / name for name in names)
