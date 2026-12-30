"""One natural dog conception, public Save Petz and fresh native readback. No clock/source overrides.

The dogs are a pair that has lived together: the male and the female dog built through the port's adoption and saved
after 2,000 updates in one Family Room (native_natural_dog_workflow.built_inputs), as a player's pair has. Newly built
dogs that had never met did not court within the first window (no Mate goal in 12,000 updates), and the pair that had
lived together did not either, so the window is now 36,000 updates / 2,100 seconds (native_natural_dog_workflow
WINDOW_UPDATES, WINDOW_SECONDS) and the watchdog 300 seconds longer. When it stops, the console line gives the reason."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from types import SimpleNamespace
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.check_browser_native_active_pet_autosave import HEADS,public_autosave
from tests.petz.check_browser_native_options import open_general,DIALOG,menu
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_application_context import native,application_worker,answer_certificates
from tests.petz.native_manual_save import save_petz
from tests.petz.native_natural_dog_workflow import FAMILY,ACTORS,Incomplete,built_inputs,admit_pair_member,observe,WINDOW_SECONDS
from tests.petz.built_pets import names
from tests.petz.native_natural_dog_observer_source import source
LOCAL=Path(__file__).resolve().parent
# The watched child gets the observation window and 300 seconds for start-up, admission, save and readback.
WATCHDOG_SECONDS=WINDOW_SECONDS+300

def assert_pregnancy(rows,initial):
 female,male=names()['femaleDog'],names()['maleDog']
 by={r['name']:r for r in rows};mother=by[female];father=by[male];original={r['name']:r for r in initial}
 assert mother['pregnant'] and 1<=mother['offspringCount']<=4,mother
 assert mother['conceptionTime']>0 and all(mother['offspringLnz'][:mother['offspringCount']]),mother
 for name in [male,female]:assert by[name]['guid']==original[name]['guid'],name
 assert mother['pregnancyMother']=={'name':female,'guid':original[female]['guid']}
 assert mother['pregnancyFather']=={'name':male,'guid':original[male]['guid']}
 assert not father['pregnant']
 return {k:mother[k] for k in ['guid','pregnant','offspringCount','conceptionTime','pregnancyMother','pregnancyFather','offspringLnz']}

def child(args):
 out=args.out;inputs=built_inputs(out);female,male=names()['femaleDog'],names()['maleDog'];served=source().encode('utf8');files=sorted(set([*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.json'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('tests').glob('*.py'),*ROOT.joinpath('tests').glob('*.js'),*ROOT.joinpath('tests').glob('*.mjs'),*ROOT.joinpath('server').rglob('*.py'),*[LOCAL/'check_browser_native_natural_dog_conception.py',LOCAL/'native_natural_dog_workflow.py',LOCAL/'native_natural_dog_observer_source.py',LOCAL/'test_browser_native_natural_dog_conception.py'],*[Path(x['path'])for x in inputs.values()]]))
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
 proof={'before':hashes(),'observerSha256':hashlib.sha256(served).hexdigest()};e={'status':'running','scope':__doc__,'runtime':args.runtime,'inputs':inputs,'trace':[]};page=poll=context=browser=None
 def save(stage):
  e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8');print(stage,flush=True)
 last_sample={'tick':-100,'goals':None}
 def record(row):
  if row['stage']=='natural-observation':
   goals=[(p['id'],p['goal'],p['state'])for p in row['actors']['pets']]
   if goals==last_sample['goals'] and row['elapsedUpdates']-last_sample['tick']<100:return
   last_sample.update(tick=row['elapsedUpdates'],goals=goals)
  e['trace'].append(row)
  if row['stage']!='natural-observation' or len(e['trace'])%20==0:save(row['stage'])
 for p in [LOCAL/'check_browser_native_natural_dog_conception.py',LOCAL/'native_natural_dog_workflow.py',LOCAL/'native_natural_dog_observer_source.py',LOCAL/'test_browser_native_natural_dog_conception.py']:(out/p.name).write_bytes(p.read_bytes())
 (out/'served-family.mjs').write_bytes(served)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path.split('?')[0]==FAMILY:self.send_data(200,served,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900})
   try:
    page,errors,poll,tick=activated_start(context,origin,args.runtime);assert bool(application_worker(page))==(args.runtime=='worker')
    for name,entry in inputs.items():
     page.locator('input[type=file][accept=".pet"]').set_input_files(entry['path']);page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
     end=time.monotonic()+15
     while time.monotonic()<end:
      heads=page.evaluate(HEADS)
      if any(f['name']==name+'.pet'for f in heads):break
      page.wait_for_timeout(50)
     else:raise AssertionError('Imported PET was not committed')
    e['imported']=page.evaluate(HEADS);assert {f['name'] for f in e['imported']}=={n+'.pet' for n in inputs}
    for f in e['imported']:assert f['id']==inputs[f['name'][:-4]]['sha256'],'Imported content hash differs from the built file'
    e['importClose']=close_game(page,poll);strict_close(e['importClose']);page.close();page=None
    page,errors,poll,tick=activated_start(context,origin,args.runtime);assert bool(application_worker(page))==(args.runtime=='worker')
    # A dog the game brings out at start-up earns the Happy Pet Certificate at once (both are 51): answered first.
    e['startCertificates']=answer_certificates(page,2000)
    shell=SimpleNamespace(page=page);e['autosaveDisabled']=public_autosave(shell,False)
    if native(page,AREA)!='Adoption Center':travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center')
    travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
    open_general(page);door=page.locator(DIALOG+' [data-native-control-id="1028"]')
    if door.get_attribute('aria-checked')!='true':door.click()
    page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached')
    assert native(page,ACTORS)['doorLocked']
    for entry in inputs.values():admit_pair_member(page,poll,tick,entry['id'],record)
    family=lambda:native(page,'(R,C)=>C.inspectFamily(R)',fixtures=FAMILY)
    initial=family();e['initial']=initial
    assert {r['name'] for r in initial['rows']}==set(inputs)
    originals={r['name']:r for r in initial['rows']}
    assert originals[male]['sex']==0 and originals[female]['sex']==1
    assert originals[male]['guid']!=originals[female]['guid']
    assert all(r['age']>=30 and not r['pregnant'] and not r['dependent']for r in initial['rows'])
    t=native(page,ACTORS)['transform'];page.mouse.move(t['left']+t['width']//2*t['sx'],t['top']+40*t['sy']);save('natural-window-start')
    def check():
     state=page.evaluate('()=>entryModule.applicationSession.snapshot()')
     if state.get('error')or state['phase']=='failed'or errors:raise RuntimeError({'session':state,'errors':errors})
    e['conception']=observe(page,check,family,record,[v['id'] for v in inputs.values()],female);assert_pregnancy(e['conception']['family']['rows'],initial['rows'])
    # Pause through the public Debug button to freeze the ordinary save/readback checkpoint.
    menu(page,'^Debug Options');panel=page.locator('[data-browser-options=debug]');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click()
    poll("()=>entryModule.applicationSession.snapshot().application.loop.running===false",timeout=10)
    pause_end=time.monotonic()+10
    while time.monotonic()<pause_end:
     debug=native(page,'R=>R.debugOptions.status()')
     if debug['paused'] and not debug['busy']:break
     page.wait_for_timeout(50)
    else:raise AssertionError({'publicPauseNotQuiescent':debug})
    paused_tick=tick();page.wait_for_timeout(150);assert tick()==paused_tick,'Public pause must freeze native tick before save'
    e['pausedCheckpoint']={'tick':paused_tick,'snapshot':page.evaluate('()=>entryModule.applicationSession.snapshot()')}
    e['beforeManualSave']=page.evaluate(HEADS);save_petz(page)
    poll("()=>[...document.querySelectorAll('[role=status]')].some(n=>/^Saved [0-9]+ pets? in this browser\\.$/.test(n.textContent))",timeout=30)
    e['committed']=page.evaluate(HEADS);before={f['name']:f for f in e['imported']};after={f['name']:f for f in e['committed']};assert set(after)==set(before)
    assert after[female+'.pet']['id']!=before[female+'.pet']['id'],'Pregnancy must change the imported saved content'
    e['readback']=native(page,'(R,C)=>C.durableFamily(R)',fixtures=FAMILY);signature=assert_pregnancy([f['pet'] for f in e['readback']],initial['rows'])
    assert signature==assert_pregnancy(e['conception']['family']['rows'],initial['rows'])
    page.screenshot(path=str(out/'saved-conception.png'));save('public-save-fresh-native-readback')
    e['conceptionClose']=close_game(page,poll);strict_close(e['conceptionClose']);page.close();page=None
    page,errors,poll,tick=activated_start(context,origin,args.runtime);assert bool(application_worker(page))==(args.runtime=='worker')
    e['freshRuntime']=native(page,'(R,C)=>C.inspectFamily(R)',fixtures=FAMILY)
    assert assert_pregnancy(e['freshRuntime']['rows'],initial['rows'])==signature
    e['freshReadback']=native(page,'(R,C)=>C.durableFamily(R)',fixtures=FAMILY);assert assert_pregnancy([f['pet']for f in e['freshReadback']],initial['rows'])==signature
    assert not errors,errors;e['status']='passed';save('fresh-runtime-pregnancy-restored')
   except Incomplete as error:e.update(status='incomplete',reason=str(error));save('incomplete');print(json.dumps({'stage':'incomplete','reason':str(error)}),flush=True)
   except BaseException as error:e.update(status='failed',error=repr(error),traceback=traceback.format_exc());save('failed');print(json.dumps({'stage':'failed','error':repr(error)}),flush=True)
   finally:
    if page is None and context:
     remaining=[p for p in context.pages if not p.is_closed()]
     if remaining:
      page=remaining[-1];e['recoveredStartupPage']=True
      def failure_poll(expression,arg=None,timeout=30):
       deadline=time.monotonic()+min(timeout,30)
       while time.monotonic()<deadline:
        if page.evaluate(expression,arg):return
        page.wait_for_timeout(50)
       raise AssertionError('Failure-cleanup condition timeout')
      poll=failure_poll
    if page:
     try:e['finalSnapshot']=page.evaluate('()=>entryModule.applicationSession.snapshot()');e['finalActors']=native(page,ACTORS);page.screenshot(path=str(out/'terminal.png'))
     except Exception as error:e['captureError']=repr(error);e['status']='failed'
     for button in ['left','right']:
      try:page.mouse.up(button=button)
      except Exception as error:e.setdefault('cleanupErrors',[]).append(repr(error));e['status']='failed'
     try:e['finalClose']=close_game(page,poll);strict_close(e['finalClose'])
     except Exception as error:e['closeError']=repr(error);e['status']='failed'
    for owner in [context,browser]:
     if owner:
      try:owner.close()
      except Exception as error:e.setdefault('cleanupErrors',[]).append(repr(error));e['status']='failed'
 finally:
  server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changedSource']:e['status']='failed'
  (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf8');save('terminal')
 return 0 if e['status']=='passed'else 2 if e['status']=='incomplete'else 1

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);built_inputs(a.out,reuse=False);started=time.monotonic()  # the child takes the build again
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out),'--runtime',a.runtime],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);timed=False
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':WATCHDOG_SECONDS}))
  try:code=proc.wait(timeout=WATCHDOG_SECONDS)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}))
 # Why the child stopped, from its evidence: on the console, not only in run.log.
 try:evidence=json.loads((a.out/'evidence.json').read_text(encoding='utf8'))
 except (OSError,ValueError):evidence={}
 print(json.dumps({'status':evidence.get('status'),'reason':evidence.get('reason'),'error':evidence.get('error'),'exitCode':code,'timedOut':timed}),flush=True)
 raise SystemExit(code)
