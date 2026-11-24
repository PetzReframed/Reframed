"""A press that arrives while the game is saving is kept, not lost.

While a save waits for the browser's storage, the game's container is inert
(browser-native-save-boundary.js) and the browser gives a pointer event over the
game to an element outside it. Windows leaves input in the busy thread's queue,
so the press must reach the game once the save ends.

During play (--runtime main|worker) a cat is adopted through the public UI (the
rehoming check's helper), so a save has a file to write. The pointer rests on
the Case's fold button. File > Save Petz's operation (applicationSession.savePets)
is started, and at the moment the container turns inert the page dispatches a
mousedown at that point to the element the browser's own hit test returns
there (document.elementFromPoint, which is outside the container then). The
check asserts that element is outside the game, that the fold button is shown
pressed after the save, and that the release folds the Case; a real mouse press
then unfolds it again. The dispatched events are synthetic (isTrusted false);
the save, the inert container and the hit test are the page's own.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,threading,time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_rehoming import start,adopt
from tests.petz.native_application_context import native
from tests.petz.built_pets import names

FOLD=6
CASE="""R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,b=heap.bytes(a,0x3c74+6*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(world.getShlGlobals().field540),r=client.getBoundingClientRect();
 return{size:s.field3c60,enabled:heap.bytes(a,0x3e30+6,1)[0],state:s.field3d2c,rect:[0,4,8,12].map(o=>d.getInt32(o,true)),left:r.left,top:r.top,sx:r.width/client.clientWidth,sy:r.height/client.clientHeight};}"""
# Dispatches type at (x,y) to the element the browser's hit test returns there, as the browser does for a real press.
DISPATCH="""([type,x,y,buttons])=>{const target=document.elementFromPoint(x,y),game=document.querySelector('[aria-label="Petz game"]');
 target.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,composed:true,view:window,clientX:x,clientY:y,button:0,buttons,detail:1}));
 return{tag:target.tagName,insideGame:game.contains(target),inert:game.inert};}"""
# Arms one mousedown for the moment the game's container turns inert.
ARM="""([x,y])=>{const game=document.querySelector('[aria-label="Petz game"]');window.saveInput={pressed:null,inertSeen:0};
 const observer=new MutationObserver(()=>{if(!game.inert||window.saveInput.pressed)return;window.saveInput.inertSeen++;window.saveInput.pressed=(%s)(['mousedown',x,y,1]);observer.disconnect();});
 observer.observe(game,{attributes:true,attributeFilter:['inert']});}"""%DISPATCH

def serve():
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def run(browser,origin,runtime,out,result):
 context=browser.new_context(viewport={'width':1200,'height':900});page,errors,poll,tick=start(context,origin,runtime)
 adopt(page,poll,tick,'Calico',names()['adopted'],'Owner Alpha');page.mouse.move(600,60);page.wait_for_timeout(1000)
 wait=lambda n:poll("t=>entryModule.applicationSession.snapshot().application.tick>=t",tick()+n)
 case=lambda:native(page,CASE)
 def settled():
  until=time.monotonic()+20;last=None
  while time.monotonic()<until:
   v=case()
   if v['rect']==last and v['state']==0:return v
   last=v['rect'];wait(3)
  raise AssertionError({'unsettledCase':case()})
 v=settled();assert v['enabled'] and v['size'] in (0,1),v;before=v['size'];r=v['rect']
 x,y=v['left']+(r[0]+r[2])/2*v['sx'],v['top']+(r[1]+r[3])/2*v['sy'];result['button']={'case':v,'page':[x,y]}
 page.mouse.move(x,y,steps=4);wait(3)
 pressed=None
 for attempt in range(5): # the observer can miss a save whose two inert changes reach the page together
  page.evaluate(ARM,[x,y]);page.evaluate("()=>entryModule.applicationSession.savePets()");pressed=page.evaluate("()=>window.saveInput.pressed")
  if pressed:break
 result['pressedDuringSave']=pressed;assert pressed,'no save left the container inert long enough to press in'
 assert pressed['inert'] and not pressed['insideGame'],pressed # the browser gave the press to an element outside the inert game
 wait(3);held=case();result['held']=held;assert held['state']==1,{'pressLostDuringSave':held}
 released=page.evaluate(DISPATCH,['mouseup',x,y,0]);result['released']=released;assert released['insideGame'] and not released['inert'],released
 poll("()=>true");until=time.monotonic()+20
 while case()['size']!=2:
  assert time.monotonic()<until,{'notFolded':case()};wait(2)
 result['folded']=case();page.screenshot(path=str(out/'folded.png'))
 # A real press works afterwards (the button is in the same place while folded).
 v=settled();r=v['rect'];x,y=v['left']+(r[0]+r[2])/2*v['sx'],v['top']+(r[1]+r[3])/2*v['sy'];page.mouse.move(x,y,steps=4);wait(2);page.mouse.down();wait(2);page.mouse.up();until=time.monotonic()+20
 while case()['size']!=0:
  assert time.monotonic()<until,{'notUnfolded':case()};wait(2)
 result['unfolded']=case();assert not errors,errors;context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=args.out or Path('local/save-input')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'synthetic mouse events dispatched to the browser hit-test target during a real save','status':'running'}
 server=serve()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True,args=['--disable-gpu'])
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,result);result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  server.shutdown();server.server_close();(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps({'runtime':args.runtime,'status':result['status']}))
if __name__=='__main__':main()
