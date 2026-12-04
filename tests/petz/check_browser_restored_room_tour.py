"""Observe the active restored rooms behind real Go To menu selections in an already running browser."""
import json
import os
from pathlib import Path
import sys
import time

from tests.petz.native_application_context import native, answer_certificates, application_worker
from tests.petz.check_browser_native_goto import AREA, BUTTON, PETS_AT, ROWS, press

TRAVEL = ('Arabia', 'Gypsy Circus', 'Snow Scene', 'South Seas Island', 'Wild West')
CLOSETS = ('Clothes Closet', 'Toy Closet')
HOME = ('Kitchen', 'Back Yard', 'Beach')
DESTINATIONS = (*CLOSETS, *HOME, *TRAVEL, 'Adoption Center', 'Family Room')
PETZ_5_ONLY = {'Salon', 'AsianTemple', 'Asian Temple', 'Haunted Mansion', 'Fantasy Castle'}
ALIASES = {'Circus': 'Gypsy Circus', 'South Seas': 'South Seas Island'}

# Observe the original backdrop setter synchronously inside the native runtime. A short transition can finish
# between two Playwright calls. Read the actual 24-bit renderer surface after each successful setter.
INSTALL = """async (R,C,G,[petName,petId])=>{
 const {world:w,heap,manager}=R.owners,key='setNativeAreaMediaBackdrop48df40';
 const prior=Object.getOwnPropertyDescriptor(w,key);
 // Area activation looks up this optional service on each call, then falls back to
 // createNativeWorldBackdrop(world).hostServices (native-area-activation.js).
 const {createNativeWorldBackdrop}=await import('/petz/native-world-backdrop.js');
 const original=w[key]===undefined?createNativeWorldBackdrop(w).hostServices[key]:w[key];
 const {restoredRoomInventory}=await import('/petz/native-restored-room-inventory.js');
 const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const names=Object.keys(w.restoredRoomSet??{});if(names.length!==17)throw Error('Expected seventeen restored rooms');
 const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const aliases={Circus:'Gypsy Circus','South Seas':'South Seas Island'};
 const areas=()=>{const a=w.global66a820,n=ansi(a.field32a);return [a,aliases[n]??n];};
 const events=[],problems=[];
 function pets(){
  const rows=w.getNativePetRegistry().descriptorRows().slice(0,w.global66aa04).filter(r=>ansi(r.field2)===petName);
  const owners=manager.actors.slice(0,manager.actorCount).filter(a=>a?.execution&&isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===petId&&!(a.execution.field39a8&0x200));
  if(rows.length!==1||(rows[0].field0&65535)!==petId||owners.length>1)throw Error('Adopted pet changed: '+JSON.stringify({petName,petId,rows:rows.length,owners:owners.length}));
  return owners.length;
 }
 function record(renderer,bitmap){
  const [a,name]=areas(),pin=restoredRoomInventory[name];if(!pin)throw Error('Unexpected active Area '+name);
  const expectedDay=heap.readPointer(a,0x698);
  if(!expectedDay||heap.token(expectedDay)!==heap.token(bitmap))throw Error(name+' did not install its day bitmap');
  const resource=w.findResource(a.field0.module,pin.day,'BMP');
  if(resource?.sha256!==pin.bitmap[1]||!resource.restored)throw Error(name+' did not resolve the verified backdrop '+pin.day);
  const surface=heap.readPointer(renderer,4);if(!surface)throw Error(name+' has no rendered backdrop');
  const data=heap.bytes(surface),d=new DataView(data.buffer,data.byteOffset,data.length),width=d.getInt32(0x14,true),height=d.getInt32(0x18,true),stride=d.getInt32(0x1c,true);
  const pointer=heap.readPointer(surface,0x94),pixels=pointer instanceof Uint8Array?pointer:heap.bytes(pointer);
  if(width!==1024||height!==768||d.getInt32(8,true)!==24||pixels.length<stride*height)throw Error(name+' has an incomplete backdrop surface');
  const colors=new Set();
  for(let y=7;y<height;y+=31)for(let x=5;x<width;x+=37){const i=y*stride+x*3;colors.add(pixels[i]|pixels[i+1]<<8|pixels[i+2]<<16);}
  if(colors.size<8)throw Error(name+' backdrop has only '+colors.size+' sampled colors');
  events.push({name,tick:R.currentTick(),colors:colors.size});
 }
 function capture(renderer,bitmap){
  try{record(renderer,bitmap);}
  catch(e){let name='(unknown Area)';try{name=areas()[1];}catch{}events.push({name});problems.push({name,error:String(e.stack??e)});}
 }
 const hook=function(renderer,bitmap){const result=original.call(this,renderer,bitmap);capture(renderer,bitmap);return result;};
 if(typeof original!=='function')throw Error('Missing native backdrop setter');
 const [initial]=areas(),initialBitmap=heap.readPointer(initial,0x698);pets();
 w.setNativeAreaMediaBackdrop48df40=hook;
 G.restoredTour={events,problems,pets,stop(){if(w[key]===hook){if(prior)Object.defineProperty(w,key,prior);else delete w[key];}delete G.restoredTour;}};
 capture(w.global668e30,initialBitmap);
}"""
READ = """(R,C,G)=>({events:G.restoredTour.events,problems:G.restoredTour.problems,owners:G.restoredTour.pets()})"""
WILD_WEST_PUMP = """async R=>{
 const w=R.owners.world,root=w.global66a820.fieldc88.execution;
 const {createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');
 const frames=createNativeFilmstripFrames(w);
 return [root,root.field3c60.execution,root.field3c64.execution,root.field3c68.execution].map(s=>{
  const film=s.field3c24,first=frames.rectangle(film,{},0),now=frames.rectangle(film,{},film.field112);
  // Compare centers in the resting pose, even if a handle stroke changes its frame bounds.
  return [s.field140-now.field0+Math.trunc((first.field0+first.field8)/2),
          s.field144-now.field4+Math.trunc((first.field4+first.fieldc)/2)];
 });
}"""


