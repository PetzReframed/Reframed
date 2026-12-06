"""Toys and a pet in a custom playscene, with real input.

Production page, empty roster, isolated browser storage; nothing saved is used.
The check makes what it needs itself: Cheat Options "Unlock supported toys"
supplies the Case rows, the Editor saves a custom playscene, and the pet is
adopted in the Adoption Center.

In the custom playscene (Go To > Custom Scenes), without a pet:
- a Tennis Ball is taken from its Case row and released over the floor: it
  lands (the release asks the room for the surface under the toy, DownloadArea
  4b04e0 through the Editor Area's own table), comes to rest and stays the
  room's;
- it is picked up again, carried and put down;
- it is thrown: released while the cursor moves, it flies on and comes to rest;
- it is dropped into the Case and is gone from the room; its row gives it back;
- other kinds of toy are taken out and put down: a Bone, a Red Pillow, a Brown
  Water Bowl and a Wicker Basket;
- the playscene was saved with Roll and Grow ticked: the room's region answers
  say so (Editor.env 202a4), and a Sunflower seed taken out of its box and
  released over the floor asks the room whether it may root there.
Then a pet is adopted, travels to the playscene with the player, and is watched
for --watch updates with the toys on the floor while the ball is thrown near
it: the pet moves, and every state it enters is recorded. The check closes the
game (zero owners), opens it again and finds the toys in the playscene.

Default worker; --runtime main runs the same input on the main thread.
"""
import argparse,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel,press,arrive
from tests.petz.check_browser_native_marble_vase_flowers import CASE_STATE,CASE_ROW,NAV,centre
from tests.petz.check_browser_native_surprise_lid_case import CASE_DROP
from tests.petz.check_browser_vase_send import close_game
from tests.petz.check_browser_rehoming import adopt
from tests.petz.built_pets import names
ROOT=Path(__file__).parents[2]
SCENE='Toy Meadow'
TOYS=['Bone','Red Pillow','Brown Water Bowl','Wicker Basket']
# Every toy and pet the game holds: where it is, who hosts it, whether the cursor holds it.
STATE=r"""async R=>{const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const row=a=>{const s=a.execution;return{token:tok(a),module:s.field0.module?.container??null,id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),host:tok(s.field3b64),own:tok(s.field3430),held:tok(s.field3c38)===tok(w.global66a338),...(nativeFamilyRoomToyKind(s.field0)==='seed'?{seed:s.flag3c68&255}:{})};};
 const pet=a=>isNativeBreedVtable(a.execution.field0)||a.stateMachine!==undefined;
 return{tick:sh.field368,roster:w.global66aa04,client:[sh.field2ac.left,sh.field2b0,sh.field2b4,sh.field2b8],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  toys:all.filter(a=>!pet(a)&&String(a.execution.field0?.module?.container).startsWith('Toyz/')).map(row),
  pets:all.filter(pet).map(a=>({...row(a),state:a.stateMachine?.field4??null,goals:(a.execution.field3d50?.field14??[]).filter(g=>g.field4>0).map(g=>[g.field4,g.field8?.fieldc?.execution?.field0?.module?.container??null])}))};}"""
# The room's two surface answers under a point: DownloadArea::GetSurfaceAt (+b4) and GetSurfaceAdjAt (+b8).
# What the playscene's author allowed: the Editor Area's region interface (Editor.env 202a4 +8, 1000e750) for digging (0),
# growing (2), hanging (3) and rolling (8), and a seed's own question for a point (region 2, +4 1000e4e0).
REGIONS=r"""async(R,C,G,[x,y])=>{const{createNativeAreaPermissions}=await import('/petz/native-area-permissions.js'),{createNativeSpriteSeed}=await import('/petz/native-sprite-seed.js');const w=R.owners.world,a=w.global66a820,p=createNativeAreaPermissions(w);
 const any=n=>{const r=p.invoke(a,a.field0,0xb0,n);return r.field2c?p.modifier(r.field2c,r.field2c.field0,8,r.field30):r.field4;};return{dig:any(0),grow:any(2),hang:any(3),roll:any(8),plantable:createNativeSpriteSeed(w).plantable(a,{field0:x,field4:y})};}"""
SURFACE=r"""async(R,C,G,[x,y])=>{const{createNativeAlpoEventSound}=await import('/petz/native-alpo-event-sound.js');const w=R.owners.world,a=w.global66a820,s=createNativeAlpoEventSound(w),p={field0:x,field4:y};return{at:s.areaVirtual(a,a.field0,0xb4,p),adjective:s.areaVirtual(a,a.field0,0xb8,p),mode:a.fielddd4??null};}"""

