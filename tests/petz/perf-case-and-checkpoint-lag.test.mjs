import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {NATIVE_CASE_BUTTON_NAMES} from '../../web/petz/native-case-button-frames.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeSpritePixelEncoding} from '../../web/petz/native-sprite-pixel-encoding.js';
import {createNativeCaseSkinFrames} from '../../web/petz/native-case-skin-frames.js';
import * as NEW_CASE from '../../web/petz/native-case-drawing.js';
import * as REF_CASE from './native-case-drawing-overnight-reference.js';
import {translateNativeShellLabel} from '../../web/petz/native-shell-labels.js';
import {createBrowserWorldCheckpoint} from '../../web/petz/browser-world-checkpoint.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeWeatherParticles} from '../../web/petz/native-weather-particles.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
import {
 SCENE_INSTANCE_STRIDE,
 createBallzCompileScratch,
 compileBallzScenePrimitivesInto,
 compileBallzScenePrimitives,
 evaluateBallzScenePoseCpu,
 createBallzScenePoseSender,
 createBallzScenePoseReceiver,
} from '../../web/petz/browser-scene-display-list.js';

const ansi=s=>new TextEncoder().encode(s+'\0');

function prng(seed){
 return ()=>{
  seed=(seed+0x6d2b79f5)|0;
  let t=Math.imul(seed^(seed>>>15),1|seed);
  t=(t+Math.imul(t^(t>>>7),61|t))^t;
  return ((t^(t>>>14))>>>0)/4294967296;
 };
}

function encodeTestSpriteFrame(random,width,height,mode){
 const int=(low,high)=>low+Math.floor(random()*(high-low+1)),payload=[];
 for(let y=0;y<height;y++){
  for(let left=width;left>0;){
   const count=int(1,Math.min(left,mode===3?63:127));
   left-=count;
   if(mode===1){
    if(random()<0.3)payload.push(0x80|count);
    else{payload.push(count);for(let i=0;i<count;i++)payload.push(int(0,255));}
   }else if(mode===2){
    if(random()<0.3)payload.push(0x80|count);
    else{payload.push(count);for(let i=0;i<count*3;i++)payload.push(int(0,255));}
   }else if(mode===3){
    const op=int(0,3);
    payload.push((op<<6)|count);
    if(op!==0)for(let i=0;i<count*3;i++)payload.push(int(0,255));
   }else{
    if(random()<0.4){
     payload.push(0x80|count,random()<0.25?253:int(0,255));
    }else{
     payload.push(count);
     for(let i=0;i<count;i++)payload.push(random()<0.2?253:int(0,255));
    }
   }
  }
 }
 const encoded=new Uint8Array(payload.length+4);
 new DataView(encoded.buffer).setUint32(0,encoded.length,true);
 encoded.set(payload,4);
 return encoded;
}

