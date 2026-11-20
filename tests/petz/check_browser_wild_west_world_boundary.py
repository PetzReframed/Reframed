"""How far outside the window a toy may be in the Wild West, with real input.

Production page, empty roster, isolated browser storage. Cheat Options "Unlock supported toys" gives the Case its
Tennis Ball row. In the Wild West the tip about the Gopher is answered and the Case, which stands behind the
water pump there, is dragged aside by its handle. In each room (--rooms, default the Wild West and the Back Yard)
the check
- asks the room for its world boundary (Area +f0) as a toy's update asks it, and compares it with the window's
  client rectangle: the Wild West's own body (Wild West.env 100055f0) answers 400 beyond each side, 1,200 above
  the top and 200 below the bottom; the Back Yard's (100029c0) 200 beyond each side, 1,200 above and 200 below;
- throws a Tennis Ball straight up as hard as the window allows and follows it every update: it leaves the window
  by the top, rises past the 200 that an indoor room allows, never passes the room's boundary, and falls back
  to the floor;
- throws it hard to the left and upward and follows it the same way: it leaves the window by the left side, turns
  100 beyond it as in every room, stays inside the boundary and comes to rest;
- gives the resting ball's own SetDrawPt (AlpoSprite 4a80a0, which ends in ClipToPlaypen 4a83a0) a point far
  outside each edge in turn and reads where the game holds it: at the room's boundary. The ball is put back.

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
# How far the room's boundary lies outside the client rectangle: left, top, right, bottom.
OUTSIDE={'Wild West':(400,1200,400,200),'Back Yard':(200,1200,200,200)}
BOUNDARY=r"""async R=>{const{createNativeAlpoPhysicsArea}=await import('/petz/native-alpo-physics-area.js');const w=R.owners.world,a=w.global66a820,o={};createNativeAlpoPhysicsArea(w).invoke(a,a.field0,0xf0,o);return[o.field0,o.field4,o.field8,o.fieldc];}"""
RECT=r"""async(R,C,G,token)=>{const{world:w,heap:h,manager:m}=R.owners,a=m.actors.slice(0,m.actorCount).filter(Boolean).find(x=>h.token(x)===token);if(!a)return null;const s=a.execution;return{tick:w.getShlGlobals().field368,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:s.field3b64===w.global66a820,held:s.field3c38===w.global66a338&&!!s.field3c38};}"""
CASE=r"""R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338};}"""
centre=lambda r:((r[0]+r[2])//2,(r[1]+r[3])//2)
# The ball's own SetDrawPt with a point 9,000 outside each edge in turn; the edge it is held at; then back where it lay.
HELD=r"""async(R,C,G,token)=>{const{createNativeAlpoDrawPoint}=await import('/petz/native-alpo-draw-point.js');const{world:w,heap:h,manager:m}=R.owners,a=m.actors.slice(0,m.actorCount).filter(Boolean).find(x=>h.token(x)===token),s=a.execution,d=createNativeAlpoDrawPoint(a,w);
 const rect=()=>[s.field140,s.field144,s.field148,s.field14c],home=rect(),cx=(home[0]+home[2])>>1,cy=(home[1]+home[3])>>1,at=(x,y)=>{d.setDrawPoint({},x,y);return rect();};
 const edges=[at(cx-9000,cy)[0],at(cx,cy-9000)[1],at(cx+9000,cy)[2],at(cx,cy+9000)[3]];at(cx,cy);return{edges,home,back:rect(),clips:s.flag3665&255};}"""

def run(browser,origin,runtime,out,rooms):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'rooms':{}};page=None
 def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
 try:
  g=Player(context,origin,runtime);page=g.page;g.unlock_toys()
  def flight(token,limit=500):
   """Every rectangle of the ball from its release until it has lain still in the room for 20 updates."""
   path=[];still=0;g.wait(2) # the release is taken at the next update
   while len(path)<limit and still<20:
    now=native(page,RECT,token);assert now and now['inArea']and not now['held'],now;g.wait(1)
    still=still+1 if path and path[-1]==now['rect']else 0;path.append(now['rect'])
   assert still>=20,{'never rests':path[-5:]}
   return path
  def thrown(token,x,y,dx,dy,far):
   """The flight of a throw that went far enough. The speed of a release depends on where the cursor's steps fall
   between two updates, so a weak throw is repeated, six times at most; the last flight is returned either way."""
   for attempt in range(6):
    g.pickup(token);g.throw(x,y,dx,dy);path=flight(token)
    if far(path):break
   return path,attempt+1
  for room in rooms:
   g.go(room);g.wait(30);assert native(page,AREA)==room;l,t,r,b=g.state()['client']
   if room=='Wild West':
    notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
    try:notice.wait_for(state='visible',timeout=30000);notice.get_by_role('button',name='OK',exact=True).click();notice.wait_for(state='detached',timeout=30000)
    except Exception:assert not notice.count(),'the Gopher tip stays open'
    g.wait(10);x,y=centre(native(page,CASE)['handle']);g.move(x,y);page.mouse.down();g.wait(3);assert native(page,CASE)['held'];g.move(x+620,y-60,20);g.wait(4);page.mouse.up();g.wait(8)
    assert not native(page,CASE)['held']
   g.clear_case();seen={'client':[l,t,r,b]};result['rooms'][room]=seen;problems=[]
   o=OUTSIDE[room];want=[l-o[0],t-o[1],r+o[2],b+o[3]];seen['boundary']=native(page,BOUNDARY);seen['original']=want
   if seen['boundary']!=want:problems.append('boundary')
   progress('boundary',room=room,client=seen['client'],boundary=seen['boundary'],original=want)
   ball=g.from_case('Tennis Ball');g.drop((l+r)//2,b-120);g.rest(ball)
   # Straight up: four cursor steps from near the floor to near the top of the window.
   x,y=(l+r)//2,b-140;path,throws=thrown(ball,x,y,0,-((y-t-30)//4),lambda path:any(p[3]<t for p in path));tops=[p[1]for p in path]
   up={'throws':throws,'updates':len(path),'highest':min(tops),'aboveWindow':sum(1 for p in path if p[3]<t),'atBaseCeiling':sum(1 for v in tops if v==t-200),'beyondBase':sum(1 for v in tops if v<t-200),'rest':path[-1]}
   seen['up']=up;progress('thrown-up',room=room,**up)
   if not up['aboveWindow']:problems.append('up: the ball never left the window')
   if not up['beyondBase']:problems.append('up: the ball never rose past the 200 of an indoor room')
   if up['highest']<want[1]:problems.append('up: above the boundary')
   if not(path[-1][3]<=b+o[3]and path[-1][1]>=t):problems.append('up: the ball did not come back')
   # To the left and upward.
   x,y=(l+r)//2,b-200;path,throws=thrown(ball,x,y,-((x-l-30)//4),-60,lambda path:any(p[2]<l for p in path))
   side={'throws':throws,'leftWindow':sum(1 for p in path if p[2]<l),'updates':len(path),'leftmost':min(p[0]for p in path),'rightmost':max(p[2]for p in path),'highest':min(p[1]for p in path),'rest':path[-1]}
   seen['side']=side;progress('thrown-left',room=room,**side)
   if not side['leftWindow']:problems.append('side: the ball never left the window')
   if side['leftmost']<want[0]or side['rightmost']>want[2]or side['highest']<want[1]:problems.append('side: outside the boundary')
   # Where the game holds the ball when it is put far outside.
   held=native(page,HELD,ball);seen['held']=held;progress('held',room=room,**held)
   if held['edges']!=want:problems.append('held')
   if held['back']!=held['home']:problems.append('held: not put back')
   g.wait(20);page.screenshot(path=str(out/f'boundary-{runtime}-{room.replace(" ","-").lower()}.png'))
   assert not problems,{'room':room,'problems':problems,**seen}
  g.wait(20);result['closed']=close_game(page,g.errors);assert not g.errors,g.errors
  return result
 except Exception:
  if page:
   try:print(json.dumps({'stage':'world-boundary-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'rooms':result['rooms']})[:6000],flush=True);page.screenshot(path=str(out/f'boundary-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--rooms',nargs='+',default=['Wild West','Back Yard'],choices=sorted(OUTSIDE))
 parser.add_argument('--out',type=Path,default=ROOT/'local/custom-scene-stops/boundary');args=parser.parse_args()
 out=args.out;out.mkdir(parents=True,exist_ok=True);server=serve()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,args.rooms)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
 (out/f'world-boundary-{args.runtime}.json').write_text(json.dumps(result,indent=1))
 print(json.dumps({'stage':'world-boundary-accepted','runtime':args.runtime,'rooms':{k:{'boundary':v['boundary'],'highest':v['up']['highest'],'held':v['held']['edges']}for k,v in result['rooms'].items()}}),flush=True)
if __name__=='__main__':main()
