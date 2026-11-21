import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetUpdateEnvironment} from '../../web/petz/native-pet-update-environment.js';
import {createNativeEmotionManager,createNativePetEmotions} from '../../web/petz/native-pet-emotions.js';

const original={skip:!process.env.PETZ_GAME_DIR};
async function fixture(kind,cursor=false,sample=0){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(0x4c20),actor=createNativeActorStorage(heap,raw,'pet'),s=actor.execution;
 let draws=0;const head={};head.field4=head;head.field8=head;
 const subject={field130:{field4:0},head},world={...heap.hostServices,timeGetTime:()=>1700,nextRandom:()=>{draws++;return sample;},resolveReferenceLinkHead:value=>value.head,castPetEmotionOwner:value=>value,getPetEmotionTime:()=>123};
 const provider=await createNativeBreedStartupValues({},readFileSync(join(process.env.PETZ_GAME_DIR,'Resource','Dogz','Pig.dog')),world);
 s.field0=provider.vtable;world.getPetStartupPersonality=provider.getPetStartupPersonality;
 const tail=createNativeHeapRecordViews(heap,raw).record(0x4c04,4);Object.defineProperty(s,'field4c04',{get:()=>tail.field0,set:value=>{tail.field0=value;}});s.field4c04=100;
 s.field3d04=9;s.field3ee4=cursor?null:subject;world.global66a338=subject;s.field3b6c=0;s.flag4914=0;
 const traits=Array.from({length:4},(_,i)=>({field0:0x5b68a0,field4:i===2?(kind===4?70:50):20,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0}));
 s.field3d44={field14:actor};s.field4b64={field5bb84:{field4:traits}};
 const emotions=createNativePetEmotions(actor,world),manager=createNativeEmotionManager();s.field3d54=manager;emotions.initEmotions(manager);
 manager.field4[0].field4=kind-1;manager.field4[0].field2c=20; // Real aggregate getter: negative emotion is30, below50.
 return{heap,actor,s,world,head,subject,manager,emotions,draws:()=>draws,run:()=>createNativePetUpdateEnvironment(world).handleMiscEnvironment(actor)};
}
function ring(head){const rows=[];for(let p=head.field4;p!==head;p=p.field4){assert.ok(rows.length<12,'bounded intrusive ring');assert.equal(p.field4.field8,p);rows.push(p);}return rows;}

test('Pig environment builds reference operations only for an admitted emotion',original,async()=>{
 // Count the real constructor at this module's import boundary, leaving its
 // reference operations, native Pig vtable, timer and RNG untouched.
 const module=new URL('../../web/petz/native-pet-update-environment.js',import.meta.url);
 const links=JSON.stringify(new URL('./native-reference-link.js',module).href);
 const url=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
 const observed=url(`import {createNativeReferenceLink as make} from ${links};
  export * from ${links};
  export function createNativeReferenceLink(world){world.countTestLinks();return make(world);}`);
 const source=readFileSync(module,'utf8').replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,quote,path)=>
  'from '+JSON.stringify(path==='./native-reference-link.js'?observed:new URL(path,module).href));
 const {createNativePetUpdateEnvironment:environment}=await import(url(source));
 const f=await fixture(4);let builds=0;f.world.countTestLinks=()=>builds++;
 const update=environment(f.world);
 f.s.field3d04=0;
 for(let i=0;i<4;i++)update.handleMiscEnvironment(f.actor);
 assert.equal(builds,0);assert.equal(f.draws(),0);assert.equal(f.s.field4c04,100);
 assert.deepEqual(ring(f.head),[]);
 f.s.field3d04=9;update.handleMiscEnvironment(f.actor);
 assert.equal(builds,1);assert.equal(f.draws(),1);assert.equal(f.manager.field4[1].field4,4);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

for(const kind of [4,6])for(const cursor of [false,true])test(`Pig emotion${kind} retains only manager copies (${cursor?'cursor':'target'})`,original,async()=>{
 const f=await fixture(kind,cursor),before=f.heap.diagnostics();f.run();
 const event=f.manager.field4[1];assert.equal(event.field4,kind);assert.equal(event.field2c,55);assert.equal(event.field8.fieldc,f.subject);assert.equal(event.field18.fieldc,f.subject);
 assert.deepEqual(new Set(ring(f.head)),new Set([event.field8,event.field18]));assert.equal(f.draws(),1);assert.equal(f.s.field4c04,100);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(f.heap.diagnostics(),before);
 f.emotions.clearEmotion(f.manager,1);assert.deepEqual(ring(f.head),[]);
});

for(const kind of [4,6])test(`Pig emotion${kind} unwinds completed token on native manager failure`,original,async()=>{
 const f=await fixture(kind),failure=Object.assign(Error('native manager failure'),{nativeCode:7});let reached=0;
 f.world.invokeNativePetGoalNotificationManagerVirtual=(_actor,_manager,_table,slot,event)=>{assert.equal(slot,0x14);assert.equal(event.field4,kind);assert.equal(event.field8.fieldc,f.subject);assert.equal(event.field18.fieldc,f.subject);reached++;throw failure;};
 assert.throws(f.run,error=>error===failure);assert.equal(reached,1);assert.equal(f.draws(),1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(ring(f.head),[]);
});

test('Pig failed chance consumes the real draw without creating temporary references',original,async()=>{
 const f=await fixture(6,false,120);f.run();assert.equal(f.draws(),1);assert.deepEqual(ring(f.head),[]);assert.equal(f.manager.field4[1].field4,-1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Pig host contract errors retain the reached token and stack for diagnosis',original,async()=>{
 const f=await fixture(4),failure=Error('host contract failure');let reached;
 f.world.invokeNativePetGoalNotificationManagerVirtual=(_actor,_manager,_table,_slot,event)=>{reached=event;throw failure;};
 assert.throws(f.run,error=>error===failure);assert.equal(reached.field4,4);assert.equal(reached.field2c,55);
 assert.equal(reached.field8.fieldc,f.subject);assert.equal(reached.field18.fieldc,f.subject);
 assert.equal(ring(f.head).length,4,'two outer references and two token references remain live');
 assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(f.draws(),1);
});
