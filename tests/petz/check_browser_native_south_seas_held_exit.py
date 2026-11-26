"""Controlled first-entry Coconut plus one selected original SouthSeas toy pickup and held-at-exit survival/drop; not cross-room export.

Hosts Options keep South Seas' visiting hosts away for the run (No hosts), so the sow is the room's only pet."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from tests.petz.native_selected_box_helpers import ready,ready_group,capture_failure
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

class Incomplete(Exception):pass
SOW='sow' # the test sow's role (tests/petz/test-pets.js); her name and file come from the build

def observed_source(kind):
 name='native-south-seas-lifecycle.js' if kind=='kill' else 'native-script-sprite-attachment.js'
 source=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text()
 signature='function killTemp(area){' if kind=='kill' else 'function drop(actor,speed,angle){'
 renamed='function __exitOriginal(area){' if kind=='kill' else 'function __exitOriginal(actor,speed,angle){'
 assert source.count(signature)==1
 wrapper=("function killTemp(area){return observeExit('kill',world,area,__exitOriginal,[area]);}\n" if kind=='kill' else "function drop(actor,speed,angle){return observeExit('drop',world,actor,__exitOriginal,[actor,speed,angle]);}\n")
 source=source.replace(signature,wrapper+renamed,1)
 if kind=='kill':
  signature='function initTemp(area){';assert source.count(signature)==1
  source=source.replace(signature,"function initTemp(area){return observeThemeEntry(world,area,__themeOriginal,[area]);}\nfunction __themeOriginal(area){",1)
 return ("import {observeExit,observeThemeEntry} from '/__south-seas-held-fixture.mjs';\n"+source).encode()


def child(args):
 # The fixture selects its instruction for a pig (Dogz/Pig.dog): a grown sow is built for the run, as the rooting check
 # builds her. She has no family, so she is her whole logical group.
 # The parent process builds her before it starts this watched child, which takes the built file (reuse).
 out=args.out;out.mkdir(parents=True,exist_ok=True);PET=build_pets(out/'pets',SOW,reuse=True)[0]['file'];NAME=PET.stem;FAMILY=[NAME]
 files=list((ROOT/'web').rglob('*.js'))+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[ROOT/'tests/petz/native-logical-residency-fixture.mjs',Path(__file__).with_name('native-south-seas-held-exit-fixture.mjs'),Path(__file__),PET]
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in files}
 served=observed_source('kill');served18=observed_source('drop');proof={'before':hashes(),'servedKillSha256':hashlib.sha256(served).hexdigest(),'servedDropSha256':hashlib.sha256(served18).hexdigest()};e={'status':'running','scope':__doc__,'budget':{'seconds':60,'updates':1200},'runtime':args.runtime}
 def save(stage):e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str));(out/'provenance.json').write_text(json.dumps(proof,indent=2));print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':20})
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   p=self.path.split('?')[0]
   if p=='/__south-seas-held-fixture.mjs':self.send_data(200,Path(__file__).with_name('native-south-seas-held-exit-fixture.mjs').read_text().replace("from '../../web/","from '/").encode(),'text/javascript; charset=utf-8');return
   if p=='/tests/petz/native-logical-residency-fixture.mjs':self.send_data(200,(ROOT/'tests/petz/native-logical-residency-fixture.mjs').read_bytes(),'text/javascript; charset=utf-8');return
   if p=='/petz/native-south-seas-lifecycle.js':self.send_data(200,served,'text/javascript; charset=utf-8');return
   if p=='/petz/native-script-sprite-attachment.js':self.send_data(200,served18,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED;s=None
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    soak.ADOPTED=PET.parent;save('startup');s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[PET.name],print);e['observedRuntime']=s.runtime;assert s.runtime==args.runtime
    current=native(s.page,AREA)
    assert current!='South Seas','Fixture must install before first South Seas entry'
    # South Seas has visiting hosts, the original Bulldog admiral and Tabby pirate (native-room-hosts.js). A visiting
    # host is a pet in the room beside the sow, which her logical group (she alone) does not allow: with the built sow
    # one came in before the group was ready. A player keeps them away with Hosts Options (No hosts for South Seas),
    # the setting the room's host policy reads (native-room-host-policy.js); the check chooses it before entering.
    e['southSeasHosts']=native(s.page,"R=>{const o=R.owners.world.nativeHostOptions;o.set('southSeas','none');return o.get('southSeas');}");assert e['southSeasHosts']=='none',e['southSeasHosts']
    e['themeRequest']=native(s.page,"async(R)=>(await import('/__south-seas-held-fixture.mjs')).installTheme(R)")
    if current!='South Seas':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'South Seas')
    e['themeEntry']=native(s.page,"async(R)=>(await import('/__south-seas-held-fixture.mjs')).themeState(R)");assert e['themeEntry']['first']['completed'] and e['themeEntry']['first']['actual']=='Toyz/Coconut.toy' and not e['themeEntry']['hookPresent'],e['themeEntry']
    e['admission']=ready(s,NAME);s.rest();s.wait(20);e['initial']=ready_group(s,FAMILY);assert e['initial']['scene']=='South Seas'
    selected_pet=[x for x in e['initial']['logical']['pets']if x['name']==NAME];assert len(selected_pet)==1;pet_id=selected_pet[0]['id'];e['fixtureContract']={'petFile':str(PET),'petName':NAME,'familyMembers':FAMILY,'petId':pet_id}
    debug(s,'Pause');e['selected']=native(s.page,"async(R,C,G,id)=>(await import('/__south-seas-held-fixture.mjs')).selectOnce(R,id)",pet_id);save('selected-paused')
    if not e['selected'].get('accepted',True):raise Incomplete(e['selected']['reason'])
    start=s.tick();began=time.monotonic();debug(s,'Resume')
    def probe():
     value=native(s.page,"async()=> (await import('/__south-seas-held-fixture.mjs')).probe()")
     assert not value['error'] and not value['overflow'],value
     return value
    def within():return s.tick()-start<=1200 and time.monotonic()-began<=60
    while within():
     s.check();e['attachment']=probe()
     if e['attachment']['current']['attached']:break
     s.page.wait_for_timeout(100)
    else:raise Incomplete('No reciprocal native attachment within observation budget')
    save('attached-before-public-travel')
    s.go('Family Room');e['afterExit']=probe();assert native(s.page,AREA)=='Family Room'
    if not within():raise Incomplete('Travel exceeded observation budget')
    events=e['afterExit']['events'];kills=[x for x in events if x['kind']=='kill' and x['before']['attached']]
    if not kills:raise Incomplete('Item no longer held at actual SouthSeas KillTemp entry')
    kill=kills[0];assert kill['completed'] and kill['after']['toyLive'] and kill['after']['attached'],kill
    drops=[x for x in events[events.index(kill)+1:] if x['kind']=='drop' and x['before']['attached'] and x['before']['sceneToken']==x['before']['identity']['southSeasToken'] and x['before']['tick']>=kill['before']['tick']]
    assert drops,drops
    drop=drops[0];assert drop['completed'] and drop['after']['ownedByOldSouthSeas'] and drop['after']['petAttachmentToken']==0,drop
    assert e['afterExit']['current']['toyLive'] and e['afterExit']['current']['ownedByOldSouthSeas'],e['afterExit']
    save('original-exit-drop-proven')
    s.go('South Seas');e['returned']=probe();e['themeReturn']=native(s.page,"async(R)=>(await import('/__south-seas-held-fixture.mjs')).themeState(R)");assert not e['themeReturn']['hookPresent'] and e['themeReturn']['unforcedEntries']==1,e['themeReturn'];assert native(s.page,AREA)=='South Seas'
    if not within():raise Incomplete('Return exceeded observation budget')
    current=e['returned']['current'];assert current['toyLive'] and current['sameIdentity'] and current['ownedByOldSouthSeas'],current
    assert current['stockToken'] and current['stockToken']!=current['identity']['toyToken'],current
    e['elapsedUpdates']=s.tick()-start;e['elapsedSeconds']=time.monotonic()-began;e['status']='passed';save('returned-same-item')
   except Incomplete as error:
    e['status']='incomplete';e['reason']=str(error);save('incomplete')
   except BaseException as error:
    e['status']='failed';e['error']=repr(error);e['traceback']=traceback.format_exc()
    if s:
     e['failure']=capture_failure(s,out,native)
     try:e['exitProbe']=native(s.page,"async()=> (await import('/__south-seas-held-fixture.mjs')).probe()")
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
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');p.add_argument('--runtime',choices=['main','worker'],default='worker');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);build_pets(a.out/'pets',SOW);began=time.monotonic()
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out),'--runtime',a.runtime],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);timed=False
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
