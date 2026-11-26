"""Single stationary held-hoop trial using public obstacle-course input.

Retains the existing slalom/bridge/table controls. Picks the exact OC Gold Hoop
once, holds its initial horizontal centre at a visible height derived from the
pet's current height and the native floor, then never chases the pet. When the
game takes the hoop back, the check holds it out again once it lies where it
rested, MAX_HOLDS holds in all; a hoop that is gone because the cat passed it
ends the hold as the game transition it is. The cat is
built for the run and has never been praised at a hoop, so once the hoop is held
the check teaches it through the game's own learning routine
(Personality::ReinforceAssociation 530560: REWARDS rewards of goal 55, jump
through the hoop, with the held hoop as its object), as a player praises a cat
that jumped. Stops on native loss of cursor ownership after the last hold, 3600 updates or
600 wall seconds; the record names the goal queue and the cat's learned scores in goal
55's category before and after the teaching. No regrab while a hold lasts, no direct
goal, RNG or trait writes, no clock seam.
"""
import argparse, hashlib, inspect, json, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz import check_browser_native_obstacle_course as base
from tests.petz.check_browser_native_goto import built_cat
from tests.petz.check_browser_native_family_mode_upgrade import close_game

ROOT=Path(__file__).parents[2]
BUDGET={'updates':3600,'wallSeconds':600}
FINAL_BUDGET={'updates':600,'wallSeconds':60}


def wait_final_outcome(initial,read,tick,now,pause):
    begin=tick();started=now();state=initial;transitions=[]
    while True:
        decision={'updates':tick()-begin,'wallSeconds':now()-started}
        game=state['game'];phase=game['state'] if game else None
        if not transitions or transitions[-1]!=phase:transitions.append(phase)
        if decision['updates']>=FINAL_BUDGET['updates'] or decision['wallSeconds']>=FINAL_BUDGET['wallSeconds']:
            return state,{'reason':'budget','decision':decision,'states':transitions,'budget':FINAL_BUDGET,'observed':state}
        if game is None or phase in (6,7):
            return state,{'reason':'terminal','decision':decision,'states':transitions,'budget':FINAL_BUDGET,'observed':state}
        pause();state=read()


def within_budget(updates,wall_seconds):
    return updates<BUDGET['updates'] and wall_seconds<BUDGET['wallSeconds']

def imported_test_helpers():
    return sorted({Path(module.__file__).resolve() for name,module in sys.modules.copy().items()
                   if name.startswith('tests.') and getattr(module,'__file__',None)
                   and Path(module.__file__).resolve().is_relative_to(ROOT/'tests')})

def replace_once(source,old,new):
    assert source.count(old)==1,old
    return source.replace(old,new)

def filter_observer(source):
    """Observe actual filter calls/child results, never invoke the filter again."""
    source=replace_once(source,' const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),',
      " let observation=null; const v=(a,s,...args)=>{const result=child(a,a.execution.field0,s,...args);if(observation)observation.calls.push({slot:s,result:typeof result==='number'||typeof result==='boolean'?result:null});return result;},")
    source=replace_once(source,' function filter(descriptor,owner,mode,',' function originalFilter(descriptor,owner,mode,')
    return replace_once(source,' return{filter};',r''' function filter(...args){
  const trace=globalThis.obstacleHoopTrace;
  if(!trace?.enabled)return originalFilter.apply(this,args);
  const prior=observation,row={tick:world.getShlGlobals().field368,mode:args[2],target:trace.token?.(args[5]?.fieldc)??0,calls:[]};
  observation=row;
  try{const result=originalFilter.apply(this,args);row.result=result;return result;}
  catch(error){row.error=String(error?.stack??error);throw error;}
  finally{observation=prior;trace.filters.push(row);if(trace.filters.length>512){trace.filters.shift();trace.filterDropped++;}}
 }
 return{filter};''')

