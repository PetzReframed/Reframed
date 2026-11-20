//Standalone food inputs: real manifest/hash/header/LNZ/texture readers, tiny
//authored binary fixtures; no asset tree, image codec, world or RNG creation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as bundle from '../../web/oddballz/bundle.js';
const sha=b=>createHash('sha256').update(b).digest('hex'),text=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
const domain=pattern=>error=>error?.name==='Error'&&pattern.test(error.message);
const identity=(type,name,path,module='common/base')=>({module,type,name,path});
function fixture(){
 const files={},blobs=new Map(),requests=[],rgb=new Uint8Array(768),colours={index:i=>i,lookup:new Uint8Array(32768)};
 for(let i=0;i<256;i++)rgb.fill(i,3*i,3*i+3);
 const manifest={format:'oddballz-bundle-v1',files,eggs:[],playpens:[],foods:[
  {type:9,model:'GRUB1',sound:'GR_SND',textures:['HAIR10']},{type:10,model:'GRUB2',sound:'GR_SND',textures:['HAIR10']},
  {type:11,model:'GRUB3',sound:'GR_SND',textures:['HAIR10']},{type:12,model:'EYE',sound:'EY_SND',textures:['ANT4']},
  {type:13,model:'EYE',sound:'EY_SND',textures:['ANT4']}]};
 function put(name,raw,source,padded=false,more={}){
  const data=padded?new Uint8Array(Math.ceil(raw.length/512)*512):raw.slice();if(padded)data.set(raw);
  const digest=sha(data);files[name]={size:data.length,sha256:digest,file:digest+'.bin',...more};
  if(source)Object.assign(files[name],{source,resource:{size:raw.length,sha256:sha(raw)}});
  blobs.set(digest+'.bin',data);return data;
 }
 const h=new Uint8Array(3838),v=new DataView(h.buffer);
 for(const [at,value]of [[0,3830],[2,14],[4,11],[6,1],[8,2],[28,20],[1428,2],[1430,1],[1432,2]])v.setUint16(at,value,true);
 v.setUint32(3830,7,true);v.setUint32(3834,7,true);
 put('food/header',h,identity('BHD','GRUB','animations/GRUB.bhd'));
 put('food/scripts',text('script bytes'),identity('SCP','GRUB','scripts/GRUB.scp'));
 const a=text('first'),b=text('second');put('food/animations',Uint8Array.from([...a,...b]),null,false,{parts:[a,b].map((data,n)=>({size:data.length,sha256:sha(data),source:identity('BDT','GRUB'+n,`animations/GRUB${n}.bdt`)}))});
 for(const name of ['GRUB1','GRUB2','GRUB3','EYE']){
  const stem=name==='EYE'?'ANT4':'HAIR10',sound=name==='EYE'?'ey_snd':'gr_snd';
  put('food/lnz/'+name,text(`[256 Ball Color]\n9\n\n[Default Factors]\n80,20,10,2,0\n\n[Sounds]\n\\ptzfiles\\grub\\${sound}.txt\n[Texture List]\n\\art\\textures\\${stem}.bmp 1\n\n`),identity('LNZ',name,`lnz/${name}.lnz`),true);
 }
 for(const name of ['GR_SND','EY_SND'])put('food/sounds/'+name,text(name+'\r\n'),identity('TXT',name,`text/${name}.txt`),true);
 put('food/default_sounds',text('Sounds root path=Sounds\r\none\r\n\r\n'),identity('TXT','ODDSND','text/ODDSND.txt'),true);
 put('food/states',text(['\x80',...Array.from({length:12},(_,i)=>'state'+(i+1))].join('\0')+'\0\0'),identity('STBL',2000,'state names/2000.json','program'),true);
 put('food/behavior_states',text(['\x80',...Array.from({length:6},(_,i)=>'behavior'+(i+1))].join('\0')+'\0\0'),identity('STBL',4000,'state names/4000.json','program'),true);
 const bmp=new Uint8Array(1078+8192),bv=new DataView(bmp.buffer);bmp.set([66,77]);
 for(const [at,value]of [[2,bmp.length],[10,1078],[14,40],[18,128],[22,64]])bv.setUint32(at,value,true);
 bv.setUint16(26,1,true);bv.setUint16(28,8,true);for(let i=0;i<256;i++)bmp.set([i,i,i,0],54+4*i);bmp.fill(17,1078);
 for(const stem of ['HAIR10','ANT4'])put('textures/'+stem+'.bmp',bmp,null,false,{picture:{size:bmp.length,sha256:sha(bmp)}});
 const open=()=>bundle.openOddballzBundle({unpack:async raw=>raw,fetch:async url=>{
  const name=url.slice(bundle.ODDBALLZ_BUNDLE_ROUTE.length);requests.push(name);
  if(name==='manifest.json')return{ok:true,status:200,json:async()=>manifest};
  const data=blobs.get(name);return{ok:!!data,status:data?200:404,arrayBuffer:async()=>data.slice().buffer};
 }});
 return{manifest,blobs,put,requests,rgb,colours,open,load:async()=>bundle.loadOddballzFood(await open(),{rgb,colours})};
}

