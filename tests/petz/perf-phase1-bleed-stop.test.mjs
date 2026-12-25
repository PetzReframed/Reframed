import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseDrawing,createNativeCaseConnectedGrid} from '../../web/petz/native-case-drawing.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_CASE_BUTTON_NAMES} from '../../web/petz/native-case-button-frames.js';
import {createBrowserRemotePageObjects} from '../../web/petz/browser-remote-objects.js';
import {createBrowserRemoteChannelBuffer,createBrowserRemoteSharedWord,BROWSER_REMOTE_STATE_WORD,BROWSER_REMOTE_TICK_WORD,BROWSER_REMOTE_CAR_WORD} from '../../web/petz/browser-remote-channel.js';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';

function makeEncodedMode2Frame(width,height,bgr){
 const payload=[];
 for(let y=0;y<height;y++){
  let rem=width;
  while(rem>0){
   const chunk=Math.min(rem,100);
   payload.push(chunk,...Array.from({length:chunk*3},(_,i)=>bgr[i%3]));
   rem-=chunk;
  }
 }
 const encoded=new Uint8Array(payload.length+4);
 new DataView(encoded.buffer).setUint32(0,encoded.length,true);
 encoded.set(payload,4);
 return encoded;
}

function makeStockXDrawPortCaseFixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const palette=heap.registerStaticStorage(new Uint8Array(1024));
 for(let i=0;i<256;i++){palette[i*4]=i;palette[i*4+1]=(i*3)&255;palette[i*4+2]=(i*7)&255;}
 let textDraws=0;
 const shell=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x400))).record(0,0x400);
 shell.field298=24;shell.field378=0;
 const world={
  ...heap.hostServices,
  global662cd8:palette,
  global6626a8:null,
  global6626b0:{dc:'screen'},
  global6626b8:{dc:'mem'},
  nextRandom:()=>0,
  getShlGlobals:()=>shell,
  getPaletteEntries:()=>{},
  getNativeCaseDrawingStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeCaseGeometryStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeSurfaceTextStackBytes:n=>new Uint8Array(n),
  createFontA:()=>({font:1}),
  selectObject:(_dc,obj)=>obj,
  deleteObject:()=>true,
  setMapMode:()=>1,
  setTextColor:()=>0,
  setBkColor:()=>0,
  getBkMode:()=>1,
  setBkMode:()=>1,
  getTextExtentPoint32A:(_dc,_text,len,out)=>{out.field0=len*6;out.field4=10;return true;},
  drawTextA:()=>{textDraws++;return 10;},
 };
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 const s=actor.execution,views=createNativeHeapRecordViews(heap,actor);
 const names=['SizeBA',...NATIVE_CASE_BUTTON_NAMES,'ToyzA','AwayA'];
 const rows=names.map((name,i)=>{
  const w=name==='SizeBA'?220:48,h=name==='SizeBA'?44:20;
  const bytes=new Uint8Array(24*20),d=new DataView(bytes.buffer);
  for(let j=0;j<20;j++){d.setUint16(j*24+8,h,true);d.setUint16(j*24+10,w,true);d.setUint32(j*24+20,2,true);}
  return {field10:name,field14:i*20,field1c:20,field18:bytes,field8:makeEncodedMode2Frame(w,h,[20+i*5,60+i*3,100+i*7])};
 });
 s.field3c24={fieldc:1,field112:0,field148:{field88:rows.length,field84:rows}};
 Object.assign(views.record(0x140,16),{field0:10,field4:10,field8:230,fieldc:54});
 for(let i=0;i<10;i++){
  s[`flag${(0x3e30+i).toString(16)}`]=i<=6?1:0;
  s[`field${(0x3d3c+i*4).toString(16)}`]=0;
  Object.assign(views.record(0x3c74+i*16,16),{field0:14+i*24,field4:14,field8:36+i*24,fieldc:34});
 }
 s.flag43a8=0;s.flag3d6e=0;s.flag3d6f=0;s.field3c60=0;s.field3dc4=null;
 const screenW=320,screenH=120,stride=screenW*3;
 const pixels=world.allocateNativePetConstruction(stride*screenH);
 pixels.fill(17);
 const portRaw=world.allocateNativePetConstruction(0xa4),portViews=createNativeHeapRecordViews(heap,portRaw);
 portViews.pointers.add(0);portViews.pointers.add(0x94);portViews.pointers.add(0x9c);
 const destination=portViews.record(0,0xa4);
 destination.field0={address:0x5aa34c};
 destination.field8=24;destination.fieldc=0;destination.field10=0;
 destination.field14=screenW;destination.field18=screenH;destination.field1c=stride;
 destination.field94=pixels;destination.field9c={bitmap:1};
 return {heap,world,actor,s,views,destination,pixels,textDraws:()=>textDraws,resetTextDraws:()=>{textDraws=0;}};
}

