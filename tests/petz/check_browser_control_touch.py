"""Trusted Chromium touch through production caption/range/list gesture helpers; no game boot."""
import json, threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

def main():
 out=Path('local/mobile-control-touch');out.mkdir(parents=True,exist_ok=True)
 class Handler(SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.goto(f'http://127.0.0.1:{server.server_port}/web/')
    page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><div id="workspace" data-touch-mode="lift" style="width:360px;height:600px"><div id="caption" style="width:220px;height:44px;background:teal">Caption</div><input id="range" type="range" min="0" max="100" value="0" style="width:300px;height:44px"><div id="list" style="height:80px;background:tan">Subclassed sound list</div><div id="resize" style="width:60px;height:60px;background:gray;touch-action:none">Resize</div></div>')
    page.evaluate("""async()=>{
     const {browserCaptionDrag}=await import('/web/shared/browser-caption-drag.js');
     const {browserTrackbarPointerRelease,browserDialogTouchRight}=await import('/web/petz/browser-intro-dialog-platform.js');
     const {browserWindowPointerGesture}=await import('/web/petz/browser-application-window-platform.js');
     window.seen={caption:[],range:[],right:[],mouse:[],resize:[],trusted:[]};const q=id=>document.querySelector('#'+id),workspace=q('workspace');
     document.addEventListener('pointerdown',e=>seen.trusted.push(e.isTrusted));
     browserCaptionDrag(q('caption'),{area:()=>workspace,parts:()=>[q('caption')],move:(x,y)=>seen.caption.push([x,y]),end:()=>seen.caption.push('end')});
     window.disposers=[browserTrackbarPointerRelease(q('range'),document,e=>seen.range.push({release:true,marked:e.nativeTrackbarRelease}))];
     q('range').addEventListener('input',e=>seen.range.push({value:Number(e.target.value)}));
     const list=q('list'),right=browserDialogTouchRight(list,{mode:()=>workspace.getAttribute('data-touch-mode'),allowed:()=>true,press:e=>seen.right.push({trusted:e.isTrusted,message:0x204})});
     for(const type of ['mousedown','mouseup'])list.addEventListener(type,e=>{if(right.suppressed){e.preventDefault();return;}seen.mouse.push(type);});disposers.push(()=>right.dispose());
     disposers.push(browserWindowPointerGesture(q('resize'),e=>{e.preventDefault();seen.resize.push('start');return{move:()=>seen.resize.push('move'),end:()=>seen.resize.push('end')};}));
    }""")
    cdp=page.context.new_cdp_session(page)
    def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,x,y in points]})
    def point(selector,dx=20,dy=20):
     b=page.locator(selector).bounding_box();return b['x']+dx,b['y']+dy
    x,y=point('#caption');touch('touchStart',[(1,x,y)]);touch('touchMove',[(1,x+25,y+15)]);touch('touchEnd',[])
    assert page.evaluate('seen.caption')==[[25,15],'end'],page.evaluate('seen')
    x,y=point('#range',10);touch('touchStart',[(2,x,y)]);touch('touchMove',[(2,x+210,y)]);touch('touchEnd',[])
    rows=page.evaluate('seen.range');assert any(r.get('value',0)>50 for r in rows),rows;assert rows[-1]=={'release':True,'marked':True},rows
    page.evaluate('seen.range=[]');touch('touchStart',[(3,x,y)]);touch('touchCancel',[])
    x,y=point('#list');touch('touchStart',[(4,x,y)]);touch('touchEnd',[])
    assert not any(r.get('release') for r in page.evaluate('seen.range'))
    assert page.evaluate('seen.right')==[{'trusted':True,'message':516}];assert page.evaluate('seen.mouse')==[]
    x,y=point('#resize');touch('touchStart',[(5,x,y)]);touch('touchMove',[(5,x+15,y+10)]);touch('touchCancel',[])
    assert page.evaluate('seen.resize')==['start','move','end'],page.evaluate('seen.resize')
    result=page.evaluate('seen');assert all(result['trusted']);page.screenshot(path=str(out/'controls.png'));page.evaluate('disposers.forEach(f=>f())')
    result['scope']='Trusted Chromium mobile emulation of production gesture helpers; no native Editor/game boot or physical-device proof'
    (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result))
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
