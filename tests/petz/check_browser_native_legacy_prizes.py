"""Legacy toy prizes (port addition) through the real MiniGame::GivePrize in Arabia.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_legacy_prizes --runtime worker

Production page, own ephemeral server, isolated browser profile. The test
male cat built for the run is imported and admitted from the Case, the Case is dragged off the
vases and a real vase press starts Scarab Crunch. While the game runs, the
real GivePrize body (593b70) of the live game actor is called once per chosen
legacy prize with one forced raw CRT rand value, index*4, which selects that
legacy row from the game's own prize vector (filled by the real common Init).
Sound, Host::InitFillToyz loading/admission at (500,550) and the puff smoke are
the game's own. The round then ends without play. Each prize is checked in the
room with its film, dropped into the Case by hand, taken out again from its
Case row, and must come back after an abrupt page reload; Close ends with
every native owner at zero.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,BUTTON,PET,built_cat, IS_CAT,SNAPSHOT,travel
from tests.petz.check_browser_native_wild_west_populated import close
from tests.petz.check_browser_native_kitchen_interaction import POINT,centre
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_garden import CASE_ROW
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_scarab_crunch import CASE_STATE,VASES,overlaps
from tests.petz.check_browser_native_surprise_lid_case import CASE_DROP
ROOT=Path(__file__).parents[2]
CAT_FILE=None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out

GIVE=r"""async(R,C,G,name)=>{
 const[{createNativeMiniGamePrize},{createNativeDownloadLoading},{NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES}]=await Promise.all([import('/petz/native-mini-game-prize.js'),import('/petz/native-download-loading.js'),import('/petz/native-mini-game-initialization.js')]);
 const{world:w,heap:h}=R.owners,area=w.global66a820,game=area.field9d4?.field4;if(!game)throw Error('No running MiniGame');
 const s=game.execution,text=p=>{const b=h.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));},vector=Array.from({length:s.field4270},(_,i)=>text(h.readPointer(s.field426c,i*4))),index=vector.indexOf(name);
 if(index<0||index<vector.length-NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES.length)throw Error('No legacy prize row '+name);
 const oldRandom=w.nextRandom,oldLoad=w.loadNativeHostToyDownload,loads=[];let draws=0;
 // Only GivePrize's own first draw is forced; the toy constructor's draws (Menorah's eight properties and so on) stay native.
 w.nextRandom=function(...a){if(draws++===0)return index*4;return oldRandom.apply(this,a);};
 w.loadNativeHostToyDownload=function(...a){const actor=oldLoad?oldLoad.apply(this,a):createNativeDownloadLoading(w,h).load(...a);loads.push({path:String.fromCharCode(...a[1]).split('\0')[0],selector:a[2],token:actor?h.token(actor):0});return actor;};
 try{createNativeMiniGamePrize(w).give(game);}finally{w.nextRandom=oldRandom;if(oldLoad===undefined)delete w.loadNativeHostToyDownload;else w.loadNativeHostToyDownload=oldLoad;}
 return{name,index,count:vector.length,draws,load:loads[0]??null,loads:loads.length,smokeVisible:s.field4278.execution.flag3c60};}"""
TOYS=r"""async(R,C,G,names)=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,tok=x=>x?h.token(x):0,modules=names.map(n=>'Toyz/'+n+'.toy');
 return m.actors.slice(0,m.actorCount).filter(a=>a&&modules.includes(a.execution.field0?.module?.container)).map(a=>{const s=a.execution;return{module:s.field0.module.container,kind:nativeFamilyRoomToyKind(s.field0),token:tok(a),id:s.field3694&65535,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),host:s.field3b64?.execution?(s.field3b64.execution.field0?.module?.container??('id '+(s.field3b64.execution.field3694&65535))):null,held:tok(s.field3c38)===tok(w.global66a338),saveable:!!s.flag366a};});}"""
PET_RECT=r"""R=>{const{world:w,heap:h,manager:m}=R.owners,p=m.actors.slice(0,m.actorCount).find(a=>a&&""" + IS_CAT + r"""(a)),s=p?.execution;return s&&h.token(s.field3b64)===h.token(w.global66a820)?[s.field140,s.field144,s.field148,s.field14c]:null;}"""
GAME=r"""R=>{const c=R.owners.world.global66a820.field9d4,g=c?.field4;return{controller:c?{active:c.flag14,type:c.field8}:null,state:g?g.execution.field3c6c:null};}"""

def run(browser,origin,args):
 names=args.names;original=Path(CAT_FILE).read_bytes();before=hashlib.sha256(original).hexdigest()
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':args.runtime,'names':names}
 try:
  page,errors,poll,tick=start(context,origin,args.runtime)
  page.locator('input[type=file]').set_input_files({'name':Path(CAT_FILE).name,'mimeType':'application/octet-stream','buffer':original})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=60000)
  close(page,poll);assert not errors,errors;page.close()
  page,errors,_,tick=start(context,origin,args.runtime)
  assert ('worker' if application_worker(page) else 'main')==args.runtime
  def poll(expression,arg=None,timeout=600):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    snapshot=page.evaluate(SNAPSHOT)
    if snapshot['error'] or errors:raise RuntimeError(snapshot['error'] or '\n'.join(errors))
    notice=page.get_by_role('alertdialog').filter(has_text='Click on the vase to play the mini-game.')
    if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out waiting for '+expression)
  def ticks(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def progress(stage,**data):print(json.dumps({'stage':stage,'runtime':args.runtime,**data}),flush=True)
  def move(x,y,steps=8):p=native(page,POINT,[x,y]);page.mouse.move(p['x'],p['y'],steps=steps);ticks(2)
  toys=lambda:native(page,TOYS,names)
  def find(token):
   rows=[r for r in toys() if r['token']==token];return rows[0] if rows else None
  aside=[0]
  def pickup(token):
   # All prizes land at the same point. A press can grab another prize lying on top, or take a seed out of a seed box
   # lying on top (the box stays where it is): what the hand took is set aside and the press goes on to the prize's
   # next point. Restarting at the first point instead took a new seed from the same box every round.
   for _ in range(4):
    l,t,r,b=find(token)['rect'];l,r=max(l,2),min(r,1022) # the cat can carry a prize to the room edge
    for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3),(.5,.2),(.2,.2),(.8,.2)]:
     move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();ticks(3)
     if find(token)['held']:return
     other=[x for x in toys() if x['held']]
     if other:move(880-90*(aside[0]%9),680);aside[0]+=1
     page.mouse.up();ticks(15 if other else 3)
   raise AssertionError({'pickup':find(token),'toys':toys()})
  def case_row(filename):
   row=native(page,CASE_ROW,filename)
   for attempt in range(12):
    if row:return row
    if attempt and attempt%3==0:ticks(150) # a visiting host standing on the Case's scroll knob takes the press
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();ticks(3)
    for _ in range(6):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);ticks(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();ticks(5);row=native(page,CASE_ROW,filename)
   raise AssertionError({'caseRow':filename,'nav':native(page,NAV,filename)})
  def open_inventory():
   if native(page,CASE)['size']!=1: #Case button 5 opens the inventory
    point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();ticks(2);page.mouse.up();ticks(10)
   assert native(page,CASE)['size']==1,native(page,CASE)
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
  _,admission,_=admit_native_case_pet(page,poll)
  progress('legacy-prizes-admitted',admission=admission,pet=native(page,PET))
  # Let the cat finish coming out of the Case into the Family Room before Go To.
  until=time.monotonic()+600
  while not(native(page,PET) and native(page,PET)[0]['inCurrentArea']):assert time.monotonic()<until,native(page,PET);ticks(5)
  travel(page,poll,tick,'global66ab54',0x3ca4,'Arabia')
  progress('legacy-prizes-arabia',pet=native(page,PET))
  # The admitted cat follows into Arabia; it can arrive a few updates after the scene.
  until=time.monotonic()+600
  while not native(page,PET_RECT):assert time.monotonic()<until,native(page,PET);ticks(5)
  # As in the Scarab Crunch check: the Case's default place covers the vases, so drag it by its handle.
  for _ in range(3):
   current=native(page,CASE_STATE);handle=native(page,POINT,centre(current['handle']))
   page.mouse.move(handle['x'],handle['y']);page.mouse.down();ticks(3);assert native(page,CASE_STATE)['held']
   target=native(page,POINT,[1024-12-(current['rect'][2]-current['rect'][0]),12]);corner=native(page,POINT,current['rect'][:2])
   dx,dy=target['x']-corner['x'],target['y']-corner['y']
   for step in range(1,11):page.mouse.move(handle['x']+dx*step/10,handle['y']+dy*step/10);ticks(2)
   page.mouse.up();ticks(3);case=native(page,CASE_STATE);assert not case['holder'],case
   if not overlaps(case['rect'],VASES):break
  assert not overlaps(case['rect'],VASES),case
  press=[110,440]
  # A visiting host also counts (4adb70): the original refuses with a message; press again after it leaves.
  until=time.monotonic()+1800;refusals=0
  while native(page,GAME)['state'] is None:
   assert time.monotonic()<until,{'game':native(page,GAME),'refusals':refusals}
   pet=native(page,PET_RECT)
   if not pet or pet[0]<=press[0]<pet[2] and pet[1]<=press[1]<pet[3]:ticks(5);continue
   refused=page.get_by_role('alertdialog').filter(has_text='You can only have one pet out to play a game')
   point=native(page,POINT,press);page.mouse.move(point['x'],point['y']);page.mouse.down();pressed=tick()
   for _ in range(200):
    if tick()>=pressed+2 or refused.count() and refused.is_visible():break
    page.wait_for_timeout(50)
   page.mouse.up()
   for _ in range(100):
    if refused.count() and refused.is_visible() or native(page,GAME)['state'] is not None:break
    page.wait_for_timeout(100)
   if refused.count() and refused.is_visible():
    refused.get_by_role('button',name='OK',exact=True).click();refusals+=1;move(1000,740);ticks(200)
  result['hostRefusals']=refusals
  started=native(page,GAME);assert started['controller']['type']==4 and started['controller']['active'],started
  progress('legacy-prizes-game-started',admission=admission,game=started)
  move(1000,740)
  given=[]
  # All prizes are given back to back: a round without play is short.
  rows=[native(page,GIVE,name) for name in names];ticks(10)
  for name,row in zip(names,rows):
   toy=find(row['load']['token']) if row['load'] and row['load']['token'] else None
   assert row['draws']>=1 and row['loads']>=1 and row['load']['path']=='\\Resource\\Toyz\\'+name+'.toy' and row['load']['selector']==0 and row['smokeVisible']==1,row
   assert toy and toy['inArea'] and toy['film'] and toy['saveable'] and toy['module']=='Toyz/'+name+'.toy',(row,toy)
   given.append({**row,'toy':toy});progress('legacy-prize-given',prize=given[-1])
  page.screenshot(path=str(ROOT/f'local/legacy-prizes/prizes-{args.runtime}-given.png'))
  # No play: the round ends by itself; the prizes stay in the room.
  until=time.monotonic()+900
  while native(page,GAME)['state'] is not None:assert time.monotonic()<until,native(page,GAME);ticks(20)
  # The cat may be carrying a prize (its Host is then the cat): wait until every prize lies in the room again.
  ticks(20);result['given']=given;until=time.monotonic()+600
  while True:
   result['afterRound']=[find(g['load']['token']) for g in given]
   if all(r and r['inArea'] and not r['held'] for r in result['afterRound']):break
   assert time.monotonic()<until,result['afterRound'];ticks(20)
  progress('legacy-prizes-round-over',toys=result['afterRound'])
  # Each prize goes into the Case by hand and comes out again from its own Case row.
  open_inventory();result['case']=[]
  for g in given:
   name=g['name'];token=g['load']['token'];pickup(token);move(*native(page,CASE_DROP));carried=find(token);assert carried and carried['held'],{'dropped before the Case':carried};page.mouse.up();ticks(20)
   stored=find(token);assert stored is None or not stored['inArea'],{'notStored':stored}
   # No saveable toy of the prize's module is left in the room. The seeds a seed box handed out are toys of its module
   # too, but not saveable ones (+366a): they stay where they were set aside.
   assert not any(r['module']=='Toyz/'+name+'.toy' and r['inArea'] and r['saveable'] for r in toys()),toys()
   open_inventory();row=case_row(name+'.toy');move(row['x'],row['y']);page.mouse.down();ticks(3)
   out=[r for r in toys() if r['module']=='Toyz/'+name+'.toy' and r['held']];assert len(out)==1,toys()
   move(150+110*len(result['case']),640);page.mouse.up();ticks(25) # left of the prize point: a carried Vacuum sucks toys at its lower right
   back=find(out[0]['token']);assert back and back['inArea'] and back['film'] and not back['held'],back
   result['case'].append({'name':name,'stored':token,'takenOut':back});progress('legacy-prize-case',name=name,toy=back)
  # The cat may be carrying a prize (its Host is then the cat): reload only once every prize lies in the room.
  ticks(40);until=time.monotonic()+900
  while True:
   held=[find(c['takenOut']['token']) for c in result['case']]
   if all(h and h['inArea'] and not h['held'] for h in held):break
   assert time.monotonic()<until,held;ticks(20)
  progress('legacy-prizes-before-reload',toys=held)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  poll('()=>entryModule.applicationSession.snapshot().phase==="playing"');ticks(20)
  relaunched=native(page,AREA)
  if relaunched!='Arabia':
   if relaunched!='Family Room':travel(page,poll,tick,'global66aacc' if relaunched=='Adoption Center' else 'global66ab54',0x3c90 if relaunched=='Adoption Center' else 0x3ca4,'Family Room')
   travel(page,poll,tick,'global66ab54',0x3ca4,'Arabia')
  ticks(20);restored=[r for r in toys() if r['inArea']];result['restored']=restored
  for c in held:
   same=[r for r in restored if r['module']==c['module'] and r['id']==c['id']];assert len(same)==1 and same[0]['film'],{'missing':c,'restored':restored}
  page.screenshot(path=str(ROOT/f'local/legacy-prizes/prizes-{args.runtime}-reloaded.png'))
  progress('legacy-prizes-reloaded',relaunchedArea=relaunched,toys=restored)
  result['closed']=close(page,poll);assert not errors,errors
  assert before==hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
  progress('legacy-prizes-accepted',result=result)
 except Exception:
  if 'page' in locals():
   try:print(json.dumps({'stage':'legacy-prizes-failure','runtime':args.runtime,'errors':errors,'snapshot':page.evaluate(SNAPSHOT),'toys':native(page,TOYS,names),'game':native(page,GAME)}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'legacy-prizes-failure-capture','error':str(capture)}),flush=True)
   try:page.screenshot(path=str(ROOT/f'local/legacy-prizes/prizes-{args.runtime}-failure.png'))
   except Exception:pass
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--names',type=lambda s:[x.strip() for x in s.split(',') if x.strip()],default=['Menorah','Feeder','Exotic Seeds I'])
 parser.add_argument('--out',type=Path,default=ROOT/'local'/'legacy-prizes',help='folder for the cat built for the run')
 args=parser.parse_args();global CAT_FILE;CAT_FILE=built_cat(args.out)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
