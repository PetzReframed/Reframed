"""Prepare a portable application bootstrap before serving the game."""
import argparse
import base64
import binascii
from hashlib import sha256
import json
import re
from pathlib import Path

from server.petz.assets import AssetError
from server.petz.audio import atomic_write
from server.petz.import_assets import ASSET_ROOT
from server.petz.native_application_resources import application_startup_payload
from server.petz.native_font_transport import load_native_font_packet

FORMAT = 'petz-native-application-v2'
# Packets whose resource loaders accept transported bytes in place of their
# canonical base64 `encoded` text (web/petz/native-base64.js). The pictures of 'ui',
# 'splash', 'media', 'palette' and 'bunnyLooks' travel so too: in byte files, which
# their JPEG XL forms replace (tools/petz/bundle_jxl.py), not as text in the strings.
BYTE_KEYS = frozenset({'breeds', 'case', 'family', 'adoption', 'nursery', 'kitchen', 'arabia', 'backYard', 'asianTemple', 'fantasyCastle', 'beach', 'salon', 'hauntedMansion', 'southSeas', 'snowScene', 'circus', 'miniGames', 'scarabCrunch', 'mrBonez', 'mrKnight', 'obstacleCourse', 'garments', 'enchantedBox', 'wildWest', 'familyToys',
                       'adoptionToys', 'sounds', 'files', 'gotoIcons', 'intro', 'editor', 'suitcase',
                       'mouse', 'clothes', 'ui', 'splash', 'media', 'palette', 'bunnyLooks'})
# Modules shipped whole in the `files` packet. Each is one byte file; a verified resource inside one is a range of it.
CONTAINERS = ('.env', '.toy', '.clo', '.cat', '.dog')
RESOURCE_ROOT = 'C:/Petz/Resource/'
# Toys and garments under this size share one byte file per folder ('Toyz', 'Clothes') instead of one each: 286 of
# the 430 modules are that small, a browser pays a round trip (and a cache entry) per file, and brotli finds in the
# joined file what the modules have in common (3.5 MB less). A change in one of them re-sends its folder's file.
GROUPED_FOLDERS = ('Toyz', 'Clothes')
GROUP_BELOW = 256 * 1024
# The delivery plan: modules that are not shipped whole and are published in several byte files ("segments"),
# '<module>#<segment>'. A resource row goes to the segment its plan names for the row ('TYPE:NAME' in `rows`), else
# for the first packet that refers to it (`packets`), else `default`; later packets refer into that same place.
# Petz 5 Rez.dll holds the art of every mini-game and scene host beside what every start needs, so each of those
# packets has its own segment and a start need not fetch them (load on demand, Phase 2). Moving a row changes the
# two segment files it leaves and enters, nothing else.
DELIVERY = {'segments': {'Petz 5 Rez.dll': {'default': 'core', 'rows': {}, 'packets': {
    key: key for key in ('miniGames', 'obstacleCourse', 'hauntedMansion', 'scarabCrunch', 'asianTemple', 'mrKnight',
                         'fantasyCastle', 'wildWest', 'mrBonez')}}}}


# Head rows (load on demand, web/petz/native-asset-store.js): what every start reads of a room whose byte files it does
# not load (its surface map, text lists and Go To icon; the Salon's closet buttons, the Editor's icons), and the same
# kinds of rows in the planned segments. Each is published a second time as a `files` row under HEADS_ROOT, so the
# copies share the small byte file '@heads' of the start set; the rows themselves stay where they are. The browser
# never mounts these rows as files.
HEADS_ROOT = RESOURCE_ROOT + '@heads/'
FILE_HEAD = 64


def head_row(kind, name):
    return kind in ('SRF', 'TXT', '6', '10') or (kind == 'BMP' and name.startswith('ICON_')) or (kind == 'SPR' and name in ('CLOSETBUTTONS', 'ICONS'))


