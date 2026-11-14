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

FORMAT = 'petz-prepared-runtime-v1'
DESCRIPTOR = 'runtime-manifest.json'
HELP = 'help/petz5-help.json'
VOCABULARY = 'voice-vocabulary.json'
HASH_FILE = re.compile(r'[a-f0-9]{64}\.(?:json|bin)')
MAX_FILE = 256 * 1024 * 1024
MAX_TOTAL = 4 * 1024 * 1024 * 1024
BUNNY_NOTICE = 'notices/bunny-sounds-LICENSE.md'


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


def read_json(path, maximum=1024*1024):
    if path.stat().st_size > maximum:
        raise ValueError('Runtime JSON exceeds limit')
    def pairs(rows):
        result = {}
        for key, value in rows:
            if key in result:
                raise ValueError('Duplicate runtime JSON key')
            result[key] = value
        return result
    return json.loads(path.read_text(encoding='utf8'), object_pairs_hook=pairs,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError('Invalid JSON constant')))


def native_inventory(root):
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
            # A byte file that holds pictures travels only as its JPEG XL form (tools/bundle_jxl.py): its row names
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
    names = {'native-application/manifest.json'}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError('Invalid native file descriptor')
        name, size, digest = row.get('file'), row.get('size'), row.get('sha256')
        if not isinstance(name, str) or not HASH_FILE.fullmatch(name) or digest != name.split('.')[0] or type(size) is not int or not 0 < size <= MAX_FILE:
            raise ValueError('Invalid native file descriptor')
        key = 'native-application/'+name
        target = checked_path(root, key)
        if not target.is_file() or target.stat().st_size != size or digest_file(target) != digest:
            raise ValueError('Native payload integrity mismatch: '+name)
        names.add(key)
    return names


def native_notices(root):
    manifest = read_json(checked_path(root, 'native-application/manifest.json'))
    candidates = [manifest['strings'], *(entry for entry in manifest['entries'] if entry.get('key') == 'breeds')]
    marker = b'bunny-sounds/LICENSE.md'
    if any(marker in checked_path(root, 'native-application/'+entry['file']).read_bytes() for entry in candidates):
        return {BUNNY_NOTICE}
    return set()


def voice_inventory(root):
    """Complete installed engines and notices; no downloaded archives or incidental files."""
    from petz import voice_engine as v
    names, engines = set(), []
    voice = root / 'voice'
    if v.voice_engine_available(voice):
        engines.append('moonshine')
        names.update('voice/engine/'+n for n in (*v.ENGINE_FILES, *v.MOONSHINE_LICENSE_FILES))
        names.update('voice/model/'+v.MODEL_NAME+'/'+n for n in v.MODEL_FILES)
    if v.vosk_engine_available(voice):
        engines.append('vosk')
        names.update('voice/vosk/engine/'+n for n in (v.VOSK_ENGINE[0], *v.VOSK_LICENSE_FILES))
        names.update('voice/vosk/model/'+v.VOSK_MODEL_NAME+'/'+n for n in v.VOSK_MODEL_FILES)
        names.add('voice/vosk/model/LICENSE.txt')
    dictionary = v.voice_dictionary_file(voice, '/voice/dictionary/'+v.DICTIONARY_TABLE) is not None
    if dictionary:
        names.update(('voice/dictionary/'+v.DICTIONARY_TABLE, 'voice/dictionary/LICENSE'))
    return names, {'engines': engines, 'dictionary': dictionary}


def validate_vocabulary(value):
    from petz.native_voice_resources import VOICE_RESOURCES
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


@dataclass(frozen=True)
class RuntimeAssets:
    root: Path
    manifest: dict
    voice_vocabulary: list

    @property
    def application_bundle_root(self): return self.root / 'native-application'
    @property
    def help_packet(self): return self.root / HELP
    @property
    def voice_root(self): return self.root / 'voice'


