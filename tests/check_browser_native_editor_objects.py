"""Create, edit, save and reopen an above-horizon area in the original Editor
with real page input, in either browser runtime.

Uses the ordinary skip-pregame configuration and no native state, biology,
randomness or procedure overrides. From the Adoption Center's Go To the check
enters the Editor, uses the Goto menu to reach Areas Above Horizon (page 13)
and presses New Area: Sprite_Surface_Above 10003e20 places a five-point
rectangle with 10001c80 and shows it. The real mouse drags one corner
(Sprite_Outline RunClicks 100025a0); a right press inside the area queues its
popup (10015150, exe menu 205), which the Editor timer tracks; Hangable > Yes
and Gazeable > Yes set +3cc1 and +3cc0 (WM_COMMAND 0x4e6d/0x4e6f). The
playscene is saved (its +d18 row is 1000cf75: +3cc0, +3cc1, StreamOut), the
page is reloaded, the Editor opens the playscene from the page-0 list
(1000d910 reads the row back) and page 13 shows the same area: same points,
flags and menu.

  .venv\\Scripts\\python.exe -m tests.check_browser_native_editor_objects --runtime worker
"""
import argparse
import json
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.native_application_context import native
from tests.check_browser_native_goto import SNAPSHOT,travel
from tests.check_browser_native_editor_save import session,start

ROOT=Path(__file__).parents[1]
NAME='Browser Shelf'
OBJECTS="""R=>{const{world,heap}=R.owners,a=world.global66a820,b=heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),n=d.getInt32(0xd1c,true),rows=heap.readPointer(a,0xd18),out=[];
 for(let i=0;i<n;i++){const o=heap.readPointer(rows,i*4),ob=heap.bytes(o),od=new DataView(ob.buffer,ob.byteOffset,ob.length),pc=od.getInt32(0x3c68,true),pp=heap.readPointer(o,0x3c64),pb=heap.bytes(pp),pd=new DataView(pb.buffer,pb.byteOffset,pb.length),pts=[];
  for(let k=0;k<pc;k++)pts.push([pd.getInt32(k*8,true),pd.getInt32(k*8+4,true)]);
  const scene=heap.readPointer(o,0x3b64);out.push({gazeable:ob[0x3cc0],hangable:ob[0x3cc1],selected:ob[0x3cb4],deleted:ob[0x3cac],dragging:ob[0x3c70],points:pts,menu:od.getInt32(0x3cb0,true),kind:od.getInt32(0x3cb8,true),inScene:scene!==null&&scene!==0});}
 const name=heap.readPointer(a,0xdbc);return{page:a.fielddd4,count:n,objects:out,name:name?String.fromCharCode(...heap.bytes(name).subarray(0,heap.bytes(name).indexOf(0))):null,saved:b[0xce4],stack:heap.stackDiagnostics()};}"""
