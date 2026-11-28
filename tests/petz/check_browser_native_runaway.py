"""Real production Case command, original runaway dialog and durable archive/reload.

The separate initial save changes only saved trait7 through the native writer.
No running-pet state or RNG is forced; all post-start interaction uses real UI.
The test male cat is built for the run (the fixture script frames its save); that input file is checked unchanged.
"""
import argparse
import hashlib
import json
import os
import subprocess
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import IS_CAT, AREA, SNAPSHOT, travel
from tests.petz.built_pets import names



ROOT=Path(__file__).parents[2]
# The input file the fixture script writes, and the cat's adopted and archived paths: named after the built test
# male cat (tests/petz/test-pets.js); main() sets them.
INPUT_PET=ADOPTED=ARCHIVE=NAME=None
HEADS="""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>({name:f.name,id:f.id,path:f.path,bytes:f.bytes.length,stat:f.stat}));}finally{store.close();}}"""
MODAL="""R=>{const {world,heap}=R.owners,s=world.getShlGlobals(),b=heap.bytes(s,0x550,4);return{raw:new DataView(b.buffer,b.byteOffset,4).getInt32(0,true),kind:typeof s.field550,value:s.field550===null?null:String(s.field550),flag554:s.flag554,stack:heap.stackDiagnostics()};}"""
REGISTRY="""async R=>{const {nativePetzInfoTraits}=await import('/petz/native-petz-info-storage.js'),{world,heap,manager}=R.owners,registry=world.getNativePetRegistry(),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));return{count:world.global66aa04,infoCount:world.global66aa14,rows:registry.descriptorRows().slice(0,world.global66aa04).map((r,i)=>{const p=registry.infoRows()[i].fieldc;return{name:text(r.field2),id:r.field0,limit:p.field28,trait7:nativePetzInfoTraits(p.field9b0.field0)[7].field4};}),actors:manager.actors.slice(0,manager.actorCount).filter(a=>a&&""" + IS_CAT + """(a)).map(a=>({id:a.execution.field3694,state:a.execution.field3d04}))};}"""
SLOT="""R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),b=heap.bytes(actor,0x3c74,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}"""

