import test from 'node:test';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import assert from 'node:assert/strict';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {browserCheatText} from '../../web/petz/browser-cheat-options.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {TEST_PETS} from './test-pets.js';
// The fixture's pet is named after the test male cat; the mother added below after the test female cat.
const CAT=TEST_PETS.maleCat.name,MOTHER=TEST_PETS.femaleCat.name;
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const actor=alloc(0x4b68),info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88)),raw=alloc(396),values=nativePetzInfoTraits(raw);
 info.field9b0.field0=raw;info.field12d10=100;info.field12d14=100;for(const t of values){t.field0={address:0x5a95bc};t.field4=60;t.field1c=1;}
 actor.execution={field0:{address:0x5b88c0},field3694:3000,field39a8:0,field4b64:info,field4bd0:0,field4900:-1,field3080:{},field3e44:60};actor.fudgers={'0xed0':{},'0xe18':{}};
 const descriptors=[{field0:3000,field2:new TextEncoder().encode(CAT+'\0')}],manager={actors:[actor],actorCount:1},events=[],world={nextUnixTime:()=>200000,averagePetLnz:()=>events.push('blend'),reloadPetBallzGeometry:()=>events.push('geometry'),adjustPetLnzGeometry:()=>events.push('appearance')},api=createBrowserCheatPets(world,{pets:{descriptorRows:()=>descriptors},manager});
 return{heap,alloc,actor,info,values,manager,descriptors,world,events,api,id:()=>api.snapshot()[0].id};
}
test('live adopted selection excludes hosts/read-only/absent descriptors and rejects stale identity',()=>{
 const f=fixture(),id=f.id();f.manager.actors.push({execution:{field3694:10,get field4b64(){throw Error('not a pet');}}});f.manager.actorCount=2;assert.equal(f.api.snapshot()[0].name,CAT);
 for(const change of[()=>f.actor.execution.field3694=1024,()=>{f.actor.execution.field3694=3000;f.actor.execution.field39a8=512;},()=>{f.actor.execution.field39a8=0;f.descriptors.length=0;}]){change();assert.deepEqual(f.api.snapshot(),[]);assert.throws(()=>f.api.apply({action:'heal',petId:id}),/currently out/);}
 const g=fixture(),old=g.id();g.actor.execution.field4b64=prepareNativePetzInfoStorage(g.heap,g.alloc(0x5bc88));g.actor.execution.field4b64.field9b0.field0=g.info.field9b0.field0;assert.notEqual(g.id(),old);assert.throws(()=>g.api.apply({action:'heal',petId:old}),/currently out/);
});
test('File Manager sees the current live pet token and excludes pets protected from Neglect',()=>{
 const f=fixture();
 assert.deepEqual(f.api.owned(),[{id:3000,out:true,petId:f.id(),canNeglect:true}]);
 f.info.flag5bbb2=1;
 assert.equal(f.api.owned()[0].canNeglect,false);
 f.info.flag5bbb2=0;
 const state=f.heap.bytes(f.info,0x5bc6c,4);
 new DataView(state.buffer,state.byteOffset,4).setInt32(0,2,true);
 assert.equal(f.api.owned()[0].canNeglect,false);
});
test('needs and heal use actual shared native setters while retaining other traits and owners',()=>{
 const f=fixture(),before=f.heap.diagnostics();f.values[0].field1c=3;f.values[0].fieldc=1;f.values[0].field10=50;f.world.nextMilliseconds=()=>0;
 f.api.apply({action:'satisfy-needs',petId:f.id()});assert.deepEqual(f.values.map(x=>x.field4),[100,50,60,0,0,60,0,60,60]);assert.equal(f.values[0].field28,15,'native sinusoidal phase setter ran');
 f.values[3].field4=40;f.values[5].field4=30;f.api.apply({action:'heal',petId:f.id()});assert.equal(f.values[3].field4,0,'sickness is biorhythm 3');assert.equal(f.values[5].field4,30,'fleas stay');assert.deepEqual(f.heap.diagnostics(),before);
});
test('growth applies native geometry and caches it only after successful rebuild',()=>{
 const f=fixture();assert.deepEqual([f.api.snapshot()[0].ageMin,f.api.snapshot()[0].ageMax],[6,100]);
 f.api.apply({action:'set-age',petId:f.id(),value:6});assert.equal(f.values[8].field4,6);assert.equal(f.actor.execution.field3e44,6);
 f.events.length=0;f.api.apply({action:'set-age',petId:f.id(),value:100});assert.equal(f.values[8].field4,100);assert.equal(f.actor.execution.field3e44,100);assert.deepEqual(f.events,['blend','geometry','appearance']);
 f.world.reloadPetBallzGeometry=()=>{throw Error('geometry failure');};assert.throws(()=>f.api.apply({action:'set-age',petId:f.id(),value:12}),/geometry failure/);assert.equal(f.actor.execution.field3e44,100,'ordinary next update can retry rebuild');
});
test('growth rejects newborn and invalid units and dependent/pregnant owners before any mutation',()=>{
 const f=fixture();for(const value of[-1,0,5,101,NaN,Infinity,'12',1.5,undefined])assert.throws(()=>f.api.apply({action:'set-age',petId:f.id(),value}),/whole number from 6 to 100/);
 for(const flag of['flag5bbb2','field5bb90']){f.info[flag]=flag==='field5bb90'?f.alloc(4):1;assert.equal(f.api.snapshot()[0].canSetAge,false);assert.throws(()=>f.api.apply({action:'set-age',petId:f.id(),value:12}),/cannot be changed/);f.info[flag]=0;}
 assert.equal(f.values[8].field4,60);assert.deepEqual(f.events,[]);
});
test('finish existing pregnancy changes only due timestamp and leaves litter/genomes/phase for native delivery',()=>{
 const f=fixture();f.info.flag5bbb0=1;f.info.field5bb90=f.alloc(16);f.info.field5bb94=f.alloc(16);f.info.field5bb8c=2;f.info.field5bba0=f.alloc(16);f.info.field5bba4=f.alloc(16);f.info.field5bb98=199000;
 const before=f.heap.bytes(f.info).slice(),owners=f.heap.diagnostics();assert.equal(f.api.snapshot()[0].canFinishPregnancy,true);assert.match(f.api.apply({action:'finish-pregnancy',petId:f.id()}).message,/Resume/);assert.equal(f.info.field5bb98,27200);assert.equal(f.actor.execution.field4bd0,0);
 const after=f.heap.bytes(f.info).slice();before.fill(0,0x5bb98,0x5bb9c);after.fill(0,0x5bb98,0x5bb9c);assert.deepEqual(after,before);assert.deepEqual(f.heap.diagnostics(),owners);
 f.actor.execution.field4bd0=1;assert.equal(f.api.snapshot()[0].canFinishPregnancy,false);assert.throws(()=>f.api.apply({action:'finish-pregnancy',petId:f.id()}),/complete unborn/);
});
test('nonpregnant or incomplete pregnancy cannot manufacture unborn owners',()=>{
 const f=fixture();for(const setup of[()=>{},()=>{f.info.field5bb90=f.alloc(4);f.info.flag5bbb0=1;f.info.field5bb8c=1;}]){setup();const before=f.heap.bytes(f.info).slice();assert.equal(f.api.snapshot()[0].canFinishPregnancy,false);assert.throws(()=>f.api.apply({action:'finish-pregnancy',petId:f.id()}),/complete unborn/);assert.deepEqual(Uint8Array.from(f.heap.bytes(f.info)),before);}
 assert.throws(()=>f.api.apply({action:'unknown',petId:f.id()}),/Unknown/);
});

