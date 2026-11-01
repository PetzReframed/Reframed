import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatPets} from '../web/browser-cheat-pets.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../web/native-petz-info-storage.js';

// The instant Grow up on native storage: the litter gate, the duplicate GUID
// repair of the next launch (4d9190), the family's put away (Pet +6c(1) and the
// scene changes 4ce070) and the Case's WM_COMMAND. The original-resource run is
// browser-cheat-grow-up-instant-original.test.mjs.
const BIRTH=[...Array(16).keys()].map(i=>0x10+i);
function fixture({litter=2,ages=[0,0],drive=true,slots=[null,null]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const events=[],descriptors=[],actors=[],uuids=[[0xa1],[0xb2],[0xc3]];
 const shell={flag2b:0,flag2c:1,field30:1,field540:'main window'};
 const world={nextUnixTime:()=>200000,getShlGlobals:()=>shell,allocateNativePetConstruction:alloc,freeNativePetConstruction:()=>{},global6656b0:new Uint8Array(16),
  getNativePetSaveStackBytes:n=>new Uint8Array(n),uuidCreate:out=>{out.fill(uuids.shift()[0]);return 0;},uuidEqual:(a,b)=>Number(a.every((x,i)=>x===b[i])),nextRandom:()=>0,
  queryPerformanceCounter:out=>{out.set([0x78,0x56,0x34,0x12,0,0,0,0]);return 1;},postMessageA:(...args)=>{events.push(['post',...args]);return 1;},
  resolveReferenceLinkHead:actor=>actor.head,getNativeResourceLibraryModuleQueue:()=>({field4:0}),
  invokeNativeActorRemovalVirtual:(actor,_table,slot)=>{assert.equal(slot,0x470);return 0;},
  invokeNativeWorldSceneChangeVirtual(actor,_table,slot){if(slot===0x68)return actor.execution.flag1c8;if(slot===0x10)return 1;assert.equal(slot,0);const name=actor.name;return(function*(){events.push(['delete',name]);if(!actor.execution.field4b64.flag5bbb2)assert.equal(yield{kind:'write',relativePath:'\\Adopted Petz\\'+name+'.pet'},true);const i=actors.indexOf(actor);actors.splice(i,1);sync();})();}};
 const registry=[],manager={get actors(){return actors;},get actorCount(){return actors.length;}};
 function sync(){const list=alloc(Math.max(4,actors.length*4));actors.forEach((a,i)=>heap.writePointer(list,i*4,a));world.global66a810={field4c:list,field50:actors.length};world.global66a85c=list;world.global66a860=actors.length;
  world.global66aa04=registry.length;world.global66aa00=alloc(registry.length*0x430);world.global66aa10=alloc(registry.length*16);registry.forEach((info,i)=>{heap.writePointer(world.global66aa10,i*16+12,info);heap.bytes(world.global66aa00,i*0x430+0x320,16).set(heap.bytes(info.field5bbb4,0x1c,16));});}
 function pet(id,name,{female=0,age=60,dependent=0,mother=-1}={}){
  const actor=alloc(0x4b68),info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88)),raw=alloc(396),values=nativePetzInfoTraits(raw),ancestry=alloc(0x40);
  info.field9b0.field0=raw;for(const t of values){t.field0={address:0x5a95bc};t.field4=60;t.field1c=1;}values[8].field4=age;info.flag5bbb0=female;info.flag5bbb2=dependent;
  info.field5bbb4=ancestry;ancestry.field8=Uint8Array.from(name+'\0',c=>c.charCodeAt(0));heap.bytes(ancestry,0x1c,16).set(dependent?BIRTH:BIRTH.map(x=>x^0xff));
  const head={};head.field4=head;head.field8=head;Object.assign(actor,{name,head,field130:{field4:0}});
  actor.execution={field0:{address:0x5b88c0},flag1c8:0,field3694:id,field39a8:0,field4b64:info,field4bd0:-1,field4900:-1,field4902:mother,field3080:{},field3e44:age};
  descriptors.push({field0:id,field2:Uint8Array.from(name+'\0',c=>c.charCodeAt(0))});actors.push(actor);registry.push(info);return{actor,info,values};
 }
 const mother=pet(3001,'Jeep',{female:1}),kittens=Array.from({length:litter},(_,i)=>pet(3002+i,'Kit'+(i+1),{dependent:1,age:ages[i],mother:3001}));
 kittens.forEach((k,i)=>{mother.info['field'+(0x5bc10+i*16).toString(16)]=k.info;});mother.actor.execution.field4900=kittens.at(-1).actor.execution.field3694;
 const box={execution:{field3dc0:-1,field3d98:{fieldc:slots[0]},field3da8:{fieldc:slots[1]}}};world.global66ab54=box;sync();
 const api=createBrowserCheatPets(world,{pets:{descriptorRows:()=>descriptors},manager,drive:drive?async task=>{let step=task.next();while(!step.done){events.push(['write',step.value.relativePath]);step=task.next(true);}return step.value;}:null});
 const row=name=>api.snapshot().find(r=>r.name===name);
 return{heap,world,events,mother,kittens,box,api,row,guid:info=>Array.from(heap.bytes(info.field5bbb4,0x1c,16))};
}

