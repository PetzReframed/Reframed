"""Public Case top-bar camera, Go To, fold and inventory controls in one runtime.
No runtime source overrides or native mutations. MaxPets10 with one admitted pet
shows disabled paging arrows without a three-pet paging acceptance claim. Own profile/free-port server;
600-second owned-process watchdog. Screenshots require visual review separately.
"""
import argparse,hashlib,json,os,subprocess,sys,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_scene_soak import Session,build_session_pets
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.check_browser_native_photo import PHOTO,FLAGS,DIALOG,control
from tests.petz.native_application_context import native
ROOT=Path(__file__).resolve().parents[2]
STATE="""R=>{const{world,heap}=R.owners,a=world.global66ab54,s=a.execution;return{pointer:[world.getShlGlobals().field2f8,world.getShlGlobals().field2fc],picked:world.global66a0a4?heap.token(world.global66a0a4):null,heldActor:world.global66a094?heap.token(world.global66a094):null,size:s.field3c60,door:(e=>[e.field140,e.field144,e.field148,e.field14c])(s.field3dc4.execution),paging:world.nativeCaseSlots?{max:world.nativeCaseSlots.max,page:world.nativeCaseSlots.page(s),arrows:[-1,1].map(step=>{const r=world.nativeCaseSlots.arrow(s,step);return{enabled:world.nativeCaseSlots.enabled(s,step),rect:[r.field0,r.field4,r.field8,r.fieldc]};}),occupied:[0,1].map(i=>!!world.nativeCaseSlots.target(s,world.nativeCaseSlots.visible(s,i)))}:null,rect:[s.field140,s.field144,s.field148,s.field14c],handle:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],held:s.field3c38===world.global66a338,buttons:Array.from({length:10},(_,i)=>{const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{index:i,enabled:heap.bytes(a,0x3e30+i,1)[0],rect:[0,4,8,12].map(o=>d.getInt32(o,true)),state:s['field'+(0x3d14+i*4).toString(16)]};})};}"""
PHOTO_OWNER="""R=>{const{world,heap}=R.owners,d=world.getNativeApplicationGlobals(),token=x=>{if(x===null||x===0||typeof x==='number')return x;return heap.token(x);};return{hwnd:token(d.field24),dib:token(world.global65975c),icon:token(world.global658fcc),open:d.flag28};}"""
def centre(r):return((r[0]+r[2])/2,(r[1]+r[3])/2)
def overlap(a,b):return a[0]<b[2] and b[0]<a[2] and a[1]<b[3] and b[1]<a[3]
def hashes(pet=None):
    # pet: the pet file a check built and imports, guarded with the sources.
    paths=[p for base in [ROOT/'web',ROOT/'build/resources/petz/native-application'] for p in base.rglob('*') if p.is_file()]+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+([pet] if pet else [])
    return{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
def child(args,out):
    out.mkdir(parents=True,exist_ok=True);pet=build_session_pets(['maleCat'],out/'pets',reuse=True)[0]['file'] # the male cat the parent process built for the run
    result={'status':'running','runtime':args.runtime,'scope':__doc__,'stages':[]};proof={'before':hashes(pet)};s=None;closed=False
    def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'maxPets':10})
    class Handler(base):
        def log_message(self,*a):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                s=Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[pet.name],lambda *a:None);assert s.runtime==args.runtime
                s.page.set_viewport_size({'width':2552,'height':1274})
                state=lambda:native(s.page,STATE)
                def screenshot(label,r):
                    t=s.state()['transform'];x,y=s.to_page(r[0]-3,r[1]-3,t);right,bottom=s.to_page(r[2]+3,r[3]+3,t);vp=s.page.viewport_size;x=max(0,x);y=max(0,y);right=min(vp['width'],right);bottom=min(vp['height'],bottom);assert right>x and bottom>y
                    s.page.screenshot(path=str(out/(label+'.png')),clip={'x':x,'y':y,'width':right-x,'height':bottom-y})
                def capture(label,checkbar=True):
                    v=state();result['stages'].append({'stage':label,'case':v});screenshot(label+'-case',v['rect'])
                    if checkbar:
                        buttons=[v['buttons'][i] for i in [3,2,6,5]];assert all(b['enabled'] for b in buttons),v
                        for i,a in enumerate(buttons):
                            assert a['rect'][2]>a['rect'][0] and a['rect'][3]>a['rect'][1]
                            for b in buttons[i+1:]:assert not overlap(a['rect'],b['rect']),(a,b)
                        assert all(buttons[i]['rect'][2]==buttons[i+1]['rect'][0] for i in range(3)),buttons
                        assert buttons[-1]['rect'][2]-buttons[0]['rect'][0]==108,buttons
                        left,right=buttons[0]['rect'][0],buttons[-1]['rect'][2]
                        assert left+right==v['door'][0]+v['door'][2] and left-v['rect'][0]==9,v # same place in both sizes, centred on the Door
                        for row in [0,1]:
                            name=v['buttons'][row]['rect'];icon=v['buttons'][row+8]['rect'];paging=v['paging'];occupied=paging['occupied'][row] if paging else False
                            assert (icon[0] if occupied else name[0])==left,(v,row)
                            if occupied:assert icon[2]==name[0] and icon[1]==name[1] and icon[3]==name[3],(v,row)
                            if paging and paging['max']>2:
                                arrow=paging['arrows'][row]['rect'];assert arrow[0]==name[2] and arrow[2]-arrow[0]==13 and arrow[2]==right,(v,row)
                            else:assert name[2]==right,(v,row)
                        assert len({(b['rect'][1],b['rect'][3]) for b in buttons})==1,buttons
                        assert buttons[0]['rect'][3]==v['buttons'][0]['rect'][1] and v['buttons'][0]['rect'][3]==v['buttons'][1]['rect'][1],v
                        r=[min(b['rect'][0] for b in buttons),min(b['rect'][1] for b in buttons),max(b['rect'][2] for b in buttons),max(b['rect'][3] for b in buttons)];screenshot(label+'-bar',r)
                    save();return v
                def stable_case():
                    deadline=time.monotonic()+15;last=None;equal=0
                    while time.monotonic()<deadline:
                        v=state();key=(v['size'],v['rect'],v['handle'],[b['rect'] for b in v['buttons']])
                        equal=equal+1 if key==last else 0;last=key
                        if equal>=3 and not v['held']:return v
                        s.check();s.page.wait_for_timeout(100)
                    raise AssertionError({'unstableCase':state()})
                def over(point,pets):return [pet for pet in pets if pet['inCurrentArea'] and pet.get('rect') and pet['rect'][0]<=point[0]<pet['rect'][2] and pet['rect'][1]<=point[1]<pet['rect'][3]]
                def move_case(record):
                    # What a player does when a pet sits in front of the Case: drag the Case by its handle to the nearest
                    # place where it is inside the room and clear of every pet, toy and the Petz Photo dialog.
                    st=s.state();t=st['transform'];v=state();k=v['rect'];hx,hy=centre(v['handle'])
                    busy=[pet['rect'] for pet in st['pets'] if pet['inCurrentArea'] and pet.get('rect')]+[toy['rect'] for toy in st['toys']]
                    box=s.page.locator(DIALOG).bounding_box() if s.page.locator(DIALOG).count() else None
                    if box:
                        x0,y0=(box['x']-t['left'])/t['sx'],(box['y']-t['top'])/t['sy'];busy.append([x0,y0,x0+box['width']/t['sx'],y0+box['height']/t['sy']])
                    def free(dx,dy):
                        r=[k[0]+dx-20,k[1]+dy-20,k[2]+dx+20,k[3]+dy+20]
                        return r[0]>=0 and r[1]>=0 and r[2]<=t['width'] and r[3]<=t['height'] and not any(overlap(r,other) for other in busy)
                    places=[(dx,dy) for dy in range(-t['height'],t['height'],40) for dx in range(-t['width'],t['width'],40) if free(dx,dy)];assert places,{'noFreePlaceForTheCase':st}
                    dx,dy=min(places,key=lambda d:abs(d[0])+abs(d[1]));s.move(hx,hy,ticks=1);s.page.mouse.down();s.wait(2);held=state()['held']
                    if held:s.move(hx+dx,hy+dy,steps=8,ticks=2)
                    s.page.mouse.up();s.wait(30);record['caseMoved']={'by':[dx,dy],'held':held,'from':k,'to':state()['rect']};save()
                def press(index,label=None):
                    # A pet in front of a Case button takes the press, as it would a player's. Its bounds are wider than its
                    # shape, so they only say that it may be in front: the press is made, and only when the button did not
                    # take it while a pet's bounds covered the point is the Case dragged clear of the pets and the press made
                    # again (twice at most). A press that no pet could have taken must put the button down at once.
                    for attempt in range(3):
                        v=stable_case();b=v['buttons'][index];assert b['enabled'];point=centre(b['rect'])
                        pets=s.state()['pets'];record={'stage':'press','index':index,'label':label,'attempt':attempt,'point':point,'before':v,'pets':pets};result['stages'].append(record);save()
                        # Bounds are diagnostic only: shape and z-order determine the actual recipient.
                        record['potentialBlockingPets']=over(point,pets)
                        s.move(*point,ticks=1);record['beforeDown']=state();record['potentialBlockingPets']+=[pet for pet in over(point,s.state()['pets']) if pet['id'] not in [q['id'] for q in record['potentialBlockingPets']]];s.page.mouse.down();retry=False
                        try:
                            s.wait(2);record['pressed']=state();save();retry=record['pressed']['buttons'][index]['state']!=1 and attempt<2 and bool(record['potentialBlockingPets'])
                            if not retry:
                                assert record['pressed']['buttons'][index]['state']==1,record
                                if label:capture(label)
                        finally:
                            s.page.mouse.up();s.page.wait_for_timeout(100)
                            record['after']=state();save()
                        if not retry:return
                        record['petTookPress']=True;move_case(record)
                def expect_size(size):
                    until=time.monotonic()+20
                    while state()['size']!=size:
                        assert time.monotonic()<until,state();s.check();s.page.wait_for_timeout(50)
                    stable_case()
                def camera(label):
                    before=state()['size'];press(2,label+'-pressed' if before!=2 else None);s.page.locator(DIALOG).wait_for(state='visible',timeout=30000);photo=native(s.page,PHOTO)
                    assert photo['dib'] and photo['dib']['bits']==24 and photo['dib']['width']>0 and photo['dib']['height']>0,photo
                    result['stages'].append({'stage':label,'photo':photo});s.page.screenshot(path=str(out/(label+'-dialog.png')))
                    # Repeat the public camera command while the same modeless dialog owns its photo.
                    dialog=s.page.locator(DIALOG);v=stable_case();point=s.to_page(*centre(v['buttons'][2]['rect']));box=dialog.bounding_box()
                    if box['x']<=point[0]<box['x']+box['width'] and box['y']<=point[1]<box['y']+box['height']:
                        caption=dialog.locator('.nd-caption').first;cap=caption.bounding_box();assert cap
                        s.page.mouse.move(cap['x']+min(35,cap['width']/3),cap['y']+8);s.page.mouse.down();s.page.mouse.move(cap['x']+min(35,cap['width']/3)+300,cap['y']+8-150,steps=8);s.page.mouse.up();s.page.wait_for_timeout(200)
                        box=dialog.bounding_box();assert not(box['x']<=point[0]<box['x']+box['width'] and box['y']<=point[1]<box['y']+box['height']),{'cameraCovered':box,'point':point}
                    original=native(s.page,PHOTO_OWNER);assert original['open'] and original['hwnd'] and original['dib'];press(2)
                    s.poll("()=>{const d=document.querySelector('[data-native-dialog-id=\"135\"]');return d&&d.contains(document.activeElement);}",timeout=15)
                    repeated=native(s.page,PHOTO_OWNER);assert dialog.count()==1 and repeated==original,{'before':original,'after':repeated}
                    result['stages'].append({'stage':label+'-repeat','before':original,'after':repeated,'focused':dialog.evaluate('e=>e.contains(document.activeElement)')});s.check();save()
                    control(s.page,2).click();dialog.wait_for(state='detached',timeout=30000);assert state()['size']==before;save()
                def dropdown(label):
                    size=state()['size'];press(3);popup=s.page.locator('[data-native-track-popup=true]');popup.wait_for(state='visible',timeout=15000);result['stages'].append({'stage':label,'menu':popup.inner_text()});s.page.keyboard.press('Escape');popup.wait_for(state='detached',timeout=15000);assert state()['size']==size and not s.page.locator(DIALOG).count()
                # Let pointer picking run before the button press, and verify the
                # actual pressed state rather than clicking startup coordinates.
                if not any(p['adopted'] for p in s.state()['pets']):
                    press(next(i for i,occupied in enumerate(state()['paging']['occupied']) if not occupied))
                    adoption=s.page.locator('[data-native-popup=true]');adoption.wait_for(state='visible',timeout=15000)
                    choices=adoption.locator('[data-command-id]');choice=None
                    for i in range(choices.count()):
                        candidate=choices.nth(i);cid=int(candidate.get_attribute('data-command-id') or 0)
                        if 3000<=cid<4000 and candidate.is_enabled():choice=candidate;break
                    assert choice is not None,'The imported cat must be selectable'
                    choice.click();s.wait(20)
                s.admit_all(1);s.rest();s.wait(15)
                if state()['size']==2:press(6);expect_size(0)
                if state()['size']==1:press(5);expect_size(0)
                capture('normal');dropdown('normal-dropdown');camera('normal-camera')
                press(5,'inventory-pressed');expect_size(1);capture('open');dropdown('open-dropdown');camera('open-camera')
                press(5);expect_size(0);press(6,'fold-pressed');expect_size(2);capture('tiny',False);camera('tiny-camera');press(6);expect_size(0)
                before=state();x,y=centre(before['handle']);s.move(x,y,ticks=1);s.page.mouse.down();s.wait(2);assert state()['held'];s.move(x+120,y-70,steps=8,ticks=2);s.page.mouse.up();s.wait(30);after=state();assert not after['held'] and after['rect']!=before['rect'];capture('dragged');camera('dragged-camera')
                s.check();result['closed']=close_game(s.page,s.poll);closed=True;strict_close(result['closed']);result['errors']=s.errors;assert not s.errors;result['status']='passed'
            except BaseException as error:
                result['status']='failed';result['error']=repr(error)
                if s and not closed:
                    failure={'errors':list(s.errors)};result['failure']=failure
                    try:
                        failure['dom']=s.page.locator('[role=dialog], [role=alertdialog], [data-native-track-popup=true]').evaluate_all("es=>es.filter(e=>e.getClientRects().length).map(e=>({title:e.getAttribute('aria-label'),id:e.getAttribute('data-native-dialog-id'),text:e.innerText}))")
                        s.page.screenshot(path=str(out/'failure-page.png'));failure['application']=s.page.evaluate('()=>entryModule.applicationSession.snapshot()');failure['case']=native(s.page,STATE);failure['photoFlags']=native(s.page,FLAGS)
                        if failure['photoFlags']['photo']:failure['photo']=native(s.page,PHOTO)
                    except BaseException as observation:failure['observationError']=repr(observation)
                    save()
                    try:
                        s.page.mouse.up();dismissed=[]
                        for _ in range(8):
                            dialogs=s.page.locator('[role=dialog]:visible, [role=alertdialog]:visible')
                            if not dialogs.count():break
                            dialog=dialogs.last;done=False
                            for name in ['Close','Cancel','OK','No']:
                                button=dialog.get_by_role('button',name=name,exact=True)
                                if button.count() and button.first.is_enabled():dismissed.append({'text':dialog.inner_text(),'button':name});button.first.click();s.page.wait_for_timeout(150);done=True;break
                            if not done:s.page.keyboard.press('Escape');s.page.wait_for_timeout(150)
                        failure['dismissed']=dismissed;s.page.keyboard.press('Escape');result['failureClosed']=close_game(s.page,s.poll);strict_close(result['failureClosed'])
                    except BaseException as cleanup:result['closeError']=repr(cleanup)
                raise
            finally:
                save()
                if s:s.close()
                browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes(pet);proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
        if proof['changedSource']:result['status']='failed'
        save();(out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
    assert not proof['changedSource'],proof['changedSource']

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],required=True);parser.add_argument('--evidence-prefix',required=True);parser.add_argument('--child',action='store_true');args=parser.parse_args();out=ROOT/args.evidence_prefix
    if args.child:return child(args,out)
    assert not out.exists(),out
    build_session_pets(['maleCat'],out/'pets') # built here, before the watched child starts, so the build does not use the child's time
    run=out.parent;run.mkdir(parents=True,exist_ok=True);log=run/(out.name+'-stdout.log');err=run/(out.name+'-stderr.log');terminal=run/(out.name+'-terminal.json')
    assert not any(p.exists() for p in [log,err,terminal]);start=time.monotonic();timed=False
    with log.open('w',encoding='utf-8') as stdout,err.open('w',encoding='utf-8') as stderr:
        proc=subprocess.Popen([sys.executable,'-m','tests.petz.check_browser_native_case_camera_bar','--runtime',args.runtime,'--evidence-prefix',args.evidence_prefix,'--child'],cwd=ROOT,env={**os.environ,'PYTHONUTF8':'1'},stdout=stdout,stderr=stderr)
        print(json.dumps({'pid':proc.pid,'evidence':str(out)}),flush=True)
        try:code=proc.wait(timeout=600)
        except subprocess.TimeoutExpired:
            timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
    terminal.write_text(json.dumps({'pid':proc.pid,'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-start}),encoding='utf-8');raise SystemExit(1 if timed else code)
if __name__=='__main__':main()
