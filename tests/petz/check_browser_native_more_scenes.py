"""Real native Go To overflow dialog215 in a reduced-work-area platform fixture.

The test serves a 1024x600 platform work area on a physical 1024x768 desktop
before construction, like an OS taskbar reservation. The page remains 1024x768.
This is not reachable through default-page resizing.
No Shell/menu/actor mutations or fabricated scenes. Public supported scene catalog
and original quota calculation determine overflow. Exclusive evidence directories.
"""
import argparse
import hashlib
import json
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, ROWS, press, arrive
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native, application_worker
ROOT=Path(__file__).parents[2]
DIALOG='[data-native-dialog-id="215"]'
LIST=DIALOG+' [data-native-control-id="1256"]'
CATALOG=r'''async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{nativeOberonSceneReferences}=await import('/petz/native-oberon-construction.js');
 const{world:w,heap:h}=R.owners,s=w.getShlGlobals(),m=w.global66a810,rows=nativeLoadInfoRows(w.global66a578),refs=nativeOberonSceneReferences(m.field34),text=p=>{const b=p instanceof Uint8Array?p:h.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const labels=[];for(let i=0;i<s.field378;i++)labels.push([text(h.readPointer(h.readPointer(s,0x374),i*4)),text(h.readPointer(h.readPointer(s,0x380),i*4))]);
 const scenes=Array.from({length:w.global66a57c},(_,i)=>{const r=rows[i],name=text(r.field102),a=Array.from({length:m.field38},(_,j)=>refs[j].fieldc).find(a=>a&&text(a.field32a)===name);if(!a)throw Error('Catalog Area absent:'+name);return{name,label:labels.find(([x])=>x.toLowerCase()===name.toLowerCase())?.[1]??name,flags:r.field314,hidden:!!(a.field53c&4)};});
 return{current:text(w.global66a820.field32a),height:s.field2a8-s.field2a0,physical:[s.field290,s.field294],desktop:[R.owners.desktopCanvas.width,R.owners.desktopCanvas.height],scenes,custom:w.global66a368,modal:s.field550,popup:!!s.flag554};}'''
DOM="""()=>{const l=document.querySelector('[data-native-dialog-id="215"] [data-native-control-id="1256"]');return{rows:[...l.querySelectorAll('[role=option]')].map(r=>r.textContent),selected:[...l.querySelectorAll('[role=option]')].findIndex(r=>r.getAttribute('aria-selected')==='true'),scroll:l.scrollTop,height:l.clientHeight,extent:l.scrollHeight};}"""


def expected(catalog,kind):
    return [r for r in catalog['scenes'] if r['name']!=catalog['current'] and (not r['hidden'] or r['name']=='Family Room') and
            ((not r['flags']&0x60 and r['name'].lower()!='nursery') if kind=='home' else (not r['flags']&0x20 and r['flags']&0x40))]


