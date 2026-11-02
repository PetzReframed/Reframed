"""Import a self-contained project asset bundle without executing game code."""

from __future__ import annotations

import argparse
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath

from petz.assets import AssetError, AssetStore
from petz.audio import AudioAssets, atomic_write, export_audio
from petz.cursor import CURSOR_BUNDLE_FILE, ORIGINAL_SHA256, decode_cursor_resources, extract_cursor_resources
from petz.scp import command_table
from petz.textures import export_textures, extract_remap
from petz.native_palette_resources import PALETTE_BUNDLE_FILE, decode_palette_resources, extract_palette_resources
from petz.native_state_name_resources import (
    STATE_NAME_BUNDLE_FILE, decode_state_name_resources, extract_state_name_resources,
)
from petz.native_case_resources import DEFAULT_CASE_SKIN, validate_default_case_skin
from petz.native_shell_media_resources import (
    SHELL_MEDIA_BUNDLE_FILE, decode_shell_media_resources, extract_shell_media_resources,
)
from petz.native_application_icon_resources import (
    APPLICATION_ICON_BUNDLE_FILE, decode_application_icon_resources, extract_application_icon_resources,
)
from petz.native_application_splash_resources import (
    APPLICATION_SPLASH_BUNDLE_FILE, decode_application_splash_resources, extract_application_splash_resources,
)
from petz.native_application_ui_resources import (
    APPLICATION_UI_BUNDLE_FILE, decode_application_ui_resources, extract_application_ui_resources,
)
from petz.native_help_resources import HELP_CONTENTS_FILE, HELP_FILE, HELP_PACKET, convert_help
from petz.native_petz4_breed_resources import (
    PETZ4_BREED_BUNDLE_FILE, decode_petz4_breed_resources, extract_petz4_breed_resources,
)

ASSET_ROOT = Path(__file__).resolve().parent.parent / "assets"
BUNDLE_VERSION = 2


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


