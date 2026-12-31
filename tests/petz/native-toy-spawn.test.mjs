import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeToySpawn} from '../../web/petz/native-toy-spawn.js';
import {createNativePlanSwitchSprite} from '../../web/petz/native-plan-switch-sprite.js';
import {createNativePetStateAction} from '../../web/petz/native-pet-state-action.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';

const property=(toy,index)=>toy.execution[`field${(0x3ac4+index*4).toString(16)}`];

test('Fish Bone, Hair Ball, Stick, Driftwood, Tug Toy and the standard balls spawn by \\Resource\\Toyz path, complete InitToy and balance module references',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell})=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource'});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 // Pets spawn Fish Bone, Hair Ball (States 1/12) and Stick (switchSprite) with their breed module's registerStartupProvider Proxy world.
 const registry=createNativeDownloadRegistry(world,heap),toySpawner=createNativeToySpawn(world,heap),petSpawner=createNativeToySpawn(new Proxy(world,{get:(target,name,receiver)=>Reflect.get(target,name,receiver)}),heap);
 for(const module of toys.modules.filter(m=>['Toyz/Fish Bone.toy','Toyz/Hair Ball.toy','Toyz/Stick.toy','Toyz/Driftwood.toy','Toyz/Tug Toy.toy','Toyz/Tennis Ball.toy','Toyz/Jingle Ball.toy','Toyz/Soccer Ball.toy','Toyz/Rubber Duo Ball.toy','Toyz/Red And Yellow Circus Ball.toy','Toyz/Striped Circus Ball.toy'].includes(m.container))){
  const path=`\\Resource\\${module.container.replaceAll('/','\\')}`,library=libraries.clone(createBorrowedNativeResourceLibrary([module]));
  registry.getToyLoadInfo(module,path,library);
  const spawner=['Toyz/Fish Bone.toy','Toyz/Hair Ball.toy','Toyz/Stick.toy'].includes(module.container)?petSpawner:toySpawner;
  const before=platform.diagnostics().outstandingModules,toy=spawner.spawn(path),s=toy.execution,table=s.field0;
  assert.equal(table.module,module);assert.equal(platform.diagnostics().outstandingModules,before+1);
  const samples=[],random=world.nextRandom;world.nextRandom=(...args)=>{const value=random.apply(world,args);samples.push(value);return value;};
  try{spawner.toyVirtual(toy,table,0x2d8,1,0);}finally{world.nextRandom=random;automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));automatic.length=0;}
  if(module.container==='Toyz/Fish Bone.toy'){
   // Sprite_Bone layout; Init3D loads the module's own BONE_F1 LnZ, BHD/BDT and script.
   assert.equal(nativeStarterToyKind(table),'bone');assert.ok(s.field3c9c);assert.ok(s.field3080);assert.ok(s.field339c>0);
   assert.equal(property(toy,7),11);assert.ok(property(toy,8)>=40&&property(toy,8)<=50);
   assert.equal(spawner.toyVirtual(toy,table,0x18c,8),property(toy,8));
  }else if(nativeStarterToyKind(table)==='stick'){
   // Sprite_Stic: mouth ball0, +3c6c 6; Stick Init3D takes Rez STIC, Driftwood its own STIC_D1.
   // Init3D draws rand first (Purp.bmp texture LnZ); the seven +2e4 draws come last.
   assert.deepEqual([s.field3c68,s.field3c6c],[0,6]);assert.ok(s.field3c9c);assert.ok(s.field3080);const rolls=samples.slice(-7);
   assert.deepEqual([2,6,7,10,22].map(i=>property(toy,i)),[29,9,12,40,30]);
   assert.deepEqual([8,9,11,19,20,26,34].map(i=>property(toy,i)),[55,55,90,90,75,75,55].map((base,i)=>((rolls[i]>>2)%11)+base));
  }else if(nativeStarterToyKind(table)==='tug'){
   // Sprite_Tugs: Edible tail rewritten to mouth ball13, +3c6c 16, 3c74 100; Init3D takes Rez TUGS.
   assert.deepEqual([s.field3c68,s.field3c6c,s.field3c74,s.field3c78,s.field3c8c,s.flag2d38],[13,16,100,-64,64,1]);assert.ok(s.field3c9c);assert.ok(s.field3080);
   const rolls=samples.slice(-7);assert.deepEqual([2,6,7].map(i=>property(toy,i)),[35,2,9]);
   assert.deepEqual([8,9,10,11,19,20,26].map(i=>property(toy,i)),[[55,11],[55,11],[28,5],[90,11],[75,11],[90,11],[55,11]].map(([base,divisor],i)=>((rolls[i]>>2)%divisor)+base));
  }else if(module.container!=='Toyz/Hair Ball.toy'){
   // Sprite_Ball layout; each module's +2e4 sets adjectives 2/6/7, then one draw per row
   // (Rubber Duo adds Star's adjective10 chance tail: one draw, or two above 4).
   const [six,seven,draws]={'Toyz/Tennis Ball.toy':[4,9,10],'Toyz/Jingle Ball.toy':[0,13,8],'Toyz/Soccer Ball.toy':[0,9,10],'Toyz/Rubber Duo Ball.toy':[6,9,10],'Toyz/Red And Yellow Circus Ball.toy':[2,8,9],'Toyz/Striped Circus Ball.toy':[5,8,9]}[module.container];
   assert.equal(nativeAdoptionBallKind(table),'star');assert.deepEqual([property(toy,2),property(toy,6),property(toy,7)],[1,six,seven]);
   assert.equal(samples.length,draws+(module.container==='Toyz/Rubber Duo Ball.toy'&&(samples[9]>>2)%100>4?1:0));
  }else{
   // Sprite_Ball layout with Hair Ball's own +2e4 rows: adjective7 17 is what State1/12 count.
   assert.equal(nativeAdoptionBallKind(table),'star');assert.equal(samples.length,10);
   assert.deepEqual([property(toy,2),property(toy,6),property(toy,7)],[1,9,17]);
   assert.deepEqual([8,9,10,11,12,23,24,25,26,35].map(i=>property(toy,i)),[[35,11],[15,11],[4,5],[55,11],[15,11],[35,11],[55,11],[75,11],[15,11],[50,11]].map(([base,divisor],i)=>((samples[i]>>2)%divisor)+base));
  }
  assert.equal(s.field3c60.field110,1);assert.equal(toys.diagnostics().outstandingLoads,0);
  // Deleting the toy queues its library module; FreeLibrary waits for the unload queue flush.
  const queue={field0:world.allocateNativePetConstruction(0),field4:0,field8:0};world.getNativeResourceLibraryModuleQueue=()=>queue;
  spawner.toyVirtual(toy,table,0,1);
  assert.equal(platform.diagnostics().outstandingModules,before+1);assert.equal(queue.field4,1);
  createNativeModuleUnloading(world).flush();
  assert.equal(platform.diagnostics().outstandingModules,before,'retiring the spawned toy releases its module library');
 }
}));