test('standalone food loader reads five native types with independent EYE models and shared verified inputs',async()=>{
 const f=fixture(),food=await f.load();assert.deepEqual([...food.foods.keys()],[9,10,11,12,13]);
 assert.equal(food.header.balls,1);assert.equal(food.header.animations.length,2);
 assert.deepEqual(food.animations(0),text('first'));assert.deepEqual(food.animations(1),text('second'));assert.throws(()=>food.animations(2),/animation/i);
 assert.equal(food.stateNames.length,13);assert.equal(food.stateNames[0],'€');
 assert.deepEqual(food.behaviorStateNames,['€','behavior1','behavior2','behavior3','behavior4','behavior5','behavior6']);
 const grub=food.foods.get(9),eye=food.foods.get(12),other=food.foods.get(13);
 assert.equal(grub.model.colours[0],7);assert.deepEqual(Array.from(grub.model.defaultFactors[0]),[80,20,10,2,0]);
 assert.equal(grub.model.scale,100,'food must not inherit creature MASTER');assert.equal(grub.model.keyBalls.head,-1);
 assert.deepEqual(grub.scripts,text('script bytes'));assert.deepEqual(grub.sounds,text('GR_SND\r\n'));
 assert.equal(eye.textures(0).length,8192);assert.equal(eye.textures(0)[0],17);assert.equal(eye.textures(1),null);
 assert.notEqual(eye.model,other.model);eye.model.defaultFactors[0][0]=1;assert.equal(other.model.defaultFactors[0][0],80);
 const eyeRow=f.manifest.files['food/lnz/EYE'];assert.equal(f.requests.filter(r=>r===eyeRow.file).length,1);
});

test('the two food eyes decode their shared source once and keep independent model settings',async t=>{
 const f=fixture(),key='food/lnz/EYE',record=f.manifest.files[key];
 const original=f.blobs.get(record.file).subarray(0,record.resource.size);
 const marker=0xfc;
 f.put(key,Uint8Array.of(59,marker,10,...original),record.source,true);
 const fromCharCode=String.fromCharCode;let decodes=0;
 t.mock.method(String,'fromCharCode',function(...codes){
  if(codes.includes(marker))decodes++;
  return fromCharCode(...codes);
 });
 const {foods}=await f.load(),left=foods.get(12).model,right=foods.get(13).model;
 left.defaultFactors[0][0]=19;
 assert.equal(right.defaultFactors[0][0],80);
 assert.equal(decodes,1);
});

