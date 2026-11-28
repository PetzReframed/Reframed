"""AsianTemple live dusk/dawn using a controlled platform wall clock only.

Public General Options selects real-time mode. Native timers/performance clocks,
RNG, weather and actors remain unchanged. Optional precipitation is observational.
Each evidence directory is exclusive; main and worker use the same clock seam.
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
from tests.petz.check_browser_native_options import start, open_general, close_general, control
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_asian_temple_inventory import STATE, validate, saved_box
from tests.petz.check_browser_native_family_mode_upgrade import close_game, FIELDS
from tests.petz.native_application_context import native, application_worker

ROOT=Path(__file__).parents[2]
# Context timezone is UTC: these are deliberately controlled local calendar times.
CLOCKS={'day':1793901590000,'dusk':1793901600000,'predawn':1793944790000,'dawn':1793944800000}
MEDIA=r'''(R,C,G)=>{const{world:w,heap:h}=R.owners,a=w.global66a820;
 const b=(p,o)=>h.bytes(p,o,1)[0],f=(p,o)=>{const x=h.bytes(p,o,4);return new DataView(x.buffer,x.byteOffset,4).getFloat32(0,true);};
 return{tick:R.snapshot().tick,clock:G.__roomWallTime,mode:w.getShlGlobals().field4fc,night:b(a.field690,0x14),controller:(()=>{const x=h.bytes(a.field690,0x10,4);return new DataView(x.buffer,x.byteOffset,4).getInt32(0,true);})(),media:a.field6a4,pending:a.field9c4,cloud:a.field9c0,nightBackdrop:!!b(a,0x220),fade:f(a,0x9cc),fadeOut:b(a,0x9c8),fadeIn:b(a,0x9c9),lastTransition:(G.__roomMediaTrace?.rows??[]).filter(r=>r.area===h.token(a)).at(-1)??null,rendererFade:f(w.global668e30,0xb8),weather:[b(a.field9b8,0xc),b(a.field9b8,0xd)],
 props:[a.fieldc88,a.fieldc8c].map(p=>({token:h.token(p),day:!!p.execution.flag3c81,visible:!!p.execution.flag3c60})),
 backdropTokens:[0x698,0x69c,0x6a0].map(o=>{const x=h.bytes(a,o,4);return new DataView(x.buffer,x.byteOffset,4).getUint32(0,true);})};}'''


def observe_media_source(source):
    assert 'observedUpdateNativeAreaMediaTransition' not in source
    needle='export function updateNativeAreaMediaTransition(area,world){'
    assert source.count(needle)==1
    wrapper=r"""
export function updateNativeAreaMediaTransition(area,world){
 const h=nativeRuntimeMemoryFor(area),d=dataFor(area),rd=dataFor(world.global668e30);
 const read=()=>({cloud:d.getInt32(0x9c0,true),pending:d.getInt32(0x9c4,true),media:d.getInt32(0x6a4,true),fade:d.getFloat32(0x9cc,true),fadeOut:d.getUint8(0x9c8),fadeIn:d.getUint8(0x9c9),rendererFade:rd.getFloat32(0xb8,true)});
 const before=read(),result=observedUpdateNativeAreaMediaTransition(area,world);
 if(before.pending!==0){const trace=globalThis.__roomMediaTrace??={total:0,dropped:0,rows:[]};trace.total++;trace.rows.push({area:h.token(area),before,after:read()});if(trace.rows.length>128){trace.rows.shift();trace.dropped++;}}
 return result;
}
"""
    return source.replace(needle,'function observedUpdateNativeAreaMediaTransition(area,world){')+wrapper


def settled_area_fade(media):
    if media['fadeIn'] or media['fadeOut']:
        return False
    if media['fade']==1:
        return True
    event=media.get('lastTransition')
    if media['fade']!=0 or not event:
        return False
    before,after=event['before'],event['after']
    return (before['cloud'] in (2,4) and before['pending'] in (1,2,3,4)
        and after['media']==before['pending']-1==media['media']
        and after['pending']==0 and after['fade']==0
        and after['fadeIn']==0 and after['fadeOut']==0
        and after['rendererFade']==before['rendererFade']==media['rendererFade']==1)


def observe_checkpoint_source(source):
    # Test-only forwarding observation. Never calls capture/commit independently.
    def replace(old, new):
        nonlocal source
        assert source.count(old)==1, old
        source=source.replace(old,new,1)
    observer=r"""
