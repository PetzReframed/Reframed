import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {inspectItemFile,itemResources,stockItemById,ItemFileError} from '../../web/petz/browser-item-file.js';
import {encodeSprite,filmstripSprite,validateToySprite,scan} from '../../web/petz/browser-item-sprites.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from '../../web/petz/native-item-code-evidence.js';
import {NATIVE_ITEM_PROGRAM_SIGNATURES} from '../../web/petz/native-item-program-signatures.js';
import {replaceModuleResourceTree} from '../../web/petz/breed-file.js';
import {encodeIdentityStringsBlock,readItemModule,customBreedSha256} from '../../web/petz/custom-breed-file.js';
import {gameFilesAvailable,gameFiles} from './game-files.mjs';

const ball='Auto-Rolling Ball.toy',antlers='Antlers.clo';
const refusal=code=>error=>error instanceof ItemFileError&&error.code===code;
const row=(bytes,type,name)=>readItemModule(bytes).resources.find(r=>r.type===type&&(!name||r.name===name));
function changeText(bytes,kind,from,to){
 const resource=row(bytes,kind),text=new TextDecoder('latin1').decode(bytes.subarray(resource.offset,resource.offset+resource.size));
 const start=text.indexOf(from);
 assert.ok(start>=0);
 assert.equal(from.length,to.length);
 bytes.set(new TextEncoder().encode(to),resource.offset+start);
}
function alias(original,id,initial='Z'){
 const bytes=original.slice(),d=new DataView(bytes.buffer);
 const block=row(bytes,'6','63'),record=row(bytes,'10','1003');
 let offset=block.offset;
 for(let index=992;index<1001;index++)offset+=2+2*d.getUint16(offset,true);
 // Keep the length of the name so offsets stay the same in this fixture.
 d.setUint16(offset+2,initial.charCodeAt(0),true);
 d.setInt32(record.offset+68,id,true);
 return bytes;
}

// A minimal resource directory exercises the reader in asset-free CI.
// Only the test program fingerprint and the synthetic CLZ digest are
// substituted. IDs and resource keys use the two actual game catalogs.
function emptyItemModule(size){
 const bytes=Buffer.alloc(size);
 const u16=(at,n)=>bytes.writeUInt16LE(n,at),u32=(at,n)=>bytes.writeUInt32LE(n,at);
 u16(0,0x5a4d);u32(60,128);u32(128,0x4550);u16(132,0x14c);u16(134,2);
 u16(148,224);u16(152,0x10b);u32(244,16);u32(264,8192);u32(268,size-1024);
 for(const [entry,key,rva,offset,size] of [[376,'.text',4096,512,512],[416,'.rsrc',8192,1024,bytes.length-1024]]){
  bytes.write(key,entry);
  u32(entry+8,size);u32(entry+12,rva);u32(entry+16,size);u32(entry+20,offset);
 }
 return bytes;
}
function garmentModule(t,name,definition){
 const legacy=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Clothes/'+name);
 const bytes=emptyItemModule(2048);
 const u16=(at,n)=>bytes.writeUInt16LE(n,at),u32=(at,n)=>bytes.writeUInt32LE(n,at);
 const wide=(at,s)=>{u16(at,s.length);return at+2+bytes.write(s,at+2,'utf16le');};
 const stem=name.slice(0,-4),key=legacy.key.toUpperCase();
 wide(1424,'CLZ');wide(1440,key);
 wide(wide(1554,stem),legacy.key);
 u32(1664,1);u32(1664+68,legacy.id);u32(1664+72,legacy.flags);
 bytes.write(definition,1792);
 u16(1036,1);u16(1038,2);
 const resources=[[0x80000190,0x800001a0,768,definition.length],[6,63,512,32+2*(stem.length+key.length)],[10,1003,640,76]];
 resources.forEach(([type,name,offset,size],i)=>{
  const child=64+64*i,leaf=256+16*i;
  u32(1040+8*i,type);u32(1044+8*i,0x80000000+child);
  u16(1024+child+14,1);u32(1024+child+16,name);u32(1024+child+20,0x80000000+child+32);
  u16(1024+child+46,1);u32(1024+child+48,1033);u32(1024+child+52,leaf);
  u32(1024+leaf,8192+offset);u32(1028+leaf,size);
 });
 const synthetic={...legacy,sha256:customBreedSha256(bytes.subarray(512,1024)),
  visualHashes:{['CLZ:'+key]:customBreedSha256(Buffer.from(definition))}};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 return bytes;
}
const flat=(slot,color,anchor=49)=>'[Flat Clothing]\r\n; slot\r\n'+slot+'\r\nend\r\n'+anchor+' '+color+' 19 0 -1 1 0 -1\r\nend\r\nend\r\nend\r\n';
const garmentRows=(info,text)=>[{type:'CLZ',name:info.key.toUpperCase(),language:'1033',bytes:Buffer.from(text)}];

test('Petz 4 IDs resolve to the corresponding Petz 5 garment and only exact stock data can fall back',t=>{
 const name='Clown Pants.clo',bytes=garmentModule(t,name,flat('Pant',19));
 const info=inspectItemFile(name,bytes);
 assert.equal(info.source,'Petz 4');
 assert.equal(info.id,15013);
 assert.equal(info.replaces,name);
 const originals=garmentRows(info,flat('Pant',19,50)),fallback=[];
 assert.deepEqual(itemResources(info,bytes,originals,row=>fallback.push(row)),[]);
 assert.deepEqual(fallback,[{type:'CLZ',name:'CLOT_PANTSPOLKA'}]);
 changeText(bytes,'CLZ','49','48');
 assert.throws(()=>itemResources(info,bytes,originals),refusal('appearance'));
});

test('Petz 4 long pants preserve edited colors in the Petz 5 slot',t=>{
 const name='Elephant Pants.clo',bytes=garmentModule(t,name,flat('Pant',19));
 const info=inspectItemFile(name,bytes),originals=garmentRows(info,flat('Pant_Long',19));
 changeText(bytes,'CLZ','19','29');
 const [resource]=itemResources(info,bytes,originals);
 assert.equal(new TextDecoder().decode(resource.bytes),flat('Pant_Long',29));
});

test('Petz 4 closet frames use the converted dimensions for their unpacked offsets',()=>{
 const pixels=Uint8Array.of(15,16,17,0,18,19,20,0);
 const frames=[0,4].map(at=>({x:0,y:0,width:3,height:1,block:{at,stride:4}}));
 const groups=[{name:'AwayA',frames}],original=new Uint8Array(encodeSprite(pixels,groups));
 encodeSprite(pixels,groups,original);
 const header=Buffer.alloc(92);
 header.writeUInt32LE(101);header.writeUInt16LE(2,4);header.writeUInt16LE(2,6);header.writeUInt16LE(1,8);
 for(const at of [12,52]){header.writeInt16LE(2,at+4);header.writeInt16LE(1,at+6);}
 header.write('AwayA',28);header.writeUInt32LE(4,84);header.writeUInt32LE(4,88);
 const sprite=filmstripSprite(original,header,pixels);
 const second=scan(sprite)[0].frames[1].record;
 assert.equal(second[16],2);
 second[16]=1;
 assert.throws(()=>validateToySprite(original,sprite,true));
});

// One indexed pixel per frame. A null frame advances the animation without a rectangle.
function toyStrip(...sequences){
 const count=sequences.reduce((n,row)=>n+row.length-1,0);
 const header=Buffer.alloc(12+40*count),data=[];
 header.writeUInt32LE(101);header.writeUInt16LE(count,4);header.writeUInt16LE(1,6);header.writeUInt16LE(1,8);
 let at=12;
 const groups=sequences.map(([name,...colors])=>{
  header.write(name,at+16);
  const frames=colors.map((color,i)=>{
   const size=Number(color!==null),block=size?{at:data.length,stride:4}:null;
   header.writeInt16LE(size,at+4);header.writeInt16LE(size,at+6);
   if(i===colors.length-1)header.writeUInt32LE(4,at+32);
   header.writeUInt32LE(data.length,at+36);
   if(block)data.push(color,0,0,0);
   at+=40;
   return {x:0,y:0,width:size,height:size,block};
  });
  return {name,frames};
 });
 const pixels=Uint8Array.from(data),sprite=new Uint8Array(encodeSprite(pixels,groups));
 encodeSprite(pixels,groups,sprite);
 return {header,pixels,sprite};
}

for(const [name,petz4,childKey] of [
 ['Coal Bag',true,'COAL_X1'],['Perfume Spray Bottle',true,'MIST_P1'],['Beef Treat Box',false,'TREA_B1']
])test(name+' maps the second descriptor to its own renamed child filmstrip',t=>{
 const bytes=emptyItemModule(3072),dir=bytes.subarray(1024);
 const u16=(at,n)=>dir.writeUInt16LE(n,at),u32=(at,n)=>dir.writeUInt32LE(n,at);
 const wide=(at,s)=>{u16(at,s.length);return at+2+dir.write(s,at+2,'utf16le');};
 const template=NATIVE_ITEM_CODE_EVIDENCE.find(r=>!!r.petz4===petz4&&r.templateId==='Toyz/'+name+'.toy');
 const synthetic={...template,sha256:customBreedSha256(bytes.subarray(512,1024))};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 const main=toyStrip(['RestingA',21]),away=toyStrip(['AwayA',22]),child=toyStrip(['RestingA',23]);
 const end=wide(wide(818,'Sample'),'PACK')+10; // five trailing empty strings
 u32(864,2);dir.write('Sprite_PACK',868);u32(932,61000);u32(936,3);
 dir.write('Sprite_PART',940);u32(1004,template.id+1);u32(1008,1);
 // Petz 4 splits the header and pixels. Petz 5 stores the complete sprite.
 u16(12,petz4?2:1);u16(14,2);
 let label=512,leaf=224,offset=1024;
 const named=s=>{const start=label;label=wide(label,s);return 0x80000000+start;};
 const images=petz4?[
  ['FLH',[['PACK',main.header],['PACK_AWAY',away.header],['PART',child.header]]],
  ['FLM',[['PACK',main.pixels],['PACK_AWAY',away.pixels],['PART',child.pixels]]]
 ]:[['SPR',[['PACK',main.sprite],['PACK_AWAY',away.sprite],['PART',child.sprite]]]];
 for(const [i,[type,entries]] of [
  ...images,[6,[[63,dir.subarray(800,end)]]],[10,[[1003,dir.subarray(864,1012)]]]
 ].entries()){
  const at=64+i*40,strings=typeof type==='string';
  u32(16+i*8,strings?named(type):type);u32(20+i*8,0x80000000+at);
  u16(at+(strings?12:14),entries.length);
  for(const [j,[name,data]] of entries.entries()){
   u32(at+16+j*8,strings?named(name):name);u32(at+20+j*8,0x80000000+leaf);
   u16(leaf+14,1);u32(leaf+16,1033);u32(leaf+20,leaf+24);
   u32(leaf+24,8192+offset);u32(leaf+28,data.length);
   dir.set(data,offset);offset+=data.length;leaf+=36;
  }
 }
 const info=inspectItemFile('Sample.toy',bytes);
 assert.equal(info.id,61000);
 const key=template.key.toUpperCase();
 const base=[key,key+'_AWAY',childKey].map((name,i)=>({
  type:'SPR',name,language:'1033',bytes:toyStrip([i===1?'AwayA':'RestingA',9]).sprite
 }));
 const edits=itemResources(info,bytes,base);
 assert.deepEqual(edits.map(r=>r.name),base.map(r=>r.name));
 assert.deepEqual(edits.map(r=>r.bytes),[main.sprite,away.sprite,child.sprite]);
 for(const id of [0,15000,32767,65535,65536])assert.throws(()=>inspectItemFile('Sample.toy',alias(new Uint8Array(bytes),id)),refusal('id'));
 bytes[512]=1;
 assert.throws(()=>inspectItemFile('Sample.toy',bytes),refusal('program'));
 bytes[512]=0;
 bytes.write('Sprite_PACK',row(bytes,'10','1003').offset+76);
 assert.throws(()=>inspectItemFile('Sample.toy',bytes),refusal('identity'));
});

