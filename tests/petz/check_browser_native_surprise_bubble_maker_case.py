"""Real-input check that a Bubble Maker taken out of its present can be put away.

On the production page, the Surprise is taken out of the Case, its lid is
lifted and the Bubble Maker is taken out onto the floor. Options > Cleanup puts
the present away; the original refuses the Bubble Maker at Case Host +14
(LoadInfo flags 1), so it stayed in the room for good. Cleanup must now put it
away too, without a Case row of its own, and the next Surprise taken out of the
Case must come with a new Bubble Maker. That one is then taken out and dropped
onto the Case by hand.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_surprise_bubble_maker_case --runtime worker
"""
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_cleanup import confirm_cleanup
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,BUTTON,SNAPSHOT,travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_surprise_lid_case import TOYS,CASE_DROP
def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(15)
  toys=lambda:native(page,TOYS)
  def kinds(kind):return[r for r in toys()if r['kind']==kind]
  def one(kind):rows=kinds(kind);assert len(rows)==1,{kind:rows};return rows[0]
  def pickup(kind,points=((.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3),(.5,.2),(.2,.2),(.8,.2))):
   l,t,r,b=one(kind)['rect']
   for fx,fy in points:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if one(kind)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':kind,'toys':toys()})
  def acquire(x,y):
   row=native(page,CASE_ROW,'Surprise.toy')
   for _ in range(6):
    if row:break
    nav=native(page,NAV,'Surprise.toy');assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,'Surprise.toy');target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,'Surprise.toy'):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,'Surprise.toy')
   assert row,{'case':native(page,NAV,'Surprise.toy')}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert one('surprise')['held'];drop(x,y);wait(20)
   present=one('surprise');maker=one('bubblemaker')
   assert present['inArea']and present['state']==0 and maker['inHost']==present['hostToken']and maker['token']in present['children'],toys()
   return present,maker
  def take_out(x,y):
   # Lift the lid onto the floor (the present opens), then drag the Bubble Maker out.
   present,maker=acquire(x,y);pickup('surpriselid');drop(x+250,y+20);assert one('surprise')['state']==3,toys()
   pickup('bubblemaker');drop(x-200,y+20);wait(10);maker=one('bubblemaker');assert maker['inArea']and not maker['held'],maker
   return maker
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room');wait(25)
  if native(page,CASE)['size']!=1: #Case button 5 opens the inventory
   point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
  assert native(page,CASE)['size']==1;rows=native(page,CASE)['rows']
  maker=take_out(420,600);result['takenOut']=maker;print(json.dumps({'stage':'bubble-maker-out','runtime':runtime,'maker':maker}),flush=True)
  menu(page,r'^Clean');confirm_cleanup(page);wait(25)
  result['afterCleanup']=toys();print(json.dumps({'stage':'after-cleanup','runtime':runtime,'toys':result['afterCleanup']}),flush=True)
  assert not kinds('surprise'),{'presentAfterCleanup':result['afterCleanup']}
  assert not any(r['token']==maker['token']for r in result['afterCleanup']),{'makerAfterCleanup':result['afterCleanup']}
  assert native(page,CASE)['rows']==rows,'Cleanup added a Case row'
  # The Surprise comes out of the Case with a new Bubble Maker; take that one out and drop it on the Case by hand.
  second=take_out(420,600);assert second['token']!=maker['token'],second
  pickup('bubblemaker');drop(*native(page,CASE_DROP));wait(10)
  result['afterHandDrop']=toys();assert not kinds('bubblemaker'),{'makerAfterDrop':result['afterHandDrop']}
  assert native(page,CASE)['rows']==rows,'the Bubble Maker added a Case row'
  assert not errors and not page.evaluate(SNAPSHOT)['error'],errors
  print(json.dumps({'stage':'surprise-bubble-maker-accepted','result':result}),flush=True)
 finally:context.close()
def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