function runCaseRowScenario(module,config){
 const random=prng(config.seed),int=(low,high)=>low+Math.floor(random()*(high-low+1));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const events=[];
 let paletteCalls=0;
 const screenW=config.screenW??180,screenH=config.screenH??90,stride=config.stride??(screenW*3);
 const pixelBytes=Math.abs(stride)*screenH+(config.pixelDelta??0);
 const sharedBuf=config.aliasKind?new ArrayBuffer(Math.max(4096,pixelBytes+8192)):null;
 const pixels=sharedBuf?new Uint8Array(sharedBuf,0,Math.max(0,pixelBytes)):new Uint8Array(Math.max(0,pixelBytes));
 for(let i=0;i<pixels.length;i++)pixels[i]=(i*37+config.seed*13)&255;

 let aliasOffset=Math.max(0,pixelBytes);
 const takeAliasBytes=src=>{
  const view=new Uint8Array(sharedBuf,aliasOffset,src.length);
  view.set(src);
  aliasOffset+=src.length;
  return view;
 };

 const rawPalette=Uint8Array.from({length:1024},(_,i)=>i%4===3?0:((i*29+config.seed*7)&255));
 const dibPalette=config.aliasKind==='palette'?takeAliasBytes(rawPalette):rawPalette;

 const world={
  ...heap.hostServices,
  nextRandom:()=>0,
  getNativeCaseDrawingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  getNativeCaseGeometryStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:screenW,fieldc:screenH}),
  getNativeTextureOrigin:(_s,o)=>{
   if(config.loggedOrigin){
    const out={};
    for(const [k,v] of [['field0',config.ox??0],['field4',config.oy??0]]){
     Object.defineProperty(out,k,{enumerable:true,configurable:true,get(){events.push(`origin.${k}`);return v;}});
    }
    return out;
   }
   return Object.assign(o,{field0:config.ox??0,field4:config.oy??0});
  },
  getNativeTextureStride:()=>stride,
  getNativeTextureBitDepth:()=>24,
  lockNativeTexturePixels:()=>pixels,
  unlockNativeTexturePixels:()=>events.push('unlock'),
  castNativeTextureSpriteSurface:s=>s,
  getNativeBitmapDibPalette:()=>dibPalette,
  getPaletteEntries:()=>{paletteCalls++;},
  global6626a8:null,
  getShlGlobals:()=>world,
  translateNativeCaseLabel47b0a0:(_sh,txt)=>events.push(`tr:${Buffer.from(txt.subarray(0,txt.indexOf(0))).toString('latin1')}`),
  measureNativeCaseText4405d0:(_dst,out)=>Object.assign(out,{field0:0,field4:0,field8:16,fieldc:8}),
  drawNativeCaseText440040:()=>events.push('drawText'),
 };

 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 const s=actor.execution,views=createNativeHeapRecordViews(heap,actor);
 const frameW=config.frameW,frameH=config.frameH??18,mode=config.mode??2;

 if(config.heapFilmstrip){
  world.getNativeCaseSkinFrameStackBytes=n=>new Uint8Array(n);
  world.encodeNativeSpritePixels43b420=createNativeSpritePixelEncoding(world).encode;
  initializeNativeFilmstripCache(world,heap);
  const strip=createNativeFilmstripLoading(world).construct(world.allocateNativePetConstruction(0x150),null);
  strip.field11c.field4=Math.max(frameW,48);
  strip.field11c.field0=Math.max(frameH,24);
  strip.field11c.field8=32;
  const srcDib=world.allocateNativePetConstruction(strip.field11c.field4*strip.field11c.field0*4);
  for(let i=0;i<srcDib.length;i+=4){
   srcDib[i]=(i*11+config.seed)&255;
   srcDib[i+1]=(i*17+3)&255;
   srcDib[i+2]=(i*23+9)&255;
   srcDib[i+3]=i%28===0?0:255;
  }
  strip.field11c.fieldc=srcDib;
  strip.field14c=0;
  const skin=createNativeCaseSkinFrames(world);
  const names=['SizeBA',...NATIVE_CASE_BUTTON_NAMES,'ToyzA','AwayA'];
  for(const name of names){
   const w=name==='ButtA'||name==='ButtB'?frameW:(name==='ButtD'?45:20);
   const h=name==='ButtA'||name==='ButtB'?frameH:(name==='ButtD'?23:16);
   for(let j=0;j<4;j++)skin.append(strip,name,0,0,w,h,0,0,j===0?0:(j===3?3:2));
  }
  strip.fieldc=1;
  strip.field112=0;
  s.field3c24=strip;
 }else{
  const names=['SizeBA',...NATIVE_CASE_BUTTON_NAMES,'ToyzA','AwayA'];
  const rows=names.map((name,i)=>{
   const w=name==='ButtA'||name==='ButtB'?frameW:(name==='ButtD'?45:24);
   const h=name==='ButtA'||name==='ButtB'?frameH:(name==='ButtD'?23:16);
   const rawDesc=new Uint8Array(24*4),dv=new DataView(rawDesc.buffer);
   for(let j=0;j<4;j++){
    dv.setUint16(j*24+8,h,true);
    dv.setUint16(j*24+10,w,true);
    dv.setUint32(j*24+20,mode,true);
   }
   const rawEnc=encodeTestSpriteFrame(random,w,h,mode);
   const field18=(config.aliasKind==='descriptors'&&(name==='ButtA'||name==='ButtB'))?takeAliasBytes(rawDesc):rawDesc;
   const field8=(config.aliasKind==='encoded'&&(name==='ButtA'||name==='ButtB'))?takeAliasBytes(rawEnc):rawEnc;
   const entry={field10:name,field14:i*4,field1c:4,field18,field8};
   if(config.getterSprite&&name==='ButtA'){
    const wrapped={field10:name,field14:i*4,field1c:4,field18};
    Object.defineProperty(wrapped,'field8',{enumerable:true,configurable:true,get(){events.push('sprite.field8');return field8;}});
    return wrapped;
   }
   return entry;
  });
  s.field3c24={fieldc:1,field112:0,field148:{field88:rows.length,field84:rows}};
 }

 const rowLeft=config.rowLeft??12,rowRight=rowLeft+config.rowW,rowTop=config.rowTop??16;
 for(let i=0;i<10;i++){
  s[`flag${(0x3e30+i).toString(16)}`]=i<2?1:0;
  s[`field${(0x3d3c+i*4).toString(16)}`]=0;
  const left=i===3?rowLeft:10+i*12;
  const right=i===5?rowRight:left+20;
  const top=i<2?rowTop+i*(frameH+2):4;
  Object.assign(views.record(0x3c74+i*16,16),{field0:left,field4:top,field8:right,fieldc:top+frameH});
 }
 s.flag43a8=0;s.flag3d6e=0;s.flag3d6f=0;s.field3c60=0;s.field3e10=0;s.field3dc4=null;

 const rawClip=config.clip??{field0:-100,field4:-100,field8:400,fieldc:400};
 let clip=rawClip;
 if(config.loggedClip){
  clip={};
  for(const [k,v] of Object.entries(rawClip)){
   Object.defineProperty(clip,k,{enumerable:true,configurable:true,get(){events.push(`clip.${k}`);return v;}});
  }
 }
 const rawBounds=config.bounds??{field0:4,field4:4,field8:140,fieldc:80};
 let bounds=rawBounds;
 if(config.loggedBounds){
  bounds={};
  for(const [k,v] of Object.entries(rawBounds)){
   Object.defineProperty(bounds,k,{enumerable:true,configurable:true,get(){events.push(`bounds.${k}`);return v;}});
  }
 }
 const api=module.createNativeCaseDrawing(world);
 let outcome;
 try{outcome={value:api.draw(actor,clip,bounds,{},0)??null};}
 catch(error){outcome={error:`${error.constructor.name}: ${error.message}`};}
 return {
  outcome,
  pixels:pixels.slice(),
  events,
  paletteCalls,
  actorBytes:heap.bytes(actor).slice(),
  heapDiag:heap.diagnostics(),
  stackDiag:heap.stackDiagnostics(),
 };
}

