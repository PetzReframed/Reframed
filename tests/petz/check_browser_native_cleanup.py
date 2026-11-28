"""Options > Cleanup on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center; the check travels to
the Family Room through the Adoption Center's Go To button and the original Go
To popup. With the Case inventory open (Case button 5 toggles it), it presses
several Case toy rows (4e17a0, inventory part 4e1952) and releases each toy in
the room with real mouse input, so the toys are live Family Room sprites. It
then opens Options in the original menu bar and checks Cleanup confirmation:
waiting, Cancel and Escape preserve the toys and Case rows; OK runs cleanup
(WM_COMMAND
0x4e2e -> 4046b0 -> Case +2ec CleanUpPlaypen(1) 4e2f70, NukeClot 4e6c20, Case
+2f0 DestroyAllToys 4e31a0) and requires every placed toy to leave the scene,
the Case rows to remain, and the game to keep running without errors.
The page runs in its default worker runtime; --runtime main pins the
main-thread runtime instead."""
import argparse, json, re, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, BUTTON, travel

# Candidate Case rows, in order of preference; the check uses the visible ones.
TOYS = ['Water Spray Bottle', 'Tennis Ball', 'Jingle Ball', 'Auto-Rolling Ball', 'Music Box', 'Rubber Star Ball', 'Yarn Ball', 'Chewy Sneaker']
CASE = """R=>{const {world,heap}=R.owners,s=world.global66ab54.execution,text=b=>String.fromCharCode(...b.slice(0,b.indexOf(0)));
 const rows=Array.from({length:s.field3dcc},(_,i)=>text(heap.bytes(s.field3dc8,i*0x430+0x202,260)));
 return{size:s.field3c60,rows,first:Math.imul(s.field3dfc,s.field3de4),visible:s.field3e10};}"""
# Page point of a native client point, as the Go To check converts button rectangles.
POINT = """(R,C,G,[x,y])=>{const {world,windows}=R.owners,client=windows.clientElement(world.getShlGlobals().field540),r=client.getBoundingClientRect();
 return{x:r.left+x*r.width/client.clientWidth,y:r.top+y*r.height/client.clientHeight,width:client.clientWidth,height:client.clientHeight};}"""
CELL = """(R,C,G,index)=>{const {world,heap}=R.owners,s=world.global66ab54.execution,b=heap.bytes(s.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);
 return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];}"""
# Every toy the Area holds directly, with the slots CleanUpPlaypen reads.
ROOM = """R=>{const {world,heap}=R.owners,area=world.global66a820,n=area.field114,out=[];
 for(let i=0;i<n;i++){const a=heap.readPointer(area.field110,i*4);if(!a)continue;const s=a.execution,t=s.field0;if(!t?.module)continue;
  out.push({name:t.module.container,caseable:s.flag365d,order:s.field3b98,saveable:s.flag366a,type:s.field3acc});}return out;}"""
ACTORS = "R=>{const m=R.owners.manager;return m.actors.slice(0,m.actorCount).filter(Boolean).length;}"
# Remembers the toys a row press adds, by module container, in this context's global.
MARK = """(R,C,G)=>{const m=R.owners.manager;G.cleanupBefore=new Set(m.actors.slice(0,m.actorCount));return true;}"""
ADDED = """(R,C,G,name)=>{const m=R.owners.manager,added=m.actors.slice(0,m.actorCount).filter(a=>a&&!G.cleanupBefore.has(a)&&a.execution?.field0?.module?.container==='Toyz/'+name+'.toy');
 if(added.length)(G.cleanupToys??=[]).push(...added.map(actor=>({actor,name})));return added.length;}"""
# A deleted toy's storage is freed, so only live toys are read.
TOY_STATE = """(R,C,G)=>{const {world,manager}=R.owners,live=new Set(manager.actors.slice(0,manager.actorCount)),area=world.global66a820,c=world.global66ab54.execution;
 return(G.cleanupToys??[]).map(({actor,name})=>{if(!live.has(actor))return{name,live:false};const s=actor.execution;
  return{name,live:true,deleted:s.flag1c8,host:s.field3b64===area?'area':s.field3b64===c.field3430?'case':s.field3b64?'other':null,caseable:s.flag365d,order:s.field3b98};});}"""


def cleanup_confirmation(page):
    """Inspect only the Cleanup confirmation; never accept an unrelated dialog."""
    dialog=page.get_by_role('alertdialog',name='Cleanup',exact=True)
    dialog.wait_for(state='visible',timeout=60000)
    assert dialog.get_by_role('button',name='OK',exact=True).count()==1
    assert dialog.get_by_role('button',name='Cancel',exact=True).count()==1
    return dialog


