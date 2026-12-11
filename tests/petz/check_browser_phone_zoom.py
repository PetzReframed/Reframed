"""Phone mode: one Lift button, the bar at the bottom of the screen, and the magnified game view.

On an upright phone (390x844, touch) during play: the bar holds Lift, room mode and zoom controls
(and Full screen where the browser offers it), lies at the bottom of the screen
and never over the game. The game's area (the stage) reaches from the top of
the screen to the bar, dark below the fitted game, and the Go To popup opens
wholly inside it. Lift is one button that arms and disarms the native
right button. Two fingers on the game cancel the first finger's native press,
then pinch and drag the picture; a press the second finger takes does not act
(the first finger on Adopt Now until the game has the button down: it comes up
at rest and nothing opens); the window onto it grows into the screen
below the fitted game while the menu bar and the touch bar stay where they
are. A tap in the magnified view reaches the game at the native point that is
shown under the finger (computed here from the unmagnified client rectangle
and the picture's scale and scroll offset, and compared with the cursor
position the game is given).
Zoom In steps through magnification levels and Reset Zoom restores 100%. A finger
held near the window's edge moves the view and the game's cursor with it. An
armed Lift survives a pinch. Sideways (844x390) the window grows sideways and
the bar's column stays on screen. On a wide desktop page with a touchscreen
there are no room-view controls and two fingers do nothing to the picture.
Chromium emulation with CDP touch events; no physical device.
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
from tests.petz.native_application_context import native,wait_native
from tests.petz.check_browser_native_goto import BUTTON

CLIENT='[data-native-window-class] > [role=menubar] + div'
VIEW="""()=>{const client=document.querySelector('[data-native-window-class] > [role=menubar] + div'),game=document.querySelector('[aria-label="Petz game"]'),viewport=game.parentElement,group=document.querySelector('[data-mobile-controls]'),bar=document.querySelector('[role=menubar]');
 const box=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];},m=new DOMMatrix(getComputedStyle(client).transform);
 return{client:box(client),native:[client.clientWidth,client.clientHeight],zoom:m.a,offset:[-client.scrollLeft*m.a,-client.scrollTop*m.a],fit:new DOMMatrix(getComputedStyle(game).transform).a,viewport:box(viewport),group:box(group),menubar:box(bar),view:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],mode:game.getAttribute('data-touch-mode'),stage:getComputedStyle(viewport).backgroundColor,
  buttons:[...group.querySelectorAll(':scope > button')].filter(e=>e.getClientRects().length).map(e=>({text:e.textContent,pressed:e.getAttribute('aria-pressed')})),overscroll:getComputedStyle(document.documentElement).overscrollBehaviorY};}"""
CURSOR="R=>R.owners.input.cursorPosition()"
DOWN="R=>R.owners.input.buttonDown(1)"
# The Adoption Center's four buttons (Sprite_Adpt +3ca0: Pick A Pet twice, Adopt Now, Go To) and what the game opened.
ADOPTION="R=>{const s=R.owners.world.global66aacc.execution;return[0,1,2,3].map(i=>s['field'+(0x3ca0+4*i).toString(16)]);}"
OPENED="()=>[...document.querySelectorAll('[data-native-dialog-id],[role=alertdialog],[data-native-popup],[data-native-track-popup]')].filter(e=>e.getClientRects().length).map(e=>e.dataset.nativeDialogId??e.getAttribute('role')??'popup')"

def serve():
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

class Fingers:
 def __init__(self,context,page):self.cdp=context.new_cdp_session(page);self.page=page
 def send(self,kind,points):self.cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y}for i,x,y in points]});self.page.wait_for_timeout(40)
 def tap(self,x,y):self.send('touchStart',[(1,x,y)]);self.send('touchEnd',[]);self.page.wait_for_timeout(120)
 def pinch(self,a,b,a2,b2,steps=6):
  # Two fingers from a,b to a2,b2.
  self.send('touchStart',[(1,*a)]);self.send('touchStart',[(1,*a),(2,*b)])
  for i in range(1,steps+1):
   k=i/steps;self.send('touchMove',[(1,a[0]+(a2[0]-a[0])*k,a[1]+(a2[1]-a[1])*k),(2,b[0]+(b2[0]-b[0])*k,b[1]+(b2[1]-b[1])*k)])
  self.send('touchEnd',[]);self.page.wait_for_timeout(200)

def shown_native(base,row,x,y):
 # The native client point shown at screen point x,y: through the unmagnified client corner, the fit and the picture's scale and offset.
 return((x-base['client'][0])/base['fit']-row['offset'][0])/row['zoom'],((y-base['client'][1])/base['fit']-row['offset'][1])/row['zoom']

def tapped(page,fingers,base,row,x,y):
 before=native(page,CURSOR);fingers.tap(x,y);after=native(page,CURSOR);want=shown_native(base,row,x,y)
 return{'screen':[x,y],'want':want,'before':before,'after':after}

def phone(browser,origin,runtime,out,result):
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);page,errors,poll,tick=start(context,origin,runtime);fingers=Fingers(context,page)
 fingers.tap(2,2);page.wait_for_timeout(700);base=page.evaluate(VIEW);result['fitted']=base
 names=[b['text'] for b in base['buttons']];assert names[:2]==['Lift / right-click','Scale to Screen'] and 'Interact' not in names and 'Arrow keys' not in names,names
 g,v=base['group'],base['viewport'];assert base['zoom']==1 and g[1]>=v[3] and 844-70<=g[3]<=844 and base['scroll']==[390,844] and base['overscroll']=='none',base
 # The stage: the game's area reaches from the top of the screen down to the bar, dark below the fitted game.
 assert v[3]-v[1]>500 and g[1]-v[3]<=24 and base['stage']=='rgb(22, 24, 26)',base
 # A popup the game opens (the Go To list) lies wholly inside the stage, not over the page.
 c=base['client'];fingers.tap(c[0]+506*base['fit'],c[1]+300*base['fit']);popup=page.locator('[data-native-popup]').first;popup.wait_for(state='visible',timeout=5000);p=popup.bounding_box();result['popup']=p
 assert p['x']>=v[0]-0.5 and p['y']>=v[1]-0.5 and p['x']+p['width']<=v[2]+0.5 and p['y']+p['height']<=v[3]+0.5,[p,v];page.screenshot(path=str(out/'phone-popup.png'));page.keyboard.press('Escape');popup.wait_for(state='detached',timeout=5000)
 # Lift is one button.
 lift=page.get_by_role('button',name='Lift / right-click',exact=True);lift.tap();row=page.evaluate(VIEW);assert row['mode']=='lift' and row['buttons'][0]['pressed']=='true',row
 lift.tap();row=page.evaluate(VIEW);assert row['mode']=='interact' and row['buttons'][0]['pressed']=='false',row
 # A press the second finger takes does not act: the first finger stays on Adopt Now until the game has the button down,
 # then a second finger lands on the picture beside it and the button is back at rest while both fingers are still down
 # (the view took the press); after they lift the game has opened nothing (no adoption, no "No Petz to Adopt!"), where a
 # release on the button would have adopted, and the view is still the whole room.
 adopt=native(page,BUTTON,['global66aacc',0x3c60+2*16,None]);ax,ay=adopt['x'],adopt['y'];fingers.send('touchStart',[(1,ax,ay)]);wait_native(page,"R=>R.owners.world.global66aacc.execution.field3ca8===1",timeout=10)
 fingers.send('touchStart',[(1,ax,ay),(2,ax+60,ay-40)]);wait_native(page,"R=>R.owners.world.global66aacc.execution.field3ca8===0",timeout=10)
 fingers.send('touchEnd',[]);page.wait_for_timeout(1000);row=page.evaluate(VIEW)
 result['cancelledPress']={'buttons':native(page,ADOPTION),'opened':page.evaluate(OPENED),'zoom':row['zoom'],'viewport':row['viewport'],'browserZoom':page.evaluate('()=>visualViewport.scale')}
 assert result['cancelledPress']=={'buttons':[0,0,0,0],'opened':[],'zoom':1,'viewport':base['viewport'],'browserZoom':1},result['cancelledPress']
 # The unmagnified mapping, as the reference for the cursor's coordinate system.
 c=base['client'];mid=((c[0]+c[2])/2,(c[1]+c[3])/2);one=tapped(page,fingers,base,base,mid[0]-40,mid[1]+30);two=tapped(page,fingers,base,base,mid[0]+60,mid[1]-20);result['fittedTaps']=[one,two]
 origin_x=one['after']['x']-one['want'][0];origin_y=one['after']['y']-one['want'][1];assert abs(two['after']['x']-two['want'][0]-origin_x)<=1.5 and abs(two['after']['y']-two['want'][1]-origin_y)<=1.5,[one,two]
 def agrees(sample):assert abs(sample['after']['x']-sample['want'][0]-origin_x)<=1.5 and abs(sample['after']['y']-sample['want'][1]-origin_y)<=1.5,sample
 # The first finger presses the game; the second takes the gesture for the view and that press is cancelled, not released.
 fingers.send('touchStart',[(1,mid[0]-30,mid[1])]);page.wait_for_timeout(150);assert native(page,DOWN) is True
 fingers.send('touchStart',[(1,mid[0]-30,mid[1]),(2,mid[0]+30,mid[1])]);page.wait_for_timeout(150);result['pressAfterSecondFinger']=native(page,DOWN);assert result['pressAfterSecondFinger'] is False
 for i in range(1,7):fingers.send('touchMove',[(1,mid[0]-30-12*i,mid[1]),(2,mid[0]+30+12*i,mid[1])])
 fingers.send('touchEnd',[]);page.wait_for_timeout(300);row=page.evaluate(VIEW);result['pinched']=row
 assert row['zoom']>2,row
 g,v,c=row['group'],row['viewport'],row['client'];assert c[3]-c[1]>base['client'][3]-base['client'][1]+100 and c[3]<=v[3]+0.5 and row['viewport']==base['viewport'] and g[1]>=v[3]-0.5 and g[3]<=844 and row['scroll']==[390,844],row  # taller window inside the stage, bar still below it and on screen
 assert row['menubar']==base['menubar'],[row['menubar'],base['menubar']]  # the menu bar did not move
 page.screenshot(path=str(out/'phone-zoomed.png'))
 agrees(tapped(page,fingers,base,row,v[0]+120,v[1]+200));agrees(tapped(page,fingers,base,row,v[0]+300,v[1]+420))
 assert native(page,DOWN) is False
 # Two fingers moved together drag the picture.
 before=row;fingers.pinch((200,300),(260,300),(140,360),(200,360));row=page.evaluate(VIEW);result['dragged']=row
 assert abs(row['zoom']-before['zoom'])<0.05 and (row['offset'][0]<before['offset'][0]-20 or row['offset'][1]>before['offset'][1]+20),[before,row]
 agrees(tapped(page,fingers,base,row,v[0]+200,v[1]+300))
 # A finger holding near the window's right edge moves the view that way, and the game's cursor with it.
 before=page.evaluate(VIEW);v=before['viewport'];x,y=v[2]-10,v[1]+300;fingers.send('touchStart',[(1,x,y)]);fingers.send('touchMove',[(1,x+1,y)]);page.wait_for_timeout(1500);row=page.evaluate(VIEW);last=native(page,CURSOR);fingers.send('touchEnd',[]);page.wait_for_timeout(150);want=shown_native(base,row,x+1,y)
 result['edge']={'before':before['offset'],'after':row['offset'],'cursor':last,'want':want};assert row['offset'][0]<before['offset'][0]-20 and abs(last['x']-want[0]-origin_x)<=2 and abs(last['y']-want[1]-origin_y)<=2,result['edge']
 # Reset returns to the whole room; three positive steps select 200%.
 reset=page.get_by_role('button',name='Reset Zoom',exact=True);zoom=page.get_by_role('button',name='Zoom In',exact=True);reset.tap();page.wait_for_timeout(200);row=page.evaluate(VIEW);assert row['zoom']==1 and row['viewport']==base['viewport'],row
 agrees(tapped(page,fingers,base,row,mid[0]+10,mid[1]+10))
 for _ in range(3):zoom.tap()
 page.wait_for_timeout(200);row=page.evaluate(VIEW);result['buttonZoom']=row;assert row['zoom']==2,row
 # An armed Lift is not used up by a pinch.
 lift.tap();fingers.pinch((180,300),(240,300),(170,300),(250,300));row=page.evaluate(VIEW);assert row['mode']=='lift',row;lift.tap()
 # A menu still opens from the unmoved menu bar, with 44-pixel rows.
 page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).tap();page.get_by_role('menu').last.wait_for(state='visible');page.screenshot(path=str(out/'phone-zoomed-menu.png'));page.keyboard.press('Escape')
 # Sideways: the window grows sideways, the column stays on screen.
 reset.tap();page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(500);wide=page.evaluate(VIEW);assert wide['zoom']==1,wide
 for _ in range(3):zoom.tap()
 page.wait_for_timeout(300);row=page.evaluate(VIEW);result['sideways']=row;g,v=row['group'],row['viewport']
 c=row['client'];assert row['zoom']==2 and c[2]-c[0]>wide['client'][2]-wide['client'][0]+50 and c[2]<=v[2]+0.5 and g[0]>=v[2]-0.5 and g[2]<=844 and g[3]<=390 and row['scroll'][0]<=844,row
 page.screenshot(path=str(out/'sideways-zoomed.png'))
 # Native Room uses the small room's adaptive boundaries and resets the camera.
 reset.tap();page.get_by_role('button',name='Scale to Screen',exact=True).tap();page.wait_for_timeout(600)
 native_view=page.evaluate(VIEW);result['nativeLandscape']=native_view
 assert page.get_by_role('button',name='Native Room',exact=True).get_attribute('aria-pressed')=='true'
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(600);portrait=page.evaluate(VIEW);result['nativePortrait']=portrait
 assert portrait['zoom']>1 and portrait['offset'][0]<0,portrait
 assert portrait['group'][3]<=844 and portrait['scroll']==[390,844],portrait
 page.screenshot(path=str(out/'native-portrait.png'))
 page.get_by_role('button',name='Native Room',exact=True).tap();page.wait_for_timeout(600);restored=page.evaluate(VIEW)
 assert restored['zoom']==1 and restored['offset']==[0,0],restored
 assert not errors,errors;context.close()

def desktop(browser,origin,runtime,out,result):
 context=browser.new_context(viewport={'width':1200,'height':900},has_touch=True);page,errors,poll,tick=start(context,origin,runtime);fingers=Fingers(context,page)
 fingers.tap(600,400);page.wait_for_timeout(700);base=page.evaluate(VIEW);names=[b['text'] for b in base['buttons']];assert 'Scale to Screen' not in names and 'Native Room' not in names and names[0]=='Lift / right-click',names
 fingers.pinch((560,400),(640,400),(460,400),(740,400));row=page.evaluate(VIEW);result['desktopTouchscreen']=row
 assert row['zoom']==1 and row['client']==base['client'] and row['viewport']==base['viewport'] and row['overscroll']!='none',row
 assert not errors,errors;context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=args.out or Path('local/phone-zoom')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'Chromium emulation with CDP touch events; no physical device','status':'running'}
 server=serve()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    origin=f'http://127.0.0.1:{server.server_port}';phone(browser,origin,args.runtime,out,result);desktop(browser,origin,args.runtime,out,result);result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  server.shutdown();server.server_close();(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps({'status':result['status']}))
if __name__=='__main__':main()
