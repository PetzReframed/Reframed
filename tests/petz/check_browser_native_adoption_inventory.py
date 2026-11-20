"""Adoption Center species stock, actual owners, public travel and refresh.

Empty adopted roster; native adoption candidates, weather and RNG run normally.
A real stock-ball pickup/drop exercises player-changed eligible room contents.
"""
import argparse
import hashlib
from collections import Counter
import json
import struct
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import start
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_species_installation import SpeciesInstallation

ROOT=Path(__file__).parents[2]
STOCK=['Toyz/Milk Bottle.toy','Toyz/Yarn Ball.toy','Toyz/Bone.toy','Toyz/Rubber Star Ball.toy']
# Test-only forwarding observation at original Host::Load's InitToy boundary.
LOAD_CALL='toy(actor,0x2d8,0,receiver);'
LOAD_OBSERVER=r"""{
 const capture=actor.execution.field0?.module?.container==='Toyz/Bone.toy'&&text(receiver.field9)==='Adoption Center';
 const sample=()=>{const s=actor.execution;return{id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],bounds:[s.field32bc,s.field32c0,s.field32c4,s.field32c8],rotation:[s.field31fc,s.field31f8,s.field3200],tilt:s.field3204};};
 const trace=capture?{before:sample()}:null;
 const previous=globalThis.adoptionModeActive;globalThis.adoptionModeActive=trace?{actor,trace}:null;
 try{toy(actor,0x2d8,0,receiver);}finally{globalThis.adoptionModeActive=previous;}
 if(trace){trace.after=sample();(globalThis.adoptionBoneRestoreTrace??=[]).push(trace);}
}"""
STATE=r"""async(R,C,G,remember)=>{
 const{isNativeAdoptionSpriteTable}=await import('/petz/native-adoption-sprite-construction.js');
 const{NATIVE_DOOR_TABLES}=await import('/petz/native-adoption-door.js');
 const{nativeAdoptionBackgroundKind}=await import('/petz/native-adoption-background-construction.js');
 const{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),rect=(p,o)=>{const b=h.bytes(p,o,16),v=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(i=>v.getInt32(i,true));};
 const row=p=>{const s=p.execution,parent=s.field3b64;return{token:h.token(p),id:s.field3694&65535,name:text(s.field3696),module:s.field0?.module?.container??null,rva:s.field0?.rva??null,address:s.field0?.address??null,kind:nativeAdoptionBackgroundKind(s.field0),registered:all.includes(p),inArea:parent===a,saveable:!!s.flag366a,preview:!!(s.field39a8&0x200),held:s.field3c38===w.global66a338,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect:rect(p,0x140),layer:s.field3b6c,film:!!s.field3c24};};
 const adpt=w.global66aacc,door=adpt.execution.field3d1c,small=a.fieldc74,large=small.execution.field3c6c,host=adpt.execution.field3430;
 if(remember)G.adoptionInventoryOwners={temporary:[small,large],persistent:[adpt,door]};
 const areaSlots=h.pointerWords(a.field110).slice(0,a.field114),hostSlots=h.pointerWords(host.field110).slice(0,host.field114),ledges=Array.from({length:a.field65c},(_,i)=>h.readPointer(a.field658,i*4));
 return{restoreTrace:G.adoptionBoneRestoreTrace??[],scene:text(a.field32a),tick:R.snapshot().tick,mode:w.getShlGlobals().field278,roster:w.global66aa04,adpt:row(adpt),door:row(door),adptCanonical:isNativeAdoptionSpriteTable(adpt.execution.field0),doorCanonical:door.execution.field0===NATIVE_DOOR_TABLES.root,doorHosted:door.execution.field3b64===host,doorIndex:hostSlots.indexOf(door),posts:[small,large].map(row),postParent:large.execution.field3c74===small,areaCounts:[adpt,small,large].map(p=>areaSlots.filter(x=>x===p).length),
 ledges:ledges.map(p=>({rect:rect(p,12),registered:all.includes(p)})),lairs:a.field684,
 props:all.filter(p=>p.execution.field0?.module?.container==='Area/Adoption Center.env').map(row),toys:all.filter(p=>p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),candidates:all.filter(p=>isNativeBreedVtable(p.execution.field0)).map(row),runtime:R.snapshot()};
}"""
RETIRED=r"""(R,C,G)=>{const h=R.owners.heap,live=p=>{try{h.bytes(p);return true;}catch(e){if(!/has not been freed/.test(e.message))throw e;return false;}};return{temporary:G.adoptionInventoryOwners.temporary.map(p=>!live(p)),persistent:G.adoptionInventoryOwners.persistent.map(live)};}"""
POINT=r"""(R,C,G,[x,y])=>{const{world,windows}=R.owners,c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+x*r.width/c.clientWidth,y:r.top+y*r.height/c.clientHeight};}"""


from tests.petz.native_manual_close import request_close

