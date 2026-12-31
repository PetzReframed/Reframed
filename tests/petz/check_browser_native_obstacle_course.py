"""Real page obstacle course: the AsianTemple monkey's mini-game, played with the real pet.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_obstacle_course --runtime worker [--reload-outcome] [--wait-ticks N]

Uses the isolated candidate from tests.petz.prepare_native_obstacle_course_candidate;
original saves and published assets remain unchanged. The player wakes the
monkey with a real press, then presses the selector's obstacle buttons with
the real mouse (the original 585080 RunClicks), one obstacle at a time
(590240 ignores a press while an obstacle runs), pressing again while 585080's
local-clock gate refuses a press. The pet's goals, plans,
ledges, positions and actions are never assigned; the player helps only as
a player can, carrying the pet with the right button on its scruff: through
the two inner slalom gates, onto each quarter of the bridge and off it, and
onto the table for 16 local-clock seconds and off it. The hoop is left to
the pet's own hoop goal. If an obstacle is not passed within --wait-ticks,
the player quits through the selector's corner (585650). Native statistics
are then saved, and --reload-outcome checks them after a reload.
"""
from tests.petz.native_manual_save import save_petz
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,PET,built_cat, IS_CAT,SNAPSHOT,travel
from tests.petz.check_browser_native_wild_west_populated import close
from tests.petz.check_browser_native_kitchen_interaction import POINT,centre
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.native_application_context import native,application_worker
from tests.petz.prepare_native_obstacle_course_candidate import served
from tests.petz.check_browser_native_scarab_crunch import CASE_STATE,READ_GAME_SAVED,overlaps
from tests.petz.check_browser_native_prairie_dog import SCRUFF

