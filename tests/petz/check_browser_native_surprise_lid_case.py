"""Real-input check that a Surprise lid left out of its present can be put away.

On the production page, the Surprise is taken out of the Case and its lid is
lifted onto the floor. The open present is then dropped into the Case, which
leaves the lid in the room (the original refuses a lid at Case Host +14, so
the lid stayed for good, even through Cleanup). Options > Cleanup must now put
the lid away without a Case row of its own, and the next Surprise taken out of
the Case must come with a new lid. A second lid left out the same way is then
dropped onto the Case by hand.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_surprise_lid_case --runtime worker
"""
import argparse,json,re,threading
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
TOYS=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,tok=x=>x?h.token(x):0,all=[];
 const visit=list=>{for(const a of list){if(!a||all.includes(a))continue;if(a.execution?.field0?.module?.container==='Toyz/Surprise.toy')all.push(a);const host=a.execution?.field3430;if(host?.field114>0)visit(h.pointerWords(host.field110).slice(0,host.field114));}};
 visit(m.actors.slice(0,m.actorCount));
 return all.map(a=>{const s=a.execution,host=s.field3430;return{kind:nativeFamilyRoomToyKind(s.field0),token:tok(a),hostToken:tok(host),inHost:tok(s.field3b64),inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),deleted:s.flag1c8,state:host.field10c,children:host.field114>0?h.pointerWords(host.field110).slice(0,host.field114).map(tok):[],rect:[s.field140,s.field144,s.field148,s.field14c]};});}"""
# The centre of the Case's put-away rectangle (+3de8), which Case +1a4 (4e20f0) answers 2 for.
CASE_DROP=r"""R=>{const s=R.owners.world.global66ab54.execution;return[(s.field3de8+s.field3df0)>>1,(s.field3dec+s.field3df4)>>1];}"""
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
   present=one('surprise');lid=[r for r in kinds('surpriselid')if r['inHost']==present['hostToken']]
   assert present['inArea']and present['state']==0 and len(lid)==1 and lid[0]['token']in present['children'],toys()
   return present,lid[0]
  def leave_lid(x,y):
   # Lift the lid onto the floor, then drop the open present into the Case.
   # As in check_browser_native_surprise, the lid is lifted by a press inside its own rectangle.
   present,lid=acquire(x,y);pickup('surpriselid')
   drop(x+250,y+20);present=one('surprise');assert present['state']==3,present
   pickup('surprise');drop(*native(page,CASE_DROP));wait(10)
   assert not kinds('surprise'),{'presentStillInRoom':toys()}
   left=[r for r in toys()if r['token']==lid['token']];assert len(left)==1 and left[0]['inArea'],{'lid':left,'toys':toys()}
   return left[0]
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room');wait(25)
  if native(page,CASE)['size']!=1: #Case button 5 opens the inventory
   point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
  assert native(page,CASE)['size']==1;rows=native(page,CASE)['rows']
  lid=leave_lid(420,600);result['leftInRoom']=lid;print(json.dumps({'stage':'lid-left-in-room','runtime':runtime,'lid':lid}),flush=True)
  menu(page,r'^Clean');confirm_cleanup(page);wait(25)
  result['afterCleanup']=toys();print(json.dumps({'stage':'after-cleanup','runtime':runtime,'toys':result['afterCleanup']}),flush=True)
  assert not any(r['token']==lid['token']for r in result['afterCleanup']),{'lidAfterCleanup':result['afterCleanup']}
  assert native(page,CASE)['rows']==rows,'Cleanup added a Case row'
  # The Surprise comes out of the Case with a new lid; leave that one out too and drop it on the Case by hand.
  lid=leave_lid(420,600);pickup('surpriselid');drop(*native(page,CASE_DROP));wait(10)
  result['afterHandDrop']=toys();assert not any(r['token']==lid['token']for r in result['afterHandDrop']),{'lidAfterDrop':result['afterHandDrop']}
  assert native(page,CASE)['rows']==rows,'the lid added a Case row'
  present,_=acquire(420,600);result['refilled']=present
  assert not errors and not page.evaluate(SNAPSHOT)['error'],errors
  print(json.dumps({'stage':'surprise-lid-accepted','result':result}),flush=True)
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
