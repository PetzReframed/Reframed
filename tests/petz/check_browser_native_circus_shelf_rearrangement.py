"""Public Circus Gold Hoop cell2-to-cell0 move, native saved rows and refresh.
One fresh profile per invocation; either unmodified random layout is accepted.
Run under the prepared600s watchdog; no actor/RNG/checkpoint writes.
"""
import argparse, hashlib, json, sys, threading, traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_scene_soak import Session,centre
from tests.petz.check_browser_native_back_yard_hole_checkpoint import start_reloaded_session
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_circus_inventory import STATE as INVENTORY,validate,RETIRED,ORIGINAL
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_kitchen_interaction import POINT
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_back_yard_checkpoint import decode_alpo_info,FIELDS
KEY='petz-native.application.v1:world-checkpoint.v1'
EXPECTED={0:'Toyz/Gold Hoop.toy',3:'Toyz/Confetti Ball.toy',4:'Toyz/Confetti Ball.toy',5:'Toyz/Short Stool.toy',6:'Toyz/Red And Yellow Circus Ball.toy'}
DETAIL=r'''R=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,g=a.fieldcb8,s=g.execution,host=s.field3430;
 const text=x=>String.fromCharCode(...x).split('\0')[0],tok=x=>x?h.token(x):0;
 const rows=[];for(let i=0;i<host.field114;i++){const child=h.readPointer(host.field110,i*4);if(!child)continue;const v=child.execution;
 rows.push({slot:i,token:tok(child),parent:tok(v.field3b58.fieldc),attachment:tok(v.field3b64),held:tok(v.field3c38),
 module:v.field0.module.container,rawPath:text(v.field3896),name:text(v.field3696),id:v.field3694&65535,selector:v.field399c,
 rect:[v.field140,v.field144,v.field148,v.field14c],pick:[v.field3bb0,v.field3bb4,v.field3bb8,v.field3bbc],
 properties:Array.from({length:37},(_,j)=>v['field'+(0x3ac4+j*4).toString(16)])});}
 const b=h.bytes(s.field3c84,0,16),d=new DataView(b.buffer,b.byteOffset,16),sh=w.getShlGlobals();
 return{tick:sh.field368,host:tok(host),hostName:text(host.field9),rows,stockOwners:m.actors.slice(0,m.actorCount).filter(x=>x&&['Toyz/Gold Hoop.toy','Toyz/Confetti Ball.toy','Toyz/Short Stool.toy','Toyz/Red And Yellow Circus Ball.toy'].includes(x.execution.field0?.module?.container)).map(x=>tok(x)),cell0:[0,4,8,12].map(i=>d.getInt32(i,true)),cursor:tok(w.global66a338),mouse:[sh.field2f8,sh.field2fc]};}'''
HELD=r'''(R,C,G,t)=>{const{world:w,heap:h,manager:m}=R.owners,a=m.actors.slice(0,m.actorCount).find(x=>x&&h.token(x)===t);if(!a)return null;const s=a.execution,sh=w.getShlGlobals();return{held:s.field3c38===w.global66a338,rect:[s.field140,s.field144,s.field148,s.field14c],mouse:[sh.field2f8,sh.field2fc]};}'''

def layout(value):
    rows=value['rows'];assert len(rows)==5 and len({r['id'] for r in rows})==5,value
    assert {r['slot']:r['module'] for r in rows}==EXPECTED,value
    assert len(value['stockOwners'])==5 and set(value['stockOwners'])=={r['token'] for r in rows},value
    assert all(r['parent']==value['host'] and r['attachment']==value['host'] and not r['held'] for r in rows),value

def exact_saved(raw,live):
    rows=decode_alpo_info(raw,live['hostName'])
    assert len(rows)==5,rows
    assert len({r['id'] for r in rows})==5,rows
    expected=[{k:r[k] for k in FIELDS} for r in live['rows']]
    for row in rows:
        value={k:row[k] for k in FIELDS};assert value in expected,(value,expected);expected.remove(value)
    assert not expected,expected
    return rows

