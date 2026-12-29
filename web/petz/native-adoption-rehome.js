// Port addition: rehoming at the Adoption Center. Petz 5 has none. With the
// Toy Case present in the Adoption Center for room travel, Sprite_Adpt's
// bottom-right button row (button 3, ButtD, rect +3c90) becomes the Rehome
// menu split into the two sides of the rehoming system:
// - Left ("Adopt", adoption.looking_for_home): opens Petz Looking for a Home
//   to meet and adopt a pet shared by another player.
// - Right ("Rehome", adoption.rehome): opens Return a Pet to the Adoption
//   Center to return one of the player's own pets, privately or shared.
// Both halves are composed from the row's button art (ButtD and ButtD+1, or
// ButtA in the restored Adoption Center) so each half keeps the panel's left
// and right bevels and independent pressed state. If deployment policy hides
// one side, the remaining visible side occupies the full ButtD rectangle. If
// both sides are hidden, row 3 is omitted. A visible side whose action is not
// currently allowed (for instance Adopt when no Rehome server is active) is
// drawn with muted text and ignores clicks.
// A pet chosen from the page's list comes out as a visitor into the first free
// adoption slot: the slot's adoption pet, made as
// 4ddfe0 makes one, except that its LoadInfo and PetzInfo are the pet file's,
// read by the game's own pet-file loader (4d8eb0) and bound to the new actor
// as the Case binds a roster pet (4e37b0), and it takes a fresh adoption id
// (getUniqueId(3000)) as 4ddfe0 gives every adoption pet. It walks in through the
// Door, can be petted and played with, and is adopted with Adopt Now (naming
// dialog offering its current name and asking for the
// owner as usual, then the pledge); before Adopt Now completes it, the page must
// have the server accept the adoption (adoptTask), or the pet is treated as
// declined. A visitor can share a roster pet's name until adoption, when the
// naming dialog requires a unique name for the new pet file. A locked
// Door (Shell +3f2, the lock on the Door) does not hold the visitor in State 13,
// so it can always go back in; it already comes out through a locked Door.
// Its age is kept: Adopt Now's Age 12 is for new pets. Like any adoption pet it is gone when it walks out through the Door
// (dropped there), when the player leaves the Adoption Center (KillPetz) or
// when Adopt Now adopts another pet. The visit counts world updates
// (visitSeconds x 20) while no modal dialog is open (Shell +550); at the limit
// it gets Goal 25 EnterPetDoor at priority 99, as a pet leaving on its own
// does, and walks back in through the Door. One visitor at a time.
// The original can lose that goal: AddGoal (51b7c0) drops it while the pet is
// asleep (AreWeAsleep 57e4c0), and once started it is a temporary goal
// (GoalEnterPetDoor::Execute 53cc30) that petting (CleanUpAfterPetting 4d6040),
// being picked up and put down (SetGoalProcessing 51bf10) or a new goal of
// priority 99 or more (AddGoal) removes. A pet leaving on its own gets it again
// from its emotions; the visit gives it once. So, as a port rule, a visitor whose
// time is up gets the goal again, checked once a second (20 updates without a
// modal dialog), while it has no Goal 25 and is not going in through the Door
// (State 13): a sleeping visitor leaves when it wakes up.
// The page's operations (createNativeRehomingOperations) list the roster, read
// a pet's file, return a pet and bring out a visitor. Returning runs the Petz
// Profile's Return (40def0, native-petz-profile.js) after the page's own
// confirmation, so its rules stay the original's: a pet out in a room, a
// dependent newborn and a mother of one cannot be returned. Its file is deleted
// instead of moved to Returned Petz, so it cannot come back.
// describe() words a pet for the page's side panel as the Petz Profile words it (dialog 183, 4140d0): the profile's
// own Petz Info template and strings, filled from the roster pet's PetzInfo or from the facts a server read in a
// listed pet's file, of which only the lines about the pet itself are given out.
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {removeNativeRosterPetTask} from './native-pet-removal.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {NATIVE_TEXTURE_VTABLE} from './native-texture-images.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {nativeLoadInfoStorage,createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {readRehomingPet} from './browser-rehoming-pet-file.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativePetSaveFileLoading} from './native-pet-save-file-loading.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativePigsBunniesSkip} from './native-pigs-bunnies.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeCaseIconCache} from './native-case-icon-cache.js';

