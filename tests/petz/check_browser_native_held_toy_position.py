"""Real-input check that a held toy is drawn in the hand, on the production page.

Each toy is taken out of the Case with a real row press, so the cursor holds
it, and carried with the real mouse. While it is held, AlpoSprite::GetHoldPoint
(4a8180) is the draw point plus the toy's own GetHoldMagic minus the centre of
the current frame rectangle, and the grabbed update (4a7780) moves the toy so
that point is the cursor point plus the cursor's grip offset (CursorManager
45e940). The check requires the grip point to lie on the toy's drawn rectangle
(or one row below it) and to equal the hold point computed with the original GetHoldMagic pinned by
tests/petz/test_native_toy_hold_magic.py.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_held_toy_position --runtime worker
"""
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,BUTTON,travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
# The original GetHoldMagic of each class (P4 +208 / P5 +204).
TOYS={'Snow Globe.toy':(300,300),'Feeder.toy':(300,300),'Vacuum.toy':(300,300),'Confetti Ball.toy':(154,90),'Tennis Ball.toy':(128,90)}
# The Confetti Ball's magic y (90) is the bottom row of its frames, so its grip may sit one row below its drawn rectangle.
STATE=r"""async R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();
 return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight}};}"""
HELD=r"""async R=>{const{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js'),{createNativeAlpoGrabbed}=await import('/petz/native-alpo-grabbed.js'),{createNativeLightFrameHost}=await import('/petz/native-light-frame-host.js');
 const{world:w,manager:m}=R.owners,sh=w.getShlGlobals(),held=m.actors.slice(0,m.actorCount).filter(a=>a&&a.execution?.field3c38===w.global66a338&&a.execution.field0?.module);
 return held.map(a=>{const s=a.execution,f=s.field3c24,r={};createNativeFilmstripFrames(w).rectangle(f,r,f.field112);const grip={field0:sh.field2f8,field4:sh.field2fc};createNativeAlpoGrabbed(w).adjust(w.global663238,grip);
  const hold=createNativeLightFrameHost(w).invoke(a,s.field0,0x3c,{}); //GetHoldPoint 4a8180 for every class here
  return{module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],frame:[r.field0,r.field4,r.field8,r.fieldc],grip:[grip.field0,grip.field4],hold:[hold.x,hold.y],cursorIndex:w.global663238.field120};});}"""
def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'toys':{}}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def press_row(filename):
   row=native(page,CASE_ROW,filename)
   for _ in range(6):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room');wait(25)
  if native(page,CASE)['size']!=1: #Case button 5 opens the inventory
   point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
  assert native(page,CASE)['size']==1
  for n,(filename,magic) in enumerate(TOYS.items()):
   press_row('\\'+filename);held=native(page,HELD);assert len(held)==1 and held[0]['module']=='Toyz/'+filename,{'held':held}
   samples=[]
   for x,y in((520,420),(640,380)):
    move(x,y,10);wait(6);h=native(page,HELD)[0];samples.append(h)
   for h in samples:
    l,t,r,b=h['rect'];fl,ft,fr,fb=h['frame'];gx,gy=h['grip'];draw=((l+r)//2,(t+b)//2) #GetDrawPoint 48d490 (the port's +34)
    h['originalHold']=[draw[0]+magic[0]-(fl+fr)//2,draw[1]+magic[1]-(ft+fb)//2];h['onToy']=l<=gx<r and t<=gy<=b+1;h['drawFromGrip']=[draw[0]-gx,draw[1]-gy]
   result['toys'][filename]=samples;print(json.dumps({'stage':'held','runtime':runtime,'toy':filename,'samples':samples}),flush=True)
   move(260+120*n,560,10);page.mouse.up();wait(15)
  bad={k:[s for s in v if not(s['onToy']and s['hold']==s['grip']and s['originalHold']==s['grip'])]for k,v in result['toys'].items()}
  assert not any(bad.values()),{'notInHand':bad}
  assert not errors,errors;print(json.dumps({'stage':'held-accepted','result':result}),flush=True)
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
