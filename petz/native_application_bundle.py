"""Prepare a portable application bootstrap before serving the game."""
import argparse
import base64
import binascii
from hashlib import sha256
import json
from pathlib import Path

from petz.assets import AssetError
from petz.audio import atomic_write
from petz.import_assets import ASSET_ROOT, load_project_assets
from petz.native_application_resources import application_startup_payload
from petz.native_font_transport import load_native_font_packet

FORMAT = 'petz-native-application-v1'
# Packets whose resource loaders accept transported bytes in place of their
# canonical base64 `encoded` text (web/native-base64.js).
BYTE_KEYS = frozenset({'breeds', 'case', 'family', 'adoption', 'nursery', 'kitchen', 'arabia', 'backYard', 'asianTemple', 'fantasyCastle', 'beach', 'salon', 'hauntedMansion', 'southSeas', 'snowScene', 'circus', 'miniGames', 'scarabCrunch', 'mrBonez', 'mrKnight', 'obstacleCourse', 'garments', 'enchantedBox', 'wildWest', 'familyToys',
                       'adoptionToys', 'sounds', 'files', 'gotoIcons', 'intro', 'editor', 'suitcase',
                       'mouse', 'clothes'})
# The byte table is published as consecutive parts of at most this size, so no
# bundle file reaches a Git host's 100 MB per-file limit.
BYTE_PART_SIZE = 50 * 1024 * 1024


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
                if (isinstance(container, str) and container.lower().endswith(('.env', '.toy', '.clo'))
                        and not container.startswith('/') and '\\' not in container
                        and '..' not in container.split('/')):
                    modules.setdefault('C:/Petz/Resource/' + container, []).append(module)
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
            yield data, ranges


def export_application_bundle(payload, destination):
    """Publish immutable packets first, then atomically replace the manifest."""
    destination = Path(destination)
    strings, blob, offsets = {}, bytearray(), {}
    # Containing files must precede their aliases, even if packets precede files.
    for data, ranges in verified_module_ranges(payload):
        identity = sha256(data).hexdigest()
        if identity not in offsets:
            offsets[identity] = len(blob)
            blob.extend(data)
        base = offsets[identity]
        for offset, size, identity in ranges:
            offsets.setdefault(identity, base + offset)

    def compact(value, binary=False, key=None):
        # Breed packets repeat common/species resources. Keep one serialized
        # copy of each large string; restore it before resource providers run.
        # Canonical base64 resource text travels once as raw bytes instead.
        data = canonical_bytes(value) if binary and key == 'encoded' and isinstance(value, str) and len(value) >= 256 else None
        if data is not None:
            identity = sha256(data).hexdigest()
            if identity not in offsets:
                offsets[identity] = len(blob)
                blob.extend(data)
            return {'$nativeBytes': [offsets[identity], len(data)]}
        if isinstance(value, str) and len(value) >= 256:
            identity = sha256(value.encode('utf-8')).hexdigest()
            strings[identity] = value
            return {'$nativeString': identity}
        if isinstance(value, list):
            return [compact(item, binary) for item in value]
        if isinstance(value, dict):
            if '$nativeString' in value or '$nativeBytes' in value:
                raise AssetError('Reserved native bundle string marker')
            return {name: compact(item, binary, name) for name, item in value.items()}
        return value

    def publish(value, extension='.json'):
        data = value if extension == '.bin' else json.dumps(value, separators=(',', ':'), ensure_ascii=True).encode('utf-8')
        digest = sha256(data).hexdigest()
        filename = digest + extension
        target = destination / filename
        if not target.exists() or sha256(target.read_bytes()).hexdigest() != digest:
            atomic_write(target, data)
        return {'file': filename, 'size': len(data), 'sha256': digest}

    entries = [{'key': key, **publish(compact(value, key in BYTE_KEYS))} for key, value in payload.items()]
    manifest = {'format': FORMAT, 'strings': publish(strings), 'entries': entries}
    if blob:
        # $nativeBytes offsets index the parts joined in order.
        parts = [publish(bytes(blob[at:at + BYTE_PART_SIZE]), '.bin') for at in range(0, len(blob), BYTE_PART_SIZE)]
        manifest['bytes'] = {'size': len(blob), 'parts': parts}
    atomic_write(destination / 'manifest.json', json.dumps(manifest, separators=(',', ':')).encode('utf-8'))
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--fonts', type=Path, help='Combined preconverted gameplay and splash font packet')
    parser.add_argument('--breed', action='append', help='Installed breed ID; repeat for a bounded catalog (default: all)')
    args = parser.parse_args()
    try:
        store = load_project_assets(args.assets_dir)
        fonts = load_native_font_packet(args.fonts or args.assets_dir / 'native-application-fonts.json')
        payload = application_startup_payload(store, fonts=fonts, breed_ids=args.breed)
        manifest = export_application_bundle(payload, args.assets_dir / 'native-application')
    except (OSError, AssetError) as exc:
        parser.exit(1, f'Cannot prepare application resources: {exc}\n')
    size = manifest['strings']['size'] + manifest.get('bytes', {'size': 0})['size'] +         sum(entry['size'] for entry in manifest['entries'])
    print(f"Prepared {len(payload['breeds'])} breeds and {len(manifest['entries'])} resource packets ({size} bytes)")


if __name__ == '__main__':
    main()
