"""Explicit controlled first-entry Olive/Genie via existing selection hook.
Original selection draw and original initialization/positioning execute normally.
Hook removed after first InitTemp; later entries/reload remain unforced.
Public Unlock and all persistence/ownership checks match natural candidate.
"""
import argparse,hashlib,json,struct,threading,time,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_native_salon_towel import activated_start as start
from tests.petz.native_back_yard_blinds_travel import travel_room
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_arabia_contained_oracle import retained_exit,committed,restored
from tests.petz.native_arabia_contained_public_setup import dismiss_tip,select_toys,close_owned_panels
from tests.petz.native_arabia_contained_case_parking import park_case
from tests.petz.native_arabia_contained_target_pickup import pickup_point
from tests.petz.check_browser_native_goto import AREA,BUTTON,travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_family_mode_upgrade import close_game,FIELDS
from tests.petz.native_checkpoint_options import checkpoint_option
ROOT=Path(__file__).resolve().parents[2]
OBS="async(R,C,G,method)=>{const o=await import('/__arabia/observer.mjs');return o[method](R);}"
CONTROL="async(R,C,G,args)=>{const p=await import('/__arabia/control.mjs');return p[args[0]](R,...args.slice(1));}"
PERSIST="async(R,C,G,args)=>{const p=await import('/__arabia/persistence.mjs');return p[args[0]](R,...args.slice(1));}"
STATE=r"""async(R,C,G,remember)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=p=>p?h.token(p):0,text=p=>String.fromCharCode(...p).split('\0')[0];
 const{isNativeArabiaAreaTable}=await import('/petz/native-arabia-construction.js');
 const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const{readHandle}=await import('/__arabia/genie-handle.mjs'),{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js'),frames=createNativeFilmstripFrames(w);
 const grab=p=>{const b=h.bytes(p,0x3bb0,16),v=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>v.getInt32(o,true));};
 const childGrabs=p=>{const host=p.execution.field3430;return Array.from({length:host.field114},(_,i)=>h.readPointer(host.field110,i*4)).filter(Boolean).map(c=>({token:tok(c),grab:grab(c)}));};
 const canonical=isNativeArabiaAreaTable(a.field0),basket=all.find(p=>p.execution.field0?.module?.container==='Toyz/Wicker Basket.toy');
 if(remember){if(!canonical)throw Error('Arabia required');G.containedTheme={area:a,theme:a.fieldc98.fieldc,owner:h.owner(a.fieldc98.fieldc),caseActor:w.global66ab54,caseOwner:h.owner(w.global66ab54)};}
 const row=p=>{if(!p)return null;try{const s=p.execution;return{token:tok(p),id:s.field3694&65535,module:s.field0?.module?.container,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+4*i).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],kind:nativeFamilyRoomToyKind(s.field0),genieHandle:nativeFamilyRoomToyKind(s.field0)==='glmp'?readHandle(p,frames):null,childGrabs:nativeFamilyRoomToyKind(s.field0)==='tbox'?childGrabs(p):[],grab:grab(p),host:tok(s.field3b64),ownHost:tok(s.field3430),hostName:text(s.field3430.field9),held:s.field3c38===w.global66a338,holder:tok(s.field3c38),baskable:!!s.flag365c,grabbable:!!s.flag3667,saveable:!!s.flag366a,registered:all.includes(p),band:p===basket?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null};}catch(e){if(!/has not been freed/.test(e.message))throw e;return{freed:true};}};
 const remembered=G.containedTheme;
 const children=basket?Array.from({length:basket.execution.field3430.field114},(_,i)=>h.readPointer(basket.execution.field3430.field110,i*4)):[];
 const sh=w.getShlGlobals();
 return{case:{...row(w.global66ab54),size:w.global66ab54.execution.field3c60,sameOwner:!!remembered&&remembered.caseActor===w.global66ab54&&remembered.caseOwner===h.owner(w.global66ab54)},viewport:[typeof sh.field2ac==='object'?sh.field2ac.left:sh.field2ac,sh.field2b0,sh.field2b4,sh.field2b8],tick:R.snapshot().tick,roster:w.global66aa04,canonical,forced:w.forceNativeArabiaThemedToy!==undefined,area:tok(a),basket:row(basket),children:children.map(row),theme:canonical?row(a.fieldc98.fieldc):null,remembered:remembered?{theme:row(remembered.theme),sameOwner:h.owner(remembered.theme)===remembered.owner,linked:row(remembered.area.fieldc98.fieldc),area:tok(remembered.area)}:null,stack:h.stackDiagnostics()};}"""

