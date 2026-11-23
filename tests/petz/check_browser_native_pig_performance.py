"""Unprofiled Pig cadence observation. Its subjects are made by the port's own adoption (tests/petz/build-test-pets.mjs):
a grown sow, a grown boar and a grown male dog as the control.

Example: python -m tests.petz.check_browser_native_pig_performance --subjects Sow Boar --fps 20 60 --out local/pig-performance

PASS means runtime/Close/pins stayed healthy, not a performance threshold.
Natural behavior and newborns remain unchanged; inspect residency and room counts.
No browser starts until explicitly invoked. Fresh profiles, original read-only pets,
public admission/FPS controls, natural behavior, screenshots and strict Close.

firstAdmission applies equally to Pig and control subjects in fresh sessions.
Before opening the Case, a half-second untouched window records elapsed page
time, native ticks and new-content frames. Each actual selection has its own
page-clock start at the menu click. A requestAnimationFrame poll records the
first observed increase of the existing new-content counter for up to five
seconds. Other visible actors can produce that frame. Resident timing is a
separate upper bound from the first native poll confirming the named pet in
the current room outside Case Door states 13 through 16, with its read-only
bit clear. Retry attempts retain their
individual results. A subject already present may have no selection or timing.
These readings neither identify the pet's first painted pixel nor attribute
elapsed time to pet loading, drawing or browser scheduling.
"""
import argparse,hashlib,json,os,subprocess,sys,threading,time,traceback
from pathlib import Path

def autosave_snapshot(page):
 return page.evaluate("()=>entryModule.applicationSession.snapshot().application.autosave")

def disable_autosave_public(page):
 from tests.petz.check_browser_native_options import open_general,DIALOG
 opening=autosave_snapshot(page)
 assert opening is not None,'Runtime autosave diagnostics unavailable'
 open_general(page)
 checkbox=page.locator('[data-port-general-options]').get_by_label('Automatically save active pets',exact=True)
 checkbox.wait_for(state='visible')
 until=time.monotonic()+15
 while not checkbox.is_enabled() or checkbox.is_checked()!=opening['enabled']:
  assert time.monotonic()<until,'Autosave General control did not hydrate'
  page.wait_for_timeout(50)
 checkbox.set_checked(False)
 page.locator(DIALOG+' [data-native-control-id="1"]').click()
 page.locator(DIALOG).wait_for(state='detached')
 page.wait_for_function("()=>{const a=entryModule.applicationSession.snapshot().application.autosave;return a&&!a.enabled&&a.state!=='saving';}")
 committed=autosave_snapshot(page)
 assert committed['intervalSeconds']==opening['intervalSeconds'],(opening,committed)
 return {'opening':opening,'committed':committed}

def assert_autosave_unchanged(before,after):
 assert before is not None and after is not None,(before,after)
 assert not before['enabled'] and not after['enabled'],(before,after)
 assert before['state']!='saving' and after['state']!='saving',(before,after)
 assert after['attempts']==before['attempts'],(before,after)
 assert after['intervalSeconds']==before['intervalSeconds'],(before,after)

ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_options import open_general
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz import pig_first_admission as admission
OBS=r'''async R=>{const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const{world:w,heap:h,manager:m}=R.owners,all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b).split('\0')[0];return{tick:w.getShlGlobals().field368,scene:text(w.global66a820.field32a),actorCount:m.actorCount,heap:h.diagnostics(),stack:h.stackDiagnostics(),pets:all.filter(a=>isNativeBreedVtable(a.execution.field0)).map(a=>{const s=a.execution;let name=null;try{name=text(h.bytes(s.field4b64.field5bbb4.field8));}catch{}return{name,id:s.field3694&65535,state:s.field3d04,newbornState:s.field4918,partnerId:s.field4900,carriedById:s.field4902,ownUpdates:s.field3e1c,action:s.field302c,nextAction:s.field3030,inArea:s.field3b58?.fieldc===w.global66a820,flags:s.field39a8,rect:[s.field140,s.field144,s.field148,s.field14c],balls:s.field3080?{base:s.field3080.field150,added:s.field3080.field10c0}:null};})};}'''

