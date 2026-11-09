"""When the touch controls show, and that they leave the game's bottom edge to the game.

Idle page: hidden on a mouse-only desktop and on a desktop that merely has a
touchscreen (fine primary pointer, navigator.maxTouchPoints above zero) until
the screen is touched; shown for touch-primary emulation. Only the buttons take
presses, and their labels are not selectable.
Engine (--runtime main|worker): during play a mouse press on the game's bottom
edge, in the row the buttons occupy, reaches the game canvas.
Chromium emulation only; a desktop touchscreen is simulated by overriding
maxTouchPoints and dispatching a real touch event. No physical device.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import argparse,json,threading
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.check_browser_native_options import start

TOUCHSCREEN="Object.defineProperty(Navigator.prototype,'maxTouchPoints',{get:()=>10})"
# reveal: before Run the page hides the whole strip; show it to measure the group inside it.
PROBE="""reveal=>{const game=document.querySelector('[aria-label="Petz game"]'),layer=document.querySelector('[data-game-controls]'),strip=layer.children[1],group=layer.querySelector('[data-mobile-controls]');if(reveal)strip.hidden=false;
 const s=strip.getBoundingClientRect(),g=group.getBoundingClientRect(),v=game.parentElement.getBoundingClientRect(),shown=!strip.hidden&&!group.hidden&&getComputedStyle(group).display!=='none';
 const at=(x,y)=>{const e=document.elementFromPoint(x,y);return game.contains(e)?'game':group.contains(e)?'controls':strip.contains(e)?'strip':e===game.parentElement?'beside-game':String(e?.tagName);};
 return{shown,stripHidden:strip.hidden,coarse:matchMedia('(pointer: coarse)').matches,maxTouchPoints:navigator.maxTouchPoints,strip:[s.left,s.top,s.right,s.bottom],group:[g.left,g.top,g.right,g.bottom],viewport:[v.left,v.top,v.right,v.bottom],
  beside:shown&&s.right-g.right>8?at((g.right+s.right)/2,g.top+g.height/2):null,onButton:shown?at(g.left+20,g.top+g.height/2):null,select:getComputedStyle(group.children[0]).userSelect};}"""

def serve(skip):
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':skip})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def touch(context,page,x,y):
 cdp=context.new_cdp_session(page);cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(100)

def idle_page(browser,origin,out,result):
 def open_(script=None,**options):
  context=browser.new_context(**options)
  if script:context.add_init_script(script)
  page=context.new_page();page.goto(origin);page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
  page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=30000);return context,page
 context,page=open_(viewport={'width':1200,'height':900});row=page.evaluate(PROBE,True);result['mouseDesktop']=row;assert not row['shown'] and row['maxTouchPoints']==0,row;context.close()
 context,page=open_(TOUCHSCREEN,viewport={'width':1200,'height':900});row=page.evaluate(PROBE,True);result['touchscreenDesktop']=row
 assert row['maxTouchPoints']==10 and not row['coarse'] and not row['shown'],row
 x,y=(row['viewport'][0]+row['viewport'][2])/2,row['viewport'][1]+500;page.mouse.click(x,y);assert not page.evaluate(PROBE,True)['shown'],'a mouse press must not show the touch controls'
 touch(context,page,x,y);row=page.evaluate(PROBE,True);result['touchscreenDesktopAfterTouch']=row
 assert row['shown'] and row['beside']=='game' and row['onButton']=='controls' and row['select']=='none',row
 assert row['strip'][2]-row['strip'][0]>900 and row['group'][2]-row['group'][0]<500,row
 page.screenshot(path=str(out/'touchscreen-desktop.png'));context.close()
 for label,options in (('tablet-1200x900',{'viewport':{'width':1200,'height':900},'has_touch':True}),('phone-390x844',{'viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True}),('phone-844x390',{'viewport':{'width':844,'height':390},'is_mobile':True,'has_touch':True})):
  context,page=open_(**options)
  # Emulation can report the coarse pointer a moment late, or drop it; a touch press then stands in for it.
  try:page.wait_for_function("matchMedia('(pointer: coarse)').matches",timeout=3000);coarse=True
  except Exception:coarse=False;touch(context,page,2,2)
  row=page.evaluate(PROBE,True);row['emulatedCoarse']=coarse;result[label]=row
  assert row['shown'] and row['onButton']=='controls' and row['select']=='none' and row['beside'] in (None,'game','beside-game'),row
  page.screenshot(path=str(out/(label+'.png')));context.close()

def engine(browser,origin,runtime,out,result):
 context=browser.new_context(viewport={'width':1200,'height':900});context.add_init_script(TOUCHSCREEN);page,errors,poll,tick=start(context,origin,runtime)
 page.evaluate("()=>{window.presses=[];addEventListener('pointerdown',e=>presses.push({type:e.pointerType,game:document.querySelector('[aria-label=\"Petz game\"]').contains(e.target),tag:e.target.tagName}),true);}")
 row=page.evaluate(PROBE,False);result['playing']=row;assert row['stripHidden'] is False and not row['shown'],row
 v=row['viewport'];x,y=(v[0]+v[2])/2,v[3]-30;touch(context,page,v[0]+500,v[1]+300);row=page.evaluate(PROBE,False);result['playingAfterTouch']=row
 # The press point lies in the strip's row, right of the buttons: before the fix the strip took it.
 assert row['shown'] and row['strip'][0]<x<row['strip'][2] and row['strip'][1]<y<row['strip'][3] and x>row['group'][2] and row['beside']=='game',row
 page.evaluate('presses.length=0');page.mouse.move(x,y);page.mouse.down();page.mouse.up();page.wait_for_timeout(200)
 presses=page.evaluate('presses');result['bottomEdgePress']=presses;assert presses==[{'type':'mouse','game':True,'tag':'CANVAS'}],presses
 assert not errors,errors;page.screenshot(path=str(out/'playing.png'));context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path);parser.add_argument('--idle-only',action='store_true')
 args=parser.parse_args();out=args.out or Path('local/touch-strip')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'Chromium emulation; simulated desktop touchscreen; no physical device','idle':{},'engine':{},'status':'running'}
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    server=serve(False)
    try:idle_page(browser,f'http://127.0.0.1:{server.server_port}',out,result['idle'])
    finally:server.shutdown();server.server_close()
    if not args.idle_only:
     server=serve(True)
     try:engine(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,result['engine'])
     finally:server.shutdown();server.server_close()
    result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps(result))
if __name__=='__main__':main()
