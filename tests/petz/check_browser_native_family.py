"""Selected native pregnancy through production birth, public save and reload.

Only the platform Unix clock is supplied by this test. Native biology, random
draws, goals, updates, dialogs and writes retain their ordinary implementation.
Initial pregnancy comes from prepare_native_family_browser.test.mjs.
With --independence, four next-day launches reach the original Growing Up
dialog, separate native child saves, Case admission and another saved reload.
"""
from tests.petz.native_manual_save import save_petz
import argparse
import base64
import struct
import hashlib
import json
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.built_pets import newborn_names

ROOT=Path(__file__).parents[2]
FIXTURE='/tests/petz/native-browser-family-fixture.js'
STATE='(R,C)=>C.inspectFamily(R)'
# The family inputs in local/browser-family-input, by what writes them: the pregnancy (pregnancy.json and the mother's
# file) by `node --test tests/petz/prepare_native_family_browser.test.mjs`; the exported family (family.json and
# native-family.pet, which --duplicate-independence, check_browser_petz_family_tree.py and the Nursery checks read) by
# this check with --export-family.
FAMILY_INPUTS={'pregnancy.json':'node --test tests/petz/prepare_native_family_browser.test.mjs',
               'family.json':'python -m tests.petz.check_browser_native_family --runtime main --export-family',
               'native-family.pet':'python -m tests.petz.check_browser_native_family --runtime main --export-family'}

def family_input(name):
 """A family input file; missing, the check stops with one sentence naming the command that writes it."""
 path=ROOT/'local/browser-family-input'/name
 if not path.is_file():raise SystemExit(f'{path} is missing: run {FAMILY_INPUTS[name]} first.')
 return path