test('merged Case toolbar row decode reduces scratch decodes and matches per-pixel reference across modes, widths and heap filmstrips',()=>{
 // A 70 px row over an 85 px button frame merges left cap, single middle piece and right cap into 1 decode per row (down from 3).
 const singleMidRef=runCaseRowScenario(REF_CASE,{seed:11,frameW:85,rowW:70,mode:2});
 const singleMidNew=runCaseRowScenario(NEW_CASE,{seed:11,frameW:85,rowW:70,mode:2});
 assert.deepEqual(singleMidNew.outcome,{value:null});
 assert.deepEqual(singleMidNew.outcome,singleMidRef.outcome);
 assert.deepEqual(singleMidNew.pixels,singleMidRef.pixels);
 assert.deepEqual(singleMidNew.events,singleMidRef.events);
 // Reference decodes: 1 body + 3 row0 + 3 row1 + 1 grid = 8. Merged: 1 body + 1 row0 + 1 row1 + 1 grid = 4.
 assert.equal(singleMidRef.paletteCalls,8);
 assert.equal(singleMidNew.paletteCalls,4);

 // Stock 108 px toolbar row over an 85 px button frame halves row decodes from 4 per row to 2 per row.
 const stockRef=runCaseRowScenario(REF_CASE,{seed:22,frameW:85,rowW:108,mode:3});
 const stockNew=runCaseRowScenario(NEW_CASE,{seed:22,frameW:85,rowW:108,mode:3});
 assert.deepEqual(stockNew.outcome,{value:null});
 assert.deepEqual(stockNew.outcome,stockRef.outcome);
 assert.deepEqual(stockNew.pixels,stockRef.pixels);
 assert.deepEqual(stockNew.events,stockRef.events);
 // Reference decodes: 1 body + 4 row0 + 4 row1 + 1 grid = 10. Merged: 1 body + 2 row0 + 2 row1 + 1 grid = 6.
 assert.equal(stockRef.paletteCalls,10);
 assert.equal(stockNew.paletteCalls,6);

 // Real heap-backed Filmstrip and XSprite pointerWords vectors merge and match reference pixel for pixel.
 const heapRef=runCaseRowScenario(REF_CASE,{seed:33,frameW:60,rowW:108,heapFilmstrip:true});
 const heapNew=runCaseRowScenario(NEW_CASE,{seed:33,frameW:60,rowW:108,heapFilmstrip:true});
 assert.deepEqual(heapNew.outcome,{value:null});
 assert.deepEqual(heapNew.outcome,heapRef.outcome);
 assert.deepEqual(heapNew.pixels,heapRef.pixels);
 assert.equal(heapRef.paletteCalls,10);
 assert.equal(heapNew.paletteCalls,6);
 assert.deepEqual(heapNew.heapDiag,heapRef.heapDiag);
 assert.deepEqual(heapNew.stackDiag,heapRef.stackDiag);

 // Sweep modes 1..4, narrow rows (< 4, === 4, === 5), multi-middle-piece rows, shifted origins, sub-clips and truncated buffers.
 let seed=100;
 for(const mode of [1,2,3,4]){
  for(const [frameW,rowW] of [[5,2],[5,3],[5,4],[5,5],[5,14],[24,4],[24,20],[24,65],[85,108]]){
   for(const extra of [
    {},
    {ox:-18,oy:5,clip:{field0:15,field4:18,field8:72,fieldc:48}},
    {bounds:{field0:4,field4:28,field8:140,fieldc:80},rowTop:0,pixelDelta:-1200},
    {pixelDelta:-250},
   ]){
    seed++;
    const cfg={seed,mode,frameW,rowW,...extra};
    const before=runCaseRowScenario(REF_CASE,cfg);
    const after=runCaseRowScenario(NEW_CASE,cfg);
    assert.deepEqual(after.outcome,before.outcome,`outcome mode=${mode} frameW=${frameW} rowW=${rowW} seed=${seed}`);
    assert.deepEqual(after.pixels,before.pixels,`pixels mode=${mode} frameW=${frameW} rowW=${rowW} seed=${seed}`);
    assert.deepEqual(after.events,before.events,`events mode=${mode} frameW=${frameW} rowW=${rowW} seed=${seed}`);
    assert.deepEqual(after.actorBytes,before.actorBytes,`actor mode=${mode} seed=${seed}`);
    assert.deepEqual(after.heapDiag,before.heapDiag,`heap mode=${mode} seed=${seed}`);
    assert.deepEqual(after.stackDiag,before.stackDiag,`stack mode=${mode} seed=${seed}`);
   }
  }
 }
});

