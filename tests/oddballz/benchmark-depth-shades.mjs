import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';

// node tests/oddballz/benchmark-depth-shades.mjs <baseline revision>
// One depth-order and shade pass per visible creature per animation frame.
const root=new URL('../../',import.meta.url),path='web/oddballz/draw.js',file=new URL(path,root);
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trimEnd();
const baseline=git('rev-parse','--verify',(process.argv[2]??'HEAD')+'^{commit}');
const implementations=await Promise.all([git('show',baseline+':'+path),await readFile(file,'utf8')].map(source=>{
 const absolute=source.replace(/from '(\.\/[^']+)'/g,(_,name)=>"from '"+new URL(name,file).href+"'");
 return import('data:text/javascript;base64,'+Buffer.from(absolute).toString('base64'));
}));
const balls=68,ballz={balls,added:0},model={keyBalls:{chest:0,butt:1,jaw:-1},zShadeSlope:100};
const rounds=8,results=[];
for(const [scene,count] of [['still',10],['moving',1],['moving',10],['moving',100],['integer boundaries',10]]){
 const frames=Array.from({length:12},(_,f)=>{
  const positions=new Int16Array(3*balls);
  for(let i=2;i<balls;i++){
   const moving=scene==='still'?0:Math.round(32*Math.sin((i%9+1)*f/6+i*.24));
   positions[3*i+2]=scene==='integer boundaries'?5*((i%7)-3+(f%2?4:0)):Math.round(60*Math.sin(i/6))+moving;
  }
  return {positions,zRange:scene==='integer boundaries'?126:174};
 });
 const lanes=implementations.map(m=>Array.from({length:count},()=>m.createOddballzDrawState()));
 function frame(id,f){
  for(let i=0;i<count;i++)implementations[id].orderOddballzBalls(lanes[id][i],frames[(f+i)%frames.length],ballz,model);
 }
 const reads=[0,0],write=DataView.prototype.setFloat64;
 for(let f=0;f<frames.length;f++){
  for(const id of [0,1]){
   implementations[id].oddballzShadeSlope(model.zShadeSlope);
   DataView.prototype.setFloat64=function(...args){reads[id]++;return write.apply(this,args);};
   try{frame(id,f);}finally{DataView.prototype.setFloat64=write;}
  }
  for(let i=0;i<count;i++)for(const key of ['order','shade','depth'])assert.deepEqual(lanes[1][i][key],lanes[0][i][key]);
 }
 const samples=[],cycles=Math.max(1,Math.ceil(100/count));
 for(let round=0;round<rounds+2;round++){
  const ms=[];
  for(const id of round%2?[1,0]:[0,1]){
   const start=performance.now();
   for(let cycle=0;cycle<cycles;cycle++)for(let f=0;f<frames.length;f++)frame(id,f);
   ms[id]=(performance.now()-start)/(cycles*frames.length);
  }
  if(round>=2)samples.push({baselineMs:ms[0],candidateMs:ms[1]});
 }
 const ratios=samples.map(s=>s.candidateMs/s.baselineMs).sort((a,b)=>a-b);
 results.push({scene,count,balls,validatedFrames:frames.length,x87Quotients:{baseline:reads[0],candidate:reads[1]},
  medianPairedRatio:(ratios[3]+ratios[4])/2,samples});
}
console.log(JSON.stringify({baseline,node:process.version,platform:process.platform,arch:process.arch,results},null,2));
