"""The Beach's empty shells go into the Case and show there; the Hermit Crab is refused.

Reported case: an empty Hermit Crab shell did not show in the Case. The blank
Case slot was a Hermit Crab row: Sprite_Crab (497730) loads no _Away strip, so its row has
no picture, and the original faults when the crab is in the Case (petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md). The port
now refuses the crab as the Case refuses its other non-caseable toys; the four empty shells
(Sprite_Shel: Green, Purple, Red and White Shell) still go in and draw their AwayA frame.

Real input on the production page, empty roster, isolated storage. Two documented Beach
test hooks (petz/testing/rooms-general.md, "Scene module travel") make InitTempAlpo's draws deterministic:
acceptNativeBeachCrabDraw (the 30% crab draw is still made) and forceNativeBeachThemedToy
(its third toy is a White Shell). Cheat Options "Unlock supported toys" gives the other
shells' rows. One native write, standing in for a save made before the fix: the Hermit
Crab's catalog row is appended to the Case list (addLoadInfo, as the cheat used to). Then:
- the crab on the sand is dropped on the open Case and stays on the Beach;
- each shell is dropped on the Case, leaves the room and its row shows pixels;
- the old crab row still puts a crab on the cursor; dropped on the Case it stays out;
- Options > Cleanup does not put the crab in the Case;
- after a reload the shell rows still draw and come out, and the old crab row still works.
Default worker runtime; --runtime main runs the same input on the main thread.
"""
import argparse, base64, json, re, threading, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_cleanup import confirm_cleanup
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, menu, unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local/hermit-crab-case'
SHELLS = ['Green Shell', 'Purple Shell', 'Red Shell', 'White Shell']
CRAB = 'Hermit Crab'
STATE = r"""async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;
 const c=w.global66ab54,s=c.execution,text=x=>String.fromCharCode(...x).split('\0')[0],all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const toy=a=>{const t=a.execution;return{token:tok(a),module:t.field0?.module?.container??null,rect:[t.field140,t.field144,t.field148,t.field14c],inArea:tok(t.field3b64)===tok(w.global66a820),inCase:tok(t.field3b64)===tok(s.field3430),held:tok(t.field3c38)===tok(w.global66a338)};};
 return{tick:sh.field368,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  case:{open:s.field3c60,rows:Array.from({length:s.field3dcc},(_,i)=>text(nativeLoadInfoRows(s.field3dc8)[i].field202).split('\\').pop()),grid:[0,4,8,12].map(o=>s['field'+(0x3de8+o).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c]},
  beachCrab:(()=>{try{return w.global66a820.fieldca4?tok(w.global66a820.fieldca4):0;}catch(e){if(/freed/.test(e.message))return'freed';return null;}})(), //null outside the Beach
  toys:all.filter(a=>/Toyz\/(Green|Purple|Red|White) Shell\.toy|Toyz\/Hermit Crab\.toy/.test(a.execution.field0?.module?.container??'')).map(toy)};}"""
# The visible Case cells with their row names, the row strip's frame count and blank timer.
CELLS = r"""async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const{world:w,heap:h}=R.owners,s=w.global66ab54.execution,text=x=>String.fromCharCode(...x).split('\0')[0],out=[];
 for(let i=0;i<s.field3e10;i++){const index=s.field3dfc*s.field3de4+i;if(index>=s.field3dcc)break;const d=new DataView(h.bytes(s.field3e0c,i*16,16).buffer,h.bytes(s.field3e0c,i*16,16).byteOffset,16),image=h.readPointer(s.field3dd4,index*4);
  out.push({name:text(nativeLoadInfoRows(s.field3dc8)[index].field202).split('\\').pop(),cell:[0,4,8,12].map(o=>d.getInt32(o,true)),frames:image?image.fieldc:0,timer:new DataView(h.bytes(s.field3e24,i*4,4).buffer,h.bytes(s.field3e24,i*4,4).byteOffset,4).getInt32(0,true)});}
 return out;}"""
