"""Production-page Salon Sponge contact after real painting of imported Pouncer or Chip.

Public unlock enables Paint Can acquisition; no native actor, trait, position,
RNG, timer or color writes. Test-only source instrumentation records the reached
original Sponge UsedA/foley branch without replacing it. Fixed input bounds, no rerolls.
"""
import argparse, hashlib, json, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_salon_towel import STATE as TOWEL_STATE
from tests.check_browser_native_room_inventory import STATE as ROOM_STATE
from tests.native_checkpoint_options import checkpoint_option
from tests.check_browser_native_options import start, menu
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.check_browser_native_garden import CASE_ROW, centre
from tests.check_browser_native_flower_seeds import NAV
from tests.native_case_admission_browser import admit_native_case_pet
from tests.check_browser_native_carrying import SCRUFF, STATE as CARRIED_PET
from tests.fixture_pets import fixture_pet_path
from tests.native_application_context import native, application_worker
from tests.check_browser_native_family_mode_upgrade import close_game
ROOT=Path(__file__).parents[1]
STATE=TOWEL_STATE.replace("'Toyz/Towel.toy'","'Toyz/Sponge.toy'").replace('towels','sponges').replace('__towelTrace','__spongeTrace')
STATE=STATE.replace('return{...base,sponges,',"return{...base,identity:pet?{id:pet.execution.field3694&65535,token:h.token(pet),module:pet.execution.field0.module.container}:null,sponges,")


ROSTER=r"""(R,C,G,name)=>{const{world:w,heap:h}=R.owners,rows=[];for(let i=0;i<w.global66aa04;i++){const b=h.bytes(w.global66aa00,i*0x430,0x430),n=b.subarray(2,258),text=String.fromCharCode(...n.subarray(0,n.indexOf(0)));if(text===name)rows.push({name:text,id:new DataView(b.buffer,b.byteOffset,b.byteLength).getUint16(0,true)});}if(rows.length!==1)throw Error('Expected exact selected adopted descriptor');return rows[0];}"""


def fixture_identity(name):
 data=fixture_pet_path(name).read_bytes()
 assert len(data)>=0x430
 return {'id':int.from_bytes(data[:2],'little'),'name':data[2:258].split(b'\0',1)[0].decode('latin1')}


def observer_for_pet(source,pet_id):
 assert isinstance(pet_id,int) and not isinstance(pet_id,bool) and 3000<=pet_id<=3999,pet_id
 assert '===3004' in source, 'Original adopted selector changed'
 return source.replace('===3004','==='+str(pet_id)).replace('id:3004','id:'+str(pet_id))


def selected_pet(name):
 assert name in ('Pouncer','Chip'),name
 return {'name':name,'filename':name+'.pet','extension':'.dog' if name=='Chip' else '.cat'}


def verify_identity(identity,selection,pet_id=3004):
 assert identity and identity['id']==pet_id and identity['token']>0,identity
 assert identity['module'].lower().endswith(selection['extension']),identity
 return identity


def parser():
 value=argparse.ArgumentParser(description=__doc__)
 value.add_argument('--runtime',choices=['main','worker'],default='worker')
 value.add_argument('--pet',choices=['Pouncer','Chip'],default='Pouncer')
 value.add_argument('--evidence-prefix',required=True)
 return value



def observer_source():
 source=(ROOT/'web/native-family-room-toy-phases.js').read_text(encoding='utf-8')
 needle="use('selectNativeFamilyRoomToyFrame',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),s.field3c24,'UsedA');child(actor,0x2a8,5,-1);"
 assert source.count(needle)==1
 # Observe the existing rects and forwarded calls; do not repeat native queries.
 before="if(s.field0.module?.container==='Toyz/Sponge.toy'&&actor===world.global66a820.fieldc6c){globalThis.__spongeTrace??=[];globalThis.__spongeTrace.push({stage:'before',tick:world.getShlGlobals().field368,spongeId:s.field3694&65535,spongeToken:heap.token(actor),targetId:target.execution.field3694&65535,targetToken:heap.token(target),cursorHeld:holder===world.global66a338,targetIsHolder:target===holder,stack:[stack.field90,stack.field98],own:[own.field0,own.field4,own.field8,own.fieldc],pet:[other.field0,other.field4,other.field8,other.fieldc]});}"
 after="if(s.field0.module?.container==='Toyz/Sponge.toy'&&actor===world.global66a820.fieldc6c)globalThis.__spongeTrace.push({stage:'after',tick:world.getShlGlobals().field368,spongeId:s.field3694&65535,targetId:target.execution.field3694&65535,targetToken:heap.token(target),group:'UsedA',event:5});"
 return source.replace(needle,before+needle+after).encode('utf-8')


