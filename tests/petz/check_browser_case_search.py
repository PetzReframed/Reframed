"""The open Case inventory's name search (port addition, browser-case-search.js).

Port addition: a search for the open Case that shows only the rows whose toy
name contains the text (ignoring case); it clears each time the Case closes and is never
saved. Owner redesign (same day): a magnifier button in the Case's own button style opens
a search field just above the Case (below it when the Case is at the top of the game area),
as wide as the shelves. Real input on the production page, empty
roster, isolated storage: Go To the Family Room and Cheat Options "Unlock supported toys", then
- the button shows in the open Case, in line with the Go To row in the yellow right margin,
  inside the Case and over none of its controls (Go To, its arrows, Pick a Pet, the door
  picture, the shelves, the slider), drawn in the Case's picture with the drawn Go To
  button's fill and edge colours (its page button draws nothing); the field is hidden;
- clicking the button shows the field above the Case, over none of it, with the keyboard;
- typing a name (the keys go to the field, not the game) shows only matching rows; the
  Case's stored rows, their order and its Case ListSize are unchanged;
- pressing a shown cell puts exactly that row's toy on the cursor, and it goes back in;
- the wheel scrolls within the filtered rows, not the Case's own scroll row;
- Escape empties and hides the field and gives the keys back to the game; so does the
  field's clear button, and so does the magnifier button while the field shows (it toggles);
  a click elsewhere keeps a field with text (and its filter), and an
  emptied field hides when a click elsewhere takes the keyboard;
- closing the Case (its size button) hides the button and empties and hides the field;
  reopening shows the button, no field and every row;
- while the Case is dragged by its handle, in every presented frame (sampled after each
  animation frame: the drawn Case found in the visible canvas by its Go To pixels) the
  button keeps its place on the drawn Case within 1 pixel (it once trailed);
- dragged to the top of the game area, the open field shows just below the Case;
- Go To the Adoption Center (no Case) with the field open and text typed: no button and no
  field show and the filter is cleared; back in the Family Room no stale filter remains;
- PETZ_UI_HIDDEN=case.search and PETZ_UI_DISABLED=case.search both show no button and no
  search (a disabled search is not shown).
Screenshots of the closed and filtered states go to local/case-search-look/.
Default worker runtime; --runtime main runs the same input on the main thread. --fps sets
PETZ_FPS (default 60, so the worker runtime presents in-between frames)."""
import argparse, json, os, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, menu
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_kitchen_cabinet_door import decode_png

OUT = 'local/case-search-look'
STATE = r"""async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const{world:w,heap:h,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();
 const a=w.global66ab54,s=a.execution,t=x=>String.fromCharCode(...x.subarray(0,x.indexOf(0))),rows=Array.from({length:s.field3dcc},(_,i)=>nativeLoadInfoRows(s.field3dc8)[i]);
 const cells=Array.from({length:s.field3e10},(_,i)=>{const d=new DataView(h.bytes(s.field3e0c,i*16,16).buffer,h.bytes(s.field3e0c,i*16,16).byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];});
 const search=w.nativeCaseSearch,view=search?search.view(a):null,row=view?view.row:s.field3de4,count=view?view.count:s.field3dcc,shown=cells.map((_,i)=>{const k=Math.imul(row,s.field3dfc)+i;return k<count?(view?view.rows[k]:k):-1;});
 const cursor=w.getCursorSprite(),m=R.owners.manager,held=m.actors.slice(0,m.actorCount).filter(x=>x&&x!==a&&x.execution?.field3c38===cursor).map(x=>t(h.bytes(x,0x3896,260)));
 const rect=o=>{const k=h.bytes(a,o,16),d=new DataView(k.buffer,k.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));};
 const door=s.field3dc4?.execution,controls=Array.from({length:10},(_,i)=>s['flag'+(0x3e30+i).toString(16)]===1?rect(0x3c74+i*16):null).filter(Boolean);
 return{tick:sh.field368,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},open:s.field3c60,
  names:rows.map(r=>t(r.field102)),paths:rows.map(r=>t(r.field202)),caseRow:s.field3de4,caseRange:s.field3e40,caseKnob:s.field3e44,knob:rect(0x3ce4),
  rect:[s.field140,s.field144,s.field148,s.field14c],grid:[s.field3de8,s.field3dec,s.field3df0,s.field3df4],cells,shown,held,camera:rect(0x3c94),goTo:rect(0x3ca4),controls,door:Number.isInteger(door?.field140)?[door.field140,door.field144,door.field148,door.field14c]:null,
  search:search===undefined?null:{text:search.text(),view:view&&{row:view.row,range:view.range,count:view.count,rows:[...view.rows]}},sizeButton:rect(0x3cc4)};}"""
