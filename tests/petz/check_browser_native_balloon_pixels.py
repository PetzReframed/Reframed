"""Family Room balloons drawn with the original palette rule, on the production page.

The balloons are not Case toys (their LoadInfo flags keep them out of it); the
Circus balloon machine makes them. In the Family Room the check makes one of
each color through the Pump's own creation calls (Pump 10002770: DownloadInfo
Load 463600 of the balloon module, InitToy +2d8, AddToCurrentArea 4cdec0)
and places it with SetHoldPoint (4a82b0), as the Pump places a new balloon on
its nozzle; the room then runs ordinary updates. For each
live balloon, read-only observation
captures its current SPR frame; the real native pixel blitter (43a970) renders
it into a separate diagnostic surface with the live Application palette.
Python decodes the original SPR independently and maps every index through the
original truecolor palette rule (XAbstractDraw::CreatePetzPalette 450320:
palette.bmp, 0 black, 255 white, then GetSysColor(0..19) into 8, 9, 229-243,
246, 247, 255, then 243 <- COLOR_HIGHLIGHT and 231 <- COLOR_MENU), with the
GetSysColor values measured on Windows. Every pixel must match. The balloon
art uses index 9 (COLOR_BACKGROUND); before the fix the port read Edge's CSS
`Background`, which Chromium maps to white.

A screenshot of the shown Family Room and zoomed crops of each balloon are
written to local/white-pixels/. The shown balloon pixels are compared too.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_balloon_pixels --runtime worker
"""
import argparse, json, os, struct, threading, zlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from server.petz.ui_assets import decode_ui_sprite
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_sprite_palette import source_frame
from tests.petz.check_browser_native_kitchen_cabinet_door import decode_png

ROOT = Path(__file__).parents[2]
GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
OUT = ROOT / 'local/white-pixels'
BALLOONS = {'Red Balloon.toy': 'BLLN_R1', 'Green Balloon.toy': 'BLLN_G1', 'Blue Balloon.toy': 'BLLN_B1'}
DROPS = {'Red Balloon.toy': (330, 560), 'Green Balloon.toy': (470, 560), 'Blue Balloon.toy': (610, 560)}
# GetSysColor(0..19) measured on Windows 11 (the default colour scheme kept since Windows XP).
WINDOWS_SYSTEM_COLORS = [0xc8c8c8, 0x984e00, 0xd1b499, 0xdbcdbf, 0xf0f0f0, 0xffffff, 0x646464, 0, 0, 0,
                         0xb4b4b4, 0xfcf7f4, 0xababab, 0xd77800, 0xffffff, 0xf0f0f0, 0xa0a0a0, 0x6d6d6d, 0, 0]
SYSTEM_INDICES = [8, 9, 229, 230, 231, 232, 233, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243, 246, 247, 255]


def write_png(path, rows, zoom=1):
    rows = [[p for p in row for _ in range(zoom)] for row in rows for _ in range(zoom)]
    chunk = lambda kind, data: struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    data = b''.join(b'\0' + bytes(c for p in row for c in p) for row in rows)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', len(rows[0]), len(rows), 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(data)) + chunk(b'IEND', b''))


def reference_palette(colors=WINDOWS_SYSTEM_COLORS):
    """450320 on a truecolor display: RGBQUAD bytes (blue, green, red, 0)."""
    palette = bytearray(PeFile(GAME / 'Petz 5.exe').get('BMP', 'PALETTE')[54:1078])
    def color(index, value): palette[index*4:index*4+3] = bytes([(value >> 16) & 255, (value >> 8) & 255, value & 255])
    color(0, 0); color(255, 0xffffff)
    for index, value in zip(SYSTEM_INDICES, colors): color(index, value)
    color(243, colors[13]); color(231, colors[4])
    return bytes(palette)


STATE = r"""async R=>{const{world:w,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();
 return{tick:sh.field368,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight}};}"""