test('Petz 4 toy animations preserve shorter and longer groups and transparent timing frames',()=>{
 const stock=toyStrip(['DroppedA',21,253,23],['RestingA',29]);
 const edited=toyStrip(['DroppedA',25],['RestingA',253,null,28]);
 const sprite=filmstripSprite(stock.sprite,edited.header,edited.pixels);
 assert.deepEqual(sprite,edited.sprite);
 const [drop,rest]=scan(sprite,()=>true,true);
 assert.equal(drop.frames.length,1);
 assert.deepEqual([...rest.frames[0].data],[0,0]);
 assert.equal(rest.frames[1].record[20],5);
 assert.deepEqual([...rest.frames[2].data],[28,255]);
 rest.frames[2].record[4]=1;
 assert.throws(()=>validateToySprite(stock.sprite,sprite,true));
});

test('Petz 4 filmstrips require the same groups in order and preserve the Case shelf slots',()=>{
 const stock=toyStrip(['GrabbedA',21],['DroppedA',22]);
 for(const edited of [toyStrip(['DroppedA',22],['GrabbedA',21]),toyStrip(['GrabbedA',21],['UsedA',22]),toyStrip(['GrabbedA',21])]){
  assert.throws(()=>filmstripSprite(stock.sprite,edited.header,edited.pixels));
 }
 const away=toyStrip(['AwayA',1,2,3,4,5]),longer=toyStrip(['AwayA',1,2,3,4,5,6]),shorter=toyStrip(['AwayA',1,2]);
 assert.deepEqual(filmstripSprite(away.sprite,longer.header,longer.pixels),longer.sprite);
 assert.deepEqual(filmstripSprite(longer.sprite,away.header,away.pixels),away.sprite);
 assert.throws(()=>filmstripSprite(away.sprite,shorter.header,shorter.pixels),/Case frames/);
 assert.throws(()=>validateToySprite(away.sprite,longer.sprite));
});

test('filmstrips need visible artwork and ordinary SPR edits still need visible pixels in every frame',()=>{
 const stock=toyStrip(['MountedA',21,22]),blank=toyStrip(['MountedA',253,null]),edited=toyStrip(['MountedA',21,253]);
 assert.throws(()=>filmstripSprite(stock.sprite,blank.header,blank.pixels),/visible pixels/);
 assert.throws(()=>validateToySprite(stock.sprite,edited.sprite),/visible pixels/);
 edited.header.writeInt16LE(1025,52);edited.header.writeInt16LE(1026,56);
 assert.throws(()=>filmstripSprite(stock.sprite,edited.header,edited.pixels));
});

test('A custom garment can use its own slot, species anchors and connected balls',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const name='Arrow Hat.clo';
 const base='[Add Clothing]\nHat2\nend\n100 100 60\n-24 0 0 0 20 35 0 0 1 5 -1\nend\nend\n';
 const model='[Add Clothing]\nShirt\n\n\\art\\textures\\hair6.bmp 1\nend\n110 104 60\n'+
  '#2.A\n-50 0,20,0 -1 -1 1 0 -1 -3 -1\n#1\n-6 0 20 0 -1 -1 1 0 -1 -3 -1\n##\n'+
  '0, 4, 8, 0, 90, 0, -1, 0, -1, 15, 0\nend\n0 1 0 -1 25 25 100 100 -1 -1\nend\n';
 const bytes=garmentModule(t,name,model);
 changeText(bytes,'CLZ','90','70');
 const stock=inspectItemFile(name,bytes);
 assert.throws(()=>itemResources(stock,bytes,garmentRows(stock,base)),refusal('appearance'));
 const custom=alias(bytes,30001),info=inspectItemFile(name,custom);
 const resources=file=>itemResources(info,file,garmentRows(info,base));
 const [edit]=resources(custom);
 assert.equal(edit.type,'CLZ');
 for(const species of ['cat','dog']){
  const outfit=decodeClothingDefinition({bytes:edit.bytes,species,resolveTexture:()=>null});
  assert.equal(outfit.category,1);
  assert.deepEqual(outfit.addedBalls.map(ball=>ball.parent),[species==='dog'?-50:-6,0]);
  assert.equal(outfit.addedBalls[1].color,70);
  assert.deepEqual(outfit.lines[0].slice(0,2),[0,1]);
 }
 for(const [from,to] of [
  ['Shirt','Other'],['#2.A','#2.B'],['#1\n','##\n'],['-50','-99'],['-6 ','87 '],
  ['hair6.bmp 1','hair6.bmp 2'],['110 104 60','110 104 00'],['0, 4','1, 4'],['15, 0','15, 1'],['0 1 0 -1','0 2 0 -1'],['0 1 0 -1','0 0 0 -1']
 ]){
  const invalid=new Uint8Array(custom);
  changeText(invalid,'CLZ',from,to);
  assert.throws(()=>resources(invalid),refusal('appearance'),to);
 }
});

test('a renamed Petz 4 garment can identify its shared program by the original export name',t=>{
 const name='Clown Pants.clo',other='Elephant Pants.clo';
 const source=garmentModule(t,name,flat('Pant',29));
 garmentModule(t,other,flat('Pant',19));
 const bytes=Buffer.from(alias(new Uint8Array(source),30001)),key='Clot_PantsCheck';
 // Rename the CLZ, string 1002 and sprite together without resizing the module.
 bytes.write(key.toUpperCase(),1442,'utf16le');
 bytes.write(key,1558+2*(name.length-4),'utf16le');
 bytes.write('Sprite_'+key,row(bytes,'10','1003').offset+4);
 // The .rsrc gap between resource data entries and names holds a 40-byte
 // export directory followed by its terminated module name. No code is run.
 const offset=1344,rva=8192+offset-1024;
 bytes.writeUInt32LE(rva,248);bytes.writeUInt32LE(40+name.length+1,252);
 bytes.writeUInt32LE(rva+40,offset+12);bytes.write(name,offset+40);
 const inspect=file=>inspectItemFile('Edited.clo',file);
 const info=inspect(bytes);
 assert.equal(info.templateId,'Clothes/'+name);
 assert.equal(info.replaces,null);
 assert.equal(info.source,'Petz 4');
 const [edit]=itemResources(info,bytes,garmentRows(info,flat('Pant',19)));
 assert.equal(edit.name,info.key.toUpperCase());
 assert.equal(new TextDecoder().decode(edit.bytes),flat('Pant',29));
 for(const corrupt of [
  file=>file.write('Arrow Hat.clo\0',offset+40),
  file=>file.writeUInt32LE(0xffffffff,offset+12),
  file=>file.writeUInt32LE(40,252),
  file=>file.writeUInt32LE(15013,row(file,'10','1003').offset+68),
  file=>file.write('X',1442,'utf16le'),
  file=>{file[512]^=1;}
 ]){
  const invalid=Buffer.from(bytes);
  corrupt(invalid);
  assert.throws(()=>inspect(invalid),refusal('program'));
 }
});

test('a renamed Petz 5 garment can identify its shared program by the original export name',t=>{
 const name='Clown Pants.clo',other='Elephant Pants.clo';
 function makePetz5Garment(file,definition){
  const entry=NATIVE_ITEM_CODE_EVIDENCE.find(r=>!r.petz4&&r.templateId==='Clothes/'+file);
  const bytes=emptyItemModule(2048);
  const u16=(at,n)=>bytes.writeUInt16LE(n,at),u32=(at,n)=>bytes.writeUInt32LE(n,at);
  const wide=(at,s)=>{u16(at,s.length);return at+2+bytes.write(s,at+2,'utf16le');};
  const stem=file.slice(0,-4),key=entry.key.toUpperCase();
  wide(1424,'CLZ');wide(1440,key);
  wide(wide(1554,stem),entry.key);
  u32(1664,1);u32(1664+68,entry.id);u32(1664+72,entry.flags);
  bytes.write(definition,1792);
  u16(1036,1);u16(1038,2);
  const resources=[[0x80000190,0x800001a0,768,definition.length],[6,63,512,32+2*(stem.length+key.length)],[10,1003,640,76]];
  resources.forEach(([type,resName,offset,size],i)=>{
   const child=64+64*i,leaf=256+16*i;
   u32(1040+8*i,type);u32(1044+8*i,0x80000000+child);
   u16(1024+child+14,1);u32(1024+child+16,resName);u32(1024+child+20,0x80000000+child+32);
   u16(1024+child+46,1);u32(1024+child+48,1033);u32(1024+child+52,leaf);
   u32(1024+leaf,8192+offset);u32(1028+leaf,size);
  });
  const synthetic={...entry,sha256:customBreedSha256(bytes.subarray(512,1024))};
  NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
  t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
  return bytes;
 }
 const source=makePetz5Garment(name,flat('Pant',29));
 makePetz5Garment(other,flat('Pant',19));
 const bytes=Buffer.from(alias(new Uint8Array(source),30001)),key='Clot_PantsCheck';
 bytes.write(key.toUpperCase(),1442,'utf16le');
 bytes.write(key,1558+2*(name.length-4),'utf16le');
 bytes.write('Sprite_'+key,row(bytes,'10','1003').offset+4);
 const offset=1344,rva=8192+offset-1024;
 bytes.writeUInt32LE(rva,248);bytes.writeUInt32LE(40+name.length+1,252);
 bytes.writeUInt32LE(rva+40,offset+12);bytes.write(name,offset+40);
 const inspect=file=>inspectItemFile('Edited.clo',file);
 const info=inspect(bytes);
 assert.equal(info.templateId,'Clothes/'+name);
 assert.equal(info.replaces,null);
 assert.equal(info.petz4,false);
 const [edit]=itemResources(info,bytes,garmentRows(info,flat('Pant',19)));
 assert.equal(edit.name,info.key.toUpperCase());
 assert.equal(new TextDecoder().decode(edit.bytes),flat('Pant',29));
 for(const corrupt of [
  file=>file.write('Arrow Hat.clo\0',offset+40),
  file=>file.writeUInt32LE(0xffffffff,offset+12),
  file=>file.writeUInt32LE(40,252),
  file=>file.write('X',1442,'utf16le'),
  file=>{file[512]^=1;}
 ]){
  const invalid=Buffer.from(bytes);
  corrupt(invalid);
  assert.throws(()=>inspect(invalid),refusal('program'));
 }
});

