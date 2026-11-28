"""Active Salon precipitation then abrupt reload: durable preferences and fresh native weather reconstruction. Old context is discarded, not natively closed."""
import sys,json,time,hashlib,argparse,threading,subprocess,traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT));HERE=Path(__file__).resolve().parent
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_room_daynight import observe_media_source,settled_area_fade
from tests.petz.check_browser_native_options import open_general,close_general,control,checked,menu
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.native_salon_precipitation_source import observe_weather_draw_source,visible_weather_draw
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_salon_weather_refresh_oracle import assert_checkpoint,assert_fresh
from tests.petz.native_salon_weather_refresh_startup import enter_restored_salon
CLOCK=1793897990000
CALL="async(R,C,G)=>(await import('/__salon/fixture.mjs')).snapshot(R,C,G)"
class Incomplete(Exception):pass

class SalonSession(soak.Session):
 def __init__(self,browser):
  self.context=browser.new_context(viewport={'width':1200,'height':900},timezone_id='UTC',service_workers='block')
  self.page=self.context.new_page();self.errors=[];self.notices=[];self.dialogs=[];self.log=print;self.limited=False
  self.page.on('pageerror',lambda e:self.errors.append(getattr(e,'stack',None)or str(e)))
 def start(self,origin,runtime):
  self.page.goto(origin+('/petz/?runtime=main'if runtime=='main'else'/petz/'))
  self.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  until=time.monotonic()+120
  while time.monotonic()<until:
   state=self.check()
   if state['phase']=='playing'and state['tick']>=20:break
   if state['phase']=='awaiting-audio':
    button=self.page.get_by_role('button',name='Start game',exact=True)
    if button.count()and button.is_visible()and button.is_enabled():button.click()
   self.page.wait_for_timeout(100)
  else:raise AssertionError('Bounded public startup incomplete')
  self.runtime='worker'if soak.application_worker(self.page)else'main'


def within_budget(stage_updates,total_updates,seconds):
 return stage_updates<=240 and total_updates<=900 and seconds<=90