test('Case row decode falls back safely when frame or palette buffers alias destination pixels or inputs carry getters',()=>{
 for(const [i,cfg] of [
  {seed:501,mode:2,frameW:40,rowW:80,aliasKind:'encoded'},
  {seed:502,mode:3,frameW:40,rowW:80,aliasKind:'descriptors'},
  {seed:503,mode:1,frameW:40,rowW:80,aliasKind:'palette'},
  {seed:504,mode:4,frameW:40,rowW:80,aliasKind:'palette'},
  {seed:505,mode:3,frameW:40,rowW:80,loggedClip:true,clip:{field0:32,field4:16,field8:78,fieldc:50}},
  {seed:506,mode:2,frameW:40,rowW:80,loggedOrigin:true,ox:-4,oy:3},
  {seed:507,mode:3,frameW:40,rowW:80,getterSprite:true},
  {seed:508,mode:2,frameW:40,rowW:80,loggedBounds:true},
 ].entries()){
  const before=runCaseRowScenario(REF_CASE,cfg);
  const after=runCaseRowScenario(NEW_CASE,cfg);
  assert.deepEqual(after.outcome,{value:null},`fallback case ${i} outcome`);
  assert.deepEqual(after.outcome,before.outcome,`fallback case ${i} outcome parity`);
  assert.deepEqual(after.pixels,before.pixels,`fallback case ${i} pixels`);
  assert.deepEqual(after.events,before.events,`fallback case ${i} getter/event log`);
  assert.equal(after.paletteCalls,before.paletteCalls,`fallback case ${i} keeps unmerged per-slice decode order`);
 }
});

test('shell label translation preserves exact ASCII lookup, live mutations, error contracts and custom comparators without per-call churn',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n);
 const cstr=s=>{const p=alloc(s.length+1);p.set(ansi(s));return p;};
 const shell=alloc(0x400);
 const setCount=n=>new DataView(shell.buffer,shell.byteOffset,shell.byteLength).setUint32(0x378,n,true);

 const keys=alloc(12),vals=alloc(12);
 const k0=cstr('Go To'),k1=cstr('Pick A Pet'),k2=cstr('Options');
 const v0=cstr('Aller'),v1=cstr('Choisir un animal'),v2=cstr('Reglages');
 heap.writePointer(keys,0,k0);heap.writePointer(keys,4,k1);heap.writePointer(keys,8,k2);
 heap.writePointer(vals,0,v0);heap.writePointer(vals,4,v1);heap.writePointer(vals,8,v2);
 heap.writePointer(shell,0x374,keys);heap.writePointer(shell,0x380,vals);
 setCount(3);

 const buf=alloc(32);
 buf.fill(0xcc);buf.set(ansi('pIcK a PeT'));
 assert.equal(translateNativeShellLabel(shell,buf,{}),1);
 assert.equal(Buffer.from(buf.subarray(0,buf.indexOf(0))).toString('latin1'),'Choisir un animal');
 assert.equal(buf[24],0xcc,'bytes after copied terminator remain untouched');

 // Miss across all entries returns 0 and leaves buffer intact.
 buf.set(ansi('Unmatched Label'));
 assert.equal(translateNativeShellLabel(shell,buf,{}),0);
 assert.equal(Buffer.from(buf.subarray(0,buf.indexOf(0))).toString('latin1'),'Unmatched Label');

 // In-place mutation of key and value bytes is observed immediately.
 v1.set(ansi('Prendre'));
 buf.set(ansi('Pick A Pet'));
 assert.equal(translateNativeShellLabel(shell,buf,{}),1);
 assert.equal(Buffer.from(buf.subarray(0,buf.indexOf(0))).toString('latin1'),'Prendre');
 k1[0]='X'.charCodeAt(0);
 buf.set(ansi('Pick A Pet'));
 assert.equal(translateNativeShellLabel(shell,buf,{}),0);

 // Count past 3-slot vector still succeeds when an earlier entry matches, and throws when scanning past vector end.
 setCount(10);
 buf.set(ansi('go to'));
 assert.equal(translateNativeShellLabel(shell,buf,{}),1);
 assert.equal(Buffer.from(buf.subarray(0,buf.indexOf(0))).toString('latin1'),'Aller');
 buf.set(ansi('NoMatch'));
 assert.throws(()=>translateNativeShellLabel(shell,buf,{}),/in-bounds pointer access/);

 // Custom world comparator observes live 0x378 count reloads on every iteration.
 setCount(3);
 k1[0]='P'.charCodeAt(0);
 let compCalls=0;
 buf.set(ansi('Options'));
 assert.equal(translateNativeShellLabel(shell,buf,{
  compareNativeShellLabelStrings(_a,b){
   compCalls++;
   if(compCalls===1)setCount(2);
   return b===k2?0:1;
  },
 }),0);
 assert.equal(compCalls,2);

 // Non-ASCII, unterminated prefix input and short destination buffer retain exact failures.
 setCount(3);
 const nonAscii=Uint8Array.of(0xc9,0);
 assert.throws(()=>translateNativeShellLabel(shell,nonAscii,{}),/non-ASCII/);
 const unterminated=Uint8Array.of(71,111);
 assert.throws(()=>translateNativeShellLabel(shell,unterminated,{}),/terminated ANSI strings/);
 const tiny=Uint8Array.of(71,111,32,84,111,0);
 assert.equal(translateNativeShellLabel(shell,tiny,{}),1);
 assert.equal(Buffer.from(tiny.subarray(0,tiny.indexOf(0))).toString('latin1'),'Aller');
 heap.writePointer(vals,0,cstr('Destination Longue'));
 tiny.set(ansi('Go To'));
 assert.throws(()=>translateNativeShellLabel(shell,tiny,{}),/destination span exceeded/);
});

