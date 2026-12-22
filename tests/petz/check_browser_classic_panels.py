"""Classic settings frames and the integrated General Options layout.
General Options groups and browser controls stay inside one window, with a
shared horizontal footer below the content, at a desktop viewport; at a small
one (phone mode) they are one tidy scrollable column with the footer below.
Sound, Debug, Toy Case and Voice panels retain their classic frame and controls.
Every window with a Help button (Keybind and Behavior Options, Tools > Pet Manager..., Toy Case..., Breed... and Basic Petz Editor...) has it
on a row of buttons the window already has, never on a row of its own: Help adds no height and the window does not
scroll; the row's buttons keep the classic size, a footer its spacing, and a Refresh row has Refresh at its left and
Help at its right end.
--runtime main pins the main thread; default uses the worker runtime.
"""
import argparse
import json
from pathlib import Path
import re
import threading

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, open_toy_case, control, DIALOG
from tests.petz.native_application_context import application_worker
from tests.petz.native_dialog_geometry import check_dialog_geometry

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'options-cleanup'
RAISED = (0x527, 0x40B, 0x528, 0x4F8, 0x4F9, 0x4FA, 0x4FB)
LOOK = """sel=>{const d=document.querySelector(sel),q=s=>d.querySelector(s),cs=e=>getComputedStyle(e),r=e=>{const b=e.getBoundingClientRect();return[b.left,b.top,b.right,b.bottom];};
 const pick=(e,keys)=>e?Object.fromEntries(keys.map(k=>[k,cs(e)[k]])):null;
 const cap=q('.nd-caption'),close=q('.nd-close'),push=q('.nd-push:not(.nd-default):not(:disabled)'),box=q('.nd-check .nd-box')??q('input[type=checkbox]'),frame=q('.nd-group>.nd-frame')??q('fieldset');
 const clipped=[...d.querySelectorAll('button,label,legend')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent);
 const body=cap.nextElementSibling;
 return{window:pick(d,['backgroundColor','boxShadow','fontFamily','fontSize','fontWeight','letterSpacing','color']),rect:r(d),
  caption:pick(cap,['backgroundImage','height','fontFamily','fontSize','fontWeight','color']),captionRect:r(cap),
  close:pick(close,['boxShadow','backgroundColor']),closeRect:r(close),
  push:pick(push,['boxShadow','backgroundColor','fontFamily','fontSize','borderRadius','color']),
  box:pick(box,['width','height','backgroundColor','boxShadow']),
  group:pick(frame,['borderTopColor','borderLeftColor','borderRightColor','borderBottomColor','borderTopWidth','boxShadow']),
  clipped,overflow:body&&!d.dataset.nativeDialogId?body.scrollWidth-body.clientWidth:0,page:[innerWidth,innerHeight]};}"""
RECT = "e=>{const b=e.getBoundingClientRect();return[b.left,b.top,b.right,b.bottom];}"
GAME = '[aria-label="Petz game"]'
# Offset of a window's centre from the game's centre: a native dialog's from the 1024x768 workspace's (DS_CENTER),
# a browser panel's from the shown game's (the game view, from the menu bar down; the workspace's top 26 rows are cut).
CENTRE = """([s,view])=>{const d=document.querySelector(s).getBoundingClientRect(),w=document.querySelector('[aria-label="Petz game"]'),g=(view?w.parentElement:w).getBoundingClientRect();
 return[(d.left+d.right)/2-(g.left+g.right)/2,(d.top+d.bottom)/2-(g.top+g.bottom)/2,d.top>=g.top-0.5&&d.bottom<=g.bottom+0.5&&d.left>=g.left-0.5&&d.right<=g.right+0.5];}"""



