// node tests/oddballz/benchmark-bitmap-load.mjs <baseline revision>
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {readOddballzBitmapFrame} from '../../web/oddballz/art.js';

const cwd=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trimEnd();
const revision=git('rev-parse','--verify','--end-of-options',(process.argv[2]??'HEAD')+'^{commit}');
const prior=git('show',revision+':web/oddballz/art.js');
const old=await import('data:text/javascript;base64,'+Buffer.from(prior).toString('base64'));
const lanes=[old.readOddballzBitmapFrame,readOddballzBitmapFrame];
const rgb=Uint8Array.from({length:768},(_,i)=>Math.trunc(i/3)),colours={index:i=>i,lookup:new Uint8Array(4096)};
function bitmap(width,height,border){
 const stride=(width+3)&~3,bmp=new Uint8Array(1078+stride*height),view=new DataView(bmp.buffer);
 bmp.set([66,77]);view.setUint32(10,1078,true);view.setUint32(14,40,true);
 view.setInt32(18,width,true);view.setInt32(22,height,true);view.setUint16(26,1,true);view.setUint16(28,8,true);
 for(let i=0;i<256;i++)bmp.fill(i,54+i*4,57+i*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  bmp[1078+y*stride+x]=x<border||x>=width-border||y<border||y>=height-border?250:10+(y*7+x)%160;
 }
 return bmp;
}
const median=values=>{const sorted=values.slice().sort((a,b)=>a-b);return (sorted[3]+sorted[4])/2;};
for(const [width,height,border,count] of [[32,32,0,128],[128,64,0,96],[641,480,0,4],[1024,720,0,2],[641,480,8,4]]){
 const bmp=bitmap(width,height,border),frames=lanes.map(read=>read(bmp,rgb,colours));
 assert.deepEqual(frames[1],frames[0]);
 const times=[[],[]],ratios=[];
 for(let round=0;round<10;round++){
  const pair=[],outputs=[];
  for(const i of round%2?[1,0]:[0,1]){
   let sum=0;const start=performance.now();
   for(let n=0;n<count;n++)sum+=lanes[i](bmp,rgb,colours).pixels[n];
   pair[i]=(performance.now()-start)/count;outputs[i]=sum;
  }
  assert.equal(outputs[1],outputs[0]);
  if(round>=2){times[0].push(pair[0]);times[1].push(pair[1]);ratios.push(pair[1]/pair[0]);}
 }
 console.log(JSON.stringify({revision,width,height,border,readsPerSample:count,
  medianMs:times.map(median),medianPairedRatio:median(ratios)}));
}
