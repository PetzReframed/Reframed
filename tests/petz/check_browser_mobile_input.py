"""Trusted Chromium touch input through the production client adapter; no game boot.

--engine webkit is skipped (evidence status "skipped", exit 0) unless the WebKit launch is allowed explicitly, with
--launch-webkit or the launch guard's own switches PETZ_CHECK_WEBKIT=1 / PETZ_CHECK_GPU=1 (tests/shared/browser_launch_guard.py):
Playwright's WebKit cannot be kept off the machine's GPU.
"""
import json, os, threading, argparse
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

def main():
 args=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);args.add_argument('--engine',choices=['chromium','webkit'],default='chromium');args.add_argument('--launch-webkit',action='store_true',help='allow the WebKit launch for this run (as PETZ_CHECK_WEBKIT=1)');args=args.parse_args();engine=args.engine
 out=Path('local/mobile-input')/engine;out.mkdir(parents=True,exist_ok=True)
 if engine=='webkit':
  if args.launch_webkit:os.environ['PETZ_CHECK_WEBKIT']='1'
  if os.environ.get('PETZ_CHECK_WEBKIT')!='1' and os.environ.get('PETZ_CHECK_GPU')!='1':
   reason="Playwright WebKit was not started: it cannot be kept off the machine's GPU. Pass --launch-webkit (or set PETZ_CHECK_WEBKIT=1) only where the GPU may be used."
   (out/'evidence.json').write_text(json.dumps({'engine':'webkit','status':'skipped','reason':reason},indent=2),encoding='utf-8');print('SKIPPED: '+reason);return
 class Handler(SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.webkit.launch(headless=True) if engine=='webkit' else p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.goto(f'http://127.0.0.1:{server.server_port}/web/')
    # Controls sit below the stage: where emulation reports no coarse pointer they first show on the first
    # touch, which must not move the client under that touch.
    page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><div id="stage" style="width:600px;height:400px;transform:scale(.5);transform-origin:top left;background:teal"><canvas id="client" width="600" height="400" style="width:600px;height:400px"></canvas></div><div id="controls"></div>')
    page.evaluate('''async()=>{
     const [{createBrowserApplicationClientInput},{createBrowserApplicationInputPlatform},{createBrowserMobileControls}]=await Promise.all([import('/web/petz/browser-application-client-input.js'),import('/web/petz/browser-application-input-platform.js'),import('/web/petz/browser-mobile-controls.js')]);
     const stage=document.querySelector('#stage'),client=document.querySelector('#client');window.events=[];window.trusted=[];client.addEventListener('pointerdown',e=>trusted.push(e.isTrusted));window.input=createBrowserApplicationInputPlatform({container:stage});window.bridge=createBrowserApplicationClientInput({container:stage,inputPlatform:input,messagePlatform:{ownsWindow:()=>true,hostServices:{postMessageA:(h,message,wParam,lParam)=>{events.push({message,wParam,x:(lParam<<16)>>16,y:lParam>>16});return true;}}},sendMessage:()=>0});bridge.bindWindow(1,{client,classStyle:8});window.controls=createBrowserMobileControls({container:stage,controls:document.querySelector('#controls')});
    }''')
    if engine=='webkit':
     box=page.locator('#client').bounding_box();x,y=box['x']+40,box['y']+40
     page.touchscreen.tap(x,y);rows=page.evaluate('events');assert [r['message'] for r in rows]==[513,514],rows;assert rows[0]['x']==80 and rows[0]['y']==80
     page.get_by_role('button',name='Lift / right-click').tap();page.wait_for_function("document.querySelector('#stage').getAttribute('data-touch-mode')==='lift'",timeout=3000);page.evaluate('events=[]');page.touchscreen.tap(x,y)
     lift=page.evaluate('events');assert [r['message'] for r in lift]==[516,517],lift;assert all(page.evaluate('trusted'))
     page.screenshot(path=str(out/'webkit-touch.png'));page.evaluate('bridge.dispose();input.dispose();controls.dispose()');result={'interact':rows,'lift':lift,'trusted':True,'scope':'WebKit mobile emulation trusted taps only; continuous dragging covered by Chromium, not physical Safari'};(out/'evidence.json').write_text(json.dumps(result,indent=2));print(json.dumps(result));return
    cdp=page.context.new_cdp_session(page)
    box=page.locator('#client').bounding_box();x,y=box['x']+40,box['y']+40
    def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':px,'y':py,'id':i} for i,px,py in points]})
    # The finger rests before it lifts: a drag that ends at speed is a fling, and Chromium gives no click to a tap that follows one.
    touch('touchStart',[(1,x,y)]);touch('touchMove',[(1,x+20,y+20)]);page.wait_for_timeout(150);touch('touchEnd',[])
    rows=page.evaluate('events');assert [r['message'] for r in rows]==[513,512,514],rows;assert rows[0]['x']==80 and rows[0]['y']==80,rows
    button=page.get_by_role('button',name='Lift / right-click').bounding_box();touch('touchStart',[(4,button['x']+button['width']/2,button['y']+button['height']/2)]);page.wait_for_timeout(60);touch('touchEnd',[]);page.wait_for_function("document.querySelector('#stage').getAttribute('data-touch-mode')==='lift'",timeout=3000);page.evaluate('events=[]')
    touch('touchStart',[(2,x,y)]);touch('touchMove',[(2,x+30,y+10)]);touch('touchEnd',[])
    lift=page.evaluate('events');assert [r['message'] for r in lift]==[516,512,517],lift;assert all(page.evaluate('trusted'))
    page.evaluate('events=[]');touch('touchStart',[(3,x,y)]);touch('touchCancel',[])
    cancel=page.evaluate('events');assert any(r['message']==31 for r in cancel),cancel;assert page.evaluate('input.buttonDown(2)') is False
    # Let Chromium recognize a real two-contact zoom, rather than dispatching
    # pointercancel ourselves. Held native input must be retired by the browser.
    page.evaluate('events=[]');box=page.locator('#client').bounding_box();cy=box['y']+100;cx=box['x']+150
    before_scale=page.evaluate('visualViewport.scale')
    touch('touchStart',[(5,cx-45,cy),(6,cx+45,cy)])
    for i in range(1,16):
     touch('touchMove',[(5,cx-45-i*5,cy),(6,cx+45+i*5,cy)]);page.wait_for_timeout(30)
    touch('touchEnd',[]);page.wait_for_timeout(150)
    pinch=page.evaluate('({events,scale:visualViewport.scale,left:input.buttonDown(1),right:input.buttonDown(2),captured:bridge.diagnostics().captured})')
    assert pinch['scale']>before_scale,pinch
    assert any(r['message']==31 for r in pinch['events']) and not pinch['left'] and not pinch['right'] and not pinch['captured'],pinch
    page.screenshot(path=str(out/'chromium-touch.png'));page.evaluate('bridge.dispose();input.dispose();controls.dispose()')
    result={'interact':rows,'lift':lift,'cancel':cancel,'pinch':pinch,'trusted':True,'scope':'Chromium mobile emulation, production input adapter; no physical device/game boot'};(out/'evidence.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
