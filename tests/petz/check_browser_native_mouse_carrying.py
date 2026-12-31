"""Sustain an ordinary Family Room session and passively observe Mouse carrying.

The production page starts with an empty adopted roster, travels through the
real Go To menu, and runs at least1800 further Application updates. The observer
wraps the existing world dispatch only to record Mouse+330c/+3310 before and
after actual phase8 calls. It never changes native state, RNG, goals or input.
Elapsed coverage is reported separately from naturally observed carrying.
"""
import argparse
import hashlib
import json
import os
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel

ROOT=Path(__file__).parents[2]
ORIGINAL=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
OBSERVE="""async(R,C,G)=>{
 const {NATIVE_MOUSE_SPRITE_TABLES}=await import('/petz/native-mouse-sprite-construction.js');
 const {world,heap}=R.owners,original=world.dispatchWorldSpriteUpdateTask;
 if(typeof original!=='function')throw Error('Actual world dispatcher required');
 const observation=G.mouseCarryingObservation={start:R.snapshot().tick,updates:0,carriedBefore:0,carriedAfter:0,completedCarried:0,eligibleCompletedCarried:0,actors:{},samples:[],last:null};
 const nil=x=>x===null||x===0;
 const row=actor=>{const s=actor.execution,carried=s.field330c;return{tick:R.snapshot().tick,actor:heap.token(actor),state:s.field3d04,species:s.flag3d5c,carried:nil(carried)?null:heap.token(carried),carryIndex:s.field3310,carriedType:nil(carried)?null:carried.execution.field3ac4,carriedTable:nil(carried)?null:(carried.execution.field0?.address??carried.execution.field0?.module?.container??null),held:!nil(s.field32fc)};};
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){
  const watch=phase===8&&actor?.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root;
  let before;if(watch){before=row(actor);observation.last={before,completed:false};observation.updates++;const id=String(before.actor),stats=observation.actors[id]??={updates:0,states:[],carried:0};stats.updates++;if(!stats.states.includes(before.state))stats.states.push(before.state);if(before.carried!==null){observation.carriedBefore++;stats.carried++;}}
  const result=yield* original.call(this,actor,receiver,phase,...args);
  if(watch){const after=row(actor);observation.last={before,after,completed:true};if(after.carried!==null)observation.carriedAfter++;if(before.carried!==null&&after.carried!==null){observation.completedCarried++;if(before.carryIndex>=0&&after.carryIndex>=0)observation.eligibleCompletedCarried++;}if((before.carried!==null||after.carried!==null)&&observation.samples.length<30)observation.samples.push(observation.last);}
  return result;
 };return true;
}"""
READ="""(R,C,G)=>({observation:G.mouseCarryingObservation,runtime:R.snapshot(),roster:R.owners.world.global66aa04})"""

def run(browser,origin,runtime,ticks):
 original_hash=hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()
 context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page=context.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
  page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
  page.on('requestfailed',lambda r:errors.append(r.url+': '+str(r.failure)))
  page.on('response',lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
  def poll(expression,arg=None,timeout=300):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    state=page.evaluate(SNAPSHOT)
    if state['error'] or errors:
     print(json.dumps({'stage':'mouse-carrying-failure','snapshot':state,'errors':errors,'native':native(page,READ)}),flush=True)
     raise RuntimeError(state['error'] or str(errors))
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(100)
   raise AssertionError({'timeout':expression,'snapshot':page.evaluate(SNAPSHOT),'native':native(page,READ)})
  page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
  poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
  assert ('worker' if application_worker(page) else 'main')==runtime
  assert native(page,AREA)=='Adoption Center'
  native(page,OBSERVE)
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  entry=travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room');start=tick()
  assert native(page,'R=>R.owners.world.global66aa04')==0
  print(json.dumps({'stage':'family-room-sustained-start','runtime':runtime,'tick':start,'roster':0}),flush=True)
  for target in range(start+300,start+ticks+300,300):
   target=min(target,start+ticks);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',target,600)
   current=native(page,READ);o=current['observation'];print(json.dumps({'stage':'mouse-carrying-progress','tick':current['runtime']['tick'],'elapsed':current['runtime']['tick']-start,'mouseUpdates':o['updates'],'carriedBefore':o['carriedBefore'],'carriedAfter':o['carriedAfter'],'eligibleCompletedCarried':o['eligibleCompletedCarried'],'actors':o['actors']}),flush=True)
  final=native(page,READ);assert final['runtime']['tick']-start>=ticks
  assert native(page,AREA)=='Family Room' and final['roster']==0
  assert final['runtime']['stack']=={'frames':0,'bytes':0},final
  assert final['runtime']['display']['leases']==0 and final['runtime']['intro']['paints']==0,final
  assert not errors,errors
  assert hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()==original_hash
  screenshot=ROOT/f'local/browser-mouse-carrying-{runtime}.png';page.screenshot(path=str(screenshot))
  result={'runtime':runtime,'entryTick':entry['tick'],'startTick':start,'elapsedTicks':final['runtime']['tick']-start,'naturalCarryingObserved':final['observation']['eligibleCompletedCarried']>0,'native':final,'originalHash':original_hash,'screenshot':str(screenshot)}
  print(json.dumps({'stage':'mouse-carrying-sustained-accepted','result':result}),flush=True);return result
 finally:context.close()

def main():
 if not os.environ.get('PETZ_GAME_DIR'):raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');parser.add_argument('--ticks',type=int,default=1800);args=parser.parse_args()
 if args.ticks<1800:parser.error('at least1800 ordinary updates required')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.ticks)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
