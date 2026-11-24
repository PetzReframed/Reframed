"""Actual Wild West handle strokes and saloon Door input in an isolated candidate.

Delegating observers retain native input, RNG, animation and sound decisions.
No Gopher click or mini-game execution is attempted.
"""
import json
import time
from tests.petz import check_browser_native_wild_west_inventory as inventory
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import SNAPSHOT
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
from tests.petz.native_application_context import native

INSTALL="""async(R,C,G)=>{
 const {createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');
 const {world:w,heap:h}=R.owners,area=w.global66a820,pump=area.fieldc88,handle=pump.execution.field3c60,trough=pump.execution.field3c64,water=pump.execution.field3c68,door=area.fieldc8c;
 const owners={pump,handle,trough,water,door},phase=w.dispatchWorldSpriteUpdateTask,audio=w.invokeNativeSoundBuffer,route=w.routeNativeSoundBuffer,frames=createNativeFilmstripFrames(w);
 if(G.westInteractionObservation)throw Error('Duplicate observer');const o=G.westInteractionObservation={events:[],sounds:[],active:null,names:new Map()};
 function state(a){const s=a.execution,f=s.field3c24,q=f.field114;return{token:h.token(a),rect:[s.field140,s.field144,s.field148,s.field14c],frame:f.field112,queue:[q.field98,q.field90],first:q.field90?q.words[0]:null,stroke:a===pump?s.field3c6c:null,level:a===trough?s.field3c68:null,drinking:a===trough?s.flag3c70:null,pressed:a===door?s.flag3c60:null,direction:a===door?s.flag3c61:null,pending:a===door?s.flag3c62:null};}
 function sample(){const result={tick:R.snapshot().tick,rows:Object.fromEntries(Object.entries(owners).map(([k,a])=>[k,state(a)]))};const signature=JSON.stringify(result.rows);if(signature!==o.last){o.events.push(result);o.last=signature;}return result;}
 w.dispatchWorldSpriteUpdateTask=function*(actor,host,slot,...args){const previous=o.active;o.active=Object.keys(owners).find(k=>h.token(owners[k])===h.token(actor))??null;try{return yield* phase.call(this,actor,host,slot,...args);}finally{if(o.active)sample();o.active=previous;}};
 if(route)w.routeNativeSoundBuffer=function(buffer,metadata){const result=route.call(this,buffer,metadata);o.names.set(buffer,String(metadata.name));return result;};
 w.invokeNativeSoundBuffer=function(buffer,table,slot,...args){const result=audio.call(this,buffer,table,slot,...args);if(slot===0x30&&result===0&&o.active)o.sounds.push({tick:R.snapshot().tick,active:o.active,name:o.names.get(buffer)??null});return result;};
 o.groups={handle:frames.find(handle.execution.field3c24,'waterpumpanim'),water:frames.find(water.execution.field3c24,'Pumped'),refill:Object.fromEntries(['Refill0to1','Refill1to2','Refill2to3','Refill3to3'].map(n=>[n,frames.find(trough.execution.field3c24,n)])),door:Object.fromEntries(['doorSwingIn','doorSwingOut','ClosingIn','ClosingOut'].map(n=>[n,frames.find(door.execution.field3c24,n)]))};
 o.read=()=>({...sample(),events:o.events,sounds:o.sounds,groups:o.groups,runtime:R.snapshot()});o.restore=()=>{w.dispatchWorldSpriteUpdateTask=phase;w.invokeNativeSoundBuffer=audio;if(route)w.routeNativeSoundBuffer=route;};return o.read();
}"""
READ='(R,C,G)=>G.westInteractionObservation.read()'

from tests.petz.native_manual_close import request_close

