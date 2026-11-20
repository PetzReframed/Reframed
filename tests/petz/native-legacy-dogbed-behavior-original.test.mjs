import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeLegacyDogbedBehavior} from '../../web/petz/native-legacy-dogbed-behavior.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeActorRemoval} from '../../web/petz/native-actor-removal.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
const ansi=s=>new TextEncoder().encode(s+'\0'),text=b=>new TextDecoder().decode(b).split('\0')[0];
const stacks=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
// Explicitly selected custom goal/plan on an authentic saved pet. Native virtual
// callbacks and transitions run unchanged; no natural goal-selection claim.
for(const species of['cats','dogs'])test('selected original Dogbed behavior '+species,async context=>{
 const primary=species==='cats'?{}:{primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`};
 await runSavedPetWorldOriginal(false,context,{...primary,familyMode:2,tickCount:55,afterLiveTicks:async({world,heap,actor:pet,provider,libraries,source,area,shell})=>{
  const before=heap.stackDiagnostics();for(const name of stacks)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  world.getNativeDogbedStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeLegacyDogbedBehaviorStackBytes=n=>new Uint8Array(n).fill(0xa5);// Match production scratch providers: each native callee owns and retires these bytes.
  world.getNativeHostToyInitializationScratch=(_a,n)=>new Uint8Array(n);world.getNativeStarterToyAssetsScratch=(_a,n)=>new Uint8Array(n);world.getNativeHostToyLimit??=()=>-1;world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;
  const family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap),platform=createNativeFamilyRoomToyModulePlatform({provider:family,factory,resourceRoot:text(shell.field38)+'\\Resource'});
  for(const name of['loadLibraryA','loadLibraryExA']){const old=world[name];world[name]=(path,...args)=>platform.handlesPath(path)?platform.hostServices[name](path,...args):old.call(world,path,...args);}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const old=world[name];world[name]=(module,...args)=>platform.owns(module)?platform.hostServices[name](module,...args):old.call(world,module,...args);}
  world.castNativeHostToyDownload=(value,...args)=>factory.castDownload(value,...args);
  const module=family.modules.find(m=>m.container==='Toyz/Dogbed.toy');assert.ok(module);const registry=createNativeDownloadRegistry(world,heap),path=ansi('\\Resource\\Toyz\\Dogbed.toy');factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
  const bed=createNativeHostToyInitialization(world).initialize(area,ansi('Dogbed'),0,{field0:320,field4:400});assert.ok(bed);const s=pet.execution,bs=bed.execution,state=getNativeActionRegistry(world).field0[bs.field3c6c],plan=getNativePlanRegistry(world).field0[bs.field3c68],goal=getNativeGoalRegistry(world).field0.find(d=>d?.field0?.module===module);assert.ok(goal);assert.equal(state.field10,0x7000);
  const calls=[],nativeWorld=new Proxy(world,{get(target,name){if(name==='invokeNativeLegacyDogbedBehaviorVirtual')return undefined;return Reflect.get(target,name,target);}}),native=createNativeLegacyDogbedBehavior(nativeWorld);
  world.invokeNativeLegacyDogbedBehaviorVirtual=(a,t,slot,...args)=>{calls.push([a===pet?'pet':'toy',slot]);return native.invoke(a,t,slot,...args);};
  const oldState=pet.stateMachine.field4,oldTarget=s.field4b1c,oldApproach=s.field4ba0.fieldc,token={field34:0,field134:0,field14:bed};createNativeLegacyDogbedBehavior(world).executeGoal(goal,pet,token);assert.equal(token.field44,bs.field3c68);
  const selectedPlan={field4:bs.field3c68,field34:1,field38:4,field14:bed,field4c:0};createNativePetGoalDispatch(world).dispatchPlan(pet,selectedPlan);
  assert.equal(s.field4b1c,bed);assert.equal(s.field4ba0.fieldc,bed);assert.ok(calls.some(([who,slot])=>who==='pet'&&slot===0x84));assert.ok(calls.some(([who,slot])=>who==='pet'&&slot===0x90));assert.ok(calls.some(([who,slot])=>who==='pet'&&slot===0x8b8));
  createNativePetState(pet,world).newState(oldState);const links=createNativeReferenceLink(world);links.assign(s.field4b10,oldTarget);links.assign(s.field4ba0,oldApproach);delete world.invokeNativeLegacyDogbedBehaviorVirtual;
  createNativeActorRemoval(world).invoke(bed,bed.execution.field0,0x6c,1);const update=createNativeWorldUpdate(shell,world);for(let i=0;i<5;i++){try{heap.bytes(bed);}catch{break;}update.update();}assert.throws(()=>heap.bytes(bed),/freed/);assert.deepEqual(heap.stackDiagnostics(),before);
  // The reused preview fixture deliberately retries a failed admission. Its
  // built-in deleting route is B+W-only; delegate the same original operations
  // for this actual Scottie table, including the deliberate failure teardown.
  if(species==='dogs'){const petTable=s.field0;world.invokeNativeWorldAdmissionVirtual=(a,t,slot,...args)=>{assert.equal(t,petTable);if(slot===0)return createNativePetDestruction(world).deletePet(a,args[0]);if(slot===0x468)return world.initializeNativeBreedNormal(a,...args);if(slot===0x91c)return createNativePetRestoredAdmission(world).invoke(a,t,slot,...args);assert.fail('Unexpected Scottie admission slot '+slot.toString(16));};}
  context.diagnostic(JSON.stringify({species,selected:true,goalPlan:token.field44,stateCode:state.field10,petVirtuals:calls.filter(x=>x[0]==='pet').map(x=>x[1]),bedRetired:true}));
 }});
});