test('actual small Alpo and Sprite allocations never access pet-only projections',()=>{const f=fixture();for(const[kind,size]of[['alpo',0x3c6c],['sprite',0x1d8]]){const actor=createNativeActorStorage(f.heap,f.alloc(size),kind);if(kind==='alpo')actor.execution.field3694=100;f.manager.actors.unshift(actor);f.manager.actorCount++;}assert.equal(f.api.snapshot().length,1);f.api.apply({action:'heal',petId:f.id()});assert.equal(f.values[3].field4,0);});
test('grow up writes growth through the native setter, leaves geometry to the next update and stops a dependent at independence',()=>{
 const f=fixture();assert.deepEqual([f.api.snapshot()[0].stage,f.api.snapshot()[0].growUp],['Adult',[]]);assert.throws(()=>f.api.apply({action:'grow-up',petId:f.id(),value:30}),/already an adult/);
 f.descriptors.push({field0:3001,field2:new TextEncoder().encode(MOTHER+'\0')});f.values[8].field4=0;f.info.flag5bbb2=1;f.actor.execution.field4902=3001;
 const row=f.api.snapshot()[0];assert.deepEqual([row.stage,row.mother,row.canSetAge],['Newborn',MOTHER,false]);assert.deepEqual(row.growUp.map(t=>t.value),[6,12],'a dependent grows only to the Juvenile age of 4db210');
 assert.throws(()=>f.api.apply({action:'set-age',petId:f.id(),value:12}),/cannot be changed for a dependent youngster.*Use Grow up/);
 for(const value of[0,30,7])assert.throws(()=>f.api.apply({action:'grow-up',petId:f.id(),value}),/later age stage/);assert.equal(f.values[8].field4,0);
 assert.match(f.api.apply({action:'grow-up',petId:f.id(),value:6}).message,/now an infant \(growth 6\)/);assert.equal(f.values[8].field4,6);
 assert.match(f.api.apply({action:'grow-up',petId:f.id(),value:12}).message,new RegExp(`independent \\(growth 12\\).*${MOTHER}'s family next comes out.*Save Petz`));
 assert.deepEqual([f.values[8].field4,f.info.flag5bbb2,f.actor.execution.field3e44,f.events],[12,1,60,[]],'growth only: dependency, cached growth and geometry stay for the game');
 assert.deepEqual(f.api.snapshot()[0].growUp.map(t=>t.value),[12],'at 12 a dependent can still be made independent');
 assert.match(f.api.apply({action:'grow-up',petId:f.id(),value:12}).message,new RegExp(`${MOTHER}'s family next comes out`),'without the game\'s pet storage the family comes out later');assert.equal(f.values[8].field4,12);
 assert.throws(()=>f.api.apply({action:'grow-up',petId:f.id(),value:30}),/later age stage/);
 f.info.flag5bbb2=0;assert.deepEqual(f.api.snapshot()[0].growUp.map(t=>t.value),[30]);assert.match(f.api.apply({action:'grow-up',petId:f.id(),value:30}).message,/now an adult \(growth 30\)/);assert.equal(f.values[8].field4,30);
});


