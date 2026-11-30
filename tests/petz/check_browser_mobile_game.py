"""Actual game mobile Chromium emulation: menus, options, Case drag and native Close."""
import argparse,json,hashlib,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,BUTTON
from tests.petz.check_browser_native_cleanup import CASE,CELL,POINT,ROOM,TOYS
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native
ROOT=Path(__file__).parents[2]
def run(browser,origin,runtime,out):
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1);result={'runtime':runtime,'scope':'Chromium mobile emulation, not physical-device validation','checks':[]};page=None
 def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 try:
  page,errors,poll,tick=start(context,origin,runtime);cdp=context.new_cdp_session(page)
  def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i}for i,x,y in points]})
  def tap_point(x,y):touch('touchStart',[(1,x,y)]);page.wait_for_timeout(100);touch('touchEnd',[])
  def tap(locator):
   locator.wait_for(state='visible');locator.scroll_into_view_if_needed();page.wait_for_timeout(80);r=locator.bounding_box();assert r;tap_point(r['x']+r['width']/2,r['y']+r['height']/2)
  def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def menu(top,item):
   tap(page.get_by_role('menubar').get_by_role('menuitem',name=top,exact=True));tap(page.get_by_role('menuitem',name=item,exact=True))
  def go(name):
   area=native(page,AREA);point=native(page,BUTTON,['global66aacc' if area=='Adoption Center' else 'global66ab54',0x3c90 if area=='Adoption Center' else 0x3ca4,None]);tap_point(point['x'],point['y']);p=page.locator('[data-native-track-popup=true]');p.wait_for(state='visible');tap(p.get_by_role('menuitem',name=name,exact=True));until=time.monotonic()+120
   while native(page,AREA)!=name:
    assert time.monotonic()<until;page.wait_for_timeout(100)
   wait(25)
  go('Family Room')
  for width,height in [(390,844),(844,390)]:
   page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(250)
   for kind,label in [('general','General Options...'),('hosts','Hosts Options...'),('sound','Sound Options...')]:
    menu('Options',label);panel=page.locator('[data-native-dialog-id="128"]') if kind=='general' else page.locator('[data-browser-options="'+kind+'"] [role=dialog]');panel.wait_for(state='visible');page.wait_for_timeout(150)
    metrics=panel.evaluate("e=>{const r=e.getBoundingClientRect();return{rect:{x:r.x,y:r.y,width:r.width,height:r.height},font:getComputedStyle(e).fontSize,scale:r.width/e.offsetWidth,controls:[...e.querySelectorAll('button,input,select')].filter(x=>x.getBoundingClientRect().width>0).slice(0,6).map(x=>({text:x.getAttribute('aria-label')||x.textContent,rect:(()=>{const r=x.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()}))}}")
    r=metrics['rect'];assert r['x']>=-1 and r['x']+r['width']<=width+1 and r['y']>=-1 and r['y']+r['height']<=height+1,metrics
    page.screenshot(path=str(out/f'{kind}-{width}x{height}.png'));result['checks'].append({'kind':kind,'viewport':[width,height],**metrics});save()
    if kind in ('sound','hosts'):
     assert metrics['font']=='16px' and abs(metrics['scale']-1)<.01,metrics
     if width==844:assert abs(r['width']-480)<1,metrics
     service='soundOptions' if kind=='sound' else 'hostOptions';initial=native(page,'R=>R.'+service+'.snapshot()')
     if kind=='sound':
      slider=panel.get_by_label('Master volume',exact=True);slider.scroll_into_view_if_needed();track=slider.bounding_box();assert track['height']>=43.9,track;tap_point(track['x']+track['width']*.25,track['y']+track['height']/2)
      changed=lambda:native(page,'R=>R.soundOptions.snapshot()')['volume']!=initial['volume']
     else:
      panel.locator('[data-host-room=backYard]').select_option('none' if initial['backYard']!='none' else 'original')
      changed=lambda:native(page,'R=>R.hostOptions.snapshot()')['backYard']!=initial['backYard']
     until=time.monotonic()+10
     while not changed():assert time.monotonic()<until;page.wait_for_timeout(100)
     preview=native(page,'R=>R.'+service+'.snapshot()')
     if kind=='sound':tap(panel.get_by_role('button',name='Cancel',exact=True))
     else:
      # Hosts Options applies each change at once and has no Cancel: the room is set back in the window, then Close.
      panel.locator('[data-host-room=backYard]').select_option(initial['backYard']);until=time.monotonic()+10
      while native(page,'R=>R.hostOptions.snapshot()')['backYard']!=initial['backYard']:assert time.monotonic()<until;page.wait_for_timeout(100)
      tap(panel.get_by_role('button',name='Close',exact=True))
     panel.wait_for(state='detached');assert native(page,'R=>R.'+service+'.snapshot()')==initial
     result['checks'][-1]['preview']=preview;result['checks'][-1]['restored']=True;save()
    else:tap(panel.get_by_role('button',name='Cancel',exact=True));panel.wait_for(state='detached')
   tap(page.get_by_role('menubar').get_by_role('menuitem',name='Help',exact=True));page.get_by_role('menu').last.wait_for(state='visible');page.screenshot(path=str(out/f'help-{width}x{height}.png'));page.keyboard.press('Escape')
  page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(150)
  if native(page,CASE)['size']!=1:
   p=native(page,BUTTON,['global66ab54',0x3cc4,None]);tap_point(p['x'],p['y']);wait(10)
  state=native(page,CASE);visible=state['rows'][state['first']:state['first']+state['visible']];index=next((i for name in TOYS for i,path in enumerate(visible) if path.replace(chr(92),'/').lower().endswith('/'+name.lower()+'.toy')),None);assert index is not None,state
  before=native(page,ROOM);point=native(page,POINT,native(page,CELL,index));target=native(page,POINT,[700,500]);touch('touchStart',[(2,point['x'],point['y'])]);wait(4)
  for i in range(1,11):touch('touchMove',[(2,point['x']+(target['x']-point['x'])*i/10,point['y']+(target['y']-point['y'])*i/10)]);page.wait_for_timeout(50)
  wait(8);touch('touchEnd',[]);wait(30);after=native(page,ROOM);assert len(after)>len(before),{'before':before,'after':after};result['caseDrag']={'row':visible[index],'before':before,'after':after};page.screenshot(path=str(out/'case-drag.png'))
  tap(page.get_by_role('button',name='Lift / right-click',exact=True));assert page.locator('[data-touch-mode=lift]').count()==1;result['liftSelected']=True
  result['close']=close_game(page,poll);assert not errors,errors;result['status']='passed'
 except Exception:
  result['status']='failed';result['error']=traceback.format_exc()
  if page:
   try:page.screenshot(path=str(out/'failure.png'));page.keyboard.press('Escape');result['closeAfterFailure']=close_game(page,lambda *a,**k:None)
   except Exception:result['cleanupError']=traceback.format_exc()
  raise
 finally:save();context.close()
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path,default=ROOT/'local/mobile-game');args=parser.parse_args();out=args.out/args.runtime;out.mkdir(parents=True,exist_ok=True)
 pins={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/'web').rglob('*.js')};(out/'pins.json').write_text(json.dumps(pins,indent=2),encoding='utf-8')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();changed=[p for p,h in pins.items() if hashlib.sha256((ROOT/p).read_bytes()).hexdigest()!=h];(out/'source-changes.json').write_text(json.dumps(changed),encoding='utf-8');assert not changed,changed
if __name__=='__main__':main()
