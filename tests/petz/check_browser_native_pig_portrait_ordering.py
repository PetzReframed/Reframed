"""Pig portrait equal-depth eye regression, public refresh, saved Case preview and strict shutdown.
Diagnostic input replays captured incoming draw order; pose, model, and native sort remain unchanged.
Warm the same input first: original cache hits publish fewer pose outputs than misses.
Compare actual render poses (excluding only allocation identity) before pixel equality.
Its subjects are a sow and a boar made by the port's own adoption (tests/petz/build-test-pets.mjs); a fresh profile and free server port.
Checks capture/persistence/canvas, not settled gameplay admission; records actor state/host.
"""
import argparse, hashlib, json, subprocess, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_pet_portrait import STORED, LIVE, MENU_PICTURE, PALETTE243, save_png, rgb_rows
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.native_application_context import native, wait_native
ROOT = Path(__file__).resolve().parents[2]
MENU_PICTURE = MENU_PICTURE.replace('canvas[data-menu-picture]', '[data-menu-highlight=true] canvas[data-menu-picture]')
LIVE_METADATA = r'''(R,C,G)=>{const {heap,world,manager}=R.owners;return manager.actors.slice(0,manager.actorCount).flatMap(a=>{try{const s=a.execution,info=s.field4b64,b=heap.bytes(info.field5bbb4.field8);return[{name:String.fromCharCode(...b.subarray(0,b.indexOf(0))),id:s.field3694&65535,partner:(s.field4900<<16)>>16,mother:(s.field4902<<16)>>16,state:s.field3d04,inCurrentArea:s.field3b58?.fieldc===world.global66a820,hostToken:heap.token(s.field3b64),rect:[s.field140,s.field144,s.field148,s.field14c]}];}catch{return [];}});}'''
LIVE_NAME = '''(R,C,G,name)=>{const {heap,manager}=R.owners;return manager.actors.slice(0,manager.actorCount).some(a=>{try{const b=heap.bytes(a.execution.field4b64.field5bbb4.field8);return String.fromCharCode(...b.subarray(0,b.indexOf(0)))===name;}catch{return false;}});}'''
INSTALL = r'''async R=>{
 const {createNativeBallzDrawing}=await import('/petz/native-ballz-drawing.js');
 const {world,heap}=R.owners, old=world.drawNativeBallz459140,had=Object.hasOwn(world,'drawNativeBallz459140'),draw=createNativeBallzDrawing(world).draw,rows=[];
 world.drawNativeBallz459140=(actor,model,...args)=>{const bytes=heap.bytes(model,0x78e8,1),n=model.field150+model.field10c0,b=heap.bytes(actor.execution.field4b64.field5bbb4.field8),pose=args[2],row={name:String.fromCharCode(...b.subarray(0,b.indexOf(0))),id:actor.execution.field3694&65535,partner:(actor.execution.field4900<<16)>>16,mother:(actor.execution.field4902<<16)>>16,fitScale:[pose.field14,pose.field3c],snapshotSize:[args[0].field14-32,args[0].field18-32],before:bytes[0],orderBefore:Array.from(model.field9a20.slice(0,n))};
 try{return old?old(actor,model,...args):draw(actor,model,...args);}finally{row.after=bytes[0];row.orderAfter=Array.from(model.field9a20.slice(0,n));rows.push(row);}};
 R.owners.world.portraitOrderCheck={rows,restore(){if(had)world.drawNativeBallz459140=old;else delete world.drawNativeBallz459140;}};
}'''
ORDER_CHECK = r"""async(R,C,G,names)=>{
 const {world,heap,manager}=R.owners,{createNativePetPicture}=await import('/petz/native-pet-picture.js'),capture=createNativePetPicture(world).capture,record=[];const {createNativeBallzDrawing}=await import('/petz/native-ballz-drawing.js');
 const captured=[46, 45, 24, 36, 44, 40, 43, 35, 34, 60, 61, 59, 33, 37, 62, 47, 58, 57, 31, 49, 42, 84, 48, 20, 19, 12, 0, 22, 21, 16, 50, 54, 96, 93, 30, 6, 79, 91, 7, 23, 88, 94, 97, 53, 18, 86, 98, 52, 92, 13, 4, 85, 95, 89, 51, 9, 28, 81, 87, 90, 5, 80, 29, 3, 11, 10, 27, 25, 63, 1, 2, 26, 78, 77, 32, 56, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 65, 8, 82, 83, 39, 14, 15, 38, 64, 17, 41, 55];
 for(const name of names){const actor=manager.actors.slice(0,manager.actorCount).find(a=>{try{const b=heap.bytes(a.execution.field4b64.field5bbb4.field8);return String.fromCharCode(...b.subarray(0,b.indexOf(0)))===name;}catch{return false;}});if(!actor)throw Error('Missing actual pet '+name);
  const info=actor.execution.field4b64,ballz=actor.execution.field3080,total=ballz.field150+ballz.field10c0,initial=Array.from(ballz.field9a20.slice(0,total)),pose=Array.from(heap.bytes(info,0x44f0,0x134));
  if(total!==captured.length)throw Error('Captured order requires original Pig geometry');
  const read=()=>{const bitmap=heap.readPointer(info,0x1404),handle=heap.readPointer(bitmap,4),bytes=world.globalLock(handle);try{return Array.from(bytes.slice(0,25960));}finally{world.globalUnlock(handle);}};
  const oldDraw=world.drawNativeBallz459140;let drawPoses=[];world.drawNativeBallz459140=(owner,model,...args)=>{try{return oldDraw?oldDraw(owner,model,...args):createNativeBallzDrawing(world).draw(owner,model,...args);}finally{const b=heap.bytes(args[2]),words=Array.from(new Uint32Array(b.buffer,b.byteOffset,77));words[0xe4/4]=0;drawPoses.push({owner:heap.token(owner),pose:words,order:Array.from(model.field9a20.slice(0,model.field150+model.field10c0))});}};try{capture(actor);ballz.field9a20.set(captured);drawPoses=[];capture(actor);const warmup={label:'First seeded capture; original cold/warm pose outputs may differ',dib:read(),drawPoses:drawPoses.slice()};const rows=[];for(const mode of ['bad','good']){const incoming=captured.slice();if(mode==='good'){const eye=incoming.indexOf(32),muzzle=incoming.indexOf(56);[incoming[eye],incoming[muzzle]]=[incoming[muzzle],incoming[eye]];}ballz.field9a20.set(incoming);drawPoses=[];capture(actor);const restored=Array.from(ballz.field9a20.slice(0,total));rows.push({mode,drawPoses,incoming,restored,orderRestored:incoming.every((v,i)=>restored[i]===v),dib:read()});}
   record.push({name,warmup,rows,drawPosesEqual:JSON.stringify(rows[0].drawPoses)===JSON.stringify(rows[1].drawPoses),poseUnchanged:pose.every((v,i)=>heap.bytes(info,0x44f0,0x134)[i]===v),pixelsEqual:rows[0].dib.every((v,i)=>rows[1].dib[i]===v)});
  }finally{ballz.field9a20.set(initial);if(oldDraw===undefined)delete world.drawNativeBallz459140;else world.drawNativeBallz459140=oldDraw;}
 }
 return record;
}"""
class ObservedSession(soak.Session):
 def check(self):
  state=super().check()
  dialogs=self.page.evaluate("()=>Array.from(document.querySelectorAll('[data-native-dialog-id]')).filter(d=>d.getClientRects().length).map(d=>({id:d.getAttribute('data-native-dialog-id'),text:d.innerText}))")
  signature=json.dumps([state.get('phase'),dialogs],sort_keys=True)
  if signature!=getattr(self,'_portrait_stage',None):
   self._portrait_stage=signature
   print(json.dumps({'stage':'session-progress','phase':state.get('phase'),'dialogs':dialogs}),flush=True)
  return state