test('swap sex changes both current identity bytes, preserves spay and historical ancestry, and allows settled phase -1',()=>{
 const f=fixture(),own=createNativePetIdentityInfo(f.world).constructAncestry(f.alloc(52),0,1);own.field0={flag31:1};own.field4={flag31:0};f.info.field5bbb4=own;f.info.flag5bbb0=0;f.info.flag5bbb1=1;f.actor.execution.field4bd0=-1;
 assert.equal(f.api.snapshot()[0].canSwapSex,true);assert.match(f.api.apply({action:'swap-sex',petId:f.id()}).message,/Save Petz/);
 assert.deepEqual([f.info.flag5bbb0,own.flag31,f.info.flag5bbb1,own.field0.flag31,own.field4.flag31],[1,1,1,1,0]);
 f.api.apply({action:'swap-sex',petId:f.id()});assert.deepEqual([f.info.flag5bbb0,own.flag31],[0,0]);
});
test('reproductive cheats refuse dependent, raising, delivery and incomplete pregnancy without writes',()=>{
 for(const change of[f=>f.info.flag5bbb2=1,f=>f.actor.execution.field4900=3001,f=>f.actor.execution.field4bd0=1,f=>f.info.field5bc10=f.alloc(4),f=>f.info.field5bb90=f.alloc(4)]){
  const f=fixture();f.info.field5bbb4={flag31:0};change(f);const before=f.heap.bytes(f.info).slice();assert.equal(f.api.snapshot()[0].canSwapSex,false);assert.equal(f.api.snapshot()[0].canStopPregnancy,false);
  for(const action of['swap-sex','stop-pregnancy'])assert.throws(()=>f.api.apply({action,petId:f.id()}));assert.deepEqual(Uint8Array.from(f.heap.bytes(f.info)),Uint8Array.from(before));
 }
});

test('reproductive edits refuse current/requested mating and every queued mate without altering goals',()=>{
 for(const change of[f=>f.actor.stateMachine={field4:72,field8:0},f=>f.actor.stateMachine={field4:0,field8:72},f=>f.actor.execution.field3d50={field14:Array.from({length:10},(_,i)=>({field4:i===9?56:0}))},f=>f.actor.execution.field3d50={field14:[{field4:0,field40:{field4:52}}]}]){
  const f=fixture();f.info.field5bbb4={flag31:0};change(f);assert.equal(f.api.snapshot()[0].canSwapSex,false);assert.throws(()=>f.api.apply({action:'swap-sex',petId:f.id()}),/active mating/);
 }
});
test('swap clears only definite courtship stages in own and live/Case reciprocal rows, retaining all base and early social pairs',()=>{for(const inCase of[true,false]){
 const f=fixture(),own=createNativePetIdentityInfo(f.world).constructAncestry(f.alloc(52),0,1);f.info.field5bbb4=own;f.heap.bytes(own,28,16).fill(7);
 const other=prepareNativePetzInfoStorage(f.heap,f.alloc(0x5bc88)),registry=f.alloc(16);f.heap.writePointer(registry,12,other);f.world.global66aa10=registry;f.world.global66aa04=1;
 if(!inCase){other.field9b0.field0=f.info.field9b0.field0;const peer=f.alloc(0x4b68);peer.execution={...f.actor.execution,field3694:3001,field4b64:other};f.manager.actors.push(peer);f.manager.actorCount++;f.descriptors.push({field0:3001,field2:new TextEncoder().encode('Peer\0')});f.world.global66aa04=0;}
 function rows(info,reciprocal){const matrix=f.alloc(72),raw=f.alloc(6*36);info.field5bb7c=matrix;f.heap.writePointer(matrix,60,raw);new DataView(matrix.buffer,matrix.byteOffset,72).setInt32(64,6,true);for(let i=0;i<6;i++){const r=f.heap.bytes(raw,i*36,36),d=new DataView(r.buffer,r.byteOffset,36);r.subarray(0,16).fill(reciprocal&&i===5?9:7);d.setInt32(16,1,true);d.setInt32(20,82,true);d.setInt32(24,2,true);d.setInt32(28,i===5?4:i,true);r[32]=1;}return raw;}
 const a=rows(f.info,false),b=rows(other,true),before=[Uint8Array.from(a),Uint8Array.from(b)];f.api.apply({action:'swap-sex',petId:f.id()});
 assert.deepEqual(Array.from({length:6},(_,i)=>a[i*36+32]),[1,1,1,0,0,0]);assert.deepEqual(Array.from({length:6},(_,i)=>b[i*36+32]),[1,1,1,0,0,1]);
 for(const [raw,copy]of[[a,before[0]],[b,before[1]]]){const actual=Uint8Array.from(raw);for(let i=0;i<6;i++)actual[i*36+32]=copy[i*36+32];assert.deepEqual(actual,copy);}
}});

