"""Public mobile Case search and the test male cat scruff Lift in an isolated copied-pet profile."""
import argparse,hashlib,json,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.built_pets import names, pet_files, pet_id
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT,AREA,BUTTON
from tests.petz.check_browser_native_cleanup import POINT
from tests.petz.check_browser_native_carrying import STATE as PET,SCRUFF
from tests.petz.check_browser_case_search import STATE as SEARCH
from tests.petz.check_browser_native_family_mode_upgrade import close_game
ROOT=Path(__file__).parents[2]
SLOT='''R=>{const {world:w,heap:h,windows}=R.owners,a=w.global66ab54,s=a.execution,index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(index===undefined)return null;const b=h.bytes(a,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(w.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}'''
def run(browser,origin,runtime,pet,out):
 original=hashlib.sha256(pet.read_bytes()).hexdigest();context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));result={'runtime':runtime,'inputPet':pet.name,'originalSha256':original,'scope':'Chromium emulation; keyboard input is not an OS soft-keyboard test'}
 def save():(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 try:
  page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js')}");cdp=context.new_cdp_session(page)
  def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y}for i,x,y in points]})
  def tap_point(x,y):touch('touchStart',[(1,x,y)]);page.wait_for_timeout(100);touch('touchEnd',[])
  def tap(locator):locator.wait_for(state='visible');locator.scroll_into_view_if_needed();page.wait_for_timeout(80);r=locator.bounding_box();tap_point(r['x']+r['width']/2,r['y']+r['height']/2)
  def poll(expression,arg=None,timeout=240):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    state=page.evaluate(SNAPSHOT)
    if state['error'] or errors:raise AssertionError({'state':state,'errors':errors})
    notice=page.get_by_role('alertdialog')
    if notice.count() and notice.is_visible():tap(notice.get_by_role('button').first);continue
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(60)
   raise AssertionError('Timed out: '+expression)
  def tick():return page.evaluate(SNAPSHOT)['tick']
  def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  page.locator('input[type=file]').set_input_files(str(pet));page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000);tap(page.get_by_role('button',name='Run',exact=True));seen=set();until=time.monotonic()+300
  while time.monotonic()<until:
   state=page.evaluate(SNAPSHOT)
   if state['error'] or errors:raise AssertionError({'state':state,'errors':errors})
   if state['phase']=='playing' and state['tick']>=20:break
   dialogs=page.locator('[data-native-dialog-id]')
   if dialogs.count():
    d=dialogs.last;identity=d.get_attribute('data-native-dialog-id')
    if identity not in seen:
     seen.add(identity)
     for key in ['10001','10002']:
      b=d.locator('[data-native-control-id="'+key+'"]')
      if b.count() and b.is_enabled():tap(b);break
   page.wait_for_timeout(100)
  poll("()=>entryModule.applicationSession.snapshot().phase==='playing'")
  if native(page,AREA)!='Family Room':
   a=native(page,AREA);p=native(page,BUTTON,['global66aacc' if a=='Adoption Center' else 'global66ab54',0x3c90 if a=='Adoption Center' else 0x3ca4,None]);tap_point(p['x'],p['y']);tap(page.locator('[data-native-track-popup=true]').get_by_role('menuitem',name='Family Room',exact=True));wait(30)
  assert native(page,AREA)=='Family Room'
  # Search is a real DOM input; keyboard text must not become game key presses.
  tap(page.locator('[data-case-search-button=true]'));field=page.locator('[data-case-search-field=true] input');field.wait_for(state='visible');tap(field);page.keyboard.type('ball',delay=80);wait(5);search=native(page,SEARCH);assert search['search']['text']=='ball' and search['search']['view']['count']>0,search;assert field.evaluate('e=>e===document.activeElement');result['search']=search;page.screenshot(path=str(out/'case-search-keyboard.png'));tap(page.locator('[data-case-search-clear=true]'));wait(4);assert native(page,SEARCH)['search']['text']==''
  # Admission remains a real Case command, including when the initial pet left.
  until=time.monotonic()+150;next_admission=0
  while time.monotonic()<until:
   row=native(page,PET)
   if row and row['inArea'] and row['state'] not in (13,15,16):break
   if time.monotonic()>=next_admission and (not row or not row['inArea'] or row['state']==15):
    p=native(page,SLOT)
    if p:
     tap_point(p['x'],p['y']);popup=page.locator('[data-native-popup=true]');popup.wait_for(state='visible');command=popup.locator(f'[data-command-id="{pet_id(pet)}"]')
     if command.is_enabled():tap(command)
     else:page.keyboard.press('Escape')
    next_admission=time.monotonic()+15
   wait(10)
  row=native(page,PET);assert row and row['inArea'] and row['state'] not in (13,15,16),row
  attempts=[]  # Lift lasts for one gesture, so each attempt selects it again
  for _ in range(24):  # the pet's pose may hide its scruff for a while
   point=native(page,SCRUFF)
   if point and not point.get('missing'):
    tap(page.get_by_role('button',name='Lift / right-click',exact=True));touch('touchStart',[(2,point['x'],point['y'])]);wait(5);row=native(page,PET);attempts.append(row)
    if row['held'] and row['state']==9:break
    touch('touchEnd',[])
   wait(5)
  assert row['held'] and row['state']==9,attempts
  held_before=row;target=native(page,POINT,[650,400])
  for i in range(1,13):touch('touchMove',[(2,point['x']+(target['x']-point['x'])*i/12,point['y']+(target['y']-point['y'])*i/12)]);page.wait_for_timeout(50)
  wait(6);held=native(page,PET);assert held['held'] and held['state']==9 and held['rect']!=held_before['rect'],held;page.screenshot(path=str(out/(names()['maleCat'].lower()+'-touch-held.png')));touch('touchEnd',[]);wait(8);released=native(page,PET);assert not released['held'],released;result['lift']={'attempts':attempts,'before':held_before,'moved':held,'released':released};page.screenshot(path=str(out/(names()['maleCat'].lower()+'-touch-released.png')))
  result['close']=close_game(page,poll);assert not errors,errors;result['status']='passed'
 except Exception:
  result['status']='failed';result['error']=traceback.format_exc()
  try:touch('touchCancel',[]);page.screenshot(path=str(out/'failure.png'));page.keyboard.press('Escape');result['failureClose']=close_game(page,lambda *a,**k:None)
  except Exception:result['cleanupError']=traceback.format_exc()
  raise
 finally:
  result['originalUnchanged']=hashlib.sha256(pet.read_bytes()).hexdigest()==original;save();context.close();assert result['originalUnchanged']
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--pet',type=Path,default=pet_files('maleCat')['maleCat']);p.add_argument('--out',type=Path,default=ROOT/'local/mobile-pet');args=p.parse_args();out=args.out/args.runtime;out.mkdir(parents=True,exist_ok=True)
 pins={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in (ROOT/'web').rglob('*.js')};(out/'pins.json').write_text(json.dumps(pins,indent=2),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.pet,out)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();changed=[f for f,h in pins.items() if hashlib.sha256((ROOT/f).read_bytes()).hexdigest()!=h];(out/'source-changes.json').write_text(json.dumps(changed),encoding='utf-8');assert not changed,changed
if __name__=='__main__':main()