def load_project_assets(root: Path = ASSET_ROOT) -> AssetStore:
    root = root.resolve()
    if (root / ".importing").exists():
        raise AssetError("Asset import is in progress; start the server after it finishes")
    manifest = root / "source" / "manifest.json"
    try:
        saved = json.loads(manifest.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise AssetError("Project assets are missing; run python -m petz.import_assets --game-dir PATH first") from exc
    except (ValueError, UnicodeError) as exc:
        raise AssetError("Invalid project asset manifest") from exc
    if (not isinstance(saved, dict) or type(saved.get("version")) is not int
            or saved["version"] != BUNDLE_VERSION or not isinstance(saved.get("files"), dict)
            or not saved["files"]):
        raise AssetError("Unsupported or malformed project asset manifest")
    files = saved["files"]
    if not {"scp-commands.bin", "texture-remap.bin"} <= files.keys():
        raise AssetError("Project bundle is missing imported command or texture metadata")
    for key, entry in files.items():
        if not isinstance(key, str) or not (key in ("scp-commands.bin", "texture-remap.bin", CURSOR_BUNDLE_FILE,
                                                   PALETTE_BUNDLE_FILE, STATE_NAME_BUNDLE_FILE,
                                                   SHELL_MEDIA_BUNDLE_FILE, APPLICATION_ICON_BUNDLE_FILE, APPLICATION_UI_BUNDLE_FILE, APPLICATION_SPLASH_BUNDLE_FILE, DEFAULT_CASE_SKIN,
                                                   HELP_FILE, HELP_CONTENTS_FILE, PETZ4_BREED_BUNDLE_FILE)
                                           or key.startswith("Resource/")):
            raise AssetError("Unexpected project bundle entry")
        if (not isinstance(entry, dict) or type(entry.get("size")) is not int
                or entry["size"] < 0 or not isinstance(entry.get("sha256"), str)):
            raise AssetError(f"Invalid project bundle metadata: {key}")
        path = bundle_path(root / "source", key)
        try:
            data = path.read_bytes()
        except FileNotFoundError as exc:
            raise AssetError(f"Missing project asset: {key}; rerun the importer") from exc
        if len(data) != entry["size"] or digest(data) != entry["sha256"]:
            raise AssetError(f"Project asset checksum mismatch: {key}; rerun the importer")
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
        if key == PETZ4_BREED_BUNDLE_FILE:
            decode_petz4_breed_resources(data)
    resource_root = root / "source" / "Resource"
    actual = {path.relative_to(root / "source").as_posix()
              for path in resource_root.rglob("*") if path.is_file()}
    if actual != {key for key in files if key.startswith("Resource/")}:
        raise AssetError("Project Resource inventory differs from its manifest")
    commands = bundle_path(root / "source", "scp-commands.bin")
    command_table(commands.read_bytes())
    AssetStore.pe.cache_clear()
    return AssetStore(root / "source", command_file=commands)


def import_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    original = AssetStore(game_dir)
    executable = game_dir / "Petz 5.exe"
    data = executable.read_bytes()
    specs = command_table(data)
    remap = extract_remap(executable)
    cursors = extract_cursor_resources(original)
    palettes = extract_palette_resources(original)
    state_names = extract_state_name_resources(original)
    shell_media = extract_shell_media_resources(original)
    application_icon = extract_application_icon_resources(original)
    application_splash = extract_application_splash_resources(original)
    application_ui = extract_application_ui_resources(original)
    skin_path = game_dir / DEFAULT_CASE_SKIN
    if skin_path.is_symlink() or not skin_path.resolve().is_relative_to(game_dir):
        raise AssetError('Linked Case skin cannot be imported')
    # Resource-only imports remain valid; Case startup separately requires this
    # optional loose asset and reports its absence when its packet is requested.
    case_skin = validate_default_case_skin(skin_path.read_bytes()) if skin_path.is_file() else None
    # Preserve descriptor file offsets used by the lab, but no executable code.
    start, end = specs[0].file_offset - 14, specs[-1].file_offset + 34
    commands = bytes(start) + data[start:end]
    if command_table(commands) != specs:
        raise AssetError("Imported command metadata differs from the executable")
    paths = sorted(original.resource_root.rglob("*"))
    for path in paths:
        if path.is_symlink() or not path.resolve().is_relative_to(original.resource_root.resolve()):
            raise AssetError(f"Linked resource paths cannot be imported: {path}")
    root.mkdir(parents=True, exist_ok=True)
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active (or an interrupted import left assets/.importing)") from exc
    try:
        with stream:
            stream.write("Stop the server while importing. Remove this marker only if the importer is no longer running.\n")
        entries = {}

        def write(key: str, payload: bytes, source: str) -> None:
            target = bundle_path(root / "source", key)
            checksum = digest(payload)
            if not target.is_file() or digest(target.read_bytes()) != checksum:
                atomic_write(target, payload)
            entries[key] = {"size": len(payload), "sha256": checksum, "source": source}

        resource_keys = {f"Resource/{path.relative_to(original.resource_root).as_posix()}"
                         for path in paths if path.is_file()}
        existing = root / "source" / "Resource"
        extras = {path.relative_to(root / "source").as_posix()
                  for path in existing.rglob("*") if path.is_file()} - resource_keys
        if extras:
            raise AssetError(f"Destination contains resources absent from this source; remove or relocate them first: {sorted(extras)}")
        for path in paths:
            if path.is_file():
                key = f"Resource/{path.relative_to(original.resource_root).as_posix()}"
                write(key, path.read_bytes(), key)
        write("scp-commands.bin", commands, "Petz 5.exe command descriptors only")
        write("texture-remap.bin", remap, "Petz 5.exe shade tables at RVA 0x244d28")
        write(CURSOR_BUNDLE_FILE, cursors, "Petz 5.exe RT_GROUP_CURSOR/RT_CURSOR data only")
        write(PALETTE_BUNDLE_FILE, palettes, "Petz 5.exe BMP/PALETTE and OUT/PAL data only")
        write(STATE_NAME_BUNDLE_FILE, state_names, "Petz 5.exe STBL state names and RT_STRING data only")
        write(SHELL_MEDIA_BUNDLE_FILE, shell_media, "Petz 5.exe shell RT_BITMAP data only")
        write(APPLICATION_ICON_BUNDLE_FILE, application_icon, "Petz 5.exe application RT_GROUP_ICON/RT_ICON data only")
        write(APPLICATION_SPLASH_BUNDLE_FILE, application_splash, "Petz 5.exe splash bitmap/dialog resources and original quote text")
        write(APPLICATION_UI_BUNDLE_FILE, application_ui, "Petz 5.exe application RT_MENU/RT_ACCELERATOR/RT_BITMAP data only")
        if case_skin is not None:
            write(DEFAULT_CASE_SKIN, case_skin, DEFAULT_CASE_SKIN)
        if (game_dir / HELP_FILE).is_file() and (game_dir / HELP_CONTENTS_FILE).is_file():
            for name, payload in help_sources(game_dir).items():
                write(name, payload, name)
            atomic_write(root / HELP_PACKET, help_packet(game_dir))
        # Conversion reads the copied containers, not the source installation.
        AssetStore.pe.cache_clear()
        local = AssetStore(root / "source", command_file=root / "source" / "scp-commands.bin")
        audio_count = export_audio(local, AudioAssets(root / "audio"))
        texture_count, missing_textures = export_textures(local, root / "textures")
        manifest = {
            "version": BUNDLE_VERSION, "files": entries,
            "commands": {"source": "Petz 5.exe", "sourceSha256": digest(data),
                         "offset": start, "length": end - start, "count": len(specs)},
            "audioCount": audio_count,
            "textureCount": texture_count,
            "unavailableTextures": missing_textures,
            "textureRemap": {"source": "Petz 5.exe", "sourceSha256": digest(data),
                             "rva": 0x244d28, "length": len(remap)},
            "cursors": {"source": "Petz 5.exe", "sourceSha256": ORIGINAL_SHA256,
                        "file": CURSOR_BUNDLE_FILE, "count": 98},
        }
        atomic_write(root / "source" / "manifest.json",
                     json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_case_skin_asset(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add the verified loose Case skin without reconverting the existing bundle."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError('Import source and project assets must be separate directories')
    load_project_assets(root)
    source = game_dir / DEFAULT_CASE_SKIN
    if source.is_symlink() or not source.resolve().is_relative_to(game_dir):
        raise AssetError('Linked Case skin cannot be imported')
    data = validate_default_case_skin(source.read_bytes())
    lock = root / '.importing'
    try:
        stream = lock.open('x')
    except FileExistsError as exc:
        raise AssetError('Another asset import is active') from exc
    try:
        with stream:
            stream.write('Importing original Default Case skin.\n')
        path = root / 'source' / 'manifest.json'
        manifest = json.loads(path.read_text(encoding='utf-8'))
        atomic_write(bundle_path(root / 'source', DEFAULT_CASE_SKIN), data)
        manifest['files'][DEFAULT_CASE_SKIN] = {'size': len(data), 'sha256': digest(data), 'source': DEFAULT_CASE_SKIN}
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode('utf-8'))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_cursor_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Upgrade a verified existing bundle without recopying/converting its other assets."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_cursor_resources(AssetStore(game_dir))
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing cursor resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / CURSOR_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][CURSOR_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 5.exe RT_GROUP_CURSOR/RT_CURSOR data only",
        }
        manifest["cursors"] = {"source": "Petz 5.exe", "sourceSha256": ORIGINAL_SHA256,
                               "file": CURSOR_BUNDLE_FILE, "count": 98}
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_palette_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add only verified original palette data to an existing imported bundle."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_palette_resources(AssetStore(game_dir))
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing palette resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / PALETTE_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][PALETTE_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 5.exe BMP/PALETTE and OUT/PAL data only",
        }
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_state_name_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add verified startup names and strings without recopying resources or converting media."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_state_name_resources(AssetStore(game_dir))
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing state-name resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / STATE_NAME_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][STATE_NAME_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 5.exe STBL state names and RT_STRING data only",
        }
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_petz4_breed_assets(game_dir: Path, root: Path = ASSET_ROOT, petz4_dir: Path | None = None) -> dict:
    """Add the pinned Petz 4 Pig/Bunny rows Petz 5 left out (owner-approved restoration)."""
    if petz4_dir is None:
        raise AssetError("--petz4-dir is required to restore the Petz 4 Pig and Bunny resources")
    root, petz4_dir = root.resolve(), petz4_dir.resolve()
    if root.is_relative_to(petz4_dir) or petz4_dir.is_relative_to(root):
        raise AssetError("Petz 4 source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_petz4_breed_resources(petz4_dir)
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing Petz 4 breed resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / PETZ4_BREED_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][PETZ4_BREED_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 4 Pig.dog/Bunny.cat RT_STRING 69, RT_BITMAP 1050 and Bunny COTTONGREY only",
        }
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_shell_media_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add verified shell bitmaps without recopying resources or converting media."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_shell_media_resources(AssetStore(game_dir))
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing shell bitmap resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / SHELL_MEDIA_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][SHELL_MEDIA_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 5.exe shell RT_BITMAP data only",
        }
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_application_icon_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add the verified application icon without recopying resources or converting media."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_application_icon_resources(AssetStore(game_dir))
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing application icon resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / APPLICATION_ICON_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][APPLICATION_ICON_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 5.exe application RT_GROUP_ICON/RT_ICON data only",
        }
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_application_ui_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add the verified application UI without recopying resources or converting media."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_application_ui_resources(AssetStore(game_dir))
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing application UI resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / APPLICATION_UI_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][APPLICATION_UI_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 5.exe application RT_MENU/RT_ACCELERATOR/RT_BITMAP data only",
        }
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def import_application_splash_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add the verified application splash without recopying resources or converting media."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    payload = extract_application_splash_resources(AssetStore(game_dir))
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing application splash resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        target = root / "source" / APPLICATION_SPLASH_BUNDLE_FILE
        if not target.is_file() or target.read_bytes() != payload:
            atomic_write(target, payload)
        manifest["files"][APPLICATION_SPLASH_BUNDLE_FILE] = {
            "size": len(payload), "sha256": digest(payload),
            "source": "Petz 5.exe splash bitmap/dialog resources and original quote text",
        }
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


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


