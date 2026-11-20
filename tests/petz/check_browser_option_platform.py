"""Genuine Edge Web Storage write/reload through original registry coordinators."""
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2];ORIGIN='http://127.0.0.1:49328'
def main():
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':request.fulfill(content_type='text/html',body='<title>Native option test</title>');return
  file=ROOT/'web'/path.lstrip('/')
  if file.is_file() and path.endswith('.js'):request.fulfill(content_type='text/javascript',body=file.read_text('utf-8'))
  else:request.fulfill(status=404,body='Missing test module')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True);page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
  page.evaluate('''async()=>{const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');const {createNativeOptionStorage}=await import('/petz/native-option-storage.js');const {createNativeOptionWriting}=await import('/petz/native-option-writing.js');const {createBrowserOptionPlatform}=await import('/petz/browser-option-platform.js');const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage:localStorage,namespace:'isolated-native-options-check'}),world={...heap.hostServices,...platform.hostServices},owner=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));createNativeOptionWriting(world).write(owner,'Audio On',Uint8Array.of(1),1,3);if(platform.diagnostics().openKeys!==0||heap.stackDiagnostics().frames!==0)throw Error('unbalanced write');}''')
  page.reload()
  result=page.evaluate('''async()=>{const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');const {createNativeOptionStorage}=await import('/petz/native-option-storage.js');const {createBrowserOptionPlatform}=await import('/petz/browser-option-platform.js');const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage:localStorage,namespace:'isolated-native-options-check'}),api=createNativeOptionStorage(platform.hostServices),owner=api.initialize(heap.registerStaticStorage(new Uint8Array(0x3000))),value=Uint8Array.of(0);const read=api.read(owner,'audio on',value,1,3,1);return {read,value:[...value],diagnostics:platform.diagnostics()};}''')
  assert result=={'read':True,'value':[1],'diagnostics':{'openKeys':0}},result
  browser.close();print('Edge options: native writer and reader persisted exact bytes across reload through isolated real localStorage; handles balanced.')
if __name__=='__main__':main()
