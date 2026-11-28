"""Real Healthy Treats lesson for the test male dog (built for the run), with browser Save pets and reload.

Isolated browser profile and published resources. Real mouse input acquires the
box/treat, shakes the cursor and drops the reward. Passive per-update reads
observe training; no pet traits, goals, input fields or RNG are injected.
"""
from tests.petz.native_manual_save import save_petz
import argparse, hashlib, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.built_pets import names, pet_files
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, BUTTON, SNAPSHOT, travel, pet_reader
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_hand_feeding import STATE as FEED_STATE, POINT, BOX as FEED_BOX
from tests.petz.check_browser_native_carrying import ACTOR as CAT_ACTOR, actor_finder
from tests.petz.check_browser_native_calling import FLOOR

ROOT=Path(__file__).parents[2]
BOX='Toyz/Healthy Treat Box.toy'
# The check's pet is the household's one pet, the male dog: any pet ID (3000..3999).
ANY_PET='(a.execution.field3694&65535)>=3000&&(a.execution.field3694&65535)<4000'
ACTOR=actor_finder(ANY_PET)
PET=pet_reader(ANY_PET)
STATE=FEED_STATE.replace(FEED_BOX,BOX).replace(CAT_ACTOR,ACTOR)
TABLE="R=>{"+ACTOR+"if(!a)return null;const b=R.owners.heap.bytes(a.execution.field4b64,0x50,0x960),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:120},(_,r)=>[0,4,8,12,16].map(o=>d.getInt32(r*20+o,true)));}"
LESSON=r"""async R=>{const {createNativePetStateLocomotion}=await import('/petz/native-pet-state-locomotion.js'),{createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js');"""+ACTOR+r"""
 if(!a)return null;const s=a.execution,g=s.field3d50.field14[0],facing=createNativePetStateLocomotion(world).invoke(a,s.field0,0x374,a)>0,x=facing?s.field148+60:s.field140-60;
 return{goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field38]),tick:world.getShlGlobals().field368,goal:g.field4,step:g.field3c,plan:g.field40?.field4,phase:g.field40?.field38,attempt:g.field134,session:world.global66a338.execution.field3cc0,row:[s.field3e24,s.field3e28,s.field3e2c],spot:[x,Math.max(s.field144+10,createNativePetRestoredAdmission(world).floor(world.global66a820,world.global66a820.field0,{field0:x,field4:s.field144})+15)]};}"""
LIVE="(R,C,G)=>{"+ACTOR+"const s=a.execution,g=s.field3d50.field14[0],o=G.healthyLesson,held=world.global66a088.fieldc;return{updates:o.updates,held:held?R.owners.heap.token(held):null,goal:g.field4,step:g.field3c,plan:g.field40?.field4,phase:g.field40?.field38,session:world.global66a338.execution.field3cc0,row:[s.field3e24,s.field3e28,s.field3e2c],performed:o.performed.length};}"
OBSERVE=r"""(R,C,G,token)=>{"""+ACTOR+r"""
 const h=R.owners.heap,s=a.execution,table=()=>{const b=h.bytes(s.field4b64,0x50,0x960),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:120},(_,r)=>[0,4,8,12,16].map(o=>d.getInt32(r*20+o,true)));};
 const o=G.healthyLesson={updates:0,admitted:null,performed:[],reward:null,trace:[]},original=G.healthyLessonBaseUpdate??=world.dispatchWorldSpriteUpdateTask;let previous=table(),last='';
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const result=yield*original.call(this,actor,receiver,phase,...args);
  if(actor===a&&phase===8&&manager.actors.slice(0,manager.actorCount).includes(a)){
   const g=s.field3d50.field14[0],row=(s.field3e24*5+s.field3e28)*3+s.field3e2c,now=table(),tick=world.getShlGlobals().field368;
   const entry={tick,goal:g.field4,step:g.field3c,plan:g.field40?.field4,phase:g.field40?.field38,session:world.global66a338.execution.field3cc0,row,action:g.field28};o.updates++;
   const requested=s.field3d50.field14.find(q=>q.field4===102&&h.token(q.field14)===token);
   if(requested&&!o.admitted)o.admitted={tick,priority:requested.field38,target:token,cursor:requested.field24===world.global66a338};
   if(g.field4===102&&s.field3e2c!==-1&&g.field3c===4&&[99,100,101,102,104,105].includes(g.field40?.field4)&&!o.performed.some(p=>p.row===row&&p.plan===entry.plan))o.performed.push({...entry,entry:now[row]});
   for(const p of o.performed)if(now[p.row][4]===Math.min(100,previous[p.row][4]+30)&&now[p.row][4]>previous[p.row][4]&&!o.reward){const expected=h.bytes(world.global66a240.execution.field3650,14*576,576),shown=h.bytes(world.global647d28,0,576);o.reward={tick,row:p.row,before:previous[p.row],after:now[p.row],banner:expected.every((v,i)=>v===shown[i])};}
   const key=JSON.stringify({...entry,tick:0});if(key!==last&&o.trace.length<200){o.trace.push(entry);last=key;}previous=now;
  }return result;};return true;}"""

