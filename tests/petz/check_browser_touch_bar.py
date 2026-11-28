"""The touch bar: when it shows, where it sits, and that it never covers the game.

Idle page: hidden on a mouse-only desktop and on a desktop that merely has a
touchscreen (fine primary pointer, navigator.maxTouchPoints above zero) until
the screen is touched; shown for touch-primary emulation. It lies outside the
game: below it on a wide page, a tablet and an upright phone, and in a column
beside it on a phone held sideways, where the game is then larger than with
the bar below. Its labels are not selectable and the selected mode is filled.
Engine (--runtime main|worker): during play a press on the game's bottom-left
corner, where the bar used to lie, reaches the game canvas, the bar offers no
Arrow keys while no Red Toy Car stands in the room, and Lift returns
to being released after one touch gesture on the game (it is the one mode
button: there is no Interact button). The Debug Options check box
"Show phone controls" hides the bar on a touched screen and shows it on a
mouse-only desktop.
Chromium emulation only; a desktop touchscreen is simulated by overriding
maxTouchPoints and dispatching a real touch event. No physical device.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start

TOUCHSCREEN="Object.defineProperty(Navigator.prototype,'maxTouchPoints',{get:()=>10})"
# reveal: before Run the page hides the bar; show it to measure the group inside it.
PROBE="""reveal=>{const game=document.querySelector('[aria-label="Petz game"]'),bar=document.querySelector('[data-touch-bar]'),group=bar.querySelector('[data-mobile-controls]');if(reveal)bar.hidden=false;
 const box=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];},g=box(game),b=box(group),shown=!bar.hidden&&!group.hidden&&getComputedStyle(group).display!=='none';
 const at=(x,y)=>{const e=document.elementFromPoint(x,y);return game.contains(e)?'game':group.contains(e)?'controls':String(e?.tagName);};
 const buttons=[...group.querySelectorAll(':scope > button')].filter(e=>e.getClientRects().length).map(e=>({text:e.textContent,pressed:e.getAttribute('aria-pressed'),background:getComputedStyle(e).backgroundColor,box:box(e)}));
 return{shown,barHidden:bar.hidden,inGame:game.contains(bar)||game.parentElement.contains(bar),coarse:matchMedia('(pointer: coarse)').matches,maxTouchPoints:navigator.maxTouchPoints,game:g,group:b,view:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
  overlap:shown&&b[0]<g[2]&&b[2]>g[0]&&b[1]<g[3]&&b[3]>g[1],corner:at(g[0]+40,g[3]-20),buttons,select:getComputedStyle(group.children[0]).userSelect,mode:game.getAttribute('data-touch-mode')};}"""

def serve(skip):
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':skip})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def touch(context,page,x,y,move=None):
 cdp=context.new_cdp_session(page);cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
 if move:cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':move[0],'y':move[1],'id':1}]})
 cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(150)

def outside(row):
 # Shown, clear of the game, wholly inside the page, selected mode filled, labels not selectable.
 g,b=row['game'],row['group'];assert row['shown'] and not row['inGame'] and not row['overlap'] and row['corner']=='game' and row['select']=='none',row
 assert b[0]>=0 and b[2]<=row['view'][0]+1 and row['scroll'][0]<=row['view'][0],row
 lift=row['buttons'][0];assert lift['text']=='Lift / right-click' and lift['pressed']=='false' and lift['background']!='rgb(40, 91, 96)' and all(x['text']!='Interact' for x in row['buttons']),row
 assert all(x['box'][3]-x['box'][1]>=44 for x in row['buttons']),row

def idle_page(browser,origin,out,result):
 def open_(script=None,**options):
  context=browser.new_context(**options)
  if script:context.add_init_script(script)
  page=context.new_page();page.goto(origin+'/petz/');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'",timeout=30000);return context,page
 context,page=open_(viewport={'width':1200,'height':900});row=page.evaluate(PROBE,True);result['mouseDesktop']=row;assert not row['shown'] and row['maxTouchPoints']==0,row;context.close()
 context,page=open_(TOUCHSCREEN,viewport={'width':1200,'height':900});row=page.evaluate(PROBE,True);result['touchscreenDesktop']=row
 assert row['maxTouchPoints']==10 and not row['coarse'] and not row['shown'],row
 x,y=(row['game'][0]+row['game'][2])/2,row['game'][1]+500;page.mouse.click(x,y);assert not page.evaluate(PROBE,True)['shown'],'a mouse press must not show the touch controls'
 touch(context,page,x,y);row=page.evaluate(PROBE,True);result['touchscreenDesktopAfterTouch']=row;outside(row)
 assert row['game'][2]-row['game'][0]==1024 and row['group'][1]>=row['game'][3] and row['group'][3]<=900,row  # full size, bar below it and on screen
 page.screenshot(path=str(out/'touchscreen-desktop.png'));context.close()
 for label,options in (('tablet-1200x900',{'viewport':{'width':1200,'height':900},'has_touch':True}),('tablet-1024x768',{'viewport':{'width':1024,'height':768},'has_touch':True}),('phone-390x844',{'viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True}),('phone-844x390',{'viewport':{'width':844,'height':390},'is_mobile':True,'has_touch':True}),('phone-667x375',{'viewport':{'width':667,'height':375},'is_mobile':True,'has_touch':True})):
  context,page=open_(**options)
  # Emulation can report the coarse pointer a moment late, or drop it; a touch press then stands in for it.
  try:page.wait_for_function("matchMedia('(pointer: coarse)').matches",timeout=3000);coarse=True
  except Exception:coarse=False;touch(context,page,2,2)
  page.wait_for_timeout(200);row=page.evaluate(PROBE,True);row['emulatedCoarse']=coarse;result[label]=row;outside(row)
  g,b,(width,height)=row['game'],row['group'],row['view']
  if width>height and width<1000:
   # Sideways phone: a column right of the game, inside the screen; the game uses the height the row below used to take.
   assert b[0]>=g[2] and b[3]<=height and b[2]-b[0]<=148.5 and g[3]-g[1]>=height-17 and g[3]-g[1]>(height-8-64)*1.15,row
  else:
   assert b[1]>=g[3] and b[3]<=height,row  # below the game and on screen without scrolling
  if label=='phone-390x844':assert abs((g[2]-g[0])-374)<1,row  # an upright phone keeps the game's size
  if label.startswith('phone'):
   # Menu rows are 44-pixel targets on a small screen.
   page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).tap();page.get_by_role('menu').last.wait_for(state='visible')
   rows=page.evaluate("[...document.querySelectorAll('[role=menubar] [role=menu] [role^=menuitem]')].filter(e=>e.getClientRects().length).map(e=>Math.round(e.getBoundingClientRect().height))");row['menuRows']=rows;assert rows and min(rows)>=44,rows
   page.keyboard.press('Escape')
  page.screenshot(path=str(out/(label+'.png')));context.close()

def engine(browser,origin,runtime,out,result):
 context=browser.new_context(viewport={'width':1200,'height':900});context.add_init_script(TOUCHSCREEN);page,errors,poll,tick=start(context,origin,runtime)
 page.evaluate("()=>{window.presses=[];addEventListener('pointerdown',e=>presses.push({type:e.pointerType,game:document.querySelector('[aria-label=\"Petz game\"]').contains(e.target),tag:e.target.tagName}),true);}")
 row=page.evaluate(PROBE,False);result['playing']=row;assert row['barHidden'] is False and not row['shown'],row
 g=row['game'];touch(context,page,g[0]+500,g[1]+300);row=page.evaluate(PROBE,False);result['playingAfterTouch']=row;outside(row)
 # The game's bottom-left corner, where the bar's buttons used to lie, belongs to the game.
 page.evaluate('presses.length=0');page.mouse.move(g[0]+40,g[3]-20);page.mouse.down();page.mouse.up();page.wait_for_timeout(200)
 presses=page.evaluate('presses');result['cornerPress']=presses;assert presses==[{'type':'mouse','game':True,'tag':'CANVAS'}],presses
 # No Red Toy Car stands in this room, so the bar offers no Arrow keys (check_browser_mobile_arrows.py covers the car and the cross).
 page.wait_for_timeout(700);names=[x['text'] for x in page.evaluate(PROBE,False)['buttons']];result['buttonsWithoutCar']=names;assert names[0]=='Lift / right-click' and 'Interact' not in names and 'Arrow keys' not in names and 'Zoom' not in names,names  # Zoom belongs to the small-screen layout
 # Lift is one gesture: pressed, it stays through a menu tap, is used by one touch on the game and is then released.
 lift=page.get_by_role('button',name='Lift / right-click',exact=True).bounding_box();touch(context,page,lift['x']+lift['width']/2,lift['y']+lift['height']/2)
 row=page.evaluate(PROBE,False);assert row['mode']=='lift' and row['buttons'][0]['pressed']=='true' and row['buttons'][0]['background']=='rgb(40, 91, 96)',row
 touch(context,page,g[0]+700,g[1]+120,move=(g[0]+720,g[1]+130));row=page.evaluate(PROBE,False);result['afterLiftGesture']=row['mode'];assert row['mode']=='interact' and row['buttons'][0]['pressed']=='false',row
 page.screenshot(path=str(out/'playing.png'))
 # Debug Options: the check box follows the bar, hides it even from a later touch, and shows it again.
 box=debug_box(page);assert box.is_checked();box.uncheck();page.locator('[data-browser-options=debug]').get_by_role('button',name='Close window',exact=True).click()
 row=page.evaluate(PROBE,False);assert not row['shown'] and row['mode']=='interact',row;touch(context,page,g[0]+500,g[1]+300);row=page.evaluate(PROBE,False);result['debugHidden']=row;assert not row['shown'],row
 box=debug_box(page);assert not box.is_checked();box.check();page.locator('[data-browser-options=debug]').get_by_role('button',name='Close window',exact=True).click();outside(page.evaluate(PROBE,False))
 assert not errors,errors;context.close()
 # A mouse-only desktop: no bar until Debug Options asks for it.
 context=browser.new_context(viewport={'width':1200,'height':900});page,errors,poll,tick=start(context,origin,runtime)
 row=page.evaluate(PROBE,False);assert not row['shown'] and row['maxTouchPoints']==0 and not row['coarse'],row
 box=debug_box(page);assert not box.is_checked();box.check();page.locator('[data-browser-options=debug]').get_by_role('button',name='Close window',exact=True).click()
 row=page.evaluate(PROBE,False);result['debugShownOnMouseDesktop']=row;outside(row);assert row['game'][2]-row['game'][0]==1024 and row['group'][1]>=row['game'][3],row
 page.get_by_role('button',name='Lift / right-click',exact=True).click();assert page.evaluate(PROBE,False)['mode']=='lift'
 page.wait_for_timeout(300);page.screenshot(path=str(out/'debug-mouse-desktop.png'));assert not errors,errors;context.close()

def debug_box(page):
 page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click();page.get_by_role('menuitem',name='Debug Options...',exact=True).click()
 box=page.get_by_role('checkbox',name='Show phone controls',exact=True);box.wait_for();return box

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path);parser.add_argument('--idle-only',action='store_true')
 args=parser.parse_args();out=args.out or Path('local/touch-bar')/args.runtime;out.mkdir(parents=True,exist_ok=True)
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
