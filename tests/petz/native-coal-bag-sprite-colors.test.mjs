import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSpriteLoading} from '../../web/petz/native-sprite-loading.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {createNativeTextureSprite} from '../../web/petz/native-texture-sprite.js';
import {createNativeCoalBag} from '../../web/petz/native-coal-bag.js';
import {nativeCoalColor} from '../../web/petz/native-coal.js';
import {withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';

function fixture(t){
 const files=['BAGC_X1','BAGC_X1_AWAY'].map(name=>new URL(`../../resources/petz/toys/Coal Bag/sprites/${name}.spr`,import.meta.url));
 if(files.some(file=>!existsSync(file))){t.skip('Converted Coal Bag sprite resources are not present.');return;}
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeSpriteColorRemapStackBytes:n=>new Uint8Array(n)};
 const allocate=world.allocateNativePetConstruction,free=world.freeNativePetConstruction,loader=createNativeSpriteLoading(world),bitmaps=createNativeTextureBitmap(world),strips=[],films=[],actors=[];
 for(const file of files){
  const input=new Uint8Array(readFileSync(file)),v=new DataView(input.buffer,input.byteOffset,input.length),count=v.getUint32(0,true),base=4+count*4;
  const views=createNativeHeapRecordViews(heap,allocate(0x90));views.pointers.add(0x84);const shared=views.record(0,0x90);
  shared.field0=0;shared.field84=heap.pointerWords(allocate(count*4));shared.field88=shared.field8c=count;let offset=0;
  for(let i=0;i<count;i++){const sprite=loader.construct(allocate(40));loader.load(sprite,input.subarray(base+v.getUint32(4+i*4,true)));sprite.field14=offset;offset+=sprite.field1c;heap.writePointer(shared.field84,i*4,sprite);}
  strips.push(shared);
 }
 function bag(id){
  const raw=allocate(0x3c84),execution={field0:{},field3430:{field114:0},field3694:id},actor={execution};heap.bindView(actor,raw);heap.bytes(raw,0x3696,256).set(new TextEncoder().encode('Coal Bag\0'));
  for(const [index,key]of ['field3c24','field3c60'].entries()){const film=bitmaps.construct(allocate(0x150),null);film.fieldc=1;film.field148=strips[index];strips[index].field0++;execution[key]=film;films.push(film);}
  actors.push(actor);return actor;
 }
 const first=bag(120),peer=bag(121),dirty=[],api=createNativeCoalBag(world,(actor,_table,slot,value)=>{assert.equal(slot,0x4c);assert.equal(value,1);dirty.push(actor);});
 function frames(actor){
  const output=[];
  for(const key of ['field3c24','field3c60']){const film=actor.execution[key],shared=film.field148;
   for(let i=0;i<shared.field88;i++){const sprite=heap.readPointer(shared.field84,i*4),rows=heap.bytes(sprite.field18),rv=new DataView(rows.buffer,rows.byteOffset,rows.length),data=heap.bytes(sprite.field8),dv=new DataView(data.buffer,data.byteOffset,data.length),name=new TextDecoder().decode(heap.bytes(sprite.field10)).replace(/\0.*$/,'');
    for(let frame=0;frame<sprite.field1c;frame++){const at=frame*24,width=rv.getUint16(at+10,true),height=rv.getUint16(at+8,true),start=rv.getUint32(at+12,true),pixels=new Int16Array(width*height).fill(-1),bounds={};
     assert.equal(rv.getUint32(at+20,true),1);createNativeTextureSprite(world).bounds(shared,bounds,sprite.field14+frame);
     assert.equal(bounds.field8-bounds.field0,width);assert.equal(bounds.fieldc-bounds.field4,height);
     let cursor=start+4,index=0;const end=start+dv.getUint32(start,true);while(cursor<end){const header=data[cursor++],run=(header&127)||128;if(header&128)index+=run;else for(let n=0;n<run;n++)pixels[index++]=data[cursor++];}
     output.push({key,name,frame,width,height,pixels});
    }
   }
  }
  return output;
 }
 return{heap,world,api,first,peer,dirty,frames,close(){for(const film of films)bitmaps.destroy(film,1);for(const strip of strips){free(strip.field84);free(strip);}for(const actor of actors)free(heap.owner(actor));assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});}};
}

test('Coal Bag main and away frames recolor only their coal while cached peers retain their original pixels',t=>{
 const f=fixture(t);if(!f)return;
 try{
  const original=f.frames(f.first);assert.equal(original.length,16);
  for(const color of [1,6,13,17]){
   f.api.setColor(f.first,color);assert.equal(nativeCoalColor(f.first),color);const current=f.frames(f.first);
   for(let i=0;i<original.length;i++){const before=original[i],after=current[i];let changed=0;
    for(let at=0;at<before.pixels.length;at++)if(before.pixels[at]!==after.pixels[at]){
     const x=at%before.width,y=Math.floor(at/before.width);assert.ok(before.pixels[at]>=30&&before.pixels[at]<40);assert.equal(after.pixels[at],before.pixels[at]+10+color*10-30);
     if(before.key==='field3c24')assert.ok(x>=15&&x<39&&y<24,`${before.name}/${before.frame} changed bag fabric`);
     else if(before.frame===0)assert.ok(x>=118&&x<135&&y>=46&&y<54,'away frame changed the UI strip or bag fabric');
     else assert.ok(x>=9&&x<26&&y<8,`away ${before.frame} changed bag fabric`);
     changed++;
    }
    assert.ok(changed>0,`${before.key}/${before.name}/${before.frame} did not recolor its visible coal`);
   }
   assert.deepEqual(f.frames(f.peer),original);
  }
  f.api.setColor(f.peer,6);const peerColor=f.frames(f.peer);f.api.setColor(f.first,2);
  assert.deepEqual(f.frames(f.first),original);assert.deepEqual(f.frames(f.peer),peerColor);assert.equal(f.dirty.length,6);
 }finally{f.close();}
});

test('Coal Bag restores both loaded sprite films using saved identity before its contained host is initialized',t=>{
 const f=fixture(t);if(!f)return;
 try{
  f.world.global6658d0={};let readKey;
  f.world.readNativeCoalOption=(_options,key,value)=>{readKey=key;new DataView(value.buffer,value.byteOffset,value.length).setInt32(0,13,true);};
  f.first.execution.field3694=400;f.first.execution.field3430={get field114(){assert.fail('properties must not enumerate the uninitialized host');}};
  withNativeSavedToyReadIdentity(f.first,{name:'Coal Bag',id:120},()=>f.api.properties(f.first,0));
  assert.equal(readKey,"Coal Bag 120's Coal Color");assert.equal(nativeCoalColor(f.first),13);assert.deepEqual(f.dirty,[]);
  f.api.setColor(f.peer,13);assert.deepEqual(f.frames(f.first),f.frames(f.peer));
 }finally{f.close();}
});
