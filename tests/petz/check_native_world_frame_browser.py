"""Run the shared original-resource 55-tick fixture in fresh Edge and a real Canvas.

Sound COM/events remain explicit test inputs in native-startup-fixture.js.
Production modules and resource packets come from the running application server.
Only test helpers and the empty Canvas document are intercepted locally.
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).parents[2]
HELPERS = {name for name in ('native-startup-fixture.js', 'native-world-frame-fixture.js', 'native-fixture-assert.js')}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://127.0.0.1:8017')
    parser.add_argument('--screenshot', help='Save the final actual Canvas pixels to a PNG file')
    args = parser.parse_args()
    origin = args.url.rstrip('/')
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge', headless=True)
        try:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            def route(request):
                path = request.request.url.removeprefix(origin).split('?', 1)[0]
                if path == '/tests/native-world-browser':
                    request.fulfill(content_type='text/html', body='<canvas width="640" height="480"></canvas>')
                elif path.removeprefix('/tests/') in HELPERS:
                    request.fulfill(content_type='text/javascript', body=(ROOT / 'tests' / path.split('/')[-1]).read_text('utf-8'))
                elif path.startswith('/web/'):
                    request.fulfill(response=request.fetch(url=origin + path.removeprefix('/web')))
                else:
                    request.continue_()
            page.route(origin + '/**', route)
            page.goto(origin + '/tests/native-world-browser')
            result = page.evaluate(r"""async()=>{
              const [{runNativeStartupFixture},{runNativeWorldFrameFixture},{fixtureAssert:assert},{readBrowserSystemColors}]=await Promise.all([
                import('/tests/petz/native-startup-fixture.js'),import('/tests/petz/native-world-frame-fixture.js'),
                import('/tests/petz/native-fixture-assert.js'),import('/shared/browser-palette-platform.js')]);
              const get=async path=>{const response=await fetch(path);if(!response.ok)throw Error(`${path}: ${response.status}`);return response.json();};
              const [startup,names,adoption,scripts,palette]=await Promise.all([
                get('/api/native-startup-resources/cat-767cdc04a0d124a6'),get('/api/native-state-name-sources'),
                get('/api/native-adoption-resources'),get('/api/scripts/cat-767cdc04a0d124a6'),get('/api/native-palette-sources')]);
              const source={startup,names,adoption,commands:scripts.commands};
              const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
              const context={skip(message){throw Error(`Unexpected skipped original-resource fixture: ${message}`);}};
              const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');let visiblePixels=0;
              const result=await runNativeWorldFrameFixture({context,assert,
                runAlley:(_context,...args)=>runNativeStartupFixture({source,assert,digest},...args),
                loadPaletteInputs:async()=>({packet:palette,colors:readBrowserSystemColors(document)}),
                createDisplayContext:publish=>({canvas,
                  createImageData:(...args)=>ctx.createImageData(...args),
                  putImageData(image,x,y){ctx.putImageData(image,x,y);publish(image,x,y);
                    const rgba=ctx.getImageData(0,0,640,480).data;let count=0;
                    for(let i=0;i<rgba.length;i+=4)if(rgba[i]||rgba[i+1]||rgba[i+2])count++;
                    visiblePixels=Math.max(visiblePixels,count);
                  },
                }),
              });
              assert.ok(visiblePixels>0,'Original pet pixels reach real Canvas during entrance');
              return {...result,visiblePixels,canvas:[canvas.width,canvas.height],audio:'explicit fixture COM/events'};
            }""")
            assert not errors, errors
            assert result['ticks'] == 55 and result['canvas'] == [640, 480], result
            assert result['visiblePixels'] > 0, result
            if args.screenshot:
                page.locator('canvas').screenshot(path=args.screenshot)
            print(json.dumps(result))
            print('Fresh Edge: shared original startup and 55 native world ticks reached real Canvas pixels; audio remains a fixture input.')
        finally:
            browser.close()

if __name__ == '__main__':
    main()
