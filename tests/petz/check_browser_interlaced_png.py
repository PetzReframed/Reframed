"""Interlaced (Adam7) PNG pictures: the port's reader against the browser's own decoder, and in a picture frame.

1. No game. Interlaced PNGs made here (8-bit RGB, grey of 1, 2, 4 and 8 bits, palettes of 1, 2, 4 and 8 bits; every
   width and height from 1 to 9, and two larger pictures) are converted by web/shared/browser-picture-png.js and decoded by
   the browser itself (createImageBitmap onto a canvas): every pixel must be the same. The browser's decoder is an
   independent Adam7 implementation, so this also checks the pictures made here. Opaque pictures without colour
   chunks only: there the two must agree exactly.
2. The game plays. The Family Room's first picture frame is given an interlaced PNG through its own Select a Picture
   box: Use picture becomes available, the frame then holds exactly the pixels of the same picture chosen as a BMP,
   and the one stored picture is that BMP.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_interlaced_png --runtime worker --out local\\backup-frames\\png-worker
"""
import argparse
import json
import random
import struct
import threading
import zlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_picture_selection import picture
from tests.petz.check_browser_frame_picture_backup import Game, STORED

ADAM7 = [(0, 0, 8, 8), (4, 0, 8, 8), (0, 4, 4, 8), (2, 0, 4, 4), (0, 2, 2, 4), (1, 0, 2, 2), (0, 1, 1, 2)]
KINDS = [(2, 8), (0, 1), (0, 2), (0, 4), (0, 8), (3, 1), (3, 2), (3, 4), (3, 8)]
COMPARE = r"""async files=>{const {browserPngToBmp}=await import('/shared/browser-picture-png.js');let pixels=0;
 for(const [name,bytes]of files){const png=Uint8Array.from(bytes),bmp=browserPngToBmp(png),d=new DataView(bmp.buffer),w=d.getInt32(18,true),h=d.getInt32(22,true),stride=(w*3+3)&~3;
  const image=await createImageBitmap(new Blob([png],{type:'image/png'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});if(image.width!==w||image.height!==h)throw Error(name+': size '+image.width+' x '+image.height);
  const context=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);const rgba=context.getImageData(0,0,w,h).data;image.close();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=54+(h-1-y)*stride+x*3,q=(y*w+x)*4;if(bmp[p+2]!==rgba[q]||bmp[p+1]!==rgba[q+1]||bmp[p]!==rgba[q+2]||rgba[q+3]!==255)throw Error(`${name}, pixel ${x},${y}: ${[bmp[p+2],bmp[p+1],bmp[p]]} against the browser's ${[...rgba.subarray(q,q+4)]}`);pixels++;}}
 return{files:files.length,pixels};}"""


def chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))


def pack(row, depth):
    """One scanline of samples (a list of pixel tuples), most significant bits first."""
    samples = [v for pixel in row for v in pixel]
    if depth == 8:
        return bytes(samples)
    out = bytearray((len(samples) * depth + 7) // 8)
    for i, v in enumerate(samples):
        out[i * depth >> 3] |= v << (8 - depth - (i * depth & 7))
    return bytes(out)


def interlaced_png(pixels, depth, color, palette=None):
    """pixels[y][x] is a tuple of samples. Each pass is an image of its own; its rows are stored unfiltered."""
    height, width = len(pixels), len(pixels[0]); data = b''
    for x0, y0, dx, dy in ADAM7:
        for y in range(y0, height, dy):
            row = [pixels[y][x] for x in range(x0, width, dx)]
            if row:
                data += b'\0' + pack(row, depth)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, depth, color, 0, 0, 1)) + (chunk(b'PLTE', palette) if palette else b'')
            + chunk(b'IDAT', zlib.compress(data)) + chunk(b'IEND', b''))


def cases():
    rng = random.Random(20261113); out = []
    sizes = [(w, h) for w in range(1, 10) for h in range(1, 10)]
    for color, depth in KINDS:
        palette = bytes(rng.randrange(256) for _ in range(3 << depth)) if color == 3 else None
        for w, h in sizes + ([(33, 17), (100, 75)] if depth == 8 or depth == 1 else []):
            pixels = [[tuple(rng.randrange(1 << depth) for _ in range(3 if color == 2 else 1)) for _ in range(w)] for _ in range(h)]
            out.append([f'colour {color}, {depth} bits, {w} x {h}', list(interlaced_png(pixels, depth, color, palette))])
    return out


def run(browser, origin, runtime, out):
    result = {'runtime': runtime}
    page = browser.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(origin + '/shared/browser-picture-png.js'); result['browserDecoder'] = page.evaluate(COMPARE, cases()); assert not errors, errors
    finally:
        page.close()
    print(json.dumps({'stage': 'interlaced-png-decoder', 'result': result['browserDecoder']}), flush=True)
    # The frame: the generated 32 by 24 picture as an interlaced PNG, its rows top-down, red first.
    data, digest = picture(); width, height = 32, 24
    rows = [[tuple(data[54 + ((height - 1 - y) * width + x) * 3 + c] for c in (2, 1, 0)) for x in range(width)] for y in range(height)]
    png = interlaced_png(rows, 8, 2); assert png[28] == 1  # IHDR's interlace method
    game = Game(browser, origin, runtime)
    try:
        game.room(); default = game.photo(); chosen = game.choose('lace.png', png, 'image/png'); result['chosen'] = chosen
        assert (chosen['type'], chosen['width'], chosen['height'], chosen['depth'], chosen['pixels']) == (2, 32, 24, 24, digest) and chosen['pixels'] != default['pixels'], chosen
        stored = game.page.evaluate(STORED); assert [s['path'] for s in stored] == [chosen['file']] and bytes(stored[0]['bytes']) == data, [s['path'] for s in stored]
        game.page.screenshot(path=str(out / 'interlaced-frame.png')); result['pngBytes'] = len(png); assert not game.errors, game.errors
    finally:
        game.close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker'); parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args(); args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out)
                (args.out / 'result.json').write_text(json.dumps(result, indent=1)); print(json.dumps({'stage': 'interlaced-png-accepted', 'result': result}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