def inventory(row):
 assert row['area']=='Salon' and row['mode']==2
 assert len(row['slots'])==7 and len(row['parts'])==5 and row['unused']==[True,True]
 assert [r['module'] for r in row['slots'][:2]]==['Toyz/Sponge.toy','Toyz/Towel.toy']
 assert len({r['token'] for r in row['slots']+row['parts']})==12
 assert all(r['inArea'] for r in row['slots']+row['parts'])
 assert sorted(r['module'] for r in row['toys'])==['Toyz/Sponge.toy','Toyz/Towel.toy','Toyz/Wood Cat Brush.toy']


def saved_modules(checkpoint):
 data=checkpoint_option(checkpoint,"Host Salon's AlpoInfo")
 assert data is not None and len(data)%0x2b4==0
 return ['Toyz/'+data[o:o+260].split(b'\0',1)[0].decode('latin1').split('\\')[-1] for o in range(0,len(data),0x2b4)]


def run(browser,origin,runtime,out,pet_name='Pouncer'):
 context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');result={'runtime':runtime,'status':'running','scope':__doc__}
 def save(stage,**values):
  result.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8');print(json.dumps({'stage':stage,**values},default=str),flush=True)
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker' if application_worker(page) else 'main')==runtime
  pet_id=3004  # Replaced by the current adopted descriptor before any pet workflow.
  state=lambda:native(page,observer_for_pet(STATE,pet_id))
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=120)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy(kind='paintcan',ident=None):
   rows=[r for r in state()['toys']if r['kind']==kind and(ident is None or r['id']==ident)];assert len(rows)==1,{'kind':kind,'id':ident,'state':state()};return rows[0]
  def pickup(kind='paintcan',ident=None):
   l,t,r,b=toy(kind,ident)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(kind,ident)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(kind,ident)})
  def acquire(filename,x,y):
   row=native(page,CASE_ROW,filename)
   for _ in range(4):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5);desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy()['held'];drop(x,y);wait(25)
  def swatch(color=None):
   l,t,r,b=toy()['rect'];move((l+r)/2,(t+b)/2);page.mouse.down(button='right')
   popup=page.locator('[data-native-track-popup]')
   try:popup.wait_for(state='visible',timeout=30000)
   finally:page.mouse.up(button='right')
   assert popup.locator('[data-paint-color]').count()==14
   if color is None:page.mouse.click(15,15)
   else:popup.locator('[data-command-id="'+str(100+color)+'"]').click()
   popup.wait_for(state='detached');wait(5)
   if color is not None:assert toy()['color']==color,state()
  # Original imported pet bytes enter only through the ordinary page import.
  source=fixture_pet_path(pet_name);selection=selected_pet(pet_name);result['selection']=selection;result['fixtureIdentity']=fixture_identity(pet_name);before_source=hashlib.sha256(source.read_bytes()).hexdigest()
  page.locator('input[type=file]').set_input_files({'name':selection['filename'],'mimeType':'application/octet-stream','buffer':source.read_bytes()})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000);result['emptyClosed']=close_game(page,poll);page.close()
  page,errors,poll,tick=start(context,origin,runtime)
  descriptor=native(page,ROSTER,pet_name);pet_id=descriptor['id'];result['descriptor']=descriptor
  current=native(page,AREA)
  if current!='Family Room':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  acquire('Paint Can.toy',650,440)
  assert toy('paintbrush')['parent']==toy()['host'],state()
  swatch(5)
  admit_native_case_pet(page,poll,pet_id);wait(20)
  identity=verify_identity(state()['identity'],selection,pet_id);result['identity']=identity
  baseline=state()['restore'];assert baseline is not None
  brush=toy('paintbrush');pickup('paintbrush',brush['id']);move(400,400);wait(8)
  began=tick();painted=False
  for i in range(40):
   pet=state()['pet'];l,t,r,b=pet['rect'];fx,fy=[(.5,.5),(.35,.45),(.65,.45),(.5,.3),(.4,.65)][i%5]
   move(l+(r-l)*fx+18,t+(b-t)*fy+10);wait(5)
   now=state()
   if now['restore']['colors']!=baseline['colors'] and any(now['restore']['painted']):painted=True;break
  save('paint-contact',baseline=baseline,painted=now,startTick=began,endTick=tick())
  assert painted,'Fixed40-contact painting budget incomplete'
  drop(520,440);wait(10)
  travel(page,poll,tick,'global66ab54',0x3ca4,'Salon');wait(25)
  precontact=state()['restore'];assert any(precontact['painted'])
  initial_room=native(page,ROOM_STATE);inventory(initial_room)
  def sponge():
   rows=state()['sponges'];assert len(rows)==1,rows;return rows[0]
  original=sponge();assert original['inArea']
  def pick_sponge():
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    l,t,r,b=sponge()['rect'];move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if sponge()['held']:return True
    page.mouse.up();wait(3)
   return False
  if not pick_sponge():
   blocked=state();l,t,r,b=blocked['sponges'][0]['rect'];pl,pt,pr,pb=blocked['pet']['rect']
   save('pickup-obstruction',state=blocked)
   assert l<pr and t<pb and r>pl and b>pt,'Pickup failed without observed pet overlap'
   # One deliberate public-input correction, not another random pickup budget.
   # Existing carrying acceptance uses the topmost actual model-ball2 picker
   # and right-button pickup; verify state9/cursor ownership before moving.
   held=None;carry_start=tick();carry_deadline=time.monotonic()+30
   for attempt in range(12):
    if tick()-carry_start>80 or time.monotonic()>carry_deadline:break
    point=native(page,observer_for_pet(SCRUFF,pet_id))
    if point and not point.get('missing'):
     page.mouse.move(point['x'],point['y']);page.mouse.down(button='right');wait(2)
     held=native(page,observer_for_pet(CARRIED_PET,pet_id))
     if held and held['held'] and held['state']==9:break
     page.mouse.up(button='right')
    wait(3)
   assert held and held['held'] and held['state']==9,{'petPickup':held}
   # Choose a distant floor column from the measured Sponge rectangle; no
   # native position, timer, goal or collision fields are written.
   destination=max([450,850],key=lambda x:abs(x-(l+r)/2))
   move(destination,420,steps=16);carried=native(page,observer_for_pet(CARRIED_PET,pet_id))
   assert carried['held'] and carried['state']==9,carried
   page.mouse.up(button='right');released=None
   for _ in range(60):
    wait(2);released=native(page,observer_for_pet(CARRIED_PET,pet_id))
    if released and not released['held'] and released['state'] not in (9,10):break
   assert released and not released['held'] and released['inArea'],released
   now=state();sl,st,sr,sb=sponge()['rect'];pl,pt,pr,pb=now['pet']['rect']
   save('obstruction-moved',grabbed=held,carried=carried,released=released,destination=[destination,420],state=now)
   assert pr<=sl or pl>=sr or pb<=st or pt>=sb,'Pet still overlaps Sponge after single carry correction'
   assert pick_sponge(),'Bounded Sponge pickup after single pet relocation incomplete'
  contact_start=tick();deadline=time.monotonic()+90;contact=False
  for attempt in range(40):
   if time.monotonic()>deadline or tick()-contact_start>600:break
   current=state();pet=current['pet'];l,t,r,b=pet['rect'];move((l+r)/2,(t+b)/2);wait(5)
   current=state()
   if any(r['stage']=='after' and r['targetId']==identity['id'] and r.get('targetToken')==identity['token'] and r['spongeId']==original['id'] for r in current['trace']):contact=True;break
  save('sponge-contact',originalSponge=original,startTick=contact_start,endTick=tick(),state=current)
  assert contact,'Fixed Sponge contact budget incomplete'
  assert current['restore']==precontact,{'before':precontact,'after':current['restore']}
  reached=[r for r in current['trace'] if r['targetId']==identity['id'] and r.get('targetToken')==identity['token'] and r['spongeId']==original['id']]
  assert reached and reached[0]['stage']=='before' and any(r.get('event')==5 and r.get('group')=='UsedA' for r in reached)
  assert reached[0]['spongeToken']==original['token'] and reached[0]['cursorHeld'] and not reached[0]['targetIsHolder'] and reached[0]['stack'][0]<=reached[0]['stack'][1],reached[0]
  l,t,r,b=reached[0]['own'];pl,pt,pr,pb=reached[0]['pet'];assert l<pr and t<pb and r>pl and b>pt
  drop(700,500);wait(25);page.screenshot(path=str(out/'sponge-contact.png'))
  room=native(page,ROOM_STATE);inventory(room)
  assert room['slots'][0]['id']==original['id'] and room['slots'][0]['token']==original['token']
  checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
  (out/'before-checkpoint.json').write_text(checkpoint,encoding='utf-8')
  modules=saved_modules(checkpoint);assert modules==['Toyz/Wood Cat Brush.toy'],modules
  page.get_by_role('button',name='Save pets',exact=True).click()
  poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>e.textContent==='Saved 1 pet in this browser.')",timeout=120)
  saved=state();assert saved['restore']==precontact
  save('saved',state=saved,inventory=room,savedModules=modules)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
  poll("()=>entryModule.applicationSession.snapshot().phase==='playing'",timeout=180);wait(20)
  current=native(page,AREA)
  if current!='Salon':travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Salon')
  wait(25);fresh=native(page,ROOM_STATE);inventory(fresh)
  assert not state()['trace'],'New runtime must not retain Sponge observer history'
  brush=lambda room:next(r for r in room['toys'] if r['module']=='Toyz/Wood Cat Brush.toy')
  assert {k:brush(room)[k] for k in ['id','selector','properties','rect']}=={k:brush(fresh)[k] for k in ['id','selector','properties','rect']}
  checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
  (out/'after-checkpoint.json').write_text(checkpoint,encoding='utf-8');assert saved_modules(checkpoint)==modules
  descriptor=native(page,ROSTER,pet_name);pet_id=descriptor['id'];result['reloadedDescriptor']=descriptor
  admit_native_case_pet(page,poll,pet_id);wait(10)
  reloaded=state();verify_identity(reloaded['identity'],selection,pet_id);save('reloaded',state=reloaded,inventory=fresh)
  assert reloaded['restore']==saved['restore'],(saved['restore'],reloaded['restore'])
  closed=close_game(page,poll);assert not errors,errors
  assert hashlib.sha256(source.read_bytes()).hexdigest()==before_source
  save('accepted',status='passed',closed=closed)
 except Exception as error:
  diagnostics={}
  if 'page' in locals():
   try:
    diagnostics['snapshot']=page.evaluate(SNAPSHOT);diagnostics['state']=state();page.screenshot(path=str(out/'failure.png'))
   except Exception as observation_error:diagnostics['observationError']=str(observation_error)
  save('failed',status='failed',error=str(error),diagnostics=diagnostics);raise
 finally:context.close()


