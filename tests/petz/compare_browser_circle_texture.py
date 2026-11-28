"""Controlled ABBA renderer comparison; never changes production files.

Uses original resources and native timer updates with identical test platform
clock inputs. This is not a natural gameplay or playable-FPS acceptance test.
"""
import argparse
import base64
import hashlib
import json
import re
import statistics
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tests.petz.built_pets import names, pet_files, pet_rows
from tests.petz.check_browser_native_goto import IS_CAT

ROOT = Path(__file__).resolve().parents[2]
CIRCLE = '/web/petz/native-circle-texture.js'
FIXTURE = '/tests/petz/browser-application-startup-fixture.mjs'


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Comparison source anchor changed: ' + old[:90])
    return source.replace(old, new, 1)


def strip_draw_spans(source):
    # The validated-span path (native-draw-spans.js) is a separate function and
    # one entry branch; its equivalence to the checked body is gated by
    # tests/petz/native-ballz-draw-spans.test.mjs. Removing it leaves the native body.
    for text in ("import {NATIVE_TEXTURE_VTABLE} from './native-texture-images.js';\n",
                 "import {nativeDrawRecordSpan,spanInt,spanSetInt,spanPointer} from './native-draw-spans.js';\n",
                 "   const P=nativeDrawRecordSpan(pen,64),S=nativeDrawRecordSpan(surface,0x20),Out=nativeDrawRecordSpan(stack,0x24);\n   if(P&&S&&Out){const result=prepareSpans(surface,pen,size,outStride,output,P,S,Out);memory.releaseStackStorage(stack);return result;}\n"):
        source = replace_once(source, text, '')
    start = source.index(" const FIELD={0:'field0',4:'field4',8:'field8',0xc:'fieldc'};\n")
    end = source.index(' function prepare(surface,pen,size,outStride){')
    if source.count(' function prepareSpans(', start, end) != 1:
        raise ValueError('Comparison source anchor changed: prepareSpans')
    return source[:start] + source[end:]


def baseline_circle(source):
    source = strip_draw_spans(source)
    source = replace_once(source, '// Private layout adapters only; native values and pointer targets stay live.\n// Exact owner identity separates replacement allocations and automatic frames.\nconst recordAdapters=new WeakMap();\n', '')
    start = source.index(' const record=')
    end = source.index('\n', start)
    return replace_once(source, source[start:end], " const record=(raw,length,pointers=[])=>{const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('actual shared storage');const owner=memory.owner(raw),offset=memory.bytes(raw).byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(memory,owner);for(const p of pointers)views.pointers.add(offset+p);return views.record(offset,length);};")


def instrument_fixture(source):
    source="import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';\n"+source
    source=replace_once(source,' const runtime=await createBrowserNativeApplication(', " const filesystem=createBrowserRuntimeFilesystem({files:payload.files.map(f=>({path:f.path,bytes:typeof f.encoded==='string'?Uint8Array.from(atob(f.encoded),c=>c.charCodeAt(0)):f.encoded,stat:f.stat})),directories:['C:/Petz','C:/Petz/Skinz','C:/Petz/Adopted Petz','C:/Petz/Resource/Clothes'],currentDirectory:'C:/Petz'});\n const runtime=await createBrowserNativeApplication(")
    source=replace_once(source,'{payload,assets,container,optionStorage,','{payload,assets,container,filesystem,optionStorage,')
    source = replace_once(source, ' const runtime=await createBrowserNativeApplication(', ' let comparisonTick=0,comparisonClockReads=0;const comparison={rngCalls:0,rngHash:2166136261,petUpdates:0,circleCalls:0,frames:[]};\n const runtime=await createBrowserNativeApplication(')
    source = replace_once(source, "storageNamespace:'application-startup',audioContext:audioContext??new AudioContext()", "storageNamespace:'application-startup',audioContext:audioContext??new AudioContext(),unixMilliseconds:()=>1793000000000+comparisonTick*50,monotonicMilliseconds:()=>1000+50*comparisonClockReads++")
    source = replace_once(source, 'const scriptResets=[]', "for(const [index,name]of ['nextRandom','nextNativeLnzSectionRandom','srand','seedNativeLnzSectionRandom'].entries()){const original=world[name];world[name]=function(...args){const value=original.apply(this,args);comparison.rngCalls++;for(const item of[index,...args,value??0])comparison.rngHash=Math.imul(comparison.rngHash^(item|0),16777619)>>>0;return value;};}\nconst update=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(actor,host,slot,...args){const result=yield* update.call(this,actor,host,slot,...args);if(slot===8&&"+IS_CAT+"(actor)&&!(actor.execution.field39a8&0x200))comparison.petUpdates++;return result;};\nconst scriptResets=[]")
    source = replace_once(source, 'const began=performance.now();yield*', 'const began=performance.now();comparisonTick++;yield*')
    source = replace_once(source, 'updateDurationsMilliseconds.push(performance.now()-began);updates++;', "updateDurationsMilliseconds.push(performance.now()-began);comparison.circleCalls=window.__circleTextureCalls??0;comparison.frames.push({petUpdates:comparison.petUpdates,circleCalls:comparison.circleCalls,display:displaySnapshot(),rngCalls:comparison.rngCalls,rngHash:comparison.rngHash,tick:world.getShlGlobals().field368,actors:actorTableCensus(),publications});updates++;")
    return replace_once(source, 'const result={...runtime.snapshot(),assets:', 'const result={...runtime.snapshot(),comparison,assets:')


