"""Load the prepared application through production HTTP routes, then run offline."""
import argparse
import json
import threading
import time
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--updates', type=int, default=0, choices=range(1001))
    args = parser.parse_args()
    handler = handler_for(load_project_assets())

    class Handler(handler):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                page = browser.new_page(viewport={'width': 1200, 'height': 900})
                page.on('requestfailed', lambda request: print('Request failed:', request.url, request.failure, flush=True))
                page.on('response', lambda response: print('HTTP failure:', response.status, response.url, flush=True) if response.status >= 400 else None)
                page.goto(origin + '/api/health')
                page.evaluate('''async()=>{
                    document.body.replaceChildren();
                    const button=document.createElement('button');button.textContent='Start';button.id='start';
                    button.onclick=()=>{window.audioContext=new AudioContext();window.audioContext.resume();};
                    const container=document.createElement('div');container.id='game';
                    Object.assign(container.style,{width:'1024px',height:'768px',position:'relative'});
                    document.body.append(button,container);
                    const loader=await import('/petz/native-application-loader.js');
                    window.payload=await loader.loadNativeApplicationPayload();
                    window.createRuntime=(await import('/petz/browser-native-application.js')).createBrowserNativeApplication;
                    await import('/petz/native-renderer-margin-initialization.js');
                    window.nativeUpdate=(await import('/petz/native-application-update.js')).createNativeApplicationUpdate;
                    window.nativeAreaLookup=(await import('/petz/native-area-lookup.js')).createNativeAreaLookup;
                    window.nativeDownloadRegistry=(await import('/petz/native-download-registry.js')).createNativeDownloadRegistry;
                    window.isSnowScene=(await import('/petz/native-snow-scene-construction.js')).isNativeSnowSceneAreaTable;
                    window.isCircus=(await import('/petz/native-circus-area-construction.js')).isNativeCircusAreaTable;
                    window.isWildWest=(await import('/petz/native-wild-west-area-construction.js')).isNativeWildWestAreaTable;
                }''')
                count = page.evaluate('payload.breeds.length')
                print(f'Loaded {count} breed packets through production transport', flush=True)
                page.click('#start')
                requests = []

                def block(route):
                    requests.append(route.request.url)
                    route.abort()

                page.context.route('**/*', block)
                page.context.set_offline(True)
                page.evaluate('''updates=>{
                    window.statusResult={done:false};
                    (async()=>{
                        const runtime=await createRuntime({payload,container:document.querySelector('#game'),optionStorage:sessionStorage,audioContext});
                        window.runtime=runtime;
                        if(await runtime.initialize()!==true)throw Error('Application initialization failed');
                        const nursery=nativeAreaLookup(runtime.owners.world).find(runtime.owners.manager,'Nursery');
                        if(nursery?.field0?.module?.container!=='Area/Nursery.env')throw Error('Original Nursery missing from application scene catalog');
                        const snow=nativeAreaLookup(runtime.owners.world).find(runtime.owners.manager,'Snow Scene');
                        if(!snow||!isSnowScene(snow.field0))throw Error('Original Snow Scene missing from application scene catalog');
                        const circus=nativeAreaLookup(runtime.owners.world).find(runtime.owners.manager,'Circus');
                        if(!circus||!isCircus(circus.field0))throw Error('Original Circus missing from application scene catalog');
                        const wildWest=nativeAreaLookup(runtime.owners.world).find(runtime.owners.manager,'Wild West');
                        if(!wildWest||!isWildWest(wildWest.field0))throw Error('Original Wild West missing from application scene catalog');
                        const registry=nativeDownloadRegistry(runtime.owners.world);
                        const flowerToys=['Carnation','Rose','Violet'];
                        for(const name of flowerToys)for(const selector of [0,1]){
                            const descriptor=registry.find(2,row=>{
                                const bytes=row.field202,end=bytes.indexOf(0);
                                const path=String.fromCharCode(...bytes.subarray(0,end));
                                return path.endsWith('\\\\'+name+' Seeds.toy')&&row.field308===selector;
                            });
                            if(!descriptor)throw Error('Published flower descriptor missing: '+name+'/'+selector);
                        }
                        const menorah=registry.find(2,row=>{
                            const bytes=row.field202,end=bytes.indexOf(0);
                            const path=String.fromCharCode(...bytes.subarray(0,end));
                            return path.endsWith('\\\\Menorah.toy')&&row.field308===0&&row.field0===11002;
                        });
                        if(!menorah)throw Error('Published legacy Menorah descriptor missing');
                        const additionalToys=['Art Deco Clock','School Clock','Wicker Basket','Tall Stool','Easter Basket','Easter Egg','Blue Carpet','Green Carpet','Dogbed','Medicine Bottle','Catnip Plant','Bug Barn','Roach Motel','Feeder','Fish Food','Goldfish Bowl','Flea Circus','Propeller Plane',"Jack O'Lantern",'Blue Picture Frame','Brown Picture Frame','Green Picture Frame','Red Picture Frame','Marble Vase','Red Pillow','Red Round Pillow','Satin Pillow','Burlap Scratching Post','Snow Globe','Paint Can','Flute','Skateboard','Yellow Cat Dancer','Exotic Seeds I','Exotic Seeds II','Red Toy Car','Sunflower Seeds','Vacuum','Surprise','Longhorn Skull','Arrowhead','Fossil','Rattlesnake Tail','Desert Tortoise','Tumbleweedz','Bird Feeder'];
                        for(const name of additionalToys){
                            const descriptor=registry.find(2,row=>{
                                const bytes=row.field202,end=bytes.indexOf(0);
                                const path=String.fromCharCode(...bytes.subarray(0,end));
                                return path.endsWith('\\\\'+name+'.toy')&&row.field308===0;
                            });
                            if(!descriptor)throw Error('Published toy descriptor missing: '+name);
                            if(name==='Easter Basket'&&descriptor.field0!==10193)throw Error('Original Easter Basket ID changed');
                            if(name==='Easter Egg'&&descriptor.field0!==10192)throw Error('Original Easter Egg ID changed');
                            if(name==='Dogbed'&&descriptor.field0!==14000)throw Error('Compatible Dogbed ID changed');
                            if(name==='Feeder'&&descriptor.field0!==10189)throw Error('Legacy Feeder ID changed');
                            if(name==='Bug Barn'&&descriptor.field0!==10104)throw Error('Bug Barn ID changed');
                            if(name==='Roach Motel'&&descriptor.field0!==11000)throw Error('Roach Motel ID changed');
                            if(name==='Blue Carpet'&&descriptor.field0!==10146)throw Error('Original Blue Carpet ID changed');
                            if(name==='Green Carpet'&&descriptor.field0!==10147)throw Error('Original Green Carpet ID changed');
                        }
                        let completed=0;
                        if(updates){
                            const owner=runtime.owners.world,step=nativeUpdate(owner);
                            await new Promise((resolve,reject)=>{
                                const timeout=setTimeout(()=>reject(Error('Application updates timed out')),180000);
                                owner.updateNativeApplication402f30Task=function*(app){
                                    try{yield* step.updateNativeApplication402f30Task(app);if(++completed===updates){runtime.stop();clearTimeout(timeout);resolve();}}
                                    catch(error){clearTimeout(timeout);reject(error);throw error;}
                                };runtime.start();
                            });
                        }
                        const shell=runtime.owners.world.getShlGlobals(),canvas=runtime.owners.windows.canvas(shell.field540),pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,colors=new Set();
                        for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
                        return{...runtime.snapshot(),updates:completed,breeds:payload.breeds.length,nurseryRegistered:true,snowSceneRegistered:true,circusRegistered:true,wildWestRegistered:true,flowerToys,legacyMenorah:true,additionalToys,resourcePackets:Object.keys(payload).length,colors:colors.size};
                    })().then(result=>{statusResult={done:true,result};},error=>{statusResult={done:true,error:error.message+'\\n'+error.stack};});
                }''', args.updates)
                def wait_for(expression, argument=None, timeout=180):
                    # Playwright's wait_for_function uses page eval, forbidden
                    # by the real CSP. DevTools calls preserve that policy.
                    deadline = time.monotonic() + timeout
                    while time.monotonic() < deadline:
                        if page.evaluate(expression, argument):
                            return
                        page.wait_for_timeout(100)
                    raise TimeoutError('Native application browser condition timed out')

                pages = []
                for _ in range(20):
                    wait_for("()=>statusResult.done || !!document.querySelector('[role=dialog]')")
                    status = page.evaluate('statusResult')
                    if status['done']:
                        if status.get('error'):
                            raise RuntimeError(status['error'])
                        result = status['result']
                        assert result['phase'] == 2, result
                        assert result['updates'] == args.updates, result
                        assert result['nurseryRegistered'] and result['snowSceneRegistered'] and result['circusRegistered'] and result['wildWestRegistered'], result
                        assert result['resourcePackets'] == 43 and result['scenes'] == 19, result
                        assert result['stack'] == {'frames': 0, 'bytes': 0}, result
                        assert result['display']['leases'] == 0, result
                        assert result['messages']['timers'] == 0, result
                        assert not result['messages']['faulted'], result
                        if args.updates > 1:
                            assert result['colors'] > 1, result
                        assert not requests, requests
                        print(json.dumps({'application': result, 'introPages': pages, 'offlineRequests': requests}), flush=True)
                        break
                    dialog = page.locator('[role=dialog]').last
                    identity = dialog.get_attribute('data-native-dialog-id')
                    pages.append(identity)
                    next_button = dialog.locator('[data-native-control-id="10001"]')
                    finish_button = dialog.locator('[data-native-control-id="10002"]')
                    if next_button.count() and next_button.is_enabled():
                        next_button.click()
                    elif finish_button.count() and finish_button.is_enabled():
                        finish_button.click()
                    else:
                        raise RuntimeError('Unexpected native dialog: ' + dialog.inner_text())
                    wait_for("old=>statusResult.done || !Array.from(document.querySelectorAll('[role=dialog]')).some(node=>node.dataset.nativeDialogId===old)", identity)
                else:
                    raise RuntimeError('Application Intro did not finish')
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
