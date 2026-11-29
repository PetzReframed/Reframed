// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): rules enemiesBecomeFriends and
// friendsFallOut. When a pet's goal with a partner has done what it is for, the pet's own base type for that partner
// (+16 of its AssociationMatrix row for the partner's GUID, the pair the first meeting 575400 drew) may move one step on
// one draw: up after a paired goal of friends, 1 in 10; down after a fight, 1 in 4; never past enemy or buddy. The hook
// runs where each goal completes: Pet+804's coordinator (native-goal-tug-execution.js), Cat Fight and Wrestle Pet
// (native-goal-peer-combat.js) and Nip At Pet (native-pet-goal-dispatch.js). No original file is read: the pets are
// stand-ins of CatSprite 5b88c0 on the shared heap, with a matrix of their own.
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativeAffinityRules,nativeAffinityAfterGoal,NATIVE_AFFINITY_FRIENDLY_GOALS,NATIVE_AFFINITY_FIGHT_GOALS} from '../../web/petz/native-affinity-rules.js';
import {NATIVE_DEFAULT_GOAL_LIBRARY_ID} from '../../web/petz/native-goals.js';
import {createNativeGoalTugExecution} from '../../web/petz/native-goal-tug-execution.js';
import {createNativeGoalPeerCombat} from '../../web/petz/native-goal-peer-combat.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';

const CAT={address:0x5b88c0},DEF=NATIVE_DEFAULT_GOAL_LIBRARY_ID;
// The goal registry the hook reads (world.global66b0c0, count +c4): [library, class id, table] a row. Row 2 is a toy's
// goal of another library that carries a friendly class number.
const REGISTRY=[[DEF,20041,0x5be4e8],[DEF,20012,0x5be36c],[0x50494720,20041,0x1000],[DEF,20015,0x5be3a8],[DEF,0x7101,0x2000],[DEF,20066,0x5be6dc],[DEF,20108,0x5bea24],[DEF,20021,0x5be498]];
const at=id=>REGISTRY.findIndex(([library,classId])=>library===DEF&&classId===id);
function fixture({rules={catz:['enemiesBecomeFriends','friendsFallOut']},types=[0,1,2]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),draws=[];
 const make=id=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0=CAT;heap.bytes(a,0x39b4,16).fill(id);return a;};
 const pet=make(1),partners=types.map((_,i)=>make(10+i)),stranger=make(99);
 // AssociationMatrix +5bb7c: the rows at +60, their count at +64, 36 bytes a row: the partner's GUID, the base type and
 // level (+16, +20), the temporary type and level (+24, +28) and the byte that chooses the pair in force (+32).
 const matrix=alloc(68),rows=alloc(36*types.length);heap.writePointer(matrix,60,rows);
 const bytes=heap.bytes(matrix);new DataView(bytes.buffer,bytes.byteOffset,68).setInt32(64,types.length,true);
 types.forEach((type,i)=>{const row=heap.bytes(rows,i*36,36);row.fill(0xc0+i);row.set(heap.bytes(partners[i],0x39b4,16),0);new DataView(row.buffer,row.byteOffset,36).setInt32(16,type,true);});
 pet.execution.field4b64={field5bb7c:matrix};
 const world={global66b0c0:REGISTRY.map(([field24,field28,address])=>({field0:{address},field24,field28})),global66b0c4:REGISTRY.length,nativeAffinityRules:rules===null?null:nativeAffinityRules(rules),
  nextRandom:()=>{if(!draws.length)assert.fail('a draw the hook should not make');return draws.shift();}};
 const type=i=>{const row=heap.bytes(rows,i*36,36);return new DataView(row.buffer,row.byteOffset,36).getInt32(16,true);};
 const token=(id,i)=>({field4:at(id),field24:partners[i]});
 return{heap,world,pet,partners,stranger,draws,rows,type,token,after:(id,i)=>nativeAffinityAfterGoal(world,pet,token(id,i))};
}

