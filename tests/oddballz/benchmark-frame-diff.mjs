import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';

// node tests/oddballz/benchmark-frame-diff.mjs <baseline revision>
const root=new URL('../../',import.meta.url),path='web/oddballz/playpen.js',file=new URL(path,root);
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trimEnd();
const baselineCommit=git('rev-parse','--verify',(process.argv[2]??'HEAD')+'^{commit}');
const baseline=git('show',baselineCommit+':'+path),candidate=(await readFile(file,'utf8')).trimEnd();
async function load(source){
 const absolute=source.replace(/from (['"])(\.[^'"]+)\1/g,(_,quote,path)=>'from '+quote+new URL(path,file).href+quote);
 return (await import('data:text/javascript;base64,'+Buffer.from(absolute).toString('base64'))).updateOddballzShownPicture;
}
const diff=[await load(baseline),await load(candidate)];
const width=960,height=540,size=width*height,framesPerSample=8;
const palette=Uint32Array.from({length:256},(_,i)=>0xff000000+Math.floor(i/2)*0x010101);
const scenarios=['separated sprites','side-by-side sprites','single sprite','dense','alternating isolated pixels','unaligned separated sprites','idle'];
function frames(name){
 const offset=Number(name.startsWith('unaligned'));
 const pair=Array.from({length:2},()=>new Uint8Array(size+offset).subarray(offset));
 for(let i=0;i<size;i++)pair[0][i]=(i*11+(i>>>10))&255;
 pair[1].set(pair[0]);
 if(name.includes('sprite')){
  // Move patterned discs three pixels against the same stationary background.
  const centres=[[80,64]];
  if(name!=='single sprite')centres.push([width-140,name==='side-by-side sprites'?64:height-120]);
  for(let step=0;step<2;step++)for(const [x,y] of centres){
   for(let dy=-32;dy<=32;dy++)for(let dx=-32;dx<=32;dx++)if(dx*dx+dy*dy<=32*32)
    pair[step][(y+dy)*width+x+step*3+dx]=64+((dx+dy+64)%19);
  }
 }else if(name==='dense'){
  for(let i=0;i<size;i++)pair[1][i]^=239;
 }else if(name==='alternating isolated pixels'){
  // Alternate changed and unchanged four-byte words, forcing many short runs.
  for(let i=0;i<size;i+=8)pair[1][i]^=7;
 }
 return pair;
}
function lane(update,pair){
 const shown=new Uint8Array(size+pair[0].byteOffset).subarray(pair[0].byteOffset);
 shown.set(pair[0]);
 const words=Uint32Array.from(shown,index=>palette[index]);
 return {shown,words,draw:step=>update(pair[step],shown,words,palette,width,height)};
}
function median(values){
 const sorted=[...values].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);
 return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
}
const results=[];
for(const name of scenarios){
 const pair=frames(name),lanes=diff.map(update=>lane(update,pair));
 for(const step of [1,0]){
  assert.deepEqual(lanes[0].draw(step),lanes[1].draw(step),name+' bounds');
  assert.deepEqual(lanes[1].words,lanes[0].words,name+' colours');
  for(const l of lanes)assert.deepEqual(l.shown,pair[step],name+' index history');
 }
 const samples=[];
 for(let round=0;round<10;round++){
  const order=round%2?[1,0]:[0,1],ms=[];
  for(const id of order){
   const start=performance.now();
   for(let i=0;i<framesPerSample;i++)lanes[id].draw((i+1)%2);
   ms[id]=(performance.now()-start)/framesPerSample;
  }
  if(round>=2)samples.push({baselineMs:ms[0],candidateMs:ms[1]});
 }
 results.push({name,samples,medianBaselineMs:median(samples.map(s=>s.baselineMs)),
  medianCandidateMs:median(samples.map(s=>s.candidateMs)),medianPairedRatio:median(samples.map(s=>s.candidateMs/s.baselineMs))});
}
const hash=source=>createHash('sha256').update(source).digest('hex');
console.log(JSON.stringify({baselineCommit,baselineHash:hash(baseline),candidateHash:hash(candidate),node:process.version,
 platform:process.platform,arch:process.arch,width,height,framesPerSample,results},null,2));
