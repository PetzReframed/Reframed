"""One bounded natural Beach wave delivery; no RNG, clock or actor forcing.

Real Go To starts one visit. At most twelve crest executions, 6000 updates or
360 wall seconds are observed, without restarting the budget or visiting again.
No delivery is INCOMPLETE, even when native Close succeeds. Unique evidence only.
"""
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

# HostSave4c0f30 selects through Case predicate5b696c: native-case-geometry
# calls actor +68, whose inherited420c90 reads byte+1c8 (see the known-toy
# route in native-scene-candidate-query.js). This is not virtual slot+1c8.
# Read that byte passively; invoking another predicate is unnecessary.
INSTALL = r"""(R,C,G)=>{
 const {world:w,heap:h,manager:m}=R.owners;
 G.delivery={rows:[],crests:0};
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
         "const count=list.length,c=n=>{const result=Number(invoke(actor,s.field0,0x2b8,n))&255;world.observeBeachDelivery?.(actor,null,null,count,'decision',n,result);return result;};world.observeBeachDelivery?.(actor,null,null,count,'crest');"),
        ("const toy=loadToy(h,washedUp(actor));",
         "const deliveryName=washedUp(actor);world.observeBeachDelivery?.(actor,null,deliveryName,count,'selected',px,py);const toy=loadToy(h,deliveryName);world.observeBeachDelivery?.(actor,toy,deliveryName,count,'loaded',px,py);"),
        ("toyVirtual(toy,0x298,views.record(0x60,16),rand2(-5,5),-30);toyVirtual(toy,0x274,actor);",
         "toyVirtual(toy,0x298,views.record(0x60,16),(dx=>{world.observeBeachDelivery?.(actor,toy,null,count,'velocity',dx,-30);return dx;})(rand2(-5,5)),-30);toyVirtual(toy,0x274,actor);world.observeBeachDelivery?.(actor,toy,deliveryName,count,'delivered',px,py);")]
    for old,new in replacements:
        assert source.count(old.encode())==1,old
        source=source.replace(old.encode(),new.encode())
    return source


def run(browser,origin,runtime,out,source):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    evidence={'runtime':runtime,'status':'running','stages':[]}
    def save(stage,**values):
        evidence['stages'].append({'stage':stage,**values})
        (out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
    try:
        context.route('**/native-beach-props.js',lambda route:route.fulfill(status=200,content_type='text/javascript',body=source))
        page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        def poll(expression,arg=None,timeout=120):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                snapshot=page.evaluate(SNAPSHOT);assert not snapshot['error'] and not errors,(snapshot,errors)
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout':expression,'snapshot':snapshot})
        tick=lambda:page.evaluate(SNAPSHOT)['tick']
        page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>entryModule.applicationSession.snapshot().phase==='playing'&&entryModule.applicationSession.snapshot().application.tick>=20")
        assert ('worker' if application_worker(page) else 'main')==runtime
        native(page,INSTALL)
        travel(page,poll,tick,'global66ab54', 0x3ca4,'Beach')
        point=native(page,POINT,[800,100]);page.mouse.move(point['x'],point['y'])
        start=tick();deadline=time.monotonic()+360;initial=native(page,STATE);save('entered',state=initial,startTick=start)
        last=-1;delivered=None
        while tick()-start<=6000 and time.monotonic()<deadline:
            snapshot=page.evaluate(SNAPSHOT);assert not snapshot['error'] and not errors,(snapshot,errors)
            state=native(page,STATE);observation=state['observation']
            if observation['crests']!=last:
                save('crest-observation',state=state);last=observation['crests']
            delivered=next((r for r in observation['rows'] if r['stage']=='delivered'),None)
            if delivered or observation['crests']>=12:break
            page.wait_for_timeout(250)
        state=native(page,STATE);save('observation-ended',state=state,elapsedUpdates=tick()-start)
        if delivered is None:
            evidence['status']='incomplete';save('no-natural-delivery',closed=close_game(page,poll))
            return False
        assert delivered['crest']<=12 and delivered['tick']-start<=6000,delivered
        rows=state['observation']['rows'];selected=next(r for r in rows if r['stage']=='selected' and r['tick']==delivered['tick'])
        loaded=next(r for r in rows if r['stage']=='loaded' and r['tick']==delivered['tick'])
        decisions=[r for r in rows if r['stage']=='decision' and r['tick']==delivered['tick']]
        assert delivered['frame']==delivered['crestFrame'] and any(r['y']==1 for r in decisions),decisions
        count=delivered['count'];assert count<=10 and decisions,delivered
        assert [r['x'] for r in decisions]==([4] if count<=5 and decisions[0]['y'] else [4,2] if count<=5 else [2]),decisions
        toy=delivered['toy'];assert toy and loaded['toy']['token']==toy['token'] and toy['token'] not in selected['existing'],(selected,loaded,delivered)
        assert toy['token'] not in [r['token'] for r in initial['toys']] and toy['token'] not in [state['theme'],state['crab']],toy
        assert toy['module']=='Toyz/'+selected['name']+'.toy' and toy['selector']==0 and toy['registered'] and toy['inArea'] and not toy['held'],toy
        velocity=next(r for r in rows if r['stage']=='velocity' and r['toy']['token']==toy['token'])
        assert -5<=velocity['x']<=5 and velocity['y']==-30,velocity
        page.screenshot(path=str(out/'delivery.png'))
        # Observe the naturally moving actor at a later safe checkpoint. Shell
        # exclusion is an existing Beach rule, never evidence of wave deletion.
        page.wait_for_timeout(1500);state=native(page,STATE)
        current=next((r for r in state['toys'] if r['token']==toy['token']),None)
        save('settled-delivery',state=state,deliveredToken=toy['token']);assert current,current
        stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        (out/'checkpoint.json').write_text(stored,encoding='utf-8')
        saved=saved_toys(stored,'Beach');matching=[r for r in saved if r['module']==toy['module'] and r['id']==toy['id']]
        eligible=current['saveable'] and not(current['flags']&0x200) and not current['unavailable'] and current['adjective2']!=26
        save('checkpoint-eligibility',actor=current,eligible=eligible,savedRows=saved)
        assert len(matching)==int(bool(eligible)),(current,saved)
        if matching:
            for key in ['selector','properties']:assert matching[0][key]==current[key],(key,matching,current)
        save('closed',closed=close_game(page,poll));assert not errors,errors
        evidence['status']='passed';save('accepted');return True
    except Exception as error:
        evidence['status']='failed';diagnostic={}
        if 'page' in locals():
            try:
                diagnostic['snapshot']=page.evaluate(SNAPSHOT);page.screenshot(path=str(out/'failure.png'))
                if not diagnostic['snapshot']['error']:diagnostic['state']=native(page,STATE)
            except Exception as other:diagnostic['observationError']=str(other)
        save('failed',error=str(error),diagnostic=diagnostic);raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False);source=observer_source()
    helpers=['check_browser_native_room_inventory.py','check_browser_native_back_yard_inventory.py',
             'check_browser_native_goto.py','check_browser_native_kitchen_interaction.py',
             'check_browser_native_family_mode_upgrade.py','check_browser_native_options.py',
             'native_application_context.py','native_checkpoint_options.py','native_species_installation.py']
    paths=list((ROOT/'web').rglob('*.js'))+[ROOT/'tests'/'petz'/name for name in helpers]+[Path(__file__),ORIGINAL,ORIGINAL.parent/'Resource/Area/Beach.env']
    hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes(),'servedObserverSha256':hashlib.sha256(source).hexdigest()}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:accepted=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,source)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    if not accepted:raise SystemExit(2)


if __name__=='__main__':main()
