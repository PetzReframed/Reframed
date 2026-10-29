"""Real page Gopher click and pet pickup/drop through native Prairie Dog turns.

Uses a separate optional-resource candidate; original saves and published assets
remain unchanged. The observer only delegates calls and records native state.
--win uses legal player moves for at most six rounds by default. Native turn
randomness and the full prize list remain unchanged; unavailable prizes fail
the acceptance rather than being replaced.
"""
import hashlib,json,time
from pathlib import Path
from tests import check_browser_native_wild_west_inventory as inventory
from tests.check_browser_native_options import start
from tests.check_browser_native_goto import AREA,PET,SAVED_PET,SNAPSHOT,travel
from tests.check_browser_native_wild_west_populated import close
from tests.check_browser_native_carrying import SCRUFF
from tests.check_browser_native_kitchen_interaction import POINT,centre
from tests.native_case_admission_browser import admit_native_case_pet
from tests.native_prairie_dog_player import choose_move
from tests.native_application_context import native,application_worker
from tests.prepare_native_prairie_dog_candidate import DEFAULT_DESTINATION,module_overlays

INSTALL="""async(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,old=w.dispatchWorldSpriteUpdateTask,oldLoad=w.loadNativeHostToyDownload;
 const{createNativeDownloadLoading}=await import('/native-download-loading.js');
 const o=G.prairieObservation={history:[],owned:[],prizes:[],last:null};
 const pet=()=>m.actors.slice(0,m.actorCount).find(a=>a&&(a.execution.field3694&65535)===3004);
 const rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const stats=s=>{const b=h.bytes(s.field4b64,0x5bc5c,8),d=new DataView(b.buffer,b.byteOffset,8);return{wins:d.getInt32(0,true),played:d.getInt32(4,true)};};
 // Delegate the identical native download boundary, recording only real prizes.
 w.loadNativeHostToyDownload=function(...args){const winning=area.field9d4?.field4?.execution.field3c6c===7,request=winning?{path:String.fromCharCode(...args[1]).split('\\0')[0],selector:args[2]}:null;if(request)o.prizes.push(request);const actor=oldLoad?oldLoad.apply(this,args):createNativeDownloadLoading(w,h).load(...args);if(request)request.token=actor?h.token(actor):0;return actor;};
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

def run(browser,origin,args):
 assert any(e['key']=='miniGames' for e in json.loads((args.bundle/'manifest.json').read_text())['entries']),'Prairie Dog requires the actual optional MiniGame resource packet'
 original=Path(SAVED_PET).read_bytes();before=hashlib.sha256(original).hexdigest();context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page,errors,poll,tick=start(context,origin,args.runtime)
  page.locator('input[type=file]').set_input_files({'name':'Pouncer.pet','mimeType':'application/octet-stream','buffer':original})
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
  _,admission,_=admit_native_case_pet(page,poll)
  travel(page,poll,tick,'global66ab54',0x3ca4,'Wild West')
  pets=native(page,PET);assert len(pets)==1 and pets[0]['inCurrentArea'],pets
  first=native(page,INSTALL);assert first['controller'] and not first['controller']['active'],first
  print(json.dumps({'stage':'prairie-dog-ready','runtime':args.runtime,'admission':admission,'state':first}),flush=True)
  rounds=[]
  for round_index in range(args.max_rounds if args.win else 1):
   if round_index:first=native(page,INSTALL)
   point=native(page,POINT,centre(first['gopher']['rect']));page.mouse.move(point['x'],point['y']);page.mouse.down();ticks(2);page.mouse.up()
   started=wait(lambda s:s['game'] is not None,'actual Gopher click starts controller')
   assert started['controller']['type']==5 and started['controller']['active'],started
   print(json.dumps({'stage':'prairie-dog-started','state':started}),flush=True)
   moves=[]
   while True:
    ready=wait(lambda s:s['game'] is None or s['game']['state']==3,'native player turn or completed game')
    if ready['game'] is None:break
    board=ready['game']['board'];index=choose_move(board) if args.win else board.index(2);target=centre(ready['game']['grid'][index]);grabbed=None
    for attempt in range(60):
     point=native(page,SCRUFF)
     if point and not point.get('missing'):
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
     if r[0]+8<=mid[0]<r[2]-8 and r[1]+8<=mid[1]<r[3]-8:break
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
  closed=close(page,poll)
  assert not errors,errors;assert before==hashlib.sha256(Path(SAVED_PET).read_bytes()).hexdigest()
  print(json.dumps({'stage':'prairie-dog-accepted','runtime':args.runtime,'winningRequired':args.win,'rounds':rounds,'closed':closed,'originalPetSha256':before}),flush=True)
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
 parser.set_defaults(bundle=DEFAULT_DESTINATION)
 parser.add_argument('--win',action='store_true',help='Play legal board strategy for a bounded actual native win and prize')
 parser.add_argument('--max-rounds',type=int,default=6)
if __name__=='__main__':
 inventory.module_overlays=module_overlays
 inventory.main(run_case=run,configure=configure)
