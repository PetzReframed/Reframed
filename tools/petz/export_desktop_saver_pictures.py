"""Convert display-only Windows saver pictures using the repository's lossless JPEG XL encoder."""
import argparse
import json
from pathlib import Path
import subprocess
import struct
import tempfile

import pefile
from server.petz.assets import bitmap


def display_bitmap(dib):
    header, width, height, _, depth, compression = struct.unpack_from('<IiiHHI', dib)
    if compression == 0:
        return bitmap(dib)
    if (header, depth, compression) != (40, 8, 1) or not (0 < width <= 1024 and 0 < height <= 1024):
        raise ValueError('Unexpected screen saver picture format')
    count = struct.unpack_from('<I', dib, 32)[0] or 256
    start = header + 4 * count
    stride = (width + 3) & ~3
    pixels = bytearray(height * stride)
    x = y = 0
    pos = start
    while True:
        run, color = struct.unpack_from('BB', dib, pos)
        pos += 2
        if run:
            values = bytes([color]) * run
        elif color == 0:
            x, y = 0, y + 1
            continue
        elif color == 1:
            break
        elif color == 2:
            dx, dy = struct.unpack_from('BB', dib, pos)
            pos += 2
            x, y = x + dx, y + dy
            continue
        else:
            values = dib[pos:pos + color]
            pos += color + color % 2
        if y >= height or x + len(values) > stride:
            raise ValueError('Screen saver RLE packet crosses a scanline')
        pixels[y * stride + x:y * stride + x + len(values)] = values
        x += len(values)
    result = bytearray(dib[:start])
    struct.pack_into('<II', result, 16, 0, len(pixels))
    return bitmap(result + pixels)


def export(saver, output):
    source = pefile.PE(str(saver))
    pictures = next(t for t in source.DIRECTORY_ENTRY_RESOURCE.entries if t.id == 2)
    wanted = {503, 3006, 3007, 3008, *(base + i for base in (3020, 3040, 3060, 3080) for i in range(10))}
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        tasks = []
        for entry in pictures.directory.entries:
            if entry.id not in wanted:
                continue
            resource = entry.directory.entries[0].data.struct
            path = Path(temp) / f'{entry.id}.bmp'
            dib = source.get_data(resource.OffsetToData, resource.Size)
            path.write_bytes(display_bitmap(dib))
            tasks.append({'op': 'pack', 'encode': True, 'bmp': str(path),
                          'jxl': str((output / f'{entry.id}.jxl').resolve())})
        if len(tasks) != len(wanted):
            raise ValueError('Screen saver is missing original preview or slideshow pictures')
        job = Path(temp) / 'job.json'
        job.write_text(json.dumps({'tasks': tasks}), encoding='utf-8')
        encoder = Path(__file__).with_name('picture_jxl.mjs')
        result = subprocess.run(['node', '--expose-gc', encoder, job], capture_output=True, check=True)
        for task, row in zip(tasks, json.loads(result.stdout)['results'], strict=True):
            if not row.get('ok'):
                raise ValueError(f'{task["bmp"]}: {row}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('saver', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    export(args.saver, args.output)
