"""One public Nest Bed pet drop, then controlled active-save body and exact reload. Not scheduler timing."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,ast,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_active_pet_autosave import Session,HEADS,ROSTER,public_autosave
from tests.petz.built_pets import build_pets,pet_id
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_back_yard_selected_hole import close_case
from tests.petz.check_browser_native_options import open_general,DIALOG,menu
from tests.petz.check_browser_native_goto import AREA,travel,BUTTON
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.native_selected_box_helpers import capture_failure,OBS
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_nested_pet_save_source import source
LOCAL=Path(__file__).resolve().parent
class Incomplete(Exception):pass
SNAP=r"""(R,C,G,id)=>{const{world:w,heap:h,manager:m}=R.owners,tok=x=>x?h.token(x):0,rows=m.actors.slice(0,m.actorCount).filter(Boolean),pet=rows.find(a=>(a.execution.field3694&65535)===id),bed=rows.find(a=>a.execution.field0?.module?.container==='Toyz/Nest Bed.toy'),held=w.global66a088===undefined?w.global66a094:w.global66a088.fieldc;return{tick:w.getShlGlobals().field368,held:tok(held),pet:pet?{id,token:tok(pet),state:pet.execution.field3d04,baskable:(pet.execution.flag365c&255)!==0,host:tok(pet.execution.field3b58.fieldc),target:tok(pet.execution.field4b1c),rect:[pet.execution.field140,pet.execution.field144,pet.execution.field148,pet.execution.field14c],held:held===pet}:null,bed:bed?{token:tok(bed),host:tok(bed.execution.field3430),held:held===bed||bed.execution.field3c38===w.global66a338,inArea:bed.execution.field3b58.fieldc===w.global66a820,band:[bed.execution.field3c68,bed.execution.field3c6c,bed.execution.field3c70,bed.execution.field3c74],rect:[bed.execution.field140,bed.execution.field144,bed.execution.field148,bed.execution.field14c]}:null};}"""
def child(a):
 # The female cat, built through the port's adoption (tests/petz/built_pets.py) under --out/pets by the watchdog
 # parent and taken again here; alone, she keeps her own ID.
 out=a.out;out.mkdir(parents=True,exist_ok=True);pet=build_pets(out/'pets','femaleCat',reuse=True)[0];pid=pet_id(pet['file']);pet_name=pet['name'];files=[*ROOT.glob('web/*.js'),*(ROOT/'web').rglob('*.wasm'),*ROOT.glob('web/content/**/*.json'),*ROOT.glob('tests/*.py'),*ROOT.glob('petz/*.py'),*LOCAL.glob('*.py'),*LOCAL.glob('*.mjs'),pet['file'],ROOT/'web/petz/pet-save.js']
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in files};served={'/petz/browser-native-application.js':source().encode('utf8'),'/__nested/probe.mjs':(LOCAL/'native-nested-pet-save-fixture.mjs').read_bytes()};proof={'before':hashes(),'served':{k:hashlib.sha256(v).hexdigest()for k,v in served.items()}};e={'status':'running','scope':__doc__,'runtime':a.runtime};s=None
 def save(stage):e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8');(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   data=served.get(self.path.split('?')[0])
   if data is not None:self.send_data(200,data,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 for name in ['check_browser_native_nested_pet_save.py','native_nested_pet_save_source.py','native-nested-pet-save-fixture.mjs']:(out/name).write_bytes((LOCAL/name).read_bytes())
 (out/'served-browser-native-application.mjs').write_bytes(served['/petz/browser-native-application.js'])
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    save('startup');s=Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[pet['file']]);e['imported']=s.imported;e['disabled']=public_autosave(s,False)
    current=native(s.page,AREA)
    if current!='Adoption Center':travel(s.page,s.poll,s.tick,'global66ab54',0x3ca4,'Adoption Center')
    travel(s.page,s.poll,s.tick,'global66aacc',0x3c90,'Family Room')
    open_general(s.page);door=s.page.locator(DIALOG+' [data-native-control-id="1028"]')
    if door.get_attribute('aria-checked')!='true':door.click()
    s.page.locator(DIALOG).get_by_label('Close window',exact=True).click();s.page.locator(DIALOG).wait_for(state='detached')
    e['admission']=admit_native_case_pet(s.page,s.poll,pid);save('admitted')
    end=time.monotonic()+30
    while time.monotonic()<end:
     s.check();state=native(s.page,OBS)
     if any(p['name']==pet_name and p['inArea']and p['state']not in(13,14,15,16)for p in state['pets']):break
     s.page.wait_for_timeout(100)
    else:raise Incomplete('The female cat did not become a stable resident')
    menu(s.page,'^Cheat Options');panel=s.page.locator('[data-browser-options=cheat]');panel.wait_for(state='visible');ready="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'";s.poll(ready);panel.locator('[data-cheat-tab=toys]').click();assert panel.locator('[data-cheat-tab=toys]').get_attribute('aria-selected')=='true';panel.get_by_role('button',name='Unlock supported toys',exact=True).click();s.poll(ready);assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
    if native(s.page,CASE)['size']!=1:
     b=native(s.page,BUTTON,['global66ab54',0x3cc4]);s.page.mouse.move(b['x'],b['y']);s.page.mouse.down();s.wait(2);s.page.mouse.up();s.wait(10)
    row=native(s.page,CASE_ROW,'Nest Bed.toy')
    for _ in range(6):
     if row:break
     nav=native(s.page,NAV,'Nest Bed.toy');assert nav['index']>=0,nav;s.move(*centre(nav['knob']));s.page.mouse.down();s.wait(3)
     try:
      for _ in range(5):
       nav=native(s.page,NAV,'Nest Bed.toy');target=min(nav['max']-.1,nav['index']//nav['columns']+.5);desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0];s.move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],steps=1);s.wait(5)
       if native(s.page,CASE_ROW,'Nest Bed.toy'):break
     finally:s.page.mouse.up()
     s.wait(5);row=native(s.page,CASE_ROW,'Nest Bed.toy')
    assert row,'Nest Bed Case row unavailable'
    s.move(row['x'],row['y']);s.page.mouse.down();s.wait(3)
    try:
     assert native(s.page,SNAP,pid)['bed']['held'];s.move(650,500,steps=12);s.wait(5)
    finally:s.page.mouse.up()
    s.rest();s.wait(25);e['placed']=native(s.page,SNAP,pid);assert e['placed']['bed']['inArea'];save('bed-placed')
    e['caseCollapse']=close_case(s);case_rect='R=>{const q=R.owners.world.global66ab54.execution;return[q.field140,q.field144,q.field148,q.field14c]}';prior=None;e['caseSettling']=[]
    for _ in range(10):
     current=native(s.page,case_rect);e['caseSettling'].append(current)
     if current==prior:break
     prior=current;s.wait(2)
    else:raise Incomplete('Publicly collapsed Case geometry did not settle')
    save('case-collapsed-settled')
    point=native(s.page,"async(R,C,G,id)=>(await import('/__nested/probe.mjs')).liftPoint(R,id)",pid);e['liftPoint']=point
    if not point or point.get('missing'):raise Incomplete('No single verified public lift point')
    e['caseBeforeLift']=native(s.page,'R=>{const s=R.owners.world.global66ab54.execution;return[s.field140,s.field144,s.field148,s.field14c]}');x,y=point['native'];l,t,r,b=e['caseBeforeLift'];save('verified-lift-point')
    if l<=x<r and t<=y<b:raise Incomplete('Verified pet lift point is occluded by the Case')
    s.page.screenshot(path=str(out/'before-lift.png'));s.page.mouse.move(point['x'],point['y']);s.page.mouse.down(button='right');s.wait(3)
    try:
     e['lifted']=native(s.page,SNAP,pid);save('single-public-lift')
     if not e['lifted']['pet']['held']:raise Incomplete('Single public lift did not hold the female cat')
     if not e['lifted']['pet']['baskable']or not e['lifted']['bed']['inArea']:raise Incomplete('Native Nest Bed drop eligibility is absent')
     observe="async(R,C,G,id)=>(await import('/__nested/probe.mjs')).heldDropSnapshot(R,id)";e['dropCalibration']=[]
     for adjustment in range(9):
      g=native(s.page,observe,pid);e['dropCalibration'].append(g);save('held-drop-calibration')
      if not(g['direct']and g['held']and g['state']==9 and g['motherId']==-1 and not g['runaway']and g['bedChildren']==0):raise Incomplete('Original dropped-basket owner/type prerequisites absent')
      if g['inside']:break
      if adjustment==8:raise Incomplete('Held geometry did not converge within eight public moves')
      x=g['cursor'][0]+g['aim'][0]-g['point'][0];y=g['cursor'][1]+g['aim'][1]-g['point'][1];tr=g['transform']
      if not(0<=x<tr['clientWidth']and 0<=y<tr['clientHeight']):raise Incomplete('Calibrated public drop point is outside client')
      s.page.mouse.move(tr['left']+x*tr['width']/tr['clientWidth'],tr['top']+y*tr['height']/tr['clientHeight'],steps=1);s.wait(2)
     s.page.screenshot(path=str(out/'held-before-drop.png'));e['immediatelyBeforeRelease']=native(s.page,observe,pid);save('eligible-before-release')
     g=e['immediatelyBeforeRelease']
     if not(g['inside']and g['direct']and g['held']and g['state']==9 and g['motherId']==-1 and not g['runaway']and g['bedChildren']==0):raise Incomplete('Original basket eligibility changed before release')
    finally:s.page.mouse.up(button='right')
    s.rest();start=s.tick();end=time.monotonic()+15;e['restingTrace']=[]
    while time.monotonic()<end and s.tick()-start<=200:
     s.check();row=native(s.page,SNAP,pid);e['restingTrace'].append(row)
     if row['pet']['state']in(40,41)and row['pet']['host']==row['bed']['host']and row['pet']['target']==row['bed']['token']:break
     s.page.wait_for_timeout(50)
    else:raise Incomplete('Public drop did not reach supported resting state within200updates/15seconds')
    if time.monotonic()>end or row['tick']-start>200:raise Incomplete('Resting state arrived outside bound')
    menu(s.page,'^Debug Options');panel=s.page.locator('[data-browser-options=debug]');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click()
    e['beforeSave']=native(s.page,"async(R,C,G,id)=>(await import('/__nested/probe.mjs')).inspectNestedPet(R.owners.world,R.owners.heap,id)",pid);e['beforeHeads']=s.page.evaluate(HEADS);s.page.screenshot(path=str(out/'resting-before-save.png'));save('paused-real-resting-state')
    e['save']=native(s.page,'(R,C,G,id)=>R.saveNestedForTest(id)',pid);assert e['save']['result']=={'saved':1,'failed':0,'error':None},e['save'];e['committed']=s.page.evaluate(HEADS);assert len(e['committed'])==1 and e['committed'][0]['id']!=e['beforeHeads'][0]['id']
    tree=ast.parse((ROOT/'tests/petz/check_browser_native_active_pet_autosave.py').read_text(encoding='utf8'));editor=next(n.value.value for n in ast.walk(tree)if isinstance(n,ast.Assign)and any(isinstance(t,ast.Name)and t.id=='editor'for t in n.targets));decoded=subprocess.run(['node','--input-type=module','-e',editor],input=json.dumps({'original':e['imported'][0]['encoded'],'saved':e['committed'][0]['encoded'],'name':pet_name,'runtime':'main'}),capture_output=True,text=True,cwd=ROOT,timeout=20);e['decode']={'code':decoded.returncode,'stdout':decoded.stdout,'stderr':decoded.stderr};assert decoded.returncode==0,decoded.stderr;save('controlled-active-commit')
    s.page.reload();s.modules();e['reloadedFiles']=s.page.evaluate(HEADS);assert e['reloadedFiles']==e['committed'];s.start_game();assert ('worker'if application_worker(s.page)else'main')==a.runtime
    current=native(s.page,AREA)
    if current!='Family Room':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
    e['reloadAdmission']=admit_native_case_pet(s.page,s.poll,pid);e['reloadRoster']=native(s.page,ROSTER);assert [r['name']for r in e['reloadRoster']['rows']]==[pet_name];assert e['reloadRoster']['rows'][0]['live'];s.page.screenshot(path=str(out/'reloaded-pet.png'));e['status']='passed';save('reload-exact')
   except Incomplete as error:
    e['status']='incomplete';e['reason']=str(error)
    if s:
     try:e['incompleteSnapshot']=native(s.page,SNAP,pid);s.page.screenshot(path=str(out/'incomplete.png'))
     except Exception as second:e['incompleteCaptureError']=repr(second)
    save('incomplete')
   except BaseException as error:
    e['status']='failed';e['error']=repr(error);e['traceback']=traceback.format_exc()
    if s:
     try:e['failure']=capture_failure(s,out,native);e['failure']['nested']=native(s.page,SNAP,pid)
     except Exception as second:e['failureCaptureError']=repr(second)
    save('failure')
   finally:
    if s:
     for button in ['left','right']:
      try:s.page.mouse.up(button=button)
      except Exception as error:e.setdefault('cleanupErrors',[]).append(str(error))
     try:e['closed']=close_game(s.page,s.poll);strict_close(e['closed'])
     except Exception as error:e['closeError']=repr(error);e['status']='failed'
     try:s.close()
     except Exception as error:e['contextError']=repr(error);e['status']='failed'
    browser.close()
 finally:
  server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changedSource']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed'else 2 if e['status']=='incomplete'else 1
if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path,required=True);parser.add_argument('--child',action='store_true');a=parser.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);build_pets(a.out/'pets','femaleCat');started=time.monotonic()  # the child takes the build again
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);timed=False;(a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}));raise SystemExit(code)
