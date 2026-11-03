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


def export_application_bundle(payload, destination):
    """Publish immutable packets first, then atomically replace the manifest."""
    destination = Path(destination)
    strings, blob, offsets = {}, bytearray(), {}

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
