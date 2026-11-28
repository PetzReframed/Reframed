"""Selected one-crest Beach delivery and public basket containment; not natural frequency.

Real Go To starts one visit. At most one crest execution, 6000 updates or
360 wall seconds are observed, without restarting the budget or visiting again.
No delivery is INCOMPLETE, even when native Close succeeds. Unique evidence only.
"""
import sys
sys.path.insert(0,str(__import__("pathlib").Path(__file__).resolve().parents[2]))
import argparse
import hashlib
import json
from pathlib import Path
import threading
import time

from tests.petz.check_browser_native_room_inventory import (
    ROOT, ORIGINAL, AREA, SNAPSHOT, POINT, native, application_worker, travel,
    close_game, handler_for, load_project_assets, PetzHTTPServer, sync_playwright,
)
from tests.petz.check_browser_native_back_yard_inventory import saved_toys

from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_goto import BUTTON
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_family_mode_upgrade import FIELDS
from tests.petz.check_browser_native_south_seas_contained_theme import saved_rows
BASKET_STATE=r"""async(R,C,G,remember)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=p=>p?h.token(p):0,text=p=>String.fromCharCode(...p).split('\0')[0];
 const{isNativeBeachAreaTable}=await import('/petz/native-beach-construction.js');
 const canonical=isNativeBeachAreaTable(a.field0),basket=all.find(p=>p.execution.field0?.module?.container==='Toyz/Wicker Basket.toy');
 if(remember){if(!canonical)throw Error('Beach required');G.containedTheme={area:a,theme:all.find(p=>(p.execution.field3694&65535)===G.deliverySelectedId),ship:null};}
 const row=p=>{if(!p)return null;try{const s=p.execution;return{token:tok(p),id:s.field3694&65535,module:s.field0?.module?.container,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+4*i).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],grab:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],host:tok(s.field3b64),ownHost:tok(s.field3430),hostName:text(s.field3430.field9),held:s.field3c38===w.global66a338,baskable:!!s.flag365c,grabbable:!!s.flag3667,saveable:!!s.flag366a,registered:all.includes(p),band:p===basket?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null};}catch(e){if(!/has not been freed/.test(e.message))throw e;return{freed:true};}};
 const remembered=G.containedTheme;
 const children=basket?Array.from({length:basket.execution.field3430.field114},(_,i)=>h.readPointer(basket.execution.field3430.field110,i*4)):[];
 return{tick:R.snapshot().tick,roster:w.global66aa04,canonical,area:tok(a),basket:row(basket),children:children.map(row),theme:canonical?row(all.find(p=>(p.execution.field3694&65535)===G.deliverySelectedId)):null,ship:null,remembered:remembered?{theme:row(remembered.theme),ship:row(remembered.ship),area:tok(remembered.area)}:null,stack:h.stackDiagnostics()};}"""


