"""Real Edge input/capture through native Application mouse/key handlers."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49337'
def main():
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':request.fulfill(content_type='text/html',body='<style>body{margin:0}#workspace{position:absolute;left:30px;top:20px;width:600px;height:400px}#client{position:absolute;left:20px;top:30px;width:240px;height:160px;background:#abc}#outside{position:absolute;left:400px;top:250px}</style><div id="workspace"><div id="client"><canvas width="240" height="160"></canvas></div><input id="outside"></div>')
  elif re.fullmatch(r'/(?:vendor|petz|shared)/[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
  else:request.fulfill(status=404,body='No resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True)
  try:
   page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
   page.evaluate("""async()=>{
    const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativeApplicationStorage}=await import('/petz/native-application-construction.js'),{createNativeApplicationMessages}=await import('/petz/native-application-messages.js'),{createNativeApplicationCaseMessages}=await import('/petz/native-application-case-messages.js'),{createNativeOberonStorage,createNativeOberonConstruction}=await import('/petz/native-oberon-construction.js'),{createBrowserMessagePlatform}=await import('/petz/browser-message-platform.js'),{createBrowserApplicationInputPlatform}=await import('/petz/browser-application-input-platform.js'),{createBrowserApplicationClientInput}=await import('/petz/browser-application-client-input.js');
    const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48))),record=n=>createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(n))).record(0,n),shell=record(0x800),options=record(0x200),client=document.querySelector('#client'),container=document.querySelector('#workspace'),input=createBrowserApplicationInputPlatform({container}),events=[];
    const world={...heap.hostServices,global663238:null,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeApplicationMessageStackBytes:n=>new Uint8Array(n),getNativeApplicationCaseMessageStackBytes:n=>new Uint8Array(n),getPettingScene:()=>null,registerNativeExitHandler:()=>{},cancelNativeApplicationPointerInput:a=>input.cancelApplicationPointer(a),defWindowProcA:(_h,m)=>{if(![0x200,0x215].includes(m))throw Error('Unexpected default message '+m);return 0;}};
    const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));createNativeOberonConstruction(world).construct(manager);world.global66a810=manager;Object.assign(world,createNativeApplicationCaseMessages(world).hostServices);
    const api=createNativeApplicationMessages(world),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>input.cursorPosition()??{x:0,y:0}}),dispatch=(h,m,w,l)=>{events.push({m,w,l:l===null?0:typeof l==='number'?l>>>0:'HWND'});return api.dispatch(app,h,m,w,l);},hwnd=messages.createWindow(m=>dispatch(m.hwnd,m.message,m.wParam,m.lParam)),bridge=createBrowserApplicationClientInput({container,messagePlatform:messages,inputPlatform:input,sendMessage:dispatch});Object.assign(world,bridge.hostServices);bridge.bindWindow(hwnd,{client,classStyle:11});
    window.inputCase={app,shell,options,heap,client,events,input,bridge,messages,hwnd,snapshot:()=>({flags:[app.flag2c,app.flag2d,app.flag2e,app.flag2f],capture:bridge.hostServices.getCapture()===hwnd,space:options.flag29,active:shell.flag28,stack:heap.stackDiagnostics(),messages:messages.diagnostics()})};
   }""")
   requests=[]
   page.context.route('**/*',lambda r:(requests.append(r.request.url),r.abort()));page.context.set_offline(True)
   page.mouse.move(80,80);page.mouse.down(button='left');page.wait_for_function('inputCase.snapshot().flags[0]===1 && inputCase.snapshot().capture')
   assert page.evaluate('inputCase.snapshot().active')==1
   assert page.evaluate('inputCase.client.hasPointerCapture(1)'), 'Actual DOM capture missing'
   page.mouse.move(15,10);page.wait_for_function('inputCase.events.some(e=>e.m===512&&(e.l&65535)>32767)')
   page.mouse.down(button='right');page.wait_for_function('inputCase.snapshot().flags[1]===1')
   page.mouse.up(button='left');page.wait_for_function('inputCase.snapshot().flags[0]===0')
   assert page.evaluate('inputCase.snapshot().capture'), 'Left release dropped right-button capture'
   page.mouse.up(button='right');page.wait_for_function('!inputCase.snapshot().capture && inputCase.snapshot().flags[1]===0')
   page.mouse.dblclick(80,80);page.wait_for_function('inputCase.snapshot().flags[2]===1')
   assert page.evaluate('inputCase.events.filter(e=>e.m===515).length')==1
   page.keyboard.down('Space');page.wait_for_function('inputCase.snapshot().space===1');page.keyboard.down('Space');page.keyboard.up('Space');page.wait_for_function('inputCase.snapshot().space===0')
   page.keyboard.press('ArrowRight');page.wait_for_function('inputCase.events.some(e=>e.m===257&&e.w===39)')
   keys=page.evaluate('inputCase.events.filter(e=>e.m===256||e.m===257)')
   assert [(e['m'],e['w'],e['l']) for e in keys]==[(256,32,0x390001),(256,32,0x40390001),(257,32,0xc0390001),(256,39,0x14d0001),(257,39,0xc14d0001)],keys
   page.locator('#outside').focus();before=page.evaluate('inputCase.events.length');page.keyboard.type('z');assert page.evaluate('inputCase.events.length')==before
   page.evaluate("window.dispatchEvent(new Event('blur'))");assert page.evaluate('inputCase.snapshot().active')==0
   page.evaluate("window.dispatchEvent(new Event('focus'))");assert page.evaluate('inputCase.snapshot().active')==1
   # The blur posted WM_CANCELMODE (31); the page gives the window procedure its pointer cancellation (browser-native-application.js),
   # so the game's own arm takes it: the button flags clear. A fault's message is in the page errors.
   page.wait_for_function('(m=>m.queued===0||m.faulted)(inputCase.snapshot().messages)')
   state=page.evaluate('inputCase.snapshot()');assert state['stack']=={'frames':0,'bytes':0} and not state['messages']['faulted'] and state['flags']==[0,0,0,0],(state,errors)
   assert not errors,errors;assert not requests,requests
   page.evaluate('inputCase.bridge.dispose();inputCase.input.dispose();inputCase.messages.dispose()')
   print('Browser client input: native Application buttons/capture, outside drag, double click, key repeat/scan flags, focus isolation and offline ownership passed.')
  finally:browser.close()
if __name__=='__main__':main()
