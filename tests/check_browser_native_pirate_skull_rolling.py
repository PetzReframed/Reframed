"""Original Skull factory and real physics/animation, with controlled native velocity input.
No RNG/film/pose edits. Public pointer pickup/release retains ordinary strips.
"""
import argparse,hashlib,json,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.check_browser_native_options import start
from tests.check_browser_native_goto import travel
from tests.native_application_context import native
from tests.check_browser_native_snow_decoration import close_observed
STATE=r"""R=>{const{world:w,heap:h,windows}=R.owners,a=w.skullRollingProbe,s=a.execution,b=h.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),f=s.field3c24,c=windows.clientElement(w.getShlGlobals().field540),r=c.getBoundingClientRect();return{tick:R.snapshot().tick,rect:[s.field140,s.field144,s.field148,s.field14c],mode:s.field3c10,speed:d.getFloat64(0x3bd0,true),angle:d.getFloat64(0x3bd8,true),group:String.fromCharCode(...f.field10).split('\0')[0],frame:f.field112,held:s.field3c38===w.global66a338,queue:[f.field114.field98,f.field114.field90],transform:{left:r.left,top:r.top,sx:r.width/c.clientWidth,sy:r.height/c.clientHeight}};}"""
SPAWN=r"""async R=>{const{world:w,heap:h}=R.owners,{createNativeHostToyInitialization}=await import('/native-host-toy-initialization.js'),{createNativeHeapRecordViews}=await import('/native-actor-storage.js'),raw=h.registerStackStorage(new Uint8Array(8)),p=createNativeHeapRecordViews(h,raw).record(0,8);try{p.field0=600;p.field4=600;w.skullRollingProbe=createNativeHostToyInitialization(w).initialize(w.global66a820,Uint8Array.from('Pirate Skull\0',c=>c.charCodeAt(0)),0,p);return{token:h.token(w.skullRollingProbe),scope:'Original room toy factory; controlled native horizontal velocity below, no animation or RNG override.'};}finally{h.releaseStackStorage(raw);}}"""
IMPULSE=r"""async(R,C,G,x)=>{const{world:w}=R.owners,{setNativeAlpoVelocity}=await import('/native-toy-update-virtuals.js');setNativeAlpoVelocity(w.skullRollingProbe,new Uint8Array(16),x,0);}"""
def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
 paths=[Path('web')/f for f in ['native-sprite-shel.js','native-family-room-toy-phases.js','native-toy-update-virtuals.js']];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};result={'runtime':a.runtime,'pinsBefore':pins()};save=lambda:(a.out/'evidence.json').write_text(json.dumps(result,indent=2))
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':40})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;closed=False
   try:
    print(json.dumps({'stage':'starting','runtime':a.runtime}),flush=True);page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    print(json.dumps({'stage':'session-ready'}),flush=True);travel(page,poll,tick,'global66aacc',0x3c90,'Family Room');print(json.dumps({'stage':'scene-ready'}),flush=True);result['spawn']=native(page,SPAWN);print(json.dumps({'stage':'spawned'}),flush=True);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+25);native(page,'R=>R.debugOptions.pause()');result['initial']=native(page,STATE);assert result['initial']['mode'] in [1,2],result['initial']
    for direction,x in [('right',12),('left',-12)]:
     native(page,IMPULSE,x);rows=[]
     for i in range(28):
      native(page,'R=>R.debugOptions.step()');row=native(page,STATE);rows.append(row)
      if i==3:page.wait_for_timeout(100);page.screenshot(path=str(a.out/f'{direction}.png'))
     result[direction]=rows;wanted='RollA' if x>0 else 'RollB';assert any(r['group']==wanted for r in rows),rows;assert len({r['frame'] for r in rows if r['group']==wanted})>=3,rows;save()
    native(page,IMPULSE,0);native(page,'R=>R.debugOptions.step()');result['stopped']=native(page,STATE);assert result['stopped']['group']=='RestingA',result['stopped'];page.screenshot(path=str(a.out/'resting.png'))
    native(page,IMPULSE,6);native(page,'R=>R.debugOptions.step()');result['beforePickup']=native(page,STATE);assert result['beforePickup']['group']=='RollA';row=result['beforePickup'];r=row['rect'];t=row['transform'];point=(t['left']+(r[0]+r[2])/2*t['sx'],t['top']+(r[1]+r[3])/2*t['sy']);page.mouse.move(*point);page.mouse.down();native(page,'R=>R.debugOptions.resume()');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+3);result['held']=native(page,STATE);assert result['held']['held'] and result['held']['group']=='GrabbedA',result['held'];page.screenshot(path=str(a.out/'held.png'));page.mouse.up();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+12);result['released']=native(page,STATE);assert not result['released']['held'];assert not errors,errors
    native(page,'R=>{delete R.owners.world.skullRollingProbe;}');close_observed(page,poll,lambda value:result.update(close=value));closed=True;result['passed']=True
   except BaseException:
    if page:page.screenshot(path=str(a.out/'failure.png'))
    raise
   finally:
    if page and not closed:
     try:native(page,'R=>{delete R.owners.world.skullRollingProbe;}');close_observed(page,poll,lambda value:result.update(failureClose=value))
     except Exception as error:result['closeError']=str(error)
    save();context.close();browser.close()
 finally:
  server.shutdown();server.server_close();result['pinsAfter']=pins();save();assert result['pinsBefore']==result['pinsAfter']
 print(json.dumps({'stage':'passed','runtime':a.runtime}),flush=True)
if __name__=='__main__':main()
