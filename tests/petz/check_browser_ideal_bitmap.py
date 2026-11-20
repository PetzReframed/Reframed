"""XAbstractDraw::theirIdealBitmap 662cb0 on the production page.

In the original, theirIdealBitmap (the exported tagBIGBITMAPHEADER at 662cb0)
is a 40-byte BITMAPINFOHEADER followed by the game palette: 662cd8 =
662cb0+0x28 is the same memory. CreatePetzPalette 450320 writes the palette
there; InitPlatformScreenPort 43df30 writes the header (biSize 40, biPlanes 1,
biBitCount 24, BI_RGB, biClrUsed 0); InitPlatformPort 43d970 passes 662cb0 to
CreateDIBSection, so an 8-bit DrawPort's colour table is the game palette.

The check requires the live 662cb0 block to hold the palette at +0x28 as one
memory with 662cd8, that palette to be the original truecolor rule (palette.bmp,
0 black, 255 white, GetSysColor(0..19) into the system indices, then 243 <-
COLOR_HIGHLIGHT and 231 <- COLOR_MENU), and an 8-bit DrawPort made through the
live 43d970 to get a DIB section whose colour table is that palette.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_ideal_bitmap --runtime worker
"""
import argparse, json, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_balloon_pixels import reference_palette

STATE = r"""async R=>{const {createNativeWorldRendererSurfaces}=await import('/petz/native-world-renderer-surfaces.js');
 const {world:w,heap:h,surface}=R.owners,info=h.bytes(w.global662cb0),palette=w.global662cd8,d=new DataView(info.buffer,info.byteOffset,info.length);
 const header={size:d.getUint32(0,true),planes:d.getUint16(12,true),compression:d.getUint32(16,true),clrUsed:d.getUint32(32,true)};
 const shared=palette.buffer===info.buffer&&palette.byteOffset===info.byteOffset+40&&palette.length===1024;
 // An 8-bit DrawPort through the live InitPlatformPort 43d970 (CreateDIBSection with 662cb0).
 const r=createNativeWorldRendererSurfaces(w),s=r.constructSurface(w.allocateNativePetConstruction(0xac)),saved=[d.getInt32(4,true),d.getInt32(8,true),d.getUint16(14,true)];
 r.initializeSurface(s,{field0:0,field4:0,field8:256,fieldc:1},8,0,1,0);d.setInt32(4,saved[0],true);d.setInt32(8,saved[1],true);d.setUint16(14,saved[2],true);
 const dib=surface.describeBitmap(s.field9c),pixels=surface.bitmapPixels(s.field9c);for(let i=0;i<256;i++)pixels[i]=i;
 const rgba=surface.bitmapRgba(s.field9c).data,table=[];for(let i=0;i<256;i++)table.push(rgba[i*4+2],rgba[i*4+1],rgba[i*4],0);
 w.deleteObject(s.field9c);w.freeNativePetConstruction(s);
 const renderer=w.global668e30,depths=['field8','fieldc'].map(f=>renderer[f]?.field9c?surface.describeBitmap(renderer[f].field9c).bitsPerPixel:null);
 return{shared,header,colourTable:[...info.subarray(40,1064)],palette:[...palette],dib:{bits:dib.bitsPerPixel,entries:dib.paletteEntries,table},rendererDepths:depths};}"""


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        state = native(page, STATE)
        assert not errors, errors
        return state
    finally:
        context.close()


def check(state, runtime):
    reference = list(reference_palette())
    summary = {'stage': 'ideal-bitmap', 'runtime': runtime, 'shared': state['shared'], 'header': state['header'],
               'rendererDepths': state['rendererDepths'], 'colourTableNonzero': sum(v != 0 for v in state['colourTable']),
               'dibBits': state['dib']['bits'], 'dibEntries': state['dib']['entries'],
               'dibTableNonzero': sum(v != 0 for v in state['dib']['table']), 'palette243': state['palette'][243*4:244*4]}
    print(json.dumps(summary), flush=True)
    assert state['header'] == {'size': 40, 'planes': 1, 'compression': 0, 'clrUsed': 0}, state['header']
    assert state['palette'] == reference, 'live 662cd8 is the original truecolor palette'
    assert state['palette'][243*4:244*4] == [0xd7, 0x78, 0x00, 0], 'palette 243 is COLOR_HIGHLIGHT (BGR0)'
    assert state['shared'], '662cd8 is 662cb0+0x28 (one memory)'
    assert state['colourTable'] == reference, '662cb0 colour table is the game palette'
    assert (state['dib']['bits'], state['dib']['entries']) == (8, 256), state['dib']
    assert state['dib']['table'] == [v if i % 4 != 3 else 0 for i, v in enumerate(reference)], '8-bit DrawPort colour table is the game palette'
    print(json.dumps({'stage': 'ideal-bitmap-accepted', 'runtime': runtime}), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: state = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally: server.shutdown(); server.server_close()
    check(state, args.runtime)


if __name__ == '__main__': main()
