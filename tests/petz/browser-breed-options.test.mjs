import test from 'node:test';
import assert from 'node:assert/strict';
import {BROWSER_BREED_LIMITS,BROWSER_BREED_SEXES,browserBreedLitters,browserBreedSexes,browserBreedMother,createBrowserBreedOptions} from '../../web/petz/browser-breed-options.js';
import {createBrowserBreedTool,trimNativeAncestry} from '../../web/petz/browser-breed-tool.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativeAncestryParentAdoption} from '../../web/petz/native-ancestry-parent-adoption.js';
import {createNativePetzInfoOwnedDestruction} from '../../web/petz/native-petz-info-owned-destruction.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {TEST_PETS} from './test-pets.js';
// The pets are named by role (tests/petz/test-pets.js): the breeding pair, a young male cat, a female dog and a second
// female cat (a young one here).
const {maleCat:{name:MALE},femaleCat:{name:FEMALE},youngMaleCat:{name:YOUNG},femaleDog:{name:DOG},secondFemaleCat:{name:YOUNG_FEMALE}}=TEST_PETS;
// Tools > Breed without the game's assets: the litters and sexes of one press, the mother rule, the window's
// service, and the tool's refusals, which come before any native call. Kids made by the game's own routines, and
// parents that are put away, are in browser-breed-tool-original.test.mjs.

test('one press is litters of four and a rest; a sex choice is all one sex or an even split with the odd kid left to the game',()=>{
 assert.deepEqual([1,4,5,8,10].map(browserBreedLitters),[[1],[4],[4,1],[4,4],[4,4,2]]);
 assert.deepEqual(browserBreedSexes(3,null),[null,null,null]);assert.deepEqual(browserBreedSexes(3,'male'),[0,0,0]);assert.deepEqual(browserBreedSexes(2,'female'),[1,1]);
 assert.deepEqual(browserBreedSexes(4,'half'),[1,0,1,0]);assert.deepEqual(browserBreedSexes(5,'half'),[1,0,1,0,null]);assert.deepEqual(browserBreedSexes(1,'half'),[null]);
 assert.deepEqual(BROWSER_BREED_LIMITS,{count:[1,10],age:[12,100],generations:[0,20]});assert.deepEqual(BROWSER_BREED_SEXES,['male','female','half']);
});
test('the mother is the female when exactly one is female, otherwise the first chosen',()=>{
 const him={female:false},her={female:true},other={female:true},brother={female:false};
 assert.equal(browserBreedMother(him,her),her);assert.equal(browserBreedMother(her,him),her);assert.equal(browserBreedMother(her,other),her);assert.equal(browserBreedMother(other,her),other);assert.equal(browserBreedMother(him,brother),him);assert.equal(browserBreedMother(brother,him),brother);
});

