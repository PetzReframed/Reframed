"""Back Yard exact fixtures, persistent stock, travel and abrupt refresh.

Published assets and isolated empty-roster profiles. No actor, weather, time or
RNG overrides. Optional native hosts and butterflies are observed, never forced.
"""
import argparse
import hashlib
import os
import sys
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
from tests.petz.native_species_installation import SpeciesInstallation

ROOT = Path(__file__).parents[2]
# Observe the original Host::Load call boundary; invoke the real InitToy once,
# with its original receiver/arguments. No actor, RNG, time or return is changed.
LOAD_CALL = 'toy(actor,0x2d8,0,receiver);'
LOAD_OBSERVER = r"""{
 const capture=actor.execution.field0?.module?.container==='Toyz/Stick.toy'&&text(receiver.field9)==='Back Yard';
 const sample=()=>{const s=actor.execution;return{id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],bounds:[s.field32bc,s.field32c0,s.field32c4,s.field32c8],rotation:[s.field31fc,s.field31f8,s.field3200],tilt:s.field3204};};
 const trace=capture?{before:sample()}:null;
 toy(actor,0x2d8,0,receiver);
 if(trace){trace.after=sample();(globalThis.backYardRestoreTrace??=[]).push(trace);}
}"""
STATE = r"""async(R,C,G,remember)=>{
 const{nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const{nativeBackYardTables}=await import('/petz/native-back-yard-construction.js');
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,t=nativeBackYardTables(a.field0.module),all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),rect=(p,o)=>{const b=h.bytes(p,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(i=>d.getInt32(i,true));};
 const row=p=>{const s=p.execution,parent=s.field3b64;return{token:h.token(p),id:s.field3694&65535,name:text(s.field3696),kind:nativeKitchenPropKind(s.field0),rva:s.field0?.rva??null,module:s.field0?.module?.container??null,registered:all.includes(p),inArea:parent===a,parentName:parent?.field32a?text(parent.field32a):null,film:!!s.field3c24,saveable:!!s.flag366a,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect:rect(p,0x140)};};
 const fixtures=[a.fieldc6c,a.fieldc70,a.fieldc74,a.fieldc78],lairs=Array.from({length:a.field684},(_,i)=>h.readPointer(a.field680,i*4)),ledges=Array.from({length:a.field65c},(_,i)=>h.readPointer(a.field658,i*4));
 if(remember)G.yardInventoryOwners={fixtures,permanent:[...lairs,...ledges,a.fieldcb0]};
 const host=a.fieldcb8.fieldc;
 return{tick:R.snapshot().tick,roster:w.global66aa04,mode:w.getShlGlobals().field278,canonical:a.field0===t.root,hostLinkCanonical:a.fieldcb8.field0===t.hostLink,forced:!!w.acceptNativeHostCharacterRolls,host:host?row(host):null,restoreTrace:G.backYardRestoreTrace??[],
 fixtures:fixtures.map(row),lairs:lairs.map(row),ledges:ledges.map(p=>({token:h.token(p),rva:p.field0.rva,rect:rect(p,12),flags:[h.bytes(p,0x28,1)[0],h.bytes(p,0x29,1)[0]],registered:all.includes(p)})),stimulus:row(a.fieldcb0),
 props:all.filter(p=>p.execution.field0?.module?.container==='Area/Back Yard.env').map(row),toys:all.filter(p=>p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row)};
}"""
RETIRED = r"""(R,C,G)=>{const h=R.owners.heap,alive=p=>{try{h.bytes(p);return true;}catch(e){if(!/has not been freed/.test(e.message))throw e;return false;}};return{temporary:G.yardInventoryOwners.fixtures.map(p=>!alive(p)),permanent:G.yardInventoryOwners.permanent.map(alive)};}"""


from tests.petz.native_manual_close import request_close

