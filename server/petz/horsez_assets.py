"""Build and validate the shipped Horsez (.horse) breed packet served at /api/petz/horsez/breeds.json.

All source inputs live under resources/petz/ (never web/) as lossless JPEG XL textures/palettes,
text LNZ/JSON metadata, animations, scripts and CC0 sounds. Importing this module reads no files.
"""
from __future__ import annotations

import argparse
import base64
import binascii
import functools
import io
import json
from pathlib import Path
import re
import zipfile

FORMAT = 'reframed-horsez-breeds-v1'
HORSEZ_BREEDS = 'horsez/breeds.json'
HORSEZ_LIMIT = 4 * 1024 * 1024
DEFAULT_PETZ_ROOT = Path(__file__).resolve().parents[2] / 'resources/petz'
_SAFE_FILENAME = re.compile(r'[A-Za-z0-9_.-]{1,120}')


def _parse_unique_json(raw: bytes):
    def pairs(rows):
        result = {}
        for key, value in rows:
            if key in result:
                raise ValueError('Duplicate Horsez breeds JSON key')
            result[key] = value
        return result

    return json.loads(
        raw.decode('utf-8'),
        object_pairs_hook=pairs,
        parse_constant=lambda _v: (_ for _ in ()).throw(ValueError('Invalid JSON constant')),
    )


def validate_horsez_breeds_bytes(raw: bytes) -> bytes:
    """Validate canonical Horsez breeds packet bytes and return them."""
    if not isinstance(raw, (bytes, bytearray)) or not 0 < len(raw) <= HORSEZ_LIMIT:
        raise ValueError('Horsez breeds packet exceeds limit or is empty')
    value = _parse_unique_json(bytes(raw))
    if (not isinstance(value, dict)
            or set(value) != {'format', 'version', 'files'}
            or value['format'] != FORMAT
            or value['version'] != 1
            or not isinstance(value['files'], list)
            or not 1 <= len(value['files']) <= 64):
        raise ValueError('Invalid Horsez breeds packet structure')
    seen = set()
    for row in value['files']:
        if not isinstance(row, dict) or set(row) != {'fileName', 'encoded'}:
            raise ValueError('Invalid Horsez breeds file row')
        name, encoded = row['fileName'], row['encoded']
        if (not isinstance(name, str)
                or not _SAFE_FILENAME.fullmatch(name)
                or '..' in name
                or name.lower() in seen):
            raise ValueError(f'Invalid Horsez breeds file name: {name!r}')
        if not isinstance(encoded, str) or not encoded:
            raise ValueError(f'Invalid Horsez breeds payload for {name!r}')
        try:
            decoded = base64.b64decode(encoded, validate=True)
        except (binascii.Error, ValueError) as error:
            raise ValueError(f'Invalid base64 payload for {name!r}') from error
        if not decoded:
            raise ValueError(f'Empty Horsez breeds payload for {name!r}')
        seen.add(name.lower())
    return bytes(raw)


def read_horsez_breeds_bytes(path: Path) -> bytes:
    """Read and validate a Horsez breeds packet from disk with a strict byte bound."""
    path = Path(path)
    size = path.stat().st_size
    if not 0 < size <= HORSEZ_LIMIT:
        raise ValueError('Horsez breeds packet exceeds limit or is empty')
    with path.open('rb') as stream:
        raw = stream.read(size + 1)
    if len(raw) != size:
        raise ValueError('Horsez breeds packet changed size during read')
    return validate_horsez_breeds_bytes(raw)


def horsez_sources_available(petz_root: Path = DEFAULT_PETZ_ROOT) -> bool:
    """Return True when committed Horsez source assets are present under petz_root."""
    root = Path(petz_root)
    return (
        (root / 'breeds/horsez/Mustang/breed.json').is_file()
        and (root / 'breeds/horsez/Mustang/adult.lnz').is_file()
        and (root / 'breeds/horsez/Mustang/juvenile.lnz').is_file()
        and (root / 'breeds/horsez/Mustang/pictures.json').is_file()
        and (root / 'species/horsez/animations/HORSE.bhd').is_file()
        and (root / 'species/horsez/lnz/HORSEMASTER.lnz').is_file()
        and (root / 'species/horsez/scripts/HORSE.scp').is_file()
        and (root / 'sounds/horsez/HORSESND.txt').is_file()
    )