# A window's Help button and the row it is on: each button of the row (text, width, height), the gaps between
# neighbours, how far their tops differ, Help's distance from the row's right end and the first button's from its
# left; the height Help adds to the window's text (its scroll height less the one with Help hidden: none when Help
# shares a row the window has anyway), and the text's scroll and client heights.
HELP_ROW = """s=>{const d=document.querySelector(s),body=d.querySelector(':scope>.nd-scroll'),help=[...d.querySelectorAll('button')].find(e=>e.textContent==='Help'),row=help.parentElement;
 const r=row.getBoundingClientRect(),boxes=[...row.children].map(e=>e.getBoundingClientRect()),tall=body.scrollHeight;help.style.display='none';const without=body.scrollHeight;help.style.display='';
 return{buttons:[...row.children].map((e,i)=>[e.textContent,boxes[i].width,boxes[i].height]),gaps:boxes.slice(1).map((b,i)=>b.left-boxes[i].right),line:Math.max(...boxes.map(b=>b.top))-Math.min(...boxes.map(b=>b.top)),
  right:r.right-boxes.at(-1).right,left:boxes[0].left-r.left,added:tall-without,scroll:[body.scrollHeight,body.clientHeight]};}"""
# Mutation Options' number boxes: each box's left edge, size, corner rounding and padding, the room its text has beside
# the spin buttons (its inner width less 17 pixels, more than Chromium's spin buttons take) and the width of "100" in
# its font; and the left edge of each line's "?".
MUTATION_BOXES = """()=>{const d=document.querySelector('[data-browser-options="mutation"] [role=dialog]'),r=e=>e.getBoundingClientRect(),c=document.createElement('canvas').getContext('2d');
 const boxes=[...d.querySelectorAll('input[type=number]')].map(b=>{const s=getComputedStyle(b),k=r(b);c.font=s.font;return{left:k.left,width:k.width,height:k.height,radius:s.borderTopLeftRadius,padding:s.paddingLeft,room:b.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-17,digits:c.measureText('100').width};});
 return{boxes,info:[...d.querySelectorAll('[data-mutation-info]')].map(b=>r(b).left)};}"""


def help_row(page, kind, first):
    """The window's Help button shares a row of buttons it already has (first: that row's first button): it adds no
    height, and the window's text does not scroll. The row's buttons keep the classic size (23 pixels high,
    at least 75 wide) and one line; a footer keeps its 6-pixel gaps, and a Refresh row has Refresh at its left and
    Help at its right end."""
    out = page.evaluate(HELP_ROW, f'[data-browser-options="{kind}"] [role=dialog]')
    names = [b[0] for b in out['buttons']]
    assert names == ([first, 'Close', 'Help'] if first == 'Refresh' else ['OK', 'Cancel', 'Help']) and abs(out['right']) <= .5 and out['line'] <= .5, (kind, out)
    assert all(abs(h - 23) <= .5 and w >= 74.5 for _, w, h in out['buttons']), (kind, out)
    assert abs(out['left']) <= .5 if first == 'Refresh' else all(abs(g - 6) <= .5 for g in out['gaps']), (kind, out)
    assert abs(out['added']) <= .5 and out['scroll'][0] <= out['scroll'][1] + .5, (kind, out)
    return out


def centred(page, selector, what, view=True):
    dx, dy, inside = page.evaluate(CENTRE, [selector, view])
    assert abs(dx) <= 2 and abs(dy) <= 2 and inside, (what, dx, dy, inside)
    return [round(dx, 1), round(dy, 1)]


def game_shot(page, name):
    g = page.locator(GAME).bounding_box()
    page.screenshot(path=str(OUT / name), clip={'x': g['x'], 'y': g['y'], 'width': g['width'], 'height': g['height']})


def frame_metrics(look):
    o, c, x = look['rect'], look['captionRect'], look['closeRect']
    return {'caption': [c[0] - o[0], c[1] - o[1], o[2] - c[2], c[3] - c[1]], 'close': [o[2] - x[2], x[1] - o[1], x[2] - x[0], x[3] - x[1]]}


