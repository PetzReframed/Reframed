import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
// Original-resource fixture helper; no test auto-registration or synthetic download/InitToy hooks.
import assert from 'node:assert/strict';
import {runSavedDogWorldOriginal} from './native-saved-dog-world-original-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeSouthSeasLifecycle} from '../../web/petz/native-south-seas-lifecycle.js';

// The existing single saved-dog fixture supplies actual resource provider, native
// world/routing/registry/storage and outer cleanup without importing a .test file.
// The dog is incidental fixture context; no goal/trait/RNG changes are introduced.
export async function withOriginalChestResources(context,body,{initialOptionValues=[],expectedCasePaths=null}={}){
 let exportValues=null,result;
 await runSavedDogWorldOriginal(true,context,{tickCount:1,initialOptionValues,expectedCasePaths,
  exportOptionValues:read=>{assert.equal(exportValues,null);exportValues=read;},
  afterLiveTicks:async owners=>{
  const {world}=owners;
  // Production's explicit actor-sized provider list in browser-native-application.
  // The shared scene helper extracts direct assignments, missing these loop names.
  // Automatic bytes only; no virtual defaults.
  for(const name of ['SouthSeasInitialization','SouthSeasLifecycle','SouthSeasProps','TreasureChest'])
   world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  // The inherited startup fixture's scalar options use a separate test Map.
  // Route these through actual native option storage so ListSize/OnceOnly use
  // the same imported durable values as AlpoInfo; no canned read results.
  const scalar=createNativeApplicationScalarOptions(world);
  world.readNativeHostOption=(_actor,key,cell,size,type,readOnly)=>{assert.equal(size,4);assert.equal(type,3);cell.field0=scalar.read(world.global6658d0,key,cell.field0,readOnly);};
  world.writeNativeHostOption=(_actor,key,cell,size,type)=>{assert.equal(size,4);assert.equal(type,3);scalar.write(world.global6658d0,key,cell.field0);};
  const scene=await installOriginalScene(owners,'southSeas',{toys:['Treasure Chest','Jingle Ball']});
  assert.equal(world.forceNativeSouthSeasThemedToy,undefined);
  result=await body({...owners,scene,readOptionValues:()=>new Map(exportValues()),
   nativeHosts:createNativeHostSavedObjects(world),
   nativeSaving:createNativeHostObjectSaving(world),
   nativeToyPlacement:createNativeHostToyInitialization(world),
   nativeSouthSeas:createNativeSouthSeasLifecycle(world)});
 }});
 if(exportValues===null)return null; // Existing fixture's explicit missing-original skip.
 return {result,optionValues:new Map(exportValues())};
}
// Caller still must restore its original current Area and retire introduced actors
// before returning to fixture cleanup; the sibling test verifies independent-world reconstruction.
// Only registered two toys: arbitrary natural 18-way InitTemp requires registering
// every reachable theme, or explicitly declared existing selected-theme setup.