function service({state={state:'initialized',phase:2},busy=false,allowed=true,breed=async request=>({made:[],mother:'M',father:'F',stopped:null,request})}={}){
 const f={state,busy,allowed,calls:[],held:0};
 f.api=createBrowserBreedOptions({runtimeSnapshot:()=>f.state,isBusy:()=>f.busy,allowed:()=>f.allowed,run:async operation=>{f.held++;try{return await operation();}finally{f.held--;}},
  tool:{snapshot:()=>({pets:[{id:'a',name:'A',species:'cat',female:false,age:40,pregnant:false,raisingLitter:false}],room:{most:2,free:1}}),breed:request=>{f.calls.push(request);assert.equal(f.held,1,'inside the exclusive boundary');return breed(request);}}});
 return f;
}
const pair={firstId:'a',secondId:'b',count:1};
test('the service gives the pets out and the room, runs a request at the boundary and returns the result as data',async()=>{
 const f=service(),first=await f.api.snapshot();assert.deepEqual(first,{ready:true,pets:[{id:'a',name:'A',species:'cat',female:false,age:40,pregnant:false,raisingLitter:false}],room:{most:2,free:1}});
 const request={...pair,count:5,age:30,sex:'half',tree:2,destination:'room'},pending=f.api.apply(request);request.count=9;const state=await pending;
 assert.deepEqual(f.calls,[{firstId:'a',secondId:'b',count:5,age:30,sex:'half',tree:2,destination:'room'}],'a copy of the request as it was sent');assert.equal(state.ready,true);assert.equal(state.result.mother,'M');assert.equal(state.pets.length,1);
 await f.api.apply(pair);assert.deepEqual(f.calls[1],{firstId:'a',secondId:'b',count:1,age:null,sex:null,tree:null,destination:'case'},'unticked options are null and the kids are put away');
 await f.api.apply({...pair,tree:'none'});assert.equal(f.calls[2].tree,'none');
});
test('a refusal travels as a code with its values; another error is thrown; a game that is busy or not running is said so',async()=>{
 const refused=service({breed:async()=>{throw Object.assign(Error('Breed: pregnant'),{breedCode:'pregnant',breedArgs:{name:FEMALE}});}});
 const state=await refused.api.apply(pair);assert.deepEqual(state.refused,{code:'pregnant',args:{name:FEMALE}});assert.equal(state.result,undefined);assert.equal(state.ready,true);
 await assert.rejects(service({breed:async()=>{throw Error('native failure');}}).api.apply(pair),/native failure/);
 const idle=service({state:{state:'initialized',phase:1}});assert.deepEqual(await idle.api.snapshot(),{ready:false,pets:[],room:{most:0,free:0}});assert.deepEqual((await idle.api.apply(pair)).refused,{code:'start',args:{}});assert.deepEqual(idle.calls,[]);
 const busy=service({busy:true});assert.deepEqual(await busy.api.apply(pair),{ready:false,busy:true,pets:[],room:{most:0,free:0}});assert.deepEqual(await busy.api.snapshot(),{ready:false,busy:true,pets:[],room:{most:0,free:0}});assert.deepEqual(busy.calls,[]);
 const off=service({allowed:false});await assert.rejects(off.api.apply(pair),/disabled/);await assert.rejects(off.api.snapshot(),/disabled/);
 // One operation at a time: a second request while the first holds the boundary is answered busy.
 let release;const slow=service({breed:()=>new Promise(resolve=>{release=()=>resolve({made:[],mother:'M',father:'F',stopped:null});})}),running=slow.api.apply(pair);await new Promise(resolve=>setImmediate(resolve));
 assert.equal((await slow.api.apply(pair)).busy,true);release();assert.equal((await running).ready,true);assert.equal(slow.calls.length,1);
});
test('a malformed request never reaches the tool',()=>{
 const f=service();
 for(const request of [null,[],{},{firstId:'a',count:1},{...pair,firstId:''},{...pair,secondId:7},{...pair,count:0},{...pair,count:11},{...pair,count:2.5},{...pair,count:'3'},{...pair,age:11},{...pair,age:101},{...pair,age:'20'},{...pair,sex:'both'},{...pair,sex:1},{...pair,tree:-1},{...pair,tree:21},{...pair,tree:'all'},{...pair,destination:'yard'},{...pair,litterSize:2}])assert.throws(()=>f.api.apply(request),TypeError,JSON.stringify(request));
 assert.deepEqual(f.calls,[]);
 for(const options of [{},{run:()=>{}},{runtimeSnapshot:()=>({}),run:()=>{},tool:{snapshot(){}}}])assert.throws(()=>createBrowserBreedOptions(options),TypeError);
});

