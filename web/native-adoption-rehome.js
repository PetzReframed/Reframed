// Port addition (owner request): rehoming at the Adoption Center. Petz 5 has
// none. A small "Rehome a Pet" button takes the left end of the Adoption
// Center's Go To row (Sprite_Adpt button 3, rect +3c90): Go To is narrowed by
// the button's width and keeps its own hit test, press and label; the new
// button runs its own press beside the four originals. Both are drawn from the
// Go To art (ButtD and its pressed frame ButtD+1): the new button takes the
// art's left part and its right bevel, the narrowed Go To the art's left bevel
// and the rest, so each keeps the original edges. A white house with a heart
// is drawn on the new button. Pressing it asks the page to open the rehoming
// dialog (browser-rehoming.js). Deployment key adoption.rehome: hidden leaves
// the Go To row unchanged; disabled draws the button greyed and inert.
// When the deployment allows other players to adopt rehomed pets
// (PETZ_REHOMING_ENABLED), Pick A Pet's breed menu gets a "Petz Looking for a
// Home" row after Random (NATIVE_ADOPTION_LOOKING_COMMAND, key adoption.looking_for_home);
// choosing it opens the page's list of those pets for the slot Pick A Pet was
// pressed on (+3d04).
// A pet chosen there comes out as a visitor: the slot's adoption pet, made as
// 4ddfe0 makes one, except that its LoadInfo and PetzInfo are the pet file's,
// read by the game's own pet-file loader (4d8eb0) and bound to the new actor
// as the Case binds a roster pet (4e37b0), and it takes a fresh adoption id
// (getUniqueId(3000)) as 4ddfe0 gives every adoption pet. It walks in through the
// Door, can be petted and played with, and is adopted with Adopt Now (naming
// dialog showing its own name, which cannot be changed there, and asking for the
// owner as usual, then the pledge); before Adopt Now completes it, the page must
// have the server accept the adoption (adoptTask), or the pet is treated as
// declined. A player who already has a pet of that name (the naming dialog's own
// comparison; the file is named after the pet) cannot bring it out. A locked
// Door (Shell +3f2, the lock on the Door) does not hold the visitor in State 13,
// so it can always go back in; it already comes out through a locked Door.
// Its age is kept: Adopt Now's Age 12 is for new pets. Like any adoption pet it is gone when it walks out through the Door
// (dropped there), when the player leaves the Adoption Center (KillPetz) or
// when Adopt Now adopts another pet. The visit counts world updates
// (visitSeconds x 20) while no modal dialog is open (Shell +550); at the limit
// it gets Goal 25 EnterPetDoor at priority 99, as a pet leaving on its own
// does, and walks back in through the Door. One visitor at a time.
// The page's operations (createNativeRehomingOperations) list the roster, read
// a pet's file, return a pet and bring out a visitor. Returning runs the Petz
// Profile's Return (40def0, native-petz-profile.js) after the page's own
// confirmation, so its rules stay the original's: a pet out in a room, a
// dependent newborn and a mother of one cannot be returned. Its file is deleted
// instead of moved to Returned Petz, so it cannot come back.
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {removeNativeRosterPetTask} from './native-pet-removal.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {nativeLoadInfoStorage,createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {readRehomingPet} from './browser-rehoming-pet-file.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativePetSaveFileLoading} from './native-pet-save-file-loading.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';

export const NATIVE_ADOPTION_REHOME_CONTROL='adoption.rehome',NATIVE_ADOPTION_REHOME_SHARE_CONTROL='adoption.rehome.share',NATIVE_ADOPTION_LOOKING_CONTROL='adoption.looking_for_home';
const WIDTH=30,LEFT_BEVEL=6,RIGHT_BEVEL=5;
const COLORS=Object.freeze({glyph:[0xff,0xff,0xff],shadow:[0x0d,0x2f,0x3f],heart:[0xf0,0x3c,0x6e],disabled:[0x47,0x7e,0x9e]});
// A house with a heart on its front, 16 x 16 pixels.
const HOUSE=Object.freeze(['.......WW.......','......WWWW......','.....WWWWWW.....','....WWW..WWW....','...WWW....WWW...','..WWW......WWW..','.WWW........WWW.','WWWW........WWWW','.WW..........WW.','.WW.HHH..HHH.WW.','.WW.HHHHHHHH.WW.','.WW.HHHHHHHH.WW.','.WW..HHHHHH..WW.','.WW...HHHH...WW.','.WW....HH....WW.','.WWWWWWWWWWWWWW.']);
const nil=x=>x===null||x===0||x===undefined;
const latin=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));};
// Pet files cross the worker boundary as base64 text.
export const encodeNativeRehomingFile=data=>{let s='';for(let i=0;i<data.length;i+=32768)s+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(s);};
export const decodeNativeRehomingFile=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
// The question Adopt Now asks the page before it completes a visitor's adoption: a
// dialog intent the application resolves with 1 (the server accepted) or 0.
export const NATIVE_REHOMING_CONFIRM=Object.freeze({address:0,port:'rehoming-confirm'});

