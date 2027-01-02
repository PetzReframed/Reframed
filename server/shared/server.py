"""Local-only development server. Not a public production HTTP server."""

from __future__ import annotations

import argparse
from base64 import b64encode
from functools import lru_cache
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import logging
import os
import socket
import threading
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit

from server.shared.runtime_config import load_runtime_config
from server.shared.browser_i18n import browser_i18n_module
from server.shared.crash_reports import CrashReportStore, ReportRejected, load_crash_report_config, report_build_id, validate_crash_report_json, warn_crash_report_storage
from server.petz.rehoming import RehomingRejected, RehomingStore, load_breeds, load_rehoming_config
from server.petz.mods import load_mods_config
from server.shared.babyz_house import HOUSE_MARKER, load_stock_house, requested_part, with_babyz_card
from server.shared.public_url import load_public_url, load_update_feed_url, with_public_url
from server.shared.game_chooser import (BABYZ_PAGE, PETZ_PAGE, PETZ_REDIRECTS, retired_petz_mode, GAMES_PAGE,
                                        ODDBALLZ_BUNDLE, ODDBALLZ_PAGE, load_babyz_enabled, load_game_chooser,
                                        load_oddballz_max_creatures)
from server.shared.game_versions import compute_game_versions
from server.shared.changelog import GAME_ROUTES
from server.petz.assets import MAX_FRAME_TRACE, AssetError, AssetStore
from server.petz.audio import AUDIO_ROOT, SoundLibrary
from server.petz.import_assets import ASSET_ROOT, load_project_assets
from server.petz.scp import ScriptLibrary
from server.petz.textures import TEXTURE_ROOT, TextureLibrary
from server.petz.ui_assets import ToolboxAssets
from server.petz.cursor import CursorAssets
from server.petz.native_palette_resources import native_palette_sources
from server.petz.native_state_name_resources import native_state_name_sources
from server.petz.native_shell_media_resources import native_shell_media_sources
from server.petz.native_application_icon_resources import native_application_icon_sources
from server.petz.native_application_splash_resources import native_application_splash_sources
from server.petz.native_help_resources import HELP_PACKET
from server.petz.native_application_ui_resources import native_application_ui_sources
from server.petz.native_texture_resources import native_startup_resource_packet
from server.petz.native_adoption_resources import native_adoption_resource_packet
from server.petz.native_family_room_resources import native_family_room_resource_packet
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet
from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from server.petz.native_case_resources import native_case_resource_packet
from server.petz.native_mouse_resources import native_mouse_resource_packet
from server.petz.native_intro_resources import native_intro_resource_packet
from server.petz.native_editor_resources import native_editor_resource_packet
from server.petz.native_case_toy_resources import native_case_toy_resource_packet
from server.petz.native_sound_resources import native_sound_resource_packet
from server.petz.native_font_transport import load_native_font_packet
from server.petz.native_toy_resources import native_toy_resource_packet
from server.petz.native_clothing_resources import native_clothing_catalog, native_clothing_resource_packet
from server.petz.native_voice_resources import native_voice_resources
from server.petz.voice_engine import KEPT_ROUTES, VOICE_ROOT, kept_voice_file, load_voice_engine_dir, voice_engine_file, voice_engines

# Worker scripts of the voice commands option (see send_data).
VOICE_WORKER_SCRIPTS = frozenset({"/shared/browser-voice-recognizer-worker.js", "/voice/engine/moonshine.mjs"})

WEB_ROOT = Path(__file__).resolve().parents[2] / "web"
PET_SAMPLE_ROOT = WEB_ROOT.parent / "local" / "pet-samples"
# The development checks' sample pets in the git-ignored folder above, a dog and a cat: tests/petz/built_pets.py
# sample_pets() builds them through the port's adoption.
PET_SAMPLES = {"dog": "Dog.pet", "cat": "Cat.pet"}
# The files the source server answers from web/ and their types. A file of a served folder has the address of its own
# path, so a new browser module is served because it is in its folder: nothing lists it by name. A file whose type is
# not below stops the import with its name, so that a new kind of file is given its type here and a stray file is seen.
CONTENT_TYPES = {".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
                 ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
                 ".wasm": "application/wasm", ".png": "image/png", ".jxl": "image/jxl",
                 ".ico": "image/x-icon", ".LICENSE": "text/plain; charset=utf-8"}
HTML, JAVASCRIPT, JSON_TEXT = "text/html; charset=utf-8", CONTENT_TYPES[".js"], CONTENT_TYPES[".json"]
PETZ_PLAYER_PAGE = '/tools/petz-player/'
IMAGE_MAKER_PAGE = '/tools/image-maker/'
BREED_CONVERTER_PAGE = '/tools/breed-converter/'
PUBLIC_PAGES = (PETZ_PAGE, '/petz/diagnostics.html', PETZ_PLAYER_PAGE, IMAGE_MAKER_PAGE, BREED_CONVERTER_PAGE, GAMES_PAGE, ODDBALLZ_PAGE)


def web_files(folder, *, below=False, root=WEB_ROOT):
    """A route for every file of web/<folder> (and of the folders below it when `below`) at the address of its own
    path. Pages (.html) are left out: each page has the address its route below gives it. A folder the tree does not
    hold gives no routes: the engine artifact carries no pictures, so it has no icon folder."""
    if not (root / folder).is_dir():
        return {}
    files = (root / folder).rglob("*") if below else (root / folder).iterdir()
    routes = {}
    for path in sorted(files):
        if path.is_file() and path.suffix != ".html":
            name = path.relative_to(root).as_posix()
            if path.suffix not in CONTENT_TYPES:
                raise ValueError(f"web/{name} has no content type: name its kind of file in CONTENT_TYPES of server/shared/server.py")
            routes["/" + name] = (name, CONTENT_TYPES[path.suffix])
    return routes


TEST_ROOT = WEB_ROOT.parent / "tests" / "petz"
# The drawing modules of web/oddballz that the Back Yard's ants use (web/shared/backyard-ant-model.js): Petz 5 serves
# them wherever the site runs. Every other file of web/oddballz belongs to Oddballz's page and the game chooser.
ODDBALLZ_DRAWING = frozenset("/oddballz/" + name + ".js" for name in ("art", "ballz", "draw", "lnz", "raster", "shape", "texture"))
ODDBALLZ_FILES = web_files("oddballz")
STATIC = {
    # Petz 5's modules, style and WebAssembly kernels with the editor window (petz/editor/), the modules both games
    # use, the JPEG XL codec with its notices, and the editable name lists.
    **web_files("petz", below=True), **web_files("shared"), **web_files("vendor"), **web_files("content/pet-names", below=True),
    **{route: file for route, file in ODDBALLZ_FILES.items() if route in ODDBALLZ_DRAWING},
    PETZ_PAGE: ("petz/index.html", HTML),
    PETZ_PLAYER_PAGE: ("petz/player/index.html", HTML),
    IMAGE_MAKER_PAGE: ("petz/image/index.html", HTML),
    BREED_CONVERTER_PAGE: ("petz/converter/index.html", HTML),
    "/petz/diagnostics.html": ("petz/diagnostics.html", HTML),
    "/scripts": ("petz/scripts.html", HTML),
    "/textures": ("petz/textures.html", HTML),
    "/pets": ("petz/pets.html", HTML),
    # The site icon: the paw in a frame, drawn by tools/petz/make_site_icons.py. The other files in web/icons
    # (larger sizes and the logo on a background) are kept for the project and are not served.
    "/favicon.ico": ("icons/favicon.ico", "image/x-icon"),
    **{"/icons/" + name: ("icons/" + name, "image/png") for name in ("favicon-16.png", "favicon-32.png", "icon-192.png", "icon-512.png", "icon-96.png")},
    # The editable texts the page reads by name. The other files of web/content (Help pages, the Intro, the dated
    # changelog) are read and answered by their own handlers.
    "/content/ui-en.json": ("content/ui-en.json", JSON_TEXT),
    "/content/help-menu.json": ("content/help-menu.json", JSON_TEXT),
    "/content/help/contents.json": ("content/help/contents.json", JSON_TEXT),
    "/content/about.md": ("content/about.md", "text/markdown; charset=utf-8"),
    "/content/voice-aliases.json": ("content/voice-aliases.json", JSON_TEXT),
    # The browser test pages of tests/petz: every module named *.test.js, the pets they share, the fixtures the game's
    # own pages import, and the four pages. A deployment has no tests folder and refuses these addresses.
    **{"/tests/petz/" + path.name: (path, JAVASCRIPT) for path in sorted(TEST_ROOT.glob("*.test.js"))},
    "/tests/petz/test-pets.js": (TEST_ROOT / "test-pets.js", JAVASCRIPT),
    **{"/tests/petz/" + name + ".js": ("../tests/petz/" + name + ".js", JAVASCRIPT) for name in (
        "native-application-persistence-fixture", "native-two-pet-persistence-fixture", "native-save-pets-case-fixture",
        "native-peer-relationship-diff", "native-two-pet-relationships", "browser-interaction-persistence-fixture")},
    **{"/tests/" + name: (TEST_ROOT / (name + ".html"), HTML) for name in ("pet-save", "breed-file", "scripts", "renderer")},
}
# The game chooser (PETZ_GAME_CHOOSER, server/shared/game_chooser.py; on by default): its page (web/games/) and the page of
# Oddballz, the second game (web/oddballz/), with Babyz's browser modules and card icon (web/babyz/, web/babyz/icons/).
# These routes are answered only when the chooser is on (do_GET); "/petz/" is Petz 5's page either way.
CHOOSER_STATIC = {
    GAMES_PAGE: ("games/index.html", HTML), **web_files("games"),
    ODDBALLZ_PAGE: ("oddballz/index.html", HTML),
    **{route: file for route, file in ODDBALLZ_FILES.items() if route not in ODDBALLZ_DRAWING},
    "/oddballz/content/status.json": ("oddballz/content/status.json", JSON_TEXT),
    "/oddballz/content/help/contents.json": ("oddballz/content/help/contents.json", JSON_TEXT),
    **web_files("oddballz/icons"), **web_files("babyz"), **web_files("babyz/icons"),
}
STATIC.update(CHOOSER_STATIC)
# Each game's combined changelog (its dated files, read on request): Petz 5's wherever the site runs, Oddballz's only
# with the chooser on, as its page.
CHANGELOG_GAMES = {route: game for game, route in GAME_ROUTES.items()}
ODDBALLZ_CHANGELOG = GAME_ROUTES['oddballz']
# A page of Oddballz's own book of the Help (web/oddballz/content/help, listed by its contents.json above), read from the
# source as Petz 5's pages are (/content/help/<name>.md), only with the chooser on.
ODDBALLZ_HELP_PAGE = re.compile(r"/oddballz/content/help/([a-z0-9]+(?:-[a-z0-9]+)*\.md)")
# The Babyz bundle (tools/babyz/assets/bundle.py): its manifest and its content-addressed files, group 1 the file.
BABYZ_BUNDLE = re.compile(r"/api/babyz/bundle/(manifest\.json|[a-f0-9]{64}\.bin)")
LOG = logging.getLogger("petz")


