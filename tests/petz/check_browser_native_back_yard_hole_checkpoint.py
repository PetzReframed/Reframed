"""Single bounded public natural-Hole checkpoint observation of the built male dog; no spawn retries.

Default speed, <=3,000 updates /180 seconds after Back Yard arrival. No Hole
means incomplete, not a game failure. Run under an external600s watchdog.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright,TimeoutError as PlaywrightTimeout
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_scene_soak import Session,build_session_pets
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_back_yard_butterfly import checkpoint_observer
from tests.petz.native_back_yard_checkpoint import decode_alpo_info,assert_saved_bijection
from tests.petz.native_application_context import native,application_worker
ROOT=Path(__file__).resolve().parents[2]
TRACE="(R,C,G)=>G.__yardCheckpoint??null"
LOAD_TRACE="(R,C,G)=>G.__yardHoleLoads??[]"

def load_observer(source):
    old="use('makeNativeHostSavedHole',(a,p)=>{if(a.field0===NATIVE_AREA_TABLES.root||a.field0===NATIVE_AREA_TABLES.crib)return null;return createNativeSpriteHole(world).makeHoleHere(a,p);},area,point);"
    assert source.count(old)==1 and '__yardHoleLoads' not in source
    new='const restored='+old+"if(text(heap.bytes(area,0x32a,260))==='Back Yard'){const s=restored?.execution;(globalThis.__yardHoleLoads??=[]).push({point:[x,y],canonical:!!s&&yardIsNativeHoleTable(s.field0),id:s?s.field3694&65535:null});}"
    return "import {isNativeHoleTable as yardIsNativeHoleTable} from './native-sprite-hole.js';\n"+source.replace(old,new)

def start_reloaded_session(session):
    """Same public Run/Intro controls as Session startup; no import or setup bypass."""
    page=session.page
    page.get_by_role('button',name='Run',exact=True).click()
    intro=[];until=time.monotonic()+180
    while time.monotonic()<until:
        state=session.check()
        if state['phase']=='playing' and state['tick']>=20:return intro
        dialog=page.locator('[role=dialog]')
        if dialog.count():
            # A dialog can close between the count and these reads; the next round of the loop then sees the page as it is.
            try:
                identity=dialog.last.get_attribute('data-native-dialog-id',timeout=1000)
                if identity is not None and identity not in intro:
                    for control in ('10001','10002'):
                        button=dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(timeout=1000):button.click(timeout=1000);break
                    intro.append(identity)
            except PlaywrightTimeout:pass
        page.wait_for_timeout(100)
    raise AssertionError('Public reload startup did not reach playing')

def accept_capture(capture,out,label):
    assert capture and capture['captured'] and capture['checkpoint'],capture
    (out/(label+'-checkpoint.json')).write_text(capture['checkpoint'])
    (out/(label+'-capture.json')).write_text(json.dumps(capture,indent=2))
    saved=decode_alpo_info(capture['checkpoint'],'Back Yard')
    assert sorted(r['module'] for r in capture['stock'])==['Toyz/Stick.toy','Toyz/Watering Can.toy'],capture
    assert_saved_bijection(saved,capture['stock'],capture['holes'])
    return saved

def run(browser,origin,out,proof,pet):
    # pet: the file name of the built male dog, which the session imports.
    result={'status':'running','limitations':['Pet-held stock may leave Area-owned stock rows; this strict scenario then fails acceptance with raw evidence, not a game-bug diagnosis.'],'budget':{'updates':3000,'wallSeconds':180,'speed':'default'},'samples':[]};s=None;closed=False
    def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str))
    try:
        s=Session(browser,origin,'worker',[pet],lambda line:print(line,flush=True))
        assert s.runtime=='worker';s.admit_all(1);s.rest();s.go('Back Yard');s.rest()
        result['entry']=s.state();assert any(p['inCurrentArea'] and p['adopted'] for p in result['entry']['pets']),result['entry']
        result['speed']=native(s.page,'R=>R.gameSpeed.rate')
        assert result['speed']==1,result['speed']
        began=time.monotonic();start=s.tick();capture=None
        while s.tick()-start<3000 and time.monotonic()-began<180:
            s.check();current=native(s.page,TRACE)
            if current and current['tick']>=start:
                result['latestCapture']=current
                if current['holes']:
                    capture=current;break
            if not result['samples'] or s.tick()-result['samples'][-1]['tick']>=250:
                result['samples'].append({'tick':s.tick(),'pets':s.state()['pets'],'holeCount':len(current['holes']) if current else None});save()
            s.page.wait_for_timeout(100)
        result['updates']=s.tick()-start;result['seconds']=time.monotonic()-began
        if capture is None:
            result['status']='incomplete';result['reason']='No canonical Hole in an ordinary capture within the fixed observation window'
            if result.get('latestCapture'):accept_capture(result['latestCapture'],out,'stock-only')
        else:
            assert result['updates']<=3000 and result['seconds']<180,result
            result['beforeRefresh']=capture;result['saved']=accept_capture(capture,out,'before-refresh');save()
            s.page.reload(wait_until='domcontentloaded');s.limited=False
            s.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            result['reloadIntro']=start_reloaded_session(s)
            assert application_worker(s.page)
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
            assert all(t['canonical'] and t['id']>=2000 for t in loads),loads
            assert sorted(t['id'] for t in loads)==sorted(h['id'] for h in restored['holes']),restored
            # IDs are allocated again: numerical reuse is valid in a fresh runtime.
            for old in capture['stock']:
                new=next(r for r in restored['stock'] if r['module']==old['module'])
                for key in ('rawPath','name','id','selector','properties'):assert new[key]==old[key],(key,old,new)
            result['status']='accepted'
        result['closed']=close_game(s.page,s.poll);closed=True
        assert proof['checkpointRequests']>0 and proof['loadRequests']>0,proof
    except BaseException as error:
        result['status']='failed';result['error']=repr(error);result['classification']='Harness acceptance failure; not evidence of a game bug without diagnosis';save()
        raise
    finally:
        if s and not closed:
            try:result['closedAfterFailure']=close_game(s.page,s.poll)
            except BaseException as error:result['closeError']=repr(error)
        save()
        if s:s.close()
    return result['status']

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--evidence-prefix',default='local/back-yard-hole-checkpoint-worker-attempt1');args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    pet=build_session_pets(['maleDog'],out/'pets')[0]['file'] # the male dog is built for the run and imported from here
    def hashes():
        files=[p for base in (ROOT/'web',ROOT/'build/resources/petz/native-application') for p in base.rglob('*') if p.is_file()]+list((ROOT/'build/resources/petz').glob('*fonts*.json'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[pet]
        return{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    app=checkpoint_observer((ROOT/'web/petz/browser-native-application.js').read_text()).encode();host=load_observer((ROOT/'web/petz/native-host-saved-objects.js').read_text()).encode()
    proof={'before':hashes(),'checkpointRequests':0,'loadRequests':0,'servedCheckpointSha256':hashlib.sha256(app).hexdigest(),'servedLoadSha256':hashlib.sha256(host).hexdigest()}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2))
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*a):pass
        def do_GET(self):
            path=self.path.split('?')[0]
            if path=='/petz/browser-native-application.js':proof['checkpointRequests']+=1;self.send_data(200,app,'text/javascript; charset=utf-8');return
            if path=='/petz/native-host-saved-objects.js':proof['loadRequests']+=1;self.send_data(200,host,'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:status=run(browser,f'http://127.0.0.1:{server.server_port}',out,proof,pet.name)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h];(out/'provenance.json').write_text(json.dumps(proof,indent=2))
    assert not proof['changedSource'],proof['changedSource']
    raise SystemExit(0 if status=='accepted' else 2)
if __name__=='__main__':main()
