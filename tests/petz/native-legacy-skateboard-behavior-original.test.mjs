import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
// Candidate-only inventory: run with PYTHONPATH=tests/petz/fixtures/legacy-skateboard-candidate.
register('./fixtures/legacy-skateboard-candidate/loader.mjs',import.meta.url);
register('./native-legacy-skateboard-move-observer-loader.mjs',import.meta.url);
const {runSavedPetWorldOriginal}=await import('./native-saved-pet-world-runner.js');
const {BUILT_PETS}=await import('./native-built-pet-fixture.js');
const {createNativeFamilyRoomToyResourcesFromPayload}=await import('../../web/petz/native-family-room-toy-resources.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeFamilyRoomToyModulePlatform}=await import('../../web/petz/native-starter-toy-module-platform.js');
const {createNativeDownloadRegistry}=await import('../../web/petz/native-download-registry.js');
const {createBorrowedNativeResourceLibrary}=await import('../../web/petz/native-resource-library.js');
const {createNativeHostToyInitialization}=await import('../../web/petz/native-host-toy-initialization.js');
const {getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry}=await import('../../web/petz/native-behavior-registry.js');
const {createNativeLegacySkateboardBehavior}=await import('../../web/petz/native-legacy-skateboard-behavior.js');
const {createNativePetGoalDispatch}=await import('../../web/petz/native-pet-goal-dispatch.js');
const {createNativePetStateDispatch}=await import('../../web/petz/native-pet-state-dispatch.js');
const {createNativePetDestruction}=await import('../../web/petz/native-pet-destruction.js');
const {createNativePetRestoredAdmission}=await import('../../web/petz/native-pet-restored-admission.js');
const {createNativePetState}=await import('../../web/petz/native-pet-state.js');
const {createNativeWorldUpdate}=await import('../../web/petz/native-world-update.js');
const {createNativeActorRemoval}=await import('../../web/petz/native-actor-removal.js');
const {createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js');
const {createNativeApplicationSplashCrt}=await import('../../web/petz/native-application-splash-crt.js');
const ansi=s=>new TextEncoder().encode(s+'\0'),text=b=>new TextDecoder().decode(b).split('\0')[0];
const appSource=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
// Inherited resource fixture keeps its established 0xa5 scratch bindings.
// Only a genuinely absent callback receives its exact production expression, over production's own allocator.
const {allocateNativeAutomaticBytes}=await import('../../web/shared/native-runtime-memory.js');
assert.ok(appSource.includes('automaticBytes=allocateNativeAutomaticBytes'));
const stacks=[...appSource.matchAll(/world\.(getNative\w+StackBytes)=((?:\([^)]*\)|\w+)=>automaticBytes\(\w+\))/g)].map(m=>({name:m[1],expression:m[2],callback:Function('automaticBytes','return ('+m[2]+');')(allocateNativeAutomaticBytes)}));
for(const name of ['getNativeSkateboardStackBytes','getNativeLegacySkateboardBehaviorStackBytes'])assert.ok(stacks.some(row=>row.name===name),'exact production '+name);
assert.equal(stacks.find(row=>row.name==='getNativeSkateboardStackBytes').callback.length,2);assert.equal(stacks.find(row=>row.name==='getNativeLegacySkateboardBehaviorStackBytes').callback.length,1);
// Explicitly selected custom goal, plan and riding state on the built test
// pets; the board's own update then rolls it. No natural goal-selection claim.
for(const species of['cats','dogs'])test('selected original Skateboard behavior '+species,{skip:process.env.PETZ_GAME_DIR?false:'Set PETZ_GAME_DIR for original evidence'},async context=>{
 const requiredContext={skip:reason=>assert.fail('Original resource fixture must not skip: '+reason)};
 const primary=species==='cats'?{primaryPet:BUILT_PETS.maleCat}:{primaryPet:BUILT_PETS.maleDog};
 await runSavedPetWorldOriginal(false,requiredContext,{...primary,familyMode:2,tickCount:55,afterLiveTicks:async({world,heap,actor:pet,provider,libraries,source,area,shell})=>{
  const before=heap.stackDiagnostics();for(const binding of stacks)world[binding.name]??=binding.callback;
  world.getNativeSkateboardStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeLegacySkateboardBehaviorStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeHostToyInitializationScratch=(_a,n)=>new Uint8Array(n);world.getNativeStarterToyAssetsScratch=(_a,n)=>new Uint8Array(n);world.getNativeHostToyLimit??=()=>-1;world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;
  const family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap),platform=createNativeFamilyRoomToyModulePlatform({provider:family,factory,resourceRoot:text(shell.field38)+'\\Resource'});
  for(const name of['loadLibraryA','loadLibraryExA']){const old=world[name];world[name]=(path,...args)=>platform.handlesPath(path)?platform.hostServices[name](path,...args):old.call(world,path,...args);}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const old=world[name];world[name]=(module,...args)=>platform.owns(module)?platform.hostServices[name](module,...args):old.call(world,module,...args);}
  world.castNativeHostToyDownload=(value,...args)=>factory.castDownload(value,...args);
  const module=family.modules.find(m=>m.container==='Toyz/Skateboard.toy');if(!module){assert.fail('Original Skateboard resource payload must be present');}
  const registry=createNativeDownloadRegistry(world,heap),path=ansi('\\Resource\\Toyz\\Skateboard.toy');factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
  const board=createNativeHostToyInitialization(world).initialize(area,ansi('Skateboard'),0,{field0:320,field4:400});assert.ok(board);const s=pet.execution,bs=board.execution,state=getNativeActionRegistry(world).field0[bs.field3c6c],plan=getNativePlanRegistry(world).field0[bs.field3c68],goal=getNativeGoalRegistry(world).field0.find(d=>d?.field0?.module===module);assert.ok(goal&&plan);assert.equal(state.field10,0x7001);assert.equal(goal.field28,0x7001);
  const film=bs.field3c24;assert.ok(film.field114);assert.equal(text(bs.field3c24.field10??new Uint8Array(1)).length>=0,true);
  const calls=[],nativeWorld=new Proxy(world,{get(target,name){if(name==='invokeNativeLegacySkateboardBehaviorVirtual'||name==='isNativeLegacySkateboardCued')return undefined;return Reflect.get(target,name,target);}}),native=createNativeLegacySkateboardBehavior(nativeWorld);
  // The kick's speed is the game's own draw: 10 to 19, or 20 to 29 when the rider faces the board's way. Move takes 2
  // off before its viewport test and stops the board below 10, so a kick of 10 or 11 stops the board at its first
  // Move, before that test. The pet rides again through the same selected goal, plan and cue until a kick reaches
  // the test, at most five rides.
  const update=createNativeWorldUpdate(shell,world),boardOwner=heap.owner(board),rides=[];let token,speed,rolled,moveRows=[];
  for(let ride=0;ride<5&&!moveRows.length;ride++){
   world.invokeNativeLegacySkateboardBehaviorVirtual=(a,t,slot,...args)=>{calls.push([a===pet?'pet':a===board?'board':'other',slot]);return native.invoke(a,t,slot,...args);};
   const oldState=pet.stateMachine.field4,oldTarget=s.field4b1c,oldApproach=s.field4ba0.fieldc;token={field34:0,field134:0,field14:board};createNativeLegacySkateboardBehavior(world).executeGoal(goal,pet,token);assert.equal(token.field44,bs.field3c68);
   const selectedPlan={field4:bs.field3c68,field34:1,field38:4,field14:board,field4c:0};createNativePetGoalDispatch(world).dispatchPlan(pet,selectedPlan);
   assert.equal(s.field4b1c,board);assert.equal(s.field4ba0.fieldc,board);for(const slot of[0x84,0x90,0x8b8])assert.ok(calls.some(([who,x])=>who==='pet'&&x===slot),slot.toString(16));
   // Selected riding cue: the actual registered state kicks the actual board.
   const point={field0:0,field4:0};world.invokeNativeLegacySkateboardBehaviorVirtual=(a,t,slot,...args)=>{calls.push([a===pet?'pet':a===board?'board':'other',slot]);if(a===pet&&slot===0x318)return Object.assign(args[0],{field0:s.field3cc4,field4:s.field3cc8});if(a===pet&&slot===0x4a0){args[0].field0=0;return 0;}return native.invoke(a,t,slot,...args);};world.isNativeLegacySkateboardCued=(_a,n)=>n===0?1:0;void point;
   calls.length=0;createNativePetStateDispatch(world).dispatch(pet,{field4:bs.field3c6c},0,0);delete world.isNativeLegacySkateboardCued;
   const bytes=heap.bytes(board),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);speed=data.getFloat64(0x3bd0,true);assert.ok(speed>=10&&speed<30,String(speed));assert.equal(data.getFloat64(0x3bd8,true),Math.PI*(bs.flag3c8c?0.95:0.05));assert.equal(bs.flag3669,0);assert.ok(calls.some(([who,x])=>who==='board'&&x===0x2a4));assert.equal(s.flag4b6c,1);
   createNativePetState(pet,world).newState(oldState);const links=createNativeReferenceLink(world);links.assign(s.field4b10,oldTarget);links.assign(s.field4ba0,oldApproach);delete world.invokeNativeLegacySkateboardBehaviorVirtual;
   // The board's own Host update rolls it with its original deceleration.
   moveRows=[];globalThis.__skateMoveProbe={
    before(a,w,r,viewport,velocity){assert.equal(a,board);assert.equal(heap.owner(a),boardOwner);assert.equal(viewport,shell.field2ac);const row={rect:[r.field0,r.field4,r.field8,r.fieldc],viewport:[viewport.left,viewport.top,viewport.right,viewport.bottom],speed:velocity,returned:false,completed:false};moveRows.push(row);return row;},
    returned(row){assert.ok(row);row.returned=true;},completed(row){assert.ok(row);row.completed=true;}
   };
   rolled=0;let last=speed;for(let i=0;i<40&&data.getFloat64(0x3bd0,true)>=10;i++){update.update();const now=data.getFloat64(0x3bd0,true);if(now<last)rolled++;last=now;}
   assert.ok(rolled>0,'board rolled');delete globalThis.__skateMoveProbe;
   rides.push({kickSpeed:speed,rolledUpdates:rolled,moves:moveRows.length});
   if(!moveRows.length)assert.ok(speed<12,'only a kick below 12 stops the board before the viewport test');
  }
  context.diagnostic(JSON.stringify({species,rides}));
  assert.ok(moveRows.length,'actual original Move reached its viewport test');
  let inside=0;for(const row of moveRows){assert.ok(row.completed,'original Move completed');const[l,t,r,b]=row.rect,[vl,vt,vr,vb]=row.viewport;assert.ok([l,t,r,b,vl,vt,vr,vb,row.speed].every(Number.isFinite));const outside=r<vl||l>vr;assert.equal(row.returned,outside,'original strict outside-return branch');if(!outside)inside++;}
  assert.ok(inside,'at least one original inside Move without outside return');
  context.diagnostic(JSON.stringify({species,moveRows}));
  createNativeActorRemoval(world).invoke(board,board.execution.field0,0x6c,1);for(let i=0;i<5;i++){try{heap.bytes(board);}catch{break;}update.update();}assert.throws(()=>heap.bytes(board),/freed/);assert.deepEqual(heap.stackDiagnostics(),before);
  if(species==='dogs'){const petTable=s.field0;world.invokeNativeWorldAdmissionVirtual=(a,t,slot,...args)=>{assert.equal(t,petTable);if(slot===0)return createNativePetDestruction(world).deletePet(a,args[0]);if(slot===0x468)return world.initializeNativeBreedNormal(a,...args);if(slot===0x91c)return createNativePetRestoredAdmission(world).invoke(a,t,slot,...args);assert.fail('Unexpected Scottie admission slot '+slot.toString(16));};}
  context.diagnostic(JSON.stringify({species,selected:true,goalPlan:token.field44,stateCode:state.field10,kickSpeed:speed,rolledUpdates:rolled,petVirtuals:[...new Set(calls.filter(x=>x[0]==='pet').map(x=>x[1]))],boardRetired:true}));
 }});
});
