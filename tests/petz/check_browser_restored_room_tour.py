"""Observe the active restored rooms behind real Go To menu selections in an already running browser."""
import time

from tests.petz.native_application_context import native, answer_certificates
from tests.petz.check_browser_native_goto import AREA, BUTTON, PETS_AT, ROWS, press

TRAVEL = ('Arabia', 'Gypsy Circus', 'Snow Scene', 'South Seas Island', 'Wild West')
DESTINATIONS = ('Kitchen', 'Back Yard', 'Beach', 'Clothes Closet', 'Toy Closet', *TRAVEL,
                'Adoption Center', 'Family Room')
ALIASES = {'Circus': 'Gypsy Circus', 'South Seas': 'South Seas Island'}

# Observe the original backdrop setter synchronously inside the native runtime. A short transition can finish
# between two Playwright calls. Read the actual 24-bit renderer surface after each successful setter.
INSTALL = """async (R,C,G,[petName,petId])=>{
 const {world:w,heap,manager}=R.owners,original=w.setNativeAreaMediaBackdrop48df40;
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
 function capture(renderer,bitmap){try{record(renderer,bitmap);}catch(e){problems.push(String(e.stack??e));}}
 const hook=function(renderer,bitmap){const result=original.call(this,renderer,bitmap);capture(renderer,bitmap);return result;};
 if(typeof original!=='function')throw Error('Missing native backdrop setter');
 w.setNativeAreaMediaBackdrop48df40=hook;
 G.restoredTour={events,problems,pets,stop(){if(w.setNativeAreaMediaBackdrop48df40===hook)w.setNativeAreaMediaBackdrop48df40=original;delete G.restoredTour;}};
 const [initial]=areas();capture(w.global668e30,heap.readPointer(initial,0x698));pets();
}"""
READ = """(R,C,G)=>({events:G.restoredTour.events,problems:G.restoredTour.problems,owners:G.restoredTour.pets()})"""


def check_restored_room_tour(page, pet_name, pet_id, errors, poll, tick):
    """Visit both closets, all counterparts and the five native travel scenes, returning to the Family Room."""
    failures = []

    def failed_response(response):
        if response.status >= 400 and '/icons/favicon' not in response.url:
            failures.append((response.status, response.url))

    page.on('response', failed_response)
    installed = False
    try:
        native(page, INSTALL, [pet_name, pet_id])
        installed = True

        def check():
            assert not errors and not failures, (errors, failures)
            runtime_error = page.evaluate("()=>{const e=entryModule.applicationSession.snapshot().error;return e?e.stack??String(e):null}")
            assert not runtime_error, runtime_error
            state = native(page, READ)
            assert not state['problems'], state
            return state

        assert native(page, AREA) == 'Family Room'
        for destination in DESTINATIONS:
            answer_certificates(page)
            initial = check()
            current = native(page, AREA)
            button = ('global66aacc', 0x3c90) if current == 'Adoption Center' else ('global66ab54', 0x3ca4)
            popup = page.locator('[data-native-track-popup=true]')
            for attempt in range(8):
                point = native(page, BUTTON, [*button, None])['rect']
                covered = native(page, PETS_AT, [(point[0]+point[2])//2, (point[1]+point[3])//2])
                press(page, poll, tick, *button)
                deadline = time.monotonic() + (2 if covered else 10)
                while not popup.count() and time.monotonic() < deadline:
                    check()
                    page.wait_for_timeout(75)
                if popup.count():
                    break
                assert covered and attempt < 7, {'from':current,'to':destination,'covered':covered}
            rows = page.evaluate(ROWS)
            choices = [r['text'] for r in rows if not r['disabled'] and ALIASES.get(r['text'],r['text']) == destination]
            assert len(choices) == 1, {'destination':destination,'rows':rows}
            popup.get_by_role('menuitem',name=choices[0],exact=True).click()
            deadline = time.monotonic()+90
            while True:
                state = check()
                active = native(page, AREA)
                if ALIASES.get(active, active) == destination:
                    break
                assert time.monotonic()<deadline, {'destination':destination,'active':active,'events':state['events']}
                page.wait_for_timeout(75)
            start = tick()
            poll('t=>entryModule.applicationSession.runtime.currentTick()>=t', start+3)
            events = check()['events'][len(initial['events']):]
            observed = [event['name'] for event in events]
            assert destination in observed, (destination,events)
            if destination in TRAVEL:
                transition = destination+'Trn'
                assert transition in observed and observed.index(transition)<observed.index(destination), (destination,events)
            print('Restored Go To',destination,events,flush=True)
        observed = {e['name'] for e in check()['events']}
        expected = set(DESTINATIONS)|{n+'Trn' for n in TRAVEL}
        assert observed==expected and len(observed)==17, (expected-observed,observed-expected)
    finally:
        if installed and not page.is_closed():
            native(page,'(R,C,G)=>G.restoredTour?.stop()')
        page.remove_listener('response',failed_response)