// What a pet cheat did and why it did not are sentences of the catalog (browser-cheat-options.js): the English one, and
// its record, which the window says in its own words. The pet's name is a value, as the game has it.
test('a pet cheat says what it did and why it did not in sentences of the catalog, with the pet\'s name as given',async()=>{
 const f=fixture(),name=CAT+' <b>{value}</b>';f.descriptors[0].field2=new TextEncoder().encode(name+'\0');
 const healed=f.api.apply({action:'heal',petId:f.id()});
 assert.equal(healed.message,`${name}'s sickness has been cleared. Use File > Save Petz to keep the change.`);
 assert.deepEqual(healed.said,{message:{key:'cheats.result.keep',values:{result:{key:'cheats.result.healed',values:{name}}}}});
 assert.equal(browserCheatText(healed.said.message,createBrowserI18n({messages:{'cheats.result.healed':'Cured: {name}.'}})),`Cured: ${name}. Use File > Save Petz to keep the change.`);
 const fleas=f.api.apply({action:'set-need',petId:f.id(),need:5,value:3});
 assert.equal(fleas.message,`${name}'s fleas is now 3. Use File > Save Petz to keep the change.`);assert.equal(fleas.said.message.values.result.key,'cheats.result.need.fleas');
 assert.throws(()=>f.api.apply({action:'grow-up',petId:f.id(),value:30}),error=>{assert.equal(error.name,'BrowserCheatRefusal');assert.equal(error.message,`${name} is already an adult.`);assert.deepEqual(error.said,{message:{key:'cheats.refusal.alreadyAdult',values:{name}}});return true;});
 assert.throws(()=>f.api.apply({action:'heal',petId:'stale'}),error=>error.message==='Choose a pet that is currently out in the game.'&&error.said.message.key==='cheats.refusal.notOut');
 // The neglect cheats (browser-cheat-neglect.js) without the game's pet storage.
 await assert.rejects(f.api.apply({action:'reset-neglect',petId:f.id()}),error=>error.message==='These cheats need the game\'s pet storage, which is not available.'&&error.said.message.key==='cheats.refusal.neglectNoStorage');
});

test('idle selected pet refuses a peer-only queued Plan52 targeting it',()=>{
 const f=fixture();f.info.field5bbb4={flag31:0};const other=prepareNativePetzInfoStorage(f.heap,f.alloc(0x5bc88));other.field9b0.field0=f.info.field9b0.field0;
 const peer=f.alloc(0x4b68);peer.execution={...f.actor.execution,field3694:3001,field4b64:other,field3d50:{field14:[{field4:0,field40:{field4:52,field24:f.actor}}]}};
 f.manager.actors.push(peer);f.manager.actorCount++;f.descriptors.push({field0:3001,field2:new TextEncoder().encode('Peer\0')});
 const row=f.api.snapshot().find(r=>r.name===CAT);assert.equal(row.canSwapSex,false);assert.throws(()=>f.api.apply({action:'swap-sex',petId:row.id}),/active mating/);assert.equal(other.field5bb90,null);assert.equal(f.info.flag5bbb0,0);
 peer.execution.field3d50.field14[0].field40.field24=null;assert.equal(f.api.snapshot().find(r=>r.name===CAT).canSwapSex,true);
});
