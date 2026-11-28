"""Check Salon content, shower input, reentry and refresh on the production page.

All travel and interaction use real mouse input. A passive world-dispatch
observer records first-seen toy placement and shower stages; it never changes
native fields, RNG or decisions. The empty adopted roster isolates room content.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
import struct
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_species_installation import SpeciesInstallation
from tests.petz.check_browser_native_family_mode_upgrade import close_game, FIELDS
from tests.petz.check_browser_native_back_yard_inventory import saved_toys
from tests.petz.check_browser_native_options import start

ROOT = Path(__file__).parents[2]
ORIGINAL = Path(os.environ.get('PETZ_GAME_DIR', '')) / 'Petz 5.exe'
TOYS = ['Toyz/Sponge.toy', 'Toyz/Towel.toy', 'Toyz/Wood Cat Brush.toy']
EXPECTED = Counter({'salonclosetcase': 1, 'salondoor': 2, 'salonweather': 2,
                    'saloncloudy': 1, 'salonhead': 1, 'salonsuds': 1,
                    'salonbubbles': 1, 'salonhandle': 1, 'salontub': 1})

OBSERVE = """(R,C,G)=>{
 const {world,heap}=R.owners,original=world.dispatchWorldSpriteUpdateTask;
 const names=new Set(['Toyz/Sponge.toy','Toyz/Towel.toy','Toyz/Wood Cat Brush.toy']);
 const seen=new WeakSet(),o=G.salonObservation={placements:[],stages:[],visits:0};
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){
  const area=world.global66a820;
  if(text(area.field32a)==='Salon'){
   const s=actor?.execution,module=s?.field0?.module?.container;
   if(s&&s.field3b64===area&&names.has(module)&&!seen.has(actor)){
    seen.add(actor);const rect=[s.field140,s.field144,s.field148,s.field14c];
    const read=(p,offset)=>{const b=heap.bytes(p,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
    const shell=world.getShlGlobals(),left=read(shell,0x2ac),right=read(shell,0x2b4),bottom=read(shell,0x2b8),map=area.fieldc28;
    const horizon=read(heap.readPointer(map,0x18),Math.trunc(Math.trunc((left+right)/2)/read(map,0x14))*4);
    o.placements.push({visit:o.visits,tick:R.snapshot().tick,phase,module,token:heap.token(actor),rect,point:[Math.trunc(((rect[0]+rect[2])|0)/2),Math.trunc(((rect[1]+rect[3])|0)/2)],placementScope:module==='Toyz/Wood Cat Brush.toy'?'startup-created; first observed on entry':'entry-created',fillBounds:module==='Toyz/Wood Cat Brush.toy'?null:[left+50,Math.max(bottom-250,horizon)+50,right-50,bottom-50]});
   }
   const sh=area.fieldc90;
   if(sh){const stage=sh.field8;if(o.stages.at(-1)?.stage!==stage)o.stages.push({tick:R.snapshot().tick,stage,on:sh.flag4});}
  }
  return yield*original.call(this,actor,receiver,phase,...args);
 };return true;
}"""

STATE = """async(R,C,G)=>{
 const {nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const {world,heap,manager}=R.owners,area=world.global66a820;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const row=a=>{const s=a.execution;return{token:heap.token(a),kind:nativeKitchenPropKind(s.field0),module:s.field0?.module?.container??null,name:text(s.field3696),id:s.field3694&65535,selector:s.field399c,saveable:!!s.flag366a,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),inArea:s.field3b64===area,rect:[s.field140,s.field144,s.field148,s.field14c],layer:s.field3b6c};};
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),current=all.filter(a=>a.execution.field3b64===area);
 const slots=[0xc6c,0xc70,0xc7c,0xc80,0xc84,0xc88,0xc8c].map(offset=>({offset,...row(area['field'+offset.toString(16)])}));
 const sh=area.fieldc90,parts=[sh.fieldc,sh.field10,sh.field14,sh.field18,sh.field1c];
 const fixtures=current.filter(a=>nativeKitchenPropKind(a.execution.field0)?.startsWith('salon'));
 const toys=current.filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/'));
 const previous=G.salonTemporary??null;
 G.salonTemporary=[...slots.map(s=>area['field'+s.offset.toString(16)]),...parts];
 const ledge=heap.readPointer(area.field658,area.field664*4);
 const shell=world.getShlGlobals(),ledgeBytes=heap.bytes(ledge,12,16),ledgeData=new DataView(ledgeBytes.buffer,ledgeBytes.byteOffset,16),shellBytes=heap.bytes(shell,0x2ac,16),shellData=new DataView(shellBytes.buffer,shellBytes.byteOffset,16);
 return{tick:R.snapshot().tick,area:text(area.field32a),mode:shell.field278,roster:world.global66aa04,slots,parts:parts.map(row),fixtures:fixtures.map(row),toys:toys.map(row),unused:[area.fieldc74,area.fieldc78].map(x=>x===null||x===0),
  closet:{...row(world.global66ab98),cells:world.global66ab98.execution.field3d00.field4},
  ledge:{index:area.field664,rect:[0,4,8,12].map(o=>ledgeData.getInt32(o,true))},
  shellRect:[0,4,8,12].map(o=>shellData.getInt32(o,true)),
  shower:{on:sh.flag4,stage:sh.field8},observation:G.salonObservation,
  previousTemporaryStillRegistered:previous?previous.filter(a=>all.includes(a)).length:null,
  runtime:R.snapshot()};
}"""
EXIT_STATE = """(R,C,G)=>{
 const {manager}=R.owners,all=manager.actors.slice(0,manager.actorCount);
 return{temporaryStillRegistered:G.salonTemporary.filter(a=>all.includes(a)).length,runtime:R.snapshot()};
}"""


from tests.petz.native_manual_close import request_close

def assert_inventory(state, mode=2):
    assert state['area'] == 'Salon' and state['roster'] == 0, state
    assert state['mode'] == mode, state
    assert Counter(row['kind'] for row in state['fixtures']) == EXPECTED, state
    assert Counter(row['module'] for row in state['toys']) == Counter(TOYS[:2] if mode == 1 else TOYS), state
    assert len(state['slots']) == 7 and len(state['parts']) == 5
    assert [row['module'] for row in state['slots'][:2]] == TOYS[:2], state
    assert [row['kind'] for row in state['slots'][2:]] == ['salondoor', 'salondoor', 'salonweather', 'salonweather', 'saloncloudy'], state
    assert [row['kind'] for row in state['parts']] == ['salonhead', 'salonsuds', 'salonbubbles', 'salonhandle', 'salontub'], state
    assert all(row['inArea'] for row in state['slots'] + state['parts']), state
    assert state['unused'] == [True, True], state
    assert state['closet']['inArea'] and state['closet']['cells'] == 15, state
    assert state['ledge']['rect'] == [110, 385, 400, 405], state
    assert len(set(row['token'] for row in state['slots'] + state['parts'])) == 12, state
    assert state['runtime']['stack'] == {'frames': 0, 'bytes': 0}, state
    assert state['runtime']['display']['leases'] == 0 and state['runtime']['intro']['paints'] == 0, state
    for placement in state['observation']['placements']:
        # Brush first-fill runs during startup, before final client geometry.
        # Its later first-dispatch position cannot establish that earlier box.
        if placement['fillBounds'] is None: continue
        x, y = placement['point']; left, top, right, bottom = placement['fillBounds']
        assert left <= x < right and top <= y < bottom, placement


def run(browser, origin, runtime, inspect=None):
    original_hash = hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
        page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}') if r.status >= 400 and not r.url.endswith('/favicon.ico') else None)
        def poll(expression, arg=None, timeout=300, where='page'):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                status = page.evaluate(SNAPSHOT)
                if status['error'] or errors:
                    print(json.dumps({'stage': 'room-inventory-failure', 'status': status, 'errors': errors}), flush=True)
                    raise RuntimeError(status['error'] or str(errors))
                if (native(page, expression, arg) if where == 'native' else page.evaluate(expression, arg)): return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout': expression, 'status': page.evaluate(SNAPSHOT)})
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main') == runtime
        assert native(page, AREA) == 'Adoption Center'
        native(page, OBSERVE)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        native(page, '(R,C,G)=>++G.salonObservation.visits')
        entry = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Salon')
        first = native(page, STATE); print(json.dumps({'stage': 'salon-first-entry', 'state': first}), flush=True)
        assert_inventory(first)
        if inspect is not None: inspect(page, first)
        placements = first['observation']['placements']
        assert Counter(p['module'] for p in placements) == Counter(TOYS), placements
        assert first['shower'] == {'on': 0, 'stage': 0}, first
        def click_shower():
            point = native(page, POINT, [150, 150])
            page.mouse.move(point['x'], point['y']); page.mouse.down()
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + 2)
            page.mouse.up()
        click_shower()
        poll('R=>{const s=R.owners.world.global66a820.fieldc90;return s.flag4===1&&s.field8===4;}', where='native')
        on = native(page, '(R,C,G)=>({tick:R.snapshot().tick,on:R.owners.world.global66a820.fieldc90.flag4,stage:R.owners.world.global66a820.fieldc90.field8,stages:G.salonObservation.stages})')
        page.screenshot(path=str(ROOT / f'local/browser-salon-{runtime}-on.png'))
        click_shower()
        poll('R=>{const s=R.owners.world.global66a820.fieldc90;return s.flag4===0&&s.field8===0;}', where='native')
        off = native(page, '(R,C,G)=>({tick:R.snapshot().tick,on:R.owners.world.global66a820.fieldc90.flag4,stage:R.owners.world.global66a820.fieldc90.field8,stages:G.salonObservation.stages})')
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
        exited = native(page, EXIT_STATE)
        assert exited['temporaryStillRegistered'] == 0, exited
        native(page, '(R,C,G)=>++G.salonObservation.visits')
        reentry = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Salon')
        second = native(page, STATE); assert_inventory(second)
        assert second['closet']['token'] == first['closet']['token'], second
        assert second['previousTemporaryStillRegistered'] == 0, second
        assert second['shower'] == {'on': 0, 'stage': 0}, second
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+30)
        before_refresh = native(page, STATE)
        assert all(row['saveable'] for row in before_refresh['slots'][:2]), before_refresh
        stored = page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        assert stored
        (ROOT / f'local/salon-inventory-{runtime}-before-checkpoint.json').write_text(stored, encoding='utf-8')
        saved = checkpoint_option(stored, "Host Salon's AlpoInfo")
        assert saved is not None and len(saved) % 0x2b4 == 0
        saved_modules = ['Toyz/'+saved[o:o+260].split(b'\0')[0].decode('latin1').split('\\')[-1]
                         for o in range(0, len(saved), 0x2b4)]
        print(json.dumps({'stage': 'salon-before-refresh', 'toys': before_refresh['toys'], 'savedModules': saved_modules}), flush=True)
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        startup_area = native(page, AREA)
        native(page, OBSERVE)
        native(page, '(R,C,G)=>++G.salonObservation.visits')
        if startup_area != 'Salon':
            travel(page, poll, tick, 'global66aacc' if startup_area == 'Adoption Center' else 'global66ab54',
                   0x3c90 if startup_area == 'Adoption Center' else 0x3ca4, 'Salon')
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+30)
        restored = native(page, STATE)
        print(json.dumps({'stage': 'salon-after-refresh', 'state': restored}), flush=True)
        assert_inventory(restored)
        assert saved_modules == ['Toyz/Wood Cat Brush.toy'], saved_modules
        before_brush = next(r for r in before_refresh['toys'] if r['module'] == TOYS[2])
        restored_brush = next(r for r in restored['toys'] if r['module'] == TOYS[2])
        for key in ['id', 'selector', 'properties', 'rect']:
            assert restored_brush[key] == before_brush[key], (key, before_brush, restored_brush)
        assert not errors, errors
        assert hashlib.sha256(ORIGINAL.read_bytes()).hexdigest() == original_hash
        screenshot = ROOT / f'local/browser-salon-{runtime}.png'; page.screenshot(path=str(screenshot))
        result = {'runtime': runtime, 'entry': entry, 'first': first, 'showerOn': on, 'showerOff': off,
                  'exit': exited, 'reentry': reentry, 'second': second, 'restored': restored,
                  'startupAreaAfterRefresh': startup_area, 'savedModules': saved_modules,
                  'originalHash': original_hash, 'screenshot': str(screenshot)}
        request_close(page)
        confirmation = page.locator('dialog[role=alertdialog][open]')
        confirmation.get_by_role('button', name='Yes', exact=True).click(timeout=60000)
        print(json.dumps({'stage': 'salon-close-confirmed', 'snapshot': page.evaluate(SNAPSHOT)}), flush=True)
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=60)
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()) and all(v == 0 for v in closed['watchers'].values()), closed
        assert closed['stack'] == {'frames': 0, 'bytes': 0}, closed
        assert closed['audio'] == {'interfaces': 0, 'comInitializations': 0} and closed['mixers'] == 0, closed
        assert closed['graphics']['ownedBitmaps'] == closed['graphics']['ownedBytes'] == 0, closed
        assert closed['windows'] == {'classes': 0, 'windows': 0}, closed
        assert all(closed['messages'][k] == 0 for k in ('windows', 'timers', 'queued')), closed
        assert not closed['messages']['faulted'] and not closed['messages']['scheduled'], closed
        assert closed['display']['windows'] == closed['display']['leases'] == 0 and closed['input']['disposed'], closed
        result['closed'] = closed
        print(json.dumps({'stage': 'salon-inventory-accepted', 'result': result}), flush=True)
        return result
    finally:
        context.close()


def run_species(browser, origin, runtime, species):
    """Entry and same-installation refresh only; mode2 owns interaction coverage."""
    context = browser.new_context(viewport={'width':1200,'height':900}, service_workers='block')
    installation = SpeciesInstallation(context, origin, species)
    artifact = f'{runtime}-species{species}'
    original_hash = hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime

        def enter():
            native(page, OBSERVE)
            current = native(page, AREA)
            if current != 'Salon':
                travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54',
                       0x3c90 if current == 'Adoption Center' else 0x3ca4, 'Salon')
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+30)
            state = native(page, STATE)
            print(json.dumps({'stage':'salon-species-observed','runtime':runtime,'species':species,'state':state}), flush=True)
            assert_inventory(state, species)
            assert state['shower'] == {'on':0,'stage':0}, state
            return state

        before = enter()
        until = time.monotonic()+30
        while True:
            checkpoint = page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            before = native(page, STATE)
            saved = saved_toys(checkpoint, 'Salon') if checkpoint else []
            live = [{k:r[k] for k in FIELDS} for r in before['toys'] if r['module']==TOYS[2]]
            # Dogz has no persistent stock; empty HostSave deletes both keys.
            marker = checkpoint_option(checkpoint, "Host Salon's OnceOnly") if checkpoint else None
            if marker and struct.unpack('<i', marker)[0] == species and saved == live:
                break
            assert time.monotonic() < until, (saved, live)
            page.wait_for_timeout(100)
        assert len(saved) == (0 if species == 1 else 1), saved
        if species == 1:
            assert checkpoint_option(checkpoint, "Host Salon's ListSize") is None
            assert checkpoint_option(checkpoint, "Host Salon's AlpoInfo") is None
        (ROOT/f'local/salon-inventory-{artifact}-before-checkpoint.json').write_text(checkpoint, encoding='utf-8')
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        after = enter()
        restored = [{k:r[k] for k in FIELDS} for r in after['toys'] if r['module']==TOYS[2]]
        assert restored == saved, (saved, restored)
        closed = close_game(page, poll)
        assert not errors and hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()==original_hash, errors
        print(json.dumps({'stage':'salon-species-accepted','runtime':runtime,'species':species,
                          'before':before,'saved':saved,'after':after,'closed':closed,
                          'installation':installation.diagnostics(),'originalHash':original_hash}), flush=True)
    finally:
        context.close()


def salon_upgrade_loader():
    # Same original EnsureUniqueID/InitToy calls as Family upgrades, filtered to
    # this Host. Capture both sides of InitToy to distinguish load from geometry.
    from tests.petz.check_browser_native_family_mode_upgrade import observed_loader, INIT, INIT_TRACE
    source=observed_loader().decode('utf-8')
    guard="text(host.field9)==='Family Room'"
    assert source.count(guard)==1
    source=source.replace(guard,"text(host.field9)==='Salon'")
    before=INIT_TRACE[:INIT_TRACE.index(INIT)].strip()
    assert source.count(INIT)==1
    source=source.replace(INIT,INIT+before.replace('modeTrace.beforeInit','modeTrace.afterInit'))
    return source.encode('utf-8')


def run_upgrade(browser, origin, runtime, species):
    """Authentic installation upgrade; no shower/contact or mode-field writes."""
    prefix = f'salon-upgrade-{runtime}-from{species}'
    attempt = 1
    while (ROOT/'local'/f'{prefix}-attempt{attempt}').exists(): attempt += 1
    out = ROOT/'local'/f'{prefix}-attempt{attempt}'; out.mkdir(parents=True)
    def hashes():
        paths = sorted((ROOT/'web').rglob('*.js')) + [Path(__file__), ROOT/'tests/petz/native_species_installation.py', ROOT/'tests/petz/check_browser_native_family_mode_upgrade.py',
            ORIGINAL, ORIGINAL.parent/'Resource/Area/Salon.env', ORIGINAL.parent/'Resource/Toyz/Wood Cat Brush.toy']
        return {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    initial_hashes = hashes()
    observer=salon_upgrade_loader()
    result = {'runtime':runtime,'initialMode':species,'stages':[],'sourceBefore':initial_hashes,
              'servedHostLoadObserverSha256':hashlib.sha256(observer).hexdigest(),'observerRequests':0}
    def save(stage, **values):
        result['stages'].append({'stage':stage,**values})
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'artifact':str(out),**values}),flush=True)
    context = browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    installation = SpeciesInstallation(context,origin,species)
    def serve_loader(route):
        result['observerRequests']+=1
        route.fulfill(status=200,content_type='text/javascript',body=observer)
    context.route('**/native-host-saved-objects.js',serve_loader)
    from tests.petz.check_browser_native_family_mode_upgrade import verify_restore
    def verify(saved):
        state=native(page,STATE)
        state['restoreTrace']=native(page,'(R,C,G)=>G.familyModeRestore??[]')
        save('restore-trace',saved=saved,state=state)
        verify_restore(saved,state)
        for trace in state['restoreTrace']:
            assert trace['afterInit']==trace['beforeInit'],trace

    try:
        save('provenance')
        page,errors,poll,tick = start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        def observe(mode, label):
            native(page,OBSERVE)
            area = native(page,AREA)
            if area != 'Salon':
                travel(page,poll,tick,'global66aacc' if area=='Adoption Center' else 'global66ab54',
                       0x3c90 if area=='Adoption Center' else 0x3ca4,'Salon')
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+30)
            state=native(page,STATE); save(label+'-inventory',state=state)
            assert_inventory(state,mode)
            assert state['shower']=={'on':0,'stage':0},state
            deadline=time.monotonic()+30
            while True:
                checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
                state=native(page,STATE)
                rows=saved_toys(checkpoint,'Salon') if checkpoint else []
                live=[{k:r[k] for k in FIELDS} for r in state['toys'] if r['module']==TOYS[2]]
                marker=checkpoint_option(checkpoint,"Host Salon's OnceOnly") if checkpoint else None
                if marker and struct.unpack('<i',marker)[0]==mode and rows==live: break
                if time.monotonic()>=deadline:
                    save(label+'-checkpoint-timeout',state=state,saved=rows,live=live,marker=list(marker) if marker else None)
                    raise AssertionError('No exact ordinary Salon checkpoint within30seconds')
                page.wait_for_timeout(100)
            (out/(label+'-checkpoint.json')).write_text(checkpoint,encoding='utf-8')
            save(label+'-checkpoint',state=state,saved=rows,onceOnly=struct.unpack('<i',marker)[0])
            assert len(rows)==(0 if mode==1 else 1),rows
            assert all(row['module']==TOYS[2] for row in rows),rows
            if mode==1:
                assert checkpoint_option(checkpoint,"Host Salon's ListSize") is None
                assert checkpoint_option(checkpoint,"Host Salon's AlpoInfo") is None
            return rows
        def reload():
            page.reload(wait_until='domcontentloaded')
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        before=observe(species,'initial')
        installation.set_mode(2);reload()
        upgraded=observe(2,'upgraded')
        if species==0: verify(before)
        else: assert before==[] and len(upgraded)==1,(before,upgraded)
        reload();unchanged=observe(2,'unchanged-both')
        verify(upgraded)
        assert result['observerRequests']>=3,'HostLoad observer missing from a fresh runtime'
        closed=close_game(page,poll);save('native-close',closed=closed)
        assert not errors,errors
        assert hashes()==initial_hashes,'Source/original bytes changed during acceptance'
        result['accepted']=True;save('salon-upgrade-accepted')
    finally:
        context.close()
        result['sourceAfter']=hashes();result['changedSource']=[p for p,h in initial_hashes.items() if result['sourceAfter'].get(p)!=h]
        result['installation']=installation.diagnostics();result['browserContextClosed']=True
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')


def main():
    if not os.environ.get('PETZ_GAME_DIR'):
        raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--upgrade-from', type=int, choices=[0,1], help='Authentic single-species to Both upgrade plus unchanged Both refresh.')
    group.add_argument('--species', type=int, choices=[0,1], help='Authentic single-species entry/refresh only; omit for combined-mode shower/reentry coverage.')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                origin = f'http://127.0.0.1:{server.server_port}'
                if args.upgrade_from is not None:
                    run_upgrade(browser, origin, args.runtime, args.upgrade_from)
                elif args.species is None:
                    run(browser, origin, args.runtime)
                else:
                    run_species(browser, origin, args.runtime, args.species)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__': main()