function buildOutdoorCheckpointPair(){
 function single({reuse}){
  const stored=new Map();
  const durable={
   writes:0,
   getItem:k=>stored.get(k)??null,
   setItem(k,v){this.writes++;stored.set(k,String(v));},
   removeItem:k=>stored.delete(k),
  };
  const journal=createBrowserOptionCheckpoint({storage:durable,namespace:'outdoor-cp'});
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const shell={flag2c:1,flag2d:0,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0,field2ac:{left:0,top:0,right:640,bottom:480}};
  const path=new Uint8Array(260);
  const world={
   ...heap.hostServices,
   ...createBrowserOptionPlatform({storage:journal.storage,namespace:'outdoor-cp'}).hostServices,
   ...createBrowserOptionFilePlatform({storage:journal.storage,namespace:'outdoor-cp-files',keysDirectory:'C:\\Petz\\Resource\\Keys'}).hostServices,
   getShlGlobals:()=>shell,
   getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
   getNativeHostSaveStackBytes:n=>new Uint8Array(n),
   getNativeModulePathBuffer:()=>path,
   nextRandom:()=>0,
  };
  createNativeSharedWorldRouting(world,heap).install();
  const options=createNativeOptionStorage(world);
  world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x4000)));
  const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));
  world.global66a810=manager;world.global66a088={fieldc:null};

  const cursorActor={execution:{field3430:{field114:0}}};
  world.global66a338=cursorActor;

  const yard=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xd00),'backYard');
  yard.field0=NATIVE_AREA_TABLES.root;yard.flag8=1;yard.flag109=0;yard.field9.set(ansi('Back Yard'));
  const family=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xc8c),'familyRoom');
  family.field0=NATIVE_AREA_TABLES.root;family.flag8=1;family.flag109=0;family.field9.set(ansi('Family Room'));
  const unvisited=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4),'area');
  unvisited.field0=NATIVE_AREA_TABLES.root;unvisited.flag8=0;unvisited.flag109=0;unvisited.field9.set(ansi('Kitchen'));
  manager.field34=[{fieldc:yard},{fieldc:family},{fieldc:unvisited}];
  manager.field38=3;manager.field4.fieldc=yard;manager.field14.fieldc=yard;

  const brushModule=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Blue Dog Brush.toy');
  const makeToy=id=>{
   const a=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),brushModule);
   const s=a.execution;
   s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\Blue Dog Brush.toy'));
   s.field3696.fill(0);s.field3696.set(ansi('Brush'));
   s.field399c=0;s.field3694=id;s.field39a8=0;s.flag366a=1;
   [s.field140,s.field144,s.field148,s.field14c]=[id*3,20,id*3+30,50];
   const h=s.field3430;h.flag8=1;h.flag109=0;h.field9.fill(0);h.field9.set(ansi('Brush '+id));
   h.field110=null;h.field114=0;
   return a;
  };
  const weatherApi=createNativeWeatherParticles(world);
  const particles=Array.from({length:64},(_,i)=>
   weatherApi.construct(world.allocateNativePetConstruction(0x3c84),i%2===0?'rain':'snow',640,480)
  );
  const toys=[100,101,102,103].map(makeToy);
  const setChildren=(host,list)=>{
   const old=host.field110;
   const p=world.allocateNativePetConstruction(Math.max(1,list.length*4));
   list.forEach((a,i)=>heap.writePointer(p,i*4,a));
   host.field110=p;host.field114=list.length;
   if(old)world.freeNativePetConstruction(old);
  };
  setChildren(yard,[toys[0],...particles,toys[1]]);
  setChildren(family,[toys[2]]);
  setChildren(toys[0].execution.field3430,[toys[3]]);

  const allActors=[...particles,...toys];
  world.global66a85c=world.allocateNativePetConstruction(allActors.length*4);
  allActors.forEach((a,i)=>heap.writePointer(world.global66a85c,i*4,a));
  world.global66a860=allActors.length;

  const api=createBrowserWorldCheckpoint(world,{buttonDown:()=>false,reuse});
  const capture=()=>{
   const unchangedStorage=!journal.dirty;
   const res=journal.transaction(()=>{
    const r=api.capture({unchangedStorage});
    if(r.captured)journal.commit();
    return r;
   });
   if(res.captured)api.accept();
   return res;
  };
  const nextToken=()=>heap.scratchTokens(()=>{
   const tmp=heap.registerStackStorage(new Uint8Array(4));
   try{return heap.token(tmp);}finally{heap.releaseStackStorage(tmp);}
  });
  return {stored,durable,journal,heap,world,yard,family,toys,particles,cursorActor,setChildren,api,capture,nextToken};
 }
 return {fast:single({reuse:true}),full:single({reuse:false})};
}

