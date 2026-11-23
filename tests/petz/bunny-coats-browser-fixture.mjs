// Browser check helper for tests/petz/check_browser_bunny_coats.py (bunny coats, web/petz/native-bunny-coats.js).
// The check picks bunnies in the Adoption Center through the game's own Pick A Pet; this module, loaded where the
// game runs, only answers the next picked bunny's LnZ load: with a chosen LnZ seed (a coat code), or with the LnZ
// text of a kit made here from two picked bunnies, as a newborn's is loaded from its mother's file.
import {createNativeLnzLoading} from '../../web/petz/native-lnz-loading.js';
import {getNativeBreedVtableEvidence} from '../../web/petz/native-breed-startup-values.js';
import {createNativeLnzObjectCopy} from '../../web/petz/native-lnz-object-copy.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativeLnzDestruction} from '../../web/petz/native-lnz-destruction.js';
import {createNativeLnzMaterializedWriting} from '../../web/petz/native-lnz-materialized-writing.js';
import {createNativeLnzOffspringAppearance} from '../../web/petz/native-lnz-offspring-appearance.js';
import {createNativeGenomeReproduction} from '../../web/petz/native-genome-reproduction.js';
import {createNativeGenomeStartup} from '../../web/petz/native-genome-startup.js';
import {createNativePetBiorhythmUpdate} from '../../web/petz/native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from '../../web/petz/native-pet-lnz-geometry.js';
import {createNativePetPicture} from '../../web/petz/native-pet-picture.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {nativeBunnyCoat,nativeBunnyKitWhole} from '../../web/petz/native-bunny-coats.js';
import {signatureForInfo} from './native-pig-bunny-appearance-fixture.mjs';
import {bunnyAreaSources,bunnyAreaNames} from './bunny-coat-areas.mjs';

const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
const nil=value=>value===null||value===0;
const state=world=>world.bunnyCoatCheck??={picks:0,armed:null,kits:[]};
const slotPet=(world,slot)=>world.global66aacc.execution[`field${(0x3cf0+slot*16).toString(16)}`];

// The two Adoption Center slots: null, or {out: the pet has come out of the Door (Pet +3e0c clear), bunny}.
export function slots(R){
 const {world}=R.owners;
 return[0,1].map(slot=>{const pet=slotPet(world,slot);if(nil(pet))return null;const e=pet.execution;return{out:!(Number(e.flag3e0c)&255),bunny:getNativeBreedVtableEvidence(e.field0)?.name==='Bunny.cat'};});
}
// Whether the Door is locked (Want Door Locked, Shell +3f2, which the Door follows in +3c66): a locked Door sends a
// pet dropped at it back (State 13).
export function doorLocked(R){
 const {world}=R.owners,door=world.global66aacc.execution.field3d1c.execution;
 return Boolean(Number(world.getShlGlobals().flag3f2)&255)||Boolean(Number(door.flag3c66)&255);
}
const pagePoints=R=>{const {world,windows}=R.owners,client=windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect();return{client,page:(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight})};};
// A point of the page over the scruff of a slot's pet (model ball 2, as tests/petz/check_browser_rehoming.py finds
// its visitor's), for the right mouse button; {missing:true} while no pixel of it shows.
export function scruff(R,{slot}){
 const {world}=R.owners,pet=slotPet(world,slot);if(nil(pet))return null;
 const {client,page}=pagePoints(R),e=pet.execution,contact=createNativePettingContact(pet,world),ball=contact.getModelBall(2);
 for(let y=Math.max(0,e.field144);y<Math.min(client.clientHeight,e.field14c);y+=2)for(let x=Math.max(0,e.field140);x<Math.min(client.clientWidth,e.field148);x+=2){
  if(contact.pickCartesianBall(e.field3080,{x:e.field140,y:e.field144},{x,y})===ball)return page(x,y);}
 return{missing:true};
}
// A slot's pet and the Door (Sprite_Door, the Adoption sprite's +3d1c): the pet's state (9 while it is carried),
// whether the cursor holds it, and how far it is from the Door's middle, with both places in page coordinates.
export function place(R,{slot}){
 const {world}=R.owners,s=world.global66aacc.execution,pet=slotPet(world,slot);if(nil(pet))return null;
 const {page}=pagePoints(R),d=s.field3d1c.execution,centre={x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1},e=pet.execution,p=createNativePetRelativePoint(world).relativePoint(pet,{},pet);
 return{state:pet.stateMachine.field4,held:e.field3c38===world.global66a338,distance:Math.round(Math.hypot(p.field0-centre.x,p.field4-centre.y)),pet:page(p.field0,p.field4),door:page(centre.x,centre.y)};
}

