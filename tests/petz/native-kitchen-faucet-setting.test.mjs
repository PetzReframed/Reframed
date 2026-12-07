import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenSink} from '../../web/petz/native-kitchen-props.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';

function fixture(restored){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field368:100},sounds=[],stops=[],draws=[];
 const world={...heap.hostServices,restoredRoomSet:restored?{Kitchen:{}}:undefined,
  nextRandom:()=>12,getShlGlobals:()=>shell,getNativeKitchenPropsStackBytes:(_actor,n)=>new Uint8Array(n),
  runNativeKitchenPropBaseUpdate(){},notifyNativeKitchenPropEvent(){},
  global66acf8:{},isNativeKitchenSoundHandleValid:()=>1,
  stopNativeKitchenSound:(_actor,handle)=>stops.push(handle.field0),
  drawNativeBitmap:(_film,index)=>draws.push(index)};
 const actor=createNativeKitchenSink(world).construct(world.allocateNativePetConstruction(0x3c9c),{
  container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256});
 let first=0;
 const groups=[['SinkA',1,[452,99,141,61]],['PourA',1,[541,119,8,12]],['PourB',1,[541,119,8,38]],['PourC',1,[542,122,6,35]],['DripA',2,[540,119,10,2]],['KnobA',2,[452,121,48,18]],['KnobB',2,[542,120,50,21]]];
 const sprites=groups.map(([name,count,[x,y,width,height]])=>{
  const descriptor=new Uint8Array(count*24),view=new DataView(descriptor.buffer);
  for(let i=0;i<count;i++){view.setInt16(i*24,x,true);view.setInt16(i*24+2,y,true);view.setUint16(i*24+8,height,true);view.setUint16(i*24+10,width,true);view.setUint32(i*24+20,1,true);}
  // The restored knob draw also reads encoded pixels to repair its coverage.
  const stream=[0,0,0,0];for(let left=width*height;left>0;left-=128){const run=Math.min(128,left);stream.push(run&127,...Array(run).fill(7));}
  const pixels=Uint8Array.from(stream);new DataView(pixels.buffer).setUint32(0,pixels.length,true);
  const sprite={field10:new TextEncoder().encode(name+'\0'),field14:first,field1c:count,field18:descriptor,field8:pixels};first+=count;return sprite;
 });
 const strip={fieldc:1,field112:0,field114:{field90:0,field98:0,words:Array(32).fill(0)},field148:{field84:sprites,field88:sprites.length}};
 const s=actor.execution,warm={execution:{field0:{},flag3c60:0}},cold={execution:{field0:{},flag3c60:0}};
 Object.assign(s,{field3c24:strip,field3c68:warm,field3c6c:cold,field140:452,field144:99,field148:593,field14c:160});
 world.invokeNativeKitchenPropPhaseVirtual=(receiver,_table,slot,...args)=>{
  if(receiver!==actor){assert.equal(slot,0x1e4);return receiver.execution.flag3c60;}
  if(slot===0x2a4){
   const [out,id,loop]=args,handle=100+sounds.length;
   for(const [i,key]of ['field0','field4','field8','fieldc','field10'].entries())out[key]=handle+i;
   sounds.push({id,loop,handle});return out;
  }
  if(slot===0x28)return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x2c){const rect=args[0];Object.assign(s,{field140:rect.field0,field144:rect.field4,field148:rect.field8,field14c:rect.fieldc});return;}
  assert.equal(slot,0x1f8);
 };
 const frames=createNativeFilmstripFrames(world),index=name=>frames.find(strip,name);
 return{heap,world,shell,s,strip,sounds,stops,draws,index,
  run:()=>createNativeKitchenPropPhases(world).invokeHost(actor,s.field3430.field0,8),
  draw:()=>createNativeKitchenPropPhases(world).invoke(actor,s.field0,0x74,{}, {}, {},0),
  select(name){frames.select(strip,index(name));const rect=frames.rectangle(strip,{},strip.field112);Object.assign(s,{field140:rect.field0,field144:rect.field4,field148:rect.field8,field14c:rect.fieldc});},
  tap(open){warm.execution.flag3c60=Number(open);if(restored)s.flag3c60=Number(open);},
  queued:()=>strip.field114.words.slice(strip.field114.field98,strip.field114.field90)};
}