for(const petz4 of [false,true])test((petz4?'Petz 4':'Petz 5')+' renamed sprite-only toys disambiguate by resource key or export name',t=>{
 const name='Blue Carpet.toy',other='Green Carpet.toy';
 const bytes=emptyItemModule(3072),dir=bytes.subarray(1024);
 const u16=(at,n)=>dir.writeUInt16LE(n,at),u32=(at,n)=>dir.writeUInt32LE(n,at);
 const wide=(at,s)=>{u16(at,s.length);return at+2+dir.write(s,at+2,'utf16le');};
 const sha256=customBreedSha256(bytes.subarray(512,1024));
 for(const file of [name,other]){
  const entry=NATIVE_ITEM_CODE_EVIDENCE.find(r=>!!r.petz4===petz4&&r.templateId==='Toyz/'+file);
  const synthetic={...entry,sha256};
  NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
  t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 }
 function build(resourceKey,withExport){
  const copy=Buffer.from(bytes),d=copy.subarray(1024);
  const w16=(at,n)=>d.writeUInt16LE(n,at),w32=(at,n)=>d.writeUInt32LE(n,at);
  const str=(at,s)=>{w16(at,s.length);return at+2+d.write(s,at+2,'utf16le');};
  const main=toyStrip(['RestingA',21]),away=toyStrip(['AwayA',22]);
  const end=str(str(818,'Custom Rug'),'Rug_X1')+10;
  w32(864,1);d.write('Sprite_Rug_X1',868);w32(932,61001);w32(936,3);
  w16(12,petz4?2:1);w16(14,2);
  let label=512,leaf=224,offset=1024;
  const named=s=>{const start=label;label=str(label,s);return 0x80000000+start;};
  const images=petz4?[
   ['FLH',[[resourceKey,main.header],[resourceKey+'_AWAY',away.header]]],
   ['FLM',[[resourceKey,main.pixels],[resourceKey+'_AWAY',away.pixels]]]
  ]:[['SPR',[[resourceKey,main.sprite],[resourceKey+'_AWAY',away.sprite]]]];
  for(const [i,[type,entries]] of [
   ...images,[6,[[63,d.subarray(800,end)]]],[10,[[1003,d.subarray(864,940)]]]
  ].entries()){
   const at=64+i*40,strings=typeof type==='string';
   w32(16+i*8,strings?named(type):type);w32(20+i*8,0x80000000+at);
   w16(at+(strings?12:14),entries.length);
   for(const [j,[resName,data]] of entries.entries()){
    w32(at+16+j*8,strings?named(resName):resName);w32(at+20+j*8,0x80000000+leaf);
    w16(leaf+14,1);w32(leaf+16,1033);w32(leaf+20,leaf+24);
    w32(leaf+24,8192+offset);w32(leaf+28,data.length);
    d.set(data,offset);offset+=data.length;leaf+=36;
   }
  }
  if(withExport){
   const exp=1700,rva=8192+exp;
   copy.writeUInt32LE(rva,248);copy.writeUInt32LE(40+withExport.length+1,252);
   w32(exp+12,rva+40);d.write(withExport,exp+40);
  }
  return copy;
 }
 const byKey=inspectItemFile('Custom.toy',build('CRPT_B1',null));
 assert.equal(byKey.templateId,'Toyz/'+name);
 assert.equal(byKey.petz4,petz4);
 assert.equal(byKey.replaces,null);
 const byExport=inspectItemFile('Custom.toy',build('RUG_X1',name));
 assert.equal(byExport.templateId,'Toyz/'+name);
 assert.equal(byExport.petz4,petz4);
 assert.throws(()=>inspectItemFile('Custom.toy',build('RUG_X1',null)),refusal('program'));
 assert.throws(()=>inspectItemFile('Custom.toy',build('RUG_X1','Unknown.toy')),refusal('program'));
});

test('custom clothing checks both species scales and anchors before accepting trailing commas',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const name='Arrow Hat.clo',base='[Add Clothing]\nHat2\nend\n100 100 60\n-24 0 0 0 20 35 0 0 1 5 -1\nend\nend\n';
 const model='[Add Clothing]\nShirt\nend\n#2.A\n123 117 83\n#1\n120 114 80\n'+
  '#2.A\n-50 0 20 0 -1 -1 1 0 -1 -3 -1,\n#1\n-6 0 14 0 -1 -1 1 0 -1 -3 -1,\n##\n'+
  '0, 4, 8, 0, 70, 0, -1, 0, -1, 15, -1,\nend\n0 1 0 -1 25 25 100 100 -1 -1,\nend\n';
 const custom=alias(garmentModule(t,name,model),30001),info=inspectItemFile(name,custom);
 const resources=file=>itemResources(info,file,garmentRows(info,base));
 const [edit]=resources(custom);
 for(const species of ['cat','dog']){
  const outfit=decodeClothingDefinition({bytes:edit.bytes,species,resolveTexture:()=>null});
  const dog=species==='dog';
  assert.deepEqual(outfit.scale,dog?{pet:123,ball:117,baseBallSize:83}:{pet:120,ball:114,baseBallSize:80});
  assert.deepEqual(outfit.addedBalls.map(ball=>ball.parent),[dog?-50:-6,0]);
  assert.deepEqual(outfit.addedBalls[0].position,[0,dog?20:14,0]);
  assert.equal(outfit.addedBalls[1].color,70);
  assert.deepEqual(outfit.lines[0].slice(0,2),[0,1]);
 }
 for(const [from,to] of [
  ['#1\n120','#3\n120'],['123 117 83','123 117 00'],['120 114 80','120 114 -1'],
  ['#2.A\n-50','#2.B\n-50'],['-50','-99'],['-6 ','87 '],['0, 4,','0,,4,'],['0 1 0 -1','0 2 0 -1']
 ]){
  const invalid=new Uint8Array(custom);
  changeText(invalid,'CLZ',from,to);
  assert.throws(()=>resources(invalid),refusal('appearance'),to);
 }
});

test('custom bows can use automatic ball and line counts and thin right outlines',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const base='[Add Clothing]\nHat\nend\n100 100 60\n-24 0 0 0 20 35 0 0 1 5 -1\nend\nend\n';
 const model='[add clothing]\nHat\nend\n100 103 77 -1 -1\n'+
  '#2.A\n-52 0 0 0 20 35 1 0 1 35 -1\n#1\n-24 0 0 0 20 35 1 0 1 35 -1\n##\n'+
  '0 50,20,3 20 35 0 0 -2 19 -1\nend\n0 1 0 -1 25 25 40 100 0\nend\n';
 const custom=alias(garmentModule(t,'Pink Bow.clo',model),30001);
 changeText(custom,'CLZ','50,20,3','51,20,3');
 const info=inspectItemFile('Bow.clo',custom);
 const resources=file=>itemResources(info,file,garmentRows(info,base));
 const [edit]=resources(custom);
 for(const species of ['cat','dog']){
  const outfit=decodeClothingDefinition({bytes:edit.bytes,species,resolveTexture:()=>null});
  assert.deepEqual(outfit.scale,{pet:100,ball:103,baseBallSize:77});
  assert.deepEqual(outfit.addedBalls.map(ball=>ball.parent),[species==='dog'?-52:-24,0]);
  assert.deepEqual(outfit.addedBalls[1].position,[51,20,3]);
  assert.equal(outfit.addedBalls[1].outlineType,-2);
  assert.deepEqual(outfit.lines[0].slice(0,2),[0,1]);
 }
 for(const [from,to] of [
  ['77 -1 -1','77 -1   '],['77 -1 -1','77 99 -1'],['77 -1 -1','77 -1 99'],['-2 19','-3 19']
 ]){
  const invalid=new Uint8Array(custom);
  changeText(invalid,'CLZ',from,to);
  assert.throws(()=>resources(invalid),refusal('appearance'),to);
 }
});

test('compatible clothing edits keep the validated rows when a resource editor inserts blank lines',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const base='[Add Clothing]\nHat\nend\n100 103 77 -1 -1\n-24 0 0 0 20 35 1 0 1 35 -1\nend\nend\n';
 const edited=base.replace('end\n100','end\n \t\n100').replace('end\nend','end  \nend');
 const file=alias(garmentModule(t,'Pink Bow.clo',edited),30001);
 changeText(file,'CLZ','20 35','70 35');
 const info=inspectItemFile('Bow.clo',file);
 const [edit]=itemResources(info,file,garmentRows(info,base));
 for(const species of ['cat','dog']){
  const outfit=decodeClothingDefinition({bytes:edit.bytes,species,resolveTexture:()=>null});
  assert.deepEqual(outfit.addedBalls.map(ball=>ball.color),[70]);
  assert.equal(outfit.lines.length,0);
 }
});

test('a blank line in a flat garment cannot hide the following clothing parts',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const base=flat('Pant',19),edited=base.replace('end\r\n49','end\r\n\r\n49');
 const file=garmentModule(t,'Clown Pants.clo',edited);
 changeText(file,'CLZ','19','29');
 const info=inspectItemFile('Clown Pants.clo',file);
 const [edit]=itemResources(info,file,garmentRows(info,base));
 const outfit=decodeClothingDefinition({bytes:edit.bytes,species:'cat',resolveTexture:()=>null});
 assert.deepEqual(outfit.parts.map(part=>part.color),[29]);
});

test('a clothing edit keeps trailing rows outside a section closed by the template',t=>{
 const base='[Add Clothing]\nNoseThing\nend\n110 104 10\n-37 0 0 0 15 15 0 0 -1 15 -1\nend\nend\n\n0 75 0 0 0\nend\n';
 const file=garmentModule(t,'Elephant Nose.clo',base.replace('\n\n','\n'));
 changeText(file,'CLZ','15 15','25 15');
 const info=inspectItemFile('Elephant Nose.clo',file);
 const [edit]=itemResources(info,file,garmentRows(info,base));
 assert.equal(new TextDecoder().decode(edit.bytes),base.replace('15 15','25 15'));
});

test('a matching clothing template cannot treat ball and line counts as editable offsets',t=>{
 const base='[Add Clothing]\nHat\nend\n100 103 77 -1 -1\n-24 0 0 0 20 35 1 0 1 35 -1\nend\nend\n';
 const file=alias(garmentModule(t,'Pink Bow.clo',base),30001);
 const info=inspectItemFile('Bow.clo',file);
 for(const invalid of ['77 99 -1','77 -1 99','-1 -1 -1']){
  const bytes=new Uint8Array(file);
  changeText(bytes,'CLZ','77 -1 -1',invalid);
  assert.throws(()=>itemResources(info,bytes,garmentRows(info,base)),refusal('appearance'),invalid);
 }
});

// A Petz 4 garment can contain a private BMP absent from its stock program.
function texturedGarment(t,definition,width=4,height=1){
 const source=garmentModule(t,'Arrow Hat.clo',definition);
 const bytes=Buffer.alloc(4096);
 bytes.set(alias(new Uint8Array(source),30002));
 const u16=(at,n)=>bytes.writeUInt16LE(n,at),u32=(at,n)=>bytes.writeUInt32LE(n,at);
 u32(424,3072);u32(432,3072);u32(268,3072);
 // Add a named resource to the same directory, before the two numbered types.
 u16(1036,2);bytes.copyWithin(1056,1048,1064);
 u32(1048,0x800001c0);u32(1052,0x80000140);
 u16(1472,3);bytes.write('BMP',1474,'utf16le');
 u16(1488,4);bytes.write('TILE',1490,'utf16le');
 u16(1356,1);u32(1360,0x800001d0);u32(1364,0x80000160);
 u16(1390,1);u32(1392,1033);u32(1396,304);
 const bmp=2048,pixels=((width+3)&~3)*height,size=1078+pixels;
 u32(1328,9216);u32(1332,size);
 bytes.write('BM',bmp);u32(bmp+2,size);u32(bmp+10,1078);u32(bmp+14,40);
 u32(bmp+18,width);u32(bmp+22,height);u16(bmp+26,1);u16(bmp+28,8);
 u32(bmp+34,pixels);u32(bmp+46,256);
 bytes.set([12,34,56,78],bmp+1078);
 return bytes;
}