export function createNativeAdoptionRehome(world,{policy,shared=false,label='Petz Looking for a Home',visitSeconds=60,open=()=>{}}={}){
 const button=!!policy&&!policy.hidden(NATIVE_ADOPTION_REHOME_CONTROL),lookingShown=!!policy&&shared&&!policy.hidden(NATIVE_ADOPTION_LOOKING_CONTROL);
 if(!button&&!lookingShown)return null;
 const states=new WeakMap(),frames=createNativeFilmstripFrames(world);let textures=null,pending=-1,visitor=null;
 const state=s=>{let st=states.get(s);if(!st){st={full:null,pressed:false};states.set(s,st);}return st;};
 const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
 // Geometry (4ddbb0), after the four button rectangles: the Go To row's art rectangle is kept, Go To is narrowed.
 function layout(s){if(!button)return;const st=state(s);st.full=rect(s.field3c90,s.field3c94,s.field3c98,s.field3c9c);s.field3c90=(st.full.field0+WIDTH)|0;}
 function bounds(s){const f=state(s).full;return f&&rect(f.field0,f.field4,(f.field0+WIDTH)|0,f.fieldc);}
 const enabled=()=>policy.allowed(NATIVE_ADOPTION_REHOME_CONTROL);
 // Sprite_Adpt input (4dd770), beside its button loop: press, then release over the button.
 function input(actor,x,y,down,up,blocked,dirty){
  tick(actor);
  const s=actor.execution,st=state(s),r=bounds(s);if(!r)return false;
  const inside=x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc;
  if(blocked||!enabled()){if(st.pressed){st.pressed=false;dirty(r);}return false;}
  if(down&&inside){st.pressed=true;world.getShlGlobals().field514=10;dirty(r);return false;}
  if(up&&st.pressed){st.pressed=false;dirty(r);if(inside){open('rehome');return true;}}
  return false;
 }
 // Pixel access to the drawing destination (the world's 24-bit bottom-up back buffer, BGR; or 8-bit).
 function pixels(destination,body){
  const t=textures??=createNativeTextureDrawing(world),bits=t.bitDepth(destination);if(bits!==24&&bits!==8)return;
  const area=t.rectangle(destination,{}),origin=t.origin(destination,{}),stride=t.stride(destination),data=t.lock(destination),size=bits>>3,height=(area.fieldc-area.field4)|0,width=(area.field8-area.field0)|0;
  const at=(x,y)=>{const col=(origin.field0+x)|0,row=(height-origin.field4-y-1)|0;if(col<0||col>=width||row<0||row>=height)return -1;const i=(Math.imul(stride,row)+Math.imul(col,size))|0;return i<0||i+size>data.length?-1:i;};
  try{body({bits,get:(x,y)=>{const i=at(x,y);return i<0?null:data.slice(i,i+size);},set:(x,y,v)=>{const i=at(x,y);if(i>=0&&v)data.set(v,i);},put:(x,y,c)=>{const i=at(x,y);if(i<0)return;if(size===1)data[i]=c;else{data[i]=c[2];data[i+1]=c[1];data[i+2]=c[0];}}});}finally{t.unlock(destination);}
 }
 const copy=(px,x0,x1,y0,y1)=>{const cols=[];for(let x=x0;x<x1;x++){const col=[];for(let y=y0;y<y1;y++)col.push(px.get(x,y));cols.push(col);}return cols;};
 const paste=(px,cols,x0,y0)=>cols.forEach((col,i)=>col.forEach((v,j)=>px.set(x0+i,y0+j,v)));
 // Sprite_Adpt drawing (4deba0), for the Go To row. A filmstrip frame is drawn whole (the
 // original blit takes no clip), so both buttons are composed from drawn Go To art: the
 // new button from the art in its own state (left part and right bevel), then the art in
 // Go To's state with its left bevel copied to the narrowed left edge.
 function drawGoTo(drawing,strip,index,destination,s){
  const st=state(s),f=st.full,whole=f??rect(s.field3c90,s.field3c94,s.field3c98,s.field3c9c);
  if(!f)return drawing.draw(strip,index,destination,whole,whole,253);
  const own=((frames.find(strip,'ButtD')+(st.pressed?1:0))<<16)>>16,left=f.field0,top=f.field4,bottom=f.fieldc;let button=null,bevel=null;
  drawing.draw(strip,own,destination,f,f,253);
  pixels(destination,px=>{button=copy(px,left,(left+WIDTH-RIGHT_BEVEL)|0,top,bottom).concat(copy(px,(f.field8-RIGHT_BEVEL)|0,f.field8,top,bottom));});
  drawing.draw(strip,index,destination,f,f,253);
  pixels(destination,px=>{bevel=copy(px,left,(left+LEFT_BEVEL)|0,top,bottom);if(button)paste(px,button,left,top);paste(px,bevel,(left+WIDTH)|0,top);});
 }
 // Nearest game-palette entries (662cd8, BGRA) for an 8-bit surface.
 function palette(){
  const table=world.global662cd8;if(!(table instanceof Uint8Array)||table.length<1024)return null;const out={};
  for(const [name,[r,g,b]]of Object.entries(COLORS)){let best=0,score=Infinity;for(let i=0;i<256;i++){const dr=table[i*4+2]-r,dg=table[i*4+1]-g,db=table[i*4]-b,d=dr*dr+dg*dg+db*db;if(d<score){score=d;best=i;}}out[name]=best;}
  return out;
 }
 // After the four buttons: the house with a heart on the new button (white with a dark shadow, as the labels).
 function draw(drawing,strip,destination,s){
  const st=state(s),r=bounds(s);if(!r)return;
  pixels(destination,px=>{
   const colors=px.bits===8?palette():COLORS;if(!colors)return;const put=(x,y,c)=>{if(x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc)px.put(x,y,c);};
   const on=enabled(),shift=st.pressed?1:0,gx=((r.field0+r.field8-HOUSE[0].length)>>1)+shift,gy=((r.field4+r.fieldc-HOUSE.length)>>1)+shift;
   for(let pass=0;pass<3;pass++)for(let j=0;j<HOUSE.length;j++)for(let i=0;i<HOUSE[j].length;i++){const c=HOUSE[j][i];
    if(pass===0&&c==='W'&&on)put(gx+i+1,gy+j+1,colors.shadow);
    else if(pass===1&&c==='W')put(gx+i,gy+j,on?colors.glyph:colors.disabled);
    else if(pass===2&&c==='H')put(gx+i,gy+j,on?colors.heart:colors.disabled);}
  });
 }
 // Pick A Pet's breed menu (4dddc0): the row's label and state (greyed while a visitor is out), or null for no row.
 function looking(){if(!lookingShown)return null;return{label:Uint8Array.from(label+'\0',c=>c.charCodeAt(0)&255),state:policy.allowed(NATIVE_ADOPTION_LOOKING_CONTROL)&&!live()?0:3};}
 // The row was chosen: Pick A Pet's slot (+3d04) waits for the page's pet; 4ddfe0 would clear +3d04 too.
 function choose(){if(!lookingShown||!policy.allowed(NATIVE_ADOPTION_LOOKING_CONTROL)||live())return;const s=world.global66aacc?.execution;pending=s?s.field3d04:-1;if(s)s.field3d04=-1;open('adopt');}
 const slotRef=(s,i)=>s['field'+(0x3ce4+i*16).toString(16)];
 // The visitor is out while it holds an Adoption Center slot of the current sprite.
 function live(){if(!visitor||visitor.outcome)return false;const s=world.global66aacc?.execution;if(nil(s)||![0,1].some(i=>slotRef(s,i).fieldc===visitor.pet)){visitor.outcome='home';return false;}return true;}
 // Each Adoption Center update: the visit's clock, counted while no modal dialog is open.
 function tick(){
  if(!live()||visitor.leaving||world.getShlGlobals().field550!==0)return;
  if(++visitor.ticks>=Math.max(1,visitSeconds)*20)sendHome();
 }
 // Goal 25 EnterPetDoor at priority 99 (emotion behaviour 5357xx's AddGoal, native-pet-emotion-behavior.js).
 function* addGoalTask(owner,id,priority){
  const h=nativeRuntimeMemoryFor(owner),raw=h.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(h,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),empty=world.getNativeNullSprite();
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const goal=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));let fresh=true,made=null;
  try{links.assign(second,empty);links.assign(first,empty);createNativeGoalTokens(owner,world).constructParameterizedGoal(goal,id,priority,first,second,-1,-1,-1);fresh=false;made=goal;
   yield* createNativeGoalInsertion(owner,world).addGoalTask(owner.execution.field3d50,goal);notifications.destroyGoal(goal);made=null;h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(made)notifications.destroyGoal(made);if(fresh){links.destroy(first,0);links.destroy(second,0);}h.releaseStackStorage(raw);}throw error;}
 }
 function sendHome(){if(!live()||visitor.leaving)return false;visitor.leaving=true;runNativeSynchronousTask(addGoalTask(visitor.pet,25,99));return true;}
 // Adopt Now (4de7a0), after the naming dialog and the pledge for a slot pet: a visitor's
 // adoption completes only when the page has had the server accept it.
 function* adoptTask(pet){
  if(!visitor||visitor.pet!==pet||visitor.outcome)return true;
  const accepted=(yield Object.freeze({kind:'dialog',module:null,id:0,parent:null,procedure:NATIVE_REHOMING_CONFIRM,param:null}))===1;
  if(accepted)visitor.outcome='adopted';else{visitor.refused=true;sendHome();}
  return accepted;
 }
 const isVisitor=pet=>!!visitor&&visitor.pet===pet;
 // Adopt Now names this slot pet next (native-adoption-dialogs.js disables the name field for a visitor).
 let namingVisitor=false;const naming=pet=>{namingVisitor=isVisitor(pet);};
 // The visitor comes out (operations below): the slot pet of 4ddfe0, made from the loaded LoadInfo and PetzInfo.
 function bringOut(descriptor,info,name){
  const a=world.global66aacc,s=a?.execution,h=nativeRuntimeMemoryFor(a);if(nil(s)||!h||live())return false;
  const slot=[pending,0,1].find(i=>(i===0||i===1)&&nil(slotRef(s,i).fieldc));if(slot===undefined)return false;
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
  if(world.nativeBunnyLooks?.withAdoption)world.nativeBunnyLooks.withAdoption(()=>call('initializeNativeBreedNormal',pet,descriptor,0));else call('initializeNativeBreedNormal',pet,descriptor,0);
  ps.field39a8|=0x200;createNativePetActionMapping(world).invoke(pet,ps.field0,0x8c8,0x265,1,2);
  visitor={pet,name,ticks:0,leaving:false,outcome:null};return true;
 }
 function status(){if(!visitor)return null;live();return{name:visitor.name,outcome:visitor.outcome,leaving:visitor.leaving,seconds:Math.floor(visitor.ticks/20)};}
 return{layout,bounds,input,drawGoTo,draw,looking,choose,pressed:s=>state(s).pressed,width:WIDTH,adoptTask,isVisitor,naming,namingVisitor:()=>namingVisitor,bringOut,sendHome,status,forget:()=>{if(visitor?.outcome)visitor=null;}};
}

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
 // Breeds this game can take in: Pick A Pet's rows (the hidden Pig and Bunny only when they are on).
 function breeds(){const rows=world.global66a598,skip=world.nativePigsBunnies===true?0:(world.getShlGlobals().field278===2?1:0)+1,out=[];for(let i=0;i<Math.max(0,(world.global66a59c|0)-skip);i++)out.push(latin(nativeRuntimeMemoryFor(rows).bytes(rows,i*0x430+0x102,0x100)));return out;}
 function snapshot(){
  if(!inAdoptionCenter())return{available:false,pets:[],breeds:[]};
  const out=scenePets(),popup=createNativeCasePetPopup(world),pets=[];
  for(let i=0;i<count();i++){const pet=info(i),reason=pet.flag5bbb2?'newborn':!nil(pet.field5bc10)?'mother':out.has(rowId(i))?'out':null;pets.push({id:id(i),name:name(i),breed:latin(bytes(popup.displayName(i))),female:!!pet.flag5bbb0,reason});}
  return{available:true,pets,breeds:breeds()};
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
  // The pet keeps its name, and its file is named after it: a pet of the same name (as the naming dialog compares them) cannot be adopted beside it.
  for(let i=0;i<count();i++)if(name(i).toLowerCase()===petName.toLowerCase())return{out:false,reason:'name'};
  const folder=`${root()}\\Rehoming`,target=`${folder}\\visitor.pet`;if(!filesystem.directoryExists(folder))filesystem.createDirectory(folder);
  const now=Math.floor(Date.now()/1000);filesystem.mountFile({path:target,bytes:data.slice(),stat:{ctime:now,mtime:now}});
  const headerRaw=call('allocateNativePetConstruction',0x430),infoRaw=call('allocateNativePetConstruction',0x5bc88);
  const descriptor=nativeLoadInfoStorage(h.bytes(headerRaw,0,0x430));createNativeBreedLoadInfo(world).construct(descriptor,-1,null);h.bytes(infoRaw).fill(0);
  const info=constructNativePetzInfo(infoRaw,world);let out=false;
  try{
   const valid=yield* createNativePetSaveFileLoading(world).loadTask(ansi(target),descriptor,info,null,false);
   if(valid)out=rehome.bringOut(descriptor,info,petName);
  }finally{filesystem.removeFile(target);if(!out)createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);call('freeNativePetConstruction',headerRaw);}
  return out?{out:true,name:petName}:{out:false,reason:'busy'};
 }
 const visitor=()=>world.nativeAdoptionRehome?.status()??null;
 return{snapshot,file,visitor,surrender:value=>run(()=>surrenderTask(value)),visit:text=>run(()=>visitTask(decodeNativeRehomingFile(text))),sendHome:()=>run(function*(){return world.nativeAdoptionRehome?.sendHome()??false;}),forget:()=>world.nativeAdoptionRehome?.forget()};
}
