"""Explicit SELECTED GoalDigUpSprite browser checkpoint fixture, not natural gameplay.
Two distinct selected goals across fresh runtimes: initial creation, then the restored Hole.
Each is inserted once while publicly paused and observed for 900 updates / 90 seconds.
Ordinary Plan21/action274 thereafter; no reinsertion or position/trait/RNG/time edits.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_scene_soak import Session,build_session_pets
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_back_yard_butterfly import checkpoint_observer as base_checkpoint_observer
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_back_yard_hole_checkpoint import start_reloaded_session,accept_capture
from tests.petz.native_application_context import native,application_worker
ROOT=Path(__file__).resolve().parents[2]
TRACE="(R,C,G)=>G.__yardCheckpoint??null"
LOAD_TRACE="(R,C,G)=>G.__yardHoleLoads??[]"
SELECTED_FIXTURE='/tests/petz/native-back-yard-selected-dig-fixture.js'
BUDGET={'updates':900,'wallSeconds':90}

def checkpoint_observer(source):
    source=base_checkpoint_observer(source)
    old='captured:true,committed,...rows,checkpoint:'
    assert source.count(old)==1
    source=source.replace(old,'captured:true,committed,...rows,selected:globalThis.__yardSelectedObserve?.()??null,storageKey:storageNamespace+\":world-checkpoint.v1\",checkpoint:')
    boundary='function idleCheckpoint(){'
    assert source.count(boundary)==1
    return source.replace(boundary,boundary+"if(state==='initialized'&&!heap.stackDiagnostics().frames)globalThis.__yardSelectedRecord?.();")

def debug(session,label):
    page=session.page;menu(page,'^Debug Options')
    panel=page.locator('[data-browser-options="debug"]');panel.wait_for(state='visible',timeout=60000)
    session.poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
    panel.get_by_role('button',name=label,exact=True).click()
    session.poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
    panel.get_by_role('button',name='Close window',exact=True).click();panel.wait_for(state='detached')
    assert native(page,'R=>R.debugOptions.status().paused')==(label=='Pause')

def close_case(session):
    probe="R=>{const {world,heap}=R.owners,k=world.global66ab54;return {open:k.execution.field3c60,rect:Array.from(new Int32Array(heap.bytes(k,0x3c74+5*16,16).slice().buffer))};}"
    before=native(session.page,probe)
    if before['open']:
        r=before['rect'];session.move((r[0]+r[2])/2,(r[1]+r[3])/2)
        session.page.mouse.down();session.wait(3);session.page.mouse.up();session.wait(3)
    after=native(session.page,probe);assert after['open']==0,after
    return {'before':before,'after':after}

def public_clear_floor_setup(session,id,evidence=None,on_progress=None):
    read=lambda:native(session.page,'(R,C,G,id)=>C.setupState(R,id)',id,fixtures=SELECTED_FIXTURE)
    result=evidence if evidence is not None else {}
    result['before']=read();result['pickupAttempts']=[];close_case(session)
    case=read()['case']
    if case['rect'][0]<600:
        h=case['handle'];session.move((h[0]+h[2])/2,(h[1]+h[3])/2)
        session.page.mouse.down();session.wait(3)
        assert read()['case']['held'],read()
        session.move((h[0]+h[2])/2+700-case['rect'][0],(h[1]+h[3])/2,steps=20,ticks=4)
        session.page.mouse.up();session.rest();session.wait(4)
    result['caseMoved']=read();assert result['caseMoved']['case']['rect'][0]>=600,result
    held=None
    for attempt in range(8):
        observation={'attempt':attempt+1,'before':read()}
        point=native(session.page,'(R,C,G,id)=>C.liftPoint(R,id)',id,fixtures=SELECTED_FIXTURE)
        observation['point']=point
        if point and not point.get('missing'):
            session.page.mouse.move(point['x'],point['y']);session.page.mouse.down(button='right');session.wait(3)
            observation['after']=read();result['pickupAttempts'].append(observation)
            if on_progress:on_progress()
            if observation['after']['pet']['held']:held=observation['after'];break
            session.page.mouse.up(button='right')
        else:
            result['pickupAttempts'].append(observation)
            if on_progress:on_progress()
        session.rest();session.wait(4)
    assert held is not None,{'pickupFailed':read()}
    try:
        center=held['pet']['center'];old=session.to_page(*center);new=session.to_page(280,430)
        session.page.mouse.move(point['x']+new[0]-old[0],point['y']+new[1]-old[1],steps=12);session.wait(5)
        result['held']=read()
    finally:session.page.mouse.up(button='right')
    until=time.monotonic()+40;seen_fall=False
    while time.monotonic()<until:
        session.check();row=read();seen_fall|=row['pet']['state']==10
        if not row['pet']['held'] and row['pet']['state'] not in (9,10,13,15,16,47,48,49):break
        session.page.wait_for_timeout(50)
    result['landed']=row;result['observedFallState']=seen_fall
    assert not row['pet']['held'] and row['pet']['state'] not in (9,10,13,15,16,47,48,49),row
    assert row['pet']['inArea'] and row['pet']['caseSide']==0 and row['digPointFloor']<=400,row
    assert row['pet']['center'][1]>=row['pet']['floor'],row
    return result

def accept_defaults(loads):
    for row in loads:
        assert row['canonical'] and row['id']>=2000,row
        assert [row['properties'][i] for i in (0,2,6,7,8,9,25)]==[4,16,1,-1,-1,0,60],row
        assert row['filmPath'] in ('\\Art\\Sprites\\Hole\\Hole_D1.spr','\\Art\\Sprites\\Hole\\Hole_G1.spr','\\Art\\Sprites\\Hole\\Hole_S1.spr'),row
        assert row['frame']==0 and row['depthFrames']>0,row
        r=row['rect'];assert r[2]>r[0] and r[3]>r[1],row


def load_observer(source):
    old="use('makeNativeHostSavedHole',(a,p)=>{if(a.field0===NATIVE_AREA_TABLES.root||a.field0===NATIVE_AREA_TABLES.crib)return null;return createNativeSpriteHole(world).makeHoleHere(a,p);},area,point);"
    assert source.count(old)==1 and '__yardHoleLoads' not in source
    new='const restored='+old+"if(text(heap.bytes(area,0x32a,260))==='Back Yard'){const s=restored?.execution;(globalThis.__yardHoleLoads??=[]).push({point:[x,y],canonical:!!s&&yardIsNativeHoleTable(s.field0),id:s?s.field3694&65535:null,properties:s?Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]):[],rect:s?[s.field140,s.field144,s.field148,s.field14c]:null,filmPath:s?text(s.field3c24.field148.name):null,frame:s?s.field3c24.field112:null,depthFrames:s?s.field3c78:null});}"
    return "import {isNativeHoleTable as yardIsNativeHoleTable} from './native-sprite-hole.js';\n"+source.replace(old,new)

def run(browser,origin,out,proof,runtime,controlled_target=False,pet=None):
    # pet: the file name of the built male dog, which the session imports.
    result={'status':'running','limitations':['Pet-held stock may leave Area-owned stock rows; this strict scenario then fails acceptance with raw evidence, not a game-bug diagnosis.'],'setup':('Explicit canonical MakeHoleHere at [150,400], then selected GoalDigUpSprite target; not natural target creation' if controlled_target else 'Explicit selected GoalDigUpSprite; not an unforced/public natural dig'),'budget':{**BUDGET,'speed':'default'},'samples':[]};s=None;closed=False
    def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str))
    try:
        print(json.dumps({'stage':'session-start','runtime':runtime}),flush=True)
        s=Session(browser,origin,runtime,[pet],lambda line:print(line,flush=True))
        assert s.runtime==runtime;s.admit_all(1);s.rest();s.go('Back Yard');s.rest()
        print(json.dumps({'stage':'back-yard-ready','runtime':runtime}),flush=True)
        result['entry']=s.state();assert any(p['inCurrentArea'] and p['adopted'] for p in result['entry']['pets']),result['entry']
        result['speed']=native(s.page,'R=>R.gameSpeed.rate')
        assert result['speed']==1,result['speed']
        result['case']=close_case(s);s.rest()
        if controlled_target:
            setup_pet=next(p for p in s.state()['pets'] if p['adopted'] and p['inCurrentArea'])
            result['publicSetup']={};public_clear_floor_setup(s,setup_pet['id'],result['publicSetup'],save);save()
        debug(s,'Pause');pausedTick=s.tick()
        selected=[p for p in s.state()['pets'] if p['adopted'] and p['inCurrentArea']]
        assert len(selected)==1,selected
        result['selection']=native(s.page,'(R,C,G,a)=>a.controlled?C.selectControlledOnce(R,G,a.id):C.selectOnce(R,G,a.id)',{'id':selected[0]['id'],'controlled':controlled_target},fixtures=SELECTED_FIXTURE)
        assert s.tick()==pausedTick and result['selection']['insertions']==1,result
        debug(s,'Resume')
        began=time.monotonic();start=result['selection']['tick'];capture=None
        result['seenPlan21']=False;result['seenAction274']=False
        while s.tick()-start<BUDGET['updates'] and time.monotonic()-began<BUDGET['wallSeconds']:
            s.check();current=native(s.page,TRACE)
            trace=native(s.page,'(R,C,G)=>G.__yardSelectedTrace??[]')
            result['trace']=trace
            result['seenPlan21'] |= any(o.get('plan')==21 for o in trace)
            digs=[o for o in trace if o.get('plan')==21 and o.get('requestedAction')==274 and o.get('goal')==result['selection']['dig']]
            result['seenAction274'] |= bool(digs)
            if digs:result['digExecution']=digs[0]
            if current and current['tick']>=start:
                result['latestCapture']=current
                observed=current.get('selected') or {}
                result['seenPlan21'] |= observed.get('plan')==21
                result['seenAction274'] |= observed.get('plan')==21 and observed.get('requestedAction')==274 and observed.get('goal')==result['selection']['dig']
                if observed.get('plan')==21 and observed.get('requestedAction')==274:result['digExecution']=observed
                if result['seenPlan21'] and result['seenAction274'] and any(h['properties'][8]>=3 for h in current['holes']):
                    capture=current;break
            if not result['samples'] or s.tick()-result['samples'][-1]['tick']>=250:
                result['samples'].append({'tick':s.tick(),'pets':s.state()['pets'],'holeCount':len(current['holes']) if current else None});save()
            s.page.wait_for_timeout(100)
        result['updates']=s.tick()-start;result['seconds']=time.monotonic()-began
        if capture is None:
            result['status']='incomplete';result['reason']='One selected dig did not reach Plan21/action274 and a depth>=3 Hole within the fixed window'
            if result.get('latestCapture'):accept_capture(result['latestCapture'],out,'incomplete-final')
        else:
            assert result['updates']<=BUDGET['updates'] and result['seconds']<BUDGET['wallSeconds'],result
            # Freeze ordinary simulation through the real public Debug control before
            # choosing the durable generation used by the abrupt reload oracle.
            debug(s,'Pause');result['pausedBeforeRefreshTick']=s.tick()
            capture=native(s.page,TRACE)
            assert capture and any(h['properties'][8]>=3 for h in capture['holes']),capture
            durable=s.page.evaluate('key=>localStorage.getItem(key)',capture['storageKey'])
            assert durable==capture['checkpoint'],'Paused observer and page durable generation differ'
            result['beforeRefreshDurableSha256']=hashlib.sha256(durable.encode('utf-8')).hexdigest()
            s.page.screenshot(path=str(out/'dig-before-refresh.png'))
            assert s.tick()==result['pausedBeforeRefreshTick']
            assert s.page.evaluate('key=>localStorage.getItem(key)',capture['storageKey'])==durable
            print(json.dumps({'stage':'dig-saved','tick':capture['tick']}),flush=True)
            result['beforeRefresh']=capture;result['saved']=accept_capture(capture,out,'before-refresh');save()
            s.page.reload(wait_until='domcontentloaded');s.limited=False
            s.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            result['reloadIntro']=start_reloaded_session(s)
            assert bool(application_worker(s.page))==(runtime=='worker')
            if s.state()['area']!='Back Yard':s.go('Back Yard')
            until=time.monotonic()+30;restored=None
            while time.monotonic()<until:
                s.check();restored=native(s.page,TRACE)
                if restored and restored['holes']:break
                s.page.wait_for_timeout(100)
            result['afterRefresh']=restored;result['loads']=native(s.page,LOAD_TRACE);save()
            accept_capture(restored,out,'after-refresh')
            holes=capture['holes'];loads=result['loads']
            assert len(loads)==len(holes)==len(restored['holes']),(holes,loads,restored)
            points=sorted([[int((h['rect'][0]+h['rect'][2])/2),int((h['rect'][1]+h['rect'][3])/2)] for h in holes])
            assert sorted(t['point'] for t in loads)==points,(loads,points)
            accept_defaults(loads)
            assert sorted(t['id'] for t in loads)==sorted(h['id'] for h in restored['holes']),restored
            # IDs are allocated again: numerical reuse is valid in a fresh runtime.
            for old in capture['stock']:
                new=next(r for r in restored['stock'] if r['module']==old['module'])
                for key in ('rawPath','name','id','selector','properties'):assert new[key]==old[key],(key,old,new)
            s.page.screenshot(path=str(out/'reconstructed-hole.png'))
            result['persistenceAccepted']=True;save()
            print(json.dumps({'stage':'restored-persistence-passed','runtime':runtime}),flush=True)
            # A second, explicitly selected goal in the fresh runtime exercises the restored
            # canonical target. This is not public discovery or autonomous goal selection.
            s.admit_all(1);close_case(s)
            pet=next(p for p in s.state()['pets'] if p['adopted'] and p['inCurrentArea'])
            if controlled_target:
                result['restoredPublicSetup']={};public_clear_floor_setup(s,pet['id'],result['restoredPublicSetup'],save);save()
            debug(s,'Pause')
            target=loads[0]['id']
            result['restoredCompatibility']=native(s.page,'(R,C,G,a)=>C.setupState(R,a.id,a.target)',{'id':pet['id'],'target':target},fixtures=SELECTED_FIXTURE)
            assert result['restoredCompatibility']['pet']['caseSide']==result['restoredCompatibility']['target']['caseSide']
            result['restoredSelection']=native(s.page,'(R,C,G,a)=>C.selectOnce(R,G,a.id,a.target)',{'id':pet['id'],'target':target},fixtures=SELECTED_FIXTURE)
            debug(s,'Resume');began=time.monotonic();start=result['restoredSelection']['tick'];interacted=None
            while s.tick()-start<BUDGET['updates'] and time.monotonic()-began<BUDGET['wallSeconds']:
                s.check();trace=native(s.page,'(R,C,G)=>G.__yardSelectedTrace??[]');result['restoredTrace']=trace
                digs=[o for o in trace if o.get('plan')==21 and o.get('requestedAction')==274 and o.get('target',{} ) and o['target']['id']==target]
                current=native(s.page,TRACE)
                if digs and current and any(h['id']==target and h['properties'][8]>=3 for h in current['holes']):
                    interacted=current;result['restoredDigExecution']=digs[0];break
                s.page.wait_for_timeout(100)
            result['restoredInteractionUpdates']=s.tick()-start
            result['restoredInteractionSeconds']=time.monotonic()-began
            if interacted:
                accept_capture(interacted,out,'after-restored-interaction')
                assert sorted(h['id'] for h in interacted['holes'])==sorted(h['id'] for h in restored['holes'])
                s.page.screenshot(path=str(out/'restored-dig.png'))
                result['restoredInteraction']=interacted;result['status']='accepted'
            else:
                result['status']='incomplete';result['reason']='Initial digging and abrupt-refresh persistence passed; one selected restored-Hole interaction did not complete within its fixed window'

        save();print(json.dumps({'stage':'close-start','runtime':runtime}),flush=True)
        result['closed']=close_game(s.page,s.poll);closed=True
        print(json.dumps({'stage':'terminal','status':result['status'],'runtime':runtime}),flush=True)
        assert proof['checkpointRequests']>0 and proof['loadRequests']>0 and proof['fixtureRequests']>0,proof
    except BaseException as error:
        result['status']='failed';result['error']=repr(error);result['classification']='Harness acceptance failure; not evidence of a game bug without diagnosis'
        if s:
            result['pageErrors']=s.errors
            try:
                result['failureSession']=s.page.evaluate('()=>{const s=entryModule.applicationSession.snapshot();return {...s,error:s.error?.stack??s.error};}')
                result['failureDialogs']=s.page.locator('[role=dialog],[role=alertdialog]').all_text_contents()
                s.page.screenshot(path=str(out/'failure.png'))
            except BaseException as capture_error:result['failureCaptureError']=repr(capture_error)
        save()
        raise
    finally:
        if s and not closed:
            try:result['closedAfterFailure']=close_game(s.page,s.poll)
            except BaseException as error:result['closeError']=repr(error)
        if s:
            try:result['finalApplication']=s.page.evaluate('()=>entryModule.applicationSession.snapshot().application')
            except BaseException as error:result['finalSnapshotError']=repr(error)
        save()
        if s:s.close()
    return result['status']

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--controlled-target',action='store_true');parser.add_argument('--runtime',choices=('main','worker'),default='worker');parser.add_argument('--evidence-prefix',default='local/back-yard-selected-hole-worker-attempt1');args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    pet=build_session_pets(['maleDog'],out/'pets')[0]['file'] # the male dog is built for the run and imported from here
    def hashes():
        files=[p for base in (ROOT/'web',ROOT/'build/resources/petz/native-application') for p in base.rglob('*') if p.is_file()]+list((ROOT/'build/resources/petz').glob('*fonts*.json'))+list((ROOT/'tests').rglob('*.py'))+[ROOT/'tests/petz/native-back-yard-selected-dig-fixture.js']+list((ROOT/'server').rglob('*.py'))+[pet]
        return{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    app=checkpoint_observer((ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')).encode();host=load_observer((ROOT/'web/petz/native-host-saved-objects.js').read_text(encoding='utf-8')).encode()
    fixture=(ROOT/'tests/petz/native-back-yard-selected-dig-fixture.js').read_text(encoding='utf-8').replace("from '../../web/","from '/").encode()
    proof={'servedFixtureSha256':hashlib.sha256(fixture).hexdigest(),'fixtureRequests':0,'before':hashes(),'checkpointRequests':0,'loadRequests':0,'servedCheckpointSha256':hashlib.sha256(app).hexdigest(),'servedLoadSha256':hashlib.sha256(host).hexdigest()}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2))
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*a):pass
        def do_GET(self):
            path=self.path.split('?')[0]
            if path==SELECTED_FIXTURE:proof['fixtureRequests']+=1;self.send_data(200,fixture,'text/javascript; charset=utf-8');return
            if path=='/petz/browser-native-application.js':proof['checkpointRequests']+=1;self.send_data(200,app,'text/javascript; charset=utf-8');return
            if path=='/petz/native-host-saved-objects.js':proof['loadRequests']+=1;self.send_data(200,host,'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:status=run(browser,f'http://127.0.0.1:{server.server_port}',out,proof,args.runtime,args.controlled_target,pet.name)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h];(out/'provenance.json').write_text(json.dumps(proof,indent=2))
    assert not proof['changedSource'],proof['changedSource']
    raise SystemExit(0 if status=='accepted' else 2)
if __name__=='__main__':main()