class Player:
 """One page with a running game, and what a player does in it."""
 def __init__(self,context,origin,runtime):
  self.page,self.errors,self.poll,self.tick=start(context,origin,runtime);assert ('worker'if application_worker(self.page)else'main')==runtime
 def wait(self,n):self.poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',self.tick()+n,timeout=600)
 def state(self):return native(self.page,STATE)
 def to_page(self,x,y):
  t=self.state()['transform'];return t['left']+x*t['sx'],t['top']+y*t['sy']
 def move(self,x,y,steps=8):self.page.mouse.move(*self.to_page(x,y),steps=steps);self.wait(2)
 def drop(self,x,y):self.move(x,y);self.page.mouse.up();self.wait(10)
 def throw(self,x,y,dx,dy):
  """Released while the cursor still moves: one cursor step each update, the last one with the release."""
  self.move(x,y,6)
  for i in range(1,4):self.page.mouse.move(*self.to_page(x+dx*i,y+dy*i),steps=1);self.wait(1)
  self.page.mouse.move(*self.to_page(x+dx*4,y+dy*4),steps=1);self.page.mouse.up()
 def toy(self,token):
  found=[x for x in self.state()['toys']if x['token']==token];return found[0]if found else None
 def here(self,name=None):return [x for x in self.state()['toys']if x['inArea']and(name is None or x['module']=='Toyz/'+name+'.toy')]
 def of_room(self):
  """The modules of the toys the room hosts, or that a toy or pet of the room holds (a basket, a mouth)."""
  s=self.state();owners={x['own']for x in[*s['toys'],*s['pets']]if x['inArea']and x['own']};return sorted({x['module']for x in s['toys']if x['inArea']or x['host']in owners})
 def rest(self,token,limit=400):
  """The toy lies still for 20 updates."""
  until=self.tick()+limit;last=None;since=self.tick()
  while self.tick()<until:
   now=self.toy(token);assert now and now['inArea']and not now['held'],now
   if now['rect']!=last:last=now['rect'];since=self.tick()
   elif self.tick()-since>=20:return now
   self.wait(4)
  raise AssertionError({'toy never rests':self.toy(token)})
 def pickup(self,token,points=((.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3))):
  l,t,r,b=self.toy(token)['rect']
  for fx,fy in points:
   self.move(l+(r-l)*fx,t+(b-t)*fy);self.page.mouse.down();self.wait(3)
   if self.toy(token)['held']:return
   self.page.mouse.up();self.wait(3)
  raise AssertionError({'pickup':self.toy(token)})
 def case_row(self,name):
  page,move,wait=self.page,self.move,self.wait;row=native(page,CASE_ROW,name)
  for _ in range(6):
   if row:return row
   nav=native(page,NAV,name);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
   for _ in range(6):
    nav=native(page,NAV,name);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
    desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
    move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
    if native(page,CASE_ROW,name):break
   page.mouse.up();wait(5);row=native(page,CASE_ROW,name)
  if row:return row
  raise AssertionError({'case':native(page,NAV,name)})
 def from_case(self,name):
  """A press on the toy's Case row: the new toy is in the hand."""
  before={x['token']for x in self.state()['toys']};row=self.case_row(name);self.move(row['x'],row['y']);self.page.mouse.down();self.wait(3)
  made=[x for x in self.state()['toys']if x['token']not in before and x['module']=='Toyz/'+name+'.toy'and x['held']];assert len(made)==1,{'name':name,'made':made}
  return made[0]['token']
 def clear_case(self):
  """Toys of the room that lie over the Case's scroll bar (a first-fill bowl there takes the press meant for the knob) are put aside."""
  case=native(self.page,CASE_STATE)['rect'];case=[case[0],case[3]-50,case[2],case[3]];l,t,r,b=self.state()['client'];moved=0
  for x in self.state()['toys']:
   if x['inArea']and not x['held']and x['rect'][0]<case[2]and x['rect'][2]>case[0]and x['rect'][1]<case[3]and x['rect'][3]>case[1]:
    try:self.pickup(x['token'],((.5,.5),(.8,.5),(.2,.5),(.5,.8),(.5,.2),(.8,.8),(.2,.2)))
    except AssertionError:continue # it lies under the Case: the Case takes the press, and its knob too
    self.drop(r-90-moved*110,b-50);moved+=1
  return moved
 def into_case(self,token):
  self.pickup(token);self.move(*native(self.page,CASE_DROP));assert self.toy(token)['held'];self.page.mouse.up();self.wait(20)
 def go(self,destination):
  current=native(self.page,AREA)
  if current==destination:return None
  return travel(self.page,self.poll,self.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,destination)
 def go_custom(self,name):
  page,poll=self.page,self.poll;current=native(page,AREA)
  if current==name:return
  press(page,poll,self.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4)
  poll("()=>document.querySelector('[data-native-track-popup=true]')!==null");page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
  poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null");page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{name}")').click()
  poll("()=>document.querySelector('[data-native-track-popup=true]')===null");arrive(page,poll,self.tick,name);self.wait(25)
 def dialog(self,n):
  self.poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null");return self.page.locator(f'[data-native-dialog-id="{n}"]')
 def editor_menu(self,d,top,row):
  d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()
 def unlock_toys(self):
  page,poll=self.page,self.poll;menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
  poll(busy);panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock Supported Toys',exact=True).click();poll(busy)
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
 def save_playscene(self,name,pages=()):
  """In the Editor: Advanced on, each (Goto row, dialog, control) ticked, a description, the name, Save."""
  page=self.page;self.go('Editor');d=self.dialog(252);self.editor_menu(d,'Advanced','Advanced Options On');self.poll("()=>document.querySelector('[data-native-dialog-id=\"252\"] [role=menu]')===null")
  for row,number,control in pages:self.editor_menu(d,'Goto',row);d=self.dialog(number);d.locator(f'[data-native-control-id="{control}"]').click()
  self.editor_menu(d,'Goto','Write About Your Playscene');d=self.dialog(271);d.locator('[data-native-control-id="1269"]').fill('A meadow for toys.');d.locator('[data-native-control-id="1211"]').fill('Tester')
  d.locator('[data-native-control-id="10001"]').click();d=self.dialog(272);d.locator('[data-native-control-id="1269"]').fill(name);d.locator('[data-native-control-id="10001"]').click()
  alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=120000);assert f"Your playscene '{name}' has been saved." in alert.inner_text(),alert.inner_text()
  alert.get_by_role('button',name='OK').click();alert.wait_for(state='detached',timeout=60000);self.dialog(252);self.wait(20)