def plan_observer(source):
    assert 'obstacleHoopTrace' not in source,'Plan observer already installed'
    call='yield* ownerTask(actor,s.field0,0x6e0,0x20e,0,plan.field14,plan.field24,1);'
    return replace_once(source,call,r'''{
     const trace=globalThis.obstacleHoopTrace;
     const record=stage=>{if(trace?.enabled){trace.actions.push({stage,tick:world.getShlGlobals().field368,phase:plan.field38,action:0x20e,target:trace.token(plan.field14)});if(trace.actions.length>128)trace.actions.shift();}};
     record('request');'''+call+'''record('returned');
    }''')

EXTRA_INSTALL=r'''
 const tr=G.obstacleHoopTrace={enabled:false,rows:[],filters:[],actions:[],filterDropped:0,last:null,saw526:false,sawLatch:false,lostOwnership:false};
 const previous=w.dispatchWorldSpriteUpdateTask;
 const token=p=>p?h.token(p):0;
 tr.token=token;
 tr.pet=()=>pets()[0]??null;
 tr.hoop=()=>{const game=area.field9d4?.field4,ob=game?.execution.field4288;return ob?.execution.field0?.address===0x5c1718?ob.execution.field3c6c:null;};
 tr.read=()=>{
  const p=pets()[0],s=p?.execution,game=area.field9d4?.field4,ob=game?.execution.field4288;
  const hoop=ob?.execution.field0?.address===0x5c1718?ob.execution.field3c6c:null,hs=hoop?.execution;
  if(tr.enabled){tr.saw526 ||= s?.field4b30===526;tr.sawLatch ||= w.global66b978===1;if(hs&&hs.field3c38!==w.global66a338)tr.lostOwnership=true;}
  const queue=s?s.field3d50.field14.filter(g=>g.field4>0).map(g=>({goal:g.field4,step:g.field3c,plan:g.field40.field4,phase:g.field40.field38,target:token(g.field14),planTarget:token(g.field40.field14),point:[g.field40.field70,g.field40.field74]})):[];
  return{tick:R.snapshot().tick,action:s?.field4b30,state:p?.stateMachine.field4,queue,latch:w.global66b978,
   hoop:hs?{token:token(hoop),id:hs.field3694&65535,module:hs.field0.module.container,rect:rect(hs),grab:[hs.field3bb0,hs.field3bb4,hs.field3bb8,hs.field3bbc],held:hs.field3c38===w.global66a338,parent:token(hs.field3b64)}:null};
 };
 w.dispatchWorldSpriteUpdateTask=function*(...args){
  const result=yield*previous.apply(this,args);
  if(o.pet.length>512)o.pet.splice(0,o.pet.length-512);
  if(tr.enabled&&args[0]===pets()[0]){const row=tr.read(),sig=JSON.stringify({...row,tick:0});if(sig!==tr.last){tr.last=sig;tr.rows.push(row);if(tr.rows.length>1024)tr.rows.shift();}}
  return result;
 };
 const restore=o.restore;o.restore=()=>{w.dispatchWorldSpriteUpdateTask=previous;restore();};
'''

CLIENT_BOUNDS=r'''R=>{const{world,windows}=R.owners,client=windows.clientElement(world.getShlGlobals().field540);
 const width=client.clientWidth,height=client.clientHeight;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Positive game client dimensions required');
 return[0,0,width,height];}'''


def check_placement_bounds(placement,rect):
    left,top,right,bottom=placement['screen'];x,y=placement['x'],placement['y']
    assert left+(rect[2]-rect[0])/2+10<x<right-(rect[2]-rect[0])/2-10,(placement,rect)
    assert top+(rect[3]-rect[1])/2+10<y<bottom-(rect[3]-rect[1])/2-10,(placement,rect)


def cleanup_failure(page,poll,out,primary,close_native=close_game):
    record={'primaryError':str(primary),'releaseErrors':[]}
    for button in ('left','right'):
        try:page.mouse.up(button=button)
        except Exception as error:record['releaseErrors'].append(str(error))
    try:
        if page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
            record['closed']=close_native(page,poll)
        else:record['alreadyClosed']=True
    except Exception as error:record['closeError']=str(error)
    (out/'failure-cleanup.json').write_text(json.dumps(record,indent=2),encoding='utf-8')
    print(json.dumps({'stage':'obstacle-course-failure-cleanup',**record}),flush=True)
    return record


