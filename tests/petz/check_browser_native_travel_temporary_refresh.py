"""Unforced travel-room temporary-owner refresh through the published UI."""
import argparse
import json
import struct
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import start
from tests.petz.native_checkpoint_options import checkpoint_option

ROOT = Path(__file__).parents[2]
STATE = r"""async(R,C,G,scene)=>{
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const [path,factory,link,hook]={Arabia:['arabia','nativeArabiaTables','fieldc98','forceNativeArabiaThemedToy'],
  'South Seas':['south-seas','nativeSouthSeasTables','fieldc90','forceNativeSouthSeasThemedToy'],
  Beach:['beach','nativeBeachTables','fieldc6c','forceNativeBeachThemedToy']}[scene];
 const mod=await import('/native-'+path+'-construction.js'),tables=mod[factory](a.field0.module);
 const toy=a[link].fieldc,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const row=p=>{const s=p.execution;return{token:h.token(p),id:s.field3694&65535,module:s.field0?.module?.container??null,saveable:!!s.flag366a,inArea:s.field3b64===a,registered:all.includes(p),unavailable:s.flag1c8,flags:s.field39a8,adjective2:s.field3acc,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c]};};
 return{tick:R.snapshot().tick,roster:w.global66aa04,mode:w.getShlGlobals().field278,canonical:a.field0===tables.root,
 forced:w[hook]!==undefined||scene==='Beach'&&w.acceptNativeBeachCrabDraw===true,
 crab:scene==='Beach'&&a.fieldca4?row(a.fieldca4):null,
 toy:toy?row(toy):null,toys:all.filter(p=>p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row)};
}"""

# Arabia GoTo100012e0 creates four lids; exit10001a60 deletes/nulls them.
# Keep borrowed owners only in the harness to inspect lifetime after real travel.
ARABIA = r"""async(R,C,G)=>{
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const {nativeArabiaTables}=await import('/petz/native-arabia-construction.js');
 const {nativeArabiaVaseLidTables}=await import('/petz/native-arabia-vase-lid.js');
 const {createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');
 // Loaded SPR rectangle lookup only: no playback, callback override, RNG or native writes.
 const frames=createNativeFilmstripFrames({});
 const {nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const tables=nativeArabiaTables(a.field0.module),lidTables=nativeArabiaVaseLidTables(a.field0.module);
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),slots=[0xc88,0xc8c,0xc90,0xc94],lids=slots.map(o=>a['field'+o.toString(16)]);
 const ledges=Array.from({length:a.field65c},(_,i)=>h.readPointer(a.field658,i*4));
 const rect=p=>{const b=h.bytes(p,12,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));};
 G.arabiaInventoryOwners={area:a,lids,ledges};
 return{lids:lids.map(p=>{const s=p.execution,f=s.field3c24,expected={};frames.rectangle(f,expected,f.field112);return{filmFrame:f.field112,filmRect:[expected.field0,expected.field4,expected.field8,expected.fieldc],token:h.token(p),canonical:s.field0===lidTables.root,index:s.field3c64,visible:s.flag3c60,registered:all.includes(p),inArea:s.field3b64===a,depth:s.field3b6c,loaded:f?.field8?.address===0x5a8a54&&f.fieldc===1,rect:[s.field140,s.field144,s.field148,s.field14c]};}),
 registeredLids:all.filter(p=>nativeKitchenPropKind(p.execution.field0)==='vaselid').length,
 ledges:ledges.map(p=>({token:h.token(p),canonical:p.field0===tables.ledge,rect:rect(p)}))};
}"""
ARABIA_RETIRED = r"""(R,C,G)=>{
 const {heap:h,manager:m}=R.owners,o=G.arabiaInventoryOwners,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const alive=p=>{try{h.bytes(p);return true;}catch(e){if(!/has not been freed/.test(e.message))throw e;return false;}};
 return{freed:o.lids.map(p=>!alive(p)),registered:o.lids.map(p=>all.includes(p)),slots:[0xc88,0xc8c,0xc90,0xc94].map(n=>o.area['field'+n.toString(16)]==null||o.area['field'+n.toString(16)]===0),ledgesLive:o.ledges.map(alive)};
}"""


from tests.petz.native_manual_close import request_close

