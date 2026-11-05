"""Production-page Salon Towel contact after real painting of imported Pouncer.

Public unlock enables Paint Can acquisition; no native actor, trait, position,
RNG, timer or color writes. Test-only source instrumentation records the reached
original Towel restore call without replacing it. Fixed input bounds, no rerolls.
"""
import argparse, hashlib, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_paint import STATE as PAINT_STATE
from tests.check_browser_native_options import start, menu
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.check_browser_native_garden import CASE_ROW, centre
from tests.check_browser_native_flower_seeds import NAV
from tests.native_case_admission_browser import admit_native_case_pet
from tests.fixture_pets import fixture_pet_path
from tests.native_application_context import native, application_worker
from tests.check_browser_native_family_mode_upgrade import close_game
ROOT=Path(__file__).parents[1]
STATE="async R=>{const base=await ("+PAINT_STATE+")(R);"+r"""
 const {world:w,heap:h,manager:m}=R.owners,actors=m.actors.slice(0,m.actorCount),pet=actors.find(a=>a&&(a.execution.field3694&65535)===3004&&!(a.execution.field39a8&0x200));
 const towels=actors.filter(a=>a?.execution.field0?.module?.container==='Toyz/Towel.toy').map(a=>{const s=a.execution;return{id:s.field3694&65535,token:h.token(a),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,inArea:s.field3b64===w.global66a820,group:s.field3c24?.field10?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null};});
 const n=pet?.execution.field3080,x=n?.field184;
 return{...base,towels,restore:n?{colors:Array.from(x.fieldd7d4).slice(0,512),baseline:Array.from(x.fielddfd4).slice(0,512),painted:Array.from(n.field78e9).slice(0,512),indices:Array.from(n.field7aec).slice(0,15),coat:x.field35c0,baselineCoat:x.field35c4}:null,trace:globalThis.__towelTrace??[]};}"""


def observer_source():
 source=(ROOT/'web/native-salon-toys.js').read_text(encoding='utf-8')
 needle="if(index!==count){if(world.restoreNativeTowelPetColor===undefined)createNativePetColorRestore(world).restore(index);else call('restoreNativeTowelPetColor',index);}"
 assert source.count(needle)==1
 # Logs existing branches and candidate storage, plus a read-only Shell tick;
 # adds no scene query and forwards the original restore body unchanged.
 before="globalThis.__towelTrace??=[];globalThis.__towelTrace.push({stage:'before',tick:world.getShlGlobals().field368,index,targetId:target.execution.field3694&65535,towelId:s.field3694&65535});"
 after="globalThis.__towelTrace.push({stage:'after',tick:world.getShlGlobals().field368,index,targetId:target.execution.field3694&65535,towelId:s.field3694&65535});"
 return source.replace(needle,needle.replace('{if(world.', '{'+before+'if(world.').replace("',index);}","',index);"+after+"}")).encode('utf-8')


def restored(row):
 assert len(row['colors'])==len(row['baseline'])==len(row['painted'])==512,row
 assert row['colors']==row['baseline'] and row['painted']==[0]*512 and row['indices']==[-1]*15 and row['coat']==row['baselineCoat'],row


def run(browser,origin,runtime,out):
 context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');result={'runtime':runtime,'status':'running','scope':__doc__}
 def save(stage,**values):
  result.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8');print(json.dumps({'stage':stage,**values},default=str),flush=True)
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker' if application_worker(page) else 'main')==runtime
  state=lambda:native(page,STATE)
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
  source=fixture_pet_path('Pouncer');before_source=hashlib.sha256(source.read_bytes()).hexdigest()
  page.locator('input[type=file]').set_input_files({'name':'Pouncer.pet','mimeType':'application/octet-stream','buffer':source.read_bytes()})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000);result['emptyClosed']=close_game(page,poll);page.close()
  page,errors,poll,tick=start(context,origin,runtime)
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
  admit_native_case_pet(page,poll);wait(20)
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
  def towel():
   rows=state()['towels'];assert len(rows)==1,rows;return rows[0]
  original=towel();assert original['inArea']
  for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
   l,t,r,b=towel()['rect'];move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
   if towel()['held']:break
   page.mouse.up();wait(3)
  assert towel()['held'],'Bounded actual Towel pickup incomplete'
  contact_start=tick();deadline=time.monotonic()+90;contact=False
  for attempt in range(40):
   if time.monotonic()>deadline or tick()-contact_start>600:break
   current=state();pet=current['pet'];l,t,r,b=pet['rect'];move((l+r)/2,(t+b)/2);wait(5)
   current=state()
   if any(r['stage']=='after' and r['targetId']==3004 and r['towelId']==original['id'] for r in current['trace']):contact=True;break
  save('towel-contact',originalTowel=original,startTick=contact_start,endTick=tick(),state=current)
  assert contact,'Fixed Towel contact budget incomplete'
  restored(current['restore']);assert current['restore']['baseline']==baseline['baseline']
  drop(700,500);wait(5);page.screenshot(path=str(out/'restored-color.png'))
  page.get_by_role('button',name='Save pets',exact=True).click()
  poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>e.textContent==='Saved 1 pet in this browser.')",timeout=120)
  saved=state();restored(saved['restore']);save('saved',state=saved)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
  poll("()=>entryModule.applicationSession.snapshot().phase==='playing'",timeout=180);wait(20)
  current=native(page,AREA)
  if current!='Family Room':travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room')
  admit_native_case_pet(page,poll);wait(10)
  reloaded=state();save('reloaded',state=reloaded)
  restored(reloaded['restore']);assert reloaded['restore']==saved['restore'],(saved['restore'],reloaded['restore'])
  assert not reloaded['trace'],'New runtime must not retain Towel observer history'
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
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
 out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False);observed=observer_source()
 hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
 proof={'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'servedObserverSha256':hashlib.sha256(observed).hexdigest(),'helpers':{n:hashlib.sha256((ROOT/'tests'/n).read_bytes()).hexdigest() for n in ['check_browser_native_paint.py','check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_garden.py','check_browser_native_flower_seeds.py','native_case_admission_browser.py','check_browser_native_family_mode_upgrade.py','native_application_context.py']}}
 (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def do_GET(self):
   if self.path.split('?')[0]=='/native-salon-toys.js':
    self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(observed)));self.end_headers();self.wfile.write(observed);return
   super().do_GET()
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')

if __name__=='__main__':main()