CAPTURE_BASKET=r"""(world,heap)=>{
 const area=world.global66a820,manager=world.global66a810,text=b=>String.fromCharCode(...b).split('\0')[0];
 if(!area||text(area.field32a)!=='Beach')return null;
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),basket=all.find(a=>a.execution.field0?.module?.container==='Toyz/Wicker Basket.toy');
 if(!basket)return null;
 const row=a=>{const s=a.execution;return{module:s.field0.module.container,id:s.field3694&65535,selector:s.field399c,rect:[s.field140,s.field144,s.field148,s.field14c],properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+4*i).toString(16)]),hostName:text(s.field3430.field9)};};
 const host=basket.execution.field3430,children=Array.from({length:host.field114},(_,i)=>row(heap.readPointer(host.field110,i*4)));
 return{basket:row(basket),children};
}"""
def checkpoint_source():
    source=(ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')
    old='if(result.captured)optionCheckpoint.commit();return result;'
    assert source.count(old)==1
    new="if(result.captured){const committed=optionCheckpoint.commit(),rows=("+CAPTURE_BASKET+")(world,heap);if(rows)globalThis.__beachBasketCapture={tick:world.getShlGlobals().field368,committed,...rows,checkpoint:optionStorage.getItem(storageNamespace+':world-checkpoint.v1')};}return result;"
    return source.replace(old,new).encode()

def restore_source():
    source=(ROOT/'web/petz/native-host-saved-objects.js').read_text(encoding='utf-8')
    old="use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);"
    assert source.count(old)==1
    source=source.replace(old,old+"(globalThis.__beachRestoreIds??=[]).push({sourceHost:nativeSavedHostReadName(host)??text(host.field9),savedId:savedIdentity.id&65535,actualId:actor.execution.field3694&65535,module:actor.execution.field0?.module?.container??null});")
    init='toy(actor,0x2d8,0,receiver);'
    assert source.count(init)==1
    observed=r"""{
 const capture=actor.execution.field0?.module?.container==='Toyz/Driftwood.toy';
 const sample=()=>{const s=actor.execution;return{rect:[s.field140,s.field144,s.field148,s.field14c],bounds:[s.field32bc,s.field32c0,s.field32c4,s.field32c8],rotation:[s.field31fc,s.field31f8,s.field3200],tilt:s.field3204};};
 const trace=capture?{sourceHost:nativeSavedHostReadName(host)??text(host.field9),savedId:savedIdentity.id&65535,actualId:actor.execution.field3694&65535,module:actor.execution.field0.module.container,before:sample()}:null;
 toy(actor,0x2d8,0,receiver);
 if(trace){trace.after=sample();(globalThis.__beachRestoreProjection??=[]).push(trace);}
}"""
    return source.replace(init,observed).encode()


def assert_restored_child(saved,expected,actual,host,traces):
    # Driftwood shares original Sprite_Stic Init3D: saved anchor, fresh projected size.
    # HostLoad4c1799 sets the saved rect before InitToy4c17c7; no width tolerance.
    if expected['module']!='Toyz/Driftwood.toy':
        assert expected=={k:actual[k] for k in FIELDS},(expected,actual)
        return
    matches=[t for t in traces if t['module']==expected['module'] and t['sourceHost']==host and t['savedId']==saved['id'] and t['actualId']==expected['id']]
    assert len(matches)==1,(expected,traces)
    trace=matches[0]
    assert trace['before']['rect']==saved['rect'],(saved,trace)
    bounds=trace['after']['bounds'];left,top=saved['rect'][:2]
    projected=[left,top,left+bounds[2]-bounds[0],top+bounds[3]-bounds[1]]
    assert projected[2]>left and projected[3]>top,trace
    assert trace['after']['rect']==projected==actual['rect'],(saved,trace,actual)
    assert {**expected,'rect':projected}=={k:actual[k] for k in FIELDS},(expected,actual)


def pause_public(page,poll):
    menu(page,'^Debug Options');panel=page.locator('[data-browser-options="debug"]');panel.wait_for(state='visible')
    poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
    panel.get_by_role('button',name='Pause',exact=True).click()
    poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
    panel.get_by_role('button',name='Close window',exact=True).click();panel.wait_for(state='detached')
    assert native(page,'R=>R.debugOptions.status().paused')

def basket_acceptance(page,poll,tick,toy,out,save):
    native(page,'(R,C,G,id)=>{G.deliverySelectedId=id;}',toy['id'])
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
    state=lambda remember=False:native(page,BASKET_STATE,remember)
    def move(x,y,steps=8):
        t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
    def go(scene):
        current=native(page,AREA)
        if current!=scene:travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,scene)
        wait(25)
    first=state(True);theme=first['theme'];save('basket-candidate',first=first)
    if not theme or not all(theme[k] for k in ['registered','grabbable','baskable','saveable']):
        save('incomplete-uncontainable-native-selection',theme=theme);return False
    menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
    poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
    panel.get_by_role('tab',name='Toys',exact=True).click()
    panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
    poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
    assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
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
    for fx,fy in [(0.5,0.5),(0.25,0.5),(0.75,0.5),(0.5,0.25),(0.5,0.75)]:
        current=state()['theme'];r=current['grab']
        if not (r[0]<r[2] and r[1]<r[3]):r=current['rect']
        move(r[0]+fx*(r[2]-r[0]),r[1]+fy*(r[3]-r[1]));page.mouse.down();wait(3)
        if state()['theme']['held']:break
        page.mouse.up();wait(2)
    assert state()['theme']['held'],state()
    band=state()['basket']['band'];move((band[0]+band[2])/2,(band[1]+band[3])/2);wait(8);page.mouse.up();wait(20)
    contained=state();save('contained',contained=contained)
    def nested(s,expected_area):
        b=s['basket'];assert b and not b['held'] and len(s['children'])==1,s
        assert b['host']==expected_area,s
        child=s['children'][0];assert child['host']==b['ownHost'] and not child['held'] and child['module']==theme['module'],s
        assert child['saveable'] and child['registered'],child
        return b,child
    retained=lambda row:{k:row[k] for k in FIELDS if k!='rect'}
    b,c=nested(contained,first['area']);assert c['token']==theme['token']
    go('Family Room');away=state();save('away',away=away)
    b2,c2=nested(away,first['area']);assert b2['token']==b['token'] and c2['token']==c['token'],away
    assert retained(b2)==retained(b) and retained(c2)==retained(c),away
    go('Beach');reentry=state();save('reentry',reentry=reentry)
    rb,rc=nested(reentry,first['area']);assert rb['token']==b['token'] and rc['token']==c['token'],reentry
    assert reentry['area']==first['area'] and retained(rb)==retained(b) and retained(rc)==retained(c),reentry
    wait(25);pause_public(page,poll)
    capture=native(page,'(R,C,G)=>G.__beachBasketCapture??null')
    assert capture and capture['tick']>=contained['tick'],capture
    checkpoint=capture['checkpoint'];lb=capture['basket'];assert len(capture['children'])==1,capture;lc=capture['children'][0]
    assert lc['id']==toy['id'] and lc['module']==toy['module'],capture
    authoritative=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
    assert authoritative==checkpoint,'Paused authoritative checkpoint must match same-task captured generation'
    (out/'checkpoint.json').write_text(checkpoint,encoding='utf-8')
    parent_rows=saved_rows(checkpoint,'Beach');child_rows=saved_rows(checkpoint,lb['hostName'])
    save('saved-rows',sameTaskCapture=capture,parentRows=parent_rows,childRows=child_rows)
    assert [{k:lb[k] for k in FIELDS}] == [r for r in parent_rows if r['id']==lb['id']],(parent_rows,lb)
    assert child_rows==[{k:lc[k] for k in FIELDS}],(child_rows,lc)
    page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    go('Beach');mappings=native(page,'(R,C,G)=>G.__beachRestoreIds??[]')
    def remapped(row,host):
        matches=[m for m in mappings if m['sourceHost']==host and m['savedId']==row['id'] and m['module']==row['module']]
        assert len(matches)==1,(row,host,mappings)
        return {**row,'id':matches[0]['actualId']}
    expected_basket=remapped({k:lb[k] for k in FIELDS},'Beach')
    expected_child=remapped(child_rows[0],lb['hostName'])
    native(page,'(R,C,G,id)=>{G.deliverySelectedId=id;}',expected_child['id']);restored=state();projections=native(page,'(R,C,G)=>G.__beachRestoreProjection??[]');save('restored',restored=restored,identityMappings=mappings,projectionTraces=projections)
    assert restored['canonical'] and restored['roster']==0,restored
    ab,ac=nested(restored,restored['area'])
    assert expected_basket=={k:ab[k] for k in FIELDS},(expected_basket,ab)
    assert_restored_child(child_rows[0],expected_child,ac,lb['hostName'],projections)

    return True