def assert_arabia_inventory(state):
    assert state['registeredLids'] == 4 and len(state['lids']) == 4, state
    assert [p['index'] for p in state['lids']] == [0, 1, 2, 3], state
    assert len({p['token'] for p in state['lids']}) == 4, state
    for p in state['lids']:
        assert all(p[k] for k in ('canonical', 'registered', 'inArea', 'loaded')), p
        assert p['visible'] == 1 and p['depth'] == -50000, p
        assert p['rect'][0] < p['rect'][2] and p['rect'][1] < p['rect'][3], p
        assert p['rect'] == p['filmRect'], p
    assert len(state['ledges']) == 2 and all(p['canonical'] for p in state['ledges']), state
    assert [p['rect'] for p in state['ledges']] == [[177, 352, 242, 358], [330, 170, 445, 175]], state


BEACH_INVENTORY = r"""async(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const{nativeBeachTables}=await import('/petz/native-beach-construction.js');
 const{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');
 const{createNativeAreaLookup}=await import('/petz/native-area-lookup.js');
 const t=nativeBeachTables(a.field0.module),frames=createNativeFilmstripFrames({}),crib=createNativeAreaLookup(w).find(w.global66a810,'Crib');
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),slots=[0xc94,0xc98,0xc9c,0xca0],parts=slots.map(o=>a['field'+o.toString(16)]),kinds=['cloud','cloud','plane','wave'];
 const groups=[['Cloud1A','Cloud2A'],['Cloud1A','Cloud2A'],['planeright','planeleft'],['PropA']];
 const rows=parts.map((p,i)=>{const s=p.execution,f=s.field3c24,k=kinds[i];return{
  token:h.token(p),bytes:h.bytes(p).length,kind:k,canonical:s.field0===t[k],hostCanonical:s.field3430.field0===t[k+'Host'],
  registeredCount:all.filter(q=>q===p).length,host:s.field3b64===a?'Beach':s.field3b64===crib?'Crib':'other',
  saveable:!!s.flag366a,filmToken:h.token(f),filmLoaded:f.fieldc===1,filmCanonical:i<3?f.field0===t.film&&f.field8===t.filmTexture:null,
  frame:f.field112,groups:groups[i].map(name=>({name,index:frames.find(f,name)})),
  rect:[s.field140,s.field144,s.field148,s.field14c]};});
 const wave=parts[3].execution;
 G.beachInventoryOwners={area:a,parts,films:parts.map(p=>p.execution.field3c24)};
 return{canonical:a.field0===t.root,rows,registeredProps:all.filter(p=>[t.cloud,t.plane,t.wave].includes(p.execution.field0)).length,
  ledges:a.field65c,lairs:a.field684,wave:{adjective2:wave.field3acc,variants:wave.field3c64,hold:wave.flag3c68,minimumHold:wave.field3c6c,holdRange:wave.field3c70,dayNight:wave.flag3c60,
   dependencyCounts:[wave.field3c84,wave.field3c90,wave.field3c9c],linkCanonical:wave.field3cac.field0===t.waveLink,crest:wave.field3ca8,carried:wave.field3cac.fieldc? h.token(wave.field3cac.fieldc):null},
  tick:R.snapshot().tick,waveDeadline:a.fieldc84,cloudCountdown:a.fieldc8c,planeCountdown:a.fieldc90};
}"""
BEACH_RETIRED = r"""(R,C,G)=>{
 const{heap:h,manager:m}=R.owners,o=G.beachInventoryOwners,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const freed=p=>{try{h.bytes(p);return false;}catch(e){if(!/has not been freed/.test(e.message))throw e;return true;}};
 return{freed:o.parts.map(freed),filmsFreed:o.films.map(freed),registered:o.parts.map(p=>all.includes(p)),slots:[0xc94,0xc98,0xc9c,0xca0].map(at=>{const p=o.area['field'+at.toString(16)];return p===null||p===0;})};
}"""

def assert_beach_inventory(state):
    assert state['canonical'] and state['ledges']==state['lairs']==0,state
    assert state['registeredProps']==4 and len(state['rows'])==4,state
    assert len({r['token'] for r in state['rows']})==4,state
    assert len({r['filmToken'] for r in state['rows']})==4,state
    for row,size in zip(state['rows'],[0x3c74,0x3c74,0x3c6c,0x3cdc]):
        assert row['bytes']==size and row['canonical'] and row['hostCanonical'],row
        assert row['registeredCount']==1 and row['host'] in ('Beach','Crib'),row
        assert not row['saveable'] and row['filmLoaded'],row
        assert row['filmCanonical'] is not False,row
        assert all(g['index']>=0 for g in row['groups']),row
    w=state['wave']
    assert w['adjective2']==0x24 and w['variants']==1,w
    assert [w['hold'],w['minimumHold'],w['holdRange'],w['dayNight']]==[0]*4,w
    assert w['dependencyCounts']==[0]*3 and w['linkCanonical'],w


