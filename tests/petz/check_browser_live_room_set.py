"""Exercise the General Options room-set selector in a running native Application."""
import json
from pathlib import Path

from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
from tests.petz.native_arabia_contained_case_parking import origin as case_parking_origin, overlaps
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_options import DIALOG, close_general, control, open_general
from tests.petz.native_application_context import application_worker, native
from tests.petz.native_case_admission_browser import CAT_ID, WAITING, admit_native_case_pet_out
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


def check_live_room_set(page, cat_name, errors, poll, worker, tour):
    session = 'entryModule.applicationSession'
    native(page, 'R=>R.start()')
    first_worker = application_worker(page)
    assert bool(first_worker) == worker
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
        choice = page.locator(DIALOG).get_by_role('combobox', name='Room set', exact=True)
        assert choice.input_value() == before
        choice.select_option(after)
        if cancel:
            control(page, 2).click()
        else:
            close_general(page)
        page.locator(DIALOG).wait_for(state='detached')

    def expect(mode, stored):
        poll("""([mode,stored])=>{
            const session=entryModule.applicationSession;
            if(session!==roomSwitchSession||session.runtime!==roomSwitchRuntime)
                throw Error('Changing room sets replaced the running Application');
            if([...document.querySelectorAll('[role=alertdialog] button')].some(b=>b.textContent.trim()==='Yes'))
                throw Error('Unexpected quit confirmation during a live switch');
            const notice=document.querySelector('[data-game-status][role="alert"]:not([hidden])');
            if(stored!==null && notice && !notice.textContent.includes('503'))throw Error(notice.textContent);
            return session.snapshot().phase==='playing' && session.snapshot().roomSet===mode &&
                   localStorage.getItem('petz-port.room-set')===stored;
        }""",[mode,stored])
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
    room = native(page,FAMILY_ROOM)
    check_family_art(room,False)
    strings = json.loads((Path(__file__).resolve().parents[2]/'resources/petz/program/strings.json').read_text(encoding='utf-8'))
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
        page.locator('[data-game-status]').filter(has_text='503').wait_for(state='visible')
        assert len(attempts)==1, attempts
        expect('classic',None)
        check_family(False)
        check_cat()
    finally:
        page.unroute(expected_file,unavailable)

    for before,after in [('classic','restored'),('restored','classic')]:
        count=native(page,'(R,C,G)=>G.closePetUpdates.snapshot().count')
        select(before,after)
        expect(after,after)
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
    assert native(page,CAT_ID,pet_name)==pet_id
    # Closing now must release the parked edition as well as the active room.
    request_close(page)
    page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True).click(timeout=60000)
    poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=120)
    closed=page.evaluate('()=>entryModule.applicationSession.snapshot().application')
    assert closed['stack']=={'frames':0,'bytes':0},closed
    assert closed['heap']=={'heapAllocations':0,'globalAllocations':0,'globalLocks':0,'allocatedBytes':0},closed
    assert closed['graphics']['ownedBitmaps']==0 and closed['graphics']['ownedBytes']==0,closed
    print('Live room-set switches preserved the active cat and moved scratching post. Fantasy Castle and the Toy Closet each returned to the other set’s Family Room.',flush=True)
