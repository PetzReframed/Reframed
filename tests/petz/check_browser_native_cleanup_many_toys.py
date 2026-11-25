"""Options > Cleanup over many Family Room toys, with real input on the production page.

The toys the toy router once left without a +6c SetShouldIBeDeleted route (pillows, posts,
brushes, bowls, mugs, spray bottles, the Music Box, shells and gems, the Watering Can, stools,
baskets, the Sled, the Coal Bag, the Treasure Chest, the Genie Lamp, the Snake Basket, the Yellow
Cat Dancer, the Cheese, clocks, night lights and the Bird Feeder) are each pressed in the Case,
carried into the room and released (pick-up and drop). Then Options > Cleanup (WM_COMMAND 0x4e2e:
Case +2ec CleanUpPlaypen(1) 4e2f70, NukeClot 4e6c20, Case +2f0 DestroyAllToys 4e31a0) must
remove every placed toy with no page, worker or runtime error. If a Ruby, Emerald or Sapphire is
in the Case it is then placed again and the held Vacuum is passed over it (adjective 74).

Empty roster, isolated browser storage, the page's Cheat Options "Unlock supported toys" button
for the Case rows; no actor, flag, timer or RNG result is set. Default worker runtime; --runtime
main runs the same input on the main thread.
"""
import argparse,json,threading,re
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_cleanup import confirm_cleanup
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV,KNOB
ROOT=Path(__file__).parents[2]
OUT=ROOT/'local/delete-slot-audit'

TOYS=['Blue Pillow','Satin Pillow','Burlap Scratching Post','Blue Dog Brush','Towel','Green Cat Food Bowl','Brown Water Bowl','Hearts Mug','Water Spray Bottle','Music Box',
 'Watering Can','Short Stool','Wicker Basket','Nest Bed','Sled','Coal Bag','Treasure Chest','Genie Lamp','Snake Basket','Yellow Cat Dancer','Cheese','Art Deco Clock',
 'School Clock','Paw Night Light','Bird Feeder','Catnip Plant','Green Shell','White Shell','Coconut','Pirate Skull','Ruby','Diamond','ScarabA','DoubloonA']
STATE=r"""async R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const row=a=>{const s=a.execution;return{token:tok(a),module:s.field0?.module?.container??null,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),deleted:s.flag1c8,adjective:s.field3acc,...(s.field0?.module?.container==='Toyz/Vacuum.toy'?{suction:[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]}:{})};};
 return{tick:sh.field368,roster:w.global66aa04,cursor:[sh.field2f8,sh.field2fc],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:all.filter(a=>a.execution.field0?.module).map(row)};}"""

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player input on the production page'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def case_row(filename):
   row=native(page,CASE_ROW,filename)
   for _ in range(12):
    if row:return row
    nav=native(page,NAV,filename)
    if nav['index']<0:return None
    move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(6):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   if row:return row
   raise AssertionError({'case':native(page,NAV,filename),'knob':native(page,KNOB)})
  def place(name,x,y):
   before={t['token']for t in state()['toys']};row=case_row(name+'.toy')
   if row is None:return None
   move(row['x'],row['y']);page.mouse.down();wait(3)
   added=[t for t in state()['toys']if t['token']not in before and t['module']=='Toyz/'+name+'.toy']
   if not any(t['held']for t in added):page.mouse.up();wait(10);return None
   move(x,y,12);wait(3);page.mouse.up();wait(15)
   return [t['token']for t in added]
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
  poll(busy);unlock_supported_toys(panel);poll(busy)
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  assert state()['roster']==0

  placed={};skipped=[n for n in TOYS if native(page,NAV,n+'.toy')['index']<0]
  # Not over the Case or beside it: a toy let go there comes to rest along the Case's lower edge and can stand over
  # its scroll knob, and a press on the knob is then the toy's (as it would be a player's).
  case=native(page,"R=>{const s=R.owners.world.global66ab54.execution;return[s.field140,s.field148];}")
  spots=[(x,y)for y in(440,520,600)for x in range(140,1000,70)if not case[0]-60<=x<=case[1]+60]
  for name in sorted((n for n in TOYS if n not in skipped),key=lambda n:native(page,NAV,n+'.toy')['index']): #Case order: the scroll knob moves forward only
   tokens=place(name,*spots[len(placed)%len(spots)])
   if tokens:placed[name]=tokens;progress('placed',toy=name)
   else:skipped.append(name)
  assert len(placed)>=15,{'placed':list(placed),'skipped':skipped}
  wait(40);live={t['token']:t for t in state()['toys']}
  result['placed']=list(placed);result['skipped']=skipped
  result['inRoom']=[n for n,ts in placed.items()if any(live.get(t,{}).get('inArea')for t in ts)]
  assert not errors,errors

  page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click()
  page.get_by_role('menuitem',name=re.compile(r'^Clean',re.I)).click();confirm_cleanup(page);wait(40)
  live={t['token']:t for t in state()['toys']}
  left={n:[live[t]for t in ts if t in live and live[t]['inArea']]for n,ts in placed.items()}
  left={n:v for n,v in left.items()if v}
  assert not left,left
  progress('cleanup-done',placed=len(placed),skipped=skipped)

  gem=next((n for n in('Ruby','Emerald','Sapphire')if n in placed),None)
  if gem:
   tokens=place(gem,620,560);assert tokens,gem;token=tokens[0]
   def find():
    found=[t for t in state()['toys']if t['token']==token and t['inArea']];return found[0]if found else None
   assert find() and find()['adjective']==74,find()
   # The Vacuum is pressed in the Case and stays held; its nozzle is steered over the gem.
   before={t['token']for t in state()['toys']};row=case_row('Vacuum.toy');assert row;move(row['x'],row['y']);page.mouse.down();wait(3)
   vacuum=[t['token']for t in state()['toys']if t['token']not in before and t['module']=='Toyz/Vacuum.toy'];assert vacuum
   vac=lambda:next(t for t in state()['toys']if t['token']==vacuum[0]);assert vac()['held'],vac();move(820,420);wait(15)
   gone=None
   for _ in range(10):
    g=find()
    if g is None:gone=tick();break
    s=state();v=vac();sx,sy=centre(v['suction']);gx,gy=centre(g['rect']);hx,hy=s['cursor'];tr=s['transform']
    page.mouse.move(tr['left']+(hx+gx-sx)*tr['sx'],tr['top']+(hy+gy-sy)*tr['sy'],steps=4);wait(30)
   assert gone,{'gem':find(),'vacuum':vac()}
   move(820,640);page.mouse.up();wait(20)
   result['vacuumedGem']={'gem':gem,'goneAtTick':gone}
   progress('gem-vacuumed',gem=gem,gone=gone)
  wait(40);assert not errors,errors
  print(json.dumps({'stage':'cleanup-many-toys-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'cleanup-many-toys-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT)}),flush=True);OUT.mkdir(parents=True,exist_ok=True);page.screenshot(path=str(OUT/f'{runtime}-cleanup-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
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