# HostSave4c0f30 selects through Case predicate5b696c: native-case-geometry
# calls actor +68, whose inherited420c90 reads byte+1c8 (see the known-toy
# route in native-scene-candidate-query.js). This is not virtual slot+1c8.
# Read that byte passively; invoking another predicate is unnecessary.
INSTALL = r"""(R,C,G,targetDelivery)=>{
 const {world:w,heap:h,manager:m}=R.owners;
 G.delivery={rows:[],crests:0,controlled:[],controlledChoice:[]};
 if(targetDelivery!==null){
  if(targetDelivery!=='Driftwood')throw Error('Only original Driftwood target supported');
  w.selectBeachToy=original=>{if(G.delivery.controlledChoice.length)return original;G.delivery.controlledChoice.push({original,selected:targetDelivery,tick:w.getShlGlobals().field368});return targetDelivery;};
 }
 w.selectBeachDelivery=(n,actual)=>{if(!G.delivery.controlled.length&&(n===4||n===2)){G.delivery.controlled.push({n,actual,tick:w.getShlGlobals().field368});return 1;}return actual;};
 const row=p=>{if(!p)return null;const s=p.execution;return{token:h.token(p),id:s.field3694&65535,
  module:s.field0?.module?.container??null,selector:s.field399c,rect:[s.field140,s.field144,s.field148,s.field14c],
  inArea:s.field3b64===w.global66a820,registered:m.actors.slice(0,m.actorCount).includes(p),
  held:s.field3c38===w.global66a338,saveable:!!s.flag366a,unavailable:!!s.flag1c8,flags:s.field39a8,
  adjective2:s.field3acc,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};};
 w.observeBeachDelivery=(wave,toy,name,count,stage,x=null,y=null)=>{
  const o=G.delivery,s=wave.execution;
  if(stage==='crest')o.crests++;
  const entry={tick:w.getShlGlobals().field368,stage,name,count,crest:o.crests,
   frame:s.field3c24.field112,crestFrame:s.field3ca8,waveToken:h.token(wave),x,y,toy:row(toy)};
  if(stage==='selected')entry.existing=m.actors.slice(0,m.actorCount).filter(Boolean).map(p=>h.token(p));
  o.rows.push(entry);if(o.rows.length>1000)throw Error('Bounded delivery observer overflow');
 };G.deliveryRow=row;return true;
}"""
STATE = r"""(R,C,G)=>{const {world:w,manager:m,heap:h}=R.owners,a=w.global66a820;
 const text=b=>String.fromCharCode(...b).split('\0')[0];
 return{tick:R.snapshot().tick,area:text(a.field32a),observation:G.delivery,
  theme:a.fieldc6c.fieldc?h.token(a.fieldc6c.fieldc):null,crab:a.fieldca4?h.token(a.fieldca4):null,
  toys:m.actors.slice(0,m.actorCount).filter(p=>p&&p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(G.deliveryRow),runtime:R.snapshot()};}"""


