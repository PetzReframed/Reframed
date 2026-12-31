"""Run browser modules that import other modules in a prepared Babyz page (babyz/storage.md).

A prepared page is one file, so it cannot fetch a module by its path. Each module of the entries and of their static
imports becomes an entry of the page's import map under a bare name, its source a data URL, and every relative
specifier that names one of them is renamed to that bare name. A dynamic import is renamed when it names one of them and
is not followed. The hosted writer turns the map into content-hashed files (hosted_nursery.py)."""

from base64 import b64encode
import json
from pathlib import Path
import re

WEB = Path(__file__).resolve().parents[2] / "web"
NAMESPACE = "babyz-module/"
# The literal relative specifier of an import or export declaration, of a side-effect import or of a dynamic import.
SPECIFIER = re.compile(r"""(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(['"])(\.\.?/[^'"\r\n]+)\2""")
TYPES = {".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json"}
SAVE_COPY_MODULE = WEB / "babyz/save-copy.mjs"
STORAGE_MODULE = WEB / "babyz/storage-page.mjs"
# The category closets, which the Kitchen's food closet and the record cabinet also import (babyz/rooms.md#the-closets).
CLOSET_MODULE = WEB / "babyz/closet.mjs"
# The dolls and the baby's frames drawn live with the shared ball renderer, whose modules it imports
# (babyz/live-drawing.md#on-the-pages).
LIVE_MODULE = WEB / "babyz/live-models-page.mjs"
DOLL_MODULE = WEB / "babyz/doll.mjs"
SPEECH_MODULE = WEB / "babyz/speech.mjs"
# The hosted stock house loads Back Up and Restore in advance. In other rooms the storage
# controls load that module at first use.
ROOM_MODULES = (SAVE_COPY_MODULE, STORAGE_MODULE, WEB / "babyz/backup.mjs", CLOSET_MODULE, LIVE_MODULE, SPEECH_MODULE,
                WEB / "babyz/crib-toys.mjs", WEB / "babyz/record-audio.mjs")
# The Back Yard's bunny imports the live drawing used by the baby (babyz/toys.md#the-bunny).
BUNNY_MODULE = WEB / "babyz/bunny.mjs"
# The butterflies in the Attic and Back Yard import the bubbles' random walks
# (babyz/toys.md#the-flowers-and-the-butterflies).
BUTTERFLY_MODULE = WEB / "babyz/butterflies.mjs"
# The house page's map adds travel between its rooms (babyz/travel.md), classic menus/dialogs, the start screen,
# the butterflies and the bunny.
HOUSE_MODULE = WEB / "babyz/house-travel.mjs"
CLASSIC_UI_MODULE = WEB / "babyz/classic-ui.mjs"
PETZ_CASE_MODULE = WEB / "babyz/petz-case.mjs"
START_PAGE_MODULE = WEB / "babyz/start-page.mjs"
BUNDLE_MODULE = WEB / "babyz/bundle.mjs"
RAW_POSES_MODULE = WEB / "babyz/raw-poses.mjs"
BALLZ_ANIMATIONS_MODULE = WEB / "shared/ballz-animations.js"
HOUSE_MODULES = (*ROOM_MODULES, HOUSE_MODULE, CLASSIC_UI_MODULE, PETZ_CASE_MODULE, START_PAGE_MODULE, BUNDLE_MODULE,
                 RAW_POSES_MODULE, BALLZ_ANIMATIONS_MODULE, BUTTERFLY_MODULE, BUNNY_MODULE)


def bare_name(path: Path, root: Path = WEB) -> str:
    path = Path(path).resolve()
    if path.suffix not in TYPES:
        raise ValueError(f"Not a page module: {path.name}")
    return NAMESPACE + path.relative_to(root.resolve()).as_posix()


def module_sources(entries, root: Path = WEB) -> dict[str, tuple[str, str]]:
    """Each module by bare name: its media type and its source with the renamed specifiers."""
    sources = {}
    pending = [Path(entry).resolve() for entry in entries]
    while pending:
        path = pending.pop()
        if path in sources:
            continue
        sources[path] = text = path.read_text(encoding="utf-8")
        if path.suffix != ".json":
            pending.extend((path.parent / match[3]).resolve() for match in SPECIFIER.finditer(text)
                           if "(" not in match[1])

    def rename(path, text):
        def specifier(match):
            target = (path.parent / match[3]).resolve()
            if target not in sources:
                return match[0]
            return match[1] + match[2] + bare_name(target, root) + match[2]
        return text if path.suffix == ".json" else SPECIFIER.sub(specifier, text)

    return {bare_name(path, root): (TYPES[path.suffix], rename(path, text))
            for path, text in sorted(sources.items())}


def import_map(entries, root: Path = WEB) -> str:
    imports = {name: f"data:{media};base64,{b64encode(text.encode('utf-8')).decode('ascii')}"
               for name, (media, text) in module_sources(entries, root).items()}
    return f'<script type="importmap">{json.dumps({"imports": imports})}</script>'


def module_script(entry: Path, root: Path = WEB) -> str:
    """An inline module that runs one entry of the page's import map."""
    return f'<script type="module">import "{bare_name(entry, root)}";</script>'


def inline_source(path: Path, root: Path = WEB) -> str:
    """Resolve an inline module's relative imports against the page's import map."""
    path = Path(path).resolve()
    return SPECIFIER.sub(lambda match: match[1] + match[2] + bare_name((path.parent / match[3]).resolve(), root) +
                         match[2], path.read_text(encoding="utf-8"))


def inline_module(path: Path, root: Path = WEB) -> str:
    """A module written into the page with the imports renamed."""
    return f'<script type="module">{inline_source(path, root)}</script>'