def invariant(result):
    # Timing and diagnostic messages are not simulation outputs.
    application = result['application']
    names = ['phase', 'updates', 'publications', 'initialDisplay', 'finalDisplay',
             'initialTick', 'finalTick', 'scriptResets', 'comparison', 'stack',
             'display', 'messages', 'scenes', 'actors', 'mixers']
    return {name: application[name] for name in names}


def summary(result):
    a = result['application']
    samples = a['updateDurationsMilliseconds'][20:]
    return {'warmSamples': len(samples), 'medianMs': statistics.median(samples),
            'p95Ms': sorted(samples)[min(len(samples)-1, int(len(samples)*.95))],
            'loopWallMsIncludingObservers': a['loopElapsedMilliseconds']}


def validate_workload(result):
    a=result['application'];c=a['comparison'];warm=c['frames'][19]
    assert len(c['frames'])==a['updates']
    assert c['petUpdates']-warm['petUpdates']>=20, ('Measured workload requires writable '+names()['maleCat']+' updates')
    assert c['circleCalls']-warm['circleCalls']>0, 'Measured workload did not exercise circle-texture cache'


def run_case(browser, origin, variant, update_count, artifact):
    context = browser.new_context(viewport={'width': 1200, 'height': 900},
                                  extra_http_headers={'X-Circle-Variant': variant})
    try:
        page = context.new_page()
        page.goto(origin)
        return run_loaded_case(page, update_count, artifact)
    finally:
        context.close()


def run_loaded_case(page, update_count, artifact):
    # The payload comes through the application bundle's loader, as in tests/petz/check_browser_application_startup.py:
    # the whole catalog as one JSON response is longer than a browser string (about 875 MB).
    page.evaluate('''async ()=>{
        window.startupPacket=await (await import('/web/petz/native-application-loader.js')).loadNativeApplicationPayload();
        window.startupModule=await import('/tests/petz/browser-application-startup-fixture.mjs');
        await import('/web/petz/native-renderer-margin-initialization.js');
    }''')
    requests=[]
    def block(route):
        requests.append(route.request.url)
        route.abort()
    page.context.route('**/*',block)
    page.context.set_offline(True)
    cdp=page.context.new_cdp_session(page)
    cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':1000});cdp.send('Profiler.start')
    page.evaluate('''updateCount=>{
        window.startupStatus={done:false};
        startupModule.runApplicationStartupCase(startupPacket,document.querySelector('#game'),{updateCount}).then(
            result=>{startupStatus={done:true,result};},
            error=>{startupStatus={done:true,error:error.message+'\\n'+error.stack};});
    }''',update_count)
    pages=[]
    for step in range(20):
        page.wait_for_function("startupStatus.done || document.querySelector('[role=dialog]')",timeout=180000)
        status=page.evaluate('startupStatus')
        if status['done']:
            if status.get('error'):
                raise RuntimeError(status['error'])
            assert status['result']['phase']==2,status
            assert status['result']['updates']==update_count,status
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
            resets=status['result']['scriptResets']
            assert {row['module'] for row in resets} == {'Toyz/Milk Bottle.toy','Toyz/Bone.toy','Toyz/Stick.toy'},resets
            assert all(row['ownLnz'] and row['cursor']==0 and row['length']==0 and row['frame']==-2 for row in resets),resets
            assert not requests,requests
            profile=cdp.send('Profiler.stop')['profile'];cdp.detach()
            artifact.write_text(json.dumps(profile),encoding='utf-8')
            return {'application':status['result'],'introPages':pages,'offline':True,'postLoadRequests':requests}
        dialog=page.locator('[role=dialog]').last
        identity=dialog.get_attribute('data-native-dialog-id')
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


