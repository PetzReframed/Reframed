"""Original Snow Scene inventory through real travel, reentry and native Close.

Uses an isolated browser profile and optional unpublished application bundle.
Observations inspect actual owners without forcing RNG, traits or spawn state.
"""
import argparse
from collections import Counter
import re
import hashlib
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import travel
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_cleanup import POINT
from tests.petz.check_browser_native_scene_travel import HOST
from tests.petz.check_browser_native_room_inventory import ORIGINAL

ROOT = Path(__file__).parents[2]
STATE = """async(R,C,G,remember)=>{
 const {nativeSnowSceneTables,isNativeSnowSceneAreaTable}=await import('/petz/native-snow-scene-construction.js');
 const {nativeSnowScenePropTables}=await import('/petz/native-snow-scene-props.js');
 const {NATIVE_SNOW_SPRITE_TABLES}=await import('/petz/native-snow-sprite.js');
 const {isNativeCarrotSeedTable}=await import('/petz/native-carrot-seed.js');
 const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820,t=nativeSnowSceneTables(a.field0.module),p=nativeSnowScenePropTables(a.field0.module);
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const row=actor=>{if(!actor)return null;const s=actor.execution;return{token:h.token(actor),module:s.field0?.module?.container??null,
  id:s.field3694&65535,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),
  name:text(s.field3696),kind:nativeFamilyRoomToyKind(s.field0),plantedSeed:isNativeCarrotSeedTable(s.field0),registered:all.includes(actor),inArea:s.field3b64===a,
  rect:[s.field140,s.field144,s.field148,s.field14c],film:!!s.field3c24,saveable:!!s.flag366a,heldByCursor:s.field3c38===w.global66a338,canonicalLair:s.field0===t.lair,canonicalUtility:s.field0===t.util||s.field0===t.goalUtil};};
 const temps=[a.fieldae4,a.fieldce4,a.fieldce0].filter(Boolean);
 const previous=G.snowVisits??[];
 const result={tick:R.snapshot().tick,area:text(a.field32a),mode:w.getShlGlobals().field278,roster:w.global66aa04,
  canonicalArea:isNativeSnowSceneAreaTable(a.field0),ledges:a.field65c-a.field664,
  lairs:Array.from({length:a.field684},(_,i)=>row(h.readPointer(a.field680,i*4))),
  ground:{...row(a.fieldae4),canonical:a.fieldae4.execution.field0===NATIVE_SNOW_SPRITE_TABLES.root},
  lights:{...row(a.fieldce4),canonical:a.fieldce4.execution.field0===p.lights.root},
  smoke:a.fieldce0?{...row(a.fieldce0),canonical:a.fieldce0.execution.field0===p.smoke.root}:null,
  utilities:[a.fieldcb4,a.fieldcb8].map(row),host:row(a.fieldc6c.fieldc),
  toys:all.filter(actor=>actor.execution.field3b64===a&&actor.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),
  priorTemporaryRegistered:previous.map(v=>v.temps.filter(actor=>all.includes(actor)).length),runtime:R.snapshot()};
 if(remember){G.snowVisits??=[];G.snowVisits.push({area:a,temps});}return result;
}"""
RETIRED = """(R,C,G)=>{const {manager:m,heap:h}=R.owners,v=G.snowVisits.at(-1),all=m.actors.slice(0,m.actorCount);
 return{registered:v.temps.filter(actor=>all.includes(actor)).length,freed:v.temps.map(actor=>{try{h.bytes(actor);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}}),
  slotsClear:[v.area.fieldae4,v.area.fieldce4,v.area.fieldce0].every(p=>p===null||p===0),runtime:R.snapshot()};}"""


from tests.petz.native_manual_close import request_close

def validate(state, mode=2):
    assert (state['area'], state['mode'], state['roster']) == ('Snow Scene', mode, 0), state
    assert state['canonicalArea'] and state['ledges'] == 0, state
    # Original RealInit2cd0 omits both lairs only for Dogz mode1.
    expected_lairs = [] if mode == 1 else [[-50,700,-49,701],[1100,275,1101,276]]
    assert [r['rect'] for r in state['lairs']] == expected_lairs, state
    assert all(r['registered'] and r['inArea'] and r['canonicalLair'] for r in state['lairs']), state
    assert state['ground']['canonical'] and state['ground']['registered'] and state['ground']['inArea'], state
    assert state['ground']['rect'] == [0,300,1024,768] and not state['ground']['film'], state
    for prop in [state['lights']] + ([state['smoke']] if state['smoke'] else []):
        assert prop['canonical'] and prop['registered'] and prop['inArea'] and prop['film'], state
    assert [r['name'] for r in state['utilities']] == ['ActCold','RunAndSlide'], state
    assert all(r['registered'] and r['canonicalUtility'] for r in state['utilities']), state
    modules = [r['module'] for r in state['toys']]
    for name in ['Coal Bag','Sled']:
        assert modules.count('Toyz/'+name+'.toy') == 1, state
    carrots = [r for r in state['toys'] if r['plantedSeed']]
    assert len(carrots) == 1 and carrots[0]['selector'] == 1 and not carrots[0]['saveable'], state
    assert not any(state['priorTemporaryRegistered']), state
    assert state['runtime']['stack'] == {'frames':0,'bytes':0}, state
    assert state['runtime']['display']['leases'] == 0, state