def check_restored_room_tour(page, pet_name, pet_id, errors, poll, tick, worker=False):
    """Visit both closets, all counterparts and the five native travel scenes, returning to the Family Room."""
    failures = []
    visit_problems = []
    route = (*TRAVEL,*HOME,*CLOSETS,'Adoption Center','Family Room') if worker else DESTINATIONS
    current = destination = 'Family Room'
    pack = """s=>{
      const stack=e=>e?.stack??e?.s??e?.message??e?.m??(typeof e==='string'?e:e?JSON.stringify(e):null);
      const a=s?.application??s;
      return {phase:s?.phase,state:a?.state,tick:a?.tick,sessionError:stack(s?.error),runtimeError:stack(a?.error),
        loopFault:stack(a?.loop?.fault),messageFault:stack(a?.messages?.fault),faulted:Boolean(a?.loop?.faulted||a?.messages?.faulted)};
    }"""
    def runtime_state():
        return page.evaluate("()=>("+pack+")(entryModule.applicationSession.snapshot())")

    def fail_runtime(reason, host):
        diagnostic={'from':current,'to':destination,'reason':reason,'host':host,'errors':errors,'requests':failures}
        if worker:
            owner=application_worker(page)
            if owner is not None:
                try:
                    diagnostic['worker']=owner.evaluate("()=>("+pack+")(self.nativeApplicationRuntime?.snapshot())")
                except Exception as failure:
                    diagnostic['workerInspection']=str(failure)
        detail=json.dumps(diagnostic,ensure_ascii=False,indent=2)
        print('Restored tour runtime failure',detail,flush=True)
        for key in ('host','worker'):
            for value in (diagnostic.get(key) or {}).values():
                if isinstance(value,str) and '\n' in value:
                    print(value,flush=True)
        raise RuntimeError(detail)

    def healthy():
        state=runtime_state()
        if (state.get('state') in ('failed','closed') or state.get('phase')=='failed' or
                any(state.get(k) for k in ('sessionError','runtimeError','loopFault','messageFault','faulted')) or errors or failures):
            fail_runtime('runtime or request failure',state)

    def checked_tick():
        try:
            value=tick()
        except Exception as failure:
            fail_runtime('tick inspection failed: '+str(failure),runtime_state())
        if value is None:
            fail_runtime('runtime returned no tick',runtime_state())
        return value


    def failed_response(response):
        if response.status >= 400 and '/icons/favicon' not in response.url:
            failures.append((response.status, response.url))

    def failed_request(request):
        if '/icons/favicon' not in request.url and request.resource_type in ('script','fetch','xhr'):
            failures.append((request.failure,request.url))

    page.on('response', failed_response)
    page.on('requestfailed',failed_request)
    installed = False
    try:
        healthy()
        native(page, INSTALL, [pet_name, pet_id])
        installed = True

        def check():
            healthy()
            checked_tick()
            try:
                return native(page, READ)
            except Exception as failure:
                fail_runtime('native inspection failed: '+str(failure),runtime_state())

        assert native(page, AREA) == 'Family Room'
        for destination in route:
            answer_certificates(page)
            initial = check()
            current = native(page, AREA)
            print('Restored tour',current,'->',destination,'(worker)' if worker else '(main)',flush=True)
            button = ('global66aacc', 0x3c90) if current == 'Adoption Center' else ('global66ab54', 0x3ca4)
            popup = page.locator('[data-native-track-popup=true]')
            for attempt in range(8):
                point = native(page, BUTTON, [*button, None])['rect']
                covered = native(page, PETS_AT, [(point[0]+point[2])//2, (point[1]+point[3])//2])
                press(page, poll, checked_tick, *button)
                deadline = time.monotonic() + (2 if covered else 10)
                while not popup.count() and time.monotonic() < deadline:
                    check()
                    page.wait_for_timeout(75)
                if popup.count():
                    break
                assert covered and attempt < 7, {'from':current,'to':destination,'covered':covered}
            rows = page.evaluate(ROWS)
            assert PETZ_5_ONLY.isdisjoint(r['text'] for r in rows), rows
            choices = [r['text'] for r in rows if not r['disabled'] and ALIASES.get(r['text'],r['text']) == destination]
            if choices:
                assert len(choices)==1, choices
                popup.get_by_role('menuitem',name=choices[0],exact=True).click()
            else:
                category = 'Travel Scenes' if destination in TRAVEL else 'Home Scenes'
                overflow = [r['text'] for r in rows if not r['disabled'] and r['text'].rstrip('.…')==category]
                assert len(overflow)==1, {'destination':destination,'rows':rows}
                popup.get_by_role('menuitem',name=overflow[0],exact=True).click()
                listing=page.locator('[data-native-dialog-id="215"] [data-native-control-id="1256"]')
                listing.wait_for(timeout=15000)
                options=listing.get_by_role('option').all_text_contents()
                assert PETZ_5_ONLY.isdisjoint(options), options
                match=[label for label in options if ALIASES.get(label,label)==destination]
                assert len(match)==1, {'destination':destination,'options':options}
                listing.get_by_role('option',name=match[0],exact=True).dblclick()
            deadline = time.monotonic()+90
            while True:
                state = check()
                active = native(page, AREA)
                if ALIASES.get(active, active) == destination:
                    break
                assert time.monotonic()<deadline, {'destination':destination,'active':active,'events':state['events']}
                page.wait_for_timeout(75)
            target=checked_tick()+3
            deadline=time.monotonic()+90
            while checked_tick()<target:
                healthy()
                assert time.monotonic()<deadline, {'from':current,'to':destination,'waitingForTick':target}
                page.wait_for_timeout(75)
            if destination in CLOSETS:
                toys = destination == 'Toy Closet'
                field = page.get_by_role('textbox', name='Find a toy in the closet' if toys else 'Find clothes in the closet')
                empty = page.get_by_text('No toys match' if toys else 'No clothes match', exact=True)
                field.fill('no-such-restored-closet-item', timeout=15000)
                empty.wait_for(state='visible', timeout=15000)
                field.fill('')
                empty.wait_for(state='hidden', timeout=15000)
            screenshot_dir = os.environ.get('PETZ_ROOM_SCREENSHOTS')
            if screenshot_dir:
                out = Path(screenshot_dir)
                out.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=out / (destination + '.png'))
            if destination == 'Snow Scene':
                carrots = native(page, """async R=>{
                  const {world,manager}=R.owners;
                  const {isNativeCarrotSeedTable}=await import('/petz/native-carrot-seed.js');
                  return manager.actors.slice(0,manager.actorCount).filter(a=>a?.execution.field3b64===world.global66a820&&isNativeCarrotSeedTable(a.execution.field0)).length;
                }""")
                if carrots != 1:
                    visit_problems.append({'roomCarrots':carrots})
            if destination == 'Wild West':
                centers = native(page, WILD_WEST_PUMP)
                if centers != [[158,513],[96,455],[175,602],[160,514]]:
                    visit_problems.append({'pumpHandleTroughWaterCenters':centers})
            events = check()['events'][len(initial['events']):]
            observed = [event['name'] for event in events]
            if destination not in observed:
                visit_problems.append({'missingBackdrop':destination,'events':events})
            if destination in TRAVEL:
                transition = destination+'Trn'
                if transition not in observed or destination not in observed or observed.index(transition)>=observed.index(destination):
                    visit_problems.append({'expectedOrder':[transition,destination],'events':events})
            print('Restored Go To',destination,events,flush=True)
        final = check()
        observed = {e['name'] for e in final['events']}
        expected = set(DESTINATIONS)|{n+'Trn' for n in TRAVEL}
        assert not (visit_problems or final['problems'] or observed!=expected), {
            'visits':visit_problems,'backdrops':final['problems'],
            'missing':sorted(expected-observed),'unexpected':sorted(observed-expected)}
    finally:
        if installed and not page.is_closed():
            failing=sys.exc_info()[0] is not None
            try:
                native(page,'(R,C,G)=>G.restoredTour?.stop()')
            except Exception:
                if not failing:
                    raise
        page.remove_listener('response',failed_response)
        page.remove_listener('requestfailed',failed_request)
