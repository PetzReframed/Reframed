"""A cat lures a mouse with cheese in rooms other than the Family Room, with real input.

Production page, empty roster, isolated browser storage; nothing saved is used. Cheat Options "Unlock supported
toys" gives the Case its Cheese row; a Calico cat is adopted in the Adoption Center; Cheat Options satisfies its
needs (a hungry cat eats the Cheese) and sets its Intelligence to 100: GoalLureMouse's filter (5425c0) wants more
than 98, a Cheese in the room, and the mouse holes open (Scene > Mouse Holes Closed off, Shell +3ef clear).

In each room (--rooms, default the Kitchen and the Back Yard) a Cheese is taken from the Case and put on the
floor. The values the filter tests are read and must all pass. The goal is not waited for: in 2,350 updates of a
first run it did not start by itself. The check gives the cat the goal with the Cheese as its target (synthetic:
one goal token is added to the cat's own goal manager, as tests/petz/native-cat-lure-mouse-original.test.mjs does),
and ordinary updates do the rest. Plan 49 (lureMouse 55ef50) starts with Pet +934 (57fb30), which asks the room
for its Lairs (Area +d0, in every Area module Area::GetLairList 4ad550) and puts the bait, the cat's +4aec
utility sprite, on the floor under one of them, unless that point is outside the view: then the plan fails and
the goal ends.
- The Kitchen has three Lairs, two of them in view. Pet +934 is first asked by itself (up to ten times, since it
  draws its Lair at random): it answers true with the bait under one of the two. Then the goal is given: its Plan
  49 must be seen running (before the room's +d0 was routed, giving it stopped the game). The goal goes on to
  fetch the Cheese and to bring it to the bait (Plan 49 again, phase 4 and later); the cat does not always get
  that far in --limit updates, so how far it got is recorded, not required. The game then runs for 200 updates
  and what the mice do is recorded.
- The Back Yard's two Lairs lie off the screen: the goal is given three times and ends each time, the bait is
  not moved and the game goes on.
File > Exit ends with zero owners.

Default worker; --runtime main runs the same input on the main thread.
"""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT
from tests.petz.check_browser_custom_scene_toys import Player,serve
from tests.petz.check_browser_vase_send import close_game
from tests.petz.check_browser_rehoming import adopt
from tests.petz.built_pets import names
ROOT=Path(__file__).parents[2]
# The cat in the room, its goals with their plan and phase, its bait, the room's Lairs and mice, the two settings the goal needs.
LURE=r"""async R=>{const{getNativeGoalRegistry}=await import('/petz/native-behavior-registry.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{NATIVE_MOUSE_SPRITE_TABLES}=await import('/petz/native-mouse-sprite-construction.js'),{createNativeTraitMapping}=await import('/petz/native-trait-mapping.js');
 const{world:w,heap:h,manager:m}=R.owners,registry=getNativeGoalRegistry(w),area=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),rect=a=>[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c];
 let lure=-1;for(let i=0;i<registry.field4;i++)if(registry.field0[i]?.field0?.address===0x5be614)lure=i;
 const pet=all.find(a=>isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===area);if(!pet)return{lure,pet:null};const s=pet.execution;
 return{lure,holesClosed:h.bytes(w.getShlGlobals(),0x3ef,1)[0],intelligence:createNativeTraitMapping(pet,w).value(10,pet),pet:{rect:rect(pet),state:s.field3d04,action:s.field4b30},bait:s.field4aec?rect(s.field4aec):null,
  goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>({id:g.field4,plan:g.field40?.field4??null,phase:g.field40?.field38??null,target:g.field8?.fieldc?.execution?.field0?.module?.container??null})),
  lairs:h.pointerWords(area.field680).slice(0,area.field684).map(rect),mice:all.filter(a=>a.execution.field0===NATIVE_MOUSE_SPRITE_TABLES.root).map(a=>({state:a.execution.field3d04,rect:rect(a),inArea:a.execution.field3b64===area}))};}"""