PLACEMENT=r'''async(R,C,G)=>{
 const{world:w}=R.owners,{createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js');
 const row=G.obstacleHoopTrace.read(),pet=G.obstacleObservation.read().pet,sh=w.getShlGlobals(),a=w.global66a820;
 if(!row.hoop||!pet)throw Error('Exact game hoop and pet required');
 const r=row.hoop.rect,x=(r[0]+r[2])/2,height=pet.rect[3]-pet.rect[1];
 const floor=createNativePetRestoredAdmission(w).floor(a,a.field0,{field0:x,field4:r[3]});
 // Area+bc is the upper boundary of the walkable floor region, not the
 // pet's foot elevation. Restored admission samples y between it and bottom.
 // Keep the fixed hoop centre at least half a pet height below that boundary.
 const y=Math.ceil(Math.max(floor+height/2,((r[1]+r[3])/2)-height/2));
 return{row,x,y,floor,petHeight:height,screen:CLIENT_BOUNDS(R)};
}'''.replace('CLIENT_BOUNDS', '('+CLIENT_BOUNDS+')')

# Teaching, bounded at REWARDS rewards: goal 55 (jump through the hoop) with the held Gold Hoop as its object, through
# Personality::ReinforceAssociation 530560, which a pet runs when the player rewards its goal. Each reward adds 1 to
# the cat's association with the hoop in goal 55's category, as in the Music Box viewport test.
REWARDS=25
# The holds of the hoop in all, when the game takes the cursor back (see rehold in HELP).
MAX_HOLDS=3
TEACH=r'''async(R,C,G,rewards)=>{const {world:w,heap:h}=R.owners,tr=G.obstacleHoopTrace,pet=tr.pet(),hoop=tr.hoop();
 if(!pet||!hoop)throw Error('Teaching needs the pet and the held hoop');
 const [{createNativePersonalityReinforcement,copyNativeReinforcementGoal},{createNativePetGoalNotification},{createNativeHeapRecordViews},{createNativeReferenceLink}]=await Promise.all([import('/petz/native-personality-reinforcement.js'),import('/petz/native-pet-goal-notification.js'),import('/petz/native-actor-storage.js'),import('/petz/native-reference-link.js')]);
 const s=pet.execution;w.getNativePersonalityReinforcementStackBytes??=n=>new Uint8Array(n).fill(0xa5);
 const raw=h.registerStackStorage(new Uint8Array(0x140)),cleanup=createNativePetGoalNotification(w),token=cleanup.projectGoal(createNativeHeapRecordViews(h,raw),0),links=createNativeReferenceLink(w);
 copyNativeReinforcementGoal(token,s.field3d50.field14[0],w);token.field4=55;links.assign(token.field8,hoop);links.assign(token.field18,null);
 for(let n=0;n<rewards;n++)createNativePersonalityReinforcement(w).reinforce(s.field3d44,token,1,1);
 cleanup.destroyGoal(token);h.releaseStackStorage(raw);return rewards;}'''