def run(browser,origin,args):
 context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page,errors,_,tick=start(context,origin,args.runtime)
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
  def poll(expression,arg=None,timeout=240):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    snapshot=page.evaluate(SNAPSHOT)
    if snapshot['error'] or errors:raise RuntimeError(snapshot['error'] or '\n'.join(errors))
    notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
    if notice.count() and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError('Timed out waiting for '+expression)
  entry=inventory.enter(page,poll,tick);initial=native(page,INSTALL)
  def read():
   snapshot=page.evaluate(SNAPSHOT)
   if snapshot['error'] or errors:raise RuntimeError(snapshot['error'] or '\n'.join(errors))
   return native(page,READ)
  def ticks(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
  def wait(predicate,label,limit=350):
   begin=tick();until=time.monotonic()+150;state=None
   while time.monotonic()<until:
    state=read()
    if predicate(state):return state
    if tick()-begin>limit:break
    page.wait_for_timeout(50)
   raise AssertionError(json.dumps({'waiting':label,'state':state}))
  def idle(row):return row['queue'][1]<=row['queue'][0]
  def click(point):
   p=native(page,POINT,point);page.mouse.move(p['x'],p['y']);page.mouse.down();ticks(2);page.mouse.up();ticks(2)
  assert initial['rows']['pump']['stroke']==0,initial
  original_level=initial['rows']['trough']['level'];strokes=[]
  for number in range(1,4):
   ready=wait(lambda s:idle(s['rows']['handle']) and not s['rows']['trough']['drinking'],'idle handle and available trough')
   # The handle does not claim the pointer, so the Case behind its lower part takes the same press, as in the original
   # (original-game/quirks.md, "A press on the Wild West pump handle also presses the Case behind it"): at the handle's centre three
   # strokes fold the Case, open it and press its camera button. The handle is pressed above the Case's top edge.
   handle=ready['rows']['handle']['rect'];before_sounds=len(ready['sounds']);click((centre(handle)[0],handle[1]+20))
   expected=number%3
   done=wait(lambda s:s['rows']['pump']['stroke']==expected and len(s['sounds'])>before_sounds,'accepted handle stroke '+str(number))
   assert done['rows']['trough']['level']==(min(original_level+1,3) if number==3 else original_level),done
   assert any(e['rows']['handle']['first']==done['groups']['handle'] and not idle(e['rows']['handle']) for e in done['events']),done
   strokes.append({'stroke':number,'tick':done['tick'],'counter':done['rows']['pump']['stroke'],'level':done['rows']['trough']['level'],'soundPlays':len(done['sounds'])-before_sounds})
   print(json.dumps({'stage':'wild-west-pump-stroke',**strokes[-1]}),flush=True)
  pumped=read();refill=['Refill0to1','Refill1to2','Refill2to3','Refill3to3'][original_level]
  assert any(e['rows']['water']['first']==pumped['groups']['water'] and not idle(e['rows']['water']) for e in pumped['events']),pumped
  assert any(e['rows']['trough']['first']==pumped['groups']['refill'][refill] for e in pumped['events']),pumped
  assert len(pumped['sounds'])>=4,pumped
  ready=wait(lambda s:idle(s['rows']['door']),'idle saloon Door')
  before_sounds=sum(s['active']=='door' for s in ready['sounds']);start_events=len(ready['events']);click(centre(ready['rows']['door']['rect']))
  opened=wait(lambda s:any(e['rows']['door']['pending'] for e in s['events'][start_events:]),'native saloon Door swing')
  complete=wait(lambda s:s['rows']['door']['pending']==0 and idle(s['rows']['door']) and sum(sound['active']=='door' for sound in s['sounds'])>=before_sounds+2,'Door swing completion and native closing sound',limit=500)
  door_events=complete['events'][start_events:];chosen='doorSwingIn' if any(e['rows']['door']['direction'] for e in door_events if e['rows']['door']['pending']) else 'doorSwingOut'
  assert any(e['rows']['door']['first']==complete['groups']['door'][chosen] for e in door_events),complete
  assert complete['groups']['door']['ClosingIn']==complete['groups']['door']['ClosingOut']==-1,complete
  assert len({e['rows']['door']['frame'] for e in door_events})>10,complete
  print(json.dumps({'stage':'wild-west-door-complete','tick':complete['tick'],'group':chosen,'distinctFrames':len({e['rows']['door']['frame'] for e in door_events}),'soundPlays':sum(sound['active']=='door' for sound in complete['sounds'])-before_sounds,'closingGroupsAbsent':True}),flush=True)
  page.screenshot(path=f'local/wild-west-interactions-{args.runtime}.png')
  native(page,'(R,C,G)=>G.westInteractionObservation.restore()')
  request_close(page);alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000);alert.get_by_role('button',name='Yes',exact=True).click()
  poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=150)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application')
  assert all(v==0 for v in closed['heap'].values()) and closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors
  print(json.dumps({'stage':'wild-west-interactions-accepted','runtime':args.runtime,'entryTick':entry['tick'],'strokes':strokes,'doorGroup':chosen,'sounds':complete['sounds'],'closed':closed}),flush=True)
 except Exception:
  if 'page' in locals():
   try:
    print(json.dumps({'stage':'wild-west-interactions-failure','errors':errors,'snapshot':page.evaluate('entryModule.applicationSession.snapshot()')}),flush=True)
    page.screenshot(path=f'local/wild-west-interactions-{args.runtime}-failure.png')
   except Exception:pass
  raise
 finally:context.close()

if __name__=='__main__':inventory.main(run_case=run)
