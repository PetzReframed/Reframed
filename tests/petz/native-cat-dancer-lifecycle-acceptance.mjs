import assert from 'node:assert/strict';
import {createNativeCaseCleanup} from '../../web/petz/native-case-cleanup.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeAreaLookup} from '../../web/petz/native-area-lookup.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';

// Distinct lifecycle coverage for the unresolved detached Pom-Pom report.
// Neither case detaches the child or changes native ownership/retirement flags.
export async function acceptCatDancerLifecycle({world,heap,area,wand,frame,scene,context}){
 const live=a=>{try{heap.bytes(a);return true;}catch(error){if(/freed/.test(error.message))return false;throw error;}};
 function pair(parent){
  const s=parent.execution,child=s.field3c68,host=s.field3430;
  assert.equal(nativeFamilyRoomToyKind(s.field0),'danc');
  assert.ok(child&&live(child));assert.equal(nativeFamilyRoomToyKind(child.execution.field0),'ppom');
  assert.equal(heap.token(child.execution.field3b64),heap.token(host));
  const children=heap.pointerWords(host.field110).slice(0,host.field114);
  assert.ok(children.includes(child),'actual parent Host owns the Pom-Pom');
  assert.ok(scene().includes(parent)&&scene().includes(child),'both original actors are registered');
  return{parent,child,host,childHost:child.execution.field3430,parentToken:heap.token(parent),childToken:heap.token(child),hostToken:heap.token(host)};
 }
 async function retired(owned,route){
  for(let n=0;n<8&&(live(owned.parent)||live(owned.child));n++){const before=heap.stackDiagnostics().frames;await frame();context.diagnostic(JSON.stringify({dancerStackStage:route+' update',step:n,before,after:heap.stackDiagnostics().frames}));}
  assert.equal(live(owned.parent),false,`${route}: wand allocation retired`);
  assert.equal(live(owned.child),false,`${route}: Pom-Pom allocation retired`);
  assert.equal(scene().includes(owned.parent),false,`${route}: wand registry entry removed`);
  assert.equal(scene().includes(owned.child),false,`${route}: child registry entry removed`);
  assert.throws(()=>heap.bytes(owned.host),/freed/,`${route}: parent Host retired`);
  assert.throws(()=>heap.bytes(owned.childHost),/freed/,`${route}: child Host retired`);
  context.diagnostic(JSON.stringify({dancerLifecycle:route,parentToken:owned.parentToken,childToken:owned.childToken,hostToken:owned.hostToken,bothRetired:true}));
 }
 const baseline=heap.stackDiagnostics().frames,cleanup=pair(wand);
 assert.equal(createNativeCaseCleanup(world).command(),1,'actual Options Cleanup command arm');
 await retired(cleanup,'Cleanup command');
 assert.equal(heap.stackDiagnostics().frames,baseline);
 // A fresh parent comes from the original module/Host initialization path.
 // This is disclosed native placement, not an additional mouse-input claim.
 const name=Uint8Array.from([...Buffer.from('Yellow Cat Dancer')].concat(0));
 const originals=new Map(),scratch=[];
 for(const service of ['getNativeHostToyInitializationScratch','getNativeStarterToyAssetsScratch']){
  const original=world[service];originals.set(service,original);
  // A direct initializer call has no outer dispatch scratch scope. Supply
  // unregistered automatic bytes so each production initializer owns release.
  world[service]=function(_owner,size){const before=heap.stackDiagnostics().frames,result=new Uint8Array(size);if(service==='getNativeStarterToyAssetsScratch')result.fill(0xa5);scratch.push({service,size,before,after:heap.stackDiagnostics().frames,registered:false});return result;};
 }
 let fresh;const beforeConstruction=heap.stackDiagnostics().frames;
 try{fresh=createNativeHostToyInitialization(world).initialize(area,name,0,{field0:450,field4:350});}finally{for(const [service,original]of originals)world[service]=original;context.diagnostic(JSON.stringify({dancerStackStage:'construction',before:beforeConstruction,after:heap.stackDiagnostics().frames,scratch}));}
 assert.ok(fresh,'original Host initialization constructs a fresh wand');
 const direct=pair(fresh),crib=createNativeAreaLookup(world).find(world.global66a810,'Crib'),ref=direct.child.execution.field3b58,head=fresh.execution['field'+(fresh.execution.field130.field4+0x130).toString(16)];
 assert.ok(crib,'original Crib is registered');
 assert.equal(heap.bytes(direct.child,0x3b68,1)[0],1,'fresh hosted Pom-Pom is on stage before deletion');
 context.diagnostic(JSON.stringify({dancerDirectBefore:{parent:direct.parentToken,child:direct.childToken,host:direct.hostToken,head:heap.token(head),reference:heap.token(ref),next:heap.token(ref.field4),previous:heap.token(ref.field8),headNext:heap.token(head.field4),headPrevious:heap.token(head.field8),referenceTable:ref.field0?.address,linked:ref.field4!==ref,headNextIsChild:head.field4===ref,childHostMatches:direct.child.execution.field3b64===direct.host}}));
 const beforeDeletion=heap.stackDiagnostics().frames;
 createNativeActorDeletion(world).invoke(fresh,fresh.execution.field0,0,1);
 context.diagnostic(JSON.stringify({dancerStackStage:'destructor',before:beforeDeletion,after:heap.stackDiagnostics().frames}));
 assert.equal(live(fresh),false,'direct deleting destructor frees the parent immediately');
 if(live(direct.child)){
  context.diagnostic(JSON.stringify({dancerDirectAfter:{queued:direct.child.execution.flag1c8,rawHost:new DataView(heap.bytes(direct.child).buffer,heap.bytes(direct.child).byteOffset).getUint32(0x3b64,true),referenceTable:ref.field0?.address,linked:ref.field4!==ref,hostNull:direct.child.execution.field3b64===null,hostZero:direct.child.execution.field3b64===0,hostUndefined:direct.child.execution.field3b64===undefined,hostStillParent:direct.child.execution.field3b64===direct.host,inCrib:direct.child.execution.field3b64===crib}}));
  assert.equal(direct.child.execution.flag1c8,1,'parent Host destruction queued its child');
  // Alpo +6c 4a85e0 first moves an on-stage actor into Crib, then
  // sets +1c8. The child must retain that live Host, not the freed parent.
  assert.equal(heap.token(direct.child.execution.field3b64),heap.token(crib),'native queued child is reparented to Crib');
  assert.notEqual(direct.child.execution.field3b64,direct.host);
 }
 await retired(direct,'direct parent deleting destructor');
 assert.equal(heap.stackDiagnostics().frames,baseline);
}
