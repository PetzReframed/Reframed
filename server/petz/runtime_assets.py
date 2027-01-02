"""Offline runtime-only export and startup integrity validation; no simulation work."""
from __future__ import annotations
import argparse
import base64
from dataclasses import dataclass
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import stat

from server.petz.horsez_assets import (
    DEFAULT_PETZ_ROOT as HORSEZ_SOURCE,
    HORSEZ_BREEDS,
    build_horsez_breeds_bytes,
    horsez_sources_available,
    read_horsez_breeds_bytes,
)
from server.petz.restored_room_files import restored_room_inventory
from server.shared.babyz_house import ASSET_LIMIT as BABYZ_ASSET_LIMIT, HOUSE_MARKER, referenced_assets, stock_page_digest

FORMAT = 'petz-prepared-runtime-v1'
DESCRIPTOR = 'runtime-manifest.json'
HELP = 'help/petz5-help.json'
VOCABULARY = 'voice-vocabulary.json'
HASH_FILE = re.compile(r'[a-f0-9]{64}\.(?:json|bin)')
MAX_FILE = 256 * 1024 * 1024
MAX_TOTAL = 4 * 1024 * 1024 * 1024
BUNNY_NOTICE = 'notices/bunny-sounds-LICENSE.md'
ODDBALLZ_PREFIX = 'oddballz/bundle/'
ODDBALLZ_MANIFEST = ODDBALLZ_PREFIX + 'manifest.json'
ODDBALLZ_FILE_LIMIT = 2048
ODDBALLZ_MANIFEST_LIMIT = 4 * 1024 * 1024
BABYZ_BUNDLE_PREFIX = 'babyz/bundle/'
BABYZ_BUNDLE_MANIFEST = BABYZ_BUNDLE_PREFIX + 'manifest.json'
BABYZ_BUNDLE_FILE_LIMIT = 4096
BABYZ_BUNDLE_MANIFEST_LIMIT = 8 * 1024 * 1024
BABYZ_BUNDLE_ITEM_LIMIT = 64 * 1024 * 1024
BABYZ_PACKET_NAME = re.compile(r'[A-Za-z0-9_]+(?:[/.-][A-Za-z0-9_]+)*')
BABYZ_ITEM_NAME = re.compile(r'[A-Za-z0-9_]+(?:[ .-][A-Za-z0-9_]+)*(?:/[A-Za-z0-9_]+(?:[ .-][A-Za-z0-9_]+)*)*')
BACKYARD_ANT_MODEL = 'backyard-ants/model.json'
BACKYARD_ANT_SOURCE = Path(__file__).resolve().parents[2] / 'resources/shared' / BACKYARD_ANT_MODEL
BACKYARD_ANT_LIMIT = 1024 * 1024


# One JPEG XL supplies the side and floor extensions for each active room background.
WIDESCREEN_SOURCE = Path(__file__).resolve().parents[2] / 'resources/shared/widescreen'
WIDESCREEN_FILES = frozenset(
    f'wide-{room}{suffix}.jxl'
    for room, variants in {
        'adoptioncenter': 'nr', 'arabia': 'n', 'asiantemple': 'nr',
        'backyard': 'nr', 'beach': 'nr', 'circus': 'n', 'familyroom': 'nr', 'fantasycastle': '',
        'hauntedmansion': '', 'kitchen': 'n', 'nursery': 'n', 'salon': 'nr', 'snowscene': 'n',
        'southseas': 'nr', 'wildwest': 'n',
    }.items()
    for suffix in ('', *variants)
)
RESTORED_WIDESCREEN_FILES = frozenset(
    f'wide-p4-{room}{suffix}.jxl' for room in (
        'adoptioncenter', 'arabia', 'arabiatrn', 'backyard', 'beach', 'circus', 'circustrn',
        'clothescloset', 'familyroom', 'kitchen', 'snowscene', 'snowscenetrn', 'southseas',
        'southseastrn', 'toycloset', 'wildwest', 'wildwesttrn',
    )
    for suffix in ('', 'n', 'r')
    if not suffix or f'wide-{room}{suffix}.jxl' in WIDESCREEN_FILES
)