export const NATIVE_ADOPTION_REHOME_CONTROL='adoption.rehome',NATIVE_ADOPTION_REHOME_SHARE_CONTROL='adoption.rehome.share',NATIVE_ADOPTION_LOOKING_CONTROL='adoption.looking_for_home';
const LEFT_BEVEL=6,RIGHT_BEVEL=5;
export const NATIVE_ADOPTION_REHOME_DISABLED_RGB=Object.freeze([0x47,0x7e,0x9e]);
const LABELS=Object.freeze({
 adopt:Uint8Array.from([...'Adopt'].map(c=>c.charCodeAt(0)).concat(0)),
 rehome:Uint8Array.from([...'Rehome'].map(c=>c.charCodeAt(0)).concat(0)),
});
const nil=x=>x===null||x===0||x===undefined;
const latin=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));};
// Pet files cross the worker boundary as base64 text.
export const encodeNativeRehomingFile=data=>{let s='';for(let i=0;i<data.length;i+=32768)s+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(s);};
export const decodeNativeRehomingFile=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
// The question Adopt Now asks the page before it completes a visitor's adoption: a
// dialog intent the application resolves with 1 (the server accepted) or 0.
export const NATIVE_REHOMING_CONFIRM=Object.freeze({address:0,port:'rehoming-confirm'});
// Goal 25 EnterPetDoor at priority 99 (emotion behaviour 5357xx's AddGoal, native-pet-emotion-behavior.js).
function* addGoalTask(world,owner,id,priority){
 const h=nativeRuntimeMemoryFor(owner),raw=h.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(h,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),empty=world.getNativeNullSprite();
 for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
 const goal=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));let fresh=true,made=null;
 try{links.assign(second,empty);links.assign(first,empty);createNativeGoalTokens(owner,world).constructParameterizedGoal(goal,id,priority,first,second,-1,-1,-1);fresh=false;made=goal;
  yield* createNativeGoalInsertion(owner,world).addGoalTask(owner.execution.field3d50,goal);notifications.destroyGoal(goal);made=null;h.releaseStackStorage(raw);
 }catch(error){if(Number.isInteger(error?.nativeCode)){if(made)notifications.destroyGoal(made);if(fresh){links.destroy(first,0);links.destroy(second,0);}h.releaseStackStorage(raw);}throw error;}
}
export const sendNativeVisitorHome=(world,pet)=>runNativeSynchronousTask(addGoalTask(world,pet,25,99));
// Going home: Goal 25 in its ten goals (GoalManager +14), or already going in through the Door (State 13).
export const nativeVisitorGoingHome=pet=>pet.stateMachine?.field4===13||pet.execution.field3d50.field14.some(token=>token.field4===25);

