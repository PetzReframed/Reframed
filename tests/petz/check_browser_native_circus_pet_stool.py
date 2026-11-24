"""Public pet drop on Short Stool, native occupied lock and release; no selected goal."""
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

def served_fixture():
 return Path(__file__).with_name('native-circus-pet-stool-fixture.mjs').read_text(encoding='utf-8').replace("from '../../web/","from '/").replace("from './","from '/tests/petz/").encode()

def child(args):
 out=args.out;out.mkdir(parents=True,exist_ok=True);row=soak.build_session_pets(['maleCat'],out/'pets',reuse=True)[0];pet,name=row['file'],row['name'] # the male cat, built by the parent process before this watched child started
 files=list((ROOT/'web').rglob('*.js'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[Path(__file__),Path(__file__).with_name('native-circus-pet-stool-fixture.mjs'),ROOT/'tests/petz/native-back-yard-selected-dig-fixture.js',pet]
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in files}
 proof={'before':hashes()}
 e={'status':'running','scope':__doc__,'runtime':args.runtime,'budget':{'updates':1200,'seconds':60}}
 def save(stage):
  e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf-8');(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':20})
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   path=self.path.split('?')[0]
   if path=='/__circus-pet-stool.mjs':self.send_data(200,served_fixture(),'text/javascript; charset=utf-8');return
   if path=='/tests/petz/native-back-yard-selected-dig-fixture.js':self.send_data(200,(ROOT/'tests/petz/native-back-yard-selected-dig-fixture.js').read_text(encoding='utf-8').replace("from '../../web/","from '/").encode(),'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED;s=None
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    soak.ADOPTED=pet.parent;save('startup');s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[pet.name],print);assert s.runtime==args.runtime
    current=native(s.page,AREA)
    if current!='Circus':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Circus')
    e['admission']=ready(s,name);pet_id=next(p['id']for p in e['admission']['pets']if p['name']==name)
    e['case']=close_case(s)
    native(s.page,"async(R,C,G,id)=>(await import('/__circus-pet-stool.mjs')).install(R,id)",pet_id)
    def probe():
     v=native(s.page,"async R=>(await import('/__circus-pet-stool.mjs')).probe(R)");assert not v['error'] and not v['overflow'],v;return v
    def read():return probe()['current']
    def geometry():return native(s.page,"async R=>(await import('/__circus-pet-stool.mjs')).geometry(R)")
    def wait_for(label,predicate,seconds=15):
     until=time.monotonic()+seconds;last=None
     while time.monotonic()<until:
      s.check();last=read()
      if predicate(last):return last
      s.page.wait_for_timeout(50)
     raise Incomplete(label+': '+json.dumps(last))
    def move(x,y):
     t=read()['transform'];s.page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=10);s.wait(2)
    def pickup_stool(label):
     q=read()['stool'];l,t,r,b=q['rect'];move((l+r)/2,(t+b)/2);s.page.mouse.down();s.wait(2);v=read();e[label]=v
     if not v['stool']['held']:s.page.mouse.up();raise Incomplete(label+' single public pickup missed')
    def pickup_pet(label):
     point=native(s.page,"async(R,C,G,id)=>(await import('/__circus-pet-stool.mjs')).liftPoint(R,id)",pet_id);e[label+'Point']=point
     if point.get('missing'):raise Incomplete(label+' no visible native focus point')
     s.page.mouse.move(point['x'],point['y']);s.page.mouse.down(button='right');s.wait(2);v=read();e[label]=v
     if not v['pet']['held']:s.page.mouse.up(button='right');raise Incomplete(label+' single public lift missed')
    pickup_stool('initialStoolPickup');move(500,440);s.page.mouse.up();s.rest()
    e['stoolPlaced']=wait_for('Stool rest',lambda v:v['stool']['group']=='RestingA' and v['stool']['inArea'] and not v['stool']['held'])
    st=e['stoolPlaced']['stool'];seat=st['boundaries'][1];assert seat['flag']==1 and seat['occupants']==0
    assert all(e['stoolPlaced']['registered'].count(b['token'])==1 for b in st['boundaries'])
    assert st['grabbable'] and st['caseable'];e['identity']={'stool':st['token'],'pet':e['stoolPlaced']['pet']['token'],'ledge':seat['token']}
    start=s.tick();began=time.monotonic()
    def bounded():
     if s.tick()-start>1200 or time.monotonic()-began>60:raise Incomplete('Observation budget exceeded')
    pickup_pet('initialPetLift')
    # Two corrections during this ONE real hold, using actual mapped feet.
    for i in range(2):
     v=geometry();six,eight=v['pet']['feet'];seat=v['stool']['boundaries'][1];left,top,right,bottom=seat['rect']
     dx=(left+right)/2-(six['x']+eight['x'])/2;dy=top-30-eight['y'];move(v['mouse'][0]+dx,v['mouse'][1]+dy)
    e['preDrop']=geometry();six,eight=e['preDrop']['pet']['feet'];left,top,right,bottom=e['preDrop']['stool']['boundaries'][1]['rect']
    if not(left-20<six['x']<right+20 and left-20<eight['x']<right+20 and top-150<eight['y']<top):raise Incomplete('Actual feet do not meet original dropped-ledge geometry')
    s.page.mouse.up(button='right');s.rest();save('pet-dropped')
    e['occupied']=wait_for('Native State48 occupied lock',lambda v:v['pet']['state']==48 and v['pet']['mounted']==e['identity']['ledge'] and v['stool']['boundaries'][1]['occupants']>0 and not v['stool']['grabbable'] and not v['stool']['caseable'],30);bounded()
    e['landingTrace']=probe();assert any(r['pet']['state']==49 and r['pet']['ledge']==e['identity']['ledge'] for r in e['landingTrace']['rows'])
    s.page.screenshot(path=str(out/'occupied.png'));save('occupied-native-lock')
    pickup_pet('releasePetLift');move(750,400);s.page.mouse.up(button='right');s.rest()
    e['released']=wait_for('Native occupant release',lambda v:v['stool']['boundaries'][1]['occupants']==0 and v['pet']['mounted']!=e['identity']['ledge'] and v['stool']['grabbable'] and v['stool']['caseable']);bounded()
    pickup_stool('releasedStoolPickup');move(600,440);s.page.mouse.up();s.rest();s.wait(3);bounded()
    e['finalTrace']=probe();v=e['finalTrace']['current'];assert v['stool']['token']==e['identity']['stool'] and v['pet']['token']==e['identity']['pet']
    e['elapsedUpdates']=s.tick()-start;e['elapsedSeconds']=time.monotonic()-began;e['status']='passed';save('public-lifecycle-complete')
   except Incomplete as error:e['status']='incomplete';e['reason']=str(error);save('incomplete')
   except BaseException as error:
    e['status']='failed';e['error']=repr(error);e['traceback']=traceback.format_exc()
    if s:e['failure']=capture_failure(s,out,native)
    save('failure-before-Close')
   finally:
    if s:
     try:s.page.mouse.up();s.page.mouse.up(button='right');native(s.page,"async R=>(await import('/__circus-pet-stool.mjs')).restore(R)")
     except Exception as error:e['observerCleanupError']=repr(error);e['status']='failed'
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