def main():
    from playwright.sync_api import sync_playwright
    from server.petz.import_assets import load_project_assets
    from server.petz.native_application_resources import application_startup_payload
    from server.petz.native_font_resources import native_font_resource_packet
    from server.petz.native_application_bundle import export_application_bundle
    parser = argparse.ArgumentParser()
    parser.add_argument('--updates', type=int, default=100, choices=range(20, 101))
    parser.add_argument('--output', type=Path, default=ROOT/'local/circle-texture-browser-comparison.json')
    args = parser.parse_args()
    # Snapshot once: edits made meanwhile cannot change modules between arms.
    # Every module below web/ and tests/ (web/petz, web/shared, tests/petz, ...), by its path from the repository.
    modules = {'/'+str(p.relative_to(ROOT)).replace('\\', '/'): p.read_text(encoding='utf-8')
               for folder in ['web', 'tests'] for p in (ROOT/folder).rglob('*')
               if p.suffix in ('.js', '.mjs') and p.is_file() and 'node_modules' not in p.parts}
    # The JSON modules the page imports: web/shared/browser-i18n.js imports its catalog (web/content/ui-en.json) with
    # {type:'json'}. Unserved, the whole import graph of the fixture failed ("Failed to fetch dynamically imported module").
    content = {'/'+p.relative_to(ROOT).as_posix(): p.read_bytes() for p in (ROOT/'web'/'content').glob('*.json')}
    baseline = baseline_circle(modules[CIRCLE])
    marker=' function prepare(surface,pen,size,outStride){'
    observation=marker+'window.__circleTextureCalls=(window.__circleTextureCalls??0)+1;'
    baseline=replace_once(baseline,marker,observation)
    modules[CIRCLE]=replace_once(modules[CIRCLE],marker,observation)
    modules[FIXTURE] = instrument_fixture(modules[FIXTURE])
    original_path=pet_files('maleCat')['maleCat']
    original=original_path.read_bytes()
    store=load_project_assets()
    breed_ids=[k for k,v in store.breeds.items() if v[1].name in ('Alley Cat.cat','Dalmatian.dog') or k=='cat-808277b01299e279']
    payload=application_startup_payload(store,breed_ids=breed_ids,fonts=native_font_resource_packet(splash=True,banner=True))
    payload['files'].append({'path':('C:/Petz/Adopted Petz/'+names()['maleCat']+'.pet'),'encoded':base64.b64encode(original).decode(),'stat':pet_rows('maleCat')['maleCat']['stat']})
    # Exported as the production bundle (manifest, packets, byte files), served below under /api/native-application/.
    bundle_folder = tempfile.TemporaryDirectory(prefix='petz-circle-bundle-')
    bundle = Path(bundle_folder.name)
    manifest = export_application_bundle(payload, bundle)
    packets = {'/api/native-application/' + file.name: file for file in bundle.iterdir()
               if file.is_file() and re.fullmatch(r'manifest\.json|[a-f0-9]{64}\.(?:json|bin)', file.name)}
    size = sum(entry['size'] for entry in manifest['entries'])+manifest['strings']['size']+manifest.get('bytes', {'size': 0})['size']
    print('Application bundle:', len(manifest['entries']), 'packets,', size, 'bytes; breed providers:', breed_ids, flush=True)
    source_hash = hashlib.sha256(json.dumps(modules, sort_keys=True).encode()).hexdigest()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args): pass
        def do_GET(self):
            path = self.path.split('?', 1)[0]
            if path == '/':
                mime, body = 'text/html', b'<div id="game" style="width:1024px;height:768px;position:relative"></div>'
            elif path in packets:
                packet = packets[path]
                mime, body = 'application/octet-stream' if packet.suffix == '.bin' else 'application/json', packet.read_bytes()
            elif path in content:
                mime, body = 'application/json', content[path]
            elif path in modules:
                source = baseline if path == CIRCLE and self.headers.get('X-Circle-Variant') == 'before' else modules[path]
                mime, body = 'text/javascript', source.encode()
            else:
                self.send_error(404); return
            self.send_response(200)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers(); self.wfile.write(body)

    class Server(ThreadingHTTPServer):
        request_queue_size = 128
    server = Server(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    results = []
    args.output.parent.mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for index, variant in enumerate(['before', 'after', 'after', 'before']):
                    print(f'Comparison arm {index+1}/4 {variant}', flush=True)
                    artifact = args.output.with_name(args.output.stem+f'-{index+1}-{variant}.cpuprofile')
                    result = run_case(browser, f'http://127.0.0.1:{server.server_port}', variant, args.updates+20, artifact)
                    artifact.with_suffix('.result.json').write_text(json.dumps(result),encoding='utf-8')
                    validate_workload(result)
                    results.append({'variant': variant, 'summary': summary(result), 'result': result})
                    args.output.write_text(json.dumps({'sourceSnapshotSha256': source_hash, 'results': results}, indent=2), encoding='utf-8')
                    if len(results) > 1:
                        assert invariant(result) == invariant(results[0]['result']), 'Comparison simulation/pixel/RNG invariant mismatch; do not interpret timing as equivalent work'
                    print(json.dumps(results[-1]['summary']), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close(); bundle_folder.cleanup()
        assert original_path.read_bytes()==original, 'Original pet changed'
    print('PASS: all frame pixels, RNG traces, updates and owner invariants match', flush=True)


if __name__ == '__main__':
    main()
