"""Export the original backdrops and room animations from a Petz 4 installation."""
import argparse
import hashlib
import json
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
from tools.petz.assets import pictures


# Room module, resource name of its backdrop and SHA-256 of the source module.
ROOMS = {
    'Adoption Center': ('ADOPTIONCENTER', 'b080dbbd2d565fdad5dbdf88966f2a879fdfc92a732a0dc37667d983dd843444'),
    'Arabia': ('ARABIA', '7b2e6f94ae311c38dbb97b4cae8a24048c922c7cc38064ea11aad9fbc9aae6ba'),
    'ArabiaTrn': ('ARABIATRN', 'a299db298443abf74d79b2c2117eb90e3c5c528161655e2f13bd1533fc53daec'),
    'Back Yard': ('BACKYARD', 'c418c559d9f9d804364ac5f3ab0ba9b681bd7a75995ee89134177e0899b7c5ad'),
    'Beach': ('BEACH', '50e93f25ec6ada55a21804beb9847acc6d2de8486b97f11169c5f33d3fdcfbaf'),
    'Clothes Closet': ('CLOTHESCLOSET', '0d35d7b5e9e51acf8c6bf2672dcdbcf2f00504d281b8283130f5460e08e3953e'),
    'Family Room': ('FAMILYROOM', '6651d9fff199cab47af615bedd01d867eb6ec32732bf09fec842f63e8aac6972'),
    'Gypsy Circus': ('CIRCUS', '7376974c651ec67e813491f6c7fa0ae511b88ac4daf57d7452d6122aa0cf6963'),
    'Gypsy CircusTrn': ('CIRCUSTRN', '6e8a9f54eaebbdbfe40c9547f6290638982fe5d5f9fda742f3963ea2cf0fb389'),
    'Kitchen': ('KITCHEN', '66d8c249253f4855f323841a1e0cf067c5e45f9152bb455d8c1622cd4476b301'),
    'Snow Scene': ('SNOWSCENE', '9d013f9f215c1683266e915edd46abce8eb1d1e7e4cd6481d36fad7e48fecc48'),
    'Snow SceneTrn': ('SNOWSCENETRN', '6f23ac15873c82f8931bd8e2be443eb4ad808571f4f874d41c5cae852ae125ac'),
    'South Seas Island': ('SOUTHSEAS', '54afd5d55f46a53089086b757f1895213ed1d8df635e4897e3728edfff45ec58'),
    'South Seas IslandTrn': ('SOUTHSEASTRN', '4db09b65ccc88e6251d63959c52740e1a95d620823484cb1232eafce086610b6'),
    'Toy Closet': ('TOYCLOSET', '5ad595f497395663e8efcf2a5b0c53a3a9f5236de91b0755a97726155b946957'),
    'Wild West': ('WILDWEST', '6aba16a7a8fc2c3c4466dea973bee58400e500c148163eb2099bedd9c0e20422'),
    'Wild WestTrn': ('WILDWESTTRN', '9f06607e32f5bfe797f30fa206dc21c6a8b8f08ceecfd30f719ece349092f7c6'),
}


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n', encoding='utf-8', newline='\n')


def export_module_resources(source, out):
    """The closets and transitions bring their own LoadInfo, strings, icons and sounds."""
    files = []
    with TemporaryDirectory() as scratch:
        waves = Path(scratch)
        for resource in source.resources:
            kind, name = resource.kind, resource.name
            if kind == 'BMP' and name.startswith('ICON_'):
                [(recipe, image)] = pictures.pack([source.get(kind, name)])
                (out / (name + '.jxl')).write_bytes(image)
                write_json(out / (name + '.json'), recipe)
                pictures.forget()
                files.extend([name + '.jxl', name + '.json'])
            elif kind in ('TXT', '6', '10'):
                ext = {'TXT': '.txt', '6': '.str', '10': '.rcdata'}[kind]
                (out / (name + ext)).write_bytes(source.get(kind, name))
                files.append(name + ext)
            elif kind == 'WAV':
                (waves / (name + '.wav')).write_bytes(source.get(kind, name))
        if any(waves.iterdir()):
            encoder = Path(__file__).with_name('export_restored_room_sounds.mjs')
            run = subprocess.run(['node', str(encoder), str(waves), str(out)], capture_output=True, check=True)
            files.extend(json.loads(run.stdout))
    return sorted(files)