// Family trees of AncestryInfo records made by the port's own constructor and AdoptMother / AdoptFather (4ef0b0, 4ef140).
function trees(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},identity=createNativePetIdentityInfo(world),adoption=createNativeAncestryParentAdoption(world);
 const leaf=name=>{const r=identity.constructAncestry(world.allocateNativePetConstruction(52),0,0);identity.setAncestryName(r,name);return r;};
 const full=(depth,name='kid')=>{const r=leaf(name);if(depth>1){adoption.adoptMother(r,full(depth-1,name+'m'));adoption.adoptFather(r,full(depth-1,name+'f'));}return r;};
 const shape=r=>r===null?null:[r.field2c,shape(r.field0),shape(r.field4)],freed=r=>{try{heap.bytes(r);return false;}catch{return true;}};
 const destroy=r=>{createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(r);world.freeNativePetConstruction(r);};
 return{heap,world,adoption,leaf,full,shape,freed,destroy};
}
test('a trimmed family tree keeps the chosen generations, destroys the records above them and counts the generations again as the game does',()=>{
 const f=trees(),baseline=f.heap.diagnostics(),kid=f.full(4),whole=f.shape(kid);
 assert.deepEqual(whole,[4,[3,[2,[1,null,null],[1,null,null]],[2,[1,null,null],[1,null,null]]],[3,[2,[1,null,null],[1,null,null]],[2,[1,null,null],[1,null,null]]]]);
 // Parents and two generations above them: the whole tree of this kid, so nothing changes.
 assert.equal(trimNativeAncestry(f.world,kid,3),4);assert.deepEqual(f.shape(kid),whole);
 // Parents and one generation above them: the great-grandparents go.
 const great=[kid.field0.field0.field0,kid.field0.field0.field4,kid.field4.field4.field0,kid.field4.field4.field4],grand=[kid.field0.field0,kid.field0.field4,kid.field4.field0,kid.field4.field4];
 assert.equal(trimNativeAncestry(f.world,kid,2),3);assert.deepEqual(f.shape(kid),[3,[2,[1,null,null],[1,null,null]],[2,[1,null,null],[1,null,null]]]);assert.deepEqual(great.map(f.freed),[true,true,true,true]);assert.deepEqual(grand.map(f.freed),[false,false,false,false]);
 // The parents only.
 const parents=[kid.field0,kid.field4];assert.equal(trimNativeAncestry(f.world,kid,1),2);assert.deepEqual(f.shape(kid),[2,[1,null,null],[1,null,null]]);assert.deepEqual(grand.map(f.freed),[true,true,true,true]);assert.deepEqual(parents.map(f.freed),[false,false]);
 // None: a record without parents, as an adopted pet's.
 assert.equal(trimNativeAncestry(f.world,kid,0),1);assert.deepEqual(f.shape(kid),[1,null,null]);assert.deepEqual(parents.map(f.freed),[true,true]);assert.equal(trimNativeAncestry(f.world,kid,0),1);
 f.destroy(kid);assert.deepEqual(f.heap.diagnostics(),baseline,'every record and its strings are released');
 // A lopsided tree: a mother with two generations above her and a father with none.
 const other=f.leaf('kid');f.adoption.adoptMother(other,f.full(3,'m'));f.adoption.adoptFather(other,f.leaf('f'));assert.equal(other.field2c,4);
 assert.equal(trimNativeAncestry(f.world,other,2),3);assert.deepEqual(f.shape(other),[3,[2,[1,null,null],[1,null,null]],[1,null,null]]);
 // The count the game's own adoption gives the same shape.
 const same=f.leaf('kid');f.adoption.adoptMother(same,f.full(2,'m'));f.adoption.adoptFather(same,f.leaf('f'));assert.deepEqual(f.shape(same),f.shape(other));
 f.destroy(other);f.destroy(same);assert.deepEqual(f.heap.diagnostics(),baseline);
});