// Keep the same visitor across the naming, pledge and confirmation dialogs.
// The door can start closing before a dialog opens. The pet can still be in
// its slot then, but can no longer be adopted.
export function createNativeAdoptionVisit(world,slot,pet,name,visitSeconds){
 const sprite=world.global66aacc;
 let ticks=0,waited=0,leaving=false,committing=false,outcome=null;
 const present=()=>world.global66aacc===sprite&&slot.fieldc===pet;
 function live(){
  if(!outcome&&!committing&&!present())outcome='home';
  return !outcome;
 }
 function sendHome(){
  if(committing||leaving||!live())return false;
  leaving=true;waited=0;sendNativeVisitorHome(world,pet);return true;
 }
 function tick(){
  if(committing||!live()||world.getShlGlobals().field550!==0)return;
  if(!leaving){if(++ticks>=Math.max(1,visitSeconds)*20)sendHome();return;}
  if(++waited<20)return;
  waited=0;if(!nativeVisitorGoingHome(pet))sendNativeVisitorHome(world,pet);
 }
 const available=()=>present()&&!pet.execution.flag3e0c&&!nativeVisitorGoingHome(pet);
 const canAdopt=()=>!committing&&!leaving&&live()&&available();
 function* adoptTask(save){
  if(!canAdopt())return false;
  // A late claim renewal must not send the pet away while the server
  // decides, or while the browser is saving an accepted adoption.
  let accepted=false,saved=false;
  committing=true;
  try{
   accepted=(yield Object.freeze({kind:'dialog',module:null,id:0,parent:null,procedure:NATIVE_REHOMING_CONFIRM,param:null}))===1;
   if(!accepted||!available())return false;
   saved=yield* save();
   // A declined write leaves the pet on the in-memory roster for Save Petz.
   return true;
  }finally{
   committing=false;
   if(accepted)outcome=saved?'adopted':'save-failed';
   else sendHome();
  }
 }
 function status(){live();return{name,outcome,leaving,seconds:Math.floor(ticks/20)};}
 return{pet,live,sendHome,tick,canAdopt,adoptTask,status};
}

