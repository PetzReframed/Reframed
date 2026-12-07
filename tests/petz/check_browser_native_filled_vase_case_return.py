"""Public supported Flowers-in-Vase Case return: exact parent/child retirement and fresh empty reacquisition. Existing flower compatibility support, not original Daisy growth or all-flower coverage."""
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
from tests.petz.native_filled_vase_case_return_source import transformed,HERE
from tests.petz.native_filled_vase_case_return_acceptance import accepted_retirement
OWNED={'check.py': 'check_browser_native_filled_vase_case_return.py', 'source.py': 'native_filled_vase_case_return_source.py', 'fixture.mjs': 'native-filled-vase-case-return-fixture.mjs', 'observer.mjs': 'native-filled-vase-case-return-observer.mjs', 'observer.test.mjs': 'native-filled-vase-case-return-observer.test.mjs', 'test_generated.py': 'test_native_filled_vase_case_return_generated.py', 'acceptance.py': 'native_filled_vase_case_return_acceptance.py', 'test_acceptance.py': 'test_native_filled_vase_case_return_acceptance.py'}
CALL="async(R,C,G,a)=>(await import('/__vase/fixture.mjs'))[a.method](R)"
class Incomplete(Exception):pass

def child(a):
 out=a.out;paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.json'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),*(HERE/n for n in OWNED.values())]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
 served={n:v.encode()for n,v in transformed().items()};served.update({n:(HERE/OWNED[n]).read_bytes()for n in ['fixture.mjs','observer.mjs']})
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
   if (path=='/'+name or path in ['/__vase/fixture.mjs','/__vase/observer.mjs'])and name in served:self.send_data(200,served[name],'text/javascript');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
   try:
    page,errors,poll,tick=activated_start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    e['actualRuntime']='worker'if application_worker(page)else'main';assert e['actualRuntime']==a.runtime
    room=native(page,AREA)
    if room!='Back Yard':travel(page,poll,tick,'global66aacc'if room=='Adoption Center'else'global66ab54',0x3c90 if room=='Adoption Center'else 0x3ca4,'Back Yard')
    call=lambda method:native(page,CALL,{'method':method})
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
    def move(x,y,steps=8):
     t=call('setup')['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
    def health():
     assert not errors,errors
     snap=page.evaluate('entryModule.applicationSession.snapshot()');assert not snap.get('error'),snap
     row=call('state');assert not row.get('error')and not row.get('overflow'),row;return row
    e['initial']=call('setup');assert e['initial']['scene']=='Back Yard'and e['initial']['roster']==0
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
    # Park the actual Case using public handle input, away from the Vase mouth.
    c=call('setup')['case'];hx,hy=centre(c['handle']);move(hx,hy);page.mouse.down();wait(3)
    if not call('setup')['case']['held']:raise Incomplete('Single Case handle pickup missed')
    move(hx+20-c['rect'][0],hy+20-c['rect'][1],20);page.mouse.up();wait(8)
    e['parkedCase']=call('setup')['case']
    vase=acquire('Marble Vase');release(650,610);e['emptyVase']=toy(vase)
    flower=acquire('Flowers');move(*centre(toy(vase)['mouth']));wait(5);page.mouse.up();wait(16)
    e['contained']={'vase':toy(vase),'flower':toy(flower)};save('public-contained')
    if not toy(flower)or toy(flower)['parentToken']!=toy(vase)['hostToken']:raise Incomplete('Single supported Flowers mouth drop not admitted')
    e['armed']=call('arm');page.screenshot(path=str(out/'filled.png'))
    pickup(vase);e['beforeReturn']=health();start=tick();began=time.monotonic();cell=call('setup')['case']['cell']
    release(*cell);e['afterReturn']=health();save('public-case-return')
    while True:
     row=health();e['retirement']=row;e['retirementUpdates']=tick()-start;e['retirementSeconds']=time.monotonic()-began
     if e['retirementUpdates']>300 or e['retirementSeconds']>25:raise Incomplete('Exact two owners not retired within300updates/25s')
     if all(x['retired']and not x['registered']for x in row['tracked']):break
     page.wait_for_timeout(100)
    assert accepted_retirement(e['retirement']['rows'])
    fresh=acquire('Marble Vase');release(650,610);e['reacquired']=toy(fresh)
    assert e['reacquired']['children']==0 and e['reacquired']['inArea'],e['reacquired']
    wait(40);e['healthy']=health();assert all(x['retired']and not x['registered']for x in e['healthy']['tracked'])
    assert len([r for r in e['healthy']['rows']if r['kind']=='delete'])==2
    page.screenshot(path=str(out/'reacquired-empty.png'));e['status']='passed';save('accepted')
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
