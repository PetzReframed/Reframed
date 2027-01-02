import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createEditorTemplates} from '../src/editor-templates.js';
import {breedPortrait} from '../src/editor-assets.js';
import {rebuildNativeApplicationJxl,writeNativeApplicationJxl} from '../../web/shared/browser-packet-form.js';

const hash=data=>createHash('sha256').update(data).digest('hex');
const json=data=>new TextEncoder().encode(JSON.stringify(data));
function installed(){
 const blobs=new Map(),requests=[],manifest={format:'petz-native-application-v2',modules:{},entries:[],bytes:{files:[]}};
 function packet(data,extension='.bin'){
  const sha256=hash(data),file=sha256+extension;
  blobs.set(file,data);
  return {file,size:data.length,sha256};
 }
 function plain(name,data){
  const file={name,...packet(data)};
  manifest.bytes.files.push(file);
  return file;
 }
 const options={
  async fetchImpl(path,init){
   assert.equal(init.mode,'same-origin');
   assert.equal(init.redirect,'error');
   assert.ok(path.startsWith('/api/native-application/'));
   const file=path.slice('/api/native-application/'.length);
   requests.push(file);
   if(file==='manifest.json')return Response.json(manifest);
   assert.ok(blobs.has(file),'Only installed packets may be requested');
   return new Response(blobs.get(file));
  },
  rebuildNativeApplicationJxl
 };
 return {options,manifest,packet,plain,requests,blobs};
}

test('stock templates keep their installation IDs and use the hosted species filenames',async()=>{
 const {options,manifest,plain,requests}=installed();
 const cases=[['cat','Catz/Calico.cat','Calico.cat'],['dog','Dogz/Mutt.dog','Mutt.dog'],
  ['bunny','Catz/Bunny.cat','Bunny.bunny'],['pig','Dogz/Pig.dog','Pig.pig'],
  ['clothes','Clothes/Shirt.clo','Shirt.clo'],['toy','Toyz/Tennis Ball.toy','Tennis Ball.toy']];
 const bytes=Uint8Array.of(77,90,3),file=plain('Toyz',bytes);
 for(const [,id] of cases)manifest.modules[id]=[file.name,0,bytes.length,file.sha256];
 for(const id of ['Area/Room.env','Toyz/../Other.toy','Catz/Other.dog','Toyz/Part/Other.toy','Misc/Other.toy'])manifest.modules[id]=manifest.modules[cases[0][1]];
 const {templates,template}=await createEditorTemplates(options);
 for(const [kind,id,name] of cases)assert.deepEqual(templates(kind),[{id,name}]);
 await assert.rejects(template('dog','Dogz/Pig.dog'),/Unknown installed template/);
 await assert.rejects(template('toy','Toyz/../Other.toy'),/Unknown installed template/);
 assert.deepEqual(requests,['manifest.json']);
 assert.deepEqual(await template('pig','Dogz/Pig.dog'),bytes);
});

test('grouped modules are independent copies rebuilt once with the application reader',async()=>{
 const {options,manifest,packet,requests}=installed();
 const data=Uint8Array.of(77,90,5,6,77,90,8),packed=new Uint8Array(12).fill(19);
 const form=writeNativeApplicationJxl(data,[{offset:2,length:2,package:packed}]);
 const jxl=packet(form);
 manifest.bytes.files.push({name:'Toyz',size:data.length,sha256:hash(data),jxl});
 manifest.modules['Toyz/A.toy']=['Toyz',0,4,hash(data.slice(0,4))];
 manifest.modules['Toyz/B.toy']=['Toyz',4,3,hash(data.slice(4))];
 let calls=0;
 options.pictureKeeper={unpack(bytes){calls++;assert.deepEqual(bytes,packed);return data.slice(2,4);}};
 const {template}=await createEditorTemplates(options);
 (await template('toy','Toyz/A.toy')).fill(0);
 assert.deepEqual(await template('toy','Toyz/A.toy'),data.slice(0,4));
 assert.deepEqual(await template('toy','Toyz/B.toy'),data.slice(4));
 assert.equal(calls,1);
 assert.deepEqual(requests,['manifest.json',jxl.file]);
});