def waiting_for_gesture(c):
 return c['goal']==102 and c['plan']==103 and c['phase']==9 and c['session']==-1

def run(browser,origin,runtime):
 source=pet_files('maleDog')['maleDog'];digest=hashlib.sha256(source.read_bytes()).hexdigest()
 context=browser.new_context(viewport={'width':1200,'height':900});page=None
 try:
  page=context.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None)or str(e)))
  page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text)if m.type=='error'else None))
  page.goto(origin+('/petz/?runtime=main'if runtime=='main'else'/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  def poll(expression,arg=None,timeout=240):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    snap=page.evaluate(SNAPSHOT)
    if snap['error']or errors:raise RuntimeError(snap['error']or errors)
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out: '+expression)
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  state=lambda:native(page,STATE)
  lesson=lambda:native(page,LESSON)
  observation=lambda:native(page,'(R,C,G)=>G.healthyLesson')
  def move(x,y,steps=1):
   p=native(page,POINT,[x,y]);page.mouse.move(p['x'],p['y'],steps=steps)
  def admit():
   deadline=time.monotonic()+240;attempts=0
   while True:
    poll('()=>true');pets=native(page,PET)
    if len(pets)==1 and pets[0]['inCurrentArea']and pets[0]['state']not in(13,15,16):return
    assert time.monotonic()<deadline,{'admission':pets}
    if not pets and attempts<3:
     slot=native(page,"R=>{const s=R.owners.world.global66ab54.execution;return[s.field3d98,s.field3da8].findIndex(r=>!r.fieldc);}")
     assert slot>=0,{'occupiedCase':slot}
     p=native(page,BUTTON,['global66ab54',0x3c74+slot*16,None]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up()
     poll("()=>document.querySelector('[data-native-popup=true]')!==null")
     rows=page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>({id:e.dataset.commandId,text:e.textContent,disabled:e.disabled}))")
     choices=[r for r in rows if (names()['maleDog']) in r['text']];assert len(choices)==1,rows
     chosen=choices[0];print(json.dumps({'stage':'admit','choice':chosen}),flush=True)
     if chosen['disabled']:page.keyboard.press('Escape')
     else:page.locator(f'[data-native-popup] [data-command-id="{chosen["id"]}"]').click()
     attempts+=1
    page.wait_for_timeout(200)
  page.locator('input[type=file]').set_input_files(str(source));page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
  def start_game():
   page.get_by_role('button',name='Run',exact=True).click()
   deadline=time.monotonic()+240;dialogs=set()
   while time.monotonic()<deadline:
    snap=page.evaluate(SNAPSHOT)
    if snap['error']or errors:raise RuntimeError(snap['error']or errors)
    if snap['phase']=='playing'and snap['tick']>=20:break
    dlg=page.locator('[role=dialog]')
    if dlg.count():
     ident=dlg.last.get_attribute('data-native-dialog-id')
     if ident is not None and ident not in dialogs:
      dialogs.add(ident)
      for control in('10001','10002'):
       button=dlg.last.locator(f'[data-native-control-id="{control}"]')
       if button.count()and button.is_enabled():button.click();break
    page.wait_for_timeout(100)
   poll("()=>entryModule.applicationSession.snapshot().phase==='playing'")
  start_game()
  assert ('worker'if application_worker(page)else'main')==runtime
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
  admit();print(json.dumps({'stage':'ready','runtime':runtime,'tick':tick()}),flush=True)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
  poll(busy);unlock_supported_toys(panel);poll(busy)
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  name=BOX.split('/')[-1];row=native(page,CASE_ROW,name)
  for _ in range(6):
   if row:break
   nav=native(page,NAV,name);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
   for _ in range(20):
    nav=native(page,NAV,name);target=min(nav['max']-.1,nav['index']//nav['columns']+.5);desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
    move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1]);wait(5)
    if native(page,CASE_ROW,name):break
   page.mouse.up();wait(5);row=native(page,CASE_ROW,name)
  assert row,{'case':native(page,NAV,name)}
  for _ in range(4):
   move(row['x'],row['y']);wait(2);page.mouse.down();wait(3)
   if(state()['held']or{}).get('kind')=='tbox':break
   page.mouse.up();wait(5)
  assert(state()['held']or{}).get('kind')=='tbox',state()
  bounds=state();rect=bounds['pet']['rect'];drop_x=rect[2]+150
  if drop_x>bounds['width']-80:drop_x=max(bounds['caseRect'][2]+100,rect[0]-180)
  drop_y=min(bounds['height']-60,max(540,rect[3]+100))
  move(drop_x,drop_y,8);wait(2);page.mouse.up();wait(15)
  assert state()['box']and state()['inside'],state()
  print(json.dumps({'stage':'box','state':state()}),flush=True)
  deadline=time.monotonic()+240
  while not((s:=state())['pet']and s['pet']['inArea']and s['pet']['listening']and s['pet']['state']not in(9,10,13,15,16)):
   assert time.monotonic()<deadline,{'listening':s};wait(3)
  taken=None;deadline=time.monotonic()+120
  while taken is None and time.monotonic()<deadline:
   for fx,fy in[(.5,.5),(.5,.3),(.5,.7),(.3,.5),(.7,.5)]:
    inside=state()['inside'];assert inside,state()
    native(page,OBSERVE,inside[0]['token'])
    l,t,r,b=inside[0]['rect'];move(l+(r-l)*fx,t+(b-t)*fy);wait(2);page.mouse.down();wait(3)
    if(state()['held']or{}).get('kind')=='treat':taken=state();break
    page.mouse.up();wait(3)
   if taken is None:wait(20)
  assert taken,state()
  print(json.dumps({'stage':'taken','state':taken,'observation':observation()}),flush=True)
  assert observation()['admitted'],{'lesson':lesson(),'observation':observation()}
  assert observation()['admitted']['priority']==99 and observation()['admitted']['cursor']
  bounds=state();rect=bounds['pet']['rect'];point=taken['cursor']
  side=rect[2]+80 if point[0]>=(rect[0]+rect[2])/2 else rect[0]-80
  spot=None;placements=[]
  for candidate in(side,rect[0]-80,rect[2]+80,(bounds['caseRect'][2]+bounds['width'])/2):
   x=min(bounds['width']-65,max(bounds['caseRect'][2]+65,candidate))
   floor=native(page,FLOOR,[x,rect[1]]);low=floor+20;high=bounds['height']-140
   placements.append({'x':x,'floor':floor,'range':[low,high]})
   if low<=high:spot=[x,max(low,min(high,rect[1]+10))];break
  assert spot,{'noSafeTeachingPosition':placements}
  lower=min(bounds['height']-35,max(point[1],rect[3]+35))
  # Carry below and around the dog rather than offering food at its mouth.
  waypoints=[[point[0],lower],[spot[0],lower],spot];shakes=0;reported=-1
  print(json.dumps({'stage':'hand-target','spot':spot,'placements':placements}),flush=True)
  for target in waypoints:move(*target,steps=8);wait(2)
  ends=[native(page,POINT,[spot[0]+dx,spot[1]])for dx in(-30,30)]
  deadline=time.monotonic()+420
  while time.monotonic()<deadline:
   # Step1 is the synchronous trick probe; step4 performs the selected action.
   # One compact RPC keeps the live reward window current. Full observation and
   # scene snapshots are retained for failures, not fetched before mouse-up.
   c=native(page,LIVE)
   if c['updates']>=2500:break
   assert c['held']==taken['held']['token'],{'lostTreat':c}
   if c['performed']and c['goal']==102 and c['step']==4 and c['row'][2]!=-1 and c['plan']in(99,100,101,102,104,105):
    page.mouse.up();wait(3);break
   if c['updates']//200!=reported:
    reported=c['updates']//200;print(json.dumps({'stage':'training','live':c,'shakes':shakes}),flush=True)
   if waiting_for_gesture(c):
    # Native Cursor needs ten reversals in twenty updates. Cache page
    # coordinates so worker RPCs do not dilute a deliberate human shake.
    for n in range(48):
     p=ends[n%2];page.mouse.move(p['x'],p['y']);page.wait_for_timeout(75);shakes+=1
     if n%6==5:
      cue=native(page,LIVE)
      if not waiting_for_gesture(cue) or cue['performed']>c['performed']:break
   else:page.wait_for_timeout(25)
  else:raise AssertionError({'lessonTimeout':lesson(),'observation':observation()})
  assert c['updates']<2500,{'lessonTimeout':c,'observation':observation()}
  deadline=time.monotonic()+30
  while not observation()['reward']and time.monotonic()<deadline:wait(2)
  o=observation();assert o['performed']and o['reward']and o['reward']['banner'],o
  assert any(p['plan']==p['entry'][0]and p['action']in p['entry'][1:3]for p in o['performed']),o
  print(json.dumps({'stage':'rewarded','runtime':runtime,'observation':o}),flush=True)
  print(json.dumps({'stage':'pausing','runtime':runtime}),flush=True)
  page.evaluate("async()=>{await Promise.race([entryModule.applicationSession.runtime.debugOptions.pause(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Healthy fixture pause timed out after15s')),15000))]);}")
  print(json.dumps({'stage':'paused','runtime':runtime}),flush=True)
  learned=native(page,TABLE)
  print(json.dumps({'stage':'saving','runtime':runtime}),flush=True)
  save_petz(page)
  poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>!e.hidden&&e.textContent==='Saved 1 pet in this browser.')",timeout=60)
  print(json.dumps({'stage':'saved','rows':len(learned),'runtime':runtime}),flush=True)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  start_game()
  print(json.dumps({'stage':'restarted','runtime':runtime}),flush=True)
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
  admit();restored=native(page,TABLE);assert restored==learned,{'learned':learned,'restored':restored}
  assert not errors,errors
  assert hashlib.sha256(source.read_bytes()).hexdigest()==digest
  return{'runtime':runtime,'admitted':o['admitted'],'performed':o['performed'],'reward':o['reward'],'learnedTableRestored':True,'originalUnchanged':True}
 except Exception:
  if page:
   try:
    print(json.dumps({'stage':'failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state(),'lesson':lesson(),'observation':observation()}),flush=True)
    page.screenshot(path=str(ROOT/f'local/healthy-treat-{runtime}-failure.png'))
   except Exception as error:print('Diagnostic error: '+str(error),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n')[0]);parser.add_argument('--runtime',choices=['worker','main'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