test('old bundle stays valid and missing foods fail only when explicitly requested',async()=>{
 const f=fixture();delete f.manifest.foods;const opened=await f.open();assert.equal(opened.manifest,f.manifest);
 assert.equal(f.requests.length,1);await assert.rejects(()=>bundle.loadOddballzFood(opened,{rgb:f.rgb,colours:f.colours}),domain(/food/i));assert.equal(f.requests.length,1);
});

test('food resource checks reject transport changes and nonzero resource padding',async()=>{
 for(const padding of [false,true]){
  const f=fixture(),row=f.manifest.files['food/lnz/EYE'],data=f.blobs.get(row.file).slice();
  data[padding?data.length-1:0]^=1;
  if(padding){const hash=sha(data);f.blobs.set(hash+'.bin',data);Object.assign(row,{sha256:hash,file:hash+'.bin'});}else f.blobs.set(row.file,data);
  await assert.rejects(f.load,domain(/not.*(file|resource)|padding/i));
 }
});

test('food animation checks make bounded progress together and preserve the six retail clip positions',async t=>{
 const f=fixture(),count=6,clips=Array.from({length:count},(_,i)=>Uint8Array.of(40+i,70+i));
 const headerRow=f.manifest.files['food/header'],header=new Uint8Array(3830+4*count);
 header.set(f.blobs.get(headerRow.file));
 const view=new DataView(header.buffer);
 view.setUint16(8,count,true);view.setUint16(1428,count,true);
 for(let i=0;i<count;i++)view.setUint16(1430+2*i,i+1,true);
 f.put('food/header',header,headerRow.source);
 f.put('food/animations',Uint8Array.from(clips.flatMap(bytes=>[...bytes])),null,false,{parts:clips.map((bytes,i)=>({
  size:bytes.length,sha256:sha(bytes),source:identity('BDT','GRUB'+i,'animations/GRUB'+i+'.bdt')
 }))});
 const api=await f.open(),read=api.file;let packed;
 api.file=async name=>{const bytes=await read(name);if(name==='food/animations')packed=bytes;return bytes;};
 const subtle=globalThis.crypto.subtle,digest=subtle.digest.bind(subtle);
 let active=0,peak=0;
 t.mock.method(subtle,'digest',async(algorithm,bytes)=>{
  if(bytes.buffer!==packed?.buffer)return digest(algorithm,bytes);
  active++;peak=Math.max(peak,active);
  try{await new Promise(resolve=>setImmediate(resolve));return await digest(algorithm,bytes);}finally{active--;}
 });
 const food=await bundle.loadOddballzFood(api,f);
 assert.equal(peak,4);
 for(let i=0;i<count;i++)assert.deepEqual(food.animations(i),clips[i]);
});

test('food provenance and part order are checked independently of enclosing blob hashes',async()=>{
 for(const kind of ['identity','order','hash']){
  const f=fixture();if(kind==='identity')f.manifest.files['food/scripts'].source.type='TXT';
  else if(kind==='order')f.manifest.files['food/animations'].parts.reverse();
  else f.manifest.files['food/animations'].parts[0].sha256='0'.repeat(64);
  await assert.rejects(f.load,domain(/source|identity|resource|animation/i));
 }
});

test('food header count, catalog mapping and state-name count cannot silently mismatch',async()=>{
 for(const kind of ['header','catalog','states']){
  const f=fixture();
  if(kind==='header'){
   const row=f.manifest.files['food/header'],raw=f.blobs.get(row.file).slice(),v=new DataView(raw.buffer);v.setUint16(1428,1,true);v.setUint16(1430,2,true);f.put('food/header',raw,row.source);
  }else if(kind==='catalog')f.manifest.foods[4].model='GRUB1';
  else f.put('food/states',text('one\0\0'),identity('STBL',2000,'state names/2000.json','program'),true);
  await assert.rejects(f.load,domain(/food|animation|state|catalog/i));
 }
});