test('added garment BMPs follow the clothing texture list and stay separate between patterns',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const path='\\art\\textures\\tile.bmp';
 const model='[Add Clothing]\nShirt\n'+path+' 0\nend\n110 104 60\n-6 0 0 0 20 35 0 0 1 5 0\nend\nend\n';
 const file=texturedGarment(t,model),original=Buffer.from(file),info=inspectItemFile('Pattern.clo',file);
 const read=bytes=>itemResources(info,bytes,garmentRows(info,model.replace('tile','coat')));
 const [definition,bitmap]=read(file);
 for(const invalid of ['endpaper.bmp','x'.repeat(250)+'\\extra.bmp']){
  const bad=Buffer.from(file),text=model.replace(path,invalid);
  // Move the longer definition past the bitmap.
  bad.writeUInt32LE(8192+3200-1024,1280);bad.writeUInt32LE(text.length,1284);
  bad.write(text,3200);
  assert.throws(()=>read(bad),refusal('appearance'));
 }
 assert.equal(bitmap?.name,'TILE');
 assert.equal(bitmap.language,'1033');
 assert.deepEqual(bitmap.bytes,new Uint8Array(file.subarray(2048,3130)));
 const texture=def=>decodeClothingDefinition({bytes:def.bytes,species:'dog',resolveTexture:()=>null}).materials[0].path;
 assert.match(texture(definition),/\\tile\.bmp$/i);
 const second=Buffer.from(file);
 second[3126]++;
 assert.notEqual(texture(read(second)[0]),texture(definition));
 // A new pattern can also replace a bitmap that the stock garment already has.
 const stock=[bitmap,...garmentRows(info,model)];
 assert.deepEqual(itemResources(info,file,stock),[]);
 const changed=itemResources(info,second,stock);
 assert.equal(changed.length,2);
 assert.equal(changed.find(row=>row.type==='BMP').bytes[1078],second[3126]);
 assert.equal(texture(changed.find(row=>row.type==='CLZ')),texture(read(second)[0]));
 const unrelated=Buffer.from(file);
 changeText(unrelated,'CLZ','tile.bmp','hair.bmp');
 assert.deepEqual(read(unrelated).map(r=>r.type),['CLZ']);
 second.writeUInt32LE(1024,2048+18);
 assert.throws(()=>read(second),refusal('appearance'));
 assert.deepEqual(file,original);
});

test('the closet loads an imported pattern with partial tiles for both species',async t=>{
 const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
 const {createNativeInteriorActorStorage}=await import('../../web/petz/native-actor-storage.js');
 const {createNativeGarmentSprite,nativeGarmentClot,nativeGarmentClothingInfo,NATIVE_GARMENT_SIZE}=await import('../../web/petz/native-garment-sprite.js');
 const {createNativeLnzClothingConstruction}=await import('../../web/petz/native-lnz-clothing-construction.js');
 const {createNativeResourceModuleRegistry,registerNativeResourceModules}=await import('../../web/petz/native-texture-resources.js');
 const {createNativeBitmapPaletteTables}=await import('../../web/petz/native-texture-codec.js');
 const {createNativeTextureOwnership}=await import('../../web/petz/native-texture-ownership.js');

 const model='[Add Clothing]\nShirt\n\\art\\textures\\tile.bmp 0\nend\n110 104 60\n-6 0 0 0 20 35 0 0 1 5 0\nend\nend\n';
 // The 32-pixel bitmap fits exactly until the decoder trims four
 // transparent columns on each side. The last repeat then has 16 pixels.
 const sized=model.replace('tile.bmp 0','tile.bmp 0 256,256');
 const width=32,height=24,file=texturedGarment(t,sized,width,height),bmp=row(file,'BMP').offset;
 changeText(file,'CLZ','20 35','70 35');
 file.fill(255,bmp+54+250*4,bmp+54+250*4+3);
 const index=(x,y)=>10+(x+7*y)%120;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  file[bmp+1078+y*width+x]=x<4||x>=width-4?250:index(x-4,y);
 }
 const info=inspectItemFile('Pattern.clo',file);
 const edits=itemResources(info,file,garmentRows(info,model));
 const registry=createNativeResourceModuleRegistry();
 const [module]=registerNativeResourceModules(registry,[{module:{container:info.container},
  resources:edits.map(({bytes,...metadata})=>({bytes,metadata:{...metadata,size:bytes.length}}))}]);
 const palette=file.subarray(bmp+54,bmp+1078),tables=createNativeBitmapPaletteTables(palette);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const cache={field0:null,field4:0,field8:0},state={code:0};
 const world={...heap.hostServices,...registry.hostServices,
  getShlGlobals:()=>({flag18:0,field518:module,field52c:0,field520:0}),getRawMemoryErrorState:()=>state,
  getNativeClotGarmentStackBytes:(_,n)=>new Uint8Array(n),getNativeTextureCache:()=>cache,
  getNativeLnzParserLocale:()=>'C',getNativeLnzTextureLocale:()=>'C',getNativeLnzSectionTickCount:()=>1,
  seedNativeLnzSectionRandom(){},nextNativeLnzSectionRandom:()=>1,getNativeLnzPaintColorScratch:()=>new Uint8Array(28),
  getNativeBitmapDibPalette:()=>palette,getNativeBitmapPaletteLookup:()=>tables.lookup,getNativeBitmapColorMap:()=>tables.colorMap,
  compareNativeTexturePaths:(a,b)=>Buffer.compare(a.subarray(0,a.indexOf(0)),b.subarray(0,b.indexOf(0))),
  reportRawMemoryDiagnostic(){},updateInitGasGuage(){},reportNativeLnzTextureLoadFailure(){assert.fail('missing pattern');}};
 const raw=world.allocateNativePetConstruction(NATIVE_GARMENT_SIZE.more);
 const actor=createNativeInteriorActorStorage(heap,raw,0x20,raw.length-0x20);
 const ansi=text=>Buffer.from(text+'\0','latin1');
 createNativeGarmentSprite(world).initClot(actor,ansi(info.key),ansi(info.name),null);
 const clot=nativeGarmentClot(actor),clothing=createNativeLnzClothingConstruction(world),owners=createNativeTextureOwnership(world);
 for(const vector of [clot.dog,clot.cat]){
  assert.equal(vector.field4,1);
  const entry=heap.readPointer(vector.field0,0),garment=nativeGarmentClothingInfo(entry);
  assert.equal(garment.fieldd4,1);
  const texture=clothing.vectorEntry(garment,0xd0,'texture',0);
  const pixels=owners.lockPixels(texture);
  assert.equal(pixels.length,256*256);
  for(let y=0;y<256;y++){
   const row=Uint8Array.from({length:256},(_,x)=>index(x%24,y%24));
   assert.deepEqual(pixels.subarray((255-y)*256,(256-y)*256),row);
  }
  owners.unlockPixels(texture);
  clothing.destroyRecord(garment,'added');
  world.freeNativePetConstruction(heap.owner(entry));
  world.freeNativePetConstruction(vector.field0);
 }
 world.freeNativePetConstruction(raw);
 world.freeNativePetConstruction(cache.field0);
 assert.equal(registry.diagnostics().outstandingLoads,0);
 assert.equal(heap.stackDiagnostics().frames,0);
 assert.equal(heap.diagnostics().globalLocks,0);
 assert.equal(heap.diagnostics().globalAllocations,0);
 assert.equal(heap.diagnostics().allocatedBytes,0);
});

test('an unchanged garment definition can use an added top-down DIB with a short palette',async t=>{
 const {decodeClothingDefinition}=await import('../../web/petz/clothing-definition.js');
 const model='[Add Clothing]\nShirt\n\\art\\textures\\tile.bmp 0\nend\n110 104 60\n-6 0 0 0 20 35 0 0 1 5 0\nend\nend\n';
 const file=texturedGarment(t,model);
 file.fill(0,2048,2104);
 file.writeUInt32LE(56,1332);
 const dib=new DataView(file.buffer,file.byteOffset+2048,56);
 dib.setUint32(0,40,true);dib.setInt32(4,2,true);dib.setInt32(8,-2,true);
 dib.setUint16(12,1,true);dib.setUint16(14,8,true);dib.setUint32(32,2,true);
 file.set([3,4,5,0,6,7,8,0,0,1,99,99,1,0,99,99],2088);
 const info=inspectItemFile('Pattern.clo',file);
 const read=()=>itemResources(info,file,garmentRows(info,model));
 const edits=read(),definition=edits.find(row=>row.type==='CLZ'),bitmap=edits.find(row=>row.type==='BMP');
 const clothing=decodeClothingDefinition({bytes:definition.bytes,species:'cat',resolveTexture:()=>null});
 assert.match(clothing.materials[0].path,/^\\Clothes\\[a-f0-9]{64}\\tile\.bmp$/i);
 assert.equal(bitmap.bytes.length,1086);
 assert.deepEqual([...bitmap.bytes.subarray(54,62)],[3,4,5,0,6,7,8,0]);
 assert.deepEqual([...bitmap.bytes.subarray(1078)],[1,0,0,0,0,1,0,0]);
 file[2096]=2;
 assert.throws(read,refusal('appearance'));
});

test('File Manager publishes toys and clothing while the game is running',async()=>{
 const {localFileFolder,localFileNeedsBreedTools}=await import('../../web/petz/browser-local-files-types.js');
 for(const folder of ['toyz','clothes']){
  assert.equal(localFileFolder(folder).live,true);
  assert.equal(localFileFolder(folder).offer,true);
 }
 assert.ok(localFileNeedsBreedTools('Ball.toyz',Uint8Array.of(77,90)));
});

test('a busy game leaves a clothing replacement available to retry and keeps the previous file',async t=>{
 const {createBrowserLocalFilesPanel}=await import('../../web/petz/browser-local-files-panel.js');
 const {localFilesDocument,localFilesWindowView,localFilesIdle}=await import('../shared/local-files-window-dom.mjs');
 const name='Clown Pants.clo',bytes=garmentModule(t,name,flat('Pant',19));
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 let file=null,busy=true;
 const store={list:async()=>file?[file]:[],read:async()=>file,close(){},remove:async()=>{file=null;},
  put:async entry=>{file={...entry,key:'clothes\\'+name.toLowerCase(),size:entry.bytes.length,id:customBreedSha256(entry.bytes)};}};
 const game={snapshot:async()=>({pets:[],mounted:[],folders:[{id:'clothes',originals:[{name}]}],failed:[]}),
  sync:async entry=>entry.checkItem?{verified:true}:{applied:!busy}};
 const bin=createRecycleBin('files',memoryIndexedDB());
 const panel=createBrowserLocalFilesPanel({container,bin,game:()=>game,openStore:async()=>store});
 await panel.open({folder:'clothes'});
 async function replace(){
  view.upload([new File([bytes],name)]);
  await localFilesIdle(view);
  assert.equal(view.question()?.kind,'replace');
  view.question().buttons[0].click();await localFilesIdle(view);
 }
 await replace();assert.equal(file,null);
 busy=false;await replace();assert.ok(file);
 const initial=file.id;
 busy=true;changeText(bytes,'CLZ','19','29');
 await replace();assert.equal(file.id,initial);
 for(const retry of [false,true]){
  busy=!retry;
  view.row(name).click();view.button('Delete').click();
  view.question().buttons[0].click();await localFilesIdle(view);
  if(!retry){assert.equal(view.status().dataset.code,'busy');assert.equal(file.id,initial);}
  assert.deepEqual((await bin.list()).map(row=>row.name),retry?[name]:[]);
 }
 assert.equal(file,null);
 panel.close();
});

