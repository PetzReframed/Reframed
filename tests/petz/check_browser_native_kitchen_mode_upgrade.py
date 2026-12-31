"""Kitchen stock across authentic species installation upgrades, without input overrides.

Fresh Catz/Dogz profiles each reload into Both twice. Only native Host load
observations are added; existing calls, resource bytes, RNG and timers remain.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import struct
import threading
import time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_species_installation import SpeciesInstallation
from tests.petz.check_browser_native_family_mode_upgrade import FIELDS, close_game, ENSURE, TRACE, INIT, INIT_TRACE, verify_restore
from tests.petz.check_browser_native_kitchen_inventory import STATE as KITCHEN_STATE, BOWLS, LEDGES, LAIRS, source_rectangles

ROOT = Path(__file__).parents[2]
STATE = KITCHEN_STATE.replace('layer:s.field3b6c', "layer:s.field3b6c,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])")
STATE = STATE.replace('columns:s.field3c90', 'hostName:text(s.field3430.field9),columns:s.field3c90')
STATE = STATE.replace('runtime:R.snapshot()', 'restoreTrace:G.kitchenModeRestore??[],runtime:R.snapshot()')
PARENT = 'parent(receiver,actor);'
PARENT_TRACE = r"""if(modeTrace){const s=actor.execution;modeTrace.beforeParent=[s.field140,s.field144,s.field148,s.field14c];
 if(['Toyz/Milk Bottle.toy','Toyz/Bone.toy'].includes(modeTrace.module))modeTrace.projection={bounds:[s.field32bc,s.field32c0,s.field32c4,s.field32c8],rotation:[s.field31fc,s.field31f8,s.field3200]};
 if(isNativeKitchenCabinetHostTable(receiver.field0)){
  const raw=heap.owner(receiver),v=new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset),cells=heap.readPointer(raw,0x3ca8),rect=(p,o)=>{const b=heap.bytes(p,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(x=>d.getInt32(x,true));};
  modeTrace.cabinet={columns:v.getInt32(0x3c90,true),rows:v.getInt32(0x3c94,true),cells:Array.from({length:v.getInt32(0x3c98,true)},(_,i)=>({rect:rect(cells,i*16),occupied:!!heap.readPointer(receiver.field110,i*4)}))};
 }
 }
 parent(receiver,actor);
 if(modeTrace){const s=actor.execution;modeTrace.afterParent=[s.field140,s.field144,s.field148,s.field14c];modeTrace.parentMatches=s.field3b58.fieldc===receiver;modeTrace.cell=Array.from({length:receiver.field114},(_,i)=>heap.readPointer(receiver.field110,i*4)).indexOf(actor);
 if(modeTrace.cabinet){const raw=heap.owner(receiver),offsets=heap.readPointer(raw,0x3cb4),b=heap.bytes(offsets,modeTrace.cell*8,8),d=new DataView(b.buffer,b.byteOffset,8),frames=observeKitchenFrames(world),r=frames.rectangle(s.field3c60,{},s.field3c60.field112);
 modeTrace.cabinet.offset=[d.getInt32(0,true),d.getInt32(4,true)];modeTrace.cabinet.frame={index:s.field3c60.field112,away:frames.find(s.field3c60,'AwayA'),rect:[r.field0,r.field4,r.field8,r.fieldc]};}
 }