for(const restored of [false,true]){
 const edition=restored?'restored':'stock';
 test(`${edition} Kitchen cancels an active drip, its sound and its queued frames, then resumes when enabled`,()=>{
  const f=fixture(restored);f.s.field3c64=0;f.run();
  assert.deepEqual(f.queued(),[f.index('DripA'),f.index('DripA')+1]);
  assert.equal(f.s.field3c88,110,'the absent setting keeps native leaking enabled');
  f.select('DripA');f.shell.field368=110;f.run();
  const drip=f.sounds.find(sound=>sound.id===4||sound.id===5);assert.ok(drip);
  f.world.nativeGameplay={leakingFaucet:false};
  for(const offset of [0,1]){f.strip.field112=f.index('DripA')+offset;f.draw();}
  assert.deepEqual(f.draws,[],'both drip frames are hidden before another game tick');
  f.run();assert.deepEqual(f.stops,[drip.handle]);assert.equal(f.s.field3c88,-1);
  assert.equal(f.strip.field112,f.index('SinkA'));assert.deepEqual(f.queued(),[]);
  assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[452,99,593,160]);
  const sounds=f.sounds.length;
  for(let i=0;i<4;i++){f.shell.field368++;f.s.field3c64=0;f.run();}
  assert.equal(f.sounds.length,sounds);assert.deepEqual(f.stops,[drip.handle]);
  assert.deepEqual(f.queued(),[]);
  f.world.nativeGameplay.leakingFaucet=true;f.run();
  assert.deepEqual(f.queued(),[f.index('DripA'),f.index('DripA')+1]);
  assert.equal(f.s.field3c88,f.shell.field368+10);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 });

 test(`${edition} Kitchen suppresses a pending drip sound while manual pouring and its loop remain functional`,()=>{
  const f=fixture(restored);f.world.nativeGameplay={leakingFaucet:false};
  f.select('DripA');f.strip.field114.field90=2;f.strip.field114.words[0]=f.index('DripA');f.strip.field114.words[1]=f.index('DripA')+1;
  f.s.field3c88=f.shell.field368;f.tap(true);f.run();
  assert.equal(f.s.flag3c62,1);assert.deepEqual(f.queued(),[f.index('PourA')]);
  assert.ok(!f.sounds.some(sound=>sound.id===4||sound.id===5));
  f.select('PourA');f.shell.field368+=3;f.run();
  const loop=f.sounds.find(sound=>sound.id===1&&sound.loop===1);assert.ok(loop);
  assert.deepEqual(f.queued(),[f.index('PourB')]);
  f.select('PourB');f.draw();assert.ok(f.draws.includes(f.index('PourB')));
  f.tap(false);f.run();assert.equal(f.s.flag3c62,0);
  assert.deepEqual(f.stops,[loop.handle]);assert.equal(f.strip.field112,f.index('SinkA'));
  assert.deepEqual(f.queued(),[]);assert.ok(!f.sounds.some(sound=>sound.id===4||sound.id===5));
  assert.equal(f.heap.stackDiagnostics().frames,0);
 });
}

test('restored Kitchen keeps the open knob visible while its disabled drip is hidden',()=>{
 const f=fixture(true);f.world.nativeGameplay={leakingFaucet:false};f.tap(true);f.select('DripA');f.draw();
 assert.deepEqual(f.draws,[f.index('KnobA')+1]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('disabling a relocated sink drip preserves the frame anchor used by restored knob hit areas',()=>{
 const f=fixture(true);f.select('DripA');
 for(const key of ['field140','field148'])f.s[key]+=30;
 for(const key of ['field144','field14c'])f.s[key]+=15;
 f.world.nativeGameplay={leakingFaucet:false};f.run();
 assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[482,114,623,175]);
 assert.equal(f.strip.field112,f.index('SinkA'));assert.equal(f.heap.stackDiagnostics().frames,0);
});