def child(a):
 app=(ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')
 anchor='if(result.captured)worldCheckpoint.accept();';assert app.count(anchor)==1
 app="import {observeCheckpoint} from '/__salon/fixture.mjs';\n"+app.replace(anchor,anchor+"if(result.captured)observeCheckpoint(world,heap,manager,()=>optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));")
 needle='unixMilliseconds=()=>Date.now(),monotonicMilliseconds=()=>performance.now()';assert app.count(needle)==1
 served={'/petz/browser-native-application.js':('globalThis.__roomWallTime??='+str(CLOCK)+';\n'+app.replace(needle,'unixMilliseconds=()=>globalThis.__roomWallTime,monotonicMilliseconds=()=>performance.now()')).encode(),'/petz/native-area-media-transition.js':observe_media_source((ROOT/'web/petz/native-area-media-transition.js').read_text(encoding='utf-8')).encode(),'/petz/native-toy-drawing.js':observe_weather_draw_source((ROOT/'web/petz/native-toy-drawing.js').read_text(encoding='utf-8')).encode(),'/__salon/fixture.mjs':(HERE/'native-salon-weather-refresh-fixture.mjs').read_bytes(),'/__salon/checkpoint-observer.mjs':(HERE/'salon-weather-checkpoint-observer-fixture.mjs').read_bytes(),'/__salon/base.mjs':(ROOT/'tests/petz/native-salon-precipitation-fixture.mjs').read_bytes()}
 paths=[p for p in (ROOT/'web').rglob('*')if p.is_file()]+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[HERE/n for n in ['check_browser_native_salon_weather_refresh.py', 'native_salon_weather_refresh_oracle.py', 'native_salon_weather_refresh_startup.py', 'native-salon-weather-refresh-fixture.mjs', 'salon-weather-checkpoint-observer-fixture.mjs', 'test_salon_weather_refresh_oracle.py', 'test_salon_weather_refresh_startup.py', 'salon-weather-checkpoint-observer.test.mjs']]+[ROOT/'tests/petz/native-salon-precipitation-fixture.mjs']
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
 e={'status':'running','runtime':a.runtime,'scope':__doc__,'sourceBefore':pins(),'servedHashes':{k:hashlib.sha256(v).hexdigest()for k,v in served.items()},'stages':[]};s=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf-8');print(stage,flush=True)
 for p in [HERE/n for n in ['check_browser_native_salon_weather_refresh.py', 'native_salon_weather_refresh_oracle.py', 'native_salon_weather_refresh_startup.py', 'native-salon-weather-refresh-fixture.mjs', 'salon-weather-checkpoint-observer-fixture.mjs', 'test_salon_weather_refresh_oracle.py', 'test_salon_weather_refresh_startup.py', 'salon-weather-checkpoint-observer.test.mjs']]+[ROOT/'tests/petz/native-salon-precipitation-fixture.mjs']:
  if p.is_file():(a.out/p.name).write_bytes(p.read_bytes())
 for url,data in served.items():(a.out/('served-'+url.rsplit('/',1)[1])).write_bytes(data)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   data=served.get(self.path.split('?')[0])
   if data is not None:self.send_data(200,data,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    s=SalonSession(browser);s.start(f'http://127.0.0.1:{server.server_port}',a.runtime);assert s.runtime==a.runtime;e['actualRuntime']=s.runtime
    def options(on,night):
     open_general(s.page)
     if checked(s.page,0x40b)!=on:control(s.page,0x40b).click()
     control(s.page,0x4fa if night else 0x4fb).click();close_general(s.page);s.page.locator('[data-native-dialog-id="128"]').wait_for(state='detached')
    options(False,False);area=native(s.page,AREA)
    travel(s.page,s.poll,s.tick,'global66aacc'if area=='Adoption Center'else'global66ab54',0x3c90 if area=='Adoption Center'else 0x3ca4,'Salon')
    row=native(s.page,CALL);e['baseline']=row;assert row['weather']['constructionMinute']==59,row
    scheduled=row['weather']['scheduledMinute'];assert 0<=scheduled<60
    wall=CLOCK+((scheduled-59)%60 or 60)*60000;e['clock']={'construction':CLOCK,'scheduledMinute':scheduled,'held':wall}
    native(s.page,'(R,C,G,v)=>{G.__roomWallTime=v;return v;}',wall)
    tokens=[x['token']for x in row['inventory']['fixtures']];backdrops=row['media']['backdropTokens'];initial=s.tick();kind=None
    def stage(label,on,night,require_wet=False):
     options(on,night);began=s.tick();started=time.monotonic();frames=set()
     while True:
      s.check();row=native(s.page,CALL);m=row['media'];v=row['weather']
      assert not v['observerError'] and not row['checkpointError'],row
      assert v['weatherEnabled']==int(on) and m['mode']==(3 if night else 0),row
      calm=m['night']==int(night) and m['nightBackdrop']==night and m['pending']==0 and m['cloud']==0 and settled_area_fade(m) and m['rendererFade']==1
      flags=m['weather'];visible=[bool(flags[1]),bool(flags[0])]
      if calm and [x['visible']for x in m['props']]==visible and all(x['day']==(not night)for x in m['props']):
       if require_wet or any(flags):
        frames.update(d['frame']for d in visible_weather_draw(row)if d['tick']>=began)
        done=len(frames)>=2
       else:done=s.tick()-began>=20
       if not on:done=False
       if not on and not any(flags):
        off=s.tick();s.wait(20);row=native(s.page,CALL);assert not any(x['visible']for x in row['media']['props']);assert not any(d['tick']>off for d in row['weather']['draws']);done=True
       if done:break
      if not within_budget(s.tick()-began,s.tick()-initial,time.monotonic()-started):raise Incomplete({'stage':label,'last':row})
      s.page.wait_for_timeout(100)
     budget={'stageUpdates':s.tick()-began,'totalUpdates':s.tick()-initial,'seconds':time.monotonic()-started}
     if not within_budget(budget['stageUpdates'],budget['totalUpdates'],budget['seconds']):raise Incomplete({'late':label,'budget':budget})
     e['stages'].append({'label':label,'row':row,'frames':sorted(frames),'budget':budget});save(label);return row
    active=stage('active-night',True,True,True)
    # Arm one passive capture of an already committed idle checkpoint; no extra capture/save.
    native(s.page,"(R,C,G)=>{G.__salonRefreshArmed=true;return true;}")
    deadline=time.monotonic()+15;capture=None
    while time.monotonic()<deadline:
     s.check();capture=native(s.page,"(R,C,G)=>G.__salonRefreshCommitted??null")
     if capture:break
     s.page.wait_for_timeout(100)
    assert capture,'No committed active-weather checkpoint observed'
    menu(s.page,'^Debug Options');panel=s.page.locator('[data-browser-options="debug"]');panel.wait_for(state='visible')
    panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click()
    stable=s.tick();s.page.wait_for_timeout(250);assert s.tick()==stable,'Public Pause did not hold tick'
    capture=native(s.page,"(R,C,G)=>G.__salonRefreshCommitted??null")
    assert_checkpoint(capture);e['committed']=capture
    s.page.screenshot(path=str(a.out/'before-refresh.png'));save('committed-active')
    assert s.page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")==capture['stored'],'Committed generation changed before reload'
    old_epoch=capture['row']['epoch'];origin=f'http://127.0.0.1:{server.server_port}'
    # Same page/context, full navigation. No native Close of discarded runtime.
    s.start(origin,a.runtime);assert s.runtime==a.runtime
    startup=native(s.page,"(R)=>({area:String.fromCharCode(...R.owners.world.global66a820.field32a).split('\\0')[0],registryCount:R.owners.world.global66aa04})")
    e['freshStartupArea']=startup['area'];e['freshRegistryCount']=startup['registryCount'];save('fresh-startup')
    enter_restored_salon(lambda:startup,lambda case,offset,destination:travel(s.page,s.poll,s.tick,case,offset,destination))
    assert native(s.page,AREA)=='Salon','Public GoTo did not enter Salon' 
    fresh=native(s.page,CALL);assert_fresh(capture,fresh);e['fresh']=fresh
    # Do not reapply preferences or advance the fresh schedule: observe its legitimate dry/wet state.
    initial=s.tick();began=s.tick();started=time.monotonic();frames=set()
    while True:
     s.check();fresh=native(s.page,CALL);assert_fresh(capture,fresh)
     m=fresh['media'];calm=m['pending']==0 and m['cloud']==0 and settled_area_fade(m) and m['rendererFade']==1
     flags=m['weather'];visible=[bool(flags[1]),bool(flags[0])]
     frames.update(d['frame']for d in visible_weather_draw(fresh)if d['tick']>=began)
     if calm and [x['visible']for x in m['props']]==visible and ((any(flags) and len(frames)>=2)or(not any(flags) and s.tick()-began>=20)):break
     if not within_budget(s.tick()-began,s.tick()-initial,time.monotonic()-started):raise Incomplete({'freshBehavior':fresh})
     s.page.wait_for_timeout(100)
    if not within_budget(s.tick()-began,s.tick()-initial,time.monotonic()-started):raise Incomplete('Late fresh behavior')
    e['freshBehavior']={'row':fresh,'frames':sorted(frames),'kind':'rain'if flags[0]else'snow'if flags[1]else'dry'}
    s.page.screenshot(path=str(a.out/'fresh-night.png'));save('fresh-behavior')
    stage('fresh-weather-off',False,True)
    e['weatherKind']='rain'if active['media']['weather'][0]else'snow';e['errors']=s.errors;assert not s.errors;e['status']='passed'
   except Incomplete as error:e.update(status='incomplete',reason=repr(error));save('incomplete')
   except BaseException as error:e.update(status='failed',error=repr(error),traceback=traceback.format_exc());save('failed')
   finally:
    if s:
     for button in ['left','right']:
      try:s.page.mouse.up(button=button)
      except Exception as error:e.update(status='failed',releaseError=repr(error))
     try:e['close']=close_game(s.page,s.poll);strict_close(e['close'])
     except Exception as error:e.update(status='failed',closeError=repr(error))
     try:s.close()
     except Exception as error:e.update(status='failed',contextCloseError=repr(error))
    try:browser.close()
    except Exception as error:e.update(status='failed',browserCloseError=repr(error))
 finally:
  server.shutdown();server.server_close();e['sourceAfter']=pins();e['changedSource']=[k for k,v in e['sourceBefore'].items()if e['sourceAfter'].get(k)!=v]
  if e['changedSource']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed'else 2 if e['status']=='incomplete'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',required=True,type=Path);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);(a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
