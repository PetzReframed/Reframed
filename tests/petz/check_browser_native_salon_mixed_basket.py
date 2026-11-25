"""Salon mixed basket: retain a public Case brush, omit the linked temporary Sponge.

Empty roster, public Unlock supported toys and real pointer input only. The
checkpoint must capture the actual nested graph after placement; no native
actor, parent, RNG or timing mutation. A missed bounded drop is a setup failure.
"""
from tests.petz.check_browser_native_options import unlock_supported_toys
from tests.petz.check_browser_native_south_seas_contained_theme import (
 argparse,hashlib,json,threading,Path,sync_playwright,load_project_assets,
 handler_for,PetzHTTPServer,native,application_worker,start,menu,AREA,BUTTON,
 travel,CASE,VIEW,CASE_ROW,centre,NAV,close_game,FIELDS,saved_rows,ROOT)
from tests.petz.check_browser_native_family_mode_upgrade import observed_loader,verify_restore
from tests.petz.check_browser_native_room_daynight import observe_checkpoint_source
from tests.petz.check_browser_native_goto import SNAPSHOT
import os
import time

STATE=r"""async(R,C,G,remember)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=p=>p?h.token(p):0,text=p=>String.fromCharCode(...p).split('\0')[0];
 const{isNativeSalonAreaTable}=await import('/petz/native-salon-construction.js');
 const canonical=isNativeSalonAreaTable(a.field0),basket=all.find(p=>p.execution.field0?.module?.container==='Toyz/Wicker Basket.toy');
 if(remember){if(!canonical)throw Error('Salon required');G.containedTheme={area:a,theme:a.fieldc6c,ship:a.fieldc70};}
 const row=p=>{if(!p)return null;try{const s=p.execution;return{token:tok(p),id:s.field3694&65535,module:s.field0?.module?.container,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+4*i).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],grab:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],host:tok(s.field3b64),ownHost:tok(s.field3430),hostName:text(s.field3430.field9),held:s.field3c38===w.global66a338,baskable:!!s.flag365c,grabbable:!!s.flag3667,saveable:!!s.flag366a,registered:all.includes(p),band:p===basket?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null};}catch(e){if(!/has not been freed/.test(e.message))throw e;return{freed:true};}};
 const remembered=G.containedTheme;
 const children=basket?Array.from({length:basket.execution.field3430.field114},(_,i)=>h.readPointer(basket.execution.field3430.field110,i*4)):[];
 return{tick:R.snapshot().tick,roster:w.global66aa04,canonical,area:tok(a),basket:row(basket),children:children.map(row),toys:all.filter(p=>p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),trace:G.familyModeRestore??[],checkpoint:G.__roomCheckpointTrace??null,theme:canonical?row(a.fieldc6c):null,ship:canonical?row(a.fieldc70):null,remembered:remembered?{theme:row(remembered.theme),ship:row(remembered.ship),area:tok(remembered.area)}:null,stack:h.stackDiagnostics()};}"""

def loader_source():
    source=observed_loader().decode('utf-8')
    old="text(host.field9)==='Family Room'"
    assert source.count(old)==1
    return source.replace(old,"(text(host.field9)==='Salon'||(nativeFamilyRoomToyHostKind(host.field0)==='bask'&&actor.execution.field0.module.container==='Toyz/Blue Dog Brush.toy'))").encode('utf-8')