function stubToy(table={address:0x7001}){return{field130:{field4:0},execution:{field0:table}};}
test('modules the port cannot construct stay an explicit spawn boundary',()=>{
 const spawner=createNativeToySpawn({});
 for(const name of ['Bone','Fish Bone','Hair Ball','Rubber Star Ball','Yarn Ball','Milk Bottle','Stick','Driftwood','Tug Toy','Tennis Ball','Beach Ball','Green Flying Disk','Chewy Sneaker','Scarecrow Ragdoll','Unicorn','Catz Plush','Dogz Plush','Parrot Plush'])assert.equal(spawner.spawnable(`\\Resource\\Toyz\\${name}.toy`),true);
 for(const name of ['Haunted Box','Music Box'])assert.equal(spawner.spawnable(`\\Resource\\Toyz\\${name}.toy`),false);
 assert.throws(()=>spawner.spawn('\\Resource\\Toyz\\Haunted Box.toy'),/spawnUnknownNativeToy/);
 const seen=[],hooked=createNativeToySpawn({spawnUnknownNativeToy:path=>{seen.push(path);return null;}});
 assert.equal(hooked.spawn('\\Resource\\Toyz\\Haunted Box.toy'),null);assert.deepEqual(seen,['\\Resource\\Toyz\\Haunted Box.toy']);
 assert.throws(()=>createNativeToySpawn({}).toyVirtual(stubToy(),{address:0x7001},0x2d8,1,0),/invokeUnknownNativeSpawnedToyVirtual/);
});

function switchFixture(adjective8=40){
 const events=[],toy=stubToy(),pet={execution:{field0:{address:0x5b88c0}}},world={
  loadNativeHostToyDownload:(type,path,selector)=>{events.push(['load',type,path,selector]);return toy;},castNativeHostToyDownload:(value,from,to)=>{events.push(['cast',from,to]);return value;},
  invokeNativeSpawnedToyVirtual:(a,_t,slot,...args)=>{events.push(['toy',slot,...args.map(x=>x===pet?'pet':x)]);return slot===0x18c?adjective8:0;},
  addNativeSpawnedToyToCurrent4cdec0:(_m,a,index)=>events.push(['area',a===toy,index]),
  invokeNativeSwitchSpritePlanVirtual:(a,_t,slot,...args)=>{events.push(['pet',slot,...args.map(x=>x===toy?'toy':x)]);return slot===0xe8?77:0;},
 };
 return{events,toy,pet,world,plan:createNativePlanSwitchSprite(world)};
}
test('switchSprite descriptor+10 spawns Bone, inits it, adds it to the area and attaches it to mouth ball3',()=>{
 const f=switchFixture();
 assert.equal(f.plan.descriptorVirtual({field18:0},0x10,f.pet),f.toy);
 assert.deepEqual(f.events,[['load',2,'\\Resource\\Toyz\\Bone.toy',0],['cast','XDownload','ToySprite'],['toy',0x2d8,1,0],['toy',0x18c,8],['area',true,-1],['pet',0xe8,3],['pet',0x394,'toy',77,0,-1,0,1,0],['toy',0x274,'pet']]);
});
test('switchSprite descriptor+10 deletes an adjective8 100 toy and spawns Stick when +18 is 29',()=>{
 const f=switchFixture(100);
 assert.equal(f.plan.descriptorVirtual({field18:0},0x10,f.pet),0);
 assert.deepEqual(f.events.slice(2),[['toy',0x2d8,1,0],['toy',0x18c,8],['toy',0,1]]);
 const g=switchFixture();assert.equal(g.plan.descriptorVirtual({field18:0x1d},0x10,g.pet),g.toy);assert.deepEqual(g.events.slice(0,3),[['load',2,'\\Resource\\Toyz\\Stick.toy',0],['cast','XDownload','ToySprite'],['toy',0x2d8,1,0]]);
});

