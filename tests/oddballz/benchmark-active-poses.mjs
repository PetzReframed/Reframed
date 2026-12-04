import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';

// node tests/oddballz/benchmark-active-poses.mjs <baseline revision>
// Pose construction on cache misses, with four independently retained poses per
// creature. All frames, rig data and states are authored here.
const root=new URL('../../',import.meta.url),path='web/oddballz/ballz.js',file=new URL(path,root);
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trimEnd();
const baseCommit=git('rev-parse','--verify',(process.argv[2]??'HEAD')+'^{commit}');
const sources=[git('show',baseCommit+':'+path),(await readFile(file,'utf8')).trimEnd()];
const pose=await Promise.all(sources.map(async source=>{
 const module=source.replace(/from '(\.\/[^']+)'/g,(_,name)=>"from '"+new URL(name,file).href+"'");
 return (await import('data:text/javascript;base64,'+Buffer.from(module).toString('base64'))).poseOddballzFrame;
}));
const baseBalls=67,header={balls:baseBalls,sizes:Int16Array.from({length:baseBalls},(_,i)=>14+i%23)};
const frames=Array.from({length:8},(_,f)=>({
 positions:Int16Array.from({length:baseBalls*3},(_,i)=>(i*19+f*(i%7))%163-81),
 sizeChanges:[[3,f],[27,-f]],
}));
const states=frames.map((_,i)=>({scale:219,ballScale:237,pan:i*9,roll:4-i,head:[i,-i*2,3]}));
const results=[];
for(const [count,balls] of [[1,68],[10,68],[100,68],[10,175],[10,350]]){
 const model=emptyOddballzLnzModel();
 Object.assign(model.keyBalls,{neck:36,butt:3});
 for(let i=0;i<baseBalls;i++)model.limbs[8][i]=Number(i%3===0);
 model.added=Array.from({length:balls-baseBalls},(_,j)=>({group:0,area:j%10,base:j%baseBalls,x:j%9,y:j%12,z:1,size:14}));
 const rigs=Array.from({length:count},()=>createOddballzBallz(header,model));
 for(let i=0;i<frames.length;i++){
  const args=[frames[i],rigs[0],model,states[i]],a=pose[0](...args),b=pose[1](...args);
  assert.equal(a.count,balls);assert.deepEqual(b,a);
 }
 const held=pose.map(()=>rigs.map(()=>Array(4))),steps=Math.max(8,Math.ceil(512/count));
 const samples=[];
 for(let round=0;round<10;round++){
  const ms=[];
  for(const id of round%2?[1,0]:[0,1]){
   const start=performance.now();
   for(let step=0;step<steps;step++)for(let i=0;i<count;i++){
    const f=(i+step)%frames.length;
    held[id][i][step%4]=pose[id](frames[f],rigs[i],model,states[f]);
   }
   ms[id]=(performance.now()-start)/(count*steps);
  }
  if(round>=2)samples.push({baselineMs:ms[0],candidateMs:ms[1]});
 }
 const retainedBytes=held.map(lane=>lane.flat().reduce((bytes,p)=>bytes+p.positions.buffer.byteLength+p.radii.buffer.byteLength,0));
 const ratios=samples.map(s=>s.candidateMs/s.baselineMs).sort((a,b)=>a-b);
 results.push({count,balls,posesPerSample:steps*count,retainedBytes,medianPairedRatio:(ratios[3]+ratios[4])/2,samples});
}
console.log(JSON.stringify({baseCommit,sourceHashes:sources.map(s=>createHash('sha256').update(s).digest('hex')),
 node:process.version,platform:process.platform,arch:process.arch,results},null,2));
