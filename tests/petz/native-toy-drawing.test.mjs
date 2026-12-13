import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeWorldFrameActorDrawing} from '../../web/petz/native-world-frame-actor-drawing.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeToyDrawing} from '../../web/petz/native-toy-drawing.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE} from '../../web/petz/native-texture-ownership.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';

import {createNativePetPalettes} from '../../web/petz/native-pet-palettes.js';
function fixture(kind='star'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const actor=kind==='star'?createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c7c),kind,NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Rubber Star Ball.toy')):createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind);
 return{heap,world,actor,s:actor.execution,api:createNativeToyDrawing(world)};
}
const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});

test('Alpo null Filmstrip skips drawing; current signed WORD, clipping identity and color253 are preserved',()=>{
 const f=fixture(),clip={},bounds={},destination={};
 f.api.drawAlpo(f.actor,clip,bounds,destination,123);
 const film={fieldc:1,field112:-1};f.s.field3c24=film;
 f.world.drawNativeBitmap=(...args)=>{assert.deepEqual(args,[film,-1,destination,bounds,clip,253]);f.s.field3c24=null;return 31;};
 assert.equal(f.api.invoke(f.actor,f.s.field0,0x74,clip,bounds,destination,255),31);
 assert.equal(f.s.field3c24,null);
});

test('a toy uses its assigned palette for an indexed draw and restores the game table',()=>{
 const f=fixture(),{world,heap}=f,items=new Map([['toyz/rubber star ball.toy','Blue']]);
 const game=world.global662cd8=new Uint8Array(1024),table=new Uint8Array(1024);table[28]=84;
 world.nativePetPalettes=createNativePetPalettes({world,heap,items:()=>items,palette:key=>key==='Blue'?table:null});
 heap.bytes(f.actor,0x3896,260).set(new TextEncoder().encode('\\Resource\\Toyz\\Rubber Star Ball.toy\0'));
 const field18=new Uint8Array(24),pixels=new Uint8Array(48);
 field18[8]=1;field18[10]=1;field18[20]=1;
 const sprite={field14:0,field1c:1,field18,field8:Uint8Array.of(6,0,0,0,1,7)};
 f.s.field3c24={fieldc:1,field112:0,field148:{field84:[sprite],field88:1}};
 Object.assign(world,{getNativeTextureOrigin:(_,out)=>Object.assign(out,{field0:0,field4:0}),
  getNativeTextureRectangle:(_,out)=>Object.assign(out,rect(0,0,4,4)),getNativeTextureStride:()=>12,
  getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{},
  castNativeTextureSpriteSurface:surface=>surface,getPaletteEntries:()=>0,global6626a8:null,
  getNativeBitmapDibPalette:()=>world.global662cd8});
 const draw=()=>{const bounds=rect(1,1,2,2);pixels.fill(9);f.api.drawAlpo(f.actor,bounds,bounds,{},0);return pixels[27];};
 assert.equal(draw(),84);assert.equal(world.global662cd8,game);
 heap.bytes(f.actor,0x3896,260).fill(0);assert.equal(draw(),84);
 world.nativeHexOptions={enablePaletteSwaps:false};assert.equal(draw(),0);
 world.nativeHexOptions.enablePaletteSwaps=true;
 const lookup=new Uint8Array(4096);lookup[0x123]=7;
 world.getNativeBitmapPaletteLookup=()=>lookup;
 sprite.field8=Uint8Array.of(8,0,0,0,1,16,32,48);
 field18[20]=2;assert.equal(draw(),84);
 field18[20]=3;sprite.field8[4]=65;assert.equal(draw(),34);
 sprite.field8[4]=129;assert.equal(draw(),59);
 items.clear();assert.equal(draw(),13);assert.equal(world.global662cd8,game);
});

test('Star reaches actual indexed Filmstrip pixels through the shared texture owner',()=>{
 const f=fixture(),pixels=new Uint8Array(32).fill(0xee);let locks=0;
 Object.assign(f.world,{getShlGlobals:()=>null,globalLock:handle=>{locks++;return handle.bytes;},globalUnlock:()=>{}});
 const surface=createNativeTextureStorage(new Uint8Array(0x144)),memory=createNativeRawMemory(f.world).construct({},null);
 Object.assign(surface,{field0:NATIVE_TEXTURE_VTABLE,field8:0,fieldc:6,field10:4,field14:8,field138:0,field13c:-1,field140:-1});
 memory.field18={bytes:pixels};memory.field8=pixels.length;surface.field134={field134:memory};
 f.s.field3c24={fieldc:2,field112:0,field11c:{field20:1,field8:8,field0:2,field4:3,fieldc:Uint8Array.of(1,2,3,4,5,6)}};
 const bounds=rect(1,0,4,2);f.api.invoke(f.actor,f.s.field0,0x74,bounds,bounds,surface,0);
 assert.deepEqual([...pixels.subarray(25,28)],[1,2,3]);assert.deepEqual([...pixels.subarray(17,20)],[4,5,6]);
 assert.equal(pixels[24],0xee);assert.equal(pixels[28],0xee);assert.equal(locks,1);
});

