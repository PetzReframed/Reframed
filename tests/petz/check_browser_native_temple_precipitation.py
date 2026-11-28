"""Controlled-clock Temple precipitation, public Weather/day-night options.

Construction wall-clock minute59 preserves the original minute-only stop rule.
Read the native scheduled minute and advance OS wall time to its next occurrence;
hold that time, leave monotonic clocks/RNG real, accept either native species.
One session and fixed bounds: no rerolls, weather/seed/countdown/actor writes.
This is not natural-duration weather or exact dusk/dawn precipitation acceptance.
Day uses original Day-Night Effects "Off" (radio4fb/mode0), not Compressed Time.
"""
from tests.petz.check_browser_native_room_daynight import (
    argparse,hashlib,json,Path,threading,time,sync_playwright,load_project_assets,
    handler_for,PetzHTTPServer,start,open_general,control,AREA,travel,STATE,validate,
    saved_box,close_game,FIELDS,native,application_worker,ROOT,MEDIA,
    observe_checkpoint_source,observe_media_source,settled_area_fade)
from tests.petz.check_browser_native_options import checked, close_general
CLOCKS={'day':1793897990000} # 2026-11-05 16:59:50 UTC
def observe_weather_draw_source(source):
    # Sprite_AT_Weather's Draw (10001780 of AsianTemple.env) draws only while +3c60 and then runs Alpo's Draw (4ac7e0,
    # drawAlpo of web/petz/native-toy-drawing.js): one TextureDrawing of the film's current frame WORD (+112) with the
    # constant 253, through the TextureDrawing service the module keeps for each world. The observer wraps that one
    # call and records it after it returns.
    service="if(!textures){textures=createNativeTextureDrawing(world);texturesByWorld.set(world,textures);}"
    old="return textures.draw(view,view.field112,destination,bounds,clip,253);"
    new="""const result=textures.draw(view,view.field112,destination,bounds,clip,253);if(nativeKitchenPropKind(actor.execution.field0)==='atweather'){const h=nativeRuntimeMemoryFor(actor),rows=globalThis.__templeWeatherDraws??=[],rect=r=>[r.field0,r.field4,r.field8,r.fieldc];rows.push({tick:world.getShlGlobals().field368,token:h.token(actor),frame:view.field112,group:String.fromCharCode(...view.field10).split('\\0')[0],clip:rect(clip),bounds:rect(bounds)});if(rows.length>128)rows.shift();}return result;"""
    assert source.count(service)==1 and source.count(old)==1,'exact guarded Temple weather draw branch'
    return source.replace(old,new)

def visible_weather_draw(row):
    flags=row['media']['weather'];kind='Snow' if flags[1] else 'Rain'
    group='Temple'+kind+('night' if row['media']['night'] else 'cloudy')
    prop=row['inventory']['fixtures'][0 if flags[1] else 1];token=prop['token']
    rect=prop['rect'];screen=row['weather']['screen']
    if not (rect[0]<rect[2] and rect[1]<rect[3] and rect[0]<screen[2] and rect[2]>screen[0] and rect[1]<screen[3] and rect[3]>screen[1]):return []
    return [d for d in row['weather']['draws'] if d['token']==token and d['group']==group and d['tick']>=row['inventory']['tick']-5 and max(d['clip'][0],d['bounds'][0],screen[0])<min(d['clip'][2],d['bounds'][2],screen[2]) and max(d['clip'][1],d['bounds'][1],screen[1])<min(d['clip'][3],d['bounds'][3],screen[3])]

