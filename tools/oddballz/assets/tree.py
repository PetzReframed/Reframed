"""Where each file of the Oddballz disk and of the downloadable eggs lives in resources/oddballz/, or why it is not
imported."""

from __future__ import annotations

from pathlib import Path, PurePosixPath

from server.oddballz.downloads import INFO
from tools.petz.assets.kinds import safe_name

TREE_ROOT = Path(__file__).resolve().parents[3] / "resources/oddballz"
BUILD_ROOT = TREE_ROOT.parents[1] / "build" / "resources" / "oddballz"

# How a module is kept: "module" = rebuilt whole from its ne/ parts and its resources; "resources" = a program, whose
# resources are imported and whose code is not kept (as Petz 5.exe in resources/petz/program): the file is not rebuilt.
MODULES = {  # packed in the archives
    "ODDBALLZ.WAD": ("program", "resources"),     # the program
    "ODDBALLZ.EXE": ("loader", "resources"),      # loads WinG, then the program
    "ODDZREZ.DLL": ("common/base", "module"),     # art, animations, scripts: the Starter Kit core
    "ODDZREZX.DLL": ("common/retail", "module"),  # the retail extension
    "ODDZSND.DLL": ("sounds/base", "module"),
    "ODDZSNDX.DLL": ("sounds/retail", "module"),
}
LOOSE_MODULES = {  # loose on the disk: the startup screens' dialogs, in Starter Kit and in retail wording
    "ODDZITRO.DLL": ("startup/starter", "module"),
    "ODDZITRX.DLL": ("startup/retail", "module"),
}
EGGS = "EGGZ"  # EGGZ/<NAME>/<NAME>.ODD and .ODX -> eggs/<NAME>/odd and eggs/<NAME>/odx
FOLDERS = {"ART/PLAYPENZ": ("playpens", ".BMP"), "ART/TEXTURES": ("textures", ".BMP"), "SONGS": ("songs", ".WAV")}
FILES = {"README.TXT": "text/README.TXT", "ODDZHELP.HLP": "help/ODDZHELP.HLP"}
ORDER = ("program", "loader", "startup", "common", "sounds", "eggs", "playpens", "textures", "songs", "help", "text")
TOP = ORDER + ("README.md", "index.json", "index.md")

INSTALLER = "installer: its programs, scripts and listings are not part of the game"
MICROSOFT = "Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it"
HMI = "HMI Sound Operating System library (third party): the port does not run it"
STARTER_KIT = "Starter Kit maker (out of scope)"
SCREEN_SAVER = "screen saver (out of scope)"
SKIPPED_LOOSE = {"SETUP.EXE": INSTALLER, "SETUP.INS": INSTALLER, "SETUP.PKG": INSTALLER, "AUTORUN.INF": INSTALLER}
SKIPPED = {"SOSLIBOD.DLL": HMI, "OSNDCLBK.DLL": HMI, "ODDBALLZ.SCR": SCREEN_SAVER, "_ISRES.DLL": INSTALLER}


class TreeError(ValueError):
    """A file of the disk that has no place in the tree and no reason to be left out."""


def place(archive: str | None, path: str) -> tuple:
    """("module", tree folder, how it is kept), ("file", tree path) or ("skip", reason) for a file of the disk:
    path inside the archive it is packed in, or its name when it lies loose on the disk (archive None)."""
    upper = path.upper()
    name = PurePosixPath(path).name
    folder = PurePosixPath(upper).parent.as_posix()
    if archive is None:
        if upper in SKIPPED_LOOSE:
            return ("skip", SKIPPED_LOOSE[upper])
        if upper in FILES:
            return ("file", FILES[upper])
    elif folder == "WINSYS":
        return ("skip", MICROSOFT)
    elif folder == "STARTKIT":
        return ("skip", STARTER_KIT)
    elif upper in SKIPPED or (folder == "." and upper.endswith(".LST")):
        return ("skip", SKIPPED.get(upper, INSTALLER))
    elif folder in FOLDERS and upper.endswith(FOLDERS[folder][1]):
        return ("file", f"{FOLDERS[folder][0]}/{safe_name(name)}")
    elif folder.startswith(EGGS + "/") and folder.count("/") == 1 and upper[-4:] in (".ODD", ".ODX"):
        return ("module", f"eggs/{safe_name(PurePosixPath(path).parent.name)}/{upper[-3:].lower()}", "module")
    modules = LOOSE_MODULES if archive is None else MODULES
    if upper in modules:
        return ("module", *modules[upper])
    raise TreeError(f"no place in resources/oddballz/ for {path!r}" + (f" of {archive}" if archive else " on the disk")
                    + "; add it to tools/oddballz/assets/tree.py")


def place_download(paths: list) -> dict:
    """{path: ("module", tree folder, "module", installed path) or ("file", tree path, installed path)} for the files
    of one downloadable egg's cabinet, which must be <NAME>.ODD, <NAME>.ODX (any case) and espinfo.inf. The egg goes
    where the disk's eggs go (eggs/<NAME>/odd, odx) with espinfo.inf beside it; installed, as EGGZ/<NAME>/<file>."""
    kinds = {PurePosixPath(path).suffix.upper(): path for path in paths}
    eggs = {PurePosixPath(kinds[suffix]).stem.upper() for suffix in (".ODD", ".ODX") if suffix in kinds}
    if len(paths) != 3 or sorted(kinds) != [".INF", ".ODD", ".ODX"] or len(eggs) != 1 or kinds[".INF"].lower() != INFO \
            or any("/" in path for path in paths):
        raise TreeError(f"a downloadable egg holds <NAME>.ODD, <NAME>.ODX and {INFO}, not {sorted(paths)}")
    name = safe_name(eggs.pop())
    return {kinds[".ODD"]: ("module", f"eggs/{name}/odd", "module", f"{EGGS}/{name}/{kinds['.ODD']}"),
            kinds[".ODX"]: ("module", f"eggs/{name}/odx", "module", f"{EGGS}/{name}/{kinds['.ODX']}"),
            kinds[".INF"]: ("file", f"eggs/{name}/{INFO}", f"{EGGS}/{name}/{kinds['.INF']}")}


def order_key(tree: str) -> tuple:
    head = tree.split("/", 1)[0]
    return (ORDER.index(head) if head in ORDER else len(ORDER), tree.lower())
