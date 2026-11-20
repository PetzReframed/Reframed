import {isNativeSouthSeasAreaTable} from '../../web/petz/native-south-seas-construction.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetTargetGate} from '../../web/petz/native-pet-target-gate.js';
import {createNativePlanPickUpSprite} from '../../web/petz/native-plan-pick-up-sprite.js';
import {createNativeSpriteHolderQuery} from '../../web/petz/native-sprite-holder-query.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';

const themeKinds=new Map([
 ...['DoubloonA','DoubloonB','DoubloonC','Coconut','Pirate Skull'].map(n=>['Toyz/'+n+'.toy','shel']),
 ...['Purple Feather','Red Feather','Blue Feather'].map(n=>['Toyz/'+n+'.toy','fthr']),
 ...['Mosquito','Beetle','Blue Butterfly','Red Butterfly'].map(n=>['Toyz/'+n+'.toy','fbug']),
 ...['Green Message Bottle','Clear Message Bottle','Brown Message Bottle'].map(n=>['Toyz/'+n+'.toy','bttl']),
 ['Toyz/Treasure Chest.toy','chest'],['Toyz/Pirate Flag.toy','flag'],['Toyz/Parrot Plush.toy','plush']
]);
export function canonicalThemeKind(table){const actual=nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table),expected=themeKinds.get(table?.module?.container);return actual&&actual===expected?actual:null;}

export function inspect(R,petId){
 const {world:w,heap:h,manager:m}=R.owners,area=w.global66a820;
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b).split('\0')[0];
 const info=a=>({token:h.token(a),id:a.execution.field3694&65535,module:a.execution.field0?.module?.container??'EXE',rva:a.execution.field0?.rva??null,rect:[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]});
 const pet=all.find(a=>isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===petId);
 const stock=isNativeSouthSeasAreaTable(area.field0)?area.fieldc90.fieldc:null;const boxes=stock&&all.includes(stock)?[stock]:[];
 const s=pet?.execution,g=s?.field3d50.field14[0];
 return {tick:w.getShlGlobals().field368,paused:R.debugOptions.status().paused,scene:text(area.field32a),boxes:boxes.map(info),pet:pet?{...info(pet),inArea:s.field3b64===area,state:s.field3d04,goal:g.field4,plan:g.field40.field4,phase:g.field40.field38,targetToken:g.field14?h.token(g.field14):0,action:s.field302c}:null};
}

export async function selectOnce(R,petId){
 const before=inspect(R,petId);if(!before.paused||before.scene!=='South Seas'||!before.pet?.inArea)throw Error('Paused SouthSeas with resident selected Pig required');
 if(before.boxes.length!==1)return {accepted:false,before,reason:'Original stock theme is no longer a unique live target'};
 const {world:w,heap:h,manager:m}=R.owners;
 if(w.__selectedSouthSeasInstruction)throw Error('Only one selected instruction allowed');
 const all=m.actors.slice(0,m.actorCount),pet=all.find(a=>a&&h.token(a)===before.pet.token),box=all.find(a=>a&&h.token(a)===before.boxes[0].token);
 if(box.execution.field3b64!==w.global66a820)return {accepted:false,before,reason:'Original stock theme is no longer directly Area-owned'};
 if(pet.execution.field0?.module?.container!=='Dogz/Pig.dog')throw Error('Canonical Pig breed required');
 const kind=canonicalThemeKind(box.execution.field0);if(!kind)throw Error('Canonical original South Seas theme class required');
 if(w.forceNativeSouthSeasThemedToy!==undefined)throw Error('Theme selection must remain unforced');
 const predicates={reject:createNativePetTargetGate(w).invoke(pet,pet.execution.field0,0x35c,box),unavailable:createNativePlanPickUpSprite(w).ownerVirtual(pet,pet.execution.field0,0x358,box),snag:createNativePlanPickUpSprite(w).ownerVirtual(pet,pet.execution.field0,0x39c)};
 const holder=createNativeSpriteHolderQuery(w).invoke(pet,pet.execution.field0,0x33c,box);
 predicates.holderToken=holder?h.token(holder):0;predicates.alreadyAttached=pet.execution.field330c===box;
 if((Number(predicates.reject)&255)||(Number(predicates.unavailable)&255)||(Number(predicates.snag)&255)||holder||predicates.alreadyAttached)return {accepted:false,reason:'Native pickup preconditions rejected original stock theme',before,kind,predicates};
 const registry=getNativeGoalRegistry(w),id=Array.from({length:registry.field4},(_,i)=>i).find(i=>registry.field0[i]?.field0?.address===0x5be3bc);
 if(id===undefined)throw Error('Original BringSpriteToSprite registry entry required');
 if(registry.field0[id].field20!==id)throw Error('Bring descriptor goal ID/index mismatch');
 w.__selectedSouthSeasInstruction={goal:id,petToken:h.token(pet),boxToken:h.token(box),tick:before.tick,insertions:1};
 const links=createNativeReferenceLink(w),notifications=createNativePetGoalNotification(w);
 const args=h.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(h,args);
 for(let i=0;i<32;i+=4)av.pointers.add(i);
 let raw=null,goal=null,argsLive=true;
 try{
  const second=constructNativeSpriteReference(av.record(16,16)),first=constructNativeSpriteReference(av.record(0,16));
  links.assign(second,w.global66a338);links.assign(first,box);
  raw=h.registerStackStorage(new Uint8Array(0x190));goal=notifications.projectGoal(createNativeHeapRecordViews(h,raw),0x4c);
  createNativeGoalTokens(pet,w).constructParameterizedGoal(goal,id,100,first,second,-1,-1,-1);
  h.releaseStackStorage(args);argsLive=false;
  createNativeGoalInsertion(pet,w).addGoal(pet.execution.field3d50,goal);
 }finally{if(argsLive)h.releaseStackStorage(args);if(goal)notifications.destroyGoal(goal);if(raw)h.releaseStackStorage(raw);}
 const after=inspect(R,petId);
 if(after.pet.goal!==id||after.pet.targetToken!==before.boxes[0].token)throw Error('Selected theme goal was not retained as current goal');
 installProbe(R,pet,box);return {accepted:true,before,kind,predicates,after,instruction:w.__selectedSouthSeasInstruction};
}