# GoalLureMouse (5be614) with the Cheese as its first target, added to the cat's goal manager (GoalManager AddGoal).
GIVE=r"""async(R,C,G,token)=>{const{getNativeGoalRegistry}=await import('/petz/native-behavior-registry.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativePetGoalNotification}=await import('/petz/native-pet-goal-notification.js'),
 {createNativeGoalTokens}=await import('/petz/native-petting-cleanup.js'),{createNativeReferenceLink}=await import('/petz/native-reference-link.js'),{createNativeGoalInsertion}=await import('/petz/native-goal-insertion.js');
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),pet=all.find(a=>isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===area),cheese=all.find(a=>h.token(a)===token),registry=getNativeGoalRegistry(w);
 let lure=-1;for(let i=0;i<registry.field4;i++)if(registry.field0[i]?.field0?.address===0x5be614)lure=i;if(!pet||!cheese||lure<0)return false;
 const notifications=createNativePetGoalNotification(w),links=createNativeReferenceLink(w),raw=w.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(h,raw),0);
 createNativeGoalTokens(pet,w).constructGoal(goal);goal.field4=lure;goal.field38=100;goal.field28=0;goal.field2c=0;goal.field30=-1;links.assign(goal.field8,cheese);links.assign(goal.field18,w.global66acf8);
 createNativeGoalInsertion(pet,w).addGoal(pet.execution.field3d50,goal);notifications.destroyGoal(goal);w.freeNativePetConstruction(raw);return pet.execution.field3d50.field14[0].field4===lure;}"""
# What GoalLureMouse::Filter 5425c0 tests before it looks for a target, and what it wants of the target.
GATES=r"""async(R,C,G,token)=>{const{createNativeGoalGiftFilter}=await import('/petz/native-goal-gift-filter.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),pet=all.find(a=>isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===area),cheese=all.find(a=>h.token(a)===token),child=createNativeGoalGiftFilter(w).child,v=(a,s,...x)=>child(a,a.execution.field0,s,...x),sh=w.getShlGlobals();
 if(!cheese)return null;return{attached:pet.execution.field4900&65535,infant:Number(v(pet,0x47c))&255,child:Number(v(pet,0x480))&255,adjective1:v(pet,0x18c,1),screenSaver:sh.flag2b&255,retail:sh.field30!==0&&sh.field30!==null,ready:Number(v(pet,0x7e8))&255,cat:Number(v(pet,0x14))&255,dog:Number(v(pet,0x18))&255,intelligence:v(pet,0x414,pet,10),
  cheese:{adjective7:v(cheese,0x18c,7),adjective8:v(cheese,0x18c,8),refused:Number(v(pet,0x35c,cheese))&255}};}"""
# Pet +934 (57fb30) by itself, until it finds a Lair in view: the tries it took, its answer and where the bait is.
PLACE=r"""async R=>{const{createNativePetLureMouse}=await import('/petz/native-pet-lure-mouse.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const{world:w,manager:m}=R.owners,area=w.global66a820,pet=m.actors.slice(0,m.actorCount).filter(Boolean).find(a=>isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===area),lure=createNativePetLureMouse(w);
 let tries=0,answer=0;while(tries<10&&!answer){tries++;answer=lure.chooseLair(pet);}const b=pet.execution.field4aec.execution;return{tries,answer,bait:[b.field140,b.field144,b.field148,b.field14c]};}"""
