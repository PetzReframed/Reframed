"""Real mouse Circus interaction using published resources or an isolated candidate.

Independent fresh contexts sample the native band/machine layout; the test never
sets RNG, actor state, animation, membership or goals. It clicks one instrument,
inflates/retrieves one balloon, bursts its replacement, and loads/fires a Wagon
Confetti Ball from the Cannon. Delegating phase/audio observers record native
results without replacing them. This is player-input coverage with an empty
roster, not evidence of pet use or every randomly selected balloon color.
"""
import argparse
import hashlib
import json
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import SNAPSHOT
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre, inside
from tests.petz.check_browser_native_circus_inventory import enter, ORIGINAL
from tests.petz.prepare_native_circus_candidate import DEFAULT_DESTINATION, family_inventory_overlay, served
from tests.petz.native_candidate_bundle import SHARED_BUNDLE, require_complete


INSTALL = """async(R,C,G)=>{
 const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const {nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const {createNativeCircusCannon}=await import('/petz/native-circus-cannon.js');
 const {world:w,heap:h,manager:m}=R.owners,phase=w.dispatchWorldSpriteUpdateTask,audio=w.invokeNativeSoundBuffer;
 if(G.circusInteractionObservation)throw Error('Circus observer already installed');
 const o=G.circusInteractionObservation={rows:new Map(),active:null,phase,audio};
 const token=x=>x?h.token(x):0,rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const live=()=>m.actors.slice(0,m.actorCount).filter(Boolean);
 function snapshot(a){const s=a.execution,f=s.field3c24,q=f?.field114,k=nativeFamilyRoomToyKind(s.field0)??nativeKitchenPropKind(s.field0);
  return{token:token(a),kind:k,module:s.field0?.module?.container??null,rect:rect(s),pick:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],parent:token(s.field3b64),held:token(s.field3c38),
   frame:f?.field112??null,queue:q?[q.field98,q.field90]:null,state:k==='balloon'?s.field3c6c:k==='cannon'?s.field3c68:k==='confetti'?s.field3c78:null,
   machine:k==='balloon'?token(s.field3c70):null,delay:k==='circusart'?s.field3c64:null,countdown:k==='circusart'?s.field3c6c:null};}
 function sample(a){const k=nativeFamilyRoomToyKind(a.execution.field0)??nativeKitchenPropKind(a.execution.field0);
  if(!['balloon','cannon','confetti','circusart','circuspump','circusprop'].includes(k))return;
  const s=snapshot(a),key=s.token;let r=o.rows.get(key);if(!r){r={first:s,last:s,states:new Set(),frames:new Set(),events:[],sounds:0};o.rows.set(key,r);}
  if(s.state!==null)r.states.add(s.state);if(s.frame!==null)r.frames.add(s.frame);
  if(!r.events.length||['state','parent','held','machine','countdown'].some(k=>r.last[k]!==s[k]))r.events.push({...s,tick:w.getShlGlobals().field368});
  r.last=s;
 }
 w.dispatchWorldSpriteUpdateTask=function*(actor,host,slot,...rest){sample(actor);const previous=o.active;o.active=token(actor);try{return yield* phase.call(this,actor,host,slot,...rest);}finally{o.active=previous;if(live().includes(actor))sample(actor);}};
 w.invokeNativeSoundBuffer=function(buffer,table,slot,...args){const result=audio.call(this,buffer,table,slot,...args);if(slot===0x30&&result===0&&o.active&&o.rows.has(o.active))o.rows.get(o.active).sounds++;return result;};
 o.read=()=>{const actors=live(),tokens=new Set(actors.map(token));for(const a of actors)sample(a);const area=w.global66a820,p=area.fieldc8c;
  const cannon=actors.find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='cannon'&&a.execution.field3b64===area);
  const named=name=>{if(!cannon)return null;const r=createNativeCircusCannon(w).frameRect(cannon,{},name,true);return[r.field0,r.field4,r.field8,r.fieldc];};
  const cs=w.global66ab54.execution,b=h.bytes(w.global66ab54,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);
  return{tick:R.snapshot().tick,rows:[...o.rows].map(([token,r])=>({token,...r,states:[...r.states],frames:[...r.frames],live:tokens.has(token)})),
   cannon:cannon?{...snapshot(cannon),host:token(cannon.execution.field3430),load:named('LoadLoc'),fuse:named('FuseLoc')}:null,
   pump:p?{...snapshot(p),attached:token(p.execution.field3c6c),countdown:p.execution.field3c70}:null,
   case:{rect:rect(cs),handle:[0,4,8,12].map(o=>d.getInt32(o,true)),held:token(cs.field3c38)},
   cursor:token(w.global66a338),mouse:[w.getShlGlobals().field2f8,w.getShlGlobals().field2fc],runtime:R.snapshot()};};
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=phase;w.invokeNativeSoundBuffer=audio;};return true;
}"""
READ = '(R,C,G)=>G.circusInteractionObservation.read()'