test('idle world checkpoint direct-span reuse matches full Host::Save byte-for-byte across outdoor particles, holder checks and getter overrides',()=>{
 const {fast,full}=buildOutdoorCheckpointPair();
 const gen=x=>x.stored.get('outdoor-cp:world-checkpoint.v1');

 const tok0=fast.nextToken();
 assert.deepEqual(fast.capture(),{captured:true,areas:2,actors:4});
 assert.deepEqual(full.capture(),{captured:true,areas:2,actors:4});
 assert.equal(fast.api.reused,0);
 assert.equal(gen(fast),gen(full));
 const tok1=fast.nextToken();
 assert.equal(tok1,tok0,'checkpoint capture rewinds scratch pointer tokens');

 // Unchanged second capture reuses all 6 initialized Hosts (2 Areas + 4 toy Hosts) with zero durable writes.
 const writesBefore=fast.durable.writes;
 assert.deepEqual(fast.capture(),{captured:true,areas:2,actors:4});
 assert.equal(fast.api.reused,6);
 assert.equal(fast.durable.writes,writesBefore);
 assert.equal(fast.nextToken(),tok0,'reused checkpoint capture issues zero permanent pointer tokens');

 // Toggling a child's +1c8 availability byte invalidates only its containing Area Host.
 for(const x of [fast,full])x.toys[1].execution.flag1c8=1;
 fast.capture();full.capture();
 assert.equal(fast.api.reused,5,'Back Yard Host re-saves when child flag1c8 changes');
 assert.equal(gen(fast),gen(full));
 for(const x of [fast,full])x.toys[1].execution.flag1c8=0;
 fast.capture();full.capture();
 assert.equal(gen(fast),gen(full));

 // Cursor holder (+3c38) on a particle or toy defers capture cleanly even on the direct-span fast path.
 fast.particles[17].execution.field3c38=fast.cursorActor;
 assert.deepEqual(fast.capture(),{captured:false,reason:'pointer-capture'});
 fast.particles[17].execution.field3c38=null;
 assert.deepEqual(fast.capture(),{captured:true,areas:2,actors:4});
 assert.equal(fast.api.reused,6);

 // Installing an own getter on a child's flag1c8 or execution.field0 bypasses direct-span reads and invokes the getter.
 let getterReads=0;
 for(const x of [fast,full]){
  Object.defineProperty(x.toys[1].execution,'flag1c8',{
   configurable:true,
   get(){if(x===fast)getterReads++;return 1;},
  });
 }
 fast.capture();full.capture();
 assert.ok(getterReads>0,'own getter on child execution.flag1c8 is invoked instead of bypassed');
 assert.equal(fast.api.reused,5);
 assert.equal(gen(fast),gen(full));

 assert.equal(fast.heap.stackDiagnostics().frames,0);
 assert.equal(full.heap.stackDiagnostics().frames,0);
});

