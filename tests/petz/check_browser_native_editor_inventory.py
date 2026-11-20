"""Fresh Editor owners, real Go To reentry, refresh and public Close.

No custom scene is created and no native fields, clock or RNG are replaced.
Existing save/open/media workflows are separate acceptance tests.
"""
import argparse
import json
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import start

ROOT=Path(__file__).parents[2]
STATE=r"""async(R,C,G,remember)=>{
 const{nativeEditorAreaTables}=await import('/petz/native-editor-area-construction.js');
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,t=nativeEditorAreaTables(a.field0.module),all=m.actors.slice(0,m.actorCount).filter(Boolean),ptr=o=>h.readPointer(a,o),nil=p=>p===null||p===0;
 const int=(p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const lairs=Array.from({length:a.field684},(_,i)=>h.readPointer(a.field680,i*4)),horizon=ptr(0xcf0),port=ptr(0xf24),icons=h.readPointer(w.getNativeEditorModuleStaticBytes(a.field0.module,0x24f44,4),0),application=w.global6587c0,listener=h.token(h.bytes(a,0xdc0,4));
 const listeners=Array.from({length:application.field4},(_,i)=>h.token(h.readPointer(application.field0,i*4)));
 const counts=[0xcf4,0xd00,0xd0c,0xd18,0xd24,0xd30,0xd90].map(o=>int(a,o+4));
 const row=p=>({token:h.token(p),rva:p.execution.field0.rva,registered:all.includes(p),inArea:p.execution.field3b64===a,rect:[0x140,0x144,0x148,0x14c].map(o=>int(p,o))});
 if(remember)G.editorInventoryOwners={area:a,temporary:[horizon,port],persistent:[...lairs,icons],listener};
 const hs=horizon.execution;
 return{canonical:a.field0===t.root,mode:a.fielddd4,roster:w.global66aa04,lairs:lairs.map(row),ledges:a.field65c,props:all.filter(p=>p.execution.field0?.module?.container==='Area/Editor.env').map(row),toys:all.filter(p=>p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).length,
 horizon:{...row(horizon),selected:hs.flag3cb4,points:Array.from({length:hs.field3c68},(_,i)=>[int(hs.field3c64,i*8),int(hs.field3c64,i*8+4)])},
 port:{token:h.token(port),canonical:h.readPointer(port,0)===t.drawPort,width:int(port,0x14),height:int(port,0x18),depth:int(port,8)},icons:{token:h.token(icons),canonical:h.readPointer(icons,0)===t.icons},
 listenerCount:listeners.filter(x=>x===listener).length,counts,preview:!nil(ptr(0xd3c)),dialog:!nil(ptr(0xf60)),runtime:R.snapshot()};
}"""
EXIT=r"""(R,C,G)=>{const{world:w,heap:h,manager:m}=R.owners,o=G.editorInventoryOwners,live=p=>{try{h.bytes(p);return true;}catch(e){if(!/freed/.test(e.message))throw e;return false;}},app=w.global6587c0,list=Array.from({length:app.field4},(_,i)=>h.token(h.readPointer(app.field0,i*4))),nil=p=>p===null||p===0;return{temporary:o.temporary.map(p=>!live(p)),persistent:o.persistent.map(live),cleared:[0xcf0,0xf24,0xf60].map(x=>nil(h.readPointer(o.area,x))),counts:[0xcf4,0xd00,0xd0c,0xd18,0xd24,0xd30,0xd90].map(x=>{const b=h.bytes(o.area,x+4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}),listenerCount:list.filter(x=>x===o.listener).length};}"""


from tests.petz.native_manual_close import request_close

def validate(s):
    assert s['canonical'] and s['mode']==0 and s['roster']==0,s
    assert len(s['lairs'])==1 and s['lairs'][0]['rect']==[1100,275,1101,276],s
    assert s['lairs'][0]['registered'] and s['lairs'][0]['inArea'] and s['lairs'][0]['rva']==0x1eaac,s
    assert s['ledges']==0 and s['toys']==0 and s['counts']==[0]*7,s
    assert [p['token'] for p in s['props']]==[s['lairs'][0]['token']],s
    assert not s['horizon']['registered'] and s['horizon']['selected']==0,s
    assert s['horizon']['points']==[[0,256],[1024,256]],s
    assert s['port']['canonical'] and [s['port'][k] for k in ('width','height','depth')]==[500,500,24],s
    assert s['icons']['canonical'] and s['listenerCount']==1 and s['dialog'] and not s['preview'],s
    assert s['runtime']['stack']=={'frames':0,'bytes':0},s


def run(browser,origin,runtime):
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page,errors,_poll,tick=start(context,origin,runtime)
        page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
        def poll(expression,arg=None,timeout=240):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                snap=page.evaluate(SNAPSHOT)
                if snap['error'] or errors:raise RuntimeError(snap['error'] or errors)
                alert=page.locator('dialog[role=alertdialog][open]')
                if alert.count():alert.first.get_by_role('button').first.click();continue
                if page.evaluate(expression,arg):return
                page.wait_for_timeout(50)
            raise AssertionError({'timeout':expression,'snapshot':page.evaluate(SNAPSHOT)})
        def go(destination):
            current=native(page,AREA)
            travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,destination)
            if destination=='Editor':poll("()=>document.querySelector('[data-native-dialog-id=\"252\"]')!==null")
        assert ('worker' if application_worker(page) else 'main')==runtime
        go('Editor');first=native(page,STATE,True);validate(first)
        print(json.dumps({'stage':'editor-inventory-first','state':first}),flush=True)
        go('Adoption Center');exited=native(page,EXIT)
        assert exited=={'temporary':[True,True],'persistent':[True,True],'cleared':[True,True,True],'counts':[0]*7,'listenerCount':1},exited
        go('Editor');second=native(page,STATE,True);validate(second)
        assert second['lairs'][0]['token']==first['lairs'][0]['token'] and second['icons']['token']==first['icons']['token'],(first,second)
        assert all(second[k]['token']!=first[k]['token'] for k in ('horizon','port')),(first,second)
        print(json.dumps({'stage':'editor-inventory-reentry','state':second,'exit':exited}),flush=True)
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page,AREA)!='Editor':go('Editor')
        restored=native(page,STATE,True);validate(restored)
        print(json.dumps({'stage':'editor-inventory-refreshed','state':restored}),flush=True)
        request_close(page);poll("()=>entryModule.applicationSession.snapshot().phase==='closed'")
        closed=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v==0 for v in closed['heap'].values()) and all(v==0 for v in closed['watchers'].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['windows']=={'classes':0,'windows':0},closed
        assert closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
        assert closed['graphics']['ownedBitmaps']==closed['graphics']['ownedBytes']==0,closed
        assert all(closed['messages'][k]==0 for k in ('windows','timers','queued')) and not closed['messages']['faulted'] and not closed['messages']['scheduled'],closed
        assert closed['display']['windows']==closed['display']['leases']==0 and closed['input']['disposed'],closed
        print(json.dumps({'stage':'editor-inventory-accepted','runtime':runtime,'first':first,'reentry':second,'restored':restored,'closed':closed}),flush=True)
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
