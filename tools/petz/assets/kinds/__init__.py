"""Kind converters: resource bytes <-> named files inside a module folder (layout: Petz5Reframed-Docs/asset-layout.md).

A kind module (tools/petz/assets/kinds/<name>.py) exposes:
  KIND    plain-word folder it writes in every module folder ("bitmaps", "sounds"), or a file stem: KIND "strings"
          may write "strings.json" instead of a folder. Nothing outside KIND/ or KIND.json.
  TYPES   the PE resource types it claims: ints for numeric types (2 = RT_BITMAP), str for named types ("WAV").
  README  optional: a few lines on the file format(s), copied into resources/petz/README.md.
  to_files(entries) -> {module-relative path: bytes}; sets entry.file (the file that holds the entry) on every entry
          and may set entry.note (JSON-serializable dict, saved in module.json and handed back to from_files).
          A .bmp file it writes is stored in the tree as <stem>.jxl (tools/petz/assets/pictures.py); from_files receives
          the same bitmap bytes under that name. A PCM .wav the sounds kind writes is stored as <stem>.flac
          (tools/petz/assets/sounds_flac.py), and its from_files receives the same .wav bytes under that name.
  from_files(files, entries) -> {entry: resource bytes}; files = every file of this kind in the module folder.
  prepare(entries)  optional: called once by extract before any to_files, with every entry of every module (data and
          install set), e.g. to find labels in another module's lists. Not called by build: from_files must not need it.
The pipeline checks every returned resource against the size and SHA-256 recorded in module.json.
"""

from __future__ import annotations

from dataclasses import dataclass, field
import importlib
import json
import re

# One line per kind module, added by the agent that owns it once its round-trip test passes (A, B, C, D).
KIND_MODULES = (
    "sounds",  # C: WAV
    "strings",  # D: RT_STRING 6 -> strings.json
    "dialogs",  # D: RT_DIALOG 5
    "menus",  # D: RT_MENU 4
    "accelerators",  # D: RT_ACCELERATOR 9
    "version",  # D: RT_VERSION 16 -> version.json
    "load_info",  # D: RT_RCDATA 10 (LoadInfo records) -> load info.json
    "state_names",  # D: STBL
    "text",  # D: TXT, LOG, OUT
    "lnz",  # D: LNZ, CLZ
    "scripts",  # D: SCP
    "animations",  # D: BHD, BDT
    "surface_maps",  # D: SRF
    "bitmaps",  # B: RT_BITMAP 2, BMP -> .bmp
    "icons",  # B: RT_GROUP_ICON 14 + RT_ICON 3 -> .ico
    "cursors",  # B: RT_GROUP_CURSOR 12 + RT_CURSOR 1 -> .cur
    "palettes",  # B: ACT -> .act
    "sprites",  # B: SPR -> .spr + .preview.png
    "filmstrips",  # B: FLH + FLM -> .flh + .bmp sheet
)

RT_NAMES = {1: "RT_CURSOR", 2: "RT_BITMAP", 3: "RT_ICON", 4: "RT_MENU", 5: "RT_DIALOG", 6: "RT_STRING", 7: "RT_FONTDIR",
            8: "RT_FONT", 9: "RT_ACCELERATOR", 10: "RT_RCDATA", 11: "RT_MESSAGETABLE", 12: "RT_GROUP_CURSOR",
            14: "RT_GROUP_ICON", 16: "RT_VERSION", 17: "RT_DLGINCLUDE", 19: "RT_PLUGPLAY", 20: "RT_VXD",
            21: "RT_ANICURSOR", 22: "RT_ANIICON", 23: "RT_HTML", 24: "RT_MANIFEST"}


@dataclass(eq=False)
class Entry:
    """One resource of a module. Hashable by identity, so {entry: bytes} works."""
    type: int | str          # numeric type id or type name, exactly as in the PE directory
    name: int | str          # numeric id or name, exactly as in the PE directory
    language: int            # LANGID (1033 for every resource of this game)
    codepage: int = 0        # IMAGE_RESOURCE_DATA_ENTRY.CodePage
    data: bytes | None = None  # the resource bytes in to_files; None in from_files
    file: str | None = None  # module-relative path of the file holding it (set by to_files)
    note: dict = field(default_factory=dict)  # kind notes (set by to_files, given back to from_files)
    module: str = ""         # tree path of the module folder, e.g. "toys/Ball"
    install: str = ""        # original installation path, e.g. "Resource/Toyz/Ball.toy"
    size: int = 0
    sha256: str = ""
    module_entries: list = field(default_factory=list, repr=False)  # every entry of the same module (context)
    rva: int = 0             # where the data sits in the module (pipeline-owned; kinds ignore it)
    picture: dict | None = None  # the recipe of a bitmap file the tree stores as JPEG XL (pipeline-owned)
    sound: dict | None = None  # the recipe of a .wav file the tree stores as FLAC (pipeline-owned)

    @property
    def key(self) -> tuple:
        return (self.type, self.name, self.language)