export function createNativeAdoptionRehome(world,{policy,shared=false,playerEnabled=()=>true,visitSeconds=60,open=()=>{}}={}){
 const sharedEnabled=()=>typeof shared==='function'?Boolean(shared()):Boolean(shared);
 const returns=!!policy&&!policy.hidden(NATIVE_ADOPTION_REHOME_CONTROL),adopts=!!policy&&!policy.hidden(NATIVE_ADOPTION_LOOKING_CONTROL);
 if(!returns&&!adopts)return null;
 const states=new WeakMap(),frames=createNativeFilmstripFrames(world);let textures=null,visitor=null,startingVisitor=null;
 const state=s=>{let st=states.get(s);if(!st){st={full:null,pressed:null,outside:false};states.set(s,st);}return st;};
 const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
 // Geometry (4ddbb0): capture ButtD's rectangle (+3c90..+3c9c) for the split Rehome row.
 function layout(s){state(s).full=rect(s.field3c90,s.field3c94,s.field3c98,s.field3c9c);}
 const rowRect=s=>state(s).full??rect(s.field3c90,s.field3c94,s.field3c98,s.field3c9c);
 function bounds(s,kind){
  const f=rowRect(s);if(!f||f.field8<=f.field0||f.fieldc<=f.field4)return null;
  if(kind===undefined)return rect(f.field0,f.field4,f.field8,f.fieldc);
  const split=(f.field0+((f.field8-f.field0)>>1))|0;
  if(kind==='adopt')return adopts?(returns?rect(f.field0,f.field4,split,f.fieldc):rect(f.field0,f.field4,f.field8,f.fieldc)):null;
  if(kind==='rehome')return returns?(adopts?rect(split,f.field4,f.field8,f.fieldc):rect(f.field0,f.field4,f.field8,f.fieldc)):null;
  return null;
 }
 const sideEnabled=kind=>Boolean(playerEnabled()&&(kind==='adopt'?adopts&&sharedEnabled()&&policy.allowed(NATIVE_ADOPTION_LOOKING_CONTROL):kind==='rehome'?returns&&policy.allowed(NATIVE_ADOPTION_REHOME_CONTROL):false));
 const enabled=kind=>kind===undefined?sideEnabled('adopt')||sideEnabled('rehome'):sideEnabled(kind);
 const insideRect=(x,y,r)=>Boolean(r&&x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc);
 const hitSide=(s,x,y)=>{for(const kind of ['adopt','rehome'])if(insideRect(x,y,bounds(s,kind)))return kind;return null;};
 function pressed(s,kind){const st=state(s);return kind?st.pressed===kind&&!st.outside:st.pressed!==null&&!st.outside;}
 // Sprite_Adpt input (4dd770): independent press, pointer leave/re-enter and release for each visible half.
 function input(actor,x,y,down,up,blocked,dirty){
  visitor?.tick();
  const s=actor.execution,st=state(s);
  if(blocked){
   if(st.pressed!==null){const r=bounds(s,st.pressed);st.pressed=null;if(!st.outside&&r)dirty(r);st.outside=false;}
   return false;
  }
  if(down){
   const hit=hitSide(s,x,y);
   if(st.pressed!==null&&st.pressed!==hit){const prev=bounds(s,st.pressed);if(!st.outside&&prev)dirty(prev);st.pressed=null;st.outside=false;}
   if(hit&&sideEnabled(hit)){st.pressed=hit;st.outside=false;world.getShlGlobals().field514=10;dirty(bounds(s,hit));}
   return false;
  }
  if(up&&st.pressed!==null){
   const kind=st.pressed,r=bounds(s,kind),inside=insideRect(x,y,r),wasDown=!st.outside;
   st.pressed=null;st.outside=false;
   if(wasDown&&r)dirty(r);
   if(inside&&sideEnabled(kind)){open(kind);return true;}
   return false;
  }
  if(st.pressed!==null){
   const r=bounds(s,st.pressed),inside=insideRect(x,y,r)&&sideEnabled(st.pressed);
   if(inside&&st.outside){st.outside=false;if(r)dirty(r);}
   else if(!inside&&!st.outside){st.outside=true;if(r)dirty(r);}
  }
  return false;
 }
 // Pixel access to the drawing destination (the world's 24-bit bottom-up back buffer, BGR; or 8-bit).
 function pixels(destination,body){
  if(destination?.field0!==NATIVE_TEXTURE_VTABLE&&typeof world.getNativeTextureBitDepth!=='function')return;
  const t=textures??=createNativeTextureDrawing(world),bits=t.bitDepth(destination);if(bits!==24&&bits!==8)return;
  const area=t.rectangle(destination,{}),origin=t.origin(destination,{}),stride=t.stride(destination),data=t.lock(destination),size=bits>>3,height=(area.fieldc-area.field4)|0,width=(area.field8-area.field0)|0;
  const at=(x,y)=>{const col=(origin.field0+x)|0,row=(height-origin.field4-y-1)|0;if(col<0||col>=width||row<0||row>=height)return -1;const i=(Math.imul(stride,row)+Math.imul(col,size))|0;return i<0||i+size>data.length?-1:i;};
  try{body({bits,get:(x,y)=>{const i=at(x,y);return i<0?null:data.slice(i,i+size);},set:(x,y,v)=>{const i=at(x,y);if(i>=0&&v)data.set(v,i);}});}finally{t.unlock(destination);}
 }
 const copy=(px,x0,x1,y0,y1)=>{const cols=[];for(let x=x0;x<x1;x++){const col=[];for(let y=y0;y<y1;y++)col.push(px.get(x,y));cols.push(col);}return cols;};
 const paste=(px,cols,x0,y0)=>cols.forEach((col,i)=>col.forEach((v,j)=>px.set(x0+i,y0+j,v)));
 // Sprite_Adpt drawing (4deba0): compose the two bevelled halves (or one full button when the other side is hidden) and draw their labels.
 function draw(drawing,strip,destination,s,baseFrame,drawLabel){
  const f=bounds(s);if(!f)return;
  const base=baseFrame??frames.find(strip,'ButtD'),frameFor=kind=>(((base+(pressed(s,kind)?1:0))<<16)>>16);
  if(adopts&&returns){
   const left=f.field0,top=f.field4,right=f.field8,bottom=f.fieldc,split=(left+((right-left)>>1))|0,leftWidth=(split-left)|0;
   let leftButton=null;
   drawing.draw(strip,frameFor('adopt'),destination,f,f,253);
   pixels(destination,px=>{leftButton=copy(px,left,(left+leftWidth-RIGHT_BEVEL)|0,top,bottom).concat(copy(px,(right-RIGHT_BEVEL)|0,right,top,bottom));});
   drawing.draw(strip,frameFor('rehome'),destination,f,f,253);
   pixels(destination,px=>{const bevel=copy(px,left,(left+LEFT_BEVEL)|0,top,bottom);if(leftButton)paste(px,leftButton,left,top);paste(px,bevel,split,top);});
  }else{
   drawing.draw(strip,frameFor(adopts?'adopt':'rehome'),destination,f,f,253);
  }
  if(typeof drawLabel==='function'){
   if(adopts)drawLabel(LABELS.adopt,bounds(s,'adopt'),sideEnabled('adopt'),pressed(s,'adopt'));
   if(returns)drawLabel(LABELS.rehome,bounds(s,'rehome'),sideEnabled('rehome'),pressed(s,'rehome'));
  }
 }
 const slotRef=(s,i)=>s['field'+(0x3ce4+i*16).toString(16)];
 const sendHome=()=>visitor?.sendHome()??false;
 const isVisitor=pet=>!!visitor&&visitor.pet===pet;
 const visitFor=pet=>isVisitor(pet)?visitor:null;
 // The visitor comes out (operations below): the slot pet of 4ddfe0, made from the loaded LoadInfo and PetzInfo.
 function bringOut(descriptor,info,name){
  const a=world.global66aacc,s=a?.execution,h=nativeRuntimeMemoryFor(a);if(nil(s)||!h||visitor?.live())return false;
  const slot=[0,1].find(i=>nil(slotRef(s,i).fieldc));if(slot===undefined)return false;
  const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Rehoming requires ${n}.`);return world[n](...args);},links=createNativeReferenceLink(world);
  const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
  s.field3d04=slot;createNativeAlpoDrawPoint(a,world).dirty(1);
  const random=call('nextRandom');call('getShlGlobals').field370=(((random>>2)%30)+15)*20;call('getShlGlobals').field36c=call('getShlGlobals').field368;
  descriptor.field0=createNativeAlpoIdAllocation(null,world).getUniqueId(3000);
  const loaded=createNativeDownloadLoading(world,h).load(0,descriptor.field202,descriptor.field308),pet=nil(loaded)?null:known(loaded.execution?.field0)?loaded:call('castNativeAdoptionInsertionPet',loaded);
  const reference=slotRef(s,slot);
  if(reference.fieldc!==pet){if(reference.field4!==reference)links.detach(reference);reference.fieldc=pet;if(!nil(pet)){const head=pet.execution['field'+((pet.execution.field130.field4+0x130)|0).toString(16)];links.link(reference,head);}}
  s.field3d04=-1;if(nil(pet))return false;
  // 4e37b0: the new actor's own PetzInfo goes, the loaded one is bound.
  const ps=pet.execution,old=ps.field4b64;if(!nil(old))createNativePetzInfoDestruction(world).invoke(old,old.field0,0,1);
  const ref=ps.field4b58;if(ref.fieldc!==info){if(ref.field4!==ref)links.detach(ref);ref.fieldc=info;links.link(ref,info.field1408);}
  // This saved pet has no Case row until adoption. Its startup still needs the
  // saved appearance seed, clothing and PetzInfo, just as a pet from the Case does.
  startingVisitor={pet,descriptor};
  try{
   call('initializeNativeBreedNormal',pet,descriptor,0);
  }finally{startingVisitor=null;}
  ps.field39a8|=0x200;createNativePetActionMapping(world).invoke(pet,ps.field0,0x8c8,0x265,1,2);
  visitor=createNativeAdoptionVisit(world,reference,pet,name,visitSeconds);return true;
 }
 // A free adoption slot for a visitor to come out into.
 function room(){const s=world.global66aacc?.execution;return!nil(s)&&[0,1].some(i=>nil(slotRef(s,i).fieldc));}
 const status=()=>visitor?.status()??null;
 const startupDescriptor=pet=>startingVisitor?.pet===pet?startingVisitor.descriptor:null;
 return{layout,bounds,input,draw,room,pressed,enabled,visitFor,isVisitor,bringOut,startupDescriptor,sendHome,status,forget:()=>{if(!visitor?.live())visitor=null;}};
}

// A visitor arrives as the adoption pets of 4ddfe0 do, with no owner. Adopt Now's naming coordinator (40fef0) offers as
// "Your Name" the owner text of the pet's own PetzInfo when it has one, and only otherwise the name the player entered last
// (Shell +240, "Last User Name Entered"; "unknown", string 0x1c02, until one is entered). An adoption pet has none; a pet
// file's owner text is another player's (the server stores shared pets without one, but a file stored by an earlier version
// or handed over by any other server may carry one), and OK would also make it this player's remembered name. So the loaded
// PetzInfo's owner text is emptied before the pet comes out: the dialog then offers what it offers for any adoption.
export function clearNativeRehomingOwner(world,info){const text=info?.field5bbb8;if(text!==null&&text!==0&&text!==undefined)createNativePetIdentityInfo(world).adoptText(text,null,0);}
// The page's operations on the roster. run(task) drives a native task through
// durable pet storage at an idle boundary (browser-native-application.js).
export function createNativeRehomingOperations(world,{manager,filesystem,run}){
 const fail=n=>{throw Error(`Rehoming requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=()=>call('getNativeRuntimeMemory'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const count=()=>world.global66aa04|0,row=i=>heap().bytes(world.global66aa00,Math.imul(i,0x430),0x430),info=i=>heap().readPointer(world.global66aa10,Math.imul(i,16)+12);
 const rowId=i=>{const b=row(i);return new DataView(b.buffer,b.byteOffset,2).getInt16(0,true);},name=i=>latin(row(i).subarray(2,0x102)),id=i=>`${rowId(i)}:${name(i)}`;
 const root=()=>latin(bytes(world.getShlGlobals().field38));
 function inAdoptionCenter(){const area=createNativeAreaLookup(world).find(manager,'Adoption Center');return!nil(area)&&manager.field4.fieldc===area;}
 function scenePets(){const ids=new Set(),scene=world.global66a85c;for(let i=0;i<(world.global66a860|0);i++){const pet=heap().readPointer(scene,i*4);if(!nil(pet))ids.add((pet.execution.field3694<<16)>>16);}return ids;}
 const indexOf=value=>{for(let i=0;i<count();i++)if(id(i)===value)return i;return -1;};
 // Breeds this game can take in: Pick A Pet's rows (the hidden Pig and Bunny only when they are on; none the player
 // switched off in Local Files, native-content-switch.js).
 function breeds(){const rows=world.global66a598,skip=nativePigsBunniesSkip(world,world.getShlGlobals().field278),out=[];for(let i=0;i<Math.max(0,(world.global66a59c|0)-skip);i++)if(!world.nativeContentSwitch?.breedOff(i))out.push(latin(nativeRuntimeMemoryFor(rows).bytes(rows,i*0x430+0x102,0x100)));return out;}
 function snapshot(){
  if(!inAdoptionCenter())return{available:false,pets:[],breeds:[],room:false};
  const out=scenePets(),popup=createNativeCasePetPopup(world),pets=[];
  for(let i=0;i<count();i++){const pet=info(i),reason=pet.flag5bbb2?'newborn':!nil(pet.field5bc10)?'mother':out.has(rowId(i))?'out':null;pets.push({id:id(i),name:name(i),breed:latin(bytes(popup.displayName(i))),female:!!pet.flag5bbb0,reason});}
  return{available:true,pets,breeds:breeds(),room:world.nativeAdoptionRehome?.room()??false};
 }
 const path=petName=>`${root()}\\Adopted Petz\\${petName}.pet`;
 // The pet's saved file (a put-away pet was saved when it was put away).
 function file(value){const i=indexOf(value);if(i<0)return null;const data=filesystem.fileBytes(path(name(i)));return data?{name:name(i),data:encodeNativeRehomingFile(data)}:null;}
 const ansi=text=>Uint8Array.from(text+'\0',c=>c.charCodeAt(0)&255);
 // The pet leaves the player for good through the removal shared with Cheat Options' Delete pet (native-pet-removal.js).
 function* surrenderTask(value){const i=indexOf(value);if(i<0||!inAdoptionCenter())return false;return yield* removeNativeRosterPetTask(world,i);}
 // A pet from another player visits: the file is checked here as on the page, read by the
 // game's own loader (4d8eb0, its checksums and full read) into a new LoadInfo and PetzInfo
 // from a private session path, and comes out of the Door (bringOut above).
 function* visitTask(data){
  const rehome=world.nativeAdoptionRehome;if(!rehome)return{out:false,reason:'busy'};
  if(!inAdoptionCenter())return{out:false,reason:'away'};
  const petName=readRehomingPet(data,{breeds:new Set(breeds())}).name,h=heap();
  const folder=`${root()}\\Rehoming`,target=`${folder}\\visitor.pet`;if(!filesystem.directoryExists(folder))filesystem.createDirectory(folder);
  const now=Math.floor(Date.now()/1000);filesystem.mountFile({path:target,bytes:data.slice(),stat:{ctime:now,mtime:now}});
  const headerRaw=call('allocateNativePetConstruction',0x430),infoRaw=call('allocateNativePetConstruction',0x5bc88);
  const descriptor=nativeLoadInfoStorage(h.bytes(headerRaw,0,0x430));createNativeBreedLoadInfo(world).construct(descriptor,-1,null);h.bytes(infoRaw).fill(0);
  const info=constructNativePetzInfo(infoRaw,world);let out=false;
  try{
   const valid=yield* createNativePetSaveFileLoading(world).loadTask(ansi(target),descriptor,info,null,false);
   if(valid){clearNativeRehomingOwner(world,info);out=rehome.bringOut(descriptor,info,petName);}
  }finally{filesystem.removeFile(target);if(!out)createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);call('freeNativePetConstruction',headerRaw);}
  return out?{out:true,name:petName}:{out:false,reason:'busy'};
 }
 // The Petz Profile's own words. Its initialization (4140d0, native-petz-profile.js) fills the Petz Info template (string 0x1bdd)
 // with: owner, breed (the row's +330 for a purebred, else string 0x1be3), gender (0x1be4/5), "Adopted:"/"Born:" (0x1bdf/0x1be0)
 // and the date (the family record's +14 or else +18, "%B %#d, %#Y"), the age word (4d7170: four words of the species, or of the
 // breed where the row's flags say so; the age trait picks one: to 5, to 11, to 29, older), "Spayed"/"Neutered" (0x1be1/2) and
 // Yes/No (0x1be6/7), MatchStatus, for a female whose row lacks flag bit 3 "Pregnant:" (0x1be8) and Yes/No, the certificate and
 // ten mini-game numbers. The same template is filled here, with a blank for the owner, MatchStatus and the certificate, and the
 // lines 1 to 5 and 7 (breed, gender, adopted or born, age, spayed or neutered, pregnant) are returned as [label, value] rows.
 // pet: {id} for a roster pet (its PetzInfo, as the profile reads it), or {species, breed, facts} with the facts a server's
 // strict reader found in a listed pet's file (server/petz/pet_file.py); those are checked here, being another computer's answer.
 const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
 function describe(pet){
  let index=-1,species,breed,f;
  if(typeof pet?.id==='string'){index=indexOf(pet.id);if(index<0)return null;const i=info(index),a=i.field5bbb4,data=new DataView(row(index).buffer,row(index).byteOffset,0x430),flags=data.getUint32(0x314,true);
   species=data.getInt32(0x310,true)===0?'cat':'dog';breed=latin(row(index).subarray(0x330));
   f={age:nativePetzInfoTraits(i.field9b0?.field0)?.[8]?.field4|0,female:i.flag5bbb0!==0,fixed:i.flag5bbb1!==0,pregnant:!nil(i.field5bb90),born:!nil(a.field0),date:(a.field14||a.field18)|0,purebred:!!a.flag30,noPregnancyLine:((flags>>>3)&1)===1};}
  else{const g=pet?.facts;if(!g||!['cat','dog'].includes(pet.species)||typeof pet.breed!=='string'||pet.breed.length<1||pet.breed.length>255||/[^\x20-\x7e\xa0-\xff]/.test(pet.breed))return null;
   if(['female','fixed','pregnant','born','purebred','noPregnancyLine'].some(k=>typeof g[k]!=='boolean')||!Number.isInteger(g.age)||g.age<0||g.age>100||!Number.isInteger(g.date)||g.date<-0x80000000||g.date>0x7fffffff)return null;
   species=pet.species;breed=pet.breed;f=g;}
  const h=heap(),raw=h.registerStackStorage(new Uint8Array(0x2400)),at=(o,n)=>h.bytes(raw,o,n),ansi0=(o,text)=>{const out=at(o,0x100);out.fill(0);out.set(Uint8Array.from(text.slice(0,0xff),c=>c.charCodeAt(0)&255));return out;};
  try{
   const shell=world.getShlGlobals(),load=(id,o,n=0x40)=>{call('loadStringA',shell.field518,id,at(o,n),n);return at(o,n);};
   // 4d7170: the species' four age words, or the breed's own from the Case icon cache.
   const type=f.born?1:0;let text=h.readPointer(world.global66a948,(species==='cat'?8:0)+type*4);
   if(index>=0){const flags=new DataView(row(index).buffer,row(index).byteOffset,0x430).getUint32(0x314,true);if((flags&8)||!(flags&1)||(flags&16)){const own=h.readPointer(createNativeCaseIconCache(world).get(world.global66a920,row(index)),8+type*4);if(bytes(own)[0]!==0)text=own;}}
   const words=latin(bytes(text)).split(/[\x09-\x0d ]+/).filter(Boolean),category=f.age>=0&&f.age<=5?0:f.age>=6&&f.age<=11?1:f.age>29?3:2;
   const time=at(0,4);new DataView(time.buffer,time.byteOffset,4).setInt32(0,f.date,true);const tm=f.date?call('localtime',time):null,t=nil(tm)?null:bytes(tm),td=t&&new DataView(t.buffer,t.byteOffset,t.length),month=td?td.getInt32(16,true):-1;
   const date=month>=0&&month<12?ansi0(0x400,`${MONTHS[month]} ${td.getInt32(12,true)}, ${td.getInt32(20,true)+1900}`):load(0x1c02,0x400);
   const blank=ansi0(0x100,' '),pregnant=f.female&&!f.noPregnancyLine;
   const out=at(0x1400,0x1000);out.fill(0);
   call('sprintf',out,load(0x1bdd,0xa00,0x200),blank,f.purebred?ansi0(0x200,breed):load(0x1be3,0x200),load(f.female?0x1be4:0x1be5,0x300),load(f.born?0x1be0:0x1bdf,0x340),date,ansi0(0x500,words[category]??''),load(f.female?0x1be1:0x1be2,0x380),load(f.fixed?0x1be6:0x1be7,0x3c0),blank,pregnant?load(0x1be8,0x600):blank,pregnant?load(f.pregnant?0x1be6:0x1be7,0x640):blank,blank,0,0,0,0,0,0,0,0,0,0);
   const lines=latin(out).split('\r\n'),rows=[];for(const n of [1,2,3,4,5,7]){const m=/^\s*(.*?)\s*\t+\s*(.*?)\s*$/.exec(lines[n]??'');if(m&&m[1]&&m[2])rows.push([m[1],m[2]]);}
   return{rows};
  }finally{h.releaseStackStorage(raw);}
 }
 const visitor=()=>world.nativeAdoptionRehome?.status()??null;
 return{snapshot,file,describe,visitor,surrender:value=>run(()=>surrenderTask(value)),visit:text=>run(()=>visitTask(decodeNativeRehomingFile(text))),sendHome:()=>run(function*(){return world.nativeAdoptionRehome?.sendHome()??false;}),forget:()=>world.nativeAdoptionRehome?.forget()};
}
