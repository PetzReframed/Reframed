"""Classic dialog look of the port's settings panels and the General Options port layout, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. Options > General
Options opens dialog 128 with the port layout: the Studio Mythos logo (static
0x405) is not shown and none of its pixels reach the dialog canvas, Weather
Effects starts level with Supply Case, Day-Night Effects follows with the
original 5-unit gap and ends above OK, the Sound Effects group (moved to Sound
Options) is not shown and the left column closes up with its 4-unit gaps, Help
ending level with the last group, every check box and radio button stays
inside its group, the right-column controls do not overlap and the classic
geometry check passes for the controls that stay. Sound Options, Debug
Options, Cheat Options and Voice Commands must then look like that dialog: the
same window colour, frame, dialog font, caption (3 pixels in, 18 tall, same
gradient and font), close button (16 by 14, 5 pixels from the corner), push
buttons, check boxes and group boxes, with no horizontal overflow and the
whole window inside the page. Every one of these windows must open centred in
the game area (its centre within 2 pixels of the 1024x768 workspace's centre,
the window inside it; for General Options the dialog and its attached browser
settings group together, while the dialog's untransformed window box stays
where DS_CENTER puts it), and Sound Options must stay centred when the browser
window is resized and the game area scrolled while it is open. Screenshots of
the whole game area with each window go to local/options-cleanup.
--runtime main pins the main-thread runtime; the default is the worker runtime.
"""
import argparse
import json
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start, menu, open_general, control, DIALOG
from tests.native_application_context import application_worker
from tests.native_dialog_geometry import check_dialog_geometry

ROOT = Path(__file__).parents[1]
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
# Offset of a window's centre from the game area's centre (the 1024x768 workspace).
CENTRE = """s=>{const d=document.querySelector(s).getBoundingClientRect(),g=document.querySelector('[aria-label="Petz game"]').getBoundingClientRect();
 return[(d.left+d.right)/2-(g.left+g.right)/2,(d.top+d.bottom)/2-(g.top+g.bottom)/2,d.top>=g.top-0.5&&d.bottom<=g.bottom+0.5&&d.left>=g.left-0.5&&d.right<=g.right+0.5];}"""

# The same for General Options together with its attached browser settings group.
UNIT_CENTRE = """s=>{const a=document.querySelector(s).getBoundingClientRect(),b=document.querySelector(s+' [data-port-general-options]').getBoundingClientRect(),g=document.querySelector('[aria-label="Petz game"]').getBoundingClientRect();
 const d={left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)};
 return[(d.left+d.right)/2-(g.left+g.right)/2,(d.top+d.bottom)/2-(g.top+g.bottom)/2,d.top>=g.top-0.5&&d.bottom<=g.bottom+0.5&&d.left>=g.left-0.5&&d.right<=g.right+0.5];}"""


def centred(page, selector, what):
    dx, dy, inside = page.evaluate(CENTRE, selector)
    assert abs(dx) <= 2 and abs(dy) <= 2 and inside, (what, dx, dy, inside)
    return [round(dx, 1), round(dy, 1)]


def game_shot(page, name):
    g = page.locator(GAME).bounding_box()
    page.screenshot(path=str(OUT / name), clip={'x': g['x'], 'y': g['y'], 'width': g['width'], 'height': g['height']})
