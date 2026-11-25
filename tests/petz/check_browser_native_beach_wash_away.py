"""Real Case toy placement followed by an unforced Beach wave retirement.

Bounded observation, never a random retry: missing geometry/capture reports
incomplete. Public Cheat Options > Unlock supported toys supplies Case inventory
only; real Case pickup creates the selected toy. Green Shell checkpoint exclusion
precedes capture by original Beach rules; only the native wave trace proves deletion. No actor, RNG, animation phase or native
clock is assigned. Each --evidence-prefix is a new directory; reuse is refused.
"""
import argparse
import hashlib
import json
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT
from tests.petz.check_browser_case_search import STATE as CASE
from tests.petz.check_browser_native_family_mode_upgrade import close_game, FIELDS
from tests.petz.check_browser_native_back_yard_inventory import saved_toys
from tests.petz.native_application_context import native, application_worker

ROOT = Path(__file__).parents[2]
BONE = 'Toyz/Bone.toy'
TOYS = {'bone':BONE,'green-shell':'Toyz/Green Shell.toy'}
DISK = 'Toyz/Green Flying Disk.toy'
MAX_UPDATES = 3000
MAX_SECONDS = 240

# Called only beside existing native decisions; copies fields and never calls
# a native virtual, RNG, allocator, or gameplay service.
SAMPLE = r"""
 function observeBeachWave(actor,phase,px=null,py=null){
  const o=globalThis.beachWashObservation;if(!o)return;
  const s=actor.execution,h=nativeRuntimeMemoryFor(actor),sh=world.getShlGlobals();
  const r=p=>{const z=p.execution;return[z.field140,z.field144,z.field148,z.field14c];};
  let target=null;if(o.target){try{h.bytes(o.target);const z=o.target.execution;target={id:z.field3694&65535,rect:r(o.target),inArea:z.field3b64===world.global66a820,held:z.field3c38===world.getCursorSprite(),pending:!!z.flag1c8};}catch(e){if(!/has not been freed/.test(e.message))throw e;target={freed:true};}}
  const captured=!!o.target&&s.field3cac.fieldc===o.target;
  const frame=(s.field3c24.field112<<16)>>16,crest=frame===s.field3ca8;
  if(phase==='before'){if(crest){const box=r(actor);o.zone=[px-60,box[1],px+60,Math.min(box[1]+30,box[3]-1)];if(!o.atCrest)o.crests++;}o.atCrest=crest;}
  if(crest||captured||o.wasCaptured){o.rows.push({tick:sh.field368,phase,frame,crest,crestCount:o.crests,captured,target,zone:o.zone,bottom:sh.field2b8,sink:[s.field3cbc,s.field3cc0,s.field3cc4,s.field3cc8]});if(o.rows.length>12000)throw Error('Beach observer bound exceeded');}
  o.wasCaptured=captured;o.lastCaptured=captured;
 }
"""


def observed_source():
    source = (ROOT/'web/petz/native-beach-props.js').read_text(encoding='utf-8')
    begin = ' function waveAfterUpdate(actor){'
    start = source.index(begin)
    end = source.index('\n function invoke(actor,table,slot,...args){', start)
    body = source[start:end]
    needle = 'return scratch(actor,0x80,(h,raw,views)=>{'
    assert body.count(needle) == 1
    body = body.replace(needle, 'try{return scratch(actor,0x80,(h,raw,views)=>{')
    needle = 'const point=invoke(actor,s.field0,0x34,views.record(0,8)),px=point.field0,py=point.field4;'
    assert body.count(needle) == 1
    body = body.replace(needle, needle+"observeBeachWave(actor,'before',px,py);")
    assert body.endswith('});}')
    body = body[:-4]+"});}finally{observeBeachWave(actor,'after');}}"
    source = source[:start]+SAMPLE+body+source[end:]
    needle = 'function toyVirtual(toy,slot,...args){'
    assert source.count(needle) == 1
    source = source.replace(needle, needle+"const o=globalThis.beachWashObservation;if(o?.target===toy&&slot===0x6c)(o.deletions??=[]).push({tick:world.getShlGlobals().field368,args});")
    return source.encode('utf-8')