CAT_FILE=None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
MONKEY=[454,265,565,372]  # AsianTemple RunClicks 10002120: CheckForMiniGameStart rectangle
SELECTOR=[0,0,166,108]  # OC_Selector_Bkgd frame 0 at (0,0) (5856d0)
QUIT=[8,10,75,100]  # Selector RunClicks 585650
NAMES=['bridge','slalom','table','hoop']
ORDER=[1,0,2,3]  # slalom, bridge, table, hoop
INSTALL="""async(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,old=w.dispatchWorldSpriteUpdateTask;
 const o=G.obstacleObservation={history:[],games:[],owned:[],last:null,pet:[]};
 G.storage=await import('/petz/native-actor-storage.js');
 const pets=()=>m.actors.slice(0,m.actorCount).filter(a=>a&&""" + IS_CAT + """(a));
 const rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const stats=s=>{const b=h.bytes(s.field4b64,0x5bc44,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};
 const roots={0x5bf8d8:'bridge',0x5c2134:'slalom',0x5c1a88:'table',0x5c1718:'hoop'};
 const ledgeOf=p=>{const{nativeActorRecordViews}=G.storage;nativeActorRecordViews(h,p).pointers.add(0x367c);return p.execution.field367c;};
 // The Area's ledges that a stool toy registered (its +3c68 and +3c6c): a won game's prize can be a stool.
 const stoolLedges=()=>{const raw=area.field658,ledges=new Set();for(let i=0;i<area.field65c;i++){const p=h.readPointer(raw,i*4);if(p)ledges.add(h.token(p));}
  let count=0;for(const a of m.actors.slice(0,m.actorCount)){const t=a?.execution?.field0?.module?.container;if(typeof t!=='string'||!t.endsWith('Stool.toy'))continue;
   for(const key of['field3c68','field3c6c']){const b=a.execution[key];if(b&&ledges.has(h.token(b)))count++;}}
  return count;};
 o.read=()=>{const controller=area.field9d4,game=controller?.field4,all=pets(),p=all[0],s=p?.execution;let active=null;
  if(game){const g=game.execution,sel=g.field4280?.execution,obstacle=g.field4288,kind=obstacle?roots[obstacle.execution.field0?.address]??'other':null,os=obstacle?.execution;
   const buttons=sel?[0,1,2,3].map(i=>{const b=sel['field'+(0x3c64+i*4).toString(16)]?.execution;return b?{rect:rect(b),shown:b.flag3c78&255}:null;}):[];
   const ledge=kind==='bridge'?os.field3c64:kind==='table'?os.field3c68:null;
   active={token:h.token(game),state:g.field3c6c,passed:g.field4298,selector:sel?{rect:rect(sel),shown:sel.flag3c78&255}:null,buttons,obstacle:kind,obstacleRect:os?rect(os):null,onObstacle:!!(ledge&&p&&ledgeOf(p)===ledge),
    gates:kind==='slalom'?[0,1,2,3].map(i=>os['flag'+(0x3c7c+i).toString(16)]&255):kind==='bridge'?[0,1,2,3].map(i=>os['flag'+(0x3c70+i).toString(16)]&255):null};
   if(o.ownedToken!==h.token(game)&&g.field4280&&g.field4284){o.ownedToken=h.token(game);o.owned=[game,g.field4280,g.field4284,...[0,1,2,3].map(i=>sel['field'+(0x3c64+i*4).toString(16)]),g.field4278];o.games.push(o.owned);}
   if(obstacle&&!o.owned.includes(obstacle)){o.owned.push(obstacle);if(kind==='slalom')for(let i=0;i<3;i++)o.owned.push(os['field'+(0x3c68+i*4).toString(16)]);}}
  const monkey=area.field21c?.execution;
  const row={tick:R.snapshot().tick,controller:controller?{active:controller.flag14,type:controller.field8,child:game?h.token(game):0}:null,game:active,pets:all.length,sleeping:monkey?monkey.flag3c60:null,ledges:area.field65c,stoolLedges:stoolLedges(),
   pet:s?{rect:rect(s),statistics:stats(s),inArea:h.token(s.field3b64)===h.token(area),action:s.field4b30,held:s.field3c38===w.global66a338}:null};
  if(active&&s){const last=o.pet.at(-1),sample={tick:row.tick,obstacle:active.obstacle,action:s.field4b30,on:active.onObstacle,centre:[(row.pet.rect[0]+row.pet.rect[2])>>1,(row.pet.rect[1]+row.pet.rect[3])>>1]};if(!last||last.action!==sample.action||last.on!==sample.on||last.obstacle!==sample.obstacle)o.pet.push(sample);}
  const signature=JSON.stringify([row.controller,active?.state,active?.passed,active?.obstacle,active?.gates,active?.onObstacle]);if(signature!==o.last){o.history.push(row);o.last=signature;}return row;
 };
 w.dispatchWorldSpriteUpdateTask=function*(...args){const current=area.field9d4?.field4,relevant=current&&args[0]&&h.token(current)===h.token(args[0]);if(relevant)o.read();let result;try{result=yield*old.apply(this,args);}catch(error){const a=args[0],s=a?.execution,t=s?.field0;o.failure={root:t?.address??t?.rva,module:t?.module?.container,phase:args[2],stack:String(error.stack??error)};throw error;}if(relevant)o.read();return result;};
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=old;};
 o.geometry=()=>{const game=area.field9d4?.field4,ob=game?.execution.field4288;if(!ob)return null;const s=ob.execution,kind=roots[s.field0?.address],r=o=>[0,4,8,12].map(n=>s['field'+(o+n).toString(16)]);
  return{kind,rect:rect(s),quarters:kind==='bridge'?[0,1,2,3].map(i=>r(0x3c74+i*16)):null,gates:kind==='slalom'?[0,1,2,3].map(i=>r(0x3c80+i*16)):null,poles:kind==='slalom'?[0,1,2].map(i=>rect(s['field'+(0x3c68+i*4).toString(16)].execution)):null};};
 o.retired=()=>o.games.flat().map(a=>{try{h.bytes(a);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}});
 return o.read();
}"""
READ='(R,C,G)=>G.obstacleObservation.read()'
class GrabMissed(Exception):pass
SAVED=READ_GAME_SAVED.replace('0x5bc64','0x5bc44')

