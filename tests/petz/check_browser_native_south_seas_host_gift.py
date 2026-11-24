"""One selected South Seas host gift, ordinary exit/drop and checkpoint refresh.
Not spontaneous creation or a player handoff. Every reached random draw is real;
selected branches can reach draws that an unselected execution would skip.
Optional --gift-index selects one gift after consuming the native draw; both
rolled and selected indices are recorded. Omission preserves natural choice.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_scene_soak import Session,build_session_pets
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_back_yard_selected_hole import debug,close_case
from tests.petz.check_browser_native_back_yard_hole_checkpoint import start_reloaded_session
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_back_yard_checkpoint import decode_alpo_info,FIELDS
ROOT=Path(__file__).resolve().parents[2]
FIXTURE='/tests/petz/native-south-seas-host-gift-fixture.js'
BUDGET={'creationUpdates':200,'creationSeconds':30,'ordinaryUpdates':100}
TRACE='(R,C,G)=>G.__southGiftSelection??null'
CAPTURE='(R,C,G)=>G.__southGiftCheckpoint??null'

def lifecycle_observer(source,gift_index=None):
    if gift_index is not None:assert type(gift_index) is int and 0<=gift_index<7,gift_index
    assert '__southGiftSelection' not in source
    def change(old,new):
        nonlocal source
        assert source.count(old)==1,old
        source=source.replace(old,new)
    change('function makeHost(area){',"function makeHost(area){const selected=globalThis.__southGiftSelection;const select=selected?.armed===true;if(select){selected.armed=false;selected.active=true;selected.attempts++;}")
    change('const host=area.fieldc6c.fieldc;if(nil(host))return;area.flagc84=1;',"const host=area.fieldc6c.fieldc;if(select){delete world.acceptNativeHostCharacterRolls;selected.hostCreated=!nil(host);if(nil(host)){selected.active=false;selected.done=true;}}if(nil(host))return;area.flagc84=1;")
    change('if(rand()%100>=50)return;let toy=null;',"const goalRoll=rand()%100;if(select)selected.goalRoll=goalRoll;if(goalRoll>=50&&!select)return;let toy=null;")
    change('if(rand()%100<10)toy=giveGift(host,GIFTS[(rand()>>>0)%7]);',"const giftRoll=rand()%100;if(select)selected.giftRoll=giftRoll;if(giftRoll<10||select){const giftDraw=rand()>>>0,index=giftDraw%7;if(select){selected.giftDraw=giftDraw;selected.giftIndex=index;selected.giftPath=GIFTS[index];}toy=giveGift(host,GIFTS[index]);}")
    change('createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10',"if(select)selected.goal={id:goal.field4,priority:goal.field38,firstIsGift:goal.field8.fieldc===toy,secondIsCursor:goal.field18.fieldc===world.global66a338};createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10\n  if(select){selected.active=false;selected.done=true;}")
    change('createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);return toy;',"createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);if(globalThis.__southGiftSelection?.active)globalThis.__southGiftSelection.attachment=southGiftAttachment(world,host,toy,ball);return toy;")
    if gift_index is not None:
        old='const giftDraw=rand()>>>0,index=giftDraw%7;if(select){selected.giftDraw=giftDraw;selected.giftIndex=index;selected.giftPath=GIFTS[index];}'
        assert source.count(old)==1
        source=source.replace(old,f"const giftDraw=rand()>>>0,rolledIndex=giftDraw%7,index=select?{gift_index}:rolledIndex;if(select){{selected.giftDraw=giftDraw;selected.rolledGiftIndex=rolledIndex;selected.selectedGiftIndex={gift_index};selected.giftSelectionMode='explicit-index-after-native-draw';selected.giftSelectionDisclosure='Gift index selected after consuming the native seven-way draw; not a natural gift selection';selected.giftIndex=index;selected.giftPath=GIFTS[index];}}")
    return "import {attachment as southGiftAttachment} from '/tests/petz/native-south-seas-host-gift-fixture.js';\n"+source

def checkpoint_observer(source):
    old='if(result.captured)optionCheckpoint.commit();return result;'
    assert source.count(old)==1 and '__southGiftCheckpoint' not in source
    return "import {observe as southGiftObserve} from '/tests/petz/native-south-seas-host-gift-fixture.js';\n"+source.replace(old,"if(result.captured){const committed=optionCheckpoint.commit();const observed=southGiftObserve(world);if(observed)globalThis.__southGiftCheckpoint={...observed,committed,checkpoint:optionStorage.getItem(storageNamespace+':world-checkpoint.v1')};}return result;")

def accept_attachment(selected,gift_index=None):
    assert selected['attempts']==1 and selected['done'] and not selected['active'] and not selected['armed'],selected
    assert selected['hostCreated'] and 0<=selected['goalRoll']<100 and 0<=selected['giftRoll']<100,selected
    assert type(selected['giftDraw']) is int and 0<=selected['giftDraw']<=0xffffffff,selected
    if gift_index is None:
        assert selected['giftIndex']==selected['giftDraw']%7,selected
        assert 'selectedGiftIndex' not in selected and 'giftSelectionMode' not in selected,selected
    else:
        assert type(gift_index) is int and 0<=gift_index<7,gift_index
        assert selected['rolledGiftIndex']==selected['giftDraw']%7,selected
        assert selected['selectedGiftIndex']==selected['giftIndex']==gift_index,selected
        assert selected['giftSelectionMode']=='explicit-index-after-native-draw' and selected['giftSelectionDisclosure'],selected
    a=selected['attachment']
    assert all(a[k] for k in ('root','forward','reciprocal','ballReference','inHost','registered')),a
    assert a['ball']>=0 and a['hostBall']==a['ball'] and a['giftBall']==-1,a
    assert selected['goal']=={'id':42,'priority':99,'firstIsGift':True,'secondIsCursor':True},selected
    assert a['gift']['saveable'],a
    return a['gift']

def accept_checkpoint(capture,out,label):
    assert capture and capture['checkpoint'],capture
    (out/(label+'-raw.json')).write_text(json.dumps(capture,indent=2),encoding='utf-8')
    saved=decode_alpo_info(capture['checkpoint'],'South Seas')
    expected=[{k:r[k] for k in FIELDS} for r in capture['rows']]
    assert len({r['id'] for r in expected})==len(expected),expected
    for row in saved:
        projected={k:row[k] for k in FIELDS}
        assert projected in expected,('Unexpected saved row',row,expected)
        expected.remove(projected)
    assert not expected,('Missing saved rows',expected)
    return saved

def within_budget(updates,seconds,max_updates,max_seconds):
    return 0<=updates<=max_updates and 0<=seconds<=max_seconds

def fresh_capture(capture,minimum_tick,seconds,max_seconds=30):
    return bool(capture and capture['tick']>=minimum_tick and 0<=seconds<=max_seconds)

def require_runtime(page,expected):
    actual='worker' if application_worker(page) else 'main'
    assert actual==expected,('Unexpected application runtime',expected,actual)
    return actual

"""Gift-only public admission protocol; no retries or native mutations."""
import time
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import CASE_SLOT
from tests.petz.check_browser_native_case_camera_bar import STATE

SLOT_INDEX="R=>{const s=R.owners.world.global66ab54.execution;return[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null)??null;}"

def native_pointer(point,transform):
    # Browser client input truncates toward zero, including negative positions.
    return [int((point['x']-transform['left'])/transform['sx']),int((point['y']-transform['top'])/transform['sy'])]

def geometry(v,index,point):
    assert index in (0,1) and point is not None,(index,point)
    b=v['buttons'][index]
    assert b['enabled'] and not v['held'],v
    return [v['rect'],b['rect'],index,point]

def pointer_ready(v,tick,start,index,expected,original):
    return tick>start and v['pointer']==expected and not v['held'] and v['buttons'][index]['enabled'] and [v['rect'],v['buttons'][index]['rect']]==original[:2]

def pressed(v,index,expected,original):
    assert v['pointer']==expected and not v['held'],v
    assert [v['rect'],v['buttons'][index]['rect']]==original[:2],v
    assert v['buttons'][index]['enabled'] and v['buttons'][index]['state']==1,v

CASE_ROSTER="""async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const{world,heap}=R.owners,s=world.global66ab54.execution,slots=world.nativeCaseSlots,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),rows=nativeLoadInfoRows(world.global66aa00);
return{descriptors:Array.from({length:world.global66aa04},(_,i)=>({id:rows[i].field0&65535,name:text(rows[i].field2),path:text(rows[i].field202)})),slots:Array.from({length:slots?slots.max:2},(_,i)=>{const p=slots?slots.target(s,i):s[i?'field3da8':'field3d98'].fieldc;if(!p)return null;const x=p.execution;return{slot:i,token:heap.token(p),id:x.field3694&65535,name:text(x.field3696),path:text(x.field3896),state:x.field3d04,flags:x.field39a8,parentArea:x.field3b58?.fieldc?{token:heap.token(x.field3b58.fieldc)}:null,registered:world.global66a810.actors.slice(0,world.global66a810.actorCount).includes(p),inCurrentArea:x.field3b58?.fieldc===world.global66a820};}).filter(Boolean)};}"""

def dog_roster(identity,name,selected=None):
    # name: the imported male dog's (the build gave it).
    normalized=lambda p:p.replace('\\','/').lower()
    candidates=[p for p in identity['descriptors'] if p['name']==name and normalized(p['path'])=='/resource/dogz/scottie.dog']
    assert len(candidates)==1,identity
    expected=candidates[0]['id']
    assert selected is None or selected==expected,(selected,identity)
    slots=[p for p in identity['slots'] if p['id']==expected]
    assert len(slots)<=1,identity
    for p in slots:
        assert p['registered'] and p['name']==name and normalized(p['path'])==normalized(candidates[0]['path']),p
    return expected,slots

def admit_dog(s,record,name):
    # Admit the imported male dog (name: its name) through its exact native descriptor/menu ID.
    until=time.monotonic()+400
    clicked=False;previous_pets=None;selected=None
    while True:
        s.check();all_pets=[p for p in s.state()['pets'] if p['adopted']]
        identity=native(s.page,CASE_ROSTER);expected_id,roster=dog_roster(identity,name,selected)
        pets=[p for p in all_pets if p['id']==expected_id and any(q['id']==p['id'] and q['inCurrentArea']==p['inCurrentArea'] for q in roster)]
        membership=[{k:p.get(k) for k in ('id','state','host','inCurrentArea','adopted')} for p in pets]
        observed_membership={'pets':membership,'allPets':[{k:p.get(k) for k in ('id','state','host','inCurrentArea','adopted')} for p in all_pets],'identity':identity}
        if observed_membership!=previous_pets:
            record('admission-pet-state',observed_membership);previous_pets=observed_membership
        settled=time.monotonic()>until-340
        if any(p['inCurrentArea'] and (settled or p['state'] not in (13,15,16)) for p in pets):return pets
        assert time.monotonic()<until,{'pets':pets}
        if not pets and not clicked:
            clicked=True
            deadline=time.monotonic()+30;previous=None;stable=0
            while True:
                s.check();v=native(s.page,STATE);point=native(s.page,CASE_SLOT);index=native(s.page,SLOT_INDEX)
                current=geometry(v,index,point);stable=stable+1 if current==previous else 0;previous=current
                if stable>=3:break
                assert time.monotonic()<deadline,'Case slot did not settle in 30 seconds'
                s.page.wait_for_timeout(100)
            record('admission-before-move',{'case':v,'slot':point,'index':index})
            transform=s.state()['transform'];expected=native_pointer(point,transform)
            start=s.tick();s.page.mouse.move(point['x'],point['y']);deadline=time.monotonic()+5
            while True:
                s.check();v=native(s.page,STATE)
                if pointer_ready(v,s.tick(),start,index,expected,current):break
                assert time.monotonic()<deadline,'Pointer was not processed at the stable slot in 5 seconds'
                s.page.wait_for_timeout(50)
            record('admission-pointer-ready',{'case':v,'expectedPointer':expected})
            s.page.mouse.down();deadline=time.monotonic()+5
            try:
                while True:
                    s.check();v=native(s.page,STATE)
                    if v['buttons'][index]['state']==1:break
                    assert time.monotonic()<deadline,'Case slot did not register the single press in 5 seconds'
                    s.page.wait_for_timeout(50)
                pressed(v,index,expected,current);record('admission-pressed',{'case':v})
            finally:s.page.mouse.up()
            s.poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=5)
            commands=s.page.locator('[data-native-popup="true"] [data-command-id]');choice=None
            for i in range(commands.count()):
                c=commands.nth(i);cid=int(c.get_attribute('data-command-id') or 0)
                if cid==expected_id and c.is_enabled():choice=c;break
            assert choice is not None,'No eligible imported pet in the one admission popup'
            selected=cid;record('admission-menu-choice',{'command':cid,'text':choice.inner_text(),'expectedDogId':expected_id});choice.click();s.wait(20)
        s.page.wait_for_timeout(200)


def run(browser,origin,out,proof,runtime='worker',gift_index=None,pet=None):
    # pet: the build's row of the male dog, whose file the session imports and whose name the admission finds.
    result={'status':'running','runtime':runtime,'requestedGiftIndex':gift_index,'setup':__doc__,'budget':BUDGET};s=None;closed=False
    def save(): (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
    def stage(name):
        item={'stage':name,'monotonic':time.monotonic()}
        if s:
            try:item['application']=s.page.evaluate('()=>entryModule.applicationSession.snapshot()')
            except BaseException as error:item['snapshotError']=repr(error)
        result.setdefault('setupStages',[]).append(item);save();print(json.dumps(item,default=str),flush=True)
    def failure_snapshot():
        if not s:return
        result['pageErrors']=list(s.errors)
        try:result['failureApplication']=s.page.evaluate('()=>entryModule.applicationSession.snapshot()')
        except BaseException as error:result['failureSnapshotError']=repr(error)
        try:result['failureDialogs']=s.page.locator('[role=dialog],[role=alertdialog],[data-native-popup=true],[data-native-track-popup=true]').all_text_contents()
        except BaseException as error:result['failureDialogError']=repr(error)
        try:s.page.screenshot(path=str(out/'failure.png'),timeout=10000)
        except BaseException as error:result['failureScreenshotError']=repr(error)

    try:
        stage('before-session')
        s=Session(browser,origin,runtime,[pet['file'].name],lambda x:print(x,flush=True))
        stage('after-session');stage('before-runtime')
        result['actualRuntime']=require_runtime(s.page,runtime)
        stage('after-runtime');stage('before-admit')
        def admission_record(name,values):
            result.setdefault('admission',[]).append({'stage':name,**values});save()
        admit_dog(s,admission_record,pet['name']);stage('after-admit')
        stage('before-rest');s.rest();stage('after-rest')
        stage('before-close-case');close_case(s);stage('after-close-case')
        stage('before-pause');debug(s,'Pause');stage('after-pause')
        stage('before-arm');result['selection']=native(s.page,'(R,C,G)=>C.arm(R,G)',fixtures=FIXTURE);stage('after-arm')
        stage('before-resume');debug(s,'Resume');stage('after-resume')
        stage('before-go');s.go('South Seas');stage('after-go');start=s.tick();began=time.monotonic()
        while True:
            s.check();selected=native(s.page,TRACE)
            updates=s.tick()-start;seconds=time.monotonic()-began
            decision={'updates':updates,'seconds':seconds,'withinBudget':within_budget(updates,seconds,BUDGET['creationUpdates'],BUDGET['creationSeconds'])}
            if not decision['withinBudget'] or (selected and selected['done']):break
            s.page.wait_for_timeout(100)
        result['selected']=selected;result['creationDecision']=decision;save()
        if not decision['withinBudget'] or not selected or not selected['done'] or not selected.get('hostCreated'):
            result['status']='incomplete';result['reason']='One selected host attempt did not produce a host in the fixed window'
        else:
            gift=accept_attachment(result['selected'],gift_index);s.wait(BUDGET['ordinaryUpdates'])
            result['afterOrdinary']=native(s.page,'(R,C)=>C.observe(R.owners.world)',fixtures=FIXTURE)
            s.go('Family Room');exit_tick=s.tick()
            began=time.monotonic()
            while True:
                s.check();capture=native(s.page,CAPTURE);seconds=time.monotonic()-began
                fresh=fresh_capture(capture,exit_tick,seconds)
                if fresh or seconds>30:break
                s.page.wait_for_timeout(100)
            result['afterExit']=capture;result['exitDecision']={'minimumTick':exit_tick,'seconds':seconds,'fresh':fresh};save()
            assert fresh,result['exitDecision']
            assert not capture['hostLinked'] and not capture['hostRegistered'],capture
            assert capture['gift'] and capture['gift']['token']==gift['token'] and capture['gift']['inArea'] and not capture['gift']['holder'],capture
            saved=accept_checkpoint(capture,out,'before-refresh');assert any(r['id']==gift['id'] and r['rawPath']==gift['rawPath'] for r in saved),saved
            assert not native(s.page,'R=>R.owners.world.acceptNativeHostCharacterRolls===true')
            s.page.reload(wait_until='domcontentloaded');s.limited=False
            s.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            result['reloadIntro']=start_reloaded_session(s);result['reloadRuntime']=require_runtime(s.page,runtime)
            s.go('South Seas');entry_tick=s.tick();began=time.monotonic();restored=None
            while True:
                s.check();restored=native(s.page,CAPTURE);seconds=time.monotonic()-began
                fresh=fresh_capture(restored,entry_tick,seconds)
                found=fresh and any(r['id']==gift['id'] and r['rawPath']==gift['rawPath'] for r in restored['rows'])
                if found or seconds>30:break
                s.page.wait_for_timeout(100)
            result['afterRefresh']=restored;result['refreshDecision']={'minimumTick':entry_tick,'seconds':seconds,'fresh':fresh,'found':found};save()
            assert fresh and found,result['refreshDecision']
            after=accept_checkpoint(restored,out,'after-refresh')
            before_gift=next(r for r in saved if r['id']==gift['id'] and r['rawPath']==gift['rawPath'])
            new_gift=next(r for r in after if r['id']==gift['id'] and r['rawPath']==gift['rawPath'])
            # Ordinary live updates can move the toy; persistent identity/properties remain exact.
            for key in ('rawPath','name','id','selector','properties'):assert new_gift[key]==before_gift[key],(key,new_gift,before_gift)
            assert native(s.page,TRACE) is None,'Selection must not be rearmed after refresh'
            result['status']='accepted'
    except BaseException as error:
        result['status']='failed';result['error']=repr(error);failure_snapshot();save()
    finally:
        if s:
            try:native(s.page,'R=>{delete R.owners.world.acceptNativeHostCharacterRolls;return true;}')
            except BaseException as error:result['selectionCleanupError']=repr(error)
            try:
                stage('before-close');result['closed']=close_game(s.page,s.poll);closed=True;stage('after-close')
                assert result['closed']['input']['windows']==0 and not result['closed']['input']['captured'],result['closed']
            except BaseException as error:result['closeError']=repr(error);result['status']='failed';failure_snapshot();save()
            try:result['finalApplication']=s.page.evaluate('()=>entryModule.applicationSession.snapshot().application')
            except BaseException as error:result['finalSnapshotError']=repr(error)
        save()
        if s:s.close()
    return result['status']

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--evidence-prefix',required=True);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--gift-index',type=int,choices=range(7),default=None);args=parser.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    dog=build_session_pets(['maleDog'],out/'pets')[0];pet=dog['file'] # the male dog is built for the run and imported from here
    def hashes():
        files=[p for base in (ROOT/'web',ROOT/'build/resources/petz/native-application') for p in base.rglob('*') if p.is_file()]+list((ROOT/'build/resources/petz').glob('*fonts*.json'))+list((ROOT/'tests').rglob('*.py'))+[ROOT/FIXTURE.lstrip('/')]+list((ROOT/'server').rglob('*.py'))+[pet]
        return {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    served={'/petz/native-south-seas-lifecycle.js':lifecycle_observer((ROOT/'web/petz/native-south-seas-lifecycle.js').read_text(),args.gift_index).encode(),'/petz/browser-native-application.js':checkpoint_observer((ROOT/'web/petz/browser-native-application.js').read_text()).encode(),FIXTURE:(ROOT/FIXTURE.lstrip('/')).read_text().replace("from '../../web/","from '/").encode()}
    proof={'harnessPath':str(Path(__file__).resolve()),'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'evidencePrefix':args.evidence_prefix,'requestedGiftIndex':args.gift_index,'before':hashes(),'served':{p:hashlib.sha256(b).hexdigest() for p,b in served.items()},'requests':{p:0 for p in served}}
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*a):pass
        def do_GET(self):
            path=self.path.split('?')[0]
            if path in served:proof['requests'][path]+=1;self.send_data(200,served[path],'text/javascript; charset=utf-8');return
            super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();status='failed'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:status=run(browser,f'http://127.0.0.1:{server.server_port}',out,proof,args.runtime,args.gift_index,dog)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[p for p,h in proof['before'].items() if proof['after'].get(p)!=h]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
        if proof['changedSource'] or not all(proof['requests'].values()):
            status='failed';path=out/'evidence.json';result=json.loads(path.read_text()) if path.exists() else {};result.update(status=status,sourceError=proof);path.write_text(json.dumps(result,indent=2),encoding='utf-8')
    raise SystemExit(0 if status=='accepted' else 2 if status=='incomplete' else 1)
if __name__=='__main__':main()