from tests.petz.native_manual_close import request_close

class Inputs:
    def __init__(self, page, errors, poll, tick):
        self.page, self.errors, self.poll, self.tick = page, errors, poll, tick

    def read(self):
        s = self.page.evaluate(SNAPSHOT)
        if s['error'] or self.errors:
            raise RuntimeError(s['error'] or '\n'.join(self.errors))
        return native(self.page, READ)

    def ticks(self, n):
        self.poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', self.tick()+n)

    def wait(self, predicate, label, updates=350):
        begin = self.tick(); deadline = time.monotonic()+150; state = None
        while time.monotonic() < deadline:
            state = self.read()
            if predicate(state): return state
            if self.tick()-begin > updates: break
            self.page.wait_for_timeout(50)
        raise AssertionError(json.dumps({'waiting': label, 'state': state}))

    def move(self, point):
        p = native(self.page, POINT, point)
        self.page.mouse.move(p['x'], p['y'])

    def click(self, point):
        self.move(point); self.page.mouse.down(); self.ticks(2)
        self.page.mouse.up(); self.ticks(2)

    def drag(self, target, steps=12):
        start = self.read()['mouse']
        for i in range(1, steps+1):
            self.move([round(start[j]+(target[j]-start[j])*i/steps) for j in range(2)])
            self.ticks(1)

    def clear_case(self, point):
        s = self.read()
        if not inside(point, s['case']['rect']): return
        self.move(centre(s['case']['handle'])); self.page.mouse.down(); self.ticks(3)
        assert self.read()['case']['held'] == s['cursor'], self.read()
        self.drag([75, 110]); self.page.mouse.up(); self.ticks(4)
        assert not inside(point, self.read()['case']['rect']), self.read()


def row(s, token):
    return next(r for r in s['rows'] if r['token'] == token)


def pickup_point(snapshot):
    r = snapshot['pick']
    # Empty per-toy override uses ordinary draw bounds; Blue Balloon installs
    # its own nonempty half-width rectangle through its original FixRects.
    return centre(r if r[2] > r[0] and r[3] > r[1] else snapshot['rect'])


