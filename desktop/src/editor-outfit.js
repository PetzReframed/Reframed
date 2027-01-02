import {PETZ4_GARMENTS,readSavedPetSections} from '../../web/petz/browser-export-target.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {PET_HEADER_BYTES} from '../../web/petz/pet-save.js';
import {clothingRows} from '../../web/petz/browser-clothes-closet-filter.js';
import {readBreedModule} from '../../web/petz/custom-breed-file.js';
import {createNativeLoadStringA} from '../../web/petz/native-load-string.js';
import {changedResources} from './editor-assets.js';

// ClothingSpec (native-lnz-clothing-descriptors.js). Slot zero is reserved.
// Both ages share the first appearance's table. Unborn pets have their own.
const slots=[null,'Shirt','Pant','Sock_FrontL','Sock_FrontR','Sock_BackL','Sock_BackR','Tail',
 'Hat','Hat2','NoseThing','NoseThing2','Glasses','EarringL','EarringR','EarringL2','EarringR2','Pant_Long'];
const PETZ4_GARMENT_MAP=new Map(PETZ4_GARMENTS.map(([stem,clz,slotNumbers])=>[stem.toLowerCase(),{stem,clz,slotNumbers}]));
const stride=196;
const id={type:'string',pattern:'^draft-[0-9]+$'};
const properties={assetId:id,clothesId:id,templateId:{type:'string',description:'Original clothes template ID from list_asset_templates.'}};
const schema=properties=>({type:'object',required:['assetId'],properties,additionalProperties:false});
const tools=[
 {name:'pet_outfit',description:'List the clothing worn by a pet draft. Include a clothesId draft or a stock templateId for its slots and the active CLZ resource name to use with inspect_asset and edit_asset.',
  inputSchema:schema(properties)},
 {name:'pet_dress',description:'Stage a copy wearing a clothesId draft or stock templateId. Choose slot for multi-slot garments, set remove=true with slot to undress one slot, or set clearAll=true to remove all worn clothing. Pass replace=true to update this pet draft in place. Use pen_run for the dressed preview. A .pet stores references only, so keep and install edited clothes separately.',
  inputSchema:schema({...properties,slot:{type:'string',enum:slots.slice(1)},remove:{type:'boolean'},
   clearAll:{type:'boolean',description:'Remove every worn clothing slot in one call.'},
   replace:{type:'boolean',description:'Update this pet draft in place instead of staging a new copy.'}})}
];

function wornBy(asset,start,slotCount=slots.length){
 const bytes=asset.bytes,view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 const worn=[];
 for(let i=1;i<slotCount;i++){
  const at=start+stride*i;
  if(bytes[at+4]===0||bytes[at+68]===0)continue;
  const path=bytes.subarray(at+4,at+68),end=path.indexOf(0);
  if(end<0||view.getInt32(at,true)!==i||!bytes.subarray(at+68,at+stride).includes(0))
   throw Error('Invalid saved clothing slot '+slots[i]+'.');
  const file=String.fromCharCode(...path.subarray(0,end)).split(/[\\/]/).pop();
  worn.push({slot:slots[i],file,clothesId:asset.clothingDrafts?.[slots[i]]});
 }
 return worn;
}

function petz4Garment(templateId){
 const raw=typeof templateId==='string'?templateId.trim():'';
 const match=/^(?:Clothes\/)?([A-Za-z0-9 _()-]+?)(?:\.clo)?$/i.exec(raw);
 const entry=match&&PETZ4_GARMENT_MAP.get(match[1].toLowerCase());
 if(!entry)throw Error('Choose a stock Petz 4 garment (for example Clothes/Pink Bow.clo).');
 const file=entry.stem+'.clo';
 const path='\\Resource\\Clothes\\'+file,resource='\\Art\\Sprites\\Toyz\\'+entry.clz+'\\'+entry.clz+'.clz';
 if(path.length>=64||resource.length>=128)throw Error('The garment paths must fit the saved clothing slot.');
 const choices=entry.slotNumbers.map(n=>slots[n]).filter(Boolean);
 if(!choices.length)throw Error('This garment has no supported Petz 4 clothing slot.');
 return {path,resource,file,clzName:entry.clz.toUpperCase(),slots:choices};
}

async function garment(context,{clothesId,templateId}){
 if(clothesId!==undefined&&templateId!==undefined)throw Error('Choose a clothing draft or a stock garment.');
 if(context.target==='petz4'){
  if(clothesId!==undefined)throw Error('Petz 4 pet dressing supports stock Petz 4 garments or removing clothing only.');
  return petz4Garment(templateId);
 }
 const draft=clothesId===undefined?null:context.get(clothesId,'clothes');
 const key=draft?draft.templateId:templateId;
 const stockFile=/^Clothes\/([A-Za-z0-9 _()-]+\.clo)$/.exec(key)?.[1];
 if(!stockFile)throw Error('Choose an installed clothing template.');
 const bytes=await context.template('clothes',key);
 if(draft)changedResources(draft,bytes);
 const file=draft?draft.name:stockFile;
 if(!/^[A-Za-z0-9 _()-]+\.clo$/i.test(file))throw Error('Choose a valid clothing filename.');
 // Clot::InitClot names the active CLZ in string 1002. A module can contain
 // other CLZ resources used by neither the closet nor a loaded pet.
 const {resources}=readBreedModule(bytes);
 const find=(type,name)=>resources.find(r=>r.type===String(type)&&r.name.toUpperCase()===String(name).toUpperCase());
 const load=(_,r)=>bytes.subarray(r.offset,r.offset+r.size);
 const strings=createNativeLoadStringA({
  findResource:(_,name,type)=>find(type,name)??null,
  loadResource:load,lockResource:b=>b,freeResource(){}
 });
 const block=new Uint8Array(128);
 const count=strings.loadStringA(bytes,1002,block,block.length);
 const stem=String.fromCharCode(...block.subarray(0,count)),clz=find('CLZ',stem);
 if(!clz||!/^[A-Za-z0-9 _-]+$/.test(stem))throw Error('This garment has no matching CLZ definition.');
 const path='\\Resource\\Clothes\\'+file,resource='\\Art\\Sprites\\Toyz\\'+stem+'\\'+stem+'.clz';
 if(path.length>=64||resource.length>=128)throw Error('The garment paths must fit the saved clothing slot.');
 const choices=[...new Set(clothingRows(load(null,clz)).map(row=>row.slot).filter(name=>slots.includes(name)))];
 if(!choices.length)throw Error('This garment has no supported clothing slot.');
 return {path,resource,file,clzName:clz.name,slots:choices};
}

