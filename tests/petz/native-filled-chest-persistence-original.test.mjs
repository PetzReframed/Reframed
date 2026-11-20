import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
// Selected component composition, not public gameplay or full Application Close.
import test from 'node:test';
import assert from 'node:assert/strict';
import {withOriginalChestResources} from './native-filled-chest-persistence-fixture.js';
import {createNativeTreasureChest} from '../../web/petz/native-treasure-chest.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
const ansi=s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0));
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function children(heap,host){return host.field114?heap.pointerWords(host.field110).slice(0,host.field114).filter(Boolean):[];}
function identity(a){const s=a.execution;return{name:text(s.field3696),id:s.field3694,module:s.field0.module?.container};}
function setup(o){const room=o.scene.room;assert.equal(room.flag8,1,'original DownloadArea initialized Host');assert.equal(room.field10c,3);return room;}
function savedRows(o,name){const reader=createNativeOptionStorage(o.world),countBytes=new Uint8Array(4),found=reader.read(o.world.global6658d0,`Host ${name}'s ListSize`,countBytes,4,3,0);if(!found)return{found:false,count:0,ids:[],bytes:[]};const count=new DataView(countBytes.buffer).getInt32(0,true);assert.ok(count>=0&&count<64);const bytes=new Uint8Array(count*0x2b4);if(count)assert.equal(reader.read(o.world.global6658d0,`Host ${name}'s AlpoInfo`,bytes,bytes.length,3,0),true);return{found,count,ids:Array.from({length:count},(_,i)=>new DataView(bytes.buffer).getInt16(i*0x2b4+0x20c,true)),bytes:Array.from(bytes)};}

function retire(o,parent){const owner=o.heap.owner(parent),childOwners=children(o.heap,parent.execution.field3430).map(a=>o.heap.owner(a)),old=o.shell.flag2d,oldGate=o.shell.flag2c;o.shell.flag2d=1;o.shell.flag2c=1;
 try{createNativeActorDeletion(o.world).invoke(parent,parent.execution.field0,0,1);assert.throws(()=>o.heap.bytes(owner),/freed/);for(const child of childOwners)assert.throws(()=>o.heap.bytes(child),/freed/);}finally{o.shell.flag2d=old;o.shell.flag2c=oldGate;}}