test('secondary food behavior state names require their own verified resource and exact seven-name table',async()=>{
 for(const kind of ['missing','identity','hash','padding','count','closing','trailing']){
  const f=fixture(),key='food/behavior_states',row=f.manifest.files[key];
  if(kind==='missing')delete f.manifest.files[key];
  else if(kind==='identity')row.source.name=2000;
  else if(kind==='hash')row.resource.sha256='0'.repeat(64);
  else if(kind==='padding'){
   const data=f.blobs.get(row.file).slice();data[data.length-1]=1;const hash=sha(data);
   f.blobs.set(hash+'.bin',data);Object.assign(row,{sha256:hash,file:hash+'.bin'});
  }else{
   const names=Array.from({length:kind==='count'?6:7},(_,i)=>'behavior'+i).join('\0');
   f.put(key,text(names+(kind==='closing'?'\0':kind==='trailing'?'\0\0extra':'\0\0')),row.source,true);
  }
  await assert.rejects(f.load,domain(/food|state|resource/i),kind);
 }
});

test('optional named physical owners receive the verified original ODDSND table without its padding',async()=>{
 const f=fixture(),food=await f.load();
 assert.deepEqual(food.defaultSounds,text('Sounds root path=Sounds\r\none\r\n\r\n'));
 const row=f.manifest.files['food/default_sounds'];assert.equal(row.size,512);assert.equal(f.requests.filter(name=>name===row.file).length,1);
 //This is inherited1130:030e input, separate from both food-specific tables.
 assert.deepEqual(food.foods.get(9).sounds,text('GR_SND\r\n'));assert.deepEqual(food.foods.get(12).sounds,text('EY_SND\r\n'));
});

test('older food-only bundles omit defaultSounds without fetching or inventing a table',async()=>{
 const f=fixture(),file=f.manifest.files['food/default_sounds'].file;delete f.manifest.files['food/default_sounds'];
 const food=await f.load();assert.equal(food.defaultSounds,undefined);assert.equal(f.requests.includes(file),false);
 assert.equal(food.foods.size,5);assert.equal(food.stateNames.length,13);
});

test('new food bundles use the same common ODDSND record as the shelf',async()=>{
 const f=fixture(),files=f.manifest.files;files['common/default_sounds']=files['food/default_sounds'];delete files['food/default_sounds'];
 assert.deepEqual((await f.load()).defaultSounds,text('Sounds root path=Sounds\r\none\r\n\r\n'));
});

test('a present default-sound record cannot silently disappear on invalid provenance or record hashes',async()=>{
 for(const kind of ['null','type','name','module','path','hash','size']){
  const f=fixture(),row=f.manifest.files['food/default_sounds'];
  if(kind==='null')f.manifest.files['food/default_sounds']=null;
  else if(kind==='type')row.source.type='LNZ';
  else if(kind==='name')row.source.name='GR_SND';
  else if(kind==='module')row.source.module='program';
  else if(kind==='path')row.source.path='text/GR_SND.txt';
  else if(kind==='hash')row.resource.sha256='0'.repeat(64);
  else row.resource.size=row.size+1;
  //The outer manifest validator rejects null entries and resource spans
  //larger than their container. It leaves source identity and content hashes
  //to the food resource reader; all-zero hashes are structurally valid.
  const manifestFailure=kind==='null'||kind==='size';
  await assert.rejects(f.load,domain(manifestFailure?/bundle manifest is not valid/i:/food|resource|source/i),kind);
  if(manifestFailure)assert.equal(f.requests.length,1);
 }
});

test('optional default-sound transport bytes and zero padding remain fully verified',async()=>{
 for(const padding of [false,true]){
  const f=fixture(),row=f.manifest.files['food/default_sounds'],bytes=f.blobs.get(row.file).slice();bytes[padding?bytes.length-1:0]^=1;
  if(padding){const hash=sha(bytes);f.blobs.set(hash+'.bin',bytes);Object.assign(row,{sha256:hash,file:hash+'.bin'});}
  else f.blobs.set(row.file,bytes);
  await assert.rejects(f.load,domain(/file|resource|padding/i));
 }
});
