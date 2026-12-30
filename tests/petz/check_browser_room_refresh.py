"""Real room/Case inventory across abrupt browser refresh, in isolated storage.

No native Close/Save is issued before reload. Native state is only observed;
optional toy placement uses actual Case row and pointer input.
"""
import argparse
from collections import Counter
import json
import threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, BUTTON, travel
from tests.petz.check_browser_native_cleanup import CASE, CELL, POINT, TOYS
from tests.petz.check_browser_native_family_inventory import TOYS as STOCK
from tests.petz.native_application_context import native

STATE=r"""R=>{const {world,heap,manager}=R.owners,area=world.global66a820;
 const text=b=>String.fromCharCode(...b).split('\0')[0],all=manager.actors.slice(0,manager.actorCount).filter(Boolean);
 return{area:text(area.field32a),tick:R.snapshot().tick,hostCount:area.field114,
 toys:all.filter(a=>a.execution.field3b64===area&&a.execution.field0?.module?.container?.startsWith('Toyz/')).map(a=>{const s=a.execution;return{module:s.field0.module.container,id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38!==null&&s.field3c38!==0,heldByCursor:s.field3c38===world.global66a338,type:s.field3acc,grabbable:s.flag3667,caseable:s.flag365d,saveable:s.flag366a,frames:s.field3c24?.field110??0};}),runtime:R.snapshot()};}"""
STORAGE="""()=>{const ns='petz-native.application.v1:',key=ns+'world-checkpoint.v1',effective=new Map(Object.entries(localStorage)),checkpoint=JSON.parse(localStorage.getItem(key)??'null');
 if(checkpoint){if(checkpoint.version!==1||!Array.isArray(checkpoint.entries))throw Error('Unexpected world checkpoint');for(const[k,v]of checkpoint.entries)v===null?effective.delete(k):effective.set(k,v);}
 return Object.fromEntries([...effective].filter(([k])=>k.startsWith(ns)&&k!==key).map(([k,v])=>[k,JSON.parse(v)]));}"""