# Fixture crops accompany the matching room variants in both editions.
OPTIONAL_WIDESCREEN_FILES = RESTORED_WIDESCREEN_FILES | {'wide-kitchen-fridge-door.jxl', 'wide-p4-kitchen-fridge-door.jxl', 'wide-p4-kitchenn-fridge-door.jxl', 'wide-p4-snowscene-smoke.jxl', 'wide-p4-snowscenen-fixtures.jxl', 'wide-p4-wildwestn-lighting.jxl', 'wide-p4-circus-fixtures.jxl'} | {
    f'wide-{edition}familyroom{suffix}-window.jxl'
    for edition in ('','p4-') for suffix in ('','n','r')
} | {
    f'wide-p4-backyard{suffix}-twig.jxl' for suffix in ('', 'n', 'r')
} | {
    f'wide-p4-beach{suffix}-lighting.jxl' for suffix in ('n', 'r')
}


def is_link(path):
    if path.is_symlink() or getattr(path, 'is_junction', lambda: False)():
        return True
    try:
        return bool(getattr(path.lstat(), 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)
    except FileNotFoundError:
        return False


def canonical(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True)+'\n').encode()


def checked_path(root, name):
    if not isinstance(name, str) or not name or '\\' in name or ':' in name:
        raise ValueError('Invalid runtime path')
    relative = PurePosixPath(name)
    if relative.is_absolute() or '..' in relative.parts or relative.as_posix() != name:
        raise ValueError('Invalid runtime path')
    current = Path(root)
    if is_link(current):
        raise ValueError('Runtime root is a symlink')
    for part in relative.parts:
        current = current / part
        if is_link(current):
            raise ValueError('Runtime path is a symlink')
    if not current.resolve().is_relative_to(Path(root).resolve()):
        raise ValueError('Runtime path escaped root')
    return current


def digest_file(path):
    checksum = hashlib.sha256()
    with path.open('rb') as source:
        while block := source.read(1024 * 1024):
            checksum.update(block)
    return checksum.hexdigest()


def parse_json_bytes(raw):
    def pairs(rows):
        result = {}
        for key, value in rows:
            if key in result:
                raise ValueError('Duplicate runtime JSON key')
            result[key] = value
        return result
    return json.loads(raw.decode('utf8'), object_pairs_hook=pairs,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError('Invalid JSON constant')))


def read_json_bytes(path, maximum):
    size = path.stat().st_size
    if size > maximum:
        raise ValueError('Runtime JSON exceeds limit')
    with path.open('rb') as stream:
        raw = stream.read(size + 1)
    if len(raw) != size:
        raise ValueError('Runtime JSON changed size during read')
    return raw


def read_json(path, maximum=1024*1024):
    return parse_json_bytes(read_json_bytes(path, maximum))


def read_backyard_ant_model(path):
    raw = read_json_bytes(path, BACKYARD_ANT_LIMIT)
    value = parse_json_bytes(raw)
    if (not isinstance(value, dict) or value.get('format') != 'reframed-backyard-ant-model'
            or value.get('version') != 1 or value.get('source') != 'ZOTT/ANT'
            or not isinstance(value.get('model'), dict)
            or not isinstance(value.get('frames'), list) or len(value['frames']) != 24
            or not isinstance(value.get('walk'), list) or len(value['walk']) != 15
            or not isinstance(value.get('carry'), list) or len(value['carry']) != 9):
        raise ValueError('Invalid Back Yard ant model packet')
    return raw


def verify_payload(root, name, size, digest, verified):
    if verified is not None:
        # Startup has checked each descriptor row against the bytes on disk.
        return verified.get(name) == (size, digest)
    target = checked_path(root, name)
    return target.is_file() and target.stat().st_size == size and digest_file(target) == digest