@functools.lru_cache(maxsize=2)
def _build_cached(resolved_root: Path) -> bytes:
    from tools.petz.assets import pictures

    mustang_dir = resolved_root / 'breeds/horsez/Mustang'
    species_dir = resolved_root / 'species/horsez'
    sounds_dir = resolved_root / 'sounds/horsez'

    pic_doc = json.loads((mustang_dir / 'pictures.json').read_text(encoding='utf-8'))
    pic_items = sorted(pic_doc['pictures'].items())
    unpacked = pictures.unpack([
        ((mustang_dir / row['file']).read_bytes(), row['recipe'])
        for _, row in pic_items
    ])
    bitmaps = {name: data for (name, _), data in zip(pic_items, unpacked, strict=True)}

    manifest_bytes = (mustang_dir / 'breed.json').read_bytes().replace(b'\r\n', b'\n')
    adult_lnz = (mustang_dir / 'adult.lnz').read_text(encoding='latin1').replace('\r\n', '\n').encode('latin1')
    juvenile_lnz = (mustang_dir / 'juvenile.lnz').read_text(encoding='latin1').replace('\r\n', '\n').encode('latin1')
    horse_master = (species_dir / 'lnz/HORSEMASTER.lnz').read_bytes()
    horse_bhd = (species_dir / 'animations/HORSE.bhd').read_bytes()
    horse_scp = (species_dir / 'scripts/HORSE.scp').read_bytes()
    horse_snd_txt = (sounds_dir / 'HORSESND.txt').read_bytes()

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        def add(arc_name: str, data: bytes) -> None:
            info = zipfile.ZipInfo(arc_name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            zf.writestr(info, data)

        add('breed.json', manifest_bytes)
        add('lnz/TB.lnz', adult_lnz)
        add('lnz/TBBABY.lnz', juvenile_lnz)
        add('lnz/HORSEMASTER.lnz', horse_master)
        add('bitmaps/MBAYSLEEK.bmp', bitmaps['MBaySleek.bmp'])
        add('bitmaps/MBAYMANE.bmp', bitmaps['MBayMane.bmp'])
        add('headers/HORSE.bhd', horse_bhd)
        for bdt in sorted((species_dir / 'animations').glob('HORSE*.bdt')):
            add(f'animations/{bdt.name}', bdt.read_bytes())
        add('scripts/HORSE.scp', horse_scp)
        add('texts/HORSESND.txt', horse_snd_txt)
        for wav in sorted(sounds_dir.glob('HS_*.wav')):
            add(f'sounds/{wav.name}', wav.read_bytes())

    mustang_zip = buffer.getvalue()
    payload = {
        'format': FORMAT,
        'version': 1,
        'files': [
            {'fileName': 'Mustang.horse.zip', 'encoded': base64.b64encode(mustang_zip).decode('ascii')},
            {'fileName': 'MBaySun.bmp', 'encoded': base64.b64encode(bitmaps['MBaySun.bmp']).decode('ascii')},
            {'fileName': 'MBayOak.bmp', 'encoded': base64.b64encode(bitmaps['MBayOak.bmp']).decode('ascii')},
        ],
    }
    raw = (json.dumps(payload, sort_keys=True, separators=(',', ':'), ensure_ascii=True) + '\n').encode('utf-8')
    return validate_horsez_breeds_bytes(raw)


def build_horsez_breeds_bytes(petz_root: Path = DEFAULT_PETZ_ROOT) -> bytes:
    """Deterministically assemble the shipped Horsez breeds JSON packet from resources/petz/."""
    return _build_cached(Path(petz_root).resolve())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--petz-root', type=Path, default=DEFAULT_PETZ_ROOT)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--out', type=Path, help='Write the assembled breeds.json packet to this path')
    group.add_argument('--if-missing', type=Path, help='Write breeds.json only if absent and source assets exist')
    args = parser.parse_args(argv)
    if args.if_missing is not None:
        if args.if_missing.is_file() or not horsez_sources_available(args.petz_root):
            return 0
        target = args.if_missing
    else:
        target = args.out
    data = build_horsez_breeds_bytes(args.petz_root)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    print(json.dumps({'path': str(target), 'bytes': len(data)}))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