STATE = r"""(R,C,G)=>{
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const row=p=>{const s=p.execution;return{id:s.field3694&65535,module:s.field0?.module?.container,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],inArea:s.field3b64===a,held:s.field3c38===w.getCursorSprite(),pending:!!s.flag1c8};};
 const o=G.beachWashObservation;let target=null;
 if(o?.target){try{h.bytes(o.target);target={...row(o.target),registered:all.includes(o.target)};}catch(e){if(!/has not been freed/.test(e.message))throw e;target={freed:true};}}
 return{tick:R.snapshot().tick,roster:w.global66aa04,mode:w.getShlGlobals().field278,target,
 toys:all.filter(p=>p.execution.field0?.module?.container?.startsWith('Toyz/')&&p.execution.field3b64===a).map(row),
 observation:o?{crests:o.crests,zone:o.zone,rows:o.rows,lastCaptured:o.lastCaptured,deletions:o.deletions??[]}:null};
}"""
INSTALL = r"""(R,C,G)=>{if(G.beachWashObservation)throw Error('Observer already installed');G.beachWashObservation={target:null,crests:0,rows:[],zone:null,wasCaptured:false,lastCaptured:false};return true;}"""
TRACK = r"""(R,C,G,module)=>{const{world:w,manager:m}=R.owners,rows=m.actors.slice(0,m.actorCount).filter(p=>p?.execution.field0?.module?.container===module&&p.execution.field3c38===w.getCursorSprite());if(rows.length!==1)throw Error('Expected exactly one real cursor-held Bone');G.beachWashObservation.target=rows[0];return true;}"""


class Incomplete(Exception):
    pass