def run(browser,origin,args):
 original=Path(CAT_FILE).read_bytes();before=hashlib.sha256(original).hexdigest();context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page,errors,poll,tick=start(context,origin,args.runtime)
  page.locator('input[type=file]').set_input_files({'name':Path(CAT_FILE).name,'mimeType':'application/octet-stream','buffer':original})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
  close(page,poll);assert not errors,errors;page.close()
  page,errors,_,tick=start(context,origin,args.runtime)
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
  assert ('worker' if application_worker(page) else 'main')==args.runtime
  def poll(expression,arg=None,timeout=300):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    snapshot=page.evaluate(SNAPSHOT)
    if snapshot['error'] or errors:raise RuntimeError(snapshot['error'] or '\n'.join(errors))
    notice=page.get_by_role('alertdialog').filter(has_text='Click on the monkey to play the mini-game.')
    if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out waiting for '+expression)
  def ticks(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def read():poll('()=>true');return native(page,READ)
  def wait(predicate,label,max_ticks=1500):
   begin=tick();until=time.monotonic()+900;state=None
   while time.monotonic()<until:
    state=read()
    if predicate(state):return state
    if tick()-begin>max_ticks:return None
    page.wait_for_timeout(100)
   raise AssertionError({'waiting':label,'last':state})
  def need(predicate,label,max_ticks=1500):
   state=wait(predicate,label,max_ticks)
   if state is None:raise AssertionError({'waiting':label,'last':read()})
   return state
  def click(point):
   p=native(page,POINT,point);page.mouse.move(p['x'],p['y']);page.mouse.down();ticks(2);page.mouse.up()
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
  _,admission,_=admit_native_case_pet_out(page,poll)
  travel(page,poll,tick,'global66ab54',0x3ca4,'AsianTemple')
  pets=native(page,PET);assert len(pets)==1 and pets[0]['inCurrentArea'],pets
  # Keep the Case off the monkey and the selector: drag it by its real handle to the bottom right when it covers them.
  case_after=native(page,CASE_STATE)
  for _ in range(3):
   if not (overlaps(case_after['rect'],MONKEY) or overlaps(case_after['rect'],SELECTOR)):break
   handle=native(page,POINT,centre(case_after['handle']))
   page.mouse.move(handle['x'],handle['y']);page.mouse.down();ticks(3)
   w,hgt=case_after['rect'][2]-case_after['rect'][0],case_after['rect'][3]-case_after['rect'][1]
   target=native(page,POINT,[1024-12-w,768-12-hgt]);corner=native(page,POINT,case_after['rect'][:2])
   dx,dy=target['x']-corner['x'],target['y']-corner['y']
   for step in range(1,11):
    page.mouse.move(handle['x']+dx*step/10,handle['y']+dy*step/10);ticks(2)
   page.mouse.up();ticks(3);case_after=native(page,CASE_STATE)
  assert not overlaps(case_after['rect'],MONKEY) and not overlaps(case_after['rect'],SELECTOR),case_after
  first=native(page,INSTALL);assert first['controller'] and not first['controller']['active'] and first['sleeping']==1,first
  print(json.dumps({'stage':'obstacle-course-ready','runtime':args.runtime,'admission':admission,'case':case_after,'state':first}),flush=True)
  press=centre(MONKEY)
  # 4adb70 counts the pets in the Area: wait for exactly one, on screen, away from the press point.
  need(lambda s:s['game'] is None and s['pets']==1 and s['pet']['inArea'] and s['pet']['rect'][0]>=0 and s['pet']['rect'][2]<=1024 and not (s['pet']['rect'][0]<=press[0]<s['pet']['rect'][2] and s['pet']['rect'][1]<=press[1]<s['pet']['rect'][3]),'one visible pet away from the monkey',6000)
  click(press)
  started=need(lambda s:s['game'] is not None and s['sleeping']==0,'actual monkey press starts the controller',60)
  assert started['controller']['type']==1 and started['controller']['active'],started
  shown=need(lambda s:s['game'] is None or (s['game']['state']==1 and s['game']['selector']['shown']),'the monkey wakes and the selector shows',600)
  assert shown['game'] is not None,shown
  assert shown['game']['selector']['rect']==SELECTOR and all(b['shown'] for b in shown['game']['buttons']),shown
  assert shown['ledges']==0 and shown['game']['passed']==0,shown
  page.screenshot(path=f'local/mini-game-obstacle/obstacle-{args.runtime}-selector.png')
  print(json.dumps({'stage':'obstacle-course-started','state':shown}),flush=True)
  tries=[];grab={'pointer':None}
  def held():s=read();return bool(s['pet'] and s['pet']['held'])
  def pick_up():
   for attempt in range(60):
    point=native(page,SCRUFF)
    if point and not point.get('missing'):
     page.mouse.move(point['x'],point['y']);page.mouse.down(button='right');ticks(2)
     if held():grab['pointer']=point;return read()
     page.mouse.up(button='right')
    ticks(2)
   raise GrabMissed(read())
  # Move the held pet so its centre (+34) goes to (x, y) in small pointer steps.
  def carry(x,y):
   for _ in range(6):
    current=read();assert current['pet']['held'],current
    mid=centre(current['pet']['rect']);a=native(page,POINT,mid);b=native(page,POINT,[x,y])
    pointer={'x':grab['pointer']['x']+b['x']-a['x'],'y':grab['pointer']['y']+b['y']-a['y']}
    page.mouse.move(pointer['x'],pointer['y'],steps=6);grab['pointer']=pointer;ticks(3)
    mid=centre(read()['pet']['rect'])
    if abs(mid[0]-x)<=6 and abs(mid[1]-y)<=6:return mid
   return centre(read()['pet']['rect'])
  def drop():page.mouse.up(button='right');ticks(6)
  def lifted_to(x,y):
   if not held():pick_up()
   return carry(x,y)
  def geometry():return native(page,'(R,C,G)=>G.obstacleObservation.geometry()')
  def gone(passed):return lambda x:x['game'] is None or x['game']['passed']>passed or x['game']['state'] in(6,7)
  # The player's help, with the real mouse (right button on the pet's scruff):
  # slalom: lift the pet over the first inner gate, lower it in, slide it into the second;
  # bridge: set the pet down on each quarter of the deck in turn, then on the floor;
  # table: set it down on the table, leave it 16 local-clock seconds (putting it back if it
  # jumps off), then set it on the floor; hoop: nothing (the pet's own hoop goal).
  def help_slalom(g,passed):
   gates=g['gates'];top=gates[1][1];lifted_to(centre(gates[1])[0],top-120);carry(*centre(gates[1]));ticks(6);carry(*centre(gates[2]));ticks(6)
   wait(gone(passed),'slalom',40);drop()
  def help_bridge(g,passed):
   for i,q in enumerate(g['quarters']):
    for attempt in range(6):
     s=read()
     if s['game'] is None or s['game']['passed']>passed or s['game']['gates'][i]:break
     lifted_to((q[0]+q[2])//2,q[3]-60);drop();ticks(10)
   lifted_to(g['rect'][0]-120,g['rect'][3]+60);drop()
  def help_table(g,passed):
   r=g['rect'];deadline=time.monotonic()+60
   lifted_to((r[0]+r[2])//2,r[1]-40);drop();on_since=None
   while time.monotonic()<deadline:
    s=read()
    if s['game'] is None or s['game']['passed']>passed or s['game']['state'] in(6,7):return
    if s['game']['onObstacle']:
     on_since=on_since or time.monotonic()
     if time.monotonic()-on_since>=17:break
    else:
     on_since=None;lifted_to((r[0]+r[2])//2,r[1]-40);drop()
    page.wait_for_timeout(250)
   lifted_to(r[0]-120,r[3]+60);drop()
  helpers={'slalom':help_slalom,'bridge':help_bridge,'table':help_table}
  for index in ORDER:
   s=read()
   if s['game'] is None or s['game']['state'] not in(1,3,4,5):break
   if s['game']['state']==5:s=need(lambda x:x['game'] is None or x['game']['state'] in(4,6,7),'the grin after a pass',300)
   if s['game'] is None or s['game']['state'] not in(1,4):break
   button=s['game']['buttons'][index]
   if not button['shown']:continue
   # 585080 takes a button press only once a local-clock second has passed since the buttons' Init, comparing the
   # seconds within the minute (a press just after the minute turns waits until that second comes round again), and at
   # most one press per local-clock second: the player presses again until the obstacle comes, for a minute and more.
   made=lambda x:x['game'] is None or x['game']['obstacle']==NAMES[index] or x['game']['state'] in(6,7)
   for _ in range(30):
    ticks(25);click(centre(button['rect']))
    chosen=wait(made,'the press makes the obstacle',40)
    if chosen:break
   else:raise AssertionError({'waiting':'the press makes the obstacle','last':read()})
   if chosen['game'] is None or chosen['game']['state'] in(6,7):break
   page.screenshot(path=f'local/mini-game-obstacle/obstacle-{args.runtime}-{NAMES[index]}.png')
   passed_before=chosen['game']['passed'];g=geometry()
   helped=None
   if NAMES[index] in helpers and not args.no_help:
    try:helpers[NAMES[index]](g,passed_before);helped='done'
    except GrabMissed as missed:helped={'petOutOfReach':missed.args[0]}  # the pet walked where the player cannot pick it up
   if held():drop()
   ended=wait(gone(passed_before),'the pet passes '+NAMES[index],args.wait_ticks)
   result='passed' if ended and ended['game'] and ended['game']['passed']>passed_before else 'ended' if ended else 'timeout'
   samples=native(page,'(R,C,G)=>G.obstacleObservation.pet.slice(-12)')
   tries.append({'obstacle':NAMES[index],'result':result,'help':helped,'tick':tick(),'geometry':g,'petSamples':samples})
   print(json.dumps({'stage':'obstacle-course-try',**tries[-1]}),flush=True)
   if result!='passed':break  # 590240: no other button is taken while an obstacle runs
  s=read();quit_pressed=False
  if s['game'] is not None and s['game']['state'] not in(6,7):
   # The player gives up: a press in the selector's corner (585650) loses.
   click(centre(QUIT));quit_pressed=True
   lost=need(lambda x:x['game'] is None or x['game']['state']==7,'the corner press loses',60)
   assert lost['game'] is None or lost['game']['state']==7,lost
  need(lambda x:x['game'] is None,'game complete',1200)
  history=native(page,'(R,C,G)=>G.obstacleObservation.history')
  rows=[r for r in history if r['game'] and r['game']['token']==started['controller']['child']];states=[];[states.append(r['game']['state']) for r in rows if not states or states[-1]!=r['game']['state']]
  won=6 in states;lost=7 in states;assert won!=lost,states
  ticks(4);complete=read();retired=native(page,'(R,C,G)=>G.obstacleObservation.retired()')
  assert complete['controller']['child']==0 and not complete['controller']['active'],complete
  assert retired and all(retired),retired
  # The course's bridge and table ledges are gone. A won game's prize (MiniGame::GivePrize 593b70, a random toy of
  # the species' list) can be a stool, whose two ledges stay in the Area with it.
  assert complete['sleeping']==1 and complete['ledges']==complete['stoolLedges'],complete
  prior=first['pet']['statistics'];after=complete['pet']['statistics']
  assert after['played']==prior['played']+1 and after['wins']==prior['wins']+(1 if won else 0),(prior,after)
  result={'won':won,'states':states,'tries':tries,'quit':quit_pressed,'passed':max([r['game']['passed'] for r in rows] or [0]),'complete':complete,'retiredOwners':len(retired)}
  print(json.dumps({'stage':'obstacle-course-complete',**result}),flush=True)
  native(page,'(R,C,G)=>G.obstacleObservation.restore()')
  page.screenshot(path=f'local/mini-game-obstacle/obstacle-{args.runtime}-complete.png')
  persistence=None
  if args.reload_outcome:
   expected=complete['pet']['statistics']
   save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 1 pet in this browser\\.$/.test(e.textContent))")
   saved=native(page,SAVED);assert saved['statistics']==expected,(saved,expected)
   persistence={'saved':saved}
   print(json.dumps({'stage':'obstacle-course-outcome-saved',**persistence}),flush=True)
  closed=close(page,poll);assert not errors,errors
  if args.reload_outcome:
   page.close();page,errors,_,tick=start(context,origin,args.runtime)
   page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
   fresh_saved=native(page,SAVED);assert fresh_saved['statistics']==expected,(fresh_saved,expected)
   persistence.update(freshSaved=fresh_saved,relaunchedArea=native(page,AREA))
   persistence['freshClosed']=close(page,poll)
   print(json.dumps({'stage':'obstacle-course-outcome-reloaded',**persistence}),flush=True)
  assert not errors,errors;assert before==hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
  print(json.dumps({'stage':'obstacle-course-accepted','runtime':args.runtime,'won':won,'closed':closed,'persistence':persistence,'originalPetSha256':before}),flush=True)
 except Exception:
  if 'page' in locals():
   try:print(json.dumps({'stage':'obstacle-course-failure','errors':errors,'snapshot':page.evaluate(SNAPSHOT)}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'obstacle-course-failure-capture','error':str(capture)}),flush=True)
   try:print(json.dumps({'stage':'obstacle-course-native-failure','observation':native(page,'(R,C,G)=>({history:G.obstacleObservation?.history??null,failure:G.obstacleObservation?.failure??null,pet:G.obstacleObservation?.pet??null})')}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'obstacle-course-native-capture-error','error':str(capture)}),flush=True)
   try:page.screenshot(path=f'local/mini-game-obstacle/obstacle-{args.runtime}-failure.png')
   except Exception:pass
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--bundle',type=Path,help='a prepared bundle folder; default: the shared bundle once it carries this packet')
 parser.add_argument('--reload-outcome',action='store_true',help='Save, close and relaunch; verify the statistics');parser.add_argument('--wait-ticks',type=int,default=1200,help='Ticks to wait for the pet at each obstacle');parser.add_argument('--no-help',action='store_true',help='Leave every obstacle to the pet')
 parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'local'/'obstacle-course',help='folder for the cat built for the run')
 args=parser.parse_args();args.bundle=args.bundle or served()[0];global CAT_FILE;CAT_FILE=built_cat(args.out)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=args.bundle)
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json') as r:manifest=json.load(r)
  assert manifest==json.loads((args.bundle/'manifest.json').read_text(encoding='utf8'))
  print(json.dumps({'stage':'obstacle-course-candidate','bundle':str(args.bundle),'manifestSha256':hashlib.sha256((args.bundle/'manifest.json').read_bytes()).hexdigest()}),flush=True)
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