WEATHER=r"""(R,C,G)=>{const {world:w,heap:h}=R.owners,a=w.global66a820,c=a.field9b8,b=h.bytes(c),d=new DataView(b.buffer,b.byteOffset,b.length),sh=w.getShlGlobals(),screen=[sh.field288,sh.field28c,sh.field290,sh.field294],makers=[h.readPointer(c,0),h.readPointer(c,4)],particles=[];
 for(const [kind,m]of makers.entries()){if(!m)continue;const s=m.execution;for(let i=0;i<s.field3c78;i++){const p=h.readPointer(s.field3c60,i*4),x=p.execution,r=[x.field140,x.field144,x.field148,x.field14c],film=x.field3c24,name=film?.field10?String.fromCharCode(...film.field10).split('\0')[0]:null;particles.push({kind:kind===0?'snow':'rain',token:h.token(p),id:x.field3694&65535,falling:!!x.flag3c75,active:!!x.flag3c74,rect:r,group:name,intersectsScreen:r[0]<screen[2]&&r[2]>screen[0]&&r[1]<screen[3]&&r[3]>screen[1]&&r[0]<r[2]&&r[1]<r[3]});}}
 return{weatherEnabled:h.bytes(sh,0x4f8,1)[0],scheduledMinute:d.getInt32(0x20,true),constructionMinute:d.getUint16(0x3e,true),duration:d.getInt32(0x1c,true),screen,makerTokens:makers.map(p=>p?h.token(p):0),makerOn:makers.map(p=>p?!!p.execution.flag3c6c:false),scriptWeather:makers.map(p=>p?p.execution.flag3c7c:null),areaScriptWeather:a.flag9be,draws:G.__templeWeatherDraws??[],particles};}"""

