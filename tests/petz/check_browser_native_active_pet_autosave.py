"""One real default sixty-second interval after public enable; exact durable reload and bounded native cleanup. No deadline/source overrides."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_selected_box_helpers import ready,ready_group,capture_failure,OBS
from tests.petz.check_browser_native_options import open_general,DIALOG
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.built_pets import build_pets
from tests.petz.native_case_admission_browser import admit_native_case_pet,CAT_ID
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
LOCAL=Path(__file__).resolve().parent
class Incomplete(Exception):pass
# The pets of each runtime, built through the port's adoption (tests/petz/built_pets.py) under --out/pets by the
# watchdog parent and taken again by the child: the main thread's two cats, the female cat the active pet, and the
# worker's sow with her litter of three by the boar (her file holds them), the family that comes out with her.
PETS={'main':('maleCat','femaleCat'),'worker':({'role':'sow','litter':{'sire':'boar','size':3}},)}
def built_pets(out,runtime,reuse=True):return build_pets(Path(out)/'pets',*PETS[runtime],reuse=reuse)
HEADS="""async()=>{const{openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),s=await openBrowserNativePetStorage();try{return(await s.loadFiles()).map(f=>({name:f.name,id:f.id,stat:f.stat,encoded:btoa(Array.from(f.bytes,b=>String.fromCharCode(b)).join(''))}));}finally{s.close();}}"""
ROSTER=r"""async R=>{const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const{world:w,heap:h,manager:m}=R.owners,reg=w.getNativePetRegistry(),infos=reg.infoRows(),text=b=>String.fromCharCode(...b).split('\0')[0],pets=m.actors.slice(0,m.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution.field0));return{tick:R.snapshot().tick,rows:reg.descriptorRows().map((r,i)=>{const info=infos[i]?.fieldc,live=pets.filter(a=>a.execution.field4b64===info&&!(a.execution.field39a8&512));return{name:text(r.field2),id:r.field0&65535,dependent:info?!!h.bytes(info,0x5bbb2,1)[0]:null,infoTimestamp:info?.field48??null,live:live.map(a=>({id:a.execution.field3694&65535,state:a.execution.field3d04,inArea:a.execution.field3b58?.fieldc===w.global66a820,saveable:a.execution.flag366a,inactive:a.execution.flag1c8&255,active:!(a.execution.flag1c8&255)&&a.execution.field3b58?.fieldc===w.global66a820}))};})};}"""
class Session(soak.Session):
 def __init__(self,browser,origin,runtime,files):
  self.context=browser.new_context(viewport={'width':1200,'height':900});self.page=self.context.new_page();self.errors=[];self.notices=[];self.dialogs=[];self.log=print;self.limited=False
  self.page.on('pageerror',lambda e:self.errors.append(str(e)));self.page.on('console',lambda m:self.errors.append(m.text)if m.type=='error'and not m.text.startswith('Failed to load resource:')else None)
  self.page.goto(origin+('/petz/?runtime=main'if runtime=='main'else'/petz/'));self.modules()
  for path in files:
   self.page.locator('input[type=file]').set_input_files(str(path))
   self.page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
   end=time.monotonic()+30
   while not any(f['name']==Path(path).name for f in self.page.evaluate(HEADS)):
    if time.monotonic()>end:raise AssertionError('Import not committed')
    self.page.wait_for_timeout(50)
  self.imported=self.page.evaluate(HEADS);self.start_game();self.runtime='worker'if application_worker(self.page)else'main';assert self.runtime==runtime
 def modules(self):self.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 def start_game(self):
  self.page.get_by_role('button',name='Run',exact=True).click();end=time.monotonic()+100
  while time.monotonic()<end:
   state=self.check()
   if state['phase']=='playing'and state['tick']>=20:return
   start=self.page.get_by_role('button',name='Start game',exact=True)
   if start.count()and start.is_visible():start.click()
   dialog=self.page.locator('[role=dialog]').last
   if dialog.count():
    for control in ('10001','10002'):
     b=dialog.locator(f'[data-native-control-id="{control}"]')
     if b.count()and b.is_enabled():b.click();break
   self.page.wait_for_timeout(100)
  raise AssertionError('Startup deadline')
def public_autosave(s,enabled):
 open_general(s.page);panel=s.page.locator('[data-port-general-options]')
 assert panel.get_by_label('Save every',exact=True).input_value()=='60'
 box=panel.get_by_label('Automatically save active pets',exact=True)
 box.check() if enabled else box.uncheck()
 s.page.locator(DIALOG).get_by_label('Close window',exact=True).click();s.page.locator(DIALOG).wait_for(state='detached')
 end=time.monotonic()+10
 while time.monotonic()<end:
  value=s.page.evaluate("()=>entryModule.applicationSession.snapshot().application.autosave")
  if value['enabled']==enabled and value['intervalSeconds']==60:return value
  s.page.wait_for_timeout(50)
 raise AssertionError({'publicAutosaveSettingTimeout':value})

def setup_workload(s,runtime,pets,record=lambda value:None):
 active=next(r for r in pets if r['role'] in ('femaleCat','sow'))  # the female cat, or the sow and her litter
 result={'before':native(s.page,OBS),'trace':[]}
 def checkpoint(stage):
  result['stage']=stage
  result['trace'].append({'stage':stage,'observed':native(s.page,OBS),'case':native(s.page,"R=>{const s=R.owners.world.global66ab54?.execution;return s?{mode:s.field3c60,rect:[s.field140,s.field144,s.field148,s.field14c]}:null;}")})
  record(result)
 checkpoint('before-public-setup')
 result['openingAutosave']=s.page.evaluate("()=>entryModule.applicationSession.snapshot().application.autosave");assert result['openingAutosave']['enabled'] and result['openingAutosave']['intervalSeconds']==60
 result['disabledAutosave']=public_autosave(s,False);checkpoint('autosave-publicly-disabled')
 if runtime=='worker':
  current=native(s.page,AREA)
  if current!='Family Room':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
  checkpoint('before-mother-admission');result['motherAdmission']=ready(s,active['name']);checkpoint('mother-admitted');s.rest();s.wait(20);checkpoint('before-family-readiness')
  result['family']=ready_group(s,[active['name'],*active['litter']])
 else:
  current=native(s.page,AREA)
  if current!='Adoption Center':travel(s.page,s.poll,s.tick,'global66ab54',0x3ca4,'Adoption Center')
  checkpoint('adoption-center-put-away');assert not any(p['active'] for r in native(s.page,ROSTER)['rows'] for p in r['live'])
  travel(s.page,s.poll,s.tick,'global66aacc',0x3c90,'Family Room');checkpoint('family-room-cleared')
  open_general(s.page);door=s.page.locator(DIALOG+' [data-native-control-id="1028"]')
  if door.get_attribute('aria-checked')!='true':door.click()
  s.page.locator(DIALOG).get_by_label('Close window',exact=True).click();s.page.locator(DIALOG).wait_for(state='detached')
  result['doorLocked']=native(s.page,'R=>!!R.owners.world.getShlGlobals().flag3f2');assert result['doorLocked']
  checkpoint('door-locked-before-admission');result['admission']=admit_native_case_pet(s.page,s.poll,native(s.page,CAT_ID,active['name']));checkpoint('public-admission-returned');s.rest();end=time.monotonic()+30;nextRecord=0
  while time.monotonic()<end:
   s.check();current=native(s.page,OBS)
   if time.monotonic()>=nextRecord:checkpoint('awaiting-stable-resident');nextRecord=time.monotonic()+1
   residents=[p for p in current['pets']if p['name']==active['name']and p['inArea']and p['state']not in(13,14,15,16)]
   if len(residents)==1:result['resident']=residents[0];break
   s.page.wait_for_timeout(100)
  else:raise AssertionError({'noStableSingletonAfterPublicDoorLock':current})
 result['after']=native(s.page,OBS)
 if runtime=='main':
  rows=native(s.page,ROSTER)['rows'];assert [r['name'] for r in rows if any(p['active'] for p in r['live'])]==[active['name']],rows
 checkpoint('setup-complete');return result

def child(a):
 out=a.out;out.mkdir(parents=True,exist_ok=True);pets=built_pets(out,a.runtime);files=[*(p for folder in['web/petz','web/shared','web/content','web/vendor','server/petz','server/shared','tests/petz','tests/shared']for p in(ROOT/folder).rglob('*')if p.is_file()and p.suffix in{'.js','.mjs','.json','.py','.wasm'}),Path(__file__),ROOT/'web/content/ui-en.json',ROOT/'web/petz/pet-save.js',ROOT/'tests/petz/native-logical-residency-fixture.mjs',*[r['file'] for r in pets]]
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in files};proof={'before':hashes()};e={'status':'running','runtime':a.runtime,'scope':__doc__};s=None
 def save(stage):e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8');(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path.split('?')[0]=='/tests/petz/native-logical-residency-fixture.mjs':
    self.send_data(200,(ROOT/'tests/petz/native-logical-residency-fixture.mjs').read_bytes(),'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();(out/'check.py').write_bytes(Path(__file__).read_bytes())
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    save('startup');s=Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[r['file'] for r in pets]);e['imported']=s.imported
    def record_setup(value):e['setup']=value;save('public-workload-setup')
    e['setup']=setup_workload(s,a.runtime,pets,record_setup)
    e['beforeRoster']=native(s.page,ROSTER);rows=e['beforeRoster']['rows'];active=[r for r in rows if any(p['active'] for p in r['live'])and not r['dependent']];assert len(active)==1,rows
    active_name=active[0]['name']+'.pet';inactive=[r['name']+'.pet'for r in rows if not any(p['active'] for p in r['live'])and not r['dependent']]
    e['activeFile']=active_name;e['inactiveFiles']=inactive
    if a.runtime=='main':assert len(inactive)==1,rows
    snap=lambda:s.page.evaluate("()=>entryModule.applicationSession.snapshot().application.autosave")
    e['enabledAutosave']=public_autosave(s,True)
    initial=snap();e['initialAutosave']=initial;assert initial['enabled']and initial['intervalSeconds']==60,initial
    assert initial['nextDueAt']-initial['armedAt']==60000,initial
    e['setupCompletedAt']=native(s.page,'()=>performance.now()')
    if initial['attempts']or e['setupCompletedAt']>=initial['nextDueAt']:raise Incomplete('Public enable baseline crossed its natural sixty-second deadline; no retry/reset performed')
    e['beforeHeads']=s.page.evaluate(HEADS);s.page.evaluate("()=>{window.__autoFrames=[];let old=performance.now();function f(t){if(window.__autoFrames){if(__autoFrames.length<10000)__autoFrames.push({at:t,gap:t-old});old=t;requestAnimationFrame(f);}}requestAnimationFrame(f);}")
    e['samples']=[];end=time.monotonic()+90;save('waiting-natural-default-deadline')
    while time.monotonic()<end:
     s.check();v=snap();row={'pageAt':s.page.evaluate('()=>performance.now()'),'autosave':v,'roster':native(s.page,ROSTER)}
     if a.runtime=='worker':row['logical']=native(s.page,'(R,C,G)=>G.__pigLogicalObserver.snapshot()');assert row['logical']['valid'],row
     live_names=[r['name']+'.pet'for r in row['roster']['rows']if any(p['active'] for p in r['live'])and not r['dependent']]
     assert live_names==[active_name],row
     if a.runtime=='main':
      live=next(r for r in row['roster']['rows']if r['name']+'.pet'==active_name)['live']
      assert len(live)==1 and live[0]['active']and live[0]['state']not in(13,14,15,16),row
     e['samples'].append(row)
     assert v['state']!='failed',v
     if v['completed']>=1:e['savedAutosave']=v;break
     s.page.wait_for_timeout(250)
    else:raise AssertionError('No real default autosave within observation deadline')
    assert v['attempts']==1 and v['completed']==1 and v['saved']==1 and v['failed']==0,v
    assert v['lastStartedAt']>=initial['nextDueAt'],v
    assert v['durationMs']>=0 and v['lastCompletedAt']>=v['lastStartedAt'] and v['tickAfter']>=v['tickBefore'],v
    e['committed']=s.page.evaluate(HEADS);before={f['name']:f for f in e['beforeHeads']};after={f['name']:f for f in e['committed']};assert set(after)==set(before)
    assert after[active_name]['id']!=before[active_name]['id'],'Active serialized content must change, not only stat'
    editor="""import fs from 'node:fs';import * as p from './web/petz/pet-save.js';import assert from 'node:assert/strict';const input=JSON.parse(fs.readFileSync(0,'utf8'));const inspect=encoded=>{const b=new Uint8Array(Buffer.from(encoded,'base64')),h=p.inspectPetHeader(b),a=p.inspectPetAppearance(b);assert.equal(h.name,input.name);assert.equal(a.payloadChecksumVerified,true);const result={header:h,checksumVerified:true,structural:{}};for(const method of ['inspectPetBehavior','inspectPetAssociations']){try{p[method](b);result.structural[method]={supported:true};}catch(error){result.structural[method]={supported:false,error:error.message};}}return result;};const original=inspect(input.original),saved=inspect(input.saved);if(input.runtime==='main'){for(const result of [original,saved])for(const status of Object.values(result.structural))assert.equal(status.supported,true,JSON.stringify(status));}else{for(const method of Object.keys(saved.structural)){assert.deepEqual(saved.structural[method],original.structural[method]);if(!saved.structural[method].supported)assert.equal(saved.structural[method].error,'Ambiguous family boundary marker in the remaining pet payload.');}}console.log(JSON.stringify({original,saved,scope:input.runtime==='worker'?'Independent header/checksum mandatory; identical known unsupported family structure; native four-member reload required':'Independent header/checksum and behavior/associations required'}));"""
    original=next(f for f in e['imported'] if f['name']==active_name)
    decoded=subprocess.run(['node','--input-type=module','-e',editor],input=json.dumps({'original':original['encoded'],'saved':after[active_name]['encoded'],'name':active_name[:-4],'runtime':a.runtime}),text=True,capture_output=True,timeout=20,cwd=ROOT)
    e['independentEditorRaw']={'returncode':decoded.returncode,'stdout':decoded.stdout,'stderr':decoded.stderr}
    assert decoded.returncode==0,decoded.stderr
    e['independentEditor']=json.loads(decoded.stdout)
    e['savedRoster']=native(s.page,ROSTER)
    for name in inactive:assert after[name]==before[name],name
    e['pageFrames']=s.page.evaluate('()=>{const a=__autoFrames;window.__autoFrames=null;return a;}');s.page.screenshot(path=str(out/'after-autosave.png'));save('automatic-commit')
    # Abrupt refresh first: do not let native Close rewrite the evidence.
    s.page.reload();s.limited=False;s.modules();e['afterAbruptReload']=s.page.evaluate(HEADS);assert e['afterAbruptReload']==e['committed']
    s.start_game();assert ('worker'if application_worker(s.page)else'main')==a.runtime
    def record_reload(value):e['reloadSetup']=value;save('public-reload-setup')
    e['reloadSetup']=setup_workload(s,a.runtime,pets,record_reload)
    e['reloadEnabledAutosave']=public_autosave(s,True)
    e['reloadRoster']=native(s.page,ROSTER)
    assert {r['name']for r in e['reloadRoster']['rows']}=={r['name']for r in rows}
    s.page.screenshot(path=str(out/'reloaded.png'));e['status']='passed';save('reload-exact-commit')
   except Incomplete as error:
    e['status']='incomplete';e['reason']=str(error);save('incomplete')
   except BaseException as error:
    e['status']='failed';e['error']=repr(error);e['traceback']=traceback.format_exc()
    if s:
     try:
      e['failure']=capture_failure(s,out,native)
      for key,expression in [('roster',ROSTER),('namedActors',OBS)]:
       try:e['failure'][key]=native(s.page,expression)
       except Exception as secondary:e['failure'][key+'Error']=repr(secondary)
     except Exception as secondary:e['captureError']=repr(secondary)
    save('failure')
   finally:
    if s:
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
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);built_pets(a.out,a.runtime,reuse=False);started=time.monotonic()  # the child takes the build again
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);timed=False
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}));raise SystemExit(code)