// PetzInfo storage with the fields the pet list reads, as browser-cheat-pets-more.test.mjs builds it.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const f={heap,alloc,descriptors:[],manager:{actors:[],actorCount:0},world:{nextUnixTime:()=>200000},drives:0};
 f.cheats=createBrowserCheatPets(f.world,{pets:{descriptorRows:()=>f.descriptors},manager:f.manager});f.tool=createBrowserBreedTool(f.world,{live:f.cheats.live,drive:()=>{f.drives++;return 1;}});return f;
}
function addPet(f,{id,name,female,age=60,table=0x5b88c0}){
 const actor=f.alloc(0x4b68),info=prepareNativePetzInfoStorage(f.heap,f.alloc(0x5bc88)),raw=f.alloc(396),values=nativePetzInfoTraits(raw);
 info.field9b0.field0=raw;for(const t of values){t.field0={address:0x5a95bc};t.field4=60;t.field1c=1;}values[8].field4=age;info.flag5bbb0=female?1:0;
 actor.execution={field0:{address:table},field3694:id,field39a8:0,field4b64:info,field4bd0:0,field4900:-1,field3080:{},field3e44:age};
 f.descriptors.push({field0:id,field2:new TextEncoder().encode(name+'\0')});f.manager.actors.push(actor);f.manager.actorCount++;
 return{actor,info,id:()=>f.cheats.snapshot().find(r=>r.name===name).id};
}
const code=expected=>error=>{assert.equal(error.breedCode,expected);return true;};
test('the tool lists the pets that are out and refuses, before any native call: no storage, a parent that left, one pet twice, two kinds, a mother who is pregnant or raising a litter',async()=>{
 const f=fixture(),male=addPet(f,{id:3000,name:MALE,female:false}),young=addPet(f,{id:3001,name:YOUNG,female:false,age:12}),dog=addPet(f,{id:3002,name:DOG,female:true,table:0x5b92d8}),female=addPet(f,{id:3003,name:FEMALE,female:true}),youngFemale=addPet(f,{id:3004,name:YOUNG_FEMALE,female:true,age:3});
 assert.deepEqual(f.tool.snapshot(),{pets:[[MALE,'cat',false,60],[YOUNG,'cat',false,12],[DOG,'dog',true,60],[FEMALE,'cat',true,60],[YOUNG_FEMALE,'cat',true,3]].map(([name,species,female,age],i)=>({id:f.cheats.snapshot()[i].id,name,species,female,age,pregnant:false,raisingLitter:false,away:false})),room:{most:0,free:0}});
 const before=[male,young,dog,female,youngFemale].map(pet=>Uint8Array.from(f.heap.bytes(pet.info))),ask=(firstId,secondId)=>f.tool.breed({firstId,secondId,count:1});
 await assert.rejects(createBrowserBreedTool(f.world,{live:f.cheats.live}).breed({firstId:male.id(),secondId:female.id(),count:1}),code('storage'));
 await assert.rejects(ask(male.id(),'stale'),code('gone'));await assert.rejects(ask('stale',male.id()),code('gone'));
 await assert.rejects(ask(male.id(),male.id()),code('same'));
 await assert.rejects(ask(male.id(),dog.id()),code('kind'));await assert.rejects(ask(dog.id(),female.id()),code('kind'));
 // The female is the mother whichever is chosen first; of two females the first.
 female.info.field5bb90=f.alloc(4);
 for(const [first,second]of [[male,female],[female,male],[female,youngFemale]])await assert.rejects(ask(first.id(),second.id()),error=>{assert.equal(error.breedCode,'pregnant');assert.deepEqual(error.breedArgs,{name:FEMALE});return true;});
 female.info.field5bb90=0;female.actor.execution.field4900=3009;
 await assert.rejects(ask(young.id(),female.id()),error=>{assert.equal(error.breedCode,'litter');assert.deepEqual(error.breedArgs,{name:FEMALE});return true;});
 female.actor.execution.field4900=-1;
 assert.equal(f.drives,0);assert.deepEqual([male,young,dog,female,youngFemale].map(pet=>Uint8Array.from(f.heap.bytes(pet.info))),before,'a refusal changes no pet');
});
test('same-sex, young and spayed pairs are not refused: they reach the game\'s own Mate',async()=>{
 const f=fixture(),male=addPet(f,{id:3000,name:MALE,female:false}),young=addPet(f,{id:3001,name:YOUNG,female:false,age:12}),female=addPet(f,{id:3003,name:FEMALE,female:true}),youngFemale=addPet(f,{id:3004,name:YOUNG_FEMALE,female:true,age:3});
 male.info.flag5bbb1=1;youngFemale.info.field5bb90=f.alloc(4);
 // This fixture has no native stack for Mate (57f1b0): reaching it is the proof that the tool's own checks passed.
 for(const [first,second]of [[male,young],[young,male],[male,female],[female,youngFemale]])await assert.rejects(f.tool.breed({firstId:first.id(),secondId:second.id(),count:1}),error=>{assert.equal(error.breedCode,undefined);assert.match(error.message,/Native pet mating requires/);return true;});
 assert.equal(f.drives,0);
});
