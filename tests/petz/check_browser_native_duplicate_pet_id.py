"""Two stored copies of one saved pet (same pet ID, different file names) at Run.

The page imports the unchanged built test pet twice under two file names and
presses Run. Original startup loading (4d93d0) gives one copy a new ID and
saves it with SaveAnAdoptedPet 4d9d20 under its own file name; both copies must
be in the roster with distinct IDs, in durable storage, and after a reload.
"""
import argparse
import json
import struct
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.built_pets import names, pet_files

ROOT=Path(__file__).parents[2]
FIXTURE='/tests/petz/native-browser-family-fixture.js'
NAMES=((names()['maleCat']+'.pet'),(names()['maleCat']+'Copy.pet'))
ROWS='(R,C)=>C.inspectFamily(R).rows.map(r=>({id:r.id,name:r.name,guid:r.guid}))'
DURABLE="async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),s=await openBrowserNativePetStorage(),f=await s.loadFiles();s.close();return f.map(x=>({name:x.name,id:x.bytes[0]|x.bytes[1]<<8,size:x.bytes.length}));}"

def run(browser,origin,runtime):
 original=pet_files('maleCat')['maleCat'].read_bytes();original_id=struct.unpack('<H',original[:2])[0]
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime,'originalId':original_id}
 try:
  page=context.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
  page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
  def start(label):
   page.get_by_role('button',name='Run',exact=True).click();intro=[];until=time.monotonic()+300
   while time.monotonic()<until:
    state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return s.error?{error:s.error.stack??String(s.error)}:{phase:s.phase,tick:s.application?.tick??0};}")
    if state.get('error') or errors:raise RuntimeError(json.dumps({'stage':label,'error':state.get('error'),'errors':errors}))
    if state['phase']=='playing' and state['tick']>=20:return intro
    dialogs=page.locator('[role=dialog][data-native-dialog-id]')
    if dialogs.count():
     node=dialogs.last;identity=node.get_attribute('data-native-dialog-id')
     for key in ('10001','10002'):
      button=node.locator(f'[data-native-control-id="{key}"]')
      if button.count() and button.is_enabled():intro.append(identity);button.click();break
    page.wait_for_timeout(100)
   raise AssertionError({'stage':label,'timeout':page.evaluate('()=>entryModule.applicationSession.snapshot()')})
  page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  for name in NAMES:
   page.locator('input[type=file]').set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':original})
   page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000);page.evaluate("()=>{for(const n of document.querySelectorAll('[role=status]'))n.textContent='';}")
  out['imported']=page.evaluate(DURABLE)
  assert sorted(f['name'] for f in out['imported'])==sorted(NAMES) and all(f['id']==original_id for f in out['imported']),out
  out['intro']=start('run');assert ('worker' if application_worker(page) else 'main')==runtime
  out['rows']=native(page,ROWS,fixtures=FIXTURE);out['durable']=page.evaluate(DURABLE)
  print(json.dumps({'stage':'duplicate-id-run',**out}),flush=True)
  rows={r['name']:r for r in out['rows']};assert sorted(rows)==[(names()['maleCat']),(names()['maleCat']+'Copy')],out
  ids={r['id'] for r in out['rows']};assert len(ids)==2 and original_id in ids and all(3000<=i<=3999 for i in ids),out
  # Registry identity repair (4d9190) also gives the same copy a new GUID; the 4d9d20 save stores both.
  assert rows[(names()['maleCat'])]['guid']!=rows[(names()['maleCat']+'Copy')]['guid'],out
  stored={f['name']:f['id'] for f in out['durable']};assert stored=={r['name']+'.pet':r['id'] for r in out['rows']},out
  page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  out['reloadIntro']=start('reload');out['reloadedRows']=native(page,ROWS,fixtures=FIXTURE);out['reloadedDurable']=page.evaluate(DURABLE)
  print(json.dumps({'stage':'duplicate-id-reload','rows':out['reloadedRows'],'durable':out['reloadedDurable']}),flush=True)
  assert sorted(out['reloadedRows'],key=lambda r:r['name'])==sorted(out['rows'],key=lambda r:r['name']),out
  assert out['reloadedDurable']==out['durable'],out
  assert pet_files('maleCat')['maleCat'].read_bytes()==original and not errors,errors
  return out
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['worker','main'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets())
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if urlsplit(self.path).path!=FIXTURE:return super().do_GET()
   body=(ROOT/'tests/petz/native-browser-family-fixture.js').read_bytes()
   self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