def instrument_small_allocations(source):
    """Served test-only observer: track only live malloc blocks <=128 bytes."""
    edits=[
      ("  const totals =", "  const smallAllocationRecords=new Map();let smallAllocationReports=false,lastSmallAllocationReport=null;\n  const allocationInventory=()=>[...smallAllocationRecords].map(([r,stack])=>({size:r.raw.length,kind:r.kind,stack,bytes:Array.from(r.raw)}));\n  const totals ="),
      ("    registered.set(raw, record);", "    if(kind==='heap'&&typedBytes.call(raw)<=128)smallAllocationRecords.set(record,new Error('small native allocation').stack);\n    registered.set(raw, record);"),
      ("    record.freed = true;", "    smallAllocationRecords.delete(record);\n    record.freed = true;"),
      ("    return { heapAllocations, globalAllocations, globalLocks, allocatedBytes };", "    if(smallAllocationReports&&heapAllocations<=64&&globalAllocations===0&&allocatedBytes<=4096){const report=JSON.stringify({heapAllocations,globalAllocations,globalLocks,allocatedBytes,allocations:allocationInventory()});if(report!==lastSmallAllocationReport){lastSmallAllocationReport=report;console.log('__CIRCUS_SMALL_HEAP__'+report);}}\n    return { heapAllocations, globalAllocations, globalLocks, allocatedBytes };"),
      ("  memory = { hostServices, owner, bytes,", "  memory = { allocationInventory,armSmallAllocationReport(){smallAllocationReports=true;},hostServices, owner, bytes,")]
    for old,new in edits:
        assert source.count(old)==1,old
        source=source.replace(old,new)
    return source

def run(browser,origin,runtime,out,trace_small=False):
    result={'status':'running','requestedRuntime':runtime,'stages':[],'smallHeapReports':[]};s=None;closed=False
    def console(message):
        prefix='__CIRCUS_SMALL_HEAP__'
        if message.text.startswith(prefix):result['smallHeapReports'].append(json.loads(message.text[len(prefix):]))
    class ObservedBrowser:
        def new_context(self,**kwargs):
            context=browser.new_context(**kwargs)
            if trace_small:
                context.on('page',lambda page:(page.on('console',console),page.on('worker',lambda worker:worker.on('console',console))))
            return context
    def record(stage,**data):
        result['stages'].append({'stage':stage,**data});(out/'result.json').write_text(json.dumps(result,indent=2));print(stage,flush=True)
    def go(name):
        area=native(s.page,AREA)
        if area!=name:travel(s.page,s.poll,s.tick,'global66aacc' if area=='Adoption Center' else 'global66ab54',0x3c90 if area=='Adoption Center' else 0x3ca4,name)
        s.wait(25)
    def move(point):
        p=native(s.page,POINT,point);s.page.mouse.move(p['x'],p['y']);s.wait(2)
    def close():
        nonlocal closed
        s.page.mouse.up()
        if trace_small:native(s.page,'R=>{R.owners.heap.armSmallAllocationReport();return true;}')
        try:
            r=close_game(s.page,s.poll);assert r['input']['windows']==0 and not r['input']['captured'],r;return r
        finally:
            # Drain already emitted worker console events without querying its retired heap.
            if trace_small:s.page.wait_for_timeout(250)
            snapshot=s.page.evaluate('entryModule.applicationSession.snapshot()')
            closed=snapshot.get('phase')=='closed' or snapshot.get('application',{}).get('state')=='closed'
            record('raw-close-attempt',snapshot=snapshot)
    def heap_inventory(label):
        if trace_small:record(label,allocations=native(s.page,'R=>R.owners.heap.allocationInventory()'))
    def checkpoint(label,expected):
        raw=s.page.evaluate('(k)=>localStorage.getItem(k)',KEY);assert raw
        (out/(label+'.json')).write_text(raw);record(label,rows=exact_saved(raw,expected))
    try:
        s=Session(ObservedBrowser(),origin,runtime,[],lambda line:print(line,flush=True));assert s.runtime==runtime
        go('Circus');first=native(s.page,INVENTORY,True);validate(first);record('stock',inventory=first,actualRuntime=s.runtime)
        before=native(s.page,DETAIL);hoop=next(r for r in before['rows'] if r['slot']==2);assert hoop['module']=='Toyz/Gold Hoop.toy' and not any(r['slot']==0 for r in before['rows'])
        # Public pickup follows the maintained Circus interaction harness. No
        # injected actor, attachment, goal, clock or random-state changes.
        r=hoop['pick'];point=centre(r if r[2]>r[0] and r[3]>r[1] else hoop['rect'])
        move(point);s.page.mouse.down();s.wait(3);held=native(s.page,HELD,hoop['token']);assert held and held['held'],held
        target=centre(before['cell0'])
        move(target)
        # Correct only physical cursor position for the native HoldMagic offset.
        for _ in range(2):
            held=native(s.page,HELD,hoop['token']);assert held['held'],held
            actual=centre(held['rect']);move([held['mouse'][j]+target[j]-actual[j] for j in range(2)])
        s.page.mouse.up();s.wait(8);changed=native(s.page,DETAIL);layout(changed)
        assert next(r['token'] for r in changed['rows'] if r['slot']==0)==hoop['token']
        assert {r['token'] for r in changed['rows']}=={r['token'] for r in before['rows']}
        record('rearranged',state=changed);s.page.screenshot(path=str(out/'rearranged.png'))
        go('Family Room');retired=native(s.page,RETIRED);assert retired['wagonFreed'] and retired['slotClear'],retired
        record('retired',state=retired);checkpoint('exit-checkpoint',changed)
        go('Circus');returned=native(s.page,DETAIL);layout(returned)
        assert {(r['id'],r['module'],r['slot']) for r in returned['rows']}=={(r['id'],r['module'],r['slot']) for r in changed['rows']}
        record('reentry',state=returned)
        checkpoint('before-refresh-checkpoint',returned)
        heap_inventory('initial-heap-before-refresh')
        # Abrupt refresh while in Circus: no nativeClose before this boundary.
        s.page.reload(wait_until='domcontentloaded');s.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");start_reloaded_session(s)
        actual='worker' if application_worker(s.page) else 'main';assert actual==runtime
        heap_inventory('fresh-heap-after-startup')
        go('Circus');fresh=native(s.page,DETAIL);layout(fresh)
        assert {(r['id'],r['module'],r['slot']) for r in fresh['rows']}=={(r['id'],r['module'],r['slot']) for r in changed['rows']}
        record('refreshed',state=fresh,actualRuntime=actual)
        checkpoint('after-refresh-checkpoint',fresh)
        go('Family Room');checkpoint('final-exit-checkpoint',fresh)
        record('closed',state=close());closed=True;assert not s.errors,s.errors
        result['status']='passed';record('accepted')
    except Exception as e:
        result['status']='failed';record('failed',error=str(e),traceback=traceback.format_exc())
        if s and not closed:
            try:record('failure-close',state=close())
            except Exception as cleanup:record('cleanup-failed',error=str(cleanup))
        raise
    finally:
        if s:s.close()

