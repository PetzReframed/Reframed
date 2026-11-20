"""Original Intro dialog and DIB rendering driven by real offline Edge input."""
import json,re,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
def main():
 import sys
 sys.path.insert(0,str(ROOT))
 from server.petz.import_assets import load_project_assets
 from server.petz.native_intro_resources import native_intro_resource_packet
 payload=native_intro_resource_packet(load_project_assets())
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?',1)[0];status=200
   if path=='/':kind,body='text/html',b'<!doctype html><title>Original Intro modal check</title>'
   elif re.fullmatch(r'/(web|tests)/[a-z0-9-]+\.(js|mjs)',path) and (ROOT/path[1:]).is_file():kind,body='text/javascript',(ROOT/path[1:]).read_bytes()
   else:status,kind,body=404,'text/plain',b'Unknown test resource'
   self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 # The fixture's cold module graph overflows the standard five-connection backlog.
 class Server(ThreadingHTTPServer):request_queue_size=128
 server=Server(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    context=browser.new_context(viewport={'width':900,'height':700});page=context.new_page();page.goto(f'http://127.0.0.1:{server.server_port}')
    page.evaluate("async payload=>{window.introCase=await (await import('/tests/petz/browser-intro-dialog-fixture.mjs')).createIntroDialogBrowserCase(payload);}",payload)
    requests=[]
    def block(route):requests.append(route.request.url);route.abort()
    context.route('**/*',block);context.set_offline(True)
    page.evaluate('introCase.startSequence()');page.wait_for_function('introCase.status().error || introCase.status().dialogs===1')
    first=page.evaluate('introCase.status()');assert not first['error'],first
    assert first['ownerInert'] and first['visiblePixels'][0]>10000,first
    assert page.locator('[data-native-control-id="10000"]').is_disabled()
    page.locator('[data-native-control-id="2000"]').click()
    page.wait_for_function('introCase.status().error || introCase.status().dialogs===2')
    nested=page.evaluate('introCase.status()');assert not nested['error'],nested
    assert nested['stackFrames']>0,nested
    page.locator('[data-native-dialog-id="2000"] [data-native-control-id="1"]').click()
    page.wait_for_function('introCase.status().error || introCase.status().dialogs===1')
    assert not page.evaluate('introCase.status().error')
    page.locator('[data-native-control-id="10001"]').click();page.wait_for_function("document.querySelector('[data-native-dialog-id=\"2007\"]') || introCase.status().error")
    assert not page.evaluate('introCase.status().error')
    last=page.evaluate('introCase.status()');assert not last['error'],last
    assert page.locator('[data-native-control-id="10001"]').is_disabled()
    assert last['focus']=='10002' and last['visiblePixels'][0]>10000,last
    page.keyboard.press('Enter');page.wait_for_function('introCase.status().result===10002 || introCase.status().error')
    result=page.evaluate('introCase.finish()');assert not requests,requests
    # PETZ_SKIP_PREGAME: the same sequence completes with no page input.
    context.unroute('**/*');context.set_offline(False)
    page.evaluate("async payload=>{window.seen=[];new MutationObserver(()=>{for(const d of document.querySelectorAll('[role=dialog]'))if(seen.at(-1)!==d.dataset.nativeDialogId)seen.push(d.dataset.nativeDialogId);}).observe(document.body,{childList:true,subtree:true});window.introCase=await (await import('/tests/petz/browser-intro-dialog-fixture.mjs')).createIntroDialogBrowserCase(payload,{autoAdvance:true});}",payload)
    context.route('**/*',block);context.set_offline(True)
    page.evaluate('introCase.startSequence()');page.wait_for_function('introCase.status().result!==null || introCase.status().error')
    skipped=page.evaluate('introCase.finish()');assert skipped['result']==10002 and not skipped['error'],skipped
    seen=page.evaluate('seen');assert seen==['2006','2007'],seen;assert not requests,requests
    print(json.dumps({'firstPixels':first['visiblePixels'],'lastPixels':last['visiblePixels'],'nestedStackFrames':nested['stackFrames'],'final':result,'postLoadRequests':len(requests),'offline':True,'skipPregamePages':seen}),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