function writeSlot(bytes,at,slot,item){
 bytes.fill(0,at,at+stride);
 if(item){
  bytes[at]=slots.indexOf(slot);
  bytes.set(new TextEncoder().encode(item.path),at+4);
  bytes.set(new TextEncoder().encode(item.resource),at+68);
 }
}

function reseal(bytes,end){
 const view=new DataView(bytes.buffer);
 const sum=(from,to)=>bytes.subarray(from,to).reduce((n,b)=>n+b,0)&65535;
 view.setUint16(0x31e,sum(PET_HEADER_BYTES,end),true);
 view.setUint16(0x31c,0,true);
 view.setUint16(0x31c,sum(0,PET_HEADER_BYTES),true);
 readLocalSavedPet(bytes);
}

export function createOutfitTools(context){
 async function call(action,args){
  const spec=tools.find(tool=>tool.name===action)?.inputSchema;
  if(!spec||Object.keys(args).some(field=>!Object.hasOwn(spec.properties,field)))throw Error('Unknown outfit tool or argument.');
  const {assetId,clothesId,templateId,remove=false,clearAll=false,replace=false}=args;
  if(typeof remove!=='boolean')throw Error('Use a boolean for remove.');
  if(typeof clearAll!=='boolean')throw Error('Use a boolean for clearAll.');
  if(typeof replace!=='boolean')throw Error('Use a boolean for replace.');
  const source=context.get(assetId,'pet');
  readLocalSavedPet(source.bytes);
  const {version,slots:[start],end}=readSavedPetSections(source.bytes);
  const slotCount=version===0x0acb0002?17:slots.length;
  const worn=wornBy(source,start,slotCount);
  const item=clothesId===undefined&&templateId===undefined?null:await garment(context,args);
  if(action==='pet_outfit')return {worn,...(item?{file:item.file,resource:item.clzName,slots:item.slots}:{})};
  async function commit(pet){
   if(replace){
    if(!context.replace)throw Error('In-place draft replacement is unavailable.');
    return context.replace(assetId,pet);
   }
   return context.stage(pet);
  }
  if(clearAll){
   if(item||remove||args.slot!==undefined)throw Error('Pass clearAll by itself without clothesId, templateId, slot or remove.');
   const bytes=new Uint8Array(source.bytes);
   for(let i=1;i<slotCount;i++)writeSlot(bytes,start+i*stride,slots[i],null);
   reseal(bytes,end);
   const pet={...source,bytes};
   delete pet.clothingDrafts;
   const result=await commit(pet);
   return {...result,worn:[],cleared:worn.map(row=>row.slot)};
  }
  if(remove?item:!item)throw Error('Choose one garment to wear, remove with a slot, or clearAll.');
  const slot=args.slot===undefined&&item?.slots.length===1?item.slots[0]:args.slot;
  if(slots.indexOf(slot)<1||slots.indexOf(slot)>=slotCount||item&&!item.slots.includes(slot))throw Error('Choose a slot listed by pet_outfit.');
  if(context.target==='petz4'&&slot==='Pant_Long')throw Error('Petz 4 does not support Pant_Long.');
  if(remove&&!worn.some(row=>row.slot===slot))throw Error('This slot is empty.');
  if(item){
   // The Salon reserves pants and rear paws for a long garment (42a1c0).
   const lower=['Pant','Sock_BackL','Sock_BackR'];
   for(const row of worn){
    if(slot===row.slot)continue;
    if(slot==='Pant_Long'&&lower.includes(row.slot)||row.slot==='Pant_Long'&&lower.includes(slot))
     throw Error('Remove '+row.slot+' before dressing this slot.');
    if(row.file.toLowerCase()===item.file.toLowerCase()&&row.clothesId!==clothesId)
     throw Error('Use the same revision of a garment in all its slots.');
   }
  }
  const bytes=new Uint8Array(source.bytes);
  writeSlot(bytes,start+slots.indexOf(slot)*stride,slot,item);
  reseal(bytes,end);
  const clothingDrafts={...source.clothingDrafts};
  if(clothesId)clothingDrafts[slot]=clothesId;
  else delete clothingDrafts[slot];
  const pet={...source,bytes,clothingDrafts};
  const result=await commit(pet);
  return {...result,worn:wornBy(pet,start,slotCount)};
 }
 return {tools,call};
}
