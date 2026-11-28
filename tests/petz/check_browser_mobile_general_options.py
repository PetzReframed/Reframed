"""Readable General Options with trusted touch, scrolling, Cancel and the caption's close box in both runtimes. The window
has no OK button (its options apply as they are changed): the close box keeps them and Cancel puts them back."""
import argparse, hashlib, json, threading, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, OPTIONS, DIALOG
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native

ROOT = Path(__file__).parents[2]

def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    result = {'runtime':runtime, 'scope':'Chromium mobile emulation, not physical phones', 'checks':[]}
    page = None
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        cdp = context.new_cdp_session(page)
        def touch(kind, x=0, y=0):
            cdp.send('Input.dispatchTouchEvent', {'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y,'id':1}]})
        def tap(node):
            node.scroll_into_view_if_needed(); page.wait_for_timeout(80)
            r=node.bounding_box(); assert r
            touch('touchStart',r['x']+r['width']/2,r['y']+r['height']/2); page.wait_for_timeout(70); touch('touchEnd')
        def open_options():
            tap(page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True))
            tap(page.get_by_role('menuitem',name='General Options...',exact=True))
            page.locator(DIALOG).wait_for(state='visible'); page.wait_for_timeout(200)
            return page.locator(DIALOG)
        def control(dialog, id):return dialog.locator(f'[data-native-control-id="{id}"]')
        initial=native(page, OPTIONS)
        for width,height in [(390,844),(844,390)]:
            page.set_viewport_size({'width':width,'height':height}); page.wait_for_timeout(200)
            dialog=open_options()
            metrics=dialog.evaluate('''d=>{const e=d.querySelector('[data-port-general-options]'),c=e.parentElement,r=d.getBoundingClientRect(),b=d.querySelector('[data-native-control-id="1019"]'),br=b.getBoundingClientRect();return{rect:{x:r.x,y:r.y,width:r.width,height:r.height},font:parseFloat(getComputedStyle(b).fontSize)*br.width/b.offsetWidth,rowHeight:br.height,scrollHeight:c.scrollHeight,clientHeight:c.clientHeight,hiddenSound:d.querySelector('[data-native-control-id="1016"]').style.display,disabledStartup:d.querySelector('[data-native-control-id="1023"]').disabled}}''')
            assert metrics['font']>=15.9 and metrics['rowHeight']>=43.9,metrics
            r=metrics['rect'];assert r['x']>=0 and r['y']>=0 and r['x']+r['width']<=width+1 and r['y']+r['height']<=height+1,metrics
            assert metrics['scrollHeight']>metrics['clientHeight'] and metrics['hiddenSound']=='none' and metrics['disabledStartup'],metrics
            assert dialog.locator('.nd-caption').evaluate('''e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+20,r.y+r.height/2))}'''),'dialog title must stay above the menu bar'
            client=dialog.locator('[data-port-general-options]').locator('..')
            cr=client.bounding_box();x=cr['x']+cr['width']-6;y=cr['y']+cr['height']-35
            touch('touchStart',x,y)
            for i in range(1,9):touch('touchMove',x,y-min(150,cr['height']/2)*i/8);page.wait_for_timeout(25)
            touch('touchEnd');page.wait_for_timeout(150)
            assert client.evaluate('e=>e.scrollTop')>0,'trusted touch must scroll the options body'
            tap(control(dialog,0x3fb))
            assert control(dialog,0x3fb).get_attribute('aria-checked')==str(not bool(initial['bytes']['3ef'])).lower()
            select=dialog.get_by_label('Presentation FPS',exact=True);old=select.input_value();select.select_option('60' if old!='60' else '40')
            tap(control(dialog,2));dialog.wait_for(state='detached')
            after=native(page,OPTIONS);assert after['bytes']==initial['bytes'] and after['mode']==initial['mode'],after
            dialog=open_options();assert dialog.get_by_label('Presentation FPS',exact=True).input_value()==old
            page.screenshot(path=str(out/f'general-{width}x{height}.png'))
            tap(control(dialog,0x3fb));tap(dialog.get_by_label('Close window',exact=True));dialog.wait_for(state='detached')
            poll('()=>entryModule.applicationSession.snapshot().phase==="playing"')
            after=native(page,OPTIONS);assert after['bytes']['3ef']==1-initial['bytes']['3ef'],after
            # Restore through the same native commands before the next orientation.
            dialog=open_options();tap(control(dialog,0x3fb));tap(dialog.get_by_label('Close window',exact=True));dialog.wait_for(state='detached')
            result['checks'].append({'viewport':[width,height],**metrics,'cancelRestored':True,'closeKept':True,'touchScroll':True})
        page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(200)
        dialog=open_options()
        assert control(dialog,0x3fb).evaluate('e=>e.style.height')!='44px','desktop returns to original control geometry'
        tap(control(dialog,2));dialog.wait_for(state='detached')
        result['close']=close_game(page,poll);assert not errors,errors;result['status']='passed'
    except Exception:
        result['status']='failed';result['error']=traceback.format_exc()
        if page:
            page.screenshot(path=str(out/'failure.png'))
            try:
                page.keyboard.press('Escape');result['closeAfterFailure']=close_game(page,lambda *a,**k:None)
            except Exception:result['cleanupError']=traceback.format_exc()
        raise
    finally:
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path,default=ROOT/'local/mobile-general');args=parser.parse_args()
    out=args.out/args.runtime;out.mkdir(parents=True,exist_ok=True)
    source=ROOT/'web/shared/browser-mobile-layout.js';pin=hashlib.sha256(source.read_bytes()).hexdigest()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();assert hashlib.sha256(source.read_bytes()).hexdigest()==pin

if __name__=='__main__':main()
