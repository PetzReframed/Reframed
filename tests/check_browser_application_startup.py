"""Exercise original 402570 with real browser owners and a bounded resource catalog."""
import argparse,re,json,threading,tempfile
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from native_application_startup_payload import application_startup_payload
from petz.native_application_bundle import export_application_bundle

ROOT = Path(__file__).parents[1]


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--updates',type=int,default=0,choices=range(0,1001),metavar='0..1000')
    # Virtual time makes the final display hash independent of host speed.
    parser.add_argument('--virtual-time',action='store_true')
    # --worker runs the same case in a dedicated worker through the page bridge.
    parser.add_argument('--worker',action='store_true')
    # --speed runs the whole case at Options > Game Speed 2x or 3x.
    parser.add_argument('--speed',type=int,default=1,choices=(1,2,3))
    parser.add_argument('--deferred-refresh',action='store_true',help='Synthetic delayed refresh write through the actual browser startup owner')
    arguments=parser.parse_args();update_count=arguments.updates;virtual_time=arguments.virtual_time;worker=arguments.worker
    # The full scene catalog exceeds V8's single-string limit as one JSON
    # response. Use the production byte table and verified resource packets.
    with tempfile.TemporaryDirectory(prefix='petz-startup-bundle-') as directory:
        bundle=Path(directory)
        manifest=export_application_bundle(application_startup_payload(),bundle)
        size=sum(entry['size'] for entry in manifest['entries'])+manifest['strings']['size']+manifest.get('bytes',{'size':0})['size']
        print(f"Application bundle: {len(manifest['entries'])} packets, {size} bytes",flush=True)
        run_startup(update_count,virtual_time,worker,bundle,arguments.deferred_refresh,arguments.speed)