test('item import refuses broken or unrelated files before using the template library',()=>{
 assert.throws(()=>inspectItemFile('file.toy',new Uint8Array(513)),refusal('file'));
 assert.throws(()=>inspectItemFile('file.cat',new Uint8Array()),refusal('file'));
 assert.equal(stockItemById(10001).templateId,'Toyz/'+ball);
});

test('a remodeled 3D toy can add geometry, moves, omissions, paint marks and stock textures',t=>{
 const bytes=emptyItemModule(4096),dir=bytes.subarray(1024);
 const u16=(at,n)=>dir.writeUInt16LE(n,at),u32=(at,n)=>dir.writeUInt32LE(n,at);
 const wide=(at,s)=>{u16(at,s.length);return at+2+dir.write(s,at+2,'utf16le');};
 const template=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Toyz/Bone.toy');
 const synthetic={...template,sha256:customBreedSha256(bytes.subarray(512,1024))};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 const baseLnz=[
  '[Num Ballz]','2',
  '[Key Balls]','-1 head','1 chest',
  '[Default Scales]','80 normal pet scale','80 normal ball scale',
  '[Linez]','0, 1, -1, -1, 244, 244, 100, 100, 1',
  '[Ballz Info]',
  '13, 244, -1, -1, 1, 6, 8, -1',
  '13, 244, -1, -1, 1, 9, 8, -1'
 ].join('\r\n');
 const modelLnz=[
  '[Paint Ballz]',
  '2, 75, -0.92, 0.11, -0.35, 50, -1, 3, -1, -1, 1, 0',
  '',
  '[Move]',
  '0, 75, 54, -10',
  '1, 4, 30, 5, 0',
  '',
  '[Num Ballz]','2',
  '[Lnz Version]','2',
  '[Draw Linez Before Ballz]','0',
  '[Key Balls]','-1 head','1 chest',
  '[Default Scales]','100 normal pet scale','100 normal ball scale',
  '[Add Ball]',
  '; comment stays inside section',
  '0, 0, 45, 1, 55, 244, 0, -1, 0, -2, 70, 1, 0, 0',
  '0, 10, 82, 3, 56, 244, -1, 3, 8, 0, 100, 0, 0, 1',
  '[Linez]',
  '2, 3, 3, -1, 59, 59, 100, 100, 1, -1, 1, 1',
  '0, 2, 0, -1, 244, 244, 100, 100',
  '[Ballz Info]',
  '55, 244, -1, 3, -2, 53, 8, 0 body0',
  '13, 244, -1, -1, 1, 9, 8, -1',
  '[Omissions]','1',
  '[Texture List]',
  '\\art\\textures\\hair11.bmp  1',
  '\\art\\textures\\HAIR4.bmp  1'
 ].join('\r\n');
 function build(lnzText){
  const copy=Buffer.from(bytes),d=copy.subarray(1024);
  const w16=(at,n)=>d.writeUInt16LE(n,at),w32=(at,n)=>d.writeUInt32LE(n,at);
  const str=(at,s)=>{w16(at,s.length);return at+2+d.write(s,at+2,'utf16le');};
  const main=toyStrip(['InShelfA',21]),away=toyStrip(['AwayA',22]);
  const end=str(str(818,'Plush Toy'),'Plsh_P1')+10;
  w32(864,1);d.write('Sprite_Plsh_P1',868);w32(932,7159);w32(936,3);
  w16(12,3);w16(14,2);
  let label=512,leaf=256,offset=1024;
  const named=s=>{const start=label;label=str(label,s);return 0x80000000+start;};
  const groups=[
   ['FLH',[['PLSH_P1',main.header],['PLSH_P1_AWAY',away.header]]],
   ['FLM',[['PLSH_P1',main.pixels],['PLSH_P1_AWAY',away.pixels]]],
   ['LNZ',[['BONE',Buffer.from(lnzText,'latin1')]]],
   [6,[[63,d.subarray(800,end)]]],
   [10,[[1003,d.subarray(864,940)]]]
  ];
  for(const [i,[type,entries]] of groups.entries()){
   const at=64+i*36,strings=typeof type==='string';
   w32(16+i*8,strings?named(type):type);w32(20+i*8,0x80000000+at);
   w16(at+(strings?12:14),entries.length);
   for(const [j,[resName,data]] of entries.entries()){
    w32(at+16+j*8,strings?named(resName):resName);w32(at+20+j*8,0x80000000+leaf);
    w16(leaf+14,1);w32(leaf+16,1033);w32(leaf+20,leaf+24);
    w32(leaf+24,8192+offset);w32(leaf+28,data.length);
    d.set(data,offset);offset+=data.length;leaf+=36;
   }
  }
  return copy;
 }
 const base=[
  {type:'SPR',name:'BONE_X1',language:'1033',bytes:toyStrip(['InShelfA',9]).sprite},
  {type:'SPR',name:'BONE_X1_AWAY',language:'1033',bytes:toyStrip(['AwayA',9]).sprite},
  {type:'LNZ',name:'BONE',language:'1033',bytes:Buffer.from(baseLnz,'latin1')}
 ];
 const file=build(modelLnz),info=inspectItemFile('Plush_Toy.toy',file);
 assert.equal(info.templateId,'Toyz/Bone.toy');
 assert.equal(info.id,7159);
 const edits=itemResources(info,file,base);
 assert.deepEqual(edits.map(r=>r.type+':'+r.name),['SPR:BONE_X1','SPR:BONE_X1_AWAY','LNZ:BONE']);
 assert.equal(new TextDecoder('latin1').decode(edits[2].bytes),modelLnz);
 for(const invalid of [
  modelLnz.replace('[Add Ball]','[add ball]'),
  modelLnz.replace('; comment stays inside section',''),
  modelLnz.replace('[Lnz Version]\r\n2','[Lnz Version]\r\n3'),
  modelLnz.replace('[Draw Linez Before Ballz]\r\n0','[Draw Linez Before Ballz]\r\n2'),
  modelLnz.replace('1, 4, 30, 5, 0','2, 4, 30, 5, 0'),
  modelLnz.replace('1, 4, 30, 5, 0','1, 4, 30, 5, 2'),
  modelLnz.replace('[Omissions]\r\n1','[Omissions]\r\n4'),
  modelLnz.replace('70, 1, 0, 0','70, 21, 0, 0'),
  modelLnz.replace('-2, 70','-3, 70'),
  modelLnz.replace('100, 100, 1, -1, 1, 1','100, 100, 1, -1, 2, 1'),
  modelLnz.replace('2, 75, -0.92','4, 75, -0.92'),
  modelLnz.replace('-1, -1, 1, 0','-1, -1, 2, 0'),
  modelLnz.replace('-1, -1, 1, 0','-1, -1, 1, 2'),
  modelLnz.replace('55, 244','055, 244'),
  modelLnz.replace('\\art\\textures\\HAIR4.bmp  1','end.bmp 1'),
  modelLnz+'\r\n[Default Linez File]\r\nother.lnz'
 ]){
  assert.throws(()=>itemResources(info,build(invalid),base),refusal('appearance'),invalid.slice(0,80));
 }
});