centre=lambda r:((r[0]+r[2])//2,(r[1]+r[3])//2)

def run(browser,origin,runtime,out,rooms,limit):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'rooms':{}};page=None
 NAME=names()['adopted']  # the cat the check adopts, by role (tests/petz/test-pets.js ADOPTION_NAMES)
 def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
 try:
  g=Player(context,origin,runtime);page=g.page;g.unlock_toys()
  adopt(page,g.poll,g.tick,'Calico',NAME,'Tester');g.wait(30)
  # Cheat Options: needs satisfied, Intelligence 100.
  from tests.petz.check_browser_native_options import menu
  menu(page,'^Cheat Options');cheat=page.locator('[data-browser-options="cheat"]');cheat.wait_for(state='visible')
  busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'";g.poll(busy)
  cheat.get_by_label('Pet',exact=True).select_option(label=NAME);g.poll(busy)
  cheat.get_by_role('button',name='Satisfy Needs',exact=True).click();g.poll(busy)
  cheat.get_by_label('Personality Trait',exact=True).select_option(label='Intelligence');cheat.get_by_label('Trait Value (0–100)',exact=True).fill('100')
  cheat.get_by_role('button',name='Set Trait',exact=True).click();g.poll(busy);assert cheat.locator('[role=alert]').inner_text()=='',cheat.locator('[role=alert]').inner_text()
  cheat.get_by_role('button',name='Close window',exact=True).click();g.wait(5)
  for room in rooms:
   g.go(room);g.wait(30);g.clear_case();first=native(page,LURE);l,t,r,b=g.state()['client']
   assert native(page,AREA)==room and first['pet']and first['lure']>=0 and first['holesClosed']==0 and first['intelligence']==100 and len(first['lairs'])>=2,first
   seen={'lairs':first['lairs'],'cheeses':0,'given':0,'journal':[]};last=None;lured=None;until=g.tick()+limit
   def cheese():
    token=g.from_case('Cheese');g.drop(l+420+(seen['cheeses']%3)*120,b-110);seen['cheeses']+=1;g.wait(10);return token
   token=cheese();gates=native(page,GATES,token)
   while gates is None:token=cheese();gates=native(page,GATES,token) # the cat ate it at once
   seen['filter']=gates
   assert {k:v for k,v in gates.items()if k!='cheese'}=={'attached':65535,'infant':0,'child':0,'adjective1':0,'screenSaver':0,'retail':True,'ready':1,'cat':1,'dog':0,'intelligence':100},gates
   assert gates['cheese']['adjective7']==7 and gates['cheese']['adjective8']!=100 and gates['cheese']['refused']==0,gates
   inView=[x for x in first['lairs']if l<=centre(x)[0]<r and t<=centre(x)[1]<b];seen['lairsInView']=inView
   if not inView:
    # No Lair can take the bait: the plan fails at once, each time.
    bait=native(page,LURE)['bait']
    for _ in range(3):
     if not g.toy(token)or not g.toy(token)['inArea']:token=cheese()
     native(page,GIVE,token);seen['given']+=1;g.wait(15);now=native(page,LURE);assert not any(x['id']==now['lure']for x in now['goals'])and now['bait']==bait,now
    g.wait(60);result['rooms'][room]=seen;progress('no-lair-in-view',room=room,lairs=first['lairs'],given=seen['given'],filter=seen['filter']);continue
   placed=native(page,PLACE);seen['placed']=placed;assert placed['answer']==1 and any(centre(x)[0]==centre(placed['bait'])[0]for x in inView),placed
   ran=False
   while g.tick()<until and not lured:
    now=native(page,LURE);goal=next((x for x in now['goals']if x['id']==now['lure']),None);row=[goal and[goal['plan'],goal['phase']],now['pet']['state']]
    if row!=last:seen['journal'].append([g.tick(),*row]);last=row
    ran=ran or bool(goal and goal['plan']==49)
    if goal and goal['plan']==49 and goal['phase']>=4 and now['bait']and any(centre(x)[0]==centre(now['bait'])[0]for x in inView):lured={'tick':g.tick(),'goal':goal,'bait':now['bait'],'pet':now['pet']}
    elif not goal:
     if not g.toy(token)or not g.toy(token)['inArea']:token=cheese() # eaten or carried off
     native(page,GIVE,token);seen['given']+=1
    g.wait(3)
   seen['lured']=lured;result['rooms'][room]=seen;assert ran,{'room':room,**seen}
   progress('lured',room=room,placed=placed,broughtCheeseToBait=lured,cheeses=seen['cheeses'],given=seen['given'],filter=seen['filter'])
   # The game goes on; the mice are watched.
   states=set()
   for _ in range(20):
    g.wait(10);states|={(x['state'],x['inArea'])for x in native(page,LURE)['mice']}
   seen['miceAfter']=sorted(states);page.screenshot(path=str(out/f'cat-lures-mouse-{runtime}-{room.replace(" ","-").lower()}.png'));progress('continued',room=room,mice=seen['miceAfter'])
  g.wait(20);result['closed']=close_game(page,g.errors);assert not g.errors,g.errors
  return result
 except Exception:
  if page:
   try:print(json.dumps({'stage':'cat-lures-mouse-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'rooms':result['rooms']})[:6000],flush=True);page.screenshot(path=str(out/f'cat-lures-mouse-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--rooms',nargs='+',default=['Kitchen','Back Yard']);parser.add_argument('--limit',type=int,default=900,help='updates the goal is watched for in a room with a Lair in view')
 parser.add_argument('--out',type=Path,default=ROOT/'local/custom-scene-stops/lure');args=parser.parse_args()
 out=args.out;out.mkdir(parents=True,exist_ok=True);server=serve()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,args.rooms,args.limit)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
 (out/f'cat-lures-mouse-{args.runtime}.json').write_text(json.dumps(result,indent=1))
 print(json.dumps({'stage':'cat-lures-mouse-accepted','runtime':args.runtime,'rooms':{k:({'placed':v['placed'],'broughtCheeseToBait':v['lured']}if'placed'in v else'no Lair in view: the goal ended')for k,v in result['rooms'].items()}}),flush=True)
if __name__=='__main__':main()