def run(browser, origin, runtime):
    original_hash = hashlib.sha256(Path(INPUT_PET).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
        page.on('worker', lambda worker: worker.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    page.wait_for_timeout(1000)
                    raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notice.first.get_by_role('button').first.click()
                    continue
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda count: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + count)
        page.locator('input[type=file]').set_input_files(INPUT_PET)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
        page.get_by_role('button', name='Run', exact=True).click()
        intro = []
        until = time.monotonic() + 240
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors:
                raise RuntimeError(state['error'] or '\n'.join(errors))
            if state['phase'] == 'playing' and state['tick'] >= 20:
                break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in intro:
                    intro.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled():
                            button.click()
                            break
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page, AREA) != 'Family Room':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        out={'runtime':'worker' if application_worker(page) else 'main','startTick':tick()}
        out['runawayDialogResource']=native(page,'R=>Boolean(R.owners.world.findResourceA(R.owners.world.getShlGlobals().field518,180,5))')
        assert out['runawayDialogResource'],'Prepared production UI packet is missing original dialog180; rebuild native_application_bundle.'
        assert out['runtime']==runtime,out
        before=native(page,REGISTRY);assert before['count']==1 and before['rows'][0]['name']==NAME,before
        assert before['rows'][0]['trait7']>=before['rows'][0]['limit'],before
        out['before']=before;out['beforeHeads']=page.evaluate(HEADS)
        assert len(out['beforeHeads'])==1 and out['beforeHeads'][0]['path']==ADOPTED,out
        print(json.dumps({'stage':'before-case-popup','modal':native(page,MODAL)}),flush=True)
        slot=native(page,SLOT)
        page.mouse.move(slot['x'],slot['y']);page.mouse.down();ticks(2);page.mouse.up()
        poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        popup=page.locator('[data-native-popup=true]');command=popup.locator(f'[data-command-id="{before["rows"][0]["id"]&0xffff}"]')
        assert command.count()==1 and command.is_enabled(),popup.inner_text()
        print(json.dumps({'stage':'before-case-command','modal':native(page,MODAL)}),flush=True)
        command.click()
        dialog=page.locator('[role=dialog][data-native-dialog-id="180"]')
        try:
            poll("""()=>document.querySelector('[role=dialog][data-native-dialog-id="180"]')!==null""",timeout=60)
        except Exception:
            print(json.dumps({'stage':'runaway-dialog-failure','modal':native(page,MODAL),'snapshot':page.evaluate(SNAPSHOT),'errors':errors,'dialogs':page.locator('[role=dialog],[role=alertdialog]').evaluate_all('(nodes)=>nodes.map(n=>n.outerHTML)'),'registry':native(page,REGISTRY),'heads':page.evaluate(HEADS)}),flush=True)
            raise
        out['dialog']=dialog.inner_text();out['duringDialog']=native(page,REGISTRY)
        assert out['duringDialog']['count']==1 and page.evaluate(HEADS)==out['beforeHeads'],out
        print(json.dumps({'stage':'runaway-dialog','runtime':runtime,'text':out['dialog']}),flush=True)
        dialog.locator('[data-native-control-id="1"]').click()
        until=time.monotonic()+120
        while time.monotonic()<until:
            poll('()=>true')
            if native(page,REGISTRY)['count']==0:
                heads=page.evaluate(HEADS)
                if len(heads)==1 and heads[0]['path']==ARCHIVE:
                    break
            page.wait_for_timeout(50)
        else:
            raise AssertionError({'registry':native(page,REGISTRY),'heads':page.evaluate(HEADS)})
        ticks(8)
        out['after']=native(page,REGISTRY);out['afterHeads']=page.evaluate(HEADS);out['movedTick']=tick()
        out['completion']=native(page,'R=>{const s=R.snapshot();return{stack:s.stack,messages:s.messages,watchers:s.watchers};}')
        assert out['completion']['stack']=={'frames':0,'bytes':0},out
        assert not out['completion']['messages']['faulted'] and out['completion']['watchers']['failedThreads']==0,out
        assert out['after']['count']==0 and out['after']['infoCount']==0 and not out['after']['actors'],out
        assert out['afterHeads'][0]['id']==out['beforeHeads'][0]['id'],out
        assert out['afterHeads'][0]['bytes']==out['beforeHeads'][0]['bytes'],out
        page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        out['reloadedHeads']=page.evaluate(HEADS);assert out['reloadedHeads']==out['afterHeads'],out
        page.get_by_role('button',name='Run',exact=True).click()
        until=time.monotonic()+240
        while time.monotonic()<until:
            snap=page.evaluate(SNAPSHOT)
            if snap['error'] or errors:raise RuntimeError(snap['error'] or '\n'.join(errors))
            if snap['phase']=='playing' and snap['tick']>=20:break
            intro=page.locator('[role=dialog][data-native-dialog-id]')
            if intro.count():
                button=intro.last.locator('[data-native-control-id="10002"]')
                if not button.count() or not button.is_enabled():button=intro.last.locator('[data-native-control-id="10001"]')
                if button.count() and button.is_enabled():button.click()
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        out['reloadedRegistry']=native(page,REGISTRY)
        assert out['reloadedRegistry']['count']==0 and out['reloadedRegistry']['infoCount']==0,out
        assert page.evaluate(HEADS)==out['afterHeads'],out
        assert not errors,errors
        assert hashlib.sha256(Path(INPUT_PET).read_bytes()).hexdigest()==original_hash
        out['originalUnchanged']=True
        return out
    finally:
        context.close()


def main():
    if not os.environ.get('PETZ_GAME_DIR'):raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')  # the fixture script reads its palette
    parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['worker','main'],default='worker');args=parser.parse_args()
    global INPUT_PET,ADOPTED,ARCHIVE,NAME;NAME=names()['maleCat'];INPUT_PET=str(ROOT/'local/runaway-input'/f'{NAME}.pet');ADOPTED=f'C:\\Petz\\Adopted Petz\\{NAME}.pet';ARCHIVE=f'C:\\Petz\\RunAway Petz\\{NAME}.pet'
    Path(INPUT_PET).parent.mkdir(parents=True,exist_ok=True)
    built=subprocess.run([str(ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'),str(ROOT/'tests/petz/native-runaway-save-fixture.mjs'),INPUT_PET],cwd=ROOT,check=True,capture_output=True,text=True)
    print(built.stdout.strip(),flush=True)
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser=playwright.chromium.launch(channel='msedge',headless=True)
            try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)),flush=True)
            finally:browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