function makeSyntheticDisplayListPose(actorId,step){
 const widths=new Uint8Array(8385).fill(6);
 const offsets=new Int8Array(8*8385);
 for(let i=0;i<offsets.length;i++)offsets[i]=(i%5)-2;
 const luts={id:1,widths,offsets};
 const count=4;
 const topology={
  id:1,baseCount:4,addCount:0,count,
  headBallTotal:1,headBall:0,
  shadeFirst:0,shadeSecond:1,shadeScale:10,
  leftEye:1,rightEye:2,leftIris:3,rightIris:3,
  eyelidColor:25,feetActive:false,feetBalls:[-1,-1,-1,-1],
  categories:Int16Array.of(0,0,0,0),
  headFlags:Uint8Array.of(1,1,1,1),
  omitted:Uint8Array.of(0,0,0,0),
  outlines:Int32Array.of(-1,0,2,-3),
  colors:Int32Array.of(25,35,45,55),
  edgeColors:Int32Array.of(15,15,15,15),
  fuzzes:Int32Array.of(2,1,0,0),
  irisFuzzes:Int32Array.of(0,0,0,0),
  orientFlags:Uint8Array.of(1,0,0,0),
  linesAfter:Uint8Array.of(0,1,0,0),
  ballLineStarts:Int32Array.of(0,1,2,2),
  ballLineCounts:Int16Array.of(1,1,0,0),
  ballLineIds:Uint16Array.of(0,1),
  lines:[
   {first:0,second:1,fuzz:3,pct1:80,pct2:70,color:-1,leftColor:12,rightColor:14,mode:1,groundedOnly:false},
   {first:1,second:2,fuzz:5,pct1:60,pct2:60,color:42,leftColor:-1,rightColor:-1,mode:0,groundedOnly:true},
  ],
  ballPaintStarts:Int32Array.of(0,1,1,1),
  ballPaintCounts:Int16Array.of(1,0,0,0),
  ballPaintAngleOffsets:Int32Array.of(0,2,2,2),
  paintBallIndices:Int16Array.of(0),
  totalPaintAngles:2,
  maxPaintTexIndex:0,
  paints:[{
   nx:0,ny:0,nz:-1,norm:1,sizePct:45,texIndex:0,color:65,
   projected:true,overrideSlot:-1,edgeColor:20,fuzz:1,outline:0,
  }],
  ballWhiskerStarts:Int32Array.of(0,0,2,2),
  ballWhiskerCounts:Int16Array.of(0,2,0,0),
  whiskers:[{target:2,color:18},{target:3,color:22}],
 };
 const furPixels=new Uint8Array(64*64);
 for(let i=0;i<furPixels.length;i++)furPixels[i]=10+(i%10);
 const fur={
  id:5,width:64,height:64,stride:64,periodX:64,periodY:64,collapseFlag:1,ownBand:-1,
  variants:Array.from({length:11},(_,v)=>({id:100+v,pixels:furPixels})),
 };
 const furById=[];furById[5]=fur;

 const makeEndpoint=shift=>{
  const frame=new Uint8Array(0x550),fdv=new DataView(frame.buffer);
  fdv.setInt32(0x12c,200,true);
  for(let i=0;i<count;i++)fdv.setInt16(0x144+i*2,8+i,true);
  const points=new Uint8Array(count*10),pdv=new DataView(points.buffer);
  const coords=[[24+shift,22,10],[28+shift,46+shift,14],[44,30+shift,8],[30,46,12]];
  for(let i=0;i<count;i++){
   pdv.setInt16(i*10,coords[i][0],true);
   pdv.setInt16(i*10+2,coords[i][1],true);
   pdv.setInt16(i*10+4,coords[i][2],true);
   points[i*10+6]=i*3;
  }
  const state=new Uint8Array(0x134),sdv=new DataView(state.buffer);
  sdv.setInt32(4,6,true); // tick % 6 === 0 activates whisker jitter draws
  sdv.setInt32(0x40,12,true);
  sdv.setInt32(0x70,35,true); // eyelid closure > 0 exercises mode -4 eyelid cuts
  sdv.setInt32(0x74,35,true);
  return {
   bounds:{field0:8+shift,field4:8,field8:72+shift,fieldc:76},
   frame,points,state,count,
   draws:Int16Array.from({length:64},(_,k)=>((k*97+actorId*13+shift*31)&0x7fff)),
  };
 };

 const palette=Uint8Array.from({length:1024},(_,i)=>i%4===3?255:((i*41+17)&255));
 const colorMap=Uint8Array.from({length:256},(_,i)=>i);
 const lineFuzz=new Array(8).fill(null);
 // Start bucket 3 shorter than polyH so mid-phase lineFuzz growth is exercised on scratch.
 lineFuzz[3]=Int32Array.of(-1,0,1,-1);
 return {
  actorId,
  luts,topology,
  furs:[fur],
  furById,
  furBindingsId:1,
  ballFurIds:Int32Array.of(5,5,5,5),
  paintFurIds:Int32Array.of(5),
  before:{
   count,baseCount:4,addCount:0,sortTolerance:0,omitLines:false,
   orderBefore:Int32Array.of(3,2,1,0),
   shadesBefore:Int32Array.of(0,0,0,0),
   prevDepthsBefore:Int32Array.of(0,0,0,0),
   orientationsBefore:new Uint8Array(count*52),
   lineColorFlags:new Uint8Array(count),
   activeAddballs:new Int32Array(0),
   paintAnglesBefore:Int32Array.of(4,-4),
   colorOverrides:null,
   fuzzCountsBefore:Int32Array.of(0,0,0,4,0,2,0,0),
  },
  lineFuzz,
  lineFuzzId:1,
  palette,
  paletteId:1,
  colorMap,
  colorMapId:1,
  transparent253:true,
  texturedIrises:true,
  shellNoFur:false,
  shellNoLines:false,
  tau:6.283185307179586,radScale:0.02454369260617026,rotTau:6.283185307179586,
  surface:{ox:0,oy:0,width:96,height:96,stridePixels:96},
  a:makeEndpoint(step),
  b:makeEndpoint(step+1),
 };
}