def confirm_cleanup(page):
    dialog=cleanup_confirmation(page)
    dialog.get_by_role('button',name='OK',exact=True).click()
    dialog.wait_for(state='detached',timeout=60000)


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait_ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main'}
        out['toFamilyRoom'] = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room'); out['toFamilyRoom'].pop('rows')
        case = native(page, CASE)
        if case['size'] != 1:
            # Case button 5 (0x3c74 + 5*16) opens the inventory (SetSize 1).
            point = native(page, BUTTON, ['global66ab54', 0x3cc4])
            page.mouse.move(point['x'], point['y']); page.mouse.down(); wait_ticks(2); page.mouse.up(); wait_ticks(10)
            case = native(page, CASE)
        assert case['size'] == 1, case
        out['caseRows'] = len(case['rows']); rows_before = case['rows']
        placed = []
        for name in TOYS:
            path = '\\Resource\\Toyz\\' + name + '.toy'
            if path not in case['rows']: continue
            index = case['rows'].index(path) - case['first']
            if not 0 <= index < case['visible']: continue
            native(page, MARK)
            x, y = native(page, CELL, index)
            point = native(page, POINT, [x, y])
            page.mouse.move(point['x'], point['y']); page.mouse.down(); wait_ticks(3)
            if not native(page, ADDED, name):
                page.mouse.up(); wait_ticks(15); continue
            # Carry the toy into the room and release it there.
            drop = native(page, POINT, [point['width'] * (0.25 + 0.15 * len(placed)), point['height'] * 0.45])
            page.mouse.move(drop['x'], drop['y'], steps=8); wait_ticks(3); page.mouse.up(); wait_ticks(15)
            placed.append(name)
            if len(placed) == 4: break
        assert len(placed) >= 2, {'placed': placed, 'rows': case['rows'], 'first': case['first'], 'visible': case['visible']}
        wait_ticks(40)
        out['placed'] = placed
        out['before'] = native(page, TOY_STATE)
        assert all(t['live'] and not t['deleted'] for t in out['before']), out['before']
        out['actorsBefore'] = native(page, ACTORS)
        out['roomBefore'] = native(page, ROOM)
        page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
        out['optionsMenu'] = page.get_by_role('menu').all_text_contents()
        def unchanged():
            state=native(page,TOY_STATE)
            assert state==out['before'],state
            assert native(page,CASE)['rows']==rows_before
            return state

        out['confirmation']={}
        for dismissal in ('Cancel','Escape','Enter'):
            if dismissal!='Cancel':
                page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click()
            page.get_by_role('menuitem',name=re.compile(r'^Clean',re.I)).click()
            dialog=cleanup_confirmation(page)
            poll("()=>document.activeElement?.textContent==='Cancel'")
            out['confirmation'][dismissal]={'pending':unchanged()}
            # Keep the prompt open across page frames without relying on suspended native ticks.
            page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
            unchanged()
            if dismissal=='Cancel':dialog.get_by_role('button',name='Cancel',exact=True).click()
            else:page.keyboard.press(dismissal)
            dialog.wait_for(state='detached');wait_ticks(5)
            out['confirmation'][dismissal]['after']=unchanged()
        page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click()
        page.get_by_role('menuitem',name=re.compile(r'^Clean',re.I)).click()
        cleanup_confirmation(page);out['confirmation']['OK']={'pending':unchanged()}
        start = tick()
        confirm_cleanup(page)
        wait_ticks(20)
        out['after'] = native(page, TOY_STATE)
        out['actorsAfter'] = native(page, ACTORS)
        after = native(page, CASE)['rows']
        out['caseRowsAfter'] = len(after)
        out['rowsAdded'] = after[out['caseRows']:]
        out['roomAfter'] = native(page, ROOM)
        out['area'] = native(page, AREA)
        out['ticksAfterCleanup'] = tick() - start
        assert all(not t['live'] for t in out['after']), out
        # Case Host +14 keeps the earlier rows and adds a row only for a toy that was in the room.
        assert native(page, CASE)['rows'][:out['caseRows']] == rows_before, out
        room = {'\\Resource\\' + t['name'].replace('/', '\\') for t in out['roomBefore']}
        assert all(row in room for row in out['rowsAdded']), out
        assert out['area'] == 'Family Room' and out['ticksAfterCleanup'] >= 20, out
        assert not errors and not page.evaluate(SNAPSHOT)['error'], errors
        from tests.petz.check_browser_native_snow_decoration import close_observed
        close_observed(page,poll,lambda value:out.update(closed=value))
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