LIST_SIZE = r"""async R=>{const{createNativeOptionStorage}=await import('/petz/native-option-storage.js');const{world:w,heap:h}=R.owners,raw=h.registerStackStorage(new Uint8Array(4));try{createNativeOptionStorage(w).read(w.global6658d0,'Case ListSize',raw,4,3,0);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}finally{h.releaseStackStorage(raw);}}"""
UI = """()=>{const root=document.querySelector('[data-case-search=true]');if(!root)return null;const button=root.querySelector('[data-case-search-button=true]'),field=root.querySelector('[data-case-search-field=true]'),edit=field.querySelector('input'),clear=field.querySelector('[data-case-search-clear=true]');
 const box=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];},c=getComputedStyle(button),f=getComputedStyle(edit);
 return{hidden:root.hidden,button:{rect:box(button),disabled:button.disabled,control:button.dataset.uiControl,background:c.backgroundColor,top:c.borderTopWidth,left:c.borderLeftWidth,right:c.borderRightWidth,bottom:c.borderBottomWidth},
  field:{hidden:field.hidden,shown:field.getClientRects().length>0,rect:box(edit),value:edit.value,focused:document.activeElement===edit,background:f.backgroundColor,color:f.color,clear:clear.getClientRects().length>0}};}"""
# A sampler of presented frames: after each animation frame (a task posted from it runs after that
# frame's rendering) it finds the drawn Case in the visible client canvas by a 24x12 patch of its Go To
# button and reads the search button's place, both in canvas pixels.
SYNC_START = r"""go=>{const root=document.querySelector('[data-case-search=true]'),button=root.querySelector('[data-case-search-button=true]'),host=root.parentElement,canvas=[...host.querySelectorAll('canvas')].find(c=>c.offsetWidth>0),ctx=canvas.getContext('2d'),W=24,H=12;
 const tx=go[0]+2,ty=go[1]+4,tpl=ctx.getImageData(tx,ty,W,H).data;
 const place=()=>{const b=button.getBoundingClientRect(),c=canvas.getBoundingClientRect(),k=canvas.width/c.width;return[(b.left-c.left)*k,(b.top-c.top)*k];};
 const [bx,by]=place(),rel=[bx-tx,by-ty],samples=[];let px=tx,py=ty,running=true;
 const find=()=>{const R=48,x0=Math.max(0,px-R),y0=Math.max(0,py-R),w=Math.min(canvas.width,px+R+W)-x0,h=Math.min(canvas.height,py+R+H)-y0,d=ctx.getImageData(x0,y0,w,h).data;
  for(let y=0;y+H<=h;y++)for(let x=0;x+W<=w;x++){let ok=true;for(let j=0;j<H&&ok;j++)for(let i=0;i<W;i++){const a=((y+j)*w+x+i)*4,b=(j*W+i)*4;if(d[a]!==tpl[b]||d[a+1]!==tpl[b+1]||d[a+2]!==tpl[b+2]){ok=false;break;}}if(ok)return[x0+x,y0+y];}return null;};
 const channel=new MessageChannel();channel.port1.onmessage=()=>{const at=find();samples.push({at,button:place(),hidden:root.hidden});if(at){px=at[0];py=at[1];}if(running)requestAnimationFrame(()=>channel.port2.postMessage(0));};
 requestAnimationFrame(()=>channel.port2.postMessage(0));
 window.caseSync={stop(){running=false;return{rel,samples};}};}"""
GAME_FOCUSED = "()=>document.activeElement?.closest?.('[data-native-window-class]')!==null"


