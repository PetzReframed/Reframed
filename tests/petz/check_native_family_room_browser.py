"""Construct and enter the original Family Room in Edge with networking disabled."""
import argparse
import ctypes
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).parents[2]
HELPERS = {'native-startup-fixture.js', 'native-family-room-startup-fixture.js',
           'native-family-room-interaction-fixture.js', 'native-family-pet-carry-fixture.js', 'native-adoption-audio-fixture.js', 'native-family-room-frame-fixture.js', 'native-world-frame-fixture.js', 'native-case-catalog-fixture.js', 'native-fixture-assert.js'}
# The helpers import the game's modules as ../../web/<path>; the server serves them at /<path>. The import map gives
# them those addresses, so the browser itself requests each module from the server, within its connection limit per
# host. Fetching each module in the route instead opens one connection per module at once from the Playwright driver,
# beyond the 64 requests the server serves at a time; it resets the rest (PetzHTTPServer, server/shared/server.py).
IMPORT_MAP = '<script type="importmap">{"imports":{"/web/":"/"}}</script>'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://127.0.0.1:8017')
    parser.add_argument('--modes', default='0,1,2')
    parser.add_argument('--ticks', type=int, default=0, help='Execute full world updates after entering the room')
    parser.add_argument('--audio', action='store_true', help='Use an activated Web Audio context and original sound modules')
    parser.add_argument('--interaction', action='store_true', help='Exercise original rendered toy pickup and release with real Web Audio offline')
    parser.add_argument('--throw-drag', action='store_true', help='Move held toy through world updates, then throw')
    parser.add_argument('--throw-only', action='store_true', help='Throw immediately from actual cursor delta')
    parser.add_argument('--pet-carry-take', action='store_true', help='Click the carried Brush, execute native brushing/learning and release')
    parser.add_argument('--pet-carry-initiated', action='store_true', help='Start pickup Plan64 from phase0 before actual carry and release')
    parser.add_argument('--pet-carry', action='store_true', help='Execute real State18 brush attachment, following geometry and release')
    parser.add_argument('--flight', action='store_true', help='Lift and throw through actual world updates, then verify airborne, landing and settling')
    parser.add_argument('--wood-brush', action='store_true', help='Measure held Wood Cat Brush sprite ink against the projected mouth')
    args = parser.parse_args()
    if args.wood_brush:
        args.pet_carry = True
    if args.pet_carry_take:
        args.pet_carry_initiated = True
    if args.pet_carry_initiated:
        args.pet_carry = True
    if args.flight:
        args.throw_only = True
    if args.throw_drag or args.throw_only or args.pet_carry:
        args.interaction = True
    origin = args.url.rstrip('/')
    metrics = {str(i): ctypes.windll.user32.GetSystemMetrics(i) for i in range(100)}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge', headless=True)
        try:
            results = []
            for mode in map(int, args.modes.split(',')):
                page = browser.new_page()
                errors, gameplay_requests, failed = [], [], []
                offline = False
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('request', lambda request: gameplay_requests.append(request.url) if offline else None)
                # A module that fails to load rejects the page's import at once; these name it.
                def note(text):
                    print(text, flush=True)
                    failed.append(text)
                page.on('response', lambda response: note(f'HTTP {response.status} {response.url}') if response.status >= 400 else None)
                page.on('requestfailed', lambda request: note(f'FAILED {request.url} {request.failure}'))
                def route(request):
                    try:
                        if offline:
                            request.abort('internetdisconnected')
                            return
                        path = request.request.url.removeprefix(origin).split('?', 1)[0]
                        if path == '/tests/family-room-browser':
                            request.fulfill(content_type='text/html', body=IMPORT_MAP + '<button onclick="window.familyAudioContext=new AudioContext();window.familyAudioContext.resume()">Start</button><div id="window"><canvas width="640" height="480"></canvas></div>')
                        elif path.removeprefix('/tests/petz/') in HELPERS:
                            request.fulfill(content_type='text/javascript', body=(ROOT / 'tests' / 'petz' / path.removeprefix('/tests/petz/')).read_text('utf-8'))
                        else:
                            request.continue_()
                    except Exception as error:
                        # A request left unanswered would hold the page's import without end.
                        note(f'ROUTE {request.request.url} {error!r}')
                        request.abort()
                page.route(origin + '/**', route)
                page.goto(origin + '/tests/family-room-browser')
                if args.audio or args.interaction:
                    page.get_by_role('button', name='Start').click()
                page.evaluate(r"""({mode,metrics,ticks,withAudio,interaction,throwDrag,throwOnly,postThrowTicks,petCarry,petCarryInitiated,petCarryTake,woodBrush})=>{
                  window.familyPending=(async()=>{
                    window.familyStage='imports';
                    const [familyFixture,frameFixture,{fixtureAssert:assert},{readBrowserSystemColors}]=await Promise.all([import('/tests/petz/native-family-room-startup-fixture.js'),import('/tests/petz/native-family-room-frame-fixture.js'),import('/tests/petz/native-fixture-assert.js'),import('/shared/browser-palette-platform.js')]);
                    window.familyStage='resources';
                    const get=async path=>{const r=await fetch(path);if(!r.ok)throw Error(`${path}: ${r.status}`);return r.json();};
                    const [startup,names,adoption,scripts,family,toys,caseResources,caseToys,palette,fonts]=await Promise.all(['/api/native-startup-resources/cat-767cdc04a0d124a6','/api/native-state-name-sources','/api/native-adoption-resources','/api/scripts/cat-767cdc04a0d124a6','/api/native-family-room-resources','/api/native-family-room-toy-resources','/api/native-case-resources','/api/native-case-toy-resources','/api/native-palette-sources','/api/native-font-resources'].map(get));
                    const inputs={family,toys,case:caseResources,caseToys,palette,fonts,metrics,colors:readBrowserSystemColors(document)},source={startup,names,adoption,commands:scripts.commands},digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
                    let installAudioPlatform=null,audio=null,played=[],interactionAudio=null,interactionFixture=null;
                    if(interaction){
                      const [fixture,{createAdoptionAudioFixture}]=await Promise.all([import('/tests/petz/native-family-room-interaction-fixture.js'),import('/tests/petz/native-adoption-audio-fixture.js')]);
                      interactionFixture=fixture;interactionAudio=createAdoptionAudioFixture(familyAudioContext,await Promise.all(['common','dog','cat'].map(kind=>get('/api/native-sound-resources/'+kind))));
                    }
                    if(withAudio&&!interaction){
                      const [{createBrowserAudioPlatform},{createBrowserAcmPlatform},{createNativeSoundResourcesFromPayload}]=await Promise.all([import('/web/petz/browser-audio-platform.js'),import('/web/petz/browser-acm-platform.js'),import('/web/petz/native-sound-resources.js')]);
                      const kinds=['common','dog','cat'],packets=await Promise.all(kinds.map(kind=>get('/api/native-sound-resources/'+kind)));
                      installAudioPlatform=async({world,heap,shell,provider,comCalls})=>{
                        audio=createBrowserAudioPlatform(heap,familyAudioContext);await audio.resume();Object.assign(world,audio.hostServices,createBrowserAcmPlatform(heap).hostServices);
                        const invoke=world.invokeNativeSoundBuffer;
                        world.invokeNativeSoundBuffer=(receiver,table,slot,...args)=>{comCalls.push(slot);const result=invoke(receiver,table,slot,...args);if(slot===0x30){const info=audio.inspect(receiver);if(info.audioBuffer){assert.ok(heap.owner(info.raw));const buffer=info.audioBuffer;played.push({length:buffer.length,rate:buffer.sampleRate,nonzero:buffer.getChannelData(0).some(x=>x!==0)});}}return result;};
                        const modules=[];for(let i=0;i<3;i++){const resources=await createNativeSoundResourcesFromPayload({kind:kinds[i],payload:packets[i],moduleRegistry:provider.moduleRegistry});modules.push(resources.modules[0]);}
                        if(shell.field528)world.freeNativePetConstruction(shell.field528);shell.field528=world.allocateNativePetConstruction(12);shell.field52c=3;shell.field530=3;modules.forEach((module,i)=>heap.writePointer(shell.field528,i*4,module));
                        world.reportSoundPlaybackError=(_actor,code,detail)=>{throw Error('Native Family Room audio '+JSON.stringify({code,detail}));};
                      };
                    }
                    window.familyStage='ready';
                    await new Promise(resolve=>{window.releaseFamily=resolve;});
                    window.familyStage='offline startup';
                    const ctx=document.querySelector('canvas').getContext('2d');
                    const run=interaction?interactionFixture.runNativeFamilyRoomInteractionFixture:ticks?frameFixture.runNativeFamilyRoomFrameFixture:familyFixture.runNativeFamilyRoomFixture;
                    const result=await run({source,inputs,assert,digest,mode,throwDrag,throwOnly,postThrowTicks,petCarry,petCarryInitiated,petCarryTake,woodBrush,audio:interactionAudio,tickCount:ticks,installAudioPlatform,windowElement:document.querySelector('#window'),createDisplayContext:publish=>({canvas:ctx.canvas,createImageData:(...args)=>ctx.createImageData(...args),putImageData(image,x,y){ctx.putImageData(image,x,y);publish(image);}})});
                    if(ticks||interaction){const rgba=ctx.getImageData(0,0,640,480).data;let visiblePixels=0;for(let i=0;i<rgba.length;i+=4)if(rgba[i]||rgba[i+1]||rgba[i+2])visiblePixels++;assert.ok(visiblePixels>0);result.visiblePixels=visiblePixels;}
                    if(audio){assert.equal(familyAudioContext.state,'running');assert.ok(played.every(sound=>sound.length>0&&sound.nonzero));result.audio={played,state:familyAudioContext.state,diagnostics:audio.diagnostics()};}
                    if(interaction){assert.equal(familyAudioContext.state,'running');assert.ok(result.interaction.audioPlays>=((petCarry||throwDrag||throwOnly)?1:2));result.audio={played:interactionAudio.played,uploads:interactionAudio.details.uploads,state:familyAudioContext.state};}
                    return result;
                  })();
                  window.familyPending.catch(error=>{window.familyFailure=String(error.stack??error);});
                }""", {'mode': mode, 'metrics': metrics, 'ticks': args.ticks, 'withAudio': args.audio, 'interaction': args.interaction, 'throwDrag': args.throw_drag, 'throwOnly': args.throw_only, 'postThrowTicks': 20 if args.flight else 0, 'petCarry': args.pet_carry, 'petCarryInitiated': args.pet_carry_initiated, 'petCarryTake': args.pet_carry_take, 'woodBrush': args.wood_brush})
                try:
                    page.wait_for_function("typeof window.releaseFamily === 'function' || window.familyFailure", timeout=60000)
                except Exception:
                    print('Family Room initialization:', page.evaluate('({stage:window.familyStage,failure:window.familyFailure})'), errors, flush=True)
                    raise
                failure = page.evaluate('window.familyFailure')
                assert not failure, (failure, failed)
                page.context.set_offline(True)
                offline = True
                page.evaluate('window.releaseFamily()')
                result = page.evaluate('window.familyPending')
                assert not errors, errors
                assert not gameplay_requests, gameplay_requests
                assert result['children'] == [14, 12, 16][mode] + int(args.pet_carry and (mode == 0 or args.wood_brush)) + int(args.pet_carry_take), result
                assert result['defaultToys'] == [7, 6, 8][mode], result
                assert result['petInActiveArea'], result
                if args.wood_brush:
                    print('Wood Cat Brush paint samples, mode', mode, result['interaction']['petCarry']['paint'], flush=True)
                if args.pet_carry_take:
                    assert result['interaction']['petCarry']['takenByUser'] and result['interaction']['petCarry']['enteredPettingState'] == 52, result
                if args.pet_carry:
                    assert result['interaction']['petCarry']['attached'] and result['interaction']['petCarry']['released'], result
                    assert result['visiblePixels'] > 0 and result['audio']['state'] == 'running' and result['audio']['played'] > 0, result
                elif args.interaction:
                    assert result['interaction']['pickups'] == result['interaction']['releases'] == 1, result
                    assert result['interaction']['events'] == [2, 5 if args.throw_drag or args.throw_only else 3] and result['visiblePixels'] > 0, result
                    assert result['interaction']['audioPlays'] >= (1 if args.throw_drag or args.throw_only else 2) and result['audio']['state'] == 'running', result
                    if args.flight:
                        flight = result['interaction']['flight']
                        assert any(p['state'] == 0 for p in flight), result
                        assert any(p['state'] == 1 for p in flight), result
                        assert all(p['speed'] == 0 for p in flight[-3:]), result
                elif args.ticks:
                    assert result['ticks'] == result['petTicks'] == args.ticks and result['visiblePixels'] > 0, result
                else:
                    assert result['entranceDelay'] == 20, result
                results.append(result)
                print('Mode', mode, result, flush=True)
                page.close()
            print(json.dumps(results))
            activity = 'pet-held Brush take/learning/release with real Web Audio' if args.pet_carry_take else 'pet brush attachment/carry/release with real Web Audio' if args.pet_carry else 'rendered pickup/release with real Web Audio' if args.interaction else f'{args.ticks} full updates per mode'
            print(f'Fresh Edge: original Family Room construction, transitions and {activity} pass offline; no gameplay requests.')
        finally:
            browser.close()

if __name__ == '__main__':
    main()
