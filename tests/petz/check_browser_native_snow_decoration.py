"""Real Coal/Carrot backdrop decoration and live checkpoint continuity.

Snowballs are not Snowman construction: original permission regions 11/12
select backdrop decoration. No native actor, RNG, clock or goal is changed.
One bounded pickup/placement per original actor; failed evidence is retained.
"""
import argparse
import hashlib
import json
import struct
import threading
import time
from pathlib import Path

from tests.petz.check_browser_native_room_inventory import (
    ROOT, ORIGINAL, AREA, SNAPSHOT, POINT, native, application_worker, travel,
    checkpoint_option, close_game, handler_for, load_project_assets,
    PetzHTTPServer, sync_playwright,
)
from tests.petz.check_browser_native_back_yard_inventory import saved_toys
from tests.petz.native_species_installation import SpeciesInstallation
from tests.petz.check_browser_native_pig_environment import strict_close

STATE = r"""async(R,C,G)=>{
 const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const {createNativeAreaPermissions}=await import('/petz/native-area-permissions.js');
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const row=p=>{const s=p.execution,b=h.bytes(p,0x3bd0,8),kind=nativeFamilyRoomToyKind(s.field0),carrot=s.field0?.module?.container==='Toyz/Carrot Seeds.toy'&&kind==='seed';return{
  token:h.token(p),id:s.field3694&65535,name:text(s.field3696),module:s.field0?.module?.container,
  kind,selector:s.field399c,
  rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,
  inArea:s.field3b64===a,physical:s.flag3669,saveable:s.flag366a,layer:s.field3b6c,
  seed:carrot?s.flag3c68:null,orientation:carrot?s.field3c90:null,size:kind==='coal'?s.field3c68:null,
  live:carrot?s.flag3c70:null,stage:carrot?s.field3c78:null,
  film:s.field3c24?{group:text(s.field3c24.field10),frame:s.field3c24.field112,aligned:s.field3c24.field118}:null,
  point:[Math.trunc((s.field140+s.field148)/2),Math.trunc((s.field144+s.field14c)/2)],
  holdRect:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],
  speed:new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true),
  properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};};
 const regions=[11,12].map(i=>{const r=createNativeAreaPermissions(w).invoke(a,a.field0,0xb0,i);
  if(r.field2c!==null&&r.field2c!==0)throw Error('Expected original plain Snow regions');
  return Array.from({length:r.field4},(_,j)=>{const b=h.bytes(r.field0,j*16,16),d=new DataView(b.buffer,b.byteOffset,16);return [0,4,8,12].map(o=>d.getInt32(o,true));});});
 return{tick:R.snapshot().tick,area:text(a.field32a),regions,
  toys:all.filter(p=>p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),
  caseHeld:w.global66ab54.execution.field3c38===w.global66a338,
  caseRect:[0x140,0x144,0x148,0x14c].map(o=>w.global66ab54.execution['field'+o.toString(16)]),trace:G.snowDecorationTrace??[],restoreTrace:w.snowDecorationRestoreTrace??[],runtime:R.snapshot()};
}"""
INSTALL = r"""(R,C,G)=>{const {world:w,heap:h}=R.owners;G.snowDecorationTrace=[];
 w.observeSnowDecoration=(actor,kind,stage)=>{const s=actor.execution,b=h.bytes(actor,0x3bd0,8);
  G.snowDecorationTrace.push({kind,stage,token:h.token(actor),id:s.field3694&65535,
   tick:w.getShlGlobals().field368,rect:[s.field140,s.field144,s.field148,s.field14c],
   held:s.field3c38===w.global66a338,physical:s.flag3669,saveable:s.flag366a,
   layer:s.field3b6c,orientation:kind==='carrot'?s.field3c90:null,size:kind==='coal'?s.field3c68:null,
   speed:new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true)});};return true;}"""


