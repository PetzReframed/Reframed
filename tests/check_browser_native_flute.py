"""Real Case acquisition, pickup tunes, refresh and cleanup for the Flute.
Build tests.prepare_native_flute_candidate before both runtime checks.
Empty-roster input acceptance: no pet is in range of the 15% charm, so
PetSprite::HandleCatnipped (+510) is not reached here.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.native_application_context import native,application_worker
from tests.check_browser_native_options import start,menu
from tests.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.check_browser_native_garden import CASE_ROW,centre
from tests.check_browser_native_flower_seeds import NAV
from tests.prepare_native_flute_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]
STATE=r"""async R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},sounds:globalThis.fluteSounds??null,toys:m.actors.slice(0,m.actorCount).filter(a=>a&&a.execution.field0.module?.container==='Toyz/Flute.toy').map(a=>{const s=a.execution,f=s.field3c24,q=f.field114;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),frame:f.field112,queue:[q.field98,q.field90],group:String.fromCharCode(...f.field10).split('\0')[0],adjectives:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};})};}"""
# Record every DirectSound buffer Play (+30) that succeeds, with the routed file name.
SOUNDS=r"""async(R,C,G)=>{const{world:w}=R.owners,audio=w.invokeNativeSoundBuffer,route=w.routeNativeSoundBuffer,names=new Map();if(G.fluteSounds)return G.fluteSounds.length;G.fluteSounds=[];
 if(route)w.routeNativeSoundBuffer=function(buffer,metadata){const r=route.call(this,buffer,metadata);names.set(buffer,String(metadata?.name));return r;};
 w.invokeNativeSoundBuffer=function(buffer,table,slot,...args){const r=audio.call(this,buffer,table,slot,...args);if(slot===0x30&&r===0)G.fluteSounds.push({tick:R.snapshot().tick,name:names.get(buffer)??null});return r;};return 0;}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real Case input, pickup tunes, refresh and cleanup'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  observe=lambda:native(page,SOUNDS)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy():
   rows=[r for r in state()['toys']if r['inArea']];assert len(rows)==1,state();return rows[0]
  def pickup():
   l,t,r,b=toy()['rect']
   for fx,fy in[(.5,.5),(.4,.6),(.6,.6),(.5,.3),(.3,.5),(.7,.5)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy()['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy()})
  def play(label,x,y):
   before=len(state()['sounds']or[]);pickup();samples=[]
   for _ in range(40):
    wait(2);r=toy();samples.append((r['group'],r['frame']))
    if r['group']=='Playing'and any('flte_x1' in str(x['name']).lower()for x in(state()['sounds']or[])[before:]):break
   sounds=state()['sounds'][before:]
   assert any(g=='Playing'for g,_ in samples),{'groups':samples}
   tunes=[x for x in sounds if 'flte_x1' in str(x['name']).lower()and str(x['name']).lower().rsplit(chr(92),1)[-1]in('flute01.wav','flute02.wav','flute03.wav','flute04.wav')];assert tunes,{'sounds':sounds}
   for _ in range(10):wait(2);r=toy();samples.append((r['group'],r['frame']))
   frames=len({f for g,f in samples if g=='Playing'});assert frames>1,{'groups':samples}
   move(x,y,6);wait(20);drop(x,y);wait(25);assert not toy()['held']
   result[label]={'playingFrames':frames,'tunes':tunes,'after':toy()}
   print(json.dumps({'stage':'flute-'+label,'runtime':runtime,'result':result[label]}),flush=True)
  def acquire(filename,x,y):
   row=native(page,CASE_ROW,filename)
   for _ in range(4):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy()['held'];drop(x,y);wait(25)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  observe();acquire('Flute.toy',350,600);result['acquired']=toy()
  play('first-use',500,600)
  last=None;stable=0
  for _ in range(60):
   current=toy();stable=stable+1 if current['rect']==last else 0
   if stable>=3:break
   last=current['rect'];wait(10)
  before=toy();assert before['rect'][2]>before['rect'][0],before
  print(json.dumps({'stage':'flute-before-refresh','runtime':runtime,'before':before}),flush=True)
  page.screenshot(path=str(ROOT/f'local/flute-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  restored=toy()
  assert restored['id']==before['id']and restored['module']==before['module']and not restored['held'],restored
  assert restored['adjectives']==before['adjectives'],{'before':before,'restored':restored}
  assert restored['rect']==before['rect'],{'before':before,'restored':restored}
  result['before']=before;result['restored']=restored
  observe();play('after-refresh',420,600)
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  for owner in ['watchers','windows','display','graphics']:assert all(v==0 for v in closed[owner].values()),closed
  assert closed['mixers']==0 and not any(closed['messages'].values()),closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'flute-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'flute-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/flute-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 overlays=module_overlays();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=DEFAULT_DESTINATION)
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json')as r:assert json.load(r)==json.loads((DEFAULT_DESTINATION/'manifest.json').read_text())
  for path,data in overlays.items():
   with urlopen(origin+path)as r:assert r.read()==data,path
  print(json.dumps({'stage':'flute-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