def run(browser,origin,runtime,place_toy):
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
        initial=native(page,STATE)
        assert Counter(t['module'] for t in initial['toys'])==Counter('Toyz/'+n+'.toy' for n in STOCK),initial
        case=native(page,CASE);placed=None
        if place_toy:
            if case['size']!=1:
                p=native(page,BUTTON,['global66ab54',0x3cc4,None]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(10);case=native(page,CASE)
            for name in TOYS:
                path='\\Resource\\Toyz\\'+name+'.toy'
                if path not in case['rows']:continue
                index=case['rows'].index(path)-case['first']
                if not 0<=index<case['visible']:continue
                point=native(page,POINT,native(page,CELL,index));page.mouse.move(point['x'],point['y']);page.mouse.down();wait(3)
                drop=native(page,POINT,[650,450]);page.mouse.move(drop['x'],drop['y'],steps=8);wait(3);page.mouse.up();wait(20)
                placed='Toyz/'+name+'.toy'
                assert any(t['module']==placed and not t['held'] for t in native(page,STATE)['toys']),native(page,STATE)
                break
            assert placed,case
        before={'state':native(page,STATE),'case':native(page,CASE),'storage':page.evaluate(STORAGE)}
        checkpoint=page.evaluate("()=>{const text=localStorage.getItem('petz-native.application.v1:world-checkpoint.v1');return{text,bytes:text===null?0:new TextEncoder().encode(text).length};}")
        assert checkpoint['text'] is not None,'No committed world checkpoint'
        wait(10)
        later=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        print(json.dumps({'stage':'checkpoint-size-cadence','runtime':runtime,'utf8Bytes':checkpoint['bytes'],'ticksObserved':tick()-before['state']['tick'],'changedDuringObservation':later!=checkpoint['text']}),flush=True)
        print(json.dumps({'stage':'before-abrupt-refresh','runtime':runtime,'placed':placed,**before}),flush=True)
        expected=Counter(t['module'] for t in before['state']['toys'])
        def verify(after):
            actual=Counter(t['module'] for t in after['state']['toys'])
            assert actual==expected,{'missingRoomToys':list((expected-actual).elements()),'extraRoomToys':list((actual-expected).elements()),'caseMissing':list((Counter(before['case']['rows'])-Counter(after['case']['rows'])).elements())}
            assert Counter(after['case']['rows'])==Counter(before['case']['rows']),{'beforeCase':before['case'],'afterCase':after['case']}
            for toy in after['state']['toys']:
                original=next(t for t in before['state']['toys'] if t['module']==toy['module'])
                assert all(toy[k]==original[k] for k in ['type','grabbable','caseable','saveable']),{'original':original,'restored':toy}
                assert toy['frames']>0 and toy['rect'][2]>toy['rect'][0] and toy['rect'][3]>toy['rect'][1] and not toy['held'],toy
        refreshes=[]
        for index in range(2):
            # This is the user action under test: never close or request a native save.
            page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            startup=native(page,STATE)
            if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
            after={'state':native(page,STATE),'case':native(page,CASE),'storage':page.evaluate(STORAGE),'startup':startup}
            print(json.dumps({'stage':'after-abrupt-refresh','refresh':index+1,'runtime':runtime,'placed':placed,'before':before,'after':after}),flush=True)
            verify(after);refreshes.append(after)
        # Restore only this isolated context's persisted profile. No live JS owners
        # or runtime state are transplanted into the new browser context.
        profile=context.storage_state();context.close()
        context=browser.new_context(viewport={'width':1200,'height':900},storage_state=profile)
        page,errors,poll,tick=start(context,origin,runtime)
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        fresh={'state':native(page,STATE),'case':native(page,CASE),'storage':page.evaluate(STORAGE)}
        print(json.dumps({'stage':'fresh-context-profile','runtime':runtime,**fresh}),flush=True);verify(fresh)
        if placed:
            toy=next(t for t in fresh['state']['toys'] if t['module']==placed);r=toy['rect'];p=native(page,POINT,[(r[0]+r[2])/2,(r[1]+r[3])/2])
            page.mouse.move(p['x'],p['y']);page.mouse.down();wait(3)
            held=native(page,STATE);assert next(t for t in held['toys'] if t['module']==placed)['heldByCursor'],held
            drop=native(page,POINT,[600,450]);page.mouse.move(drop['x'],drop['y'],steps=8);wait(3);page.mouse.up();wait(20)
            released=native(page,STATE);assert not next(t for t in released['toys'] if t['module']==placed)['held'],released
            assert released['runtime']['stack']=={'frames':0,'bytes':0},released
            print(json.dumps({'stage':'restored-toy-usable','runtime':runtime,'held':held,'released':released}),flush=True)
        # Admit stock that was never a Case row. This exercises persistent
        # player-added inventory rather than merely retaining default rows.
        brush_module='Toyz/Blue Dog Brush.toy';brush_path='\\Resource\\Toyz\\Blue Dog Brush.toy'
        case_before=native(page,CASE);assert brush_path not in case_before['rows'],case_before
        if case_before['size']!=1:
            p=native(page,BUTTON,['global66ab54',0x3cc4,None]);page.mouse.move(p['x'],p['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
        brush=next(t for t in native(page,STATE)['toys'] if t['module']==brush_module);r=brush['rect'];p=native(page,POINT,[(r[0]+r[2])/2,(r[1]+r[3])/2])
        page.mouse.move(p['x'],p['y']);page.mouse.down();wait(3)
        assert next(t for t in native(page,STATE)['toys'] if t['module']==brush_module)['heldByCursor'],'Real brush pickup failed'
        destination=native(page,POINT,native(page,CELL,0));page.mouse.move(destination['x'],destination['y'],steps=10);wait(3);page.mouse.up();wait(20)
        admitted={'state':native(page,STATE),'case':native(page,CASE),'storage':page.evaluate(STORAGE)}
        assert brush_path in admitted['case']['rows'] and not any(t['module']==brush_module for t in admitted['state']['toys']),admitted
        assert Counter(admitted['case']['rows'])==Counter(case_before['rows'])+Counter([brush_path]),admitted
        print(json.dumps({'stage':'new-case-admission','runtime':runtime,**admitted}),flush=True)
        page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        after_admission={'state':native(page,STATE),'case':native(page,CASE),'storage':page.evaluate(STORAGE)}
        assert Counter(after_admission['case']['rows'])==Counter(admitted['case']['rows']),after_admission
        assert Counter(t['module'] for t in after_admission['state']['toys'])==Counter(t['module'] for t in admitted['state']['toys']),after_admission
        print(json.dumps({'stage':'new-case-admission-refresh','runtime':runtime,**after_admission}),flush=True)
        result={'runtime':runtime,'placed':placed,'before':before,'refreshes':refreshes,'fresh':fresh}
        assert not errors,errors
        print(json.dumps({'stage':'abrupt-refresh-accepted','runtime':runtime,'refreshes':3,'freshContext':True,'newCaseAdmission':brush_path,'roomToys':len(after_admission['state']['toys']),'caseRows':len(after_admission['case']['rows'])}),flush=True)
        return result
    finally:context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--place-toy',action='store_true');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.place_toy)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