function hairFixture({state=12,existing=0,trait=0,rolls=[0]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[],toy=stubToy(),cursor=stubToy({address:0x7002});
 s.field0={address:0x5b88c0};s.field4b30=411;s.field3068=1<<3;
 const goal={field40:{field8:constructNativeSpriteReference({})}};s.field3d50={field0:{address:0x5bf1ec},field14:[goal]};
 const sprites=Array.from({length:existing},()=>stubToy()),storage=world.allocateNativePetConstruction(Math.max(4,existing*4));sprites.forEach((sprite,i)=>{heap.pointerWords(storage)[i]=sprite;});
 world.global66a820={field110:storage,field114:existing};world.global66a338=cursor;world.global66a810={};
 const heads=new Map();world.resolveReferenceLinkHead=t=>{if(!heads.has(t)){const h={};h.field4=h;h.field8=h;heads.set(t,h);}return heads.get(t);};
 world.invokeNativeAdjectivePredicateActorVirtual=(_a,_t,slot,index)=>slot===0x68?0:index===7?17:0;
 const queue=[...rolls];world.nextRandom=()=>{events.push(['rand']);return queue.length?queue.shift():0;};
 world.loadNativeHostToyDownload=(type,path,selector)=>{events.push(['load',type,path,selector]);return toy;};world.castNativeHostToyDownload=value=>value;
 world.addNativeSpawnedToyToCurrent4cdec0=(_m,a)=>events.push(['area',a===toy]);
 world.invokeNativePetActionStateVirtual=(a,_t,slot,...args)=>{
  if(a===toy){events.push(['toy',slot,...args.filter(x=>typeof x!=='object')]);return 0;}
  if(slot===0x4a0){args[0].field0=0;return 0;}
  if(slot===0x414){events.push(['414',args[1]]);return trait;}
  if(slot===0xe8)return 3;if(slot===0xf8){args[0].field0=30;args[0].field4=40;return args[0];}if(slot===0x374)return 0x40;
  return 0;
 };
 const api=createNativePetStateAction(world);
 return{heap,world,actor,s,events,toy,cursor,goal,run:()=>state===12?api.execute12(actor,0,0):api.execute(actor,0,0)};
}
test('a queued hairball action in the Test Pen takes the no-toy path in either state',()=>{
 for(const state of [1,12]){
  const f=hairFixture({state,trait:5});
  f.world.nativeAssetTrial=true;
  f.run();
  assert.equal(f.events.some(e=>e[0]==='load'),false);
  assert.equal(f.goal.field40.field8.fieldc,f.cursor);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const fish=hairFixture({state:1,trait:100});
 fish.world.nativeAssetTrial=true;
 fish.run();
 assert.equal(fish.goal.field40.field8.fieldc,fish.toy);
});
test('State12 Hair Ball event3 spawns a Hair Ball at the mouth, tosses it and retargets the goal without an area add',()=>{
 const f=hairFixture({existing:2,trait:5,rolls:[0]});f.run();
 // 490880: angle0x40 moves x by -sin*10/256 (-10) and y by cos*10/256 (0).
 assert.deepEqual(f.events,[['load',2,'\\Resource\\Toyz\\Hair Ball.toy',0],['toy',0x2d8,1,0],['toy',0x38,30,40],['toy',0x298,-10,0],['414',11],['rand']]);
 assert.equal(f.goal.field40.field8.fieldc,f.toy);assert.equal(f.s.flag3ed5,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('three Hair Balls already present retarget the goal to the cursor; State1 adds a spawned Fish Bone to the area',()=>{
 const full=hairFixture({existing:3,trait:0});full.run();
 assert.equal(full.events.some(e=>e[0]==='load'),false);assert.equal(full.goal.field40.field8.fieldc,full.cursor);assert.equal(full.s.flag3ed5,0);
 const one=hairFixture({state:1,trait:100,rolls:[0,200]});one.run();
 assert.deepEqual(one.events.filter(e=>e[0]!=='toy'),[['414',11],['rand'],['load',2,'\\Resource\\Toyz\\Fish Bone.toy',0],['area',true],['414',11],['rand']]);
 assert.equal(one.goal.field40.field8.fieldc,one.toy);assert.equal(one.s.flag3ed5,0);assert.equal(one.heap.stackDiagnostics().frames,0);
});
