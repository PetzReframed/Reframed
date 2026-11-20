"""Actual module worker/host error transport; game runtime and resource loading are isolated."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT=Path(__file__).parents[2]
RUNTIME="""
export async function createBrowserNativeApplication(options){
 const fault=()=>Object.assign(Error('Worker transport failure'),{name:'NativeFailure',nativeCode:options.uiConfiguration.testCode});
 return {initialize(){if(options.uiConfiguration.testCommand)throw fault();return true;},
 start(){setTimeout(()=>options.onFailure(fault()),0);},stop(){},close:async()=>true,gameSpeed:{subscribe(){}},
 snapshot:()=>({state:'initialized',scene:'Family Room',tick:7})};
}
"""

def main():
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?',1)[0];status=200;kind='text/javascript'
   if path=='/':kind,body='text/html',b'<div id="game"></div>'
   elif path=='/petz/browser-native-application.js':body=RUNTIME.encode()
   elif path=='/petz/native-application-loader.js':body=b'export async function loadNativeApplicationPayload(){return {};}'
   elif path=='/petz/browser-native-pet-storage.js':body=b'export async function openBrowserNativePetStorage(){return {};}'
   elif path.startswith('/') and '/' not in path[1:] and (ROOT/'web'/path[1:]).is_file():body=(ROOT/'web'/path[1:]).read_bytes()
   else:status,kind,body=404,'text/plain',b'No test resource'
   self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(body)))
   self.send_header('Cross-Origin-Opener-Policy','same-origin');self.send_header('Cross-Origin-Embedder-Policy','require-corp');self.end_headers();self.wfile.write(body)
 # The worker's cold module graph overflows the standard five-connection backlog.
 class Server(ThreadingHTTPServer):request_queue_size=128
 server=Server(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/')
    results=page.evaluate("""async()=>{
     const {createBrowserNativeApplicationWorker}=await import('/petz/browser-native-application-host.js');
     const {createBrowserErrorReport}=await import('/petz/browser-error-report.js');
     const audio=new AudioContext(),results=[];
     try{for(const testCommand of [true,false])for(const testCode of [-1073741819,'not a native code']){
      let receive;const failed=new Promise(resolve=>receive=resolve);
      const runtime=await createBrowserNativeApplicationWorker({container:document.getElementById('game'),optionStorage:localStorage,audioContext:audio,viewport:()=>({left:0,top:0,right:1024,bottom:768}),uiConfiguration:{testCommand,testCode},onFailure:receive});
      try{let error;if(testCommand){try{await runtime.initialize();throw Error('Expected command rejection');}catch(reason){error=reason;}}
       else{await runtime.initialize();runtime.start();error=await failed;}
       const report=createBrowserErrorReport(error,{runtime:runtime.runtime,snapshot:runtime.snapshot()});
       results.push({testCommand,testCode,message:error.message,name:error.name,stack:error.stack,nativeCode:error.nativeCode,hasNativeCode:Object.hasOwn(error,'nativeCode'),text:report.text});
      }finally{await runtime.close();}
     }}finally{await audio.close();}return results;
    }""")
    assert len(results)==4
    for item in results:
     assert item['message']=='Worker transport failure' and item['name']=='NativeFailure',item
     assert '/petz/browser-native-application.js' in item['stack'] and 'Runtime: worker' in item['text'],item
     if isinstance(item['testCode'],int):assert item['nativeCode']==item['testCode'] and 'Native code: 0xC0000005' in item['text'],item
     else:assert not item['hasNativeCode'] and 'Native code:' not in item['text'],item
    print('Actual worker/host command rejection and fatal callback preserve message, name, stack, and optional integer nativeCode: 4 cases passed.')
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
