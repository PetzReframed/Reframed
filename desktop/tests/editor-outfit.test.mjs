import assert from 'node:assert/strict';
import test from 'node:test';
import {createOutfitTools} from '../src/editor-outfit.js';
import {trialConfiguration} from '../src/editor-trial.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {readSavedPetSections,savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';

// Data-only CLZ and RT_STRING resources. The module name differs from its
// string 1002, just as in the closet's garment files.
function garment(slots,color=35,stem='Clot_Lace'){
 const definition='[Flat Clothing]\r\n'+slots.map(slot=>slot+'\r\nend\r\n18 '+color+' -1 1 -1 1 0 0\r\nend\r\n').join('');
 const bytes=new Uint8Array(896+definition.length),d=new DataView(bytes.buffer);
 const w=(offset,n)=>d.setUint16(offset,n,true),u=(offset,n)=>d.setUint32(offset,n,true);
 const wide=(offset,text)=>{w(offset,text.length);for(let i=0;i<text.length;i++)w(offset+2+2*i,text.charCodeAt(i));};
 w(0,0x5a4d);u(60,64);u(64,0x4550);w(68,0x14c);w(70,1);w(84,120);w(88,0x10b);
 u(180,3);u(200,0x1000);u(204,bytes.length-512);
 bytes.set(new TextEncoder().encode('.rsrc'),208);
 u(216,bytes.length-512);u(220,0x1000);u(224,bytes.length-512);u(228,512);
 w(524,1);w(526,1);
 u(528,0x80000000+160);u(532,0x80000000+32);
 u(536,6);u(540,0x80000000+56);
 w(556,1);u(560,0x80000000+170);u(564,0x80000000+80);
 w(582,1);u(584,63);u(588,0x80000000+104);
 w(606,1);u(608,1033);u(612,128);
 w(630,1);u(632,1033);u(636,144);
 u(640,0x1000+384);u(644,definition.length);
 u(656,0x1000+224);u(660,160);
 wide(672,'CLZ');wide(682,stem.toUpperCase());wide(756,stem);
 bytes.set(new TextEncoder().encode(definition),896);
 return bytes;
}

function fixture(){
 const bytes=visitor(),name=readLocalSavedPet(bytes).name+'.pet';
 const key='Clothes/Lacy.clo',socks='Clothes/Boots.clo',pants='Clothes/Long.clo';
 const feet=['Sock_FrontL','Sock_BackL'];
 const catalog=new Map([[key,garment(['Shirt'])],[socks,garment(feet)],[pants,garment(['Pant_Long'])]]);
 const drafts=new Map();
 function get(id,kind){
  const draft=drafts.get(id);
  if(!draft||kind&&draft.kind!==kind)throw Error('Wrong draft kind.');
  return draft;
 }
 function stage(asset){
  const assetId='draft-'+(drafts.size+1);
  drafts.set(assetId,asset);
  return {assetId};
 }
 const template=async(kind,id)=>{assert.equal(kind,'clothes');return catalog.get(id).slice();};
 function replace(id,asset){
  drafts.set(id,asset);
  return {assetId:id,replaced:true};
 }
 const tools=createOutfitTools({get,stage,replace,template});
 const {assetId}=stage({kind:'pet',bytes,name,textureDrafts:{STRIPES:'draft-9'}});
 const {assetId:clothesId}=stage({kind:'clothes',name:'Lacy Custom.clo',bytes:garment(['Shirt'],78),templateId:key});
 return {...tools,assetId,clothesId,key,socks,pants,catalog,get,stage,replace,drafts,template};
}

