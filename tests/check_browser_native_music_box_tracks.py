"""Real Case pickup, Music Box lid/button track selection, cancellation and strict Close."""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.check_browser_native_options import start
from tests.check_browser_native_goto import travel
from tests.check_browser_native_scene_soak import Session
from tests.check_browser_native_garden import CASE_ROW,centre
from tests.check_browser_native_flower_seeds import NAV
from tests.native_application_context import native
from tests.check_browser_native_family_mode_upgrade import close_game
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners;const a=m.actors.slice(0,m.actorCount).find(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox');if(!a)return null;const s=a.execution,paths=Array.from({length:s.field3cb0},(_,i)=>{const b=h.bytes(s.field3cb4,i*256,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});return{index:s.field3ca8,paths,playing:s.flag3c72,sound:s.flag3c74,love:s.flag3c73,open:s.flag3c71,held:s.field3c38===w.global66a338,inArea:s.field3b64===w.global66a820,lid:[s.field3c78,s.field3c7c,s.field3c80,s.field3c84],button:[s.field3c88,s.field3c8c,s.field3c90,s.field3c94],countdown:s.field3cac};}"""
def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
 files=[Path('web')/f for f in ['native-music-box.js','native-application-case-messages.js','browser-native-popup-platform.js','browser-native-popup-look.js']];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files};result={'runtime':args.runtime,'pinsBefore':pins()};save=lambda:(args.out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;closed=False
   try:
    page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',args.runtime);print('session-ready',flush=True)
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
    def menu():
     click(native(page,STATE)['button']);panel=page.locator('[data-native-popup=true]');panel.wait_for(state='visible',timeout=10000);return panel
    before=native(page,STATE);panel=menu();result['menu']=panel.locator('[data-command-id]').evaluate_all('(rows)=>rows.map(e=>({id:Number(e.dataset.commandId),text:e.textContent,checked:e.getAttribute("aria-checked")}))');assert len(result['menu'])==len(before['paths'])==19,result['menu'];assert [r['id']-0xe000 for r in result['menu'] if r['checked']=='true']==[before['index']],result['menu'];assert [r['text'].strip() for r in result['menu']]==[p.rsplit('\\',1)[-1][:-4] for p in before['paths']]
    page.screenshot(path=str(args.out/'tracks.png'));page.keyboard.press('Escape');panel.wait_for(state='detached');session.wait(3);after=native(page,STATE);assert (after['index'],after['playing'],after['sound'])==(before['index'],before['playing'],before['sound']);result['cancel']={'before':before,'after':after}
    for name in ['LovePiano.wav','Rock.wav']:
     state=native(page,STATE);index=next(i for i,p in enumerate(state['paths']) if p.endswith(name));panel=menu();panel.locator(f'[data-command-id="{0xe000+index}"]').click();panel.wait_for(state='detached');session.wait(4);selected=native(page,STATE);assert selected['index']==index and selected['playing'] and selected['sound'],selected;assert selected['love']==int(name.startswith('Love')),selected;result[name]=selected;page.screenshot(path=str(args.out/name.replace('.wav','.png')))
    assert not errors,errors;result['close']=close_game(page,poll);closed=True;result['passed']=True
   except BaseException:
    if page:page.screenshot(path=str(args.out/'failure.png'));result['failureState']=page.evaluate('entryModule.applicationSession.snapshot()')
    raise
   finally:
    if page and not closed:
     try:result['failureClose']=close_game(page,poll)
     except Exception as e:result['closeError']=str(e)
    save();context.close();browser.close()
 finally:server.shutdown();server.server_close();result['pinsAfter']=pins();save();assert result['pinsBefore']==result['pinsAfter']
 print('passed',args.runtime,flush=True)
if __name__=='__main__':main()
