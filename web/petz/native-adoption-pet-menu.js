import {adoptionVariants} from './native-adoption-variants.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {nativePigsBunniesSkip} from './native-pigs-bunnies.js';
import {PETZ_SPECIES,PETZ_ENGINE_TYPES} from './species.js';
// Browser-only choices. 0xef02 is the Alley Cat variant. Original breed commands stay 3000 + descriptor row.
export const NATIVE_ADOPTION_RANDOM_COMMAND=0xef01;
const RANDOM_SPECIES=0xef03;
export const adoptionRandomSpecies=command=>PETZ_SPECIES[command-RANDOM_SPECIES];
export function nativeAdoptionEligibleBreedCount(world){
 const skip=nativePigsBunniesSkip(world,world.getShlGlobals().field278);
 return Math.max(0,(world.global66a59c|0)-skip);
}
function breedInfo(world,index){
 const rows=world.global66a598;
 return (Array.isArray(rows)?rows:nativeLoadInfoRows(rows))[index];
}
function breedFile(world,index){
 const bytes=breedInfo(world,index).field202;
 const path=typeof bytes==='string'?bytes:String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
 return path.split(/[\\/]/).pop();
}
function breedSpecies(world,index){
 const row=breedInfo(world,index);
 // A pig uses the dog engine and a bunny the cat engine. LoadInfo's special breed flag distinguishes them.
 const species=PETZ_SPECIES.find(s=>PETZ_ENGINE_TYPES[s.engine]===row.field310&&Boolean(s.breed)===Boolean(row.field314&8));
 if(species)return species;
 const file=breedFile(world,index).toLowerCase();
 return PETZ_SPECIES.find(s=>file.endsWith(s.extension));
}
export function adoptionSpeciesRows(world,species){
 const count=nativeAdoptionEligibleBreedCount(world),indices=[];
 for(let i=0;i<count;i++)if(!world.nativeContentSwitch?.breedOff(i)&&breedSpecies(world,i)===species)indices.push(i);
 return indices;
}

// Only the Adoption Center has the Random command. The Case uses the same
// numeric range for individual pets and must never group their names.
export function adoptionMenuRows(world,rows){
 if(rows[0]?.id!==NATIVE_ADOPTION_RANDOM_COMMAND)return rows;
 const sections=new Map(),groups=new Map(),result=[rows[0]];
 for(const row of rows.slice(1)){
  const index=row.id-3000,species=breedSpecies(world,index),file=breedFile(world,index),key=species.key+'|'+row.text.toLowerCase();
  let section=sections.get(species);
  if(!section){
   const random={...rows[0],id:RANDOM_SPECIES+PETZ_SPECIES.indexOf(species)};
   section={species:species.key,text:species.folder,uncheckedBitmap:row.uncheckedBitmap,state:0,type:0,children:[random]};
   sections.set(species,section);result.push(section);
  }
  let group=groups.get(key);
  if(!group){group={...row,children:[]};groups.set(key,group);section.children.push(group);}
  const variants=adoptionVariants.filter(v=>v.file.toLowerCase()===file.toLowerCase());
  group.children.push({id:row.id,text:variants.length?'Original':file,state:row.state,plain:true});
  for(const v of variants)group.children.push({id:v.command,text:v.label,state:row.state,plain:true});
 }
 for(const group of groups.values())if(group.children.length===1)group.children=null;
 return result;
}

export function adoptionVariantRow(world,variant){
 const count=nativeAdoptionEligibleBreedCount(world);
 for(let i=0;i<count;i++)if(!world.nativeContentSwitch?.breedOff(i)&&breedFile(world,i).toLowerCase()===variant.file.toLowerCase())return i;
 return -1;
}