"""


def observed_loader():
    source = "import {createNativeFilmstripFrames as observeKitchenFrames} from './native-filmstrip-frames.js';\n"+(ROOT/'web/petz/native-host-saved-objects.js').read_text(encoding='utf-8')
    trace = TRACE.replace("text(host.field9)==='Family Room'", "/^(?:Kitchen|Kitchen_Cabinet A 5000|Kitchen_Cabinet B 5001|Kitchen_Cabinet C 5002|Kitchen_Cabinet D 5003|Kitchen_Cabinet E 5004)$/i.test(text(host.field9))")
    trace = trace.replace('module:actor.execution.field0.module.container,saved:', 'host:text(host.field9),module:actor.execution.field0.module.container,saved:')
    trace = trace.replace('familyModeRestore', 'kitchenModeRestore')
    init_trace=INIT_TRACE.replace(INIT, "const previousKitchenTrace=globalThis.kitchenModeActive;globalThis.kitchenModeActive=modeTrace?{actor,trace:modeTrace}:null;try{"+INIT+"}finally{globalThis.kitchenModeActive=previousKitchenTrace;}")
    for needle, replacement in ((ENSURE, trace), (INIT, init_trace), (PARENT, PARENT_TRACE)):
        assert source.count(needle) == 1, needle
        source = source.replace(needle, replacement)
    return source.encode()


def observed_geometry():
    source=(ROOT/'web/petz/native-frame-geometry.js').read_text(encoding='utf-8')
    needle='    if (same()) return;\n    resource ??= resources();'
    replacement="""    const kitchenEqual=same(), observation=globalThis.kitchenModeActive;
    if(observation?.actor===actor){const s=execution(),words=offset=>Array.from({length:57},(_,i)=>s['field'+(offset+i*4).toString(16)]);(observation.trace.geometry??=[]).push({equal:kitchenEqual,current:words(CURRENT),reference:words(REFERENCE)});}
    if (kitchenEqual) return;
    resource ??= resources();"""
    assert source.count(needle)==1
    return source.replace(needle,replacement).encode('utf-8')


def stock(mode):
    cat, dog = mode != 1, mode != 0
    return [{**{4:'Plate of Leftovers'}, **({0:'Milk Bottle',2:'Cheese'} if cat else {})},
            {0:'Flea Spray Bottle'}, {}, {1:'Bone'} if dog else {},
            {**({2:'Fish Treat Box'} if cat else {}), **({1:'Chicken Treat Box'} if dog else {})}]


def inventory(s, mode, geometry, restored=False):
    assert (s['area'],s['mode'],s['roster']) == ('Kitchen',mode,0), s
    assert Counter(r['kind'] for r in s['fixtures']) == {'cabinet':5,'window':4,'sink':1}, s
    assert len({r['token'] for r in s['fixtures']}) == 10, s
    assert all(r['inArea'] and r['layer']==-50000 for r in s['fixtures']), s
    assert s['ledges'] == LEDGES, s
    assert [r['rect'] for r in s['lairs']] == ([] if mode==1 else LAIRS), s
    assert all(r['inArea'] for r in s['lairs']), s
    bowls = BOWLS if mode==2 else BOWLS[:2] if mode==0 else BOWLS[2:]
    assert Counter(r['module'] for r in s['bowls']) == Counter(bowls), s
    for i,(cabinet, expected) in enumerate(zip(s['cabinets'],stock(mode))):
        assert cabinet['id']==5000+i and cabinet['name']=='Kitchen_Cabinet '+'ABCDE'[i], cabinet
        assert cabinet['hostName']==cabinet['name']+' '+str(cabinet['id']), cabinet
        assert Counter(r['module'] for r in cabinet['contents'])==Counter('Toyz/'+name+'.toy' for name in expected.values()), cabinet
        if not restored:
            assert {r['cell']:r['module'] for r in cabinet['contents']} == {cell:'Toyz/'+name+'.toy' for cell,name in expected.items()}, cabinet
        assert all(r['registered'] and r['hosted'] and r['uniqueId'] for r in cabinet['contents']), cabinet
        assert [cabinet['columns'],cabinet['rows'],cabinet['cells']] == [[3,3,9],[2,1,2],[2,1,2],[2,2,4],[2,2,4]][i], cabinet
        rectangles=geometry['KITCHEN_CABINET'+'ABCDE'[i]]
        for actual,group in [('rect','DoorA'),('openRect','OpenA'),('shutRect','ShutA'),('toyRect','ToyzA')]:
            assert cabinet[actual]==rectangles[group], cabinet
    assert s['runtime']['stack']=={'frames':0,'bytes':0}, s


def live_hosts(state):
    return {'Kitchen':state['bowls'], **{c['hostName']:c['contents'] for c in state['cabinets']}}


def saved_hosts(checkpoint, state, mode):
    result={}
    for host in live_hosts(state):
        prefix='Host '+host+"'s "
        assert struct.unpack('<i',checkpoint_option(checkpoint,prefix+'OnceOnly'))[0]==mode, host
        data=checkpoint_option(checkpoint,prefix+'AlpoInfo')
        size=checkpoint_option(checkpoint,prefix+'ListSize')
        if size is None:
            assert data is None, host
            count=0
        else:
            count=struct.unpack('<i',size)[0]
        data=data or b''
        assert len(data)==count*0x2b4, host
        rows=[]
        for offset in range(0,len(data),0x2b4):
            row=data[offset:offset+0x2b4]
            rows.append({'module':'Toyz/'+row[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],
                         'id':struct.unpack_from('<H',row,0x20c)[0], 'selector':struct.unpack_from('<i',row,0x208)[0],
                         'properties':list(struct.unpack_from('<37i',row,0x220)), 'rect':list(struct.unpack_from('<4i',row,0x210))})
        result[host]=rows
    return result


def verify_saved_restore(saved, state):
    hosts=live_hosts(state)
    for host,rows in saved.items():
        traces=[t for t in state['restoreTrace'] if t['host']==host]
        # Reuse the source-derived ID collision classifier and exact saved
        # InitToy inputs; geometry after parent insertion is checked separately.
        verify_restore(rows, {'restoreTrace':traces,'toys':[t['beforeInit'] for t in traces]})
        for row,trace in zip(rows,traces):
            live=next(r for r in hosts[host] if r['module']==row['module'])
            before,after=trace['beforeParent'],trace['afterParent']
            if row['module'] in ('Toyz/Milk Bottle.toy','Toyz/Bone.toy'):
                projection=trace['projection'];bounds=projection['bounds'];rotation=projection['rotation']
                assert rotation[:2]==[0,0], trace
                assert rotation[2]==64 if row['module']=='Toyz/Milk Bottle.toy' else -8<=rotation[2]<=8, trace
                assert len(trace.get('geometry',[]))==1, trace
                gate=trace['geometry'][0]
                assert len(gate['current'])==len(gate['reference'])==57, trace
                assert gate['equal']==(gate['current']==gate['reference']), trace
                if gate['equal']:
                    assert before==row['rect'], trace
                else:
                    assert before==[*row['rect'][:2],row['rect'][0]+bounds[2]-bounds[0],row['rect'][1]+bounds[3]-bounds[1]], trace
            else:
                assert before==row['rect'], (row,trace)
            assert trace['parentMatches'], trace
            if host.lower()=='kitchen':
                assert after==row['rect'], trace
            else:
                cabinet=trace['cabinet'];cx=int((before[0]+before[2])/2);cy=int((before[1]+before[3])/2)
                distances=[((int((c['rect'][0]+c['rect'][2])/2)-cx)**2+(int((c['rect'][1]+c['rect'][3])/2)-cy)**2,i) for i,c in enumerate(cabinet['cells']) if not c['occupied']]
                expected_cell=min(distances)[1]
                assert live['cell']==trace['cell']==expected_cell, (live,trace)
                frame=cabinet['frame'];assert frame['index']==frame['away']+expected_cell//cabinet['columns']-cabinet['rows']+5, trace
                point=cabinet['offset'];assert -3<=point[0]<=2 and point[1]==-5, trace
                cell=cabinet['cells'][expected_cell]['rect'];r=frame['rect'];width=r[2]-r[0];height=r[3]-r[1]
                #4ebc20 signed half, bottom alignment, offset, then right/left clamps.
                half=lambda x:(x-(x>>31))>>1
                left=r[0]+half(cell[2]+cell[0])-half(r[2]+r[0])+point[0]
                top=cell[3]+point[1]-height
                right=left+width
                if right>cell[2]:left+=cell[2]-right;right=cell[2]
                if left<cell[0]:right+=cell[0]-left;left=cell[0]
                assert after==[left,top,right,top+height], trace
            expected={**row,'id':trace['assigned'],'rect':trace['afterParent']}
            assert {k:live[k] for k in FIELDS}==expected, (row,trace,live)


def run(browser,origin,runtime,initial):
    geometry=source_rectangles()
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
    provenance={'runtime':runtime,'initial':initial,'before':hashes(),
                'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                'installationHelperSha256':hashlib.sha256((ROOT/'tests/petz/native_species_installation.py').read_bytes()).hexdigest(),
                'servedHostLoadObserverSha256':hashlib.sha256(observed_loader()).hexdigest(),
                'servedGeometryObserverSha256':hashlib.sha256(observed_geometry()).hexdigest(),
                'observation':'Guarded Host EnsureUniqueId/InitToy/parent insertion observations; each native call executes once, no RNG or state overrides.'}
    path=ROOT/f'local/kitchen-mode-{runtime}-{initial}-provenance.json';path.write_text(json.dumps(provenance,indent=2),encoding='utf-8')
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    installation=SpeciesInstallation(context,origin,initial)
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        saved=None
        for visit,mode in enumerate((initial,2,2)):
            if visit:
                installation.set_mode(mode);page.reload(wait_until='domcontentloaded')
                page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
                poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            if native(page,AREA)!='Kitchen':travel(page,poll,tick,'global66ab54', 0x3ca4,'Kitchen')
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+25)
            state=native(page,STATE)
            evidence={'runtime':runtime,'initial':initial,'visit':visit,'state':state,'previousSaved':saved,'installation':installation.diagnostics()}
            (ROOT/f'local/kitchen-mode-{runtime}-{initial}-{visit}-observed.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
            print(json.dumps({'stage':'kitchen-mode-observed',**evidence}),flush=True)
            inventory(state,mode,geometry,restored=visit>0)
            if saved is not None:verify_saved_restore(saved,state)
            deadline=time.monotonic()+30
            while True:
                checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
                state=native(page,STATE);rows=saved_hosts(checkpoint,state,mode) if checkpoint else {}
                live={host:sorted([{k:r[k] for k in FIELDS} for r in items],key=lambda r:r['module']) for host,items in live_hosts(state).items()}
                if {host:sorted(items,key=lambda r:r['module']) for host,items in rows.items()}==live:break
                assert time.monotonic()<deadline,(rows,live)
                page.wait_for_timeout(100)
            saved=rows
            (ROOT/f'local/kitchen-mode-{runtime}-{initial}-{visit}-checkpoint.json').write_text(checkpoint,encoding='utf-8')
            print(json.dumps({'stage':'kitchen-mode-checkpoint','runtime':runtime,'initial':initial,'visit':visit,'saved':saved}),flush=True)
        closed=close_game(page,poll);assert not errors,errors
        print(json.dumps({'stage':'kitchen-mode-upgrade-accepted','runtime':runtime,'initial':initial,'closed':closed,'installation':installation.diagnostics()}),flush=True)
    finally:
        context.close();provenance['after']=hashes();provenance['changedSource']=[p for p,h in provenance['before'].items() if provenance['after'].get(p)!=h]
        path.write_text(json.dumps(provenance,indent=2),encoding='utf-8');assert not provenance['changedSource'],provenance['changedSource']


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--initial',type=int,choices=[0,1]);args=parser.parse_args()
    observers={'/petz/native-host-saved-objects.js':observed_loader(),'/petz/native-frame-geometry.js':observed_geometry()};base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def do_GET(self):
            if self.path.split('?')[0] in observers:
                observer=observers[self.path.split('?')[0]]
                self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(observer)));self.end_headers();self.wfile.write(observer);return
            super().do_GET()
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                for mode in ([args.initial] if args.initial is not None else [0,1]):run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,mode)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
