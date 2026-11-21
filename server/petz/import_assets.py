"""The game's files for the server, the packager and the checks, read without executing game code: from the named
asset tree (resources/petz/) in memory, with the checks the runtime's own decoders make; and the packets of Petz 5.exe's data
that an installation makes, from which python -m tools.petz.assets extract derives their recipes."""

from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path, PurePosixPath

from server.petz.asset_root import ASSET_ROOT
from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import CURSOR_BUNDLE_FILE, decode_cursor_resources, extract_cursor_resources
from server.petz.scp import command_table
from server.petz.textures import extract_remap
from server.petz.native_palette_resources import PALETTE_BUNDLE_FILE, decode_palette_resources, extract_palette_resources
from server.petz.native_state_name_resources import (
    STATE_NAME_BUNDLE_FILE, decode_state_name_resources, extract_state_name_resources,
)
from server.petz.native_case_resources import DEFAULT_CASE_SKIN, validate_default_case_skin
from server.petz.native_shell_media_resources import (
    SHELL_MEDIA_BUNDLE_FILE, decode_shell_media_resources, extract_shell_media_resources,
)
from server.petz.native_application_icon_resources import (
    APPLICATION_ICON_BUNDLE_FILE, decode_application_icon_resources, extract_application_icon_resources,
)
from server.petz.native_application_splash_resources import (
    APPLICATION_SPLASH_BUNDLE_FILE, decode_application_splash_resources, extract_application_splash_resources,
)
from server.petz.native_application_ui_resources import (
    APPLICATION_UI_BUNDLE_FILE, decode_application_ui_resources, extract_application_ui_resources,
)
from server.petz.native_help_resources import HELP_CONTENTS_FILE, HELP_FILE, HELP_PACKET, convert_help
from server.petz.native_restored_breed_rows import RESTORED_BREED_ROW_FILES, decode_restored_breed_rows


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def bundle_path(root: Path, key: str) -> Path:
    relative = PurePosixPath(key)
    if (not key or "\\" in key or ":" in key or relative.is_absolute()
            or ".." in relative.parts or relative.as_posix() != key):
        raise AssetError(f"Invalid bundle path: {key!r}")
    path = root.joinpath(*relative.parts).resolve()
    if not path.is_relative_to(root.resolve()):
        raise AssetError(f"Bundle path escaped asset root: {key}")
    return path


def check_project_file(key: str, data: bytes) -> None:
    """A file the runtime decodes at startup, by its own decoder: the packets made of Petz 5.exe's data, the Case skin
    and the Petz 4 rows (AssetError when it refuses them)."""
    if key == "scp-commands.bin":
        command_table(data)
    if key == CURSOR_BUNDLE_FILE:
        decode_cursor_resources(data)
    if key == PALETTE_BUNDLE_FILE:
        decode_palette_resources(data)
    if key == STATE_NAME_BUNDLE_FILE:
        decode_state_name_resources(data)
    if key == SHELL_MEDIA_BUNDLE_FILE:
        decode_shell_media_resources(data)
    if key == APPLICATION_ICON_BUNDLE_FILE:
        decode_application_icon_resources(data)
    if key == APPLICATION_SPLASH_BUNDLE_FILE:
        decode_application_splash_resources(data)
    if key == APPLICATION_UI_BUNDLE_FILE:
        decode_application_ui_resources(data)
    if key == DEFAULT_CASE_SKIN:
        validate_default_case_skin(data)
    if key in RESTORED_BREED_ROW_FILES.values():
        decode_restored_breed_rows(key, data)


def load_project_assets(root: Path = ASSET_ROOT) -> AssetStore:
    """The game's files for the asset directory root, which python -m tools.petz.assets build makes from the named asset
    tree (resources/petz/): read from that tree in memory, each put together and checked against its SHA-256 when it is first
    read (tools/petz/assets/source.py). Nothing under root is read."""
    try:  # petz/ imports without the asset tools (the image holds no tree): only this reader needs them
        from tools.petz.assets.source import store
        from tools.petz.assets.tree import GAME_ROOT
    except ImportError as exc:
        raise AssetError("The asset tools (tools/petz/assets) are not in this checkout") from exc
    if not (GAME_ROOT / "index.json").is_file():
        raise AssetError(f"The asset tree is missing ({GAME_ROOT / 'index.json'}): the game's files are made from it")
    return store(GAME_ROOT)


def installation_packets(game_dir: Path) -> dict[str, bytes]:
    """The nine packets of Petz 5.exe's data as the runtime reads them, made in memory from an installation (its
    resources and tables as data; nothing is run). python -m tools.petz.assets extract derives their recipes from them."""
    game_dir = Path(game_dir).resolve()
    original = AssetStore(game_dir)
    executable = game_dir / "Petz 5.exe"
    data = executable.read_bytes()
    specs = command_table(data)
    # Preserve descriptor file offsets used by the lab, but no executable code.
    start, end = specs[0].file_offset - 14, specs[-1].file_offset + 34
    commands = bytes(start) + data[start:end]
    if command_table(commands) != specs:
        raise AssetError("Command metadata differs from the executable")
    return {"scp-commands.bin": commands, "texture-remap.bin": extract_remap(executable),
            CURSOR_BUNDLE_FILE: extract_cursor_resources(original),
            PALETTE_BUNDLE_FILE: extract_palette_resources(original),
            STATE_NAME_BUNDLE_FILE: extract_state_name_resources(original),
            SHELL_MEDIA_BUNDLE_FILE: extract_shell_media_resources(original),
            APPLICATION_ICON_BUNDLE_FILE: extract_application_icon_resources(original),
            APPLICATION_SPLASH_BUNDLE_FILE: extract_application_splash_resources(original),
            APPLICATION_UI_BUNDLE_FILE: extract_application_ui_resources(original)}


def help_sources(game_dir: Path) -> dict[str, bytes]:
    sources = {}
    for name in (HELP_FILE, HELP_CONTENTS_FILE):
        path = game_dir / name
        if path.is_symlink() or not path.resolve().is_relative_to(game_dir):
            raise AssetError(f"Linked help file cannot be imported: {name}")
        sources[name] = path.read_bytes()
    return sources


def help_packet(game_dir: Path) -> bytes:
    sources = help_sources(game_dir)
    return json.dumps(convert_help(sources[HELP_FILE], sources[HELP_CONTENTS_FILE]), separators=(",", ":")).encode("utf-8")