def run(browser,origin,runtime,out,sources):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    evidence={'runtime':runtime,'status':'running','stages':[]}
    def save(stage,**values):
        evidence['stages'].append({'stage':stage,**values})
        (out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
    for name,body in sources.items():
        context.route('**/'+name,lambda route,request,body=body:route.fulfill(status=200,content_type='text/javascript',body=body))
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
        state=lambda remember=False:native(page,STATE,remember)
        def move(x,y,steps=8):
            t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
        def go(scene):
            current=native(page,AREA)
            if current!=scene:travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,scene)
            wait(25)
        go('Salon');first=state(True);save('initial',state=first)
        assert first['canonical'] and first['roster']==0
        assert not any(r['module']=='Toyz/Wicker Basket.toy' for r in first['toys']),first
        assert first['stack']=={'frames':0,'bytes':0}
        sponge=first['theme'];assert sponge['saveable'] and sponge['baskable'] and sponge['grabbable']
        before=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
        ready="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(ready);unlock_supported_toys(panel);poll(ready)
        assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
        if native(page,CASE)['size']!=1:
            p=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
        assert native(page,CASE)['size']==1
        def by_token(token):
            rows=[r for r in state()['toys'] if r['token']==token];assert len(rows)==1,rows
            return rows[0]
        def acquire(name):
            before_rows=state()['toys'];assert not any(r['held'] for r in before_rows),before_rows
            row=native(page,CASE_ROW,name)
            for _ in range(6):
                if row:break
                nav=native(page,NAV,name);assert nav['index']>=0;move(*centre(nav['knob']));page.mouse.down();wait(3)
                for _ in range(5):
                    nav=native(page,NAV,name);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
                    desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
                    move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
                    if native(page,CASE_ROW,name):break
                page.mouse.up();wait(5);row=native(page,CASE_ROW,name)
            assert row,('bounded Case setup failed',name)
            move(row['x'],row['y']);page.mouse.down();wait(3)
            held=[r for r in state()['toys'] if r['module']=='Toyz/'+name and r['held']]
            assert len(held)==1,('Case acquisition must identify the actual cursor-held owner',held)
            save('case-acquired',module=name,actor=held[0],previousSameModule=[r for r in before_rows if r['module']=='Toyz/'+name])
            return held[0]
        acquire('Wicker Basket.toy');move(700,500);wait(6);page.mouse.up();wait(25)
        b=state()['basket'];assert b['host']==first['area'] and not b['held']
        def drop_inside():
            band=state()['basket']['band'];move((band[0]+band[2])/2,(band[1]+band[3])/2);wait(8);page.mouse.up();wait(20)
        brush=acquire('Blue Dog Brush.toy');drop_inside()
        assert by_token(brush['token'])['host']==state()['basket']['ownHost'],('brush drop setup failed',state())
        for fx,fy in [(0.5,0.5),(0.25,0.5),(0.75,0.5),(0.5,0.25),(0.5,0.75)]:
            r=state()['theme']['grab']
            if not(r[0]<r[2] and r[1]<r[3]):r=state()['theme']['rect']
            move(r[0]+fx*(r[2]-r[0]),r[1]+fy*(r[3]-r[1]));page.mouse.down();wait(3)
            if state()['theme']['held']:break
            page.mouse.up();wait(2)
        assert state()['theme']['held'],('Sponge pickup setup failed',state())
        drop_inside();placed=state();save('mixed-live-children',state=placed)
        assert placed['stack']=={'frames':0,'bytes':0}
        b=placed['basket'];assert b['host']==first['area'] and not b['held']
        assert {r['token'] for r in placed['children']}=={sponge['token'],brush['token']}
        assert all(r['host']==b['ownHost'] and r['registered'] and r['saveable'] and not r['held'] for r in placed['children'])
        # Require a later actual capture, not merely a stale localStorage row.
        boundary=placed['tick'];deadline=time.monotonic()+30
        fields=lambda r:{k:r[k] for k in FIELDS}
        while True:
            live=state();stored=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            parent=saved_rows(stored,'Salon') if stored else []
            child=saved_rows(stored,live['basket']['hostName']) if stored else []
            expected=[fields(r) for r in live['toys'] if r['host']==live['area'] and r['module'] in ['Toyz/Wood Cat Brush.toy','Toyz/Wicker Basket.toy']]
            assert len(expected)==2 and {r['module'] for r in expected}=={'Toyz/Wood Cat Brush.toy','Toyz/Wicker Basket.toy'},live
            blue=next(r for r in live['children'] if r['token']==brush['token'])
            captures=[r for r in live['checkpoint']['rows'] if r['stage']=='capture' and r.get('result',{}).get('captured') and r['tick']>boundary]
            if captures and stored!=before and sorted(parent,key=lambda r:r['module'])==sorted(expected,key=lambda r:r['module']) and child==[fields(blue)]:break
            if time.monotonic()>deadline:save('checkpoint-timeout',state=live,parent=parent,child=child);raise AssertionError('No exact fresh mixed-graph checkpoint')
            page.wait_for_timeout(100)
        assert len(live['children'])==2 and live['theme']['token']==sponge['token']
        save('checkpoint',state=live,parent=parent,child=child,capture=captures[-1]);(out/'checkpoint.json').write_text(stored,encoding='utf-8')
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        go('Salon');restored=state(True);save('restored',state=restored)
        assert restored['stack']=={'frames':0,'bytes':0}
        restore_owners=[r for r in restored['toys'] if r['host']==restored['area'] and r['module'] in ['Toyz/Wood Cat Brush.toy','Toyz/Wicker Basket.toy']]+restored['children']
        assert len(restore_owners)==3,restore_owners
        saved=parent+child;traces=restored['trace'];assert len(traces)==len(saved),(saved,traces)
        for row in saved:
            trace=[t for t in traces if t['module']==row['module']];assert len(trace)==1,trace
            verify_restore([row],{'restoreTrace':trace,'toys':restore_owners})
        assert len(restored['children'])==1 and restored['children'][0]['module']=='Toyz/Blue Dog Brush.toy'
        assert restored['children'][0]['host']==restored['basket']['ownHost'] and restored['basket']['host']==restored['area']
        assert all(r['registered'] and not r['held'] for r in restore_owners),restore_owners
        assert restored['theme']['host']==restored['area'] and not restored['theme']['held']
        assert len([r for r in restored['toys'] if r['module']=='Toyz/Sponge.toy'])==1
        retained={r['module']:r for r in restore_owners}
        go('Family Room');away=state();save('away',state=away);assert away['remembered']['theme']=={'freed':True}
        go('Salon');returned=state();save('reentry',state=returned)
        for module,row in retained.items():
            now=[r for r in returned['toys'] if r['token']==row['token']];assert len(now)==1
            assert now[0]['token']==row['token'] and fields(now[0])==fields(row)
        assert len(returned['children'])==1 and returned['children'][0]['host']==returned['basket']['ownHost']
        assert returned['basket']['host']==returned['area'] and not returned['basket']['held']
        assert returned['stack']=={'frames':0,'bytes':0}
        assert all(r['registered'] and not r['held'] for r in returned['children'])
        sponges=[r for r in returned['toys'] if r['module']=='Toyz/Sponge.toy']
        assert len(sponges)==1 and sponges[0]['token']==returned['theme']['token'] and sponges[0]['host']==returned['area'] and not sponges[0]['held'],returned
        closed=close_game(page,poll);assert not errors,errors;evidence['status']='passed';save('accepted',closed=closed)
    except Exception as error:
        evidence['status']='failed';diagnostic={}
        try:
            diagnostic['snapshot']=page.evaluate(SNAPSHOT);page.screenshot(path=str(out/'failed.png'))
            if not diagnostic['snapshot']['error']:diagnostic['state']=state()
        except Exception as other:diagnostic['error']=str(other)
        save('failed',error=str(error),diagnostic=diagnostic);raise
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    sources={'native-host-saved-objects.js':loader_source(),'browser-native-application.js':observe_checkpoint_source((ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')).encode('utf-8')}
    helpers=['check_browser_native_south_seas_contained_theme.py','check_browser_native_family_mode_upgrade.py','check_browser_native_room_daynight.py','check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_cleanup.py','check_browser_native_held_toy_position.py','check_browser_native_garden.py','check_browser_native_flower_seeds.py','native_application_context.py','native_checkpoint_options.py']
    paths=list((ROOT/'web').rglob('*.js'))+[Path(__file__)]+[ROOT/'tests'/'petz'/n for n in helpers]
    original=Path(os.environ.get('PETZ_GAME_DIR',''));paths += [original/'Petz 5.exe'] if (original/'Petz 5.exe').exists() else []
    paths += [original/'Resource'/n for n in ['Area/Salon.env','Toyz/Sponge.toy','Toyz/Blue Dog Brush.toy','Toyz/Wicker Basket.toy']]
    hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes(),'served':{k:hashlib.sha256(v).hexdigest() for k,v in sources.items()}}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,sources);assert hashes()==proof['before']
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
if __name__=='__main__':main()