test('item imports use the original behavior with validated visual resources',{skip:!gameFilesAvailable},async t=>{
 const [original,garment]=gameFiles('Resource/Toyz/'+ball,'Resource/Clothes/'+antlers);
 const stock=inspectItemFile('Downloaded.toy',original);
 assert.equal(stock.name,ball);
 assert.equal(stock.id,10001);
 assert.equal(stock.replaces,ball);
 assert.equal(stock.source,'Petz 5');
 assert.deepEqual(itemResources(stock,original,original),[]);

 await t.test('File Manager checks the upload, keeps the original catalog row and registers a separate edited toy',async()=>{
  const {loadLocalBreedTools,identifyLocalFile,checkLocalFile}=await import('../../web/petz/browser-local-files-types.js');
  const {createBrowserLocalFilesRuntime}=await import('../../web/petz/browser-local-files-runtime.js');
  const {createBrowserRuntimeFilesystem}=await import('../../web/petz/browser-runtime-filesystem.js');
  const {createNativeResourceModuleRegistry,registerNativeResourceModules}=await import('../../web/petz/native-texture-resources.js');
  const {createNativeToyModulePlatform}=await import('../../web/petz/native-starter-toy-module-platform.js');
  const {NATIVE_TOY_RESOURCE_INVENTORY}=await import('../../web/petz/native-toy-resource-inventory.js');
  await loadLocalBreedTools();
  const template=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===stock.templateId);
  const resources=readItemModule(original).resources.map(metadata=>({
   metadata:{...metadata,container:template.container},bytes:original.slice(metadata.offset,metadata.offset+metadata.size)
  }));
  const registry=createNativeResourceModuleRegistry(),modules=registerNativeResourceModules(registry,[{module:template,resources}]);
  const platform=createNativeToyModulePlatform({provider:{modules,moduleRegistry:registry},resourceRoot:'.\\Resource',
   factory:{getProcAddress:(_,name)=>name==='GetSprite'}},[template]);
  const replacement=original.slice();
  changeText(replacement,'LNZ','251','161');
  const custom=alias(original,14999);
  changeText(custom,'LNZ','251','131');
  const files=[replacement,custom].map((bytes,i)=>{
   const found=identifyLocalFile(ball,bytes);
   const {folder,name}=found;
   assert.equal(folder,'toyz');
   assert.equal(checkLocalFile(folder,name,bytes).info.source,'Petz 5');
   return {folder,name,key:folder+'\\'+name.toLowerCase(),id:String(i),bytes,size:bytes.length};
  });
  assert.equal(identifyLocalFile(ball+'z',custom).name,files[1].name);
  const filesystem=createBrowserRuntimeFilesystem({currentDirectory:'C:\\Petz',files:[{path:stock.path,bytes:original}]});
  const open=async()=>({records:()=>({rows:files,damaged:[]}),read:key=>files.find(f=>f.key===key),close(){}});
  const runtime=createBrowserLocalFilesRuntime({filesystem,registry,open,readSync:null,keeper:{later(){}}});
  const checked=await runtime.sync({folder:'toyz',name:files[1].name,checkItem:custom});
  assert.equal(checked.verified,true);
  const snapshot=await runtime.start();
  assert.deepEqual(snapshot.failed,[]);
  assert.deepEqual(snapshot.folders.find(f=>f.id==='toyz').originals.map(row=>row.name),[ball]);
  assert.deepEqual(snapshot.mounted.map(f=>[f.source,f.itemId]),[['Petz 5',10001],['Petz 5',14999]]);
  for(const file of files){
   const {hostServices:host}=registry;
   const module=platform.hostServices.loadLibraryA('.\\Resource\\Toyz\\'+file.name);
   const handle=host.loadResource(module,host.findResource(module,'BALL_A1','LNZ'));
   const edit=row(file.bytes,'LNZ');
   assert.deepEqual(host.lockResource(handle),file.bytes.slice(edit.offset,edit.offset+edit.size));
   host.freeResource(handle);
   platform.hostServices.freeLibrary(module);
  }
 });

 await t.test('the upload result and reopened Toyz and Clothes rows show the source game',async()=>{
  const {createBrowserLocalFilesPanel}=await import('../../web/petz/browser-local-files-panel.js');
  const {localFilesDocument,localFilesWindowView,localFilesIdle,shownText}=await import('../shared/local-files-window-dom.mjs');
  const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
  const rows=new Map();
  const store={list:async()=>[...rows.values()],read:async key=>rows.get(key),close(){},
   async put(file){const key=file.folder+'\\'+file.name.toLowerCase();rows.set(key,{...file,key,id:key,size:file.bytes.length});}};
  const owner={snapshot:async()=>({pets:[],mounted:[],folders:[],failed:[]})};
  const panel=createBrowserLocalFilesPanel({container,game:()=>owner,openStore:async()=>store});
  await panel.open();
  const files=[new File([alias(original,14998)],'Alternate.toy'),new File([alias(garment,30001)],'Alternate.clo')];
  view.upload(files);
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(row=>row.kind),['added','added']);
  for(const line of view.results())assert.match(line.text,/Petz 5 · ID /);
  panel.close();
  await panel.open();
  for(const {folder,name} of rows.values()){
   view.folder(folder).click();
   assert.match(shownText(view.row(name)),/Petz 5/);
   view.row(name).click();
   assert.match(view.status().textContent,/Petz 5 · ID /);
  }
  // An updated download can have a different filename. Keep the installed
  // path for saved toys and outfits, and ask before replacing either one.
  const names=[...rows.values()].map(r=>r.name);
  const updated=[new File([alias(original,14998,'Y')],'Update.toy'),new File([alias(garment,30001,'Y')],'Update.clo')];
  view.upload(updated);
  await localFilesIdle(view);
  assert.equal(view.question()?.kind,'replace');
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(row=>[row.name,row.kind]),names.map(name=>[name,'replaced']));
  assert.equal(rows.size,2);
  // A different ID using the same download name must leave both copies.
  view.upload([new File([alias(original,14997)],'Alternate.toy')]);
  await localFilesIdle(view);
  assert.equal(view.question(),null);
  assert.equal(rows.size,3);
  const {checkLocalFile}=await import('../../web/petz/browser-local-files-types.js');
  assert.deepEqual([...rows.values()].map(file=>checkLocalFile(file.folder,file.name,file.bytes).info.id),[14998,30001,14997]);
  panel.close();
 });

 await t.test('the record ID distinguishes replacements from copies retaining the original name',()=>{
  const replaced=inspectItemFile('Renamed.toy',alias(original,stock.id));
  assert.equal(replaced.name,ball);
  assert.equal(replaced.replaces,ball);
  const copy=original.slice();
  new DataView(copy.buffer).setInt32(row(copy,'10','1003').offset+68,14999,true);
  assert.equal(inspectItemFile('Alternate.toy',copy).name,'Alternate.toy');
  assert.equal(inspectItemFile(ball,copy).name,'Auto-Rolling Ball (14999).toy');
 });

 await t.test('a new toy can change paint colors without importing script changes',()=>{
  const bytes=alias(original,14999);
  changeText(bytes,'LNZ','251','131');
  bytes[row(bytes,'SCP').offset]^=1;
  const info=inspectItemFile('Uploaded.toy',bytes);
  assert.equal(info.name,'Zuto-Rolling Ball.toy');
  assert.equal(info.templateId,'Toyz/'+ball);
  assert.equal(info.id,14999);
  assert.equal(info.originalId,stock.id);
  assert.equal(info.replaces,null);
  const edits=itemResources(info,bytes,original);
  assert.deepEqual(edits.map(({type,name})=>[type,name]),[['LNZ','BALL_A1']]);
  const originals=readItemModule(original).resources.filter(r=>r.type==='LNZ')
   .map(r=>({...r,bytes:original.subarray(r.offset,r.offset+r.size)}));
  assert.deepEqual(itemResources(info,bytes,originals),edits);
  const before=edits[0].bytes.slice();
  bytes.fill(0);
  assert.deepEqual(edits[0].bytes,before);
 });

 await t.test('renaming internal keys still applies edits to the original game resource',()=>{
  const bytes=alias(original,14999);
  const section=readItemModule(bytes).sections.find(row=>row.name==='.rsrc');
  const data=Buffer.from(bytes.buffer,section.offset,section.rawSize);
  for(const key of ['Ball_A1','BALL_A1']){
   const word=Buffer.from(key,'utf16le');
   let offset=data.indexOf(word);
   assert.ok(offset>=0);
   while(offset>=0){
    data[offset]=88;
    offset=data.indexOf(word,offset+word.length);
   }
  }
  changeText(bytes,'LNZ','130,','190,');
  assert.equal(row(bytes,'LNZ').name,'XALL_A1');
  const info=inspectItemFile('Renamed.toy',bytes);
  assert.deepEqual(itemResources(info,bytes,original).map(r=>r.name),['BALL_A1']);
 });

 await t.test('moving the resource section preserves the item identity and edited graphics',()=>{
  const {sections}=readItemModule(original),offset=sections.find(s=>s.name==='.rsrc').offset;
  const bytes=new Uint8Array(original.length+512);
  bytes.set(original.subarray(0,offset));
  bytes.set(original.subarray(offset),offset+512);
  const d=new DataView(bytes.buffer),pe=d.getUint32(60,true),table=pe+24+d.getUint16(pe+20,true);
  sections.forEach((s,i)=>{if(s.offset>=offset)d.setUint32(table+i*40+20,s.offset+512,true);});
  changeText(bytes,'LNZ','130,','190,');
  assert.deepEqual(inspectItemFile(ball,bytes),stock);
  assert.equal(itemResources(stock,bytes,original)[0].type,'LNZ');
 });

 await t.test('a toy can replace paint with a solid model without changing its animation skeleton',()=>{
  const lnz=row(original,'LNZ');
  const model=['[Num Ballz]','1','[Key Balls]','0','0','0','[Default Scales]','65','65',
   '[Add Ball]','0 10 -12 0 120 0 0 0 0 2 20','1 0 -12 0 121 0 0 0 0 -1 7',
   '[Linez]','1 2 0 -1 0 0 90 80','[Ballz Info]','142 0 0 0 2 50 8 -1'].join('\n');
  function edit(text){
   const bytes=original.slice();
   bytes.fill(32,lnz.offset,lnz.offset+lnz.size);
   bytes.set(new TextEncoder().encode(text+'\n'),lnz.offset);
   return itemResources(stock,bytes,original);
  }
  const [result]=edit(model);
  assert.equal(result.type,'LNZ');
  assert.equal(new TextDecoder().decode(result.bytes).trim(),model);
  for(const changed of [
   model.replace('0 10 -12','1 10 -12'), // circular parent
   model.replace('1 2 0 -1','1 3 0 -1'), // missing endpoint
   model.replace('1 2 0 -1','1 1 0 -1'),
   model.replace('1 2 0 -1 0 0 90 80',Array(33).fill('1 2 0 -1 0 0 90 80').join('\n')),
   model.replace('1\n[Key Balls]','2\n[Key Balls]'),
   model.replace('8 -1','8 0'), // no texture table
   model.replace('[Linez]','[Move]')
  ])assert.throws(()=>edit(changed),refusal('appearance'));
 });

 await t.test('a clothing clone uses its own ID and the original clothing slot',()=>{
  const bytes=alias(garment,19999);
  changeText(bytes,'CLZ','71','81');
  const info=inspectItemFile('Copy.clo',bytes);
  assert.equal(info.kind,'clothes');
  assert.equal(info.name,'Zntlers.clo');
  assert.equal(info.id,19999);
  assert.equal(info.templateId,'Clothes/'+antlers);
  assert.deepEqual(itemResources(info,bytes,garment).map(row=>row.type),['CLZ']);
 });

 await t.test('closet aliases cannot reuse a reserved ID, change item type or hide from the closet',()=>{
  for(const id of [14000,15001])assert.throws(()=>inspectItemFile(ball,alias(original,id)),refusal('id'));
  const bytes=alias(original,14999);
  new DataView(bytes.buffer).setInt32(row(bytes,'10','1003').offset+72,1,true);
  assert.throws(()=>inspectItemFile(ball,bytes),refusal('closet'));
 });

 await t.test('the item program, template and definition structure must agree',()=>{
  const bytes=original.slice();
  bytes[readItemModule(bytes).sections.find(s=>s.name==='.text').offset]^=1;
  assert.throws(()=>inspectItemFile(ball,bytes),refusal('program'));
  assert.throws(()=>itemResources(stock,original,garment),refusal('identity'));
  const edited=original.slice();
  changeText(edited,'LNZ','Num Ballz','Bad Ballz');
  assert.throws(()=>itemResources(stock,edited,original),refusal('appearance'));
 });
});

test('filmstrip validation tolerates unterminated 16-character stock SPR group names with trailing control bytes',()=>{
 const edited=toyStrip(['VaseMaskGrabbedA',21],['RestingA',22]);
 const stock=toyStrip(['VaseMaskGrabbedA\x06',21],['RestingA',22]);
 assert.deepEqual(filmstripSprite(stock.sprite,edited.header,edited.pixels),edited.sprite);
 const printableMismatch=toyStrip(['VaseMaskGrabbedAB',21],['RestingA',22]);
 assert.throws(()=>filmstripSprite(printableMismatch.sprite,edited.header,edited.pixels),/Expected the original filmstrip groups/);
});

test('shared-Rez 3D toys resolve renamed LNZ prefixes, extended LNZ syntax, and embedded toy BMP textures',t=>{
 const bytes=emptyItemModule(8192),dir=bytes.subarray(1024);
 const u16=(at,n)=>dir.writeUInt16LE(n,at),u32=(at,n)=>dir.writeUInt32LE(n,at);
 const wide=(at,s)=>{u16(at,s.length);return at+2+dir.write(s,at+2,'utf16le');};
 const template=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Toyz/Milk Bottle.toy');
 const synthetic={...template,sha256:customBreedSha256(bytes.subarray(512,1024))};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 const baseLnz=[
  '[Num Ballz]','2',
  '[Default Scales]','130','160',
  '[Ballz Info]',
  '12, 244, -1, -1, -1, 0, 8, -1',
  '102, 244, -1, -1, 1, 0, 8, -1'
 ].join('\r\n');
 const modelLnz=[
  '[Num Ballz]','2',
  '[Default Scales]','93','123',
  '[Move]','1, 0, 1000, 0',
  '[No Texture Rotate]','2',
  '[Add Ball]',
  '0, -50, 0, 0, 115, -99, -1, 0, 0, -1, -99, 0, 0, 0',
  '[Paint Ballz]',
  '#2',
  '2, 15, 5, -.5, -10, 201, 11, 0, 3, -1',
  '#1',
  '2, 70, 0, 0, 0, 244, 0, -1, 1, 1, 0, 0, 1, 0',
  '##',
  '[Ballz Info]',
  '50, -99, -1, -1, 1, -99, 8, 0',
  '135, -99, -1, -1, 1, -99, 1, 0',
  '[Texture List]',
  '\\art\\textures\\label.bmp 0'
 ].join('\r\n');
 const bmp=Buffer.alloc(1082);
 bmp.write('BM',0);bmp.writeUInt32LE(1082,2);bmp.writeUInt32LE(1078,10);bmp.writeUInt32LE(40,14);
 bmp.writeInt32LE(2,18);bmp.writeInt32LE(1,22);bmp.writeUInt16LE(1,26);bmp.writeUInt16LE(8,28);
 bmp.writeUInt32LE(4,34);bmp.writeUInt32LE(256,46);bmp.set([42,43,0,0],1078);
 const main=toyStrip(['RestingA',21]),away=toyStrip(['AwayA',22]);
 const end=wide(wide(1418,'Custom Drink'),'Oilk_X1')+10;
 u32(1500,1);dir.write('Sprite_Oilk_X1',1504);u32(1568,1003);u32(1572,131);
 u16(12,4);u16(14,2);
 let label=1100,leaf=400,offset=1700;
 const named=s=>{const start=label;label=wide(label,s);return 0x80000000+start;};
 const groups=[
  ['BMP',[['LABEL',bmp]]],
  ['FLH',[['OILK_X1',main.header],['OILK_X1_AWAY',away.header]]],
  ['FLM',[['OILK_X1',main.pixels],['OILK_X1_AWAY',away.pixels]]],
  ['LNZ',[['OILK',Buffer.from(modelLnz,'latin1')]]],
  [6,[[63,dir.subarray(1400,end)]]],
  [10,[[1003,dir.subarray(1500,1576)]]]
 ];
 for(const [i,[type,entries]] of groups.entries()){
  const at=64+i*48,strings=typeof type==='string';
  u32(16+i*8,strings?named(type):type);u32(20+i*8,0x80000000+at);
  u16(at+(strings?12:14),entries.length);
  for(const [j,[resName,data]] of entries.entries()){
   u32(at+16+j*8,strings?named(resName):resName);u32(at+20+j*8,0x80000000+leaf);
   u16(leaf+14,1);u32(leaf+16,1033);u32(leaf+20,leaf+24);
   u32(leaf+24,8192+offset);u32(leaf+28,data.length);
   dir.set(data,offset);offset+=data.length;leaf+=36;
  }
 }
 const base=[
  {type:'SPR',name:'MILK_X1',language:'1033',bytes:toyStrip(['RestingA',9]).sprite},
  {type:'SPR',name:'MILK_X1_AWAY',language:'1033',bytes:toyStrip(['AwayA',9]).sprite},
  {type:'LNZ',name:'MILK',language:'1033',bytes:Buffer.from(baseLnz,'latin1')}
 ];
 const info=inspectItemFile('Custom Drink.toy',bytes);
 assert.equal(info.templateId,'Toyz/Milk Bottle.toy');
 const edits=itemResources(info,bytes,base);
 assert.deepEqual(edits.map(r=>r.type+':'+r.name),['SPR:MILK_X1','SPR:MILK_X1_AWAY','LNZ:MILK','BMP:LABEL']);
 const decodedLnz=new TextDecoder('latin1').decode(edits.find(r=>r.type==='LNZ').bytes);
 assert.match(decodedLnz,/\\Toyz\\[0-9a-f]{64}\\label\.bmp 0/);
});

