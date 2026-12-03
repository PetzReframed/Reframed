import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root=new URL('../../',import.meta.url),path='web/petz/native-palette-spans.js',file=new URL(path,root);
const revision=process.argv[2]??'HEAD';
const before=execFileSync('git',['show',revision+':'+path],{cwd:fileURLToPath(root),encoding:'utf8'});
const after=await readFile(file,'utf8');
async function load(source){
 const imports=source.replace(/from '([^']+)'/g,(_,relative)=>"from '"+new URL(relative,file).href+"'");
 return (await import('data:text/javascript;base64,'+Buffer.from(imports).toString('base64'))).copyNativeTextureSpanAt;
}
const drawers=[await load(before),await load(after)];
const palette=Uint8Array.from({length:1024},(_,i)=>(Math.imul(i+1,97)^(i>>>2))&255);
function sample(draw,texture,n,pixels){
 let source=13;
 const start=performance.now();
 for(let i=0;i<Math.min(12000,Math.ceil(900000/n));i++){
  source=(source+7)&511;
  draw(pixels,palette,(i%64)*3076+(i&3),texture,3,texture.length-3,source,n,i%2!==0,i%3?0:7);
 }
 return performance.now()-start;
}
const lengths=[12,24,48,96,128,256,512,1024],patterns={
 flat:i=>Math.floor(i/64)&255,
 stripes:i=>[6,19,8,37][i%4],
 fur:i=>((Math.imul(i>>2,213)^Math.imul(i,43)>>3)>>>0)%19,
 mixed:i=>(Math.imul(i+1,2654435761)>>>24),
};
for(const [pattern,index] of Object.entries(patterns)){
 const texture=Uint8Array.from({length:2048},(_,i)=>index(i));
 for(const length of lengths){
  const outputs=drawers.map(()=>new Uint8Array(200000)),times=[[],[]];
  for(let r=0;r<7;r++){
   for(const k of r%2?[1,0]:[0,1]){
    const ms=sample(drawers[k],texture,length,outputs[k]);
    if(r>=2)times[k].push(ms);
   }
   assert.deepEqual(outputs[0],outputs[1]);
  }
  const median=xs=>xs.sort((a,b)=>a-b)[2];
  console.log(JSON.stringify({pattern,length,beforeMs:median(times[0]),afterMs:median(times[1])}));
 }
}
