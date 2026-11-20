import {captureFixtureDescriptorOwnership} from './native-fixture-descriptor-retirement.js';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBreedConstruction} from '../../web/petz/native-breed-construction.js';
import {createNativeBreedModulePlatform} from '../../web/petz/native-breed-module-platform.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeSpecialBreedInitialization} from '../../web/petz/native-special-breed-initialization.js';
import {initializeNativeBehaviorRegistries,clearNativeBehaviorRegistries,getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules,retainNativeResourceModule,releaseNativeResourceModule} from '../../web/petz/native-texture-resources.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
test('actual Pig descriptor libraries retain module after actor deletion until native global clear and deferred flush',{skip:!process.env.PETZ_GAME_DIR&&'set PETZ_GAME_DIR to original assets'},async()=>{
 assert.ok(process.env.PETZ_GAME_DIR,'explicit original assets');
 const file=readFileSync(process.env.PETZ_GAME_DIR+'/Resource/Dogz/Pig.dog');assert.equal(sha(file),'be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8');
 const extraction=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Dogz/Pig.dog');print(json.dumps({k:base64.b64encode(p.get('SPR',k)).decode() for k in ['CASEICON_PGF','CASEICON_PGM','ADPTICON_PGF','ADPTICON_PGM']}))"],{encoding:'utf8'});assert.equal(extraction.status,0,extraction.stderr);const resources=Object.fromEntries(Object.entries(JSON.parse(extraction.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 const registry=createNativeResourceModuleRegistry(),[module]=registerNativeResourceModules(registry,[{module:{container:'Dogz/Pig.dog',size:file.length,sha256:sha(file)},resources:[]}]);retainNativeResourceModule(registry,module);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),queue={shutdownFlags:0},exits=[],shell={flag2c:0,flag2d:1,field2c8:null,flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0};
 const world={...heap.hostServices,nativePigsBunnies:true,nextUnixTime:()=>123,nextMilliseconds:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},resolveReferenceLinkHead:(p,n)=>p.execution['field'+n.toString(16)],getNativeResourceLibraryModuleQueue:()=>queue,registerNativeExitHandler:f=>exits.push(f),getNativeBreedInitializationStackBytes:n=>new Uint8Array(n),getNativeFilmstripStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},findResource(owner,name,type){assert.equal(owner,module);assert.equal(type.toUpperCase(),'SPR');const bytes=resources[name.toUpperCase()];assert.ok(bytes,name);return{bytes};},sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){}};
 initializeNativeBehaviorRegistries(world);initializeNativeFilmstripCache(world,heap);const unload=createNativeModuleUnloading(world);unload.initialize();const libraries=createNativeResourceLibrary(world);world.getRawMemoryLibrary=x=>libraries.clone(x);world.getRawMemoryLibraryHandles=x=>libraries.handles(x);world.deleteRawMemoryLibrary=(x,f)=>libraries.deleteLibrary(x,f);
 const factory=await createNativeBreedConstruction(module,file,heap,world);Object.assign(world,factory.hostServices);const platform=createNativeBreedModulePlatform({moduleRegistry:registry,resourceRoot:'C:\\Petz\\Resource',breeds:[{provider:{modules:[module],moduleRegistry:registry},factory}],world});Object.assign(world,platform.hostServices);
 assert.equal(world.loadLibraryA('C:\\Petz\\Resource\\Pigz\\Pig.pig'),module);const library=libraries.constructSmall(libraries.allocateObject(0x1c),module,null),actor=factory.getSprite(new Uint8Array(0x430),library),special=await createNativeSpecialBreedInitialization(module,file,world);special.finishNativeSpecialBreedInitialization(actor,module,0x468);
 const rows=[getNativeGoalRegistry(world),getNativePlanRegistry(world),getNativeActionRegistry(world)].flatMap(v=>v.field0.slice(0,v.field4)).filter(row=>row.field0.module===module);assert.equal(rows.length,7);
 const held=rows.map(row=>({row,library:row.field4,token:heap.token(row.field4)}));for(const r of held){assert.ok(r.library);assert.equal(libraries.handles(r.library)[0],module);}
 const ownership=captureFixtureDescriptorOwnership({world,heap,libraries,modules:[module],platform,unloading:unload});
 assert.throws(()=>ownership.verify(),/only retained descriptor owners/);
 const task=createNativeActorDeletion(world).invokeTask(actor,actor.execution.field0,0,1);assert.equal(task.next().done,true);assert.throws(()=>heap.bytes(actor),/freed/);unload.flush();assert.equal(platform.diagnostics().outstandingModules,1);assert.equal(queue.field4,0);
 assert.equal(ownership.verify(),1);
 for(const r of held){assert.equal(r.row.field4,r.library);assert.doesNotThrow(()=>heap.bytes(r.library));assert.equal(libraries.handles(r.library)[0],module);}
 // A later admission owns a new acquisition; duplicate registration retains the
 // original descriptor libraries and IDs instead of cloning the retry library.
 assert.equal(world.loadLibraryA('C:\\Petz\\Resource\\Pigz\\Pig.pig'),module);
 const retryLibrary=libraries.constructSmall(libraries.allocateObject(0x1c),module,null),retry=factory.getSprite(new Uint8Array(0x430),retryLibrary);
 special.finishNativeSpecialBreedInitialization(retry,module,0x468);
 assert.equal(platform.diagnostics().outstandingModules,2);
 assert.throws(()=>ownership.verify(),/each remaining module acquisition/);
 const retryRows=[getNativeGoalRegistry(world),getNativePlanRegistry(world),getNativeActionRegistry(world)].flatMap(v=>v.field0.slice(0,v.field4)).filter(row=>row.field0.module===module);
 assert.deepEqual(retryRows,rows);for(const r of held)assert.equal(r.row.field4,r.library);
 assert.equal(createNativeActorDeletion(world).invokeTask(retry,retry.execution.field0,0,1).next().done,true);
 assert.throws(()=>heap.bytes(retry),/freed/);assert.equal(queue.field4,1);
 unload.flush();assert.equal(queue.field4,0);assert.equal(platform.diagnostics().outstandingModules,1);
 assert.equal(ownership.verify(),1);
 // Equal-looking descriptor replacements must not masquerade as retained owners.
 const vector=[getNativeGoalRegistry(world),getNativePlanRegistry(world),getNativeActionRegistry(world)].find(v=>v.field0.slice(0,v.field4).includes(rows[0]));
 const rowIndex=vector.field0.indexOf(rows[0]);
 const replacementRaw=world.allocateNativePetConstruction(heap.bytes(rows[0]).length);
 heap.bytes(replacementRaw).set(heap.bytes(rows[0]));
 const replacementViews=createNativeHeapRecordViews(heap,replacementRaw);replacementViews.pointers.add(0);replacementViews.pointers.add(4);
 const replacement=replacementViews.record(0,heap.bytes(replacementRaw).length);
 assert.notEqual(heap.owner(replacement),heap.owner(rows[0]));
 vector.field0[rowIndex]=replacement;
 try{assert.notEqual(vector.field0[rowIndex],rows[0]);assert.throws(()=>ownership.verify(),/exact descriptor identity survives retry/);}
 finally{vector.field0[rowIndex]=rows[0];world.freeNativePetConstruction(replacementRaw);}
 assert.equal(ownership.verify(),1);
 const originalFlush=unload.flush;unload.flush=()=>{for(const r of held)assert.throws(()=>heap.bytes(r.library),/freed/);assert.equal(queue.field4,1);assert.equal(platform.diagnostics().outstandingModules,1);return originalFlush();};
 ownership.dispose();assert.throws(()=>ownership.verify(),/disposal is terminal/);assert.equal(queue.field4,0);assert.equal(platform.diagnostics().outstandingModules,0);assert.equal(heap.stackDiagnostics().frames,0);releaseNativeResourceModule(registry,module);
});