for(const temporary of [true,false])test(`original-resource shutdown rows reconstruct ${temporary?'no temporary Chest subtree':'one persistent Chest with its exact Ball'} in independent heap`,{timeout:150000},async context=>{
 assert.ok(process.env.PETZ_GAME_DIR,'original installation must be explicitly selected');
 const requiredContext={skip:reason=>assert.fail('Original-resource test must not skip: '+reason)};
 let sourceHeap,sourceParent,sourceChild,snapshot,expected,expectedCasePaths;
 const first=await withOriginalChestResources(requiredContext,async o=>{
  sourceHeap=o.heap;const room=setup(o);assert.equal(children(o.heap,room).length,0);
  const chest=o.nativeToyPlacement.initialize(room,ansi('Treasure Chest'),0,{field0:400,field4:500});assert.ok(chest);
  const ball=o.nativeToyPlacement.initialize(room,ansi('Jingle Ball'),0,{field0:400,field4:500});assert.ok(ball);
  createNativeTreasureChest(o.world).moveInside(chest,ball);
  assert.deepEqual(children(o.heap,room),[chest]);assert.deepEqual(children(o.heap,chest.execution.field3430),[ball]);
  sourceParent=o.heap.owner(chest);sourceChild=o.heap.owner(ball);expected={parent:identity(chest),child:identity(ball)};
  if(temporary){const link=room.fieldc90,s=chest.execution;assert.equal(link.fieldc,null);link.fieldc=chest;createNativeReferenceLink(o.world).link(link,s['field'+((s.field130.field4+0x130)|0).toString(16)]);}
  // Selected initialized-Application prefix: native-application-initialization50 sets flag2c=1.
  // This is not a complete Application initialization/Close invocation.
  const old=o.shell.flag2d,oldGate=o.shell.flag2c;o.shell.flag2d=1;o.shell.flag2c=1;
  const gate={enabled:o.shell.flag2c,active:o.shell.field30,screensaver:o.world.getNativeShellGlobalStorage().global668a84.flag10,hostEnabled:room.flag8,saveable:chest.execution.flag366a,flags:chest.execution.field39a8,areaName:text(room.field9),childHostName:text(chest.execution.field3430.field9)};
  try{assert.ok(gate.enabled&&gate.active&&!gate.screensaver&&gate.hostEnabled&&gate.saveable&&!(gate.flags&0x200),'effective original HostSave gates');o.nativeSouthSeas.killTemp(room);o.nativeSaving.save(room,1);retire(o,chest);snapshot=o.readOptionValues();
   const areaRows=savedRows(o,gate.areaName),childRows=savedRows(o,gate.childHostName);
   context.diagnostic(JSON.stringify({stage:'durable-native-host-rows',temporary,gate,areaRows,childRows}));
   assert.deepEqual(areaRows.ids,temporary?[]:[expected.parent.id]);assert.deepEqual(childRows.ids,[expected.child.id]);
   const reader=createNativeOptionStorage(o.world),countBytes=new Uint8Array(4);
   assert.equal(reader.read(o.world.global6658d0,'Case ListSize',countBytes,4,3,0),true);
   const count=new DataView(countBytes.buffer).getInt32(0,true);assert.ok(count>0&&count<128);
   const names=new Uint8Array(count*260);assert.equal(reader.read(o.world.global6658d0,'Case NameInfo',names,names.length,3,0),true);
   const durableNames=Array.from({length:count},(_,i)=>text(names.subarray(i*260,(i+1)*260)));
   expectedCasePaths=[...durableNames];for(const path of NATIVE_CASE_DEFAULT_TOYS[1])if(!expectedCasePaths.some(p=>p.toLowerCase()===path.toLowerCase()))expectedCasePaths.push(path);
   assert.ok(!durableNames.some(p=>p.endsWith('Treasure Chest.toy')),'constructed contained Chest was not returned to Case');
   context.diagnostic(JSON.stringify({stage:'first-original-shutdown',temporary,expected,durableCaseNames:durableNames,expectedFreshCaseNames:expectedCasePaths}));}finally{o.shell.flag2d=old;o.shell.flag2c=oldGate;}
  assert.equal(children(o.heap,room).length,0);
 });
 assert.ok(first,'first original-resource world must actually complete');
 assert.ok(snapshot instanceof Map&&snapshot.size>0);
 const second=await withOriginalChestResources(requiredContext,async o=>{
  assert.notEqual(o.heap,sourceHeap,'independent native heap, not recycled same-world actors');const room=setup(o);
  // DownloadArea.initialize already performed its original +0xc HostLoad using
  // the actual imported scalar/blob storage before installOriginalScene returned.
  const roots=children(o.heap,room);
  assert.equal(roots.length,temporary?0:1,'actual saved Area row controls reachable subtree');
  if(!temporary){const chest=roots[0],balls=children(o.heap,chest.execution.field3430);assert.equal(balls.length,1);assert.deepEqual(identity(chest),expected.parent);assert.deepEqual(identity(balls[0]),expected.child);assert.notEqual(o.heap.owner(chest),sourceParent);assert.notEqual(o.heap.owner(balls[0]),sourceChild);assert.equal(balls[0].execution.field3b64,chest.execution.field3430);retire(o,chest);}
  context.diagnostic(JSON.stringify({scope:'selected original Host initialization/shutdown/HostLoad, independent worlds',temporary,expected,originalGetSpriteHostLoadReturned:true,loadedRoots:roots.length,optionEntries:snapshot.size}));
 },{initialOptionValues:snapshot,expectedCasePaths});assert.ok(second);
});
