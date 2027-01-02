"""Observe the active restored rooms behind real Go To menu selections in an already running browser."""
import json
import os
from pathlib import Path
import sys
import time

from tests.petz.native_application_context import native, answer_certificates, application_worker
from tests.petz.check_browser_native_goto import AREA, PETS_AT, ROWS
from tests.petz.check_browser_native_options import DIALOG, close_general, control, open_general
from tests.petz.check_browser_wide_precipitation import check_wide_precipitation, weather_room
from tests.petz.check_browser_wide_kitchen_fridge import check_wide_kitchen_fridge

TRAVEL = ('Arabia', 'Gypsy Circus', 'Snow Scene', 'South Seas Island', 'Wild West')
CLOSETS = ('Clothes Closet', 'Toy Closet')
HOME = ('Kitchen', 'Back Yard', 'Beach')
DESTINATIONS = (*CLOSETS, *HOME, *TRAVEL, 'Adoption Center', 'Family Room')
PETZ_5_ONLY = {'Salon', 'AsianTemple', 'Asian Temple', 'Haunted Mansion', 'Fantasy Castle'}
ALIASES = {'Circus': 'Gypsy Circus', 'South Seas': 'South Seas Island', 'Snow': 'Snow Scene'}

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
ROOM_WEATHER = '''async R=>{
 const {world}=R.owners;
 const {createBrowserCheatRoomWeather}=await import('/petz/browser-cheat-room-weather.js');
 return createBrowserCheatRoomWeather(world).snapshot().choices.map(choice=>choice.value);
}'''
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


def set_widescreen(page, enabled):
    open_general(page)
    dialog = page.locator(DIALOG)
    checkbox = dialog.get_by_role('checkbox', name='Widescreen Playrooms', exact=True)
    previous = checkbox.is_checked()
    checkbox.set_checked(enabled)
    close_general(page)
    dialog.wait_for(state='hidden')
    if previous and not enabled:
        # Closing Options can precede the classic canvas and its new Case coordinates.
        page.locator('[data-wide-room=true]').wait_for(state='detached')
        page.wait_for_function("""() => {
            const client = document.querySelector('[data-petz-main-window] [data-desktop-client]');
            const canvas = client?.querySelector('canvas');
            return canvas && canvas.width !== 1920 && canvas.width === client.clientWidth;
        }""")
    return previous


