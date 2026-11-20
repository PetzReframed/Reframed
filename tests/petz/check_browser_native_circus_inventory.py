"""Isolated Circus: actual random layout, stock, reentry, refresh and Close.

--published uses the ordinary application bundle and shipped JavaScript inventory.
Without it, the isolated candidate bundle and candidate toy overlay remain available.

No scene, RNG, actor or inventory mutations are injected. Multiple independent
contexts sample both original layout branches; a bounded failure to sample one
is reported rather than replacing the native random draw.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import threading
from urllib.request import urlopen

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_room_inventory import ORIGINAL
from tests.petz.prepare_native_circus_candidate import DEFAULT_DESTINATION, family_inventory_overlay, served
from tests.petz.native_candidate_bundle import SHARED_BUNDLE, require_complete

STATE = """async(R,C,G,remember)=>{
 const {isNativeCircusAreaTable}=await import('/petz/native-circus-area-construction.js');
 const {nativeCircusPropTables}=await import('/petz/native-circus-props.js');
 const {nativeCircusPumpTables}=await import('/petz/native-circus-pump.js');
 const {isNativeCircusWagonTable}=await import('/petz/native-circus-wagon-shelves.js');
 const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const tok=x=>x?h.token(x):0,live=new Set(all.map(tok)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const p=nativeCircusPropTables(a.field0.module),pumpTable=nativeCircusPumpTables(a.field0.module);
 const row=x=>{if(!x)return null;const s=x.execution;return{token:tok(x),module:s.field0?.module?.container??null,kind:nativeFamilyRoomToyKind(s.field0),
  registered:live.has(tok(x)),inArea:tok(s.field3b64)===tok(a),parent:tok(s.field3b58.fieldc),film:!!s.field3c24,away:!!s.field3c60,
  rect:[s.field140,s.field144,s.field148,s.field14c],art:s.field0===p.art.root,prop:s.field0===p.prop.root,pump:s.field0===pumpTable.root,
  groupParent:tok(s.field3b7c?.fieldc),groupMode:s.field3b8c};};
 const wagon=a.fieldcb8,ws=wagon.execution,wh=ws.field3430;
 const children=Array.from({length:wh.field114},(_,i)=>({slot:i,...row(h.readPointer(wh.field110,i*4))})).filter(r=>r.token);
 const band=Array.from({length:8},(_,i)=>row(a['field'+(0xc98+i*4).toString(16)])).filter(Boolean);
 const machine=[a.fieldc88,a.fieldc8c,a.fieldc90,a.fieldc94].map(row).filter(Boolean);
 const result={tick:R.snapshot().tick,area:text(a.field32a),canonical:isNativeCircusAreaTable(a.field0),roster:w.global66aa04,
  ledges:a.field65c-a.field664,lairs:a.field684,
  layout:band.length?'band':'machine',band,machine,wagon:{...row(wagon),canonical:isNativeCircusWagonTable(ws.field0),host:tok(wh),
  bounds:[ws.field3c60,ws.field3c64,ws.field3c68,ws.field3c6c],columns:ws.field3c70,rows:ws.field3c74,cells:ws.field3c78,children},
  toys:all.filter(x=>tok(x.execution.field3b64)===tok(a)&&x.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),runtime:R.snapshot()};
 if(a.fieldc8c){const s=a.fieldc8c.execution;result.pump={dial1:tok(s.field3c64),dial2:tok(s.field3c68),balloonInterface:tok(s.field3c6c),countdown:s.field3c70};}
 if(remember)G.circusVisit={area:a,wagon,persistent:[...band,...machine].map(r=>r.token)};
 return result;
}"""
RETIRED = """(R,C,G)=>{const{manager:m,heap:h}=R.owners,v=G.circusVisit,live=new Set(m.actors.slice(0,m.actorCount).filter(Boolean).map(x=>h.token(x)));
 let freed=false;try{h.bytes(v.wagon);}catch(e){if(!/freed/.test(e.message))throw e;freed=true;}
 return{wagonFreed:freed,slotClear:!v.area.fieldcb8,persistent:v.persistent.map(t=>live.has(t)),runtime:R.snapshot()};}"""
STOCK = Counter({'Toyz/Gold Hoop.toy': 1, 'Toyz/Short Stool.toy': 1,
                 'Toyz/Red And Yellow Circus Ball.toy': 1, 'Toyz/Confetti Ball.toy': 2})


from tests.petz.native_manual_close import request_close

def validate(s):
    assert s['area'] == 'Circus' and s['canonical'] and s['roster'] == 0, s
    # Circus creates no Lairs. Toy-owned ledges (the Stool) may contribute to
    # the live Area aggregate, so its observed count is recorded separately.
    assert s['lairs'] == 0, s
    wagon = s['wagon']
    assert wagon['canonical'] and wagon['registered'] and wagon['inArea'], s
    assert (wagon['columns'], wagon['rows'], wagon['cells']) == (4, 2, 8), s
    assert wagon['bounds'] == [682, 130, 898, 230], s
    assert Counter(r['module'] for r in wagon['children']) == STOCK, s
    assert all(r['registered'] and r['parent'] == wagon['host'] and r['away'] for r in wagon['children']), s
    assert sum(r['module'] == 'Toyz/Circus Cannon.toy' for r in s['toys']) == 1, s
    if s['layout'] == 'band':
        assert len(s['band']) == 8 and not s['machine'], s
        assert all(r['art'] and r['registered'] and r['inArea'] and r['film'] for r in s['band']), s
        assert all(r['groupParent'] == s['band'][0]['token'] and r['groupMode'] == 2 for r in s['band'][1:]), s
    else:
        assert len(s['machine']) == 4 and not s['band'], s
        assert all(r['registered'] and r['inArea'] and r['film'] for r in s['machine']), s
        assert [r['art'] for r in s['machine']] == [True, False, False, False], s
        assert s['machine'][1]['pump'] and all(r['prop'] for r in s['machine'][2:]), s
        assert s['pump']['dial1'] == s['machine'][2]['token'] and s['pump']['dial2'] == s['machine'][3]['token'], s
        assert s['pump']['balloonInterface'], s
        assert any(r['kind'] == 'balloon' and r['film'] for r in s['toys']), s
    assert s['runtime']['stack'] == {'frames': 0, 'bytes': 0}, s
    assert s['runtime']['display']['leases'] == 0, s


def enter(page, poll, tick):
    current = native(page, AREA)
    if current != 'Circus':
        adoption = current == 'Adoption Center'
        travel(page, poll, tick, 'global66aacc' if adoption else 'global66ab54',
               0x3c90 if adoption else 0x3ca4, 'Circus')
    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+25)
    state = native(page, STATE, True)
    print(json.dumps({'stage': 'circus-entry', 'state': state}), flush=True)
    validate(state)
    return state


def run(browser, origin, runtime, attempt, scope="candidate"):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        page.on('console',lambda message: errors.append(message.text) if message.type=='error' and not message.location.get('url','').endswith('/favicon.ico') else None)
        first = enter(page, poll, tick)
        first_image=f'local/circus-inventory-{scope}-{runtime}-{attempt}-first-{first["layout"]}.png'
        page.screenshot(path=first_image)
        assert {r['slot']: r['module'] for r in first['wagon']['children']} == {
            2: 'Toyz/Gold Hoop.toy', 3: 'Toyz/Confetti Ball.toy', 4: 'Toyz/Confetti Ball.toy',
            5: 'Toyz/Short Stool.toy', 6: 'Toyz/Red And Yellow Circus Ball.toy'}, first
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
        retired = native(page, RETIRED)
        assert retired['wagonFreed'] and retired['slotClear'] and all(retired['persistent']), retired
        second = enter(page, poll, tick)
        assert second['layout'] == first['layout'], (first, second)
        assert [r['token'] for r in second['band']+second['machine']] == [r['token'] for r in first['band']+first['machine']], (first, second)
        assert second['wagon']['token'] != first['wagon']['token'], (first, second)
        # Abrupt page reload: no native Close and no injected storage mutation.
        page.reload()
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        fresh = enter(page, poll, tick)
        page.screenshot(path=f'local/circus-inventory-{scope}-{runtime}-{attempt}-{fresh["layout"]}.png')
        request_close(page)
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000)
        alert.get_by_role('button', name='Yes', exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=150)
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()), closed
        assert closed['stack'] == {'frames': 0, 'bytes': 0}, closed
        assert closed['audio'] == {'interfaces': 0, 'comInitializations': 0}, closed
        assert not errors, errors
        result = {'scope': scope, 'runtime': runtime, 'attempt': attempt, 'firstScreenshot':first_image, 'first': first, 'reentry': second, 'fresh': fresh, 'retired': retired, 'closed': closed}
        print(json.dumps({'stage': 'circus-context-accepted', 'result': result}), flush=True)
        # A layout observed only after refresh has not yet completed this
        # context's same-session exit/reentry. Count first-entry layouts only.
        return {first['layout']}
    except Exception:
        if 'page' in locals():
            try: print(json.dumps({'stage': 'circus-failure', 'snapshot': page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??String(s.error),application:s.application};}"),
                                   'menu': page.locator('[data-native-track-popup] [role=menuitem]').all_text_contents()}), flush=True)
            except Exception: pass
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    source = parser.add_mutually_exclusive_group()
    source.add_argument('--published', action='store_true', help='Use actual published bundle and JS inventory, without candidate overlays')
    source.add_argument('--bundle', type=Path, help='Candidate bundle directory (defaults to local/circus-scene-candidate)')
    parser.add_argument('--attempts', type=int, default=4)
    args = parser.parse_args()
    sources = [ORIGINAL, ORIGINAL.parent/'Resource/Area/Circus.env']
    before = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    # Without --published or --bundle the shared bundle is served once it carries the Circus candidate (served()).
    if not args.published and args.bundle is None: args.published = served()[0] == SHARED_BUNDLE
    if not args.published: require_complete(args.bundle or DEFAULT_DESTINATION, 'python -m tests.petz.prepare_native_circus_candidate')
    scope = 'published' if args.published else 'candidate'
    bundle = Path(__file__).parents[2]/'build/resources/petz/native-application' if args.published else args.bundle or DEFAULT_DESTINATION
    bundle_args = {} if args.published else {'application_bundle_root': bundle}
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, **bundle_args)
    overlay = None if args.published else family_inventory_overlay()
    class Handler(base):
        def log_message(self, *args): pass
        def do_GET(self):
            if overlay is not None and self.path == '/petz/native-family-room-toy-resource-inventory.js':
                self.send_data(200, overlay, 'text/javascript; charset=utf-8'); return
            super().do_GET()
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        origin=f'http://127.0.0.1:{server.server_port}'
        with urlopen(origin+'/api/native-application/manifest.json') as response: served_manifest=json.load(response)
        assert served_manifest==json.loads((bundle/'manifest.json').read_text(encoding='utf-8')), 'Served bundle differs from selected bundle'
        assert any(entry['key']=='circus' for entry in served_manifest['entries']), 'Selected bundle has no Circus packet'
        with urlopen(origin+'/petz/native-family-room-toy-resource-inventory.js') as response: served_inventory=response.read()
        expected_inventory=(Path(__file__).parents[2]/'web/petz/native-family-room-toy-resource-inventory.js').read_bytes() if args.published else overlay
        assert served_inventory==expected_inventory, 'Served toy inventory differs from selected mode'
        provenance={'scope':scope,'bundle':str(bundle),'packets':len(served_manifest['entries']),'manifestSha256':hashlib.sha256((bundle/'manifest.json').read_bytes()).hexdigest(),'inventorySha256':hashlib.sha256(served_inventory).hexdigest(),'candidateOverlay':overlay is not None}
        print(json.dumps({'stage':'circus-resource-provenance',**provenance}),flush=True)
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                layouts = set()
                for attempt in range(args.attempts):
                    layouts |= run(browser, origin, args.runtime, attempt, scope)
                    if layouts == {'band', 'machine'}: break
                assert layouts == {'band', 'machine'}, f'Native RNG sampled only {layouts} in {args.attempts} contexts'
            finally: browser.close()
        assert before == {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
        print(json.dumps({'stage': 'circus-inventory-accepted', 'runtime': args.runtime, 'provenance':provenance, 'layouts': sorted(layouts), 'originalHashes': before}), flush=True)
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__': main()