# Stand-in for a save made before the fix: the crab's catalog row appended to the Case list.
OLD_ROW = r"""async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{createNativeCaseHostAdd}=await import('/petz/native-case-host-add.js'),{createNativeActorStorage}=await import('/petz/native-actor-storage.js');
 const{world:w,heap:h}=R.owners,v=w.global66ab54,actor=createNativeActorStorage(h,h.owner(v),'alpo'),rows=nativeLoadInfoRows(w.global66a348),text=x=>String.fromCharCode(...x).split('\0')[0].toLowerCase();
 for(let i=0;i<(w.global66a34c|0);i++){const r=rows[i];if(r.field308===0&&text(r.field202).endsWith('\\hermit crab.toy')){createNativeCaseHostAdd(w).addLoadInfo(actor,r);return true;}}return false;}"""
# Drawn pixels of a Case cell: the shelf background is made of horizontal bands, so within each
# pixel row (3-pixel side margins left out for the shelf walls) a pixel more than 24 away in
# any channel from the row's median colour belongs to a picture. An empty cell gives 0.
DRAWN = r"""async b64=>{const bmp=await createImageBitmap(new Blob([Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0))],{type:'image/png'})),c=new OffscreenCanvas(bmp.width,bmp.height),x=c.getContext('2d');x.drawImage(bmp,0,0);
 const{data:d,width:w,height:h}=x.getImageData(0,0,bmp.width,bmp.height);let drawn=0;
 for(let y=0;y<h;y++){const row=[];for(let i=3;i<w-3;i++)row.push((y*w+i)*4);const med=[0,1,2].map(k=>row.map(o=>d[o+k]).sort((a,b)=>a-b)[row.length>>1]);
  for(const o of row)if(Math.max(Math.abs(d[o]-med[0]),Math.abs(d[o+1]-med[1]),Math.abs(d[o+2]-med[2]))>24)drawn++;}
 return{width:w,height:h,drawn};}"""


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime}
    OUT.mkdir(parents=True, exist_ok=True)
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        state = lambda: native(page, STATE)
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=600)
        progress = lambda label, **data: print(json.dumps({'stage': label, 'runtime': runtime, **data}), flush=True)

        def move(x, y, steps=8):
            t = state()['transform']
            page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps)
            wait(2)

        def case_row(filename):
            row = native(page, CASE_ROW, filename)
            for _ in range(12):
                if row:
                    return row
                nav = native(page, NAV, filename)
                assert nav['index'] >= 0, nav
                move(*centre(nav['knob'])); page.mouse.down(); wait(3)
                for _ in range(6):
                    nav = native(page, NAV, filename); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                    desired = nav['start'] + (nav['end'] - nav['start']) * target / nav['max']; current = centre(nav['knob'])[0]
                    move(max(current - 30, min(current + 30, desired)), centre(nav['knob'])[1], 1); wait(5)
                    if native(page, CASE_ROW, filename):
                        break
                page.mouse.up(); wait(5); row = native(page, CASE_ROW, filename)
            raise AssertionError({'case': native(page, NAV, filename)})

        def toys(name):
            return [t for t in state()['toys'] if t['module'] == f'Toyz/{name}.toy']

        def shot(cell):
            t = state()['transform']; l, top, r, b = cell
            return page.screenshot(clip={'x': t['left'] + l * t['sx'], 'y': t['top'] + top * t['sy'], 'width': (r - l) * t['sx'], 'height': (b - top) * t['sy']})

        def out_of_case(name, x, y):
            before = {t['token'] for t in toys(name)}
            row = case_row(name + '.toy'); move(row['x'], row['y']); page.mouse.down(); wait(3)
            held = [t for t in toys(name) if t['token'] not in before and t['held']]
            assert len(held) == 1, {'name': name, 'toys': toys(name)}
            move(x, y, 12); page.mouse.up(); wait(12)
            placed = [t for t in toys(name) if t['token'] == held[0]['token']]
            assert placed and placed[0]['inArea'] and not placed[0]['held'], placed
            return placed[0]['token']

        def onto_case(token):
            # Pick the toy up from the room and release it over the open inventory grid.
            live = [t for t in state()['toys'] if t['token'] == token]
            assert live and live[0]['inArea'], live
            for _ in range(10):
                # A walking crab cannot be grabbed; the cursor on it sends it into its shell first.
                move(*centre(live[0]['rect']), 4); page.mouse.down(); wait(2)
                live = [t for t in state()['toys'] if t['token'] == token]
                if live and live[0]['held']:
                    break
                page.mouse.up(); wait(6)
                live = [t for t in state()['toys'] if t['token'] == token]
            assert live and live[0]['held'], live
            grid = state()['case']['grid']
            move(*centre(grid), 12); wait(2); page.mouse.up(); wait(15)
            return [t for t in state()['toys'] if t['token'] == token]

        def pixels(name, tag):
            # Scroll the row into view, let any take-out blank timer run out, then read the cell.
            case_row(name + '.toy'); wait(30)
            cell = next(c for c in native(page, CELLS) if c['name'] == name + '.toy')
            png = shot(cell['cell'])
            (OUT / f'{runtime}-{tag}-{name.replace(" ", "-")}.png').write_bytes(png)
            return {**cell, **page.evaluate(DRAWN, base64.b64encode(png).decode())}

        def round_trip(name, x, y, tag):
            # Out onto the floor, back onto the Case: a shell goes in and its row shows its picture.
            token = out_of_case(name, x, y)
            after = onto_case(token)
            assert not any(t['inArea'] for t in after), {'name': name, 'after': after}
            cell = pixels(name, tag); progress('shell', tag=tag, name=name, cell=cell)
            assert cell['frames'] > 0 and cell['drawn'] >= 30, (name, cell)
            return cell

        # The Beach, with its crab draw accepted and a White Shell as its third toy.
        def go(destination):
            current = native(page, AREA)
            travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4, destination)
        covered = lambda a, b: b[0] <= centre(a)[0] < b[2] and b[1] <= centre(a)[1] < b[3]
        for visit in range(4):
            # Toys land at random points; a shell whose centre is under the open Case cannot be picked up, so visit again.
            if visit:
                go('Family Room')
            native(page, "R=>{R.owners.world.acceptNativeBeachCrabDraw=true;R.owners.world.forceNativeBeachThemedToy='White Shell';return true;}")
            go('Beach')
            native(page, "R=>{delete R.owners.world.acceptNativeBeachCrabDraw;delete R.owners.world.forceNativeBeachThemedToy;return true;}")
            wait(20); s = state()
            if not any(covered(t['rect'], s['case']['rect']) for t in s['toys'] if t['module'] != f'Toyz/{CRAB}.toy'):
                break
        result['beachVisits'] = visit + 1
        # A crab under the Case walks out once its 300..2299-tick rest ends.
        for _ in range(200):
            crabs = [t for t in s['toys'] if t['token'] == s['beachCrab']]
            if not crabs or not covered(crabs[0]['rect'], s['case']['rect']):
                break
            wait(25); s = state()
        assert s['case']['open'] == 1, s['case']
        rows0 = s['case']['rows']; crab = s['beachCrab']; shell = [t for t in s['toys'] if t['module'] == 'Toyz/White Shell.toy']
        assert crab and any(t['token'] == crab and t['inArea'] for t in s['toys']), s
        assert shell and shell[0]['inArea'], s  # a second one when InitTempAlpo's 30% shell draw is also white
        assert CRAB + '.toy' not in rows0 and 'White Shell.toy' not in rows0, rows0
        progress('beach', rows=len(rows0))

        # The live Beach crab dropped on the Case stays on the sand; no row is added.
        after = onto_case(crab); s = state()
        result['beachCrab'] = {'after': after, 'rows': len(s['case']['rows'])}
        assert after and after[0]['inArea'] and not after[0]['held'], after
        assert s['case']['rows'] == rows0 and s['beachCrab'] == crab, s
        progress('beach-crab-refused', crab=after[0])

        # The washed-up White Shell goes in, gains its row and draws there.
        after = onto_case(shell[0]['token']); s = state()
        assert not any(t['inArea'] for t in after), after
        assert s['case']['rows'] == rows0 + ['White Shell.toy'], s['case']['rows']
        progress('white-shell-in')

        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy); unlock_supported_toys(panel); poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        rows1 = state()['case']['rows']
        assert all(n + '.toy' in rows1 for n in SHELLS), rows1
        assert CRAB + '.toy' not in rows1, 'Unlock supported toys must not list the Hermit Crab'

        # A crab row from a save made before the fix: it still comes out, but cannot go back in.
        # Its cell shows nothing: its row strip has no frames.
        assert native(page, OLD_ROW)
        rows2 = state()['case']['rows']; assert rows2[-1] == CRAB + '.toy', rows2
        token = out_of_case(CRAB, 700, 600)
        after = onto_case(token)
        assert after and after[0]['inArea'] and not after[0]['held'], after
        assert state()['case']['rows'] == rows2, state()['case']['rows']
        empty = pixels(CRAB, 'before-reload'); assert empty['frames'] == 0 and empty['drawn'] < 10, empty
        result['oldRowCrab'] = empty
        progress('old-row-crab-refused', cell=empty)
        page.screenshot(path=str(OUT / f'{runtime}-case.png'))

        # Each shell comes out, goes back in, and its row shows its picture.
        result['shells'] = {name: round_trip(name, 300 + i * 120, 560, 'before-reload') for i, name in enumerate(SHELLS)}
        assert state()['case']['rows'].count('White Shell.toy') == 1 and state()['case']['rows'] == rows2
        page.screenshot(path=str(OUT / f'{runtime}-case-shells.png'))

        # Options > Cleanup: the crab is not put into the Case.
        page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
        page.get_by_role('menuitem', name=re.compile(r'^Clean', re.I)).click(); confirm_cleanup(page); wait(40)
        s = state(); crabs = [t for t in s['toys'] if t['module'] == f'Toyz/{CRAB}.toy']
        result['cleanup'] = {'crabs': crabs, 'rows': len(s['case']['rows'])}
        assert not any(t['inCase'] for t in crabs) and s['case']['rows'] == rows2, result['cleanup']
        progress('cleanup', **result['cleanup'])
        assert not errors, errors

        # Reload: the Case list persists; the shells still draw and come out; the crab row still works.
        wait(20)
        page.reload(); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}", timeout=600)
        rows3 = state()['case']['rows']
        assert all(n + '.toy' in rows3 for n in SHELLS) and CRAB + '.toy' in rows3, rows3
        result['reloadArea'] = native(page, AREA)
        if result['reloadArea'] != 'Family Room':
            go('Family Room')  # away from the Beach's walking crabs, which can cover the Case's scroll knob
        result['reload'] = {name: round_trip(name, 300 + i * 120, 560, 'after-reload') for i, name in enumerate(SHELLS)}
        empty = pixels(CRAB, 'after-reload'); assert empty['frames'] == 0 and empty['drawn'] < 10, empty
        result['reload'][CRAB] = {'cell': empty, 'out': out_of_case(CRAB, 700, 600)}
        page.screenshot(path=str(OUT / f'{runtime}-after-reload.png'))
        wait(20); assert not errors, errors
        print(json.dumps({'stage': 'case-shells-crab-accepted', 'result': result}), flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage': 'case-shells-crab-failure', 'runtime': runtime, 'snapshot': page.evaluate(SNAPSHOT), 'state': native(page, STATE), 'result': result, 'traceback': traceback.format_exc()}), flush=True)
                page.screenshot(path=str(OUT / f'{runtime}-failure.png'))
            except Exception as error:
                print('Diagnostic failure: ' + str(error), flush=True)
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
