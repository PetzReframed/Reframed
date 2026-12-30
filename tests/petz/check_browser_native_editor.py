"""Enter the original Editor page through real Go To input on the production page.

Uses the ordinary skip-pregame configuration and no native state, biology,
randomness or procedure overrides. This bounds acceptance to initial page252,
its native paint and opening/dismissing Advanced; later pages remain separate.
"""
import argparse
import json
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel

ROOT=Path(__file__).parents[2]
EDITOR="""R=>{const{world,heap}=R.owners,a=world.global66a820,s=world.getShlGlobals(),ptr=o=>heap.readPointer(a,o);return{scene:String.fromCharCode(...a.field32a.subarray(0,a.field32a.indexOf(0))),page:a.fielddd4,dialog:ptr(0xf60)!==null&&ptr(0xf60)!==0,backdrop:ptr(0xf24)!==null&&ptr(0xf24)!==0,preview:ptr(0xd3c)!==null&&ptr(0xd3c)!==0,shell550:s.field550,shell554:s.flag554,stack:heap.stackDiagnostics(),runtime:R.snapshot()};}"""

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime}
 try:
  page=context.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
  page.on('requestfailed',lambda r:errors.append(r.url+': '+str(r.failure)))
  page.on('response',lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
  page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
  def poll(expression,arg=None,timeout=240):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    state=page.evaluate(SNAPSHOT)
    if state['error'] or errors:
     print(json.dumps({'stage':'editor-failure','snapshot':state,'errors':errors,'dialogs':page.locator('[data-native-dialog-id]').evaluate_all('(nodes)=>nodes.map(n=>({id:n.dataset.nativeDialogId,text:n.innerText}))')}),flush=True)
     try:print(json.dumps({'native':native(page,EDITOR)}),flush=True)
     except Exception as error:print('Editor observation: '+str(error),flush=True)
     raise RuntimeError(state['error'] or str(errors))
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError({'timeout':expression,'snapshot':page.evaluate(SNAPSHOT)})
  page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
  assert ('worker' if application_worker(page) else 'main')==runtime
  assert native(page,AREA)=='Adoption Center'
  tick=lambda:page.evaluate(SNAPSHOT)['tick'];out['entry']=travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor')
  poll("()=>document.querySelector('[data-native-dialog-id=\"252\"]')!==null")
  dialog=page.locator('[data-native-dialog-id="252"]');assert dialog.get_attribute('aria-modal')=='false'
  out['initial']=native(page,EDITOR);out['dialogText']=dialog.inner_text();out['controls']=dialog.locator('[data-native-control-id]').evaluate_all('(nodes)=>nodes.map(n=>({id:n.dataset.nativeControlId,tag:n.tagName,hidden:getComputedStyle(n).display===\"none\",value:n.value??null}))')
  assert out['initial']['page']==0 and out['initial']['dialog'] and out['initial']['stack']=={'frames':0,'bytes':0},out
  assert out['initial']['runtime']['intro']['paints']==0 and out['initial']['runtime']['display']['leases']==0,out
  print(json.dumps({'stage':'editor-initial-page','state':out['initial'],'text':out['dialogText'],'controls':out['controls']}),flush=True)
  dialog.get_by_role('menuitem',name='Advanced',exact=True).click();poll("()=>document.querySelector('[data-native-dialog-id=\"252\"] [role=menu]')!==null")
  out['advanced']=dialog.locator('[role=menu] button').evaluate_all('(nodes)=>nodes.map(n=>({text:n.textContent,command:n.dataset.uiCommand,checked:n.getAttribute(\"aria-checked\"),disabled:n.disabled}))')
  assert [r['command'] for r in out['advanced']]==['20052','20053'],out
  assert sum(r['checked']=='true' for r in out['advanced'])==1,out
  page.keyboard.press('Escape');poll("()=>document.querySelector('[data-native-dialog-id=\"252\"] [role=menu]')===null")
  baseline=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline+20)
  out['continued']=native(page,EDITOR);assert out['continued']['page']==0 and out['continued']['dialog'] and out['continued']['stack']=={'frames':0,'bytes':0},out
  assert out['continued']['runtime']['intro']['paints']==0 and out['continued']['runtime']['display']['leases']==0,out
  out['screenshot']=str(ROOT/f'local/browser-editor-{runtime}.png');page.screenshot(path=out['screenshot']);assert not errors,errors
  print(json.dumps({'stage':'editor-entry-accepted','result':out}),flush=True);return out
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
