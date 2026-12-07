"""Exercise the General Options room-set selector in a running native Application."""
import json
from pathlib import Path

from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
from tests.petz.native_arabia_contained_case_parking import origin as case_parking_origin, overlaps
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_game_speed import choose as choose_speed, open_speed, until
from tests.petz.check_browser_native_options import DIALOG, close_general, control, open_general
from tests.petz.native_application_context import application_worker, native
from tests.petz.native_case_admission_browser import CAT_ID, WAITING, admit_native_case_pet_out
from tests.petz.native_castle_notice import KNIGHT_NOTICE, acknowledge
from tests.petz.native_manual_close import request_close


FAMILY_ROOM = """async R => {
    const {world,manager,heap} = R.owners, area = world.global66a820;
    const {createNativeFilmstripFrames} = await import('/petz/native-filmstrip-frames.js');
    const frames = createNativeFilmstripFrames(world), strip = area.fieldc70.execution.field3c24;
    const posts = manager.actors.slice(0,manager.actorCount).filter(a =>
        a?.execution.field3b64 === area && a.execution.field0?.module?.container === 'Toyz/Wool Scratching Post.toy');
    if (posts.length !== 1) throw Error('Expected one Wool Scratching Post, found '+posts.length);
    const s = posts[0].execution;
    const records=heap.readPointer(area,0xc1c);
    const banners=Array.from({length:area.fieldc20},(_,i)=>{
        const text=heap.bytes(records,i*0x240,260);
        return String.fromCharCode(...text.subarray(0,text.indexOf(0)));
    });
    const fire = frames.find(area.fieldc6c.execution.field3c24, 'FireA');
    const module = area.field0.module;
    async function resourceDigest(type,name) {
        const resource = world.findResource(module,name,type);
        if (!resource) throw Error('Missing mounted '+name+' '+type);
        const lease = world.loadResource(module,resource);
        try {
            const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',world.lockResource(lease)));
            return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
        } finally { world.freeResource(lease); }
    }
    const backdrop = await resourceDigest('BMP','FAMILYROOM');
    const fireplace = await resourceDigest('SPR','FAMILYROOM_FIRE');
    return {banners,fire,backdrop,fireplace,postId:s.field3694,open:frames.find(strip,'OpenA'),closed:frames.find(strip,'ClosedA'),
        rect:[s.field140,s.field144,s.field148,s.field14c]};
}"""

def check_family_art(room, restored):
    backdrop, fireplace = (
        ('b713b37fbfa385af4a44564300ef5f8ee0467f02b900f6e3b1f928534941a7a3',
         'a9a7da6f986a0a4fa3767fed047cd934672d57673a49ee583c15a0e162c5e2cc') if restored else
        ('572a14c59dd2c618dc91e4275c08a5a73590e36a35d535dbe1bad6792e04003c',
         '10bc87dd894e8c146831a2c98a9246e5728360e2ec18032af9505d61232041d3'))
    assert (room['backdrop'], room['fireplace']) == (backdrop, fireplace), room
    assert room['fire'] >= 0 and room['open'] >= 0 and (room['closed'] < 0) == restored, room


