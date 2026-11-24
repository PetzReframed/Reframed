"""Selected Pig environment reference integration in real Back Yard, not a natural trigger.
Actual production modules unchanged; paused fixture selects/restores state, traits,
emotion seed and chance draw. One runtime per invocation, 600s owned watchdog.
"""
import argparse,hashlib,json,os,subprocess,sys,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_back_yard_selected_hole import debug
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native
from tests.petz.built_pets import build_pets
ROOT=Path(__file__).resolve().parents[2]
FIXTURE='/tests/petz/native-pig-environment-selected-fixture.js'
def pets_folder(out):
    """Where the parent process builds the check's pig, the test boar, before the watched child starts (beside out,
    which the child makes)."""
    return out.parent/(out.name+'-pets')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def hashes(pet):
    paths=[p for base in [ROOT/'web',ROOT/'build/resources/petz/native-application'] for p in base.rglob('*') if p.is_file()]
    paths+=list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+[ROOT/FIXTURE.lstrip('/')]
    return {**{str(p.relative_to(ROOT)):digest(p) for p in paths},str(pet):digest(pet)}
def strict_close(c):
    assert c['state']=='closed',c
    for key in ['heap','stack','audio','watchers','windows','display','graphics','messages']:assert all(v==0 or v is False for v in c[key].values()),(key,c[key])
    assert c['mixers']==0 and c['input']['windows']==0 and not c['input']['captured'] and c['input']['disposed'],c

def child(args,out):
    boar=build_pets(pets_folder(out),'boar',reuse=True)[0];pet=boar['file'];assert digest(pet)==boar['sha256']
    out.mkdir(parents=True,exist_ok=False);result={'status':'running','runtime':args.runtime,'scope':__doc__};proof={'before':hashes(pet),'fixtureRequests':0};s=None
    save=lambda:(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    fixture=(ROOT/FIXTURE.lstrip('/')).read_text(encoding='utf-8').replace("from '../../web/","from '/").encode();proof['servedFixtureSha256']=hashlib.sha256(fixture).hexdigest()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True})
    class Handler(base):
        def log_message(self,*a):pass
        def do_GET(self):
            if self.path.split('?')[0]==FIXTURE:proof['fixtureRequests']+=1;self.send_data(200,fixture,'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                soak.ADOPTED=pet.parent;s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[pet.name],lambda *a:None)
                assert s.runtime==args.runtime;s.admit_all(1);s.go('Back Yard');s.admit_all(1);s.rest();s.wait(10)
                result['before']=s.state();debug(s,'Pause')
                result['selected']=native(s.page,'(R,C,G)=>C.exercise(R,G)',fixtures=FIXTURE)
                assert len(result['selected']['cases'])==4 and all(c['completed'] for c in result['selected']['cases'])
                debug(s,'Resume');start=s.tick();s.wait(40);result['ordinaryUpdates']=s.tick()-start;result['after']=s.state();s.check()
                result['closed']=close_game(s.page,s.poll);strict_close(result['closed']);result['errors']=s.errors;assert not s.errors
                assert proof['fixtureRequests']>0;result['status']='passed'
            except BaseException as error:
                result['status']='failed';result['error']=repr(error)
                if s:
                    try:result['failureClosed']=close_game(s.page,s.poll);strict_close(result['failureClosed'])
                    except BaseException as cleanup:result['closeError']=repr(cleanup)
                raise
            finally:
                save()
                if s:s.close()
                browser.close()
    finally:
        soak.ADOPTED=old;server.shutdown();server.server_close();proof['after']=hashes(pet);proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
        if proof['changedSource']:result['status']='failed'
        save();(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    assert not proof['changedSource'],proof['changedSource']
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],required=True);parser.add_argument('--evidence-prefix',required=True);parser.add_argument('--child',action='store_true');args=parser.parse_args();out=ROOT/args.evidence_prefix
    if args.child:return child(args,out)
    assert not out.exists(),out
    build_pets(pets_folder(out),'boar') # built here, before the watched child starts, so the build does not use the child's time
    run=out.parent;run.mkdir(parents=True,exist_ok=True);log=run/(out.name+'-stdout.log');err=run/(out.name+'-stderr.log');terminal=run/(out.name+'-terminal.json')
    assert not any(p.exists() for p in [log,err,terminal]);start=time.monotonic();timed=False
    with log.open('w',encoding='utf-8') as stdout,err.open('w',encoding='utf-8') as stderr:
        proc=subprocess.Popen([sys.executable,'-m','tests.petz.check_browser_native_pig_environment','--runtime',args.runtime,'--evidence-prefix',args.evidence_prefix,'--child'],cwd=ROOT,env={**os.environ,'PYTHONUTF8':'1'},stdout=stdout,stderr=stderr)
        print(json.dumps({'pid':proc.pid,'evidence':str(out)}),flush=True)
        try:code=proc.wait(timeout=600)
        except subprocess.TimeoutExpired:
            timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
    terminal.write_text(json.dumps({'pid':proc.pid,'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-start}),encoding='utf-8');raise SystemExit(1 if timed else code)
if __name__=='__main__':main()
