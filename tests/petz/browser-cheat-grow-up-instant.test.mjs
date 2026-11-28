import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {TEST_PETS} from './test-pets.js';

// The instant Grow up on native storage: the litter growing up together, the duplicate GUID
// repair of the next launch (4d9190) and the order of the family's round trip:
// put away (Pet +6c(1), scene changes 4ce070), the Case's WM_COMMAND through
// 4ce4b0, the new mother sprite's lifecycle step (4d1270), and the Nursery
// entry's put away of the independent kittens. 4ce4b0 and 4d1270 are stood in
// for here; the original-resource run is
// browser-cheat-grow-up-instant-original.test.mjs.
const BIRTH=[...Array(16).keys()].map(i=>0x10+i);
const bytesOf=name=>Uint8Array.from(name+'\0',c=>c.charCodeAt(0));
// The mother is the test female cat; her kittens are named as the game names newborns, after the breed with a number.
const MOTHER=TEST_PETS.femaleCat.name,KIT=n=>TEST_PETS.femaleCat.breed+n;
function fixture({litter=2,ages=[0,0],drive=true,slots=[null,null]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const f={},events=[],descriptors=[],actors=[],registry=[],uuids=[[0xa1],[0xb2],[0xc3]];
 const shell={flag2b:0,flag2c:1,field30:1,field540:'main window'};
 const world={nextUnixTime:()=>200000,getShlGlobals:()=>shell,allocateNativePetConstruction:alloc,freeNativePetConstruction:()=>{},global6656b0:new Uint8Array(16),
  getNativePetSaveStackBytes:n=>new Uint8Array(n),uuidCreate:out=>{out.fill(uuids.shift()[0]);return 0;},uuidEqual:(a,b)=>Number(a.every((x,i)=>x===b[i])),nextRandom:()=>0,
  queryPerformanceCounter:out=>{out.set([0x78,0x56,0x34,0x12,0,0,0,0]);return 1;},
  resolveReferenceLinkHead:actor=>actor.head,getNativeResourceLibraryModuleQueue:()=>({field4:0}),
  invokeNativeActorRemovalVirtual:(actor,_table,slot)=>{assert.equal(slot,0x470);return 0;},
  invokeNativeWorldSceneChangeVirtual(actor,_table,slot){if(slot===0x68)return actor.execution.flag1c8;if(slot===0x10)return 1;assert.equal(slot,0);const name=actor.name;return(function*(){events.push('delete '+name);if(!actor.execution.field4b64.flag5bbb2)assert.equal(yield{kind:'write',relativePath:'\\Adopted Petz\\'+name+'.pet'},true);actors.splice(actors.indexOf(actor),1);sync();})();},
  // 4ce4b0 with the Case's WM_COMMAND takes the mother out (a new sprite, +4bd0 0).
  *nativeApplicationMessage4ce4b0Task(manager,hwnd,message,id,lParam,out){assert.equal(manager,world.global66a810);assert.ok(out instanceof Uint8Array);events.push(['command',hwnd,message,id,lParam,f.box.execution.field3dc0]);f.box.execution.field3dc0=-1;sprite(id,MOTHER,f.mother.info,-1);return 1;},
  // Her lifecycle step (4d1270, 4d1590): every child of 12 independent, a new sprite each; she leaves (+6c(1)).
  updatePetLifecycle(actor){events.push(['lifecycle',actor.execution.field3694,actor.execution.field4bd0]);f.kittens.forEach((k,i)=>{k.info.flag5bbb2=0;f.mother.info['field'+(0x5bc10+i*16).toString(16)]=null;sprite(3002+i,KIT(i+1),k.info,-1);});actor.execution.flag1c8=1;actor.execution.field4bd0=-1;}};
 const manager={get actors(){return actors;},get actorCount(){return actors.length;}};
 function sync(){const list=alloc(Math.max(4,actors.length*4));actors.forEach((a,i)=>heap.writePointer(list,i*4,a));world.global66a810={field4c:list,field50:actors.length};world.global66a85c=list;world.global66a860=actors.length;
  world.global66aa04=registry.length;world.global66aa00=alloc(Math.max(1,registry.length)*0x430);world.global66aa10=alloc(Math.max(1,registry.length)*16);registry.forEach((info,i)=>{heap.writePointer(world.global66aa10,i*16+12,info);heap.bytes(world.global66aa00,i*0x430+0x320,16).set(heap.bytes(info.field5bbb4,0x1c,16));});}
 function sprite(id,name,info,mother){const actor=alloc(0x4b68),head={};head.field4=head;head.field8=head;Object.assign(actor,{name,head,field130:{field4:0}});
  actor.execution={field0:{address:0x5b88c0},flag1c8:0,field3694:id,field39a8:0,field4b64:info,field4bd0:0,field4900:-1,field4902:mother,field3080:{},field3e44:60};actors.push(actor);sync();return actor;}
 function pet(id,name,{female=0,age=60,dependent=0,mother=-1}={}){
  const info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88)),raw=alloc(396),values=nativePetzInfoTraits(raw),ancestry=alloc(0x40);
  info.field9b0.field0=raw;for(const t of values){t.field0={address:0x5a95bc};t.field4=60;t.field1c=1;}values[8].field4=age;info.flag5bbb0=female;info.flag5bbb2=dependent;
  info.field5bbb4=ancestry;ancestry.field8=bytesOf(name);heap.bytes(ancestry,0x1c,16).set(dependent?BIRTH:BIRTH.map(x=>x^0xff));
  descriptors.push({field0:id,field2:bytesOf(name)});registry.push(info);const actor=sprite(id,name,info,mother);actor.execution.field4bd0=-1;return{actor,info,values};
 }
 f.mother=pet(3001,MOTHER,{female:1});f.kittens=Array.from({length:litter},(_,i)=>pet(3002+i,KIT(i+1),{dependent:1,age:ages[i],mother:3001}));
 f.kittens.forEach((k,i)=>{f.mother.info['field'+(0x5bc10+i*16).toString(16)]=k.info;});f.mother.actor.execution.field4900=f.kittens.at(-1).actor.execution.field3694;
 f.box={execution:{field3dc0:-1,field3d98:{fieldc:slots[0]},field3da8:{fieldc:slots[1]}}};world.global66ab54=f.box;sync();
 const api=createBrowserCheatPets(world,{pets:{descriptorRows:()=>descriptors},manager,drive:drive?async task=>{let step=task.next();while(!step.done){events.push('write '+step.value.relativePath);step=task.next(true);}return step.value;}:null});
 return Object.assign(f,{heap,world,events,actors,api,row:name=>api.snapshot().find(r=>r.name===name),guid:info=>Array.from(heap.bytes(info.field5bbb4,0x1c,16))});
}