def observe_host(page):
    host=native(page,HOST,0xc6c)
    if host is None:return None
    resource='SD-SNOWHOST' if host['module']=='Dogz/Sheepdog.dog' else 'RD-SNOWHOST'
    assert host['module'] in ('Dogz/Sheepdog.dog','Catz/Chinchilla Persian.cat'),host
    original=PeFile(ORIGINAL.parent/'Resource/Area/Snow Scene.env').get('LNZ',resource)
    expected=Counter(value.decode().rsplit('\\',1)[-1].lower() for value in re.findall(rb'\\Resource\\Clothes\\[^\r\n\t]+?\.clo',original,re.I))
    rows=host['flat']+host['added']
    assert Counter(row['file'].replace('/','\\').rsplit('\\',1)[-1].lower() for row in rows)==expected,{'host':host,'expected':expected}
    assert all(row['bound'] for row in rows),host
    assert any(ball['garment'] and ball['texture'] for row in host['flat'] for ball in row['balls']),host
    print(json.dumps({'stage':'snow-host-clothing','host':host}),flush=True)
    return host


def create_snowball(page,poll,tick):
    before=native(page,STATE,False)
    avoid=native(page,"R=>{const s=R.owners.world.global66ab54.execution;return[s.field140,s.field144,s.field148,s.field14c];}")
    occupied=[r['rect'] for r in before['toys']]+[avoid]+([before['host']['rect']] if before['host'] else [])
    def clear(x,y):return all(not(r[0]-10<=x<r[2]+10 and r[1]-10<=y<r[3]+10) for r in occupied)
    points=next(((x,y,x+80,y) for y in [650,550,450] for x in [350,500,700] if clear(x,y) and clear(x+80,y)),None)
    assert points,occupied
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
    start_point=native(page,POINT,list(points[:2]));end_point=native(page,POINT,list(points[2:]))
    page.mouse.move(start_point['x'],start_point['y']);wait(2);page.mouse.down();wait(3)
    page.mouse.move(end_point['x'],end_point['y']);wait(3)
    held=native(page,STATE,False)
    created=[r for r in held['toys'] if r['module']=='Toyz/Snowballz.toy' and r['heldByCursor']]
    assert len(created)==1,{'before':before,'held':held,'points':points}
    page.mouse.up();wait(10)
    after=native(page,STATE,False)
    assert any(r['token']==created[0]['token'] and not r['heldByCursor'] for r in after['toys']),after
    print(json.dumps({'stage':'snow-ground-drag','points':points,'held':created[0],'after':after}),flush=True)


def run(browser, origin, runtime, ground_drag=False, host_outfit=False):
    sources=[ORIGINAL, ORIGINAL.parent/'Resource/Area/Snow Scene.env']
    hashes={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        visits=[];observed_host=False
        for visit in range(2):
            travel(page,poll,tick,'global66aacc' if visit==0 else 'global66ab54',0x3c90 if visit==0 else 0x3ca4,'Snow Scene')
            state=native(page,STATE,True)
            print(json.dumps({'stage':'snow-entry','visit':visit,'state':state}),flush=True)
            validate(state)
            if ground_drag and visit==0:create_snowball(page,poll,tick)
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+60)
            later=native(page,STATE,False)
            later['priorTemporaryRegistered']=later['priorTemporaryRegistered'][:-1]
            validate(later)
            host=observe_host(page)
            if host_outfit and host is None:
                until=tick()+240
                while host is None and tick()<until:
                    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+10)
                    host=observe_host(page)
            observed_host=observed_host or host is not None
            if visit==0:
                travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
                retired=native(page,RETIRED)
                assert retired['registered']==0 and all(retired['freed']) and retired['slotsClear'],retired
                print(json.dumps({'stage':'snow-exit','retired':retired}),flush=True)
            visits.append({'entry':state,'later':later,'hostClothing':host})
        if host_outfit:assert observed_host,'No natural host appeared in the bounded observation'
        request_close(page)
        alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000)
        alert.get_by_role('button',name='Yes',exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=150)
        closed=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(value==0 for value in closed['heap'].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
        assert not errors,errors
        assert hashes=={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
        result={'runtime':runtime,'visits':visits,'closed':closed,'originalHashes':hashes}
        print(json.dumps({'stage':'snow-inventory-accepted','result':result}),flush=True)
        return result
    except Exception:
        if 'page' in locals():
            try: print(json.dumps({'stage':'snow-failure','snapshot':page.evaluate('entryModule.applicationSession.snapshot()')}),flush=True)
            except Exception: pass
        raise
    finally:
        context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['main','worker'],default='worker')
    parser.add_argument('--bundle',type=Path)
    parser.add_argument('--ground-drag',action='store_true')
    parser.add_argument('--host-outfit',action='store_true',help='Wait for a natural host and verify its original clothing rows')
    parser.add_argument('--candidate-family-row',type=Path,help='Append staged resource metadata only in this isolated test server')
    args=parser.parse_args()
    options={'application_bundle_root':args.bundle} if args.bundle else {}
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},**options)
    candidate_inventory=None
    if args.candidate_family_row:
        row=json.loads(args.candidate_family_row.read_text())
        original=(ROOT/'web/petz/native-family-room-toy-resource-inventory.js').read_text()
        assert row['container'] not in original,row['container']
        index=original.rfind('];')
        assert index>=0
        candidate_inventory=(original[:index]+','+json.dumps(row,separators=(',',':'))+original[index:]).encode()
    class Handler(base):
        def log_message(self,*args): pass
        def do_GET(self):
            if candidate_inventory is not None and self.path=='/petz/native-family-room-toy-resource-inventory.js':
                self.send_data(200,candidate_inventory,'text/javascript; charset=utf-8')
                return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.ground_drag,args.host_outfit)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close()


if __name__=='__main__':main()