PAGE='''()=>{const r=entryModule.applicationSession.runtime,s=r.presentation();return{time:performance.now(),...r.rateCounters(),presented:s.presented,published:s.published,skipped:s.skipped,intervals:s.intervals.slice(-100)};}'''

def ready(s,name,seconds=90,first_admission=None):
 end=time.monotonic()+seconds;last=None;attempts=0;lastAttempt=0
 pending=False
 def finish(pet=None):
  nonlocal pending
  if pending:
   page=s.page.evaluate(PAGE)
   first_admission['attempts'][-1].update(admission.finish_attempt(s.page.evaluate(admission.FINISH),page,pet))
   pending=False
 while time.monotonic()<end:
  last=native(s.page,OBS);target=next((p for p in last['pets'] if admission.writable_subject(p,name)),None)
  pet=admission.resident_pet(last,name)
  if pet:
   if first_admission is not None:
    finish(pet)
    outcome='resident-without-command'
    if attempts:
     prior=first_admission['attempts'][-1]['priorTarget']
     outcome='resident-after-command' if not prior or not prior['inArea'] else 'already-in-area-before-command'
    first_admission.update(outcome=outcome,
                           resident=pet,scene=last['scene'],nativeTick=last['tick'])
   return last
  if first_admission is not None and 'preEntry' not in first_admission:
   opening=s.page.evaluate(PAGE);s.page.wait_for_timeout(500)
   first_admission['preEntry']=admission.window_summary(opening,s.page.evaluate(PAGE))
   continue  # Recheck residency after the untouched baseline window.
  # A selected pet at the Case Door still owns its slot. Observe its exit
  # without reopening the menu; retry if it returns to the Case.
  if (target is None or not target['inArea']) and time.monotonic()-lastAttempt>=5:
   lastAttempt=time.monotonic()
   slot=native(s.page,soak.CASE_SLOT)
   if slot:
    s.page.mouse.move(slot['x'],slot['y']);s.page.mouse.down();s.wait(2);s.page.mouse.up();s.poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=15)
    rows=s.page.locator('[data-native-popup=true] [data-command-id]').filter(has_text=name)
    if rows.count()==1 and rows.is_enabled():
     if first_admission is not None:
      finish()
      first_admission['attempts'].append({'priorTarget':target,'priorNativeTick':last['tick'],'priorScene':last['scene']})
      rows.evaluate(admission.ARM)
      pending=True
     rows.click();attempts+=1
    else:s.page.keyboard.press('Escape')
    s.rest()
  s.page.wait_for_timeout(200)
 finish()
 raise AssertionError({'admissionTimeout':name,'last':last,'attempts':attempts})

def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
# The page's own sources (the other game's folder is not served to it and may change meanwhile).
def source_pins(root):return{p.relative_to(root).as_posix():digest(p)for folder in('petz','shared','content','vendor')for p in(root/folder).rglob('*')if p.is_file()}
# The subjects by name, as buildNativePet specs: a grown sow, a grown boar, and a grown male dog as the control.
PETS={'Sow':{'name':'Sow','species':'dog','breed':'Pig','sex':'female','age':60,'lnzSeed':18,'pigsBunnies':True},
      'Boar':{'name':'Boar','species':'dog','breed':'Pig','sex':'male','age':60,'lnzSeed':68,'pigsBunnies':True},
      'Terrier':{'name':'Terrier','species':'dog','breed':'Scottie','sex':'male','age':51}}