test('template reads reject untrusted filenames, invalid ranges and corrupt packets, reconstructions or modules',async()=>{
 for(const fault of ['filename','offset','size','packet','rebuild','module']){
  const {options,manifest,packet,blobs,requests}=installed();
  const data=Uint8Array.of(10,20),jxl=packet(writeNativeApplicationJxl(data,[{offset:0,length:2,package:new Uint8Array(12)}]));
  manifest.bytes.files.push({name:'Clothes',size:data.length,sha256:hash(data),jxl});
  const id='Clothes/Boots.clo';
  manifest.modules[id]=['Clothes',fault==='offset'?1:0,2,fault==='module'?'0'.repeat(64):hash(data)];
  if(fault==='filename')jxl.file='../other';
  if(fault==='size')jxl.size++;
  if(fault==='packet')blobs.get(jxl.file)[0]^=1;
  options.pictureKeeper={unpack(){assert.ok(['rebuild','module'].includes(fault));return fault==='rebuild'?data.slice().reverse():data;}};
  const {template}=await createEditorTemplates(options);
  await assert.rejects(template('clothes',id),/Invalid installed asset|Installed asset (size|checksum) mismatch/);
  if(['filename','offset'].includes(fault))assert.deepEqual(requests,['manifest.json']);
 }
});

test('palette uses the verified PALETTE bitmap range and returns a fresh BGR0 color table',async()=>{
 const {options,manifest,packet,plain,requests}=installed();
 const bmp=new Uint8Array(1082),v=new DataView(bmp.buffer);
 bmp.set([66,77]);v.setUint32(10,1078,true);v.setUint32(14,40,true);v.setUint16(26,1,true);v.setUint16(28,8,true);
 bmp.set([4,8,16,0],54);
 const bytes=plain('@palette',Uint8Array.of(9,...bmp,7));
 const resource={kind:'BMP',name:'PALETTE',size:bmp.length,sha256:hash(bmp),encoded:{$nativeBytes:['@palette',1,bmp.length,1]}};
 const entry=packet(json({format:'petz-native-palette-v1',resources:[resource]}),'.json');
 manifest.entries.push({key:'palette',...entry});
 const {palette}=await createEditorTemplates(options);
 (await palette()).fill(0);
 assert.deepEqual(await palette(),bmp.slice(54,1078));
 assert.deepEqual(requests,['manifest.json',entry.file,bytes.file]);
});

test('horse templates load lazily from shipped Horsez breeds and stay silent on startup',async()=>{
 const {options,manifest}=installed();
 const horseRequests=[];
 const baseFetch=options.fetchImpl;
 options.fetchImpl=async(path,init)=>{
  if(path==='/api/petz/horsez/breeds.json'){
   horseRequests.push(path);
   return Response.json({format:'reframed-horsez-breeds-v1',files:[]});
  }
  return baseFetch(path,init);
 };
 const {templates,template}=await createEditorTemplates(options);
 assert.deepEqual(horseRequests,[]);
 assert.deepEqual(await templates('horse'),[]);
 assert.deepEqual(horseRequests,['/api/petz/horsez/breeds.json']);
 await assert.rejects(template('horse','Horsez/Missing.horse'),/Unknown installed template/);
 assert.equal(manifest.format,'petz-native-application-v2');
});

test('breedPortrait falls back to the single non-texture BMP for renamed horse modules',()=>{
 const lnz=new TextEncoder().encode('[Texture List]\n\\art\\textures\\MBaySleek.bmp 1 256 256\n\\art\\textures\\MBayMane.bmp 1 256 256\n');
 const rows=[
  {type:'LNZ',name:'TB',offset:0,size:lnz.length},
  {type:'BMP',name:'TABBY',offset:lnz.length,size:1},
  {type:'BMP',name:'MBAYSLEEK',offset:lnz.length,size:1},
  {type:'BMP',name:'MBAYMANE',offset:lnz.length,size:1},
 ];
 const strings=new Map([[1000,'Mustang'],[1001,'Mustang']]);
 assert.equal(breedPortrait(rows,strings,lnz).name,'TABBY');
 const exactStrings=new Map([[1000,'Tabby'],[1001,'Mustang']]);
 assert.equal(breedPortrait(rows,exactStrings,lnz).name,'TABBY');
});