# Opaque colours on the dialog canvas inside the template rectangle of the former logo frame.
LOGO_PIXELS = """([sel,x,y,w,h])=>{const c=document.querySelector(sel+' canvas'),g=document.createElement('canvas');g.width=c.width;g.height=c.height;const k=g.getContext('2d');k.drawImage(c,0,0);
 const p=k.getImageData(x,y,w,h).data,colors=new Set();for(let i=0;i<p.length;i+=4)if(p[i+3])colors.add((p[i]<<16)|(p[i+1]<<8)|p[i+2]);return colors.size;}"""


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
    rect = lambda locator: locator.evaluate(RECT)
    # The port layout also changes the dialog height, so only the size-independent
    # classic checks apply; the places are asserted below.
    out = {'geometry': check_dialog_geometry(page, 128, placed_by_procedure=True)}
    assert not control(page, 0x405).is_visible(), 'the logo frame is not shown'
    assert not any(control(page, i).is_visible() for i in (0x3F8, 0x401, 0x403)), 'the Sound Effects boxes are in Sound Options'
    assert page.locator(DIALOG).get_by_role('group', name='Sound Effects', exact=True).count() == 0
    # 180,17 76x60 dialog units: x*6/4, y*13/8 (rounded as the platform does).
    x, y = round(180 * 6 / 4), round(17 * 13 / 8)
    out['logoPixels'] = page.evaluate(LOGO_PIXELS, [DIALOG, x, y, round(256 * 6 / 4) - x, round(77 * 13 / 8) - y])
    assert out['logoPixels'] <= 1, out
    dialog = page.locator(DIALOG)
    supply = rect(dialog.get_by_role('group', name='Supply Case', exact=True))
    weather, day = rect(control(page, 0x527)), rect(control(page, 0x528))
    ok, cancel, help_ = (rect(control(page, i)) for i in (1, 2, 9))
    client = dialog.locator('canvas').evaluate("c=>{const b=c.parentElement.getBoundingClientRect();return[b.left,b.top,b.right,b.bottom];}")
    out['rects'] = {'supplyCase': supply, 'weather': weather, 'dayNight': day, 'ok': ok}
    assert weather[1] == supply[1], out
    assert day[1] - weather[3] == round(38 * 13 / 8) - round((4 + 29) * 13 / 8), out
    assert day[3] < ok[1], out
    inside = lambda inner, outer: outer[0] <= inner[0] and outer[1] <= inner[1] and inner[2] <= outer[2] and inner[3] <= outer[3]
    assert inside(rect(control(page, 0x40B)), weather), out
    for i in (0x4F8, 0x4F9, 0x4FA, 0x4FB):
        assert inside(rect(control(page, i)), day), (hex(i), out)
    column = [weather, day, ok, cancel, help_]
    overlap = lambda a, b: a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
    assert not any(overlap(a, b) for n, a in enumerate(column) for b in column[n + 1:]), out
    assert all(inside(r, client) for r in column + [supply]), out
    # Left column: Camera Options, Startup and Warnings and Confirmations closed up
    # with the original 4-unit gap; Help ends level with the last group.
    group = lambda name: rect(dialog.get_by_role('group', name=name, exact=True))
    left = [supply] + [group(n) for n in ('Play Scenes', 'Help', 'Camera Options', 'Startup', 'Warnings and Confirmations')]
    gap = round(107 * 13 / 8) - round(103 * 13 / 8)
    out['rects']['left'] = left
    assert all(left[i + 1][1] - left[i][3] in (gap - 1, gap, gap + 1) for i in range(len(left) - 1)), out
    out['rects']['help'] = help_
    assert abs(help_[3] - left[-1][3]) <= 1, out   # the platform rounds each control's own height, so 1 pixel may differ
    assert not any(overlap(a, b) for n, a in enumerate(left) for b in left[n + 1:]), out
    assert all(inside(r, client) for r in left), out
    assert inside(rect(control(page, 0x3FA)), left[3]) and inside(rect(control(page, 0x400)), left[4]) and inside(rect(control(page, 0x473)), left[5]), out
    assert abs(client[3] - help_[3] - (round(225 * 13 / 8) - round(220 * 13 / 8))) <= 1, out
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
        # The dialog and its attached browser settings group are centred together (the
        # port lifts the drawing by half the group's height; the native window rectangle
        # stays where DS_CENTER put it).
        out['generalOptions']['centre'] = page.evaluate(UNIT_CENTRE, DIALOG)
        dx, dy, inside = out['generalOptions']['centre']
        assert abs(dx) <= 2 and abs(dy) <= 2 and inside, out['generalOptions']
        # The window's own layout box (no transform) stays where DS_CENTER put it.
        out['generalOptions']['windowBox'] = page.evaluate("s=>{const e=document.querySelector(s),p=e.offsetParent;return[e.offsetLeft+e.offsetWidth/2-p.clientWidth/2,e.offsetTop+e.offsetHeight/2-p.clientHeight/2,getComputedStyle(e).transform];}", DIALOG)
        assert abs(out['generalOptions']['windowBox'][0]) <= 1 and abs(out['generalOptions']['windowBox'][1]) <= 1, out['generalOptions']
        game_shot(page, f'general-options-{runtime}.png')
        # The browser settings group below the dialog is a classic group box like the dialog's own.
        GROUP = "s=>{const e=document.querySelector(s),c=getComputedStyle(e);return Object.fromEntries(['borderTopColor','borderLeftColor','borderRightColor','borderBottomColor','borderTopWidth','boxShadow'].map(k=>[k,c[k]]));}"
        assert page.evaluate(GROUP, DIALOG + ' [data-port-general-options] fieldset') == reference['group'], reference['group']
        assert page.evaluate("s=>getComputedStyle(document.querySelector(s)).boxShadow", DIALOG + ' [data-port-general-options] input[type=checkbox]') == reference['box']['boxShadow']
        control(page, 2).click(); dialog.wait_for(state='detached', timeout=60000)

        for kind, item in (('sound', '^Sound Options'), ('debug', '^Debug Options'), ('cheat', '^Cheat Options'), ('voice', '^Voice Commands')):
            menu(page, item)
            node = page.locator(f'[data-browser-options="{kind}"]')
            node.wait_for(state='visible', timeout=60000)
            if kind != 'voice':
                poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'", kind)
            page.wait_for_timeout(300)
            look = page.evaluate(LOOK, f'[data-browser-options="{kind}"] [role=dialog]')
            compare(kind, look, reference)
            out[kind] = {'rect': look['rect'], 'box': look['box'] is not None, 'group': look['group'] is not None}
            out[kind]['centre'] = centred(page, f'[data-browser-options="{kind}"] [role=dialog]', kind)
            game_shot(page, f'{kind}-options-{runtime}.png')
            node.get_by_role('button', name='Close', exact=True).click(); node.wait_for(state='detached')
        # The caption close button closes a panel as Close does; before that, a
        # resized browser window and a scrolled game area keep the panel centred.
        menu(page, '^Sound Options'); node = page.locator('[data-browser-options="sound"]'); node.wait_for(state='visible', timeout=60000)
        page.set_viewport_size({'width': 700, 'height': 600})
        page.locator(GAME).evaluate("g=>{g.parentElement.scrollLeft=200;window.scrollTo(0,150);}")
        page.wait_for_timeout(300)
        out['resized'] = {'scroll': page.locator(GAME).evaluate("g=>[g.parentElement.scrollLeft,window.scrollY]"), 'centre': centred(page, '[data-browser-options="sound"] [role=dialog]', 'sound resized')}
        assert out['resized']['scroll'][0] > 0, out['resized']
        page.set_viewport_size({'width': 1200, 'height': 900})
        out['restored'] = centred(page, '[data-browser-options="sound"] [role=dialog]', 'sound restored')
        node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        assert out['sound']['box'] and out['sound']['group'] and out['cheat']['group'] and out['voice']['box'], out
        assert not errors, errors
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