test('Xmas Light Box clones convert all four numbered child filmstrips and cloner-renamed pillow exports resolve cleanly',t=>{
 const bytes=emptyItemModule(8192),dir=bytes.subarray(1024);
 const u16=(at,n)=>dir.writeUInt16LE(n,at),u32=(at,n)=>dir.writeUInt32LE(n,at);
 const wide=(at,s)=>{u16(at,s.length);return at+2+dir.write(s,at+2,'utf16le');};
 const lightTemplate=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Toyz/Xmas Light Box.toy');
 const syntheticLight={...lightTemplate,sha256:customBreedSha256(bytes.subarray(512,1024))};
 NATIVE_ITEM_CODE_EVIDENCE.push(syntheticLight);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(syntheticLight),1));
 const main=toyStrip(['RestingA',21]),away=toyStrip(['AwayA',22]);
 const ribbons=[23,24,25,26].map(c=>toyStrip(['HangingA',c]));
 const end=wide(wide(1418,'Show Ribbons'),'Xmas_A7')+10;
 u32(1500,2);dir.write('Sprite_Xmas_A7',1504);u32(1568,55583);u32(1572,3);
 dir.write('Sprite_Xmas_C5',1576);u32(1640,55584);u32(1644,0);
 u16(12,2);u16(14,2);
 let label=1100,leaf=400,offset=1700;
 const named=s=>{const start=label;label=wide(label,s);return 0x80000000+start;};
 const flh=[['XMAS_A7',main.header],['XMAS_A7_AWAY',away.header],...ribbons.map((r,i)=>['XMAS_C'+(5+i),r.header])];
 const flm=[['XMAS_A7',main.pixels],['XMAS_A7_AWAY',away.pixels],...ribbons.map((r,i)=>['XMAS_C'+(5+i),r.pixels])];
 for(const [i,[type,entries]] of [['FLH',flh],['FLM',flm],[6,[[63,dir.subarray(1400,end)]]],[10,[[1003,dir.subarray(1500,1648)]]]].entries()){
  const at=64+i*72,strings=typeof type==='string';
  u32(16+i*8,strings?named(type):type);u32(20+i*8,0x80000000+at);
  u16(at+(strings?12:14),entries.length);
  for(const [j,[resName,data]] of entries.entries()){
   u32(at+16+j*8,strings?named(resName):resName);u32(at+20+j*8,0x80000000+leaf);
   u16(leaf+14,1);u32(leaf+16,1033);u32(leaf+20,leaf+24);
   u32(leaf+24,8192+offset);u32(leaf+28,data.length);
   dir.set(data,offset);offset+=data.length;leaf+=36;
  }
 }
 const info=inspectItemFile('Show Ribbons.toy',bytes);
 assert.equal(info.templateId,'Toyz/Xmas Light Box.toy');
 const base=['XMAS_O2','XMAS_O2_AWAY','XMAS_L1','XMAS_L2','XMAS_L3','XMAS_L4'].map((name,i)=>({
  type:'SPR',name,language:'1033',bytes:toyStrip([i===1?'AwayA':'HangingA',i===0?1:9]).sprite
 }));
 base[0].bytes=toyStrip(['RestingA',9]).sprite;
 const edits=itemResources(info,bytes,base);
 assert.deepEqual(edits.map(r=>r.name),['XMAS_O2','XMAS_O2_AWAY','XMAS_L1','XMAS_L2','XMAS_L3','XMAS_L4']);
 assert.deepEqual(edits.slice(2).map(r=>r.bytes),ribbons.map(r=>r.sprite));

 // Cloner-renamed PE export directory matching <string 1001>.toy disambiguates shared-program closet pillows.
 const pillowBytes=emptyItemModule(8192),pd=pillowBytes.subarray(1024);
 pillowBytes[512]=77;
 const pillowSha=customBreedSha256(pillowBytes.subarray(512,1024));
 for(const file of ['Blue Pillow.toy','Satin Pillow.toy']){
  const entry=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Toyz/'+file);
  const syn={...entry,sha256:pillowSha};
  NATIVE_ITEM_CODE_EVIDENCE.push(syn);
  t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(syn),1));
 }
 const pw16=(at,n)=>pd.writeUInt16LE(n,at),pw32=(at,n)=>pd.writeUInt32LE(n,at);
 const pwide=(at,s)=>{pw16(at,s.length);return at+2+pd.write(s,at+2,'utf16le');};
 const pend=pwide(pwide(1418,'Lounge Chair'),'LCHR_I1')+10;
 pw32(1500,1);pd.write('Sprite_LCHR_I1',1504);pw32(1568,40239);pw32(1572,3);
 pw16(12,2);pw16(14,2);
 label=1100;leaf=400;offset=1700;
 const pnamed=s=>{const start=label;label=pwide(label,s);return 0x80000000+start;};
 for(const [i,[type,entries]] of [
  ['FLH',[['LCHR_I1',main.header],['LCHR_I1_AWAY',away.header]]],
  ['FLM',[['LCHR_I1',main.pixels],['LCHR_I1_AWAY',away.pixels]]],
  [6,[[63,pd.subarray(1400,pend)]]],[10,[[1003,pd.subarray(1500,1576)]]]
 ].entries()){
  const at=64+i*48,strings=typeof type==='string';
  pw32(16+i*8,strings?pnamed(type):type);pw32(20+i*8,0x80000000+at);
  pw16(at+(strings?12:14),entries.length);
  for(const [j,[resName,data]] of entries.entries()){
   pw32(at+16+j*8,strings?pnamed(resName):resName);pw32(at+20+j*8,0x80000000+leaf);
   pw16(leaf+14,1);pw32(leaf+16,1033);pw32(leaf+20,leaf+24);
   pw32(leaf+24,8192+offset);pw32(leaf+28,data.length);
   pd.set(data,offset);offset+=data.length;leaf+=36;
  }
 }
 const exp=3200,rva=8192+exp;
 pillowBytes.writeUInt32LE(rva,248);pillowBytes.writeUInt32LE(40+'Lounge Chair.toy'.length+1,252);
 pw32(exp+12,rva+40);pd.write('Lounge Chair.toy',exp+40);
 const pillowInfo=inspectItemFile('Lounge Chair.toy',pillowBytes);
 assert.equal(pillowInfo.templateId,'Toyz/Blue Pillow.toy');
});

function encodeAdjectiveCode(slots){
 const chunks=[];
 for(const slot of slots){
  if(slot.length===2){
   const [adj,val]=slot;
   chunks.push(Uint8Array.of(0x6a,(val??0)&0xff,0x6a,adj&0xff,0x8b,0xce,0xff,0x90,0x90,0x01,0x00,0x00));
  }else{
   const [adj,base,mod]=slot;
   const buf=new Uint8Array(17),dv=new DataView(buf.buffer);
   buf[0]=0xb9;dv.setInt32(1,mod,true);
   buf[5]=0xf7;buf[6]=0xf9;
   buf[7]=0x83;buf[8]=0xc2;buf[9]=base&0xff;
   buf[10]=0x52;buf[11]=0x6a;buf[12]=adj&0xff;
   buf[13]=0xff;buf[14]=0x93;buf[15]=0x90;buf[16]=0x01;
   chunks.push(buf,Uint8Array.of(0x00,0x00));
  }
 }
 const out=new Uint8Array(512);
 let at=16;
 for(const c of chunks){out.set(c,at);at+=c.length;}
 out[at]=0xc3;
 return out;
}

function dllItemModule(size=2048){
 const b=emptyItemModule(size);
 b.writeUInt16LE(0x2102,150);
 b.writeUInt32LE(4096,184);
 b.writeUInt32LE(512,188);
 b.writeUInt32LE(12288,208);
 b.writeUInt32LE(512,212);
 return b;
}