def type_folder(kind: int | str) -> str:
    """Folder of the raw fallback for a type: data/WAV, data/RT_RCDATA, data/240."""
    return safe_name(kind) if isinstance(kind, str) else RT_NAMES.get(kind, str(kind))


_FORBIDDEN = re.compile(r'[\\/:*?"<>|\x00-\x1f]')
_RESERVED = {"CON", "PRN", "AUX", "NUL", *(f"COM{i}" for i in range(10)), *(f"LPT{i}" for i in range(10))}


def safe_name(text: str, limit: int = 80) -> str:
    """A Windows-safe file or folder name made from game text: forbidden characters become spaces, spaces collapse."""
    text = " ".join(_FORBIDDEN.sub(" ", str(text)).split())[:limit].rstrip(" .")
    if not text or text.split(".")[0].upper() in _RESERVED:
        text = "_" + text
    return text


def stem(entry: Entry, label: str | None = None) -> str:
    """File name stem: "<id>" or "<id> <label>" for numeric ids, the resource name for named resources.
    A label is a plain-word name found in the game's own data (never guessed). The language is appended,
    " (1031)", only when the module has the same type and name in more than one language."""
    base = str(entry.name) if isinstance(entry.name, int) else safe_name(entry.name)
    if label:
        base = f"{base} {safe_name(label, 60)}"
    languages = {e.language for e in entry.module_entries if (e.type, e.name) == (entry.type, entry.name)}
    return f"{base} ({entry.language})" if len(languages) > 1 else base


# --- the raw fallback: anything no kind claims is kept as it is, under data/<TYPE>/ ---------------------------

class _Raw:
    KIND = "data"
    TYPES = ()
    README = "data/<TYPE>/<name>.bin: resources of a type no kind converts yet, byte for byte."

    @staticmethod
    def to_files(entries):
        files = {}
        for entry in entries:
            entry.file = f"data/{type_folder(entry.type)}/{stem(entry)}.bin"
            files[entry.file] = entry.data
        return files

    @staticmethod
    def from_files(files, entries):
        return {entry: files[entry.file] for entry in entries}


RAW = _Raw()


def kinds() -> list:
    """The registered kind modules, checked: unique KIND, unique type claims."""
    modules = [importlib.import_module(f"tools.petz.assets.kinds.{name}") for name in KIND_MODULES]
    names, claims = set(), {}
    for module in modules:
        if not isinstance(module.KIND, str) or not re.fullmatch(r"[a-z][a-z0-9 -]*", module.KIND) or module.KIND in names | {"data", "pe", "module"}:
            raise ValueError(f"Kind {module.__name__}: KIND must be a unique lower-case plain-word name, not {module.KIND!r}")
        names.add(module.KIND)
        for kind in module.TYPES:
            if kind in claims:
                raise ValueError(f"Resource type {kind!r} is claimed by {claims[kind].__name__} and {module.__name__}")
            claims[kind] = module
    return modules


def kind_for(kind: int | str, registered: list | None = None):
    """The kind module that claims a resource type, else the raw fallback."""
    for module in kinds() if registered is None else registered:
        if kind in module.TYPES:
            return module
    return RAW


def owns(kind_module, path: str) -> bool:
    """Whether a module-relative path belongs to a kind (inside KIND/ or exactly KIND.json)."""
    return path.startswith(kind_module.KIND + "/") or path == kind_module.KIND + ".json"


def is_preview(path: str) -> bool:
    """A derived preview ("<stem>.preview.png"): made by extract (or python -m tools.petz.assets previews), never read
    back by from_files, not tracked in Git and not listed in the index."""
    return ".preview." in path.rsplit("/", 1)[-1]


def roundtrip(kind_module, entries: list) -> list:
    """Run a kind both ways on resources that carry data, as the pipeline does: notes go through JSON, data is
    withheld from from_files. Returns the entries whose bytes do not come back exactly (empty list = exact)."""
    files = kind_module.to_files(entries)
    if not all(isinstance(path, str) and isinstance(data, bytes) and owns(kind_module, path) for path, data in files.items()):
        raise ValueError(f"{kind_module.__name__}: files must be bytes inside {kind_module.KIND}/ or {kind_module.KIND}.json")
    lower = {}
    for path in files:
        if lower.setdefault(path.lower(), path) != path:
            raise ValueError(f"{kind_module.__name__}: {path!r} and {lower[path.lower()]!r} differ only in case")
    blank = []
    for entry in entries:
        if entry.file not in files:
            raise ValueError(f"{kind_module.__name__}: {entry.key} names no written file: {entry.file!r}")
        blank.append(Entry(entry.type, entry.name, entry.language, entry.codepage, None, entry.file,
                           json.loads(json.dumps(entry.note)), entry.module, entry.install, entry.size, entry.sha256))
    for copy in blank:
        copy.module_entries = blank
    back = kind_module.from_files(dict(files), blank)
    return [entry for entry, copy in zip(entries, blank) if back.get(copy) != entry.data]