def compare(name, look, reference):
    problems = []
    for part in ('window', 'caption', 'close', 'push', 'box', 'group'):
        if look[part] is None:
            continue
        for key, value in look[part].items():
            if value != reference[part][key]:
                problems.append((part, key, value, reference[part][key]))
    if frame_metrics(look) != frame_metrics(reference):
        problems.append(('frame', frame_metrics(look), frame_metrics(reference)))
    o, (w, h) = look['rect'], look['page']
    if o[0] < 0 or o[1] < 0 or o[2] > w or o[3] > h:
        problems.append(('outside page', o, look['page']))
    if look['clipped'] or look['overflow'] > 0:
        problems.append(('clipped', look['clipped'], look['overflow']))
    assert not problems, (name, problems)


def general_layout(page, runtime):
    """One framed dialog, semantic groups and an unobstructed common footer of OK, Cancel and Help."""
    out = {'geometry': check_dialog_geometry(page, 128, placed_by_procedure=True)}
    dialog = page.locator(DIALOG)
    assert not any(control(page, i).is_visible() for i in (0x3F8, 0x401, 0x403))
    # The Playpen Wallpaper group (port addition) in its own column: the group, preview, scroll bar and name.
    assert all(control(page, i).is_visible() for i in (0x52F, 0x405, 0x3FC, 0x3FE))
    out['layout'] = dialog.evaluate("""d=>{
      const rect=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];};
      const shown=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
      return {window:rect(d),groups:[...d.querySelectorAll('[role=group],fieldset')].filter(shown).map(e=>({name:e.getAttribute('aria-label')??e.querySelector('legend')?.textContent,rect:rect(e)})),
      footer:[1,2,9].map(id=>rect(d.querySelector(`[data-native-control-id="${id}"]`))),ok:shown(d.querySelector('[data-native-control-id="1"]')),
      extras:[...d.querySelectorAll('[data-port-general-options] input,[data-port-general-options] select')].filter(shown).map(rect)};
    }""")
    layout = out['layout']
    inside = lambda r,o: o[0]-.5<=r[0] and o[1]-.5<=r[1] and r[2]<=o[2]+.5 and r[3]<=o[3]+.5
    overlap = lambda a,b: a[0]<b[2]-.5 and b[0]<a[2]-.5 and a[1]<b[3]-.5 and b[1]<a[3]-.5
    groups=[g['rect'] for g in layout['groups']]
    footer=layout['footer']
    assert groups and layout['extras'] and layout['ok'], out
    assert all(inside(r,layout['window']) for r in groups+footer+layout['extras']), out
    assert not any(overlap(a,b) for i,a in enumerate(groups) for b in groups[i+1:]), out
    assert not any(overlap(a,b) for i,a in enumerate(footer) for b in footer[i+1:]), out
    assert max(r[1] for r in footer)-min(r[1] for r in footer)<=1, out
    assert max(r[3] for r in groups)<=min(r[1] for r in footer), out
    assert all(any(inside(r,g) for g in groups) for r in layout['extras']), out
    return out