test('a dressed copy loads the chosen custom garment in a trial and undressing restores the original bytes',async()=>{
 const f=fixture(),{assetId,clothesId}=f,original=f.get(assetId).bytes.slice();
 assert.deepEqual(await f.call('pet_outfit',{assetId,clothesId}),{worn:[],file:'Lacy Custom.clo',resource:'CLOT_LACE',slots:['Shirt']});
 const result=await f.call('pet_dress',{assetId,clothesId});
 const pet=f.get(result.assetId),{bytes}=pet;
 assert.deepEqual(pet.textureDrafts,f.get(assetId).textureDrafts);
 assert.deepEqual(result.worn,[{file:'Lacy Custom.clo',slot:'Shirt',clothesId}]);
 assert.deepEqual(f.get(assetId).bytes,original);
 assert.equal(f.get(assetId).clothingDrafts,undefined);
 const at=readSavedPetSections(bytes).slots[0]+196;
 assert.equal(new DataView(bytes.buffer).getInt32(at,true),1);
 const path=offset=>String.fromCharCode(...bytes.subarray(offset,bytes.indexOf(0,offset)));
 assert.equal(path(at+4),'\\Resource\\Clothes\\Lacy Custom.clo');
 assert.equal(path(at+68),'\\Art\\Sprites\\Toyz\\Clot_Lace\\Clot_Lace.clz');
 const trial=await trialConfiguration(pet,null,f,Object.values(pet.clothingDrafts).map(id=>f.get(id)),[{templateId:f.key,palette:''}]);
 assert.deepEqual(trial.assetTrial.pet.bytes,bytes);
 assert.equal(trial.assetTrial.files.length,1);
 assert.equal(trial.assetTrial.files[0].folder,'clothes');
 assert.equal(trial.assetTrial.files[0].name,'Lacy Custom.clo');
 assert.equal(trial.assetTrial.itemPalettes[0].templateId,'Clothes/Lacy Custom.clo');
 const removed=await f.call('pet_dress',{assetId:result.assetId,remove:true,slot:'Shirt'});
 assert.deepEqual(removed.worn,[]);
 assert.deepEqual(f.get(removed.assetId).bytes,original);
 assert.deepEqual(pet.clothingDrafts,{Shirt:clothesId});
});

test('pet_outfit names the active CLZ even when an unused resource comes first',async()=>{
 const f=fixture(),{assetId,key:templateId}=f;
 // Give the stock definition an earlier alias in the CLZ directory.
 // String 1002 still points to the second resource, with mixed case.
 const bytes=f.catalog.get(templateId),d=new DataView(bytes.buffer);
 const w=(offset,n)=>d.setUint16(offset,n,true),u=(offset,n)=>d.setUint32(offset,n,true);
 u(532,0x80000000+192);
 w(716,2);u(720,0x80000000+32);u(724,0x80000000+80);
 u(728,0x80000000+170);u(732,0x80000000+80);
 const alias='CLOT_ALT';
 w(544,alias.length);
 for(let i=0;i<alias.length;i++)w(546+2*i,alias.charCodeAt(i));
 const {resource}=await f.call('pet_outfit',{assetId,templateId});
 assert.equal(resource,'CLOT_LACE');
});

test('multi-slot clothes respect the rear paw slots reserved for long pants',async()=>{
 const f=fixture(),{assetId,socks,pants}=f;
 const request={assetId,templateId:socks};
 await assert.rejects(f.call('pet_dress',request),/slot/);
 await assert.rejects(f.call('pet_dress',{...request,slot:'Hat'}),/slot/);
 const front=await f.call('pet_dress',{...request,slot:'Sock_FrontL'});
 const rear=await f.call('pet_dress',{...request,assetId:front.assetId,slot:'Sock_BackL'});
 assert.equal(rear.worn.length,2);
 await assert.rejects(f.call('pet_dress',{assetId:rear.assetId,templateId:pants}),/Sock_BackL/);
 const long=await f.call('pet_dress',{assetId:front.assetId,templateId:pants});
 assert.deepEqual(long.worn.map(row=>row.slot),['Sock_FrontL','Pant_Long']);
 await assert.rejects(f.call('pet_dress',{...request,assetId:long.assetId,slot:'Sock_BackL'}),/Pant_Long/);
});

