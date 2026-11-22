"""Fresh Edge layout/repaint through original Area placement/show coordinators."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49321'

def main():
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':request.fulfill(content_type='text/html',body='<style>body{margin:0}#workspace{position:relative;width:800px;height:600px}</style><div id="workspace"><div id="game"><canvas width="4" height="4"></canvas></div><div id="splash"></div></div>')
  elif re.fullmatch(r'/(?:vendor|petz|shared)/[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
  else:request.fulfill(status=404,body='No test resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True)
  try:
   page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
   result=page.evaluate("""async()=>{
    const {createBrowserWindowPlatform}=await import('/petz/browser-window-platform.js');
    const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');
    const {createNativeAreaActivation}=await import('/petz/native-area-activation.js');
    const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserWindowPlatform(heap),main={},splash={},element=document.querySelector('#game'),canvas=element.querySelector('canvas'),viewport=()=>({left:0,top:0,right:800,bottom:600});let paints=0;
    platform.bindWindow(main,{element,rect:{left:10,top:20,right:310,bottom:220},viewport,repaint:()=>{paints++;const ctx=canvas.getContext('2d');ctx.fillStyle='rgb(8,16,32)';ctx.fillRect(0,0,4,4);}});
    platform.bindWindow(splash,{element:document.querySelector('#splash'),rect:{left:0,top:0,right:100,bottom:50},viewport,repaint:()=>{throw Error('Splash was not invalidated');}});
    const world={...heap.hostServices,...platform.hostServices,getShlGlobals:()=>({field540:main}),getNativeAreaWindowStackBytes:n=>new Uint8Array(n),global66a0c8:100,global66a0cc:110,global66a0d0:500,global66a0d4:410,global66a0d8:0,global6587fc:splash};
    const area=heap.hostServices.allocateNativePetConstruction(0xaf4),api=createNativeAreaActivation(world);
    api.placeWindow(area,0);const hidden=getComputedStyle(element).display;api.showWindow();
    const bounds=()=>{const r=element.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];},normal=bounds(),pixel=[...canvas.getContext('2d').getImageData(0,0,1,1).data];
    world.global66a0d8=256;api.showWindow();const maximized=bounds();world.global66a0d8=0;api.showWindow();const restored=bounds();
    const result={hidden,normal,maximized,restored,pixel,backing:[canvas.width,canvas.height],paints,splash:getComputedStyle(document.querySelector('#splash')).display,frames:heap.stackDiagnostics().frames};
    const host=platform.hostServices,client={},placement=heap.registerStaticStorage(new Uint8Array(44)),view=new DataView(placement.buffer);view.setUint32(0,44,true);
    host.showWindow(main,3);const minimizeReturn=host.showWindow(main,6);host.getClientRect(main,client);host.getWindowPlacement(main,placement);
    const minimized={display:getComputedStyle(element).display,client,command:view.getUint32(8,true),flags:view.getUint32(4,true),previous:minimizeReturn};
    host.showWindow(main,9);const restoredMax=bounds();host.bringWindowToTop(main);
    result.minimize={minimized,restoredMax,front:element.parentElement.lastElementChild===element,focused:document.activeElement===element,backing:[canvas.width,canvas.height],pixel:[...canvas.getContext('2d').getImageData(0,0,1,1).data],missing:host.bringWindowToTop({})};
    platform.unbindWindow(main);platform.unbindWindow(splash);heap.hostServices.freeNativePetConstruction(area);return result;
   }""")
   minimize=result.pop('minimize')
   assert result=={'hidden':'none','normal':[100,110,500,410],'maximized':[0,0,800,600],'restored':[100,110,500,410],'pixel':[8,16,32,255],'backing':[4,4],'paints':3,'splash':'none','frames':0},result
   assert minimize=={'minimized':{'display':'none','client':{'left':0,'top':0,'right':0,'bottom':0},'command':2,'flags':2,'previous':True},'restoredMax':[0,0,800,600],'front':True,'focused':True,'backing':[4,4],'pixel':[8,16,32,255],'missing':False},minimize
   print('Browser window: native Area placement/show, minimize/restore state, DOM order/focus, Canvas preservation/repaint and automatic-storage cleanup passed.')
  finally:browser.close()

if __name__=='__main__':main()