# The cat's learned scores in goal 55's category (its relationship rows, as tests/petz/native-player-interaction-fixture.js
# relationsOf reads them), by the sprite identifier the rows use (the Gold Hoop's: 10100); toyId is its toy ID.
LEARNED=r'''async(R,C,G)=>{const {world:w,heap:h}=R.owners,pet=G.obstacleHoopTrace.pet(),hoop=G.obstacleHoopTrace.hoop();
 const {nativeReinforcementGoalDescriptor}=await import('/petz/native-personality-reinforcement.js'),category=nativeReinforcementGoalDescriptor(w,55).field28;
 const dv=b=>new DataView(b.buffer,b.byteOffset,b.byteLength),raw=pet.execution.field4b64.field5bb7c,m=dv(h.bytes(raw,0,0x48)),owner=new Map(),scores={};
 const indexes=row=>{const n=dv(row).getInt32(8,true),p=n?h.readPointer(row,4):null;return Array.from({length:n},(_,i)=>dv(h.bytes(p,i*4,4)).getInt32(0,true));};
 const vn=m.getInt32(0x28,true),values=vn?dv(h.bytes(h.readPointer(raw,0x24),0,vn*4)):null;
 for(let i=0;i<m.getInt32(0x10,true);i++){const row=h.bytes(h.readPointer(raw,0xc),i*36,36);for(const k of indexes(row))owner.set(k,dv(row).getInt16(32,true));}
 for(let i=0;i<m.getInt32(0x1c,true);i++){const row=h.bytes(h.readPointer(raw,0x18),i*20,20);if(dv(row).getInt16(16,true)!==category)continue;for(const k of indexes(row))scores[owner.get(k)]=values.getInt32(k*4,true);}
 return{category,toyId:hoop?hoop.execution.field3694&65535:null,scores};}'''

HELP=r'''  def help_hoop(g,passed):
   trace=lambda:native(page,'(R,C,G)=>G.obstacleHoopTrace.read()')
   # The hoop obstacle has ended: passed (or the game is over).
   transition=lambda s:s['game'] is None or s['game']['passed']>passed or s['game']['state'] in(6,7)
   def hold():
    placement=native(page,HOOP_PLACEMENT);r=placement['row']['hoop']['grab']
    if r[0]>=r[2] or r[1]>=r[3]:r=placement['row']['hoop']['rect']
    pointer=native(page,POINT,centre(r));page.mouse.move(pointer['x'],pointer['y']);page.mouse.down();ticks(3)
    grabbed=trace();assert grabbed['hoop'] and grabbed['hoop']['held'],('single hoop pickup missed',grabbed)
    assert grabbed['hoop']['token']==placement['row']['hoop']['token'],grabbed
    rect=grabbed['hoop']['rect'];left,top,right,bottom=placement['screen'];x,y=placement['x'],placement['y']
    check_placement_bounds(placement,rect)
    current=native(page,POINT,centre(rect));target=native(page,POINT,[x,y])
    page.mouse.move(pointer['x']+target['x']-current['x'],pointer['y']+target['y']-current['y'],steps=8);ticks(3)
    fixed=trace();assert fixed['hoop']['held'],fixed
    return placement,fixed
   placement,fixed=hold();holds=[{'tick':fixed['tick']}];rest=placement['row']['hoop']['parent']
   def rehold(r):
    # The game took the hoop back (the cat took it or knocked it out of the hand). As a player would, the check
    # holds it out again once it lies where it rested before, MAX_HOLDS holds in all, and reports each.
    nonlocal placement,fixed
    holds[-1].update(lost=r['tick'] if r else None,queue=r['queue'] if r else None)
    if len(holds)>=MAX_HOLDS:return False
    page.mouse.up()
    for _ in range(40):
     ticks(10);now=trace()
     if transition(read()):return False
     if now['hoop'] and not now['hoop']['held'] and now['hoop']['parent']==rest:break
    else:return False
    native(page,'(R,C,G)=>{G.obstacleHoopTrace.lostOwnership=false;}')
    placement,fixed=hold();holds.append({'tick':fixed['tick']});print(json.dumps({'stage':'stationary-hoop-held-again','holds':holds}),flush=True);return True
   learned_before=native(page,LEARNED);native(page,TEACH,REWARDS)
   taught={'rewards':REWARDS,'before':learned_before,'after':native(page,LEARNED)}
   print(json.dumps({'stage':'stationary-hoop-taught',**taught}),flush=True)
   native(page,'(R,C,G)=>{G.obstacleHoopTrace.enabled=true;}')
   begin=tick();started=time.monotonic();reason='budget';decision=None
   try:
    while True:
     # The trace is read before the game: a pass ends the hoop obstacle and adds to the passed count in one call
     # (590170), so a hoop the trace no longer finds is a pass the later game read shows. Read the other way round, the
     # pass fell between the reads and looked like a hoop taken from the hand.
     r=trace();s=read()
     lost=native(page,'(R,C,G)=>G.obstacleHoopTrace.lostOwnership')
     decision={'updates':tick()-begin,'wallSeconds':time.monotonic()-started}
     if not within_budget(decision['updates'],decision['wallSeconds']):break
     if transition(s):reason='game-transition';break
     if lost or not r['hoop'] or not r['hoop']['held']:
      if rehold(r):continue
      reason='game-transition' if transition(read()) else 'cursor-ownership-lost';break
     page.wait_for_timeout(100)
   finally:
    diagnostic=native(page,'(R,C,G)=>({rows:G.obstacleHoopTrace.rows,filters:G.obstacleHoopTrace.filters,actions:G.obstacleHoopTrace.actions,filterDropped:G.obstacleHoopTrace.filterDropped,last:G.obstacleHoopTrace.read(),saw526:G.obstacleHoopTrace.saw526,sawLatch:G.obstacleHoopTrace.sawLatch,lostOwnership:G.obstacleHoopTrace.lostOwnership})')
    record={'reason':reason,'placement':placement,'fixed':fixed,'holds':holds,'taught':taught,'goalQueue':trace()['queue'],'learned':native(page,LEARNED),'decision':decision,'updates':tick()-begin,'wallSeconds':time.monotonic()-started,'trace':diagnostic}
    hoop_proof.update(record)
    (args.out/'hoop.json').write_text(json.dumps(record,indent=2),encoding='utf-8')
    page.screenshot(path=str(args.out/'hoop-terminal.png'))
    print(json.dumps({'stage':'stationary-hoop-terminal',**record}),flush=True)
    native(page,'(R,C,G)=>{G.obstacleHoopTrace.enabled=false;}')
    # Successful pass keeps the stationary public hold through the final grin.
    if reason!='game-transition':page.mouse.up();ticks(2)
  hoop_proof={}
  helpers={'slalom':help_slalom,'bridge':help_bridge,'table':help_table,'hoop':help_hoop}
'''

