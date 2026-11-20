import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {composedFixture} from './native-mating-continuation-fixture.js';
const specs=[['look-at-lover',0,48,328,0x6e0],['sleep-together',40,81,360,0x6e0],['circle-together',4,17,332,0x6e0],['runaway-flirt',8,75,348,0x690],['nudged',4,61,0,0x6e0],['drop-zone',0,22,4,0x6b4],['go-to-sprite',8,28,32,0x65c],['investigate-sprite',16,43,44,0x6e0],['chase-flirt',0,14,4,0x690],['emotional',4,8,0,0x6e0],['follow-sprite',4,26,0,0x720],['enter-pet-door',8,20,48,0x688],['stalk-attack-sprite',4,92,12,0x6ec],['be-on-ledge',8,5,92,0x6f8],['sharpen-claws',4,78,132,0x654]];
for(const[file,phase,id,bytes,slot]of specs){
 const url=new URL('../../web/petz/native-plan-'+file+'.js',import.meta.url),source=await readFile(url,'utf8'),module=await import(url.href),factory=module[source.match(/export function (createNativePlan\w+)/)[1]];
 for(const failure of [false,true])test(file+' action keeps caller until actual Mate save '+(failure?'failure':'completion'),()=>{
  const f=composedFixture(),w=f.world,a=f.mother,s=a.execution;let calls=0;
  const plan={field4:id,field34:1,field38:phase,field14:f.father,field24:f.father,field28:0,field2c:0,field30:0,flag6e:1};
  s.field4aec=f.father;
  const child=(actor,table,current,...args)=>{
   if(current!==slot)return 0;
   return(function*(){calls++;assert.equal(calls,1);assert.equal(actor,a);yield* f.run();})();
  };
  for(const match of source.matchAll(/['"](getNative\w+StackBytes)['"]/g))w[match[1]]=(...args)=>new Uint8Array(args.at(-1));
  for(const match of source.matchAll(/['"](invokeNative\w+Virtual)['"]/g))if(!match[1].includes('Manager')&&!match[1].includes('Area'))w[match[1]]=child;
  w.getNativeNullSprite=()=>null;
  if(failure)w.saveNativeMatingPet=function*(){yield {kind:'durable-save'};throw {nativeCode:5};};
  const task=factory(w).executeTask(a,plan);
  assert.equal(task.next().value.kind,'durable-save');assert.equal(calls,1);assert.equal(f.h.stackDiagnostics().frames,3+(bytes?1:0));assert.equal(f.events.some(e=>e[0]==='hart'),false);assert.equal(plan.field38,phase);
  if(failure)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);
  assert.equal(calls,1);assert.equal(f.events.filter(e=>e[0]==='hart').length,failure?0:1);assert.equal(f.h.stackDiagnostics().frames,0);
 });
}
