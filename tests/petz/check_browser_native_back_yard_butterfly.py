"""Bounded room-owned Back Yard butterfly observation at public Game Speed3x.

One worker visit; stop at first room spawn or24due opportunities/60000updates/
1200wall seconds. Public3x scales native machine/monotonic clocks, not calendar time; no default-
speed or natural-duration claim. No RNG/native-field writes or clock stubbing.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_back_yard_inventory import STATE,validate
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import travel,SNAPSHOT
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_game_speed import choose,rows
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_back_yard_checkpoint import decode_alpo_info, assert_saved_bijection
ROOT=Path(__file__).parents[2]
# Dedicated observation: retain EXE Hole actors as well as DLL stock toys.
def checkpoint_state(source):
    for old,new in [
        ("const{nativeKitchenPropKind}", "const{isNativeHoleTable}=await import('/petz/native-sprite-hole.js');const{nativeKitchenPropKind}"),
        ("name:text(s.field3696),", "name:text(s.field3696),rawPath:text(s.field3896),canonicalHole:isNativeHoleTable(s.field0),"),
        ("props:all.filter", "holes:all.filter(p=>p.execution.field3b64===a&&isNativeHoleTable(p.execution.field0)).map(row),props:all.filter")]:
        assert source.count(old)==1,old
        source=source.replace(old,new)
    return source
CHECKPOINT_STATE=checkpoint_state(STATE)
BUDGET={'opportunities':24,'updates':60000,'wallSeconds':1200}

def observer_source(source):
    assert '__yardRoomButterfly' not in source, 'Observer already installed'
    def replace(old,new):
        nonlocal source
        assert source.count(old)==1,old
        source=source.replace(old,new)
    replace('if(area.fieldca8<shell().field368){',"if(area.fieldca8<shell().field368){const obs=globalThis.__yardRoomButterfly??={opportunities:[],branches:[],spawns:[]};obs.opportunities.push({tick:shell().field368,previousDeadline:area.fieldca8});")
    replace('function flowers(area,h,raw){',"function flowers(area,h,raw){const obs=globalThis.__yardRoomButterfly??={opportunities:[],branches:[],spawns:[]},prior=world.global66a810.actors.slice(0,world.global66a810.actorCount).filter(Boolean);obs.branches.push({tick:shell().field368});")
    old='createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1); //Oberon::MoveAlpoToHere'
    new=old+r"""
  {const s=toy.execution,f=s.field3c24,sh=shell();obs.spawns.push({tick:sh.field368,token:h.token(toy),newOwner:!prior.includes(toy),registered:world.global66a810.actors.slice(0,world.global66a810.actorCount).includes(toy),inArea:s.field3b64===area,module:s.field0.module.container,kind:nativeFamilyRoomToyKind(s.field0),selector:s.field399c,id:s.field3694&65535,point:[x,y],screen:[sh.field2b4,sh.field2b8],rect:[s.field140,s.field144,s.field148,s.field14c],saveable:!!s.flag366a,adjective2:s.field3acc,film:!!f,frame:f?.field112});}
