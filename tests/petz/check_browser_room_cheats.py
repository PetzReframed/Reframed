"""Scene weather and lighting choices in an empty isolated profile."""
import argparse, hashlib, json, sys, threading, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, open_toy_case, scene_effect
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native
ROOT=Path(__file__).parents[2]
OBS=r'''async R=>{const {world:w,heap:h}=R.owners,a=w.global66a820,c=a.field9b8,b=c?h.bytes(c,0,0x44):null;const maker=o=>{const m=c?h.readPointer(c,o):null;if(!m)return null;const s=m.execution;return{suppressed:s.flag3c7c,active:s.flag3c6c,count:s.field3c78};};return{cheats:await R.cheatOptions.snapshot(),globalMode:w.getShlGlobals().field4fc,night:a.field690?h.bytes(a.field690,0x14,1)[0]:null,backdrop:a.field6a4,pending:a.field9c4,rain:b?b[12]:null,snow:b?b[13]:null,rainMaker:maker(4),snowMaker:maker(0)};}'''
def run(browser,origin,runtime,out):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'checks':[]};page=None
 def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert page.evaluate('()=>entryModule.applicationSession.snapshot().roomSet')=='classic'
  initial=native(page,OBS);global_mode=initial['globalMode'];assert initial['cheats']['pets']==[],initial
  def observe():
   value=native(page,OBS);assert value['globalMode']==global_mode,value;assert value['cheats']['pets']==[],value;return value
  def wait_for(predicate):
   until=time.monotonic()+90
   while time.monotonic()<until:
    value=observe()
    if predicate(value):return value
    if errors:raise AssertionError(errors)
    page.wait_for_timeout(100)
   raise AssertionError({'timedOut':value})
  def panel():
   p=open_toy_case(page);poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");assert p.get_by_role('tab',name='Rooms',exact=True).count()==0;return p
  p=panel()
  for label in ('Weather','Time Of Day'):
   assert p.get_by_label(label,exact=True).count()==0
  p.get_by_role('button',name='Close window',exact=True).click();p.wait_for(state='detached')
  def set_mode(kind,mode):
   scene_effect(page,kind,mode)
   value=wait_for(lambda v:v['cheats']['room'][kind]['mode']==mode)
   page.screenshot(path=str(out/(value['cheats']['room']['id']+'-'+kind+'-'+mode+'.png')))
  def go(label):
   current=native(page,AREA)
   if current!=label:travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,label)
  def record(label,value):
   result['checks'].append({'label':label,**value});page.screenshot(path=str(out/(label+'.png')));save();print(runtime,label,flush=True)
  go('Back Yard');set_mode('time','day');wait_for(lambda v:v['night']==0 and v['backdrop']%2==0)
  for mode in ('rain','snow','clear'):
   set_mode('weather',mode);value=wait_for(lambda v:v['rain']==int(mode=='rain') and v['snow']==int(mode=='snow') and (v['backdrop']>=2)==(mode!='clear'))
   poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+60);record('outdoor-'+mode,observe())
  for mode in ('thunderstorm','fog'):
   set_mode('weather',mode)
   wait_for(lambda v:v['cheats']['room']['weather']['active']==mode)
   # Allow the first glow and its delayed thunder to run in the worker.
   poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+(85 if mode=='thunderstorm' else 20))
   value=observe()
   assert value['cheats']['room']['weather']['active']==mode and value['rain']==int(mode=='thunderstorm') and not value['snow'],value
   record('outdoor-'+mode,value)
  set_mode('weather','natural');record('outdoor-natural',observe())
  set_mode('time','night');record('outdoor-night',wait_for(lambda v:v['night']==1 and v['backdrop']%2==1))
  set_mode('weather','fog');record('outdoor-night-fog',wait_for(lambda v:v['cheats']['room']['weather']['active']=='fog' and v['night']==1))
  set_mode('weather','rain');go('Family Room');value=observe();assert value['cheats']['room']['weather']['mode']=='natural',value;assert value['cheats']['room']['time']['mode']=='default',value
  set_mode('time','day');set_mode('weather','snow');value=wait_for(lambda v:v['snow']==1 and v['backdrop']==2 and v['night']==0);assert value['snowMaker']['suppressed'],value;record('indoor-snow-day',value)
  go('Back Yard');value=wait_for(lambda v:v['night']==1 and v['rain']==1 and v['backdrop']==3);record('outdoor-return',value)
  result['close1']=close_game(page,poll);page.close()
  page,errors,poll,tick=start(context,origin,runtime)
  assert page.evaluate('()=>entryModule.applicationSession.snapshot().roomSet')=='classic'
  go('Back Yard');value=wait_for(lambda v:v['night']==1 and v['rain']==1 and v['backdrop']==3);record('reloaded-outdoor',value)
  go('Family Room');value=wait_for(lambda v:v['night']==0 and v['snow']==1 and v['backdrop']==2);record('reloaded-indoor',value)
  set_mode('time','default');set_mode('weather','natural');record('restored-defaults',observe())
  result['close2']=close_game(page,poll);assert not errors,errors;result['status']='passed'
 except Exception:
  result['status']='failed';result['error']=traceback.format_exc()
  if page:
   try:page.screenshot(path=str(out/'failure.png'));result['failureState']=native(page,OBS);result['failureClose']=close_game(page,lambda *a,**k:None)
   except Exception:result['cleanupError']=traceback.format_exc()
  raise
 finally:save();context.close()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,default=ROOT/'local/room-cheat-acceptance');args=p.parse_args();out=args.out/args.runtime;out.mkdir(parents=True,exist_ok=True)
 files=list((ROOT/'web').rglob('*.js'))+[ROOT/'web/content/ui-en.json'];pins={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in files};(out/'pins.json').write_text(json.dumps(pins,indent=2),encoding='utf-8')
 # OBS checks the Petz 5 lighting controller at +690. Restored rooms
 # can select a night backdrop without allocating that controller.
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'roomSet':'classic'})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='msedge' if sys.platform=='win32' else None,headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();changed=[name for name,digest in pins.items() if hashlib.sha256((ROOT/name).read_bytes()).hexdigest()!=digest];(out/'source-changes.json').write_text(json.dumps(changed),encoding='utf-8');assert not changed,changed
if __name__=='__main__':main()
