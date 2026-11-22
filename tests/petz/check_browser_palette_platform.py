"""Original application palette plus actual Edge system colors and display leases."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.native_palette_resources import decode_palette_resources
from tools.petz.assets.source import game_file

ROOT = Path(__file__).parents[2]
ORIGIN = 'http://127.0.0.1:49320'


def main():
    bitmap, _ = decode_palette_resources(game_file('palette-resources.bin').read_bytes())

    def route(request):
        path = request.request.url.removeprefix(ORIGIN).split('?', 1)[0]
        if path == '/':
            request.fulfill(content_type='text/html', body='<canvas width="1024" height="768"></canvas>')
        elif path == '/palette.bmp':
            request.fulfill(content_type='image/bmp', body=bitmap)
        elif re.fullmatch(r'/(?:vendor|petz|shared)/[a-z0-9-]+\.js', path) and (ROOT / 'web' / path[1:]).is_file():
            request.fulfill(content_type='text/javascript', body=(ROOT / 'web' / path[1:]).read_text('utf-8'))
        else:
            request.fulfill(status=404, body='No test resource')

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge', headless=True)
        page = browser.new_page()
        page.route(ORIGIN + '/**', route)
        page.goto(ORIGIN)
        result = page.evaluate("""async()=>{
          const {createBrowserPalettePlatform,installBrowserPalettePlatform,readBrowserSystemColors}=await import('/shared/browser-palette-platform.js');
          const {createBrowserSurfacePlatform}=await import('/petz/browser-surface-platform.js');
          const {createNativePaletteState,createNativePaletteGlobals}=await import('/petz/native-palette-state.js');
          const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');
          const source=new Uint8Array(await(await fetch('/palette.bmp')).arrayBuffer());
          const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(heap),hwnd={};
          surface.bindWindow(hwnd,document.querySelector('canvas'));surface.setDesktopWindow(hwnd);
          const colors=readBrowserSystemColors(document),platform=createBrowserPalettePlatform({surface,systemColors:colors}),shell={field298:0};
          const globals=createNativePaletteGlobals(),world={...heap.hostServices,...surface.hostServices,getShlGlobals:()=>shell,
            getNativeApplicationPaletteSource:(path,mode)=>{if(path!=='\\\\Art\\\\palette.bmp'||mode!=='rb')throw Error('Unexpected palette source');return source;}};
          installBrowserPalettePlatform(world,platform);const state=createNativePaletteState(world,globals),handle=state.ensurePalette();
          const untouched=[...globals.global662cd8.slice(100*4,101*4)],original=[...source.slice(54+100*4,54+101*4)];
          const quad=i=>[...globals.global662cd8.slice(i*4,i*4+3)];
          const logical=world.createPalette(Uint8Array.of(0,3,1,0,1,2,3,4)),entries=new Uint8Array(4);
          const copied=world.getPaletteEntries(logical,0,1,entries);world.deleteObject(logical);
          const leases=surface.displayDiagnostics().leases;surface.unbindWindow(hwnd);
          return {handle,depth:shell.field298,colors,untouched,original,highlight:quad(243),menu:quad(231),
            copied,entries:[...entries],diagnostics:platform.diagnostics(),leases,remaining:surface.displayDiagnostics(),spans:document.querySelectorAll('span').length};
        }""")
        assert result['handle'] is None and result['depth'] == 24, result
        assert len(result['colors']) == 20 and all(isinstance(c, int) and 0 <= c <= 0xffffff for c in result['colors']), result
        assert result['untouched'] == result['original'], result
        for key, index in [('highlight', 13), ('menu', 4)]:
            color = result['colors'][index]
            assert result[key] == [color >> 16 & 255, color >> 8 & 255, color & 255], result
        assert result['copied'] == 1 and result['entries'] == [1, 2, 3, 4], result
        assert len(result['diagnostics']) == 1 and result['leases'] == result['spans'] == 0, result
        assert result['remaining'] == dict(windows=0, leases=0), result
        browser.close()
        print('Browser palette: verified original PALETTE bytes, twenty actual Edge system colors, native truecolor NULL handle and logical palette ownership passed.')


if __name__ == '__main__':
    main()
