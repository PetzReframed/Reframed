"""Reach every original Pick A Pet breed on the production page (scrolling when the menu is taller than the desktop).

With the original 19-pixel rows (406b00: SM_CYMENU) the thirty breeds fit the
1024x768 desktop, so the menu does not scroll; hovering a breed adds its picture
under its row (dynaSize, MeasureMenu 407fd0), so the chosen row is re-measured
after the pointer reaches it."""
import argparse,json,threading,time
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.native_application_context import native

VISIBLE="""()=>{const p=document.querySelector('[data-native-popup]'),r=p.getBoundingClientRect(),game=document.querySelector('[aria-label="Petz game"]').getBoundingClientRect(),buttons=[...p.querySelectorAll('[data-command-id]')];return{top:r.top,bottom:r.bottom,left:r.left,right:r.right,game:{top:game.top,bottom:game.bottom,left:game.left,right:game.right},client:p.clientHeight,scroll:p.scrollHeight,offset:p.scrollTop,rows:buttons.map(e=>{const b=e.getBoundingClientRect();return{id:e.dataset.commandId,label:e.textContent,height:b.height,visible:b.top>=r.top+1&&b.bottom<=r.bottom-1};})};}"""

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':2540,'height':1253})
 try:
  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+('/?runtime=main' if runtime=='main' else '/'));page.evaluate("async()=>window.entryModule=await import('/app.js')")
  def poll(expression,arg=None,timeout=180):
   end=time.monotonic()+timeout
   while time.monotonic()<end:
    state=page.evaluate('entryModule.applicationSession.snapshot()')
    assert not state.get('error') and not errors,(state,errors)
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError(expression)
  poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
  slot=native(page,"R=>{const a=R.owners.world.global66aacc.execution;return[0,1].find(i=>a['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}");assert slot>=0
  point=native(page,"""(R,C,G,i)=>{const {world,heap,windows}=R.owners,a=world.global66aacc,b=heap.bytes(a,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""",slot)
  page.mouse.move(point['x'],point['y']);page.mouse.down();tick=page.evaluate('entryModule.applicationSession.snapshot().application.tick');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick+2);page.mouse.up()
  poll("()=>{const p=document.querySelector('[data-native-popup]');return !!p&&getComputedStyle(p).visibility==='visible';}") # shown once laid out
  first=page.evaluate(VISIBLE);labels=[r['label'] for r in first['rows']];assert len(labels)==30 and labels[0]=='Bulldog' and 'Alley Cat' in labels and 'Pig' not in labels and 'Bunny' not in labels,labels
  assert first['top']>=first['game']['top'] and first['bottom']<=first['game']['bottom'] and first['left']>=first['game']['left'] and first['right']<=first['game']['right'],first
  assert all(r['height']==19 for r in first['rows']),first
  seen=set();states=[]
  menu=page.locator('[data-native-popup]');box=menu.bounding_box();page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
  for _ in range(12):
   state=page.evaluate(VISIBLE);states.append({'offset':state['offset'],'visible':[r['label'] for r in state['rows'] if r['visible']]});seen.update(r['label'] for r in state['rows'] if r['visible'])
   if state['offset']+state['client']>=state['scroll']-1:break
   page.mouse.wheel(0,max(80,state['client']//2));page.wait_for_timeout(150)
  assert seen==set(labels),(seen,labels,states)
  last=state['rows'][-1];assert last['visible'],state
  button=page.locator('[data-command-id="'+last['id']+'"]');rect=button.bounding_box()
  page.mouse.move(rect['x']+rect['width']/2,rect['y']+rect['height']/2);page.wait_for_timeout(200)
  rect=button.bounding_box();point={'x':rect['x']+rect['width']/2,'y':rect['y']+9}
  assert page.evaluate("p=>document.elementFromPoint(p.x,p.y)?.closest('[data-command-id]')?.dataset.commandId",point)==last['id']
  page.mouse.move(point['x'],point['y']);page.wait_for_timeout(100);rect=button.bounding_box();point={'x':rect['x']+rect['width']/2,'y':rect['y']+9}
  page.mouse.click(point['x'],point['y'])
  poll("()=>!document.querySelector('[data-native-popup]')")
  end=time.monotonic()+60
  while not native(page,"(R,C,G,i)=>R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]!==null",slot):
   assert time.monotonic()<end;poll('()=>!entryModule.applicationSession.snapshot().error');page.wait_for_timeout(50)
  tick=page.evaluate('entryModule.applicationSession.snapshot().application.tick');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick+20)
  result=page.evaluate('entryModule.applicationSession.snapshot()');assert result['application']['stack']=={'frames':0,'bytes':0} and not errors,result
  print(json.dumps({'runtime':runtime,'breeds':labels,'scroll':states,'selected':last['label'],'selectedCommand':last['id'],'final':result}),flush=True)
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
