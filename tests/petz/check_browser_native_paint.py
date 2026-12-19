"""Isolated real-input Paint Can/Brush and original imported pet acceptance.
Build with python -m tests.petz.prepare_native_paint_candidate. No native actor,
trait, timer, RNG or color writes; only original resources and public inputs.
"""
from tests.petz.native_manual_save import save_petz
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,open_toy_case,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.native_salon_pet_selection import observer_for_pet
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.prepare_native_paint_candidate import served
ROOT=Path(__file__).parents[2]

from tests.petz.check_browser_native_flower_seeds import NAV,CASE_STATE
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.built_pets import names, pet_files, pet_id
# The pet is found by its ID: PET_ID stands for it, and observer_for_pet (native_salon_pet_selection.py) writes in the
# ID of the pet a check observes (this check's built cat; the salon checks reuse this state for their own pet).
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{readPetPaint}=await import('/petz/pet-paint-storage.js');const{createNativeOptionStorage}=await import('/petz/native-option-storage.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,read=(key,n=4)=>{const out=new Uint8Array(n);return createNativeOptionStorage(w).read(w.global6658d0,key,out,n,3,0)?Array.from(out):null;},text=x=>String.fromCharCode(...x).split('\0')[0],savedRows=host=>{const prefix="Host "+text(host.field9)+"'s ",count=read(prefix+'ListSize');if(!count)return[];const n=new DataView(Uint8Array.from(count).buffer).getInt32(0,true),data=read(prefix+'AlpoInfo',n*0x2b4);if(!data)return null;const a=Uint8Array.from(data),d=new DataView(a.buffer);return Array.from({length:n},(_,i)=>{const p=i*0x2b4;return{name:text(a.subarray(p+0x104,p+0x208)),selector:d.getInt32(p+0x208,true),id:d.getUint16(p+0x20c,true),rect:[0x210,0x214,0x218,0x21c].map(o=>d.getInt32(p+o,true))};});},actors=m.actors.slice(0,m.actorCount),pet=actors.find(a=>a&&(a.execution.field3694&65535)===PET_ID&&!(a.execution.field39a8&0x200));return{tick:sh.field368,areaSaved:savedRows(w.global66a820),checkpointGate:{left:sh.flag2da,right:sh.flag2d0,modal:sh.field550,held:tok(w.global66a088?.fieldc),cursorChildren:w.global66a338?.execution.field3430.field114},transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},pet:pet?{id:pet.execution.field3694&65535,customPaint:readPetPaint(w,pet),token:tok(pet.execution),host:tok(pet.execution.field3430),rect:[pet.execution.field140,pet.execution.field144,pet.execution.field148,pet.execution.field14c],colors:Array.from(pet.execution.field3080.field184.fieldd7d4).slice(0,pet.execution.field3080.fieldc.field184.field8+pet.execution.field3080.fieldc.field184.fieldc),painted:Array.from(pet.execution.field3080.field78e9).slice(0,pet.execution.field3080.fieldc.field184.field8+pet.execution.field3080.fieldc.field184.fieldc)}:null,toys:actors.filter(a=>a&&['paintcan','paintbrush'].includes(nativeFamilyRoomToyKind(a.execution.field0))).map(a=>{const s=a.execution,k=nativeFamilyRoomToyKind(s.field0);return{id:s.field3694&65535,token:tok(a),kind:k,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),parent:tok(s.field3b64),host:tok(s.field3430),held:tok(s.field3c38)===tok(w.global66a338),color:k==='paintcan'?s.field3c7c:s.field3c6c,selector:s.field399c,saveable:s.flag366a,hostCount:s.field3430.field114,hostSaved:s.field3430.flag8?savedRows(s.field3430):[],hostName:text(s.field3430.field9),onceOnly:read("Host "+text(s.field3430.field9)+"'s OnceOnly"),savedCount:read("Host "+text(s.field3430.field9)+"'s ListSize"),frame:s.field3c24?.field112};})};}"""

from tests.petz.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':('real Case acquisition, Can swatches, Brush extraction, original '+names()['maleCat']+' painting and refresh; unchanged native RNG')}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  cat=pet_id(pet_files('maleCat')['maleCat']);state=lambda:native(page,observer_for_pet(STATE,cat))  # the cat, built alone, keeps its file's ID
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def close_game():
   request_close(page);until=time.monotonic()+180
   while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
    snap=page.evaluate(SNAPSHOT)
    if snap['error']or errors:raise RuntimeError(snap['error']or errors)
    alert=page.get_by_role('alertdialog')
    if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
    assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
   closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
   assert not errors,errors;return closed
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
   assert popup.locator('[data-paint-color]').count()==18
   if color is None:page.mouse.click(15,15)
   elif isinstance(color,str):
    popup.get_by_role('menuitem',name='Custom Color...',exact=True).click()
    picker=page.get_by_role('dialog',name='Custom Color',exact=True)
    picker.get_by_label('Hex',exact=True).fill(color)
    poll("v=>document.querySelector('.case-color-comparison code')?.textContent===v",color)
    selected,classic=picker.locator('.case-color-comparison code').all_text_contents()
    assert selected==color and classic!=color and len(classic)==7,(selected,classic)
    picker.get_by_role('button',name='OK',exact=True).click()
    picker.wait_for(state='detached')
    color=0x1000000|int(color[1:],16)
   else:popup.locator('[data-command-id="'+str(100+color)+'"]').click()
   popup.wait_for(state='detached');wait(5)
   if color is not None:assert toy()['color']==color,state()
  # Original imported pet bytes enter only through the ordinary page import.
  source=pet_files('maleCat')['maleCat'];before_source=hashlib.sha256(source.read_bytes()).hexdigest()
  page.locator('input[type=file]').set_input_files({'name':(names()['maleCat']+'.pet'),'mimeType':'application/octet-stream','buffer':source.read_bytes()})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000);result['emptyClosed']=close_game();page.close()
  page,errors,poll,tick=start(context,origin,runtime)
  current=native(page,AREA)
  if current!='Family Room':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
  panel=open_toy_case(page)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  acquire('Paint Can.toy',650,440)
  assert toy('paintbrush')['parent']==toy()['host'],state()
  for color in[0,13,5]:swatch(color);assert toy('paintbrush')['color']==color,state()
  swatch();assert toy()['color']==5
  custom='#12EEFF';swatch(custom);packed=0x1000000|int(custom[1:],16)
  assert toy('paintbrush')['color']==packed,state()
  admit_native_case_pet(page,poll);wait(20)
  brush=toy('paintbrush');pickup('paintbrush',brush['id']);move(400,400);wait(8);assert toy('paintbrush',brush['id'])['held']
  before=state()['pet']['colors'];painted=False
  for i in range(40):
   pet=state()['pet'];l,t,r,b=pet['rect'];fx,fy=[(.5,.5),(.35,.45),(.65,.45),(.5,.3),(.4,.65)][i%5]
   # Original Brush contact point is held point plus(-18,-10).
   move(l+(r-l)*fx+18,t+(b-t)*fy+10);wait(5)
   after=state()['pet']['colors']
   if after!=before:painted=True;break
  assert painted,{'paintContact':state()};drop(520,440);wait(20)
  result['paintedBalls']=[i for i,(a,b)in enumerate(zip(before,after))if a!=b];assert result['paintedBalls']
  # The original popup loop consumes WM_RBUTTONUP, so Application+2d stays set
  # until the next WM_RBUTTONDOWN takes 403590's "never got WM_RBUTTONUP" path.
  # The checkpoint counts it only while the right button is physically down.
  # A page menu (File > Save Petz below) takes the focus from the game; the deactivation cancels the sampled buttons.
  gate=state()['checkpointGate'];result['staleRightNative']=gate['right'];assert gate['right']==1 and gate['left']==0,gate
  def checkpointed():
   s=state();brush,can=[r for r in s['toys']if r['kind']=='paintbrush'][0],[r for r in s['toys']if r['kind']=='paintcan'][0]
   return any(r['id']==brush['id']and r['rect']==brush['rect']for r in s['areaSaved']or[])and can['hostSaved']==[]
  for _ in range(40):
   if checkpointed():break
   wait(5)
  assert checkpointed(),{'checkpoint':state()}
  # Room checkpoints never write pets; the public Save pets runs the original save.
  save_petz(page)
  poll("()=>[...document.querySelectorAll('[role=status],[role=alert]')].some(e=>!e.hidden&&(/Saved [1-9][0-9]* pets? in this browser\\./.test(e.textContent)||e.getAttribute('role')==='alert'||e.textContent==='No pets are ready to save.'))")
  status=page.locator('[role=status],[role=alert]').all_text_contents();assert any('Saved 1 pet in this browser.'in t for t in status),status
  # The refresh restores the last room checkpoint: wait until it holds the toys as they are now.
  for _ in range(40):
   if checkpointed():break
   wait(5)
  assert checkpointed(),{'checkpoint':state()}
  before_refresh=state()
  assert packed in before_refresh['pet']['customPaint'].values(),before_refresh
  print(json.dumps({'stage':'paint-player-use','runtime':runtime,'result':result,'state':before_refresh}),flush=True);page.screenshot(path=str(ROOT/f'local/paint-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  restored=state()
  for row in before_refresh['toys']:
   # A toy the pet was carrying (its parent is the pet's Host, +3430) is saved at its room rectangle and restores loose in the room.
   carried=row['parent']==before_refresh['pet']['host'];result.setdefault('petCarried',[]).extend([row['kind']]if carried else[])
   match=toy(row['kind'],row['id']);assert match['color']==row['color']and match['inArea']==(row['inArea']or carried)and match['selector']==row['selector']and match['rect']==row['rect']and match['hostCount']==row['hostCount']and not match['held'],{'before':row,'restored':match}
  # Selection recolours only contained brushes; this Brush stays outside the Can.
  swatch(9);assert toy('paintbrush')['color']==[r for r in before_refresh['toys']if r['kind']=='paintbrush'][0]['color'],state()
  # Pets return through the Case; the saved file carries the painted appearance.
  admit_native_case_pet(page,poll);wait(10);pet=state()['pet']
  assert pet['customPaint']==before_refresh['pet']['customPaint'],pet
  assert pet['colors']==before_refresh['pet']['colors']and pet['painted']==before_refresh['pet']['painted'],{'before':before_refresh['pet'],'restored':pet}
  result['restored']=restored;result['restoredPet']=pet;result['closed']=close_game();assert hashlib.sha256(source.read_bytes()).hexdigest()==before_source
  print(json.dumps({'stage':'paint-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'paint-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/paint-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()


def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 bundle,overlays=served();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=bundle)
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json')as r:assert json.load(r)==json.loads((bundle/'manifest.json').read_text())
  for path,data in overlays.items():
   with urlopen(origin+path)as r:assert r.read()==data,path
  print(json.dumps({'stage':'paint-candidate-provenance','manifestSha256':hashlib.sha256((bundle/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
