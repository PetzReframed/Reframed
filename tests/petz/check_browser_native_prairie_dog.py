"""Real page Gopher click and pet pickup/drop through native Prairie Dog turns.

Uses a separate optional-resource candidate; original saves and published assets
remain unchanged. The observer only delegates calls and records native state.
--win uses legal player moves for at most six rounds by default. Native turn
randomness and the full prize list remain unchanged; unavailable prizes fail
the acceptance rather than being replaced.
"""
from tests.petz.native_manual_save import save_petz
import hashlib,json,time,struct
from collections import Counter
from pathlib import Path
from tests.petz import check_browser_native_wild_west_inventory as inventory
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,PET,built_cat, CAT_NAME, IS_CAT,SNAPSHOT,travel
from tests.petz.check_browser_native_wild_west_populated import close
from tests.petz.check_browser_native_carrying import ACTOR, PAGE
from tests.petz.check_browser_native_kitchen_interaction import POINT,centre
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.native_prairie_dog_player import choose_move
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_wild_west_optional import COMMITTED
from tests.petz.native_application_context import native,application_worker
from tests.petz.prepare_native_prairie_dog_candidate import module_overlays,served

INSTALL="""async(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,old=w.dispatchWorldSpriteUpdateTask,oldLoad=w.loadNativeHostToyDownload;
 const{createNativeDownloadLoading}=await import('/petz/native-download-loading.js');
 const o=G.prairieObservation={history:[],owned:[],prizes:[],last:null};let loadDepth=0;
 const pet=()=>m.actors.slice(0,m.actorCount).find(a=>a&&""" + IS_CAT + """(a));
 const rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const stats=s=>{const b=h.bytes(s.field4b64,0x5bc5c,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};
 // Delegate the identical native download boundary, recording only real prizes.
 w.loadNativeHostToyDownload=function(...args){const winning=loadDepth===0&&area.field9d4?.field4?.execution.field3c6c===7,request=winning?{path:String.fromCharCode(...args[1]).split('\\0')[0],selector:args[2]}:null;if(request)o.prizes.push(request);loadDepth++;try{const actor=oldLoad?oldLoad.apply(this,args):createNativeDownloadLoading(w,h).load(...args);if(request)request.token=actor?h.token(actor):0;return actor;}finally{loadDepth--;}};
 o.read=()=>{const controller=area.field9d4,game=controller?.field4,p=pet(),s=p?.execution;let active=null;
  for(const reward of o.prizes)if(reward.token&&!reward.admitted){const a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===reward.token);if(a&&a.execution.field3c24&&h.token(a.execution.field3b64)===h.token(area))reward.admitted={module:a.execution.field0?.module?.container,rect:rect(a.execution),tick:R.snapshot().tick};}
  if(game){const gs=game.execution;active={token:h.token(game),state:gs.field3c6c,winner:gs.field4318,turn:gs.field4464,board:Array.from({length:9},(_,i)=>gs['field'+(0x431c+4*i).toString(16)]),pickup:gs.flag4480,released:gs.flag4481,selected:gs.field4474,grid:Array.from({length:9},(_,i)=>{const b=h.bytes(game,0x4494+16*i,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));})};if(!o.owned.length&&gs.field4314&&gs.field4278)o.owned=[game,...Array.from({length:38},(_,i)=>gs['field'+(0x4280+4*i).toString(16)]),gs.field4278];}
  const row={tick:R.snapshot().tick,controller:controller?{active:controller.flag14,type:controller.field8,child:game?h.token(game):0}:null,game:active,pet:s?{rect:rect(s),state:s.field3d04,statistics:stats(s),held:s.field3c38===w.global66a338,host:h.token(s.field3b64),inArea:h.token(s.field3b64)===h.token(area)}:null,gopher:{visible:area.field21c.execution.flag3c60,rect:rect(area.field21c.execution)}};
  const signature=JSON.stringify([row.controller,row.game?.state,row.game?.board,row.game?.pickup,row.game?.released,row.pet?.held]);if(signature!==o.last){o.history.push(row);o.last=signature;}return row;
 };
 w.dispatchWorldSpriteUpdateTask=function*(...args){const current=area.field9d4?.field4,relevant=current&&args[0]&&h.token(current)===h.token(args[0]);if(relevant)o.read();let result;try{result=yield*old.apply(this,args);}catch(error){const a=args[0],s=a?.execution,t=s?.field0;o.failure={root:t?.address??t?.rva,module:t?.module?.container,phase:args[2],stack:String(error.stack??error)};throw error;}if(relevant)o.read();return result;};
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=old;if(oldLoad===undefined)delete w.loadNativeHostToyDownload;else w.loadNativeHostToyDownload=oldLoad;};
 o.retired=()=>o.owned.map(a=>{try{h.bytes(a);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}});
 return o.read();
}"""
READ='(R,C,G)=>G.prairieObservation.read()'
# Where the original grab takes a press (pet input 4d2860, web/petz/native-pet-update-phases.js): a fresh right press over
# one of the pet's balls (the topmost-ball picker 457d00) inside the square around model ball 2, the scruff, whose side
# is the pet's size x 150 / its scale. A sitting pet's scruff is often under its head, so of the square's pixels over a
# ball and outside `exclude` (the Case's rectangle) the one nearest the scruff's own point is pressed: a central one, as
# an edge pixel can move out from under queued real input.
SCRUFF = """async(R,C,G,exclude)=>{const {createNativePettingContact}=await import('/petz/native-petting-contact.js');"""+ACTOR+PAGE+"""
 if(!a)return null;const s=a.execution,contact=createNativePettingContact(a,world),ball=contact.getModelBall(2),frame=world.getPettingCartesianPose(a,s.field3080,0x31b8),p=frame.field544.points[ball];
 const cx=(p[0]-frame.field0+s.field140)|0,cy=(p[1]-frame.field2+s.field144)|0,side=Math.trunc(Math.imul(s.field31cc,150)/s.field4b64.field12d10),left=(cx-Math.trunc(side/2))|0,top=(cy-Math.trunc(side/2))|0;let best=null;
 for(let y=Math.max(0,s.field144,top);y<Math.min(client.clientHeight,s.field14c,top+side);y++)for(let x=Math.max(0,s.field140,left);x<Math.min(client.clientWidth,s.field148,left+side);x++){
  if(exclude&&x>=exclude[0]&&x<exclude[2]&&y>=exclude[1]&&y<exclude[3])continue;
  if((!best||(x-cx)**2+(y-cy)**2<(best.x-cx)**2+(best.y-cy)**2)&&contact.pickCartesianBall(s.field3080,{x:s.field140,y:s.field144},{x,y})>=0)best={x,y};}
 if(!best)return{missing:true,ball,scruff:[cx,cy],side};return{...page(best.x,best.y),ball,scruff:[cx,cy],side};
}"""