# A grown sow and a grown boar; the second is adopted with the first already in the home, so each has its own ID.
PIGS=[{'name':'Sow','species':'dog','breed':'Pig','sex':'female','age':60,'lnzSeed':18,'pigsBunnies':True},
      {'name':'Boar','species':'dog','breed':'Pig','sex':'male','age':60,'lnzSeed':68,'pigsBunnies':True}]
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--runtime',choices=['main','worker'],required=True);parser.add_argument('--out',type=Path,default=ROOT/'local/portrait-order');args=parser.parse_args()
 out=args.out/args.runtime;out.mkdir(parents=True,exist_ok=True)
 built=json.loads(subprocess.run(['node',str(ROOT/'tests/petz/build-test-pets.mjs'),str(out/'pets'),*[json.dumps(pig) for pig in PIGS]],cwd=ROOT,check=True,stdout=subprocess.PIPE,text=True).stdout.strip().splitlines()[-1])
 names=[pig['name'] for pig in PIGS];paths=[Path(pet['file']) for pet in built]
 sources=[ROOT/'web'/('shared' if (ROOT/'web'/'shared'/n).is_file() else 'petz')/n for n in ['native-pet-picture.js','native-ballz-drawing.js','native-ballz-storage.js','native-ballz-draw-order.js']]
 pin=lambda files:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
 before=pin(paths+sources);result={'runtime':args.runtime,'pinsBefore':before};session=None
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 print(json.dumps({'stage':'server-ready','runtime':args.runtime,'port':server.server_port,'files':[p.name for p in paths]}),flush=True)
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    soak.ADOPTED=out/'pets'
    print(json.dumps({'stage':'session-start','runtime':args.runtime}),flush=True)
    # Retain the partially constructed session if import/startup fails.
    session=ObservedSession.__new__(ObservedSession)
    try:session.__init__(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[p.name for p in paths],lambda x:print(x,flush=True))
    except Exception as error:
     failure={'stage':'session-failed','runtime':args.runtime,'error':repr(error),'errors':getattr(session,'errors',[])}
     if hasattr(session,'page'):
      try:failure['page']=session.page.evaluate("()=>({snapshot:window.entryModule?.applicationSession?.snapshot(),dialogs:Array.from(document.querySelectorAll('[role=dialog],[role=alertdialog]')).filter(d=>d.getClientRects().length).map(d=>({id:d.getAttribute('data-native-dialog-id'),text:d.innerText})),status:Array.from(document.querySelectorAll('[role=status],[role=alert]')).map(d=>d.textContent)})")
      except Exception as diagnostic_error:failure['diagnosticError']=repr(diagnostic_error)
      try:session.page.screenshot(path=str(out/'session-failed.png'),timeout=5000)
      except Exception as screenshot_error:failure['screenshotError']=repr(screenshot_error)
     result['failure']=failure;print(json.dumps(failure),flush=True);raise
    page=session.page
    print(json.dumps({'stage':'session-ready','runtime':args.runtime}),flush=True)
    assert session.runtime==args.runtime
    result['startingArea']=native(page,AREA);print(json.dumps({'stage':'starting-area','area':result['startingArea']}),flush=True)
    if result['startingArea']!='Family Room':travel(page,session.poll,session.tick,'global66ab54',0x3ca4,'Family Room')
    print(json.dumps({'stage':'scene-ready','scene':native(page,AREA)}),flush=True)
    def popup():
     slot=native(page,soak.CASE_SLOT);assert slot
     page.mouse.move(slot['x'],slot['y']);page.mouse.down();session.wait(2);page.mouse.up();session.poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=60)
     return page.locator('[data-native-popup=true]')
    def named_row(popup,name):
     ids=native(page,r'''(R,C,G,name)=>{const {world,heap}=R.owners,out=[];for(let i=0;i<world.global66aa04;i++){const info=heap.readPointer(world.global66aa10,i*16+12);if(!info)continue;const b=heap.bytes(info.field5bbb4.field8),text=String.fromCharCode(...b.subarray(0,b.indexOf(0)));if(text===name){const raw=heap.bytes(world.global66aa00,i*0x430,2);out.push(new DataView(raw.buffer,raw.byteOffset,2).getUint16(0,true));}}return out;}''',name)
     assert len(ids)==1,(name,ids);result.setdefault('menuCommandIds',{})[name]=ids[0]
     rows=popup.locator(f'[data-command-id="{ids[0]}"]');assert rows.count()==1,(name,ids,rows.count());return rows
    for name in names:
     if not native(page,LIVE_NAME,name):named_row(popup(),name).click();wait_native(page,LIVE_NAME,name,timeout=60)
    session.wait(40)
    print(json.dumps({'stage':'admission-complete','actors':native(page,LIVE_METADATA),'scope':'Actor availability only; settled gameplay admission is not asserted.'}),flush=True)
    def debug(label):
     menu(page,'^Debug Options');panel=page.locator('[data-browser-options=debug]');panel.wait_for(state='visible');panel.get_by_role('button',name=label,exact=True).click();wait_native(page,'R=>R.debugOptions.status().'+('paused' if label=='Pause' else 'running'),timeout=45);panel.get_by_role('button',name='Close',exact=True).click()
    debug('Pause');result['beforeRetake']=native(page,LIVE_METADATA);result['originalPictures']={}
    for name in names:
     original=native(page,STORED,name+'.pet');assert original and original['picture'];save_png(original['picture'],out/(name+'-before-retake.png'));result['originalPictures'][name]=hashlib.sha256(bytes(original['picture'])).hexdigest()
    result['controlledOrder']=native(page,ORDER_CHECK,names)
    for controlled in result['controlledOrder']:
     save_png(controlled['warmup']['dib'],out/(controlled['name']+'-first-seeded-warmup.png'))
     for row in controlled['rows']:save_png(row['dib'],out/(controlled['name']+'-order-'+row['mode']+'.png'))
     assert controlled['poseUnchanged'] and controlled['drawPosesEqual'] and controlled['pixelsEqual'] and all(row['orderRestored'] for row in controlled['rows']),(controlled['name'],'controlled incoming-order regression')
    native(page,INSTALL)
    print(json.dumps({'stage':'paused-capture-actors','runtime':args.runtime}),flush=True)
    try:
     menu(page,'^Cheat Options');panel=page.locator('[data-browser-options=cheat]');panel.wait_for(state='visible');panel.get_by_role('button',name='Retake all pictures',exact=True).click()
     session.poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'",timeout=60)
     assert panel.locator('[role=alert]').inner_text()==''
     result['refreshStatus']=panel.locator('[role=status]').first.inner_text();panel.get_by_role('button',name='Close',exact=True).click()
     result['draws']=native(page,'R=>R.owners.world.portraitOrderCheck.rows')
    finally:native(page,'R=>{R.owners.world.portraitOrderCheck.restore();delete R.owners.world.portraitOrderCheck;}')
    for name in names:
     rows=[r for r in result['draws'] if r['name']==name];assert rows and all(r['before']==1 and r['after']==0 for r in rows),(name,rows)
    live_pictures=native(page,LIVE);retaken={p['name']:p['dib'] for p in live_pictures};result['linkedPartners']={}
    for name in names:
     parent=next(p for p in live_pictures if p['name']==name)
     if parent['partner']!=-1:
      child=next(p for p in live_pictures if p['id']==parent['partner']);rows=[r for r in result['draws'] if r['id']==child['id'] and r['snapshotSize']==[72,53]];assert rows and all(r['before']==1 and r['after']==0 for r in rows),(name,child['id'],rows);result['linkedPartners'][name]={'id':child['id'],'name':child['name'],'mother':child['mother'],'draws':rows}
    for name in names:
     stored=native(page,STORED,name+'.pet');assert stored['picture']==retaken[name], 'Public Retake persisted the live picture'
     parent=next(p for p in live_pictures if p['name']==name);children=[p for p in live_pictures if p['mother']==parent['id'] and p['dependent']];kids=[dib for dib in stored['kids'] if dib];result.setdefault('savedChildren',{})[name]={'hashes':[hashlib.sha256(bytes(dib)).hexdigest() for dib in kids],'liveMatches':[{'id':child['id'],'name':child['name'],'matches':child['dib'] in kids} for child in children]};assert all(child['dib'] in kids for child in children),(name,result['savedChildren'][name])
    print(json.dumps({'stage':'retake-persisted','runtime':args.runtime,'status':result['refreshStatus']}),flush=True)
    debug('Resume');result['pictures']={};palette=native(page,PALETTE243)
    for name in names:
     stored=native(page,STORED,name+'.pet');assert stored and stored['picture'];dib=stored['picture'];save_png(dib,out/(name+'-stored.png'))
     # Inspect the native menu without returning a pet (which retakes its picture).
     native(page,"async R=>{const {createNativeCasePetPopup}=await import('/petz/native-case-pet-popup.js');createNativeCasePetPopup(R.owners.world).show(R.owners.world.global66ab54,0);}")
     session.poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=60)
     row=named_row(page.locator('[data-native-popup=true]'),name);box=row.bounding_box();page.mouse.move(box['x']+box['width']/2,box['y']+min(8,box['height']/2));session.poll("()=>document.querySelector('[data-native-popup=true] [data-menu-highlight=true] canvas[data-menu-picture]')!==null",timeout=60)
     shown=page.evaluate(MENU_PICTURE);converted=list(dib);converted[1012:1016]=palette;converted[40:25960]=[243 if v==253 else v for v in converted[40:25960]]
     expected=[v for r in rgb_rows(converted) for v in r]
     try:session.poll('expected=>{const c=document.querySelector("[data-native-popup=true] [data-menu-highlight=true] canvas[data-menu-picture]");if(!c)return false;const p=c.getContext("2d").getImageData(0,0,c.width,c.height).data;return expected.every((v,i)=>p[Math.floor(i/3)*4+i%3]===v);}',expected,timeout=30)
     finally:
      page.screenshot(path=str(out/(name+'-case.png')));(out/(name+'-canvas.json')).write_text(json.dumps(page.evaluate(MENU_PICTURE)))
     page.screenshot(path=str(out/(name+'-case.png')));page.keyboard.press('Escape');session.poll("()=>document.querySelector('[data-native-popup=true]')===null",timeout=60)
     result['pictures'][name]={'sha256':hashlib.sha256(bytes(dib[:25960])).hexdigest(),'menuMatches':True}
    close_observed(page,session.poll,lambda x:result.update(closed=x));assert not session.errors;result['status']='passed'
   except Exception as error:
    result.setdefault('failure',{'stage':'check-failed','runtime':args.runtime,'error':repr(error)})
    if session and hasattr(session,'page'):
     try:result['failure']['dialogs']=session.page.locator('[role=dialog],[role=alertdialog]').all_inner_texts();session.page.screenshot(path=str(out/'failed.png'),timeout=5000)
     except Exception as diagnostic_error:result['failure']['diagnosticError']=repr(diagnostic_error)
    if session and hasattr(session,'page'):
     try:close_observed(session.page,session.poll,lambda x:result.update(failureClosed=x))
     except Exception as close_error:result['closeError']=repr(close_error)
    print(json.dumps(result['failure']),flush=True);raise
   finally:
    if session and hasattr(session,'context'):session.close()
    browser.close()
 finally:
  server.shutdown();server.server_close();result['pinsAfter']=pin(paths+sources);result['pinsUnchanged']=before==result['pinsAfter'];(out/'evidence.json').write_text(json.dumps(result,indent=2))
 print(json.dumps({'stage':'passed','runtime':args.runtime,'pictures':result['pictures'],'pinsUnchanged':result['pinsUnchanged'],'closed':result['closed']}),flush=True)
 assert result['pinsUnchanged']
if __name__=='__main__':main()