test('a dependent at 12 waits for the rest of its litter; growth is the only change',()=>{
 const f=fixture(),before=Uint8Array.from(f.heap.bytes(f.mother.info));
 assert.match(f.api.apply({action:'grow-up',petId:f.row('Kit1').id,value:12}),/Kit1 is now old enough.*Grow up Kit2 too: when the whole litter is old enough, Jeep's family comes out again/);
 assert.equal(f.kittens[0].values[8].field4,12);assert.deepEqual(f.events,[]);assert.deepEqual(Uint8Array.from(f.heap.bytes(f.mother.info)),before);
 assert.deepEqual(f.row('Kit1').growUp.map(t=>t.value),[12],'12 again makes it independent later');
});

test('the last of the litter at 12 repairs the sibling GUIDs as launch does, puts the family away and takes the mother out of the Case',async()=>{
 const f=fixture({ages:[12,0],slots:[{},null]}),[first,second]=f.kittens;
 const message=await f.api.apply({action:'grow-up',petId:f.row('Kit2').id,value:12});
 assert.match(message,/Kit2 is now old enough to be independent \(growth 12\)\. Jeep's family went back into the Case and Jeep came out again.*1 newborn of the litter got its own GUID/);
 assert.deepEqual(f.guid(first.info),BIRTH,'the first sibling keeps the birth GUID');assert.deepEqual(f.guid(second.info),Array(16).fill(0xa1),'the later sibling gets the new GUID (46cfa0)');
 assert.deepEqual(Array.from(f.heap.bytes(second.info,0x9bc,4)),[0x78,0x56,0x34,0x12],'+9bc takes the counter low DWORD');
 assert.deepEqual(f.events.filter(e=>e[0]==='delete').map(e=>e[1]).sort(),['Jeep','Kit1','Kit2']);assert.deepEqual(f.events.filter(e=>e[0]==='write'),[['write','\\Adopted Petz\\Jeep.pet']],'only the mother is saved; the litter is in her file');
 assert.ok(f.events.findIndex(e=>e[0]==='post')>f.events.findIndex(e=>e[0]==='write'),'the Case command follows the put away');
 assert.deepEqual(f.events.at(-1),['post','main window',0x111,3001,0]);assert.equal(f.box.execution.field3dc0,1,'the empty Case slot is pressed');
 assert.deepEqual([first.info.flag5bbb2,second.info.flag5bbb2],[1,1],'the game itself makes them independent at the restoration');
});

test('without the game\'s storage or an empty Case slot the family comes out later (the reload path)',()=>{
 for(const options of[{drive:false},{slots:[{},{}]}]){const f=fixture({ages:[12,0],...options});
  assert.match(f.api.apply({action:'grow-up',petId:f.row('Kit2').id,value:12}),/Jeep's family next comes out: use Save pets, reload the page/);assert.deepEqual(f.events,[]);assert.deepEqual(f.guid(f.kittens[1].info),BIRTH);}
});

test('a family that could not be put away is reported and the Case is not used',async()=>{
 const f=fixture({ages:[12,0],slots:[null,null]});f.world.getShlGlobals().flag2b=1;f.world.findNativeArea4ced30=()=>null;f.world.moveNativeActorToArea=()=>{};
 await assert.rejects(f.api.apply({action:'grow-up',petId:f.row('Kit2').id,value:12}),/Jeep's family could not be put away/);assert.ok(!f.events.some(e=>e[0]==='post'));
});