MAKE = r"""async(R,C,G,names)=>{const {createNativeDownloadLoading}=await import('/petz/native-download-loading.js'),{createNativeToyUpdateVirtuals}=await import('/petz/native-toy-update-virtuals.js'),{createNativeSceneMembership}=await import('/petz/native-scene-membership.js'),{createNativeLightFrameHost}=await import('/petz/native-light-frame-host.js');
 const{world:w,heap:h}=R.owners;for(const [name,x,y] of names){const toy=createNativeDownloadLoading(w,h).load(2,'\\Resource\\Toyz\\'+name,0);if(!toy)throw Error('no '+name);
  createNativeToyUpdateVirtuals(w)(toy,toy.execution.field0,0x2d8,1,0);createNativeSceneMembership(w).addToCurrent(w.global66a810,toy,-1);
  createNativeLightFrameHost(w).invoke(toy,toy.execution.field0,0x40,{},x,y);} //SetHoldPoint 4a82b0, as the Pump's attach places a new balloon
 return names.length;}"""
CAPTURE = r"""async(R,C,G,names)=>{
 const {createNativeTextureSpritePixels}=await import('/petz/native-texture-sprite-pixels.js');
 const w=R.owners.world,m=R.owners.manager,out=[];
 for(const a of m.actors.slice(0,m.actorCount)){
  const s=a?.execution,container=s?.field0?.module?.container;if(!names.includes(container))continue;
  const f=s.field3c24,shared=f.field148,absolute=f.field112;
  const sprites=shared.field84.slice(0,shared.field88),sp=sprites.find(x=>absolute>=x.field14&&absolute<x.field14+x.field1c),index=absolute-sp.field14;
  const desc=sp.field18.slice(index*24,index*24+24),d=new DataView(desc.buffer,desc.byteOffset,24),offset=d.getUint32(12,true),size=new DataView(sp.field8.buffer,sp.field8.byteOffset+offset,4).getUint32(0,true);
  const width=d.getUint16(10,true),height=d.getUint16(8,true),stride=(width+2)*3,pixels=new Uint8Array(stride*(height+2));
  for(let i=0;i<pixels.length;i+=3)pixels.set([23,17,13],i);
  const surface={},views={lock:()=>pixels,stride:()=>stride,origin:(_p,o)=>Object.assign(o,{field0:0,field4:0}),rectangle:(_p,o)=>Object.assign(o,{field0:0,field4:0,field8:width+2,fieldc:height+2}),bitDepth:()=>24,unlock:()=>{},palette:()=>w.getNativeBitmapDibPalette()};
  const rendered=createNativeTextureSpritePixels(w,views).blit(sp,index,surface,{field0:1,field4:1,field8:width+1,fieldc:height+1},null),rgb=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const at=(height-y)*stride+(x+1)*3;rgb.push(pixels[at+2],pixels[at+1],pixels[at]);}
  out.push({module:container,group:String.fromCharCode(...sp.field10.subarray(0,sp.field10.indexOf(0))),index,width,height,descriptor:[...desc],encoded:[...sp.field8.slice(offset,offset+size)],rendered,rgb,rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338});
 }
 return{balloons:out,palette:[...w.getNativeBitmapDibPalette()],systemColors:Array.from({length:20},(_,i)=>w.getSysColor(i)),paletteIsGlobal:w.getNativeBitmapDibPalette()===w.global662cd8};
}"""


def run(browser, origin, runtime, label):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        state = lambda: native(page, STATE)
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=600)

        def move(x, y, steps=8):
            t = state()['transform']; page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps); wait(2)

        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room'); wait(25)
        assert native(page, MAKE, [[n, *DROPS[n]] for n in BALLOONS]) == 3; wait(20)
        move(900, 120); wait(40)
        captured = native(page, CAPTURE, ['Toyz/' + n for n in BALLOONS])
        t = state()['transform']
        shot = decode_png(page.screenshot(clip={'x': t['left'], 'y': t['top'], 'width': 1024 * t['sx'], 'height': 768 * t['sy']}))
        assert not errors, errors
        return captured, shot, t
    finally:
        context.close()