def move_family_post(page, room, wait_ticks):
    def move(x, y):
        point = native(page, POINT, [x,y])
        page.mouse.move(point['x'],point['y'])

    case_state = """R=>{
        const {world,heap}=R.owners, actor=world.global66ab54, s=actor.execution;
        const handle=heap.bytes(actor,0x3bb0,16), view=new DataView(handle.buffer,handle.byteOffset,16);
        return {rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===world.global66a338,
            handle:[0,4,8,12].map(i=>view.getInt32(i,true))};
    }"""
    post_state = """(R,C,G,id)=>{
        const {world,manager}=R.owners;
        const actor=manager.actors.slice(0,manager.actorCount).find(a=>a?.execution.field3694===id &&
            a.execution.field0?.module?.container==='Toyz/Wool Scratching Post.toy');
        if(!actor)throw Error('Missing original scratching post during carry');
        const s=actor.execution;
        return {rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===world.global66a338};
    }"""
    destination = [550,495]
    # Reserve the full width and height of a dropped post around the pointer.
    left,top,right,bottom = room['rect']
    width,height = right-left,bottom-top
    dx,dy = destination
    protected = [room['rect'],[dx-width,dy-height,dx+width,dy+height]]
    case = native(page,case_state)
    for _ in range(3):
        if not any(overlaps(case['rect'],rect) for rect in protected):
            break
        target = case_parking_origin(case,[0,0,1024,768],protected)
        assert target is not None, {'case':case,'protected':protected}
        x,y = centre(case['handle'])
        move(x,y);wait_ticks(2);page.mouse.down();wait_ticks(3)
        if native(page,case_state)['held']:
            dx,dy = target[0]-case['rect'][0],target[1]-case['rect'][1]
            for step in range(1,11):
                move(x+dx*step/10,y+dy*step/10);wait_ticks(2)
        page.mouse.up();wait_ticks(5)
        case = native(page,case_state)
    assert not case['held'] and not any(overlaps(case['rect'],rect) for rect in protected), (case,protected)

    for fx,fy in ((.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)):
        left,top,right,bottom = native(page,post_state,room['postId'])['rect']
        move(left+(right-left)*fx,top+(bottom-top)*fy);wait_ticks(2)
        page.mouse.down();wait_ticks(3)
        if native(page,post_state,room['postId'])['held']:
            end = native(page,POINT,destination)
            page.mouse.move(end['x'],end['y'],steps=12);wait_ticks(3);page.mouse.up();wait_ticks(25)
            post = native(page,post_state,room['postId'])
            assert not post['held'] and abs(centre(post['rect'])[0]-centre(room['rect'])[0]) > 100, post
            return post['rect']
        page.mouse.up();wait_ticks(3)
    raise AssertionError({'pickupFailed':native(page,post_state,room['postId']),'case':case})


CAPTURE = """(R,C,G,id)=>{
 const {world,manager,heap}=R.owners;
 const active=()=>manager.actors.slice(0,manager.actorCount).filter(actor=>
     actor?.execution && (actor.execution.field3694&65535)===id && !(actor.execution.field39a8&0x200) && actor.execution.field4b64);
 const pets=active();
 if(pets.length!==1)throw Error('Expected a single active writable cat, found '+pets.length);
 const [cat]=pets, info=cat.execution.field4b64;
 G.liveRoomSwitch={runtime:R,world,heap,manager,active,cat,info};
}"""
IDENTITY = """(R,C,G)=>{
 const previous=G.liveRoomSwitch,pets=previous.active();
 return R===previous.runtime && R.owners.world===previous.world && R.owners.heap===previous.heap &&
        R.owners.manager===previous.manager && pets.length===1 && pets[0]===previous.cat &&
        pets[0].execution.field4b64===previous.info;
}"""


def room_switch_diagnostic(page):
    return page.evaluate("""()=>{
                const s=entryModule.applicationSession.snapshot(),a=s.application;
                const error=e=>e?.stack??e?.message??(e?String(e):null);
                const visible=e=>e.getClientRects().length&&!e.hidden;
                return {phase:s.phase,roomSet:s.roomSet,state:a?.state,scene:a?.scene,tick:a?.tick,
                    error:error(s.error),runtimeError:error(a?.error),loopFault:error(a?.loop?.fault),
                    messages:a?.messages,stack:a?.stack,activeElement:document.activeElement?.outerHTML.slice(0,300),
                    dialogs:[...document.querySelectorAll('dialog,[role=dialog],[role=alertdialog]')].filter(visible).map(d=>({
                        id:d.dataset.nativeDialogId,role:d.getAttribute('role'),text:d.innerText.slice(0,500),
                        buttons:[...d.querySelectorAll('button')].filter(visible).map(b=>b.innerText)})),
                    status:document.querySelector('[data-game-status]:not([hidden])')?.textContent};
            }""")


