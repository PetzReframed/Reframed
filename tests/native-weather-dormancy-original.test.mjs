import test from 'node:test';
import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativeWeatherDormancy} from '../web/native-weather-dormancy.js';
import {createNativeOberonInitialization} from '../web/native-oberon-initialization.js';
import {nativeWeatherParticleKind} from '../web/native-weather-particles.js';

// Fast weather (port addition, native-weather-dormancy.js) against the original
// path: the saved test male cat goes to the Back Yard, idles, has rain and snow
// started and stopped through the weather controller's own bytes and makers,
// goes back to the Family Room and returns. The same script runs with the
// switch off and on (switched off and on again once mid-run); every update's
// published frame hash, random draw count and the hash of every random value
// must match, and so must every live actor's bytes at the end once the parked
// particles are woken, with pointer tokens (the skipped temporary allocations
// number later tokens differently) masked.
const fnv=(h,d)=>{const v=new Int32Array(d.buffer,d.byteOffset,d.byteLength>>2);for(let k=0;k<v.length;k++)h=Math.imul(h^v[k],16777619);return h>>>0;};
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const runs={};
function script(fast){
 return context=>observePlayerInteraction(context,async owners=>{
  const {world,heap,step}=owners,trace=[],parked={};
  const dormancy=fast?world.nativeWeatherDormancy=createNativeWeatherDormancy(world):null;
  const scene=await installOriginalScene(owners,'backYard',{toys:['Watering Can','Flowers','Stick']});
  let frames=0,fh=0x811c9dc5,last,draws=0,rh=0x811c9dc5;
  Object.defineProperty(world,'lastFamilyFrame',{configurable:true,get(){return last;},set(v){last=v;fh=fnv(fh,v);frames++;}});
  const rnd=world.nextRandom;world.nextRandom=function(...a){draws++;const v=rnd.apply(this,a);rh=Math.imul(rh^v,16777619);return v;};
  const run=(tag,n)=>{for(let i=0;i<n;i++){step(tag+i,{x:5,y:5},false);trace.push(`${tag}${i} ${frames}/${fh.toString(16)}/${draws}/${(rh>>>0).toString(16)}`);}if(dormancy)parked[tag]=dormancy.count;};
  const here=()=>world.global66a810.field4.fieldc;
  scene.travel();for(let n=0;n<10&&here()!==scene.room;n++)step(`go${n}`,{x:100,y:100},false);
  assert.equal(here(),scene.room,'the Back Yard is entered');
  run('idle',40);
  if(dormancy){dormancy.setEnabled(false);run('off',3);dormancy.setEnabled(true);}else run('off',3);
  run('settle',12);
  // Rain and snow, as 4f1b80 starts them (+2d8 on each maker, controller bytes +c/+d),
  // with the duration +1c long enough that the controller does not stop them.
  const controller=scene.room.field9b8,bytes=heap.bytes(controller,0,0x44),view=new DataView(bytes.buffer,bytes.byteOffset,0x44);
  const rain=heap.readPointer(controller,4),snow=heap.readPointer(controller,0);
  view.setInt32(0x1c,59,true);bytes[0xc]=1;bytes[0xd]=1;rain.execution.flag3c6c=1;snow.execution.flag3c6c=1;
  run('weather',140);
  // The stop (+2dc on each maker): the makers and every particle's +3c74 cleared.
  for(const maker of [rain,snow]){const s=maker.execution;s.flag3c6c=0;for(let i=0;i<s.field3c78;i++)heap.readPointer(s.field3c60,i*4).execution.flag3c74=0;}
  bytes[0xc]=0;bytes[0xd]=0;
  run('stopped',150);
  createNativeOberonInitialization(world).request(world.global66a810,ansi('Family Room'));
  for(let n=0;n<10&&here()===scene.room;n++)step(`out${n}`,{x:100,y:100},false);
  assert.notEqual(here(),scene.room,'the Back Yard is left');
  run('family',10);
  scene.travel();for(let n=0;n<10&&here()!==scene.room;n++)step(`back${n}`,{x:100,y:100},false);
  assert.equal(here(),scene.room,'the Back Yard is entered again');
  run('again',30);
  const live=[...Array(here().field114).keys()].map(i=>heap.readPointer(here().field110,i*4)).filter(a=>a&&nativeWeatherParticleKind(a.execution.field0)).length;
  dormancy?.setEnabled(false);
  const m=world.global66a810,seen=new Set();let masked=0x811c9dc5;
  for(const a of heap.pointerWords(m.field4c).slice(0,m.field50)){if(!a)continue;let own;try{own=heap.owner(a);}catch{continue;}if(seen.has(own))continue;seen.add(own);
   const b=heap.bytes(own),pad=new Uint8Array((b.length+3)&~3);pad.set(b);const w=new Int32Array(pad.buffer);for(let k=0;k<w.length;k++){const u=w[k]>>>0;if(u>=0x80000000&&u<0x90000000)w[k]=0;}masked=fnv(masked,pad);}
  runs[fast?'on':'off']={trace,parked,masked,live,actors:seen.size};
 });
}
test('Fast weather off: the original path',script(false));
test('Fast weather on: parked particles',script(true));
test('Fast weather leaves frames, random draws and actor state unchanged',()=>{
 const {off,on}=runs;assert.ok(off&&on,'both runs completed');
 assert.equal(on.trace.length,off.trace.length);
 for(let i=0;i<off.trace.length;i++)assert.equal(on.trace[i],off.trace[i],`update ${off.trace[i].split(' ')[0]}`);
 assert.equal(on.masked,off.masked,'every live actor byte but pointer tokens');assert.equal(on.actors,off.actors);assert.equal(on.live,320);
 // All 320 idle particles park; falling ones wake; fallen ones park again; a new visit's park too.
 assert.equal(on.parked.idle,320);assert.ok(on.parked.weather<320,'falling particles are awake');assert.ok(on.parked.stopped>on.parked.weather,'fallen rain parks again (snow falls for 490 updates)');assert.equal(on.parked.again,320);
 console.log('parked',JSON.stringify(on.parked));
 assert.ok(Number(off.trace.at(-1).split('/')[2])>Number(off.trace[0].split('/')[2]),'random draws happen');
});