READ_GAME_SAVED=r"""async R=>{
 const [{openBrowserNativePetStorage},{createNativePetSaveDeserialization},{createNativePetSaveInput,nativePetSaveInputHostServices},{constructNativePetzInfo},{createNativePetzInfoDestruction}]=await Promise.all([import('/petz/browser-native-pet-storage.js'),import('/petz/native-pet-save-deserialization.js'),import('/petz/native-pet-save-input.js'),import('/petz/native-petz-info-construction.js'),import('/petz/native-petz-info-destruction.js')]);
 const{world,heap}=R.owners,store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name===(""" + CAT_NAME + r"""+'.pet'));}finally{store.close();}if(!file)throw Error('No durable cat head');
 const before=JSON.stringify(heap.diagnostics()),stack=JSON.stringify(heap.stackDiagnostics()),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);let result;
 try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)))throw Error('Native saved read failed');if(input.position!==file.bytes.length)throw Error('Native saved bytes not consumed');const b=heap.bytes(info,0x5bc5c,8),d=new DataView(b.buffer,b.byteOffset,8);result={id:file.id,bytes:file.bytes.length,name:file.name,statistics:{wins:d.getInt32(0,true),played:d.getInt32(4,true)}};}finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}
 if(JSON.stringify(heap.diagnostics())!==before||JSON.stringify(heap.stackDiagnostics())!==stack)throw Error('Fresh native reader retained owners');return result;
}"""
OUTCOME_STATE=r"""(R,C,G,module)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),pet=all.find(x=>""" + IS_CAT + r"""(x)),stats=p=>{const b=h.bytes(p.execution.field4b64,0x5bc5c,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};return{statistics:pet?stats(pet):null,prizes:all.filter(x=>x.execution.field0?.module?.container===module&&h.token(x.execution.field3b64)===h.token(a)).map(x=>{const s=x.execution;return{id:s.field3694&65535,module,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c],saveable:!!s.flag366a};}),tick:R.snapshot().tick};}"""