def run(browser,origin,runtime,out,fixture):
    context=browser.new_context(viewport={'width':1100,'height':800},service_workers='block')
    result={'runtime':runtime,'status':'running','scope':__doc__,'visits':[]}
    def save(stage,**values):
        result.update(stage=stage,**values);(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8');print(json.dumps({'stage':stage,**values},default=str),flush=True)
    page=None;errors=[];console=[]
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        # The platform fixture applies only if the page and the game's runtime loaded both replaced sources from the
        # addresses they are served at; a source served under an address nothing asks for leaves the real work area.
        assert fixture['requested']==set(fixture['served']),{'reason':'platform fixture sources not loaded',**fixture}
        page.on('console',lambda message:console.append({'type':message.type,'text':message.text}))
        assert ('worker' if application_worker(page) else 'main')==runtime
        def open_list(kind):
            before=native(page,CATALOG);current=before['current']
            press(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4)
            poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
            assert before['height']==600 and before['physical']==[1024,768] and before['desktop']==[1024,768],before
            popup=page.evaluate(ROWS);command=str(0x2cea if kind=='home' else 0x2ede)
            save('overflow-popup',catalog=before,popup=popup,category=kind)
            row=page.locator('[data-native-track-popup=true] [role=menuitem][data-command-id="'+command+'"]')
            assert row.count()==1,{'reason':'Original overflow command not reached at actual viewport','catalog':before,'popup':popup}
            row.click();poll("()=>{const d=document.querySelector('[data-native-dialog-id=\"215\"]');return !!d&&d.getBoundingClientRect().width>0;}",timeout=30)
            poll("()=>document.querySelector('[data-native-dialog-id=\"215\"]')?.getAttribute('aria-busy')!=='true'")
            catalog=native(page,CATALOG);actual=page.evaluate(DOM);wanted=expected(catalog,kind)
            save('list-open',catalog=catalog,list=actual,expected=wanted,category=kind)
            page.screenshot(path=str(out/('dialog-'+kind+'-'+str(len(result['visits']))+'.png')))
            assert actual['rows']==[r['label'] for r in wanted],(actual,wanted)
            assert len(set(actual['rows']))==len(actual['rows']) and wanted
            assert catalog['modal']==1,catalog
            # DialogBox keeps WM_TIMER active after its +34 countdown; Shell
            # +550 suppresses gameplay input, not world updates.
            opened_tick=tick();opened_selection=actual['selected']
            poll('t=>entryModule.applicationSession.snapshot().application.tick>t',opened_tick,timeout=15)
            during=native(page,CATALOG);still=page.evaluate(DOM)
            assert during['modal']==1 and during['current']==catalog['current'],during
            assert still['selected']==opened_selection and still['rows']==actual['rows'],still
            save('modal-timer',category=kind,startTick=opened_tick,endTick=tick(),catalog=during,list=still)
            return wanted,catalog
        for kind in ['home','travel']:
            wanted,before=open_list(kind)
            page.locator(LIST).focus();page.keyboard.press('End');poll("()=>document.querySelector('[data-native-dialog-id=\"215\"] [role=option]:last-child')?.getAttribute('aria-selected')==='true'")
            last=page.evaluate(DOM);assert last['selected']==len(wanted)-1,last
            if last['extent']>last['height']:assert last['scroll']>0,last
            page.keyboard.press('Home');poll("()=>document.querySelector('[data-native-dialog-id=\"215\"] [role=option]')?.getAttribute('aria-selected')==='true'");first=page.evaluate(DOM);assert first['selected']==0,first
            save('keyboard-list',category=kind,end=last,home=first)
            page.locator(DIALOG+' [data-native-control-id="2"]').click()
            poll("()=>document.querySelector('[data-native-dialog-id=\"215\"]')===null")
            assert native(page,AREA)==before['current']
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+4)
            assert native(page,CATALOG)['modal']==0
            wanted,_=open_list(kind);target=wanted[-1]
            if kind=='home':
                page.locator(LIST).focus();page.keyboard.press('End')
                poll("()=>document.querySelector('[data-native-dialog-id=\"215\"] [role=option]:last-child')?.getAttribute('aria-selected')==='true'")
                page.locator(DIALOG+' [data-native-control-id="1"]').click()
            else:page.locator(LIST).get_by_role('option',name=target['label'],exact=True).dblclick()
            poll("()=>document.querySelector('[data-native-dialog-id=\"215\"]')===null")
            arrive(page,poll,tick,target['name'])
            if target['name']=='Wild West':
                # Area::RunUpdate's WildWest Help entry uses original string20b3;
                # request16 owns exactly512 stack bytes and Shell modal count1.
                notice=native(page,"R=>{const{world:w,heap:h}=R.owners,s=w.getShlGlobals(),b=new Uint8Array(512);w.loadStringA(s.field518,0x20b3,b,512);return{id:s.field758,modal:s.field550,stack:h.stackDiagnostics(),expected:String.fromCharCode(...b.subarray(0,b.indexOf(0)))};}")
                alert=page.locator('dialog[role=alertdialog][open]');poll("()=>document.querySelector('dialog[role=alertdialog][open]')!==null",timeout=15)
                text=alert.inner_text();labels=alert.get_by_role('button').all_text_contents()
                save('area-notice',native=notice,text=text,buttons=labels)
                assert notice['id']==0x20b3 and notice['modal']==1 and notice['stack']=={'frames':1,'bytes':512},notice
                assert notice['expected']=='Click on the Gopher to play the mini-game.' and notice['expected'] in text and labels==['OK'],(notice,text,labels)
                alert.get_by_role('button',name='OK',exact=True).click()
                poll("()=>document.querySelector('dialog[role=alertdialog][open]')===null")
                poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+4)
            after=native(page,CATALOG)
            assert after['modal']==0 and not after['popup'],after
            result['visits'].append({'kind':kind,'target':target,'after':after});save('navigation',visit=result['visits'][-1])
        closed=close_game(page,poll);assert not errors,errors
        save('accepted',status='passed',closed=closed,customScope='not exercised: only genuinely installed custom fixtures could supply that category')
    except Exception as error:
        diagnostics={'pageErrors':errors,'console':console}
        if page is not None:
            try:
                diagnostics['page']=page.evaluate("""()=>{const s=entryModule.applicationSession.snapshot();return{snapshot:JSON.parse(JSON.stringify(s,(_k,v)=>v instanceof Error?{name:v.name,message:v.message,stack:v.stack}:v)),error:s.error?.stack??String(s.error??''),dialogs:[...document.querySelectorAll('[role=dialog],[role=alertdialog],[role=alert]')].map(e=>({role:e.getAttribute('role'),id:e.dataset.nativeDialogId??null,text:e.textContent,visible:!!e.getBoundingClientRect().width})),report:document.querySelector('textarea')?.value??null};}""")
                page.screenshot(path=str(out/'failure.png'))
            except Exception as observation_error:diagnostics['observationError']=str(observation_error)
        # Do not enqueue a native RPC into a failed or suspended worker: page
        # snapshot and the published report retain its original native stack.
        save('failed',status='failed',error=str(error),diagnostics=diagnostics);raise
    finally:context.close()


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--evidence-prefix',required=True);args=p.parse_args();out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'web').rglob('*.js'))}
    # Paths under web/, which is also the address the game server gives each module (server/shared/server.py STATIC).
    replacements={'petz/native-application-page.js':('viewport:()=>({left:0,top:0,right:workspace.clientWidth,bottom:workspace.clientHeight})','viewport:()=>({left:0,top:0,right:workspace.clientWidth,bottom:600})'),'petz/browser-native-application.js':('canvas.height=desktop.bottom-desktop.top;','canvas.height=768;')}
    served={}
    for name,(needle,replacement) in replacements.items():
        source=(ROOT/'web'/name).read_text(encoding='utf-8');assert source.count(needle)==1,(name,source.count(needle))
        served['/'+name]=source.replace(needle,replacement).encode('utf-8')
    fixture={'served':sorted(served),'requested':set()}
    proof={'platformFixture':{'physical':[1024,768],'workArea':[0,0,1024,600],'pageWorkspaceUnchanged':True,'servedHashes':{k:hashlib.sha256(v).hexdigest() for k,v in served.items()}},'before':hashes(),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'helpers':{n:hashlib.sha256((ROOT/'tests'/'petz'/n).read_bytes()).hexdigest() for n in ['check_browser_native_options.py','check_browser_native_goto.py','check_browser_native_family_mode_upgrade.py','native_application_context.py']}}
    (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def do_GET(self):
            path=self.path.split('?')[0];value=served.get(path)
            if value is not None:
                fixture['requested'].add(path);self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(value)));self.end_headers();self.wfile.write(value);return
            super().do_GET()
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out,fixture)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')


if __name__=='__main__':main()