def check(captured, shot, transform, runtime, label):
    OUT.mkdir(parents=True, exist_ok=True)
    reference = reference_palette()
    write_png(OUT / f'family-room-{runtime}-{label}.png', shot)
    assert captured['paletteIsGlobal'], captured.keys()
    found = sorted(b['module'] for b in captured['balloons'])
    assert found == sorted('Toyz/' + n for n in BALLOONS), found
    scale = abs(transform['sx'] - 1) < 1e-6 and abs(transform['sy'] - 1) < 1e-6
    summary = {'stage': 'balloon-pixels', 'runtime': runtime, 'label': label, 'systemColors': [f'{c:06x}' for c in captured['systemColors']],
               'liveIndex9': list(captured['palette'][36:39]), 'referenceIndex9': list(reference[36:39]), 'balloons': []}
    failures = []
    for b in captured['balloons']:
        filename = b['module'].removeprefix('Toyz/'); spr = PeFile(GAME / 'Resource/Toyz' / filename).get('SPR', BALLOONS[filename])
        descriptor, encoded = source_frame(spr, b['group'], b['index'])
        assert bytes(b['descriptor']) == descriptor and bytes(b['encoded']) == encoded, b['module']
        frame = decode_ui_sprite(spr)[b['group']][b['index']]
        expected, wrong, white, index9 = bytearray(), 0, 0, 0
        for i, index in enumerate(frame['indices']):
            rgb = (13, 17, 23) if index is None else tuple(reference[index*4:index*4+3][::-1])
            expected.extend(rgb); got = tuple(b['rgb'][i*3:i*3+3])
            if got != rgb: wrong += 1
            if index is not None and got == (255, 255, 255) and rgb != (255, 255, 255): white += 1
            if index == 9: index9 += 1
        # The shown frame: every opaque frame pixel at the balloon's draw rectangle.
        shown = shown_white = None
        if scale and not b['held']:
            left, top = b['rect'][0], b['rect'][1]; shown = shown_white = 0
            for i, index in enumerate(frame['indices']):
                if index is None: continue
                x, y = left + i % frame['width'], top + i // frame['width']
                if not (0 <= x < len(shot[0]) and 0 <= y < len(shot)): continue
                px = shot[y][x]
                if px != tuple(reference[index*4:index*4+3][::-1]): shown += 1
                if index == 9 and px == (255, 255, 255): shown_white += 1
            l, t, r, btm = (max(0, b['rect'][0] - 6), max(0, b['rect'][1] - 6), min(len(shot[0]), b['rect'][2] + 6), min(len(shot), b['rect'][3] + 6))
            write_png(OUT / f'{filename[:-4].replace(" ", "-").lower()}-{runtime}-{label}-x6.png', [row[l:r] for row in shot[t:btm]], 6)
        row = {'module': b['module'], 'group': b['group'], 'index': b['index'], 'pixels': frame['width'] * frame['height'], 'index9': index9,
               'mismatched': wrong, 'whiteInsteadOfOriginal': white, 'shownMismatched': shown, 'shownWhiteIndex9': shown_white, 'rect': b['rect']}
        summary['balloons'].append(row)
        if wrong or shown_white: failures.append(row)
    print(json.dumps(summary), flush=True)
    assert not failures, {'balloon pixels differ from the original rule': failures}
    print(json.dumps({'stage': 'balloon-pixels-accepted', 'runtime': runtime}), flush=True)


def main():
    if not os.environ.get('PETZ_GAME_DIR'):
        raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker'); parser.add_argument('--label', default='after')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: captured, shot, transform = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.label)
            finally: browser.close()
    finally: server.shutdown(); server.server_close()
    check(captured, shot, transform, args.runtime, args.label)


if __name__ == '__main__': main()