def run(browser,origin,runtime,out,clock):
    context=browser.new_context(viewport={'width':1200,'height':900},timezone_id='UTC',service_workers='block')
    result={'runtime':runtime,'status':'running','scope':__doc__,'clockSchedule':{'construction':CLOCKS['day']},'samples':[]}
    def save(stage,**values):
        result.update(stage=stage,**values)
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime,**values}),flush=True)
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        open_general(page)
        if checked(page,0x40b):control(page,0x40b).click()
        control(page,0x4fb).click();close_general(page)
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
            inventory=native(page,STATE,False);media=native(page,MEDIA);weather=native(page,WEATHER)
            row={'inventory':inventory,'media':media,'weather':weather};result['samples'].append(row)
            assert len(result['samples'])<=600,'observer bound'
            return row
        baseline=sample();validate(baseline['inventory'])
        tokens=[r['token'] for r in baseline['inventory']['fixtures']]
        backdrop_tokens=baseline['media']['backdropTokens'];assert all(backdrop_tokens),baseline
        native(page,'(R,C,G)=>{G.roomDayNightMarker=true;return true;}')
        assert baseline['weather']['constructionMinute']==59,baseline
        scheduled=baseline['weather']['scheduledMinute'];assert 0<=scheduled<60,scheduled
        # Next occurrence is later than construction even when the chosen minute is59.
        next_clock=CLOCKS['day']+((scheduled-59)%60 or 60)*60000
        clock['value']=next_clock
        page.evaluate('(v)=>globalThis.__roomWallTime=v',next_clock)
        native(page,'(R,C,G,v)=>{G.__roomWallTime=v;return G.__roomWallTime;}',next_clock)
        save('scheduled-minute',scheduledMinute=scheduled,heldClock=next_clock,baseline=baseline)
        def options(weather_on,night):
            open_general(page)
            if checked(page,0x40b)!=weather_on:control(page,0x40b).click()
            control(page,0x4fa if night else 0x4fb).click();close_general(page)
            poll("()=>document.querySelector('[data-native-dialog-id=\"128\"]')===null")
        initial_tick=tick()
        def settle(label,night,active):
            began=tick();deadline=time.monotonic()+90;drawn_frames=set()
            while True:
                row=sample();m=row['media'];v=row['weather'];s=row['inventory'];validate(s)
                assert v['weatherEnabled']==int(active),v
                assert [r['token'] for r in s['fixtures']]==tokens,(label,row)
                assert m['backdropTokens']==backdrop_tokens,(label,row)
                assert m['mode']==(3 if night else 0),row
                flags=m['weather'];on=any(flags)
                calm=(m['night']==night and m['nightBackdrop']==bool(night) and m['pending']==0 and m['cloud']==0 and settled_area_fade(m) and m['rendererFade']==1)
                # Controller+c is Rain; +d is Snow. Inventory order is Snow then Rain.
                expected=[bool(flags[1]),bool(flags[0])]
                if calm and on==active and [p['visible'] for p in m['props']]==expected:
                    assert m['media']==night+2*int(on),row
                    assert all(p['day']==(not night) for p in m['props']),row
                    for name,p,visible in zip(['Snow','Rain'],s['fixtures'],expected):
                        if visible:assert p['group']=='Temple'+name+('night' if night else 'cloudy'),row
                    assert v['areaScriptWeather']==1 and v['scriptWeather']==[1,1] and v['particles']==[],v
                    drawn_frames.update(d['frame'] for d in visible_weather_draw(row) if d['tick']>=began)
                    if active and len(drawn_frames)>=2:
                        save(label,**{label:row});return row
                    if not active and not any(p['falling'] for p in v['particles']):
                        assert not any(v['makerOn']),row
                        save(label,**{label:row});return row
                if tick()-began>240 or tick()-initial_tick>900 or time.monotonic()>deadline:
                    save('incomplete',status='incomplete',last=row)
                    raise AssertionError('Bounded precipitation gate incomplete: '+label)
                page.wait_for_timeout(100)
        options(True,0);day=settle('wet-day',0,True)
        weather_kind=day['media']['weather'];assert sum(weather_kind)==1,day
        # Temple deliberately uses animated SPR weather, not generic particles.
        frames={d['frame'] for d in visible_weather_draw(day)}
        movement_start=tick();moved=False
        while tick()-movement_start<=40:
            page.wait_for_timeout(100);moving=sample()
            if any(d['frame'] not in frames for d in visible_weather_draw(moving)):
                moved=True;break
        save('weather-film-motion',weatherFilmMotion=moving)
        assert moved,'Visible native weather film did not advance/draw within40ordinaryupdates'
        page.screenshot(path=str(out/'wet-day.png'))
        options(True,1);night=settle('wet-night',1,True)
        assert night['media']['weather']==weather_kind,(day,night)
        assert night['weather']['makerTokens']==day['weather']['makerTokens'],(day,night)
        page.screenshot(path=str(out/'wet-night.png'))
        options(True,0);again=settle('wet-day-return',0,True)
        assert again['media']['weather']==weather_kind,(day,again)
        options(False,0);settle('weather-off',0,False)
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
        m=restored['media'];assert m['mode']==0 and m['night']==0 and not any(m['weather']),m
        assert restored['weather']['weatherEnabled']==0,restored['weather']
        save('after-refresh',restored=restored)
        closed=close_game(page,poll);assert not errors,errors
        save('accepted',status='passed',closed=closed,precipitationObserved=True,weatherKind='rain' if weather_kind[0] else 'snow')
    except Exception as error:
        try:page.screenshot(path=str(out/'failed.png'))
        except Exception as screenshot_error:result['failureScreenshotError']=str(screenshot_error)
        save('failed' if result['status']!='incomplete' else 'incomplete',status='failed' if result['status']!='incomplete' else 'incomplete',error=str(error))
        raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    clock={'value':CLOCKS['day']};source=(ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')
    media_source=observe_media_source((ROOT/'web/petz/native-area-media-transition.js').read_text(encoding='utf-8')).encode('utf-8')
    draw_source=observe_weather_draw_source((ROOT/'web/petz/native-toy-drawing.js').read_text(encoding='utf-8')).encode('utf-8')
    needle='unixMilliseconds=()=>Date.now(),monotonicMilliseconds=()=>performance.now()';assert source.count(needle)==1
    served=[]
    def body():
        value=('globalThis.__roomWallTime??='+str(clock['value'])+';\n'+observe_checkpoint_source(source.replace(needle,'unixMilliseconds=()=>globalThis.__roomWallTime,monotonicMilliseconds=()=>performance.now()'))).encode('utf-8')
        served.append({'clock':clock['value'],'sha256':hashlib.sha256(value).hexdigest()});return value
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
    proof={'servedMediaSha256':hashlib.sha256(media_source).hexdigest(),'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'helperHashes':{n:hashlib.sha256((ROOT/'tests'/'petz'/n).read_bytes()).hexdigest() for n in ['check_browser_native_room_daynight.py','check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_asian_temple_inventory.py','check_browser_native_family_mode_upgrade.py','native_application_context.py','native_checkpoint_options.py']}}
    proof['servedWeatherDrawSha256']=hashlib.sha256(draw_source).hexdigest()
    (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def do_GET(self):
            if self.path.split('?')[0]=='/petz/native-toy-drawing.js':
                proof['weatherDrawRequests']=proof.get('weatherDrawRequests',0)+1
                value=draw_source;self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(value)));self.end_headers();self.wfile.write(value);return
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