def check_room_crop(page, wait_ticks, go):
    viewport = page.viewport_size
    inspect = """R=>{const s=R.owners.world.getShlGlobals(),r=s.field2ac;
      return {bounds:[r.left,r.top,r.right,r.bottom],origin:s.field2bc};}"""
    before = native(page, inspect)
    try:
        page.set_viewport_size({'width':800, 'height':600})
        wait_ticks(5)
        samples = page.evaluate("""async()=>{
          const rows=[];
          for(let i=0;i<24;i++){
            await new Promise(requestAnimationFrame);
            const r=document.querySelector('[data-game-view]').getBoundingClientRect(),d=document.documentElement;
            rows.push({rect:[r.left,r.top,r.width,r.height],overflow:[d.scrollWidth-innerWidth,d.scrollHeight-innerHeight]});
          }
          return rows;
        }""")
        assert all(max(row['overflow']) <= 1 for row in samples), samples
        assert all(row['rect'] == samples[0]['rect'] for row in samples), samples
        expected = page.evaluate("""()=>{
          const c=document.querySelector('[data-petz-main-window] [data-desktop-client]');
          const r=c.getBoundingClientRect(),v=document.querySelector('[data-game-view]').getBoundingClientRect();
          const scale=r.width/c.clientWidth;
          return [Math.round((Math.max(r.left,v.left)-r.left)/scale),0,
            Math.round((Math.min(r.right,v.right)-r.left)/scale),
            Math.round((Math.min(r.bottom,v.bottom)-r.top)/scale)];
        }""")
        after = native(page, inspect)
        expected[0] -= after['origin']
        expected[2] -= after['origin']
        assert all(abs(a-b) <= 1 for a,b in zip(after['bounds'], expected)), (after, expected)
        assert after['bounds'][2]-after['bounds'][0] < before['bounds'][2]-before['bounds'][0], (before, after)
        assert after['bounds'][3] < before['bounds'][3], (before, after)
        go('Kitchen')
        wait_ticks(5)
    finally:
        page.set_viewport_size(viewport)
        wait_ticks(5)
    assert native(page, inspect) == before, (before, native(page, inspect))
    sample = """R=>{
      const c=R.owners.desktopCanvas,ctx=c.getContext('2d'),w=c.width,h=c.height;
      return [[10,60],[w-10,60],[10,h-100],[w-10,h-100],[w>>1,h-100]]
        .map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data));
    }"""
    restored_pixels = native(page, sample)
    native(page, 'R=>{R.owners.world.global668e30.flag10=1;}')
    wait_ticks(5)
    assert native(page, sample) == restored_pixels, 'Expanding the room left stale pixels until a forced redraw'
    go('Family Room')
    layout = 'widescreen' if before['origin'] else 'Classic'
    print(f'{layout} room crop stays stable and restores the current room pixels after travel and resize.', flush=True)