def validate(s, species=2):
    expected=STOCK if species==2 else STOCK[:2] if species==0 else STOCK[2:]
    assert s['scene']=='Adoption Center' and s['mode']==species and s['roster']==0,s
    assert s['adptCanonical'] and s['doorCanonical'] and s['doorHosted'] and s['doorIndex']==0,s
    assert s['adpt']['inArea'] and s['adpt']['registered'] and s['door']['registered'] and not s['door']['inArea'],s
    assert [p['kind'] for p in s['posts']]==['background','post'] and s['postParent'],s
    assert [p['rva'] for p in s['posts']]==[0x59a8,0x5638],s
    assert [p['layer'] for p in s['posts']]==[-50000,20000],s
    assert all(p['registered'] and p['inArea'] and p['film'] for p in s['posts']),s
    assert s['areaCounts']==[1,1,1],s
    assert {p['token'] for p in s['props']}=={p['token'] for p in [s['adpt'],*s['posts']]},s
    assert [p['rect'] for p in s['ledges']]==[[720,191,975,193]] and s['lairs']==0,s
    assert all(not p['registered'] for p in s['ledges']),s
    required=[p for p in s['toys'] if p['module'] in STOCK]
    assert Counter(p['module'] for p in required)==Counter(expected),s
    assert all(p['selector']==0 and p['saveable'] and not p['preview'] for p in required),s
    # Timed butterflies are an independent source branch, not initial stock.
    assert all(p['module'] in STOCK or (p['module']=='Toyz/Flowers.toy' and p['selector']==1) for p in s['toys']),s
    assert s['runtime']['stack']=={'frames':0,'bytes':0},s
    return {p['module']:p for p in required}


def saved_toys(checkpoint):
    data=checkpoint_option(checkpoint,"Host Adoption Center's AlpoInfo") or b''
    assert len(data)%0x2b4==0
    return [dict(module='Toyz/'+data[o:o+260].split(b'\0')[0].decode('latin1').split('\\')[-1],selector=struct.unpack_from('<i',data,o+0x208)[0],id=struct.unpack_from('<H',data,o+0x20c)[0],rect=list(struct.unpack_from('<4i',data,o+0x210)),properties=list(struct.unpack_from('<37i',data,o+0x220))) for o in range(0,len(data),0x2b4)]


