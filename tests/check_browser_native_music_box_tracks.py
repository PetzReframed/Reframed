"""Real Case pickup, Music Box lid/button track selection, cancellation and strict Close."""
import argparse,hashlib,json,threading,time,sys,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.check_browser_native_salon_towel import activated_start as start
from tests.check_browser_native_goto import travel
from tests.check_browser_native_scene_soak import Session
from tests.check_browser_native_garden import CASE_ROW,centre
from tests.check_browser_native_flower_seeds import NAV
from tests.native_application_context import native, application_worker
from tests.check_browser_native_family_mode_upgrade import close_game
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners;const a=m.actors.slice(0,m.actorCount).find(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox');if(!a)return null;const s=a.execution,paths=Array.from({length:s.field3cb0},(_,i)=>{const b=h.bytes(s.field3cb4,i*256,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});return{index:s.field3ca8,paths,playing:s.flag3c72,sound:s.flag3c74,love:s.flag3c73,open:s.flag3c71,held:s.field3c38===w.global66a338,inArea:s.field3b64===w.global66a820,lid:[s.field3c78,s.field3c7c,s.field3c80,s.field3c84],button:[s.field3c88,s.field3c8c,s.field3c90,s.field3c94],countdown:s.field3cac};}"""
def child():
 p=argparse.ArgumentParser();p.add_argument('--child',action='store_true');p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);args=p.parse_args();assert 'openNativeMusicBoxJukebox' in Path('web/native-music-box.js').read_text(encoding='utf-8'),'Reviewed Jukebox must be promoted before this checker';args.out.mkdir(parents=True,exist_ok=True)
 files=sorted({*[f for f in Path('web').rglob('*') if f.suffix in {'.js','.json','.wasm'}],*[f for f in Path('petz').rglob('*.py')],*[f for f in Path('tests').rglob('*') if f.suffix in {'.py','.js','.mjs'}],Path(__file__)});pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files};result={'runtime':args.runtime,'pinsBefore':pins()};save=lambda:(args.out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;closed=False
   try:
    page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',args.runtime);result['observedRuntime']='worker' if application_worker(page) is not None else 'main';assert result['observedRuntime']==args.runtime;print('session-ready',flush=True)
    session=Session.__new__(Session);session.page=page;session.context=context;session.errors=errors;session.notices=[];session.dialogs=[];session.log=print;session.limited=True;session.runtime=args.runtime
    travel(page,poll,tick,'global66aacc',0x3c90,'Family Room');print('scene-ready',flush=True);row=native(page,CASE_ROW,'Music Box.toy')
    for _ in range(4):
     if row:break
     nav=native(page,NAV,'Music Box.toy');assert nav['index']>=0,nav;session.move(*centre(nav['knob']));page.mouse.down();session.wait(3)
     for _ in range(6):
      nav=native(page,NAV,'Music Box.toy');target=min(nav['max']-.1,nav['index']//nav['columns']+.5);session.move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1)
      if native(page,CASE_ROW,'Music Box.toy'):break
     page.mouse.up();session.wait(5);row=native(page,CASE_ROW,'Music Box.toy')
    assert row;session.move(row['x'],row['y']);page.mouse.down();session.wait(3);assert native(page,STATE)['held'];session.move(750,500,steps=12,ticks=6);page.mouse.up();session.wait(30);session.rest();state=native(page,STATE);assert state['inArea'] and not state['held'];print('box-placed',flush=True)
    def click(rect):
     session.move(*centre(rect),ticks=0);page.mouse.down();page.wait_for_timeout(150);page.mouse.up()
    click(state['lid']);session.wait(12);state=native(page,STATE);assert state['open'] and state['playing'],state
    def panel_open():
     click(native(page,STATE)['button']);panel=page.locator('[data-jukebox]');panel.wait_for(state='visible',timeout=10000);return panel
    panel=panel_open();before=native(page,STATE)
    labels=panel.locator('select option').all_text_contents();assert labels==[p.rsplit('\\',1)[-1][:-4] for p in before['paths']],labels;result['tracks']=labels
    def wait_native(predicate):
     deadline=time.monotonic()+10
     while True:
      value=native(page,STATE);assert not errors,errors;assert time.monotonic()<=deadline,{'timeout':value}
      if predicate(value):return value
      page.wait_for_timeout(50)
    def transport(name,state):
     panel.get_by_role('button',name=name,exact=True).click();panel.get_by_role('status').filter(has_text=state).wait_for(timeout=10000)
    def audio():return native(page,AUDIO)
    selected=next(i for i,n in enumerate(labels) if n==('Rock' if labels[before['index']]=='LovePiano' else 'LovePiano'));panel.locator('select').select_option(str(selected));wait_native(lambda value:value['index']==selected and value['playing'])
    current=native(page,STATE);assert current['index']==selected and current['playing'] and current['love']==int(labels[selected].startswith('Love')),current
    playing=audio();active=[r for r in playing if r['playing']];assert len(active)==1,playing;handle=active[0]['handle'];result['selectedAudio']=active[0]
    transport('Pause','Paused');paused=native(page,STATE);first=next(r for r in audio() if r['handle']==handle);assert not first['playing'] and not paused['playing'] and paused['open'];page.wait_for_timeout(400)
    second=next(r for r in audio() if r['handle']==handle);assert second['position']==first['position'] and not second['playing'];assert native(page,STATE)['countdown']==paused['countdown'];result['pause']={'before':first,'after':second,'state':paused}
    transport('Play','Playing');page.wait_for_timeout(200);resumed=next(r for r in audio() if r['handle']==handle);assert resumed['playing'] and resumed['position']>first['position'],resumed;result['resume']=resumed
    transport('Stop','Stopped');stopped=next(r for r in audio() if r['handle']==handle);assert not stopped['playing'] and stopped['position']==0,stopped;page.wait_for_timeout(250);assert not native(page,STATE)['playing'];result['stop']=stopped
    transport('Next','Playing');wait_native(lambda value:value['index']==(selected+1)%len(labels) and value['playing'])
    transport('Previous','Playing');wait_native(lambda value:value['index']==selected and value['playing'])
    slider=panel.get_by_role('slider',name='Music volume',exact=True);slider.focus();page.keyboard.press('Home');page.keyboard.press('ArrowRight');page.wait_for_timeout(300)
    settings=native(page,'R=>R.soundOptions.snapshot()');assert settings['musicVolume']==1,settings;result['volume']=settings
    slider.focus();page.keyboard.press('End');page.wait_for_timeout(250)
    page.screenshot(path=str(args.out/'jukebox.png'))
    result['layouts']=[]
    for width,height in [(280,640),(640,240)]:
     page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(100)
     layout={'viewport':[width,height],'controls':[]}
     for control in [panel.locator('select'),*list(panel.locator('.nd-push').all()),slider]:
      control.scroll_into_view_if_needed();box=control.bounding_box();assert box and box['width']>0 and box['height']>0,box
      assert 0<=box['x']+box['width']/2<=width and 0<=box['y']+box['height']/2<=height,box
      layout['controls'].append(box)
     result['layouts'].append(layout);page.screenshot(path=str(args.out/f'jukebox-{width}x{height}.png'))
    page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(100);page.keyboard.press('Escape');panel.wait_for(state='detached');assert native(page,STATE)['playing'];result['panelCloseKeepsPlaying']=True
    assert not errors,errors;result['close']=close_game(page,poll);closed=True;result['passed']=True
   except BaseException as error:
    result['failure']=repr(error)
    if page:
     try:page.screenshot(path=str(args.out/'failure.png'));result['failureState']=page.evaluate('entryModule.applicationSession.snapshot()')
     except Exception as capture:result['captureError']=repr(capture)
    raise
   finally:
    if page:
     for button in ('left','right'):
      try:page.mouse.up(button=button)
      except Exception as error:result.setdefault('releaseErrors',[]).append(repr(error))
    if page and not closed:
     try:result['failureClose']=close_game(page,poll)
     except Exception as e:result['closeError']=str(e)
    save();cleanup=[]
    for owner in (context,browser):
     try:owner.close()
     except Exception as error:cleanup.append(str(error))
    result['cleanupErrors']=cleanup;save();assert not cleanup,cleanup
 finally:server.shutdown();server.server_close();result['pinsAfter']=pins();save();assert result['pinsBefore']==result['pinsAfter']
 print('passed',args.runtime,flush=True)
AUDIO=r"""async R=>{const{nativeSoundCacheStorage}=await import('/native-sound-cache-storage.js');const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,audio}=R.owners;const a=m.actors.slice(0,m.actorCount).find(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox');if(!a)return[];const mixer=h.token(a.execution.field28)>>>0,c=nativeSoundCacheStorage(w.getNativeSoundMixerGlobals()),rows=[];for(let i=0;i<c.count;i++){const row=c.slots[i],handle=Array.from(row.handle);if(!(handle[2]&255)||(handle[4]>>>0)!==mixer||!row.field0.toLowerCase().includes('songz'))continue;const state=audio.inspect(row.field120);rows.push({handle,name:row.field0,playing:state.playing,position:state.position});}return rows;}"""
def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['worker','main'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args()
 if a.child:return child()
 a.out=a.out.resolve();assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);start=time.monotonic();timed=False
 with (a.out/'run.log').open('w',encoding='utf8') as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':proc.pid}),flush=True)
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-start};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