test('Case layer pixel cache skips redundant text and RLE work on unchanged idle frames while preserving exact pixels and tokens',()=>{
 const f=makeStockXDrawPortCaseFixture();
 const api=createNativeCaseDrawing(f.world);
 const bounds={field0:10,field4:10,field8:230,fieldc:54},clip={field0:0,field4:0,field8:320,fieldc:120};
 const nextToken=()=>f.heap.scratchTokens(()=>{const tmp=f.heap.registerStackStorage(new Uint8Array(4));try{return f.heap.token(tmp);}finally{f.heap.releaseStackStorage(tmp);}});

 const t0=nextToken();
 api.draw(f.actor,clip,bounds,f.destination,0);
 const t1=nextToken();
 assert.equal(t1-t0,1,'first draw issues exact 1-byte vector pointer token');
 assert.ok(f.textDraws()>0,'first draw rasterizes Case labels');
 const firstPixels=f.pixels.slice();
 assert.ok(firstPixels.some(b=>b!==17),'first draw wrote Case pixels');

 // Restore background to 17 (as XStage::Draw background restore does each tick) and redraw unchanged Case.
 f.pixels.fill(17);
 f.resetTextDraws();
 api.draw(f.actor,clip,bounds,f.destination,0);
 const t2=nextToken();
 assert.equal(t2-t1,1,'cached draw still issues exact 1-byte vector pointer token');
 assert.equal(f.textDraws(),0,'cached draw skips text measurement and glyph rasterization');
 assert.deepEqual(f.pixels,firstPixels,'cached draw reproduces exact composed pixels');

 // Changing button press state invalidates the cache and repaints.
 f.pixels.fill(17);
 f.s.field3d48=1;
 api.draw(f.actor,clip,bounds,f.destination,0);
 assert.ok(f.textDraws()>0,'changed Case button state invalidates cache and repaints');

 // ButtD grid color lookup caches decoded theme colors without mutating across callers.
 const grid=createNativeCaseConnectedGrid(f.world);
 const c1=grid.colors(f.s.field3c24);
 c1.fill[0]^=255;
 const c2=grid.colors(f.s.field3c24);
 assert.notEqual(c1.fill[0],c2.fill[0],'cached ButtD colors return defensive copies');
});

test('gameplay events on a bound native client surface cancel synchronously on the page without spinning awaitEvent',()=>{
 if(typeof Event!=='function')return;
 const posted=[],awaited=[];
 const page=createBrowserRemotePageObjects({
  nested:()=>null,
  isServing:()=>false,
  post:msg=>posted.push(msg),
  awaitEvent:(seq,timeout)=>{awaited.push([seq,timeout]);return false;},
 });
 const listener=page.decode({$:'w',i:1});
 let focused=0;
 const doc={activeElement:null};
 const client={
  dataset:{nativeClient:'true'},
  ownerDocument:doc,
  focus(){focused++;doc.activeElement=client;},
  closest(sel){return sel==='[data-native-client="true"]'?client:null;},
 };
 const dispatch=(type,init={},target=client)=>{
  const ev=Object.assign(new Event(type,{cancelable:true}),init);
  Object.defineProperty(ev,'target',{value:target});
  listener(ev);
  return ev;
 };

 const md=dispatch('mousedown',{button:0});
 assert.equal(md.defaultPrevented,true);
 assert.equal(focused,1);
 assert.equal(awaited.length,0,'mousedown on game client does not spin awaitEvent');

 const mu=dispatch('mouseup',{button:0});
 assert.equal(mu.defaultPrevented,true);
 assert.equal(awaited.length,0,'mouseup on game client does not spin awaitEvent');

 const pdMouse=dispatch('pointerdown',{pointerType:'mouse',isPrimary:true});
 assert.equal(pdMouse.defaultPrevented,false,'mouse pointerdown stays uncanceled so compatibility mouse events fire');
 assert.equal(awaited.length,0);

 const pdTouch=dispatch('pointerdown',{pointerType:'touch',isPrimary:true});
 assert.equal(pdTouch.defaultPrevented,true,'touch pointerdown cancels immediately');
 assert.equal(awaited.length,0);

 const ctx=dispatch('contextmenu',{});
 assert.equal(ctx.defaultPrevented,true);
 assert.equal(awaited.length,0);

 const kd=dispatch('keydown',{code:'ArrowLeft',isComposing:false});
 assert.equal(kd.defaultPrevented,true);
 assert.equal(awaited.length,0,'focused game client keydown does not spin awaitEvent');

 // Interactive child controls inside the client still wait on the worker listener.
 const inputChild={
  dataset:{},
  ownerDocument:doc,
  closest(sel){return sel.includes('input')?inputChild:sel==='[data-native-client="true"]'?client:null;},
 };
 dispatch('keydown',{code:'KeyA'},inputChild);
 assert.equal(awaited.length,1,'interactive input inside client still awaits worker');
 assert.equal(posted.length,7);
});

test('managedIdle frame producer schedules zero 2ms polling timers and atomic shared words publish tick state',()=>{
 const timers=new Map(),origSet=globalThis.setTimeout,origClear=globalThis.clearTimeout;
 let id=0,clock=100;
 globalThis.setTimeout=(fn,delay)=>{timers.set(++id,{fn,delay});return id;};
 globalThis.clearTimeout=k=>timers.delete(k);
 try{
  const producer=createBrowserFrameProducer({publishOnBind:false,managedIdle:true,now:()=>clock});
  const poses=producer.poses({world:{},heap:{},surface:{}});
  const backing={},visible={};
  producer.bind(backing,visible);
  assert.equal([...timers.values()].filter(t=>t.delay===2).length,0,'no 2ms polling timer in managedIdle mode');
  assert.equal(poses.stats().idleSampling,true);
  clock=250;producer.markIdle();
  producer.setPaused(true);
  assert.equal(poses.stats().idleSampling,false);
  producer.unbind(backing);
 }finally{
  globalThis.setTimeout=origSet;
  globalThis.clearTimeout=origClear;
 }

 const buffer=createBrowserRemoteChannelBuffer();
 const stateWord=createBrowserRemoteSharedWord(buffer,BROWSER_REMOTE_STATE_WORD);
 const tickWord=createBrowserRemoteSharedWord(buffer,BROWSER_REMOTE_TICK_WORD);
 const carWord=createBrowserRemoteSharedWord(buffer,BROWSER_REMOTE_CAR_WORD);
 stateWord.write(1);tickWord.write(420);carWord.write(1);
 assert.equal(stateWord.read(),1);
 assert.equal(tickWord.read(),420);
 assert.equal(carWord.read(),1);
});
