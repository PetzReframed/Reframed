"""Selected original Wild West find, public Case export, room travel and refresh.
Only InitTemp's find gate and kind draw are selected; their native RNG calls
still occur. No other spawn, placement, actor or inventory state is changed.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page
from tests.petz.check_browser_native_goto import AREA,BUTTON,travel
from tests.petz.check_browser_native_cleanup import CASE,POINT
from tests.petz.check_browser_native_surprise_lid_case import CASE_DROP
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_family_mode_upgrade import observed_loader,saved_rows,verify_restore
from tests.petz.check_browser_case_search import STATE as SEARCH_STATE

NAMES=['Longhorn Skull','Arrowhead','Fossil','Rattlesnake Tail']
OBS=r'''async(R,C,G,name)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,c=w.global66ab54?.execution,tok=p=>p?h.token(p):0;return{area:String.fromCharCode(...a.field32a).split('\0')[0],tick:R.snapshot().tick,roster:w.global66aa04,gate:G.__westFoundGate,caseRect:c?[c.field140,c.field144,c.field148,c.field14c]:null,actors:m.actors.slice(0,m.actorCount).filter(p=>p?.execution.field0?.module?.container==='Toyz/'+name+'.toy').map(p=>{const s=p.execution;return{token:tok(p),id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,inArea:s.field3b64===a,inCase:!!c&&s.field3b64===c.field3430,selector:s.field399c,saveable:s.flag366a,film:!!s.field3c24,adjectives:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};})};}'''

def source():
 s=(ROOT/'web/petz/native-wild-west-room-contents.js').read_text(encoding='utf-8')
 needle='if(rand()%100<5){const path=NATIVE_WILD_WEST_FOUND_TOYS[(rand()>>>0)%4];';assert s.count(needle)==1
 s=s.replace(needle,"if(selectedFind(rand(),'gate')%100<5){const path=NATIVE_WILD_WEST_FOUND_TOYS[(selectedFind(rand(),'kind')>>>0)%4];")
 s+="\nfunction selectedFind(value,stage){const p=globalThis.__westFoundGate??={enabled:false,index:0,draws:[]};const selected=stage==='gate'?(p.enabled?0:99):p.index;p.draws.push({stage,original:value,selected});return selected;}\n"
 return s.encode()

def run(browser,origin,a):
 context=browser.new_context(viewport={'width':1200,'height':900});e={'status':'running','runtime':a.runtime,'name':a.name,'scope':__doc__};page=None;poll=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2),encoding='utf-8');print(stage,flush=True)
 try:
  page,errors,basepoll,tick=activated_start(context,origin,a.runtime)
  def poll(expr,arg=None,timeout=120):
   deadline=time.monotonic()+timeout
   while time.monotonic()<deadline:
    state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?String(s.error.stack??s.error):null};}")
    if state.get('error')or errors:raise RuntimeError(str(state.get('error')or errors))
    alert=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
    if alert.count()and alert.is_visible():alert.get_by_role('button',name='OK',exact=True).click()
    if page.evaluate(expr,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out: '+expr)
  assert ('worker'if application_worker(page)else'main')==a.runtime
  def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def move(x,y):
   p=native(page,POINT,[x,y]);page.mouse.move(p['x'],p['y'],steps=8);wait(3)
  def go(name):
   here=native(page,AREA)
   if here!=name:travel(page,poll,tick,'global66aacc'if here=='Adoption Center'else'global66ab54',0x3c90 if here=='Adoption Center'else 0x3ca4,name)
   wait(20)
  def state():return native(page,OBS,a.name)
  def held():return [x for x in state()['actors']if x['held']]
  def open_case():
   if native(page,CASE)['size']!=1:
    p=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
   assert native(page,CASE)['size']==1
  go('Family Room');native(page,'(R,C,G,index)=>{G.__westFoundGate={enabled:true,index,draws:[]};}',NAMES.index(a.name));go('Wild West')
  first=state();e['initial']=first;assert first['roster']==0 and len(first['actors'])==1 and first['actors'][0]['inArea']and first['actors'][0]['film'],first
  native(page,'(R,C,G)=>{G.__westFoundGate.enabled=false;}');open_case();row=state()['actors'][0];l,t,r,b=row['rect'];case=state()['caseRect']
  # The default Case grid is behind the pump. Park it in clear floor space
  # through its public handle, also leaving the spawned find unobscured.
  width=case[2]-case[0]
  target=next((x for x in(700,280)if not(l<x+width and r>x and t<case[3]and b>case[1])),None)
  assert target is not None,{'noClearCaseParking':row,'case':case}
  handle=native(page,'R=>{const s=R.owners.world.global66ab54.execution;return[(s.field3bb0+s.field3bb8)/2,(s.field3bb4+s.field3bbc)/2];}')
  move(*handle);page.mouse.down();wait(3);assert native(page,'R=>R.owners.world.global66ab54.execution.field3c38===R.owners.world.global66a338')
  move(handle[0]+target-case[0],handle[1]);page.mouse.up();wait(30)
  parked=state();e['parked']=parked;case=parked['caseRect'];row=parked['actors'][0];l,t,r,b=row['rect']
  assert not(l<case[2]and r>case[0]and t<case[3]and b>case[1]),{'toyOccludedByCase':row,'case':case}
  move((l+r)/2,(t+b)/2);page.screenshot(path=str(a.out/'before-pickup.png'));page.mouse.down();wait(3);e['pickup']=state();assert len(held())==1,e['pickup']
  move(*native(page,CASE_DROP));page.mouse.up();wait(25);e['stored']=state();assert not any(x['inArea']or x['held']for x in e['stored']['actors']),e['stored'];save('exported-to-case')
  go('Family Room');e['afterExit']=state();save('left-wild-west')
  # Public Case search reacquires the stored find; Case admission may replace
  # the room object, so do not require the retired token to survive storage.
  open_case();page.locator('[data-case-search-button=true]').click();edit=page.locator('[data-case-search-field=true] input');edit.wait_for();edit.fill(a.name);wait(5)
  search=native(page,SEARCH_STATE);cells=[search['cells'][i]for i,index in enumerate(search['shown'])if index>=0 and search['paths'][index].endswith(a.name+'.toy')];assert len(cells)==1,search;page.screenshot(path=str(a.out/'case-find.png'))
  move(*cells[0]);page.mouse.down();wait(3);assert len(held())==1,state();move(680,610);page.mouse.up();wait(30)
  before=[x for x in state()['actors']if x['inArea']];assert len(before)==1 and before[0]['saveable']and before[0]['film'],state();e['beforeRefresh']=before[0];save('placed-exported-find')
  deadline=time.monotonic()+15;committed=[]
  while time.monotonic()<deadline:
   stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
   if stored:
    committed=[x for x in saved_rows(stored,2)if x['module']=='Toyz/'+a.name+'.toy']
    if len(committed)==1 and committed[0]['id']==before[0]['id']and committed[0]['properties']==before[0]['adjectives']and committed[0]['rect']==before[0]['rect']:break
   wait(2)
  else:raise AssertionError({'checkpointDidNotMatch':committed,'live':before})
  e['committed']=committed[0];(a.out/'checkpoint.json').write_text(stored,encoding='utf-8');save('committed-export')
  page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");basepoll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}");go('Family Room')
  after=[x for x in state()['actors']if x['inArea']];assert len(after)==1,state();e['restored']=after[0]
  trace=native(page,'(R,C,G)=>G.familyModeRestore??[]');trace=[x for x in trace if x['module']=='Toyz/'+a.name+'.toy'];e['restoreTrace']=trace
  live={**after[0],'module':'Toyz/'+a.name+'.toy','properties':after[0]['adjectives']};verify_restore(committed,{'restoreTrace':trace,'toys':[live]})
  assert after[0]['saveable']==before[0]['saveable']
  assert after[0]['film']and not after[0]['held'];page.screenshot(path=str(a.out/'restored-find.png'));save('restored')
  go('Wild West');e['return']=state();assert not any(x['inArea']for x in e['return']['actors']),e['return'];assert e['return']['gate']['draws']and all(d['selected']==99 for d in e['return']['gate']['draws']if d['stage']=='gate'),e['return']
  go('Family Room');assert len([x for x in state()['actors']if x['inArea']])==1,state();e['status']='passed'
 except BaseException as error:
  e.update(status='failed',error=repr(error),traceback=traceback.format_exc())
  if page:
   try:page.screenshot(path=str(a.out/'failure.png'));e['failureState']=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:String(s.error??''),application:s.application};}")
   except Exception:pass
 finally:
  if page and poll:finish_page(page,poll,e,a.out)
  context.close();save('terminal')
 return e

def child(a):
 paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),Path(__file__)]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};served=source();(a.out/'served-room-contents.js').write_bytes(served);(a.out/'checker.py').write_bytes(Path(__file__).read_bytes());proof['servedSha256']=hashlib.sha256(served).hexdigest();result=None
 loader=observed_loader();proof['loaderSha256']=hashlib.sha256(loader).hexdigest();(a.out/'served-loader.js').write_bytes(loader)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path.split('?')[0]=='/petz/native-wild-west-room-contents.js':self.send_data(200,served,'text/javascript; charset=utf-8');return
   if self.path.split('?')[0]=='/petz/native-host-saved-objects.js':self.send_data(200,loader,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',a)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(a.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
 return 0 if result and result['status']=='passed'and not proof['changed']else 1

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--name',choices=NAMES,default=NAMES[0]);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--name',a.name,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);proc.wait(timeout=30);code=124
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