test('display-list compiler scratch reuse with mid-phase lineFuzz growth produces deterministic instances, spans and pixels',()=>{
 const pose=makeSyntheticDisplayListPose(1,0);
 const freshScratchA=createBallzCompileScratch();
 const freshScratchB=createBallzCompileScratch();
 const sharedScratch=createBallzCompileScratch();

 for(const phase of [1/3,2/3,1]){
  const ref=compileBallzScenePrimitives(pose,phase);
  assert.ok(ref&&ref.primCount>0);

  // Compile noisy pose first on sharedScratch to pollute scratch buffers, then compile target pose.
  const otherPose=makeSyntheticDisplayListPose(9,5);
  compileBallzScenePrimitivesInto(otherPose,0.5,sharedScratch);

  const gotA=compileBallzScenePrimitivesInto(pose,phase,freshScratchA);
  const gotShared=compileBallzScenePrimitivesInto(pose,phase,sharedScratch);
  assert.deepEqual(
   gotShared.instances.subarray(0,gotShared.primCount*SCENE_INSTANCE_STRIDE),
   ref.instances,
   `instances match on reused scratch at phase=${phase}`,
  );
  assert.deepEqual(
   gotShared.spans.subarray(0,gotShared.spanCount*2),
   ref.spans,
   `spans match on reused scratch at phase=${phase}`,
  );
  assert.deepEqual(
   gotA.instances.subarray(0,gotA.primCount*SCENE_INSTANCE_STRIDE),
   ref.instances,
  );
  assert.equal(sharedScratch.fallbackRng,null,'scratch releases transient fallbackRng reference');

  // Verify CPU rasterization determinism across repeated calls.
  const img1=evaluateBallzScenePoseCpu(pose,phase,0,0);
  compileBallzScenePrimitivesInto(otherPose,0.25,freshScratchB);
  const img2=evaluateBallzScenePoseCpu(pose,phase,0,0);
  assert.deepEqual(img2,img1,`rasterized pixels match at phase=${phase}`);
 }
});

test('display-list deduplicating codec retains 100% endpoint and table hit rate across 100-pet round-robin ticks',()=>{
 const send=createBallzScenePoseSender();
 const receive=createBallzScenePoseReceiver();
 const petCount=100;

 // Tick 0: build and stream 100 pets.
 const prevEndpoints=new Array(petCount);
 for(let i=0;i<petCount;i++){
  const pose=makeSyntheticDisplayListPose(i+1,0);
  prevEndpoints[i]=pose.b;
  const packet=send(pose);
  if(i===0)assert.ok(packet.teach!==null,'first packet teaches shared tables');
  else assert.equal(packet.teach,null,'subsequent pets reuse taught tables');
  const unpacked=receive(packet);
  assert.ok(unpacked,'tick 0 packet unpacks');
 }

 // Tick 1 & Tick 2: each pet's `a` endpoint is its previous tick's `b` endpoint (100 > former 64-entry cache limit).
 for(let tick=1;tick<=2;tick++){
  for(let i=0;i<petCount;i++){
   const pose=makeSyntheticDisplayListPose(i+1,tick);
   pose.a={bounds:prevEndpoints[i].bounds,frame:prevEndpoints[i].frame,points:prevEndpoints[i].points,count:prevEndpoints[i].count};
   prevEndpoints[i]=pose.b;
   const packet=send(pose);
   assert.equal(packet.teach,null,`tick ${tick} pet ${i} needs no re-teach`);
   assert.ok(packet.aFrom>0,`tick ${tick} pet ${i} deduplicates previous endpoint via aFrom`);
   assert.equal(packet.a.frame,undefined,'deduplicated packet omits redundant a.frame bytes');
   assert.equal(packet.a.points,undefined,'deduplicated packet omits redundant a.points bytes');

   const unpacked=receive(packet);
   assert.ok(unpacked,`tick ${tick} pet ${i} unpacks from receiver ring buffer`);
   assert.deepEqual(unpacked.a.frame,pose.a.frame);
   assert.deepEqual(unpacked.a.points,pose.a.points);

   if(i===0||i===99){
    assert.deepEqual(evaluateBallzScenePoseCpu(unpacked,1/3,0,0),evaluateBallzScenePoseCpu(pose,1/3,0,0));
   }
  }
 }
});
