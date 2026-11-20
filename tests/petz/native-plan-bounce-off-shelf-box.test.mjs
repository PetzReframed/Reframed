import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeEnchantedBoxConstruction} from '../../web/petz/native-enchanted-box-construction.js';
import {createNativeEnchantedBoxProperties} from '../../web/petz/native-enchanted-box-properties.js';
import {createNativeAlpoInitialization} from '../../web/petz/native-alpo-initialization.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativePetSocialObjects} from '../../web/petz/native-pet-social-objects.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
import {createNativePlanBounceOffShelf} from '../../web/petz/native-plan-bounce-off-shelf.js';
function fixture(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n),getNativeEnchantedBoxPropertiesStackBytes:(_a,n)=>new Uint8Array(n),getNativeEnchantedBoxBehaviorStackBytes:n=>new Uint8Array(n),getNativeEnchantedBoxCommentIndex:()=>0,getNativeEnchantedBoxCommentCount:()=>1,registerNativeEnchantedBoxBehavior:()=>0,getScriptCallbackGlobals:()=>null,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100})};
 const shelf=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),module=inventory.find(x=>x.container===`Toyz/${name}.toy`),box=createNativeEnchantedBoxConstruction(world).construct(world.allocateNativePetConstruction(name==='Haunted Box'?0x3cec:0x3cfc),module);
 box.execution.field3692=601;box.execution.field3694=601;createNativeAlpoInitialization(box,world).initAlpoSprite(box.execution,6);createNativeEnchantedBoxProperties(world).initialize(box,1,0);
 const s=shelf.execution,host=s.field3430,old=host.field110;host.field110=world.allocateNativePetConstruction(4);heap.writePointer(host.field110,0,box);host.field114=1;host.field118=1;host.flag8=1;world.freeNativePetConstruction(old);box.execution.field3b64=host;
 world.global66a820={field110:[shelf],field114:1,flag109:0};world.global66ab54=shelf;world.resolveReferenceLinkHead=(a,offset)=>a.execution[`field${offset.toString(16)}`];
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3d50={field0:{address:0x5bf1ec}};
 return{heap,world,shelf,box,actor,query:createNativePetSocialObjects(world),vectors:createNativeSocialCandidateQuery(world)};
}
for(const name of['Enchanted Box','Haunted Box'])test(`native recursive GetAllToys selects Case-contained ${name}`,()=>{
 const f=fixture(name),out={field0:f.world.allocateNativePetConstruction(1),field4:0,field8:0};assert.equal(f.query.query(f.actor,1,0,out,1,0),1);assert.equal(f.vectors.refAt(out.field0,0).fieldc,f.box);assert.equal(f.box.execution.field3acc,78);assert.equal(f.box.execution.field3ae4,50);f.vectors.destroyRows(out.field0,out.field4);f.world.freeNativePetConstruction(out.field0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
function preparePlan(f,afterTransfer=()=>{}){
 const events=[],plan={field4:8,field34:1,field38:60,field14:null,field24:null};
 Object.assign(f.world,{global66a810:{},castNativeHost:(a,h,type)=>{assert.equal(h,f.shelf.execution.field3430);assert.equal(type,'AlpoSprite');return f.shelf;},invokeNativeCasePhaseVirtual:(a,t,slot)=>{assert.equal(a,f.shelf);assert.ok([0x298,0x2a4].includes(slot));},
 invokeNativeBounceOffShelfVirtual:(a,t,slot,...args)=>slot===0x384?f.query.query(a,...args):0,
 invokeNativeBounceOffShelfManagerVirtual:(a,m,t,slot)=>slot===0xc?{field4:46}:undefined,
 addNativeBounceOffShelfToCurrent4cdec0:(manager,target,index)=>{assert.equal(target,f.box);assert.equal(index,-1);events.push('transfer');afterTransfer();}});
 return{events,plan,run:()=>createNativePlanBounceOffShelf(f.world).execute(f.actor,plan)};
}
for(const name of['Enchanted Box','Haunted Box'])test(`Plan8 real GetAllToys reaches canonical ${name} impulse route`,()=>{
 const f=fixture(name),{events,plan}=preparePlan(f);
 createNativePlanBounceOffShelf(f.world).execute(f.actor,plan);assert.deepEqual(events,['transfer']);const bytes=f.heap.bytes(f.box),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);assert.equal(v.getFloat64(0x3bd0,true),Math.sqrt(5000));assert.equal(v.getFloat64(0x3bd8,true),Math.atan2(-50,-50));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Plan8 live target reload rejects copied, Host and unknown Box tables after actual selection',()=>{
 for(const kind of['copy','host','unknown']){const f=fixture('Enchanted Box'),root=f.box.execution.field0,table=kind==='copy'?{...root}:kind==='host'?f.box.execution.field3430.field0:{address:0x123456};const p=preparePlan(f,()=>{f.box.execution.field0=table;});assert.throws(p.run,/invokeUnknownNativeBounceOffShelfSpriteVirtual/);assert.deepEqual(p.events,['transfer']);}
});
test('Plan8 explicit sprite hook precedes canonical dispatch and sees impulse before SetUsed',()=>{
 const f=fixture('Enchanted Box'),p=preparePlan(f),seen=[];f.world.invokeNativeBounceOffShelfSpriteVirtual=(a,t,slot,...args)=>{if(a===f.shelf){assert.ok([0x298,0x2a4].includes(slot));return;}assert.equal(a,f.box);assert.equal(t,f.box.execution.field0);seen.push([slot,...args]);};p.run();assert.deepEqual(seen.map(x=>x[0]),[0x298,0x274]);assert.deepEqual(seen[0].slice(2),[-50,-50]);assert.equal(seen[1][1],f.actor);const b=f.heap.bytes(f.box);assert.equal(new DataView(b.buffer,b.byteOffset,b.byteLength).getFloat64(0x3bd0,true),0,'hook suppresses default velocity stores');assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Plan8 does not grant unrelated rectangle slots to a canonical Box',()=>{
 const f=fixture('Enchanted Box'),p=preparePlan(f);p.plan.field38=57;f.world.global66ab54=f.box;
 assert.throws(p.run,/invokeUnknownNativeBounceOffShelfSpriteVirtual/);
});