def observers():
    result = {}
    for name, kind, needle in [
        ('native-coal.js', 'coal', "else{virtual(actor,0x174,0);virtual(actor,0x17c,1);"),
        ('native-carrot-seed.js', 'carrot', "}else{\n     virtual(actor,0x174,0);virtual(actor,0x17c,1);"),
    ]:
        source = (ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_bytes()
        old = needle.replace('\n', '\r\n' if b'\r\n' in source else '\n').encode()
        assert source.count(old) == 1, name
        # Observation immediately inside the existing successful branch. It
        # does not replace a dispatch, add RNG calls or change branch decisions.
        opening = 'else{' if kind == 'coal' else '}else{'
        new = old.replace(opening.encode(), (opening+f"world.observeSnowDecoration?.(actor,'{kind}','placed');").encode(), 1)
        observed = source.replace(old, new)
        if kind == 'carrot':
            release = b'release(name,name);'
            assert observed.count(release)==1
            observed=observed.replace(release,release+b"world.observeSnowDecoration?.(actor,'carrot','released');")
        result[name] = observed
    source=(ROOT/'web/petz/native-host-saved-objects.js').read_bytes()
    needle=b'toy(actor,0x2d8,0,receiver);'
    assert source.count(needle)==1
    trace=r"""const snowKind=nativeFamilyRoomToyKind(actor.execution.field0),snowCarrot=actor.execution.field0.module?.container==='Toyz/Carrot Seeds.toy'&&snowKind==='seed';
        const snowRecord=stage=>{if(snowKind!=='coal'&&!snowCarrot)return;const s=actor.execution,f=s.field3c24;
         (world.snowDecorationRestoreTrace??=[]).push({stage,id:s.field3694&65535,kind:snowKind,
          module:s.field0.module.container,selector:s.field399c,rect:[s.field140,s.field144,s.field148,s.field14c],
          physical:s.flag3669,saveable:s.flag366a,live:snowCarrot?s.flag3c70:null,
          orientation:snowCarrot?s.field3c90:null,size:snowKind==='coal'?s.field3c68:null,
          film:f?{group:text(f.field10),frame:f.field112,aligned:f.field118}:null,
          properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])});};
        snowRecord('beforeInit');toy(actor,0x2d8,0,receiver);snowRecord('afterInit');"""
    result['native-host-saved-objects.js']=source.replace(needle,trace.encode())
    return result


def close_observed(page, poll, record):
    """Keep raw closed-owner counters even when the shared Close asserts."""
    def already_closed():
        snapshot=page.evaluate('entryModule.applicationSession.snapshot()')
        if snapshot['phase']=='closed':
            record(snapshot['application'])
            return snapshot['application']
        return None
    closed=already_closed()
    if closed is None:
        page.mouse.up()
        try:closed=close_game(page,poll)
        except BaseException:
            already_closed()
            raise
        record(closed)
    strict_close(closed)
    return closed


def run(browser, origin, runtime, out, served, mode=2):
    context = browser.new_context(viewport={'width':1200,'height':900}, service_workers='block')
    evidence = {'runtime':runtime,'mode':mode,'stages':[]}
    installation = None
    native_closed = False
    def save(stage, **values):
        evidence['stages'].append({'stage':stage,**values})
        (out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
    try:
        if mode != 2:installation = SpeciesInstallation(context, origin, mode)
        for name, body in served.items():
            context.route('**/'+name,lambda route, request, body=body:route.fulfill(status=200,content_type='text/javascript',body=body))
        page=context.new_page();errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def poll(expression,arg=None,timeout=120):
            deadline=time.monotonic()+timeout
            while time.monotonic()<deadline:
                snapshot=page.evaluate(SNAPSHOT)
                assert not snapshot['error'] and not errors,(snapshot,errors)
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout':expression,'snapshot':snapshot})
        tick=lambda:page.evaluate(SNAPSHOT)['tick']
        def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
        def ready():
            nonlocal native_closed
            native_closed = False
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            poll("()=>entryModule.applicationSession.snapshot().phase==='playing'&&entryModule.applicationSession.snapshot().application.tick>=20")
            actual_runtime='worker' if application_worker(page) else 'main'
            actual_mode=native(page,'(R,C,G)=>R.owners.world.getShlGlobals().field278')
            save('startup-mode',actualRuntime=actual_runtime,actualMode=actual_mode,installation=installation.diagnostics() if installation else [])
            assert (actual_runtime,actual_mode)==(runtime,mode),(actual_runtime,actual_mode)
        def enter():
            area=native(page,AREA)
            if area!='Snow Scene':travel(page,poll,tick,'global66aacc' if area=='Adoption Center' else 'global66ab54',0x3c90 if area=='Adoption Center' else 0x3ca4,'Snow Scene')
            wait(25);native(page,INSTALL)
        def state():return native(page,STATE)
        def room_carrot(snapshot):
            carrots=[r for r in snapshot['toys'] if r['module']=='Toyz/Carrot Seeds.toy' and r['selector']==1 and r['inArea']]
            assert len(carrots)==1,snapshot
            return carrots[0]
        def close_checked(label):
            nonlocal native_closed
            def record(closed):
                nonlocal native_closed
                native_closed=closed.get('state')=='closed'
                save(label,closed=closed)
            return close_observed(page,poll,record)
        def move(x,y):
            p=native(page,POINT,[round(x),round(y)]);page.mouse.move(p['x'],p['y'],steps=12)
        def actor(token):return next(r for r in state()['toys'] if r['token']==token)
        def pickup(row):
            l,t,r,b=row['rect']
            for x,y in [((l+r)/2,(t+b)/2),(l+3,t+3),(r-3,t+3),(l+3,b-3),(r-3,b-3)]:
                move(x,y);wait(2);page.mouse.down();wait(3)
                current=actor(row['token'])
                if current['held']:return current,(x,y)
                page.mouse.up();wait(2)
            raise AssertionError({'pickupIncomplete':row,'state':state()})
        page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));ready()
        assert ('worker' if application_worker(page) else 'main')==runtime
        enter();before=state();save('initial',state=before)
        chosen=[next(r for r in before['toys'] if r['kind']=='coal'),room_carrot(before)]
        decorated=[]
        for index, original in enumerate(chosen):
            current=state();rect=actor(original['token'])['rect'];case=current['caseRect']
            overlap=lambda a,b:a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
            if overlap(rect,case):
                # Same public handle drag as check_browser_case_search.py.
                # Move the obstructing Case, never the actor or its spawn.
                hx=(case[0]+case[2])/2;hy=case[1]+12
                left=700 if (rect[0]+rect[2])/2<512 else 20
                move(hx,hy);page.mouse.down();wait(3)
                captured=state();save('case-drag-start',state=captured,target=original)
                assert captured['caseHeld'],captured
                move(hx+left-case[0],hy);page.mouse.up();wait(10)
                exposed=state();save('case-drag-end',state=exposed,target=original)
                assert not exposed['caseHeld'] and not overlap(actor(original['token'])['rect'],exposed['caseRect']),exposed
            original=actor(original['token'])
            held,mouse=pickup(original)
            l,t,r,b=held['rect'];dx=(l+r)/2-mouse[0];dy=(t+b)/2-mouse[1]
            # RegionAdd47b240 coalesces the seven configured decoration
            # rectangles. Use actual live membership, not insertion indices.
            destination=[163,180] if index==0 else [169,115]
            zone=next(z for z in before['regions'][0] if z[0]<=destination[0]<z[2] and z[1]<=destination[1]<z[3])
            if index==1:
                assert before['regions'][1][0]==[159,93,180,137],before['regions']
            if index==0:assert r-l<=zone[2]-zone[0] and b-t<=zone[3]-zone[1],held
            else:assert not held['seed'],held
            move(destination[0]-dx,destination[1]-dy);wait(15)
            held=actor(original['token']);save('before-drop',kind=original['kind'],held=held,zone=zone,state=state())
            l,t,r,b=held['rect'];x=(l+r)/2;y=(t+b)/2
            assert held['held'] and held['speed']<=1.5,held
            assert (zone[0]<=l<=r<=zone[2] and zone[1]<=t<=b<=zone[3]) if index==0 else (zone[0]<=x<zone[2] and zone[1]<=y<zone[3])
            page.mouse.up();wait(8);placed=actor(original['token']);save('after-drop',actor=placed,state=state())
            assert placed['physical']==0 and placed['saveable']==1 and placed['inArea'] and not placed['held'],placed
            # Carrot inherits RunAlways4a1f90: an unheld nonliving seed gets
            # layer0 on the next history pass. Pin both original boundaries.
            assert placed['layer']==(-50000 if index==0 else 0),placed
            if index==1:
                release=next(r for r in state()['trace'] if r['token']==original['token'] and r['stage']=='released')
                assert release['layer']==-50000 and release['physical']==0 and release['saveable']==1,release
            assert any(r['token']==original['token'] for r in state()['trace']),state()
            decorated.append(placed)
        move(800,350);wait(30);live=state();page.screenshot(path=str(out/'decorated.png'))
        stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        (out/'live-checkpoint.json').write_text(stored,encoding='utf-8')
        rows=saved_toys(stored,'Snow Scene');save('checkpoint',state=live,rows=rows)
        for old in decorated:
            row=next(r for r in rows if r['id']==old['id'] and r['module']==old['module'])
            current=actor(old['token'])
            for key in ['selector','properties','rect']:assert row[key]==current[key],(key,row,current)
        # Inspect the sidecars before refresh, but let actual restoration prove
        # their necessity rather than aborting merely because a key is absent.
        options={}
        for prefix, row, fields in [('Coal',decorated[0],['Physical','Size']),('Carrot',decorated[1],['Physical','Orientation','Location'])]:
            for key in [prefix+' IDCurrent Key',prefix+' IDTotal Key']+[f"{row['name']} 0's {f}" for f in fields]:
                value=checkpoint_option(stored,key);options[key]=None if value is None else list(value)
        save('sidecars-before-refresh',options=options)
        def verify_options(stored,label):
            actual={};expected={}
            for prefix,row in [('Coal',decorated[0]),('Carrot',decorated[1])]:
                expected[prefix+' IDCurrent Key']=struct.pack('<i',0)
                expected[prefix+' IDTotal Key']=struct.pack('<i',1)
                fields={'Physical':bytes([0])}
                if prefix=='Coal':fields['Size']=struct.pack('<i',row['size'])
                else:
                    fields['Orientation']=struct.pack('<i',row['orientation'])
                    fields['Location']=struct.pack('<2i',*row['point'])
                for suffix,value in fields.items():
                    expected[f"{row['name']} 0's {suffix}"]=value
                    expected[f"{row['name']} 1's {suffix}"]=None
            for key in expected:actual[key]=checkpoint_option(stored,key)
            save(label,options={k:None if v is None else list(v) for k,v in actual.items()})
            assert actual==expected,{'actual':actual,'expected':expected}
            rows=saved_toys(stored,'Snow Scene')
            for old in decorated:
                matching=[r for r in rows if r['id']==old['id'] and r['module']==old['module']]
                assert len(matching)==1,matching
                for key in ['selector','properties','rect']:assert matching[0][key]==old[key],(key,old,matching)
        def verify_restored(after):
            assert room_carrot(after)['id']==decorated[1]['id'],after
            for old in decorated:
                matches=[r for r in after['toys'] if r['module']==old['module'] and r['selector']==old['selector'] and r['rect']==old['rect']]
                assert len(matches)==1,{'original':old,'matches':matches,'state':after}
                restored=matches[0]
                assert restored['inArea'] and not restored['held'],restored
                assert restored['id']==old['id'],{'needsOriginalAllocatorTrace':True,'before':old,'after':restored}
                for key in ['physical','saveable','layer','properties']+(['size'] if old['kind']=='coal' else ['orientation','seed','live','stage']):assert restored[key]==old[key],(key,old,restored)
                for key in ['group','frame']:assert restored['film'][key]==old['film'][key],(key,old,restored)
                loaded=next(r for r in after['restoreTrace'] if r['stage']=='beforeInit' and r['id']==old['id'] and r['module']==old['module'])
                for key in ['rect','properties','selector']:assert loaded[key]==old[key],(key,old,loaded)
        verify_options(stored,'verified-initial-sidecars')
        for iteration in range(1,3):
            page.reload(wait_until='domcontentloaded');ready();enter();after=state()
            save('after-refresh-'+str(iteration),state=after);verify_restored(after)
            # Allow an ordinary safe idle checkpoint, not an extra native save.
            # Native Coal's read cursor transiently advances during Host load.
            page.wait_for_timeout(1500);wait(5)
            stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            (out/f'refresh-{iteration}-checkpoint.json').write_text(stored,encoding='utf-8')
            verify_options(stored,'verified-refresh-'+str(iteration)+'-sidecars')
        close_checked('closed');assert not errors,errors
        closed_stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        (out/'closed-checkpoint.json').write_text(closed_stored,encoding='utf-8')
        verify_options(closed_stored,'verified-native-close-sidecars')
        page.reload(wait_until='domcontentloaded');ready();enter();reopened=state();save('native-close-reopened',state=reopened)
        verify_restored(reopened)
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        enter();reentry=state();save('decorated-reentry',state=reentry)
        carrot=room_carrot(reentry)
        for key in ['id','rect','orientation','physical','saveable']:
            assert carrot[key]==decorated[1][key],(key,carrot,decorated[1])
        close_checked('final-closed');assert not errors,errors
        evidence['status']='passed';save('accepted')
    except Exception as error:
        diagnostic={}
        if 'page' in locals():
            try:
                diagnostic['snapshot']=page.evaluate(SNAPSHOT)
                page.screenshot(path=str(out/'failure.png'))
                if not diagnostic['snapshot']['error']:diagnostic['state']=state()
            except Exception as other:diagnostic['observationError']=str(other)
        evidence['status']='failed';save('failed',error=str(error),diagnostic=diagnostic);raise
    finally:
        if not native_closed and 'page' in locals():
            try:
                page.mouse.up()
                def cleanup_poll(expression,arg=None,timeout=60):
                    deadline=time.monotonic()+timeout
                    while time.monotonic()<deadline:
                        if page.evaluate(expression,arg):return
                        page.wait_for_timeout(75)
                    raise AssertionError('Native Close cleanup timed out')
                def record_failure_close(closed):
                    save('failure-native-close',closed=closed)
                close_observed(page,cleanup_poll,record_failure_close)
            except BaseException as close_error:
                evidence['status']='failed';save('failure-native-close-error',error=repr(close_error))
        context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['worker','main'],default='worker')
    parser.add_argument('--mode',type=int,choices=[0,1,2],default=2,help='Installed Catz=0, Dogz=1, Both=2; no native mode writes')
    parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False);served=observers()
    paths=[p for base in [ROOT/'web',ROOT/'build/resources/petz/native-application'] for p in base.rglob('*') if p.is_file()]+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[Path(__file__),ORIGINAL]+[ORIGINAL.parent/'Resource'/p for p in ['Area/Snow Scene.env','Toyz/Coal Bag.toy','Toyz/Carrot Seeds.toy']]
    hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes(),'served':{n:hashlib.sha256(b).hexdigest() for n,b in served.items()}}
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,served,args.mode)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes()
        proof['changedSource']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
        if proof['changedSource']:
            evidence_path=out/'evidence.json'
            result=json.loads(evidence_path.read_text(encoding='utf-8')) if evidence_path.exists() else {}
            result.update(status='failed',sourceError=proof['changedSource'])
            evidence_path.write_text(json.dumps(result,indent=2),encoding='utf-8')
            raise AssertionError(proof['changedSource'])


if __name__=='__main__':main()
