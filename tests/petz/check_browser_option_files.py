"""Edge localStorage persistence of native large-option FILE payloads."""
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49329'

SETUP=r'''const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');
const {createNativeOptionStorage}=await import('/petz/native-option-storage.js');
const {createNativeOptionWriting}=await import('/petz/native-option-writing.js');
const {createBrowserOptionPlatform}=await import('/petz/browser-option-platform.js');
const {createBrowserOptionFilePlatform}=await import('/petz/browser-option-file-platform.js');
const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),registry=createBrowserOptionPlatform({storage:localStorage,namespace:'case-registry'}),files=createBrowserOptionFilePlatform({storage:localStorage,namespace:'case-files',keysDirectory:'C:\\Petz5\\Resource\\Keys'}),buffer=new Uint8Array(260),world={...heap.hostServices,...registry.hostServices,...files.hostServices,getShlGlobals:()=>({field38:'C:\\Petz5'}),getNativeModulePathBuffer:()=>buffer},api=createNativeOptionStorage(world),owner=api.initialize(heap.registerStaticStorage(new Uint8Array(0x3000))),expected=Uint8Array.from({length:2080},(_,i)=>(i*13)&255);'''

def main():
 def serve(route):
  path=route.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':route.fulfill(content_type='text/html',body='<title>Isolated Case option files</title>');return
  file=ROOT/'web'/path.lstrip('/')
  if file.is_file() and path.endswith('.js'):route.fulfill(content_type='text/javascript',body=file.read_text('utf-8'))
  else:route.fulfill(status=404,body='Missing test module')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True);page=browser.new_page();page.route(ORIGIN+'/**',serve);page.goto(ORIGIN)
  page.evaluate('async()=>{'+SETUP+"createNativeOptionWriting(world).write(owner,'Case NameInfo',expected,expected.length,3);if(files.diagnostics().openFiles||registry.diagnostics().openKeys||heap.stackDiagnostics().frames)throw Error('Unbalanced writer ownership');}")
  page.reload()
  result=page.evaluate('async()=>{'+SETUP+"const output=new Uint8Array(2080),ok=api.read(owner,'Case NameInfo',output,output.length,3,true);return {ok,exact:output.every((x,i)=>x===expected[i]),files:files.diagnostics().openFiles,keys:registry.diagnostics().openKeys,stack:heap.stackDiagnostics().frames};}")
  assert result==dict(ok=True,exact=True,files=0,keys=0,stack=0),result
  browser.close()
 print('Edge large options: native 2080-byte Case payload survives reload through isolated localStorage; FILE/key/stack ownership balanced.')

if __name__=='__main__':main()