// A litter grows up together (the launch-day step of 4d93d0 ages every pet alike), and 4d1590 can restore it only in
// one piece: a litter whose ages differ keeps its younger children in their slots and gives the Growing Up dialog no
// first child (petz/interface/bugs/port/growing-up-part-of-a-litter-stopped-the-game.md). So the rest of the litter
// grows with the kitten chosen.
test('a dependent grown to 12 takes its whole litter to 12, and the family round trip runs at once',async()=>{
 const f=fixture({litter:3,ages:[0,0,0]});
 const {message}=await f.api.apply({action:'grow-up',petId:f.row(KIT(2)).id,value:12});
 assert.deepEqual(f.kittens.map(k=>k.values[8].field4),[12,12,12],'the litter grows up together');
 assert.match(message,new RegExp(`^${KIT(2)} is now old enough to be independent \\(growth 12\\)\\. ${MOTHER}'s family went back into the Case and ${MOTHER} came out again, as when the family next comes out: ${KIT(1)}, ${KIT(2)}, ${KIT(3)} grew up, went into the Case and were saved.*2 newborns of the litter got their own GUID`));
 assert.ok(f.events.some(e=>Array.isArray(e)&&e[0]==='lifecycle'),'her lifecycle step restored the litter');assert.deepEqual(f.actors,[]);
});
test('a litter left split by an earlier version (two at 12, the first at 6) is grown from 6 and comes out whole',async()=>{
 const f=fixture({litter:3,ages:[6,12,12]});
 assert.deepEqual(f.row(KIT(1)).growUp.map(t=>t.value),[12]);
 const {message}=await f.api.apply({action:'grow-up',petId:f.row(KIT(1)).id,value:12});
 assert.deepEqual(f.kittens.map(k=>k.values[8].field4),[12,12,12]);assert.match(message,new RegExp(`${KIT(1)}, ${KIT(2)}, ${KIT(3)} grew up, went into the Case`));assert.deepEqual(f.actors,[]);
});
test('without the round trip the littermates still grow, the family comes out later and the sentence names them',()=>{
 const f=fixture({litter:3,ages:[0,0,0],drive:false}),before=Uint8Array.from(f.heap.bytes(f.mother.info));
 const {message}=f.api.apply({action:'grow-up',petId:f.row(KIT(1)).id,value:12});
 assert.deepEqual(f.kittens.map(k=>k.values[8].field4),[12,12,12]);assert.deepEqual(f.events,[]);assert.deepEqual(Uint8Array.from(f.heap.bytes(f.mother.info)),before,'growth is the only change');
 assert.match(message,new RegExp(`${MOTHER}'s family next comes out: use File > Save Petz, reload the page.*The rest of its litter grew with it, as a litter grows up together: ${KIT(2)}, ${KIT(3)}\\.$`));
 for(const n of[1,2,3])assert.deepEqual(f.row(KIT(n)).growUp.map(t=>t.value),[12],'12 again makes them independent later');
});
test('an infant stage grows the younger littermates to 6, and the litter is found in her registry row while she is in the Case',()=>{
 const f=fixture({litter:3,ages:[0,6,0]});f.actors.splice(f.actors.indexOf(f.mother.actor),1);
 assert.equal(f.row(MOTHER),undefined,'the mother is not out');
 const {message}=f.api.apply({action:'grow-up',petId:f.row(KIT(1)).id,value:6});
 assert.deepEqual(f.kittens.map(k=>k.values[8].field4),[6,6,6]);assert.deepEqual(f.events,[]);
 assert.match(message,new RegExp(`^${KIT(1)} is now an infant \\(growth 6\\); the game updates its size on its next update\\. The rest of its litter grew with it, as a litter grows up together: ${KIT(3)}\\. Use File > Save Petz to keep the change\\.$`));
});