def native_inventory(root, verified=None):
    """Return only files referenced by the native manifest, including deferred scenes."""
    manifest_path = checked_path(root, 'native-application/manifest.json')
    manifest = read_json(manifest_path)
    if not isinstance(manifest, dict) or manifest.get('format') not in ('petz-native-application-v1', 'petz-native-application-v2'):
        raise ValueError('Invalid native runtime manifest')
    entries, scenes = manifest.get('entries'), manifest.get('scenes', [])
    if not isinstance(entries, list) or not 1 <= len(entries) <= 256 or not isinstance(scenes, list) or len(scenes) > 256:
        raise ValueError('Invalid native runtime entries')
    rows = [manifest.get('strings'), *entries]
    table = manifest.get('bytes')
    if table is not None:
        if not isinstance(table, dict):
            raise ValueError('Invalid native byte table')
        # v2 lists one byte file per module (`files`); v1 the parts of one table.
        listed = 'files' if manifest['format'].endswith('-v2') else 'parts'
        if listed in table:
            parts = table[listed]
            if not isinstance(parts, list) or not 1 <= len(parts) <= 4096:
                raise ValueError('Invalid native byte parts')
            if any(not isinstance(p, dict) or type(p.get('size')) is not int for p in parts) or sum(p['size'] for p in parts) != table.get('size'):
                raise ValueError('Native byte table size mismatch')
            # A byte file that holds pictures travels only as its JPEG XL form (tools/petz/bundle_jxl.py): its row names
            # the form and no plain file.
            if any('jxl' in p and 'file' in p for p in parts):
                raise ValueError('Invalid native byte file row')
            rows.extend(p.get('jxl', p) for p in parts)
        else:
            rows.append(table)
    for scene in scenes:
        if not isinstance(scene, dict):
            raise ValueError('Invalid deferred scene')
        rows.extend([scene.get('packet'), scene.get('bytes')])
    payloads = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError('Invalid native file descriptor')
        name, size, digest = row.get('file'), row.get('size'), row.get('sha256')
        if not isinstance(name, str) or not HASH_FILE.fullmatch(name) or digest != name.split('.')[0] or type(size) is not int or not 0 < size <= MAX_FILE:
            raise ValueError('Invalid native file descriptor')
        key = 'native-application/'+name
        if key in payloads and payloads[key] != (size, digest):
            raise ValueError('Native payload integrity mismatch: '+name)
        payloads[key] = (size, digest)
    for key, (size, digest) in payloads.items():
        if not verify_payload(root, key, size, digest, verified):
            raise ValueError('Native payload integrity mismatch: '+Path(key).name)
    return {'native-application/manifest.json', *payloads}


def oddballz_file_records(bundle):
    """Physical blob names, sizes and hashes. Nested resource/part hashes describe decoded data."""
    return oddballz_manifest_records(read_json(checked_path(bundle, 'manifest.json'), ODDBALLZ_MANIFEST_LIMIT))


def oddballz_manifest_records(manifest):
    if (not isinstance(manifest, dict) or manifest.get('format') != 'oddballz-bundle-v1'
            or not isinstance(manifest.get('eggs'), list) or not isinstance(manifest.get('playpens'), list)
            or not isinstance(manifest.get('files'), dict) or not manifest['files']):
        raise ValueError('Invalid Oddballz bundle manifest')
    # "packets" (tools/oddballz/assets/bundle.py _pack): files that hold many items. An item inside one has "packet"
    # and no file of its own; its size and hash describe decoded data.
    packets = manifest.get('packets', {})
    if not isinstance(packets, dict):
        raise ValueError('Invalid Oddballz bundle manifest')
    blobs = {}
    for key, row, packet in [*((key, row, True) for key, row in packets.items()),
                             *((key, row, False) for key, row in manifest['files'].items())]:
        if not re.fullmatch(r'[A-Za-z0-9_]+(?:[/.-][A-Za-z0-9_]+)*', key) or not isinstance(row, dict):
            raise ValueError('Invalid Oddballz bundle file row')
        if not packet and 'packet' in row:
            if 'file' in row or not isinstance(row['packet'], str) or row['packet'] not in packets:
                raise ValueError('Invalid Oddballz packet item')
            # The item's place in its packet's unpacked bytes ("bytes"; a packet without it is its own bytes), and its
            # own hash: what the game checks before it starts (web/oddballz/bundle.js checkOddballzManifest).
            size, offset, digest, source = row.get('size'), row.get('offset'), row.get('sha256'), packets[row['packet']]
            limit = source.get('bytes', source.get('size')) if isinstance(source, dict) else None
            if (type(size) is not int or not 0 < size <= 16 * 1024 * 1024 or type(offset) is not int or offset < 0
                    or type(limit) is not int or not 0 < limit <= 16 * 1024 * 1024 or offset + size > limit
                    or not isinstance(digest, str) or not re.fullmatch(r'[0-9a-f]{64}', digest)):
                raise ValueError('Invalid Oddballz packet item')
            continue
        name, size, digest = row.get('file'), row.get('size'), row.get('sha256')
        if (not isinstance(digest, str) or not re.fullmatch(r'[0-9a-f]{64}', digest)
                or name != digest + '.bin' or type(size) is not int or not 0 < size <= 16 * 1024 * 1024):
            raise ValueError('Invalid Oddballz payload descriptor')
        if name in blobs and blobs[name] != (size, digest):
            raise ValueError('Conflicting Oddballz payload descriptor: ' + name)
        blobs[name] = (size, digest)
    if len(blobs) + 1 > ODDBALLZ_FILE_LIMIT:
        raise ValueError('Invalid Oddballz file count')
    return blobs