def validate(s, mode=2):
    assert s['roster'] == 0 and s['mode'] == mode and s['canonical'] and s['hostLinkCanonical'] and not s['forced'], s
    assert [p['rva'] for p in s['fixtures']] == [0x719c, 0x66d8, 0x66d8, 0x66d8], s
    assert all(p['registered'] and p['film'] for p in s['fixtures']), s
    assert all(p['inArea'] for p in s['fixtures'][1:]), s
    assert s['fixtures'][0]['parentName'] in ['Crib', 'Back Yard'], s
    assert len(s['props']) == (5 if mode == 1 else 7), s
    assert len({p['token'] for p in s['props']}) == (5 if mode == 1 else 7), s
    assert [p['rect'] for p in s['ledges']] == [[40,147,480,152],[881,79,912,95]], s
    assert [p['flags'] for p in s['ledges']] == [[1,1],[0,1]], s
    assert all(p['rva'] == 0x716c and not p['registered'] for p in s['ledges']), s
    assert [p['rect'] for p in s['lairs']] == ([] if mode == 1 else [[-50,700,-49,701],[1100,275,1101,276]]), s
    assert all(p['rva'] == 0x6e88 and p['inArea'] and p['registered'] for p in s['lairs']), s
    u=s['stimulus']
    assert u['rva'] == 0x6b8c and u['name'] == 'DistantDog' and u['properties'][0] == 5, s
    assert u['registered'] and not u['film'] and u['parentName'] == 'Crib', s
    assert {p['token'] for p in s['props']} == {p['token'] for p in s['fixtures']+s['lairs']+[u]}, s
    required=['Toyz/Watering Can.toy'] + ([] if mode == 0 else ['Toyz/Stick.toy'])
    for module in required:
        assert len([r for r in s['toys'] if r['module']==module]) == 1, s
    # The native timer can add a butterfly. Observe it without requiring one or
    # treating it as stock; no timer, RNG or owner is changed by this harness.
    for r in s['toys']:
        assert r['module'] in required or (r['module']=='Toyz/Flowers.toy' and r['selector']==1), r
    if s['host']:
        assert s['host']['registered'], s['host']
    return {r['module']:r for r in s['toys'] if r['module'] in required}


def saved_toys(checkpoint, host='Back Yard'):
    rows=checkpoint_option(checkpoint, f"Host {host}'s AlpoInfo") or b''
    assert len(rows)%0x2b4 == 0
    return [{'module':'Toyz/'+rows[o:o+260].split(b'\0')[0].decode('latin1').split('\\')[-1],
             'id':struct.unpack_from('<H',rows,o+0x20c)[0],
             'selector':struct.unpack_from('<i',rows,o+0x208)[0],
             'properties':list(struct.unpack_from('<37i',rows,o+0x220)),
             'rect':list(struct.unpack_from('<4i',rows,o+0x210))}
            for o in range(0,len(rows),0x2b4)]


def upgrade_expected(visit, initial=0):
    assert visit in (0, 1, 2) and initial in (0, 1)
    return {'mode': initial if visit == 0 else 2,
            'fill': [[initial, 0]] if visit == 0 else [[1-initial, 1]] if visit == 1 else [],
            'modules': ['Toyz/Watering Can.toy'] if visit == 0 and initial == 0 else ['Toyz/Stick.toy', 'Toyz/Watering Can.toy']}


def verify_upgrade_capture(capture, visit, minimum_tick, initial=0):
    from tests.petz.native_back_yard_checkpoint import decode_alpo_info, assert_saved_bijection
    expected=upgrade_expected(visit,initial)
    assert capture and capture['captured'] and capture['tick']>=minimum_tick,capture
    assert sorted(r['module'] for r in capture['stock'])==expected['modules'],capture
    value=checkpoint_option(capture['checkpoint'], "Host Back Yard's OnceOnly")
    assert value is not None and len(value)==4 and struct.unpack('<i',value)[0]==expected['mode'],value
    rows=decode_alpo_info(capture['checkpoint'],'Back Yard')
    assert_saved_bijection(rows,capture['stock'],capture['holes'])
    return rows