def run(browser,origin,runtime,species=2):
    expected=STOCK if species==2 else STOCK[:2] if species==0 else STOCK[2:]
    artifact=f'adoption-inventory-{runtime}'+(f'-species{species}' if species!=2 else '')
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
    provenance={'runtime':runtime,'species':species,'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'installationHelperSha256':hashlib.sha256((ROOT/'tests/petz/native_species_installation.py').read_bytes()).hexdigest()}
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    installation=SpeciesInstallation(context,origin,species) if species!=2 else None
    source=(ROOT/'web/petz/native-host-saved-objects.js').read_text(encoding='utf-8')
    assert source.count(LOAD_CALL)==1
    observer=source.replace(LOAD_CALL,LOAD_OBSERVER)
    geometry=(ROOT/'web/petz/native-frame-geometry.js').read_text(encoding='utf-8')
    needle='    if (same()) return;\n    resource ??= resources();'
    replacement="""    const adoptionEqual=same(), observation=globalThis.adoptionModeActive;
    if(observation?.actor===actor){const s=execution(),words=offset=>Array.from({length:57},(_,i)=>s['field'+(offset+i*4).toString(16)]);(observation.trace.geometry??=[]).push({equal:adoptionEqual,current:words(CURRENT),reference:words(REFERENCE)});}
    if (adoptionEqual) return;
    resource ??= resources();"""
    assert geometry.count(needle)==1
    geometry=geometry.replace(needle,replacement)
    provenance['servedHostLoadObserverSha256']=hashlib.sha256(observer.encode('utf-8')).hexdigest()
    provenance['servedGeometryObserverSha256']=hashlib.sha256(geometry.encode('utf-8')).hexdigest()
    context.route('**/native-host-saved-objects.js',lambda route:route.fulfill(status=200,content_type='text/javascript',body=observer))
    context.route('**/native-frame-geometry.js',lambda route:route.fulfill(status=200,content_type='text/javascript',body=geometry))
    def record(stage,state):
        (ROOT/f'local/{artifact}-{stage}.json').write_text(json.dumps(state,indent=2),encoding='utf-8')
    try:
        page,errors,_poll,tick=start(context,origin,runtime)
        page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
        def poll(expression,arg=None,timeout=120):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                snap=page.evaluate(SNAPSHOT)
                if snap['error'] or errors:raise RuntimeError(snap['error'] or errors)
                alert=page.locator('dialog[role=alertdialog][open]')
                if alert.count():alert.first.get_by_role('button').first.click();continue
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(50)
            raise AssertionError({'timeout':expression,'snapshot':page.evaluate(SNAPSHOT)})
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
        def go(destination):
            current=native(page,AREA)
            travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,destination)
        assert ('worker' if application_worker(page) else 'main')==runtime
        first=native(page,STATE,True);record('first',first);validate(first,species)
        print(json.dumps({'stage':'adoption-first','state':first}),flush=True)
        go('Family Room');retired=native(page,RETIRED)
        assert retired=={'temporary':[True,True],'persistent':[True,True]},retired
        go('Adoption Center');second=native(page,STATE,True);record('reentry',second);validate(second,species)
        assert [second[k]['token'] for k in ('adpt','door')]==[first[k]['token'] for k in ('adpt','door')]
        assert not {p['token'] for p in first['posts']} & {p['token'] for p in second['posts']}
        assert {p['token'] for p in first['toys'] if p['module'] in STOCK}=={p['token'] for p in second['toys'] if p['module'] in STOCK}
        print(json.dumps({'stage':'adoption-reentry','state':second,'retired':retired}),flush=True)
        if species==2:
            star=next(p for p in second['toys'] if p['module']==STOCK[3]);r=star['rect']
            point=native(page,POINT,[(r[0]+r[2])/2,(r[1]+r[3])/2]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(3)
            held=native(page,STATE,False);assert next(p for p in held['toys'] if p['token']==star['token'])['held'],held
            point=native(page,POINT,[600,600]);page.mouse.move(point['x'],point['y'],steps=12);wait(3);page.mouse.up();wait(30)
            before=native(page,STATE,True);record('before',before);validate(before,species)
            assert next(p for p in before['toys'] if p['token']==star['token'])['rect']!=star['rect'],before
        else:
            wait(30)
            before=native(page,STATE,True);record('before',before);validate(before,species)
        checkpoint=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        assert checkpoint
        (ROOT/f'local/{artifact}-before-checkpoint.json').write_text(checkpoint,encoding='utf-8')
        assert struct.unpack('<i',checkpoint_option(checkpoint,"Host Adoption Center's OnceOnly"))[0]==species
        saved=saved_toys(checkpoint);assert Counter(p['module'] for p in saved)==Counter(expected),saved
        live={p['module']:p for p in before['toys']}
        for row in saved:assert {k:live[row['module']][k] for k in row}==row,(row,live[row['module']])
        print(json.dumps({'stage':'adoption-before-refresh','state':before,'saved':saved}),flush=True)
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}",timeout=240)
        if native(page,AREA)!='Adoption Center':go('Adoption Center')
        after=native(page,STATE,True);record('after',after);restored=validate(after,species)
        (ROOT/f'local/{artifact}-after-observed.json').write_text(json.dumps(after,indent=2),encoding='utf-8')
        print(json.dumps({'stage':'adoption-after-refresh','state':after}),flush=True)
        for row in saved:
            for key,value in row.items():
                if key=='rect' and row['module']=='Toyz/Bone.toy':
                    traces=[t for t in after['restoreTrace'] if t['before']['id']==row['id']]
                    assert len(traces)==1,after
                    trace=traces[0]
                    assert trace['before']['rect']==value,(row,trace)
                    # Bone10001121 calls Init3D before testing restored first=0.
                    # +330=494680 draws roll, while +328/+32c(1) return zero.
                    assert trace['after']['rotation'][:2]==[0,0],trace
                    assert -8<=trace['after']['rotation'][2]<=8,trace
                    bounds=trace['after']['bounds']
                    assert len(trace.get('geometry',[]))==1,trace
                    gate=trace['geometry'][0]
                    assert len(gate['current'])==len(gate['reference'])==57,trace
                    assert gate['equal']==(gate['current']==gate['reference']),trace
                    expected=value if gate['equal'] else [*value[:2],value[0]+bounds[2]-bounds[0],value[1]+bounds[3]-bounds[1]]
                    assert expected[2]>expected[0] and expected[3]>expected[1],trace
                    assert trace['after']['rect']==expected==restored[row['module']]['rect'],(row,trace,after)
                else:assert restored[row['module']][key]==value,(key,row,restored[row['module']])
        request_close(page);poll("()=>entryModule.applicationSession.snapshot().phase==='closed'")
        closed=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v==0 for v in closed['heap'].values()) and all(v==0 for v in closed['watchers'].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['windows']=={'classes':0,'windows':0},closed
        assert closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
        assert closed['graphics']['ownedBitmaps']==closed['graphics']['ownedBytes']==0,closed
        assert all(closed['messages'][k]==0 for k in ('windows','timers','queued')) and not closed['messages']['faulted'] and not closed['messages']['scheduled'],closed
        assert closed['display']['windows']==closed['display']['leases']==0 and closed['input']['disposed'],closed
        print(json.dumps({'stage':'adoption-inventory-accepted','runtime':runtime,'species':species,'installation':installation.diagnostics() if installation else None,'first':first,'reentry':second,'saved':saved,'restored':after,'closed':closed}),flush=True)
    finally:
        context.close()
        provenance['installation']=installation.diagnostics() if installation else None
        provenance['after']=hashes();provenance['changedSource']=[p for p,h in provenance['before'].items() if provenance['after'].get(p)!=h]
        (ROOT/f'local/{artifact}-provenance.json').write_text(json.dumps(provenance,indent=2),encoding='utf-8')
        assert not provenance['changedSource'],provenance['changedSource']


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--species',type=int,choices=[0,1,2],default=2);args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.species)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
