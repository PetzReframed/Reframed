"""The game's pointing hand over the game area, with real mouse input.

The original never draws its pointer: the cursor sprite's draw slot is a RET
(4baf80) and ShowCursor runs only in the screen saver. XCursor::ChangeCursorImage
(45f310) loads the cursor resource (frame + 1000 from the executable, or a
system cursor for -100..-95), makes it the main window's class cursor with
SetClassLong(GCL_HCURSOR) and, with the pointer inside the client rectangle,
also SetCursor. The main window procedure (PetzApp::DoWndProc) has no
WM_SETCURSOR case, so DefWindowProc shows the class cursor on every pointer move
over the client area, whether or not a button is pressed. Win32 popup menus have
their own arrow.

The page starts in the Adoption Center (PETZ_SKIP_PREGAME). The check moves the
real mouse over the game without pressing, then presses, drags, releases and
opens the Go To popup menu (Sprite_Adpt button 3), and requires at each point:
- over the game the pointer under the mouse (elementFromPoint, which is the
  game canvas) has the CSS cursor of the resource the native cursor last
  applied (Shell +53c), and at rest that resource is frame 0, the pointing hand,
  whose decoded pixels equal the original resource (/api/ui/cursor/0);
- over a popup menu row the arrow ("default");
- over the page toolbar no game cursor image.
Screenshots with the computed cursor image drawn at the pointer (headless
screenshots have no OS pointer) are saved in --out. --runtime main pins the
main-thread runtime; the default is the page's worker runtime."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native

SNAPSHOT = "()=>{const s=entryModule.applicationSession?.snapshot();return s?{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null}:{phase:null,tick:null,error:null};}"
# The cursor manager (66a338's XCursor at 663238): +120 last applied frame,
# +11c last emitted; Shell +53c the handle 45f310 last passed to SetCursor.
NATIVE = """R=>{const w=R.owners.world,s=w.getShlGlobals(),m=w.global663238,h=s.field53c;
 return{applied:m.field120,emitted:m.field11c,disabled:m.field4,point:[s.field2f8,s.field2fc],
  handle:h?(h.url?{css:`url(${JSON.stringify(h.url)}) ${h.hotspotX} ${h.hotspotY}, auto`,url:h.url,group:h.groupId,hotspot:[h.hotspotX,h.hotspotY]}:{css:h.cursor,system:h.systemId}):null};}"""
CLIENT = """R=>{const {world,windows}=R.owners,r=windows.clientElement(world.getShlGlobals().field540).getBoundingClientRect();return{left:r.left,top:r.top,width:r.width,height:r.height};}"""
BUTTON = """(R,C,G,[global,offset])=>{const {world,heap,windows}=R.owners,actor=world[global],shell=world.getShlGlobals(),b=heap.bytes(actor,offset,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();
 const [l,t,rt,bt]=[0,4,8,12].map(o=>d.getInt32(o,true));return{x:r.left+(l+rt)/2*r.width/client.clientWidth,y:r.top+(t+bt)/2*r.height/client.clientHeight};}"""
AT = """([x,y])=>{const e=document.elementFromPoint(x,y);if(!e)return null;const c=getComputedStyle(e).cursor;
 return{tag:e.tagName,cursor:c,popup:!!e.closest('[data-native-track-popup]'),role:e.getAttribute('role')??e.closest('[role]')?.getAttribute('role')??null};}"""
# Pixels of the cursor image the page itself loads from the CSS url, against the
# original resource the server decodes from the installed game.
PIXELS = """async([url,frame])=>{const load=async u=>{const b=await (await fetch(u)).blob(),i=await createImageBitmap(b),c=new OffscreenCanvas(i.width,i.height),x=c.getContext('2d');x.drawImage(i,0,0);return[i.width,i.height,[...x.getImageData(0,0,i.width,i.height).data]];};
 const [a,b]=await Promise.all([load(url),load('/api/ui/cursor/'+frame)]);return{size:[a[0],a[1]],equal:a[0]===b[0]&&a[1]===b[1]&&a[2].every((v,i)=>v===b[2][i]),opaque:a[2].filter((v,i)=>i%4===3&&v>0).length};}"""
# Evidence overlay: the computed cursor image at the pointer, removed after the shot.
OVERLAY = """([x,y,css])=>{const m=/^url\\("([^"]+)"\\) (\\d+) (\\d+)/.exec(css);if(!m)return false;const i=document.createElement('img');i.src=m[1];i.id='pointer-hand-evidence';
 Object.assign(i.style,{position:'fixed',left:(x-+m[2])+'px',top:(y-+m[3])+'px',width:'32px',height:'32px',pointerEvents:'none',zIndex:2147483647,imageRendering:'pixelated'});document.body.appendChild(i);return i.decode().then(()=>true);}"""


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")

        def state():
            s = page.evaluate(SNAPSHOT)
            if s['error'] or errors: raise RuntimeError(s['error'] or '\n'.join(errors))
            return s

        def ticks(n):
            target = (state()['tick'] or 0) + n; until = time.monotonic() + 240
            while (state()['tick'] or 0) < target:
                if time.monotonic() > until: raise AssertionError('ticks did not advance')
                page.wait_for_timeout(30)

        until = time.monotonic() + 300
        while not (state()['phase'] == 'playing' and (state()['tick'] or 0) >= 20):
            if time.monotonic() > until: raise AssertionError('game did not start')
            page.wait_for_timeout(100)
        worker = any(w.url.split('?')[0].endswith('/browser-native-application-worker.js') for w in page.workers)
        result = {'runtime': 'worker' if worker else 'main', 'steps': {}}
        assert result['runtime'] == runtime, result
        client = native(page, CLIENT)

        def observe(name, x, y, over_game=True, shot=True):
            """Waits (bounded) for the DOM cursor under the pointer to match the
            native handle, since the worker runtime reports native state asynchronously."""
            deadline = time.monotonic() + 20
            while True:
                n, dom = native(page, NATIVE), page.evaluate(AT, [x, y])
                if not over_game or (n['handle'] and dom and dom['cursor'] == n['handle']['css']): break
                if time.monotonic() > deadline: break
                page.wait_for_timeout(50)
            step = {'native': n, 'dom': dom}
            if shot:
                drawn = page.evaluate(OVERLAY, [x, y, dom['cursor']]) if dom else False
                page.screenshot(path=str(out / f'{runtime}-{name}.png'))
                page.evaluate("()=>document.getElementById('pointer-hand-evidence')?.remove()")
                step['screenshot'] = f'{runtime}-{name}.png' + ('' if drawn else ' (system cursor, nothing drawn)')
            result['steps'][name] = step
            return step

        x, y = client['left'] + client['width'] * 0.30, client['top'] + client['height'] * 0.80
        # Move in without any button: the hand must show before any press.
        page.mouse.move(client['left'] - 40, client['top'] + 20)
        page.mouse.move(x, y, steps=8); ticks(3)
        hover = observe('hover', x, y)
        assert hover['dom']['tag'] == 'CANVAS', hover
        assert hover['native']['applied'] == 0 and hover['native']['handle']['group'] == 1000, hover
        assert hover['dom']['cursor'] == hover['native']['handle']['css'], hover
        pixels = page.evaluate(PIXELS, [hover['native']['handle']['url'], 0])
        result['handPixels'] = pixels
        assert pixels['size'] == [32, 32] and pixels['equal'] and pixels['opaque'] > 0, pixels
        page.mouse.move(x + 30, y - 10, steps=4); ticks(3)
        moved = observe('hover-moved', x + 30, y - 10)
        assert moved['dom']['cursor'] == moved['native']['handle']['css'] and moved['native']['applied'] == 0, moved

        # Press, drag, release: every state shows the native cursor's current resource.
        page.mouse.down(); ticks(3)
        down = observe('pressed', x + 30, y - 10)
        assert down['dom']['cursor'] == down['native']['handle']['css'] and down['native']['handle'].get('url'), down
        page.mouse.move(x + 90, y - 30, steps=10); ticks(3)
        drag = observe('dragging', x + 90, y - 30)
        assert drag['dom']['cursor'] == drag['native']['handle']['css'], drag
        page.mouse.up(); ticks(6)
        up = observe('released', x + 90, y - 30)
        assert up['dom']['cursor'] == up['native']['handle']['css'] and up['native']['handle'].get('url'), up

        # Go To popup (TrackPopupMenu): its rows have the arrow, as Win32 menus do.
        goto = native(page, BUTTON, ['global66aacc', 0x3c90])
        page.mouse.move(goto['x'], goto['y'], steps=6); ticks(2)
        button = observe('over-goto-button', goto['x'], goto['y'])
        assert button['dom']['cursor'] == button['native']['handle']['css'], button
        page.mouse.down(); ticks(2); page.mouse.up()
        page.wait_for_selector('[data-native-track-popup=true] [role=menuitem]', timeout=60000)
        row = page.locator('[data-native-track-popup=true] [role=menuitem]').nth(1).bounding_box()
        rx, ry = row['x'] + row['width'] / 2, row['y'] + row['height'] / 2
        page.mouse.move(rx, ry, steps=6); page.wait_for_timeout(300)
        menu = observe('over-popup-menu', rx, ry, over_game=False)
        assert menu['dom']['popup'] and menu['dom']['cursor'] == 'default', menu
        page.keyboard.press('Escape')
        page.wait_for_selector('[data-native-track-popup=true]', state='detached', timeout=60000)
        page.mouse.move(x, y, steps=6); ticks(4)
        back = observe('back-over-game', x, y)
        assert back['dom']['tag'] == 'CANVAS' and back['dom']['cursor'] == back['native']['handle']['css'], back
        assert back['native']['handle'].get('url'), back

        # Outside the game area: the page keeps its own cursors.
        outside = page.evaluate("()=>{const r=document.querySelector('canvas')?.closest('main')?.getBoundingClientRect();return r?[r.left+4,r.top+4]:[4,4];}")
        page.mouse.move(*outside); page.wait_for_timeout(300)
        page_step = observe('outside-game', *outside, over_game=False)
        assert page_step['dom'] is None or 'url(' not in page_step['dom']['cursor'], page_step
        assert not errors, errors
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path('local/pointer-hand'))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