def check_wide_kitchen(page, healthy):
    """Compare both lighting states with the edition-specific JXL decoded outside the runtime."""
    points = [[x, y] for y in range(31, 1080, 131) for x in range(37, 1920, 149)]
    dialog = page.locator(DIALOG)
    radios = (0x4fb, 0x4f8, 0x4f9, 0x4fa)
    open_general(page)
    mode = native(page, 'R=>R.owners.world.getShlGlobals().field4fc')
    read_background = """(R,C,G,points)=>{
      const {world,heap}=R.owners,s=world.wideRoomBackground();
      if(!s||s.field14!==1920||s.field18!==1080||world.getShlGlobals().field2bc!==448)return null;
      const data=heap.bytes(s.field94);
      return points.map(([x,y])=>{const i=(1079-y)*s.field1c+x*3;return data[i+2]<<16|data[i+1]<<8|data[i];});
    }"""

    def apply(radio):
        control(page, radio).click()
        close_general(page)
        dialog.wait_for(state='hidden')

    for night in (False, True):
        if night:
            open_general(page)
        apply(radios[3 if night else 0])
        key = 'p4-kitchenn' if night else 'p4-kitchen'
        samples = points if night else [[x,y] for x,y in points if y>=768 or x<448 or x>=1472]
        artwork = page.evaluate("""async ([key,points])=>{
          const {decodeIntroPicture}=await import('/petz/browser-intro-pages.js');
          const url='/content/images/wide-'+key+'.jxl',response=await fetch(url);
          if(!response.ok)throw Error(url+' '+response.status);
          const {width,height,rgba}=await decodeIntroPicture(await response.blob(),url);
          if(width!==1920||height!==1080)throw Error('Unexpected art dimensions '+width+'x'+height);
          const protectedRuns=[];
          if(key==='p4-kitchen')for(let y=0;y<768;y++){
            let start=-1;
            for(let x=0;x<=1023;x++){
              const keep=x<1023&&rgba[(y*width+x+448)*4+3]===0;
              if(keep&&start<0)start=x;
              if(!keep&&start>=0){protectedRuns.push([y,start,x]);start=-1;}
            }
          }
          return {protectedRuns,pixels:points.map(([x,y])=>{const i=(y*width+x)*4;return rgba[i]<<16|rgba[i+1]<<8|rgba[i+2];})};
        }""", [key,samples])
        expected = artwork['pixels']
        deadline = time.monotonic()+60
        while True:
            healthy()
            actual = native(page, read_background, samples)
            if actual==expected:
                break
            assert time.monotonic()<deadline, {'key':key,'observed':actual,'expected':expected}
            page.wait_for_timeout(100)
        if not night:
            assert artwork['protectedRuns'], 'Kitchen artwork has no protected native pixels'
            mismatch = native(page, """(R,C,G,runs)=>{
              const {world,heap}=R.owners,wide=world.wideRoomBackground(),source=heap.readPointer(world.global668e30,4);
              const src=heap.bytes(heap.readPointer(source,0x94)),dst=heap.bytes(wide.field94);
              const stride=new DataView(heap.bytes(source,28,4).slice().buffer).getInt32(0,true);
              for(const [y,left,right]of runs)for(let x=left;x<right;x++)for(let c=0;c<3;c++){
                const a=src[(767-y)*stride+x*3+c],b=dst[(1079-y)*wide.field1c+(448+x)*3+c];
                if(a!==b)return{x,y,channel:c,expected:a,actual:b};
              }
              return null;
            }""", artwork['protectedRuns'])
            assert mismatch is None, {'protectedKitchenPixel': mismatch}
            day_pixels = native(page, read_background, points)
        assert page.locator('[data-wide-room=true] [data-petz-main-window] canvas').first.evaluate(
            'canvas=>[canvas.width,canvas.height]') == [1920,1080]
    # Hold the real day image while the clock switches from night. A premature
    # copy of the classic centre leaves a bright rectangle inside the night scene.
    day_url = '**/content/images/wide-p4-kitchen.jxl'
    held = []
    page.route(day_url, lambda route: held.append(route))
    try:
        open_general(page)
        apply(radios[0])
        deadline = time.monotonic() + 30
        while not held:
            healthy()
            assert time.monotonic() < deadline, 'The Kitchen never requested its day picture'
            page.wait_for_timeout(50)
        start_tick = native(page, 'R=>R.currentTick()')
        while native(page, 'R=>R.currentTick()') < start_tick + 3:
            healthy()
            assert time.monotonic() < deadline, 'Room updates stopped while waiting for artwork'
            page.wait_for_timeout(50)
        assert native(page, read_background, points) == expected, 'The night picture changed before the day picture arrived'
        assert page.locator('[data-wide-room=true] [data-petz-main-window] canvas').first.evaluate(
            'canvas=>[canvas.width,canvas.height]') == [1920,1080]
    finally:
        for request in held:
            request.continue_()
        page.unroute(day_url)
    deadline = time.monotonic() + 30
    while native(page, read_background, points) != day_pixels:
        healthy()
        assert time.monotonic() < deadline, 'The day picture never appeared after releasing the request'
        page.wait_for_timeout(50)
    open_general(page)
    apply(radios[mode])


def wait_for_wide_room(page, name, healthy):
    base = page.evaluate("""async name=>{
      const {restoredRoomInventory}=await import('/petz/native-restored-room-inventory.js');
      return 'p4-'+restoredRoomInventory[name].day.toLowerCase();
    }""", name)
    deadline = time.monotonic() + 90
    while True:
        healthy()
        answer_certificates(page)
        state = native(page, """R=>{
          const {world,heap}=R.owners,area=world.global66a820,s=world.wideRoomBackground();
          const text=area.field32a,room=String.fromCharCode(...text.slice(0,text.indexOf(0)));
          return {room,size:s?[s.field14,s.field18]:null,origin:world.getShlGlobals().field2bc,
                  loading:world.holdWideRoomFrame(),fading:heap.bytes(area,0x9c9,1)[0]};
        }""")
        displayed = page.evaluate("""()=>{
          const w=document.querySelector('[data-wide-room-presented-key]');
          const c=w?.querySelector('[data-petz-main-window] [data-desktop-client]'),canvas=c?.querySelector('canvas');
          return canvas?{key:w.dataset.wideRoomPresentedKey,size:[c.clientWidth,c.clientHeight,canvas.width,canvas.height]}:null;
        }""")
        if (ALIASES.get(state['room'],state['room'])==name and state['size']==[1920,1080]
                and state['origin']==448 and not state['loading'] and not state['fading'] and displayed
                and displayed['key'] in (base,base+'n',base+'r') and displayed['size']==[1920,1080,1920,1080]):
            return
        assert time.monotonic()<deadline, {'room':name,'native':state,'displayed':displayed}
        page.wait_for_timeout(100)


