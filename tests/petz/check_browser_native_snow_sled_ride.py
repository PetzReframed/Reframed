"""One selected original Sled riding goal after one public stock-toy drag/drop."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from tests.petz.native_selected_box_helpers import ready,capture_failure
from tests.petz.check_browser_native_back_yard_selected_hole import debug,close_case
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from playwright.sync_api import sync_playwright

class Incomplete(Exception):pass

def case_parking_x(case_rect,sled_rect,workspace_width=1024,drop_x=400):
 width=case_rect[2]-case_rect[0];sled_width=sled_rect[2]-sled_rect[0]
 if width<=0 or sled_width<=0:raise Incomplete('Invalid Case/Sled rectangle')
 forbidden=[(sled_rect[0],sled_rect[2]),(drop_x-sled_width/2-20,drop_x+sled_width/2+20)]
 def clear(x):return 0<=x and x+width<=workspace_width and all(x+width<=a or x>=b for a,b in forbidden)
 for x in (case_rect[0],20,workspace_width-width-20):
  if clear(x):return x
 raise Incomplete('No single horizontal Case parking position clears stock Sled and drop region')

def observed_source():
 source=(ROOT/'web/petz/native-sled-behavior.js').read_text(encoding='utf-8')
 old='function* executeStateTask(d,owner,enter,exit){'
 assert source.count(old)==1
 replacement="function* executeStateTask(d,owner,enter,exit){return yield* observeState(world,owner,enter,exit,(a,b,c)=>originalStateTask(d,a,b,c));}\n function* originalStateTask(d,owner,enter,exit){"
 source=source.replace(old,replacement)
 for name,kind,arg in [('Goal','goal','token'),('Plan','plan','plan')]:
  old=f'function* execute{name}Task(d,owner,{arg}){{'
  assert source.count(old)==1
  source=source.replace(old,f"function* execute{name}Task(d,owner,{arg}){{return yield* observeApproach(world,owner,'{kind}',{arg},()=>original{name}Task(d,owner,{arg}));}}\n function* original{name}Task(d,owner,{arg}){{")
 return ("import {observeState,observeApproach} from '/__sled-ride-fixture.mjs';\n"+source).encode()

def accepted_ride(trace):
 assert not trace['error'] and not trace['overflow'],trace
 starts=[r for r in trace['rows']if r['completed'] and not r['before']['riding'] and r['after']['riding'] and (r['before']['cues']|r['after']['cues'])&1 and r['after']['target'] and r['after']['state']==trace['stateId'] and r['after']['speed']>0]
 riding=[r['after']for r in trace['rows']if r['completed']and r['after']['riding']and r['after']['target']and r['after']['state']==trace['stateId']]
 exited=[r for r in trace['rows']if r['completed']and r['exit']and starts and r['before']['tick']>=starts[0]['before']['tick']and not r['after']['relativeTarget'] and r['after']['drawFlag']==1]
 moved=len({tuple(r['sledRect'])for r in riding})>1 and len({tuple(r['petRect'])for r in riding})>1
 if starts and len(riding)>=3 and moved and exited and trace['current']['state']!=trace['stateId']:
  return {'start':starts[0],'observations':len(riding),'exit':exited[-1]}
 return None

def child(args):
 out=args.out;out.mkdir(parents=True,exist_ok=True);row=soak.build_session_pets(['maleCat'],out/'pets',reuse=True)[0];pet,name=row['file'],row['name'] # the male cat, built by the parent process before this watched child started
 files=list((ROOT/'web').rglob('*.js'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[Path(__file__),Path(__file__).with_name('native-snow-sled-ride-fixture.mjs'),Path(__file__).with_name('native-snow-sled-ride-observer.test.mjs'),Path(__file__).with_name('test_native_snow_sled_ride_generated_source.py'),pet]
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in files}
 served=observed_source();proof={'before':hashes(),'servedSha256':hashlib.sha256(served).hexdigest()}
 e={'status':'running','scope':__doc__,'runtime':args.runtime,'budget':{'updates':1200,'seconds':60}}
 def save(stage):
  e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf-8');(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':20})
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   path=self.path.split('?')[0]
   if path=='/__sled-ride-fixture.mjs':self.send_data(200,Path(__file__).with_name('native-snow-sled-ride-fixture.mjs').read_text(encoding='utf-8').replace("from '../../web/","from '/").encode(),'text/javascript; charset=utf-8');return
   if path=='/petz/native-sled-behavior.js':self.send_data(200,served,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED;s=None
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    soak.ADOPTED=pet.parent;save('startup');s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[pet.name],print);assert s.runtime==args.runtime
    current=native(s.page,AREA)
    if current!='Snow Scene':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Snow Scene')
    e['admission']=ready(s,name);p=next(p for p in e['admission']['pets']if p['name']==name);pet_id=p['id']
    read=lambda:native(s.page,"async(R,C,G,id)=>(await import('/__sled-ride-fixture.mjs')).setup(R,id)",pet_id)
    e['case']=close_case(s);before=read();case=before['case']
    park=case_parking_x(case['rect'],before['sled']['rect']);e['caseParking']={'before':before,'targetX':park}
    if case['rect'][0]!=park:
     h=case['handle'];s.move((h[0]+h[2])/2,(h[1]+h[3])/2);s.page.mouse.down();s.wait(3)
     assert read()['case']['held'],read()
     s.move((h[0]+h[2])/2+park-case['rect'][0],(h[1]+h[3])/2,steps=20,ticks=4);s.page.mouse.up();s.rest();s.wait(4)
    before=read();e['beforeDrop']=before;assert before['ground']['name']=='Snow',before
    if case_parking_x(before['case']['rect'],before['sled']['rect'])!=before['case']['rect'][0]:raise Incomplete('Actual public Case park still occludes Sled or intended drop region')
    r=before['sled']['rect'];s.move((r[0]+r[2])/2,(r[1]+r[3])/2);s.page.mouse.down();s.wait(3)
    e['held']=read()
    if not e['held']['sled']['held']:raise Incomplete('Single public Sled pickup did not acquire original stock')
    # Legal on-screen Snow point; no direct position or motion writes.
    s.move(400,450,steps=20,ticks=4);s.page.mouse.up();s.rest();save('public-drop')
    until=time.monotonic()+15
    while time.monotonic()<until:
     s.check();e['settled']=read()
     if e['settled']['sled']['speed']<=0 and not e['settled']['sled']['held']:break
     s.page.wait_for_timeout(100)
    else:raise Incomplete('Single dropped Sled did not stop within setup bound')
    debug(s,'Pause');e['selected']=native(s.page,"async(R,C,G,id)=>(await import('/__sled-ride-fixture.mjs')).selectOnce(R,id)",pet_id);save('selected-paused')
    if not e['selected']['accepted']:raise Incomplete('Original Sled filter rejected current public setup')
    start=s.tick();began=time.monotonic();debug(s,'Resume')
    while s.tick()-start<=1200 and time.monotonic()-began<=60:
     s.check();trace=native(s.page,"async()=> (await import('/__sled-ride-fixture.mjs')).probe()");e['trace']=trace
     ride=accepted_ride(trace)
     if ride:
      e['ride']=ride;e['status']='passed';break
     loss=trace.get('firstObservedLoss')
     if loss and trace['current']['tick']-loss['tick']>=20:
      e['elapsedUpdates']=s.tick()-start;e['elapsedSeconds']=time.monotonic()-began
      raise Incomplete('Selected Sled goal was replaced; retained first observed loss plus20 healthy native updates')
     s.page.wait_for_timeout(100)
    else:raise Incomplete('One selected Sled goal did not complete observed cue-driven ride/dismount within budget')
    e['elapsedUpdates']=s.tick()-start;e['elapsedSeconds']=time.monotonic()-began
    if e['elapsedUpdates']>1200 or e['elapsedSeconds']>60:raise Incomplete('Completed observation exceeded bound')
    s.page.screenshot(path=str(out/'after-ride.png'));save('ride-complete')
   except Incomplete as error:e['status']='incomplete';e['reason']=str(error);save('incomplete')
   except BaseException as error:
    e['status']='failed';e['error']=repr(error);e['traceback']=traceback.format_exc()
    if s:e['failure']=capture_failure(s,out,native)
    save('failure-before-Close')
   finally:
    if s:
     try:s.page.mouse.up();s.page.mouse.up(button='right')
     except Exception as error:e['mouseReleaseError']=repr(error);e['status']='failed'
     try:e['closed']=close_game(s.page,s.poll);strict_close(e['closed']);save('closed')
     except Exception as error:e['closeError']=repr(error);e['status']='failed';save('close-failed')
     finally:s.close()
    browser.close()
 finally:
  soak.ADOPTED=old;server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changedSource']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed' else 2 if e['status']=='incomplete' else 1

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);soak.build_session_pets(['maleCat'],a.out/'pets');began=time.monotonic()
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out),'--runtime',a.runtime],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);timed=False
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