def run(browser, origin, runtime, evidence_dir, toy):
    module=TOYS[toy];name=module.removeprefix('Toyz/').removesuffix('.toy')
    picked=lambda row:row['module']==module and row['id']==bone['id']
    context = browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    output = evidence_dir/'evidence.json'
    evidence = {'runtime':runtime,'toy':toy,'status':'running','scope':'public Unlock supported toys inventory setup; real Case/pointer input; natural waves; 3000 updates/240 seconds; no forced actor/wave state or RNG'}
    def save(stage, **values):
        evidence.update(stage=stage,**values)
        output.write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime,**values}),flush=True)
    try:
        page,errors,poll,tick = start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        travel(page,poll,tick,'global66aacc',0x3c90,'Beach')
        assert native(page,AREA) == 'Beach'
        native(page,INSTALL)
        initial = native(page,STATE)
        assert initial['roster']==0 and initial['mode']==2, initial
        assert len([r for r in initial['toys'] if r['module']==DISK])==1, initial
        if toy=='bone':assert not any(r['module']==BONE for r in initial['toys']), initial
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=60)
        def move(x,y):
            point=native(page,POINT,[x,y]);page.mouse.move(point['x'],point['y'],steps=4);wait(2)
        # Reuse the public menu helper and the Case-search acceptance's real
        # unlock workflow. This changes availability, not native toy/wave state.
        menu(page, '^Cheat Options')
        panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
        busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy);unlock_supported_toys(panel);poll(busy)
        assert panel.locator('[role=alert]').inner_text()==''
        panel.get_by_role('button',name='Close window',exact=True).click();wait(10)
        case=native(page,CASE)
        save('inventory-unlocked',initial=initial,case=case)
        assert case['open']==1 and any(p.replace('\\','/').lower().endswith('/'+name.lower()+'.toy') for p in case['paths']), case
        page.locator('[data-case-search-button=true]').click()
        page.locator('[data-case-search-field=true] input').fill(name)
        wait(5);case=native(page,CASE)
        cells=[i for i,index in enumerate(case['shown']) if index>=0 and case['paths'][index].replace('\\','/').lower().endswith('/'+name.lower()+'.toy')]
        assert len(cells)==1, case
        move(*case['cells'][cells[0]]);page.mouse.down();wait(4)
        native(page,TRACK,module)
        held=native(page,STATE);bone=held['target'];
        assert not any(picked(row) for row in initial['toys']), (initial,bone)
        p=bone['properties'];r=bone['rect']
        save('toy-preflight',held=held)
        assert bone['held'] and p[0]==6 and p[2] not in (16,28) and p[8]<=50 and p[4]!=100, held
        if r[2]-r[0]>120 or r[3]-r[1]>30:
            raise Incomplete('Original held toy bounds do not fit the source catch strip')
        # Holding the actual toy permits passive geometry discovery without
        # placing another actor or altering wave timing.
        begun=tick();deadline=time.monotonic()+MAX_SECONDS
        def bounded():
            if tick()-begun>MAX_UPDATES or time.monotonic()>deadline:
                raise Incomplete('Natural capture/retirement not observed within fixed budget')
        while True:
            bounded();state=native(page,STATE)
            if state['observation']['zone'] is not None:break
            wait(4)
        zone=state['observation']['zone'];width=r[2]-r[0];height=r[3]-r[1]
        if width>zone[2]-zone[0] or height>zone[3]-zone[1]:
            raise Incomplete('Observed natural crest strip does not fit picked toy bounds')
        start_crests=state['observation']['crests']
        target=[(zone[0]+zone[2])/2,(zone[1]+zone[3])/2]
        move(*target)
        aligned=native(page,STATE)['target']['rect']
        # Mouse pickup can retain a noncentral grip; correct that real grip
        # through a second pointer move rather than assigning a toy position.
        move(target[0]+target[0]-(aligned[0]+aligned[2])/2,
             target[1]+target[1]-(aligned[1]+aligned[3])/2)
        held_before_release=native(page,STATE)
        before_release_checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        page.mouse.up();wait(5)
        placed=native(page,STATE);save('toy-released',heldBeforeRelease=held_before_release,placed=placed)
        assert not placed['target']['held'] and placed['target']['inArea'], placed
        contains=lambda box:zone[0]<=box[0]<=box[2]<=zone[2] and zone[1]<=box[1]<=box[3]<=zone[3]
        centre=lambda box:[(box[0]+box[2])/2,(box[1]+box[3])/2]
        box=placed['target']['rect']
        if not contains(box):
            # One measured input correction, never a new capture attempt or clock.
            # Pickup4ebad0 / release4ebb50 change film groups;435da0 changes
            # frame origins/bounds after SetDrawPoint4a80a0 centered the held pose.
            bounded();current=native(page,STATE)
            if current['target'].get('freed') or current['target']['held'] or current['target']['pending'] or not current['target']['inArea'] or any(r['captured'] for r in current['observation']['rows']):
                raise Incomplete('Missed placement cannot be corrected on a live free uncaptured owner')
            held_centre=centre(held_before_release['target']['rect']);released_centre=centre(box)
            delta=[released_centre[i]-held_centre[i] for i in range(2)]
            aim=[target[i]-delta[i] for i in range(2)]
            save('placement-missed',missed=placed,compensation={'delta':delta,'aim':aim,'originalStartTick':begun,'originalStartCrests':start_crests})
            move(*centre(current['target']['rect']));page.mouse.down();wait(4)
            repicked=native(page,STATE)
            if repicked['target'].get('freed') or not repicked['target']['held'] or repicked['target']['id']!=bone['id']:
                raise Incomplete('Real correction pickup did not retain the same observed actor')
            move(*aim)
            grip=centre(native(page,STATE)['target']['rect'])
            move(2*aim[0]-grip[0],2*aim[1]-grip[1])
            before_release_checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            page.mouse.up();wait(5);bounded()
            placed=native(page,STATE);save('placement-corrected',corrected=placed)
            if placed['target'].get('freed') or placed['target']['held'] or not placed['target']['inArea'] or not contains(placed['target']['rect']):
                raise Incomplete('Single measured real-input placement correction did not fit the strip')
        persisted_until=time.monotonic()+15
        while True:
            bounded()
            previous_checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            previous_rows=saved_toys(previous_checkpoint,'Beach') if previous_checkpoint else []
            bone_rows=[r for r in previous_rows if picked(r)]
            if toy=='bone' and len(bone_rows)==1:break
            if toy=='green-shell' and previous_checkpoint:
                assert not any(r['module']==module for r in previous_rows), previous_rows
                before_capture=native(page,STATE)
                assert not any(r['captured'] for r in before_capture['observation']['rows']), before_capture
                assert before_capture['target']['inArea'] and not before_capture['target']['held'], before_capture
                break
            if time.monotonic()>persisted_until:
                raise Incomplete('The selected toy checkpoint condition was not observed before retirement')
            wait(2)
        save('pre-capture-checkpoint',pickedRows=bone_rows,beforeCheckpoint=previous_checkpoint,checkpointRule='saved Bone row' if toy=='bone' else 'observed committed original Beach direct-host shell exclusion; no new generation or wave deletion inferred')
        while True:
            bounded();state=native(page,STATE)
            captures=[r for r in state['observation']['rows'] if r['captured']]
            if captures and captures[0]['crestCount']>start_crests+3:
                raise Incomplete('First capture exceeded the original three subsequent crest budget')
            if state['target'].get('freed'):break
            if state['observation']['crests']>start_crests+3 and not captures:
                raise Incomplete('Three natural crests did not capture the placed toy')
            wait(4)
        save('toy-retired',retired=state)
        assert len(state['observation']['deletions'])==1 and state['observation']['deletions'][0]['args']==[1], state
        captured=[r for r in state['observation']['rows'] if r['captured']]
        assert captured and all(r['target']['inArea'] and not r['target']['held'] for r in captured), captured
        assert all(0<=r['sink'][2]<=4 for r in captured), captured
        first_capture=captured[0]
        before_capture_rows=[r for r in state['observation']['rows'] if r['tick']==first_capture['tick'] and r['phase']=='before']
        assert len(before_capture_rows)==1, first_capture
        catch=before_capture_rows[0];z=catch['zone'];r=catch['target']['rect']
        assert not catch['captured'] and catch['crest'] and z[0]<=r[0]<=r[2]<=z[2] and z[1]<=r[1]<=r[3]<=z[3], catch
        sink=[r for r in captured if r['phase']=='after']
        consecutive=0
        for previous,current in zip(sink,sink[1:]):
            if current['tick']==previous['tick']+1:
                consecutive+=1
                assert current['sink'][2]==min(4,previous['sink'][2]+1), (previous,current)
                assert current['sink'][1]-previous['sink'][1]==current['sink'][2], (previous,current)
                assert abs(current['sink'][0]-previous['sink'][0])<=1, (previous,current)
        assert consecutive>0, sink
        deletion_tick=state['observation']['deletions'][0]['tick']
        assert any(r['phase']=='before' and r['tick']==deletion_tick and r['sink'][1]-r['sink'][3]>=r['bottom'] for r in captured), captured
        assert state['target']=={'freed':True} and not state['observation']['lastCaptured'], state
        assert not any(picked(r) for r in state['toys']), state
        wait(30)
        state=native(page,STATE)
        checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        saved=saved_toys(checkpoint,'Beach')
        assert not any((r['module']==module if toy=='green-shell' else picked(r)) for r in saved), saved
        disk=next(r for r in state['toys'] if r['module']==DISK)
        disk_saved=[r for r in saved if r['module']==DISK]
        assert disk_saved==[{k:disk[k] for k in FIELDS}], (saved,state)
        save('retirement-checkpoint',saved=saved,checkpoint=checkpoint)
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page,AREA)!='Beach':travel(page,poll,tick,'global66aacc',0x3c90,'Beach')
        restored=native(page,STATE)
        save('after-refresh',restored=restored)
        if toy=='bone':
            assert not any(r['module']==BONE for r in restored['toys']), restored
        else:
            # Original InitTemp may freshly create one Green Shell. Numeric IDs
            # belong to the new runtime and can equal the freed old owner's ID.
            fresh=[r for r in restored['toys'] if r['module']==module]
            assert len(fresh)<=1 and all(r['inArea'] and r['properties'][2]==26 for r in fresh), restored
            refresh_checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            assert not any(r['module']==module for r in saved_toys(refresh_checkpoint,'Beach')), refresh_checkpoint
            save('fresh-shell-allowance',freshEntryShells=fresh,restoredSavedShellRows=0)
        assert [{k:r[k] for k in FIELDS} for r in restored['toys'] if r['module']==DISK]==disk_saved, restored
        closed=close_game(page,poll);assert not errors,errors
        save('accepted',status='passed',closed=closed)
    except Exception as error:
        if 'page' in locals():
            try:evidence['lastState']=native(page,STATE)
            except Exception as secondary:evidence['observationError']=str(secondary)
        save('incomplete' if isinstance(error,Incomplete) else 'failed',status='incomplete' if isinstance(error,Incomplete) else 'failed',error=str(error))
        raise
    finally:
        context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['main','worker'],default='worker')
    parser.add_argument('--toy',choices=list(TOYS),default='bone')
    parser.add_argument('--evidence-prefix',required=True,help='New evidence directory; an existing path is refused before launch')
    args=parser.parse_args();observer=observed_source()
    evidence_dir=Path(args.evidence_prefix)
    if not evidence_dir.is_absolute():evidence_dir=ROOT/evidence_dir
    evidence_dir.mkdir(parents=True,exist_ok=False)
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
    proof={'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'servedObserverSha256':hashlib.sha256(observer).hexdigest()}
    proof['helperHashes']={name:hashlib.sha256((ROOT/'tests'/'petz'/name).read_bytes()).hexdigest() for name in (
        'check_browser_native_options.py','check_browser_native_goto.py','check_browser_case_search.py',
        'check_browser_native_kitchen_interaction.py','check_browser_native_family_mode_upgrade.py',
        'check_browser_native_back_yard_inventory.py','native_application_context.py','native_checkpoint_options.py')}
    path=evidence_dir/'provenance.json';path.write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def do_GET(self):
            if self.path.split('?')[0]=='/petz/native-beach-props.js':
                self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(observer)));self.end_headers();self.wfile.write(observer);return
            super().do_GET()
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,evidence_dir,args.toy)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];path.write_text(json.dumps(proof,indent=2),encoding='utf-8')


if __name__=='__main__':main()