// Answers the next picked bunny's LnZ load. seed: the adult LnZ's seed (the young one then follows it, as in every
// load). kit: the number of a kit made by makeLitter; both LnZ are then read from the kit's own text.
export function armPick(R,{seed=null,kit=null}){
 const {world}=R.owners,check=state(world),normal=world.initializeNativeBreedNormal;
 requireValue(typeof normal==='function'&&check.armed===null,'One armed pick at a time, on the game\'s own initializer');
 requireValue((seed===null)!==(kit===null),'A seed or a kit');
 const source=kit===null?null:check.kits[kit]?.aggregate;requireValue(kit===null||source,'A kit made by makeLitter and not yet released');
 const restore=()=>{world.initializeNativeBreedNormal=normal;check.armed=null;};
 check.armed={seed,kit};
 world.initializeNativeBreedNormal=function(actor,...args){
  if(getNativeBreedVtableEvidence(actor.execution.field0)?.name!=='Bunny.cat')return normal.call(this,actor,...args);
  const prior=world.loadPetLnzMember;let member=0;
  world.loadPetLnzMember=function(owner,lnz,path,reference,inputSeed){
   const index=owner===actor?member++:-1;let used=inputSeed;
   if(index===0&&seed!==null)used=seed;
   if(source&&(index===0||index===1)){createNativeLnzObjectCopy(world).copyText(lnz,index===0?source.field1e274:source.field3c4e8);used=source.field5a75c;}
   if(prior)prior.call(this,owner,lnz,path,reference,used);else createNativeLnzLoading(world).load(lnz,path,reference,used);
  };
  try{const result=normal.call(this,actor,...args);requireValue(member>=2,'The adult and the young LnZ were loaded');check.picks++;return result;}
  finally{if(prior===undefined)delete world.loadPetLnzMember;else world.loadPetLnzMember=prior;restore();}
 };
 return check.picks;
}
// Whether pick number `count` has arrived in `slot`.
export function picked(R,{slot,count}){
 const {world}=R.owners,check=state(world),pet=slotPet(world,slot);
 // 4ddfe0 puts the new pet in the slot before it initializes it, so a finished pick is in its slot.
 return check.picks===count&&check.armed===null&&!nil(pet)&&!nil(pet.execution.field4b64);
}
// A slot's bunny: its stored LnZ seed, the coat that seed says, its adult texture names and its paint count.
export function describe(R,{slot}){
 const {world,heap}=R.owners,pet=slotPet(world,slot);requireValue(!nil(pet),'A pet in the slot');
 const info=pet.execution.field4b64,aggregate=info.field1414,look=signatureForInfo(info,heap),seed=aggregate.field5a75c>>>0;
 return{seed,coat:nativeBunnyCoat(seed),textures:look.adult.textures.map(path=>path.split('\\').at(-1)),paint:look.adult.paint.length,
  colours:{belly:look.adult.balls[2][0],chest:look.adult.balls[6][0],head:look.adult.balls[24][0],earLeft:look.adult.balls[8][0],earRight:look.adult.balls[10][0],frontFoot:look.adult.balls[22][0],hindFoot:look.adult.balls[34][0],tail:look.adult.balls[43][0]},signature:look};
}
// The slot's bunny at an age (12 is the young look, 100 the adult one: 57da00 blends the two LnZ by the age trait),
// and its picture as the game takes it for the Case (Pet +474): the DIB's bytes.
// turn: the picture's pose is the pet's portrait pose (PetzInfo +44f0, the 77 DWORDs a breed's [Head Shot] fills:
// +40 is the body's rotation, 256 to a full turn). For a side view the rotation is moved by `turn` for this one
// picture and put back, so the same drawing routine shows the pet from another side.
export function portrait(R,{slot,age,turn=0}){
 const {world,heap}=R.owners,pet=slotPet(world,slot);requireValue(!nil(pet),'A pet in the slot');
 const info=pet.execution.field4b64,trait=nativePetzInfoTraits(info.field9b0.field0)[8];
 createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,age);createNativePetLnzGeometry(pet,world).reload();pet.execution.field3e44=age;
 const pose=heap.bytes(pet.execution.field4b64,0x44f0,0x134),view=new DataView(pose.buffer,pose.byteOffset,0x134),rotation=view.getInt32(0x40,true);
 if(turn)view.setInt32(0x40,(rotation+turn)|0,true);
 try{createNativePetPicture(world).capture(pet);}
 finally{if(turn){const live=heap.bytes(pet.execution.field4b64,0x44f0,0x134);new DataView(live.buffer,live.byteOffset,0x134).setInt32(0x40,rotation,true);}}
 const picture=heap.readPointer(pet.execution.field4b64,0x1404),handle=heap.readPointer(picture,4),bytes=Array.from(world.globalLock(handle));world.globalUnlock(handle);
 return bytes;
}
// An LnZ's own text, as a save writes it (46f4d0: 46f580 into a new stream when the LnZ has none).
function ensureText(world,lnz){
 if(!nil(lnz.field8b4))return;
 createNativeLnzSaveReading(world).construct(lnz);createNativeLnzMaterializedWriting(world).write(lnz,lnz.field8b4);world.putNativeLnzOutputStream(lnz.field8b4,0);
}
// Kits of the two slots' bunnies: the gametes and the litter's genome as PetSprite::Mate 57f1b0 makes them
// (4bd3e0, 4bca20), then the appearance 4c7a30 of each kit. Nothing is saved and neither pet is left pregnant.
// Returns, for each kit, its seed, whether it takes a whole coat, and which parent each body area is from.
export function makeLitter(R,{mother,father,count}){
 const {world,heap}=R.owners,check=state(world),dam=slotPet(world,mother),sire=slotPet(world,father);
 requireValue(!nil(dam)&&!nil(sire)&&dam!==sire,'Two picked bunnies');
 const info=pet=>pet.execution.field4b64,reproduction=createNativeGenomeReproduction(world),objects=createNativeLnzObjectConstruction(world);
 for(const pet of[dam,sire])createNativeGenomeStartup(pet,world).ensureLnzGenes(info(pet).field5bb88);
 const gamete=pet=>{const raw=world.allocateNativePetConstruction(12),vector=reproduction.vector(raw);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=world.allocateNativePetConstruction(0);reproduction.createGamete(info(pet).field5bb88,raw);return raw;};
 // A gamete is given up as Mate gives it up once the genome is combined: its chromosomes (4be7f0), its row and itself.
 const startup=createNativeGenomeStartup(dam,world),release=raw=>{const vector=reproduction.vector(raw),chromosomes=vector.field0;for(let i=0;i<vector.field4;i++){const chromosome=heap.readPointer(chromosomes,i*4);if(!nil(chromosome)){startup.deleteChromosome(chromosome,1);heap.writePointer(chromosomes,i*4,null);}}if(!nil(chromosomes))world.freeNativePetConstruction(chromosomes);world.freeNativePetConstruction(raw);};
 requireValue(nil(info(dam).field5bb90),'The mother is not pregnant');
 const paternal=gamete(sire),maternal=gamete(dam),genome=reproduction.combine(world.allocateNativePetConstruction(24),maternal,paternal);
 release(paternal);release(maternal);
 info(dam).field5bb90=genome;
 const parents={dam:signatureForInfo(info(dam),heap),sire:signatureForInfo(info(sire),heap)},rows=[];
 try{
  for(let i=0;i<count;i++){
   const kit=makeKit(world,heap,objects,dam,sire),aggregate=kit.aggregate;
   const look=signatureForInfo({field1414:aggregate},heap),seed=aggregate.field5a75c;
   check.kits.push(kit);
   const adult=bunnyAreaSources(look.adult,parents.dam.adult,parents.sire.adult),young=bunnyAreaSources(look.young,parents.dam.young,parents.sire.young);
   rows.push({kit:check.kits.length-1,seed,whole:nativeBunnyKitWhole(seed),areas:Object.fromEntries(bunnyAreaNames.map((area,n)=>[area,adult[n]])),young:Object.fromEntries(bunnyAreaNames.map((area,n)=>[area,young[n]])),textures:look.adult.textures.map(path=>path.split('\\').at(-1))});
  }
  // One more kit, made and given up at once, with the native memory in use before and after: by now every texture
  // and breed a kit needs is loaded, so a difference would be memory that making a kit leaves behind.
  const before=heap.diagnostics();releaseKit(world,makeKit(world,heap,objects,dam,sire));
  return{kits:rows,probe:{before,after:heap.diagnostics()}};
 }finally{
  // The litter's genome is given up as Mate gives it up when a conception fails (4bcdc0, then the allocation).
  info(dam).field5bb90=null;startup.destroy(genome);world.freeNativePetConstruction(genome);
 }
}
// A kit as 4c7a30 makes it, with its two LnZ texts written, and the three allocations it stands in.
function makeKit(world,heap,objects,dam,sire){
 const raw=world.allocateNativePetConstruction(0x5a764),aggregate=objects.construct(raw),name={field0:world.allocateNativePetConstruction(1)};heap.bytes(name.field0,0,1)[0]=0;
 createNativeLnzOffspringAppearance(world).generate(aggregate,dam,sire,new Uint8Array(1),name);
 ensureText(world,aggregate.field1e274);ensureText(world,aggregate.field3c4e8);
 return{raw,aggregate,name};
}
// A kit given up as Mate gives one up (4c7200 for the LnZ object, then its allocation), and the name 4c7a30 left.
function releaseKit(world,kit){
 createNativeLnzDestruction(world).destroyAggregate(kit.aggregate);world.freeNativePetConstruction(kit.raw);world.freeNativePetConstruction(kit.name.field0);
}
// Gives up every kit makeLitter kept for showing. A bunny picked with a kit's text has its own copy of that text.
export function releaseLitter(R){
 const {world,heap}=R.owners,check=state(world);
 for(const kit of check.kits.splice(0))releaseKit(world,kit);
 return heap.diagnostics();
}
// The native memory in use (allocations, global blocks and locks, bytes), as the game's close reports it.
export const memory=R=>R.owners.heap.diagnostics();