def oddballz_inventory(bundle, verified=None):
    raw = read_json_bytes(checked_path(bundle, 'manifest.json'), ODDBALLZ_MANIFEST_LIMIT)
    blobs = oddballz_manifest_records(parse_json_bytes(raw))
    digests = {'manifest.json': hashlib.sha256(raw).hexdigest()}
    for name, (size, digest) in blobs.items():
        if not verify_payload(bundle, name, size, digest, verified):
            raise ValueError('Oddballz payload integrity mismatch: ' + name)
        digests[name] = digest
    return digests


def babyz_bundle_file_records(bundle):
    """Physical blob names, sizes and hashes of a Babyz bundle. Nested fields describe unpacked items."""
    return babyz_bundle_manifest_records(read_json(checked_path(bundle, 'manifest.json'), BABYZ_BUNDLE_MANIFEST_LIMIT))


def babyz_bundle_manifest_records(manifest):
    if (not isinstance(manifest, dict) or manifest.get('format') != 'babyz-bundle-v1'
            or not isinstance(manifest.get('rooms'), list) or not isinstance(manifest.get('clothes'), list)
            or not isinstance(manifest.get('toys'), list) or not isinstance(manifest.get('chests'), list)
            or not isinstance(manifest.get('animations'), dict)
            or not isinstance(manifest.get('files'), dict) or not manifest['files']):
        raise ValueError('Invalid Babyz bundle manifest')
    packets = manifest.get('packets', {})
    if not isinstance(packets, dict):
        raise ValueError('Invalid Babyz bundle manifest')
    blobs = {}
    for key, row, is_packet in [*((key, row, True) for key, row in packets.items()),
                                *((key, row, False) for key, row in manifest['files'].items())]:
        pattern = BABYZ_PACKET_NAME if is_packet else BABYZ_ITEM_NAME
        if not isinstance(key, str) or not pattern.fullmatch(key) or not isinstance(row, dict):
            raise ValueError('Invalid Babyz bundle file row')
        if is_packet and 'bytes' in row:
            if type(row['bytes']) is not int or not 0 < row['bytes'] <= BABYZ_BUNDLE_ITEM_LIMIT:
                raise ValueError('Invalid Babyz packet unpacked byte length')
        if not is_packet and 'packet' in row:
            if ('file' in row or 'sound' in row or 'animation' in row
                    or not isinstance(row['packet'], str) or row['packet'] not in packets):
                raise ValueError('Invalid Babyz packet item')
            size, offset, digest, source = row.get('size'), row.get('offset'), row.get('sha256'), packets[row['packet']]
            limit = source.get('bytes', source.get('size')) if isinstance(source, dict) else None
            if (type(size) is not int or not 0 < size <= BABYZ_BUNDLE_ITEM_LIMIT or type(offset) is not int or offset < 0
                    or type(limit) is not int or not 0 < limit <= BABYZ_BUNDLE_ITEM_LIMIT or offset + size > limit
                    or not isinstance(digest, str) or not re.fullmatch(r'[0-9a-f]{64}', digest)):
                raise ValueError('Invalid Babyz packet item')
            continue
        name, size, digest = row.get('file'), row.get('size'), row.get('sha256')
        if (not isinstance(digest, str) or not re.fullmatch(r'[0-9a-f]{64}', digest)
                or name != digest + '.bin' or type(size) is not int or not 0 < size <= BABYZ_BUNDLE_ITEM_LIMIT):
            raise ValueError('Invalid Babyz payload descriptor')
        if name in blobs and blobs[name] != (size, digest):
            raise ValueError('Conflicting Babyz payload descriptor: ' + name)
        blobs[name] = (size, digest)
    if len(blobs) + 1 > BABYZ_BUNDLE_FILE_LIMIT:
        raise ValueError('Invalid Babyz bundle file count')
    return blobs


