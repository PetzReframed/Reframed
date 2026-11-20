import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativeStackStorage,nativeStackWords} from '../../web/petz/native-stack-storage.js';
import {nativeScriptActionRecords} from '../../web/petz/native-script-action-storage.js';
import {createNativeSecondaryPlayback} from '../../web/petz/native-secondary-playback.js';
const END=0x40000063,REF=0x4000003e;
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),s=actor.execution;
 const words=values=>{const raw=alloc(values.length*4),view=nativeStackWords(raw);values.forEach((v,i)=>view[i]=v);return raw;};
 const stack=initial=>{const r=nativeStackStorage(alloc(0xa4));r.field0={address:0x5ab464};r.words=words([...initial,...Array(64-initial.length).fill(-99)]);Object.assign(r,{field84:-1,field90:initial.length,field94:64,field98:initial.length});return r;};
 const main=stack([91]),layer=stack([10,11]),source=words([777,4,10,11,END,3,20,END]),actions=alloc(32),selectors=words(Array(150).fill(0));
 Object.assign(nativeScriptActionRecords(actions)[0],{field4:2,field1a:0,field1c:1});nativeStackWords(selectors)[0]=1;
 Object.assign(actor.stackReset,{activeStack:main,normalActions:actions,selectorValues:selectors});actor.stackReset.secondaryStacks[0]=layer;
 Object.assign(s,{field0:{address:0x5b88c0},field33c4:source,field33a4:1,field2d54:1,field2d64:2,field2dc0:0,field2db8:0x12345678,field2d68:8,field2d7c:0,field2d90:3,field326c:8,field3280:11});
 return{heap,actor,s,main,layer,source,selectors,world:{},run(){return createNativeSecondaryPlayback(actor,this.world).stepCommands();}};
}
test('shared secondary exhaustion reinstalls selected native words without a restart callback',()=>{
 const f=fixture(),backing=f.layer.words,main=[...f.main.words];f.run();
 assert.deepEqual(f.layer.words.slice(0,f.layer.field90),[REF,-1,0,20]);assert.equal(f.layer.words,backing);
 assert.deepEqual([f.layer.field98,f.s.field2d90,f.s.field2dc0,f.s.field2d68,f.s.field326c,f.s.field3280],[0,2,1,8,8,11]);
 assert.equal(f.actor.stackReset.activeStack,f.main);assert.equal(f.s.field2d64,2);assert.equal(f.s.field2db8,0x12345678);assert.deepEqual([...f.main.words],main);
 f.run();assert.deepEqual([f.s.field2d68,f.s.field326c,f.s.field3280],[20,20,20]);
});
test('shared forever restart retains999, wraps selector150 and compacts the live queue',()=>{
 const f=fixture();f.s.field2d90=999;f.s.field2dc0=150;f.run();assert.equal(f.s.field2d90,999);assert.equal(f.s.field2dc0,1);assert.deepEqual(f.layer.words.slice(0,f.layer.field90),[REF,-1,0,20]);
});
test('command-tail exhaustion uses the same native installer and preserves partial failure mutations',()=>{
 const f=fixture();f.layer.words[0]=0x40000009;f.layer.words[1]=3;f.layer.field98=0;f.s.field306c=0;f.run();assert.equal(f.s.field306c,8);assert.equal(f.s.field2d90,2);assert.equal(f.layer.field98,0);
 const g=fixture();g.s.field33a4=6;g.s.field2d7c=5;assert.throws(()=>g.run(),/action table index/);assert.equal(g.s.field2d90,2);assert.equal(g.s.field2d7c,5);assert.equal(g.layer.field98,2);assert.equal(g.s.field2dc0,0);
});
test('explicit restart callbacks retain precedence and exact native arguments for shared actors',()=>{
 const f=fixture(),before=[...f.layer.words],calls=[];f.world.restartSecondaryStack=function(actor,...args){assert.equal(this,f.world);assert.equal(actor,f.actor);calls.push(args);};f.run();assert.deepEqual(calls,[[0,-1,2,0,-1]]);assert.deepEqual([...f.layer.words],before);assert.equal(f.s.field2dc0,0);
});