def upgrade_sources(source):
    from tests.petz.check_browser_native_back_yard_butterfly import checkpoint_observer
    from tests.petz.check_browser_native_family_mode_upgrade import ENSURE, TRACE, INIT_TRACE
    assert TRACE.count("text(host.field9)==='Family Room'")==1 and TRACE.count('familyModeRestore')==1
    assert INIT_TRACE.count(LOAD_CALL)==1
    trace=TRACE.replace("text(host.field9)==='Family Room'", "text(host.field9)==='Back Yard'").replace('familyModeRestore','yardModeRestore')
    init=INIT_TRACE.replace(LOAD_CALL,LOAD_OBSERVER)
    for old,new in ((ENSURE,trace),(LOAD_CALL,init)):
        assert source.count(old)==1,old
        source=source.replace(old,new)
    lifecycle=(ROOT/'web/petz/native-back-yard-lifecycle.js').read_text(encoding='utf-8')
    needle='function fillOnce(area,mode,explicit){return frame'
    assert lifecycle.count(needle)==1
    lifecycle=lifecycle.replace(needle,'function fillOnce(area,mode,explicit){(globalThis.__yardFill??=[]).push([mode,explicit]);return frame')
    return {'native-host-saved-objects.js':source,
            'native-back-yard-lifecycle.js':lifecycle,
            'browser-native-application.js':checkpoint_observer((ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8'))}


def verify_upgrade_restore(saved, state, traces):
    from tests.petz.check_browser_native_family_mode_upgrade import verify_restore
    # Reuse the original EnsureUniqueId calculation, comparing each loaded row
    # before InitToy. Only Stick's proven 3D projection may change its rectangle.
    detached=[dict(row) for row in state['toys']]
    for old in saved:
        if old['module']!='Toyz/Stick.toy':continue
        ids=[t for t in traces if t['module']==old['module'] and t['saved']==old['id']]
        assert len(ids)==1,ids
        assigned=ids[0]['assigned']
        projected=[t for t in state['restoreTrace'] if t['before']['id']==assigned]
        assert len(projected)==1,projected
        t=projected[0];assert t['before']['rect']==old['rect']
        b=t['after']['bounds'];expected=[*old['rect'][:2],old['rect'][0]+b[2]-b[0],old['rect'][1]+b[3]-b[1]]
        row=next(r for r in detached if r['module']==old['module'])
        assert t['after']['rect']==expected==row['rect'] and expected[2]>expected[0] and expected[3]>expected[1],t
        row['rect']=old['rect']
    verify_restore(saved,{'toys':detached,'restoreTrace':traces})


def run_upgrade(page,poll,tick,go,installation,runtime,out,served_counts,initial=0):
    from tests.petz.check_browser_native_snow_decoration import close_observed
    result={'status':'running','runtime':runtime,'initialSpecies':initial,'visits':[]}
    def save(stage=None):
        if stage is not None:result['stage']=stage
        result['servedCounts']=dict(served_counts)
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':result.get('stage'),'status':result['status'],'visits':len(result['visits'])}),flush=True)
    def record_closed(closed):result['closed']=closed;save()
    saved=None;previous_counts={name:0 for name in served_counts}
    save('upgrade-started')
    try:
        for visit in range(3):
            expected=upgrade_expected(visit,initial)
            if visit:
                save('before-reload-'+str(visit))
                installation.set_mode(2)
                page.reload(wait_until='domcontentloaded')
                page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
                poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            save('startup-ready-'+str(visit))
            actual='worker' if application_worker(page) else 'main'
            assert actual==runtime,actual
            if native(page,AREA)!='Back Yard':go('Back Yard')
            state=native(page,STATE,True);validate(state,expected['mode'])
            assert all(served_counts[name]>previous_counts[name] for name in served_counts),(served_counts,previous_counts)
            previous_counts=dict(served_counts)
            fill=native(page,'(R,C,G)=>G.__yardFill??[]')
            traces=native(page,'(R,C,G)=>G.yardModeRestore??[]')
            entry={'visit':visit,'actualRuntime':actual,'state':state,'fill':fill,'loadTrace':traces,'installation':installation.diagnostics()}
            result['visits'].append(entry);save('observed-visit-'+str(visit))
            assert fill==expected['fill'],entry
            if saved is not None:verify_upgrade_restore(saved,state,traces)
            save('waiting-checkpoint-'+str(visit))
            minimum=tick();deadline=time.monotonic()+30
            while True:
                capture=native(page,'(R,C,G)=>G.__yardCheckpoint??null')
                if capture and capture['captured'] and capture['tick']>=minimum:break
                assert time.monotonic()<deadline,('No fresh aligned checkpoint',capture)
                page.wait_for_timeout(100)
            entry['capture']=capture;save()
            (out/f'visit-{visit}-checkpoint.json').write_text(capture['checkpoint'],encoding='utf-8')
            poll('()=>true')  # Surface asynchronous page/worker errors before accepting captured rows.
            verify_upgrade_capture(capture,visit,minimum,initial)
            saved=saved_toys(capture['checkpoint']);entry['saved']=saved;save()
        assert all(n>=3 for n in served_counts.values()),served_counts
        poll('()=>true')
        save('before-close')
        close_observed(page,poll,record_closed)
        result['status']='passed';save('accepted')
    except BaseException as error:
        result.update(status='failed',error=repr(error));save();raise
    finally:
        if result.get('closed',{}).get('state')!='closed':
            try:close_observed(page,poll,record_closed)
            except BaseException as error:result.update(status='failed',closeError=repr(error));save()


def run(browser, origin, runtime, species=None, upgrade_out=None):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, service_workers='block')
    mode = 2 if species is None else species
    installation = SpeciesInstallation(context, origin, mode) if species is not None else None
    artifact = runtime if species is None else f'{runtime}-species{species}'
    source=(ROOT/'web/petz/native-host-saved-objects.js').read_text(encoding='utf-8')
    assert source.count(LOAD_CALL)==1
    served_counts={}
    if upgrade_out is not None:
        assert species in (0,1),'Upgrade scenario starts with a fresh single-species installation'
        for name,body in upgrade_sources(source).items():
            served_counts[name]=0
            def serve(route,request,name=name,body=body):
                served_counts[name]+=1
                route.fulfill(status=200,content_type='text/javascript',body=body)
            context.route('**/'+name,serve)
    else:
        context.route('**/native-host-saved-objects.js',lambda route:route.fulfill(
            status=200,content_type='text/javascript',body=source.replace(LOAD_CALL,LOAD_OBSERVER)))
    result = {'runtime': runtime, 'scope': f'empty-roster mode{mode} unforced Back Yard '+('entry/refresh' if species is not None else 'lifecycle')}
    try:
        if upgrade_out is not None:
            (upgrade_out/'startup.json').write_text(json.dumps({'stage':'before-public-start','runtime':runtime,'mode':mode}))
            print(json.dumps({'stage':'before-public-start','runtime':runtime,'mode':mode}),flush=True)
        page, errors, _poll, tick = start(context, origin, runtime)
        if upgrade_out is not None:
            (upgrade_out/'startup.json').write_text(json.dumps({'stage':'public-start-returned','runtime':runtime,'mode':mode,'servedCounts':served_counts}))
            print(json.dumps({'stage':'public-start-returned','servedCounts':served_counts}),flush=True)
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        if upgrade_out is not None:
            for worker in page.workers:
                worker.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
        page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}')
                if r.status >= 400 and r.url.split('?')[0].endswith('.js') else None)

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                snap = page.evaluate(SNAPSHOT)
                if snap['error'] or errors:
                    raise RuntimeError(snap['error'] or errors)
                alert = page.locator('dialog[role=alertdialog][open]')
                if alert.count():
                    alert.first.get_by_role('button').first.click()
                    continue
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out: ' + expression)

        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+n)
        assert ('worker' if application_worker(page) else 'main') == runtime

        def go(destination):
            current = native(page, AREA)
            print(json.dumps({'stage': 'yard-travel', 'runtime': runtime, 'from': current, 'to': destination}), flush=True)
            travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54',
                   0x3c90 if current == 'Adoption Center' else 0x3ca4, destination)
            wait(25)

        if upgrade_out is not None:
            return run_upgrade(page,poll,tick,go,installation,runtime,upgrade_out,served_counts,species)

        visits = []
        for _ in range(2 if species is None else 0):
            go('Back Yard')
            s = native(page, STATE, True)
            print(json.dumps({'stage': 'yard-entry', 'runtime': runtime, 'state': s}), flush=True)
            validate(s, mode)
            if visits:
                old=validate(visits[0], mode);current=validate(s, mode)
                for module in old:
                    for key in ('id','module','selector','properties','rect'):
                        assert current[module][key]==old[module][key], (module,key,s)
                assert [p['token'] for p in s['lairs']+s['ledges']+[s['stimulus']]] == [p['token'] for p in visits[0]['lairs']+visits[0]['ledges']+[visits[0]['stimulus']]], s
            visits.append(s)
            go('Family Room')
            retired = native(page, RETIRED)
            assert retired == {'temporary':[True]*4,'permanent':[True]*5}, retired
        result['visits'] = visits
        go('Back Yard')
        before = native(page, STATE, True)
        validate(before, mode)
        wait(30)
        before = native(page, STATE, True)
        validate(before, mode)
        checkpoint = page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        assert checkpoint
        (ROOT / f'local/yard-inventory-{artifact}-before-checkpoint.json').write_text(checkpoint, encoding='utf-8')
        saved=saved_toys(checkpoint)
        live={r['id']:r for r in before['toys'] if r['saveable']}
        assert {r['id'] for r in saved}==set(live), (saved,before)
        for r in saved:
            for key,value in r.items():
                assert live[r['id']][key]==value, (key,r,live)
        result['savedToys']=saved
        print(json.dumps({'stage': 'yard-before-refresh', 'runtime': runtime, 'state': before}), flush=True)
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        result['startupAreaAfterRefresh'] = native(page, AREA)
        if result['startupAreaAfterRefresh'] != 'Back Yard':
            go('Back Yard')
        after = native(page, STATE, True)
        print(json.dumps({'stage': 'yard-after-refresh', 'runtime': runtime, 'state': after}), flush=True)
        validate(after, mode)
        restored={r['id']:r for r in after['toys']}
        for r in saved:
            assert r['id'] in restored, (r,after)
            for key,value in r.items():
                if key=='rect' and r['module']=='Toyz/Stick.toy':
                    traces=[t for t in after['restoreTrace'] if t['before']['id']==r['id']]
                    assert len(traces)==1, after
                    trace=traces[0]
                    assert trace['before']['rect']==value, (r,trace)
                    # Original Init3D4ec320 chooses unsaved rotations, then
                    # PopScript/MoveFrameRect454b50 projects new right/bottom.
                    assert trace['after']['rect'][:2]==value[:2], (r,trace)
                    bounds=trace['after']['bounds']
                    expected=[*value[:2],value[0]+bounds[2]-bounds[0],value[1]+bounds[3]-bounds[1]]
                    assert expected[2]>expected[0] and expected[3]>expected[1], trace
                    assert trace['after']['rect']==expected==restored[r['id']]['rect'], (r,trace,after)
                else:
                    assert restored[r['id']][key]==value, (key,r,after)
        result['restored'] = after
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
        result['closed'] = closed
        if installation is not None: result['installation'] = installation.diagnostics()
        print(json.dumps({'stage': 'yard-inventory-accepted', **result}), flush=True)
    except Exception:
        if upgrade_out is not None and 'page' in locals():
            from tests.petz.check_browser_native_snow_decoration import close_observed
            path=upgrade_out/'evidence.json'
            failed=json.loads(path.read_text()) if path.exists() else {'status':'failed','error':'Startup or travel failed before upgrade workflow'}
            if failed.get('closed',{}).get('state')!='closed':
                def record_cleanup(closed):
                    failed['closed']=closed;path.write_text(json.dumps(failed,indent=2))
                try:close_observed(page,None,record_cleanup)
                except BaseException as cleanup_error:
                    failed.update(status='failed',closeError=repr(cleanup_error));path.write_text(json.dumps(failed,indent=2))
        if 'page' in locals():
            print(json.dumps({'stage': 'yard-inventory-failure', 'runtime': runtime, 'snapshot': page.evaluate(SNAPSHOT)}), flush=True)
            page.screenshot(path=str(ROOT / f'local/yard-inventory-{artifact}-failure.png'))
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--species', type=int, choices=[0, 1], help='Authentic single-species entry/refresh only; omit for full combined-mode lifecycle.')
    parser.add_argument('--upgrade-to-both',action='store_true')
    parser.add_argument('--evidence-prefix',help='Exclusive output directory, required for upgrade')
    args = parser.parse_args()
    upgrade_out=None
    if args.upgrade_to_both:
        assert args.species in (0,1) and args.evidence_prefix
        upgrade_out=ROOT/args.evidence_prefix;upgrade_out.mkdir(parents=True,exist_ok=False)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    proof=None
    if upgrade_out is not None:
        paths=[p for base in [ROOT/'web',ROOT/'build/resources/petz/native-application'] for p in base.rglob('*') if p.is_file()]+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))
        original=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'))
        paths += list((ROOT/'tests').rglob('*.js'))+list((ROOT/'tests').rglob('*.mjs'))+[original/'Petz 5.exe',original/'Resource/Area/Back Yard.env',original/'Resource/Toyz/Watering Can.toy',original/'Resource/Toyz/Stick.toy']
        hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
        proof={'before':hashes(),'served':{name:hashlib.sha256(body.encode()).hexdigest() for name,body in upgrade_sources((ROOT/'web/petz/native-host-saved-objects.js').read_text(encoding='utf-8')).items()}}
        (upgrade_out/'provenance.json').write_text(json.dumps(proof,indent=2))
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.species, upgrade_out)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        if proof is not None:
            proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
            (upgrade_out/'provenance.json').write_text(json.dumps(proof,indent=2))
            if proof['changedSource']:
                path=upgrade_out/'evidence.json';result=json.loads(path.read_text()) if path.exists() else {}
                result.update(status='failed',sourceError=proof['changedSource']);path.write_text(json.dumps(result,indent=2))
                raise AssertionError(proof['changedSource'])


if __name__ == '__main__':
    main()
