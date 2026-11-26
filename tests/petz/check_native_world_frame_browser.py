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
# The helpers import the game's modules as ../../web/<path>; the server serves them at /<path>. The import map gives
# them those addresses, so the browser itself requests each module from the server, within its connection limit per
# host. Fetching each module in the route instead opens one connection per module at once from the Playwright driver,
# beyond the 64 requests the server serves at a time; it resets the rest (PetzHTTPServer, server/shared/server.py).
IMPORT_MAP = '<script type="importmap">{"imports":{"/web/":"/"}}</script>'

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
            errors, failed = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            # A module that fails to load rejects the page's import at once; these name it.
            def note(text):
                print(text, flush=True)
                failed.append(text)
            page.on('response', lambda response: note(f'HTTP {response.status} {response.url}') if response.status >= 400 else None)
            page.on('requestfailed', lambda request: note(f'FAILED {request.url} {request.failure}'))
            def route(request):
                try:
                    path = request.request.url.removeprefix(origin).split('?', 1)[0]
                    if path == '/tests/native-world-browser':
                        request.fulfill(content_type='text/html', body=IMPORT_MAP + '<canvas width="640" height="480"></canvas>')
                    elif path.removeprefix('/tests/petz/') in HELPERS:
                        request.fulfill(content_type='text/javascript', body=(ROOT / 'tests' / 'petz' / path.removeprefix('/tests/petz/')).read_text('utf-8'))
                    else:
                        request.continue_()
                except Exception as error:
                    # A request left unanswered would hold the page's import without end.
                    note(f'ROUTE {request.request.url} {error!r}')
                    request.abort()
            page.route(origin + '/**', route)
            page.goto(origin + '/tests/native-world-browser')
            try:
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
            except Exception as error:
                if failed:
                    raise AssertionError({'failedRequests': failed, 'page': str(error)}) from error
                raise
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