def saved_rows(checkpoint,name):
    data=checkpoint_option(checkpoint,f"Host {name}'s AlpoInfo") or b''
    size=checkpoint_option(checkpoint,f"Host {name}'s ListSize")
    count=struct.unpack('<i',size)[0] if size else 0
    assert len(data)==count*0x2b4
    return [{'module':'Toyz/'+r[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],
             'id':struct.unpack_from('<H',r,0x20c)[0],'selector':struct.unpack_from('<i',r,0x208)[0],
             'properties':list(struct.unpack_from('<37i',r,0x220)),'rect':list(struct.unpack_from('<4i',r,0x210))}
            for r in (data[i:i+0x2b4] for i in range(0,len(data),0x2b4))]

def run(browser,origin,runtime,out,theme_name):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    page=poll=None;errors=[];owned_panels=set()
    evidence={'runtime':runtime,'status':'running','scope':__doc__,'controlledTheme':theme_name,'tips':[]}
    def save(stage,**values):
        evidence.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime,**values}),flush=True)
    def tip():
        return dismiss_tip(page,lambda row:(evidence['tips'].append(row),save('authored-tip-dismissed')))
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
        state=lambda remember=False:native(page,STATE,remember)
        def move(x,y,steps=8):
            t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
        def go(scene):
            current=native(page,AREA)
            if current!=scene:travel_room(page,poll,tick,scene)
            wait(25);tip()
        assert native(page,AREA)!='Arabia','Hook must precede first Arabia entry'
        save('control-armed',control=native(page,CONTROL,['arm',theme_name]))
        go('Arabia');control=native(page,CONTROL,['read']);assert control and not control['fault'] and control['removed'] and not control['owned'] and control['row']['completed'] and control['sameOwner'],control
        assert control['row']['draw']['requested']==theme_name and control['row']['draw']['index']=={'Olive Treat Dish':0,'Genie Lamp':2}[theme_name] and 0<=control['row']['draw']['drawn']<5,control
        first=state(True);assert first['theme']['module']=='Toyz/'+theme_name+'.toy' and first['theme']['token']==control['row']['actor']['token'],(first,control)
        save('controlled-first-entry',control=control)
        native(page,OBS,'arm');save('selected-theme',first=first)
        theme=first['theme'];assert first['canonical'] and first['roster']==0 and not first['forced'],first
        if not(theme and theme['registered'] and theme['grabbable'] and theme['baskable'] and theme['saveable']):raise RuntimeError('INCOMPLETE: declared theme cannot be basket-contained; no substitution')
        menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible');owned_panels.add('cheat')
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        select_toys(panel)
        unlock_supported_toys(panel,timeout=5000)
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click();owned_panels.discard('cheat')
        if native(page,CASE)['size']!=1:
            p=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
        assert native(page,CASE)['size']==1
        name='Wicker Basket.toy';row=native(page,CASE_ROW,name)
        for _ in range(6):
            if row:break
            nav=native(page,NAV,name);assert nav['index']>=0;move(*centre(nav['knob']));page.mouse.down();wait(3)
            for _ in range(5):
                nav=native(page,NAV,name);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
                desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
                move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
                if native(page,CASE_ROW,name):break
            page.mouse.up();wait(5);row=native(page,CASE_ROW,name)
        assert row,('Case basket unavailable',native(page,NAV,name))
        move(row['x'],row['y']);page.mouse.down();wait(3);assert state()['basket']['held']
        # Separate the basket from the sampled toy and Case using current rectangles.
        r=state()['theme']['rect'];x=700 if (r[0]+r[2])/2<500 else 330
        move(x,500);wait(6);page.mouse.up();wait(25)
        basket=state()['basket'];assert basket['host']==first['area'] and not basket['held'],basket
        def collapse_case():
            button=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(button['x'],button['y']);page.mouse.down()
            try:wait(3)
            finally:page.mouse.up()
            wait(10)
        evidence['caseParking']=[]
        park_case(state,move,wait,page.mouse,collapse_case,lambda row:(evidence['caseParking'].append(row),save('case-parking')))
        target=state()['theme'];point=pickup_point(target)
        if point is None:raise RuntimeError('INCOMPLETE: first theme has no exposed parent body; no substitute')
        save('parent-pickup-input',pickupTarget=target,pickupPoint=point)
        move(*point);page.mouse.down();wait(3)
        assert state()['theme']['held'],state()
        band=state()['basket']['band'];move((band[0]+band[2])/2,(band[1]+band[3])/2);wait(8);page.mouse.up();wait(20)
        contained=state();save('contained',contained=contained)
        def nested(s,expected_area,original=True):
            b=s['basket'];assert b and not b['held'] and len(s['children'])==1,s
            assert b['host']==expected_area,s
            child=s['children'][0];assert child['host']==b['ownHost'] and not child['held'] and child['module']==theme['module'],s
            assert child['saveable'] and child['registered'] and (not original or child['id']==theme['id']),child
            return b,child
        retained=lambda row:{k:row[k] for k in FIELDS if k!='rect'}
        b,c=nested(contained,first['area']);assert c['token']==theme['token']
        native(page,PERSIST,['bind',b['token'],c['token']])
        go('Family Room');away=state();save('away',away=away)
        exitTrace=native(page,OBS,'read');retained_exit(exitTrace,theme['token'],first['area'],b['ownHost']);save('original-exit',exitTrace=exitTrace)
        assert away['remembered']['sameOwner'] and away['remembered']['linked']['token']==theme['token'],away
        b2,c2=nested(away,first['area']);assert b2['token']==b['token'] and c2['token']==c['token'],away
        assert retained(b2)==retained(b) and retained(c2)==retained(c),away
        go('Arabia');reentry=state();save('reentry',reentry=reentry)
        rb,rc=nested(reentry,first['area']);assert rb['token']==b['token'] and rc['token']==c['token'],reentry
        assert reentry['area']==first['area'] and retained(rb)==retained(b) and retained(rc)==retained(c),reentry
        assert reentry['theme']['token']!=theme['token'],reentry
        deadline=time.monotonic()+30
        while True:
            proof=native(page,PERSIST,['read'])
            assert not proof['fault'] and not proof['overflow'] and not errors,proof
            assert time.monotonic()<deadline,'Committed nested checkpoint deadline'
            if proof['commit'] and proof['commit']['stored']:break
            page.wait_for_timeout(100)
        menu(page,'^Debug Options');panel=page.locator('[data-browser-options=debug]');owned_panels.add('debug');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click();owned_panels.discard('debug')
        pause_deadline=time.monotonic()+10
        while True:
            status=native(page,'R=>R.debugOptions.status()')
            assert time.monotonic()<pause_deadline,'Public Pause deadline'
            if status['paused'] and not status['busy']:break
            page.wait_for_timeout(50)
        paused_tick=tick();page.wait_for_timeout(150);assert tick()==paused_tick
        proof=native(page,PERSIST,['read'])
        checkpoint=proof['commit']['stored'];namespace=proof['commit']['parent']['hostName']
        assert page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")==checkpoint,'Latest committed input must be the exact next startup input'
        save('paused-checkpoint',pausedTick=paused_tick,debug=status)
        (out/'checkpoint.json').write_text(checkpoint,encoding='utf-8')
        parent_raw=checkpoint_option(checkpoint,"Host Arabia's AlpoInfo") or b''
        child_raw=checkpoint_option(checkpoint,f"Host {namespace}'s AlpoInfo") or b''
        saved_rows(checkpoint,'Arabia');saved_rows(checkpoint,namespace)
        committed(proof,parent_raw,child_raw)
        save('saved-rows',commitProof=proof,parentRaw=list(parent_raw),childRaw=list(child_raw),childNamespace=namespace)
        epoch=page.evaluate('performance.timeOrigin');page.reload(wait_until='domcontentloaded');assert page.evaluate('performance.timeOrigin')!=epoch;page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        go('Arabia');fresh=state();save('restored',restored=fresh)
        assert fresh['canonical'] and not fresh['forced'] and fresh['roster']==0,fresh
        ab,ac=nested(fresh,fresh['area'],original=False)
        loadProof=native(page,PERSIST,['read']);current=native(page,PERSIST,['current',[ab['token'],ac['token']]])
        restored(loadProof,parent_raw,child_raw,'Arabia',namespace,current)
        save('load-provenance',loadProof=loadProof,current=current)
        closed=[]
        close_observed(page,poll,lambda value:(strict_close(value),closed.append(value)))
        assert not errors,errors;save('accepted',status='passed',closed=closed)
    except Exception as error:
        evidence['pageErrors']=list(errors)
        try:evidence['failureDiagnostics']=page.evaluate("()=>({runtime:entryModule.applicationSession.snapshot(),dialogs:[...document.querySelectorAll('[role=alertdialog]')].filter(x=>x.getClientRects().length).map(x=>x.innerText),panels:[...document.querySelectorAll('[data-browser-options]')].filter(x=>x.getClientRects().length).map(x=>({kind:x.dataset.browserOptions,text:x.innerText,busy:x.querySelector('[role=dialog]')?.getAttribute('aria-busy')}))})")
        except Exception as diagnostic:evidence['diagnosticError']=str(diagnostic)
        try:page.screenshot(path=str(out/'failed.png'))
        except Exception as shot:evidence['screenshotError']=str(shot)
        save('failed',status='incomplete' if str(error).startswith('INCOMPLETE:') else 'failed',error=str(error))
        try:
            page.mouse.up();evidence['controlCleanup']=native(page,CONTROL,['release']);tip();close_owned_panels(page,owned_panels,lambda row:save('owned-panel-close',panelClose=row));close_observed(page,poll,lambda value:(strict_close(value),save('failure-close',closed=value)))
        except Exception as cleanup:save('cleanup-failed',cleanupError=str(cleanup))
        raise
    finally:
        failing=sys.exc_info()[0] is not None
        try:context.close()
        except Exception as cleanup:
            save('context-cleanup-failed',contextCleanupError=str(cleanup))
            if not failing:raise
