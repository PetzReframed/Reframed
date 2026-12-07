"""Real browser Options panels: phone reflow, touch sound preview/Cancel, Hosts rollback and desktop restoration. No native engine."""
import argparse,json,threading,hashlib
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.petz.check_browser_mobile_layout import SETUP
ROOT=Path(__file__).parents[2]
PANELS=r"""async()=>{const [{createBrowserOptionsPanels},{createBrowserHostSettings},{createBrowserSoundOutput}]=await Promise.all([import('/petz/browser-options-panels.js'),import('/petz/browser-host-options.js'),import('/petz/browser-sound-options.js')]);const f=fixture;f.audio=new AudioContext();f.output=createBrowserSoundOutput(f.audio,{storage:localStorage});f.hosts=createBrowserHostSettings({storage:localStorage});f.sound={snapshot:()=>f.output.snapshot(),apply:value=>f.output.setMaster(value)};f.debug={status:()=>({ready:true,running:true,canPause:true,canResume:false,canStep:false,runtime:{tick:20}}),pause(){},resume(){},step(){},diagnosticsText:()=>JSON.stringify({ready:true,tick:20},null,2)};f.cheats={snapshot:()=>({ready:true,pets:[],inventory:{},room:{name:'Family Room',weather:{mode:'natural',choices:[{value:'natural'}]},lighting:{mode:'natural',choices:[{value:'natural'},{value:'day'},{value:'night'}]}}}),apply:()=>f.cheats.snapshot()};f.panels=createBrowserOptionsPanels({container:f.workspace,sound:f.sound,hosts:f.hosts,debug:f.debug,cheats:f.cheats,reset(){}});}"""
METRICS=r"""()=>{const o=document.querySelector('[data-browser-options]'),d=o.querySelector('[role=dialog]'),b=d.querySelector(':scope > .nd-scroll'),r=d.getBoundingClientRect(),caption=d.querySelector('.nd-caption'),c=caption.getBoundingClientRect(),visible=e=>e.getClientRects().length>0;return{bounds:{x:r.x,y:r.y,width:r.width,height:r.height},font:parseFloat(getComputedStyle(d).fontSize),body:{height:b.clientHeight,scroll:b.scrollHeight,action:getComputedStyle(b).touchAction},captionVisible:caption.contains(document.elementFromPoint(c.x+20,c.y+c.height/2)),controls:[...d.querySelectorAll('button,select,input:not([type=checkbox])')].filter(visible).map(e=>({tag:e.tagName,label:e.getAttribute('aria-label')||e.textContent,height:e.getBoundingClientRect().height,font:parseFloat(getComputedStyle(e).fontSize)})),overflow:document.documentElement.scrollWidth>innerWidth};}"""
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,default=ROOT/'local/mobile-options-layout');parser.add_argument('--mobile-source',type=Path);args=parser.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=True);source=args.mobile_source or ROOT/'web/shared/browser-mobile-layout.js';before=hashlib.sha256(source.read_bytes()).hexdigest();results=[]
 class Handler(SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'web')));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900},has_touch=True)
   try:
    page=context.new_page()
    if args.mobile_source:page.route('**/browser-mobile-layout.js',lambda route:route.fulfill(content_type='text/javascript',body=source.read_bytes()))
    page.goto(f'http://127.0.0.1:{server.server_port}/');page.evaluate(SETUP);page.evaluate(PANELS)
    for kind in ['sound','hosts','cheat','debug']:
     page.set_viewport_size({'width':1200,'height':900});page.evaluate('kind=>fixture.panels.open(kind)',kind);page.wait_for_timeout(100);desktop=page.evaluate(METRICS);assert desktop['font']==11,desktop
     for width,height in [(390,844),(844,390)]:
      page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(150);m=page.evaluate(METRICS);assert m['font']==16 and m['captionVisible'] and not m['overflow'],m;r=m['bounds'];assert r['x']>=0 and r['y']>=0 and r['x']+r['width']<=width+1 and r['y']+r['height']<=height+1,m
      assert all(c['height']>=43.9 for c in m['controls']),m
      assert all(c['font']>=15.9 for c in m['controls'] if c['label']!='Close window'),m
      if width==844:assert abs(r['width']-480)<1,m
      if kind=='sound':assert page.get_by_label('Master Volume',exact=True).evaluate('e=>e.parentElement.querySelector("span").getBoundingClientRect().bottom<=e.getBoundingClientRect().top+1')
      if kind=='hosts':assert page.locator('[data-host-room]').first.evaluate('e=>e.parentElement.querySelector("span").getBoundingClientRect().bottom<=e.getBoundingClientRect().top+1')
      page.screenshot(path=str(out/f'{kind}-{width}x{height}.png'));results.append({'kind':kind,'width':width,'height':height,**m})
     page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(150);restored=page.evaluate(METRICS);assert restored['font']==desktop['font'] and restored['controls']==desktop['controls'],{'desktop':desktop,'restored':restored};page.evaluate('fixture.panels.close()')
    # Touch input reaches real native range behavior and the real output gain service;
    # Cancel must roll back the live preview, not just the displayed value.
    page.set_viewport_size({'width':390,'height':844});page.evaluate("fixture.panels.open('sound')");page.wait_for_timeout(150);initial=page.evaluate('fixture.output.snapshot()');slider=page.get_by_label('Master Volume',exact=True);slider.scroll_into_view_if_needed();r=slider.bounding_box();cdp=context.new_cdp_session(page)
    for event,x in [('touchStart',.25),('touchMove',.65),('touchEnd',.65)]:
     cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[] if event=='touchEnd' else [{'x':r['x']+r['width']*x,'y':r['y']+r['height']/2,'id':1}]});page.wait_for_timeout(50)
    page.wait_for_function('before=>fixture.output.snapshot().volume!==before',arg=initial['volume']);preview=page.evaluate('fixture.output.snapshot()');cancel=page.get_by_role('button',name='Cancel',exact=True);cancel.scroll_into_view_if_needed();r=cancel.bounding_box();page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2);page.locator('[data-browser-options]').wait_for(state='detached');assert page.evaluate('fixture.output.snapshot()')==initial;results.append({'soundTouchPreview':preview,'cancelRestored':initial})
    page.evaluate("fixture.panels.open('hosts')");page.wait_for_timeout(150);initial=page.evaluate('fixture.hosts.snapshot()');select=page.locator('[data-host-room=backYard]');select.select_option('none');page.wait_for_function("()=>fixture.hosts.get('backYard')==='none'")
    # Hosts Options applies each change at once and has no Cancel: the room is set back in the window, then a tap on Close closes it.
    select.select_option(initial['backYard']);page.wait_for_function("room=>fixture.hosts.get('backYard')===room",arg=initial['backYard']);close=page.get_by_role('button',name='Close',exact=True);close.scroll_into_view_if_needed();r=close.bounding_box();page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2);page.locator('[data-browser-options]').wait_for(state='detached');assert page.evaluate('fixture.hosts.snapshot()')==initial;results.append({'hostsTouchClose':True})
    page.evaluate('async()=>{fixture.panels.dispose();fixture.output.dispose();await fixture.audio.close();fixture.layout.dispose();}')
   except BaseException:
    page.screenshot(path=str(out/'failure.png'));(out/'partial.json').write_text(json.dumps(results,indent=2),encoding='utf-8');raise
   finally:context.close();browser.close()
  after=hashlib.sha256(source.read_bytes()).hexdigest();assert before==after;(out/'evidence.json').write_text(json.dumps({'checks':results,'source':before},indent=2),encoding='utf-8');print('passed real mobile Options panels',flush=True)
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