def check_live_room_set(page, cat_name, errors, poll, worker, tour):
    session = 'entryModule.applicationSession'
    native(page, 'R=>R.start()')
    first_worker = application_worker(page)
    assert bool(first_worker) == worker
    assert native(page,"R=>typeof R.owners.heap.allocationInventory==='function'"), 'Native allocation stack audit did not load'
    page.evaluate(f'()=>{{window.roomSwitchSession={session};window.roomSwitchRuntime={session}.runtime;}}')
    pet_name = Path(cat_name).stem
    pet_id = native(page, CAT_ID, pet_name)
    assert pet_id is not None
    tick = lambda: native(page, 'R=>R.currentTick()')

    def wait_ticks(count):
        poll('t=>entryModule.applicationSession.runtime.currentTick()>=t', tick()+count)

    def go(destination):
        current = native(page, AREA)
        button = ('global66aacc', 0x3c90) if current == 'Adoption Center' else ('global66ab54', 0x3ca4)
        if current != destination:
            travel(page,poll,tick,*button,destination)

    def select(before, after, cancel=False):
        print(f"General Options {before} -> {after} (cancel={cancel})",flush=True)
        open_general(page)
        choice = page.locator(DIALOG).get_by_role('combobox', name='Room Set', exact=True)
        assert choice.input_value() == before
        choice.select_option(after)
        page.evaluate("""()=>{
            const status=document.querySelector('[data-game-status]');
            window.roomSwitchNoticeObserver?.disconnect();
            window.roomSwitchNotices=[];
            const observer=new MutationObserver(()=>{
                if(!status.hidden)roomSwitchNotices.push({role:status.getAttribute('role'),text:status.textContent});
            });
            observer.observe(status,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','role']});
            window.roomSwitchNoticeObserver=observer;
        }""")
        if cancel:
            control(page, 2).click()
        else:
            close_general(page)
        page.locator(DIALOG).wait_for(state='detached')

    def expect(mode, stored, expected_error=None):
        poll("""([mode,stored,expectedError,busy])=>{
            const session=entryModule.applicationSession;
            if(session!==roomSwitchSession||session.runtime!==roomSwitchRuntime)
                throw Error('Changing room sets replaced the running Application');
            if([...document.querySelectorAll('[role=alertdialog] button')].some(b=>b.textContent.trim()==='Yes'))
                throw Error('Unexpected quit confirmation during a live switch');
            for(const notice of roomSwitchNotices){
                if(notice.text===busy || (notice.role==='alert'&&notice.text!==expectedError))throw Error(notice.text);
            }
            return session.snapshot().phase==='playing' && session.snapshot().roomSet===mode &&
                   localStorage.getItem('petz-port.room-set')===stored;
        }""",[mode,stored,expected_error,busy_notice])
        assert application_worker(page) == first_worker
        assert not errors, errors

    def capture_cat():
        if not native(page, WAITING, pet_id)['out']:
            admit_native_case_pet_out(page,poll,pet_id)
        native(page,CAPTURE,pet_id)

    def check_cat():
        assert native(page,IDENTITY), 'Switching rooms replaced the live cat or its native owners'
        assert native(page,CAT_ID,pet_name) == pet_id

    go('Family Room')
    choose_speed(page, 'pause')
    until(lambda: native(page, 'R=>R.debugOptions.status().paused'), page)
    paused_tick = tick()
    speed = open_speed(page)
    assert float(speed.input_value()) == 0
    speed.press('End')
    control(page, 2).click()
    page.locator(DIALOG).wait_for(state='detached')
    assert native(page, 'R=>R.debugOptions.status().paused') and tick() == paused_tick
    choose_speed(page, '0.5x')
    wait_ticks(2)
    choose_speed(page, 'normal')
    room = native(page,FAMILY_ROOM)
    check_family_art(room,False)
    strings = json.loads((Path(__file__).resolve().parents[2]/'resources/petz/program/strings.json').read_text(encoding='utf-8'))
    ui = json.loads((Path(__file__).resolve().parents[2]/'web/content/ui-en.json').read_text(encoding='utf-8'))
    busy_notice = ui['general.gameplay.roomSet.busy']
    banners = [strings[str(key)] for key in (145,146,147)]
    moved = move_family_post(page,room,wait_ticks)

    def check_family(restored):
        assert native(page,AREA) == 'Family Room'
        seen = native(page,FAMILY_ROOM)
        check_family_art(seen,restored)
        assert seen['banners'] == banners and seen['rect'] == moved, seen

    expected_file = '**/restored-rooms/*/ADOPTIONCENTER.jxl'
    attempts = []
    def unavailable(route):
        attempts.append(route.request.url)
        route.fulfill(status=503,body='Room art unavailable')

    capture_cat()
    page.route(expected_file,unavailable)
    try:
        select('classic','restored',cancel=True)
        wait_ticks(2)
        expect('classic',None)
        assert not attempts, attempts
        select('classic','restored')
        failure=page.locator('[data-game-status][role=alert]').filter(has_text='ADOPTIONCENTER.jxl (HTTP 503)')
        failure.wait_for(state='visible')
        assert len(attempts)==1, attempts
        expect('classic',None,failure.inner_text())
        check_family(False)
        check_cat()
    finally:
        page.unroute(expected_file,unavailable)

    for before,after in [('classic','restored'),('restored','classic')]:
        count=native(page,'(R,C,G)=>G.closePetUpdates.snapshot().count')
        native(page,"""(R,C,G,id)=>{
            const {world,manager,heap}=R.owners;
            const post=manager.actors.slice(0,manager.actorCount).find(a=>a?.execution.field3694===id &&
                a.execution.field0?.module?.container==='Toyz/Wool Scratching Post.toy');
            if(!post)throw Error('Missing transferred scratching post');
            const area=post.execution.field3b64,restored=Boolean(world.restoredRoomSet);
            const original=world.restoreWideRoomAreas,state={calls:0,original};
            G.roomGeometryRestore=state;
            world.restoreWideRoomAreas=function(){
                if(post.execution.field3b64!==area||Boolean(world.restoredRoomSet)!==restored ||
                    !Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).includes(post))
                    throw Error('Wide supports restored after the toy left its outgoing Area');
                state.calls++;
                return original?.call(world);
            };
        }""",room['postId'])
        try:
            select(before,after)
            expect(after,after)
        finally:
            restores=native(page,"""(R,C,G)=>{
                const state=G.roomGeometryRestore;
                R.owners.world.restoreWideRoomAreas=state.original;
                delete G.roomGeometryRestore;
                return state.calls;
            }""")
        assert restores==1, {'wideSupportRestores':restores,'before':before,'after':after}
        check_family(after=='restored')
        wait_ticks(3)
        check_cat()
        assert native(page,'(R,C,G)=>G.closePetUpdates.snapshot().count') > count
        assert native(page,WAITING,pet_id)['out'], 'The switched room lost its active cat'

    saved=page.evaluate(f'()=>{session}.savePets()')
    assert saved and saved['saved']==1 and not saved.get('failed'), saved
    assert page.evaluate("""async name=>{
        const store=await petStoreModule.openBrowserNativePetStorage();
        try {
            const row=(await store.loadFiles()).find(row=>row.name===name);
            if(!row?.bytes?.length)return false;
            const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',row.bytes));
            return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')===row.id;
        } finally {store.close();}
    }""",cat_name)
    go('Fantasy Castle')
    # Its first update posts shell notice 8370. The modal loop still advances
    # ticks, so Go To's arrival check can finish before the player presses OK.
    page.get_by_role('alertdialog').filter(has_text=KNIGHT_NOTICE).wait_for(state='visible',timeout=30000)
    assert acknowledge(page,lambda event:print('Fantasy Castle notice',event,flush=True),'before switching room set')
    capture_cat()
    select('classic','restored')
    expect('restored','restored')
    check_family(True)
    check_cat()
    if tour:
        from tests.petz.check_browser_restored_room_tour import check_restored_room_tour
        check_restored_room_tour(page,pet_name,pet_id,errors,poll,tick,worker)
    check_family(True)
    go('Toy Closet')
    select('restored','classic')
    expect('classic','classic')
    check_family(False)
    if tour:
        from tests.petz.check_browser_restored_room_tour import check_family_window, set_widescreen
        from tests.petz.check_browser_wide_kitchen_fridge import check_wide_kitchen_fridge
        check_room_crop(page, wait_ticks, go)
        previous = set_widescreen(page, True)
        # Only the rooms the game offers open the wider view. A stock room that is not offered stays classic.
        if page.evaluate("async()=>(await import('/petz/wide-room-art.js')).wideRoomOffered('familyroom')"):
            page.locator('[data-wide-room=true]:not([data-wide-room-loading]) [data-petz-main-window] canvas[width="1920"]').first.wait_for()
            check_room_crop(page, wait_ticks, go)
            check_family_window(page, False, wait_ticks)
            set_widescreen(page, False)
            go('Kitchen')
            set_widescreen(page, True)
            check_wide_kitchen_fridge(page, wait_ticks)
            set_widescreen(page, False)
            go('Family Room')
        else:
            wait_ticks(20)
            assert page.locator('[data-wide-room=true]').count() == 0, 'A stock room opened the wider view'
            set_widescreen(page, False)
        if previous:
            set_widescreen(page, True)
        # Resizing deliberately moves loose toys. Exercise it after the room-set
        # preservation assertions, which require the original scratching-post position.
        select('classic', 'restored')
        expect('restored', 'restored')
        previous_wide = set_widescreen(page, True)
        page.locator('[data-wide-room=true]:not([data-wide-room-loading]) [data-petz-main-window] canvas[width="1920"]').first.wait_for()
        wait_ticks(5)
        check_room_crop(page, wait_ticks, go)
        set_widescreen(page, previous_wide)
        select('restored', 'classic')
        expect('classic', 'classic')
    assert native(page,CAT_ID,pet_name)==pet_id
    # Closing now must release the parked edition as well as the active room.
    native(page,"""R=>{
        const {heap,surface}=R.owners,original=surface.diagnostics,unbind=surface.unbindWindow;
        let unbound=false;
        surface.unbindWindow=(...args)=>{const result=unbind(...args);unbound=true;return result;};
        surface.diagnostics=()=>{
            const graphics=original(),totals=heap.diagnostics();
            if(!unbound||(!graphics.ownedBitmaps&&!graphics.ownedBytes&&!totals.heapAllocations&&!totals.globalAllocations))
                return graphics;
            const groups=new Map();
            for(const row of heap.allocationInventory()){
                const key=row.kind+' '+row.size+' '+row.stack,group=groups.get(key)??{kind:row.kind,size:row.size,count:0,stack:row.stack};
                group.count++;groups.set(key,group);
            }
            return {...graphics,remainingAllocationStacks:[...groups.values()].sort((a,b)=>b.count*b.size-a.count*a.size)};
        };
    }""")
    request_close(page)
    yes=page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
    yes.wait_for(state='visible',timeout=60000)
    native(page,"""async R=>{
        const {heap,world}=R.owners;
        const {createNativeHostObjectSaving}=await import('/petz/native-host-object-saving.js');
        const previous=world.saveNativeAlpoHost4c18d0;
        const save=previous?(...args)=>previous.apply(world,args):createNativeHostObjectSaving(world).save;
        const text=bytes=>{const end=bytes.indexOf(0);return end<0?'':String.fromCharCode(...bytes.subarray(0,end));};
        heap.beginCloseActorAudit();
        world.saveNativeAlpoHost4c18d0=function(host,persist){
            try{return save(host,persist);}
            catch(error){
                const detail={persist,dormant:!!world.retiringDormantRoom,children:[]};
                try{
                    const name=host.field9;
                    detail.host=text(name instanceof Uint8Array?name:heap.bytes(name));
                    const count=detail.count=host.field114,slots=host.field110;
                    if(count>0){
                        const bytes=heap.bytes(slots),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
                        for(let i=0;i<Math.min(count,Math.floor(bytes.length/4));i++){
                            const token=view.getUint32(i*4,true);
                            try{heap.readPointer(slots,i*4);}
                            catch(failed){
                                detail.children.push({index:i,token:'0x'+token.toString(16),
                                    error:failed.message,retired:heap.retiredActorDetails(token)});
                                if(detail.children.length===4)break;
                            }
                        }
                    }
                }catch(diagnostic){detail.inspectionError=diagnostic.message;}
                error.stack+='\\nHost save during confirmed close: '+JSON.stringify(detail,null,2);
                throw error;
            }
        };
    }""")
    yes.click(timeout=60000)
    poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=120)
    closed=page.evaluate('()=>entryModule.applicationSession.snapshot().application')
    if any(closed['heap'].values()) or closed['graphics']['ownedBitmaps'] or closed['graphics']['ownedBytes']:
        print('Retained native allocations after room switches:',json.dumps(closed['graphics'].get('remainingAllocationStacks'),indent=2),flush=True)
    assert closed['state']=='closed',closed
    assert closed['stack']=={'frames':0,'bytes':0},closed
    assert closed['heap']=={'heapAllocations':0,'globalAllocations':0,'globalLocks':0,'allocatedBytes':0},closed
    assert closed['graphics']['ownedBitmaps']==0 and closed['graphics']['ownedBytes']==0,closed
    print('Live room-set switches preserved the active cat and moved scratching post. Fantasy Castle and the Toy Closet each returned to the other set’s Family Room.',flush=True)
