"""Controlled original ground Hole factory setup; public Carpet acquisition/drop. Not natural digging or hole filling."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from tests.petz.native_carpet_ground_hole_source import transformed
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.native_selected_box_helpers import capture_failure
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH_STATE
from tests.petz.check_browser_native_back_yard_selected_hole import debug
from tests.petz.check_browser_native_goto import AREA,travel,press
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_options import menu
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from playwright.sync_api import sync_playwright
HERE=Path(__file__).resolve().parent
URL='/tests/'
CALL="async(R,C,G,a)=>(await import('"+URL+"native-carpet-ground-hole-fixture.mjs'))[a.method](R,...a.args)"
def filtered_case_point(state, filename):
 matches=[]
 for cell,index in zip(state['cells'],state['shown']):
  if 0<=index<len(state['paths']) and state['paths'][index].replace('\\','/').rsplit('/',1)[-1].casefold()==filename.casefold():
   matches.append({'x':cell[0],'y':cell[1],'path':state['paths'][index],'index':index})
 if len(matches)!=1:raise AssertionError({'expectedVisibleRow':filename,'matches':matches,'search':state})
 return matches[0]

def child(a):
 paths=[*(p for p in ROOT.joinpath('web').rglob('*') if p.is_file() and p.suffix in ('.js','.wasm','.json')),*ROOT.joinpath('tests').glob('*.py'),*ROOT.joinpath('server').rglob('*.py'),*HERE.glob('*.mjs'),*HERE.glob('*.py'),ROOT/'tests/petz/native-logical-residency-fixture.mjs']
 hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
 served=transformed().encode();proof={'before':hashes(),'servedSha256':hashlib.sha256(served).hexdigest()};e={'status':'running','scope':__doc__};s=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf-8');(a.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8');print(stage,flush=True)
 for name in ['check_browser_native_carpet_ground_hole.py', 'native_carpet_ground_hole_source.py', 'native-carpet-ground-hole-fixture.mjs', 'native-carpet-ground-hole-observer.mjs', 'native-carpet-ground-hole-observer.test.mjs', 'test_native_carpet_ground_hole_generated.py']:
  p=HERE/name;(a.out/p.name).write_bytes(p.read_bytes())
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':20})
 fixtures={URL+name:(HERE/name).read_text(encoding='utf-8').replace("from '../../web/","from '/").encode()
           for name in ('native-carpet-ground-hole-fixture.mjs','native-carpet-ground-hole-observer.mjs')}
 fixtures['/tests/petz/native-logical-residency-fixture.mjs']=(HERE/'native-logical-residency-fixture.mjs').read_bytes()
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?')[0]
   if path=='/petz/native-sprite-carpet.js':self.send_data(200,served,'text/javascript');return
   if path in fixtures:self.send_data(200,fixtures[path],'text/javascript');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[],print);assert s.runtime==a.runtime
    current=native(s.page,AREA)
    if current!='Back Yard':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Back Yard')
    s.wait(15);s.rest();debug(s,'Pause')
    call=lambda method,*args:native(s.page,CALL,{'method':method,'args':list(args)})
    e['setup']=call('prepare');save('controlled-original-factory');debug(s,'Resume')
    menu(s.page,'^Cheat Options');panel=s.page.locator('[data-browser-options=cheat]')
    idle="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
    s.page.wait_for_function(idle);panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock Supported Toys',exact=True).click();s.page.wait_for_function(idle)
    assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click();s.wait(8)
    case=native(s.page,CASE)
    if case['size']!=1:press(s.page,s.poll,s.tick,'global66ab54',0x3cc4);s.wait(8)
    # One public Case drag away from the controlled central drop region.
    box=native(s.page,'R=>{const s=R.owners.world.global66ab54.execution;return[s.field140,s.field144,s.field148,s.field14c];}')
    s.move(box[0]+40,box[1]+12);s.page.mouse.down();s.wait(2);s.move(60,112);s.wait(3);s.page.mouse.up();s.wait(5)
    e['parkedCase']=native(s.page,'R=>{const s=R.owners.world.global66ab54.execution;return[s.field140,s.field144,s.field148,s.field14c];}')
    s.page.locator('[data-case-search-button=true]').click();s.page.locator('[data-case-search-field=true] input').fill('Blue Carpet');s.wait(8)
    e['filteredCase']=native(s.page,CASE_SEARCH_STATE);row=filtered_case_point(e['filteredCase'],'Blue Carpet.toy');e['selectedCaseRow']=row
    transform=e['filteredCase']['transform'];s.page.mouse.move(transform['left']+row['x']*transform['sx'],transform['top']+row['y']*transform['sy'],steps=4);s.wait(1);s.page.mouse.down();s.wait(4);e['armed']=call('arm')
    s.move(550,450);s.wait(5);e['placement']=call('placement');s.move(*e['placement']['destination']);s.wait(5);e['beforeDrop']=call('placement')
    r=e['beforeDrop']['expanded'];h=e['beforeDrop']['hole'];k=e['parkedCase']
    assert r[0]<h[2]and r[2]>h[0]and r[1]<h[3]and r[3]>h[1],e['beforeDrop']
    x,y=e['beforeDrop']['cursor'];assert not(k[0]<=x<k[2]and k[1]<=y<k[3]),e['parkedCase']
    start=s.tick();began=time.monotonic();s.page.mouse.up();save('public-drop')
    while s.tick()-start<1200 and time.monotonic()-began<60:
     s.page.wait_for_timeout(100);s.check();e['trace']=call('state');assert not e['trace']['observerError']and not e['trace']['overflow'],e['trace']
     rows=e['trace']['rows'];used=[r for r in rows if r['kind']=='used'and r['completed']and r['source']==0]
     if used:break
    e['matched']=[r for r in e['trace']['rows']if r['kind']=='used'and r['completed']and r['source']==0 and any(o['kind']=='overlap'and o['completed']and o['index']==r['parent']for o in e['trace']['rows'])]
    e['status']='passed'if len(e['matched'])==1 else'incomplete'
    if e['status']=='passed':s.wait(40);s.check();e['healthyUpdates']=40
    e['finalTrace']=call('state');e['elapsedUpdates']=s.tick()-start;e['elapsedSeconds']=time.monotonic()-began
    assert not e['finalTrace']['observerError']and not e['finalTrace']['overflow'];assert e['elapsedUpdates']<=1200 and e['elapsedSeconds']<=60
    if e['status']=='passed':
     assert len([r for r in e['finalTrace']['rows']if r['kind']=='used'])==1
     assert e['finalTrace']['hole']['token']==e['setup']['hole']['token']and e['finalTrace']['hole']['inArea']
     assert len(e['finalTrace']['carpets'])==1 and e['finalTrace']['carpets'][0]['state']==1 and not e['finalTrace']['carpets'][0]['held']
    s.page.screenshot(path=str(a.out/'final.png'));save('observed')
   except BaseException as error:
    e.update(status='failed',error=repr(error),traceback=traceback.format_exc())
    if s:e['failure']=capture_failure(s,a.out,native)
    save('failure')
   finally:
    if s:
     for button in['left','right']:
      try:s.page.mouse.up(button=button)
      except Exception as error:e.setdefault('releaseErrors',[]).append(str(error));e['status']='failed'
     try:native(s.page,CALL,{'method':'remove','args':[]})
     except Exception as error:e.update(status='failed',observerCleanupError=str(error))
     try:e['closed']=close_game(s.page,s.poll);strict_close(e['closed'])
     except Exception as error:e.update(status='failed',closeError=str(error))
     try:s.close()
     except Exception as error:e.update(status='failed',contextCloseError=str(error))
    browser.close()
 finally:
  soak.ADOPTED=old;server.shutdown();server.server_close();proof['after']=hashes();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changed']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed'else 2 if e['status']=='incomplete'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',required=True,type=Path);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