def run_startup(update_count,virtual_time,worker,bundle,deferred_refresh=False,speed=1,travel=None):
    """travel (main runtime): {at, scene, report}, see browser-application-startup-fixture.mjs."""
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass
        def do_GET(self):
            path = self.path.split('?', 1)[0]
            status = 200
            if re.fullmatch(r'/api/native-application/(?:manifest\.json|[a-f0-9]{64}\.(?:json|bin))',path) and (bundle/path.rsplit('/',1)[1]).is_file():
                content_type='application/octet-stream' if path.endswith('.bin') else 'application/json'
                body=(bundle/path.rsplit('/',1)[1]).read_bytes()
            elif path == '/':
                content_type, body = 'text/html', b'<div id="game" style="width:1024px;height:768px;position:relative"></div>'
            elif re.fullmatch(r'/(web|tests)/[a-z0-9-]+\.(js|mjs)', path) and (ROOT / path[1:]).is_file():
                content_type, body = 'text/javascript', (ROOT / path[1:]).read_bytes()
            else:
                status, content_type, body = 404, 'text/plain', b'No test resource'
            self.send_response(status)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
            self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
            self.end_headers()
            self.wfile.write(body)
    class Server(ThreadingHTTPServer):
        request_queue_size = 128
    # A free port of our own, so concurrent runs never share one server.
    server = Server(('127.0.0.1',0), Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()

    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        try:
            page = browser.new_page(viewport={"width":1200,"height":900})
            page.on('requestfailed', lambda request: print('Request failed:',request.url,request.failure,flush=True))
            page.goto(f'http://127.0.0.1:{server.server_port}')
            page.evaluate('''async ()=>{
                window.startupPacket=await (await import('/web/native-application-loader.js')).loadNativeApplicationPayload();
                window.startupModule=await import('/tests/browser-application-startup-fixture.mjs');
                await import('/web/native-renderer-margin-initialization.js');
            }''')
            if worker:
                # The worker loads every module before the page goes offline.
                page.evaluate('''async ()=>{
                    window.startupBridge=(await import('/web/browser-native-application-host.js')).connectBrowserPageWorker;
                    window.startupWorker=new Worker('/tests/browser-application-startup-worker.js',{type:'module'});
                    await new Promise((resolve,reject)=>{startupWorker.onmessage=e=>{if(e.data.k==='ready')resolve();};startupWorker.onerror=e=>reject(Error(e.message));});
                }''')
            requests=[]
            def block(route):
                requests.append(route.request.url)
                route.abort()
            page.context.route('**/*',block)
            page.context.set_offline(True)
            page.evaluate('''([updateCount,virtualTime,worker,deferredRefresh,speed,travel])=>{
                window.startupStatus={done:false};
                if(worker){
                    const bridge=startupBridge({view:window,worker:startupWorker,roots:{container:document.querySelector('#game'),optionStorage:sessionStorage,audioContext:new AudioContext()},
                        onMessage:data=>{if(data.k==='done')startupStatus=data.error?{done:true,error:data.error}:{done:true,result:data.result};}});
                    startupWorker.postMessage({k:'run',buffer:bridge.buffer,roots:bridge.roots,payload:startupPacket,updateCount,virtualTime,deferredRefresh,speed});
                    return;
                }
                startupModule.runApplicationStartupCase(startupPacket,document.querySelector('#game'),{updateCount,virtualTime,deferredRefresh,speed,travel}).then(
                    result=>{startupStatus={done:true,result};},
                    error=>{startupStatus={done:true,error:error.message+'\\n'+error.stack};});
            }''',[update_count,virtual_time,worker,deferred_refresh,speed,travel])
            pages=[];warnings=[]
            for step in range(20):
                # Intro pages carry a native dialog id; the splash window, visible while a worker loads, does not.
                page.wait_for_function("startupStatus.done || document.querySelector('[role=dialog][data-native-dialog-id],dialog[role=alertdialog][open]')",timeout=180000)
                status=page.evaluate('startupStatus')
                if status['done']:
                    if status.get('error'):
                        raise RuntimeError(status['error'])
                    assert status['result']['phase']==2,status
                    assert status['result']['resourcePackets']==43 and status['result']['scenes']==19,status
                    assert status['result']['snowSceneRegistered'] and status['result']['circusRegistered'],status
                    assert status['result']['updates']==update_count,status
                    assert status['result']['speed']==speed,status
                    assert len(status['result']['updateDurationsMilliseconds'])==update_count,status
                    assert status['result']['stack']=={'frames':0,'bytes':0},status
                    assert status['result']['display']['leases']==0,status
                    assert not status['result']['messages']['faulted'],status
                    assert status['result']['messages']['timers']==0,status
                    if update_count>1:
                        assert status['result']['finalTick']>status['result']['initialTick'],status
                        assert status['result']['publications']>0,status
                        assert status['result']['finalDisplay']['colors']>1,status
                        assert status['result']['finalDisplay']['hash']!=status['result']['initialDisplay']['hash'],status
                    # Edible 3D toys with their own LnZ (Milk Bottle, Bone, Stick) reset their scripts at startup.
                    resets=status['result']['scriptResets']
                    assert {row['module'] for row in resets} == {'Toyz/Milk Bottle.toy','Toyz/Bone.toy','Toyz/Stick.toy'},resets
                    assert all(row['ownLnz'] and row['cursor']==0 and row['length']==0 and row['frame']==-2 for row in resets),resets
                    assert not requests,requests
                    print(json.dumps({'application':status['result'],'introPages':pages,'warnings':warnings,'offline':True,'postLoadRequests':requests}),flush=True)
                    return status['result']
                warning=page.locator('dialog[role=alertdialog][open]')
                if warning.count():
                    message=warning.last.inner_text()
                    button=warning.last.get_by_role('button',name='OK',exact=True)
                    if not button.count():
                        raise RuntimeError('Unexpected rescan error choice: '+message)
                    warnings.append(message)
                    button.click()
                    continue
                dialog=page.locator('[role=dialog][data-native-dialog-id]').last
                identity=dialog.get_attribute('data-native-dialog-id')
                if identity=='176':
                    warnings.append(dialog.inner_text())
                    dialog.locator('[data-native-control-id="1"]').click()
                    page.wait_for_function("startupStatus.done || !Array.from(document.querySelectorAll('[role=dialog]')).some(node=>node.dataset.nativeDialogId==='176')")
                    continue
                pages.append(identity)
                next_button=dialog.locator('[data-native-control-id="10001"]')
                finish_button=dialog.locator('[data-native-control-id="10002"]')
                if next_button.count() and next_button.is_enabled():
                    next_button.click()
                elif finish_button.count() and finish_button.is_enabled():
                    finish_button.click()
                else:
                    raise RuntimeError('Intro page needs unsupported input: '+dialog.inner_text())
                page.wait_for_function("old=>startupStatus.done || !Array.from(document.querySelectorAll('[role=dialog]')).some(node=>node.dataset.nativeDialogId===old)",arg=identity)
            else:
                raise RuntimeError('Intro did not finish within its bounded original page list')
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