def import_help_assets(game_dir: Path, root: Path = ASSET_ROOT) -> dict:
    """Add the original WinHelp file and its contents, and their converted viewer packet."""
    game_dir, root = game_dir.resolve(), root.resolve()
    if root.is_relative_to(game_dir) or game_dir.is_relative_to(root):
        raise AssetError("Import source and project assets must be separate directories")
    load_project_assets(root)
    sources, packet = help_sources(game_dir), help_packet(game_dir)
    lock = root / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Stop the server while importing help resources.\n")
        path = root / "source" / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        for name, payload in sources.items():
            target = root / "source" / name
            if not target.is_file() or target.read_bytes() != payload:
                atomic_write(target, payload)
            manifest["files"][name] = {"size": len(payload), "sha256": digest(payload), "source": name}
        atomic_write(root / HELP_PACKET, packet)
        atomic_write(path, json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8"))
    finally:
        lock.unlink()
    load_project_assets(root)
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", required=True, type=Path, help="Read-only installed Petz 5 directory")
    parser.add_argument("--assets-dir", type=Path, default=ASSET_ROOT, help="Project asset output folder")
    partial = parser.add_mutually_exclusive_group()
    partial.add_argument("--cursors-only", action="store_true",
                         help="Add verified cursor resource data to an existing bundle without other conversions")
    partial.add_argument("--palette-only", action="store_true",
                         help="Add verified application palette resources without other conversions")
    partial.add_argument("--state-names-only", action="store_true",
                         help="Add verified startup state-name resources without other conversions")
    partial.add_argument("--shell-media-only", action="store_true",
                         help="Add verified shell bitmap resources without other conversions")
    partial.add_argument("--application-icon-only", action="store_true",
                         help="Add verified application icon resources without other conversions")
    partial.add_argument("--application-ui-only", action="store_true",
                         help="Add verified application UI resources without other conversions")
    partial.add_argument("--application-splash-only", action="store_true",
                         help="Add verified splash graphics, dialog and quote resources without other conversions")
    partial.add_argument("--help-only", action="store_true",
                         help="Add the original Petz5.hlp and Petz5.cnt and their converted help viewer packet")
    partial.add_argument("--petz4-breeds-only", action="store_true",
                         help="Add Petz 4's Pig/Bunny life-stage names, icon and COTTONGREY (needs --petz4-dir)")
    parser.add_argument("--petz4-dir", type=Path, default=None,
                        help="Read-only installed Petz 4 directory; also restores its Pig/Bunny rows after a full import")
    args = parser.parse_args()
    try:
        importer = (import_cursor_assets if args.cursors_only else import_palette_assets if args.palette_only
                    else import_state_name_assets if args.state_names_only
                    else import_shell_media_assets if args.shell_media_only
                    else import_application_icon_assets if args.application_icon_only
                    else import_application_ui_assets if args.application_ui_only
                    else import_application_splash_assets if args.application_splash_only
                    else import_help_assets if args.help_only else import_assets)
        if args.petz4_breeds_only:
            manifest = import_petz4_breed_assets(args.game_dir, args.assets_dir, args.petz4_dir)
        else:
            manifest = importer(args.game_dir, args.assets_dir)
            if importer is import_assets and args.petz4_dir is not None:
                manifest = import_petz4_breed_assets(args.game_dir, args.assets_dir, args.petz4_dir)
    except (AssetError, OSError) as exc:
        parser.exit(1, f"Asset import failed: {exc}\n")
    print(f"Verified {len(manifest['files'])} source files, {manifest['audioCount']} PCM WAVs "
          f"and {manifest['textureCount']} texture PNGs in {args.assets_dir.resolve()}")
    if manifest["unavailableTextures"]:
        print(f"WARNING: {len(manifest['unavailableTextures'])} declared texture resources are absent; "
              "recorded in the manifest and shown explicitly in the inspector.")


if __name__ == "__main__":
    main()
