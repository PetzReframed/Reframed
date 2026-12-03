// node tests/oddballz/benchmark-settled-targets.mjs <pre-change revision>
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';

const root=new URL('../../',import.meta.url),path='web/oddballz/fudger.js',file=new URL(path,root);
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trimEnd();
const revision=git('rev-parse','--verify',(process.argv[2]??'HEAD')+'^{commit}');
const sources=[git('show',revision+':'+path),readFileSync(file,'utf8')];
assert.notEqual(sources[0].replaceAll('\r','').trimEnd(),sources[1].replaceAll('\r','').trimEnd(),'baseline matches current implementation');
const factories=await Promise.all(sources.map(async source=>{
 const rewritten=source.replace("from './raster.js'","from '"+new URL('raster.js',file).href+"'");
 return (await import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'))).createOddballzFudger;
}));
const fields=f=>Object.fromEntries(Object.entries(f).filter(([,v])=>typeof v!=='function'));
function step(make,input,edits){
 const f=make();Object.assign(f,{mode:1,target:input|0,velocity:-0,oldDirection:42},edits);
 let value,error;
 try{value=f.update(input);}catch(e){error=[e.name,e.message];}
 return {value,error,state:fields(f)};
}
let cases=0;
for(const input of [-2147483648,-129,-128,-1,-0,0,1,128,129,2147483647]){
 for(const type of [0,1,2])for(const edits of [{},{velocity:1},{velocity:-1},{target:(input|0)+1},
  {target:-0},{damping:-0},{damping:Infinity},{acceleration:NaN},{acceleration:-1},{acceleration:Number.MIN_VALUE},
  {min:-1,max:1},{lookahead:65535},{lookahead:-1,aimDisabled:true},{damping:Symbol.for('invalid damping')},
  {target:1.5},{once:true},{direction:1,reference:-1}]){
  const pair=factories.map(make=>step(make,input,{type,...edits}));
  assert.deepEqual(pair[1],pair[0]);cases++;
 }
}

const results=[];
for(const scene of ['settled','moving','near target']){
 const banks=factories.map(make=>make({defaultTarget:16,rate:400,steps:2,damping:90}));
 const samples=[];
 for(let round=0;round<12;round++){
  const time=[],sums=[];
  for(const id of round%2?[1,0]:[0,1]){
   const f=banks[id];f.velocity=0;let sum=0;
   const start=performance.now();
   for(let i=0;i<8192;i++){
    const input=scene==='settled'?16:scene==='near target'?15+(i&1)*2:(i%64)-16;
    sum+=f.update(input);
   }
   time[id]=performance.now()-start;sums[id]=sum;
  }
  assert.equal(sums[1],sums[0]);assert.deepEqual(fields(banks[1]),fields(banks[0]));
  if(round>=2)samples.push({baselineMs:time[0],candidateMs:time[1]});
 }
 const ratios=samples.map(s=>s.candidateMs/s.baselineMs).sort((a,b)=>a-b);
 results.push({scene,steps:8192,samples,medianPairedRatio:(ratios[4]+ratios[5])/2});
}
console.log(JSON.stringify({revision,cases,results},null,2));