def run(browser, origin, runtime, config):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime, 'config': config}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        state = lambda: native(page, STATE)
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=600)
        ui = lambda: page.evaluate(UI)
        progress = lambda label, **data: print(json.dumps({'stage': label, 'runtime': runtime, 'config': config, **data}), flush=True)
        button = page.locator('[data-case-search-button=true]')
        edit = page.locator('[data-case-search-field=true] input')

        def to(x, y, steps=4):
            t = state()['transform']
            page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps)
            wait(2)

        def click(x, y):
            to(x, y); page.mouse.down(); wait(3); page.mouse.up(); wait(6)

        def screen(s, r):
            """A client rectangle [left, top, right, bottom] in page pixels."""
            t = s['transform']
            return [t['left'] + r[0] * t['sx'], t['top'] + r[1] * t['sy'], t['left'] + r[2] * t['sx'], t['top'] + r[3] * t['sy']]

        def field_rect(s):
            """The field: from 2 pixels left of the grid to 3 pixels left of its right edge, 23 pixels
            high, 2 pixels above the Case's bounds (its handle included), or 2 below them without room."""
            g, r = s['grid'], s['rect']; y = r[1] - 25 if r[1] - 25 >= 0 else r[3] + 2
            return [g[0] - 2, y, g[2] - 3, y + 23]

        def search_box(s):
            left, camera = s['grid'][2] + 4, s['camera']
            return [left, camera[1], left + camera[2] - camera[0], camera[3]]

        def placed(s, u):
            # The search button matches the camera cell. The field clears the Case.
            want_button = screen(s, search_box(s))
            assert all(abs(a - b) <= 0.5 for a, b in zip(u['button']['rect'], want_button)), (u['button']['rect'], want_button)
            if u['field']['shown']:
                f, r = field_rect(s), s['rect']; want_field = screen(s, f)
                assert all(abs(a - b) <= 0.5 for a, b in zip(u['field']['rect'], want_field)), (u['field']['rect'], want_field)
                assert f[3] <= r[1] or f[1] >= r[3], (f, r)

        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        wait(20)
        assert native(page, AREA) == 'Family Room'
        if config != 'default':
            s = state(); assert s['open'] == 1, s; wait(4)
            u = ui()
            # Hidden or disabled: no button, no field and no search view.
            assert u is None and s['search'] is None, (u, s['search'])
            result['ui'] = u; assert not errors, errors
            print(json.dumps(result), flush=True)
            return result
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy); panel.get_by_role('tab', name='Toys', exact=True).click(); panel.get_by_role('button', name='Unlock Supported Toys', exact=True).click(); poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        wait(10)
        s = state(); assert s['open'] == 1 and len(s['paths']) > 40, s['open']
        paths, stored = s['paths'], native(page, LIST_SIZE)

        # The button: in the open Case, in line with the Go To row, over none of the Case's
        # controls, coloured as the drawn Go To button; the field is hidden.
        u = ui()
        assert u and not u['hidden'] and not u['button']['disabled'] and not u['field']['shown'] and u['field']['value'] == '', u
        placed(s, u)
        g, r, b = s['grid'], s['rect'], search_box(s)
        assert r[0] <= b[0] and b[2] <= r[2] and r[1] <= b[1] and b[3] <= r[3], (b, r)
        overlap = lambda p, q: p[0] < q[2] and q[0] < p[2] and p[1] < q[3] and q[1] < p[3]
        shelves = [g[0] - 2, g[1] - 6, g[2] - 3, g[3]]
        for other in s['controls'] + [shelves] + ([s['door']] if s['door'] else []):
            assert not overlap(b, other), (b, other)
        assert (b[2] - b[0], b[3] - b[1]) == (22, 24), b
        # The page button draws nothing: the magnifier is part of the Case's picture (browser-case-controls.js), whose
        # pixels the screenshot below compares with the drawn Go To button's.
        assert (u['button']['background'], u['button']['top'], u['button']['left'], u['button']['right'], u['button']['bottom']) == ('rgba(0, 0, 0, 0)', '0px', '0px', '0px', '0px'), u['button']
        page.mouse.move(5, 5); os.makedirs(OUT, exist_ok=True)
        page.screenshot(path=f'{OUT}/closed-{runtime}.png')
        case = screen(s, r); pixels = decode_png(page.screenshot(clip={'x': case[0], 'y': case[1], 'width': case[2] - case[0], 'height': case[3] - case[1]}))
        at = lambda x, y: pixels[round((y - r[1]) * s['transform']['sy'])][round((x - r[0]) * s['transform']['sx'])]
        go = s['goTo']
        drawn = {'fill': at(go[0] + 2, go[3] - 3), 'edge': at(go[0] + 8, go[1])}
        ours = {'fill': at(b[0] + 2, b[3] - 2), 'edge': at(b[0] + 8, b[1]), 'side': at(b[0], b[1] + 12)}
        near = lambda p, q: all(abs(x - y) <= 3 for x, y in zip(p, q))
        assert drawn['fill'] == ours['fill'] and near(drawn['edge'], ours['edge']) and near(drawn['edge'], ours['side']), (drawn, ours)
        result['button'] = {'rect': b, 'goTo': go, 'drawn': drawn, 'ours': ours}; progress('button', **result['button'])

        # Windows can request a context menu on the newly opened popup at release.
        # Exercise that order even where the browser sends contextmenu on press.
        def choose(key, checked):
            choice = page.locator(f'[data-case-option="{key}"]')
            assert choice.get_attribute('aria-checked') == checked
            assert choice.evaluate("""row => !row.dispatchEvent(new MouseEvent('contextmenu',
                {button: 2, bubbles: true, cancelable: true}))""")
            choice.click()

        # Hide both buttons, then reopen the menu from the handle to get them back.
        gear = page.locator('[data-case-menu] > [data-petz-menu-toggle]')
        for key, control in [('search', button), ('menu', gear)]:
            control.click(button='right')
            choose(key, 'false')
            control.wait_for(state='hidden')
        for key, control in [('menu', gear), ('search', button)]:
            to((r[0] + r[2]) // 2, r[1] + 12)
            page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
            choose(key, 'true')
            control.wait_for(state='visible')
        assert state()['rect'] == r
        placed(s, ui())

        # The button shows the field above the Case, with the keyboard.
        button.click(); wait(4)
        u = ui(); assert u['field']['shown'] and u['field']['focused'] and u['field']['clear'] and u['field']['value'] == '', u
        assert (u['field']['background'], u['field']['color']) == ('rgb(11, 96, 158)', 'rgb(255, 255, 255)'), u['field']
        placed(s, u)
        page.keyboard.type('BaLL', delay=30); wait(4)
        s = state(); expected = [i for i, n in enumerate(s['names']) if 'ball' in n.lower()]
        assert s['search']['text'] == 'BaLL' and s['search']['view']['rows'] == expected, s['search']
        assert all(i == -1 or 'ball' in s['names'][i].lower() for i in s['shown']) and [i for i in s['shown'] if i >= 0] == expected[:len(s['cells'])], (s['shown'], expected)
        assert s['paths'] == paths and native(page, LIST_SIZE) == stored, 'the stored rows and Case ListSize are unchanged'
        result['filtered'] = {'matches': len(expected), 'range': s['search']['view']['range'], 'shown': [s['names'][i] for i in s['shown'] if i >= 0]}
        progress('filtered', **result['filtered'])
        page.screenshot(path=f'{OUT}/filtered-{runtime}.png')

        # A shown cell gives exactly its toy, on the cursor; it goes back into the Case.
        pick = max(i for i, row in enumerate(s['shown']) if row >= 0)
        x, y = s['cells'][pick]; to(x, y); page.mouse.down(); wait(4)
        held = state()['held']
        assert held == [paths[s['shown'][pick]]], (held, paths[s['shown'][pick]])
        to(*s['cells'][4], steps=8); page.mouse.up(); wait(15)
        back = state(); assert back['held'] == [] and back['paths'] == paths, back['held']
        assert ui()['field']['shown'] and back['search']['text'] == 'BaLL', 'a field with text stays when the game takes the keyboard'
        result['pressed'] = held[0]; progress('pressed', toy=held[0])

        # The wheel scrolls the filtered rows; the Case's own scroll row, range and knob stay.
        before = state(); view = before['search']['view']; assert view['range'] > 1, view
        to(*before['cells'][4]); page.mouse.wheel(0, 100); wait(4)
        after = state()
        assert after['search']['view']['row'] == view['row'] + 1, after['search']
        assert [after['caseRow'], after['caseRange'], after['caseKnob']] == [before['caseRow'], before['caseRange'], before['caseKnob']], (before, after)
        assert all(i == -1 or 'ball' in after['names'][i].lower() for i in after['shown']), after['shown']
        for _ in range(view['range'] + 2): page.mouse.wheel(0, 100)
        wait(6); end = state()['search']['view']
        assert end['row'] == view['range'] - 1, end
        result['wheel'] = {'range': view['range'], 'end': end['row']}; progress('wheel', **result['wheel'])

        # Escape empties and hides the field and gives the keys back to the game.
        edit.focus(); page.keyboard.press('Escape'); wait(4)
        s = state(); u = ui()
        assert not u['field']['shown'] and u['field']['value'] == '' and not u['field']['focused'] and s['search'] == {'text': '', 'view': None}, (u, s['search'])
        assert page.evaluate(GAME_FOCUSED), 'the game client has the focus'
        assert [i for i in s['shown'] if i >= 0] == list(range(s['caseRow'] * 3, min(len(paths), s['caseRow'] * 3 + len(s['cells'])))), s['shown']

        # The clear button does the same.
        button.click(); wait(2); page.keyboard.type('ball'); wait(4)
        assert state()['search']['text'] == 'ball'
        page.locator('[data-case-search-clear=true]').click(); wait(4)
        u = ui(); assert not u['field']['shown'] and u['field']['value'] == '' and state()['search'] == {'text': '', 'view': None}, u
        assert page.evaluate(GAME_FOCUSED), 'the game client has the focus'

        # The magnifier button toggles: with the field open it hides and empties it and gives the keys
        # back to the game (with text and empty alike); the next click opens it again.
        button.click(); wait(2); page.keyboard.type('ball'); wait(4)
        assert state()['search']['text'] == 'ball'
        button.click(); wait(4)
        u = ui(); assert not u['field']['shown'] and u['field']['value'] == '' and state()['search'] == {'text': '', 'view': None}, u
        assert page.evaluate(GAME_FOCUSED), 'the game client has the focus'
        button.click(); wait(2)
        u = ui(); assert u['field']['shown'] and u['field']['focused'] and u['field']['value'] == '', u
        button.click(); wait(4)
        u = ui(); assert not u['field']['shown'] and page.evaluate(GAME_FOCUSED), u
        result['toggled'] = True; progress('toggled')

        # An emptied field hides when a click elsewhere takes the keyboard.
        button.click(); wait(2); page.keyboard.type('ball'); wait(4)
        for _ in range(4): page.keyboard.press('Backspace')
        wait(4); u = ui(); assert u['field']['shown'] and u['field']['value'] == '' and state()['search']['text'] == '', u
        click(350, 60); wait(4)  # the wallpaper
        u = ui(); assert not u['field']['shown'] and state()['search'] == {'text': '', 'view': None}, u
        result['cleared'] = True; progress('cleared')

        # Closing the Case hides the button and empties the field; reopening shows every row.
        button.click(); wait(2); page.keyboard.type('ball'); wait(4)
        assert state()['search']['text'] == 'ball'
        size = state()['sizeButton']; click((size[0] + size[2]) // 2, (size[1] + size[3]) // 2); wait(10)
        s = state(); u = ui()
        assert s['open'] != 1 and u['hidden'] and not u['field']['shown'] and u['field']['value'] == '' and s['search'] == {'text': '', 'view': None}, (s['open'], u, s['search'])
        size = s['sizeButton']; click((size[0] + size[2]) // 2, (size[1] + size[3]) // 2); wait(10)
        s = state(); u = ui()
        assert s['open'] == 1 and not u['hidden'] and not u['field']['shown'] and u['field']['value'] == '' and s['search'] == {'text': '', 'view': None}, (s['open'], u, s['search'])
        assert len([i for i in s['shown'] if i >= 0]) == len(s['cells'])
        placed(s, u)
        result['reopened'] = {'open': s['open'], 'button': u['button']['rect']}

        # Dragged by its handle, the Case keeps the button (and a field with text) in place on it in
        # every presented frame: each sample is taken after an animation frame, the drawn Case is found
        # in the visible canvas by its Go To pixels, and the button's offset from them stays within 1 pixel.
        button.click(); wait(2); page.keyboard.type('ball'); wait(4)
        s = state(); r = s['rect']; hx, hy = (r[0] + r[2]) // 2, r[1] + 12
        page.evaluate(SYNC_START, s['goTo'])
        to(hx, hy); page.mouse.down(); wait(3)
        for i in range(1, 9): to(hx + i * 20, hy - i * 5, steps=2)
        page.mouse.up(); wait(10)
        sync = page.evaluate('caseSync.stop()'); os.makedirs(OUT, exist_ok=True)
        with open(f'{OUT}/drag-frames-{runtime}.json', 'w') as f: json.dump(sync, f)
        moved = state(); u = ui()
        assert moved['rect'] != s['rect'], (s['rect'], moved['rect'])
        assert u['field']['shown'] and moved['search']['text'] == 'ball', u
        placed(moved, u)
        found = [x for x in sync['samples'] if x['at']]
        off = [x for x in found if max(abs(x['button'][0] - x['at'][0] - sync['rel'][0]), abs(x['button'][1] - x['at'][1] - sync['rel'][1])) > 1]
        positions = {tuple(x['at']) for x in found}
        assert len(found) >= 0.9 * len(sync['samples']) and len(positions) >= 6, (len(found), len(sync['samples']), sorted(positions))
        assert not off, off[:5]
        result['dragged'] = {'case': moved['rect'], 'button': u['button']['rect'], 'field': u['field']['rect'], 'frames': len(sync['samples']), 'casePositions': len(positions), 'offFrames': len(off)}; progress('dragged', **result['dragged'])

        # Held at the top of the game area (a released Case falls back to the floor), the field shows
        # just below the Case.
        r = moved['rect']; hx, hy = (r[0] + r[2]) // 2, r[1] + 12; to(hx, hy); page.mouse.down(); wait(3)
        steps = max(1, -(-(r[1] - 2) // 30))
        for i in range(1, steps + 1): to(hx, hy - (r[1] - 2) * i // steps, steps=2)
        wait(10); top = state(); u = ui()
        assert top['rect'][1] - 25 < 0 and u['field']['shown'] and top['search']['text'] == 'ball', (top['rect'], u)
        placed(top, u)
        page.screenshot(path=f'{OUT}/top-edge-{runtime}.png')
        result['topEdge'] = {'case': top['rect'], 'field': u['field']['rect']}; progress('top-edge', **result['topEdge'])
        page.mouse.up(); wait(20)

        # Go To a scene without a Case with the field open and text typed: no button, no field, no filter.
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Adoption Center'); wait(10)
        u = ui(); away = state()
        assert native(page, AREA) == 'Adoption Center' and u['hidden'] and not u['field']['shown'] and u['field']['value'] == '', u
        assert page.evaluate("()=>[...document.querySelectorAll('[data-case-search=true] button,[data-case-search=true] input')].every(e=>!e.checkVisibility())"), 'nothing of the search is visible'
        page.screenshot(path=f'{OUT}/adoption-center-{runtime}.png')
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room'); wait(20)
        back = state(); u = ui()
        assert back['search'] == {'text': '', 'view': None} and not u['field']['shown'] and u['field']['value'] == '', (back['search'], u)
        assert u['hidden'] == (back['open'] != 1), (back['open'], u)
        if not u['hidden']: placed(back, u)
        result['travel'] = {'awaySearch': away['search'], 'backOpen': back['open'], 'backButton': not u['hidden']}; progress('travel', **result['travel'])
        assert not errors, errors
        print(json.dumps(result), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--config', choices=['default', 'hidden', 'disabled'], default='default')
    parser.add_argument('--fps', type=int, choices=[20, 40, 60], default=60)
    args = parser.parse_args()
    keys = {'default': ([], []), 'hidden': (['case.search'], []), 'disabled': ([], ['case.search'])}[args.config]
    base = handler_for(load_project_assets(), runtime_config={'hidden': keys[0], 'disabled': keys[1], 'skipPregame': True, 'fps': args.fps})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.config)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