def observer_source():
    source=(ROOT/'web/petz/native-beach-props.js').read_bytes()
    replacements=[
        ("const count=list.length,c=n=>Number(invoke(actor,s.field0,0x2b8,n))&255;",
         "const count=list.length,c=n=>{const actual=Number(invoke(actor,s.field0,0x2b8,n))&255,result=world.selectBeachDelivery?.(n,actual)??actual;world.observeBeachDelivery?.(actor,null,null,count,'decision',n,result);return result;};world.observeBeachDelivery?.(actor,null,null,count,'crest');"),
        ("const toy=loadToy(h,washedUp(actor));",
         "const originalDeliveryName=washedUp(actor),deliveryName=world.selectBeachToy?.(originalDeliveryName)??originalDeliveryName;world.observeBeachDelivery?.(actor,null,deliveryName,count,'selected',px,py);const toy=loadToy(h,deliveryName);world.observeBeachDelivery?.(actor,toy,deliveryName,count,'loaded',px,py);"),
        ("toyVirtual(toy,0x298,views.record(0x60,16),rand2(-5,5),-30);toyVirtual(toy,0x274,actor);",
         "toyVirtual(toy,0x298,views.record(0x60,16),(dx=>{world.observeBeachDelivery?.(actor,toy,null,count,'velocity',dx,-30);return dx;})(rand2(-5,5)),-30);toyVirtual(toy,0x274,actor);world.observeBeachDelivery?.(actor,toy,deliveryName,count,'delivered',px,py);")]
    for old,new in replacements:
        assert source.count(old.encode())==1,old
        source=source.replace(old.encode(),new.encode())
    return source