def run(browser,origin,runtime,out,watch):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime};page=None
 def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
 try:
  g=Player(context,origin,runtime);page,errors,tick,wait=g.page,g.errors,g.tick,g.wait
  state,move,drop,throw,toy,here,rest,pickup,from_case=g.state,g.move,g.drop,g.throw,g.toy,g.here,g.rest,g.pickup,g.from_case
  # What the check needs: Case rows and a custom playscene.
  g.unlock_toys();g.save_playscene(SCENE,[('Roll',261,1234),('Grow',262,1254)]);progress('playscene-saved',name=SCENE)

  g.go_custom(SCENE);assert state()['roster']==0 and here()==[],state()
  l,t,r,b=state()['client'];floor=(l+r)//2,b-120
  # From the Case to the floor.
  ball=from_case('Tennis Ball');drop(*floor);landed=rest(ball);result['dropped']=landed;progress('dropped',toy=landed)
  # The room's answer for the release sound, as the original gives it for an Editor room.
  result['surface']=native(page,SURFACE,list(floor));assert result['surface']=={'at':0,'adjective':3,'mode':22},result['surface'];progress('surface-answer',**result['surface'])
  # Picked up again, carried, put down.
  pickup(ball);move(floor[0]-200,floor[1]-150,10);carried=toy(ball);assert carried['held']and carried['rect']!=landed['rect'],carried
  drop(floor[0]-200,floor[1]-40);put=rest(ball);result['carried']={'held':carried['rect'],'down':put['rect']};progress('carried',**result['carried'])
  # Thrown: released while the cursor moves.
  released=floor[0]-250+240
  for attempt in range(3): # a release that falls between two updates carries no speed: the ball is thrown again
   pickup(ball);throw(floor[0]-250,floor[1]-200,60,-10);wait(2);flying=toy(ball);assert not flying['held'],flying;path=[flying['rect']]
   for _ in range(6):wait(3);path.append(toy(ball)['rect'])
   if len({tuple(p)for p in path})>=3:break
   rest(ball)
  thrown=rest(ball);result['thrown']={'path':path,'rest':thrown['rect']};assert len({tuple(p)for p in path})>=3 and centre(thrown['rect'])[0]>released+40,result['thrown'];progress('thrown',**result['thrown'])
  # Into the Case and out again.
  g.into_case(ball);assert here('Tennis Ball')==[],here();progress('in-the-case')
  ball=from_case('Tennis Ball');drop(floor[0]+150,floor[1]);result['again']=rest(ball);progress('out-again',toy=result['again'])
  # Other kinds of toy.
  result['others']=[]
  for i,name in enumerate(TOYS):
   token=from_case(name);drop(l+360+i*180,b-90);wait(20);down=toy(token);assert down and down['inArea']and not down['held'],down;result['others'].append(down);progress('put-down',toy=down)
  # A seed: its box comes from the Case, a seed is taken out of the box and released over the floor. The author ticked
  # Roll and Grow: the release asks the room whether a seed may root at that point.
  result['regions']=native(page,REGIONS,[l+450,b-230]);assert result['regions']=={'dig':0,'grow':1,'hang':0,'roll':1,'plantable':1},result['regions'];progress('regions',**result['regions'])
  from_case('Sunflower Seeds');drop(l+330,b-230);wait(10);loose=[x for x in state()['toys']if x.get('seed')and x['module']=='Toyz/Sunflower Seeds.toy'and not x['inArea']];assert loose,state()['toys']
  seed=loose[-1]['token'];pickup(seed);drop(l+450,b-230);wait(20);planted=toy(seed);assert planted['inArea']and not planted['held']and planted['seed']==1,planted
  result['seed']=planted;progress('seed-released',toy=planted)
  page.screenshot(path=str(out/f'custom-scene-toys-{runtime}-toys.png'))

  # A pet comes along.
  g.go('Adoption Center');wait(20);adopt(page,g.poll,tick,'Calico',names()['adopted'],'Tester');wait(30)
  g.go_custom(SCENE);wait(20);pets=[p for p in state()['pets']if p['inArea']];assert len(pets)==1,state()['pets'];pet=pets[0]['token']
  assert {x['module']for x in here()}=={'Toyz/Tennis Ball.toy','Toyz/Sunflower Seeds.toy',*['Toyz/'+n+'.toy'for n in TOYS]},here()
  seen=[];states=[];goals=[];until=tick()+watch;throws=0
  def look():
   now=next(p for p in state()['pets']if p['token']==pet);assert now['inArea'],now
   if not seen or seen[-1]!=now['rect']:seen.append(now['rect'])
   if not states or states[-1]!=now['state']:states.append(now['state'])
   for goal in now['goals']:
    if goal not in goals:goals.append(goal)
   return now
  while tick()<until:
   look();wait(10)
   if tick()>until-watch+150*(throws+1)and throws<4:
    # The ball is thrown towards the pet.
    now=look();current=toy(ball)
    if current and current['inArea']and not current['held']:
     try:pickup(ball)
     except AssertionError:continue # the pet has it
     px,py=centre(now['rect']);sx,sy=centre(toy(ball)['rect']);throw(sx,sy-150,(px-sx)/8,0);wait(5)
    throws+=1
  result['pet']={'positions':len(seen),'first':seen[0],'last':seen[-1],'states':states,'goals':goals,'throws':throws}
  # It walked, and at least one of its goals was about a toy of the playscene.
  assert len(seen)>=10 and any(str(target).startswith('Toyz/')for _,target in goals),result['pet'];progress('pet-watched',**result['pet'])
  page.screenshot(path=str(out/f'custom-scene-toys-{runtime}-pet.png'))
  # Close and open again: the toys are still the playscene's.
  # The toys of the room (a pet may carry one or have put it into the basket: then the room is not its host).
  page.mouse.up();wait(40);mine={'Toyz/Tennis Ball.toy',*['Toyz/'+n+'.toy'for n in TOYS]};result['atClose']=g.of_room();assert mine<=set(result['atClose']),result['atClose']
  result['closed']=close_game(page,errors);assert not errors,errors;page.close()
  g=Player(context,origin,runtime);page,errors=g.page,g.errors;result['startedIn']=native(page,AREA);g.go_custom(SCENE);g.wait(20)
  # Every toy the player brought came back with the playscene.
  result['reopened']=g.of_room();assert mine<=set(result['reopened']),{'before':result['atClose'],'after':result['reopened']}
  g.wait(40);assert not errors,errors;progress('reopened',toys=result['reopened'])
  return result
 except Exception:
  if page:
   try:print(json.dumps({'stage':'custom-scene-toys-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':native(page,STATE)}),flush=True);page.screenshot(path=str(out/f'custom-scene-toys-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def serve():
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--watch',type=int,default=900);parser.add_argument('--out',type=Path,default=ROOT/'local/custom-scene-stops/toys');args=parser.parse_args()
 out=args.out;out.mkdir(parents=True,exist_ok=True);server=serve()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,args.watch)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
 (out/f'custom-scene-toys-{args.runtime}.json').write_text(json.dumps(result,indent=1))
 print(json.dumps({'stage':'custom-scene-toys-accepted','runtime':args.runtime,'pet':result['pet'],'reopened':result['reopened']}),flush=True)
if __name__=='__main__':main()