def main():
 args=parser().parse_args()
 out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False);observed=observer_source()
 paths=sorted(p for folder in ('web','assets/native-application') for p in (ROOT/folder).rglob('*') if p.is_file())
 paths+=[Path(__file__),fixture_pet_path(args.pet),ROOT/'assets/native-application-fonts.json']
 paths+=sorted({Path(m.__file__).resolve() for n,m in sys.modules.copy().items() if n.startswith('tests.') and getattr(m,'__file__',None)})
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
 proof={'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'servedObserverSha256':hashlib.sha256(observed).hexdigest(),'helpers':{n:hashlib.sha256((ROOT/'tests'/n).read_bytes()).hexdigest() for n in ['check_browser_native_carrying.py','check_browser_native_salon_towel.py','check_browser_native_room_inventory.py','native_checkpoint_options.py','check_browser_native_paint.py','check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_garden.py','check_browser_native_flower_seeds.py','native_case_admission_browser.py','check_browser_native_family_mode_upgrade.py','native_application_context.py']}}
 (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def do_GET(self):
   if self.path.split('?')[0]=='/native-family-room-toy-phases.js':
    self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(observed)));self.end_headers();self.wfile.write(observed);return
   super().do_GET()
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,args.pet)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')

if __name__=='__main__':main()
