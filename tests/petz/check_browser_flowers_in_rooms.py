"""A Flowers toy left in a room grows and asks the room whether it is indoors, with real input.

Production page, empty roster, isolated browser storage. Cheat Options "Unlock supported toys" gives the Case its
Flowers row. In each room (--rooms, default the Kitchen and the Back Yard) the potted flower is taken from the
Case and put on the floor, and is watched until it is full grown (frame 1 or 0) and its butterfly timer has run
out: Flower RunUpdate (Flowers.toy 10002940) then asks the room's +cc and draws a new timer of 420 to 1,259
updates.
- The Kitchen keeps the exe's answer (4cfdb0, true): indoors, no butterfly comes, and the game goes on. Before
  the Kitchen's +cc was routed this stopped the game about half a minute after the flower was put down.
- The Back Yard's own +cc (10001a50) is false: out of doors, a butterfly is loaded.

Default worker; --runtime main runs the same input on the main thread.
"""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT
from tests.petz.check_browser_custom_scene_toys import Player,serve
from tests.petz.check_browser_vase_send import close_game
ROOT=Path(__file__).parents[2]
INDOORS={'Kitchen':True,'Back Yard':False}
# The flower's frame (2 small, 1 and 0 full grown), its growth and butterfly timers, and the butterflies the game holds.
FLOWER=r"""async(R,C,G,token)=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,all=m.actors.slice(0,m.actorCount).filter(Boolean),f=all.find(a=>h.token(a)===token);if(!f)return null;const s=f.execution;
 return{frame:s.field3c70,grow:s.field3c7c,butterfly:s.field3c88,inArea:s.field3b64===w.global66a820,butterflies:all.filter(a=>nativeFamilyRoomToyKind(a.execution.field0)==='bfly').length};}"""

def run(browser,origin,runtime,out,rooms,limit):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'rooms':{}};page=None
 def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
 try:
  g=Player(context,origin,runtime);page=g.page;g.unlock_toys()
  for room in rooms:
   g.go(room);g.wait(30);assert native(page,AREA)==room;l,t,r,b=g.state()['client'];g.clear_case()
   token=g.from_case('Flowers');g.drop(l+520,b-110);g.wait(10);first=native(page,FLOWER,token);assert first and first['inArea']and first['frame']==2,first
   journal=[[g.tick(),first]];asked=None;until=g.tick()+limit;previous=first
   while g.tick()<until and not asked:
    g.wait(5);now=native(page,FLOWER,token);assert now and now['inArea'],now
    if now['frame']!=previous['frame']:journal.append([g.tick(),now])
    # Full grown, and the timer was drawn again: the room has been asked.
    if now['frame']<2 and now['butterfly']>=420 and previous['butterfly']<420:asked={'tick':g.tick(),**now}
    previous=now
   seen={'journal':journal,'asked':asked};result['rooms'][room]=seen;assert asked,{'room':room,**seen}
   g.wait(40);after=native(page,FLOWER,token);seen['after']=after
   if INDOORS.get(room,True):assert after['butterflies']==first['butterflies'],seen
   else:assert after['butterflies']==first['butterflies']+1,seen
   page.screenshot(path=str(out/f'flowers-{runtime}-{room.replace(" ","-").lower()}.png'));progress('asked',room=room,indoors=INDOORS.get(room,True),**seen)
  g.wait(20);result['closed']=close_game(page,g.errors);assert not g.errors,g.errors
  return result
 except Exception:
  if page:
   try:print(json.dumps({'stage':'flowers-in-rooms-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'rooms':result['rooms']})[:5000],flush=True);page.screenshot(path=str(out/f'flowers-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--rooms',nargs='+',default=['Kitchen','Back Yard']);parser.add_argument('--limit',type=int,default=2600,help='updates to wait in each room for the flower to grow and ask')
 parser.add_argument('--out',type=Path,default=ROOT/'local/custom-scene-stops/flowers');args=parser.parse_args()
 out=args.out;out.mkdir(parents=True,exist_ok=True);server=serve()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,args.rooms,args.limit)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
 (out/f'flowers-in-rooms-{args.runtime}.json').write_text(json.dumps(result,indent=1))
 print(json.dumps({'stage':'flowers-in-rooms-accepted','runtime':args.runtime,'rooms':{k:v['asked']for k,v in result['rooms'].items()}}),flush=True)
if __name__=='__main__':main()
