"""One explicit original BringSpriteToSprite instruction targeting stock Nursery Box; not natural selection or timing."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,os,subprocess,threading,time,traceback
from tests.petz.native_selected_box_helpers import ready,ready_group,OBS,capture_failure,acceptance_status
from tests.petz.check_browser_native_back_yard_selected_hole import debug
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.built_pets import build_pets
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from playwright.sync_api import sync_playwright

def observed_source(state=24):
 source=(ROOT/('web/petz/native-pet-state-pickup-sprite.js' if state==24 else 'web/petz/native-pet-state-pickup.js')).read_text()
 original='function invoke(actor,table,slot,...args){';assert source.count(original)==1
 source=source.replace(original,'function __pickupOriginal(actor,table,slot,...args){',1)
 wrapper=f'function invoke(actor,table,slot,...args){{return observePickup(world,__pickupOriginal,actor,table,slot,args,{state});}}\n'
 return ("import {observePickup} from '/tests/petz/native-selected-box-pickup-fixture.mjs';\n"+source.replace("function __pickupOriginal(",wrapper+"function __pickupOriginal(",1)).encode()


def build_family(out,reuse=False):
 """The family the check imports, built for the run: a sow with the three piglets she has delivered inside her file
 (the litter of tests/petz/build-test-pets.mjs, sired by a built boar), so her admission takes the family to the
 Nursery; the fixture selects its instruction for a pig (Dogz/Pig.dog). The parent process builds it before it
 starts the watched child, which takes the built files (reuse)."""
 return build_pets(out/'pets',{'role':'sow','litter':{'sire':'boar','size':3}},reuse=reuse)[0]

def child(args):
 out=args.out;out.mkdir(parents=True,exist_ok=True);mother=build_family(out,reuse=True)
 PET=mother['file'];NAME=mother['name'];FAMILY=[NAME,*mother['litter']]
 files=list((ROOT/'web').rglob('*.js'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[ROOT/'tests/petz/native-logical-residency-fixture.mjs',ROOT/'tests/petz/native-selected-box-pickup-fixture.mjs',Path(__file__),PET]
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in files}
 served=observed_source();served18=observed_source(18);proof={'before':hashes(),'servedPickupSha256':hashlib.sha256(served).hexdigest(),'servedPickup18Sha256':hashlib.sha256(served18).hexdigest()};e={'status':'running','scope':__doc__,'budget':{'seconds':60,'updates':1200},'runtime':'worker'}
 def save(stage):e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str));(out/'provenance.json').write_text(json.dumps(proof,indent=2));print(stage,flush=True)
 # The Case keeps the original two slots: newborns come out with their mother (4d1590), not through a slot.
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':20})
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   p=self.path.split('?')[0]
   if p=='/tests/petz/native-selected-box-pickup-fixture.mjs':self.send_data(200,(ROOT/'tests/petz/native-selected-box-pickup-fixture.mjs').read_text().replace("from '../../web/","from '/").encode(),'text/javascript; charset=utf-8');return
   if p=='/tests/petz/native-logical-residency-fixture.mjs':self.send_data(200,(ROOT/'tests/petz/native-logical-residency-fixture.mjs').read_bytes(),'text/javascript; charset=utf-8');return
   if p=='/petz/native-pet-state-pickup.js':self.send_data(200,served18,'text/javascript; charset=utf-8');return
   if p=='/petz/native-pet-state-pickup-sprite.js':self.send_data(200,served,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED;s=None
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    soak.ADOPTED=PET.parent;save('startup');s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}','worker',[PET.name],print);assert s.runtime=='worker'
    # A first start greets the player (First Time Run, Shell +1d): at the 20th update the game brings an adopted pet
    # that is not a newborn to the Case's Door (4f2a30), here the sow. Her first update takes her family to the
    # Nursery and brings out her newborns (4d1270, 4d1590) while she still waits behind the Door. Left there, she gives
    # up and goes back into the Case with the newborn whose ID she holds (+4900, 4b7190), and in the Nursery the Case
    # takes no pet out (4e17a0). The check lets that start play out and then, as a player can, goes to the Family
    # Room, which puts the family away (the Nursery's HidePetz, 10002550), and takes the sow out there.
    e['start']=native(s.page,OBS);s.poll("()=>entryModule.applicationSession.snapshot().application.tick>=40")
    e['settled']=native(s.page,OBS);current=native(s.page,AREA);e['startArea']=current
    if current!='Family Room':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
    e['motherAdmission']=ready(s,NAME);s.rest();s.wait(20);e['initial']=ready_group(s,FAMILY);assert e['initial']['scene']=='Nursery'
    selected_pet=[p for p in e['initial']['logical']['pets'] if p['name']==NAME];assert len(selected_pet)==1
    pet_id=selected_pet[0]['id'];e['fixtureContract']={'petFile':str(PET),'petName':NAME,'familyMembers':FAMILY,'petId':pet_id}
    debug(s,'Pause')
    e['selected']=native(s.page,"async(R,C,G,id)=>(await import('/tests/petz/native-selected-box-pickup-fixture.mjs')).selectOnce(R,id)",pet_id)
    e['preReadyTrace']=native(s.page,'(R,C,G)=>{const old=G.__boxPickupTrace??[];G.__boxPickupTrace=[];return old;}')
    save('selected-Box-paused');s.page.screenshot(path=str(out/'selected-Box.png'))
    debug(s,'Resume');start=s.tick();began=time.monotonic();save('selected-continuation')
    while s.tick()-start<1200 and time.monotonic()-began<60:
     s.page.wait_for_timeout(250);s.check()
     e['trace']=native(s.page,'(R,C,G)=>({rows:G.__boxPickupTrace??[],overflow:!!G.__boxPickupOverflow,error:G.__boxPickupTraceError??null})')
     assert not e['trace']['overflow'] and not e['trace']['error'],e['trace']
     if any(x['box'] and x['completed'] and x['callerState']==x['branch'] and x['branch'] in [18,24] and x['targetToken']==e['selected']['instruction']['boxToken'] and x['callerToken']==e['selected']['instruction']['petToken'] for x in e['trace']['rows']):break
    e['elapsedUpdates']=s.tick()-start;e['elapsedSeconds']=time.monotonic()-began;e['final']=native(s.page,OBS)
    matched=[x for x in e['trace']['rows'] if x['box'] and x['completed'] and x['callerState']==x['branch'] and x['branch'] in [18,24] and x['targetToken']==e['selected']['instruction']['boxToken'] and x['callerToken']==e['selected']['instruction']['petToken']]
    e['status']='passed'if matched else'incomplete';e['matched']=matched;e['coveredBranches']=sorted(set(x['branch']for x in matched))
    if matched:
     healthy=s.tick()
     while s.tick()-healthy<40 and s.tick()-start<1200 and time.monotonic()-began<60:
      s.page.wait_for_timeout(50);s.check()
     e['healthyUpdates']=s.tick()-healthy
     if e['healthyUpdates']<40:e['status']='incomplete';e['limit']='Callback observed but healthy continuation did not fit remaining bound'
    e['finalTrace']=native(s.page,'(R,C,G)=>({rows:G.__boxPickupTrace??[],overflow:!!G.__boxPickupOverflow,error:G.__boxPickupTraceError??null})')
    e['totalElapsedUpdates']=s.tick()-start;e['totalElapsedSeconds']=time.monotonic()-began
    e['status']=acceptance_status(matched,e.get('healthyUpdates',0),e['finalTrace'],e['totalElapsedSeconds'],e['totalElapsedUpdates'])
    e['selectedFinal']=native(s.page,"async(R,C,G,id)=>(await import('/tests/petz/native-selected-box-pickup-fixture.mjs')).inspect(R,id)",pet_id);save('continuation-ended')
   except BaseException as error:
    e['status']='failed';e['error']=repr(error);e['traceback']=traceback.format_exc()
    if s:
     e['failure']=capture_failure(s,out,native)
     try:e['trace']=native(s.page,'(R,C,G)=>({rows:G.__boxPickupTrace??[],overflow:!!G.__boxPickupOverflow,error:G.__boxPickupTraceError??null})')
     except Exception as trace_error:e['traceCaptureError']=str(trace_error)
    save('failure-before-Close')
   finally:
    if s:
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
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);build_family(a.out);began=time.monotonic()
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);timed=False
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