def babyz_bundle_inventory(bundle, verified=None):
    raw = read_json_bytes(checked_path(bundle, 'manifest.json'), BABYZ_BUNDLE_MANIFEST_LIMIT)
    blobs = babyz_bundle_manifest_records(parse_json_bytes(raw))
    digests = {'manifest.json': hashlib.sha256(raw).hexdigest()}
    for name, (size, digest) in blobs.items():
        if not verify_payload(bundle, name, size, digest, verified):
            raise ValueError('Babyz bundle payload integrity mismatch: ' + name)
        digests[name] = digest
    return digests


def native_notices(root):
    manifest = read_json(checked_path(root, 'native-application/manifest.json'))
    candidates = [manifest['strings'], *(entry for entry in manifest['entries'] if entry.get('key') == 'breeds')]
    marker = b'bunny-sounds/LICENSE.md'
    if any(marker in checked_path(root, 'native-application/'+entry['file']).read_bytes() for entry in candidates):
        return {BUNNY_NOTICE}
    return set()


def voice_inventory(root):
    """The optional Moonshine engine, complete with its notices, when it is installed; no downloaded archives or
    incidental files. The Vosk files and the dictionary table are never exported: a browser keeps them itself and
    the server offers them from its own voice folder (server/petz/voice_engine.py, PETZ_VOICE_ENGINE_DIR)."""
    from server.petz import voice_engine as v
    names, engines = set(), []
    voice = root / 'voice'
    if v.voice_engine_available(voice):
        engines.append('moonshine')
        names.update('voice/engine/'+n for n in (*v.ENGINE_FILES, *v.MOONSHINE_LICENSE_FILES))
        names.update('voice/model/'+v.MODEL_NAME+'/'+n for n in v.MODEL_FILES)
    return names, {'engines': engines}


def validate_vocabulary(value):
    from server.petz.native_voice_resources import VOICE_RESOURCES
    if not isinstance(value, dict) or set(value) != {'resources'} or not isinstance(value['resources'], list) or not 1 <= len(value['resources']) <= len(VOICE_RESOURCES):
        raise ValueError('Invalid prepared voice vocabulary')
    for row, expected in zip(value['resources'], VOICE_RESOURCES):
        if not isinstance(row, dict) or set(row) != {'module', 'resource', 'bytes'} or (row['module'], row['resource']) != expected or not isinstance(row['bytes'], str):
            raise ValueError('Invalid prepared voice vocabulary row')
        try:
            data = base64.b64decode(row['bytes'], validate=True)
        except ValueError as error:
            raise ValueError('Invalid prepared voice bytes') from error
        if not data or len(data) > 1024*1024:
            raise ValueError('Invalid prepared voice size')
    return value['resources']


def babyz_inventory(directory):
    index = checked_path(directory, 'index.html')
    marker = checked_path(directory, HOUSE_MARKER)
    if not marker.is_file() or marker.stat().st_size > 66 or index.stat().st_size > MAX_FILE:
        raise ValueError('Invalid stock Babyz house')
    page, signature = index.read_bytes(), marker.read_bytes()
    files = {'index.html': stock_page_digest(page, signature), HOUSE_MARKER: hashlib.sha256(signature).hexdigest()}
    for name in referenced_assets(page):
        files['assets/' + name] = name[:64]
    return files