test('Candy Hearts clones map all three treat filmstrips and normalize blanked treat banners',t=>{
 const template=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Toyz/Candy Hearts.toy');
 const basePe=dllItemModule(2048);
 basePe[512]=0x42;
 const synthetic={...template,sha256:customBreedSha256(basePe.subarray(512,1024))};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 const main=toyStrip(['RestingA',21]),away=toyStrip(['AwayA',22]);
 const treats=[31,32,33].map(c=>toyStrip(['RestingA',c]));
 const banner=Buffer.from(
  '          \tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t70\t1\r\n'+
  '          \t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t70\t1\r\n','latin1');
 const loadInfo=Buffer.alloc(148);
 loadInfo.writeInt32LE(2,0);
 loadInfo.write('Sprite_TBob_V1',4,'latin1');
 loadInfo.writeInt32LE(10474,68);loadInfo.writeInt32LE(3,72);
 loadInfo.write('Sprite_Treb_V1',76,'latin1');
 loadInfo.writeInt32LE(10378,140);loadInfo.writeInt32LE(1,144);
 const strings=encodeIdentityStringsBlock(new Map([[1001,'Cracker Treatz'],[1002,'TBob_V1']]));
 const pe=replaceModuleResourceTree(basePe,[
  {kind:'FLH',name:'TBOB_V1',language:1033,bytes:main.header},
  {kind:'FLM',name:'TBOB_V1',language:1033,bytes:main.pixels},
  {kind:'FLH',name:'TBOB_V1_AWAY',language:1033,bytes:away.header},
  {kind:'FLM',name:'TBOB_V1_AWAY',language:1033,bytes:away.pixels},
  ...treats.flatMap((tr,i)=>[
   {kind:'FLH',name:'TREB_V'+(i+1),language:1033,bytes:tr.header},
   {kind:'FLM',name:'TREB_V'+(i+1),language:1033,bytes:tr.pixels},
  ]),
  {kind:'TXT',name:'BEVENT_TREB_V1',language:1033,bytes:banner},
  {kind:6,name:63,language:1033,bytes:strings},
  {kind:10,name:1003,language:1033,bytes:loadInfo},
 ]);
 const info=inspectItemFile('Cracker Treatz.toy',pe);
 assert.equal(info.templateId,'Toyz/Candy Hearts.toy');
 assert.equal(info.id,10474);
 const originals=[
  ...['TBOX_H1','TBOX_H1_AWAY','TREA_H1','TREA_H2','TREA_H3'].map((name,i)=>({
   type:'SPR',name,language:'1033',bytes:toyStrip([i===1?'AwayA':'RestingA',9]).sprite,
  })),
  {type:'TXT',name:'BEVENT_TREA_H1',language:'1033',bytes:Buffer.from('349\tX\t0\r\n','latin1')},
 ];
 const edits=itemResources(info,pe,originals);
 assert.deepEqual(edits.map(r=>r.type+':'+r.name),[
  'SPR:TBOX_H1','SPR:TBOX_H1_AWAY','SPR:TREA_H1','SPR:TREA_H2','SPR:TREA_H3','TXT:BEVENT_TREA_H1',
 ]);
 assert.match(new TextDecoder('latin1').decode(edits[5].bytes),/^0\tX\t0/);
});

test('Tinker-edited retail items verify against stock code digests and extract edited adjectives',t=>{
 const templateId='Clothes/Pink Bow.clo';
 const sig=NATIVE_ITEM_PROGRAM_SIGNATURES[templateId];
 const legacy=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId===templateId);
 const stockCode=encodeAdjectiveCode(sig.slots);
 const basePe=dllItemModule(2048);
 basePe.set(stockCode,512);
 const synthetic={...legacy,sha256:customBreedSha256(basePe.subarray(512,1024))};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));

 const editedSlots=sig.slots.map(s=>s[0]===6?[6,5]:s[0]===8?[8,60,11]:s);
 const editedPe=Buffer.from(basePe);
 editedPe.set(encodeAdjectiveCode(editedSlots),512);
 const loadInfo=Buffer.alloc(76);
 loadInfo.writeInt32LE(1,0);
 loadInfo.write('Sprite_Clot_BowCustom',4,'latin1');
 loadInfo.writeInt32LE(24138,68);loadInfo.writeInt32LE(3,72);
 const clz=Buffer.from('[Add Clothing]\r\nHat\r\nend\r\n100 100 60\r\n-24 0 0 0 20 35 0 0 1 5 -1\r\nend\r\nend\r\n','latin1');
 const strings=encodeIdentityStringsBlock(new Map([[1001,'Gingham Bow'],[1002,'Clot_BowCustom']]));
 const packed=replaceModuleResourceTree(editedPe,[
  {kind:'CLZ',name:'CLOT_BOWCUSTOM',language:1033,bytes:clz},
  {kind:6,name:63,language:1033,bytes:strings},
  {kind:10,name:1003,language:1033,bytes:loadInfo},
 ]);
 const info=inspectItemFile('Gingham Bow.clo',packed);
 assert.equal(info.templateId,templateId);
 assert.deepEqual(info.adjectives,{color:5,weight:60});

 // Tampering with category adjective 2 or non-adjective code bytes must still fail.
 const badCat=Buffer.from(packed);
 badCat.set(encodeAdjectiveCode(sig.slots.map(s=>s[0]===2?[2,3]:s)),512);
 assert.throws(()=>inspectItemFile('Gingham Bow.clo',badCat),refusal('program'));
 const badByte=Buffer.from(packed);
 badByte[512]^=0x90;
 assert.throws(()=>inspectItemFile('Gingham Bow.clo',badByte),refusal('program'));
});

function buildSdkModule({
 kind='toy',dllName='Blue Dog Food Bowl.toy',exeName='Petz 4.exe',crtName='VCRUNTIME140.dll',
 majorLinker=14,rtti=['ToySprite','Sprite_Bowl','Sprite_BowlCustom'],adjectives=[[2,5],[6,11],[7,2]],
 entries=[],
}){
 const bytes=Buffer.alloc(4608);
 const u16=(at,n)=>bytes.writeUInt16LE(n,at),u32=(at,n)=>bytes.writeUInt32LE(n,at);
 u16(0,0x5a4d);u32(60,128);u32(128,0x4550);u16(132,0x14c);u16(134,3);
 u16(148,224);u16(150,0x2102);u16(152,0x10b);bytes[154]=majorLinker;
 u32(184,4096);u32(188,512);u32(208,16384);u32(212,1024);
 u32(244,16);
 // Export dir in .rdata (RVA 8192, file offset 1536)
 u32(248,8192);u32(252,200);
 // Import dir in .rdata (RVA 8192+384, file offset 1536+384)
 u32(256,8192+384);u32(260,80);
 // Resource dir in .rsrc (RVA 12288, file offset 2048)
 u32(264,12288);u32(268,2048);
 const secs=[
  [376,'.text',4096,1024,512,0x60000020],
  [416,'.rdata',8192,1536,512,0x40000040],
  [456,'.rsrc',12288,2048,2048,0x40000040],
 ];
 for(const [entry,name,rva,off,sz,flags] of secs){
  bytes.write(name,entry,'ascii');
  u32(entry+8,sz);u32(entry+12,rva);u32(entry+16,sz);u32(entry+20,off);u32(entry+36,flags);
 }
 bytes.set(encodeAdjectiveCode(adjectives),1024);
 // Export directory at offset 1536 (RVA 8192)
 const syms=['GetDLLVersion','GetFilmstrip','GetLoadInfo','GetSprite'];
 u32(1536+12,8192+112);u32(1536+16,1);u32(1536+20,4);u32(1536+24,4);
 u32(1536+28,8192+40);u32(1536+32,8192+56);u32(1536+36,8192+72);
 let strOff=112+dllName.length+1;
 bytes.write(dllName,1536+112,'ascii');
 syms.forEach((sym,i)=>{
  u32(1536+40+i*4,4096+4*i);
  u32(1536+56+i*4,8192+strOff);
  u16(1536+72+i*2,i);
  bytes.write(sym,1536+strOff,'ascii');
  strOff+=sym.length+1;
 });
 // Import directory at offset 1536+384 (RVA 8576)
 [exeName,crtName,'KERNEL32.dll'].forEach((imp,i)=>{
  const dOff=1536+384+i*20;
  u32(dOff+12,8192+strOff);u32(dOff+16,8192+80+i*4);
  bytes.write(imp,1536+strOff,'ascii');
  strOff+=imp.length+1;
 });
 // RTTI strings in .rdata
 for(const cls of rtti){
  const tag='.?AV'+cls+'@@';
  bytes.write(tag,1536+strOff,'ascii');
  strOff+=tag.length+1;
 }
 return replaceModuleResourceTree(bytes,entries);
}

test('community C++ SDK bowls resolve food and water templates with extracted adjectives while rejecting corrupted retail modules',()=>{
 const foodSeqs=[...[...'ABCDEF'].flatMap(s=>[['Grabbed'+s,21],['Dropped'+s,22],['Resting'+s,23],['Used'+s,24]]),['FrontA',25]];
 const waterSeqs=[['GrabbedA',21],['DroppedA',22],['RestingA',23],['UsedA',24],['FrontA',25]];
 const foodStrip=toyStrip(...foodSeqs),waterStrip=toyStrip(...waterSeqs),away=toyStrip(['AwayA',26]);
 const loadInfo=id=>{
  const b=Buffer.alloc(76);
  b.writeInt32LE(1,0);b.write('Sprite_BowlCustom',4,'latin1');
  b.writeInt32LE(id,68);b.writeInt32LE(3,72);
  return b;
 };
 const catFoodBowl=buildSdkModule({
  adjectives:[[2,5],[6,11],[7,2]],
  entries:[
   {kind:'FLH',name:'BOWLCUSTOM',language:1033,bytes:foodStrip.header},
   {kind:'FLM',name:'BOWLCUSTOM',language:1033,bytes:foodStrip.pixels},
   {kind:'FLH',name:'BOWLCUSTOM_AWAY',language:1033,bytes:away.header},
   {kind:'FLM',name:'BOWLCUSTOM_AWAY',language:1033,bytes:away.pixels},
   {kind:6,name:63,language:1033,bytes:encodeIdentityStringsBlock(new Map([[1001,'Clear Cat Food Bowl'],[1002,'BowlCustom']]))},
   {kind:10,name:1003,language:1033,bytes:loadInfo(14501)},
  ],
 });
 const foodInfo=inspectItemFile('Clear Cat Food Bowl.toy',catFoodBowl);
 assert.equal(foodInfo.templateId,'Toyz/Blue Dog Food Bowl.toy');
 assert.equal(foodInfo.source,'Petz 4');
 assert.deepEqual(foodInfo.adjectives,{color:11,material:2});

 const waterBowl=buildSdkModule({
  adjectives:[[2,5],[6,11],[7,14]],
  entries:[
   {kind:'FLH',name:'BOWLCUSTOM',language:1033,bytes:waterStrip.header},
   {kind:'FLM',name:'BOWLCUSTOM',language:1033,bytes:waterStrip.pixels},
   {kind:'FLH',name:'BOWLCUSTOM_AWAY',language:1033,bytes:away.header},
   {kind:'FLM',name:'BOWLCUSTOM_AWAY',language:1033,bytes:away.pixels},
   {kind:6,name:63,language:1033,bytes:encodeIdentityStringsBlock(new Map([[1001,'Clear Water Bowl'],[1002,'BowlCustom']]))},
   {kind:10,name:1003,language:1033,bytes:loadInfo(14502)},
  ],
 });
 const waterInfo=inspectItemFile('Clear Water Bowl.toy',waterBowl);
 assert.equal(waterInfo.templateId,'Toyz/Brown Water Bowl.toy');
 assert.deepEqual(waterInfo.adjectives,{color:11});

 // Retail MSVC6 linker + stock leaf RTTI without SHA-256 match must still be rejected.
 const stockLeafLoad=Buffer.alloc(76);
 stockLeafLoad.writeInt32LE(1,0);stockLeafLoad.write('Sprite_Bowl_D2',4,'latin1');
 stockLeafLoad.writeInt32LE(14503,68);stockLeafLoad.writeInt32LE(3,72);
 const fakeRetail=buildSdkModule({
  exeName:'Petz 5.exe',crtName:'MSVCRT.dll',majorLinker:6,
  rtti:['ToySprite','Sprite_Bowl','Sprite_Bowl_D2'],
  adjectives:[[2,5],[6,5],[7,1]],
  entries:[
   {kind:'SPR',name:'BOWL_D2',language:1033,bytes:foodStrip.sprite},
   {kind:'SPR',name:'BOWL_D2_AWAY',language:1033,bytes:away.sprite},
   {kind:6,name:63,language:1033,bytes:encodeIdentityStringsBlock(new Map([[1001,'Corrupted Bowl'],[1002,'Bowl_D2']]))},
   {kind:10,name:1003,language:1033,bytes:stockLeafLoad},
  ],
 });
 assert.throws(()=>inspectItemFile('Corrupted Bowl.toy',fakeRetail),refusal('program'));
});