def run(browser,origin,runtime,out,source,target_delivery=None):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    evidence={'runtime':runtime,'status':'running','scope':'One original chance consumed then selected true once; native toy selection/physics; public basket containment, not hand-carried export or natural frequency','stages':[],'targetDelivery':target_delivery}
    if target_delivery:evidence['scope']='One original chance result and one original toy-selection result controlled; complete original draw sequence consumed; native factory/physics and public basket containment, not natural selection or hand-carried export'
    def save(stage,**values):
        evidence['stages'].append({'stage':stage,**values})
        (out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
    try:
        context.route('**/native-host-saved-objects.js',lambda route:route.fulfill(status=200,content_type='text/javascript',body=restore_source()))
        context.route('**/browser-native-application.js',lambda route:route.fulfill(status=200,content_type='text/javascript',body=checkpoint_source()))
        context.route('**/native-beach-props.js',lambda route:route.fulfill(status=200,content_type='text/javascript',body=source))
        page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        def poll(expression,arg=None,timeout=120):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                snapshot=page.evaluate(SNAPSHOT);assert not snapshot['error'] and not errors,(snapshot,errors)
                if snapshot.get('phase')=='awaiting-audio':
                    start_button=page.get_by_role('button',name='Start game',exact=True)
                    if start_button.is_visible():start_button.click()
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout':expression,'snapshot':snapshot})
        tick=lambda:page.evaluate(SNAPSHOT)['tick']
        page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>entryModule.applicationSession.snapshot().phase==='playing'&&entryModule.applicationSession.snapshot().application.tick>=20")
        assert ('worker' if application_worker(page) else 'main')==runtime
        native(page,INSTALL,target_delivery)
        start=tick();deadline=time.monotonic()+360
        travel(page,poll,tick,'global66aacc',0x3c90,'Beach')
        point=native(page,POINT,[800,100]);page.mouse.move(point['x'],point['y'])
        initial=native(page,STATE);save('entered',state=initial,startTick=start)
        last=-1;delivered=None
        while tick()-start<=6000 and time.monotonic()<deadline:
            snapshot=page.evaluate(SNAPSHOT);assert not snapshot['error'] and not errors,(snapshot,errors)
            state=native(page,STATE);observation=state['observation']
            if observation['crests']!=last:
                save('crest-observation',state=state);last=observation['crests']
            delivered=next((r for r in observation['rows'] if r['stage']=='delivered'),None)
            if delivered or observation['crests']>=1:break
            page.wait_for_timeout(250)
        state=native(page,STATE);save('observation-ended',state=state,elapsedUpdates=tick()-start)
        if delivered is None:
            evidence['status']='incomplete';save('no-natural-delivery',closed=close_game(page,poll))
            return False
        assert delivered['crest']==1 and delivered['tick']-start<=6000,delivered
        assert len(state['observation']['controlled'])==1,state['observation']
        choices=state['observation']['controlledChoice']
        assert len(choices)==(1 if target_delivery else 0),choices
        if target_delivery:assert choices[0]['selected']==target_delivery and choices[0]['tick']==delivered['tick'],choices
        rows=state['observation']['rows'];selected=next(r for r in rows if r['stage']=='selected' and r['tick']==delivered['tick'])
        loaded=next(r for r in rows if r['stage']=='loaded' and r['tick']==delivered['tick'])
        decisions=[r for r in rows if r['stage']=='decision' and r['tick']==delivered['tick']]
        assert delivered['frame']==delivered['crestFrame'] and any(r['y']==1 for r in decisions),decisions
        count=delivered['count'];assert count<=10 and decisions,delivered
        assert [r['x'] for r in decisions]==([4] if count<=5 and decisions[0]['y'] else [4,2] if count<=5 else [2]),decisions
        toy=delivered['toy'];assert toy and loaded['toy']['token']==toy['token'] and toy['token'] not in selected['existing'],(selected,loaded,delivered)
        assert toy['token'] not in [state['theme'],state['crab']],toy
        assert toy['module']=='Toyz/'+selected['name']+'.toy' and toy['selector']==0 and toy['registered'] and toy['inArea'] and not toy['held'],toy
        velocity=next(r for r in rows if r['stage']=='velocity' and r['toy']['token']==toy['token'])
        assert -5<=velocity['x']<=5 and velocity['y']==-30,velocity
        page.screenshot(path=str(out/'delivery.png'))
        # Observe the naturally moving actor at a later safe checkpoint. Shell
        # exclusion is an existing Beach rule, never evidence of wave deletion.
        page.wait_for_timeout(1500);state=native(page,STATE)
        current=next((r for r in state['toys'] if r['token']==toy['token']),None)
        save('settled-delivery',state=state,deliveredToken=toy['token']);assert current,current
        if not basket_acceptance(page,poll,tick,toy,out,save):
            evidence['status']='incomplete';save('closed-incomplete',closed=close_game(page,poll));return False
        save('closed',closed=close_game(page,poll));assert not errors,errors
        evidence['status']='passed';save('accepted');return True
    except Exception as error:
        evidence['status']='failed';diagnostic={}
        if 'page' in locals():
            try:
                diagnostic['snapshot']=page.evaluate(SNAPSHOT);page.screenshot(path=str(out/'failure.png'))
                if not diagnostic['snapshot']['error']:diagnostic['state']=native(page,STATE if native(page,"(R,C,G)=>typeof G.deliveryRow==='function'") else BASKET_STATE)
            except Exception as other:diagnostic['observationError']=str(other)
        if 'page' in locals():
            try:diagnostic['closedAfterFailure']=close_game(page,poll)
            except Exception as cleanup:diagnostic['closeError']=str(cleanup)
        save('failed',error=str(error),diagnostic=diagnostic);raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--evidence-prefix',required=True);parser.add_argument('--target-delivery',choices=['Driftwood'],help='Consume original selection once, then substitute Driftwood for scoped projection acceptance');args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False);source=observer_source()
    helpers=['check_browser_native_room_inventory.py','check_browser_native_back_yard_inventory.py',
             'check_browser_native_goto.py','check_browser_native_kitchen_interaction.py',
             'check_browser_native_family_mode_upgrade.py','check_browser_native_options.py',
             'native_application_context.py','native_checkpoint_options.py','native_species_installation.py','check_browser_native_south_seas_contained_theme.py','check_browser_native_cleanup.py','check_browser_native_held_toy_position.py','check_browser_native_garden.py','check_browser_native_flower_seeds.py']
    paths=list((ROOT/'web').rglob('*.js'))+[ROOT/'tests'/'petz'/name for name in helpers]+[Path(__file__),ORIGINAL,ORIGINAL.parent/'Resource/Area/Beach.env']
    hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes(),'servedObserverSha256':hashlib.sha256(source).hexdigest(),'servedCheckpointSha256':hashlib.sha256(checkpoint_source()).hexdigest(),'servedRestoreSha256':hashlib.sha256(restore_source()).hexdigest()}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:accepted=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,source,args.target_delivery)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    assert not proof['changedSource'],proof['changedSource']
    if not accepted:raise SystemExit(2)


if __name__=='__main__':main()
