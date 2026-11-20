import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHartConstruction,NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {createNativeHartMating} from '../../web/petz/native-hart-mating.js';
import {createNativeHartUpdate} from '../../web/petz/native-hart-update.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativePetStateBounceDock} from '../../web/petz/native-pet-state-bounce-dock.js';
import {NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
const ansi=s=>new TextEncoder().encode(s+'\0');
// Sprite_Hart Host 5bb3a4: RunClicks 4e8740, RunAlways 4a7500, RunUpdate 4e8a80, on the
// real Hart construction and announcement (Start 4e8c00 sets the counter +3c7c to 100).
// The base Alpo phases run for real; the Hart's own root slots and the cursor's are observed.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeHartMatingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const actor=createNativeHartConstruction(world).construct(world.allocateNativePetConstruction(0x3f8c)),frame=new Uint8Array(24),d=new DataView(frame.buffer);d.setUint16(8,20,true);d.setUint16(10,10,true);
 const film={fieldc:1,field112:-1,field114:{field90:0,field98:0,words:Array(8).fill(-1)},field148:{field88:2,field84:[{field10:ansi('HartA'),field14:0,field1c:1,field18:frame},{field10:ansi('ButtA'),field14:5,field1c:2,field18:frame}]}};
 actor.execution.field3c24=film;world.global66ac48=actor;world.global66a810={manager:true};world.addNativeMatingHartToCurrentArea=()=>{};
 createNativeHartMating(world).show(actor,{field0:100,field4:200},ansi('Ann'),ansi('Bob'),ansi('Kits'));
 const s=actor.execution;Object.assign(s,{field140:50,field144:60,field148:250,field14c:260,field3c60:100,field3c64:200,field3c68:140,field3c6c:220});
 const calls=[],shell={field2f8:0,field2fc:0,flag2da:0,flag2db:0,field514:0},cursor={execution:{field0:NATIVE_CURSOR_TABLES.root}},keys={enter:false};
 const stop={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,field4:null,field8:null,fieldc:null};stop.field4=stop;stop.field8=stop;
 Object.assign(world,{getShlGlobals:()=>shell,getCursorSprite:()=>cursor,global66a338:cursor,global66a088:{fieldc:null},global66a098:stop,
  getAsyncKeyState:code=>code===13&&keys.enter?-32768:0,getForegroundWindow:()=>1,getWindowThreadProcessId:()=>9,getCurrentThreadId:()=>9,
  findNativeArea4ced30:(m,name)=>{calls.push(['find',m,name]);return {crib:true};},moveNativeHartToHost4cdf00:(...a)=>calls.push(['move',...a]),
  invokeNativeHartUpdateVirtual:(a,t,slot,...args)=>{calls.push([a===actor?'hart':a===cursor?'cursor':'other',t,slot,...args]);if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};}});
 const phases=[],api=createNativeHartUpdate(world,(host,n)=>{assert.equal(host,s.field3430);phases.push(n);});
 const counter=()=>{const b=heap.bytes(actor,0x3c7c,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 return{heap,world,actor,s,shell,stop,keys,calls,phases,api,counter,cursor};
}
const slots=(f,who)=>f.calls.filter(c=>c[0]===who).map(c=>c[2]);
test('RunUpdate counts +3c7c down from 100, plays cursor event 17 at 85, then dirties the button every update',()=>{
 const f=fixture();assert.equal(f.counter(),100);
 for(let n=99;n>=0;n--){f.calls.length=0;f.api.invoke(f.actor,NATIVE_HART_TABLES.host,8);assert.equal(f.counter(),n);
  assert.deepEqual(f.calls.map(c=>[c[0],c[2]]),n===85?[['cursor',0x2a8],['hart',0x1f8]]:[['hart',0x1f8]]);
  if(n===85)assert.deepEqual(f.calls[0].slice(1),[NATIVE_CURSOR_TABLES.root,0x2a8,0x11,-1]);}
 for(let i=0;i<3;i++){f.calls.length=0;f.api.invoke(f.actor,NATIVE_HART_TABLES.host,8);assert.equal(f.counter(),0);
  assert.deepEqual(f.calls.map(c=>c[2]),[0x48,0x1f8]);const r=f.calls[0][3];assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc,f.calls[0][4]],[100,200,140,220,1]);}
 assert.deepEqual(f.phases,Array(103).fill(8),'AlpoSprite::RunUpdate 4a7670 updates the children first');
});
test('RunClicks: the mouse over the Hart takes s_UserStop; the button and Enter wait for the counter',()=>{
 const f=fixture();f.world.resolveReferenceLinkHead=(a,offset)=>{assert.equal(a,f.actor);return f.s[`field${offset.toString(16)}`];};
 Object.assign(f.shell,{field2f8:120,field2fc:210,flag2da:1});f.keys.enter=true;
 f.api.invoke(f.actor,NATIVE_HART_TABLES.host,0);
 assert.equal(f.stop.fieldc,f.actor);assert.deepEqual(f.phases,[0]);assert.deepEqual(slots(f,'hart'),[0x28]);assert.equal(f.s.field3c70,0);assert.equal(f.shell.field514,0);assert.equal(f.calls.some(c=>c[0]==='move'),false);
});
function ready(){const f=fixture();const b=f.heap.bytes(f.actor,0x3c7c,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,0,true);f.world.resolveReferenceLinkHead=(a,offset)=>f.s[`field${offset.toString(16)}`];return f;}
test('RunClicks button: press, leave and return while held, release on it, then the Hart moves to the Crib',()=>{
 const f=ready(),click=(x,y,down,up)=>{Object.assign(f.shell,{field2f8:x,field2fc:y,flag2da:down,flag2db:up});f.calls.length=0;f.api.invoke(f.actor,NATIVE_HART_TABLES.host,0);return [f.s.field3c70,f.s.field3c74,f.s.flag3c78,slots(f,'hart').filter(x=>x===0x48).length];};
 assert.deepEqual(click(120,210,1,0),[1,1,0,1]);assert.equal(f.shell.field514,10);
 assert.deepEqual(click(10,10,0,0),[1,0,1,1],'held outside: frame back up, +3c78 set');
 assert.deepEqual(click(10,10,0,0),[1,0,1,0]);
 assert.deepEqual(click(120,210,0,0),[1,1,0,1],'back on the button');
 assert.deepEqual(click(120,210,0,1),[0,0,0,1],'released on it: state 2, then cleared by the move');
 assert.deepEqual(f.calls.filter(c=>c[0]==='find'||c[0]==='move').map(c=>c.slice(0,3)),[['find',f.world.global66a810,'Crib'],['move',f.world.global66a810,f.actor]]);
 assert.deepEqual(f.calls.at(-1).slice(3),[{crib:true},-1]);
});
test('RunClicks: released off the button, pressed outside, another sprite under the user, and Enter',()=>{
 let f=ready();const run=()=>{f.calls.length=0;f.api.invoke(f.actor,NATIVE_HART_TABLES.host,0);};
 Object.assign(f.shell,{field2f8:120,field2fc:210,flag2da:1});run();Object.assign(f.shell,{field2f8:5,field2fc:5,flag2da:0,flag2db:0});run();Object.assign(f.shell,{flag2db:1});run();
 assert.deepEqual([f.s.field3c70,f.s.field3c74,f.s.flag3c78],[0,0,0]);assert.equal(f.calls.some(c=>c[0]==='move'),false);
 f=ready();Object.assign(f.shell,{field2f8:120,field2fc:210,flag2da:1});run();Object.assign(f.shell,{field2f8:5,field2fc:5});run();
 assert.deepEqual([f.s.field3c70,f.s.field3c74,f.s.flag3c78],[0,0,0],'pressed outside while pressed: state cleared, frame decremented');
 f=ready();Object.assign(f.shell,{field2f8:120,field2fc:210,flag2da:1});run();f.world.global66a088.fieldc={grabbed:true};run();
 assert.deepEqual([f.s.field3c70,f.s.field3c74],[0,0]);assert.deepEqual(slots(f,'hart'),[0x48],'a held sprite: only the reset and its dirty');
 f=ready();f.keys.enter=true;run();assert.equal(f.calls.filter(c=>c[0]==='move').length,1);assert.equal(f.s.field3c70,0);
 f=ready();f.keys.enter=true;f.world.getWindowThreadProcessId=()=>3;run();assert.equal(f.calls.filter(c=>c[0]==='move').length,0,'Enter counts only while the game owns the foreground');
});
test('the shared world routing gives the Hart Host its phases; RunAlways is the Alpo history phase',()=>{
 const f=fixture(),routing=createNativeSharedWorldRouting(f.world,f.heap);let seen=null;
 const original=f.world.invokeNativeHartUpdateVirtual;f.world.invokeNativeHartUpdateVirtual=(...a)=>{seen=a[2];return original(...a);};
 // Phase 4 is the base Alpo history (4a7500): it marks the sprite dirty and records its rect.
 assert.doesNotThrow(()=>routing.hostServices.dispatchWorldSpriteUpdate(f.actor,f.s.field3430,4));assert.deepEqual([f.s.flag3666,f.s.flag3690,f.s.field3ba4],[1,1,1]);assert.equal(seen,null);
 assert.doesNotThrow(()=>routing.hostServices.dispatchWorldSpriteUpdate(f.actor,f.s.field3430,8));assert.equal(seen,0x1f8);assert.equal(f.counter(),99);
 assert.throws(()=>routing.hostServices.dispatchWorldSpriteUpdate(f.actor,f.s.field3430,12),/Host phase0\/4\/8/);
});
test('BounceDock +f8 on a non-pet AlpoSprite target is ScriptSprite::GetBallPoint 47f0c0',()=>{
 const gaze=[],world={getGazeBallOffset:(a,ballz,base,rect,ball)=>{gaze.push([a,ballz,base,ball]);return {x:(rect.left+ball)|0,y:(rect.top+1)|0};},invokeUnknownNativeBounceDockVirtual:(_a,t,slot)=>{throw Error(`unknown ${Number(t?.address??t?.rva).toString(16)} ${slot.toString(16)}`);}};
 const api=createNativePetStateBounceDock(world);
 for(const table of [NATIVE_HART_TABLES.root,NATIVE_CURSOR_TABLES.root,{module:{container:'Toyz/Yarn Ball.toy',sha256:'ce8102d4e1635abd8f769461428093a298381e8474c87c0034358a0cd382104e'},rva:0x34a0}]){
  const ballz={},target={execution:{field0:table,field3080:ballz,field140:10,field144:20,field148:30,field14c:40}},out={};gaze.length=0;
  assert.equal(api.invoke(target,table,0xf8,out,6),out);assert.deepEqual(out,{field0:16,field4:21});assert.deepEqual(gaze,[[target,ballz,0x31b8,6]]);
 }
 assert.throws(()=>api.invoke({execution:{field0:{address:0x123456}}},{address:0x123456},0xf8,{},6),/unknown 123456 f8/);
 assert.throws(()=>api.invoke({execution:{}},{module:{container:'Toyz/Yarn Ball.toy',sha256:'0'.repeat(64)},rva:0x34a0},0xf8,{},6),/unknown/,'a foreign module with the same RVA is not an identity');
});