@dataclass(frozen=True)
class RuntimeAssets:
    root: Path
    manifest: dict
    voice_vocabulary: list
    oddballz_bundle_root: Path | None = None
    restored_rooms_root: Path | None = None
    babyz_house_root: Path | None = None
    babyz_bundle_root: Path | None = None

    @property
    def application_bundle_root(self): return self.root / 'native-application'
    @property
    def help_packet(self): return self.root / HELP
    @property
    def voice_root(self): return self.root / 'voice'
    @property
    def backyard_ant_model(self):
        return self.root / BACKYARD_ANT_MODEL if any(
            row['path'] == BACKYARD_ANT_MODEL for row in self.manifest.get('files', [])) else None
    @property
    def horsez_breeds(self):
        return self.root / HORSEZ_BREEDS if any(
            row['path'] == HORSEZ_BREEDS for row in self.manifest.get('files', [])) else None


def load_runtime_assets(root):
    root = Path(root).absolute()
    manifest = read_json(checked_path(root, DESCRIPTOR), 10 * 1024 * 1024)
    if not isinstance(manifest, dict) or set(manifest) != {'format', 'files', 'voice'} or manifest['format'] != FORMAT:
        raise ValueError('Invalid prepared runtime descriptor')
    rows = manifest['files']
    if not isinstance(rows, list) or not 1 <= len(rows) <= 2048 + ODDBALLZ_FILE_LIMIT + BABYZ_ASSET_LIMIT + BABYZ_BUNDLE_FILE_LIMIT + 2:
        raise ValueError('Invalid prepared runtime file list')
    verified, total = {}, 0
    for row in rows:
        if not isinstance(row, dict) or set(row) != {'path', 'size', 'sha256'}:
            raise ValueError('Invalid runtime file row')
        name, size, digest = row['path'], row['size'], row['sha256']
        target = checked_path(root, name)
        if name in verified or type(size) is not int or not 0 < size <= MAX_FILE or not isinstance(digest, str) or not re.fullmatch('[a-f0-9]{64}', digest):
            raise ValueError('Invalid runtime file metadata')
        total += size
        if total > MAX_TOTAL or not target.is_file() or target.stat().st_size != size or digest_file(target) != digest:
            raise ValueError('Runtime payload integrity mismatch: '+name)
        verified[name] = (size, digest)
    names = set(verified)
    voices, voice = voice_inventory(root)
    expected = native_inventory(root, verified) | native_notices(root) | voices | {HELP, VOCABULARY}
    if BACKYARD_ANT_MODEL in names:
        read_backyard_ant_model(checked_path(root, BACKYARD_ANT_MODEL))
        expected.add(BACKYARD_ANT_MODEL)
    if HORSEZ_BREEDS in names:
        read_horsez_breeds_bytes(checked_path(root, HORSEZ_BREEDS))
        expected.add(HORSEZ_BREEDS)
    if any(name.startswith('widescreen/') for name in names):
        expected.update('widescreen/' + name for name in WIDESCREEN_FILES)
        expected.update(names.intersection('widescreen/' + name for name in OPTIONAL_WIDESCREEN_FILES))
    if len(expected) > 2048:
        raise ValueError('Invalid prepared runtime file list')
    oddballz = None
    if ODDBALLZ_MANIFEST in names:
        oddballz = checked_path(root, ODDBALLZ_MANIFEST).parent
        odd_rows = {name[len(ODDBALLZ_PREFIX):]: metadata for name, metadata in verified.items()
                    if name.startswith(ODDBALLZ_PREFIX)}
        expected.update(ODDBALLZ_PREFIX + name for name in oddballz_inventory(oddballz, odd_rows))
    restored_rooms = None
    if 'restored-rooms/rooms.json' in names:
        restored_rooms = checked_path(root, 'restored-rooms')
        expected.update('restored-rooms/' + name for name in restored_room_inventory(restored_rooms))
    babyz = None
    if 'babyz/' + HOUSE_MARKER in names:
        babyz = checked_path(root, 'babyz')
        for filename, digest in babyz_inventory(babyz).items():
            key = 'babyz/' + filename
            if key not in verified or verified[key][1] != digest:
                raise ValueError('Babyz resource integrity mismatch: ' + filename)
            expected.add(key)
    babyz_bundle = None
    if BABYZ_BUNDLE_MANIFEST in names:
        babyz_bundle = checked_path(root, BABYZ_BUNDLE_MANIFEST).parent
        babyz_rows = {name[len(BABYZ_BUNDLE_PREFIX):]: metadata for name, metadata in verified.items()
                      if name.startswith(BABYZ_BUNDLE_PREFIX)}
        expected.update(BABYZ_BUNDLE_PREFIX + name for name in babyz_bundle_inventory(babyz_bundle, babyz_rows))
    if names != expected or manifest['voice'] != voice:
        raise ValueError('Runtime inventory is not the exact served inventory')
    actual = set()
    for target in root.rglob('*'):
        if is_link(target): raise ValueError('Runtime tree contains symlink or reparse point')
        if target.is_file(): actual.add(target.relative_to(root).as_posix())
    if actual != names | {DESCRIPTOR}:
        raise ValueError('Runtime tree contains unlisted files')
    vocabulary = validate_vocabulary(read_json(checked_path(root, VOCABULARY), 3*1024*1024))
    return RuntimeAssets(root, manifest, vocabulary, oddballz, restored_rooms, babyz, babyz_bundle)


