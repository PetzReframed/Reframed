import {NATIVE_SPECIAL_AREA_TABLES} from '../../web/petz/native-special-area-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteTreatBox,NATIVE_SPRITE_TREAT_BOX_MODULES,isNativeTreatFilmstripTable,isNativeTreatBoxModuleSlot} from '../../web/petz/native-sprite-treat-box.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeAlpoDropTargets} from '../../web/petz/native-alpo-drop-targets.js';
import {createNativePetGoalTargetPredicate} from '../../web/petz/native-pet-goal-target-predicate.js';
import {createNativePetTricks} from '../../web/petz/native-pet-tricks.js';
import {createNativePetEatFood} from '../../web/petz/native-pet-eat-food.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// Sprite_TBox 4a28b0..4a4f50 and Sprite_Trea 4a4870..4a49fb over the eleven treat
// box modules, with hooked rand. Expected values are written out from the
// original module and EXE bodies.
const row=container=>inventory.find(r=>r.container===container);
const adj=(actor,i)=>actor.execution[`field${(0x3ac4+4*i).toString(16)}`];
function fixture({draws=[0]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),rolls=[...draws],used=[],shell={flag2c:0,flag2d:1,field30:1,field2f8:-1,field2fc:-1};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},
  nextRandom:()=>{const value=rolls.length>1?rolls.shift():rolls[0];used.push(value);return value;}};
 // The factory zero-fills its allocation before GetSprite's constructor runs.
 const make=(container,treat=false)=>{const r=row(container),size=treat?(container==='Toyz/Candy Hearts.toy'?0x3c7c:0x3c74):0x3c84,raw=world.allocateNativePetConstruction(size);heap.bytes(raw).fill(0);return createNativeFamilyRoomToyConstruction(world).construct(raw,{container:r.container,sha256:r.sha256},treat);};
 return{heap,world,shell,rolls,used,make};
}
test('all eleven treat box modules construct Sprite_TBox and their Sprite_Trea with module tables and constructor state',()=>{
 assert.deepEqual(NATIVE_SPRITE_TREAT_BOX_MODULES,['Beef Treat Box','Bone Treat Box','Candy Hearts','Chicken Treat Box','Cotton Candy Treat Box','Fish Treat Box','Healthy Treat Box','Olive Treat Dish','Popcorn Treat Box','Bacon Treat Box','Spider Snacks Box'].map(n=>`Toyz/${n}.toy`));
 const layout={'Toyz/Cotton Candy Treat Box.toy':[0x3880,0x352c],'Toyz/Popcorn Treat Box.toy':[0x3880,0x352c],'Toyz/Bacon Treat Box.toy':[0x3880,0x352c],'Toyz/Spider Snacks Box.toy':[0x3880,0x352c],'Toyz/Olive Treat Dish.toy':[0x3888,0x3534]};
 for(const container of NATIVE_SPRITE_TREAT_BOX_MODULES){
  const f=fixture(),box=f.make(container),s=box.execution,[root,treatRoot]=layout[container]??[0x3870,0x351c];
  assert.equal(nativeFamilyRoomToyKind(s.field0),'tbox');assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'tbox');assert.equal(s.field0.rva,root);
  assert.equal(s.field3c78.field4,s.field3c78);assert.equal(s.field130.field4,0x3c78-0x130);
  for(const n of [0x365c,0x365d,0x365e,0x3660])assert.equal(s[`flag${n.toString(16)}`],1);assert.equal(s.field366c,5);
  assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[0,0,0,0]);
  const treat=f.make(container,true),t=treat.execution,head=container==='Toyz/Candy Hearts.toy'?0x3c70:0x3c68;
  assert.equal(nativeFamilyRoomToyKind(t.field0),'treat');assert.equal(t.field0.rva,treatRoot);assert.equal(t[`field${head.toString(16)}`].field4,t[`field${head.toString(16)}`]);
  assert.deepEqual([t.flag365e,t.flag3661,t.flag3662,t.flag366a],[1,1,1,0]);assert.notEqual(t.flag365d,1);
  assert.deepEqual(f.used,[]);
 }
});
test('module +2e4 writes box and treat adjectives in rand order; Healthy and Candy Hearts differ',()=>{
 const draws=[0,4,8,12,16,20,24];
 let f=fixture({draws:[...draws]}),box=f.make('Toyz/Beef Treat Box.toy'),init=createNativeFamilyRoomToyInitialization(f.world);
 init.invoke(box,box.execution.field0,0x2e4,1,null);
 assert.deepEqual([2,6,7,8,9,10,11,19,26].map(i=>adj(box,i)),[32,9,1,55,56,30,93,19,10]);
 f=fixture({draws:[...draws]});const treat=f.make('Toyz/Beef Treat Box.toy',true);createNativeFamilyRoomToyInitialization(f.world).invoke(treat,treat.execution.field0,0x2e4,1,null);
 assert.deepEqual([2,6,7,8,9,10,11,12,13,23,26].map(i=>adj(treat,i)),[33,9,1,5,6,30,93,100,94,20,21]);assert.equal(f.used.length,7);
 f=fixture();const healthy=f.make('Toyz/Healthy Treat Box.toy'),healthyTreat=f.make('Toyz/Healthy Treat Box.toy',true),i2=createNativeFamilyRoomToyInitialization(f.world);
 i2.invoke(healthy,healthy.execution.field0,0x2e4,1,null);i2.invoke(healthyTreat,healthyTreat.execution.field0,0x2e4,1,null);
 assert.deepEqual([adj(healthy,7),adj(healthyTreat,7),adj(healthyTreat,11)],[28,0,70]);
 for(const [variant,six] of [[0,7],[1,0],[2,4]]){
  f=fixture();const heart=f.make('Toyz/Candy Hearts.toy',true);heart.execution.field3c68=variant;createNativeFamilyRoomToyInitialization(f.world).invoke(heart,heart.execution.field0,0x2e4,1,null);
  assert.deepEqual([2,6,7,13,17].map(i=>adj(heart,i)),[33,six,5,90,5]);
 }
 f=fixture();const popcorn=f.make('Toyz/Popcorn Treat Box.toy',true),before=adj(popcorn,2);createNativeFamilyRoomToyInitialization(f.world).invoke(popcorn,popcorn.execution.field0,0x2e4,0,null);
 assert.equal(adj(popcorn,2),before);assert.deepEqual(f.used,[]);
 createNativeFamilyRoomToyInitialization(f.world).invoke(popcorn,popcorn.execution.field0,0x2e4,1,null);assert.deepEqual([6,7,13].map(i=>adj(popcorn,i)),[0,5,10]);
});
test('treat +2e0 loads one module filmstrip and the banner list; Candy Hearts draws a heart and a banner line',()=>{
 for(const [container,film,banner] of [['Toyz/Beef Treat Box.toy','\\Art\\Sprites\\Toyz\\TBox_B1\\Trea_B1.spr','\\Art\\Sprites\\Toyz\\TBox_B1\\BEvent_Trea_B1.txt'],['Toyz/Cotton Candy Treat Box.toy','\\Art\\Sprites\\Toyz\\TBox_P1\\Trea_C2.spr','\\Art\\Sprites\\Toyz\\TBox_P1\\BEvent_Trea_C2.txt'],['Toyz/Healthy Treat Box.toy','\\Art\\NewDownloads\\Toyz\\TBox_L1\\Trea_L1.spr','\\Art\\NewDownloads\\Toyz\\TBox_L1\\BEvent_Trea_L1.txt'],['Toyz/Candy Hearts.toy','\\Art\\Sprites\\Toyz\\TBox_H1\\Trea_H3.spr','\\Art\\Sprites\\Toyz\\TBox_H1\\BEvent_Trea_H1.txt']]){
  const f=fixture({draws:[8,4*7]}),treat=f.make(container,true),s=treat.execution,seen=[];
  Object.assign(f.world,{constructNativePetz5Filmstrip:raw=>raw,loadNativePetz5Filmstrip:(strip,path)=>seen.push(['film',path]),loadNativeStarterToyBanner:(a,m,t,path,out)=>{seen.push(['banner',path]);s.field3654=12;}});
  createNativeFamilyRoomToyInitialization(f.world).invoke(treat,s.field0,0x2e0);
  assert.deepEqual(seen,[['film',film],['banner',banner]]);assert.ok(isNativeTreatFilmstripTable(s.field3c24.field0));assert.equal(s.field3c24.field8.rva,container==='Toyz/Cotton Candy Treat Box.toy'?0x349c:0x348c);assert.equal(s.field3c24.field112,0);
  if(container==='Toyz/Candy Hearts.toy'){assert.deepEqual([s.field3c68,s.field3c6c],[2,7]);assert.equal(f.used.length,2);}else assert.deepEqual(f.used,[]);
  f.heap.bytes(s.field3c24).fill(0);
 }
});
test('foley: boxes lift with sound 4 or 5 and drop with one of four after the surface sound; Olive Treat Dish only thuds',()=>{
 const f=fixture({draws:[4*7,4*6,4*3]}),box=f.make('Toyz/Fish Treat Box.toy'),played=[],calls=[];f.world.playNativeSpriteTreatBoxSound=(a,out,...args)=>played.push(args);
 const api=createNativeSpriteTreatBox(f.world,(a,t,slot)=>{calls.push(slot);return slot===0x34?{field0:0,field4:0}:undefined;});
 api.foley(box,0,-1);api.foley(box,1,-1);api.foley(box,4,-1);
 assert.deepEqual(played,[[5,0,100,0,0],[2,0,100,0,0],[3,0,100,0,0]]);assert.deepEqual(calls,[0x2ac,0x2ac]);
 const g=fixture({draws:[0]}),dish=g.make('Toyz/Olive Treat Dish.toy'),heard=[];g.world.playNativeSpriteTreatBoxSound=(a,out,...args)=>heard.push(args);g.world.global66a820={field0:{address:1}};
 let cell=1;g.world.invokeNativeAlpoEventSoundAreaVirtual=()=>cell;const olive=createNativeSpriteTreatBox(g.world,(a,t,slot)=>slot===0x34?{field0:0,field4:0}:undefined);
 olive.foley(dish,4,-1);assert.deepEqual(heard,[]);cell=3;olive.foley(dish,1,-1);assert.deepEqual(heard,[[0,0,100,0,0]]);assert.deepEqual(g.used,[]);
 assert.equal(createNativeToyUpdateVirtuals(g.world)(dish,dish.execution.field0,0x1a8),1);
});
test('GetDropTest takes a TBoxable sprite over the inner rectangle or under the cursor, otherwise an Area host answers 1',()=>{
 const f=fixture(),box=f.make('Toyz/Bone Treat Box.toy'),s=box.execution,treat=f.make('Toyz/Bone Treat Box.toy',true),other=f.make('Toyz/Bone Treat Box.toy');
 Object.assign(s,{field3c68:100,field3c6c:200,field3c70:140,field3c74:225,field3b64:null});
 const place=(actor,x,y)=>Object.assign(actor.execution,{field140:x-2,field148:x+2,field144:y-2,field14c:y+2});
 const drop=target=>createNativeAlpoDropTargets(f.world,createNativeToyUpdateVirtuals(f.world)).invoke(box,s.field0,0x1a4,target);
 place(treat,120,210);assert.equal(drop(treat),2);place(treat,10,10);assert.equal(drop(treat),0);
 f.shell.field2f8=139;f.shell.field2fc=224;assert.equal(drop(treat),2);f.shell.field2f8=140;assert.equal(drop(treat),0);
 place(other,120,210);other.execution.flag3662=0;assert.equal(drop(other),0);
});
test('a held Candy Hearts treat publishes its banner line as the shared event banner',()=>{
 const f=fixture(),heart=f.make('Toyz/Candy Hearts.toy',true),s=heart.execution,lines=f.world.allocateNativePetConstruction(3*576);
 f.heap.bytes(lines).forEach((_,i,b)=>{b[i]=Math.floor(i/576)+1;});s.field3650=lines;s.field3654=3;s.field3c6c=2;f.world.global647d28=f.world.allocateNativePetConstruction(576);
 let grabbed=0;const api=createNativeSpriteTreatBox(f.world,(a,t,slot)=>slot===0x1d0?grabbed:undefined);
 api.afterUpdate(heart);assert.equal(f.heap.bytes(f.world.global647d28)[0],0xa5);
 grabbed=1;api.afterUpdate(heart);assert.ok(f.heap.bytes(f.world.global647d28).every(b=>b===3));
 s.field3c6c=3;f.heap.bytes(f.world.global647d28).fill(0);api.afterUpdate(heart);assert.equal(f.heap.bytes(f.world.global647d28)[0],0);
});
test('MoveAlpoInside deletes a treat dropped back in from elsewhere',()=>{
 const f=fixture(),box=f.make('Toyz/Chicken Treat Box.toy'),treat=f.make('Toyz/Chicken Treat Box.toy',true);
 treat.execution.field3acc=33;treat.execution.flag1c8=0;
 assert.equal(createNativeSpriteTreatBox(f.world).moveInside(box,treat,f.world.global66a338),1);assert.equal(treat.execution.flag1c8,1);
});
test('Pet +4d4 eats a treat from its own adjectives: the eat event, and the special blink for a pet whose attitude picks kind1 food',()=>{
 const f=fixture({draws:[0]}),treat=f.make('Toyz/Beef Treat Box.toy',true);createNativeFamilyRoomToyInitialization(f.world).invoke(treat,treat.execution.field0,0x2e4,1,null);
 const seen=[],pet={execution:{field0:{address:0x5b88c0},flag3e35:0}},world={...f.world,global66acf8:'empty',readNativeEatFoodAttitude5303e0:(_p,_i,value)=>{value.field4=1<<4;},invokeNativePetEatFoodVirtual:(a,t,slot,...args)=>{
  if(a===treat)return createNativeToyUpdateVirtuals(f.world)(a,t,slot,...args);
  seen.push([slot,...args.map(x=>x===treat?'treat':x)]);return slot===0x2ec?'personality':undefined;}};
 createNativePetEatFood(world).eat(pet,treat);
 assert.deepEqual(seen,[[0x4d8,'treat'],[0x790,0xa,'treat','empty'],[0x2ec]]);assert.equal(pet.execution.flag3e35,1);
 assert.deepEqual([7,13,16,17].map(i=>adj(treat,i)),[1,90,-1,-1]);
});
test('factory selector 1 builds the treat, GetFilmstrip names both classes, and teardown releases both',()=>{
 const f=fixture(),factory=createNativeFamilyRoomToyFactory(f.world,f.heap),module=row('Toyz/Olive Treat Dish.toy'),library={};
 const info=selector=>{const raw=f.world.allocateNativePetConstruction(0x430);const v=f.heap.bytes(raw);v.fill(0);new DataView(v.buffer,v.byteOffset,v.length).setUint32(0x308,selector,true);return Object.assign(raw,{field308:selector});};
 const sprite=factory.getSprite(module,info(0),library),treat=factory.getSprite(module,info(1),library),aux=factory.getSprite(module,info(2),library);
 assert.equal(nativeFamilyRoomToyKind(sprite.execution.field0),'tbox');assert.equal(nativeFamilyRoomToyKind(treat.execution.field0),'treat');assert.equal(aux.field0.rva,0x34d4);
 assert.equal(factory.castDownload(treat),treat);assert.equal(factory.castDownload(aux),null);
 const deletion=createNativeActorDeletion(f.world);
 for(const actor of [sprite,treat]){const s=actor.execution;s.field4=null;const head=s[nativeFamilyRoomToyKind(s.field0)==='tbox'?'field3c78':'field3c68'],ref=constructNativeSpriteReference({});ref.fieldc=actor;createNativeReferenceLink(f.world).link(ref,head);deletion.invoke(actor,s.field0,0,1);assert.equal(ref.fieldc,null);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
 // The probe stops each load at its first allocation, after the path is built.
 const paths=[];let stack;f.world.getNativeDownloadFilmstripStackBytes=n=>stack=new Uint8Array(n);
 for(const selector of [0,1,2]){f.world.allocateNativePetConstruction=()=>{paths.push(Buffer.from(stack).toString('latin1').split('\0')[0]);throw Error('stop');};assert.throws(()=>factory.invokeExport(module,factory.getProcAddress(module,'GetFilmstrip'),{field308:selector},library),/stop/);}
 // GetFilmstripFromDLL drops the 'Sprite_' prefix, so the auxiliary 'XDownload' becomes 'ad'.
 assert.deepEqual(paths,['\\Art\\Sprites\\Toyz\\TBox_O2\\TBox_O2_Away.spr','\\Art\\Sprites\\Toyz\\Trea_O2\\Trea_O2_Away.spr','\\Art\\Sprites\\Toyz\\ad\\ad_Away.spr']);
});
test('Bacon and Spider Snacks: Beef adjectives, their own art loaders, and grab, drop and removal groups after the module bases',()=>{
 const draws=[0,4,8,12,16,20,24];
 for(const container of ['Toyz/Bacon Treat Box.toy','Toyz/Spider Snacks Box.toy']){
  let f=fixture({draws:[...draws]});const box=f.make(container),treat=f.make(container,true),init=createNativeFamilyRoomToyInitialization(f.world);
  init.invoke(box,box.execution.field0,0x2e4,1,null);assert.deepEqual([2,6,7,8,9,10,11,19,26].map(i=>adj(box,i)),[32,9,1,55,56,30,93,19,10]);
  f.rolls.splice(0,f.rolls.length,...draws);init.invoke(treat,treat.execution.field0,0x2e4,1,null);assert.deepEqual([2,6,7,8,9,10,11,12,13,23,26].map(i=>adj(treat,i)),[33,9,1,5,6,30,93,100,94,20,21]);
  for(const slot of [0x40,0x198,0x19c,0x200]){assert.ok(isNativeTreatBoxModuleSlot(box.execution.field0,slot));assert.ok(isNativeTreatBoxModuleSlot(treat.execution.field0,slot));}
  assert.equal(isNativeTreatBoxModuleSlot(box.execution.field0,0x2e0),container==='Toyz/Bacon Treat Box.toy');assert.equal(isNativeTreatBoxModuleSlot(treat.execution.field0,0x2e0),false);
 }
 const beef=fixture(),plain=beef.make('Toyz/Beef Treat Box.toy');assert.equal(isNativeTreatBoxModuleSlot(plain.execution.field0,0x198),false);
 // Treat +2e0 (Bacon 10001110 also loads a sound list) and Bacon box +2e0 100015f0.
 const art=(container,treat)=>{const f=fixture(),actor=f.make(container,treat),s=actor.execution,seen=[];
  Object.assign(f.world,{constructNativePetz5Filmstrip:raw=>raw,loadNativePetz5Filmstrip:(strip,path)=>seen.push(['film',path,strip===s.field3c24?'3c24':'3c60']),loadNativeStarterToySounds:(a,path)=>seen.push(['sounds',path]),loadNativeStarterToyBanner:(a,m,t,path)=>seen.push(['banner',path])});
  createNativeFamilyRoomToyInitialization(f.world).invoke(actor,s.field0,0x2e0);assert.ok(isNativeTreatFilmstripTable(s.field3c24.field0));assert.equal(s.field3c24.field8.rva,0x349c);return seen;};
 const T='\\Art\\Sprites\\Toyz\\';
 assert.deepEqual(art('Toyz/Bacon Treat Box.toy',true),[['film',`${T}Trea_B2\\Trea_B2.spr`,'3c24'],['sounds',`${T}Trea_B2\\Sounds_Trea_B2.txt`],['banner',`${T}Trea_B2\\BEvent_Trea_B2.txt`]]);
 assert.deepEqual(art('Toyz/Spider Snacks Box.toy',true),[['film',`${T}TBox_S1\\Trea_S1.spr`,'3c24'],['banner',`${T}TBox_S1\\BEvent_Trea_S1.txt`]]);
 assert.deepEqual(art('Toyz/Bacon Treat Box.toy',false),[['film',`${T}TBox_B2\\TBox_B2.spr`,'3c24'],['film',`${T}TBox_B2\\TBox_B2_Away.spr`,'3c60'],['sounds',`${T}TBox_B2\\Sounds_TBox_B2.txt`],['banner',`${T}TBox_B2\\BEvent_TBox_B2.txt`]]);
 // Module +40 recentres the draw rectangle on (x, y) and returns (x, y) itself.
 const f=fixture(),bag=f.make('Toyz/Bacon Treat Box.toy'),b=bag.execution;Object.assign(b,{field140:10,field144:20,field148:31,field14c:41,flag3bcc:0});
 const out={},dirty=[];const api=createNativeSpriteTreatBox(f.world,(a,t,slot,...args)=>{if(slot===0x28)return{field0:b.field140,field4:b.field144,field8:b.field148,fieldc:b.field14c};if(slot===0x4c||slot===0x208)dirty.push(slot);});
 assert.equal(api.invoke(bag,b.field0,0x40,out,100,200),out);assert.deepEqual([out.field0,out.field4],[100,200]);
 assert.deepEqual([b.field140,b.field144,b.field148,b.field14c],[90,190,111,211]);assert.equal(b.flag3bcc,1);assert.deepEqual(dirty,[0x4c]);
 // +198, +19c and +200 replay the module's default groups once the strip animates.
 const g=fixture(),spider=g.make('Toyz/Spider Snacks Box.toy',true),bacon=g.make('Toyz/Bacon Treat Box.toy'),groups=[],events=[];
 for(const actor of [spider,bacon])Object.assign(actor.execution,{flag3666:1,field3c24:{strip:true},field3654:0,field3ac4:0,field3ad8:-1,field3c38:null});
 Object.assign(g.world,{resetNativeToyPickupFilmstrip:(film,v)=>groups.push(`reset${v}`),selectNativeToyPickupFilmstrip:(film,name)=>groups.push(name),notifyNativeToyPickup:(...args)=>events.push(args[0])});
 const playback=createNativeSpriteTreatBox(g.world,(a,t,slot,...args)=>{if(slot===0x18c)return a.execution[`field${(0x3ac4+4*args[0]).toString(16)}`];events.push(slot);});
 playback.invoke(spider,spider.execution.field0,0x198,null);assert.deepEqual(groups.splice(0),['reset1','GrabbedAstill']);assert.deepEqual(events.splice(0),[0x2a8,2,0x1f8]);
 // Bacon's box runs ToySprite's whole pickup (GrabbedA) before its own group.
 playback.invoke(bacon,bacon.execution.field0,0x198,null);assert.deepEqual(groups.splice(0),['reset1','GrabbedA','reset1','BaconTreatsBagGrabbedstill']);assert.deepEqual(events.splice(0),[0x2a8,2,0x1f8,0x1f8]);
 // A slow drop plays the drop sound, then the dropped and resting groups, with no +208.
 playback.invoke(bacon,bacon.execution.field0,0x19c,null,'Named');assert.deepEqual(groups.splice(0),['reset0','BaconTreatsBagDropanim','Named']);assert.deepEqual(events.splice(0),[0x2a8,3]);
 spider.execution.flag3666=0;playback.invoke(spider,spider.execution.field0,0x19c,null,null);assert.deepEqual(groups.splice(0),[]);assert.deepEqual(events.splice(0),[0x2a8,3]);
});


// Original 500980 rejects every Healthy treat (70..80), despite tips 436/885.
test('Healthy treats train without changing their original food adjectives or RNG',()=>{
 for(let value=70;value<=80;value++){
  const f=fixture({draws:[(value-70)*4]}),treat=f.make('Toyz/Healthy Treat Box.toy',true),box=f.make('Toyz/Healthy Treat Box.toy');
  createNativeFamilyRoomToyInitialization(f.world).invoke(treat,treat.execution.field0,0x2e4,1,null);
  const values=Array.from({length:27},(_,i)=>adj(treat,i)),draws=f.used.length;
  const api=createNativePetTricks(f.world,(a,slot,index)=>{assert.equal(slot,0x18c);return adj(a,index);});
  assert.equal(adj(treat,11),value);assert.equal(api.trainable({},treat),1);
  assert.equal(createNativePetGoalTargetPredicate(f.world).invoke({}, {address:0x5b92d8},0x798,treat),1);
  assert.deepEqual(Array.from({length:27},(_,i)=>adj(treat,i)),values);assert.equal(f.used.length,draws);
  // The box and unrelated low-value food do not gain a new training route.
  box.execution.field3af0=value;box.execution.field3af4=100;
  assert.equal(api.trainable({},box),0);
  const beef=f.make('Toyz/Beef Treat Box.toy',true);beef.execution.field3af0=value;beef.execution.field3af4=100;
  assert.equal(api.trainable({},beef),0);
  const forged={execution:{field3acc:33,field3af0:value,field3af4:100,field0:{...treat.execution.field0}}};
  assert.deepEqual([2,11,12].map(i=>adj(forged,i)),[33,value,100]);
  assert.equal(api.trainable({},forged),0,'copied module/table fields are not a canonical treat class');
  treat.execution.field3af4=99;assert.equal(api.trainable({},treat),0);
  treat.execution.field3af4=100;treat.execution.field3acc=5;assert.equal(api.trainable({},treat),0);
 }
});
test('Reframed press fix: outside the Case the Olive, Popcorn and Cotton Candy treat reaches down over the visible treats',()=>{
 // Original FixRects 4a4d50 and the module overrides (Olive 100014a0, Popcorn and Cotton Candy 100014b0) make the inner
 // rectangle 5 or 10 rows high, and the treat takes it as its grab rectangle (+22c), so only the top of the box gives a
 // treat. Reframed extends the treat's grab rectangle to the bottom of the visible treats (Olive 34 rows of its 44,
 // Popcorn and Cotton Candy 25 of 71). The inner rectangle, the treat's position, the Case and other boxes are unchanged.
 const expected={'Toyz/Olive Treat Dish.toy':[5,34,5],'Toyz/Popcorn Treat Box.toy':[10,25,5],'Toyz/Cotton Candy Treat Box.toy':[10,25,5],'Toyz/Beef Treat Box.toy':[25,25,20],'Toyz/Spider Snacks Box.toy':[25,25,20]};
 for(const[container,[inner,press,caseInner]]of Object.entries(expected))for(const inCase of[false,true]){
  const f=fixture(),box=f.make(container),treat=f.make(container,true),caseSprite=f.make('Toyz/Beef Treat Box.toy'),s=box.execution,height=inCase?caseInner:inner;
  Object.assign(f.world,{global66ab54:caseSprite,castNativeHost:(_owner,host)=>host===caseSprite.execution.field3430?caseSprite:null,resolveReferenceLinkHead:(r,o)=>(r.execution??r)[`field${o.toString(16)}`]});
  f.world.global66a810.field4={fieldc:null};
  s.field3b64=inCase?caseSprite.execution.field3430:null;
  Object.assign(s,{field3c68:100,field3c6c:200,field3c70:180,field3c74:200+height});treat.execution.field3acc=33;
  assert.equal(createNativeSpriteTreatBox(f.world).moveInside(box,treat,null),1);
  const t=treat.execution;
  assert.deepEqual([t.field3bb0,t.field3bb4,t.field3bb8,t.field3bbc],[100,200,180,200+(inCase?caseInner:press)],`${container} ${inCase?'in the Case':'outside'}`);
  assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[100,200,180,200+height]);
 }
});
test('FixRects gives the last child the grab rectangle on every call, also when the box has not moved',()=>{
 // 4a4d50 and the module bodies: the unmoved branch (4a4f2e, Olive 10001688, Popcorn 10001698) rejoins before the +22c call.
 for(const[container,bottom]of[['Toyz/Beef Treat Box.toy',225],['Toyz/Olive Treat Dish.toy',234]]){
  const f=fixture(),box=f.make(container),treat=f.make(container,true),caseSprite=f.make('Toyz/Beef Treat Box.toy'),s=box.execution;
  Object.assign(f.world,{global66ab54:caseSprite,castNativeHost:()=>null,resolveReferenceLinkHead:(r,o)=>(r.execution??r)[`field${o.toString(16)}`]});
  f.world.global66a810.field4={fieldc:null};
  Object.assign(s,{field3b64:null,field3c68:100,field3c6c:200,field3c70:180,field3c74:200+(container==='Toyz/Olive Treat Dish.toy'?5:25)});treat.execution.field3acc=33;
  createNativeSpriteTreatBox(f.world).moveInside(box,treat,null);
  const t=treat.execution;Object.assign(t,{field3bb0:0,field3bb4:0,field3bb8:0,field3bbc:0});s.flag3bcc=0;
  createNativeSpriteTreatBox(f.world,(a,table,slot)=>{if(slot===0x68)return 0;throw Error(`unexpected virtual ${slot.toString(16)}`);}).fixRects(box,0);
  assert.deepEqual([t.field3bb0,t.field3bb4,t.field3bb8,t.field3bbc],[100,200,180,bottom],container);
 }
});

test('Chicken Treat Box updates its drop rectangle when placed on the Desktop',()=>{
 const f=fixture(),box=f.make('Toyz/Chicken Treat Box.toy');
 const area=f.world.allocateNativePetConstruction(0xafc);
 area.field0=NATIVE_SPECIAL_AREA_TABLES.transitory;
 box.execution.field3b64=area;
 const caseSprite=f.make('Toyz/Beef Treat Box.toy');
 f.world.global66ab54=caseSprite;
 f.world.resolveReferenceLinkHead=(r,o)=>(r.execution??r)[`field${o.toString(16)}`];
 const rect={field0:100,field4:200,field8:180,fieldc:270};
 createNativeSpriteTreatBox(f.world,(a,table,slot)=>{
  assert.equal(slot,0x28);
  return rect;
 }).fixRects(box,1);
 const s=box.execution;
 assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[100,200,180,225]);
});
