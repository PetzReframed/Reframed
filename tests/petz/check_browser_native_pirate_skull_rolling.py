"""Original Skull factory and real physics/animation, with controlled native velocity input.
No RNG/film/pose edits. A stopped Skull keeps its roll frame; public pointer pickup/release
retains ordinary strips, and a committed checkpoint reloads it standing on the same floor point.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import travel,AREA
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_snow_decoration import close_observed
STATE=r"""async R=>{const{world:w,heap:h,windows,manager}=R.owners,{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js'),a=w.skullRollingProbe??manager.actors.slice(0,manager.actorCount).find(a=>{try{return a.execution.field0?.module?.container==='Toyz/Pirate Skull.toy'&&a.execution.field3b64===w.global66a820;}catch{return false;}}),s=a.execution,b=h.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),f=s.field3c24,c=windows.clientElement(w.getShlGlobals().field540),r=c.getBoundingClientRect(),q=createNativeFilmstripFrames(w).rectangle(f,{},f.field112);return{tick:R.snapshot().tick,rect:[s.field140,s.field144,s.field148,s.field14c],frameSize:[q.field8-q.field0,q.fieldc-q.field4],mouse:[w.getShlGlobals().field2f8,w.getShlGlobals().field2fc],mode:s.field3c10,speed:d.getFloat64(0x3bd0,true),angle:d.getFloat64(0x3bd8,true),group:String.fromCharCode(...f.field10).split('\0')[0],frame:f.field112,held:s.field3c38===w.global66a338,queue:[f.field114.field98,f.field114.field90],transform:{left:r.left,top:r.top,sx:r.width/c.clientWidth,sy:r.height/c.clientHeight}};}"""
SPAWN=r"""async R=>{const{world:w,heap:h}=R.owners,{createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),raw=h.registerStackStorage(new Uint8Array(8)),p=createNativeHeapRecordViews(h,raw).record(0,8);try{p.field0=600;p.field4=600;w.skullRollingProbe=createNativeHostToyInitialization(w).initialize(w.global66a820,Uint8Array.from('Pirate Skull\0',c=>c.charCodeAt(0)),0,p);return{token:h.token(w.skullRollingProbe),scope:'Original room toy factory; controlled native horizontal velocity below, no animation or RNG override.'};}finally{h.releaseStackStorage(raw);}}"""
IMPULSE=r"""async(R,C,G,x)=>{const{world:w}=R.owners,{setNativeAlpoVelocity}=await import('/petz/native-toy-update-virtuals.js');setNativeAlpoVelocity(w.skullRollingProbe,new Uint8Array(16),x,0);}"""
def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
 paths=[Path('web')/f for f in ['native-sprite-shel.js','native-family-room-toy-phases.js','native-toy-update-virtuals.js','native-host-saved-objects.js']];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};result={'runtime':a.runtime,'pinsBefore':pins()};save=lambda:(a.out/'evidence.json').write_text(json.dumps(result,indent=2))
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
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n);step=lambda:native(page,'R=>R.debugOptions.step()')
    fits=lambda r:[r['rect'][2]-r['rect'][0],r['rect'][3]-r['rect'][1]]==r['frameSize'];centre=lambda r:((r['rect'][0]+r['rect'][2])//2,(r['rect'][1]+r['rect'][3])/2)
    def point(r):t=r['transform'];return(t['left']+(r['rect'][0]+r['rect'][2])/2*t['sx'],t['top']+(r['rect'][1]+r['rect'][3])/2*t['sy'])
    for direction,x in [('right',12),('left',-12)]:
     native(page,IMPULSE,x);rows=[]
     for i in range(28):
      step();row=native(page,STATE);rows.append(row)
      if i==3:page.wait_for_timeout(100);page.screenshot(path=str(a.out/f'{direction}.png'))
     result[direction]=rows;wanted='RollA' if x>0 else 'RollB';assert any(r['group']==wanted for r in rows),rows;assert len({r['frame'] for r in rows if r['group']==wanted})>=3,rows
     # It stops on the roll frame it reached and keeps it: same frame, bounds of that frame, floor line unchanged.
     moving=[r for r in rows if r['speed']>0];still=rows[len(moving):];assert moving and len(still)>=10 and all(r['speed']==0 for r in still),rows
     assert all(r['group']==wanted and r['frame']==moving[-1]['frame'] and r['rect']==still[0]['rect'] for r in still),still
     assert all(fits(r) and r['rect'][3]==result['initial']['rect'][3] and r['queue'][0]==r['queue'][1] for r in rows),rows
     page.wait_for_timeout(100);page.screenshot(path=str(a.out/f'{direction}-rest.png'));save()
    # A push the same way rolls on from the frame it lies on; the stop that follows is held again.
    lying=native(page,STATE);native(page,IMPULSE,-6);step();result['resumed']=native(page,STATE);assert result['resumed']['group']=='RollB' and result['resumed']['frame']==lying['frame']+1,[lying,result['resumed']]
    for i in range(20):step()
    lying=native(page,STATE);result['stopped']=lying;assert lying['group']=='RollB' and lying['speed']==0 and fits(lying),lying;page.wait_for_timeout(100);page.screenshot(path=str(a.out/'resting.png'))
    # Public pointer pickup from the lying frame, then from the standing one: the same place under the pointer.
    def carry(label,wanted):
     before=native(page,STATE);assert before['group'] in wanted,before;page.mouse.move(*point(before));native(page,'R=>R.debugOptions.resume()');wait(2);page.mouse.down();wait(12)
     held=native(page,STATE);assert held['held'] and held['group']=='GrabbedA' and held['queue'][0]==held['queue'][1] and fits(held),held;page.screenshot(path=str(a.out/f'{label}-held.png'))
     page.mouse.up();wait(20);released=native(page,STATE);assert not released['held'] and released['group']=='RestingA' and fits(released),released;native(page,'R=>R.debugOptions.pause()')
     result[label]={'before':before,'held':held,'released':released};save();c=centre(held);return(c[0]-held['mouse'][0],c[1]-held['mouse'][1])
    offsets=[carry('lying',['RollA','RollB']),carry('standing',['RestingA'])];result['heldOffsets']=offsets;assert all(abs(p-q)<=1 for p,q in zip(*offsets)),offsets
    # A checkpoint holds the lying bounds and no frame: the reload stands it up on the same bottom-centre.
    native(page,IMPULSE,12)
    for i in range(28):step()
    lying=native(page,STATE);assert lying['group']=='RollA' and lying['speed']==0 and lying['rect'][2]<1000,lying;native(page,'R=>R.debugOptions.resume()');page.screenshot(path=str(a.out/'before-reload.png'))
    def saved():
     stored=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')");count=stored and checkpoint_option(stored,"Host Family Room's ListSize");blob=count and checkpoint_option(stored,"Host Family Room's AlpoInfo")
     return [[int.from_bytes(blob[i*0x2b4+0x210+j*4:i*0x2b4+0x214+j*4],'little',signed=True) for j in range(4)] for i in range(int.from_bytes(count,'little',signed=True)) if b'Pirate Skull' in blob[i*0x2b4:i*0x2b4+0x104]] if blob else []
    until=time.monotonic()+120
    while lying['rect'] not in saved():
     assert time.monotonic()<until,('no committed checkpoint held the lying Skull',saved());page.wait_for_timeout(500)
    result['saved']=saved();assert not errors,errors;native(page,'R=>{delete R.owners.world.skullRollingProbe;}')
    page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    if native(page,AREA)!='Family Room':travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')
    wait(20);row=native(page,STATE);result['reloaded']=row;page.screenshot(path=str(a.out/'reloaded.png'))
    assert row['group']=='RestingA' and fits(row) and row['rect'][3]==lying['rect'][3] and centre(row)[0]==centre(lying)[0],[lying,row];assert not errors,errors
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