def build_run():
    source=inspect.getsource(base.run)
    source=replace_once(source,"context=browser.new_context(viewport={'width':1200,'height':900})","context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')")
    source=replace_once(source,"  helpers={'slalom':help_slalom,'bridge':help_bridge,'table':help_table}\n",HELP)
    source=replace_once(source,"   ended=wait(gone(passed_before),'the pet passes '+NAMES[index],args.wait_ticks)","   ended=read() if NAMES[index]=='hoop' else wait(gone(passed_before),'the pet passes '+NAMES[index],args.wait_ticks)")
    source=replace_once(source,"   result='passed' if ended and ended['game'] and ended['game']['passed']>passed_before else 'ended' if ended else 'timeout'","   result='passed' if ended and ended['game'] and ended['game']['passed']>passed_before else 'incomplete' if NAMES[index]=='hoop' else 'ended' if ended else 'timeout'")
    source=source.replace("f'local/mini-game-obstacle/obstacle-{args.runtime}-", "f'{args.out}/obstacle-{args.runtime}-")
    source=replace_once(source,"  print(json.dumps({'stage':'obstacle-course-accepted'", "  assert won,'Incomplete: stationary held hoop did not produce a public course win; diagnostics and clean quit retained'\n  assert hoop_proof.get('reason')=='game-transition',hoop_proof\n  proof=hoop_proof['trace'];assert proof['saw526'] and proof['sawLatch'] and not proof['lostOwnership'],hoop_proof\n  assert any(a['stage']=='request' and a['target']==hoop_proof['fixed']['hoop']['token'] for a in proof['actions']),hoop_proof\n  print(json.dumps({'stage':'obstacle-course-accepted'")
    source=replace_once(source,'  s=read();quit_pressed=False', '''  s=read();quit_pressed=False
  final_proof=None
  if s['game'] is not None and s['game']['passed']>=4:
   s,final_proof=wait_final_outcome(s,read,tick,time.monotonic,lambda:page.wait_for_timeout(100))
   (args.out/'final-transition.json').write_text(json.dumps(final_proof,indent=2),encoding='utf-8')
   print(json.dumps({'stage':'obstacle-course-final-transition',**final_proof}),flush=True)
  release_before=read()
  page.mouse.up(button='left');page.mouse.up(button='right');ticks(2)
  release_proof={'before':release_before,'after':read(),'finalOutcome':final_proof}
  (args.out/'public-release.json').write_text(json.dumps(release_proof,indent=2),encoding='utf-8')
  print(json.dumps({'stage':'obstacle-course-public-release',**release_proof}),flush=True)''')
    namespace=dict(base.__dict__)
    source=replace_once(source,"  assert hoop_proof.get('reason')=='game-transition',hoop_proof", "  assert hoop_proof.get('reason')=='game-transition',hoop_proof\n  decision=hoop_proof['decision'];assert within_budget(decision['updates'],decision['wallSeconds']),hoop_proof")
    source=replace_once(source,' except Exception:\n', ' except Exception as primary:\n')
    source=replace_once(source,'  raise\n finally:context.close()', "  if 'page' in locals():\n   try:cleanup_failure(page,poll,args.out,primary)\n   except Exception as cleanup:print(json.dumps({'stage':'obstacle-course-failure-cleanup-error','primaryError':str(primary),'error':str(cleanup)}),flush=True)\n  raise\n finally:context.close()")
    namespace['cleanup_failure']=cleanup_failure
    namespace['close']=close_game  # Successful save/reload paths assert every native owner group.
    namespace['check_placement_bounds']=check_placement_bounds
    namespace['wait_final_outcome']=wait_final_outcome
    namespace['within_budget']=within_budget
    namespace['INSTALL']=replace_once(base.INSTALL,' return o.read();',EXTRA_INSTALL+' return o.read();')
    namespace['HOOP_PLACEMENT']=PLACEMENT
    namespace.update(TEACH=TEACH,LEARNED=LEARNED,REWARDS=REWARDS,MAX_HOLDS=MAX_HOLDS)
    exec(compile(source,__file__+' (reused public course workflow)','exec'),namespace)
    return namespace['run'],source,namespace['INSTALL']

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['worker','main'],default='worker')
    parser.add_argument('--evidence-prefix',required=True)
    args=parser.parse_args();args.out=ROOT/args.evidence_prefix;args.out.mkdir(parents=True,exist_ok=False)
    args.wait_ticks=1200;args.no_help=False;args.reload_outcome=True
    base.CAT_FILE=built_cat(args.out)  # before build_run, which copies the course check's module values
    run,generated,install=build_run();(args.out/'generated-run.py').write_text(generated,encoding='utf-8')
    body=filter_observer((ROOT/'web/petz/native-goal-hoop-filter.js').read_text(encoding='utf-8')).encode('utf-8')
    plan=plan_observer((ROOT/'web/petz/native-plan-jump-through-hoop.js').read_text(encoding='utf-8')).encode('utf-8')
    paths=sorted(p for folder in ('web','build/resources/petz/native-application') for p in (ROOT/folder).rglob('*') if p.is_file())+imported_test_helpers()+[Path(__file__),Path(base.CAT_FILE),ROOT/'build/resources/petz/native-application-fonts.json']
    hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes(),'servedFilterSha256':hashlib.sha256(body).hexdigest(),'servedPlanSha256':hashlib.sha256(plan).hexdigest(),'budget':BUDGET,'requests':0,'planRequests':0}
    (args.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    handler=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(handler):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path.split('?')[0]=='/petz/native-plan-jump-through-hoop.js':
                proof['planRequests']+=1;self.send_data(200,plan,'text/javascript; charset=utf-8');return
            if self.path.split('?')[0]=='/petz/native-goal-hoop-filter.js':
                proof['requests']+=1;self.send_data(200,body,'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args)
            finally:browser.close()
        assert proof['requests'] and proof['planRequests'] and hashes()==proof['before'],proof
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
        (args.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')

if __name__=='__main__':main()
