"""Selected initial Chest publicly filled, committed checkpoint and abrupt reload; fresh South Seas theme remains natural. New-runtime Close only."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page,close_context
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,travel,press
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH_STATE
from tests.petz.check_browser_native_carpet_ground_hole import filtered_case_point
from tests.petz.native_filled_chest_refresh_source import transformed,HERE
from tests.petz.native_filled_chest_refresh_acceptance import committed,fresh
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_filled_chest_room_exit_acceptance import accepted_retirement,accepted_carry
OWNED={'check.py': 'check_browser_native_filled_chest_refresh.py', 'source.py': 'native_filled_chest_refresh_source.py', 'fixture.mjs': 'native-filled-chest-refresh-fixture.mjs', 'acceptance.py': 'native_filled_chest_refresh_acceptance.py', 'test_acceptance.py': 'test_native_filled_chest_refresh_acceptance.py', 'observer.test.mjs': 'native-filled-chest-refresh-observer.test.mjs'}
CALL="async(R,C,G,a)=>(await import('/__chest/fixture.mjs'))[a.method](R)"
class Incomplete(Exception):pass

def child(a):
 out=a.out;paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.json'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),*(HERE/n for n in OWNED.values()),ROOT/'tests/petz/native-filled-chest-room-exit-fixture.mjs']
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
 served={n:v.encode()for n,v in transformed().items()};served.update({'fixture.mjs':(HERE/OWNED['fixture.mjs']).read_bytes(),'base.mjs':(ROOT/'tests/petz/native-filled-chest-room-exit-fixture.mjs').read_bytes()})
 proof={'before':pins(),'servedSha256':{n:hashlib.sha256(b).hexdigest()for n,b in served.items()}};e={'status':'running','scope':__doc__}
 def save(stage):e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8');(out/'pins.json').write_text(json.dumps(proof,indent=2),encoding='utf8');print(stage,flush=True)
 (out/'served').mkdir()
 for n,b in served.items():(out/'served'/n).write_bytes(b)
 for name in OWNED.values():
  p=HERE/name;(out/p.name).write_bytes(p.read_bytes())
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?')[0]
   name=path.rsplit('/',1)[-1]
   if (path=='/'+name or path in ['/__chest/fixture.mjs','/__chest/base.mjs'])and name in served:self.send_data(200,served[name],'text/javascript');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
   try:
    page,errors,poll,tick=activated_start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    e['actualRuntime']='worker'if application_worker(page)else'main';assert e['actualRuntime']==a.runtime
    call=lambda method:native(page,CALL,{'method':method})
    room=native(page,AREA)
    assert room!='South Seas',room
    native(page,CALL,{'method':'installTheme'})
    try:travel(page,poll,tick,'global66aacc'if room=='Adoption Center'else'global66ab54',0x3c90 if room=='Adoption Center'else 0x3ca4,'South Seas')
    finally:native(page,CALL,{'method':'clearTheme'})
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
    def move(x,y,steps=8):
     t=call('setup')['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
    def health():
     assert not errors,errors
     snap=page.evaluate('entryModule.applicationSession.snapshot()');assert not snap.get('error'),snap
     row=call('state');assert not row.get('error')and not row.get('overflow'),row;return row
    e['initial']=call('setup');assert e['initial']['scene']=='South Seas'and e['initial']['roster']==0
    menu(page,'^Cheat Options');panel=page.locator('[data-browser-options=cheat]');idle="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
    poll(idle);panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock Supported Toys',exact=True).click();poll(idle)
    assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click();wait(8)
    if call('setup')['case']['size']!=1:press(page,poll,tick,'global66ab54',0x3cc4);wait(8)
    centre=lambda r:((r[0]+r[2])/2,(r[1]+r[3])/2)
    def search(name):
     button=page.locator('[data-case-search-button=true]');field=page.locator('[data-case-search-field=true] input')
     if not field.is_visible():button.click()
     field.fill(name);wait(8);row=native(page,CASE_SEARCH_STATE);e.setdefault('searches',[]).append(row);return filtered_case_point(row,name+'.toy')
    def acquire(name):
     before={r['token']for r in call('setup')['toys']};p=search(name);move(p['x'],p['y']);page.mouse.down();wait(4)
     rows=[r for r in call('setup')['toys']if r['token']not in before and r['module']=='Toyz/'+name+'.toy'and r['held']]
     if len(rows)!=1:raise Incomplete('Single public '+name+' acquisition missed')
     return rows[0]['token']
    def toy(token):return next((r for r in call('setup')['toys']if r['token']==token),None)
    def pickup(token):
     r=toy(token);x,y=centre(r['rect']);k=call('setup')['case']['rect']
     if k[0]<=x<k[2]and k[1]<=y<k[3]:raise Incomplete('Case occludes selected public pickup')
     move(x,y);page.mouse.down();wait(4)
     if not toy(token)['held']:raise Incomplete('Single public pickup missed')
    def release(x,y):move(x,y);page.mouse.up();wait(12)
    chests=[r for r in call('setup')['toys']if r['kind']=='chest'and r['inArea']]
    assert len(chests)==1,chests
    chest=chests[0]['token']
    # One public Case park, chosen from actual bounds to leave the stock Chest clear.
    c=call('setup')['case'];r=toy(chest)['rect'];width=c['rect'][2]-c['rect'][0];height=c['rect'][3]-c['rect'][1]
    candidates=[(20,20),(1020-width-20,20)]
    clear=lambda q:not(q[0]<r[2]and q[0]+width>r[0]and q[1]<r[3]and q[1]+height>r[1])
    positions=[q for q in candidates if clear(q)]
    if not positions:raise Incomplete('No public Case parking candidate clears actual Chest')
    hx,hy=centre(c['handle']);move(hx,hy);page.mouse.down();wait(3)
    if not call('setup')['case']['held']:raise Incomplete('Single Case handle pickup missed')
    x,y=positions[0];move(hx+x-c['rect'][0],hy+y-c['rect'][1],20);page.mouse.up();wait(8)
    e['parkedCase']=call('setup')['case']
    def latch(expected):
     deadline=time.monotonic()+20;first=tick()
     while not toy(chest)['done']or toy(chest)['countdown']>0:
      if time.monotonic()>deadline or tick()-first>400:raise Incomplete('Chest animation did not settle')
      page.wait_for_timeout(100)
     point=centre(call('geometry')['latch']);k=call('setup')['case']['rect']
     if k[0]<=point[0]<k[2]and k[1]<=point[1]<k[3]:raise Incomplete('Actual Case occludes latch')
     move(*point);page.mouse.down();wait(2);page.mouse.up()
     while True:
      now=health();r=toy(chest)
      if time.monotonic()>deadline or tick()-first>400:raise Incomplete('Single public latch transition exceeded20s/400updates')
      if r['state']==expected and r['countdown']==-1 and r['done']:break
      page.wait_for_timeout(100)
     return now
    e['opened']=latch(2)
    ball=acquire('Jingle Ball');r=toy(ball);contain=call('geometry')['contain'];target=centre(contain);current=centre(r['rect']);cursor=call('setup')['cursor']
    if r['rect'][3]-r['rect'][1]>=contain[3]-contain[1]:raise Incomplete('Actual Ball height fails original Chest bound')
    move(cursor[0]+target[0]-current[0],cursor[1]+target[1]-current[1]);wait(5);e['beforeBallDrop']={'ball':toy(ball),'chest':toy(chest),'contain':call('geometry')['contain']}
    page.mouse.up();wait(16);e['contained']={'chest':toy(chest),'ball':toy(ball)};save('public-contained')
    if not toy(ball)or toy(ball)['parentToken']!=toy(chest)['hostToken']:raise Incomplete('Single public Ball drop not admitted')
    e['closedChest']=latch(0);e['armed']=call('arm');save('armed-checkpoint')
    deadline=time.monotonic()+15
    while call('readCommitted') is None:
     health()
     if time.monotonic()>deadline:raise Incomplete('No committed filled-Chest checkpoint within15s')
     page.wait_for_timeout(100)
    menu(page,'^Debug Options');panel=page.locator('[data-browser-options="debug"]');panel.wait_for(state='visible')
    panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click()
    stable=tick();page.wait_for_timeout(250);assert tick()==stable
    capture=call('readCommitted');capture['stableStored']=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
    def saved_rows(stored,name):
     count=checkpoint_option(stored,f"Host {name}'s ListSize")
     if count is None:return []
     n=int.from_bytes(count,'little',signed=True);assert 0<=n<=256
     blob=checkpoint_option(stored,f"Host {name}'s AlpoInfo")
     if n==0:return []
     assert blob is not None and len(blob)==n*0x2b4
     return [{'id':int.from_bytes(blob[i*0x2b4+0x20c:i*0x2b4+0x20e],'little',signed=True),'path':blob[i*0x2b4:i*0x2b4+0x104].split(b'\0')[0].decode('latin1')}for i in range(n)]
    area=saved_rows(capture['stored'],'South Seas');nested=saved_rows(capture['stored'],capture['row']['chestHostName'])
    capture['areaIds']=[r['id']for r in area];capture['childIds']=[r['id']for r in nested]
    capture['childModules']=['Toyz/'+r['path'].replace('\\','/').split('/')[-1]for r in nested]
    committed(capture);e['committed']=capture;page.screenshot(path=str(out/'before-refresh.png'));save('committed')
    # Abrupt full navigation in the same context. No Close on discarded runtime.
    assert not errors,errors
    page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    e['actualFreshRuntime']='worker'if application_worker(page)else'main';assert e['actualFreshRuntime']==a.runtime
    e['freshStartup']=native(page,"(R)=>({area:String.fromCharCode(...R.owners.world.global66a820.field32a).split('\\0')[0],registryCount:R.owners.world.global66aa04})")
    room=e['freshStartup']['area'];save('fresh-startup')
    if room!='South Seas':travel(page,poll,tick,'global66aacc'if room=='Adoption Center'else'global66ab54',0x3c90 if room=='Adoption Center'else 0x3ca4,'South Seas')
    start=tick();began=time.monotonic()
    def read_fresh():
     row=call('fresh');e['fresh']=row
     row['savedTrackedLoads']=[r for r in row['rows']if r['kind']=='load'and r['hostName']==capture['row']['chestHostName']and r.get('children')]
     row['themeNestedLoad']=any(r['kind']=='load'and r['hostName']==row.get('theme',{}).get('hostName')for r in row['rows'])
     fresh(capture,row);assert not errors,errors
     snap=page.evaluate('entryModule.applicationSession.snapshot()');assert not snap.get('error'),snap
     if tick()-start>1200 or time.monotonic()-began>60:raise Incomplete('Fresh readback exceeded1200updates/60s')
     return row
    read_fresh()
    while tick()-start<40:page.wait_for_timeout(100);read_fresh()
    e['healthy']=read_fresh();page.screenshot(path=str(out/'fresh-theme.png'));e['status']='passed';save('accepted')
   except Incomplete as error:e.update(status='incomplete',reason=str(error));save('incomplete')
   except BaseException as error:e.update(status='failed',error=repr(error),traceback=traceback.format_exc());save('failed')
   finally:
    if page is None and context.pages:page=context.pages[-1]
    if page and not page.is_closed():
     for button in ['left','right']:
      try:page.mouse.up(button=button)
      except Exception as error:e.setdefault('releaseErrors',[]).append(repr(error));e['status']='failed'
     try:e['cleanupTrace']=call('state')
     except Exception as error:e['cleanupTraceError']=repr(error)
     try:e['finalSession']=page.evaluate('()=>{const s=entryModule.applicationSession.snapshot();return{...s,error:s.error?.stack??String(s.error??"")};}')
     except Exception as error:e['captureError']=repr(error);e['status']='failed'
     try:page.screenshot(path=str(out/'final.png'))
     except Exception as error:e['screenshotError']=repr(error)
     try:native(page,CALL,{'method':'remove'})
     except Exception as error:e['observerCleanupError']=repr(error);e['status']='failed'
     if poll:finish_page(page,poll,e,out)
     else:e['startupCloseUnproved']=True;e['status']='failed'
    close_context(context,e,out)
    try:browser.close()
    except Exception as error:e['browserCloseError']=repr(error);e['status']='failed'
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changed']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed'else 2 if e['status']=='incomplete'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