"""
    replace(old,new)
    return source
TRACE='(R,C,G)=>G.__yardRoomButterfly??{opportunities:[],branches:[],spawns:[]}'

# Copies scalars while the successful capture/commit still owns the same task.
# No actor/heap view survives in the observation; only the latest record is kept.
CAPTURE_ROWS = r"""world=>{
 const area=world.global66a820,manager=world.global66a810;
 if(!area)return null;
 const text=b=>{const end=b.indexOf(0);if(end<0)throw Error('Unterminated checkpoint actor text');return String.fromCharCode(...b.subarray(0,end));};
 if(text(area.field32a)!=='Back Yard')return null;
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),stock=[],holes=[];
 for(const actor of all){const s=actor.execution;if(s.field3b64!==area)continue;
  const module=s.field0?.module?.container??null,hole=yardIsNativeHoleTable(s.field0);
  if(!hole&&module!=='Toyz/Watering Can.toy'&&module!=='Toyz/Stick.toy')continue;
  const row={rawPath:text(s.field3896),name:text(s.field3696),id:s.field3694&65535,selector:s.field399c,
   rect:[s.field140,s.field144,s.field148,s.field14c],properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),
   registered:true,inArea:true,saveable:!!s.flag366a,canonicalHole:hole,module};
  (hole?holes:stock).push(row);
 }
 return{stock,holes};
}"""

def checkpoint_observer(source):
    old='if(result.captured)optionCheckpoint.commit();return result;'
    new="if(result.captured){const committed=optionCheckpoint.commit();const rows=("+CAPTURE_ROWS+")(world);if(rows)globalThis.__yardCheckpoint={tick:world.getShlGlobals().field368,captured:true,committed,...rows,checkpoint:optionStorage.getItem(storageNamespace+':world-checkpoint.v1')};}return result;"
    assert source.count(old)==1
    assert 'yardIsNativeHoleTable' not in source
    return "import {isNativeHoleTable as yardIsNativeHoleTable} from './native-sprite-hole.js';\n"+source.replace(old,new)

def within_budget(updates,elapsed,opportunities,spawn_tick,start_tick):
    return (updates<=BUDGET['updates'] and elapsed<BUDGET['wallSeconds'] and
            opportunities<=BUDGET['opportunities'] and start_tick<=spawn_tick<=start_tick+BUDGET['updates'])


def run(browser,origin,out,proof):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    result={'status':'running','budget':BUDGET,'speed':'public3x','samples':[]}
    def save(stage,**values):
        result.update(stage=stage,**values)
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,**values}),flush=True)
    page=None;closed=False
    try:
        page,errors,poll,tick=start(context,origin,'worker');assert application_worker(page)
        travel(page,poll,tick,'global66aacc',0x3c90,'Back Yard')
        first=native(page,STATE,False);save('entry',initial=first);validate(first)
        assert not any(r['module']=='Toyz/Flowers.toy' and r['selector']==0 for r in first['toys']),first
        choose(page,'3x');menu=rows(page);save('public-speed',menu=menu)
        assert [r[1] for r in menu]==['false','false','false','true'],menu
        start_tick=tick();started=time.monotonic();baseline=native(page,TRACE)
        # Entry-created events, if any, are retained but do not count as a3x observation.
        baseline_count=len(baseline['opportunities']);baseline_spawn=len(baseline['spawns'])
        while True:
            snap=page.evaluate(SNAPSHOT);assert not snap['error'] and not errors,(snap,errors)
            trace=native(page,TRACE);elapsed=time.monotonic()-started;updates=tick()-start_tick
            count=len(trace['opportunities'])-baseline_count
            summary={'updates':updates,'wallSeconds':elapsed,'opportunities':count,'branches':len(trace['branches']),'spawns':len(trace['spawns'])}
            result['samples'].append(summary)
            save('observing',progress=summary,trace=trace)
            if updates>BUDGET['updates'] or elapsed>=BUDGET['wallSeconds'] or count>BUDGET['opportunities']:
                result['status']='incomplete';break
            spawned=trace['spawns'][baseline_spawn:]
            if spawned:
                spawn=spawned[0]
                assert within_budget(updates,elapsed,count,spawn['tick'],start_tick),summary
                assert spawn['newOwner'] and spawn['registered'] and spawn['inArea'],spawn
                assert (spawn['module'],spawn['kind'],spawn['selector'],spawn['adjective2'])==('Toyz/Flowers.toy','bfly',1,3),spawn
                assert spawn['film'] and not spawn['saveable'],spawn
                x,y=spawn['point'];right,bottom=spawn['screen']
                assert ((x in (-10,right+10) and 0<=y<bottom) or (y in (-10,bottom+10) and 0<=x<right)),spawn
                poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+30)
                after=native(page,STATE,False);validate(after);save('spawn-proven',spawn=spawn,after=after)
                deadline=time.monotonic()+30
                while True:
                    capture=native(page,'(R,C,G)=>G.__yardCheckpoint??null')
                    if capture and capture['captured'] and capture['tick']>spawn['tick']:break
                    assert time.monotonic()<deadline,('No fresh ordinary checkpoint',capture)
                    page.wait_for_timeout(100)
                checkpoint=capture['checkpoint']
                assert checkpoint,'Missing durable world checkpoint'
                # Persist bytes before decoding or asserting: failed rows remain diagnosable.
                (out/'checkpoint.json').write_text(checkpoint,encoding='utf-8')
                saved=decode_alpo_info(checkpoint,'Back Yard')
                stock=capture['stock']
                save('checkpoint',saved=saved,capture=capture,actualStock=stock,actualHoles=capture['holes'])
                assert sorted(r['module'] for r in stock)==['Toyz/Stick.toy','Toyz/Watering Can.toy'],stock
                # An unchanged durable generation may make commit return false.
                assert_saved_bijection(saved,stock,capture['holes'])
                assert not any(r['id']==spawn['id'] and r['selector']==1 for r in saved),saved
                result['status']='accepted';break
            if count>=BUDGET['opportunities'] or updates>=BUDGET['updates'] or elapsed>=BUDGET['wallSeconds']:
                result['status']='incomplete';break
            page.wait_for_timeout(1000)
        closed_state=close_game(page,poll);closed=True;save('closed',closed=closed_state)
        assert result['status']=='accepted','No room-owned spawn within preregistered budget'
        assert proof['requests']>0 and proof['checkpointRequests']>0,'Observer was not served'
    except Exception as error:
        result['error']=str(error)
        if result['status']!='incomplete':result['status']='failed'
        if page is not None:
            try:result['failureSnapshot']=page.evaluate('entryModule.applicationSession.snapshot()');page.screenshot(path=str(out/'failure.png'))
            except Exception as detail:result['failureEvidenceError']=str(detail)
            if not closed:
                try:result['closed']=close_game(page,poll);closed=True
                except Exception as detail:result['closeError']=str(detail)
        save(result['status']);raise
    finally:
        context.close();result['contextClosed']=True;save('terminal')

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    body=observer_source((ROOT/'web/petz/native-back-yard-lifecycle.js').read_text(encoding='utf-8')).encode('utf-8')
    def hashes():
        paths=sorted((ROOT/'web').rglob('*.js'))+[Path(__file__),ROOT/'tests/petz/check_browser_game_speed.py',ROOT/'tests/petz/check_browser_native_back_yard_inventory.py',ROOT/'tests/petz/check_browser_native_family_mode_upgrade.py',ROOT/'tests/petz/native_back_yard_checkpoint.py',ROOT/'tests/petz/native_checkpoint_options.py']
        return{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    app=checkpoint_observer((ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')).encode('utf-8')
    proof={'before':hashes(),'servedSha256':hashlib.sha256(body).hexdigest(),'servedCheckpointSha256':hashlib.sha256(app).hexdigest(),'requests':0,'checkpointRequests':0}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path.split('?')[0]=='/petz/browser-native-application.js':
                proof['checkpointRequests']+=1;self.send_data(200,app,'text/javascript; charset=utf-8');return
            if self.path.split('?')[0]=='/petz/native-back-yard-lifecycle.js':
                proof['requests']+=1;self.send_data(200,body,'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',out,proof)
            finally:browser.close()
        assert hashes()==proof['before'],'Source changed during observation'
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
if __name__=='__main__':main()
