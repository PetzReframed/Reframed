// Compare the two intermediate CPU phases on identical eight-layer publications.
// Run from any directory with an optional Git baseline revision (default HEAD).
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {composeBrowserFrameMotion as working} from '../../web/petz/browser-frame-motion.js';

const root=new URL('../../',import.meta.url),path='web/petz/browser-frame-motion.js';
const revision=process.argv[2]??'HEAD';
const original=execFileSync('git',['show',revision+':'+path],{cwd:fileURLToPath(root),encoding:'utf8'});
const source=original.replace(/from (['"])(\.[^'"]+)\1/g,(_,quote,relative)=>'from '+quote+new URL(relative,new URL(path,root)).href+quote);
const {composeBrowserFrameMotion:baseline}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const width=640,height=360,base=new Uint8ClampedArray(width*height*4);
for(let i=0;i<base.length;i+=4)base.set([19,37,63,255],i);
function fixture(sparse){
 const owner=new Uint16Array(width*height),layers=[];
 for(let k=0;k<8;k++){
  const w=138,h=104,left=(k%4)*102-10,top=Math.floor(k/4)*87+11;
  const color=new Uint8Array(w*h*3),under=new Uint8Array(color.length),mask=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x;
   mask[i]=sparse?Number((x*3+y*7)%17===0):Number((x-68)**2+(y-50)**2<45**2);
   color.set([x,y,97+k],3*i);under.set([63,37,19],3*i);
   if(mask[i]&&left+x>=0)owner[(top+y)*width+left+x]=k+1;
  }
  layers.push({left,top,width:w,height:h,dx:k%2?11:-9,dy:k%3-1,z:k+1,moving:true,mask,color,under});
 }
 // Static foreground crosses the moving paint in every overlapping rectangle.
 for(let y=0;y<height;y++)for(let x=93;x<width;x+=103)owner[y*width+x]=20;
 return {width,height,owner,layers};
}
function measure(patch,fn,target){
 const start=performance.now();
 for(let i=0;i<12;i++)fn(patch,base,i%2?2/3:1/3,target);
 return performance.now()-start;
}
const median=values=>values.slice().sort((a,b)=>a-b)[values.length>>1];
for(const sparse of [false,true]){
 const patch=fixture(sparse),targets=[new Uint8ClampedArray(base.length),new Uint8ClampedArray(base.length)];
 for(const phase of [1/3,2/3])assert.deepEqual(working(patch,base,phase),baseline(patch,base,phase));
 const times=[[],[]],implementations=[baseline,working];
 for(let round=0;round<11;round++){
  for(const i of round%2?[1,0]:[0,1]){
   const elapsed=measure(patch,implementations[i],targets[i]);
   if(round>=4)times[i].push(elapsed);
  }
  assert.deepEqual(targets[0],targets[1]);
 }
 console.log(JSON.stringify({revision,mask:sparse?'sparse':'silhouette',phasesPerBatch:12,
  baselineMs:median(times[0]),workingMs:median(times[1]),samplesMs:times}));
}
