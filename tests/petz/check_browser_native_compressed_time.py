"""Public Compressed Time mode-switch deadline across the hour boundary.

Only the platform wall clock is controlled. Monotonic time, RNG, native fields
and update cadence are unchanged. No natural-duration timing claim.
"""
from datetime import datetime, timezone
from tests.petz.check_browser_native_room_daynight import (
 argparse,hashlib,json,Path,threading,time,sync_playwright,load_project_assets,
 handler_for,PetzHTTPServer,start,open_general,control,AREA,travel,STATE,validate,
 close_game,native,application_worker,ROOT,MEDIA,observe_checkpoint_source,
 observe_media_source,settled_area_fade)
from tests.petz.check_browser_native_options import checked, close_general

def wall(hour,minute):
    return int(datetime(2026,11,5,hour,minute,tzinfo=timezone.utc).timestamp()*1000)
CLOCKS={'day':wall(12,50),'before':wall(13,9),'first':wall(13,10),'second':wall(13,30)}
DEADLINE=r"""R=>{const{world:w,heap:h}=R.owners,p=w.global66a820.field690,b=h.bytes(p),d=new DataView(b.buffer,b.byteOffset,b.length);return{deadline:d.getInt32(0x20,true),weatherEnabled:h.bytes(w.getShlGlobals(),0x4f8,1)[0]};}"""

def run(browser,origin,runtime,out,clock):
    context=browser.new_context(viewport={'width':1200,'height':900},timezone_id='UTC',service_workers='block')
    result={'runtime':runtime,'status':'running','clockSchedule':CLOCKS,'samples':[]}
    def save(stage,**values):
        result.update(stage=stage,**values)
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,**values}),flush=True)
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        open_general(page)
        if checked(page,0x40b):control(page,0x40b).click()
        control(page,0x4fa).click();close_general(page) # Always Night
        def acknowledge_area_notice():
            deadline=time.monotonic()+30
            while time.monotonic()<deadline:
                state=native(page,"(R,C,G)=>({modal:R.owners.world.getShlGlobals().field550,stack:R.owners.heap.stackDiagnostics(),intent:G.__roomLastMessageBox??null})")
                alert=page.locator('dialog[role=alertdialog][open]')
                if alert.count():
                    assert alert.count()==1, 'Only the single source area notice is expected'
                    labels=alert.get_by_role('button').all_text_contents();text=alert.inner_text()
                    save('area-notice-visible',areaNotice={'text':text,'buttons':labels,'native':state})
                    intent=state['intent'];assert intent and intent['stringId']==8374 and intent['flags'] in (0,0x30), state
                    decode=lambda values:bytes(values).split(b'\0',1)[0].decode('cp1252')
                    assert decode(intent['title'])==(' ' if intent['flags']==0 else 'Error'),intent
                    assert decode(intent['message']) in text and labels==['OK'],(intent,text,labels)
                    assert state['modal']==1 and state['stack']=={'frames':1,'bytes':512},state
                    alert.get_by_role('button',name='OK',exact=True).click()
                elif state['modal']==0 and state['stack']['frames']==0:
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Area notice did not release its native modal/frame')
        travel(page,poll,tick,'global66ab54', 0x3ca4,'AsianTemple')
        acknowledge_area_notice()
        tokens=None;backdrops=None
        def settled(label,night,mode,deadline=None):
            nonlocal tokens,backdrops
            began=tick();until=time.monotonic()+60
            while True:
                row={'inventory':native(page,STATE),'media':native(page,MEDIA),'deadline':native(page,DEADLINE)}
                result['samples'].append(row);m=row['media'];s=row['inventory'];validate(s)
                if tokens is None:tokens=[r['token'] for r in s['fixtures']];backdrops=m['backdropTokens']
                assert [r['token'] for r in s['fixtures']]==tokens and m['backdropTokens']==backdrops,row
                assert m['mode']==mode and row['deadline']['weatherEnabled']==0,row
                if deadline is not None:assert row['deadline']['deadline']==deadline,row
                if m['night']==night and m['nightBackdrop']==bool(night) and m['pending']==0 and m['cloud']==0 and settled_area_fade(m):
                    assert m['controller']==(5 if mode==3 else 2),row
                    assert m['media']==night and m['weather']==[0,0],row
                    assert abs(m['rendererFade']-1)<1e-6 and all(p['day']==(not night) for p in m['props']),row
                    save(label,last=row);return
                if tick()-began>120 or time.monotonic()>until:
                    save('incomplete',status='incomplete',last=row);raise AssertionError('Media transition did not settle: '+label)
                page.wait_for_timeout(150)
        settled('always-night',1,3)
        open_general(page);control(page,0x4f8).click();close_general(page)
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+3)
        settled('compressed-at-1250',1,1,10)
        for label,night,deadline in [('before',1,10),('first',0,30),('second',1,50)]:
            clock['value']=CLOCKS[label]
            page.evaluate('(v)=>globalThis.__roomWallTime=v',clock['value'])
            native(page,'(R,C,G,v)=>{G.__roomWallTime=v;return G.__roomWallTime;}',clock['value'])
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+3)
            settled(label,night,1,deadline)
            # Repeated ordinary updates at the matched minute must not toggle twice.
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+5)
            settled(label+'-retained',night,1,deadline)
        closed=close_game(page,poll)
        assert not errors,errors
        save('accepted',status='accepted',closed=closed)
    except Exception as error:
        if 'page' in locals():
            try:result['failureSnapshot']=page.evaluate('entryModule.applicationSession.snapshot()')
            except Exception as snapshot_error:result['failureSnapshotError']=str(snapshot_error)
            try:page.screenshot(path=str(out/'failed.png'))
            except Exception as screenshot_error:result['failureScreenshotError']=str(screenshot_error)
        status='incomplete' if result['status']=='incomplete' else 'failed'
        save(status,status=status,error=str(error));raise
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
    proof={'servedMediaSha256':hashlib.sha256(media_source).hexdigest(),'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'helperHashes':{n:hashlib.sha256((ROOT/'tests'/'petz'/n).read_bytes()).hexdigest() for n in ['check_browser_native_room_daynight.py','check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_asian_temple_inventory.py','check_browser_native_family_mode_upgrade.py','native_application_context.py','native_checkpoint_options.py']}}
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
            try:
                run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,clock)
                assert served, 'Controlled clock module was not served'
                assert hashes()==proof['before'], 'Production source changed during acceptance'
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof.update(after=hashes(),servedClockModules=served);proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')


if __name__=='__main__':main()