def reward_rows(page,path,selector):
 stored=page.evaluate(COMMITTED)
 assert stored['generation'] and stored['count'] is not None,stored
 count=struct.unpack('<i',bytes(stored['count']))[0];raw=bytes(stored['rows'] or [])
 assert count>=0 and len(raw)==count*0x2b4,(count,len(raw))
 result=[]
 for i in range(count):
  row=raw[i*0x2b4:(i+1)*0x2b4];name=row[:0x104].split(b'\0')[0].decode('latin1');selected=struct.unpack_from('<I',row,0x208)[0]
  if name.replace('\\','/').lower().endswith(path.replace('\\','/').lower()) and selected==selector:result.append({'path':name,'selector':selected,'id':struct.unpack_from('<H',row,0x20c)[0]})
 return result

CASE_STATE="""R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,holder:!!s.field3c38};}"""


# The file of the cat built for the run (tests/petz/built_pets.py); run() builds it under --out.
CAT_FILE=None
def run(browser,origin,args):
 global CAT_FILE
 assert not args.reload_outcome or args.win,'--reload-outcome requires --win'
 CAT_FILE=CAT_FILE or built_cat(args.out)
 assert any(e['key']=='miniGames' for e in json.loads((args.bundle/'manifest.json').read_text())['entries']),'Prairie Dog requires the actual optional MiniGame resource packet'
 original=Path(CAT_FILE).read_bytes();before=hashlib.sha256(original).hexdigest();context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page,errors,poll,tick=start(context,origin,args.runtime)
  page.locator('input[type=file]').set_input_files({'name':Path(CAT_FILE).name,'mimeType':'application/octet-stream','buffer':original})
  page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
  close(page,poll);assert not errors,errors;page.close()
  page,errors,_,tick=start(context,origin,args.runtime)
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
  assert ('worker' if application_worker(page) else 'main')==args.runtime
  def poll(expression,arg=None,timeout=240):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    snapshot=page.evaluate(SNAPSHOT)
    if snapshot['error'] or errors:raise RuntimeError(snapshot['error'] or '\n'.join(errors))
    notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
    if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out waiting for '+expression)
  def ticks(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def read():poll('()=>true');return native(page,READ)
  def wait(predicate,label,max_ticks=1500):
   begin=tick();until=time.monotonic()+240;state=None
   while time.monotonic()<until:
    state=read()
    if predicate(state):return state
    if tick()-begin>max_ticks:break
    page.wait_for_timeout(50)
   raise AssertionError({'waiting':label,'last':state})
  if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
  _,admission,_=admit_native_case_pet_out(page,poll)
  travel(page,poll,tick,'global66ab54',0x3ca4,'Wild West')
  pets=native(page,PET);assert len(pets)==1 and pets[0]['inCurrentArea'],pets
  # Move the real suitcase above the board: it otherwise occludes a wandering
  # pet's visible scruff while the model-only ball picker still returns it.
  case_before=native(page,CASE_STATE);case_after=case_before;case_drags=[]
  for _ in range(3):
   current=native(page,CASE_STATE);handle=native(page,POINT,centre(current['handle']))
   page.mouse.move(handle['x'],handle['y']);page.mouse.down();ticks(3)
   assert native(page,CASE_STATE)['held'],native(page,CASE_STATE)
   target=native(page,POINT,[12,12]);corner=native(page,POINT,current['rect'][:2])
   dx,dy=target['x']-corner['x'],target['y']-corner['y']
   for step in range(1,11):
    page.mouse.move(handle['x']+dx*step/10,handle['y']+dy*step/10);ticks(2)
   page.mouse.up();ticks(3);case_after=native(page,CASE_STATE);case_drags.append(case_after)
   assert not case_after['holder'],case_after
   if case_after['rect'][3]<375:break
  assert case_after['rect'][3]<375 and case_after['rect']!=case_before['rect'],(case_before,case_after)
  print(json.dumps({'stage':'prairie-dog-case-moved','before':case_before,'drags':case_drags,'after':case_after}),flush=True)
  first=native(page,INSTALL);assert first['controller'] and not first['controller']['active'],first
  print(json.dumps({'stage':'prairie-dog-ready','runtime':args.runtime,'admission':admission,'state':first}),flush=True)
  rounds=[]
  for round_index in range(args.max_rounds if args.win else 1):
   if round_index:first=native(page,INSTALL)
   # 4adb70 posts the original no-pet notice (0x20a9) while the walking pet is still off screen; click only once it is visible.
   wait(lambda s:s['pet'] and s['pet']['rect'][0]>=0 and s['pet']['rect'][2]<=1024,'pet visible before Gopher click')
   point=native(page,POINT,centre(first['gopher']['rect']));page.mouse.move(point['x'],point['y']);page.mouse.down();ticks(2);page.mouse.up()
   started=wait(lambda s:s['game'] is not None,'actual Gopher click starts controller')
   assert started['controller']['type']==5 and started['controller']['active'],started
   print(json.dumps({'stage':'prairie-dog-started','state':started}),flush=True)
   moves=[]
   while True:
    ready=wait(lambda s:s['game'] is None or s['game']['state']==3,'native player turn or completed game')
    if ready['game'] is None:break
    # The game takes the cell of the pet's draw point (+34 GetDrawPoint 48d490, its rectangle's middle) after the release,
    # when the dropped pet (State 10) has already fallen: a built male cat's middle was 25 pixels lower one update after
    # the release and 50 lower at the update that took the cell (a release 29 pixels below a top-row cell's top missed it,
    # one 7 pixels above took it). So the held pet's middle is aimed at the cell's top edge and released between 20 pixels
    # above it and 10 below, which lands inside every cell (the shortest is 65 pixels) for a fall of 26 to 50 pixels.
    board=ready['game']['board'];index=choose_move(board) if args.win else board.index(2);cell=ready['game']['grid'][index];target=((cell[0]+cell[2])//2,cell[1]-5);grabbed=None
    for attempt in range(60):
     point=native(page,SCRUFF,native(page,CASE_STATE)['rect'])
     if point and not point.get('missing'):
      case=native(page,CASE_STATE)['rect'];lo=native(page,POINT,case[:2]);hi=native(page,POINT,case[2:])
      if lo['x']<=point['x']<hi['x'] and lo['y']<=point['y']<hi['y']:
       away=native(page,POINT,[950,40]);page.mouse.move(away['x'],away['y']);ticks(4);continue
      page.mouse.move(point['x'],point['y']);page.mouse.down(button='right');ticks(2)
      current=read()
      if current['pet'] and current['pet']['held']:grabbed=point;break
      page.mouse.up(button='right')
     ticks(2)
    assert grabbed is not None,{'grab':read()}
    pointer={'x':grabbed['x'],'y':grabbed['y']}
    for attempt in range(6):
     current=read();assert current['pet']['held'],current
     mid=centre(current['pet']['rect']);target_page=native(page,POINT,target);mid_page=native(page,POINT,mid)
     pointer={'x':pointer['x']+target_page['x']-mid_page['x'],'y':pointer['y']+target_page['y']-mid_page['y']}
     page.mouse.move(pointer['x'],pointer['y'],steps=8);ticks(2)
     mid=centre(read()['pet']['rect']);r=ready['game']['grid'][index]
     if r[0]+8<=mid[0]<r[2]-8 and r[1]-20<=mid[1]<=r[1]+10:break
    held=read();assert held['game']['pickup'] and held['pet']['held'],held
    page.mouse.up(button='right')
    placed=wait(lambda s:s['game'] is None or s['game']['board'][index]==1,'native released-pet board placement',max_ticks=150)
    assert placed['game'] and placed['game']['board'][index]==1,{'unacceptedPlayerDrop':index,'state':placed}
    moves.append({'index':index,'before':board,'after':placed['game']['board'] if placed['game'] else None,'tick':placed['tick']})
    print(json.dumps({'stage':'prairie-dog-player-move',**moves[-1]}),flush=True)
    if len(moves)==1:page.screenshot(path=f'local/prairie-dog-{args.runtime}-round-{round_index+1}.png')
    if len(moves)>5:raise AssertionError('Game exceeded legal player move count')
   complete=read();history=native(page,'(R,C,G)=>G.prairieObservation.history');retired=native(page,'(R,C,G)=>G.prairieObservation.retired()')
   assert moves and any(r['game'] and r['game']['state'] in (6,7,8) for r in history),history
   assert complete['controller']['child']==0 and not complete['controller']['active'] and complete['gopher']['visible'],complete
   assert len(retired)==40 and all(retired),retired
   terminal=next(r['game']['state'] for r in reversed(history) if r['game'] and r['game']['state'] in (6,7,8))
   prizes=native(page,'(R,C,G)=>G.prairieObservation.prizes')
   prior=first['pet']['statistics'];after=complete['pet']['statistics']
   assert after['played']==prior['played']+1 and after['wins']==prior['wins']+int(terminal==7),(prior,after,terminal)
   prize=None
   if terminal==7:
    assert len(prizes)==1 and prizes[0]['token'] and prizes[0].get('admitted'),prizes
    prize=native(page,"(R,C,G,t)=>{const{manager:m,heap:h,world:w}=R.owners,a=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===t);return a?{token:t,module:a.execution.field0?.module?.container,film:!!a.execution.field3c24,inArea:h.token(a.execution.field3b64)===h.token(w.global66a820)}:null;}",prizes[0]['token'])
    assert prize and prize['film'] and prize['module'].lower()==('Toyz/'+prizes[0]['path'].split('\\')[-1]).lower(),(prizes,prize)
   else:assert not prizes,prizes
   rounds.append({'terminal':terminal,'moves':moves,'history':history,'complete':complete,'retiredOwners':len(retired),'prizes':prizes,'prizeActor':prize})
   print(json.dumps({'stage':'prairie-dog-round-complete','round':round_index+1,**rounds[-1]}),flush=True)
   native(page,'(R,C,G)=>G.prairieObservation.restore()')
   if not args.win or terminal==7:break
  if args.win:assert any(r['terminal']==7 for r in rounds),{'noNativeWinWithinBound':args.max_rounds,'rounds':rounds}
  page.screenshot(path=f'local/prairie-dog-{args.runtime}-complete.png')
  persistence=None
  if args.reload_outcome:
   assert args.win and rounds[-1]['terminal']==7,'Outcome reload requires an actual winning round'
   reward=rounds[-1]['prizes'][0];module=rounds[-1]['prizeActor']['module'];expected=rounds[-1]['complete']['pet']['statistics']
   save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 1 pet in this browser\\.$/.test(e.textContent))")
   saved=native(page,READ_GAME_SAVED);assert saved['statistics']==expected,(saved,expected)
   before_outcome=native(page,OUTCOME_STATE,module);before_rows=reward_rows(page,reward['path'],reward['selector']);before_case=native(page,CASE)
   assert len(before_outcome['prizes'])==len(before_rows)==1,(before_outcome,before_rows)
   assert before_rows[0]['id']==before_outcome['prizes'][0]['id'] and before_outcome['prizes'][0]['saveable'],(before_outcome,before_rows)
   persistence={'saved':saved,'before':before_outcome,'beforeRows':before_rows,'beforeCase':before_case}
   print(json.dumps({'stage':'prairie-dog-outcome-saved',**persistence}),flush=True)
  closed=close(page,poll)
  assert not errors,errors
  if args.reload_outcome:
   page.close();page,errors,_,tick=start(context,origin,args.runtime)
   page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
   fresh_saved=native(page,READ_GAME_SAVED);assert fresh_saved['statistics']==expected,(fresh_saved,expected)
   # The saved current room is Wild West, so relaunch resumes there rather than in the Adoption Center.
   relaunched=native(page,AREA);fresh_start=relaunched
   if relaunched!='Family Room':travel(page,poll,tick,'global66aacc' if relaunched=='Adoption Center' else 'global66ab54',0x3c90 if relaunched=='Adoption Center' else 0x3ca4,'Family Room')
   _,fresh_admission,_=admit_native_case_pet_out(page,poll)
   travel(page,poll,tick,'global66ab54',0x3ca4,'Wild West')
   fresh=native(page,OUTCOME_STATE,module);fresh_rows=reward_rows(page,reward['path'],reward['selector']);fresh_case=native(page,CASE)
   assert fresh['statistics']==expected,(fresh,expected)
   assert len(fresh['prizes'])==len(fresh_rows)==1,(fresh,fresh_rows)
   assert fresh_rows[0]['id']==fresh['prizes'][0]['id'] and fresh['prizes'][0]['film'] and fresh['prizes'][0]['saveable'],(fresh,fresh_rows)
   assert Counter(fresh_case['rows'])==Counter(before_case['rows']),(before_case,fresh_case)
   persistence.update(freshSaved=fresh_saved,fresh=fresh,freshRows=fresh_rows,freshCase=fresh_case,admission=fresh_admission,relaunchedArea=fresh_start)
   page.screenshot(path=f'local/prairie-dog-{args.runtime}-outcome-reloaded.png')
   persistence['freshClosed']=close(page,poll)
   print(json.dumps({'stage':'prairie-dog-outcome-reloaded',**persistence}),flush=True)
  assert not errors,errors;assert before==hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
  print(json.dumps({'stage':'prairie-dog-accepted','runtime':args.runtime,'winningRequired':args.win,'rounds':rounds,'closed':closed,'persistence':persistence,'originalPetSha256':before}),flush=True)
 except Exception:
  if 'page' in locals():
   try:print(json.dumps({'stage':'prairie-dog-failure','errors':errors,'snapshot':page.evaluate(SNAPSHOT)}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'prairie-dog-failure-capture','error':str(capture)}),flush=True)
   try:print(json.dumps({'stage':'prairie-dog-native-failure','observation':native(page,'(R,C,G)=>({history:G.prairieObservation?.history??null,failure:G.prairieObservation?.failure??null,prizes:G.prairieObservation?.prizes??null})')}),flush=True)
   except Exception as capture:print(json.dumps({'stage':'prairie-dog-native-capture-error','error':str(capture)}),flush=True)
   try:page.screenshot(path=f'local/prairie-dog-{args.runtime}-failure.png')
   except Exception:pass
  raise
 finally:context.close()

def configure(parser):
 parser.add_argument('--win',action='store_true',help='Play legal board strategy for a bounded actual native win and prize')
 parser.add_argument('--max-rounds',type=int,default=6)
 parser.add_argument('--reload-outcome',action='store_true',help='Save and reopen the same profile; verify native counters and prize inventory')
 parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'local'/'prairie-dog',help='folder for the cat built for the run')
if __name__=='__main__':
 inventory.module_overlays=module_overlays;inventory.served=served
 inventory.main(run_case=run,configure=configure)