def general_reflow(page):
    """Phone mode (a page narrower than 1056 pixels; browser-mobile-layout.js): General Options is one scrollable
    column inside the page. Its group boxes are tidy: as wide as the column, stacked with even gaps and never
    overlapping, with every shown control (the browser ones too) inside one of them. OK, Cancel and Help
    are below the groups, one 44-pixel row each, and scrolling the column brings them into the window."""
    dialog = page.locator(DIALOG)
    dialog.locator('[data-native-control-id="2"]').evaluate("e=>new Promise(done=>{const wait=()=>e.style.height==='44px'?done():requestAnimationFrame(wait);wait();})")
    out = {'layout': dialog.evaluate("""d=>{
      const rect=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];};
      const shown=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
      const client=d.querySelector('[data-port-general-options]').parentElement,c=client.getBoundingClientRect();
      const content=e=>{const r=e.getBoundingClientRect();return[r.left,r.top-c.top+client.scrollTop,r.right,r.bottom-c.top+client.scrollTop];};
      const groups=[...d.querySelectorAll('[role=group],fieldset')].filter(shown);
      return {window:rect(d),page:[innerWidth,innerHeight],client:rect(client),scroll:[client.scrollHeight,client.clientHeight],
       groups:groups.map(e=>({name:e.getAttribute('aria-label')??e.querySelector('legend')?.textContent,rect:content(e)})),
       footer:[1,2,9].map(id=>content(d.querySelector(`[data-native-control-id="${id}"]`))),
       controls:[...d.querySelectorAll('[data-native-control-id],[data-port-general-options] label')].filter(e=>shown(e)&&!groups.includes(e)&&!['1','2','9'].includes(e.dataset.nativeControlId)).map(e=>({name:e.dataset.nativeControlId??e.textContent.trim().slice(0,40),rect:content(e)}))};
    }""")}
    layout = out['layout']
    w, (pw, ph), c = layout['window'], layout['page'], layout['client']
    groups = sorted((g['rect'] for g in layout['groups']), key=lambda r: r[1])
    footer = layout['footer']
    inside = lambda r, o: o[0] - .5 <= r[0] and o[1] - .5 <= r[1] and r[2] <= o[2] + .5 and r[3] <= o[3] + .5
    assert len(groups) > 1 and layout['controls'], out
    assert w[0] >= -.5 and w[1] >= -.5 and w[2] <= pw + .5 and w[3] <= ph + .5, ('window inside the page', out)
    assert all(c[0] - .5 <= r[0] and r[2] <= c[2] + .5 for r in groups + footer), ('inside the column', out)
    assert max(r[0] for r in groups) - min(r[0] for r in groups) <= 1 and max(r[2] for r in groups) - min(r[2] for r in groups) <= 1, ('group edges', out)
    gaps = [b[1] - a[3] for a, b in zip(groups, groups[1:])]
    assert min(gaps) > 0 and max(gaps) - min(gaps) <= 1, ('even gaps, no overlap', gaps, out)
    assert all(any(inside(x['rect'], g) for g in groups) for x in layout['controls']), ('controls inside groups', out)
    assert groups[-1][3] <= min(r[1] for r in footer), ('footer below the groups', out)
    assert all(a[3] <= b[1] + .5 for a, b in zip(footer, footer[1:])) and all(r[3] - r[1] >= 43.5 for r in footer), ('footer rows', out)
    assert groups[0][1] >= -.5 and footer[-1][3] <= layout['scroll'][0] + .5, ('inside the scrolled column', out)
    # Scrolled to its end, the column shows OK, Cancel and Help inside the window.
    out['scrolled'] = dialog.evaluate("""d=>{const client=d.querySelector('[data-port-general-options]').parentElement;client.scrollTop=client.scrollHeight;
      const c=client.getBoundingClientRect(),rows=[1,2,9].map(id=>d.querySelector(`[data-native-control-id="${id}"]`).getBoundingClientRect());
      const seen=rows.every(r=>r.top>=c.top-.5&&r.bottom<=c.bottom+.5);client.scrollTop=0;return{seen,top:client.scrollHeight-client.clientHeight};}""")
    assert out['scrolled']['seen'], out
    out['groups'] = len(groups); out['gap'] = gaps[0]
    return out


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        open_general(page)
        dialog = page.locator(DIALOG)
        page.locator(DIALOG + ' [data-port-general-options]').wait_for(state='visible', timeout=60000)
        page.wait_for_timeout(500)
        out['generalOptions'] = general_layout(page, runtime)
        reference = page.evaluate(LOOK, DIALOG)
        out['reference'] = {k: reference[k] for k in ('window', 'caption', 'push', 'box', 'group')}
        # Native and browser controls share one centred window.
        out['generalOptions']['centre'] = page.evaluate(CENTRE, [DIALOG, False])
        dx, dy, inside = out['generalOptions']['centre']
        assert abs(dx) <= 2 and abs(dy) <= 2 and inside, out['generalOptions']
        # The window's own layout box (no transform) stays where DS_CENTER put it.
        out['generalOptions']['windowBox'] = page.evaluate("s=>{const e=document.querySelector(s),p=e.offsetParent;return[e.offsetLeft+e.offsetWidth/2-p.clientWidth/2,e.offsetTop+e.offsetHeight/2-p.clientHeight/2,getComputedStyle(e).transform];}", DIALOG)
        assert abs(out['generalOptions']['windowBox'][0]) <= 1 and abs(out['generalOptions']['windowBox'][1]) <= 1, out['generalOptions']
        game_shot(page, f'general-options-{runtime}.png')
        # Integrated browser controls keep the native classic styling.
        GROUP = "s=>{const e=document.querySelector(s),c=getComputedStyle(e);return Object.fromEntries(['borderTopColor','borderLeftColor','borderRightColor','borderBottomColor','borderTopWidth','boxShadow'].map(k=>[k,c[k]]));}"
        assert page.evaluate(GROUP, DIALOG + ' [data-port-general-options] [role=group] > .nd-frame') == reference['group'], reference['group']
        assert page.evaluate("s=>getComputedStyle(document.querySelector(s)).boxShadow", DIALOG + ' [data-port-general-options] input[type=checkbox]') == reference['box']['boxShadow']
        page.set_viewport_size({'width': 700, 'height': 600})
        out['generalSmall'] = general_reflow(page)
        page.screenshot(path=str(OUT / f'general-options-small-{runtime}.png'), full_page=True)
        page.set_viewport_size({'width': 1200, 'height': 900})
        control(page, 2).click(); dialog.wait_for(state='detached', timeout=60000)

        for kind, open_window in (('sound', lambda: menu(page, '^Sound Options')), ('debug', lambda: menu(page, '^Debug Options')),
                                  ('cheat', lambda: open_toy_case(page)), ('voice', lambda: menu(page, '^Voice Commands'))):
            open_window()
            node = page.locator(f'[data-browser-options="{kind}"]')
            node.wait_for(state='visible', timeout=60000)
            expected = ['OK', 'Cancel', 'Help'] if kind == 'sound' else ['Close', 'Help']
            if kind == 'cheat':
                expected.insert(0, 'Refresh')
            assert node.locator('[data-window-footer] button').all_text_contents() == expected, kind
            assert node.locator('.nd-caption .nd-close').is_visible(), kind
            if kind != 'voice':
                poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'", kind)
            page.wait_for_timeout(300)
            look = page.evaluate(LOOK, f'[data-browser-options="{kind}"] [role=dialog]')
            compare(kind, look, reference)
            out[kind] = {'rect': look['rect'], 'box': look['box'] is not None, 'group': look['group'] is not None}
            out[kind]['centre'] = centred(page, f'[data-browser-options="{kind}"] [role=dialog]', kind)
            game_shot(page, f'{kind}-options-{runtime}.png')
            node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        # The windows with a Help button, as each opens (Behavior Options is loaded once its Enable all is enabled,
        # Mutation Options once its number boxes are). Help adds no height to any of them.
        def tools(item):
            page.get_by_role('menubar').get_by_role('menuitem', name='Tools', exact=True).click()
            page.get_by_role('menuitem', name=re.compile(item)).click()
        def room_items():
            page.get_by_role('menubar').get_by_role('menuitem', name='Scene', exact=True).click()
            page.locator('[data-port-command="scene-room-items"]').click()
        out['helpRows'] = rows = {}
        for kind, open_window, first in (('keybind', lambda: menu(page, '^Keybind Options'), 'OK'), ('behavior', lambda: menu(page, '^Behavior Options'), 'OK'),
                                         ('mutation', lambda: menu(page, '^Mutation Options'), 'OK'),
                                         ('hex', lambda: menu(page, '^Hex Options'), 'OK'), ('room-items', room_items, 'Refresh'),
                                         ('cheat', lambda: open_toy_case(page), 'Refresh'), ('pet-manager', lambda: tools('^Pet Manager'), 'Refresh'),
                                         ('breed', lambda: tools('^Breed'), 'Refresh'), ('editor', lambda: tools('^Basic Petz Editor'), 'Refresh')):
            open_window(); node = page.locator(f'[data-browser-options="{kind}"]'); node.wait_for(state='visible', timeout=60000)
            if kind == 'behavior':
                node.locator('[data-behavior-all="on"]:not([disabled])').first.wait_for(state='visible', timeout=60000)
            elif kind == 'mutation':
                node.locator('input[type=number]:not([disabled])').first.wait_for(state='visible', timeout=60000)
            else:
                poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'", kind)
            page.wait_for_timeout(300)
            rows[kind] = help_row(page, kind, first)
            if kind == 'hex':
                assert node.locator('#hex-reframed').is_visible()
                part = node.locator('[data-reframed-hex="part"]')
                part.select_option('heads')
                total = node.locator('[data-reframed-hex="heads"]')
                assert total.input_value() == '1'
                total.fill('3')
                total.press('Tab')
                poll("()=>JSON.parse(localStorage.getItem('petz-port.hex-options'))?.options.reframed?.heads===3")
                part.select_option('opacity')
                assert node.locator('[data-reframed-hex="addBallOpacity"]').input_value() == '100'
                game_shot(page, f'hex-appearance-{runtime}.png')
                node.get_by_role('button', name='Cancel', exact=True).click()
                node.wait_for(state='detached')
                poll("()=>!JSON.parse(localStorage.getItem('petz-port.hex-options'))?.options.reframed")
                continue
            if kind == 'mutation':
                # The classic number boxes, 60 by 21 pixels and unrounded, in one column with room for "100", and the
                # "?" of every line in one column too.
                out['mutationBoxes'] = boxes = page.evaluate(MUTATION_BOXES)
                lefts = [b['left'] for b in boxes['boxes']]
                assert len(lefts) == 10 and len(boxes['info']) == 10 and max(lefts) - min(lefts) <= .5 and max(boxes['info']) - min(boxes['info']) <= .5, boxes
                assert all(abs(b['width'] - 60) <= .5 and abs(b['height'] - 21) <= .5 and b['radius'] == '0px' and b['padding'] == '3px' and b['digits'] <= b['room'] for b in boxes['boxes']), boxes
            if kind == 'cheat':
                for label in ('Unlock All', 'Lock All'):
                    assert node.get_by_role('button', name=label, exact=True).is_visible()
            if kind == 'breed':
                frame = node.get_by_role('dialog')
                refresh = node.get_by_role('button', name='Refresh', exact=True)
                before, footer_y = frame.bounding_box(), refresh.bounding_box()['y']
                node.get_by_role('tab', name='Pregnancy', exact=True).click()
                node.locator('[role=dialog][aria-busy=false]').wait_for(state='visible')
                rows['breed Pregnancy'] = help_row(page, kind, first)
                after = frame.bounding_box()
                assert all(abs(before[key] - after[key]) <= 1 for key in before), (before, after)
                assert abs(refresh.bounding_box()['y'] - footer_y) <= 1
            game_shot(page, f'{kind}-help-row-{runtime}.png')
            node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        # The caption close button closes a panel as Close does; before that, a
        # shorter browser window with the page scrolled keeps the panel centred on the game
        # (a desktop window: below 1056 pixels the page is in phone mode and fits the game instead).
        menu(page, '^Sound Options'); node = page.locator('[data-browser-options="sound"]'); node.wait_for(state='visible', timeout=60000)
        page.set_viewport_size({'width': 1200, 'height': 600})
        page.evaluate("()=>window.scrollTo(0,150)")
        page.wait_for_timeout(300)
        out['resized'] = {'scroll': page.evaluate("()=>window.scrollY"), 'centre': centred(page, '[data-browser-options="sound"] [role=dialog]', 'sound resized')}
        assert out['resized']['scroll'] > 0, out['resized']
        page.set_viewport_size({'width': 1200, 'height': 900})
        out['restored'] = centred(page, '[data-browser-options="sound"] [role=dialog]', 'sound restored')
        node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        assert out['sound']['box'] and out['sound']['group'] and out['cheat']['group'] and out['voice']['box'], out
        assert not errors, errors
        from tests.petz.check_browser_native_snow_decoration import close_observed
        close_observed(page, poll, lambda value: out.update(closed=value))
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