# Client transform and the Shell mouse point, to map world points to page pixels.
MOUSE=r"""R=>{const{world:w,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();return{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight,x:sh.field2f8,y:sh.field2fc,popup:sh.flag554};}"""
ABOVE='Areas Above Horizon'

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime}
 try:
  page,errors,poll=session(context)
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def dialog(n):
   poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null");return page.locator(f'[data-native-dialog-id="{n}"]')
  def menu(d,top,row):
   d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()
  def objects():return native(page,OBJECTS)
  offset={}
  def to(x,y,steps=6):
   # World point to page pixels; the offset is measured from the Shell mouse point once.
   m=native(page,MOUSE)
   if not offset:
    page.mouse.move(m['left']+100*m['sx'],m['top']+100*m['sy']);wait(3);n=native(page,MOUSE);offset.update(dx=n['x']-100,dy=n['y']-100)
   page.mouse.move(m['left']+(x-offset['dx'])*m['sx'],m['top']+(y-offset['dy'])*m['sy'],steps=steps);wait(3)
  def above_page(d):
   menu(d,'Goto',ABOVE);d=dialog(265);wait(3);return d
  start(page,poll,runtime,origin)
  travel(page,poll,tick,'global66aacc',0x3c90,'Editor');d=dialog(252)
  d=above_page(d);out['empty']=objects();assert out['empty']['page']==13 and out['empty']['count']==0,out
  d.locator('[data-native-control-id="1258"]').click();wait(4)
  out['created']=objects();o=out['created']['objects']
  assert out['created']['count']==1 and len(o[0]['points'])==5 and o[0]['points'][0]==o[0]['points'][4] and o[0]['menu']==0xcd and o[0]['kind']==12 and o[0]['inScene'] and o[0]['selected']==1,out
  (l,t),(r,_),(_,b)=o[0]['points'][0],o[0]['points'][1],o[0]['points'][2]
  # Drag the top-left corner up and left with the left button.
  to(l,t);page.mouse.down();wait(4);out['grabbed']=objects()['objects'][0]
  assert out['grabbed']['dragging']==1,out
  to(l-30,t-20,steps=10);page.mouse.up();wait(4)
  out['dragged']=objects();p=out['dragged']['objects'][0]['points']
  assert p[0]==[l-30,t-20] and p[4]==p[0] and p[1:4]==o[0]['points'][1:4] and out['dragged']['objects'][0]['dragging']==0,out
  # Right press inside the area: its popup is tracked by the Editor timer.
  for sub in ('Hangable','Gazeable'):
   to((l+r)//2,(t+b)//2);page.mouse.down(button='right');wait(3);page.mouse.up(button='right')
   poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
   out.setdefault('popup',page.evaluate("()=>[...document.querySelectorAll('[data-native-track-popup] button')].map(e=>e.textContent)"))
   page.locator(f'[data-native-track-popup="true"] [data-native-submenu="{sub}"]').click()
   page.locator('[data-native-track-popup="true"] [role=menu] button:text-is("Yes")').click()
   poll("()=>document.querySelector('[data-native-track-popup=true]')===null");wait(4)
   assert native(page,MOUSE)['popup']==0,'Shell +554 is cleared when the popup closes'
  out['described']=objects();e=out['described']['objects'][0]
  assert (e['hangable'],e['gazeable'])==(1,1) and e['points']==p,out
  assert out['popup']==['Select This Area','Hangable','Gazeable','Delete This Area'],out
  # Save the playscene from page 20.
  menu(d,'Goto','Save Your Playscene');d=dialog(272);d.locator('[data-native-control-id="1269"]').fill(NAME);d.locator('[data-native-control-id="10001"]').click()
  alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=120000);out['message']=alert.inner_text()
  assert f"Your playscene '{NAME}' has been saved." in out['message'],out
  alert.get_by_role('button',name='OK').click();alert.wait_for(state='detached',timeout=60000);d=dialog(252)
  out['shot']=str(ROOT/f'local/editor-objects/browser-editor-objects-{runtime}.png')
  d=above_page(d);page.screenshot(path=out['shot']);assert not errors,errors
  saved=objects()['objects']
  # Reload, open the playscene from the page-0 list and look at page 13 again.
  page.close();page,errors,poll=session(context);start(page,poll,runtime,origin)
  travel(page,poll,tick,'global66aacc',0x3c90,'Editor');d=dialog(252)
  d.locator('[data-native-control-id="1379"]').select_option(label=NAME);wait(3);d=dialog(252)
  d=above_page(d);out['reopened']=objects()
  strip=lambda rows:[{k:v for k,v in x.items() if k not in('selected','inScene')} for x in rows]
  assert out['reopened']['name']==NAME and out['reopened']['count']==1 and strip(out['reopened']['objects'])==strip(saved),out
  assert out['reopened']['objects'][0]['inScene'] and out['reopened']['stack']=={'frames':0,'bytes':0},out
  wait(20);assert objects()['count']==1 and not errors,errors
  page.screenshot(path=str(ROOT/f'local/editor-objects/browser-editor-objects-reopened-{runtime}.png'))
  print(json.dumps({'stage':'editor-objects-accepted','result':out}),flush=True);return out
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
