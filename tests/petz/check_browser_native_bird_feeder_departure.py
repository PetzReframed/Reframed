"""Family Room public mount/pickup: exact two original feeder birds depart and retire before any refresh. No native writes or forced RNG."""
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
from tests.petz.native_bird_feeder_departure_source import transformed,HERE
OWNED={'check.py': 'check_browser_native_bird_feeder_departure.py', 'source.py': 'native_bird_feeder_departure_source.py', 'fixture.mjs': 'native-bird-feeder-departure-fixture.mjs', 'observer.mjs': 'native-bird-feeder-departure-observer.mjs', 'placement.mjs': 'native-bird-feeder-departure-placement.mjs', 'observer.test.mjs': 'native-bird-feeder-departure-observer.test.mjs', 'placement.test.mjs': 'native-bird-feeder-departure-placement.test.mjs', 'test_generated.py': 'test_native_bird_feeder_departure_generated.py', 'active-extra.txt': 'native-bird-feeder-departure-active-fixture.txt'}
CALL="async(R,C,G,a)=>(await import('/__feeder/fixture.mjs'))[a.method](R)"
class Incomplete(Exception):pass

def child(a):
 out=a.out;paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.json'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),*(HERE/n for n in OWNED.values())]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
 served={'native-bird-feeder.js':transformed().encode(),**{n:(HERE/OWNED[n]).read_text(encoding='utf8').replace("from '../../web/","from '/").replace("'./native-bird-feeder-departure-placement.mjs'","'./placement.mjs'").encode()for n in ['fixture.mjs','observer.mjs','placement.mjs']}}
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
   if path=='/petz/native-bird-feeder.js':self.send_data(200,served['native-bird-feeder.js'],'text/javascript');return
   if path in ['/__feeder/fixture.mjs','/__feeder/observer.mjs','/__feeder/placement.mjs']:self.send_data(200,served[path.rsplit('/',1)[1]],'text/javascript');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
   try:
    page,errors,poll,tick=activated_start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    e['actualRuntime']='worker'if application_worker(page)else'main';assert e['actualRuntime']==a.runtime
    room=native(page,AREA)
    if room!='Family Room':travel(page,poll,tick,'global66aacc'if room=='Adoption Center'else'global66ab54',0x3c90 if room=='Adoption Center'else 0x3ca4,'Family Room')
    call=lambda method:native(page,CALL,{'method':method})
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
    def move(x,y,steps=8):
     t=call('setup')['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
    def health():
     assert not errors,errors
     snap=page.evaluate('entryModule.applicationSession.snapshot()');assert not snap.get('error'),snap
     row=call('state');assert not row.get('error')and not row.get('overflow'),row;return row
    e['initial']=call('setup');assert e['initial']['scene']=='Family Room'and e['initial']['roster']==0
    menu(page,'^Cheat Options');panel=page.locator('[data-browser-options=cheat]');idle="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
    poll(idle);panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock Supported Toys',exact=True).click();poll(idle)
    assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click();wait(8)
    if call('setup')['case']['size']!=1:press(page,poll,tick,'global66ab54',0x3cc4);wait(8)
    # Actual filtered row mapping; no catalog cell index guessing.
    page.locator('[data-case-search-button=true]').click();page.locator('[data-case-search-field=true] input').fill('Bird Feeder');wait(8)
    e['caseSearch']=native(page,CASE_SEARCH_STATE);point=filtered_case_point(e['caseSearch'],'Bird Feeder.toy')
    move(point['x'],point['y']);page.mouse.down();wait(4);e['armed']=call('arm')
    place=call('placement');e['placement']=place;move(*place['destination']);wait(12);e['beforeDrop']=call('mountPreflight')
    if not e['beforeDrop']['region']or e['beforeDrop']['speed']>1 or e['beforeDrop']['overlaps']:raise Incomplete('Public held feeder lacks original Region3/speed mounting conditions')
    page.mouse.up();wait(2);mount=health();e['afterDrop']=mount;save('public-mount-drop-observed')
    if mount['feeder']['physical']!=0 or any(b is None for b in mount['feeder']['slots']):raise Incomplete('Single original public mounting drop rejected native conditions')
    e['mounted']=call('captureMounted');assert e['mounted']['canonicalBirdCount']==2;save('mounted-two-original-birds')
    start=tick();began=time.monotonic();observations=[]
    while tick()-start<100 and time.monotonic()-began<15:
     observations.append(health());page.wait_for_timeout(100)
    e['flight']=observations;e['flightUpdates']=tick()-start
    if e['flightUpdates']>140 or time.monotonic()-began>15:raise Incomplete('Flight observation exceeded bounded sampling tolerance')
    for identity in ['bird0','bird1']:
     rows=[b['current']for o in observations for b in o['birds']if b['identity']==identity and not b['retired']]
     if len({(r['x'],r['y'])for r in rows})<3 or len({r['frame']for r in rows})<2:raise Incomplete('Original bird movement/film advancement not observed')
    current=health()
    if any(b['retired'] or not b['registered'] or not b['current']['orbit'] for b in current['birds']):raise Incomplete('Both original birds did not reach feeder orbit before pickup')
    page.screenshot(path=str(out/'mounted-flight.png'));r=current['feeder']['rect'];k=current['case']['rect'];x=(r[0]+r[2])/2;y=(r[1]+r[3])/2
    if k[0]<=x<k[2]and k[1]<=y<k[3]:raise Incomplete('Mounted feeder pickup occluded by Case')
    e['beforePickup']=current;start=tick();began=time.monotonic();move(x,y);page.mouse.down();wait(3);e['pickup']=health()
    if not e['pickup']['feeder']['held']:raise Incomplete('Single public mounted feeder pickup missed')
    if e['pickup']['feeder']['slots']!=[None,None]:raise AssertionError('Original pickup did not clear both borrowed slots')
    # Release below every Family Room hanging rectangle; never remount/recreate.
    move(500,560,20);wait(4);page.mouse.up();wait(4)
    while True:
     final=health();e['finalTrace']=final;e['departureUpdates']=tick()-start;e['departureSeconds']=time.monotonic()-began
     if e['departureUpdates']>300 or e['departureSeconds']>25:raise Incomplete('Original two birds did not retire within300updates/25seconds')
     if all(b['retired']and not b['registered']for b in final['birds']):break
     page.wait_for_timeout(100)
    pickups=[r for r in final['rows']if r['kind']=='pickup'and r['completed']]
    deletes=[r for r in final['rows']if r['kind']=='delete'and r['completed']]
    assert len(pickups)==1 and {r['identity']for r in deletes}=={'bird0','bird1'}and len(deletes)==2,final
    assert all(r['before']['depart']==1 for r in deletes),deletes
    assert len(pickups[0]['after']['tracked'])==2 and all(b['depart']==1 for b in pickups[0]['after']['tracked']),pickups
    assert final['canonicalBirdCount']==0,final
    assert final['feeder']['physical']!=0 and final['feeder']['slots']==[None,None]and not final['feeder']['held'],final
    wait(40);e['healthy']=health();assert len([r for r in e['healthy']['rows']if r['kind']=='delete'])==2
    page.screenshot(path=str(out/'departed.png'));e['status']='passed';save('accepted')
   except Incomplete as error:e.update(status='incomplete',reason=str(error));save('incomplete')
   except BaseException as error:e.update(status='failed',error=repr(error),traceback=traceback.format_exc());save('failed')
   finally:
    if page is None and context.pages:page=context.pages[-1]
    if page and not page.is_closed():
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