def child(a):
 out=a.out;out.mkdir(parents=True,exist_ok=True);web=a.web_root;before=source_pins(web)
 a.pet_dir=out/'pets'
 for name in a.subjects:subprocess.run(['node',str(ROOT/'tests/petz/build-test-pets.mjs'),str(a.pet_dir),json.dumps(PETS[name])],cwd=ROOT,check=True,stdout=subprocess.PIPE,text=True)
 inputs={str(a.pet_dir/(name+'.pet')):digest(a.pet_dir/(name+'.pet'))for name in a.subjects}
 files=[Path(__file__),Path(admission.__file__),ROOT/'tests/petz/native-application-persistence-fixture.js',ROOT/'server/shared/server.py',ROOT/'server/shared/crash_reports.py'];fixture_pins={str(p):digest(p)for p in files}
 result={'status':'running','label':a.label,'webRoot':str(web),'scope':'Unprofiled wall-clock cadence under natural behavior; no CPU profiler or image/mask scan during timing. Matched source/input/viewport, not fixed animation or RNG.','subjects':[],'sourceBefore':before,'inputBefore':inputs,'fixtureBefore':fixture_pins}
 def save(stage):result['stage']=stage;(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':20,'frameInterpolation':'pose'},web_root=web,content_images=web/'content/images')
 class Handler(base):
  def do_GET(self):
   if a.pose_packets is not None:
    from tests.petz.pose_packet_collection import source
    packet_source=source(self.path.split('?',1)[0],ROOT,web)
    if packet_source is not None:return self.send_data(200,packet_source,'text/javascript; charset=utf-8')
   if self.path=='/tests/petz/native-application-persistence-fixture.js':
    return self.send_data(200,(ROOT/'tests/petz/native-application-persistence-fixture.js').read_bytes(),'text/javascript; charset=utf-8')
   return super().do_GET()
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    for name in a.subjects:
     s=None;row={'name':name,'phases':[]};result['subjects'].append(row)
     try:
      soak.ADOPTED=a.pet_dir;save(name+' loading');s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}','worker',[name+'.pet'],print);assert s.runtime=='worker'
      row['autosaveConfiguration']=disable_autosave_public(s.page)
      current=native(s.page,AREA)
      if current!='Family Room':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
      row['firstAdmission']={'attempts':[]}
      row['initial']=ready(s,name,first_admission=row['firstAdmission']);s.rest();s.wait(20)
      for fps in a.fps:
       ready(s,name);open_general(s.page);s.page.get_by_label('Presentation FPS',exact=True).select_option(str(fps));s.page.locator('[data-native-dialog-id="128"] [data-native-control-id="1"]').click();s.wait(10);s.rest()
       autosave_before=autosave_snapshot(s.page)
       phase={'fps':fps,'before':native(s.page,OBS),'pageBefore':s.page.evaluate(PAGE),'samples':[]};row['phases'].append(phase);save(f'{name} {fps} begin');start=time.monotonic()
       while time.monotonic()-start<a.seconds:
        s.check();snap=native(s.page,OBS);health=native(s.page,'R=>{const s=R.snapshot();return{state:s.state,stack:s.stack,messages:s.messages};}')
        assert health['state']=='initialized'and not health['messages']['faulted'],health
        phase['samples'].append({'seconds':time.monotonic()-start,'page':s.page.evaluate(PAGE),'native':snap,'residentPetCount':sum(p['inArea'] for p in snap['pets']),'health':health});save(f'{name} {fps} t{phase["samples"][-1]["seconds"]:.1f}')
        s.page.wait_for_timeout(min(5000,max(0,(a.seconds-(time.monotonic()-start))*1000)))
       phase['seconds']=time.monotonic()-start;phase['after']=native(s.page,OBS);phase['pageAfter']=s.page.evaluate(PAGE)
       phase['autosaveBefore']=autosave_before;phase['autosaveAfter']=autosave_snapshot(s.page);assert_autosave_unchanged(phase['autosaveBefore'],phase['autosaveAfter'])
       elapsed=(phase['pageAfter']['time']-phase['pageBefore']['time'])/1000;phase['updatesPerSecond']=(phase['pageAfter']['ticks']-phase['pageBefore']['ticks'])/elapsed;phase['framesPerSecond']=(phase['pageAfter']['frames']-phase['pageBefore']['frames'])/elapsed
       phase['subjectResidentAllSamples']=all(admission.resident_pet(sample['native'],name) is not None for sample in phase['samples'])
       phase['steadyResidency']=admission.steady_residency(phase['before'],phase['samples'],phase['after'],row['firstAdmission'],name)
       phase['confirmedResidentCadence']=({'updatesPerSecond':phase['updatesPerSecond'],'framesPerSecond':phase['framesPerSecond']}
                                         if phase['steadyResidency']['confirmed'] else None)
       s.page.screenshot(path=str(out/f'{name}-{fps}.png'));save(f'{name} {fps} complete')
      if a.pose_packets is not None:
       from tests.petz.pose_packet_collection import collect
       row['posePacketActors']=collect(s,native,OBS,a.pose_packets)
      row['errors']=s.errors;assert not s.errors;row['status']='passed'
     except BaseException as error:row['status']='failed';row['error']=repr(error);row['traceback']=traceback.format_exc();raise
     finally:
      if s:
       try:row['close']=close_game(s.page,s.poll);strict_close(row['close']);save(name+' closed')
       finally:s.close()
    result['status']='passed'
   finally:browser.close()
 except BaseException as error:result['status']='failed';result['error']=repr(error);result['traceback']=traceback.format_exc()
 finally:
  soak.ADOPTED=old;server.shutdown();server.server_close();after=source_pins(web);result['sourceUnchanged']=after==before;result['inputUnchanged']=all(digest(Path(p))==value for p,value in inputs.items());result['fixtureUnchanged']=all(digest(Path(p))==value for p,value in fixture_pins.items())
  if not all(result[k]for k in ['sourceUnchanged','inputUnchanged','fixtureUnchanged']):result['status']='failed'
  save('terminal')
 return 0 if result['status']=='passed'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--web-root',type=Path,default=ROOT/'web');p.add_argument('--label',default='pig-performance');p.add_argument('--seconds',type=int,default=60);p.add_argument('--subjects',nargs='+',choices=list(PETS),default=['Sow'],help='Built subjects, one fresh context each');p.add_argument('--fps',nargs='+',type=int,choices=[20,60],default=[20,60]);p.add_argument('--pose-packets',type=Path,help='Capture the verified sow and the piglet she carries for private offline replay in a new directory outside the checkout');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve();a.web_root=a.web_root.resolve();a.pet_dir=a.pet_dir.resolve();assert 20<=a.seconds<=120;assert all(Path(name).name==name and (a.pet_dir/(name+'.pet')).is_file() for name in a.subjects)
 if a.pose_packets is not None:
  a.pose_packets=a.pose_packets.resolve()
  if a.pose_packets.is_relative_to(ROOT) or a.subjects!=['Sow'] or a.fps!=[60]:p.error('--pose-packets requires an external directory, --subjects Sow and --fps 60')
  if not a.child:a.pose_packets.mkdir(parents=True,exist_ok=False)
 if a.child:raise SystemExit(child(a))
 watchdog=max(600,len(a.subjects)*(180+len(a.fps)*(a.seconds+30)));a.out.mkdir(parents=True,exist_ok=False);started=time.monotonic();env=dict(os.environ,PYTHONUTF8='1',PYTHONIOENCODING='utf-8');command=[sys.executable,str(Path(__file__)),'--child','--out',str(a.out),'--web-root',str(a.web_root),'--label',a.label,'--seconds',str(a.seconds),'--subjects',*a.subjects,'--fps',*[str(fps) for fps in a.fps]]
 if a.pose_packets is not None:command.extend(['--pose-packets',str(a.pose_packets)])
 with(a.out/'run.log').open('wb')as log:
  process=subprocess.Popen(command,cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);(a.out/'process.json').write_text(json.dumps({'pid':process.pid,'watchdogSeconds':watchdog}));timed=False
  try:code=process.wait(timeout=watchdog)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}));print('exit',code,flush=True);raise SystemExit(code)