def check_family_window(page, restored, wait_ticks):
    """Compare the displayed canvas with the selected lighting's sash at native pixel coordinates."""
    client = page.locator('[data-wide-room=true] [data-petz-main-window] [data-desktop-client]')
    canvas = client.locator('canvas').first
    base = 'p4-familyroom' if restored else 'familyroom'
    points = [[x,y] for x in (1350,1363,1378,1390) for y in range(60,208,2)]
    before = native(page, 'R=>!!R.owners.world.global66a820.fieldc70.execution.flag3c60')
    art = {}
    for expected_open in (not before,before):
        x,y = client.evaluate("""e=>{const r=e.getBoundingClientRect();return [
          r.left+(448+950)*r.width/e.clientWidth,r.top+85*r.height/e.clientHeight];}""")
        page.mouse.move(x,y)
        page.mouse.down()
        try:
            wait_ticks(3)
        finally:
            page.mouse.up()
        wait_ticks(2)
        assert native(page,'R=>!!R.owners.world.global66a820.fieldc70.execution.flag3c60') == expected_open
        deadline = time.monotonic()+15
        while True:
            key,pixels = canvas.evaluate("""(canvas,points)=>{
              const key=canvas.closest('[data-wide-room]').dataset.wideRoomPresentedKey;
              if(!key)return [null,[]];
              const x=1350,y=60,w=41,h=148,c=document.createElement('canvas');c.width=w;c.height=h;
              const ctx=c.getContext('2d');ctx.drawImage(canvas,x,y,w,h,0,0,w,h);
              const data=ctx.getImageData(0,0,w,h).data;
              return [key,points.map(([px,py])=>Array.from(data.subarray(((py-y)*w+px-x)*4,((py-y)*w+px-x)*4+3)))];
            }""", points)
            if key in (base,base+'n',base+'r'):
                if key not in art:
                    art[key] = page.evaluate("""async ([key,points])=>{
                      const {wideFamilyWindow}=await import('/petz/wide-room-geometry.js');
                      const {decodeIntroPicture}=await import('/petz/browser-intro-pages.js');
                      const {x,y,width,height,states}=wideFamilyWindow(key);
                      const url='/content/images/wide-'+key+'-window.jxl',res=await fetch(url);
                      if(!res.ok)throw Error(url+' '+res.status);
                      const {rgba}=await decodeIntroPicture(await res.blob(),url);
                      return Array.from({length:states},(_,state)=>points.map(([px,py])=>{
                        const i=((py-y+state*height)*width+px-x)*4;return Array.from(rgba.subarray(i,i+3));
                      }));
                    }""", [key,points])
                expected,other = art[key][int(expected_open)],art[key][int(not expected_open)]
                # Use pixels that distinguish the two positions. A passing pet or native rain
                # can cover individual pixels. Poll the canvas until most of the sash is visible.
                relevant = [i for i in range(len(points)) if max(abs(a-b) for a,b in zip(expected[i],other[i]))>12]
                assert relevant, {'identicalWindowStates':key}
                matching = sum(max(abs(a-b) for a,b in zip(expected[i],pixels[i]))<=5 for i in relevant)
                if matching>=len(relevant)*.8:
                    break
            assert time.monotonic()<deadline, {'expected':base,'presented':key,'open':expected_open}
            page.wait_for_timeout(100)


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
        # The layout aborts obsolete artwork while leaving travel scenes or changing the lighting.
        if request.failure=='net::ERR_ABORTED' and '/content/images/wide-' in request.url and request.url.endswith('.jxl'):
            return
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
        # The first wide room starts from a classic canvas. Delay its artwork
        # to observe the reserved window before the first wide frame is drawn.
        family_art = '**/content/images/wide-p4-familyroom*.jxl'
        pending_art = []
        page.route(family_art, lambda route: pending_art.append(route))
        try:
            previous_wide = set_widescreen(page, True)
            assert not previous_wide
            deadline = time.monotonic() + 30
            while not pending_art:
                healthy()
                assert time.monotonic() < deadline, 'No request for the first widescreen Family Room'
                page.wait_for_timeout(50)
            workspace = page.locator('[data-wide-room=true]')
            canvas = workspace.locator('[data-petz-main-window] canvas').first
            assert workspace.get_attribute('data-wide-room-loading') == 'true'
            assert not canvas.is_visible(), 'Classic canvas flashed while the wide room was loading'
            initial_width = workspace.evaluate('el=>el.parentElement.clientWidth')
        finally:
            for request in pending_art:
                request.continue_()
            page.unroute(family_art)
        wait_for_wide_room(page, 'Family Room', healthy)
        assert canvas.is_visible()
        assert workspace.evaluate('el=>el.parentElement.clientWidth') == initial_width
        check_family_window(page, True, lambda count: poll(
            "t=>entryModule.applicationSession.snapshot().application.tick>=t", checked_tick()+count))
        for destination in route:
            answer_certificates(page)
            initial = check()
            current = native(page, AREA)
            print('Restored tour',current,'->',destination,'(worker)' if worker else '(main)',flush=True)
            button = ('global66ab54', 0x3ca4)
            popup = page.locator('[data-native-track-popup=true]')
            for attempt in range(8):
                rect, camera = native(page, """(R,C,G,[actor,offset])=>{
                  const {world,heap}=R.owners,shell=world.getShlGlobals(),bytes=heap.bytes(world[actor],offset,16);
                  const d=new DataView(bytes.buffer,bytes.byteOffset,16);
                  return [[0,4,8,12].map(i=>d.getInt32(i,true)),[shell.field2bc,shell.field2c0]];
                }""",button)
                center = [(rect[0]+rect[2])//2, (rect[1]+rect[3])//2]
                covered = native(page, PETS_AT, center)
                # The worker owns sprite bounds. The browser owns the visible crop and CSS transform.
                # A periodic pet autosave briefly marks the workspace container inert during its storage write.
                for _ in range(5):
                    point = page.evaluate("""([x,y])=>{
                      const w=document.querySelector('[data-wide-room=true]');
                      if(w?.inert)return {inert:true};
                      const c=w?.querySelector('[data-petz-main-window] [data-desktop-client]');
                      const r=c.getBoundingClientRect(),px=r.left+x*r.width/c.clientWidth,
                            py=r.top+y*r.height/c.clientHeight,hit=document.elementFromPoint(px,py);
                      return {x:px,y:py,hit:hit?.tagName,overClient:hit===c||hit?.tagName==='CANVAS'&&c.contains(hit)};
                    }""", [center[0]+camera[0],center[1]+camera[1]])
                    if not point.get('inert'):
                        break
                    page.wait_for_function("()=>!document.querySelector('[data-wide-room=true]')?.inert", timeout=15000)
                assert point.get('overClient'), {'from':current,'to':destination,'button':rect,'pointer':point}
                page.mouse.move(point['x'], point['y'])
                page.mouse.down()
                poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", checked_tick()+2)
                page.mouse.up()
                covered = covered or native(page, PETS_AT, center)
                deadline = time.monotonic() + (2 if covered else 10)
                while not popup.count() and time.monotonic() < deadline:
                    check()
                    page.wait_for_timeout(75)
                if popup.count():
                    break
                assert covered and attempt < 7, {'from':current,'to':destination,'covered':covered,'button':rect,'pointer':point}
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
            wait_for_wide_room(page, destination, healthy)
            if destination == 'Adoption Center':
                check_wide_precipitation(page, healthy)
            if destination == 'Kitchen':
                check_wide_kitchen(page, healthy)
                check_wide_kitchen_fridge(page, lambda count: poll(
                    "t=>entryModule.applicationSession.snapshot().application.tick>=t", checked_tick()+count), restored=True)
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
                if destination in ('Snow Scene', 'South Seas Island', 'Back Yard'):
                    mode = 'thunderstorm' if destination == 'Back Yard' else 'fog'
                    room = weather_room(page)
                    if room['weather']['enabled']:
                        try:
                            weather_room(page, room['id'], mode)
                            delay = 66 if mode == 'thunderstorm' else 12
                            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", checked_tick()+delay)
                            wait_for_wide_room(page, destination, healthy)
                            assert weather_room(page)['weather']['active'] == mode
                            if mode == 'thunderstorm':
                                # The live pet may be asleep or busy. Observe its actual goal during the flash.
                                response = native(page, """async R=>{
                                  const {activeRoomPetz}=await import('/petz/native-active-room-pets.js');
                                  return activeRoomPetz(R.owners.world).map(({execution:s})=>{
                                    const g=s.field3d50.field14[0];
                                    return {goal:g.field4,priority:g.field38,action:g.field68};
                                  });
                                }""")
                                print('Lightning response', response, flush=True)
                            page.screenshot(path=out / (destination + ' ' + mode + '.png'))
                        finally:
                            weather_room(page, room['id'], room['weather']['mode'])
            weather = native(page, ROOM_WEATHER)
            expected_weather = []
            if destination in ('Adoption Center', 'Back Yard', 'Beach', 'Snow Scene', 'South Seas Island', 'Family Room'):
                expected_weather = ['natural', 'clear', 'rain']
                if destination not in ('Beach', 'South Seas Island'):
                    expected_weather.append('snow')
                if destination not in ('Family Room', 'Snow Scene'):
                    expected_weather.append('thunderstorm')
                if destination != 'Family Room':
                    expected_weather.append('fog')
            elif destination == 'Wild West':
                expected_weather = ['natural', 'clear', 'sandstorm']
            if weather != expected_weather:
                visit_problems.append({'room':destination,'weather':weather,'expected':expected_weather})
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
        set_widescreen(page, previous_wide)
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