def head_rows(payload, segments):
    rows, seen = [], set()

    def visit(value, key):
        if isinstance(value, list):
            for item in value:
                visit(item, key)
        elif isinstance(value, dict):
            container = value.get('container')
            if isinstance(container, str) and isinstance(value.get('resources'), list) and (
                    (container.startswith('Area/') and container.lower().endswith('.env'))
                    or key in segments.get(container, {}).get('packets', {})):
                for row in value['resources']:
                    kind, name, text = (row.get('type'), row.get('name'), row.get('encoded')) if isinstance(row, dict) else (None, None, None)
                    if (isinstance(kind, str) and isinstance(name, str) and isinstance(text, str) and len(text) >= 256
                            and head_row(kind.upper(), name.upper()) and canonical_bytes(text) is not None):
                        path = HEADS_ROOT + '|'.join((container.replace('/', '>'), kind, name))
                        if path not in seen:
                            seen.add(path)
                            rows.append({'path': path, 'encoded': text})
            for item in value.values():
                visit(item, key)

    for key, packet in payload.items():
        if key in BYTE_KEYS and key != 'files':
            visit(packet, key)
    # The first bytes of every room file: UserAreaFindFiles::Accept 4bb290 opens each Area\\*.env and reads its first
    # DWORD (a saved playscene starts with 0x05000000 and its signature string; a room module with 'MZ').
    for row in payload['files']:
        path, text = (row.get('path'), row.get('encoded')) if isinstance(row, dict) else (None, None)
        if isinstance(path, str) and path.startswith(RESOURCE_ROOT + 'Area/') and path.lower().endswith('.env') and isinstance(text, str):
            data = canonical_bytes(text)
            if data is not None and len(data) >= FILE_HEAD:
                rows.append({'path': HEADS_ROOT + path.removeprefix(RESOURCE_ROOT).replace('/', '>') + '|FILE|HEAD',
                             'encoded': base64.b64encode(data[:FILE_HEAD]).decode('ascii')})
    return rows


def canonical_bytes(text):
    """Return the bytes whose canonical base64 encoding is text, else None."""
    try:
        data = base64.b64decode(text, validate=True)
    except (binascii.Error, ValueError):
        return None
    return data if base64.b64encode(data).decode('ascii') == text else None


def verified_module_ranges(payload):
    """Transport aliases only: unverified or derived rows keep normal compaction."""
    excluded = {'conversion', 'restored', 'port'}
    modules = {}

    def visit(value):
        if isinstance(value, list):
            for item in value:
                visit(item)
        elif isinstance(value, dict):
            for module in value.get('modules', []) if isinstance(value.get('modules'), list) else []:
                if not isinstance(module, dict) or excluded.intersection(module):
                    continue
                container = module.get('container')
                if (isinstance(container, str) and container.lower().endswith(CONTAINERS)
                        and not container.startswith('/') and '\\' not in container
                        and '..' not in container.split('/')):
                    modules.setdefault(RESOURCE_ROOT + container, []).append(module)
            for key, item in value.items():
                if key not in ('modules', 'files', 'restored', 'port', 'conversion'):
                    visit(item)

    for key, packet in payload.items():
        if key in BYTE_KEYS:
            visit(packet)
    files = {}
    for row in payload.get('files', []) if isinstance(payload.get('files'), list) else []:
        if isinstance(row, dict) and isinstance(row.get('path'), str):
            files.setdefault(row['path'], []).append(row)
    for path, owners in modules.items():
        rows = files.get(path, [])
        # Conflicting paths/identities must not acquire an arbitrary owner.
        if not rows or any(excluded.intersection(row) for row in rows):
            continue
        encoded = rows[0].get('encoded')
        if not isinstance(encoded, str) or len(encoded) < 256 or any(row.get('encoded') != encoded for row in rows):
            continue
        size, digest = owners[0].get('size'), owners[0].get('sha256')
        if type(size) is not int or size <= 0 or not isinstance(digest, str):
            continue
        if any(owner.get('size') != size or type(owner.get('size')) is not int or owner.get('sha256') != digest for owner in owners):
            continue
        data = canonical_bytes(encoded)
        if data is None or len(data) != size or sha256(data).hexdigest() != digest:
            continue
        if any(('size' in row and (type(row['size']) is not int or row['size'] != size))
               or ('sha256' in row and row['sha256'] != digest) for row in rows):
            continue
        ranges, seen = [], set()
        for owner in owners:
            for row in owner.get('resources', []) if isinstance(owner.get('resources'), list) else []:
                if not isinstance(row, dict) or excluded.intersection(row):
                    continue
                offset, length, resource_hash = row.get('offset'), row.get('size'), row.get('sha256')
                text = row.get('encoded')
                if (type(offset) is not int or type(length) is not int or offset < 0 or length <= 0
                        or offset + length > len(data) or not isinstance(resource_hash, str)
                        or not isinstance(text, str) or len(text) < 256):
                    continue
                identity = (offset, length, resource_hash, text)
                if identity in seen:
                    continue
                seen.add(identity)
                resource = canonical_bytes(text)
                if (resource is None or len(resource) != length or sha256(resource).hexdigest() != resource_hash
                        or memoryview(data)[offset:offset + length] != resource):
                    continue
                ranges.append((offset, length, resource_hash))
        if ranges:
            yield path, data, ranges


