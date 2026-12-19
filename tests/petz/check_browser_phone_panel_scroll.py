"""Phone mode: a port window's scroll box in the game area scrolls by touch and by the wheel, sideways and upright.

The production page with touch (Chromium emulation: has_touch and CDP touch events, no physical device), with scroll
bars drawn as a desktop browser draws them (they take room; a phone's overlay scroll bars do not). At 844x390 (the
touch bar's column beside the game) and 390x844 (the bar below it):
- the Licence window (Help > Licence..., beside the native workspace over the game area), File Manager (File > File
  Manager..., in the workspace, reflowed by the phone layout) and a Rehome a Pet list (browser-rehoming.js in the
  workspace; its rows are twelve made-up pets, since the list box and its phone layout are what is checked): a
  finger swiped up over the list scrolls the box that holds it, and so does the wheel over it;
- the page itself never scrolls, and the phone layout is not arranged again while nothing changes (the page's own
  styles hold still for a second with a window open);
- a finger on the game picture presses the game's left button and its moves move the game's cursor, with no browser
  gesture (no pointercancel); two fingers pinch the picture larger (Zoom then returns it); the wheel over the
  picture is the game's WM_MOUSEWHEEL (the window procedure's wheel delta) and is cancelled for the page.
A phone layout fitted again on every frame, each fit rebuilding the page's layout, makes the browser's compositor drop
every scroll over such a box (docs petz/interface/touch-and-phone.md "Phone mode", "Scrolling a port window").
--runtime main|worker (default worker); evidence and screenshots in --out (default local/phone-panel-scroll/<runtime>).
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.native_application_context import native,application_worker

CLIENT='[data-native-window-class] > [role=menubar] + div'
CURSOR="R=>R.owners.input.cursorPosition()"
DOWN="R=>R.owners.input.buttonDown(1)"
# The game's wheel: WM_MOUSEWHEEL adds its delta to the world (native-application-messages.js); every non-zero delta
# written there is kept here.
WHEEL_PROBE="R=>{const w=R.owners.world;if(!w.panelScrollWheel){let value=w.nativeMouseWheelDelta;const seen=[];Object.defineProperty(w,'nativeMouseWheelDelta',{configurable:true,enumerable:true,get(){return value;},set(v){if(v)seen.push(v);value=v;}});w.panelScrollWheel=seen;}return w.panelScrollWheel.slice();}"
# What the browser does with the page's own events: the browser taking a touch (pointercancel), each wheel event with
# whether it was cancelled, and changes to the page's and the stage's styles (each fit of the phone layout makes some).
PAGE_PROBE="""()=>{if(window.panelScroll)return;const p=window.panelScroll={cancels:[],wheels:[],styles:0};
 document.addEventListener('pointercancel',e=>{if(!e.viewGesture)p.cancels.push(e.target.tagName);},true);
 window.addEventListener('wheel',e=>{const inside=!!e.target.closest?.('"""+CLIENT+"""');setTimeout(()=>p.wheels.push({inside,prevented:e.defaultPrevented}),0);},{capture:true,passive:true});
 new MutationObserver(r=>{p.styles+=r.length;}).observe(document.querySelector('main'),{attributes:true,attributeFilter:['style']});
 new MutationObserver(r=>{p.styles+=r.length;}).observe(document.querySelector('[data-game-view]'),{attributes:true,attributeFilter:['style']});}"""
PAGE_SCROLL="()=>{const s=document.scrollingElement,v=visualViewport;return[scrollX,scrollY,s.scrollLeft,s.scrollTop,v.pageLeft,v.pageTop,v.offsetLeft,v.offsetTop];}"
# The box that scrolls what lies at an element: the element or its nearest ancestor with more to show below. The
# window's own scroll box (a phone layout's panel body) is scrolled to show it, as a player would; the finger and the
# wheel then go to the part of it on the screen.
BOX="""sel=>{const target=document.querySelector(sel);if(!target)return null;const scrolls=e=>{const s=getComputedStyle(e);return['auto','scroll'].includes(s.overflowY)&&e.scrollHeight>e.clientHeight+20;};
 let box=target;while(box&&box!==document.body&&!scrolls(box))box=box.parentElement;if(!box||box===document.body)return{missing:true};
 for(let outer=box.parentElement;outer&&outer!==document.body;outer=outer.parentElement)if(scrolls(outer)){const o=outer.getBoundingClientRect(),b=box.getBoundingClientRect();if(b.top<o.top||b.bottom>o.bottom)outer.scrollTop+=b.top-o.top-Math.max(0,(o.height-b.height)/2);}
 let r={left:0,top:0,right:innerWidth,bottom:innerHeight};for(let e=target;e&&e!==document.body;e=e.parentElement)if(e===target||e===box||getComputedStyle(e).overflowY!=='visible'){const b=e.getBoundingClientRect();r={left:Math.max(r.left,b.left),top:Math.max(r.top,b.top),right:Math.min(r.right,b.right),bottom:Math.min(r.bottom,b.bottom)};}
 // A point whose nearest scroll box is this box (not a list nested in it): the finger starts there and moves up.
 const nearest=e=>{while(e&&e!==document.body&&!scrolls(e))e=e.parentElement;return e;};let x=null,y=null;
 for(const fy of [0.8,0.7,0.6,0.5,0.4,0.95,0.9,0.3,0.2])for(const fx of [0.5,0.3,0.7]){const px=r.left+(r.right-r.left)*fx,py=r.top+(r.bottom-r.top)*fy;if(x===null&&nearest(document.elementFromPoint(px,py))===box){x=px;y=py;}}
 const c=document.querySelector('"""+CLIENT+"""').getBoundingClientRect();box.setAttribute('data-panel-scroll-box','');
 return{x,y,end:y===null?null:Math.max(r.top+4,y-120),top:r.top,bottom:r.bottom,box:box===target?'itself':(box.getAttribute('role')||box.className||box.tagName),scrollTop:box.scrollTop,room:box.scrollHeight-box.clientHeight,hit:x!==null,overPicture:x!==null&&x>=c.left&&x<=c.right&&y>=c.top&&y<=c.bottom};}"""
BOX_TOP="()=>document.querySelector('[data-panel-scroll-box]').scrollTop"
# A Rehome a Pet list made by the page's rehoming module in the game area, for twelve made-up pets.
REHOMING="""async()=>{const [{createBrowserRehoming},{createBrowserI18n}]=await Promise.all([import('/petz/browser-rehoming.js'),import('/shared/browser-i18n.js')]);
 const pets=Array.from({length:12},(_,i)=>({id:'panel-scroll-'+i,name:'Pet '+(i+1),breed:'Calico',reason:null})),live={snapshot:async()=>({available:true,pets}),file:async()=>null,describe:async()=>({rows:[['Breed:','Calico']]})};
 window.panelScrollRehoming??=createBrowserRehoming({container:document.querySelector('[aria-label="Petz game"]'),runtime:()=>live,uiConfiguration:{},i18n:createBrowserI18n(),fetch:()=>Promise.reject(Error('offline'))});
 await window.panelScrollRehoming.open('rehome');}"""
# Each window's scroll boxes: name -> element whose scroll box is swiped and wheeled. File Manager shows the Catz folder
# (the game's own breeds, enough rows to scroll) and has the phone layout's panel body as well, when that can scroll.
WINDOWS={
 'licence':{'overlay':'[data-licence]','boxes':{'list':'[data-licence] [data-port-about-list]'}},
 'local files':{'overlay':'[data-browser-options=local-files]','boxes':{'window':'[data-browser-options=local-files] [role=dialog] > .nd-scroll','list':'[data-browser-options=local-files] [data-local-files-list]'},'optional':{'window'}},
 'rehoming':{'overlay':'[data-rehoming=rehome]','boxes':{'list':'[data-rehoming=rehome] [role=listbox]'}},
}

def serve():
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

class Fingers:
 def __init__(self,context,page):self.cdp=context.new_cdp_session(page);self.page=page
 def send(self,kind,points):self.cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y}for i,x,y in points]})
 def swipe(self,x,y0,y1,steps=10):
  self.send('touchStart',[(1,x,y0)])
  for i in range(1,steps+1):self.send('touchMove',[(1,x,y0+(y1-y0)*i/steps)]);self.page.wait_for_timeout(16)
  self.send('touchEnd',[]);self.page.wait_for_timeout(600)

def open_window(page,name):
 if name=='licence':
  page.locator('[role=menubar] [data-ui-control="menu.help"]:visible').click();page.locator('[role=menubar] [data-ui-command="61311"]:visible').click()
  page.locator('[data-licence] [data-port-about=licence]').wait_for(state='visible',timeout=30000)
 elif name=='local files':
  page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click();page.get_by_role('menuitem',name='File Manager...',exact=True).click()
  page.locator(WINDOWS[name]['overlay']).wait_for(state='visible',timeout=30000)
  page.wait_for_function("()=>{const l=document.querySelector('[data-browser-options=local-files] [data-local-files-list]'),d=l?.closest('[role=dialog]');return l&&!l.textContent.includes('Reading')&&d.getAttribute('aria-busy')!=='true';}",timeout=30000)
  page.locator('[data-browser-options=local-files] [data-local-files-folder=breeds]').click()
  page.locator('[data-browser-options=local-files] [data-file-directory="category/catz"]').dblclick()
  page.locator('[data-browser-options=local-files] [data-file-directory=base]').dblclick()
  page.wait_for_function("()=>document.querySelectorAll('[data-browser-options=local-files] [data-local-files-row]').length>=6",timeout=30000)
 else:
  page.evaluate(REHOMING);page.locator(WINDOWS[name]['boxes']['list']+' [role=option]').first.wait_for(state='visible',timeout=30000)
 page.wait_for_timeout(700)  # the phone layout arranges the window on the next frame

def close_window(page,name):
 overlay=page.locator(WINDOWS[name]['overlay'])
 for _ in range(3):
  if not overlay.count():break
  page.keyboard.press('Escape');page.wait_for_timeout(200)
 assert overlay.count()==0,name+' did not close'

def scroll_box(page,fingers,name,label,selector,size,out,optional):
 box=page.evaluate(BOX,selector);row={'box':box}
 if optional and box and box.get('missing'):row['skipped']='nothing to scroll';return row
 assert box and not box.get('missing') and box['room']>40 and box['hit'] and box['y']-box['end']>=50,(name,label,size,box)
 page.evaluate("()=>{const b=document.querySelector('[data-panel-scroll-box]');b.scrollTop=0;window.panelScroll.cancels.length=0;window.panelScroll.wheels.length=0;}");page.wait_for_timeout(150)
 fingers.swipe(box['x'],box['y'],box['end'])
 row['swipe']=page.evaluate(BOX_TOP);row['browserTookTheTouch']=page.evaluate("()=>window.panelScroll.cancels.length>0")
 page.evaluate("()=>{document.querySelector('[data-panel-scroll-box]').scrollTop=0;}");page.wait_for_timeout(150)
 page.mouse.move(box['x'],box['y']);page.mouse.wheel(0,200);page.wait_for_timeout(600);row['wheel']=page.evaluate(BOX_TOP)
 row['wheelEvents']=page.evaluate("()=>window.panelScroll.wheels.splice(0)");row['page']=page.evaluate(PAGE_SCROLL)
 page.screenshot(path=str(out/f"{size[0]}x{size[1]}-{name.replace(' ','-')}-{label}.png"))
 page.evaluate("()=>document.querySelector('[data-panel-scroll-box]').removeAttribute('data-panel-scroll-box')")
 assert row['swipe']>=20 and row['browserTookTheTouch'],(name,label,size,'a swipe did not scroll the box',row)
 assert row['wheel']>=20,(name,label,size,'the wheel did not scroll the box',row)
 assert row['wheelEvents'] and not any(w['prevented'] for w in row['wheelEvents']),(name,label,size,'the wheel over the window was cancelled',row)
 assert all(v==0 for v in row['page']),(name,label,size,'the page scrolled',row)
 return row

def scroll_window(page,fingers,name,size,out):
 open_window(page,name);page.evaluate("()=>{window.panelScroll.styles=0;}");page.wait_for_timeout(1000)
 # With the window open and nothing changing, the phone layout leaves the page alone: it is not fitted again.
 row={'styleChangesInASecond':page.evaluate("()=>window.panelScroll.styles")}
 assert row['styleChangesInASecond']==0,(name,size,'the phone layout keeps arranging the page',row)
 spec=WINDOWS[name]
 for label,selector in spec['boxes'].items():row[label]=scroll_box(page,fingers,name,label,selector,size,out,label in spec.get('optional',()))
 close_window(page,name);return row

def game_picture(page,fingers,size,out):
 c=page.evaluate(f"()=>{{const r=document.querySelector('{CLIENT}').getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];}}")
 mid=((c[0]+c[2])/2,(c[1]+c[3])/2);row={'client':c}
 page.evaluate("()=>{window.panelScroll.cancels.length=0;}")
 # One finger: the game's left button is down at once, its moves move the game's cursor, then it is released.
 x,y=mid[0]-30,mid[1]+20;fingers.send('touchStart',[(1,x,y)]);page.wait_for_timeout(150);row['pressed']=native(page,DOWN);before=native(page,CURSOR)
 for i in range(1,7):fingers.send('touchMove',[(1,x+8*i,y)]);page.wait_for_timeout(30)
 page.wait_for_timeout(150);after=native(page,CURSOR);fingers.send('touchEnd',[]);page.wait_for_timeout(200);row['released']=not native(page,DOWN)
 row['cursor']=[before,after];row['browserTookTouch']=page.evaluate("()=>window.panelScroll.cancels.slice()")
 assert row['pressed'] is True and row['released'] and after['x']>before['x']+5,(size,'a finger on the picture did not reach the game',row)
 assert not row['browserTookTouch'],(size,'the browser took a finger on the game picture',row)
 # Two fingers pinch the picture larger; Zoom returns it.
 zoom=lambda:page.evaluate(f"()=>new DOMMatrix(getComputedStyle(document.querySelector('{CLIENT}')).transform).a")
 fingers.send('touchStart',[(1,mid[0]-30,mid[1])]);page.wait_for_timeout(40);fingers.send('touchStart',[(1,mid[0]-30,mid[1]),(2,mid[0]+30,mid[1])]);page.wait_for_timeout(40)
 for i in range(1,7):fingers.send('touchMove',[(1,mid[0]-30-10*i,mid[1]),(2,mid[0]+30+10*i,mid[1])]);page.wait_for_timeout(40)
 fingers.send('touchEnd',[]);page.wait_for_timeout(300);row['pinched']=zoom();page.screenshot(path=str(out/f"{size[0]}x{size[1]}-pinched.png"))
 assert row['pinched']>1.5,(size,'two fingers did not magnify the picture',row)
 page.get_by_role('button',name='Reset Zoom',exact=True).tap();page.wait_for_timeout(300);row['unzoomed']=zoom();assert row['unzoomed']==1,row
 # The wheel over the picture is the game's WM_MOUSEWHEEL and does not reach the page.
 seen=len(native(page,WHEEL_PROBE));page.evaluate("()=>{window.panelScroll.wheels.length=0;}")
 page.mouse.move(*mid);page.mouse.wheel(0,100);page.wait_for_timeout(500)
 row['gameWheel']=native(page,WHEEL_PROBE)[seen:];row['wheelEvents']=page.evaluate("()=>window.panelScroll.wheels.splice(0)");row['page']=page.evaluate(PAGE_SCROLL)
 assert row['gameWheel'] and row['gameWheel'][0]<0,(size,'the wheel over the picture was not WM_MOUSEWHEEL',row)
 assert row['wheelEvents'] and all(w['inside'] and w['prevented'] for w in row['wheelEvents']),(size,'the wheel over the picture was not cancelled for the page',row)
 assert all(v==0 for v in row['page']),(size,'the page scrolled',row)
 return row

def run(browser,origin,runtime,out,result):
 context=browser.new_context(viewport={'width':844,'height':390},has_touch=True)
 try:
  page,errors,poll,tick=activated_start(context,origin,runtime);fingers=Fingers(context,page)
  result['actualRuntime']='worker' if application_worker(page) else 'main';assert result['actualRuntime']==runtime
  page.evaluate(PAGE_PROBE);native(page,WHEEL_PROBE);result['sizes']={}
  for size in [(844,390),(390,844)]:
   page.set_viewport_size({'width':size[0],'height':size[1]});page.wait_for_timeout(800)
   fingers.send('touchStart',[(1,2,2)]);fingers.send('touchEnd',[]);page.wait_for_timeout(300)  # a touch shows the touch bar
   layout=page.evaluate("()=>{const bar=document.querySelector('[data-touch-bar]').getBoundingClientRect(),stage=document.querySelector('[data-game-view]').getBoundingClientRect();return{side:bar.left>=stage.right-1,bar:[bar.left,bar.top,bar.right,bar.bottom],stage:[stage.left,stage.top,stage.right,stage.bottom],main:getComputedStyle(document.querySelector('main')).display,scrollbar:innerWidth-document.documentElement.clientWidth};}")
   assert layout['main']=='flex' and layout['side']==(size[0]>size[1]),layout
   rows={'layout':layout}
   for name in WINDOWS:rows[name]=scroll_window(page,fingers,name,size,out)
   rows['gamePicture']=game_picture(page,fingers,size,out);result['sizes'][f'{size[0]}x{size[1]}']=rows
  assert not errors,errors
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=args.out or Path('local/phone-panel-scroll')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'Chromium emulation (has_touch, CDP touch events, scroll bars drawn); no physical device','status':'running'}
 server=serve()
 try:
  with sync_playwright() as p:
   # Scroll bars drawn as a desktop browser draws them (Playwright hides them by default).
   browser=p.chromium.launch(channel='msedge',headless=True,ignore_default_args=['--hide-scrollbars'])
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,result);result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  server.shutdown();server.server_close();(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 print(json.dumps({'status':result['status']}))
if __name__=='__main__':main()
