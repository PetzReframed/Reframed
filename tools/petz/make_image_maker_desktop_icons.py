"""Package the Image Maker icon into Windows, macOS and Linux desktop icons.

Run python -m tools.petz.make_image_maker_desktop_icons from the repository root.
"""
import struct
import zlib
from pathlib import Path

from tools.petz.make_site_icons import P, exact, framed, ico, png, small, tiny

ROOT = Path(__file__).resolve().parents[2]
SOURCE_104 = ROOT / 'web' / 'petz' / 'image' / 'icon.png'
SOURCE_512 = ROOT / 'web' / 'petz' / 'image' / 'icon-512.png'
GRID = 52
INNER_START = 6
INNER_END = 46


def _decode_rgba(data: bytes, expected_size: int) -> list[list[tuple[int, int, int, int]]]:
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('Expected a PNG icon')
    chunks, offset = [], 8
    while offset < len(data):
        size, tag = struct.unpack_from('>I4s', data, offset)
        body = data[offset + 8:offset + 8 + size]
        if zlib.crc32(tag + body) != struct.unpack_from('>I', data, offset + 8 + size)[0]:
            raise ValueError('Corrupt PNG chunk')
        chunks.append((tag, body))
        offset += 12 + size
    width, height, depth, colour, compression, filtering, interlace = struct.unpack('>IIBBBBB', chunks[0][1])
    if (width, height, depth, colour, compression, filtering, interlace) != (expected_size, expected_size, 8, 6, 0, 0, 0):
        raise ValueError(f'Expected a {expected_size} x {expected_size} 8-bit RGBA PNG')
    raw = zlib.decompress(b''.join(body for tag, body in chunks if tag == b'IDAT'))
    stride = 1 + 4 * expected_size
    if len(raw) != stride * expected_size or any(raw[y * stride] for y in range(expected_size)):
        raise ValueError('Expected unfiltered PNG rows')
    return [
        [tuple(raw[y * stride + 1 + 4 * x:y * stride + 5 + 4 * x]) for x in range(expected_size)]
        for y in range(expected_size)
    ]


def desktop_icons(png_104: bytes, png_512: bytes) -> dict[str, bytes]:
    _decode_rgba(png_512, 512)
    rows_104 = _decode_rgba(png_104, GRID * 2)
    art_52 = [
        [rows_104[y * 2][x * 2][:3] if rows_104[y * 2][x * 2][3] else None for x in range(GRID)]
        for y in range(GRID)
    ]
    inner_size = INNER_END - INNER_START

    def inner_pixel(ix: int, iy: int):
        return art_52[INNER_START + iy][INNER_START + ix]

    # Sample the inner camera tile cleanly to 32 pixels for the shared 44-pixel desktop frame
    # at 48/96/192 sizes and to 28 pixels for 16/32 taskbar icons, while preserving the crisp
    # 512-pixel framed artwork for Linux and macOS.
    idx_32 = [(2 * i + 1) * inner_size // 64 for i in range(32)]
    idx_28 = [(2 * i + 1) * inner_size // (2 * P) for i in range(P)]
    symbol_32 = [[inner_pixel(x, y) for x in idx_32] for y in idx_32]
    symbol_28 = [[inner_pixel(x, y) for x in idx_28] for y in idx_28]
    art_44 = framed(symbol_32)

    windows = [
        (16, png(tiny(symbol_28))),
        (32, png(exact(small(symbol_28), 32, 1))),
    ]
    windows.extend((size, png(exact(art_44, size, size // 48))) for size in (48, 96, 192))
    mac = struct.pack('>4sI4sI', b'icns', len(png_512) + 16, b'ic09', len(png_512) + 8) + png_512
    return {
        'image-maker.ico': ico(windows),
        'image-maker.png': png_512,
        'image-maker.icns': mac,
    }


if __name__ == '__main__':
    out_dir = ROOT / 'desktop' / 'icons'
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, data in desktop_icons(SOURCE_104.read_bytes(), SOURCE_512.read_bytes()).items():
        (out_dir / name).write_bytes(data)