def export_runtime_assets(imported_root, destination, oddballz_bundle=None, restored_rooms=None, widescreen_art=None, ant_model=None,
                          horsez_breeds=None, babyz_house=None, babyz_bundle=None):
    """Copies exactly the files the runtime serves from an asset directory a build made (python -m tools.petz.assets
    build), which needs neither the asset tree nor the game's files: the bundle, the help, the voice vocabulary and the
    bunny sounds' notice, each as its build record (build.json) lists it (the approval/integrity boundary; offline
    only). The bundle's byte files that hold pictures are already JPEG XL forms there (tools/petz/bundle_jxl.py): the export
    copies the forms and never a plain copy of those byte files."""
    imported_root, destination = Path(imported_root).absolute(), Path(destination).absolute()
    if destination.resolve().is_relative_to(imported_root.resolve()):
        raise ValueError('Export destination must be outside imported assets')
    names = native_inventory(imported_root) | {HELP, VOCABULARY}
    notices = native_notices(imported_root); names |= notices
    built = read_json(checked_path(imported_root, 'build.json')).get('files', {})
    approved_hashes = {}
    for name in sorted(names):
        if name not in built:
            raise ValueError('Not the file its build recorded (python -m tools.petz.assets build): '+name)
        # native_inventory already verified each content-addressed payload against its filename.
        filename = Path(name).name
        if name.startswith('native-application/') and HASH_FILE.fullmatch(filename):
            actual = filename.split('.')[0]
        else:
            actual = digest_file(checked_path(imported_root, name))
        if built.get(name) != actual:
            raise ValueError('Not the file its build recorded (python -m tools.petz.assets build): '+name)
        approved_hashes[name] = actual
    validate_vocabulary(read_json(checked_path(imported_root, VOCABULARY), 3*1024*1024))
    voices, voice = voice_inventory(imported_root); names |= voices
    sources = {name: checked_path(imported_root, name) for name in names}
    if ant_model is not None:
        model = Path(ant_model).absolute()
        source = checked_path(model.parent, model.name)
        approved_hashes[BACKYARD_ANT_MODEL] = hashlib.sha256(read_backyard_ant_model(source)).hexdigest()
        sources[BACKYARD_ANT_MODEL] = source
    generated = {}
    if horsez_breeds is not None:
        horsez_path = Path(horsez_breeds).absolute()
        if horsez_path.is_dir():
            body = build_horsez_breeds_bytes(horsez_path)
            approved_hashes[HORSEZ_BREEDS] = hashlib.sha256(body).hexdigest()
            generated[HORSEZ_BREEDS] = body
        else:
            source = checked_path(horsez_path.parent, horsez_path.name)
            approved_hashes[HORSEZ_BREEDS] = hashlib.sha256(read_horsez_breeds_bytes(source)).hexdigest()
            sources[HORSEZ_BREEDS] = source
    if widescreen_art is not None:
        for name in WIDESCREEN_FILES | OPTIONAL_WIDESCREEN_FILES:
            source = checked_path(widescreen_art, name)
            if name in OPTIONAL_WIDESCREEN_FILES and not source.exists():
                continue
            key = 'widescreen/' + name
            approved_hashes[key] = digest_file(source)
            sources[key] = source
    if oddballz_bundle is not None:
        bundle = Path(oddballz_bundle).absolute()
        if destination.resolve().is_relative_to(bundle.resolve()):
            raise ValueError('Export destination must be outside the Oddballz bundle')
        for filename, digest in oddballz_inventory(bundle).items():
            approved_hashes[ODDBALLZ_PREFIX + filename] = digest
            sources[ODDBALLZ_PREFIX + filename] = checked_path(bundle, filename)
    if restored_rooms is not None:
        rooms = Path(restored_rooms).absolute()
        if destination.resolve().is_relative_to(rooms.resolve()):
            raise ValueError('Export destination must be outside the restored rooms')
        for filename in restored_room_inventory(rooms):
            source = checked_path(rooms, filename)
            key = 'restored-rooms/' + filename
            sources[key] = source
            approved_hashes[key] = digest_file(source)
    if babyz_house is not None:
        house = Path(babyz_house).absolute()
        if destination.resolve().is_relative_to(house.resolve()):
            raise ValueError('Export destination must be outside the Babyz house')
        for filename, digest in babyz_inventory(house).items():
            key = 'babyz/' + filename
            sources[key] = checked_path(house, filename)
            approved_hashes[key] = digest
    if babyz_bundle is not None:
        bundle = Path(babyz_bundle).absolute()
        if destination.resolve().is_relative_to(bundle.resolve()):
            raise ValueError('Export destination must be outside the Babyz bundle')
        for filename, digest in babyz_bundle_inventory(bundle).items():
            approved_hashes[BABYZ_BUNDLE_PREFIX + filename] = digest
            sources[BABYZ_BUNDLE_PREFIX + filename] = checked_path(bundle, filename)
    destination.mkdir(parents=True, exist_ok=False)
    rows = []
    for name, source in sorted(sources.items()):
        target = checked_path(destination, name)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        # load_runtime_assets checks the copied bytes against this digest, including a source changed during copy.
        digest = approved_hashes[name] if name in approved_hashes else digest_file(target)
        rows.append({'path': name, 'size': target.stat().st_size, 'sha256': digest})
    for name, body in sorted(generated.items()):
        target = checked_path(destination, name)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
        rows.append({'path': name, 'size': len(body), 'sha256': approved_hashes[name]})
    descriptor = {'format': FORMAT, 'files': sorted(rows, key=lambda row: row['path']), 'voice': voice}
    checked_path(destination, DESCRIPTOR).write_bytes(canonical(descriptor))
    return load_runtime_assets(destination)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--oddballz-bundle', type=Path, help='Also export this prepared Oddballz bundle')
    parser.add_argument('--babyz-house', type=Path, help='Also export the stock Babyz house')
    parser.add_argument('--babyz-bundle', type=Path, help='Also export this prepared Babyz bundle')
    parser.add_argument('--restored-rooms', type=Path, help='Also export this converted Petz 4 room set')
    parser.add_argument('--widescreen-art', type=Path, default=WIDESCREEN_SOURCE if WIDESCREEN_SOURCE.is_dir() else None,
                        help='Folder of widescreen room extensions (default: the project artwork when available)')
    parser.add_argument('--ant-model', type=Path, default=BACKYARD_ANT_SOURCE,
                        help='Converted Back Yard ant model packet (default: the project model)')
    parser.add_argument('--horsez-breeds', type=Path,
                        default=HORSEZ_SOURCE if horsez_sources_available(HORSEZ_SOURCE) else None,
                        help='Horsez source tree (resources/petz) or prebuilt breeds.json packet')
    args = parser.parse_args()
    assets = export_runtime_assets(args.assets_dir, args.out, oddballz_bundle=args.oddballz_bundle, restored_rooms=args.restored_rooms, widescreen_art=args.widescreen_art, ant_model=args.ant_model, horsez_breeds=args.horsez_breeds, babyz_house=args.babyz_house, babyz_bundle=args.babyz_bundle)
    print(json.dumps({'format': FORMAT, 'files': len(assets.manifest['files']), 'bytes': sum(r['size'] for r in assets.manifest['files']), 'voice': assets.manifest['voice']}))
