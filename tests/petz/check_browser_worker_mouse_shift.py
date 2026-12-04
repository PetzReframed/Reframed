"""Targeted native Mouse +108 fixture in the real Application module worker.

Uses the production worker/host transport and unchanged native modules with an
isolated Application/resource-loading wrapper. This is component branch coverage,
not natural Family Room carrying. Also proves the old missing-class gate fails by
changing only the isolated HTTP response; production files stay untouched.
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import re
import threading
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).parents[2]
WEB = (ROOT / 'web').resolve()
# The kinds of file the page loads: modules, the English catalog (a JSON module) and the WebAssembly kernels.
TYPES = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'}
RUNTIME = """
import {runMouseShiftFixture} from '/tests/petz/native-mouse-shift-fixture.js';
export async function createBrowserNativeApplication(){
 let result=null;
 return {initialize(){result=runMouseShiftFixture();return true;},start(){},stop(){},close:async()=>true,gameSpeed:{subscribe(){}},
 snapshot:()=>({state:result?'initialized':'prepared',fixture:result,worker:typeof document==='undefined'&&typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope})};
}
"""
RUN = """async()=>{
 const {createBrowserNativeApplicationWorker}=await import('/petz/browser-native-application-host.js');
 const audio=new AudioContext();let runtime;
 try{runtime=await createBrowserNativeApplicationWorker({container:document.getElementById('game'),optionStorage:localStorage,audioContext:audio,viewport:()=>({left:0,top:0,right:1024,bottom:768})});
  try{await runtime.initialize();return{runtime:runtime.runtime,...runtime.snapshot()};}
  catch(error){return{runtime:runtime.runtime,error:error.message,stack:error.stack};}
 }finally{if(runtime)await runtime.close();await audio.close();}
}"""


def stub(name,own):
 """A stand-in for web/petz/<name>: its own functions, and every other name the real module exports as a function
 that does nothing, so that the worker's other modules that import from it still link."""
 names=set(re.findall(rb'export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)',(WEB/'petz'/name).read_bytes()))
 names-=set(re.findall(rb'export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)',own))
 return own+b''.join(b'\nexport function '+n+b'(){}' for n in sorted(names))


def main():
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?',1)[0];status=200;kind='text/javascript'
   if path=='/':kind,body='text/html',b'<div id="game"></div>'
   elif path=='/petz/browser-native-application.js':body=RUNTIME.encode()
   elif path=='/petz/native-application-loader.js':
    # The worker's start opens the bundle (native-asset-store.js withNativeApplicationAssets): an empty one gives the
    # empty payload the fixture runs on.
    body=stub('native-application-loader.js',b'export async function loadNativeApplicationPayload(){return {};}\n'
              b'export async function openNativeApplicationBundle(){return {files:[],async loadModules(){},payload(){return {};}};}')
   elif path=='/petz/browser-native-pet-storage.js':body=stub('browser-native-pet-storage.js',b'export async function openBrowserNativePetStorage(){return {};}')
   elif path=='/tests/petz/native-mouse-shift-fixture.js':body=(ROOT/path[1:]).read_bytes()
   else:
    # A file of web/, at the address the site gives it (/petz/, /shared/, /vendor/ and /content/ are web/'s folders, as
    # the page's and the worker's imports name them) or under /web/ (the fixture's ../../web/ imports). Nothing outside
    # web/ is served.
    file=(WEB/path.removeprefix('/web/').removeprefix('/')).resolve()
    if file.is_relative_to(WEB) and file.suffix in TYPES and file.is_file():
     kind,body=TYPES[file.suffix],file.read_bytes()
     if self.server.old_gate and file==WEB/'petz'/'native-shift-sprite-update.js':
      # A gate that does not know the Mouse root table (0x5b7124), as before the MouseSprite class was verified.
      gate=b'if (!isNativeFrameActorTable(table)) fail('
      assert body.count(gate)==1,'Expected precise canonical AlpoSprite gate'
      body=body.replace(gate,b'if (table?.address===0x5b7124 || !isNativeFrameActorTable(table)) fail(')
    else:status,kind,body=404,'text/plain',b'No test resource'
   self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(body)))
   self.send_header('Cross-Origin-Opener-Policy','same-origin');self.send_header('Cross-Origin-Embedder-Policy','require-corp');self.end_headers();self.wfile.write(body)
 # The worker's cold module graph overflows the standard five-connection backlog.
 class Server(ThreadingHTTPServer):request_queue_size=128
 server=Server(('127.0.0.1',0),Handler);server.old_gate=False
 threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    for old in [False,True]:
     server.old_gate=old
     context=browser.new_context()
     try:
      page=context.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
      page.goto(f'http://127.0.0.1:{server.server_port}/');result=page.evaluate(RUN)
      assert result['runtime']=='worker',result
      if old:
       assert result.get('error')=='Native shift sprite update requires invokeNativeShiftSpriteUpdateVirtual.',result
       assert 'native-shift-sprite-update.js' in result['stack'],result
      else:
       assert result['worker'] and result['state']=='initialized',result
       fixture=result['fixture'];assert fixture['rect']==[118,80,158,140] and fixture['dirty']==1,fixture
       assert fixture['regions']==[[118,80,158,140],[300,400,330,450]],fixture
       assert fixture['stack']=={'frames':0,'bytes':0},fixture
       assert 'invokeNativeShiftSpriteUpdateVirtual' in fixture['unknownError'],fixture
      assert not errors,errors
      print(json.dumps({'oldGate':old,**result}),flush=True)
     finally:context.close()
   finally:browser.close()
 finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