test('the goals that count: every Pet+804 goal of friends but Deal With Enemy, with Groom Buddy; the three fights',()=>{
 assert.deepEqual(NATIVE_AFFINITY_FRIENDLY_GOALS,[20003,20007,20035,20041,20046,20051,20055,20086,20091,0x7101]);assert.ok(!NATIVE_AFFINITY_FRIENDLY_GOALS.includes(20021),'Deal With Enemy');
 assert.deepEqual(NATIVE_AFFINITY_FIGHT_GOALS,[20012,20066,20108],'Cat Fight, Nip At Pet, Wrestle Pet');
});
test('with every rule off, or the rule not on the pet\'s tab, nothing is drawn or written',()=>{
 for(const rules of [null,{dogz:['enemiesBecomeFriends','friendsFallOut']},{catz:['courtshipLasts']}]){const f=fixture({rules}),before=Uint8Array.from(f.heap.bytes(f.rows));
  for(const [id,i] of [[20041,0],[20041,1],[20012,1],[20012,2]])f.after(id,i);assert.deepEqual(Uint8Array.from(f.heap.bytes(f.rows)),before,JSON.stringify(rules));}
});
test('after a friendly paired goal, one draw: 1 in 10 a step friendlier, from enemy to neutral and from neutral to buddy, and no draw for a buddy',()=>{
 const f=fixture();
 f.draws.push(0);f.after(20041,0);assert.equal(f.type(0),1,'enemy to neutral');
 f.draws.push(39);f.after(20041,1);assert.equal(f.type(1),2,'(39>>2)%100 is 9: neutral to buddy');
 f.after(20041,2);assert.equal(f.type(2),2,'a buddy: no draw');
 f.draws.push(40);f.after(20041,0);assert.equal(f.type(0),1,'(40>>2)%100 is 10: no step');
 f.draws.push(0);f.after(0x7101,0);assert.equal(f.type(0),2,'Groom Buddy is a goal of friends');assert.equal(f.draws.length,0);
 // A fight does not make friends, and with only enemiesBecomeFriends on it draws nothing.
 const only=fixture({rules:{catz:['enemiesBecomeFriends']}});only.after(20012,1);only.after(20108,2);assert.deepEqual([only.type(1),only.type(2)],[1,2]);
});
test('after a fight, one draw: 1 in 4 a step less friendly, never past enemy',()=>{
 const f=fixture();
 f.draws.push(99);f.after(20012,2);assert.equal(f.type(2),1,'Cat Fight: (99>>2)%100 is 24, buddy to neutral');
 f.draws.push(100);f.after(20108,1);assert.equal(f.type(1),1,'Wrestle Pet: 25, no step');
 f.draws.push(0);f.after(20066,1);assert.equal(f.type(1),0,'Nip At Pet: neutral to enemy');
 f.after(20012,0);assert.equal(f.type(0),0,'an enemy: no draw');assert.equal(f.draws.length,0);
 const only=fixture({rules:{catz:['friendsFallOut']}});only.after(20041,0);only.after(0x7101,1);assert.deepEqual([only.type(0),only.type(1)],[0,1],'a goal of friends does not make enemies');
});
test('only the pet\'s own base type for that partner moves: the rest of the row and the other rows are kept; other goals, libraries and partners draw nothing',()=>{
 const f=fixture(),before=Uint8Array.from(f.heap.bytes(f.rows));f.draws.push(0);f.after(20041,0);
 const after=Uint8Array.from(f.heap.bytes(f.rows));assert.equal(f.type(0),1);
 before[16]=1;before[17]=0;before[18]=0;before[19]=0;assert.deepEqual(after,before,'one DWORD changed, +16 of the partner\'s row');
 const quiet=(label,token)=>{nativeAffinityAfterGoal(f.world,f.pet,token);assert.deepEqual(Uint8Array.from(f.heap.bytes(f.rows)),after,label);};
 quiet('Chase Sprite',f.token(20015,0));quiet('Deal With Enemy',f.token(20021,1));quiet('another library',{field4:2,field24:f.partners[0]});
 for(const index of [-1,REGISTRY.length,1.5,undefined])quiet('index '+index,{field4:index,field24:f.partners[0]});
 for(const partner of [null,0,undefined,f.pet,{execution:{}},f.stranger])quiet('partner',{field4:at(20041),field24:partner});
 const none=fixture();none.pet.execution.field4b64.field5bb7c=null;none.after(20041,0);assert.equal(none.type(0),0,'a pet without a matrix: no draw');
});

test('the hook runs where each goal completes: Pet+804\'s coordinator after the paired script, Cat Fight and Wrestle Pet after the fight, Nip At Pet after the nip',()=>{
 // Pet+804 (coordinateTask): status 3 after the paired script, then the goal is done.
 const pair=fixture();pair.draws.push(0);const token={...pair.token(20041,0),field34:3,field3c:1};
 createNativeGoalTugExecution(pair.world).coordinate(pair.pet,token,341,342,-2);assert.equal(token.field34,5);assert.equal(pair.type(0),1);
 // Wrestle Pet 106 and Cat Fight 11 at phase 1: the fight is done; Cat Fight goes on to chase the other off.
 const wrestle=fixture();wrestle.draws.push(0);const hold={...wrestle.token(20108,2),field34:3,field3c:1,field6c:0};
 createNativeGoalPeerCombat(wrestle.world).execute(wrestle.pet,hold,106);assert.equal(hold.field34,5);assert.equal(wrestle.type(2),1);
 const fight=fixture(),current={field34:8};fight.draws.push(0);fight.pet.execution.field3d50={field0:{address:1}};fight.world.invokeNativePeerCombatManagerVirtual=(_a,_m,_t,slot)=>slot===0xc?current:undefined;
 const swat={...fight.token(20012,2),field34:3,field3c:1,field6c:0};createNativeGoalPeerCombat(fight.world).execute(fight.pet,swat,11);assert.equal(swat.field3c,2);assert.equal(current.field34,0);assert.equal(fight.type(2),1);
 // Before the fight (phase 0), nothing.
 const early=fixture(),start={...early.token(20108,2),field34:3,field3c:0,field6c:0};createNativeGoalPeerCombat(early.world).execute(early.pet,start,106);assert.equal(start.field34,5);assert.equal(early.type(2),2);
 // Nip At Pet 20066 (5be6dc) through the dispatcher, after the nip (phase 1).
 const nip=fixture();nip.draws.push(0);
 const api=createNativePetGoalDispatch({...nip.world,getNativeGoalRegistry:()=>({field0:nip.world.global66b0c0,field4:nip.world.global66b0c4}),callNativePetGoalOwnerVirtual:()=>assert.fail('no owner virtual after the nip'),callNativePetManagerVirtual:()=>assert.fail('no manager virtual after the nip')});
 const bite={...nip.token(20066,1),field34:3,field3c:1};api.dispatchGoal(nip.pet,at(20066),bite);assert.equal(bite.field34,5);assert.equal(nip.type(1),0);
 // Every rule off: the same completions, and nothing drawn or written.
 const off=fixture({rules:null}),plain={...off.token(20041,0),field34:3,field3c:1};createNativeGoalTugExecution(off.world).coordinate(off.pet,plain,341,342,-2);assert.equal(plain.field34,5);assert.equal(off.type(0),0);
});