def load_runtime_assets(root):
    root = Path(root).absolute()
    manifest = read_json(checked_path(root, DESCRIPTOR))
    if not isinstance(manifest, dict) or set(manifest) != {'format', 'files', 'voice'} or manifest['format'] != FORMAT:
        raise ValueError('Invalid prepared runtime descriptor')
    rows = manifest['files']
    if not isinstance(rows, list) or not 1 <= len(rows) <= 2048:
        raise ValueError('Invalid prepared runtime file list')
    names, total = set(), 0
    for row in rows:
        if not isinstance(row, dict) or set(row) != {'path', 'size', 'sha256'}:
            raise ValueError('Invalid runtime file row')
        name, size, digest = row['path'], row['size'], row['sha256']
        target = checked_path(root, name)
        if name in names or type(size) is not int or not 0 < size <= MAX_FILE or not isinstance(digest, str) or not re.fullmatch('[a-f0-9]{64}', digest):
            raise ValueError('Invalid runtime file metadata')
        names.add(name); total += size
        if total > MAX_TOTAL or not target.is_file() or target.stat().st_size != size or digest_file(target) != digest:
            raise ValueError('Runtime payload integrity mismatch: '+name)
    voices, voice = voice_inventory(root)
    expected = native_inventory(root) | native_notices(root) | voices | {HELP, VOCABULARY}
    if names != expected or manifest['voice'] != voice:
        raise ValueError('Runtime inventory is not the exact served inventory')
    actual = set()
    for target in root.rglob('*'):
        if is_link(target): raise ValueError('Runtime tree contains symlink or reparse point')
        if target.is_file(): actual.add(target.relative_to(root).as_posix())
    if actual != names | {DESCRIPTOR}:
        raise ValueError('Runtime tree contains unlisted files')
    vocabulary = validate_vocabulary(read_json(checked_path(root, VOCABULARY), 3*1024*1024))
    return RuntimeAssets(root, manifest, vocabulary)


def export_runtime_assets(imported_root, destination):
    """Copies exactly the files the runtime serves. The bundle's byte files that hold pictures are already JPEG XL
    forms in a built asset directory (tools/assets/build.py, tools/bundle_jxl.py): the export copies the forms and
    never a plain copy of those byte files."""
    from petz.import_assets import load_project_assets
    from petz.native_voice_resources import native_voice_resources
    imported_root, destination = Path(imported_root).absolute(), Path(destination).absolute()
    if destination.resolve().is_relative_to(imported_root.resolve()):
        raise ValueError('Export destination must be outside imported assets')
    store = load_project_assets(imported_root)  # Approval/integrity boundary; offline only.
    names = native_inventory(imported_root) | {HELP}
    notices = native_notices(imported_root); names |= notices
    voices, voice = voice_inventory(imported_root); names |= voices
    vocabulary = {'resources': native_voice_resources(store.resource_root)}
    validate_vocabulary(vocabulary)
    destination.mkdir(parents=True, exist_ok=False)
    rows = []
    for name in sorted(names):
        source_name = 'source/bunny-sounds/LICENSE.md' if name == BUNNY_NOTICE else name
        source, target = checked_path(imported_root, source_name), checked_path(destination, name)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        rows.append({'path': name, 'size': target.stat().st_size, 'sha256': digest_file(target)})
    data = canonical(vocabulary); checked_path(destination, VOCABULARY).write_bytes(data)
    rows.append({'path': VOCABULARY, 'size': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
    descriptor = {'format': FORMAT, 'files': sorted(rows, key=lambda row: row['path']), 'voice': voice}
    checked_path(destination, DESCRIPTOR).write_bytes(canonical(descriptor))
    return load_runtime_assets(destination)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    assets = export_runtime_assets(args.assets_dir, args.out)
    print(json.dumps({'format': FORMAT, 'files': len(assets.manifest['files']), 'bytes': sum(r['size'] for r in assets.manifest['files']), 'voice': assets.manifest['voice']}))
