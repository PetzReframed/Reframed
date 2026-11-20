import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativePetUpdate} from '../../web/petz/native-pet-update.js';
import {createNativePetCarryBaby} from '../../web/petz/native-pet-carry-baby.js';
import {createNativeSpriteDirt} from '../../web/petz/native-sprite-dirt.js';

// RunUpdate's dependent countdown (+4928, set to 20 by restored admission +91c)
// reaching 0 with CarryBaby true runs 4d3060..4d315b: goal 10 at 99 toward
// (Empty, dependent) with 1, -1, -1 through the real GoalManager AddGoal.
// tests/petz/test_native_pet_update_carry_goal.py pins the bytes.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0},alloc=world.allocateNativePetConstruction;
 const empty=constructNativeCursor(heap,alloc(0x3cdc),world);world.global66acf8=empty;world.global66a338=empty;world.getNativeNullSprite=()=>empty;
 world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
 const pet=()=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');createNativePetConstruction(a,world).construct(1);return a;};
 const mother=pet(),newborn=pet(),s=mother.execution,word=(a,o,n)=>{const b=heap.bytes(a,o,2);b[0]=n&255;b[1]=n>>8&255;};
 const gm=createNativePetManagers(mother,world).constructGoalManager(alloc(0x174));gm.field10=mother;gm.flag20=0;s.field3d50=gm;
 word(newborn,0x3694,3003);word(mother,0x4900,3003);
 const roster=alloc(8);heap.writePointer(roster,0,mother);heap.writePointer(roster,4,newborn);world.global66a85c=roster;world.global66a860=2;
 s.field4b64={flag5bc80:1,field9b0:{},field5bbb8:{}};s.field4928=1;s.flag3ed4=0;s.flag4916=0;s.field3ed0=0;s.field3e1c=0;
 const shell={flag19:0,flag2da:0,field540:{}};let frame=null;
 Object.assign(world,{getPetUpdateSceneName:()=>'Family Room',getScriptCallbackGlobals:()=>shell,runAlpoUpdate:()=>{},updatePetLifecycle:()=>{},handleEvents:()=>{},carryBaby:()=>true,
  getNativePetUpdateStackBytes:(_a,n)=>(frame=new Uint8Array(n).fill(0xb6))});
 return{heap,world,mother,newborn,empty,gm,get frame(){return frame;},run:()=>createNativePetUpdate(mother,world).runUpdate()};
}
const live=gm=>gm.field14.filter(g=>g.field4>0);

test('the dependent countdown queues goal 10 at 99 toward (Empty, dependent) through the real AddGoal',()=>{
 const f=fixture();f.run();
 assert.equal(f.mother.execution.field4928,0);
 const goals=live(f.gm);assert.equal(goals.length,1);
 const g=goals[0];assert.deepEqual([g.field4,g.field38,g.field28,g.field2c,g.field30],[10,99,1,-1,-1]);
 assert.equal(g.field8.fieldc,f.empty);assert.equal(g.field18.fieldc,f.newborn);
 // The token was built at RunUpdate frame +1c (id at +20, priority at +54) and destroyed there.
 const view=new DataView(f.frame.buffer);assert.equal(view.getInt32(0x20,true),10);assert.equal(view.getInt32(0x54,true),99);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 // The argument and token references were unlinked: only the manager's copy is in the newborn's ring.
 let nodes=0,r=g.field18;do{nodes++;r=r.field4;}while(r!==g.field18&&nodes<10);
 assert.equal(nodes,2,'only the newborn head and the goal reference');
});

test('a dependent missing from the roster gives a null second target, as 4d32b0 returns 0',()=>{
 const f=fixture();f.world.global66a860=1;f.run();
 const [g]=live(f.gm);assert.deepEqual([g.field4,g.field38],[10,99]);assert.equal(g.field8.fieldc,f.empty);assert.equal(g.field18.fieldc,null);
});

test('an explicit queuePetUpdateCarryGoal keeps precedence',()=>{
 const f=fixture(),seen=[];f.world.queuePetUpdateCarryGoal=(a,id)=>seen.push([a,id]);f.run();
 assert.deepEqual(seen,[[f.mother,3003]]);assert.equal(live(f.gm).length,0);
});

// CarryBaby 580f50 reaches +38c, +394 and +738 on the mother's own table; every
// pet and breed table holds the ported pickup-attachment bodies there.
test('CarryBaby sends +38c, +394 and +738 to the pickup-attachment bodies',()=>{
 const f=fixture(),slots=[];
 f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{slots.push([a===f.mother?'mother':'other',slot,args[0]===f.newborn]);return slot===0x38c?1:undefined;};
 const api=createNativePetCarryBaby(f.world),child=api.child;
 assert.equal(child(f.mother,f.mother.execution.field0,0x38c,f.newborn,3,30),1);
 child(f.mother,f.mother.execution.field0,0x394,f.newborn,3,0,36,0,1,0);
 child(f.mother,f.mother.execution.field0,0x738,f.newborn);
 assert.deepEqual(slots,[['mother',0x38c,true],['mother',0x394,true],['mother',0x738,true]]);
});

// RunUpdate 4d31f4..4d3274: a carried sprite with adjective 0 = 6 and 5 = 100 gets
// its +2f0. Sprite_Dirt (5aeec0) is that pair (Init 499fe4 type 6, Init3D 4ec391)
// and its +2f0 is ToySprite3D::AlignToPet 4ecc30, as for the starter toys.
test('a carried Sprite_Dirt is aligned to the pet through AlignToPet with its own dispatcher',()=>{
 const f=fixture(),s=f.mother.execution,dirt=createNativeSpriteDirt(f.world).construct(f.world.allocateNativePetConstruction(0x3cb4)),d=dirt.execution;
 f.world.getNativeRegionAddStackBytes=(...a)=>new Uint8Array(a.at(-1));f.world.getAdjValue=(a,i)=>a.execution['field'+(0x3ac4+i*4).toString(16)]; //production's breed dispatch
 d.field3ac4=6;d.field3ad8=100;d.field3ca4=0;s.field3d54??={};s.field3d48??={};s.field3d4c=null;s.field330c=dirt;s.field4928=0;f.mother.stateMachine.field4=0x34;
 for(const name of['handleMiscEnvironment','handleMiscLayering','handleSocialAwareness','handleUserTugging','handlePetting','handleBiorhythms','updatePetEmotions','updatePetGoals','updatePetGlobalState','updatePetState','handleCaseZSort','updateShiftSprite'])f.world[name]=()=>{};
 // Only AlignToPet writes the Dirt here: its +110 rotation and aim targets change the fudgers.
 const before=f.heap.bytes(dirt).slice();f.run();
 assert.notDeepEqual(f.heap.bytes(dirt),before);
 assert.equal(s.flag490c,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
