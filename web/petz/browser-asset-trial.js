import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativePlaypenAreaTable,NATIVE_PLAYPEN_COMMAND} from './native-playpen-area-tables.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {createNativeToySpawn} from './native-toy-spawn.js';

export function trialToy(name){
 // The Hermit Crab has no away strip and cannot go back into the Case.
 return NATIVE_TOY_RESOURCE_INVENTORY.find(({container})=>container.startsWith('Toyz/')&&
  container!=='Toyz/Hermit Crab.toy'&&(name===container||name===container.slice(5)));
}

function starterToy(name){
 if(name===undefined)return null;
 const row=trialToy(name);
 if(!row)throw Error('Choose a supported starter toy for the Playpen.');
 return '\\Resource\\'+row.container.replaceAll('/','\\');
}

function placeToy(world,path,pet){
 const spawner=createNativeToySpawn(world),toy=spawner.spawn(path);
 if(!toy)throw Error('Could not load the selected toy in the Playpen.');
 spawner.toyVirtual(toy,toy.execution.field0,0x2d8,1,0);
 createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);
 createNativeAlpoDrawPoint(toy,world).setDrawPoint({},((pet.field140+pet.field148)>>1)+50,pet.field14c-5);
}

// Called once after the isolated worker starts. Let the running loop handle
// travel and the Case door just as it does for Go To and Pick a Pet.
export async function setupAssetTrial(application,configuration){
 if(configuration?.desktopBuild!==true||configuration.desktopAssetEditor!==true||!configuration.assetTrial)return;
 const {pet,toy}=configuration.assetTrial,path=starterToy(toy);
 if(!(pet?.bytes instanceof Uint8Array)||pet.bytes.length<0x330)throw Error('A staged pet is required for the Playpen.');
 const guid=pet.bytes.subarray(0x320,0x330);
 const {world,manager,messages}=application.owners;
 function command(id){
  if(!messages.hostServices.postMessageA(world.getShlGlobals().field540,0x111,id,0))throw Error('Could not post a Playpen command.');
 }
 const deadline=performance.now()+30000;
 let travel=false,admitted=false;
 while(performance.now()<deadline){
  await new Promise(resolve=>setTimeout(resolve,50));
  const state=application.snapshot();
  if(state.state!=='initialized'||state.loop?.faulted||state.messages?.faulted)throw Error('The Playpen stopped during startup.');
  if(state.phase!==2||!state.tick||state.stack.frames)continue;
  const area=world.global66a820,next=manager.field14.fieldc;
  if(!area||(next&&next!==area))continue;
  if(!isNativePlaypenAreaTable(area.field0)){
   if(!travel){command(NATIVE_PLAYPEN_COMMAND);travel=true;}
   continue;
  }
  const box=world.global66ab54?.execution;
  if(!isNativeCaseTable(box?.field0))continue;
  // The game can reassign the saved menu ID when it builds the roster.
  const row=world.getNativePetRegistry().descriptorRows().slice(0,world.global66aa04)
   .find(entry=>guid.every((value,i)=>value===entry.field320[i]));
  const id=row?.field0&65535;
  if(id<3000||id>=4000)throw Error('The staged pet was not registered for Pick a Pet.');
  const slots=[box.field3d98.fieldc,box.field3da8.fieldc];
  const actor=slots.find(value=>value&&(value.execution.field3694&65535)===id);
  if(!actor){
   if(admitted)continue;
   const slot=slots.findIndex(value=>!value);
   if(slot<0)throw Error('No free Case slot in the Playpen.');
   box.field3dc0=slot;
   command(id);
   admitted=true;
   continue;
  }
  const s=actor.execution;
  if(s.field3b58?.fieldc!==area||[13,14,15,16].includes(s.field3d04))continue;
  if(path)placeToy(world,path,s);
  return;
 }
 throw Error('Timed out waiting for the staged pet to enter the Playpen.');
}
