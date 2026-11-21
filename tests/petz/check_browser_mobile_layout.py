"""Lightweight mobile sizing: real classic panel, menu bounds, authored dialog geometry."""
import json, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
SETUP=r'''async()=>{
 const {createBrowserMobileLayout}=await import('/shared/browser-mobile-layout.js'),{classicPortPanel}=await import('/shared/browser-classic-dialog-style.js');
 const page=document.createElement('main'),viewport=document.createElement('div'),workspace=document.createElement('div');
 Object.assign(page.style,{padding:'16px',maxWidth:'1056px',boxSizing:'border-box',margin:'0 auto'});Object.assign(viewport.style,{width:'100%',position:'relative',overflow:'auto'});Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px',overflow:'hidden'});
 viewport.append(workspace);page.append(viewport);document.body.replaceChildren(page);document.body.style.margin='0';
 const native=document.createElement('div');Object.assign(native.style,{position:'absolute',width:'1024px',height:'768px',overflow:'hidden',background:'#285b60'});workspace.append(native);
 const menu=document.createElement('div');menu.setAttribute('role','menubar');Object.assign(menu.style,{position:'relative',top:'24px',height:'22px',font:'12px sans-serif',background:'#ddd'});menu.innerHTML='<button>File</button><button>Options</button>';native.append(menu);
 window.fixture={page,viewport,workspace,menu,layout:createBrowserMobileLayout({page,viewport,workspace}),classicPortPanel};
}'''
CHECK=r'''()=>{const f=fixture,r=f.workspace.getBoundingClientRect(),v=f.viewport.getBoundingClientRect(),m=f.menu.getBoundingClientRect();return{fit:f.layout.snapshot(),native:[f.workspace.clientWidth,f.workspace.clientHeight],rect:[r.x,r.y,r.width,r.height],viewport:[v.width,v.height],menuHeight:m.height,overflow:document.documentElement.scrollWidth>innerWidth};}'''
def main():
 out=ROOT/'local/mobile-layout';out.mkdir(parents=True,exist_ok=True)
 class Handler(SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'web')));threading.Thread(target=server.serve_forever,daemon=True).start();results=[]
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page()
    for width,height in [(390,844),(844,390),(1200,900)]:
     page.set_viewport_size({'width':width,'height':height});page.goto(f'http://127.0.0.1:{server.server_port}/');page.evaluate(SETUP);page.wait_for_timeout(100);metrics=page.evaluate(CHECK);assert metrics['native']==[1024,768];assert not metrics['overflow'],metrics;assert abs(metrics['menuHeight']-22)<.1,metrics
     if width<1056:assert metrics['rect'][2]<=width and metrics['rect'][3]<=height
     page.evaluate('''()=>{const f=fixture,o=document.createElement('div');o.dataset.browserOptions='test';Object.assign(o.style,{position:'absolute',inset:'0',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box'});const {dialog,body}=f.classicPortPanel(document,'Mobile options',()=>{});dialog.setAttribute('role','dialog');body.textContent='Readable browser controls';const select=document.createElement('select');select.innerHTML='<option>Always night</option>';body.append(select);o.append(dialog);f.workspace.append(o);f.overlay=o;}''');page.wait_for_timeout(100)
     bounds=page.get_by_role('dialog').bounding_box();assert bounds['x']>=0 and bounds['x']+bounds['width']<=width+1,bounds
     page.screenshot(path=str(out/f'options-{width}x{height}.png'));page.evaluate('fixture.overlay.remove()')
     page.evaluate('''()=>{const d=document.createElement('div');d.dataset.nativeDialogId='128';d.setAttribute('role','dialog');Object.assign(d.style,{position:'absolute',left:'172px',top:'100px',width:'680px',height:'570px',background:'#ddd',font:'13px sans-serif'});d.textContent='Native fixed dialog';fixture.workspace.append(d);fixture.dialog=d;}''');page.wait_for_timeout(100);bounds=page.get_by_role('dialog').bounding_box();assert bounds['x']>=0 and bounds['y']>=0 and bounds['x']+bounds['width']<=width+1 and bounds['y']+bounds['height']<=height+1,bounds
     page.screenshot(path=str(out/f'native-{width}x{height}.png'));page.evaluate('fixture.dialog.remove();fixture.layout.dispose()');assert page.evaluate('fixture.workspace.style.transform')=='';results.append({'width':width,'height':height,**metrics,'nativeDialog':bounds})
   finally:browser.close()
  (out/'evidence.json').write_text(json.dumps(results,indent=2),encoding='utf-8');print(json.dumps(results),flush=True)
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
