"""Public Case-acquired Paw Night Light basket retention in Catz-only Castle.
Disclosed setup: Unlock supported toys, public Case Search Paw Night Light and Wicker Basket.
The natural Cat Night Light remains separate and must retire/recreate on travel.
No natural Haunted Mansion, pet-use, RNG override or native ownership-write claim.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
import argparse,hashlib,json,math,struct,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,BUTTON,travel,SNAPSHOT
from tests.petz.native_castle_notice import acknowledge
from tests.petz.native_case_clear_subject import clear_case_subject
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH
from tests.petz.check_browser_native_family_mode_upgrade import close_game,FIELDS
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_species_installation import SpeciesInstallation
from tests.petz.check_browser_native_snow_decoration import close_observed
ROOT=Path(__file__).resolve().parents[2]
STATE=r"""async(R,C,G,remember)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=p=>p?h.token(p):0,text=p=>String.fromCharCode(...p).split('\0')[0];
 const{isNativeFantasyCastleAreaTable}=await import('/petz/native-fantasy-castle-construction.js');
 const canonical=isNativeFantasyCastleAreaTable(a.field0),basket=all.find(p=>p.execution.field0?.module?.container==='Toyz/Wicker Basket.toy');
 if(remember){if(!canonical)throw Error('Fantasy Castle required');G.containedTheme={area:a,theme:a.fieldc8c.fieldc,book:a.fieldc6c};}
 const lightInfo=s=>{if(!['Toyz/Cat Night Light.toy','Toyz/Paw Night Light.toy'].includes(s.field0?.module?.container))return null;const film=s.field3c24,shared=h.readPointer(film,0x148),b=h.bytes(shared,0,0x8c),d=new DataView(b.buffer,b.byteOffset,b.byteLength),v=h.readPointer(shared,0x84),frame=film.field112&65535,groups=[];for(let i=0;i<d.getUint32(0x88,true);i++){const e=h.readPointer(v,i*4),eb=h.bytes(e,0,0x20),ed=new DataView(eb.buffer,eb.byteOffset,eb.byteLength),first=ed.getInt32(0x14,true),count=ed.getInt32(0x1c,true);if(frame>=first&&frame<first+count)groups.push(text(h.bytes(h.readPointer(e,0x10))));}return{physical:s.flag3669,layer:s.field3b6c,keepLayer:s.flag3b78,frame,groups};};
 const row=p=>{if(!p)return null;try{const s=p.execution,rect=[s.field140,s.field144,s.field148,s.field14c],grabOverride=[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc];return{token:tok(p),id:s.field3694&65535,module:s.field0?.module?.container,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+4*i).toString(16)]),light:lightInfo(s),rect,grabOverride,grab:grabOverride.some(v=>v!==0)?grabOverride:rect,host:tok(s.field3b64),ownHost:tok(s.field3430),hostName:text(s.field3430.field9),held:s.field3c38===w.global66a338,baskable:!!s.flag365c,grabbable:!!s.flag3667,saveable:!!s.flag366a,registered:all.includes(p),band:p===basket?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null};}catch(e){if(!/has not been freed/.test(e.message))throw e;return{freed:true};}};
 const paws=all.filter(p=>p.execution.field0?.module?.container==='Toyz/Paw Night Light.toy');if(!G.containedPaw&&paws.length===1&&paws[0].execution.field3c38===w.global66a338)G.containedPaw=paws[0];
 const remembered=G.containedTheme;
 const children=basket?Array.from({length:basket.execution.field3430.field114},(_,i)=>h.readPointer(basket.execution.field3430.field110,i*4)):[];
 return{tick:R.snapshot().tick,roster:w.global66aa04,mode:w.getShlGlobals().field278,canonical,forced:w.forceNativeFantasyCastleThemedToy!==undefined,area:tok(a),subject:row(G.containedPaw??(paws.length===1?paws[0]:null)),pawCount:paws.length,basket:row(basket),children:children.map(row),theme:canonical?row(a.fieldc8c.fieldc):null,book:canonical?row(a.fieldc6c):null,remembered:remembered?{theme:row(remembered.theme),book:row(remembered.book),area:tok(remembered.area)}:null,stack:h.stackDiagnostics()};}"""

def saved_rows(checkpoint,name):
    data=checkpoint_option(checkpoint,f"Host {name}'s AlpoInfo") or b''
    size=checkpoint_option(checkpoint,f"Host {name}'s ListSize")
    count=struct.unpack('<i',size)[0] if size else 0
    assert len(data)==count*0x2b4
    return [{'module':'Toyz/'+r[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],
             'id':struct.unpack_from('<H',r,0x20c)[0],'selector':struct.unpack_from('<i',r,0x208)[0],
             'properties':list(struct.unpack_from('<37i',r,0x220)),'rect':list(struct.unpack_from('<4i',r,0x210))}
            for r in (data[i:i+0x2b4] for i in range(0,len(data),0x2b4))]

def positive_rect(rect,label):
    assert isinstance(rect,list) and len(rect)==4 and all(isinstance(v,(int,float)) and math.isfinite(v) for v in rect), (label,rect)
    assert rect[0]<rect[2] and rect[1]<rect[3], (label,rect)
    return rect

def run(browser,origin,runtime,out,species=0):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    installation=SpeciesInstallation(context,origin,species)
    page=None;poll=None;native_closed=False
    evidence={'runtime':runtime,'status':'running','scope':__doc__,'species':species}
    def save(stage,**values):
        evidence.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime,**values}),flush=True)
    def ack(stage):
        return acknowledge(page,lambda event:(evidence.setdefault('dialogActions',[]).append(event),save(evidence.get('stage','dialog'))),stage)
    def close_checked(label):
        ack('cleanup-before-close')
        def record(closed):
            nonlocal native_closed
            native_closed=True;evidence[label]=closed;save('native-close-observed')
        return close_observed(page,poll,record)
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        def poll(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                snap=page.evaluate(SNAPSHOT)
                if snap['error'] or errors:raise RuntimeError(snap['error'] or errors)
                ack('poll:'+evidence.get('phase','startup'))
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out: '+expression)
        bind_worker=lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('worker',bind_worker)
        for worker in page.workers:bind_worker(worker)
        assert ('worker' if application_worker(page) else 'main')==runtime
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
        state=lambda remember=False:native(page,STATE,remember)
        def move(x,y,steps=8):
            t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
        def go(scene):
            evidence['phase']='travel:'+scene
            ack('before-travel:'+scene)
            current=native(page,AREA)
            if current!=scene:travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,scene)
            wait(25)
            ack('after-travel:'+scene)
        go('Fantasy Castle');first=state(True);save('unforced-theme',first=first)
        theme=first['theme'];assert first['canonical'] and first['mode']==species and first['roster']==0 and not first['forced'],first
        assert theme and theme['module']==('Toyz/Cat Night Light.toy' if species==0 else 'Toyz/Unicorn.toy'),theme
        assert theme and theme['registered'] and theme['grabbable'] and theme['baskable'] and theme['saveable'],('sampled theme is not eligible; no reroll',first)
        positive_rect(theme['rect'],'initial theme world rectangle')
        positive_rect(theme['grab'],'initial theme effective grab rectangle')
        if species==0:assert theme['light']['physical']==0 and theme['light']['layer']==-50000 and theme['light']['groups']==['catlightoff'],theme
        ack('before-basket-unlock')
        menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        unlock_supported_toys(panel)
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
        if native(page,CASE)['size']!=1:
            p=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
        assert native(page,CASE)['size']==1
        # One public filtered acquisition of the selected Paw; no native actor creation.
        if not page.locator('[data-case-search-field=true] input').is_visible():page.locator('[data-case-search-button=true]').click()
        page.locator('[data-case-search-field=true] input').fill('Paw Night Light');wait(5)
        paw_case=native(page,CASE_SEARCH)
        paw_matches=[i for i,index in enumerate(paw_case['shown']) if index>=0 and paw_case['paths'][index].replace('\\','/').lower().endswith('/paw night light.toy')]
        assert len(paw_matches)==1,('Exact Paw Case row required',paw_case)
        save('paw-search-verified',pawSearch={'query':'Paw Night Light','case':paw_case,'cell':paw_matches[0]})
        move(*paw_case['cells'][paw_matches[0]]);page.mouse.down();wait(3)
        acquired=state();subject=acquired['subject']
        assert acquired['pawCount']==1 and subject and subject['held'] and subject['module']=='Toyz/Paw Night Light.toy',acquired
        assert subject['registered'] and subject['baskable'] and subject['saveable'],subject
        move(450,500);wait(6);page.mouse.up();wait(25)
        acquired=state();theme=acquired['subject'];assert theme['host']==first['area'] and not theme['held'] and theme['token']==subject['token'],acquired
        positive_rect(theme['rect'],'acquired Paw world rectangle');positive_rect(theme['grab'],'acquired Paw grab rectangle')
        save('paw-acquired',acquired=acquired)
        # Existing maintained Stool acquisition: one public search and one mapped-cell press.
        if not page.locator('[data-case-search-field=true] input').is_visible():page.locator('[data-case-search-button=true]').click()
        page.locator('[data-case-search-field=true] input').fill('Wicker Basket');wait(5)
        case=native(page,CASE_SEARCH)
        matches=[i for i,index in enumerate(case['shown']) if index>=0 and case['paths'][index].replace('\\','/').lower().endswith('/wicker basket.toy')]
        assert len(matches)==1,('Exact filtered Wicker Basket row required',case)
        save('basket-search-verified',acquisitionSearch={'query':'Wicker Basket','case':case,'cell':matches[0]})
        move(*case['cells'][matches[0]]);page.mouse.down();wait(3)
        basket=state()['basket'];assert basket and basket['held'] and basket['module']=='Toyz/Wicker Basket.toy',basket
        # Separate the basket from the sampled toy and Case using current rectangles.
        r=state()['subject']['rect'];x=700 if (r[0]+r[2])/2<500 else 330
        move(x,500);wait(6);page.mouse.up();wait(25)
        basket=state()['basket'];assert basket['host']==first['area'] and not basket['held'],basket
        def protected_rectangles():
            current=state();return [current['subject']['grab'],current['basket']['band']]
        clear_case_subject(page,move,wait,protected_rectangles,save)
        before_pickup=state();save('visible-before-pickup',beforePickup=before_pickup)
        positive_rect(before_pickup['subject']['rect'],'theme world rectangle before pickup')
        positive_rect(before_pickup['subject']['grab'],'theme effective grab rectangle before pickup')
        positive_rect(before_pickup['basket']['band'],'Basket band before pickup')
        page.screenshot(path=str(out/'visible-before-pickup.png'))
        for fx,fy in [(0.5,0.5),(0.25,0.5),(0.75,0.5),(0.5,0.25),(0.5,0.75)]:
            current=state()['subject'];positive_rect(current['rect'],'theme world rectangle at pickup')
            r=positive_rect(current['grab'],'theme effective grab rectangle at pickup')
            move(r[0]+fx*(r[2]-r[0]),r[1]+fy*(r[3]-r[1]));page.mouse.down();wait(3)
            if state()['subject']['held']:break
            page.mouse.up();wait(2)
        assert state()['subject']['held'],state()
        band=positive_rect(state()['basket']['band'],'Basket band before drop');move((band[0]+band[2])/2,(band[1]+band[3])/2);wait(8);page.mouse.up();wait(20)
        contained=state();save('contained',contained=contained)
        def nested(s,expected_area):
            b=s['basket'];assert b and not b['held'] and len(s['children'])==1 and s['pawCount']==1,s
            assert b['host']==expected_area,s
            child=s['children'][0];assert child['host']==b['ownHost'] and not child['held'] and child['module']==theme['module'],s
            assert child['saveable'] and child['registered'],child
            return b,child
        retained=lambda row:{k:row[k] for k in FIELDS if k!='rect'}
        b,c=nested(contained,first['area']);assert c['token']==theme['token']
        if species==0:assert c['light']['physical']==1 and c['light']['layer']==0 and c['light']['groups']==['pawlightoff'],c
        page.screenshot(path=str(out/'contained.png'))
        go('Family Room');away=state();save('away',away=away)
        assert away['remembered']['book']=={'freed':True} and away['remembered']['theme']=={'freed':True},away
        b2,c2=nested(away,first['area']);assert b2['token']==b['token'] and c2['token']==c['token'],away
        assert retained(b2)==retained(b) and retained(c2)==retained(c),away
        go('Fantasy Castle');reentry=state();save('reentry',reentry=reentry)
        rb,rc=nested(reentry,first['area']);assert rb['token']==b['token'] and rc['token']==c['token'],reentry
        assert reentry['area']==first['area'] and retained(rb)==retained(b) and retained(rc)==retained(c),reentry
        assert reentry['book']['token']!=first['book']['token'] and reentry['theme']['token']!=first['theme']['token'] and reentry['theme']['module']=='Toyz/Cat Night Light.toy',reentry
        # Accept only a durable generation matching both complete live Host rows.
        ready=False
        for _ in range(60):
            live=state();lb,lc=nested(live,first['area'])
            checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            parent_rows=saved_rows(checkpoint,'Fantasy Castle') if checkpoint else []
            child_rows=saved_rows(checkpoint,lb['hostName']) if checkpoint else []
            if parent_rows==[{k:lb[k] for k in FIELDS}] and child_rows==[{k:lc[k] for k in FIELDS}]:
                ready=True;break
            wait(2)
        assert not errors,errors
        (out/'checkpoint.json').write_text(checkpoint or '',encoding='utf-8')
        save('saved-rows',beforeRefresh=live,parentRows=parent_rows,childRows=child_rows)
        assert ready,('Exact complete parent/child durable rows not reached',parent_rows,child_rows,live)
        evidence['phase']='reload'
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        go('Fantasy Castle');restored=state();save('restored',restored=restored)
        assert restored['canonical'] and restored['mode']==species and not restored['forced'] and restored['roster']==0,restored
        assert ('worker' if application_worker(page) else 'main')==runtime
        ab,ac=nested(restored,restored['area'])
        assert parent_rows==[{k:ab[k] for k in FIELDS}],(parent_rows,ab)
        assert child_rows==[{k:ac[k] for k in FIELDS}],(child_rows,ac)
        if species==0:
            positive_rect(ac['rect'],'restored Paw Night Light world rectangle')
            positive_rect(ac['grab'],'restored Paw Night Light effective grab rectangle')
            assert ac['light']['physical']==1 and ac['light']['layer']==0 and ac['light']['groups']==['pawlightoff'],ac
        page.screenshot(path=str(out/'restored.png'))
        closed=close_checked('closed');assert not errors,errors;save('accepted',status='passed',closed=closed)
    except Exception as error:
        try:page.screenshot(path=str(out/'failed.png'))
        except Exception as shot:evidence['screenshotError']=str(shot)
        save('failed',status='failed',error=str(error));raise
    finally:
        cleanup_failure=None
        try:
            if page is None and context.pages:page=context.pages[-1]
            if page is not None and not native_closed:
                try:close_checked('cleanupClosed')
                except BaseException as cleanup:
                    cleanup_failure=cleanup;evidence['cleanupError']=repr(cleanup);evidence['status']='failed';save('cleanup-failed')
        finally:
            evidence['installation']=installation.diagnostics();save(evidence.get('stage','finished'))
            context.close()
        if cleanup_failure is not None:raise cleanup_failure

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--evidence-prefix',required=True);parser.add_argument('--species',type=int,choices=[0],default=0);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    def hashes():
        paths=[p for directory in ['web','build/resources/petz/native-application','tests','petz'] for p in (ROOT/directory).rglob('*') if p.is_file() and (directory in ['web','build/resources/petz/native-application'] or p.suffix in ['.py','.js','.mjs'])]
        paths += [ROOT/'build/resources/petz/native-application-fonts.json',Path(__file__),ROOT/'tests/petz/native_castle_notice.py',ROOT/'tests/petz/native_case_clear_subject.py']
        return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(set(paths))}
    proof={'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'helperHashes':{name:hashlib.sha256((ROOT/'tests'/'petz'/name).read_bytes()).hexdigest() for name in ['check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_cleanup.py','check_browser_native_held_toy_position.py','check_browser_case_search.py','check_browser_native_family_mode_upgrade.py','native_application_context.py','native_checkpoint_options.py','native_case_clear_subject.py']}}
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,args.species)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k in sorted(set(proof['before'])|set(proof['after'])) if proof['before'].get(k)!=proof['after'].get(k)]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
        if proof['changedSource']:
            ep=out/'evidence.json';ev=json.loads(ep.read_text()) if ep.exists() else {};ev.update(status='failed',sourceError=proof['changedSource']);ep.write_text(json.dumps(ev,indent=2),encoding='utf-8')
        assert not proof['changedSource'],proof['changedSource']
if __name__=='__main__':main()