def main():
    p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--output',required=True);p.add_argument('--trace-small-allocations',action='store_true');a=p.parse_args()
    out=Path(a.output).resolve();assert out.is_relative_to((ROOT/'local').resolve()),'Evidence must be in local/'
    out.mkdir(parents=True,exist_ok=False)
    paths=sorted({p for folder in ['web','tests','petz','build/resources/petz/native-application'] for p in (ROOT/folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts}|{Path(__file__).resolve(),ORIGINAL,ORIGINAL.parent/'Resource/Area/Circus.env'})
    def hashes():
        def digest(p):
            h=hashlib.sha256()
            with p.open('rb') as f:
                while b:=f.read(1024*1024):h.update(b)
            return h.hexdigest()
        return {str(p):digest(p) for p in paths}
    proof={'before':hashes()};(out/'provenance.json').write_text(json.dumps(proof,indent=2))
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[]})
    memory_source=(ROOT/'web/shared/native-runtime-memory.js').read_text(encoding='utf-8');served=instrument_small_allocations(memory_source).encode() if a.trace_small_allocations else None;requests=[]
    if served is not None:
        (out/'served-native-runtime-memory.mjs').write_bytes(served);proof['servedMemorySha256']=hashlib.sha256(served).hexdigest()
    class Handler(base):
        def log_message(self,*args):pass
        def do_GET(self):
            if served is not None and self.path.split('?',1)[0]=='/shared/native-runtime-memory.js':
                requests.append(self.path);self.send_data(200,served,'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                run(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,out,a.trace_small_allocations)
                if served is not None:assert len(requests)>=2,{'servedMemoryRequests':requests,'expected':'initial and refreshed heap modules'}
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['servedMemoryRequests']=requests;proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];(out/'provenance.json').write_text(json.dumps(proof,indent=2));assert not proof['changedSource'],proof['changedSource']
if __name__=='__main__':main()
