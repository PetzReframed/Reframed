"""Hosts panel classic scrollbar and keyboard access without starting the game, with Most hosts at once and Hosts visit
even with many pets out on a line each below Disable all hosts (label beside the control, reached by Tab, visible)."""
import json, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
LINES="""()=>{const p=document.querySelector('[data-browser-options=hosts]'),box=p.querySelector('input[aria-label="Disable all hosts"]'),most=p.querySelector('select[aria-label="Most hosts at once"]'),many=p.querySelector('input[aria-label="Hosts visit even with many pets out"]');
 const line=e=>e.closest('label'),r=e=>e.getBoundingClientRect(),text=e=>line(e).querySelector('span'),level=(a,b)=>Math.max(r(a).top,r(b).top)<Math.min(r(a).bottom,r(b).bottom);
 return{order:[line(box).nextElementSibling===line(most),line(most).nextElementSibling===line(many)],mostBeside:level(text(most),most)&&r(text(most)).right<=r(most).left,manyBeside:level(text(many),many)&&r(many).right<=r(text(many)).left,manyVisible:r(many).top>=0&&r(many).bottom<=innerHeight};}"""

def main():
    out=Path('local/host-options/layout-ten-rows');out.mkdir(parents=True,exist_ok=True)
    base=handler_for(load_project_assets())
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
    results=[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True,ignore_default_args=['--hide-scrollbars'])
            try:
                for width,height in [(1200,900),(640,480)]:
                    page=browser.new_page(viewport={'width':width,'height':height})
                    page.route(origin+'/',lambda route:route.fulfill(content_type='text/html',body='<html><body style="margin:0"><main id="root" style="position:relative;width:100vw;height:100vh"></main></body></html>'))
                    page.goto(origin+'/')
                    page.evaluate("""async()=>{const [{createBrowserOptionsPanels},{createBrowserHostSettings}]=await Promise.all([import('/petz/browser-options-panels.js'),import('/petz/browser-host-options.js')]);window.settings=createBrowserHostSettings();window.panels=createBrowserOptionsPanels({container:document.querySelector('#root'),hosts:settings});await panels.open('hosts');}""")
                    rows=page.locator('[data-host-room=hauntedMansion]').locator('xpath=../..')
                    metrics=rows.evaluate("e=>({className:e.className,client:e.clientHeight,scroll:e.scrollHeight,gutter:e.offsetWidth-e.clientWidth,scrollbar:getComputedStyle(e,'::-webkit-scrollbar').width})")
                    assert metrics['className']=='nd-scroll' and metrics['scroll']>=metrics['client'] and metrics['scrollbar']=='16px' and metrics['gutter']==(16 if metrics['scroll']>metrics['client'] else 0),metrics
                    page.locator('[data-host-room=backYard]').focus()
                    for _ in range(9):page.keyboard.press('Tab')
                    assert page.locator('[data-host-room=hauntedMansion]').evaluate('e=>e===document.activeElement')
                    visible=page.locator('[data-host-room=hauntedMansion]').evaluate('e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}')
                    assert visible
                    if metrics['scroll']>metrics['client']:assert rows.evaluate('e=>e.scrollTop')>0
                    page.screenshot(path=str(out/f'hosts-{width}x{height}.png'))
                    assert page.locator('[data-host-room=hauntedMansion]').input_value()=='none'
                    assert page.locator('[data-host-room=hauntedMansion] option:disabled').count()==3
                    assert page.evaluate("settings.get('hauntedMansion')")=='none'
                    for name in ['Disable all hosts','Most hosts at once','Hosts visit even with many pets out']:
                        page.keyboard.press('Tab');assert page.get_by_label(name,exact=True).evaluate('e=>e===document.activeElement'),name
                    lines=page.evaluate(LINES);assert lines=={'order':[True,True],'mostBeside':True,'manyBeside':True,'manyVisible':True},lines
                    page.screenshot(path=str(out/f'hosts-visits-{width}x{height}.png'));metrics['visitLines']=lines
                    page.get_by_role('button',name='Cancel',exact=True).click()
                    page.locator('[data-browser-options=hosts]').wait_for(state='detached')
                    assert page.evaluate("settings.get('hauntedMansion')")=='none'
                    results.append({'width':width,'height':height,**metrics,'hauntedMansionKeyboardVisible':visible});page.close()
            finally:browser.close()
        (out/'evidence.json').write_text(json.dumps(results,indent=2));print(json.dumps(results),flush=True)
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
