"""Verify Kitchen fixtures, original sprite placement and reentry on the game page.

Uses real Go To and cabinet/tap/window input with an empty adopted roster.
Snapshots and a delegating parent-insertion observer record native state; no
state, RNG or spawn overrides are installed.
Original SPR descriptors independently supply fixture bounds. Starter bowls are
created during startup, so their later entry coordinates are recorded, not
compared with a different client rectangle's random-fill bounds.
--relaunch performs normal File > Exit/Yes and verifies exact durable room bytes
before startup in a fresh page within the isolated context. Native startup may
resave cabinet horizontal placements and write current-ID fixture defaults;
all other saved bytes remain exact. Tap state follows its ID-qualified key.
PETZ_KITCHEN_CLOSE_DIAGNOSTICS=1 adds delegating cleanup observations only.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import struct
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, HANDLE_FRAMES, centre, inside

ROOT = Path(__file__).parents[2]
GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
BOWLS = ['Toyz/Green Cat Food Bowl.toy', 'Toyz/Brown Water Bowl.toy',
         'Toyz/Gray Dog Food Bowl.toy', 'Toyz/White Water Bowl.toy']
LEDGES = [[755,85,858,89], [641,175,923,178], [274,175,426,178], [937,71,1024,76]]
LAIRS = [[237,352,238,353], [1007,352,1008,353], [1100,450,1101,451]]

STATE = """async(R,C,G)=>{
 const {nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const {isNativeKitchenCabinetTable}=await import('/petz/native-kitchen-cabinet.js');
 const {world,heap,manager}=R.owners,area=world.global66a820;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const rect=(a,o)=>{const b=heap.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 const row=a=>{const s=a.execution;return{token:heap.token(a),kind:isNativeKitchenCabinetTable(s.field0)?'cabinet':nativeKitchenPropKind(s.field0),module:s.field0?.module?.container??null,name:text(s.field3696),id:s.field3694&65535,inArea:s.field3b64===area,rect:rect(a,0x140),layer:s.field3b6c};};
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),current=all.filter(a=>a.execution.field3b64===area),offsets=[0xc6c,0xc70,0xc74,0xc78,0xc7c,0xc80,0xc84,0xc88,0xc8c,0xc90];
 const slots=offsets.map(o=>area['field'+o.toString(16)]),cabinets=slots.slice(0,5).map(a=>{const s=a.execution;return{...row(a),columns:s.field3c90,rows:s.field3c94,cells:s.field3c98,state:s.field353c,openRect:rect(a,0x3c60),shutRect:rect(a,0x3c70),toyRect:rect(a,0x3c80),contents:Array.from({length:s.field3430.field114},(_,i)=>{const child=heap.readPointer(s.field3430.field110,i*4);return child?{...row(child),cell:i,registered:all.includes(child),uniqueId:!all.some(a=>a!==child&&(a.execution.field3694&65535)===(child.execution.field3694&65535)),hosted:child.execution.field3b58.fieldc===s.field3430}:null;}).filter(Boolean)};});
 const window=a=>({...row(a),open:heap.bytes(a,0x3c60,1)[0],handle:heap.bytes(a,0x3c6c,1)[0]});
 const previous=G.kitchenTemporary??null;G.kitchenTemporary=slots;
 const sink=area.fieldc80,s=sink.execution,film=s.field3c24,sprite=film.field148.field84.slice(0,film.field148.field88).find(a=>film.field112>=a.field14&&film.field112<a.field14+a.field1c);
 return{tick:R.snapshot().tick,area:text(area.field32a),mode:world.getShlGlobals().field278,roster:world.global66aa04,cabinets,
  fixtures:current.filter(a=>isNativeKitchenCabinetTable(a.execution.field0)||['window','sink'].includes(nativeKitchenPropKind(a.execution.field0))).map(row),
  windows:slots.slice(6,8).map(window),handles:slots.slice(8).map(window),sink:{...row(sink),frame:{group:text(sprite.field10),index:film.field112-sprite.field14},warm:heap.bytes(sink,0x3c60,1)[0],cold:heap.bytes(sink,0x3c61,1)[0],handleLinks:[s.field3c68===area.fieldc8c,s.field3c6c===area.fieldc90]},
  bowls:current.filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),
  ledges:Array.from({length:area.field65c-area.field664},(_,i)=>rect(heap.readPointer(area.field658,(area.field664+i)*4),12)),
  lairs:Array.from({length:area.field684},(_,i)=>row(heap.readPointer(area.field680,i*4))),
  previousTemporaryStillRegistered:previous?previous.filter(a=>all.includes(a)).length:null,restores:G.kitchenRestores??[],runtime:R.snapshot()};
}"""
EXIT = """(R,C,G)=>({remaining:G.kitchenTemporary.filter(a=>R.owners.manager.actors.slice(0,R.owners.manager.actorCount).includes(a)).length,runtime:R.snapshot()})"""


OBSERVE_RESTORE = """async(R,C,G)=>{
 const {createNativeKitchenCabinet,isNativeKitchenCabinetHostTable}=await import('/petz/native-kitchen-cabinet.js');
 const {world,heap}=R.owners,api=createNativeKitchenCabinet(world);G.kitchenRestores=[];
 if(world.invokeNativeHostLoadParentVirtual!==undefined)throw Error('unexpected preexisting parent observer');
 const rect=(a,o)=>{const b=heap.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 world.invokeNativeHostLoadParentVirtual=function(host,table,slot,actor,source){
  if(!isNativeKitchenCabinetHostTable(table)||slot!==0x14)throw Error('unexpected saved parent');
  const cabinet=heap.owner(host),view=new DataView(heap.bytes(cabinet).buffer,heap.bytes(cabinet).byteOffset),count=view.getInt32(0x3c98,true),cells=heap.readPointer(cabinet,0x3ca8);
  const record={module:actor.execution.field0.module.container,id:actor.execution.field3694&65535,rect:rect(actor,0x140),cells:Array.from({length:count},(_,i)=>({rect:rect(cells,i*16),occupied:!!heap.readPointer(host.field110,i*4)}))};
  const result=api.invokeHost(host,table,slot,actor,source);
  record.cell=Array.from({length:count},(_,i)=>heap.readPointer(host.field110,i*4)).indexOf(actor);
  G.kitchenRestores.push(record);return result;
 };return true;
}"""


CLOSE_DIAGNOSTICS = """async(R,C,G)=>{
 const {createNativeAlpoDestruction}=await import('/petz/native-alpo-destruction.js');
 const {world,heap,manager}=R.owners,api=createNativeAlpoDestruction(world),actors=new Map(),owners=new Map();
 const name=b=>b instanceof Uint8Array?String.fromCharCode(...b.subarray(0,b.indexOf(0))):null;
 const table=t=>({address:t?.address??null,rva:t?.rva??null,module:t?.module?.container??null});
 const ptr=p=>p===null||p===0?0:heap.token(p);
 const children=h=>{try{const b=heap.bytes(h.field110),d=new DataView(b.buffer,b.byteOffset,b.byteLength);return Array.from({length:h.field114},(_,i)=>d.getUint32(i*4,true));}catch(e){return{error:String(e)};}};
 for(const a of manager.actors.slice(0,manager.actorCount).filter(Boolean)){
  const s=a.execution,h=s.field3430,row={actor:ptr(a),owner:ptr(heap.owner(a)),name:name(s.field3696),table:table(s.field0),host:ptr(h),parent:ptr(s.field3b64),children:children(h)};
  actors.set(a,row);owners.set(heap.owner(a),row);
 }
 G.kitchenCloseDiagnostics={before:[...actors.values()],freed:[],hosts:[]};
 if(world.destroyNativeAlpoHost!==undefined)throw Error('unexpected existing Host destruction override');
 world.destroyNativeAlpoHost=(actor,host)=>{const row={identity:actors.get(actor)??{name:name(actor.execution.field3696)},table:table(host.field0),host:ptr(host),children:children(host)};G.kitchenCloseDiagnostics.hosts.push(row);try{return api.destroyHost(actor,host);}catch(e){row.error=String(e);throw e;}};
 const free=world.freeNativePetConstruction;
 world.freeNativePetConstruction=function(p){const row=owners.get(p)??actors.get(p);if(row)G.kitchenCloseDiagnostics.freed.push({identity:row,stack:new Error('native free observation').stack});return free.call(world,p);};
 return{actors:actors.size};
}"""


ROOM_STORAGE = """()=>{
 const values=[],files=[],namespace='petz-native.application.v1',effective=new Map(Object.entries(localStorage));
 const checkpoint=JSON.parse(localStorage.getItem(namespace+':world-checkpoint.v1')??'null');
 if(checkpoint){if(checkpoint.version!==1||!Array.isArray(checkpoint.entries))throw Error('Unexpected world checkpoint');for(const[key,value]of checkpoint.entries)value===null?effective.delete(key):effective.set(key,value);}
 for(const key of [...effective.keys()].sort()){
  if(!key.startsWith(namespace+':')&&!key.startsWith(namespace+'-files:'))continue;
  const data=JSON.parse(effective.get(key));
  if(data?.version===1&&Array.isArray(data.values))for(const row of data.values)if(row.name.includes('KITCHEN')||/^(WINDOW|SINK) -?\d+'S (OPEN|WARMPOUR|COLDPOUR)$/.test(row.name))values.push({...row,key});
  if(key.includes(':lkv:')&&key.toLowerCase().includes('kitchen'))files.push({key,bytes:data});
 }
 values.sort((a,b)=>a.name.localeCompare(b.name));return{values,files};
}"""


from tests.petz.native_manual_close import request_close

def assert_room_storage_reload(before, after, restored):
    # Original startup4f23af calls Host+10(1), snapshotting current children.
    # Cabinet Host+14 selects (CRT>>2)%6-3 horizontal jitter (4dff62..4dffb9),
    # so two placements in the same cell differ by at most five pixels.
    changes=[]
    expected_new={f"SINK {restored['sink']['id']}'S {suffix}" for suffix in ('WARMPOUR','COLDPOUR')}
    expected_new.update(f"WINDOW {a['id']}'S OPEN" for a in restored['handles']+restored['windows'])
    for kind,key in [('values','name'),('files','key')]:
        old={r[key]:r for r in before[kind]};new={r[key]:r for r in after[kind]}
        assert old.keys()<=new.keys(),{'removed':old.keys()-new.keys()}
        for name in new.keys()-old.keys():
            row=new[name]
            assert kind=='values' and name in expected_new and row['type']==3 and row['bytes']==[0],row
            changes.append({'name':name,'addedDefault':0})
        for name,a in old.items():
            z=new[name]
            if a==z:continue
            assert 'KITCHEN_CABINET' in name.upper() and 'ALPOINFO' in name.upper(),(a,z)
            assert {k:v for k,v in a.items() if k!='bytes'}=={k:v for k,v in z.items() if k!='bytes'},(a,z)
            x=bytes(a['bytes']);y=bytes(z['bytes'])
            assert len(x)==len(y) and len(x)%0x2b4==0,(name,len(x),len(y))
            for offset in range(0,len(x),0x2b4):
                left=bytearray(x[offset:offset+0x2b4]);right=bytearray(y[offset:offset+0x2b4])
                old_l,old_r=[struct.unpack_from('<i',left,o)[0] for o in (0x210,0x218)]
                new_l,new_r=[struct.unpack_from('<i',right,o)[0] for o in (0x210,0x218)]
                delta=new_l-old_l
                assert new_r-old_r==delta and -5<=delta<=5,(name,offset,old_l,old_r,new_l,new_r)
                for o in (0x210,0x218):left[o:o+4]=right[o:o+4]=bytes(4)
                assert left==right,{'name':name,'row':offset//0x2b4,'reason':'changed non-horizontal-position bytes'}
                if delta:changes.append({'name':name,'row':offset//0x2b4,'nativeHorizontalDelta':delta})
    return changes


def source_rectangles():
    pe = PeFile(GAME / 'Resource/Area/Kitchen.env')
    result = {}
    for name in ['KITCHEN_CABINET'+c for c in 'ABCDE'] + ['KITCHEN_WINDOWA','KITCHEN_WINDOWB','KITCHEN_HANDLEA','KITCHEN_HANDLEB','KITCHEN_SINK']:
        data = pe.get('SPR', name)
        count = struct.unpack_from('<I', data)[0]; base = 4 + count * 4
        groups = {}
        for offset in struct.unpack_from(f'<{count}I', data, 4):
            sequence = data[base+offset:]; length = sequence[0]
            group = sequence[1:1+length].decode('ascii')
            frames = struct.unpack_from('<I', sequence, length+6)[0]
            if frames:
                x,y,_,_,height,width = struct.unpack_from('<hhhhHH', sequence, length+10)
                groups[group] = [x,y,x+width,y+height]
                if name=='KITCHEN_SINK':
                    rows=[]
                    for i in range(frames):
                        x,y,_,_,height,width=struct.unpack_from('<hhhhHH',sequence,length+10+i*24)
                        rows.append([x,y,x+width,y+height])
                    result.setdefault('sinkFrames',{})[group]=rows
        result[name] = groups
    return result


def assert_inventory(s, expected, restored=False):
    assert (s['area'],s['mode'],s['roster']) == ('Kitchen',2,0), s
    assert Counter(a['kind'] for a in s['fixtures']) == {'cabinet':5,'window':4,'sink':1}, s
    assert Counter(a['module'] for a in s['bowls']) == Counter(BOWLS), s
    assert s['ledges'] == LEDGES, s
    assert [a['rect'] for a in s['lairs']] == LAIRS and all(a['inArea'] for a in s['lairs']), s
    assert len({a['token'] for a in s['fixtures']}) == 10, s
    assert all(a['inArea'] and a['layer']==-50000 for a in s['fixtures']), s
    for i,c in enumerate(s['cabinets']):
        e=expected['KITCHEN_CABINET'+'ABCDE'[i]]
        assert c['id']==5000+i and c['name']=='Kitchen_Cabinet '+'ABCDE'[i], c
        stock=[{0:'Milk Bottle',2:'Cheese',4:'Plate of Leftovers'},{0:'Flea Spray Bottle'},{},{1:'Bone'},{1:'Chicken Treat Box',2:'Fish Treat Box'}][i]
        assert Counter(a['module'] for a in c['contents'])==Counter('Toyz/'+name+'.toy' for name in stock.values()),c
        if not restored:
            assert {a['cell']:a['module'] for a in c['contents']}=={cell:'Toyz/'+name+'.toy' for cell,name in stock.items()},c
        assert all(a['registered'] and a['hosted'] for a in c['contents']),c
        assert [c['columns'],c['rows'],c['cells']]==[[3,3,9],[2,1,2],[2,1,2],[2,2,4],[2,2,4]][i], c
        assert c['rect']==e['DoorA'] and c['openRect']==e['OpenA'] and c['shutRect']==e['ShutA'] and c['toyRect']==e['ToyzA'], (c,e)
    for collection,prefix,handle in [(s['windows'],'WINDOW',0),(s['handles'],'HANDLE',1)]:
        for i,a in enumerate(collection):
            # Original window RunUpdate10001890 reapplies state-specific bounds.
            group='OpenA' if a['open'] else 'ClosedA'
            assert a['rect']==expected['KITCHEN_'+prefix+'AB'[i]][group] and a['handle']==handle, a
    frame=s['sink']['frame']
    assert s['sink']['rect']==expected['sinkFrames'][frame['group']][frame['index']] and s['sink']['handleLinks']==[True,True], s
    assert [s['sink']['warm'],s['sink']['cold']]==[a['open'] for a in s['handles']], s
    assert s['runtime']['stack']=={'frames':0,'bytes':0} and s['runtime']['display']['leases']==0 and s['runtime']['intro']['paints']==0, s


def run(browser,origin,runtime,relaunch=False):
    expected=source_rectangles(); original=GAME/'Resource/Area/Kitchen.env'
    before_hash=hashlib.sha256(original.read_bytes()).hexdigest()
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page=context.new_page(); errors=[]
        heap_audit=os.environ.get('PETZ_NATIVE_HEAP_AUDIT')=='1'
        if heap_audit:
            assert runtime=='main','Post-close heap audit requires the main-thread owner'
            page.add_init_script('Error.stackTraceLimit=40')
            def instrument_memory(route):
                response=route.fetch();source=response.text()
                needle='const record = { raw, kind, freed: false, memory, locks: 0, pointerTokens: null, internal };'
                assert source.count(needle)==1
                source=source.replace(needle,needle+' if(kind === "heap" || kind === "global") record.allocationStack = new Error("allocation").stack;')
                needle='memory = { hostServices, owner, bytes,'
                assert source.count(needle)==1
                source=source.replace(needle,'memory = { allocationInventory:()=>[...live].map(r=>({size:r.raw.length,kind:r.kind,stack:r.allocationStack,firstBytes:Array.from(r.raw.subarray(0,64))})), hostServices, owner, bytes,')
                route.fulfill(response=response,body=source)
            page.route('**/native-runtime-memory.js',instrument_memory)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:errors.append(f'HTTP{r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
        def poll(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                s=page.evaluate(SNAPSHOT)
                if s['error'] or errors: raise RuntimeError(s['error'] or str(errors))
                if page.evaluate(expression,arg): return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout':expression,'state':page.evaluate(SNAPSHOT)})
        def wait_state(predicate):
            until=time.monotonic()+30
            while time.monotonic()<until:
                poll('()=>true'); s=native(page,STATE)
                if predicate(s): return s
                page.wait_for_timeout(100)
            raise AssertionError(s)
        tick=lambda:page.evaluate(SNAPSHOT)['tick']
        page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main')==runtime
        entry=travel(page,poll,tick,'global66aacc',0x3c90,'Kitchen')
        first=native(page,STATE);print(json.dumps({'stage':'kitchen-first-entry','state':first}),flush=True)
        assert_inventory(first,expected)
        assert all(c['state']==0 for c in first['cabinets']),first
        assert [a['open'] for a in first['windows']+first['handles']]==[0,0,0,0],first
        def click(point):
            p=native(page,POINT,point);page.mouse.move(p['x'],p['y']);page.mouse.down()
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2);page.mouse.up()
        click(centre(first['cabinets'][1]['openRect']))
        wait_state(lambda s:s['cabinets'][1]['state']==2)
        click(centre(first['handles'][0]['rect']))
        wait_state(lambda s:s['sink']['warm']==1 and s['handles'][0]['open']==1)
        avoid=native(page,HANDLE_FRAMES,0xc84);r=first['windows'][0]['rect']
        candidates=[[r[0]+(r[2]-r[0])*i//8,r[1]+(r[3]-r[1])*j//8] for j in (4,3,5,2,6) for i in (4,3,5,2,6)]
        point=next(p for p in candidates if not any(inside(p,a) for a in avoid))
        click(point);changed=wait_state(lambda s:s['windows'][0]['open']==1)
        assert_inventory(changed,expected)
        native(page,OBSERVE_RESTORE)
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        exited=native(page,EXIT);assert exited['remaining']==0,exited
        reentry=travel(page,poll,tick,'global66ab54',0x3ca4,'Kitchen')
        second=native(page,STATE);assert_inventory(second,expected,restored=True)
        assert second['previousTemporaryStillRegistered']==0,second
        assert len(second['restores'])==7,second
        for observed in second['restores']:
            r=observed['rect'];px=int((r[0]+r[2])/2);py=int((r[1]+r[3])/2)
            distances=[(int((c['rect'][0]+c['rect'][2])/2)-px)**2+(int((c['rect'][1]+c['rect'][3])/2)-py)**2 if not c['occupied'] else float('inf') for c in observed['cells']]
            assert observed['cell']==min(range(len(distances)),key=distances.__getitem__),observed
        # Original4a6ff0 can replace saved toy IDs when nested loads cause a collision.
        assert all(a['id']>=100 and a['uniqueId'] for c in second['cabinets'] for a in c['contents']),second
        assert second['cabinets'][1]['state']==2 and second['sink']['warm']==1 and second['windows'][0]['open']==1,second
        assert [a['token'] for a in first['lairs']]==[a['token'] for a in second['lairs']],second
        # The observer delegates Cabinet itself. Repeat without it to verify the
        # production loader chooses that parent implementation on its own.
        native(page,'R=>{delete R.owners.world.invokeNativeHostLoadParentVirtual;return true;}')
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        assert native(page,EXIT)['remaining']==0
        travel(page,poll,tick,'global66ab54',0x3ca4,'Kitchen')
        unobserved=native(page,STATE);assert_inventory(unobserved,expected,restored=True)
        assert unobserved['previousTemporaryStillRegistered']==0,unobserved
        assert unobserved['cabinets'][1]['state']==2 and unobserved['sink']['warm']==1 and unobserved['windows'][0]['open']==1,unobserved
        assert all(a['id']>=100 and a['uniqueId'] for c in unobserved['cabinets'] for a in c['contents']),unobserved
        assert not errors and hashlib.sha256(original.read_bytes()).hexdigest()==before_hash
        image=ROOT/f'local/kitchen-inventory-{runtime}.png';page.screenshot(path=str(image))
        durable=None
        if relaunch:
            # Normal close owns native room retirement and options writes. Keep
            # this isolated context's Web Storage, but destroy the first page.
            if os.environ.get('PETZ_KITCHEN_CLOSE_DIAGNOSTICS')=='1':native(page,CLOSE_DIAGNOSTICS)
            request_close(page)
            dialog=page.get_by_role('alertdialog')
            poll("()=>!!document.querySelector('[role=alertdialog]')",timeout=30)
            dialog.get_by_role('button',name='Yes',exact=True).click()
            try:poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=120)
            except Exception:
                if os.environ.get('PETZ_KITCHEN_CLOSE_DIAGNOSTICS')=='1':print(json.dumps({'stage':'kitchen-close-diagnostics','diagnostics':native(page,'(R,C,G)=>G.kitchenCloseDiagnostics')}),flush=True)
                raise
            closed=page.evaluate('entryModule.applicationSession.snapshot().application')
            assert closed['stack']=={'frames':0,'bytes':0},closed
            if heap_audit:
                inventory=page.evaluate('entryModule.applicationSession.runtime.owners.heap.allocationInventory()')
                artifact=ROOT/'local/kitchen-close-heap-inventory.json';artifact.write_text(json.dumps(inventory,indent=2),encoding='utf-8')
                print(json.dumps({'stage':'kitchen-close-heap-inventory','count':len(inventory),'artifact':str(artifact)}),flush=True)
            assert all(v==0 for v in closed['heap'].values()),closed
            assert closed['graphics']=={'ownedBitmaps':0,'ownedBytes':0},closed
            assert all(v==0 for v in closed['watchers'].values()),closed
            assert closed['windows']=={'classes':0,'windows':0} and closed['display']=={'windows':0,'leases':0},closed
            assert closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
            assert not closed['messages']['faulted'] and closed['messages']['queued']==0,closed
            stored=page.evaluate(ROOM_STORAGE)
            assert any('ALPOINFO' in row['name'] for row in stored['values']),stored
            assert any('LISTSIZE' in row['name'] for row in stored['values']),stored
            option=lambda name:next((row['bytes'][0] for row in stored['values'] if row['name']==name.upper()),0)
            assert option(f"Sink {unobserved['sink']['id']}'s WarmPour")==1,stored
            assert any(len(row['bytes'])>2048 for row in stored['files']),stored
            storage_hash=hashlib.sha256(json.dumps(stored,sort_keys=True).encode()).hexdigest()
            print(json.dumps({'stage':'kitchen-durable-close','storageHash':storage_hash,'values':[(v['name'],v['type'],len(v['bytes'])) for v in stored['values']],'files':[(f['key'],len(f['bytes'])) for f in stored['files']],'closed':closed}),flush=True)
            page.close()
            page=context.new_page()
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:errors.append(f'HTTP{r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
            page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'))
            assert page.evaluate(ROOM_STORAGE)==stored,'Fresh page must retain exact native room option bytes'
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            assert ('worker' if application_worker(page) else 'main')==runtime
            assert native(page,"(R,C,G)=>typeof R.owners.world.invokeNativeHostLoadParentVirtual==='undefined'&&G.kitchenTemporary===undefined"),'Fresh Application must have no prior observer/state'
            current=native(page,"R=>{const b=R.owners.world.global66a820.field32a;return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}")
            if current!='Kitchen':
                source=('global66aacc',0x3c90) if current=='Adoption Center' else ('global66ab54',0x3ca4)
                travel(page,poll,tick,*source,'Kitchen')
            restored=native(page,STATE);assert_inventory(restored,expected,restored=True)
            assert restored['previousTemporaryStillRegistered'] is None and restored['restores']==[],restored
            assert restored['cabinets'][1]['state']==2 and restored['windows'][0]['open']==1,restored
            # Original option names contain the assigned actor ID. A fresh
            # unique-ID allocation may select a different sink key, whose
            # original missing-option default is zero (not the prior tap state).
            assert restored['sink']['warm']==option(f"Sink {restored['sink']['id']}'s WarmPour"),restored
            assert restored['sink']['cold']==option(f"Sink {restored['sink']['id']}'s ColdPour"),restored
            assert all(a['id']>=100 and a['uniqueId'] for c in restored['cabinets'] for a in c['contents']),restored
            reloaded_storage=page.evaluate(ROOM_STORAGE)
            storage_changes=assert_room_storage_reload(stored,reloaded_storage,restored)
            assert not errors and hashlib.sha256(original.read_bytes()).hexdigest()==before_hash
            reload_image=ROOT/f'local/kitchen-inventory-{runtime}-relaunch.png';page.screenshot(path=str(reload_image))
            durable={'storageHash':storage_hash,'nativeStartupWrites':storage_changes,'values':len(stored['values']),'files':len(stored['files']),'closed':closed,'fresh':restored,'screenshot':str(reload_image)}
        result={'runtime':runtime,'entry':entry,'first':first,'afterInput':changed,'exit':exited,'reentry':reentry,'second':second,'uninstrumentedReentry':unobserved,'durableRelaunch':durable,'originalHash':before_hash,'screenshot':str(image)}
        print(json.dumps({'stage':'kitchen-inventory-accepted','result':result}),flush=True)
        return result
    finally: context.close()


def main():
    if not os.environ.get('PETZ_GAME_DIR'):raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--relaunch',action='store_true',help='Close normally and restore room options in a fresh page');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.relaunch)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
