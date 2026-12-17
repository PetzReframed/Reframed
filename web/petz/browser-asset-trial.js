import {createNativeReferenceLink} from './native-reference-link.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeWorldAdmissionRealization} from './native-world-admission-realization.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {prepareDesktopAssetTrial} from './browser-asset-trial-files.js';
import {openTrialScene,spawnTrialToy,removeTrialToy} from './browser-asset-trial-scene.js';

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

// Change the current Area and its resources at the game's normal task
// boundary. Wait for fresh frames only after the update timer has resumed.
export function createBrowserAssetTrial(context){
 const {world,snapshot,trialOverrides,atRest,canStart,openPet,mount}=context;
 let session=null;
 async function enter(s,configuration){
  const draft=await prepareDesktopAssetTrial(configuration),path=starterToy(draft.toy);
  if(s.stopping)return;
  if(!canStart())throw Error('Return to a running room before starting a Test Pen trial.');
  await atRest(async()=>{
   if(s.stopping)return;
   s.scene=openTrialScene(context);
   for(const [name,rows] of draft.assetOverrides??[])trialOverrides.set(name,rows);
   s.unmount=await mount(draft);
   if(s.stopping)return;
   s.pet=await openPet(draft.pet.bytes);
   if(s.stopping)return;
   const {actor}=s.pet;
   createNativeWorldAdmissionRealization(world).restore(actor);
   s.toy=spawnTrialToy(context,path);
   prepareTrialPlaypen(context,{actor,toy:s.toy},draft.background);
  });
  const tick=snapshot().tick,deadline=performance.now()+10000;
  while(!s.stopping&&performance.now()<deadline){
   await new Promise(resolve=>setTimeout(resolve,50));
   const state=snapshot();
   if(state.state!=='initialized'||state.loop?.faulted||state.messages?.faulted||world.global66a820!==s.scene.area)break;
   if(!s.stopping&&state.tick>=tick+4){s.ready=true;return;}
  }
 }
 async function leave(s){
  try{
   if(!s.scene)return;
   await atRest(async()=>{
    try{
     try{
      // A client or the timeout can end a trial in the middle of a drag.
      context.cancelInput();
      const held=world.global66a088;
      if(held?.fieldc){
       setNativeAlpoHolder(held.fieldc,world,0,0);
       if(held.fieldc)createNativeReferenceLink(world).assign(held,null);
      }
      removeTrialToy(context,s.toy);
     }
     finally{await s.pet?.close();}
    }finally{
     try{await s.scene.close();}
     finally{trialOverrides.clear();await s.unmount?.();}
    }
   });
  }finally{session=null;}
 }
 function stop(){
  const s=session;
  if(!s)return Promise.resolve();
  s.ready=false;
  return s.stopping??=s.entering.then(()=>leave(s),()=>leave(s));
 }
 async function run(configuration){
  if(session)throw Error('A Test Pen trial is already running.');
  const s=session={ready:false};
  s.entering=enter(s,configuration);
  try{await s.entering;}
  catch(error){await stop();throw error;}
  if(!s.ready){await stop();throw Error('The Test Pen trial was interrupted.');}
 }
 return {run,stop,get active(){return !!session;},get ready(){return session?.ready===true&&session.scene.area===world.global66a820;}};
}

export function prepareTrialPlaypen({world,heap},{actor,toy},background){
 // Keep the Playpen's resize clip on during the trial for every
 // step so sprites stay inside the client instead of the 200px outer margin.
 world.nativePlaypenResize=true;
 const {left,top,right,bottom}=world.getShlGlobals().field2ac;
 createNativeAlpoDrawPoint(actor,world).setDrawPoint({},Math.trunc((left+right)/2),Math.trunc((top+bottom)/2));
 if(toy)createNativeAlpoDrawPoint(toy,world).setDrawPoint({},actor.execution.field148+44,actor.execution.field14c-5);
 if(background){
  // The Playpen wallpaper is a private 24-bit DIB. Fill it once so the
  // normal redraws and captured frames use the preview's background.
  const stage=world.global668e30,surface=stage.field4;
  const pixels=heap.bytes(surface.field94),[red,green,blue]=background;
  for(let y=0;y<surface.field18;y++){
   for(let i=y*surface.field1c,end=i+surface.field14*3;i<end;i+=3){
    pixels[i]=blue;pixels[i+1]=green;pixels[i+2]=red;
   }
  }
  stage.flag10=1;
 }
}