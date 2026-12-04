import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
const sourceFile=new URL('../../web/petz/native-scene-membership.js',import.meta.url);
const original=(await readFile(sourceFile,'utf8')).replace(/\r\n/g,'\n').replace(/(from\s*['"])(\.[^'"]+)(['"])/g,(_,a,s,b)=>a+new URL(s,sourceFile).href+b);
const guarded='    if (count > 0) {\n      put(allocation, 0, 0);\n      if (count < 16 || !tryClearNativePointerTail(allocation, count))\n        for (let i = 1; i < count; i++) put(allocation, i, 0);\n    }';
assert.equal(original.split(guarded).length,2);
async function lane(candidate,atEnd){
 const src=candidate?original:original.replace(guarded,'    for (let i = 0; i < count; i++) put(allocation, i, 0);');
 const {createNativeSceneMembership}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},api=createNativeSceneMembership(world);
 const terminal={flag8:0};
 const actor=()=>({execution:{field0:NATIVE_WEATHER_PARTICLE_TABLES.rain.root,flag1c8:0,field3430:terminal,field3b94:-1}});
 function tree(actors){const raw=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(raw,4*i,a));return {flag8:1,field114:actors.length,field110:raw};}
 const weather=Array.from({length:220},actor),top=Array.from({length:35},actor);
 const index=atEnd?34:12;
 top[index].execution.field3430=tree(weather);
 world.global66a810={field4:{fieldc:tree(top)}};
 const sequence=[...top.slice(0,index+1),...weather,...top.slice(index+1)];
 return {run(){api.collectOrdinals(world.global66a810);},verify(){sequence.forEach((a,i)=>assert.equal(a.execution.field3b94,i));}};
}
for(const atEnd of [false,true]){
 const lanes=await Promise.all([lane(false,atEnd),lane(true,atEnd)]);
 for(const l of lanes){for(let i=0;i<35;i++)l.run();l.verify();}
 const pairs=[];
 for(let r=0;r<8;r++){
  const ms=[];
  for(const i of [r%2,1-r%2]){
   const t=performance.now();for(let n=0;n<30;n++)lanes[i].run();ms[i]=performance.now()-t;
   lanes[i].verify();
  }
  pairs.push(ms);
 }
 console.log(JSON.stringify({atEnd,top:35,weather:220,collectsPerBlock:30,pairs}));
}