test('Alpo filmstrip dispatch reuses the texture renderer across actors and observes live nested drawing',async()=>{
 const url=new URL('../../web/petz/native-toy-drawing.js',import.meta.url);
 const source=readFileSync(url,'utf8').replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,q,path)=>'from '+JSON.stringify(new URL(path,url).href))
  .replace('import {createNativeTextureDrawing}','import {createNativeTextureDrawing as makeTextureDrawing}')
  .replace('import {createNativePetDrawing}','import {createNativePetDrawing as makePetDrawing}');
 const traced=source+'\nexport const built=[],petRenderers=[];function createNativeTextureDrawing(world){built.push(world);return makeTextureDrawing(world);}'
  +'\nfunction createNativePetDrawing(world){petRenderers.push(world);return makePetDrawing(world);}';
 const {createNativeToyDrawing:toys,built,petRenderers}=await import('data:text/javascript;base64,'+Buffer.from(traced).toString('base64'));
 const f=fixture(),other=fixture(),bounds=rect(0,0,1,1),surface={},events=[];
 const draw=(w,actor)=>toys(w).invoke(actor,f.s.field0,0x74,bounds,bounds,surface,0);
 draw(f.world,f.actor);assert.deepEqual(built,[]);
 const next={execution:{field3c24:{fieldc:1,field112:2}}};
 f.s.field3c24={fieldc:1,field112:1};other.s.field3c24={fieldc:1,field112:3};
 f.world.drawNativeBitmap=function(_film,frame){assert.equal(this,f.world);events.push(frame);
  f.world.drawNativeBitmap=(_film,i)=>events.push(i);draw(f.world,next);};
 other.world.drawNativeBitmap=(_film,i)=>events.push(i);
 draw(f.world,f.actor);draw(other.world,other.actor);draw(f.world,next);
 assert.deepEqual(events,[1,2,3,2]);
 assert.equal(built.length,2);assert.equal(built[0],f.world);assert.equal(built[1],other.world);
 assert.equal(petRenderers.length,0,'the filmstrip virtual draws without constructing a pet renderer');
});

test('Milk and Bone use actual ScriptSprite BallState without reading Pet-only fields',()=>{
 for(const kind of ['milk','bone']){
  const f=fixture(kind),clip={},bounds={},surface={},ballz={};f.s.field3080=ballz;
  f.world.drawNativeBallz459140=(actor,resource,destination,rectangle,state)=>{assert.deepEqual([actor,resource,destination,rectangle],[f.actor,ballz,surface,bounds]);state.field0=72;return 19;};
  assert.equal(f.api.invoke(f.actor,f.s.field0,0x74,clip,bounds,surface,0),19);
  assert.equal(f.s.field31b8,72);assert.equal(f.heap.bytes(f.actor).length,0x3cb4);
 }
});

test('toy AfterDraw retires original regions before reloading the completion virtual',()=>{
 const f=fixture(),captured=f.s.field0,foreign={};f.s.field140=-7;f.s.flag137=1;
 f.s.field0=foreign;f.world.invokeUnknownNativeToyDrawingVirtual=(actor,table,slot,value)=>{
  assert.equal(actor,f.actor);assert.equal(table,foreign);assert.equal(slot,0x120);assert.equal(value,1);
  assert.equal(f.s.flag137,0);assert.equal(f.s.field150,-7);return 17;
 };
 assert.equal(f.api.invoke(f.actor,captured,0x50),17);
 assert.throws(()=>createNativeToyDrawing({}).invoke(f.actor,{...captured},0x74),/invokeUnknownNativeToyDrawingVirtual/);
});


test('actual Mouse draws ScriptSprite BallState and completes world publication with native region retirement',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeFrameActorDrawingStackBytes:n=>new Uint8Array(n)},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),s=actor.execution,api=createNativeToyDrawing(world),clip={},bounds={},surface={},ballz={};
 s.field3080=ballz;
 world.drawNativeBallz459140=(receiver,resource,destination,rectangle,state)=>{assert.deepEqual([receiver,resource,destination,rectangle],[actor,ballz,surface,bounds]);assert.equal(state.field0,s.field31b8);return 19;};
 assert.equal(api.invoke(actor,s.field0,0x74,clip,bounds,surface,0),19);
 assert.throws(()=>api.invoke(actor,{...NATIVE_MOUSE_SPRITE_TABLES.root},0x74),/invokeUnknownNativeToyDrawingVirtual/);
 Object.assign(s,{field140:10,field144:20,field148:30,field14c:40,flag137:1,flag13c:0});
 // Empty publication region still retires the live actor's old regions and
 // advances its BallState through +50 -> live +120, without drawing pixels.
 createNativeWorldFrameActorDrawing(world).draw(null,actor,surface,{field2c:null,field4:0});
 assert.equal(s.flag137,0);assert.equal(s.field150,10);assert.equal(s.field154,20);assert.equal(s.field158,30);assert.equal(s.field15c,40);
 assert.equal(s.flag2d49,1);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
