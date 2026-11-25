"""Real-input check that a Surprise present's lid moves with the present.

On the production page, the Surprise is taken out of the Case and dropped
elsewhere in the Family Room. A closed present does not update its contents,
so only its FixRects (4a14b0) moves them: after a move it calls SetRects(child,
1), which puts the lid on the present's draw top-left and nudges the Bubble
Maker inside the present. A press on the closed present where its lid is
drawn must then lift the lid (not the present).

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_surprise_lid_rect --runtime worker
"""
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,BUTTON,SNAPSHOT,travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
TOYS=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,tok=x=>x?h.token(x):0,all=[];
 const visit=list=>{for(const a of list){if(!a||all.includes(a))continue;if(a.execution?.field0?.module?.container==='Toyz/Surprise.toy')all.push(a);const host=a.execution?.field3430;if(host?.field114>0)visit(h.pointerWords(host.field110).slice(0,host.field114));}};
 visit(m.actors.slice(0,m.actorCount));
 return all.map(a=>{const s=a.execution,host=s.field3430;return{kind:nativeFamilyRoomToyKind(s.field0),token:tok(a),hostToken:tok(host),inHost:tok(s.field3b64),inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),state:host.field10c,children:host.field114>0?h.pointerWords(host.field110).slice(0,host.field114).map(tok):[],rect:[s.field140,s.field144,s.field148,s.field14c],band:nativeFamilyRoomToyKind(s.field0)==='surprise'?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null};});}"""
def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  toys=lambda:native(page,TOYS)
  def one(kind):rows=[r for r in toys()if r['kind']==kind];assert len(rows)==1,{kind:rows};return rows[0]
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room');wait(25)
  if native(page,CASE)['size']!=1: #Case button 5 opens the inventory
   point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
  assert native(page,CASE)['size']==1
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
  # Take the present out and carry it across the room before dropping it.
  move(row['x'],row['y']);page.mouse.down();wait(3);assert one('surprise')['held']
  for x,y in((300,300),(500,450),(600,560)):move(x,y)
  page.mouse.up();wait(30)
  present,lid,maker=one('surprise'),one('surpriselid'),one('bubblemaker')
  result['dropped']={'present':present,'lid':lid,'maker':maker};print(json.dumps({'stage':'dropped','runtime':runtime,**result['dropped']}),flush=True)
  assert present['inArea']and not present['held']and present['state']==0 and lid['token']in present['children']and maker['token']in present['children'],toys()
  pl,pt,pr,pb=present['rect'];ll,lt,lr,lb=lid['rect'];band=present['band']
  assert(ll,lt)==(pl,pt),{'lidNotOnPresent':lid['rect'],'present':present['rect']}
  ml,mt,mr,mb=maker['rect'];assert ml>=band[0]+10 and mr<=band[2]-10 and mt>=band[1]-5 and mb<=pb-10,{'makerOutsidePresent':maker['rect'],'band':band,'present':present['rect']}
  # Press the closed present where its lid is drawn: the lid lifts, the present stays.
  move((ll+lr)//2,(lt+lb)//2);page.mouse.down();wait(4)
  present,lid=one('surprise'),one('surpriselid');result['pressed']={'present':present,'lid':lid}
  print(json.dumps({'stage':'pressed','runtime':runtime,**result['pressed']}),flush=True)
  assert lid['held']and not present['held'],{'lidNotLifted':result['pressed']}
  move(pl-150,pt+40);page.mouse.up();wait(20)
  present,lid=one('surprise'),one('surpriselid');result['lidDropped']={'present':present,'lid':lid}
  assert lid['inArea']and not lid['held']and present['state']==3 and lid['token']not in present['children'],result['lidDropped']
  assert not errors and not page.evaluate(SNAPSHOT)['error'],errors
  print(json.dumps({'stage':'surprise-lid-rect-accepted','result':result}),flush=True)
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