def byte_files(manifest):
    """The byte files a manifest lists: v2 `bytes.files`, or a v1 table's parts (or its one file)."""
    table = manifest.get('bytes') or {}
    return table.get('files') or table.get('parts') or ([table] if 'file' in table else [])


def manifest_files(manifest):
    """Every content-addressed file a manifest lists, deferred scene packets included; a byte file that travels only as
    its JPEG XL form (`jxl`, tools/petz/bundle_jxl.py) is that form."""
    scenes = [row for scene in manifest.get('scenes', []) for row in (scene['packet'], scene['bytes'])]
    return [manifest['strings'], *manifest['entries'], *(row.get('jxl', row) for row in byte_files(manifest)), *scenes]


def byte_file(root, row):
    """A v2 byte file's bytes: read, or, for one published only as its JPEG XL form, rebuilt in memory through Node
    (tools/petz/bundle_jxl.py rebuilt); nothing is written."""
    if 'jxl' in row:
        from tools.petz.bundle_jxl import rebuilt
        return rebuilt(Path(root) / row['jxl']['file'], row['size'], row['sha256'])
    return (Path(root) / row['file']).read_bytes()


def read_reference(root, manifest, reference):
    """The bytes a packet's $nativeBytes reference names, read from a published bundle (v2, or a v1 table)."""
    if isinstance(reference[0], str):
        row = next(row for row in manifest['bytes']['files'] if row['name'] == reference[0])
        if 'jxl' in row:
            return byte_file(root, row)[reference[1]:reference[1] + reference[2]]
        with open(Path(root) / row['file'], 'rb') as blob:
            blob.seek(reference[1])
            return blob.read(reference[2])
    (offset, size), data, at = reference, b'', 0
    for part in byte_files(manifest):
        if offset < at + part['size'] and at < offset + size:
            with open(Path(root) / part['file'], 'rb') as blob:
                blob.seek(max(offset - at, 0))
                data += blob.read(offset + size - max(offset, at))
        at += part['size']
    return data


def reserved_room_translations(rows):
    """Lowercase pack room names that Shell 47b130 rewrites before Oberon's exact Area lookup."""
    for row in rows:
        if not isinstance(row, dict) or str(row.get('path', '')).lower() != (RESOURCE_ROOT + 'translationkit.txt').lower():
            continue
        data = canonical_bytes(row['encoded'])
        if data is None:
            raise AssetError('Invalid TranslationKit bytes for playscene name lookup.')
        # Shell opens in CRT text mode and 47af10 stops at a NUL/FF. The first matching display key wins.
        data = re.split(br'[\x00\x1a\xff]', data, maxsplit=1)[0].replace(b'\r\n', b'\n')
        first = {}
        for line in data.split(b'\n'):
            native, tab, display = line.partition(b'\t')
            if not tab:
                break
            key = display.lower()
            if re.fullmatch(br'[a-z0-9][a-z0-9_-]{0,48}', key):
                first.setdefault(key, native)
        return sorted(key.decode('ascii') for key, native in first.items() if native != key)
    return None


