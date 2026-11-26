"""Run the shared original-resource 200-tick audio fixture in fresh Edge and a real Canvas.

Audio uses the production adapters and an actually activated AudioContext.
Production modules and resource packets come from the running application server.
Only test helpers and the empty Canvas document are intercepted locally.
After resources and runtime initialization, network access is disabled for playback.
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
            offline_started = False
            gameplay_requests = []
            page.on('request', lambda request: gameplay_requests.append(request.url) if offline_started else None)
            page.on('pageerror', lambda error: errors.append(str(error)))
            # A module that fails to load rejects the page's import at once; these name it.
            def note(text):
                print(text, flush=True)
                failed.append(text)
            page.on('response', lambda response: note(f'HTTP {response.status} {response.url}') if response.status >= 400 else None)
            page.on('requestfailed', lambda request: note(f'FAILED {request.url} {request.failure}'))
            def route(request):
                try:
                    if offline_started:
                        request.abort('internetdisconnected')
                        return
                    path = request.request.url.removeprefix(origin).split('?', 1)[0]
                    if path == '/tests/native-world-browser':
                        request.fulfill(content_type='text/html', body=IMPORT_MAP + '<button onclick="window.nativeAudioContext=new AudioContext();window.nativeAudioContext.resume()">Start</button><canvas width="640" height="480"></canvas>')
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
            page.get_by_role('button',name='Start').click()
            page.evaluate(r"""()=>{window.nativeWorldCheck=(async()=>{
              const [{runNativeStartupFixture},{runNativeWorldFrameFixture},{fixtureAssert:assert},{readBrowserSystemColors}]=await Promise.all([
                import('/tests/petz/native-startup-fixture.js'),import('/tests/petz/native-world-frame-fixture.js'),
                import('/tests/petz/native-fixture-assert.js'),import('/shared/browser-palette-platform.js')]);
              const get=async path=>{const response=await fetch(path);if(!response.ok)throw Error(`${path}: ${response.status}`);return response.json();};
              const [startup,names,adoption,scripts,palette]=await Promise.all([
                get('/api/native-startup-resources/cat-767cdc04a0d124a6'),get('/api/native-state-name-sources'),
                get('/api/native-adoption-resources'),get('/api/scripts/cat-767cdc04a0d124a6'),get('/api/native-palette-sources')]);
              const source={startup,names,adoption,commands:scripts.commands};
              const [{createBrowserAudioPlatform},{createBrowserAcmPlatform},{createNativeSoundResourcesFromPayload}]=await Promise.all([import('/web/petz/browser-audio-platform.js'),import('/web/petz/browser-acm-platform.js'),import('/web/petz/native-sound-resources.js')]);
              const soundPackets=await Promise.all(['common','dog','cat'].map(kind=>get('/api/native-sound-resources/'+kind)));
              let audio,played=0,observed=[],locks=0,unlocks=0;
              const installAudioPlatform=async({world,heap,shell,provider,comCalls})=>{
                audio=createBrowserAudioPlatform(heap,globalThis.nativeAudioContext);await audio.resume();Object.assign(world,audio.hostServices,createBrowserAcmPlatform(heap).hostServices);
                const invoke=world.invokeNativeSoundBuffer;
                world.invokeNativeSoundBuffer=(receiver,table,slot,...args)=>{
                  comCalls.push(slot);
                  const result=invoke(receiver,table,slot,...args);
                  if(slot===0x2c){
                    assert.equal(result,0);
                    assert.ok(heap.owner(args[2].value),'Lock returns owned shared PCM storage');
                    assert.ok(args[3].value>0);
                    locks++;
                  }
                  if(slot===0x4c){assert.equal(result,0);unlocks++;}
                  if(slot===0x30){
                    const info=audio.inspect(receiver);
                    if(info.audioBuffer){
                      assert.ok(heap.owner(info.raw));
                      assert.equal(heap.bytes(info.raw).length,info.audioBuffer.length*info.audioBuffer.numberOfChannels*2);
                      played++;
                      observed.push({length:info.audioBuffer.length,rate:info.audioBuffer.sampleRate,
                        nonzero:info.audioBuffer.getChannelData(0).some(x=>x!==0)});
                    }
                  }
                  return result;
                };
                const modules=[];
                // Original 479b90 startup appends common, Dogz, then Catz sound modules.
                for(let i=0;i<3;i++){
                  const kind=['common','dog','cat'][i];
                  const resources=await createNativeSoundResourcesFromPayload({kind,payload:soundPackets[i],moduleRegistry:provider.moduleRegistry});
                  modules.push(resources.modules[0]);
                }
                if(shell.field528)world.freeNativePetConstruction(shell.field528);
                shell.field528=world.allocateNativePetConstruction(12);
                shell.field52c=3;shell.field530=3;
                modules.forEach((module,i)=>heap.writePointer(shell.field528,i*4,module));
                assert.deepEqual(modules.map((module,i)=>heap.readPointer(shell.field528,i*4)===module),[true,true,true]);
                assert.equal(shell.field52c,3);
                world.reportSoundPlaybackError=(_actor,code,detail)=>{throw Error('ACTUAL AUDIO '+JSON.stringify({code,detail}));};
              };
              const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
              const context={skip(message){throw Error(`Unexpected skipped original-resource fixture: ${message}`);}};
              const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');let visiblePixels=0;
              const result=await runNativeWorldFrameFixture({context,assert,tickCount:200,
                beforeTicks:async()=>{await new Promise(resolve=>{window.nativeReleaseTicks=resolve;});assert.equal(navigator.onLine,false);},
                runAlley:(_context,...args)=>runNativeStartupFixture({source,assert,digest,installAudioPlatform},...args),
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
              assert.ok(played>=2,'Entrance and autonomous breed sound reach Web Audio');
              assert.deepEqual(observed[0],{length:17289,rate:22050,nonzero:true});
              assert.ok(observed.every(sound=>sound.length>0&&sound.nonzero));
              assert.ok(locks>=2);assert.equal(unlocks,locks);assert.equal(nativeAudioContext.state,'running');
              return {...result,visiblePixels,canvas:[canvas.width,canvas.height],audio:{played,observed,locks,unlocks,state:nativeAudioContext.state,diagnostics:audio.diagnostics()}};
            })();window.nativeWorldCheck.catch(error=>{window.nativeWorldCheckError=String(error?.stack??error);});}""")
            page.wait_for_function("typeof window.nativeReleaseTicks === 'function' || window.nativeWorldCheckError")
            failure = page.evaluate('window.nativeWorldCheckError ?? null')
            assert failure is None, (failure, errors, failed)
            page.context.set_offline(True)
            offline_started = True
            page.evaluate('window.nativeReleaseTicks()')
            result = page.evaluate('window.nativeWorldCheck')
            assert not errors, errors
            assert offline_started and not gameplay_requests, gameplay_requests
            assert result['ticks'] == result['petTicks'] == 200 and result['canvas'] == [640, 480], result
            assert result['visiblePixels'] > 0, result
            if args.screenshot:
                page.locator('canvas').screenshot(path=args.screenshot)
            print(json.dumps(result))
            print('Fresh Edge: shared original startup and 200 native simulation ticks reached real Canvas and native original sound with networking disabled during playback; no gameplay requests.')
        finally:
            page.unroute_all(behavior='ignoreErrors')
            browser.close()

if __name__ == '__main__':
    main()
