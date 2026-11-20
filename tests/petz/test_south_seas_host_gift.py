import copy,json,subprocess,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from tests.petz.check_browser_native_south_seas_host_gift import ROOT,BUDGET,lifecycle_observer,checkpoint_observer,accept_attachment,accept_checkpoint,within_budget,fresh_capture

class SelectedGift(unittest.TestCase):
    def test_runtime_guard_rejects_wrong_realm_on_start_or_reload(self):
        from tests.petz.check_browser_native_south_seas_host_gift import require_runtime
        page=object()
        for actual,worker in [('main',None),('worker',object())]:
            with patch('tests.petz.check_browser_native_south_seas_host_gift.application_worker',return_value=worker) as lookup:
                self.assertEqual(require_runtime(page,actual),actual)
                lookup.assert_called_with(page)
                with self.assertRaises(AssertionError):require_runtime(page,'worker' if actual=='main' else 'main')

    def test_default_gift_selection_preserves_observer_code(self):
     source=(ROOT/'web/petz/native-south-seas-lifecycle.js').read_text()
     observed=lifecycle_observer(source)
     self.assertEqual(observed,lifecycle_observer(source,None))
     self.assertIn('const giftDraw=rand()>>>0,index=giftDraw%7;',observed)
     self.assertNotIn('rolledGiftIndex',observed)
     self.assertNotIn('selectedGiftIndex',observed)
    def test_selected_index_consumes_real_draw_and_unselected_remains_native(self):
     source=lifecycle_observer((ROOT/'web/petz/native-south-seas-lifecycle.js').read_text(),4)
     start=source.index('function makeHost(area){');end=source.index('  const s=host.execution,manager=',start);body=source[start:end]+'return toy;}'
     script=r'''
   import assert from 'node:assert/strict';
   const host={},world={acceptNativeHostCharacterRolls:true},HOST=[],GIFTS=['a','b','c','d','e','f','g'];
   let draws=[99,99,10],calls=0;const rand=()=>{calls++;assert.ok(draws.length);return draws.shift();},nil=x=>!x;
   const invoke=()=>host,assign=(r,v)=>r.fieldc=v,giveGift=(h,p)=>p;
   globalThis.__southGiftSelection={armed:true,active:false,done:false,attempts:0};
   BODY
   const area={flagc84:0,fieldc6c:{fieldc:null}};assert.equal(makeHost(area),'e');assert.equal(calls,3);
   assert.deepEqual([__southGiftSelection.giftDraw,__southGiftSelection.rolledGiftIndex,__southGiftSelection.selectedGiftIndex,__southGiftSelection.giftIndex],[10,3,4,4]);
   assert.equal(__southGiftSelection.giftSelectionMode,'explicit-index-after-native-draw');assert.ok(__southGiftSelection.giftSelectionDisclosure);
   area.flagc84=0;draws=[0,0,10];assert.equal(makeHost(area),'d');assert.equal(calls,6,'unselected call retains native index');
   '''.replace('BODY',body)
     result=subprocess.run(['node','--input-type=module','-e',script],capture_output=True,text=True,cwd=ROOT);self.assertEqual(result.returncode,0,result.stderr)
    def test_missing_or_inconsistent_selection_metadata_fails(self):
     valid={'attempts':1,'done':True,'active':False,'armed':False,'hostCreated':True,'goalRoll':99,'giftRoll':99,'giftDraw':10,'rolledGiftIndex':3,'selectedGiftIndex':4,'giftIndex':4,'giftSelectionMode':'explicit-index-after-native-draw','giftSelectionDisclosure':'selected','goal':{'id':42,'priority':99,'firstIsGift':True,'secondIsCursor':True},'attachment':{**{k:True for k in ('root','forward','reciprocal','ballReference','inHost','registered')},'ball':7,'hostBall':7,'giftBall':-1,'gift':{'saveable':True}}}
     accept_attachment(valid,4)
     for key in ['giftDraw','rolledGiftIndex','selectedGiftIndex','giftSelectionMode','giftSelectionDisclosure']:
      bad=copy.deepcopy(valid);del bad[key]
      with self.subTest(key=key),self.assertRaises((AssertionError,KeyError)):accept_attachment(bad,4)
     for key,value in [('rolledGiftIndex',4),('selectedGiftIndex',3),('giftIndex',3),('giftDraw',None)]:
      bad=copy.deepcopy(valid);bad[key]=value
      with self.subTest(key=key),self.assertRaises(AssertionError):accept_attachment(bad,4)
     with self.assertRaises(AssertionError):accept_attachment(valid)

    def node(self,script):
        result=subprocess.run(['node','--input-type=module','-e',script],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)
        return result.stdout

    def test_selection_consumes_reached_draws_once_and_preserves_seven_way(self):
        source=(ROOT/'web/petz/native-south-seas-lifecycle.js').read_text();observed=lifecycle_observer(source)
        start=observed.index('function makeHost(area){');end=observed.index('  const s=host.execution,manager=',start)
        body=observed[start:end]+'return toy;}'
        self.node(r"""
import assert from 'node:assert/strict';
const host={},world={acceptNativeHostCharacterRolls:true},HOST=[],GIFTS=['a','b','c','d','e','f','g'];
let draws=[99,99,10],calls=0,gifts=[];
const rand=()=>{calls++;assert.ok(draws.length);return draws.shift();},nil=x=>!x;
const invoke=()=>host,assign=(ref,value)=>ref.fieldc=value,giveGift=(h,path)=>{assert.equal(h,host);gifts.push(path);return path;};
globalThis.__southGiftSelection={armed:true,active:false,done:false,attempts:0};
BODY
const area={flagc84:0,fieldc6c:{fieldc:null}};
assert.equal(makeHost(area),'d');assert.equal(calls,3);assert.equal(world.acceptNativeHostCharacterRolls,undefined);
assert.deepEqual([__southGiftSelection.goalRoll,__southGiftSelection.giftRoll,__southGiftSelection.giftDraw,__southGiftSelection.giftIndex],[99,99,10,3]);
// A subsequent unselected attempt does not bypass the genuine 50% gate.
area.flagc84=0;draws=[99];assert.equal(makeHost(area),undefined);assert.equal(calls,4);assert.deepEqual(gifts,['d']);assert.equal(__southGiftSelection.attempts,1);
""".replace('BODY',body))
        with self.assertRaises(AssertionError):lifecycle_observer(observed)
        with self.assertRaises(AssertionError):lifecycle_observer(source.replace('if(rand()%100>=50)','if(rand()%100>=51)'))

    def test_checkpoint_observation_follows_one_commit_and_copies_same_task(self):
        source='function checkpoint(){if(result.captured)optionCheckpoint.commit();return result;}'
        observed=checkpoint_observer(source).split('\n',1)[1]
        self.node(r"""
import assert from 'node:assert/strict';
let calls=0,epoch=0;const result={captured:true},world={},storageNamespace='x';
const optionCheckpoint={commit(){calls++;epoch++;return false;}},southGiftObserve=()=>({tick:epoch,rows:[{id:epoch}]}),optionStorage={getItem:key=>{assert.equal(key,'x:world-checkpoint.v1');return String(epoch);}};
BODY
assert.equal(checkpoint(),result);assert.equal(calls,1);assert.deepEqual(globalThis.__southGiftCheckpoint,{tick:1,rows:[{id:1}],committed:false,checkpoint:'1'});
result.captured=false;checkpoint();assert.equal(calls,1);
""".replace('BODY',observed))
        with self.assertRaises(AssertionError):checkpoint_observer(observed)

    def test_reciprocal_ball_and_goal_contract_rejects_old_abi_effects(self):
        valid={'attempts':1,'done':True,'active':False,'armed':False,'hostCreated':True,'goalRoll':99,'giftRoll':99,'giftDraw':10,'giftIndex':3,'goal':{'id':42,'priority':99,'firstIsGift':True,'secondIsCursor':True},'attachment':{'root':True,'forward':True,'reciprocal':True,'ballReference':True,'inHost':True,'registered':True,'ball':7,'hostBall':7,'giftBall':-1,'gift':{'saveable':True}}}
        accept_attachment(valid)
        for key in ('forward','reciprocal','ballReference','inHost','registered'):
            bad=copy.deepcopy(valid);bad['attachment'][key]=False
            with self.assertRaises(AssertionError):accept_attachment(bad)
        bad=copy.deepcopy(valid);bad['attachment']['giftBall']=0
        with self.assertRaises(AssertionError):accept_attachment(bad)

    def test_goal_request_reads_live_token_before_insertion_not_retired_arguments(self):
        observed=lifecycle_observer((ROOT/'web/petz/native-south-seas-lifecycle.js').read_text())
        start=observed.index('if(select)selected.goal=');end=observed.index('  const plan=goal.field40;',start)
        body=observed[start:end]
        self.node(r"""
import assert from 'node:assert/strict';
const toy={},cursor={},host={},manager={},world={global66a338:cursor},select=true,selected={active:true,done:false};
const first={fieldc:null},second={fieldc:null},goal={field4:42,field38:99,field8:{fieldc:toy},field18:{fieldc:cursor}};
let calls=0;const createNativeGoalInsertion=()=>({addGoal(m,g){assert.equal(m,manager);assert.equal(g,goal);assert.equal(selected.done,false);assert.deepEqual(selected.goal,{id:42,priority:99,firstIsGift:true,secondIsCursor:true});calls++;}});
BODY
assert.equal(calls,1);assert.equal(selected.done,true);assert.equal(selected.active,false);
""".replace('BODY',body))

    def test_passive_attachment_observer_copies_scalars_and_exact_ball_slot(self):
        source=(ROOT/'tests/petz/native-south-seas-host-gift-fixture.js').read_text()
        body=source[source.index('export function row('):source.index('export function arm(')].replace('export function','function')
        self.node(r"""
import assert from 'node:assert/strict';
const text=b=>b,host={execution:{}},toy={execution:{}},s=host.execution,t=toy.execution;
const heap={owner:x=>x,token:a=>a===host?1:2,readPointer:(raw,offset)=>{assert.equal(raw,'retained');assert.equal(offset,124);return toy;}};
const nativeRuntimeMemoryFor=a=>{assert.equal(a,host);return heap;};
Object.assign(s,{field329c:{field0:'retained',field4:8},field32fc:toy,field3300:{fieldc:toy},field3310:7,field3430:{}});
Object.assign(t,{field0:{module:{container:'Toyz/Ruby.toy'}},field3896:'Ruby',field3696:'Ruby',field3694:9,field399c:0,field140:1,field144:2,field148:3,field14c:4,flag366a:1,field3314:{fieldc:host},field3310:-1,field3b64:s.field3430});
for(let i=0;i<37;i++)t['field'+(0x3ac4+i*4).toString(16)]=i;
const world={getShlGlobals:()=>({field368:20}),global66a810:{actors:[host,toy]}};
BODY
const snapshot=attachment(world,host,toy,7);assert.equal(snapshot.ballReference,true);assert.equal(snapshot.reciprocal,true);
t.field140=999;t.field3ac4=99;s.field3300.fieldc=null;
assert.deepEqual(snapshot.gift.rect,[1,2,3,4]);assert.equal(snapshot.gift.properties[0],0);assert.equal(snapshot.forward,true);
""".replace('BODY',body))

    def test_full_bijection_never_discards_unknown_rows(self):
        row={'rawPath':'Toyz/Ruby.toy','name':'Ruby','id':1400,'selector':0,'rect':[1,2,3,4],'properties':[0]*37}
        with tempfile.TemporaryDirectory() as out:
            capture={'checkpoint':'raw','rows':[row]}
            with patch('tests.petz.check_browser_native_south_seas_host_gift.decode_alpo_info',return_value=[row]):accept_checkpoint(capture,Path(out),'valid')
            for saved in ([],[row,row],[dict(row,id=999)]):
                with patch('tests.petz.check_browser_native_south_seas_host_gift.decode_alpo_info',return_value=saved):
                    with self.assertRaises(AssertionError):accept_checkpoint(capture,Path(out),'invalid')
        self.assertEqual(BUDGET,{'creationUpdates':200,'creationSeconds':30,'ordinaryUpdates':100})

    def test_decision_values_after_reads_enforce_caps_and_fresh_capture(self):
        self.assertTrue(within_budget(200,30,200,30))
        self.assertFalse(within_budget(201,29,200,30))
        self.assertFalse(within_budget(199,30.001,200,30))
        self.assertFalse(fresh_capture({'tick':99},100,29))
        self.assertTrue(fresh_capture({'tick':100},100,30))
        self.assertFalse(fresh_capture({'tick':101},100,30.001))
        self.assertFalse(fresh_capture(None,100,1))

    def test_save_predicate_rejects_hidden_nontoys_and_only_exact_direct_theme(self):
        source=(ROOT/'tests/petz/native-south-seas-host-gift-fixture.js').read_text()
        body=source[source.index('export function saveEligible('):source.index('export function observe(')].replace('export function','function')
        self.node(r"""
import assert from 'node:assert/strict';
const nil=x=>x==null||x===0,area={},other={},world={},NATIVE_DOOR_TABLES={root:{}};
const castNativeStartupArea=a=>a;
world.castNativeHost=actor=>actor.castHost??null;
const createNativeSceneCandidateQuery=()=>({invokeActor:(a,s)=>{assert.equal(s,0x68);return a.execution.flag1c8??0;}});
const createNativeGoalTargetTypes=()=>({invoke:(a,t,s)=>{assert.equal(s,0x20);return a.isToy;}});
BODY
const actor={isToy:1,execution:{field0:{},field3b64:area,flag366a:1,field39a8:0}};
assert.equal(saveEligible(world,area,actor,null),true);
for(const [key,value]of [['field3b64',other],['flag366a',256],['field39a8',0x200],['flag1c8',1],['field0',NATIVE_DOOR_TABLES.root]]){
 const saved=actor.execution[key];actor.execution[key]=value;assert.equal(saveEligible(world,area,actor,null),false);actor.execution[key]=saved;
}
actor.isToy=0;assert.equal(saveEligible(world,area,actor,null),false);actor.isToy=1;
assert.equal(saveEligible(world,area,actor,actor),false);
actor.castHost={};assert.equal(saveEligible(world,area,actor,actor),true);
assert.equal(saveEligible(world,area,actor,{execution:{field3b64:area}}),true);
""".replace('BODY',body))

    def test_retained_reference_observer_uses_real_allocation_not_row_zero_view(self):
        self.node(r"""
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from './web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from './web/petz/native-actor-storage.js';
import {createNativeScriptSpriteConstruction} from './web/petz/native-script-sprite-construction.js';
import {createNativeScriptAttachmentCore} from './web/petz/native-script-attachment-core.js';
import {retainedTarget} from './tests/petz/native-south-seas-host-gift-fixture.js';
const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
const make=()=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x343c),'script');createNativeScriptSpriteConstruction(a,world).construct(1);a.execution.field3080={};return a;};
const host=make(),gift=make(),core=createNativeScriptAttachmentCore(world);
world.invokeNativeScriptAttachmentCoreVirtual=(a,t,slot)=>{if(slot===0x28)return{left:1,top:2,right:3,bottom:4};if(slot===0x48)return;assert.fail(slot);};
core.attach(host,gift,0,0,7,-1);const vector=host.execution.field329c;
assert.equal(vector.field4,8);assert.throws(()=>heap.readPointer(vector.field0,7*16+12),/in-bounds pointer access/);
const before=heap.diagnostics();assert.equal(retainedTarget(heap,vector,7),gift);assert.equal(retainedTarget(heap,vector,8),null);assert.deepEqual(heap.diagnostics(),before);
core.clear(host);assert.equal(retainedTarget(heap,vector,7),null);
""")

if __name__=='__main__':unittest.main()