def cannon_interaction(inputs, entry):
    s = inputs.read(); cannon = s['cannon']; assert cannon and cannon['state'] == 4, s
    child = next(r for r in entry['wagon']['children'] if r['module'] == 'Toyz/Confetti Ball.toy')
    token = child['token']; point = pickup_point(row(s, token)['last'])
    inputs.clear_case(point); inputs.move(point); inputs.page.mouse.down(); inputs.ticks(3)
    assert row(inputs.read(), token)['last']['held'] == s['cursor'], inputs.read()
    target = centre(inputs.read()['cannon']['load']); inputs.drag(target)
    # Match the actual held sprite centre, which may differ from the cursor's
    # native HoldMagic offset. This changes only the next physical mouse point.
    for _ in range(2):
        s = inputs.read(); actual = centre(row(s, token)['last']['rect'])
        inputs.drag([s['mouse'][j]+target[j]-actual[j] for j in range(2)], 3)
    inputs.page.mouse.up(); inputs.ticks(3)
    loaded = inputs.read()
    assert loaded['cannon']['state'] == 1 and row(loaded, token)['last']['parent'] == loaded['cannon']['host'], loaded
    print(json.dumps({'stage': 'circus-cannon-loaded', 'tick': loaded['tick'], 'child': token}), flush=True)
    point = centre(loaded['cannon']['fuse']); inputs.clear_case(point); inputs.click(point)
    done = inputs.wait(lambda s: not row(s, token)['live'] and s['cannon']['state'] == 4, 'Confetti launch, explosion and Cannon cooldown')
    c = row(done, cannon['token']); ball = row(done, token)
    assert {1, 2, 5, 4}.issubset(c['states']) and 2 in ball['states'], done
    assert any(e['parent'] != cannon['host'] for e in ball['events'] if e['state'] == 2), done
    assert len(ball['frames']) > 2, done
    print(json.dumps({'stage': 'circus-cannon-fired', 'tick': done['tick'], 'states': c['states'], 'explosionFrames': len(ball['frames'])}), flush=True)
    return {'cannon': c, 'confetti': ball, 'loaded': loaded['cannon'], 'inputOnly': True}


def machine_interaction(inputs):
    s = inputs.read(); assert s['pump'], s
    first = next(r for r in s['rows'] if r['live'] and r['last']['kind'] == 'balloon' and r['last']['machine'])
    token = first['token']; inputs.click(centre(s['pump']['rect']))
    ready = inputs.wait(lambda s: row(s, token)['last']['state'] == 3, 'first balloon InflateA completion')
    assert 2 in row(ready, token)['states'] and len(row(ready, token)['frames']) > 2, ready
    point = pickup_point(row(ready, token)['last']); inputs.clear_case(point)
    inputs.move(point); inputs.page.mouse.down(); inputs.ticks(3)
    held = inputs.read(); assert row(held, token)['last']['held'] == held['cursor'] and not row(held, token)['last']['machine'], held
    inputs.drag([575, 450]); inputs.page.mouse.up(); inputs.ticks(4)
    replacement = inputs.wait(lambda s: any(r['live'] and r['token'] != token and r['last']['kind'] == 'balloon' and r['last']['machine'] for r in s['rows']), 'Pump replacement balloon after retrieval')
    second = next(r for r in replacement['rows'] if r['live'] and r['token'] != token and r['last']['kind'] == 'balloon' and r['last']['machine'])
    other = second['token']; inputs.click(centre(replacement['pump']['rect']))
    inputs.wait(lambda s: row(s, other)['last']['state'] == 3, 'replacement balloon InflateA completion')
    inputs.click(centre(inputs.read()['pump']['rect']))
    done = inputs.wait(lambda s: not row(s, other)['live'], 'Pump burst animation and balloon retirement')
    assert {1, 2, 3, 5}.issubset(row(done, other)['states']), done
    return {'retrieved': row(done, token), 'burst': row(done, other), 'inputOnly': True}


def band_interaction(inputs, entry):
    s = inputs.read(); clickable = [row(s, r['token']) for r in entry['band'] if row(s, r['token'])['last']['delay'] >= 0]
    choice = None
    for r in reversed(clickable):
        box = r['last']['rect']
        for fy in [.5, .2, .8]:
            for fx in [.5, .2, .8]:
                p = [round(box[0]+(box[2]-box[0])*fx), round(box[1]+(box[3]-box[1])*fy)]
                if not any(inside(p, other['last']['rect']) for other in clickable if other is not r): choice = (r, p); break
            if choice: break
        if choice: break
    assert choice, s
    chosen, point = choice; token = chosen['token']; before = chosen['sounds']
    inputs.clear_case(point); inputs.click(point)
    done = inputs.wait(lambda s: row(s, token)['sounds'] > before and row(s, token)['last']['countdown'] == 0, 'instrument animation and native audio Play')
    result = row(done, token)
    assert len(result['frames']) > 1 and any(e['countdown'] > 0 for e in result['events']), result
    return {'instrument': result, 'inputOnly': True}