def assert_beach_retired(retired):
    assert retired=={'freed':[True]*4,'filmsFreed':[True]*4,'registered':[False]*4,'slots':[True]*4},retired


def assert_beach_reentry(first,second):
    assert_beach_inventory(second)
    assert not ({r['token'] for r in first['rows']} & {r['token'] for r in second['rows']}),(first,second)
    assert not ({r['filmToken'] for r in first['rows']} & {r['filmToken'] for r in second['rows']}),(first,second)


SOUTH_SEAS_INVENTORY = r"""async(R,C,G)=>{
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const {nativeSouthSeasTables}=await import('/petz/native-south-seas-construction.js');
 const t=nativeSouthSeasTables(a.field0.module),p=a.fieldc8c,s=p.execution,f=s.field3c24;
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const parent=s.field3b64,host=parent===a?'South Seas':parent?.field32a?text(parent.field32a):'non-area';
 const shared=f.field148,groups=[];
 for(let i=0;i<shared.field88;i++){const g=h.readPointer(shared.field84,i*4);groups.push({name:text(g.field10),first:g.field14,count:g.field1c});}
 return{canonical:a.field0===t.root,mode:w.getShlGlobals().field278,roster:w.global66aa04,
  forced:w.forceNativeSouthSeasThemedToy!==undefined,ledges:a.field65c-a.field664,lairs:a.field684,
  ship:{token:h.token(p),bytes:h.bytes(p).length,canonical:s.field0===t.ship,hostCanonical:s.field3430.field0===t.shipHost,
   headCanonical:s.field3c68.field0===t.shipHead,registeredCount:all.filter(q=>q===p).length,
   classCount:all.filter(q=>q.execution.field0===t.ship).length,host,saveable:!!s.flag366a,state:s.field3c60,
   rect:[s.field140,s.field144,s.field148,s.field14c]},
  film:{token:h.token(f),bytes:h.bytes(f).length,canonical:f.field0===t.film&&f.field8===t.filmTexture,
   loaded:f.fieldc===1,frame:f.field112,groups}};
}"""


def assert_south_seas_inventory(state):
    assert state['canonical'] and not state['forced'], state
    assert (state['mode'], state['roster'], state['ledges'], state['lairs']) == (2, 0, 0, 0), state
    ship, film = state['ship'], state['film']
    assert ship['bytes'] == 0x3c74, ship
    assert ship['canonical'] and ship['hostCanonical'] and ship['headCanonical'], ship
    assert ship['registeredCount'] == ship['classCount'] == 1, ship
    assert ship['host'] in ('South Seas', 'Crib') and ship['state'] in (0, 1, 2), ship
    assert not ship['saveable'], ship
    assert film['bytes'] == 0x150 and film['canonical'] and film['loaded'], film
    expected = {'OnscreenA': (0, 51), 'WaitA': (51, 10), 'OffscreenA': (61, 40)}
    for name, bounds in expected.items():
        rows = [g for g in film['groups'] if g['name'] == name]
        assert len(rows) == 1 and (rows[0]['first'], rows[0]['count']) == bounds, film