const checkpointTrace=globalThis.__roomCheckpointTrace={total:0,dropped:0,commits:0,rows:[]};let pendingCheckpointObservation=null;
function observeRoomCheckpoint(stage,details={}){
 const sh=world.getShlGlobals?.(),cursor=world.global66a338,registry=world.global66a85c;
 const actors=[];if(registry)for(let i=0;i<world.global66a860;i++){const p=heap.readPointer(registry,i*4);if(p)actors.push(p.execution?p:createNativeActorStorage(heap,p));}
 const boxes=actors.filter(a=>a.execution.field0?.module?.container==='Toyz/Bacon Treat Box.toy').map(a=>({id:a.execution.field3694&65535,rect:[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]}));
 const row={stage,...details,tick:sh?.field368,state,appMode:app.fieldc,stack:heap.stackDiagnostics(),saving:saveBoundary.saving,closing:!!closingOperation,pendingClose:!!messages.pendingCloseContinuation(),modal:sh?.field550,ready:sh?{flag2c:sh.flag2c,field30:!!sh.field30,globalFlag10:world.getNativeShellGlobalStorage().global668a84.flag10}:null,held:!!world.global66a088?.fieldc,buttons:[input.buttonDown(1),input.buttonDown(2)],sceneTransition:!!world.global66a810?.field14.fieldc&&world.global66a810.field4.fieldc!==world.global66a810.field14.fieldc,cursorCount:cursor?.execution.field3430.field114??null,cursorBacklinks:cursor?actors.filter(a=>a.execution.field3c38===cursor).map(a=>a.execution.field3694&65535):[],boxes,dirty:optionCheckpoint.dirty};
 checkpointTrace.total++;checkpointTrace.rows.push(row);if(checkpointTrace.rows.length>160){checkpointTrace.rows.shift();checkpointTrace.dropped++;}
}
"""
    replace('checkpointWorld=()=>{',observer+'\ncheckpointWorld=()=>{')
    gate="if(state!=='initialized'||app.fieldc!==2||heap.stackDiagnostics().frames||saveBoundary.saving||closingOperation||messages.pendingCloseContinuation()||(world.getShlGlobals()?.field550??0)!==0)return;"
    replace(gate,gate[:-7]+"{pendingCheckpointObservation=['outer-skip',{}];return;}")
    replace('if(result.captured)optionCheckpoint.commit();return result;',"if(result.captured){const committed=optionCheckpoint.commit();if(committed)checkpointTrace.commits++;pendingCheckpointObservation=['capture',{result,committed}];}else pendingCheckpointObservation=['capture',{result}];return result;")
    idle='if(gameSpeed.delay(messages.untilDue())<checkpointCost&&at-checkpointAt<CHECKPOINT_MAX_AGE)return;'
    replace(idle,idle[:-7]+"{observeRoomCheckpoint('budget-skip',{at,checkpointAt,checkpointCost});return;}")
    replace('if(result?.captured)checkpointCost=performance.now()-started;}', 'if(result?.captured)checkpointCost=performance.now()-started;if(pendingCheckpointObservation){const [stage,details]=pendingCheckpointObservation;pendingCheckpointObservation=null;observeRoomCheckpoint(stage,details);}}')
    message="resolveMessageBox:playscenes||photos?async intent=>{await playscenes?.settled();await photos?.settled();return errorDialog.messageBox(intent);}:errorDialog.messageBox"
    replace(message,"resolveMessageBox:async intent=>{globalThis.__roomLastMessageBox={title:Array.from(intent.title??[]),message:Array.from(intent.message??[]),flags:intent.flags,stringId:world.getShlGlobals().field758};if(playscenes||photos){await playscenes?.settled();await photos?.settled();}return errorDialog.messageBox(intent);}")
    return source


def run(browser,origin,runtime,out,clock):
    context=browser.new_context(viewport={'width':1200,'height':900},timezone_id='UTC',service_workers='block')
    result={'runtime':runtime,'status':'running','scope':__doc__,'clockSchedule':CLOCKS,'samples':[]}
    def save(stage,**values):
        result.update(stage=stage,**values)
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime,**values}),flush=True)
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        open_general(page);control(page,0x4f9).click();close_general(page)
        poll("()=>document.querySelector('[data-native-dialog-id=\"128\"]')===null")
        def acknowledge_area_notice():
            deadline=time.monotonic()+30
            while time.monotonic()<deadline:
                state=native(page,"(R,C,G)=>({modal:R.owners.world.getShlGlobals().field550,stack:R.owners.heap.stackDiagnostics(),intent:G.__roomLastMessageBox??null})")
                alert=page.locator('dialog[role=alertdialog][open]')
                if alert.count():
                    assert alert.count()==1, 'Only the single source area notice is expected'
                    labels=alert.get_by_role('button').all_text_contents();text=alert.inner_text()
                    save('area-notice-visible',areaNotice={'text':text,'buttons':labels,'native':state})
                    intent=state['intent'];assert intent and intent['flags'] in (0,0x30), state
                    decode=lambda values:bytes(values).split(b'\0',1)[0].decode('cp1252')
                    assert decode(intent['title'])==(' ' if intent['flags']==0 else 'Error'),intent
                    assert decode(intent['message']) in text and labels==['OK'],(intent,text,labels)
                    assert state['modal']==1 and state['stack']=={'frames':1,'bytes':512},state
                    alert.get_by_role('button',name='OK',exact=True).click()
                elif state['modal']==0 and state['stack']['frames']==0:
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Area notice did not release its native modal/frame')
        def await_idle_checkpoint():
            began=tick();deadline=time.monotonic()+20
            while time.monotonic()<deadline:
                trace=native(page,'(R,C,G)=>G.__roomCheckpointTrace')
                if any(r['stage']=='capture' and r.get('result',{}).get('captured') and r['tick']>=began and r['modal']==0 and r['stack']['frames']==0 for r in trace['rows']):
                    return
                page.wait_for_timeout(100)
            result['checkpointTrace']=trace
            raise AssertionError('No fresh existing idle checkpoint after native modal cleanup')
        def go():
            area=native(page,AREA)
            if area!='AsianTemple':travel(page,poll,tick,'global66aacc' if area=='Adoption Center' else 'global66ab54',0x3c90 if area=='Adoption Center' else 0x3ca4,'AsianTemple')
        go()
        acknowledge_area_notice()
        await_idle_checkpoint()
        def sample():
            inventory=native(page,STATE,False);media=native(page,MEDIA)
            row={'inventory':inventory,'media':media};result['samples'].append(row)
            assert len(result['samples'])<=300,'observer bound'
            return row
        baseline=sample();validate(baseline['inventory'])
        tokens=[r['token'] for r in baseline['inventory']['fixtures']]
        backdrop_tokens=baseline['media']['backdropTokens'];assert all(backdrop_tokens),baseline
        native(page,'(R,C,G)=>{G.roomDayNightMarker=true;return true;}')
        start_tick=tick()
        def settled(label,night):
            began=tick();deadline=time.monotonic()+60
            while True:
                row=sample();m=row['media'];s=row['inventory'];validate(s)
                assert [r['token'] for r in s['fixtures']]==tokens,(label,row)
                assert m['mode']==2 and m['controller']==1,m
                assert m['backdropTokens']==backdrop_tokens,m
                if m['night']==night and m['nightBackdrop']==bool(night) and m['pending']==0 and m['cloud']==0 and settled_area_fade(m):
                    assert m['media']==night+2*int(any(m['weather'])),m
                    assert abs(m['rendererFade']-1)<1e-6,m
                    assert all(p['day']==(not night) for p in m['props']),m
                    for name,p,flags in zip(['Snow','Rain'],s['fixtures'],m['props']):
                        if flags['visible']:assert p['group']=='Temple'+name+('night' if night else 'cloudy'),row
                    save(label,**{label:row});return row
                if tick()-began>120 or tick()-start_tick>500 or time.monotonic()>deadline:
                    save('transition-incomplete',status='incomplete',last=row)
                    raise AssertionError('Bounded day/night transition did not settle: '+label)
                page.wait_for_timeout(150)
        settled('day',0)
        for label,night in [('dusk',1),('predawn',1),('dawn',0)]:
            clock['value']=CLOCKS[label]
            page.evaluate('(v)=>globalThis.__roomWallTime=v',clock['value'])
            native(page,'(R,C,G,v)=>{G.__roomWallTime=v;return G.__roomWallTime;}',clock['value'])
            settled(label,night)
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+25)
        acknowledge_area_notice();await_idle_checkpoint()
        before=sample();box=validate(before['inventory'])
        result['checkpointTrace']=native(page,'(R,C,G)=>G.__roomCheckpointTrace')
        checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        result['checkpointSha256']=hashlib.sha256(checkpoint.encode('utf-8')).hexdigest()
        save('checkpoint-observed',beforeCheckpoint=before)
        (out/'before-checkpoint.json').write_text(checkpoint,encoding='utf-8')
        saved=saved_box(checkpoint);save('checkpoint-row',savedBox=saved);assert saved=={k:box[k] for k in FIELDS},(saved,box)
        save('before-refresh',savedBox=saved)
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert native(page,'(R,C,G)=>G.roomDayNightMarker===undefined'),'runtime must be fresh'
        go();acknowledge_area_notice();await_idle_checkpoint();restored=sample();after=validate(restored['inventory'])
        assert saved=={k:after[k] for k in FIELDS},(saved,after)
        m=restored['media'];assert m['mode']==2 and m['night']==0,m
        save('after-refresh',restored=restored)
        closed=close_game(page,poll);assert not errors,errors
        save('accepted',status='passed',closed=closed,precipitationObserved=any(any(s['media']['weather']) for s in result['samples']))
    except Exception as error:
        save('failed' if result['status']!='incomplete' else 'incomplete',status='failed' if result['status']!='incomplete' else 'incomplete',error=str(error))
        raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    clock={'value':CLOCKS['day']};source=(ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')
    media_source=observe_media_source((ROOT/'web/petz/native-area-media-transition.js').read_text(encoding='utf-8')).encode('utf-8')
    needle='unixMilliseconds=()=>Date.now(),monotonicMilliseconds=()=>performance.now()';assert source.count(needle)==1
    served=[]
    def body():
        value=('globalThis.__roomWallTime??='+str(clock['value'])+';\n'+observe_checkpoint_source(source.replace(needle,'unixMilliseconds=()=>globalThis.__roomWallTime,monotonicMilliseconds=()=>performance.now()'))).encode('utf-8')
        served.append({'clock':clock['value'],'sha256':hashlib.sha256(value).hexdigest()});return value
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
    proof={'servedMediaSha256':hashlib.sha256(media_source).hexdigest(),'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'helperHashes':{n:hashlib.sha256((ROOT/'tests'/'petz'/n).read_bytes()).hexdigest() for n in ['check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_asian_temple_inventory.py','check_browser_native_family_mode_upgrade.py','native_application_context.py','native_checkpoint_options.py']}}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def do_GET(self):
            if self.path.split('?')[0]=='/petz/native-area-media-transition.js':
                value=media_source;self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(value)));self.end_headers();self.wfile.write(value);return
            if self.path.split('?')[0]=='/petz/browser-native-application.js':
                value=body();self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(value)));self.end_headers();self.wfile.write(value);return
            super().do_GET()
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,clock)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof.update(after=hashes(),servedClockModules=served);proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')


if __name__=='__main__':main()