def export_room(installation, room, out):
    backdrop, expected = ROOMS[room]
    source = PeFile(installation / 'Resource' / 'Area' / (room + '.env'))
    if hashlib.sha256(source.data).hexdigest() != expected:
        raise AssetError(f'{room} does not match the supported Petz 4 room')
    bmp = source.get('BMP', backdrop)
    [(recipe, image)] = pictures.pack([bmp])
    if pictures.unpack([(image, recipe)])[0] != bmp:
        raise AssetError(f'{room} backdrop did not rebuild byte-for-byte')
    pictures.forget()

    out.mkdir()
    (out / (backdrop + '.jxl')).write_bytes(image)
    write_json(out / (backdrop + '.json'), recipe)
    films = []
    film_sources = [(source, row.name) for row in source.resources if row.kind == 'FLH']
    if room == 'Adoption Center':
        # The executable draws the shelter, controls and animated door from the shared Rez library.
        rez = PeFile(installation / 'Resource' / 'Petz 4 Rez.dll')
        if hashlib.sha256(rez.data).hexdigest() != '80c08158ba80030d31c6aa5bd2078da36a10652caf2fdb7bdd6701ef8f675277':
            raise AssetError('Unsupported Petz 4 Adoption Center sprite library')
        film_sources.extend((rez, name) for name in
                            ('ADPT', 'ADPTDOOR', 'ADPTICON_CATF', 'ADPTICON_CATM', 'ADPTICON_DOGF', 'ADPTICON_DOGM'))
    for library, name in film_sources:
        header, pixels = library.get('FLH', name), library.get('FLM', name)
        sprite = legacy_filmstrip_sprite(header, pixels)
        (out / (name + '.spr')).write_bytes(sprite)
        # The legacy frame table also carries placement rectangles and flags for the room logic.
        (out / (name + '.flh')).write_bytes(header)
        films.append(name)
    record = {'room': room, 'sourceSha256': expected, 'backdrop': backdrop, 'films': films}
    # All other counterpart SRFs match the original room byte-for-byte.
    if room.endswith('Trn') or room in ('Adoption Center', 'Wild West', 'Clothes Closet', 'Toy Closet'):
        (out / (backdrop + '.srf')).write_bytes(source.get('SRF', backdrop))
        record['surface'] = backdrop
    if room.endswith('Trn') or room in ('Clothes Closet', 'Toy Closet'):
        record['files'] = export_module_resources(source, out)
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--room', choices=ROOMS, help='export a single room')
    parser.add_argument('--out', type=Path, required=True, help='new directory for the exported art')
    args = parser.parse_args()
    root = os.environ.get('PETZ4_GAME_DIR')
    if not root:
        parser.error('Set PETZ4_GAME_DIR to the original Petz 4 installation.')
    target = args.out.resolve()
    if target.exists() or target.is_relative_to(Path(root).resolve()):
        parser.error('Choose a new output directory outside the installation.')
    target.parent.mkdir(parents=True, exist_ok=True)
    # Publish the directory after every selected room passes conversion.
    with TemporaryDirectory(dir=target.parent) as temp:
        stage = Path(temp) / 'art'
        stage.mkdir()
        records = [export_room(Path(root), name, stage / name) for name in ([args.room] if args.room else ROOMS)]
        write_json(stage / 'rooms.json', records)
        stage.rename(target)
    print(f'Exported {len(records)} rooms and {sum(len(r["films"]) for r in records)} animations to {target}')


if __name__ == '__main__':
    main()