// Sprite_Adpt Pick A Pet 4dddc0..4ddfda. Builds one MENUITEMINFOA row per
// installed breed (wID 3000+row) and queues command 9 at the button's top-right
// corner. Both watcher events are paused here; only a chosen breed (4ddfe0)
// resumes them. The breed count and descriptor/thumbnail vectors are live reads.
// getNativeAdoptionPetMenuStackBytes(340) supplies the original automatic bytes.
export function createNativeAdoptionPetMenu(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Adoption pet menu requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),shell=()=>call('getShlGlobals');
 const global=n=>world[n]===undefined?fail(n):world[n];
 let popup;
 function selectIcon(owner,descriptor){
  popup??=createNativeCasePetPopup(world);
  return popup.selectIcon(owner,descriptor);
 }
 function request(actor,slot){
  const heap=nativeRuntimeMemoryFor(actor),s=actor?.execution;if(!heap||!isNativeAdoptionSpriteTable(s?.field0))fail('canonical actual Adoption sprite');
  const bytes=call('getNativeAdoptionPetMenuStackBytes',0x154);if(!(bytes instanceof Uint8Array)||bytes.length!==0x154)fail('340 automatic bytes');
  const raw=heap.registerStackStorage(bytes),at=o=>o-16,span=(o,n)=>heap.bytes(raw,at(o),n),b=heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length);
  try{
   s.field3d04=slot|0;
   const owner=shell(),old=owner.field75c;if(!nil(old))call('destroyMenu',old);
   const menu=call('createPopupMenu');heap.writePointer(raw,at(0x1c),menu);owner.field75c=menu;
   span(0x24,44).fill(0);
   for(const name of ['global6597f0','global6597f4']){const watcher=global(name);if(!nil(watcher)){const event=watcher.field0;watcher.flag14=1;call('resetEvent',event);}}
   //Port switches (native-pigs-bunnies.js): the pig and the bunny are listed while each is on, as in Petz 4.
   const skip=nativePigsBunniesSkip(world,shell().field278);d.setInt32(at(0x20),skip,true);
   let row=0,shown=0;const unoffered=world.nativeContentSwitch; //port addition (Local Files' check boxes, native-content-switch.js): a breed the player switched off gets no row; the others keep their command IDs
   if(((global('global66a59c')|0)-skip)>0)do{
    const rows=global('global66a598'),name=nativeRuntimeMemoryFor(rows).bytes(rows,row*0x430+0x330,0x100),end=name.indexOf(0);if(end<0)fail('terminated breed name');
    const local=span(0x64,0xf0);if(end+1>local.length)fail('bounded breed name');local.set(name.subarray(0,end+1));
    use('translateNativeAdoptionMenuLabel47b0a0',(o,t)=>translateNativeShellLabel(o,t,world),shell(),local);
    d.setUint32(at(0x24),0x2c,true);d.setUint32(at(0x28),0x1b,true);d.setUint32(at(0x2c),0,true);d.setUint32(at(0x30),0,true);d.setUint32(at(0x34),row+0xbb8,true);d.setUint32(at(0x38),0,true);
    const thumbnails=s.field3d18;heap.writePointer(raw,at(0x3c),nativeRuntimeMemoryFor(thumbnails).readPointer(thumbnails,row*4));
    const live=global('global66a598'),descriptor=nativeRuntimeMemoryFor(live).bytes(live,row*0x430,0x430);
    heap.writePointer(raw,at(0x40),use('selectNativeAdoptionMenuIcon4d70a0',selectIcon,global('global66a968'),descriptor));
    d.setUint32(at(0x4c),local.indexOf(0),true);d.setUint32(at(0x44),0,true);heap.writePointer(raw,at(0x48),local);
    if(!(unoffered&&unoffered.breedOff(row)))call('insertMenuItemA',heap.readPointer(raw,at(0x1c)),shown++,1,span(0x24,44));
    row++;
   }while(row<((global('global66a59c')|0)-d.getInt32(at(0x20),true)));
   // Insert ahead of the original rows without changing their command IDs or thumbnails.
   span(0x24,44).fill(0);const randomLabel=span(0x64,0xf0);randomLabel.set([82,97,110,100,111,109,0]);
   use('translateNativeAdoptionMenuLabel47b0a0',(o,t)=>translateNativeShellLabel(o,t,world),shell(),randomLabel);
   d.setUint32(at(0x24),44,true);d.setUint32(at(0x28),0x1b,true);d.setUint32(at(0x30),shown===0?3:0,true);d.setUint32(at(0x34),NATIVE_ADOPTION_RANDOM_COMMAND,true);
   heap.writePointer(raw,at(0x3c),null);heap.writePointer(raw,at(0x40),null);heap.writePointer(raw,at(0x48),randomLabel);d.setUint32(at(0x4c),randomLabel.indexOf(0),true);
   call('insertMenuItemA',menu,0,1,span(0x24,44));
   const button=s.field3d04!==0?16:0;d.setInt32(at(0x14),s['field'+(0x3c68+button).toString(16)],true);d.setInt32(at(0x18),s['field'+(0x3c64+button).toString(16)],true);
   call('clientToScreen',shell().field540,span(0x14,8));
   const current=shell().field75c,x=d.getInt32(at(0x14),true),y=d.getInt32(at(0x18),true);d.setInt32(at(0x50),9,true);
   const position=shell();position.field504=x;position.field508=y;shell().flag50c=1;heap.writePointer(raw,at(0x54),current);
   use('queueNativeAreaNotice',(o,r)=>createNativeApplicationNotice(world).queue(o,r),global('global6587e0'),span(0x50,20));
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{request,hostServices:{requestNativeAdoptionPet4dddc0:request}};
}
