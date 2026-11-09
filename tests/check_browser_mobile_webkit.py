"""Actual WebKit MAIN boot and touch-tap menus; no physical Safari or drag claim."""
import argparse,hashlib,json,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.check_browser_native_options import start
from tests.check_browser_native_goto import AREA,BUTTON
from tests.native_application_context import native
from tests.check_browser_native_family_mode_upgrade import close_game
ROOT=Path(__file__).parents[1]
from tests.native_manual_close import request_close

def run(browser,origin,out):
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1);result={'engine':'webkit','runtime':'main','scope':'WebKit mobile emulation; taps only, not physical Safari or continuous touch drag'};page=None
 def save():(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 try:
  page,errors,poll,tick=start(context,origin,'main')
  def tap(locator):locator.wait_for(state='visible');locator.scroll_into_view_if_needed();page.wait_for_timeout(80);r=locator.bounding_box();page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
  def menu(top,item):tap(page.get_by_role('menubar').get_by_role('menuitem',name=top,exact=True));tap(page.get_by_role('menuitem',name=item,exact=True))
  result['startArea']=native(page,AREA);result['initial']=page.evaluate('entryModule.applicationSession.snapshot().application');page.screenshot(path=str(out/'boot.png'))
  a=result['startArea'];point=native(page,BUTTON,['global66aacc' if a=='Adoption Center' else 'global66ab54',0x3c90 if a=='Adoption Center' else 0x3ca4,None]);page.touchscreen.tap(point['x'],point['y']);popup=page.locator('[data-native-track-popup=true]');popup.wait_for(state='visible',timeout=15000);tap(popup.get_by_role('menuitem',name='Family Room',exact=True));until=time.monotonic()+120
  while native(page,AREA)!='Family Room':
   assert time.monotonic()<until;page.wait_for_timeout(100)
  poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20);result['area']=native(page,AREA);page.screenshot(path=str(out/'family-room.png'))
  result['panels']=[]
  for kind,label in [('general','General Options...'),('hosts','Hosts Options...')]:
   menu('Options',label);panel=page.locator('[data-native-dialog-id="128"]') if kind=='general' else page.locator('[data-browser-options="hosts"] [role=dialog]');panel.wait_for(state='visible');page.wait_for_timeout(150);result['panels'].append({'kind':kind,'bounds':panel.bounding_box()});page.screenshot(path=str(out/(kind+'.png')));tap(panel.get_by_role('button',name='Cancel',exact=True));panel.wait_for(state='detached')
  tap(page.get_by_role('menubar').get_by_role('menuitem',name='Help',exact=True));page.get_by_role('menu').last.wait_for(state='visible');page.screenshot(path=str(out/'help.png'));page.keyboard.press('Escape')
  request_close(page,activate=tap);until=time.monotonic()+150
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   assert time.monotonic()<until
   yes=page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
   if yes.count() and yes.is_visible():tap(yes)
   page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');result['close']=closed
  assert all(v==0 for v in closed['heap'].values()) and all(v==0 for v in closed['watchers'].values()),closed
  assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
  assert closed['windows']=={'classes':0,'windows':0} and closed['display']=={'windows':0,'leases':0},closed
  assert closed['graphics']['ownedBitmaps']==closed['graphics']['ownedBytes']==0 and all(closed['messages'][k]==0 for k in ('windows','timers','queued')) and not closed['messages']['faulted'] and not closed['messages']['scheduled'] and closed['input']['disposed'],closed
  assert not errors,errors;result['status']='passed'
 except Exception:
  result['status']='failed';result['error']=traceback.format_exc()
  if page is None and context.pages:page=context.pages[0]
  if page:
   try:
    page.screenshot(path=str(out/'failure.png'));result['failureState']=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?String(s.error):null,application:s.application}}")
    if result['failureState']['phase'] in ('playing','stopped'):page.keyboard.press('Escape');result['failureClose']=close_game(page,lambda *a,**k:None)
   except Exception:pass
  raise
 finally:save();context.close()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,default=ROOT/'local/mobile-webkit');args=p.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=True)
 pins={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in (ROOT/'web').rglob('*.js')};(out/'pins.json').write_text(json.dumps(pins,indent=2),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   try:browser=p.webkit.launch(headless=True)
   except Exception:(out/'launch-error.txt').write_text(traceback.format_exc(),encoding='utf-8');raise
   try:run(browser,f'http://127.0.0.1:{server.server_port}',out)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();changed=[f for f,h in pins.items() if hashlib.sha256((ROOT/f).read_bytes()).hexdigest()!=h];(out/'source-changes.json').write_text(json.dumps(changed),encoding='utf-8');assert not changed,changed
if __name__=='__main__':main()