function installProbe(R,pet,toy){
 const {world:w,heap:h,manager:m}=R.owners,southSeas=w.global66a820;
 const toyTable=toy.execution.field0;
 const identity={petToken:h.token(pet),toyToken:h.token(toy),toyId:toy.execution.field3694&65535,module:toy.execution.field0.module.container,rva:toy.execution.field0.rva,southSeasToken:h.token(southSeas)};
 const snapshot=()=>{
  const all=m.actors.slice(0,m.actorCount),petLive=all.includes(pet),toyLive=all.includes(toy),token=p=>p?h.token(p):0;
  const ps=petLive?pet.execution:null,ts=toyLive?toy.execution:null,holder=toyLive?createNativeSpriteHolderQuery(w).find(toy):null;
  const attached=!!(ps&&ts&&ps.field32fc===toy&&ps.field3300.fieldc===toy&&ts.field3314.fieldc===pet&&ts.field3b64===ps.field3430&&holder===pet);
  return {tick:w.getShlGlobals().field368,sceneToken:token(w.global66a820),identity,petLive,toyLive,attached,
   sameIdentity:!!ts&&ts.field0===toyTable&&(ts.field3694&65535)===identity.toyId,currentModule:ts?.field0?.module?.container??null,
   toyHostToken:ts?token(ts.field3b64):0,ownedByOldSouthSeas:!!ts&&ts.field3b64===southSeas,
   petAttachmentToken:ps?token(ps.field32fc):0,holderToken:token(holder),stockToken:token(southSeas.fieldc90.fieldc),
   state:ps?.field3d04??null,goal:ps?.field3d50.field14[0].field4??null,plan:ps?.field3d50.field14[0].field40.field4??null};
 };
 globalThis.__southSeasHeldProbe={world:w,pet,southSeas,snapshot,events:[],error:null,overflow:false};
}
export function probe(){const p=globalThis.__southSeasHeldProbe;if(!p)throw Error('Selected SouthSeas probe missing');return{current:p.snapshot(),events:p.events,error:p.error,overflow:p.overflow};}
export function observeExit(kind,world,receiver,original,args,G=globalThis){
 const p=G.__southSeasHeldProbe;
 if(!p||p.world!==world||(kind==='kill'?receiver!==p.southSeas:receiver!==p.pet))return original(...args);
 let row=null;try{if(p.events.length>=32)p.overflow=true;else{row={kind,before:p.snapshot(),completed:false};p.events.push(row);}}catch(e){p.error=e.stack??String(e);}
 try{const result=original(...args);if(row){row.completed=true;try{row.after=p.snapshot();}catch(e){p.error=e.stack??String(e);}}return result;}
 catch(e){if(row)row.error={message:e.message,stack:e.stack};throw e;}
}


let themeControl=null;
export function installTheme(R){const world=R.owners.world;if(themeControl||world.forceNativeSouthSeasThemedToy!==undefined)throw Error('Theme control already installed');themeControl={world,first:null,unforcedEntries:0};world.forceNativeSouthSeasThemedToy='Coconut';return {requested:'Coconut',scope:'first public entry only'};}
export function themeState(R){if(!themeControl||themeControl.world!==R.owners.world)throw Error('Missing theme control');return {first:themeControl.first,unforcedEntries:themeControl.unforcedEntries,hookPresent:themeControl.world.forceNativeSouthSeasThemedToy!==undefined};}
export function observeThemeEntry(world,area,original,args,control=themeControl){
 if(!control||control.world!==world)return original(...args);
 if(control.first){if(world.forceNativeSouthSeasThemedToy!==undefined)throw Error('Theme hook leaked into return');control.unforcedEntries++;return original(...args);}
 const row={requested:world.forceNativeSouthSeasThemedToy,completed:false,actual:null};control.first=row;
 try{const result=original(...args);row.completed=true;row.actual=area.fieldc90.fieldc?.execution.field0?.module?.container??null;return result;}
 finally{delete world.forceNativeSouthSeasThemedToy;}
}
