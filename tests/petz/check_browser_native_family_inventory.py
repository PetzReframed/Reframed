"""Family Room stock, scenery, real Fire/Window input and durable re-entry.

Uses the combined mode and an empty adopted roster in an isolated context.
Native fields and randomness are observed, never assigned. Room-specific
objects are counted separately from shared actors and timed visitors.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
import sys
from pathlib import Path
import threading
import time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import travel, AREA
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
from tests.petz.native_application_context import native, application_worker

ROOT=Path(__file__).parents[2]
TOYS=['Cuckoo Clock','Yellow Picture Frame','White Pillow','Wool Scratching Post','Blue Pillow','Blue Dog Brush']
STATE=r"""async(R,C,G)=>{
 const {nativeFamilyRoomBackgroundKind}=await import('/petz/native-family-room-background.js');
 const {isNativeLairTable}=await import('/petz/native-family-room-lair.js');
 const {world,heap,manager}=R.owners,area=world.global66a820;
 const text=b=>typeof b==='string'?b.split('\0')[0]:String.fromCharCode(...b.subarray(0,b.indexOf(0)<0?b.length:b.indexOf(0)));
 const rect=(p,o)=>{const b=heap.bytes(p,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(i=>d.getInt32(i,true));};
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),current=all.filter(a=>a.execution.field3b64===area);
 const row=a=>{const s=a.execution;return{token:heap.token(a),id:s.field3694&65535,name:text(s.field3696),module:s.field0?.module?.container??null,kind:nativeFamilyRoomBackgroundKind(s.field0),inArea:s.field3b64===area,rect:rect(a,0x140),frames:s.field3c24?.field110??0};};
 const toys=current.filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')),lairs=current.filter(a=>isNativeLairTable(a.execution.field0));
 const scenery=[area.fieldc6c,area.fieldc70,area.fieldc74,area.fieldc78,area.fieldc7c],fire=area.fieldc6c,window=area.fieldc70;
 const previous=G.familyInventory;G.familyInventory={scenery,toys,lairs};
 const freed=a=>{try{heap.bytes(a);return false;}catch(e){if(/has not been freed/.test(e.message))return true;throw e;}};
 const ledges=Array.from({length:area.field65c},(_,i)=>rect(heap.readPointer(area.field658,i*4),12));
 return{area:text(area.field32a),mode:world.getShlGlobals().field278,roster:world.global66aa04,tick:R.snapshot().tick,toys:toys.map(row),lairs:lairs.map(row),ledges,scenery:scenery.map(row),
  fire:{...row(fire),on:heap.bytes(fire,0x3c70,1)[0],knob:rect(fire,0x3c60)},window:{...row(window),open:heap.bytes(window,0x3c60,1)[0]},
  previous:previous?{sceneryStillRegistered:previous.scenery.filter(a=>all.includes(a)).length,sceneryFreed:previous.scenery.filter(freed).length,permanentStillInArea:[...previous.toys,...previous.lairs].filter(a=>current.includes(a)).length}:null,
  runtime:R.snapshot()};
}"""
EXIT=r"""(R,C,G)=>{const {manager,heap}=R.owners,all=manager.actors.slice(0,manager.actorCount);return{sceneryStillRegistered:G.familyInventory.scenery.filter(a=>all.includes(a)).length,sceneryFreed:G.familyInventory.scenery.filter(a=>{try{heap.bytes(a);return false;}catch(e){if(/has not been freed/.test(e.message))return true;throw e;}}).length,permanentStillRegistered:[...G.familyInventory.toys,...G.familyInventory.lairs].filter(a=>all.includes(a)).length};}"""
OPTIONS=r"""()=>{const result={},effective=new Map(Object.entries(localStorage)),checkpoint=JSON.parse(localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')??'null');
 if(checkpoint){if(checkpoint.version!==1||!Array.isArray(checkpoint.entries))throw Error('Unexpected world checkpoint');for(const[key,value]of checkpoint.entries)value===null?effective.delete(key):effective.set(key,value);}
 for(const[key,value]of effective){if(!key.startsWith('petz-native.application.v1:80000002:'))continue;const record=JSON.parse(value);for(const row of record.values??[])if(/^(FIRE|WINDOW) \d+'S (BURN|OPEN)$/.test(row.name))result[row.name]=row.bytes;}return result;}"""

from tests.petz.native_manual_close import request_close

def inventory(s):
    assert s['area']=='Family Room' and s['mode']==2 and s['roster']==0,s
    assert Counter(r['module'] for r in s['toys'])==Counter('Toyz/'+n+'.toy' for n in TOYS),s
    assert len(s['lairs'])==2 and s['ledges']==[[320,115,735,125],[125,235,205,250]],s
    assert [r['kind'] for r in s['scenery']]==['background','foreground','weather','weather','fire'],s
    assert all(r['inArea'] and r['frames']>0 for r in s['toys']+s['lairs']+s['scenery']),s
    assert len({r['token'] for r in s['toys']+s['lairs']+s['scenery']})==13,s
    assert s['runtime']['stack']=={'frames':0,'bytes':0} and s['runtime']['display']['leases']==0,s
    assert s['runtime']['intro']['paints']==0,s

def option_key(row,suffix):return f"{row['name']} {row['id']}'s {suffix}".upper()

def restored(s,options):
    expected={name:options.get(option_key(s[name],suffix),[0])[0] for name,suffix in [('fire','Burn'),('window','Open')]}
    assert s['fire']['on']==expected['fire'] and s['window']['open']==expected['window'],(s,options,expected)
    return expected

def run(browser,origin,runtime):
    original=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'))/'Petz 5.exe';digest=hashlib.sha256(original.read_bytes()).hexdigest()
    context=browser.new_context(viewport={'width':1200,'height':900})
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        assert ('worker' if application_worker(page) else 'main')==runtime
        travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        first=native(page,STATE);inventory(first)
        assert first['fire']['on']==0 and first['window']['open']==0,first
        print(json.dumps({'stage':'family-first','state':first}),flush=True)
        def wait_native(expression,timeout=40):
            until=time.monotonic()+timeout
            while time.monotonic()<until:
                if errors or page.evaluate('entryModule.applicationSession.snapshot().error!==null'):raise AssertionError(errors or page.evaluate('document.body.innerText'))
                if native(page,expression):return
                page.wait_for_timeout(50)
            raise AssertionError({'wait':expression,'state':native(page,STATE)})
        def click(rect):
            assert rect[2]>rect[0] and rect[3]>rect[1],rect
            point=native(page,POINT,centre(rect));page.mouse.move(point['x'],point['y']);page.mouse.down();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2);page.mouse.up();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
        click(first['fire']['knob']);wait_native('R=>R.owners.heap.bytes(R.owners.world.global66a820.fieldc6c,0x3c70,1)[0]===1')
        click(first['window']['rect']);wait_native('R=>R.owners.heap.bytes(R.owners.world.global66a820.fieldc70,0x3c60,1)[0]===1')
        changed=native(page,STATE)
        travel(page,poll,tick,'global66ab54',0x3ca4,'Kitchen')
        exit_state=native(page,EXIT);assert exit_state=={'sceneryStillRegistered':0,'sceneryFreed':5,'permanentStillRegistered':8},exit_state
        saved=page.evaluate(OPTIONS);assert saved[option_key(changed['fire'],'Burn')]==[1] and saved[option_key(changed['window'],'Open')]==[1],saved
        travel(page,poll,tick,'global66ab54',0x3ca4,'Family Room')
        second=native(page,STATE);inventory(second)
        assert second['previous']=={'sceneryStillRegistered':0,'sceneryFreed':5,'permanentStillInArea':8},second
        assert [r['token'] for r in second['toys']]==[r['token'] for r in first['toys']],second
        expected_second=restored(second,saved)
        page.screenshot(path=str(ROOT/f'local/family-inventory-{runtime}.png'))
        print(json.dumps({'stage':'family-reentry','state':second,'stored':saved}),flush=True)
        request_close(page);alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='Yes',exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=150)
        closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed
        assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
        saved_close=page.evaluate(OPTIONS);page.close();page,errors,poll,tick=start(context,origin,runtime)
        if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
        fresh=native(page,STATE);inventory(fresh);expected_fresh=restored(fresh,saved_close)
        assert not errors and hashlib.sha256(original.read_bytes()).hexdigest()==digest,errors
        result={'runtime':runtime,'first':first,'changed':changed,'exit':exit_state,'second':second,'expectedReentry':expected_second,'closed':closed,'fresh':fresh,'expectedFresh':expected_fresh,'saved':saved_close,'originalHash':digest}
        print(json.dumps({'stage':'family-inventory-accepted','result':result}),flush=True);return result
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