def run(browser,origin,runtime,clock,metadata,independence=False,export_family=False):
 # The mother is the built female cat of prepare_native_family_browser.test.mjs (pregnancy.json names her); her
 # newborns get the names of newborn_names(), in order.
 mother=metadata['name'];source=ROOT/'local/browser-family-input'/(mother+'.pet');kits=newborn_names()[:metadata['offspringCount']]
 originals={str(source):hashlib.sha256(source.read_bytes()).hexdigest()}
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime,'initial':metadata,'platformUnixMilliseconds':clock[0]}
 try:
  page=context.new_page();errors=[];dialogs=[]
  page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
  page.on('requestfailed',lambda r:errors.append(r.url+': '+str(r.failure)))
  page.on('response',lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
  page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
  nat=lambda expression,arg=None:native(page,expression,arg,fixtures=FIXTURE)
  def check():
   s=page.evaluate(SNAPSHOT)
   if s['error'] or errors:
    print(json.dumps({'stage':'family-failure','snapshot':s,'errors':errors}),flush=True)
    try:print(json.dumps({'native':nat(STATE)}),flush=True)
    except Exception as diagnostic:print('Native owners unavailable: '+str(diagnostic),flush=True)
    raise RuntimeError(s['error'] or '\n'.join(errors))
  def respond():
   nodes=page.locator('[role=dialog][data-native-dialog-id]')
   if not nodes.count():return False
   node=nodes.last;identity=node.get_attribute('data-native-dialog-id')
   if identity=='186':
    dialogs.append(identity);print(json.dumps({'stage':'family-independence-dialog','id':identity,'text':node.inner_text()}),flush=True)
    node.locator('[data-native-control-id="1"]').click();return True
   if identity=='235':
    # The Happy Pet Certificate, as the original shows it: the mother, built at 45, is 51 after the next calendar
    # day's start-up ageing (+6, 4d93d0); with her owner text she earns it on her first update outside the Adoption
    # Center (PetSprite::RunUpdate 4d2eaa..4d2f12). A player presses OK.
    dialogs.append(identity);print(json.dumps({'stage':'family-certificate-dialog','id':identity,'text':node.inner_text()}),flush=True)
    node.locator('[data-native-control-id="1"]').click();return True
   if identity=='188':
    controls=('1197','1393','1394','1395')
    for i,key in enumerate(controls[:metadata['offspringCount']]):node.locator(f'[data-native-control-id="{key}"]').fill(kits[i])
    node.locator('[data-native-control-id="1198"]').fill('BrowserFamily')
    dialogs.append(identity);print(json.dumps({'stage':'family-birth-dialog','id':identity,'names':kits}),flush=True)
    node.locator('[data-native-control-id="1"]').click();return True
   if identity not in ('2006','2007'):
    raise AssertionError({'stage':'new-family-dialog','id':identity,'text':node.inner_text(),'controls':node.locator('[data-native-control-id]').evaluate_all('(nodes)=>nodes.map(n=>({id:n.dataset.nativeControlId,text:n.textContent,disabled:n.disabled}))')})
   dialogs.append(identity)
   for key in ('10001','10002'):
    button=node.locator(f'[data-native-control-id="{key}"]')
    if button.count() and button.is_enabled():button.click();return True
   return False
  def poll(expression,arg=None,timeout=60,where='page',progress=False):
   until=time.monotonic()+timeout;next_report=0
   while time.monotonic()<until:
    check();respond()
    if (nat(expression,arg) if where=='native' else page.evaluate(expression,arg)):return
    if progress and time.monotonic()>=next_report:
     print(json.dumps({'stage':'family-progress','state':nat(STATE)}),flush=True);next_report=time.monotonic()+10
    page.wait_for_timeout(50)
   raise AssertionError({'timeout':expression,'native':nat(STATE),'snapshot':page.evaluate(SNAPSHOT)})
  def start():
   page.get_by_role('button',name='Run',exact=True).click()
   poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}",timeout=240)
  def save_and_stop():
   save_petz(page)
   poll("()=>[...document.querySelectorAll('[role=status]')].some(n=>/^Saved [0-9]+ pets? in this browser\\.$/.test(n.textContent))")
   print(json.dumps({'stage':'family-public-save','status':page.locator('[role=status]').all_text_contents()}),flush=True)
   page.evaluate('()=>entryModule.applicationSession.stop()');poll('()=>entryModule.applicationSession.snapshot().application.loop.running===false')
  def admit(pet_name):
   current=nat(STATE);mother=next(r for r in current['rows'] if r['name']==pet_name)
   if not any(a['name']==pet_name and not a['preview'] for a in current['actors']):
    slot=nat("""R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
    page.mouse.move(slot['x'],slot['y']);page.mouse.down();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',page.evaluate(SNAPSHOT)['tick']+2);page.mouse.up();poll("()=>document.querySelector('[data-native-popup=true]')!==null")
    command=page.locator(f'[data-native-popup=true] [data-command-id="{mother["id"]}"]');assert command.is_enabled();command.click()
   poll("(R,C,G,name)=>C.inspectFamily(R).actors.some(a=>a.name===name&&!a.preview)",pet_name,where='native')
  def reload():
   page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");start()
  page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  page.locator('input[type=file]').set_input_files(str(source))
  page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
  start();assert ('worker' if application_worker(page) else 'main')==runtime
  out['startup']=nat(STATE);print(json.dumps({'stage':'family-startup','state':out['startup']}),flush=True)
  # Native Deserialize caps an offline gap to one day by shifting conception
  # using PetzInfo+48. Public saving followed by the next calendar launch gives
  # the pregnancy its second day, without changing any running clock or pet.
  save_and_stop();out['pregnancySaved']=nat('(R,C)=>C.durableFamily(R)')
  assert len(out['pregnancySaved'])==1 and out['pregnancySaved'][0]['pet']['pregnant'],out
  clock[0]+=86400000;out['birthPlatformUnixMilliseconds']=clock[0]
  reload();out['calendarStartup']=nat(STATE)
  print(json.dumps({'stage':'family-next-day','state':out['calendarStartup']}),flush=True)
  if native(page,AREA) not in ('Family Room','Nursery'):travel(page,poll,lambda:page.evaluate(SNAPSHOT)['tick'],'global66ab54', 0x3ca4,'Family Room')
  admit(mother)
  poll('(R,C,G,{n,name})=>{const s=C.inspectFamily(R),m=s.rows.find(r=>r.name===name);return m&&!m.pregnant&&m.children.length===n&&s.scene===\'Nursery\';}',{'n':metadata['offspringCount'],'name':mother},where='native',timeout=60,progress=True)
  out['birth']=nat(STATE);print(json.dumps({'stage':'family-birth','state':out['birth']}),flush=True)
  save_and_stop()
  out['saved']=nat('(R,C)=>C.durableFamily(R)');out['beforeReload']=nat(STATE)
  assert len(out['saved'])==1 and len(out['saved'][0]['pet']['children'])==metadata['offspringCount'],out
  reload()
  out['restoredAtAdmission']=nat(STATE)
  baseline=out['restoredAtAdmission'];poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline['tick']+20)
  out['reloaded']=nat(STATE);out['reloadedFiles']=nat('(R,C)=>C.durableFamily(R)')
  live=[a for a in out['reloaded']['actors'] if not a['preview']];liveMother=next(a for a in live if a['name']==mother)
  assert len(live)==metadata['offspringCount']+1 and out['reloaded']['scene']=='Nursery',out
  for child in (a for a in live if a['name']!=mother):
   previous=next(a for a in baseline['actors'] if a['name']==child['name'])
   assert child['dependent']==1 and child['mother']==liveMother['id'] and child['petUpdates']>=previous['petUpdates']+20,out
  assert out['reloaded']['stack']=={'frames':0,'bytes':0},out
  print(json.dumps({'stage':'family-reloaded','state':out['reloaded'],'files':out['reloadedFiles']}),flush=True)
  assert out['reloadedFiles']==out['saved'],out
  prior=next(r for r in out['beforeReload']['rows'] if r['name']==mother);restored=next(r for r in out['reloaded']['rows'] if r['name']==mother)
  assert restored['guid']==prior['guid'],out
  seen=set();restored_ids=[]
  for before,after in zip(prior['children'],restored['children']):
   old=tuple(before['guid']);new=tuple(after['guid'])
   assert {k:v for k,v in before.items() if k not in ('guid','ancestrySex','ancestryTail')}=={k:v for k,v in after.items() if k not in ('guid','ancestrySex','ancestryTail')},out
   # Native factory first sets ancestry sex, then +44c(50) draws the final
   # PetzInfo sex. Restore4d17d5 synchronizes only that ancestry flag.
   tail=bytearray(base64.b64decode(before['ancestryTail']));at=0
   for _ in range(3):length=struct.unpack_from('<i',tail,at)[0];at+=4+length
   at+=12;tail[at]=(tail[at]&1)|(2 if before['sex'] else 0)
   assert after['ancestrySex']==before['sex'] and base64.b64decode(after['ancestryTail'])==tail,out
   assert (new==old) if old not in seen else (new!=old),out
   seen.add(old);restored_ids.append(new)
   descriptor=next(r for r in out['reloaded']['rows'] if r['name']==after['name'])
   assert descriptor['descriptorGuid']==after['guid'],out
  assert len(set(restored_ids))==len(restored_ids),out
  assert len(restored['children'])==metadata['offspringCount'] and not restored['pregnant'],out
  if export_family:
   exported=nat('(R,C,G,name)=>C.exportFamilyFile(name)',mother+'.pet');data=base64.b64decode(exported.pop('base64'));assert hashlib.sha256(data).hexdigest()==exported['id']
   destination=ROOT/'local/browser-family-input';(destination/'native-family.pet').write_bytes(data)
   (destination/'family.json').write_text(json.dumps({'scope':'Unchanged native-generated family save; public import filename creates mother/child name collision','clock':clock[0],**exported,'pet':out['saved'][0]['pet']}))
   out['exportedFamily']={'bytes':len(data),**exported}
  if independence:
   out['birthPersistenceAccepted']=True;out['calendarLaunches']=[]
   for day in range(1,5):
    save_and_stop();clock[0]+=86400000;reload()
    if day==4:
     baseline=nat(STATE);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline['tick']+20)
     assert '186' in dialogs,dialogs
    state=nat(STATE);files=nat('(R,C)=>C.durableFamily(R)')
    checkpoint={'day':day,'clock':clock[0],'state':state,'files':files};out['calendarLaunches'].append(checkpoint)
    print(json.dumps({'stage':'family-calendar-launch',**checkpoint}),flush=True)
    children=[r for r in state['rows'] if r['name'] in kits]
    assert len(children)==metadata['offspringCount'] and [r['age'] for r in children]==[day*3]*metadata['offspringCount'],out
    assert all(r['dependent']==(1 if day<4 else 0) for r in children),out
   assert not next(r for r in state['rows'] if r['name']==mother)['children'],out
   out['independenceRetirement']=state
   assert not [a for a in state['actors'] if not a['preview']],out
   assert {f['name'] for f in files}=={mother+'.pet',*(k+'.pet' for k in kits)},out
   assert all(f['pet']['dependent']==0 and not f['pet']['children'] for f in files),out
   if native(page,AREA)!='Family Room':travel(page,poll,lambda:page.evaluate(SNAPSHOT)['tick'],'global66ab54',0x3ca4,'Family Room')
   # The first two newborns (the Case has two door slots).
   for kit in kits[:2]:admit(kit)
   baseline=nat(STATE);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline['tick']+20)
   out['independentAdmitted']=nat(STATE)
   assert {a['name'] for a in out['independentAdmitted']['actors'] if not a['preview']}==set(kits[:2]),out
   save_and_stop();out['independentSaved']=nat('(R,C)=>C.durableFamily(R)')
   assert {f['name'] for f in out['independentSaved']}=={mother+'.pet',*(k+'.pet' for k in kits)},out
   assert all(f['pet']['dependent']==0 and not f['pet']['children'] for f in out['independentSaved']),out
   reload();out['independentReloadedFiles']=nat('(R,C)=>C.durableFamily(R)')
   assert out['independentReloadedFiles']==out['independentSaved'],out
   admit(kits[0]);baseline=nat(STATE);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline['tick']+20)
   out['independentReloaded']=nat(STATE)
   first=next(a for a in out['independentReloaded']['actors'] if a['name']==kits[0] and not a['preview'])
   assert first['dependent']==0 and first['age']==12 and first['mother']==-1,out
   assert out['independentReloaded']['stack']=={'frames':0,'bytes':0},out
   print(json.dumps({'stage':'family-independence-persistence','state':out['independentReloaded'],'files':out['independentReloadedFiles']}),flush=True)
  for n,digest in originals.items():assert hashlib.sha256(Path(n).read_bytes()).hexdigest()==digest
  out['originalsUnchanged']=True;out['dialogs']=dialogs;return out
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--independence',action='store_true');parser.add_argument('--export-family',action='store_true');parser.add_argument('--duplicate-independence',action='store_true');args=parser.parse_args()
 metadata=json.loads(family_input('pregnancy.json').read_text());clock=[(metadata['conceptionTime']+172801)*1000]
 if args.duplicate_independence:
  from tests.petz.check_browser_native_family_duplicate import run_duplicate
  metadata=json.loads(family_input('family.json').read_text());clock=[metadata['clock']]
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   path=urlsplit(self.path).path;body=None
   if path=='/petz/browser-native-application.js':body=("import {createBrowserNativeApplication as create} from '/petz/browser-native-family-production.js';\nexport function createBrowserNativeApplication(options){return create({...options,unixMilliseconds:()=>"+str(clock[0])+"});}\n").encode()
   elif path=='/petz/browser-native-family-production.js':body=(ROOT/'web/petz/browser-native-application.js').read_bytes()
   elif path==FIXTURE:body=(ROOT/'tests/petz/native-browser-family-fixture.js').read_bytes()
   if body is None:return super().do_GET()
   self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run_duplicate(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,clock,metadata) if args.duplicate_independence else run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,clock,metadata,args.independence,args.export_family)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