class PetzHTTPServer(ThreadingHTTPServer):
    # Cold module loading can overflow the standard five-connection backlog.
    request_queue_size = 128
    max_request_threads = 64

    def __init__(self, *args, **kwargs):
        self._request_slots = threading.BoundedSemaphore(self.max_request_threads)
        super().__init__(*args, **kwargs)

    def process_request(self, request, client_address):
        # Bound workers before ThreadingMixIn creates a thread, including clients
        # that have not sent their request headers yet.
        if not self._request_slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            request.settimeout(10)
            super().process_request(request, client_address)
        except BaseException:
            self._request_slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._request_slots.release()

class RequestError(ValueError):
    """Invalid HTTP query parameters."""


def redirect_location(target: str, query: str) -> str | None:
    clean_target = target.replace('\r', '').replace('\n', '')
    single_line = query.replace('\r', '').replace('\n', '')
    if (clean_target != target or re.search(r'[\x00-\x1f\x7f]', clean_target)
            or single_line != query or re.search(r'[\x00-\x1f\x7f]', single_line)):
        return None
    return clean_target + ('?' + quote(single_line, safe="!$&'()*+,-./:;=?@%[]") if single_line else '')


@lru_cache(maxsize=8)
def _directory_entries(directory: Path, modified_ns: int) -> dict[str, Path]:
    # Reindex when files are added or removed, including a live development bundle rebuild.
    return {os.path.normcase(entry.name): entry for entry in directory.iterdir()}


def listed_file(directory: Path | None, name: str, *, outside_error: str | None = None) -> Path | None:
    if directory is None:
        return None
    try:
        root = Path(directory).resolve(strict=True)
        entry = _directory_entries(root, root.stat().st_mtime_ns).get(os.path.normcase(name))
        if entry is not None:
            target = entry.resolve(strict=True)
            if not target.is_relative_to(root):
                if outside_error:
                    raise RequestError(outside_error)
                return None
            if target.is_file():
                return target
    except (FileNotFoundError, NotADirectoryError, RuntimeError):
        pass
    return None


def source_module(route: str, *, chooser: bool = False) -> Path | None:
    """Find a module added after startup using only paths from directory listings."""
    if route.startswith("/petz/"):
        directory = WEB_ROOT / "petz"
        parts = route.removeprefix("/petz/").split("/")
    elif route.startswith("/shared/"):
        directory = WEB_ROOT / "shared"
        parts = [route.removeprefix("/shared/")]
    elif chooser and route.startswith("/babyz/"):
        directory = WEB_ROOT / "babyz"
        parts = route.removeprefix("/babyz/").split("/")
    else:
        return None
    if not re.fullmatch(r"[a-zA-Z0-9_-]+\.(?:js|mjs)", parts[-1]):
        return None
    try:
        for part in parts[:-1]:
            if not re.fullmatch(r"[a-zA-Z0-9_-]+", part):
                return None
            child = _directory_entries(directory, directory.stat().st_mtime_ns).get(os.path.normcase(part))
            if child is None or not child.is_dir():
                return None
            resolved = child.resolve(strict=True)
            if resolved.parent != directory:
                return None
            directory = resolved
    except (FileNotFoundError, NotADirectoryError, RuntimeError):
        return None
    return listed_file(directory, parts[-1])


RESTORED_ROOM_PREFIX = "/petz/restored-rooms/"
RESTORED_ROOM_ROOT = WEB_ROOT.parent / "resources" / "restored-rooms"


@lru_cache(maxsize=1)
def restored_room_files(directory: Path) -> dict:
    """Public paths are restricted to the shipped inventory, including its named films."""
    manifest = directory / "rooms.json"
    if not manifest.is_file():
        return {}
    from server.petz.restored_room_files import restored_room_inventory
    routes = {}
    types = {".jxl": "image/jxl", ".json": "application/json", ".wav": "audio/wav", ".txt": "text/plain"}
    for path in restored_room_inventory(directory) - {"rooms.json"}:
        name, filename = path.split("/")
        routes[RESTORED_ROOM_PREFIX + quote(path)] = (name, filename, types.get(Path(filename).suffix, "application/octet-stream"))
    return routes


def restored_family_room_art(directory: Path) -> dict:
    root = directory.resolve()
    room = (root / "Family Room").resolve()
    if not room.is_relative_to(root):
        raise AssetError("Restored Family Room directory is outside its export")

    def resource(filename: str) -> Path:
        path = listed_file(room, filename)
        if path is None:
            raise AssetError(f"Restored Family Room export is missing {filename}")
        return path

    def encoded(filename: str) -> str:
        return b64encode(resource(filename).read_bytes()).decode("ascii")

    try:
        recipe = json.loads(resource("FAMILYROOM.json").read_text(encoding="utf-8"))
    except (UnicodeError, ValueError) as exc:
        raise AssetError("Invalid restored Family Room bitmap recipe") from exc
    films = []
    for prop in ("FIRE", "LAIR_A", "LAIR_B", "SEAT", "WINDOWA"):
        name = "FAMILYROOM_" + prop
        for kind in ("SPR", "FLH"):
            films.append({"name": name, "type": kind, "encoded": encoded(f"{name}.{kind.lower()}")})
    return {"backdrop": {"image": encoded("FAMILYROOM.jxl"), "recipe": recipe}, "films": films}


def query_value(query: dict[str, list[str]], key: str) -> str | None:
    values = query.get(key)
    if values is None:
        return None
    if len(values) != 1 or not values[0]:
        raise RequestError(f"{key} must have exactly one non-empty value")
    return values[0]


def query_integer(query: dict[str, list[str]], key: str, *, max_digits: int = 8) -> int | None:
    value = query_value(query, key)
    if value is None:
        return None
    if not value.isascii() or not value.isdigit() or len(value) > max_digits:
        raise RequestError(f"{key} must be a non-negative integer of at most {max_digits} digits")
    return int(value)


def query_variation_seed(query: dict[str, list[str]]) -> int | None:
    seed = query_integer(query, "variationSeed", max_digits=10)
    if seed is not None and seed > 0xffffffff:
        raise RequestError("variationSeed must be an unsigned 32-bit integer")
    return seed


def resolve_babyz_bundle_root(house: Path | None) -> Path | None:
    """Discover a Babyz bundle directory inside or beside a built house directory."""
    if house is None:
        return None
    base = Path(house)
    for candidate in (base / "bundle", base.parent / "bundle"):
        if (candidate / "manifest.json").is_file():
            return candidate
    return None


