import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetTricks} from '../../web/petz/native-pet-tricks.js';
import {createNativePetState38} from '../../web/petz/native-pet-state38.js';
import {createNativePlanTrickPerform} from '../../web/petz/native-plan-trick-perform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// Trick table rows live at PetzInfo+50: 8 kinds x 5 gestures x 3 rows of 20 bytes.
function fixture({draws=[],calls=[]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),info=heap.hostServices.allocateNativePetConstruction(0x50+8*5*3*20);
 const actor={execution:{field0:{address:0x5b88c0},field4b64:info}},bytes=heap.bytes(info),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 const at=(kind,gesture,index)=>0x50+((kind*5+gesture)*3+index)*20;
 const setRow=(kind,gesture,index,[plan,action,alternate,parameter,weight])=>{const o=at(kind,gesture,index);for(const [k,value] of [[0,plan],[4,action],[8,alternate],[12,parameter],[16,weight]])data.setInt32(o+k,value,true);};
 const getRow=(kind,gesture,index)=>{const o=at(kind,gesture,index);return [0,4,8,12,16].map(k=>data.getInt32(o+k,true));};
 const banners=heap.hostServices.allocateNativePetConstruction(576*16);for(let i=0;i<16;i++)heap.bytes(banners,i*576,576).fill(i);
 const world={...heap.hostServices,nextRandom:()=>draws.shift()??0,global66a240:{execution:{field3650:banners}},global647d28:heap.hostServices.allocateNativePetConstruction(576),global66a338:{name:'cursor'}};
 const responses=new Map();
 const dispatch=(receiver,slot,...args)=>{calls.push([receiver===actor?'pet':receiver.name??'other',slot,...args]);const key=slot===0x18c?`${receiver.name}:${args[0]}`:slot;const r=responses.get(key);return typeof r==='function'?r(...args):r;};
 return{heap,actor,s:actor.execution,world,responses,calls,setRow,getRow,api:createNativePetTricks(world,dispatch)};
}
test('+894 picks a weighted row for the sprite kind and gesture and records +3e24/+3e28/+3e2c',()=>{
 const f=fixture({draws:[140]}),sprite={name:'toy'};f.responses.set('toy:7',2);
 f.setRow(2,1,0,[99,10,-1,5,10]);f.setRow(2,1,1,[100,11,-1,6,20]);f.setRow(2,1,2,[102,12,-1,7,70]);
 const plan={field0:0},action={field0:0},parameter={field0:0};f.api.choose(f.actor,sprite,1,null,plan,action,parameter);
 assert.deepEqual([plan.field0,action.field0,parameter.field0],[102,12,7]);assert.deepEqual([f.s.field3e24,f.s.field3e28,f.s.field3e2c],[2,1,2]);
});
test('+894 clamps unknown kinds to0, uses a partner WORD id and the alternate action only at weight>=75 with the 75% roll',()=>{
 for(const [weight,chance,expected] of [[75,1,44],[75,0,33],[74,1,33]]){
  const f=fixture({draws:[0]}),sprite={name:'toy'};f.responses.set('toy:7',9);f.responses.set(0x2b8,chance);
  f.setRow(0,3,0,[101,33,44,1,weight]);const plan={field0:0},action={field0:0},parameter={field0:0};
  f.api.choose(f.actor,sprite,3,{execution:{field3694:0x12345}},plan,action,parameter);
  assert.deepEqual([plan.field0,action.field0,parameter.field0,f.s.field3e24,f.s.field3e2c],[101,expected,0x2345,0,0]);
 }
});
test('+89c learning: reward adds +8a0(30) capped at100 and copies banner14; failure subtracts20; an emptied row is replaced through +898 at weight10',()=>{
 const f=fixture();f.s.field3e24=1;f.s.field3e28=2;f.s.field3e2c=1;f.responses.set(0x8a0,r=>f.api.step(r));
 f.setRow(1,2,1,[102,5,-1,0,80]);f.api.learn(f.actor,1);assert.equal(f.getRow(1,2,1)[4],100);assert.ok(f.heap.bytes(f.world.global647d28,0,576).every(b=>b===14));
 f.api.learn(f.actor,0);assert.equal(f.getRow(1,2,1)[4],80);
 f.setRow(1,2,1,[102,5,-1,0,15]);f.responses.set(0x898,gesture=>{assert.equal(gesture,2);return{field0:101,field4:553,field8:-1,fieldc:64,field10:0};});
 f.api.learn(f.actor,0);assert.deepEqual(f.getRow(1,2,1),[101,553,-1,64,10]);
});
test('+8a0, +798 and +8a4 follow the original bounds',()=>{
 const f=fixture();assert.deepEqual([f.api.step(1),f.api.step(0)],[30,20]);
 const treat={name:'treat'};f.responses.set('treat:11',90);f.responses.set('treat:2',4);f.responses.set('treat:12',100);
 assert.equal(f.api.trainable(f.actor,treat),1);f.responses.set('treat:12',99);assert.equal(f.api.trainable(f.actor,treat),0);assert.equal(f.api.trainable(f.actor,null),0);
 for(const [angle,side] of [[97,1],[-97,1],[96,3],[32,3],[31,2],[-32,2],[-33,4],[-96,4]]){f.responses.set(0x31c,angle);assert.equal(f.api.gesture(f.actor),side,String(angle));}
});
test('+838 with no candidates frees its local vector and returns0',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};
 const before=heap.diagnostics().heapAllocations,api=createNativePetTricks({...heap.hostServices},(r,slot)=>slot===0x328?{field0:0,field4:0,field8:10,fieldc:10}:slot===0x384?0:0);
 assert.equal(api.nearby(actor,{}),0);assert.equal(heap.diagnostics().heapAllocations,before);assert.equal(heap.stackDiagnostics().frames,0);
});
test('State38 enters with action0x209, eats a nearby held treat and ends with3, else ends with4 on a completed script',()=>{
 for(const near of [true,false]){
  const events=[],treat={name:'treat'},actor={execution:{field0:{address:0x5b88c0},field306c:4,field3d50:{field0:{address:1}}}};
  const world={global66a338:{name:'cursor'},global663238:{},setNativeAlpoInputCursor:(_c,v)=>events.push(['cursor',v]),callNativePetManagerVirtual:(m,slot,phase)=>events.push(['end',phase]),
   invokeNativeState38Virtual:(a,t,slot,...args)=>{events.push([slot]);if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x340)return treat;if(slot===0xe8)return args[0];if(slot===0xf8)return Object.assign(args[0],{field0:1,field4:2});if(slot===0x320)return near?19:20;}};
  const api=createNativePetState38(world);api.execute(actor,1,0);
  assert.deepEqual(events.slice(0,3),[[0xb4],[0x8c8],[0x8b8]]);
  if(near){assert.deepEqual(events.filter(e=>e[0]===0x394||e[0]===0x4d4||e[0]==='cursor'||e[0]==='end'),[[0x394],[0x4d4],['cursor',0],['end',3]]);assert.deepEqual([actor.execution.flag4910,actor.execution.flag3ea0,actor.execution.flag4916],[1,1,1]);}
  else assert.deepEqual(events.at(-1),['end',4]);
  events.length=0;api.execute(actor,0,1);assert.deepEqual(events,[[0x600]]);
 }
});
function planFixture(turn){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const actor=make(),target=make(),events=[];constructNativeSpriteReference(actor.execution.field4b10);actor.execution.field3d50={field0:{address:0x5bf1ec}};
 const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),global66acf8:null,nextRandom:()=>8,
  [turn?'invokeNativeTrickLeftOrRightPlanVirtual':'invokeNativeTrickMetascriptPlanVirtual']:(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x374)return 40;if(slot===0x358)return 0;},
  invokeNativeTrickPerformPlanManagerVirtual:(r,t,slot,...args)=>{events.push(['m',slot,...args]);if(slot===0xc)return{field14:target};}};
 const plan={field4:turn?101:102,field14:target,field24:null,field28:553,field2c:0,field30:3,field34:1,field38:0,field50:0};
 return{actor,target,plan,events,world,api:createNativePlanTrickPerform(world,turn)};
}
test('trick perform plans: entry with +30 clear retargets +4b10 and completes; metascript performs +6e0 in phase0',()=>{
 const f=planFixture(false);f.plan.field34=0;f.plan.field30=0;f.api.execute(f.actor,f.plan);
 assert.equal(f.plan.field30,3);assert.equal(f.actor.execution.field4b10.fieldc,f.target);assert.deepEqual(f.events.map(e=>e[0]==='m'?'m'+e[1]:e[0]),['m12',0x8a8,'m84']);
 const g=planFixture(false);g.api.execute(g.actor,g.plan);assert.deepEqual(g.events.slice(0,2),[[0x6c0,g.target],[0x6e0,553,0,g.target,null,1]]);
});
test('left-or-right plan jumps to4 within16 of +2c, otherwise turns to normalize(rand2(-16,16)+ +2c) then performs in phase4',()=>{
 const f=planFixture(true);f.plan.field34=0;f.plan.field2c=30;f.api.execute(f.actor,f.plan);assert.deepEqual(f.events.at(-1),['m',0x68,f.plan,4]);
 const g=planFixture(true);g.plan.field34=0;g.plan.field2c=120;g.api.execute(g.actor,g.plan);
 assert.equal(g.plan.field50,((8>>2)%33-16+120));assert.deepEqual(g.events.slice(1,3),[[0x6c0,g.target],[0x65c,g.plan.field50]]);
 const h=planFixture(true);h.plan.field38=4;h.api.execute(h.actor,h.plan);assert.deepEqual(h.events.slice(0,2),[[0x6c0,h.target],[0x6e0,553,0,h.target,null,1]]);
});
test('learned weights land in the PetzInfo+50 bytes the base writer/reader copy, so a reloaded pet chooses from them',async()=>{
 const {prepareNativePetzInfoStorage}=await import('../../web/petz/native-petz-info-storage.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),make=()=>prepareNativePetzInfoStorage(heap,heap.hostServices.allocateNativePetConstruction(0x5bc88));
 const info=make(),actor={execution:{field0:{address:0x5b88c0},field4b64:info,field3e24:3,field3e28:4,field3e2c:0}},seed=new DataView(info.field50.buffer,info.field50.byteOffset,0x960);
 const o=((3*5+4)*3)*20;seed.setInt32(o,101,true);seed.setInt32(o+4,553,true);seed.setInt32(o+8,-1,true);seed.setInt32(o+12,64,true);seed.setInt32(o+16,10,true);
 // A failed attempt that empties the row replaces it through +898 at weight10.
 const replace=createNativePetTricks({...heap.hostServices},(r,slot)=>slot===0x8a0?20:slot===0x898?{field0:102,field4:600,field8:-1,fieldc:7}:0);
 seed.setInt32(o+16,15,true);replace.learn(actor,0);
 // native-pet-save-writing and native-petz-info-base-reading move PetzInfo[80..80+0x960] verbatim.
 const saved=heap.bytes(info,80,0x960).slice(),reloaded=make();heap.bytes(reloaded,80,0x960).set(saved);
 const plan={field0:0},action={field0:0},parameter={field0:0},pet={execution:{field0:{address:0x5b88c0},field4b64:reloaded}};
 createNativePetTricks({...heap.hostServices,nextRandom:()=>0},(r,slot)=>slot===0x18c?3:0).choose(pet,{},4,null,plan,action,parameter);
 assert.deepEqual([plan.field0,action.field0,parameter.field0],[102,600,7]);assert.equal(new DataView(reloaded.field50.buffer,reloaded.field50.byteOffset).getInt32(o+16,true),10);
});

test('gesture side passes the cursor and the pet to +31c, as 57a710 pushes both',()=>{
 const f=fixture(),seen=[];
 f.responses.set(0x31c,(...args)=>{seen.push(args);return 0;});
 f.api.gesture(f.actor);
 assert.equal(seen.length,1);assert.equal(seen[0].length,2);assert.equal(seen[0][1],f.actor);
});
