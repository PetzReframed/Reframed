"""Prepare a portable application bootstrap before serving the game."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

from petz.assets import AssetError
from petz.audio import atomic_write
from petz.import_assets import ASSET_ROOT, load_project_assets
from petz.native_application_resources import application_startup_payload
from petz.native_font_transport import load_native_font_packet

FORMAT = 'petz-native-application-v1'


def export_application_bundle(payload, destination):
    """Publish immutable packets first, then atomically replace the manifest."""
    destination = Path(destination)
    strings = {}

    def compact(value):
        # Breed packets repeat common/species resources. Keep one serialized
        # copy of each large string; restore it before resource providers run.
        if isinstance(value, str) and len(value) >= 256:
            identity = sha256(value.encode('utf-8')).hexdigest()
            strings[identity] = value
            return {'$nativeString': identity}
        if isinstance(value, list):
            return [compact(item) for item in value]
        if isinstance(value, dict):
            if '$nativeString' in value:
                raise AssetError('Reserved native bundle string marker')
            return {key: compact(item) for key, item in value.items()}
        return value

    def publish(value):
        data = json.dumps(value, separators=(',', ':'), ensure_ascii=True).encode('utf-8')
        digest = sha256(data).hexdigest()
        filename = digest + '.json'
        target = destination / filename
        if not target.exists() or sha256(target.read_bytes()).hexdigest() != digest:
            atomic_write(target, data)
        return {'file': filename, 'size': len(data), 'sha256': digest}

    entries = [{'key': key, **publish(compact(value))} for key, value in payload.items()]
    manifest = {'format': FORMAT, 'strings': publish(strings), 'entries': entries}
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
    print(f"Prepared {len(payload['breeds'])} breeds and {len(manifest['entries'])} resource packets "
          f"({manifest['strings']['size'] + sum(entry['size'] for entry in manifest['entries'])} bytes)")


if __name__ == '__main__':
    main()