def handler_for(store: AssetStore | None = None, audio_root: Path = AUDIO_ROOT,
                texture_root: Path = TEXTURE_ROOT, pet_sample_root: Path = PET_SAMPLE_ROOT,
                font_packet_path: Path = ASSET_ROOT / "native-fonts.json",
                application_bundle_root: Path | None = None, runtime_config: dict | None = None,
                voice_root: Path = VOICE_ROOT, web_root: Path = WEB_ROOT,
                content_images: Path = WEB_ROOT / "content" / "images",
                crash_report_config=None, prepared_runtime=None, rehoming_config=None, mods_config=None,
                public_url: str | None = None, kept_voice_root: Path | None = None,
                game_chooser: bool | None = None, oddballz_bundle_root: Path | None = None,
                oddballz_max_creatures: int | None = None, babyz_house_root: Path | None = None,
                babyz_bundle_root: Path | None = None,
                babyz_enabled: bool | None = None) -> type[BaseHTTPRequestHandler]:
    # web_root serves the STATIC game modules: web/ (checked source, the default
    # here and in tests) or the release build of tools/shared/build_release.py.
    # kept_voice_root: the folder of the voice files a browser keeps (server/petz/voice_engine.py); without one it is
    # PETZ_VOICE_ENGINE_DIR, else voice_root, and none at all for a prepared runtime, which does not contain them.
    from server.petz.horsez_assets import (build_horsez_breeds_bytes, horsez_sources_available,
                                          read_horsez_breeds_bytes)
    from server.petz.runtime_assets import (RuntimeAssets, OPTIONAL_WIDESCREEN_FILES, WIDESCREEN_FILES, WIDESCREEN_SOURCE,
                                          BACKYARD_ANT_SOURCE, read_backyard_ant_model)
    if (store is None) == (prepared_runtime is None):
        raise ValueError('Supply either imported source assets or a prepared runtime')
    widescreen_art = WIDESCREEN_SOURCE
    ant_model = BACKYARD_ANT_SOURCE
    horsez_breeds = None
    if prepared_runtime is not None:
        if not isinstance(prepared_runtime, RuntimeAssets):
            raise TypeError('Expected validated RuntimeAssets')
        if application_bundle_root is not None:
            raise ValueError('Prepared runtime owns its application bundle path')
        widescreen_art = prepared_runtime.root / 'widescreen'
        ant_model = prepared_runtime.backyard_ant_model
        horsez_breeds = prepared_runtime.horsez_breeds
        application_bundle_root = prepared_runtime.application_bundle_root
        help_packet = prepared_runtime.help_packet
        voice_root = prepared_runtime.voice_root
        kept_voice_root = kept_voice_root or load_voice_engine_dir()
    else:
        kept_voice_root = kept_voice_root or load_voice_engine_dir() or voice_root
        application_bundle_root = application_bundle_root or font_packet_path.parent / "native-application"
        help_packet = font_packet_path.parent / HELP_PACKET
    restored_root = prepared_runtime.restored_rooms_root if prepared_runtime is not None else RESTORED_ROOM_ROOT
    runtime_config = dict(load_runtime_config() if runtime_config is None else runtime_config)
    runtime_config.setdefault('roomSet', 'restored' if restored_root and (restored_root / 'rooms.json').is_file() else 'classic')
    build_id = report_build_id(web_root)
    reports = CrashReportStore(crash_report_config or load_crash_report_config(),
        served_roots=(web_root, prepared_runtime.root if prepared_runtime is not None else ASSET_ROOT, content_images), build_id=build_id)
    runtime_config['buildId'] = build_id
    if reports.config.enabled:
        runtime_config['crashReports'] = {
            'enabled': True, 'maxBytes': reports.config.max_bytes, 'buildId': build_id,
            'screenshotEnabled': reports.config.screenshot_enabled,
            'savedDataEnabled': reports.config.saved_data_enabled,
            'maxScreenshotBytes': reports.config.max_screenshot_bytes,
            'maxSavedDataBytes': reports.config.max_saved_data_bytes,
            'maxRequestBytes': reports.config.max_request_bytes}
    else:
        runtime_config.pop('crashReports', None)
    # Rehoming (port addition, off by default): pets given up for other players, server/petz/rehoming.py.
    rehoming_config = rehoming_config or load_rehoming_config()
    rehoming = RehomingStore(rehoming_config, served_roots=(web_root, prepared_runtime.root if prepared_runtime is not None else ASSET_ROOT, content_images),
                             breeds=load_breeds(web_root) if rehoming_config.enabled else ())
    if rehoming_config.enabled:
        runtime_config['rehoming'] = {'enabled': True, 'maxPetBytes': rehoming_config.max_pet_bytes,
                                      'visitSeconds': rehoming_config.visit_seconds, 'adoptedRetentionHours': rehoming_config.adopted_retention_hours}
        if rehoming.names is not None:
            # The name check of shared pets is on: the page fetches its rules (/api/rehoming/name-rules) when a player may share a pet.
            runtime_config['rehoming']['nameFilter'] = True
    else:
        runtime_config.pop('rehoming', None)
    # Mods (port addition, off by default): the page's installer settings and the origins it may fetch from, server/petz/mods.py.
    mods_config = mods_config or load_mods_config()
    if mods_config.enabled:
        runtime_config['mods'] = mods_config.public()
    else:
        runtime_config.pop('mods', None)
    mods_connect = "connect-src 'self' " + ' '.join(mods_config.connect_sources()) + '; ' if mods_config.connect_sources() else ''
    # The feed needs the canonical address in the entry page link preview.
    public_url = load_public_url() if public_url is None else public_url
    feed_url = load_update_feed_url() if public_url else ''
    if feed_url:
        runtime_config['updateFeedUrl'] = feed_url
    else:
        runtime_config.pop('updateFeedUrl', None)
    # The game chooser (off by default): on, its pages are served and the game is told (its Welcome page's Games button).
    chooser = load_game_chooser() if game_chooser is None else game_chooser
    # The most Oddballz creatures out at once (ODDBALLZ_MAX_CREATURES): read and checked at every start, and told
    # to the Oddballz page with the chooser's key, since without the chooser there is no such page.
    creatures = load_oddballz_max_creatures() if oddballz_max_creatures is None else oddballz_max_creatures
    if chooser:
        runtime_config['gameChooser'] = True
        runtime_config['oddballzMaxCreatures'] = creatures
    else:
        runtime_config.pop('gameChooser', None)
        runtime_config.pop('oddballzMaxCreatures', None)
    # The Oddballz bundle's folder (python -m tools.oddballz.assets bundle), sent only with the chooser on; a server
    # without it answers its addresses as files that are not there.
    if oddballz_bundle_root is None:
        oddballz_bundle_root = (prepared_runtime.oddballz_bundle_root if prepared_runtime is not None
                               else ASSET_ROOT.parent / "oddballz" / "bundle")
    explicit_babyz_bundle = babyz_bundle_root is not None
    if babyz_bundle_root is None:
        babyz_bundle_root = (
            resolve_babyz_bundle_root(babyz_house_root)
            or (prepared_runtime.babyz_bundle_root if prepared_runtime is not None
                else ASSET_ROOT.parent / "babyz" / "bundle")
        )
    babyz_on = load_babyz_enabled() if babyz_enabled is None else bool(babyz_enabled)
    babyz_routes = load_stock_house(babyz_house_root) if chooser and babyz_on and babyz_house_root is not None else None
    scripts = ScriptLibrary(store) if store is not None else None
    sounds = SoundLibrary(store, audio_root) if store is not None else None
    textures = TextureLibrary(store, texture_root) if store is not None else None
    toolbox = ToolboxAssets(store) if store is not None else None
    cursors = CursorAssets(store) if store is not None else None

    class Handler(BaseHTTPRequestHandler):
        header_timeout = 10
        body_timeout = 5
        # For the production handler (deploy/server.py), which answers Oddballz's page and files from a compiled release.
        game_chooser = chooser
        served_web_root = web_root
        served_prepared_runtime = prepared_runtime
        served_babyz_bundle_root = babyz_bundle_root
        explicit_babyz_bundle_root = explicit_babyz_bundle
        _version_lock = threading.Lock()
        _cached_versions = None

        @classmethod
        def game_versions(cls):
            if cls._cached_versions is None:
                with cls._version_lock:
                    if cls._cached_versions is None:
                        cls._cached_versions = compute_game_versions(
                            web_root,
                            prepared_runtime=prepared_runtime,
                            chooser=chooser,
                            babyz_routes=babyz_routes,
                            application_bundle_root=application_bundle_root,
                            oddballz_bundle_root=oddballz_bundle_root,
                            restored_root=restored_root,
                            widescreen_art=widescreen_art,
                            ant_model=ant_model,
                            help_packet=help_packet,
                        )
            return dict(cls._cached_versions)

        def is_voice_worker_response(self):
            return urlsplit(self.path).path in VOICE_WORKER_SCRIPTS

        def abort_request(self):
            try:
                self.connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass

        def handle_one_request(self):
            # Absolute header deadline, not an inactivity timeout a drip-fed
            # request can extend indefinitely. Timer count is worker-bounded.
            self._header_deadline = threading.Timer(self.header_timeout, self.abort_request)
            self._header_deadline.daemon = True
            self._header_deadline.start()
            try:
                super().handle_one_request()
            except (ConnectionError, TimeoutError):
                self.close_connection = True
            finally:
                self._header_deadline.cancel()

        def parse_request(self):
            try:
                return super().parse_request()
            finally:
                self._header_deadline.cancel()

        def log_request(self, code='-', size='-'):
            # Rejected upload floods must not become an unbounded access log.
            path = getattr(self, 'path', '').partition('?')[0]
            if path != '/api/crash-reports' and not path.startswith('/api/rehoming/'):
                super().log_request(code, size)

        # Headers and body are two writes: with Nagle's algorithm a small body waits for the client's delayed
        # acknowledgement of the headers (tens to hundreds of milliseconds per small file).
        disable_nagle_algorithm = True

        def response_cache(self, status: int, body: bytes, content_type: str):
            # Development responses stay fresh; production opts in per route.
            return "no-store", None

        def shared_cache(self, status: int):
            # What a CDN or caching proxy in front of the server may do (CDN-Cache-Control), when that differs
            # from what the browser is told in Cache-Control; production opts in per route.
            return None

        def entry_page(self, raw: bytes) -> bytes:
            # A public page as it is sent: with PETZ_PUBLIC_URL its link-preview tags carry full addresses.
            path = urlsplit(self.path).path
            page = with_public_url(raw, public_url, path)
            if babyz_routes and chooser and path == GAMES_PAGE:
                return with_babyz_card(page)
            return page

        def send_file(self, path: Path, content_type: str) -> None:
            body = path.read_bytes()
            self.send_data(200, self.entry_page(body) if urlsplit(self.path).path in PUBLIC_PAGES else body, content_type)

        def send_backyard_ant_model(self, path: Path, body: bytes) -> None:
            self.send_data(200, body, 'application/json')

        def send_horsez_breeds(self, path: Path | None, body: bytes) -> None:
            self.send_data(200, body, 'application/json')

        def send_page_redirect(self, status: int, target: str) -> None:
            # urlsplit discards literal CR, LF and TAB before returning its query.
            query = self.path.partition('#')[0].partition('?')[2]
            location = redirect_location(target, query)
            if location is None:
                self.send_json(400, {'error': 'Invalid redirect query'})
                return
            self.send_response(status)
            if status == 307:
                self.send_header('Cache-Control', 'no-store')
            self.send_header('Location', location)
            self.send_header('Content-Length', '0')
            self.end_headers()

        def send_data(self, status: int, body: bytes, content_type: str, *, content_encoding=None, vary=None,
                      content_range=None) -> None:
            cache_control, etag = self.response_cache(status, body, content_type)
            if status == 200 and self.command == "GET" and etag is not None:
                condition = ",".join(self.headers.get_all("If-None-Match", [])).strip()
                tag = r'(?:W/)?"[\x21\x23-\x7e\x80-\xff]*"'
                valid_list = re.fullmatch(r"\s*" + tag + r"(?:\s*,\s*" + tag + r")*\s*", condition)
                if condition == "*" or (valid_list and any(
                        match.group().removeprefix("W/") == etag
                        for match in re.finditer(tag, condition))):
                    status = 304
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            cors = self.cors_answer()
            if cors is not None:
                route, origin = cors
                vary = ', '.join(filter(None, (vary, 'Origin')))
                if self.command == 'OPTIONS':
                    vary += ', Access-Control-Request-Method, Access-Control-Request-Headers'
                if origin and (self.command != 'OPTIONS' or status == 204):
                    self.send_header('Access-Control-Allow-Origin', origin)
                    if self.command == 'OPTIONS':
                        self.send_header('Access-Control-Allow-Methods', 'GET' if route == 'GET' else 'POST')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            if content_encoding is not None:
                self.send_header("Content-Encoding", content_encoding)
            if vary is not None:
                self.send_header("Vary", vary)
            if status not in (204, 304):
                self.send_header("Content-Length", str(len(body)))
            if content_range is not None:
                self.send_header("Content-Range", content_range)
            self.send_header("Cache-Control", cache_control)
            shared = self.shared_cache(status)
            if shared is not None:
                self.send_header("CDN-Cache-Control", shared)
            if etag is not None:
                self.send_header("ETag", etag)
            self.send_header("X-Content-Type-Options", "nosniff")
            # Cross-origin isolation enables SharedArrayBuffer for the worker Application.
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
            # The page and the game worker (a dedicated worker takes the policy of
            # its script response) may compile WebAssembly for the pixel kernels
            # (native-wasm-kernels.js), but never eval or the Function constructor.
            # Only the optional voice engine's own worker scripts also get
            # 'unsafe-eval', which the engine's Emscripten bindings need.
            voice_worker = self.is_voice_worker_response()
            feed_frame = (f"frame-src 'self' {feed_url}; "
                          if feed_url and status in (200, 304) and urlsplit(self.path).path == PETZ_PAGE else '')
            self.send_header("Content-Security-Policy",
                             "default-src 'self'; img-src 'self' blob:; " + ("connect-src 'self' http: https:; "
                             if status in (200, 304) and self.is_rehome_network_worker_response() else mods_connect)
                             + ("script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; " if voice_worker else "script-src 'self' 'wasm-unsafe-eval'; ")
                             + feed_frame
                             + "style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
            # Only this origin may ask for the microphone (voice commands, off by default).
            self.send_header("Permissions-Policy", "microphone=(self)")
            try:
                self.end_headers()
                if status not in (204, 304):
                    self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                # A room change can cancel a background download while it is being sent.
                self.close_connection = True

        def send_json(self, status: int, payload: dict) -> None:
            self.send_data(status, json.dumps(payload).encode(), "application/json")

        def json_body(self, limit: int, label: str, *, unique_keys=False, before_parse=None, large_body_threshold=None) -> object:
            lengths = self.headers.get_all("Content-Length", [])
            if (len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit()
                    or len(lengths[0]) > len(str(limit)) or not 0 < int(lengths[0]) <= limit
                    or self.headers.get_all("Transfer-Encoding", [])):
                raise RequestError(f"{label} requires a single Content-Length of 1 to {limit} bytes")
            if (len(self.headers.get_all('Content-Type', [])) != 1
                    or self.headers.get_content_type() != "application/json"
                    or self.headers.get_all('Content-Encoding', [])):
                raise RequestError(f"{label} requires application/json")
            self.connection.settimeout(self.body_timeout)
            # Large offers can take longer in total. The socket still times out on a stalled read.
            large = large_body_threshold is not None and int(lengths[0]) > large_body_threshold
            deadline = threading.Timer(60 if large else self.body_timeout, self.abort_request)
            deadline.daemon = True
            deadline.start()
            try:
                data = self.rfile.read(int(lengths[0]))
            finally:
                deadline.cancel()
            if len(data) != int(lengths[0]):
                raise RequestError(f"Truncated {label.lower()} body")
            try:
                if before_parse is not None:
                    before_parse(data)
                def object_pairs(rows):
                    result = {}
                    for key, value in rows:
                        if key in result:
                            raise ValueError('Duplicate JSON key')
                        result[key] = value
                    return result
                return json.loads(data, object_pairs_hook=object_pairs if unique_keys else None)
            except (ValueError, RecursionError) as exc:
                raise RequestError(f"Invalid {label.lower()} JSON") from exc

        @staticmethod
        def frame_ids(value: object, limit: int) -> list[int]:
            if (not isinstance(value, list) or not 1 <= len(value) <= limit
                    or any(type(frame) is not int or not 0 <= frame < 0x40000000 for frame in value)):
                raise RequestError(f"frameIds must contain 1 to {limit} non-negative frame integers")
            return value

        def do_POST(self) -> None:
            self.close_connection = True
            parsed = urlsplit(self.path)
            if parsed.path == '/api/crash-reports':
                self.crash_report(parsed)
                return
            if parsed.path.startswith('/api/rehoming/'):
                self.rehoming_post(parsed)
                return
            if store is None:
                self.send_json(404, {"error": "Not found"})
                return
            individual = parsed.path.startswith("/api/individual-preview/")
            prefix = "/api/individual-preview/" if individual else "/api/frames/"
            breed_id = parsed.path.removeprefix(prefix)
            if not parsed.path.startswith(prefix) or breed_id not in store.breeds:
                self.send_json(404, {"error": "Unknown individual preview breed" if individual else "Unknown frame endpoint or breed"})
                return
            try:
                payload = self.json_body(1048576 if individual else 65536,
                                         "Individual preview request" if individual else "Frame request")
                if individual:
                    if (parsed.query or not isinstance(payload, dict)
                            or set(payload) - {"rawResources"} not in ({"adult", "juvenile", "animation"}, {"adult", "juvenile", "frameIds"})):
                        raise RequestError("Individual preview requires adult, juvenile and either animation or frameIds, without query parameters")
                    if "rawResources" in payload and type(payload["rawResources"]) is not bool:
                        raise RequestError("rawResources must be a boolean")
                    if "frameIds" in payload:
                        frames = self.frame_ids(payload["frameIds"], 256)
                        model, rows = store.individual_model(breed_id, payload["adult"], payload["juvenile"], frame_ids=frames)
                    else:
                        animation = payload["animation"]
                        if type(animation) is not int or not 0 <= animation <= 4095:
                            raise RequestError("Individual animation must be an integer from 0 to 4095")
                        model, rows = store.individual_model(breed_id, payload["adult"], payload["juvenile"], animation)
                    texture_payload = textures.individual(breed_id, rows, model)
                    result = {"model": model, "textures": texture_payload}
                    if payload.get("rawResources", False):
                        result["rawResources"] = store.individual_raw_resources(breed_id, model["resourceFrameIds"])
                        compact = {key: value for key, value in model.items()
                                   if key not in ("rawFrames", "frameRotations", "frameFlags")}
                        compact["sizing"] = {key: value for key, value in model["sizing"].items() if key != "changes"}
                        result["model"] = compact
                    self.send_json(200, result)
                    return
                if not isinstance(payload, dict) or set(payload) != {"frameIds"}:
                    raise RequestError("Frame request must contain only frameIds")
                frames = self.frame_ids(payload["frameIds"], MAX_FRAME_TRACE)
                seed = query_variation_seed(parse_qs(parsed.query, keep_blank_values=True))
                self.send_json(200, store.model(breed_id, frame_ids=frames, variation_seed=seed))
            except RequestError as exc:
                if individual:
                    LOG.warning("Invalid individual preview request")
                else:
                    LOG.warning("Invalid frame request: %s", exc)
                self.send_json(400, {"error": str(exc)})
            except AssetError as exc:
                if individual:
                    LOG.warning("Individual preview failed")
                else:
                    LOG.warning("Frame request failed: %s", exc)
                self.send_json(422, {"error": str(exc)})
            except TimeoutError:
                message = "Individual preview body timed out" if individual else "Frame request body timed out"
                LOG.warning(message)
                self.send_json(408, {"error": message})
            except OSError:
                message = "Could not read individual preview assets" if individual else "Could not read requested frame assets"
                LOG.exception(message)
                self.send_json(500, {"error": message + "; see server log"})

        def crash_report(self, parsed):
            try:
                if parsed.query:
                    raise ReportRejected(400, 'Crash reports do not accept query parameters')
                if not reports.config.enabled:
                    raise ReportRejected(404, 'Crash reporting is disabled')
                origins, hosts = self.headers.get_all('Origin', []), self.headers.get_all('Host', [])
                if len(origins) != 1 or len(hosts) != 1:
                    raise ReportRejected(403, 'Use the game page to send a report')
                origin = urlsplit(origins[0])
                # This server's own page, or a game page of an origin it lists (PETZ_CRASH_REPORTS_ALLOWED_ORIGINS). The
                # desktop game's forwarder (desktop/src/reports.rs) names this server's origin, as its Rehome one does.
                # A report keeps the build it was made by: another deployment or a desktop release has its own, and the
                # stored file adds this server's (Server build).
                if not self.report_cors_origin() and (
                        origin.scheme not in ('http', 'https') or origin.netloc.lower() != hosts[0].lower()
                        or origin.username or origin.password or origin.path or origin.query or origin.fragment
                        or self.headers.get('Sec-Fetch-Site') not in (None, 'same-origin')):
                    raise ReportRejected(403, 'Use the game page to send a report')
                with reports.admission(self.client_address[0]):
                    # Forwarded address headers are deliberately untrusted.
                    lengths = self.headers.get_all('Content-Length', [])
                    if len(lengths) == 1 and lengths[0].isascii() and lengths[0].isdigit() and len(lengths[0]) <= 10 and int(lengths[0]) > reports.config.max_request_bytes:
                        raise ReportRejected(413, 'Crash report is too large')
                    payload = self.json_body(reports.config.max_request_bytes, 'Crash report', unique_keys=True,
                                             before_parse=validate_crash_report_json)
                    receipt = reports.save(payload)
                self.send_json(201, {'id': receipt})
            except ReportRejected as error:
                self.send_json(error.status, {'error': str(error)})
            except (RequestError, ValueError):
                self.send_json(400, {'error': 'Invalid crash report request'})
            except TimeoutError:
                self.send_json(408, {'error': 'Crash report upload timed out'})
            except OSError:
                self.send_json(503, {'error': 'Crash report storage is unavailable'})

        def is_rehome_network_worker_response(self):
            return self.path == '/shared/browser-rehome-network-worker.js'

        def rehome_cors_route(self):
            method = self.headers.get('Access-Control-Request-Method') if self.command == 'OPTIONS' else self.command
            if method == 'GET':
                return 'GET' if re.fullmatch(r'/api/rehoming/(?:pets|name-rules|pets/[0-9a-f]{24}/preview)', self.path) else None
            if method == 'POST':
                return 'POST' if re.fullmatch(r'/api/rehoming/pets(?:/[0-9a-f]{24}/(?:claim|renew|adopted|release|withdraw))?', self.path) else None
            return None

        def rehome_cors_origin(self):
            origins = self.headers.get_all('Origin', [])
            if (len(origins) == 1 and self.rehome_cors_route()
                    and 'Authorization' not in self.headers and 'Cookie' not in self.headers):
                return next((origin for origin in rehoming.config.allowed_origins if origin == origins[0]), None)

        def report_cors_route(self):
            # Reports from a page of another origin: their server's settings (GET) and Send (POST), on one address.
            # The method is answered as a literal, as Rehome's route does, never as the request's own text.
            method = self.headers.get('Access-Control-Request-Method') if self.command == 'OPTIONS' else self.command
            if self.path != '/api/crash-reports':
                return None
            return 'GET' if method == 'GET' else 'POST' if method == 'POST' else None

        def report_cors_origin(self):
            origins = self.headers.get_all('Origin', [])
            if (len(origins) == 1 and self.report_cors_route()
                    and 'Authorization' not in self.headers and 'Cookie' not in self.headers):
                return next((origin for origin in reports.config.allowed_origins if origin == origins[0]), None)

        def cors_answer(self):
            """(method, origin) of a request a page of another origin may make here, Rehome's or a report's, with origin
            None when that page's origin is not listed; None for every other request."""
            if rehoming.config.enabled and rehoming.config.allowed_origins and self.rehome_cors_route():
                return self.rehome_cors_route(), self.rehome_cors_origin()
            if reports.config.enabled and reports.config.allowed_origins and self.report_cors_route():
                return self.report_cors_route(), self.report_cors_origin()
            return None

        def do_OPTIONS(self):
            if rehoming.config.enabled and self.rehome_cors_route():
                allowed = self.rehome_cors_origin
            elif reports.config.enabled and self.report_cors_route():
                allowed = self.report_cors_origin
            else:
                return self.send_json(404, {'error': 'Not found'})
            requested = ','.join(self.headers.get_all('Access-Control-Request-Headers', [])).strip()
            if (not allowed() or len(self.headers.get_all('Access-Control-Request-Method', [])) != 1
                    or requested and requested.lower() != 'content-type'):
                return self.send_json(403, {'error': 'Use the game page'})
            self.send_data(204, b'', 'text/plain')

        def rehoming_post(self, parsed):
            try:
                if parsed.query:
                    raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                if not rehoming.config.enabled:
                    raise RehomingRejected(404, 'Rehoming is disabled')
                origins, hosts = self.headers.get_all('Origin', []), self.headers.get_all('Host', [])
                try:
                    origin = urlsplit(origins[0]) if len(origins) == 1 else None
                except ValueError:
                    origin = None
                same_origin = (origin is not None and len(hosts) == 1 and origin.scheme in ('http', 'https')
                               and origin.netloc.lower() == hosts[0].lower() and origin.username is None
                               and origin.password is None and not (origin.path or origin.query or origin.fragment)
                               and self.headers.get('Sec-Fetch-Site') in (None, 'same-origin'))
                if len(hosts) != 1 or not (same_origin or self.rehome_cors_origin()):
                    raise RehomingRejected(403, 'Use the game page')
                # Forwarded address headers are untrusted here; deploy/server.py maps a trusted proxy's.
                address = self.client_address[0]
                if parsed.path == '/api/rehoming/pets':
                    with rehoming.admission('upload', address):
                        lengths = self.headers.get_all('Content-Length', [])
                        if (len(lengths) == 1 and lengths[0].isascii() and lengths[0].isdigit() and len(lengths[0]) <= 10
                                and int(lengths[0]) > rehoming.config.max_request_bytes):
                            raise RehomingRejected(413, 'too-large')
                        result = rehoming.upload(self.json_body(rehoming.config.max_request_bytes, 'Pet upload',
                                                                unique_keys=True, before_parse=rehoming.check_upload_body,
                                                                large_body_threshold=rehoming.config.max_plain_request_bytes))
                    self.send_json(201, result)
                    return
                match = re.fullmatch(r'/api/rehoming/pets/([0-9a-f]{24})/(claim|renew|adopted|release|withdraw)', parsed.path)
                if match is None:
                    raise RehomingRejected(404, 'Not found')
                pet, action = match.groups()
                if action == 'claim':
                    with rehoming.admission('visit', address):
                        request = self.json_body(64, 'Adoption request', unique_keys=True)
                        if request == {}:
                            result = rehoming.claim(pet, address)
                        elif isinstance(request, dict) and set(request) == {'files'} and request['files'] is True:
                            result = rehoming.claim(pet, address, files=True)
                        else:
                            raise RehomingRejected(400, 'Invalid adoption request')
                elif action == 'adopted':
                    result = rehoming.adopted(pet, self.json_body(256, 'Adoption request', unique_keys=True), address)
                else:
                    result = getattr(rehoming, action)(pet, self.json_body(256, 'Adoption request', unique_keys=True))
                self.send_json(200, result)
            except RehomingRejected as error:
                self.send_json(error.status, {'error': str(error)})
            except (RequestError, ValueError):
                self.send_json(400, {'error': 'Invalid rehoming request'})
            except TimeoutError:
                self.send_json(408, {'error': 'Rehoming request timed out'})
            except OSError:
                self.send_json(503, {'error': 'Rehomed pet storage is unavailable'})

        def do_GET(self) -> None:
            parsed = urlsplit(self.path)
            if babyz_routes:
                if parsed.path == BABYZ_PAGE[:-1]:
                    self.send_page_redirect(308, BABYZ_PAGE)
                    return
                if parsed.path in babyz_routes:
                    body, content_type, _, _ = babyz_routes[parsed.path]
                    if parsed.path == BABYZ_PAGE:
                        self.send_data(200, self.entry_page(body), content_type)
                        return
                    part = requested_part(self.headers.get("Range"), len(body)) if content_type.startswith("audio/") else None
                    if part is None:
                        self.send_data(200, body, content_type)
                    else:
                        start, end = part
                        self.send_data(206, body[start:end + 1], content_type,
                                       content_range=f"bytes {start}-{end}/{len(body)}")
                    return
            oddballz_file, oddballz_help = ODDBALLZ_BUNDLE.fullmatch(parsed.path), ODDBALLZ_HELP_PAGE.fullmatch(parsed.path)
            babyz_bundle_file = BABYZ_BUNDLE.fullmatch(parsed.path)
            if (parsed.path == '/' or parsed.path in PETZ_REDIRECTS
                    or parsed.path + '/' in (PETZ_PLAYER_PAGE, IMAGE_MAKER_PAGE, BREED_CONVERTER_PAGE)
                    or (chooser and parsed.path + '/' in (GAMES_PAGE, ODDBALLZ_PAGE))):
                # A page's address typed without its last slash: its files are named relative to the folder, so go there.
                if parsed.path == '/':
                    self.send_page_redirect(307, GAMES_PAGE if chooser else PETZ_PAGE)
                else:
                    target = {PETZ_PLAYER_PAGE[:-1]: PETZ_PLAYER_PAGE, IMAGE_MAKER_PAGE[:-1]: IMAGE_MAKER_PAGE,
                              BREED_CONVERTER_PAGE[:-1]: BREED_CONVERTER_PAGE,
                              GAMES_PAGE[:-1]: GAMES_PAGE, ODDBALLZ_PAGE[:-1]: ODDBALLZ_PAGE}.get(parsed.path, PETZ_PAGE)
                    self.send_page_redirect(308, target)
                return
            if babyz_bundle_file and not (chooser and babyz_on):
                self.send_json(404, {"error": "Not found"})
                return
            if (parsed.path in CHOOSER_STATIC or oddballz_file or oddballz_help or parsed.path == ODDBALLZ_CHANGELOG) and not chooser:
                # The game chooser is off: its pages and Oddballz are answered as an address that does not exist.
                self.send_json(404, {"error": "Not found"})
                return
            if prepared_runtime is not None:
                # The prepared package contains gameplay data only. Even when
                # used without the deployment wrapper, never enter research
                # handlers that require an imported source AssetStore.
                public_api = parsed.path in {'/api/runtime-config', '/api/health', '/api/version', '/api/native-help', '/api/rehoming/pets', '/api/rehoming/name-rules',
                    '/api/voice-engine', '/api/voice-vocabulary', '/api/crash-reports', '/api/restored-family-room-art',
                    '/api/petz/backyard-ants/model.json', '/api/petz/horsez/breeds.json'} or re.fullmatch(
                    r'/api/native-application/(?:manifest|[a-f0-9]{64})\.json|/api/native-application/[a-f0-9]{64}\.bin'
                    r'|/api/rehoming/pets/[0-9a-f]{24}/preview', parsed.path)
                static = STATIC.get(parsed.path)
                filename = str(static[0]).replace('\\', '/') if static else ''
                if (parsed.path.startswith('/api/') and not (public_api or oddballz_file or babyz_bundle_file) or parsed.path.startswith('/tests/')
                        or filename.startswith('../') or filename.endswith('.html') and parsed.path not in PUBLIC_PAGES):
                    self.send_json(404, {'error': 'Not found'})
                    return
            try:
                if parsed.path.startswith(RESTORED_ROOM_PREFIX):
                    route = restored_room_files(restored_root).get(parsed.path) if restored_root else None
                    if route and not parsed.query:
                        name, filename, kind = route
                        directory = (restored_root / name).resolve()
                        target = listed_file(directory, filename) if directory.is_relative_to(restored_root.resolve()) else None
                        if target is not None:
                            self.send_file(target, kind)
                            return
                    self.send_json(404, {"error": "Not found"})
                elif parsed.path == "/api/runtime-config":
                    self.send_json(200, runtime_config)
                elif parsed.path == '/api/petz/backyard-ants/model.json':
                    if parsed.query:
                        raise RequestError('Back Yard ant model does not accept query parameters')
                    if ant_model is None or not ant_model.is_file():
                        self.send_json(404, {'error': 'Back Yard ant model is missing'})
                        return
                    try:
                        body = read_backyard_ant_model(ant_model)
                    except ValueError as error:
                        raise AssetError('Back Yard ant model packet is invalid') from error
                    self.send_backyard_ant_model(ant_model, body)
                elif parsed.path == '/api/petz/horsez/breeds.json':
                    if parsed.query:
                        raise RequestError('Horsez breeds packet does not accept query parameters')
                    if prepared_runtime is not None:
                        if horsez_breeds is None or not horsez_breeds.is_file():
                            self.send_json(404, {'error': 'Horsez breeds packet is missing'})
                            return
                        try:
                            body = read_horsez_breeds_bytes(horsez_breeds)
                        except ValueError as error:
                            raise AssetError('Horsez breeds packet is invalid') from error
                        self.send_horsez_breeds(horsez_breeds, body)
                    else:
                        if not horsez_sources_available():
                            self.send_json(404, {'error': 'Horsez breeds packet is missing'})
                            return
                        try:
                            body = build_horsez_breeds_bytes()
                        except ValueError as error:
                            raise AssetError('Horsez breeds packet is invalid') from error
                        self.send_horsez_breeds(None, body)
                elif parsed.path == PETZ_PAGE and retired_petz_mode(parsed.query):
                    # The game page has no prototype or workbench mode.
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                elif oddballz_file:
                    path = listed_file(oddballz_bundle_root, oddballz_file.group(1))
                    if path is None:
                        self.send_json(404, {"error": "Not found"})
                        return
                    self.send_file(path, "application/json" if path.suffix == ".json" else "application/octet-stream")
                elif babyz_bundle_file:
                    path = listed_file(self.served_babyz_bundle_root, babyz_bundle_file.group(1))
                    if path is None:
                        self.send_json(404, {"error": "Not found"})
                        return
                    self.send_file(path, "application/json" if path.suffix == ".json" else "application/octet-stream")
                elif oddballz_help:
                    # Oddballz's own help pages, as Petz 5's below (web/oddballz/content/help).
                    pages = (WEB_ROOT / "oddballz" / "content" / "help").resolve()
                    path = (pages / oddballz_help.group(1)).resolve()
                    if not path.is_relative_to(pages) or not path.is_file():
                        self.send_json(404, {"error": "Help page not found"})
                        return
                    self.send_data(200, path.read_bytes(), "text/markdown; charset=utf-8")
                elif image := re.fullmatch(r"/content/images/([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(png|jpe?g|gif|jxl))", parsed.path, re.I):
                    filename = image.group(1)
                    wide = filename in WIDESCREEN_FILES or filename in OPTIONAL_WIDESCREEN_FILES
                    path = listed_file(widescreen_art if wide else content_images, filename)
                    if path is None:
                        self.send_json(404, {"error": "Image not found"})
                        return
                    self.send_data(200, path.read_bytes(), {"png": "image/png", "gif": "image/gif", "jxl": "image/jxl"}.get(image.group(2).lower(), "image/jpeg"))
                elif page := re.fullmatch(r"/content/((?:help/)?[a-z0-9]+(?:-[a-z0-9]+)*\.md)", parsed.path):
                    # A page of web/content, or one of the Help window's own pages (web/content/help).
                    content_root = (WEB_ROOT / "content").resolve()
                    path = (content_root / page.group(1)).resolve()
                    if not path.is_relative_to(content_root) or not path.is_file():
                        self.send_json(404, {"error": "Help page not found"})
                        return
                    self.send_data(200, path.read_bytes(), "text/markdown; charset=utf-8")
                elif parsed.path == "/shared/browser-i18n.js":
                    try:
                        body = browser_i18n_module(web_root)
                    except ValueError:
                        LOG.exception("Could not materialize browser English catalog")
                        self.send_json(500, {"error": "Could not load browser English catalog; see server log"})
                        return
                    self.send_data(200, body, "text/javascript; charset=utf-8")
                elif parsed.path in CHANGELOG_GAMES:
                    # Each game's own dated files, combined for its own Welcome page (server/shared/changelog.py).
                    from server.shared.changelog import ChangelogError, game_root, read_changelog
                    try:
                        entries = read_changelog(game_root(CHANGELOG_GAMES[parsed.path], web_root))
                    except (ChangelogError, OSError):
                        LOG.exception("Could not read dated changelog")
                        self.send_json(500, {"error": "Could not load changelog; see server log"})
                        return
                    self.send_json(200, {"entries": entries})
                elif parsed.path in STATIC:
                    filename, content_type = STATIC[parsed.path]
                    self.send_file(web_root / filename, content_type)
                elif (prepared_runtime is None and web_root == WEB_ROOT and parsed.path.endswith((".js", ".mjs"))
                      and (target := source_module(parsed.path, chooser=chooser)) is not None):
                    self.send_file(target, JAVASCRIPT)
                elif parsed.path == "/api/rehoming/pets":
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, {'pets': rehoming.list()})
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                    except OSError:
                        self.send_json(503, {'error': 'Rehomed pet storage is unavailable'})
                elif parsed.path == "/api/rehoming/name-rules":
                    # Rehoming: the rules of the name check, for the page's own check before an upload (server/petz/name_filter.py).
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, rehoming.name_rules())
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                elif listed := re.fullmatch(r'/api/rehoming/pets/([0-9a-f]{24})/preview', parsed.path):
                    # Rehoming: the facts and picture of one listed pet (server/petz/rehoming.py preview).
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, rehoming.preview(listed[1]))
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                    except OSError:
                        self.send_json(503, {'error': 'Rehomed pet storage is unavailable'})
                elif parsed.path == "/api/crash-reports":
                    # What this server takes in a report, as its runtime configuration's crashReports says it, for a game
                    # that sends its reports here from elsewhere: either desktop game, a page of another origin
                    # (web/shared/browser-report-server.js). 404 while reporting is off.
                    if parsed.query:
                        self.send_json(400, {'error': 'Crash reports do not accept query parameters'})
                    elif 'crashReports' in runtime_config:
                        self.send_json(200, runtime_config['crashReports'])
                    else:
                        self.send_json(404, {'error': 'Crash reporting is disabled'})
                elif parsed.path == "/api/health":
                    self.send_json(200, {"status": "ok", "mode": "native-browser"})
                elif parsed.path == "/api/version":
                    if parsed.query:
                        self.send_json(400, {"error": "Version requests do not accept query parameters"})
                    else:
                        self.send_json(200, self.game_versions())
                elif parsed.path == "/api/voice-vocabulary":
                    # Voice commands (off by default): the player's original resources.
                    if parsed.query:
                        raise RequestError("Voice vocabulary requests do not accept query parameters")
                    resources = prepared_runtime.voice_vocabulary if prepared_runtime is not None else native_voice_resources(store.resource_root)
                    self.send_json(200, {"resources": resources})
                elif parsed.path == "/api/voice-engine":
                    self.send_json(200, voice_engines(voice_root, kept_voice_root))
                elif parsed.path.startswith("/voice/"):
                    # The files a browser keeps come from their own folder; the optional Moonshine files from voice_root.
                    served = None if parsed.query else kept_voice_file(kept_voice_root, parsed.path) if parsed.path.startswith(KEPT_ROUTES) else voice_engine_file(voice_root, parsed.path)
                    if served is None:
                        self.send_json(404, {"error": "Voice engine file not found"})
                        return
                    self.send_file(served[0], served[1])
                elif parsed.path == "/api/catalog":
                    self.send_json(200, store.catalog())
                elif parsed.path == "/api/ui/toolbox":
                    if parsed.query:
                        raise RequestError("Toolbox requests do not accept query parameters")
                    self.send_json(200, toolbox.manifest())
                elif parsed.path == "/api/ui/cursor":
                    if parsed.query:
                        raise RequestError("Cursor requests do not accept query parameters")
                    self.send_json(200, cursors.manifest())
                elif parsed.path.startswith("/api/ui/cursor/"):
                    frame = parsed.path.removeprefix("/api/ui/cursor/")
                    if parsed.query or not frame.isascii() or not frame.isdigit() or len(frame) > 3:
                        raise RequestError("Expected original cursor frame number")
                    self.send_data(200, cursors.image(int(frame)), "image/png")
                elif parsed.path.startswith("/api/ui/toolbox/"):
                    parts = parsed.path.removeprefix("/api/ui/toolbox/").split("/")
                    if (parsed.query or len(parts) != 3 or
                            not parts[2].isascii() or not parts[2].isdigit() or len(parts[2]) > 3):
                        raise RequestError("Expected toolbox sprite/sequence/frame")
                    self.send_data(200, toolbox.image(parts[0], parts[1], int(parts[2])), "image/png")
                elif parsed.path.startswith("/api/foot-sprites/"):
                    if parsed.query:
                        raise RequestError("Foot sprite requests do not accept query parameters")
                    self.send_json(200, store.foot_sprite(parsed.path.removeprefix("/api/foot-sprites/")))
                elif parsed.path == "/api/pet-samples":
                    if parsed.query:
                        raise RequestError("Demo catalog does not accept query parameters")
                    self.send_json(200, {"pets": [
                        {"id": key, "name": name} for key, name in PET_SAMPLES.items()
                        if (pet_sample_root / name).is_file()]})
                elif parsed.path.startswith("/api/pet-samples/"):
                    key = parsed.path.removeprefix("/api/pet-samples/")
                    if parsed.query or key not in PET_SAMPLES or not (pet_sample_root / PET_SAMPLES[key]).is_file():
                        self.send_json(404, {"error": "Unknown private demo copy"})
                    else:
                        with (pet_sample_root / PET_SAMPLES[key]).open("rb") as source:
                            data = source.read(16 * 1024 * 1024 + 1)
                        if len(data) > 16 * 1024 * 1024:
                            raise AssetError("Demo copy exceeds the 16 MiB inspection limit")
                        self.send_data(200, data, "application/octet-stream")
                elif parsed.path.startswith(("/api/age-scales/", "/api/age-anatomy/")):
                    anatomy = parsed.path.startswith("/api/age-anatomy/")
                    prefix = "/api/age-anatomy/" if anatomy else "/api/age-scales/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    if set(query) - {"variationSeed"}:
                        raise RequestError("Age metadata accepts only the variationSeed query parameter")
                    seed = query_variation_seed(query)
                    self.send_json(200, store.age_anatomy(breed_id, variation_seed=seed) if anatomy else
                                   store.age_scales(breed_id, variation_seed=seed))
                elif parsed.path.startswith("/api/texture-model/"):
                    breed_id = parsed.path.removeprefix("/api/texture-model/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    animation = query_integer(query, "animation")
                    if animation is None:
                        raise RequestError("Texture body preview requires animation")
                    self.send_json(200, store.texture_model(breed_id, animation, variation_seed=query_variation_seed(query)))
                elif parsed.path.startswith("/api/native-application/"):
                    name = parsed.path.removeprefix("/api/native-application/")
                    # <file>?nostore is the same file for a loader that keeps its own verified copy (deploy/server.py answers it no-store).
                    if (parsed.query and (parsed.query != "nostore" or name == "manifest.json")) or not re.fullmatch(r"(?:manifest|[a-f0-9]{64})\.json|[a-f0-9]{64}\.bin", name):
                        raise RequestError("Invalid native application resource name")
                    path = listed_file(application_bundle_root, name, outside_error="Native application resource escaped its bundle")
                    if path is None:
                        raise AssetError("Native application resources are missing; run python -m server.petz.native_application_bundle")
                    self.send_file(path, "application/octet-stream" if name.endswith(".bin") else "application/json")
                elif parsed.path == "/api/native-help":
                    # Help > Help...: the help viewer's packet, converted from the imported Petz5.hlp/Petz5.cnt.
                    if parsed.query:
                        raise RequestError("Native help does not accept query parameters")
                    if not help_packet.is_file():
                        raise AssetError("Help is not built; run python -m tools.petz.assets build")
                    self.send_data(200, help_packet.read_bytes(), "application/json")
                elif parsed.path == "/api/native-palette-sources":
                    if parsed.query:
                        raise RequestError("Native palette sources do not accept query parameters")
                    self.send_json(200, native_palette_sources(store))
                elif parsed.path == "/api/native-application-splash-fonts":
                    if parsed.query:
                        raise RequestError("Native font resources do not accept query parameters")
                    self.send_json(200, load_native_font_packet(font_packet_path.with_name("native-splash-fonts.json")))
                elif parsed.path == "/api/native-font-resources":
                    if parsed.query:
                        raise RequestError("Native font resources do not accept query parameters")
                    self.send_json(200, load_native_font_packet(font_packet_path))
                elif parsed.path == "/api/native-state-name-sources":
                    if parsed.query:
                        raise RequestError("Native state-name sources do not accept query parameters")
                    self.send_json(200, native_state_name_sources(store))
                elif parsed.path == "/api/native-shell-media-sources":
                    if parsed.query:
                        raise RequestError("Native shell media sources do not accept query parameters")
                    self.send_json(200, native_shell_media_sources(store))
                elif parsed.path == "/api/native-application-icon-sources":
                    if parsed.query:
                        raise RequestError("Native application icon sources do not accept query parameters")
                    self.send_json(200, native_application_icon_sources(store))
                elif parsed.path == "/api/native-application-splash-sources":
                    if parsed.query:
                        raise RequestError("Native application splash sources do not accept query parameters")
                    self.send_json(200, native_application_splash_sources(store))
                elif parsed.path == "/api/native-application-ui-sources":
                    if parsed.query:
                        raise RequestError("Native application UI sources do not accept query parameters")
                    self.send_json(200, native_application_ui_sources(store))
                elif parsed.path == "/api/native-adoption-resources":
                    if parsed.query:
                        raise RequestError("Native adoption resources do not accept query parameters")
                    self.send_json(200, native_adoption_resource_packet(store))
                elif parsed.path == "/api/restored-family-room-art":
                    directory = os.environ.get("PETZ_RESTORED_ROOM_ART")
                    if not directory:
                        self.send_json(404, {"error": "Not found"})
                    elif parsed.query:
                        raise RequestError("Restored Family Room art does not accept query parameters")
                    else:
                        self.send_json(200, restored_family_room_art(Path(directory)))
                elif parsed.path == "/api/native-family-room-resources":
                    if parsed.query:
                        raise RequestError("Native Family Room resources do not accept query parameters")
                    self.send_json(200, native_family_room_resource_packet(store))
                elif parsed.path == "/api/native-enchanted-box-resources":
                    if parsed.query:
                        raise RequestError("Native Enchanted Box resources do not accept query parameters")
                    self.send_json(200, native_enchanted_box_resource_packet(store))
                elif parsed.path == "/api/native-nursery-resources":
                    if parsed.query:
                        raise RequestError("Native Nursery resources do not accept query parameters")
                    self.send_json(200, native_nursery_resource_packet(store))
                elif parsed.path == "/api/native-mouse-resources":
                    if parsed.query:
                        raise RequestError("Native MouseSprite resources do not accept query parameters")
                    self.send_json(200, native_mouse_resource_packet(store))
                elif parsed.path == "/api/native-intro-resources":
                    if parsed.query:
                        raise RequestError("Native Intro Retail resources do not accept query parameters")
                    self.send_json(200, native_intro_resource_packet(store))
                elif parsed.path == "/api/native-editor-resources":
                    if parsed.query:
                        raise RequestError("Native Editor resources do not accept query parameters")
                    self.send_json(200, native_editor_resource_packet(store))
                elif parsed.path == "/api/native-case-resources":
                    if parsed.query:
                        raise RequestError("Native suitcase resources do not accept query parameters")
                    self.send_json(200, native_case_resource_packet(store))
                elif parsed.path == "/api/native-family-room-toy-resources":
                    if parsed.query:
                        raise RequestError("Native Family Room toy resources do not accept query parameters")
                    self.send_json(200, native_family_room_toy_resource_packet(store))
                elif parsed.path == "/api/native-case-toy-resources":
                    if parsed.query:
                        raise RequestError("Native suitcase toy resources do not accept query parameters")
                    self.send_json(200, native_case_toy_resource_packet(store))
                elif parsed.path.startswith("/api/native-sound-resources/"):
                    kind = parsed.path.removeprefix("/api/native-sound-resources/")
                    if parsed.query or kind not in ("cat", "dog", "common"):
                        raise RequestError("Native sound resources require cat, dog or common without query parameters")
                    self.send_json(200, native_sound_resource_packet(store, kind))
                elif parsed.path == "/api/native-toy-resources":
                    if parsed.query:
                        raise RequestError("Native starter toy resources do not accept query parameters")
                    self.send_json(200, native_toy_resource_packet(store))
                elif parsed.path.startswith("/api/native-startup-resources/"):
                    breed_id = parsed.path.removeprefix("/api/native-startup-resources/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Native startup resources do not accept query parameters")
                    self.send_json(200, native_startup_resource_packet(store, breed_id))
                elif parsed.path.startswith("/api/native-lnz-resources/"):
                    breed_id = parsed.path.removeprefix("/api/native-lnz-resources/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Native LnZ resources do not accept query parameters")
                    self.send_json(200, textures.native_lnz_resources(breed_id))
                elif parsed.path == "/api/native-clothing-catalog":
                    if parsed.query:
                        raise RequestError("Native clothing catalog does not accept query parameters")
                    self.send_json(200, native_clothing_catalog(store))
                elif parsed.path.startswith("/api/native-clothing-resources/"):
                    clothing_id = parsed.path.removeprefix("/api/native-clothing-resources/")
                    if parsed.query:
                        raise RequestError("Native clothing resources do not accept query parameters")
                    try:
                        packet = native_clothing_resource_packet(store, clothing_id)
                    except AssetError as exc:
                        if str(exc) != "Unknown clothing":
                            raise
                        self.send_json(404, {"error": "Unknown clothing"})
                        return
                    self.send_json(200, packet)
                elif parsed.path.startswith("/api/native-texture-resources/"):
                    breed_id = parsed.path.removeprefix("/api/native-texture-resources/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Native texture resources do not accept query parameters")
                    self.send_json(200, textures.native_resources(breed_id))
                elif parsed.path.startswith("/api/raw-frame-directory/"):
                    breed_id = parsed.path.removeprefix("/api/raw-frame-directory/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Raw frame directory does not accept query parameters")
                    self.send_json(200, store.raw_frame_directory(breed_id))
                elif parsed.path.startswith("/api/raw-frames/"):
                    breed_id = parsed.path.removeprefix("/api/raw-frames/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    if set(query) - {"animation"}:
                        raise RequestError("Raw frame data accepts only animation")
                    animation = query_integer(query, "animation")
                    if animation is None:
                        raise RequestError("Raw frame data requires animation")
                    self.send_json(200, store.raw_frame_data(breed_id, animation))
                elif parsed.path.startswith("/api/orientation/"):
                    breed_id = parsed.path.removeprefix("/api/orientation/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    animation = query_integer(query, "animation")
                    ball = query_integer(query, "ball")
                    if animation is None or ball is None:
                        raise RequestError("Raw orientation requires animation and ball")
                    self.send_json(200, store.orientation(breed_id, animation, ball))
                elif parsed.path.startswith(("/api/textures/", "/api/texture/")):
                    prefix = "/api/textures/" if parsed.path.startswith("/api/textures/") else "/api/texture/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if prefix == "/api/textures/":
                        seed = query_variation_seed(parse_qs(parsed.query, keep_blank_values=True))
                        self.send_json(200, textures.describe(breed_id, variation_seed=seed))
                    else:
                        query = parse_qs(parsed.query, keep_blank_values=True)
                        index = query_integer(query, "index")
                        color = query_integer(query, "color")
                        if index is None:
                            raise RequestError("Texture request requires index")
                        _, png = textures.clip(breed_id, index, color)
                        self.send_data(200, png, "image/png")
                elif parsed.path.startswith(("/api/sounds/", "/api/audio/")):
                    prefix = "/api/sounds/" if parsed.path.startswith("/api/sounds/") else "/api/audio/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    index = query_integer(parse_qs(parsed.query, keep_blank_values=True), "id")
                    if index is None:
                        raise RequestError("Sound request requires id")
                    metadata, pcm = sounds.clip(breed_id, index)
                    if prefix == "/api/sounds/":
                        self.send_json(200, metadata)
                    else:
                        self.send_data(200, pcm, "audio/wav")
                elif parsed.path.startswith(("/api/secondary-action/", "/api/secondary-sequence-action/")):
                    sequence = parsed.path.startswith("/api/secondary-sequence-action/")
                    prefix = "/api/secondary-sequence-action/" if sequence else "/api/secondary-action/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    if set(query) != {"source", "action"}:
                        raise RequestError("Secondary action requires exactly source and action")
                    source = query_value(query, "source")
                    action = query_integer(query, "action")
                    if source is None or action is None:
                        raise RequestError("Secondary action requires source and action")
                    prepare = scripts.secondary_sequence_action if sequence else scripts.secondary_action
                    self.send_json(200, prepare(breed_id, source, action))
                elif parsed.path.startswith(("/api/scripts/", "/api/motion/")):
                    prefix = "/api/scripts/" if parsed.path.startswith("/api/scripts/") else "/api/motion/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    source = query_value(query, "source")
                    action = query_integer(query, "action")
                    script = query_integer(query, "script")
                    if (action is not None and source is None) or (script is not None and action is None):
                        raise RequestError("Action requires source; script requires action")
                    if parsed.path.startswith("/api/motion/"):
                        if source is None or action is None:
                            raise RequestError("Motion preview requires source and action")
                        self.send_json(200, scripts.preview(breed_id, source, action, script or 0))
                    else:
                        self.send_json(200, scripts.describe(breed_id, source, action, script or 0))
                elif parsed.path.startswith("/api/breeds/"):
                    breed_id = parsed.path.removeprefix("/api/breeds/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    raw_animation = query.get("animation", ["0"])
                    if len(raw_animation) != 1 or not raw_animation[0].isascii() or not raw_animation[0].isdigit():
                        self.send_json(400, {"error": "Animation must be a non-negative integer"})
                        return
                    if len(raw_animation[0]) > 4:
                        self.send_json(400, {"error": "Animation index is too large"})
                        return
                    self.send_json(200, store.model(breed_id, int(raw_animation[0]),
                                                   variation_seed=query_variation_seed(query)))
                elif parsed.path.startswith("/api/scenes/"):
                    scene_id = parsed.path.removeprefix("/api/scenes/")
                    if scene_id not in store.scenes:
                        self.send_json(404, {"error": "Unknown scene"})
                        return
                    self.send_data(200, store.scene(scene_id), "image/bmp")
                else:
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            except RequestError as exc:
                LOG.warning("Invalid request: %s", exc)
                self.send_json(400, {"error": str(exc)})
            except AssetError as exc:
                LOG.warning("Asset request failed: %s", exc)
                self.send_json(422, {"error": str(exc)})
            except OSError:
                LOG.exception("Could not read a required local file")
                self.send_json(500, {"error": "Could not read a required local file; see server log"})

        def log_message(self, format: str, *args: object) -> None:
            LOG.info("%s %s", self.client_address[0], format % args)

    return Handler


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--game-dir", type=Path, help="Explicit research mode: read an original installation")
    source.add_argument("--assets-dir", type=Path, default=ASSET_ROOT, help="Self-contained project assets (default)")
    parser.add_argument("--babyz-house-dir", type=Path, default=os.environ.get("BABYZ_HOUSE_DIR") or None,
                        help="Offer a built stock Babyz house through the game chooser")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--release", action="store_true",
                        help="Serve the release build of web/ (tools/shared/build_release.py) instead of the checked source")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    web_root = WEB_ROOT
    if args.release:
        # The release build is a generated copy of web/ (tools/shared/build_release.py),
        # rebuilt here whenever web/ or the build tool changed.
        from tools.shared.build_release import BuildError, ensure_built
        try:
            web_root = ensure_built()
        except BuildError as exc:
            LOG.warning("Release build failed, serving the checked source: %s", exc)
    try:
        if not args.game_dir:
            # Made from the named tree (resources/petz/) when the directory has no build yet or one older than the tree.
            # The store reads the game's files from the tree in memory.
            from tools.petz.assets.build import ensure_built
            ensure_built(args.assets_dir, log=LOG.info)
        store = AssetStore(args.game_dir) if args.game_dir else load_project_assets(args.assets_dir)
        audio_root = AUDIO_ROOT if args.game_dir else args.assets_dir / "audio"
        texture_root = TEXTURE_ROOT if args.game_dir else args.assets_dir / "textures"
        font_packet_path = (ASSET_ROOT if args.game_dir else args.assets_dir) / "native-fonts.json"
        default_house = (ASSET_ROOT if args.game_dir else args.assets_dir).parent / "babyz" / "house"
        babyz_house_root = args.babyz_house_dir or (default_house if (default_house / HOUSE_MARKER).is_file() else None)
        server = PetzHTTPServer(("127.0.0.1", args.port), handler_for(store, audio_root, texture_root,
                                                                 font_packet_path=font_packet_path, web_root=web_root,
                                                                 babyz_house_root=babyz_house_root))
    except (OSError, AssetError, ValueError) as exc:
        parser.exit(1, f"Cannot start Petz server: {exc}\n")
    LOG.info("Assets: %s (%s)", store.root, "original-install research mode" if args.game_dir else "project-local")
    LOG.info("Modules: %s", "checked source (web/)" if web_root == WEB_ROOT else f"release build ({web_root})")
    warn_crash_report_storage(load_crash_report_config())
    LOG.info("Open http://127.0.0.1:%s in Edge.", args.port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        LOG.info("Stopping server")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