def run(browser, origin, runtime, scenes, species=None):
    assert species is None or species in (0, 1) and scenes == ['Beach'], (species, scenes)
    mode = 2 if species is None else species
    suffix = '' if species is None else f'-species-{species}'
    context = browser.new_context(viewport={'width': 1200, 'height': 900},
                                  **({'service_workers': 'block'} if species is not None else {}))
    installation = None
    observations = []
    try:
        if species is not None:
            from tests.petz.native_species_installation import SpeciesInstallation
            installation = SpeciesInstallation(context, origin, species)
        page, errors, _poll, tick = start(context, origin, runtime)
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}')
                if r.status >= 400 and r.url.split('?')[0].endswith('.js') else None)

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                snapshot = page.evaluate(SNAPSHOT)
                if snapshot['error'] or errors:
                    raise RuntimeError(snapshot['error'] or errors)
                alert = page.locator('dialog[role=alertdialog][open]')
                if alert.count():
                    alert.first.get_by_role('button').first.click()
                    continue
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out: '+expression)

        assert ('worker' if application_worker(page) else 'main') == runtime
        result = []

        def wait(n):
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+n)

        def go(scene):
            area = native(page, AREA)
            if area != scene:
                travel(page, poll, tick, 'global66aacc' if area == 'Adoption Center' else 'global66ab54',
                       0x3c90 if area == 'Adoption Center' else 0x3ca4, scene)
            wait(30)

        def observe(scene):
            s = native(page, STATE, scene)
            if species is not None:
                observations.append({'scene': scene, 'state': s})
            assert s['canonical'] and not s['forced'] and s['roster'] == 0 and s['mode'] == mode, s
            assert s['toy'] and s['toy']['registered'] and s['toy']['inArea'], s
            if scene == 'Beach':
                # Original RealFillOnce10002d60 returns for Catz; modes1/2
                # create one Green Flying Disk. Do not force optional themes.
                assert sum(r['module'] == 'Toyz/Green Flying Disk.toy' for r in s['toys']) == int(mode != 0), s
            return s

        for scene in scenes:
            go(scene)
            before = observe(scene)
            beach_visits = None
            if scene == 'Beach':
                first = native(page, BEACH_INVENTORY); assert_beach_inventory(first)
                go('Family Room')
                retired = native(page, BEACH_RETIRED); assert_beach_retired(retired)
                go(scene)
                second = native(page, BEACH_INVENTORY); assert_beach_reentry(first, second)
                beach_visits = {'first': first, 'retired': retired, 'second': second}
                print(json.dumps({'stage': 'beach-prop-reentry', 'runtime': runtime, **beach_visits}), flush=True)
                before = observe(scene)
            arabia_visits = None
            if scene == 'Arabia':
                first = native(page, ARABIA); assert_arabia_inventory(first)
                go('Family Room')
                retired = native(page, ARABIA_RETIRED)
                assert retired == {'freed': [True]*4, 'registered': [False]*4,
                                   'slots': [True]*4, 'ledgesLive': [True]*2}, retired
                go(scene)
                second = native(page, ARABIA); assert_arabia_inventory(second)
                # Heap synthetic tokens are monotonic and released tokens never reused.
                assert not ({p['token'] for p in first['lids']} & {p['token'] for p in second['lids']}), (first, second)
                assert second['ledges'] == first['ledges'], (first, second)
                arabia_visits = {'first': first, 'retired': retired, 'second': second}
                print(json.dumps({'stage': 'arabia-lid-reentry', 'runtime': runtime, **arabia_visits}), flush=True)
                before = observe(scene)
            if scene != 'Beach':
                assert len(before['toys']) == 1, before
            wait(30)
            before = observe(scene)
            ship_before = None
            if scene == 'South Seas':
                ship_before = native(page, SOUTH_SEAS_INVENTORY)
                assert_south_seas_inventory(ship_before)
            stored = page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            assert stored
            slug = scene.lower().replace(' ', '-')
            (ROOT / f'local/travel-temporary-{runtime}-{slug}{suffix}-checkpoint.json').write_text(stored, encoding='utf-8')
            rows = checkpoint_option(stored, f"Host {scene}'s AlpoInfo") or b''
            assert len(rows) % 0x2b4 == 0
            evidence = {'scene': scene, 'before': before, 'savedRows': len(rows)//0x2b4}
            if scene == 'South Seas':
                evidence['shipBeforeRefresh'] = ship_before
            if scene == 'Arabia':
                evidence['arabiaVisits'] = arabia_visits
            if scene == 'Beach':
                evidence['beachVisits'] = beach_visits
                evidence['savedIds'] = [struct.unpack_from('<H', rows, o+0x20c)[0] for o in range(0, len(rows), 0x2b4)]
                retired_tokens = {before['toy']['token']}
                if before['crab']:
                    retired_tokens.add(before['crab']['token'])
                retired_tokens.update(r['token'] for r in before['toys'] if not r['unavailable'] and r['adjective2'] == 26)
                retained = [r for r in before['toys'] if r['token'] not in retired_tokens and r['saveable']
                            and not r['unavailable'] and not r['flags'] & 0x200]
                saved_by_id = {struct.unpack_from('<H', rows, o+0x20c)[0]: {
                    'module': 'Toyz/'+rows[o:o+260].split(b'\0')[0].decode('latin1').split('\\')[-1],
                    'selector': struct.unpack_from('<i', rows, o+0x208)[0],
                    'properties': list(struct.unpack_from('<37i', rows, o+0x220)),
                    'rect': list(struct.unpack_from('<4i', rows, o+0x210))}
                    for o in range(0, len(rows), 0x2b4)}
                for old in retained:
                    for key in ['module', 'selector', 'properties', 'rect']:
                        assert old[key] == saved_by_id[old['id']][key], (key, old, saved_by_id[old['id']])
                evidence['expectedRetainedIds'] = [r['id'] for r in retained]
                evidence['observedOptional'] = {'crab': before['crab'] is not None,
                                               'shells': [r['module'] for r in before['toys'] if r['adjective2'] == 26]}
            print(json.dumps({'stage': 'temporary-before-refresh', 'runtime': runtime, **evidence}), flush=True)
            page.reload(wait_until='domcontentloaded')
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            evidence['startupArea'] = native(page, AREA)
            go(scene)
            evidence['after'] = observe(scene)
            if scene == 'South Seas':
                evidence['shipAfterRefresh'] = native(page, SOUTH_SEAS_INVENTORY)
                assert_south_seas_inventory(evidence['shipAfterRefresh'])
            if scene == 'Arabia':
                evidence['arabiaRestored'] = native(page, ARABIA)
                assert_arabia_inventory(evidence['arabiaRestored'])
                assert evidence['savedRows'] == 0, evidence
            if scene == 'Beach':
                evidence['beachRestored'] = native(page, BEACH_INVENTORY)
                assert_beach_inventory(evidence['beachRestored'])
                assert sorted(evidence['savedIds']) == sorted(evidence['expectedRetainedIds']), evidence
                for old in retained:
                    restored = [r for r in evidence['after']['toys'] if r['id'] == old['id']]
                    assert len(restored) == 1, (old, evidence)
                    for key in ['module', 'selector', 'properties', 'rect']:
                        assert restored[0][key] == saved_by_id[old['id']][key], (key, saved_by_id[old['id']], restored[0])
                # New entry owns one theme and optional crab/shell; retained
                # ordinary toys come only from the independently decoded rows.
                after = evidence['after']
                owners = {after['toy']['token']}
                if after['crab']:
                    owners.add(after['crab']['token'])
                shells = [r for r in after['toys'] if r['adjective2'] == 26]
                assert len(shells) <= 1, after
                owners.update(r['token'] for r in shells)
                assert len(after['toys']) == len(retained)+len(owners), evidence
            result.append(evidence)
            print(json.dumps({'stage': 'temporary-after-refresh', 'runtime': runtime, **evidence}), flush=True)
            go('Family Room')

        # Observe both rooms before reporting a failed assertion; do not reroll
        # an unsaveable South Seas insect to obtain a preferred random branch.
        assert all(r['scene'] == 'Beach' or r['savedRows'] == 0 and len(r['after']['toys']) == 1 for r in result), result
        assert not errors, errors
        request_close(page)
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'")
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()) and all(v == 0 for v in closed['watchers'].values()), closed
        assert closed['stack'] == {'frames': 0, 'bytes': 0}, closed
        assert closed['audio'] == {'interfaces': 0, 'comInitializations': 0} and closed['mixers'] == 0, closed
        assert closed['graphics']['ownedBitmaps'] == closed['graphics']['ownedBytes'] == 0, closed
        assert closed['windows'] == {'classes': 0, 'windows': 0}, closed
        assert all(closed['messages'][k] == 0 for k in ('windows', 'timers', 'queued')), closed
        assert not closed['messages']['faulted'] and not closed['messages']['scheduled'], closed
        assert closed['display']['windows'] == closed['display']['leases'] == 0 and closed['input']['disposed'], closed
        print(json.dumps({'stage': 'temporary-refresh-accepted', 'runtime': runtime, 'rooms': result, 'closed': closed, 'species': mode,
                          'resourceEvidence': installation.diagnostics() if installation is not None else None}), flush=True)
    finally:
        try:
            if species is not None:
                evidence = {'runtime': runtime, 'species': species, 'observations': observations,
                            'resourceEvidence': installation.diagnostics() if installation is not None else None}
                (ROOT / f'local/travel-temporary-{runtime}-beach{suffix}-observed.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
        finally:
            context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--scene', choices=['Arabia', 'South Seas', 'Beach'])
    parser.add_argument('--species', type=int, choices=[0, 1],
                        help='Original species resource installation; requires --scene Beach')
    args = parser.parse_args()
    if args.species is not None and args.scene != 'Beach':
        parser.error('--species requires --scene Beach')
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime,
                    [args.scene] if args.scene else ['Arabia', 'South Seas'], args.species)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