def export_application_bundle(payload, destination, plan=None, pictures=None):
    """Publish immutable packets first, then atomically replace the manifest.

    Resource bytes travel in byte files, one per module: a shipped container (.env, .toy, .clo, .cat, .dog) is its
    own file and its verified resources are ranges of it (toys and garments under GROUP_BELOW share their folder's
    file); resources of a module that is not shipped whole (the resource DLLs) are joined in a file named after
    it; loose files share one file per folder; anything else goes to a file per packet ('@key'). A reference is {'$nativeBytes': [file name, offset, size]} with a fourth
    element 1 when the bytes' SHA-256 is the 'sha256' beside it. References name files, never positions in a
    joined table, so a change inside one module changes that module's file and the packets that refer into it.

    The manifest also lists, for load on demand: `modules` (every shipped module: its byte file, offset, size and
    SHA-256, by installation path under Resource/) and, per packet entry, `refers` (the byte files it refers into).

    pictures: the asset tree's pictures (tools/petz/bundle_jxl.py tree_pictures). Every byte file that holds one of them is
    published only as its JPEG XL form, checked by rebuilding it in Node first: its row is {name, size, sha256, jxl:
    {file, size, sha256}}, the size and SHA-256 of the byte file the form rebuilds, and no plain file is written. With
    pictures given, a sprite, PCM sound or body animation that is smaller as a package travels in its byte file's form
    too (tools/petz/bundle_jxl.py converted_places), and such a byte file is published as its form in the same way. A sound
    the tree holds as a .flac file (pictures.sounds, which tree_pictures answers) travels as that stream.
    """
    destination = Path(destination)
    segments = (DELIVERY if plan is None else plan).get('segments', {})
    if isinstance(payload.get('files'), list):
        heads = head_rows(payload, segments)
        if heads:
            payload = {**payload, 'files': [*payload['files'], *heads]}
    strings, files, order = {}, {}, []
    whole, inside, placed, split, modules, refers, references = {}, {}, {}, {}, {}, {}, {}

    def add(name, data, identity):
        if name not in files:
            files[name] = bytearray()
            order.append(name)
        offset = placed.setdefault((name, identity), len(files[name]))
        if offset == len(files[name]):
            files[name].extend(data)
        return offset

    # Containing files must precede their aliases, even if packets precede files.
    shipped = set()
    for path, data, ranges in verified_module_ranges(payload):
        name, identity = path.removeprefix(RESOURCE_ROOT), sha256(data).hexdigest()
        if identity in whole or name in shipped:
            continue
        folder = name.partition('/')[0]
        target = folder if folder in GROUPED_FOLDERS and len(data) < GROUP_BELOW else name
        base = add(target, data, identity)
        whole[identity] = (target, base)
        modules[name] = [target, base, len(data), identity]
        shipped.add(name)
        for offset, size, resource in ranges:
            inside.setdefault((name, resource), (target, base + offset))

    def group(value, current, key):
        container, path = value.get('container'), value.get('path')
        if isinstance(container, str) and isinstance(value.get('resources'), list):
            return container if container in shipped or not container.lower().endswith(CONTAINERS) else '@' + key
        if isinstance(path, str) and path.startswith(RESOURCE_ROOT):
            name = path.removeprefix(RESOURCE_ROOT)
            return name if name.lower().endswith(CONTAINERS) else name.rpartition('/')[0] or '@' + key
        return current

    def compact(value, binary=False, key=None, current=None, packet=None, parent=None):
        # Breed packets repeat common/species resources. Keep one serialized
        # copy of each large string; restore it before resource providers run.
        # Canonical base64 resource text travels once as raw bytes instead.
        data = canonical_bytes(value) if binary and key == 'encoded' and isinstance(value, str) and len(value) >= 256 else None
        if data is not None:
            identity = sha256(data).hexdigest()
            if (current, identity) in inside:
                name, offset = inside[current, identity]
            elif identity in whole:
                name, offset = whole[identity]
            elif current in segments:
                if (current, identity) not in split:
                    rule = segments[current]
                    row = f"{parent.get('type')}:{parent.get('name')}" if isinstance(parent, dict) else None
                    name = current + '#' + (rule.get('rows', {}).get(row) or rule.get('packets', {}).get(packet) or rule['default'])
                    split[current, identity] = (name, add(name, data, identity))
                name, offset = split[current, identity]
            else:
                # Only a verified range may point into a shipped container: other bytes of its module go to '@key'.
                name = '@' + packet if current is None or current in shipped else current
                offset = add(name, data, identity)
            refers.setdefault(packet, set()).add(name)
            references.setdefault(name, set()).add((offset, len(data)))
            proven = isinstance(parent, dict) and parent.get('sha256') == identity
            return {'$nativeBytes': [name, offset, len(data), 1] if proven else [name, offset, len(data)]}
        if isinstance(value, str) and len(value) >= 256:
            identity = sha256(value.encode('utf-8')).hexdigest()
            strings[identity] = value
            return {'$nativeString': identity}
        if isinstance(value, list):
            return [compact(item, binary, None, current, packet) for item in value]
        if isinstance(value, dict):
            if '$nativeString' in value or '$nativeBytes' in value:
                raise AssetError('Reserved native bundle string marker')
            current = group(value, current, packet)
            return {name: compact(item, binary, name, current, packet, value) for name, item in value.items()}
        return value

    def publish(value, extension='.json'):
        data = value if extension == '.bin' else json.dumps(value, separators=(',', ':'), ensure_ascii=True).encode('utf-8')
        digest = sha256(data).hexdigest()
        filename = digest + extension
        target = destination / filename
        if not target.exists() or sha256(target.read_bytes()).hexdigest() != digest:
            atomic_write(target, data)
        return {'file': filename, 'size': len(data), 'sha256': digest}

    entries = [{'key': key, **publish(compact(value, key in BYTE_KEYS, packet=key))} for key, value in payload.items()]
    for entry in entries:
        if entry['key'] in refers:
            entry['refers'] = sorted(refers[entry['key']])
    manifest = {'format': FORMAT, 'strings': publish(strings), 'entries': entries}
    reserved = reserved_room_translations(payload.get('files', []))
    if reserved is not None:
        manifest['reservedRoomTranslations'] = reserved
    if files:
        found, converted = {}, {}
        if pictures:
            from tools.petz.bundle_jxl import FormError, converted_places, picture_places, resource_ranges
            try:
                picture_spans, format_spans = resource_ranges(files, references, modules)
                found = picture_places(files, picture_spans, pictures)
                found, converted = converted_places(files, format_spans, found, getattr(pictures, 'sounds', None))
            except FormError as error:
                raise AssetError(str(error)) from error

        def byte_row(name):
            data = bytes(files[name])
            if name not in found:
                return {'name': name, **publish(data, '.bin')}
            from tools.petz.bundle_jxl import form
            return {'name': name, 'size': len(data), 'sha256': sha256(data).hexdigest(), 'jxl': publish(form(data, found[name], pictures, converted), '.bin')}

        rows = [byte_row(name) for name in order]
        if found:
            from tools.petz.bundle_jxl import FormError, check_forms
            try:
                check_forms([{'form': destination / row['jxl']['file'], 'size': row['size'], 'sha256': row['sha256'], 'name': row['name']}
                             for row in rows if 'jxl' in row])
            except FormError as error:
                raise AssetError(str(error)) from error
        manifest['bytes'] = {'size': sum(row['size'] for row in rows), 'files': rows}
    if modules:
        manifest['modules'] = modules
    atomic_write(destination / 'manifest.json', json.dumps(manifest, separators=(',', ':')).encode('utf-8'))
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--fonts', type=Path, help='Combined preconverted gameplay and splash font packet')
    parser.add_argument('--breed', action='append', help='Installed breed ID; repeat for a bounded catalog (default: all)')
    parser.add_argument('--tree', type=Path, help="The asset tree the game's files are made from in memory and whose "
                        'JPEG XL pictures the byte files travel as (default: resources/petz/ of this checkout)')
    args = parser.parse_args()
    tree = args.tree or Path(__file__).resolve().parents[2] / 'resources' / 'petz'
    if not (tree / 'index.json').is_file():
        parser.exit(1, f'{tree} has no index.json\n')
    try:
        from tools.petz.assets.source import store as tree_store
        from tools.petz.bundle_jxl import tree_pictures
        store = tree_store(tree)
        fonts = load_native_font_packet(args.fonts or args.assets_dir / 'native-application-fonts.json')
        payload = application_startup_payload(store, fonts=fonts, breed_ids=args.breed)
        manifest = export_application_bundle(payload, args.assets_dir / 'native-application', pictures=tree_pictures(tree))
    except (OSError, AssetError) as exc:
        parser.exit(1, f'Cannot prepare application resources: {exc}\n')
    size = manifest['strings']['size'] + manifest.get('bytes', {'size': 0})['size'] +         sum(entry['size'] for entry in manifest['entries'])
    print(f"Prepared {len(payload['breeds'])} breeds and {len(manifest['entries'])} resource packets ({size} bytes)")


if __name__ == '__main__':
    main()
