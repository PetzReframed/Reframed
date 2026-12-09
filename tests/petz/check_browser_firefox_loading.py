"""Firefox cold startup and same-page warm reload with real image preparation.

Uses an isolated browser context, never an installed profile. Set PETZ_CHECK_WEBKIT=1
for the existing Firefox test opt-in; PLAYWRIGHT_BROWSERS_PATH may select a local
Playwright install. --web-root accepts checked source or a compiled release directory.
"""
import argparse
import asyncio
import json
import re
import threading
import time
from pathlib import Path
from playwright.async_api import async_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

PACKET=re.compile(r'/api/native-application/[a-f0-9]{64}\.(?:bin|json)(?:\?|$)')
OBSERVE="""window.loadingProbe={images:false,lastImage:null};new MutationObserver(()=>{
 for(const e of document.querySelectorAll('[role=status]'))if(e.textContent.startsWith('Preparing game files (')){
  loadingProbe.images=true;loadingProbe.lastImage=e.textContent;
 }}).observe(document,{childList:true,subtree:true,characterData:true});"""
STATE="""()=>{const s=window.loadingEntry?.applicationSession?.snapshot();return{
 phase:s?.phase??null,tick:s?.application?.tick??0,error:s?.error??null,
 images:window.loadingProbe?.images??false,lastImage:window.loadingProbe?.lastImage??null,
 statuses:[...document.querySelectorAll('[role=status],[role=alert]')].filter(e=>e.getClientRects().length).map(e=>e.textContent)}}"""

async def check(origin, runtime, seconds):
 async with async_playwright() as p:
  browser=await p.firefox.launch(headless=True)
  try:
   context=await browser.new_context(viewport={'width':1200,'height':900})
   try:
    await context.add_init_script(OBSERVE)
    page=await context.new_page();errors=[];packets=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda message:errors.append(message.text) if message.type=='error' else None)
    page.on('requestfailed',lambda request:errors.append(request.url+': '+str(request.failure)))
    page.on('request',lambda request:packets.append(request.url) if PACKET.search(request.url) else None)
    page.on('response',lambda response:errors.append(f'HTTP {response.status}: {response.url}') if response.status>=400 and not response.url.endswith('/favicon.ico') else None)
    results=[]
    for warmth in ['cold','warm']:
     packets.clear();started=time.monotonic()
     if warmth=='cold':await page.goto(origin+'/petz/?runtime='+runtime,wait_until='domcontentloaded',timeout=60000)
     else:await page.reload(wait_until='domcontentloaded',timeout=60000)
     await page.evaluate("void import([...document.scripts].find(s=>s.type==='module'&&new URL(s.src).pathname.endsWith('/petz/app.js')).src).then(m=>window.loadingEntry=m)")
     state={}
     while time.monotonic()-started<seconds:
      state=await asyncio.wait_for(page.evaluate(STATE),timeout=10)
      assert not errors and not state['error'],{'warmth':warmth,'state':state,'errors':errors}
      if state['phase']=='playing' and state['tick']>=20:break
      await asyncio.sleep(.25)
     assert state.get('phase')=='playing' and state.get('tick',0)>=20,{'warmth':warmth,'state':state,'seconds':seconds}
     assert state['images'],{'warmth':warmth,'missing':'visible image preparation progress','state':state}
     if warmth=='warm':assert not packets,{'unexpectedPacketRequests':packets}
     worker=any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
     assert worker==(runtime=='worker'),{'runtime':runtime,'workers':[w.url for w in page.workers]}
     result={'warmth':warmth,'seconds':round(time.monotonic()-started,2),'tick':state['tick'],'lastImage':state['lastImage'],'packetRequests':len(packets),'errors':len(errors)}
     results.append(result);print(json.dumps(result),flush=True)
    return {'browser':browser.version,'runtime':runtime,'runs':results}
   finally:await context.close()
  finally:await browser.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--web-root',type=Path)
 parser.add_argument('--runtime',choices=['worker','main'],default='worker')
 parser.add_argument('--seconds',type=int,default=150)
 args=parser.parse_args();kwargs={'runtime_config':{'hidden':[],'disabled':[],'skipPregame':True}};releases=None;server_type=PetzHTTPServer
 if args.web_root:
  web=args.web_root.resolve()
  if (web/'current.json').is_file():
   from deploy.web_releases import WebReleases
   from deploy.server import production_handler,GameServer
   releases=WebReleases(web);server_type=GameServer
  else:kwargs['web_root']=web
 base=handler_for(load_project_assets(),**kwargs)
 if releases is not None:base=production_handler(base,releases=releases)
 class Handler(base):
  def log_message(self,*args):pass
 server=server_type(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:print(json.dumps(asyncio.run(check(f'http://127.0.0.1:{server.server_port}',args.runtime,args.seconds))),flush=True)
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