test('the last of the litter at 12 repairs the sibling GUIDs as launch does and runs the family round trip in order',async()=>{
 const f=fixture({ages:[12,0],slots:[{},null]}),[first,second]=f.kittens;
 const {message}=await f.api.apply({action:'grow-up',petId:f.row(KIT(2)).id,value:12});
 assert.match(message,new RegExp(`${KIT(2)} is now old enough to be independent \\(growth 12\\)\\. ${MOTHER}'s family went back into the Case and ${MOTHER} came out again, as when the family next comes out: ${KIT(1)}, ${KIT(2)} grew up, went into the Case and were saved.*1 newborn of the litter got its own GUID`));
 assert.deepEqual(f.guid(first.info),BIRTH,'the first sibling keeps the birth GUID');assert.deepEqual(f.guid(second.info),Array(16).fill(0xa1),'the later sibling gets the new GUID (46cfa0)');
 assert.deepEqual(Array.from(f.heap.bytes(second.info,0x9bc,4)),[0x78,0x56,0x34,0x12],'+9bc takes the counter low DWORD');
 const save=name=>'write \\Adopted Petz\\'+name+'.pet';
 assert.deepEqual(f.events.slice(0,4),['delete '+MOTHER,save(MOTHER),'delete '+KIT(1),'delete '+KIT(2)],'put away: only the mother is saved, the litter is in her file');
 assert.deepEqual(f.events.slice(4,6),[['command','main window',0x111,3001,0,1],['lifecycle',3001,0]],'the empty Case slot 1 and her ID, then her new sprite\'s lifecycle step');
 assert.deepEqual(f.events.slice(6),['delete '+MOTHER,save(MOTHER),'delete '+KIT(1),save(KIT(1)),'delete '+KIT(2),save(KIT(2))],'the independent kittens go into the Case and are saved');
 assert.deepEqual(f.actors,[]);
});

test('without the game\'s storage or an empty Case slot the family comes out later (the reload path)',()=>{
 for(const options of[{drive:false},{slots:[{},{}]}]){const f=fixture({ages:[12,0],...options});
  assert.match(f.api.apply({action:'grow-up',petId:f.row(KIT(2)).id,value:12}).message,new RegExp(`${MOTHER}'s family next comes out: use File > Save Petz, reload the page`));assert.deepEqual(f.events,[]);assert.equal(f.kittens[1].values[8].field4,12);assert.deepEqual(f.guid(f.kittens[1].info),BIRTH);}
});

test('a family that could not be put away is reported and the Case is not used',async()=>{
 const f=fixture({ages:[12,0],slots:[null,null]});f.world.getShlGlobals().flag2b=1;f.world.findNativeArea4ced30=()=>null;f.world.moveNativeActorToArea=()=>{};
 await assert.rejects(f.api.apply({action:'grow-up',petId:f.row(KIT(2)).id,value:12}),new RegExp(`${MOTHER}'s family could not be put away`));assert.ok(!f.events.some(e=>Array.isArray(e)));
});
