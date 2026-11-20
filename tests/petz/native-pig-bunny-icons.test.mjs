// Pig and bunny icons (port addition; web/petz/native-pig-bunny-icons.js): port-drawn bitmap
// 1050 and icon sprites stand in for Petz 4's star in the Pig.dog and Bunny.cat modules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_PIG_BUNNY_ICONS} from '../../web/petz/native-pig-bunny-icons.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules,retainNativeResourceModule} from '../../web/petz/native-texture-resources.js';

const PIG='be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8',BUNNY='8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a';
// The sprite layout of the cat and dog icon sprites: two frames (NormA, PushA), 18 rows of 19 literal pixels.
function frames(bytes){const out=[];let at=12;while(at<bytes.length){const n=bytes[at],name=String.fromCharCode(...bytes.subarray(at+1,at+1+n));at+=1+n;
 const size=new DataView(bytes.buffer,bytes.byteOffset+at+0x21,4).getUint32(0,true),data=bytes.subarray(at+0x29,at+0x29+size-4);at+=0x29+size-4;
 const rows=[];for(let y=0;y<18;y++){assert.equal(data[y*20],19);rows.push([...data.subarray(y*20+1,y*20+20)]);}out.push({name,rows});}return out;}

test('each module gets a 16x16 4-bit silhouette and F/M icon sprites in the species icon layout',()=>{
 assert.deepEqual([...NATIVE_PIG_BUNNY_ICONS[PIG].keys()],['2:1050','SPR:ADPTICON_PGF','SPR:ADPTICON_PGM','SPR:CASEICON_PGF','SPR:CASEICON_PGM']);
 assert.deepEqual([...NATIVE_PIG_BUNNY_ICONS[BUNNY].keys()],['2:1050','SPR:ADPTICON_NEWBREEDF','SPR:ADPTICON_NEWBREEDM','SPR:CASEICON_NEWBREEDF','SPR:CASEICON_NEWBREEDM']);
 for(const icons of Object.values(NATIVE_PIG_BUNNY_ICONS)){
  const dib=icons.get('2:1050'),v=new DataView(dib.buffer);
  assert.deepEqual([v.getUint32(0,true),v.getInt32(4,true),v.getInt32(8,true),v.getUint16(14,true),dib.length],[40,16,16,4,232]);
  for(const [key,bytes] of icons){if(!key.startsWith('SPR:'))continue;
   const female=key.endsWith('F'),[normal,pushed]=frames(bytes),colors=new Set(normal.rows.flat());
   assert.deepEqual([normal.name,pushed.name],['NormA','PushA']);
   assert.deepEqual([...colors].sort((a,b)=>a-b),[female?70:140,female?140:152]);
  }
 }
 assert.notDeepEqual(NATIVE_PIG_BUNNY_ICONS[PIG].get('2:1050'),NATIVE_PIG_BUNNY_ICONS[BUNNY].get('2:1050'));
});

test('the registry answers the port icons for Pig.dog and Bunny.cat only, over later original rows',()=>{
 const registry=createNativeResourceModuleRegistry(),{findResource,loadResource,lockResource,freeResource}=registry.hostServices;
 const star={type:'SPR',name:'ADPTICON_PGF',offset:100,size:826,sha256:'a'.repeat(64),language:'1033',conversion:null};
 const [pig]=registerNativeResourceModules(registry,[{module:{container:'Dogz/Pig.dog',size:10,sha256:PIG},resources:[]}]);retainNativeResourceModule(registry,pig);
 registerNativeResourceModules(registry,[{module:{container:'Dogz/Pig.dog',size:10,sha256:PIG},resources:[{metadata:star,bytes:new Uint8Array(826)}]}]);
 const row=findResource(pig,'AdptIcon_pgF','SPR'),lease=loadResource(pig,row);
 assert.equal(row.port,true);assert.deepEqual(lockResource(lease),NATIVE_PIG_BUNNY_ICONS[PIG].get('SPR:ADPTICON_PGF'));freeResource(lease);
 assert.equal(findResource(pig,1050,2).port,true);
 const [tabby]=registerNativeResourceModules(registry,[{module:{container:'Catz/Tabby.cat',size:10,sha256:'0'.repeat(64)},resources:[]}]);retainNativeResourceModule(registry,tabby);
 assert.equal(findResource(tabby,1050,2),null);
});

test('button silhouettes retain the small glyph and stay inside the cell when pressed',()=>{
 for(const icons of Object.values(NATIVE_PIG_BUNNY_ICONS)){
  const dib=icons.get('2:1050'),key=[...icons.keys()].find(key=>key.startsWith('SPR:')&&key.endsWith('F')),[normal,pushed]=frames(icons.get(key));
  const small=(x,y)=>((dib[104+(15-y)*8+(x>>1)]>>(x&1?0:4))&15)===0;
  for(let y=0;y<18;y++)for(let x=0;x<19;x++){
   assert.equal(normal.rows[y][x]===70,x>=1&&x<17&&y>=1&&y<17&&small(x-1,y-1));
   assert.equal(pushed.rows[y][x]===72,x>0&&y>0&&normal.rows[y-1][x-1]===70);
   if(x===0||y===0||x===18||y===17){assert.notEqual(normal.rows[y][x],70);assert.notEqual(pushed.rows[y][x],72);}
  }
 }
});
