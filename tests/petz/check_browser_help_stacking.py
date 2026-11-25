"""Help remains interactive above native modal overlays, without closing them."""
import json,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
SETUP=r"""async()=>{
 const {createBrowserHelpViewer}=await import('/shared/browser-help-viewer.js'),{PETZ_HELP}=await import('/petz/browser-help-content.js');
 const workspace=document.createElement('div');Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px'});document.body.replaceChildren(workspace);
 window.commands=[];
 const overlay=z=>{const o=document.createElement('div');Object.assign(o.style,{position:'absolute',inset:'0',zIndex:String(z),pointerEvents:'auto'});const d=document.createElement('div');d.dataset.nativeDialogId=String(z===100?128:129);const b=document.createElement('button');b.textContent=z===100?'General command':'Nested command';b.onclick=()=>commands.push(z);d.append(b);o.append(d);workspace.append(o);return o;};
 window.general=overlay(100);window.addNested=()=>window.nested=overlay(101);
 window.viewer=createBrowserHelpViewer({container:workspace,game:PETZ_HELP,load:async()=>({title:'Petz 5 Help',defaultTopic:0,fonts:[],topics:[{title:'General Options',nonScroll:[],body:[],prev:null,next:null}],contents:[],keywords:[]})});
 window.requestHelp=()=>viewer.request({file:'Petz5.hlp',command:3});await requestHelp();
}"""
def main():
 out=ROOT/'local/help-stacking';out.mkdir(parents=True,exist_ok=True)
 class Handler(SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'web')));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':1100,'height':820});page.goto(f'http://127.0.0.1:{server.server_port}/');page.evaluate(SETUP)
    def check():
     result=page.locator('[data-help-viewer] .nd-caption').first.evaluate("e=>{const r=e.getBoundingClientRect();return{receivesInput:e.contains(document.elementFromPoint(r.x+30,r.y+r.height/2)),helpZ:e.closest('[data-help-viewer]').style.zIndex,generalOpen:general.isConnected}}")
     assert result['receivesInput'] and result['generalOpen'],result
     return result
    first=check();page.get_by_role('button',name='Close',exact=True).click();page.get_by_role('button',name='General command').click();assert page.evaluate('commands')==[100]
    page.evaluate('requestHelp()');reopened=check();page.evaluate('addNested()');page.evaluate("viewer.request({file:'Petz5.hlp',command:9})");nested=check();assert int(nested['helpZ'])>101
    page.screenshot(path=str(out/'above-nested.png'));page.get_by_role('button',name='Close',exact=True).click();page.get_by_role('button',name='Nested command').click();page.evaluate('nested.remove()');page.get_by_role('button',name='General command').click();assert page.evaluate('commands')==[100,101,100]
    assert page.evaluate("viewer.diagnostics().open===false&&document.querySelector('[data-help-viewer]').style.display==='none'&&general.isConnected")
    page.evaluate('viewer.quit();general.remove()');(out/'evidence.json').write_text(json.dumps({'passed':True,'first':first,'reopened':reopened,'nested':nested,'commands':[100,101,100]},indent=2),encoding='utf-8');print('passed Help modal stacking')
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