test('invalid clothing drafts, unsupported slots and overflowing descriptor names cannot stage copies',async()=>{
 const f=fixture(),{assetId,clothesId}=f;
 for(const args of [{},{remove:true,slot:'Hat'},{clothesId,remove:true},{clothesId,slot:'Other'},
  {clothesId:assetId},{templateId:f.key,clothesId},{templateId:'Clothes/../Other.clo'}])
  await assert.rejects(f.call('pet_dress',{assetId,...args}));
 f.get(clothesId).bytes[270]=1;
 await assert.rejects(f.call('pet_dress',{assetId,clothesId}),/template/);
 f.catalog.set(f.key,garment(['Unknown']));
 await assert.rejects(f.call('pet_dress',{assetId,templateId:f.key}),/supported clothing/);
 const templateId='Clothes/'+'x'.repeat(50)+'.clo';
 f.catalog.set(templateId,garment(['Shirt']));
 await assert.rejects(f.call('pet_dress',{assetId,templateId}),/paths/);
 assert.equal(f.drafts.size,2);
});

test('pet_dress clearAll strips every worn slot in one call and supports in-place replace',async()=>{
 const f=fixture(),{assetId,clothesId,socks}=f,original=f.get(assetId).bytes.slice();
 const one=await f.call('pet_dress',{assetId,clothesId});
 const two=await f.call('pet_dress',{assetId:one.assetId,templateId:socks,slot:'Sock_FrontL',replace:true});
 assert.equal(two.assetId,one.assetId);
 assert.equal(two.replaced,true);
 assert.equal(two.worn.length,2);
 const cleared=await f.call('pet_dress',{assetId:two.assetId,clearAll:true,replace:true});
 assert.equal(cleared.assetId,two.assetId);
 assert.deepEqual(cleared.worn,[]);
 assert.deepEqual(cleared.cleared,['Shirt','Sock_FrontL']);
 assert.deepEqual(f.get(cleared.assetId).bytes,original);
 assert.equal(f.get(cleared.assetId).clothingDrafts,undefined);
 // Calling clearAll on an already undressed pet succeeds cleanly.
 const again=await f.call('pet_dress',{assetId:cleared.assetId,clearAll:true,replace:true});
 assert.deepEqual(again.cleared,[]);
 await assert.rejects(f.call('pet_dress',{assetId:cleared.assetId,clearAll:true,slot:'Shirt'}),/clearAll/);
});

test('Petz 4 pet_outfit and pet_dress support stock Petz 4 garments, undressing and clearAll while blocking Petz 5 items',async()=>{
 const f=fixture(),{assetId,clothesId}=f;
 const p4=createOutfitTools({target:'petz4',get:f.get,stage:f.stage,replace:f.replace});
 const info=await p4.call('pet_outfit',{assetId,templateId:'Clothes/Pink Bow.clo'});
 assert.deepEqual(info,{worn:[],file:'Pink Bow.clo',resource:'CLOT_HATBOWPINK',slots:['Hat']});
 const dressed=await p4.call('pet_dress',{assetId,templateId:'Clothes/Pink Bow.clo'});
 assert.deepEqual(dressed.worn,[{slot:'Hat',file:'Pink Bow.clo',clothesId:undefined}]);
 const santa=await p4.call('pet_dress',{assetId:dressed.assetId,templateId:'Clothes/Santa Pants.clo',replace:true});
 assert.deepEqual(santa.worn.map(row=>[row.slot,row.file]),[['Pant','Santa Pants.clo'],['Hat','Pink Bow.clo']]);
 // Must export cleanly as a valid Petz 4 .pet!
 assert.ok(savedPetForPetz4(f.get(santa.assetId).bytes).bytes.length>0);
 const naked=await p4.call('pet_dress',{assetId:santa.assetId,clearAll:true,replace:true});
 assert.deepEqual(naked.worn,[]);
 assert.deepEqual(naked.cleared,['Pant','Hat']);
 await assert.rejects(p4.call('pet_dress',{assetId,clothesId}),/stock Petz 4/);
 await assert.rejects(p4.call('pet_dress',{assetId,templateId:'Clothes/Nonexistent Petz 5 Only.clo'}),/Petz 4 garment/);
 await assert.rejects(p4.call('pet_dress',{assetId,remove:true,slot:'Pant_Long'}),/Pant_Long/);
});