def run(browser, origin, runtime, attempt, published=False):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        if published:
            root = Path(__file__).resolve().parents[2]
            provenance = {}
            for url, path in [('/api/native-application/manifest.json', root/'build/resources/petz/native-application/manifest.json'),
                              ('/petz/native-family-room-toy-resource-inventory.js', root/'web/petz/native-family-room-toy-resource-inventory.js')]:
                response = context.request.get(origin+url)
                assert response.ok and response.body() == path.read_bytes(), f'Published resource was overridden: {url}'
                provenance[url] = hashlib.sha256(response.body()).hexdigest()
            print(json.dumps({'stage': 'circus-interactions-published-resources', 'runtime': runtime, 'sha256': provenance}), flush=True)
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        entry = enter(page, poll, tick); assert native(page, INSTALL)
        inputs = Inputs(page, errors, poll, tick)
        cannon = cannon_interaction(inputs, entry)
        interaction = machine_interaction(inputs) if entry['layout'] == 'machine' else band_interaction(inputs, entry)
        inputs.ticks(20); final = inputs.read()
        assert final['runtime']['stack'] == {'frames': 0, 'bytes': 0} and final['runtime']['display']['leases'] == 0, final
        page.screenshot(path=f'local/circus-interactions-{"published-" if published else ""}{runtime}-{attempt}-{entry["layout"]}.png')
        native(page, '(R,C,G)=>G.circusInteractionObservation.restore()')
        request_close(page)
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000)
        alert.get_by_role('button', name='Yes', exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=150)
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()) and closed['stack'] == {'frames': 0, 'bytes': 0}, closed
        assert closed['audio'] == {'interfaces': 0, 'comInitializations': 0} and not errors, (closed, errors)
        print(json.dumps({'stage': 'circus-interaction-context-accepted', 'published': published, 'runtime': runtime, 'layout': entry['layout'], 'cannon': cannon, 'interaction': interaction, 'closed': closed}), flush=True)
        return entry['layout']
    except Exception:
        if 'page' in locals():
            try: print(json.dumps({'stage': 'circus-interaction-failure', 'snapshot': page.evaluate(SNAPSHOT), 'observation': native(page, READ)}), flush=True)
            except Exception: pass
        raise
    finally: context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    resources = parser.add_mutually_exclusive_group()
    resources.add_argument('--bundle', type=Path, help='Isolated candidate bundle (default: local/circus-scene-candidate)')
    resources.add_argument('--published', action='store_true', help='Use the published application bundle and unchanged inventory module; no overlay')
    parser.add_argument('--attempts', type=int, default=4)
    args = parser.parse_args()
    sources = [ORIGINAL, ORIGINAL.parent/'Resource/Area/Circus.env']
    before = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    # Without --published or --bundle the shared bundle is served once it carries the Circus candidate (served()).
    if not args.published and args.bundle is None: args.published = served()[0] == SHARED_BUNDLE
    if not args.published: require_complete(args.bundle or DEFAULT_DESTINATION, 'python -m tests.petz.prepare_native_circus_candidate')
    bundle = None if args.published else (args.bundle or DEFAULT_DESTINATION)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, application_bundle_root=bundle)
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
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                layouts = set()
                for attempt in range(args.attempts):
                    layouts.add(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, attempt, args.published))
                    if layouts == {'machine', 'band'}: break
                assert layouts == {'machine', 'band'}, f'Native RNG sampled only {layouts} in {args.attempts} contexts'
            finally: browser.close()
        assert before == {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
        print(json.dumps({'stage': 'circus-interactions-accepted', 'published': args.published, 'runtime': args.runtime, 'layouts': sorted(layouts), 'originalHashes': before}), flush=True)
    finally: server.shutdown(); server.server_close()


if __name__ == '__main__': main()
