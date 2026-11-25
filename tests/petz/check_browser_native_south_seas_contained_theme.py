"""Public basket containment preserves an unforced South Seas theme across exit.

Disclosed setup: public Unlock supported toys, then normal Case basket pickup.
No pet attachment, native owner writes, chosen theme, RNG or goal overrides.
This tests container-owned retention in South Seas, not pet-carried export.
"""
import argparse,hashlib,json,struct,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,BUTTON,travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_family_mode_upgrade import close_game,FIELDS
from tests.petz.native_checkpoint_options import checkpoint_option
ROOT=Path(__file__).parents[2]
STATE=r"""async(R,C,G,remember)=>{const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=p=>p?h.token(p):0,text=p=>String.fromCharCode(...p).split('\0')[0];
 const{isNativeSouthSeasAreaTable}=await import('/petz/native-south-seas-construction.js');
 const canonical=isNativeSouthSeasAreaTable(a.field0),basket=all.find(p=>p.execution.field0?.module?.container==='Toyz/Wicker Basket.toy');
 if(remember){if(!canonical)throw Error('South Seas required');G.containedTheme={area:a,theme:a.fieldc90.fieldc,ship:a.fieldc8c};}
 const row=p=>{if(!p)return null;try{const s=p.execution;return{token:tok(p),id:s.field3694&65535,module:s.field0?.module?.container,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+4*i).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],grab:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],host:tok(s.field3b64),ownHost:tok(s.field3430),hostName:text(s.field3430.field9),held:s.field3c38===w.global66a338,baskable:!!s.flag365c,grabbable:!!s.flag3667,saveable:!!s.flag366a,registered:all.includes(p),band:p===basket?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null};}catch(e){if(!/has not been freed/.test(e.message))throw e;return{freed:true};}};
 const remembered=G.containedTheme;
 const children=basket?Array.from({length:basket.execution.field3430.field114},(_,i)=>h.readPointer(basket.execution.field3430.field110,i*4)):[];
 return{tick:R.snapshot().tick,roster:w.global66aa04,canonical,forced:w.forceNativeSouthSeasThemedToy!==undefined,area:tok(a),basket:row(basket),children:children.map(row),theme:canonical?row(a.fieldc90.fieldc):null,ship:canonical?row(a.fieldc8c):null,remembered:remembered?{theme:row(remembered.theme),ship:row(remembered.ship),area:tok(remembered.area)}:null,stack:h.stackDiagnostics()};}"""

def saved_rows(checkpoint,name):
    data=checkpoint_option(checkpoint,f"Host {name}'s AlpoInfo") or b''
    size=checkpoint_option(checkpoint,f"Host {name}'s ListSize")
    count=struct.unpack('<i',size)[0] if size else 0
    assert len(data)==count*0x2b4
    return [{'module':'Toyz/'+r[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],
             'id':struct.unpack_from('<H',r,0x20c)[0],'selector':struct.unpack_from('<i',r,0x208)[0],
             'properties':list(struct.unpack_from('<37i',r,0x220)),'rect':list(struct.unpack_from('<4i',r,0x210))}
            for r in (data[i:i+0x2b4] for i in range(0,len(data),0x2b4))]

def run(browser,origin,runtime,out):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    evidence={'runtime':runtime,'status':'running','scope':__doc__}
    def save(stage,**values):
        evidence.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime,**values}),flush=True)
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
        go('South Seas');first=state(True);save('unforced-theme',first=first)
        theme=first['theme'];assert first['canonical'] and first['roster']==0 and not first['forced'],first
        assert theme and theme['registered'] and theme['grabbable'] and theme['baskable'] and theme['saveable'],('sampled theme is not eligible; no reroll',first)
        menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        unlock_supported_toys(panel)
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
        assert away['remembered']['ship']=={'freed':True},away
        b2,c2=nested(away,first['area']);assert b2['token']==b['token'] and c2['token']==c['token'],away
        assert retained(b2)==retained(b) and retained(c2)==retained(c),away
        go('South Seas');reentry=state();save('reentry',reentry=reentry)
        rb,rc=nested(reentry,first['area']);assert rb['token']==b['token'] and rc['token']==c['token'],reentry
        assert reentry['area']==first['area'] and retained(rb)==retained(b) and retained(rc)==retained(c),reentry
        assert reentry['ship']['token']!=first['ship']['token'] and reentry['theme']['token']!=theme['token'],reentry
        wait(25);live=state();lb,lc=nested(live,first['area'])
        checkpoint=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        (out/'checkpoint.json').write_text(checkpoint,encoding='utf-8')
        parent_rows=saved_rows(checkpoint,'South Seas');child_rows=saved_rows(checkpoint,lb['hostName'])
        save('saved-rows',beforeRefresh=live,parentRows=parent_rows,childRows=child_rows)
        assert parent_rows==[{k:lb[k] for k in FIELDS}],(parent_rows,lb)
        assert child_rows==[{k:lc[k] for k in FIELDS}],(child_rows,lc)
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        go('South Seas');restored=state();save('restored',restored=restored)
        assert restored['canonical'] and not restored['forced'] and restored['roster']==0,restored
        ab,ac=nested(restored,restored['area'])
        assert parent_rows==[{k:ab[k] for k in FIELDS}],(parent_rows,ab)
        assert child_rows==[{k:ac[k] for k in FIELDS}],(child_rows,ac)
        closed=close_game(page,poll);assert not errors,errors;save('accepted',status='passed',closed=closed)
    except Exception as error:
        try:page.screenshot(path=str(out/'failed.png'))
        except Exception as shot:evidence['screenshotError']=str(shot)
        save('failed',status='failed',error=str(error));raise
    finally:context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
    proof={'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'helperHashes':{name:hashlib.sha256((ROOT/'tests'/'petz'/name).read_bytes()).hexdigest() for name in ['check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_cleanup.py','check_browser_native_held_toy_position.py','check_browser_native_garden.py','check_browser_native_flower_seeds.py','check_browser_native_family_mode_upgrade.py','native_application_context.py','native_checkpoint_options.py']}}
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
if __name__=='__main__':main()
