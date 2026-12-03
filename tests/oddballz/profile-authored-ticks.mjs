// Sample the measured ticks. Attribute self time only under the production world update and stage drawing roots.
import {Session} from 'node:inspector/promises';

export async function startProfile(){
 const session=new Session();session.connect();
 const interval=100,maxInterval=10*interval;
 await session.post('Profiler.enable');
 await session.post('Profiler.setSamplingInterval',{interval});
 await session.post('Profiler.start');
 return async()=>{
  try{
   const {profile}=await session.post('Profiler.stop');
   const parent=new Map(),byId=new Map(profile.nodes.map(node=>[node.id,node]));
   for(const node of profile.nodes)for(const child of node.children??[])parent.set(child,node.id);
   const phases={updateOddballzWorld:new Map(),drawOddballzWorld:new Map()};
   const retained=new Map(),excluded=new Map(),samples=new Map();
   const lines=new Map(),countedNodes=new Set();
   for(let i=0;i<profile.samples.length;i++){
    const leaf=byId.get(profile.samples[i]);
    for(let node=leaf;node;node=byId.get(parent.get(node.id))){
     const frame=node.callFrame,phase=phases[frame.functionName];
     if(!(phase instanceof Map)||!frame.url.endsWith('/oddballz/world.js'))continue;
     const f=leaf.callFrame,file=f.url.split('/').pop();
     const name=(f.functionName||'(anonymous)')+(file?' '+file+':'+(f.lineNumber+1):'');
     // A profile node has one caller chain. V8's optional source-line counts
     // cover all samples at that node, so collect them once per node.
     if(!countedNodes.has(leaf.id)&&leaf.positionTicks?.length){
      countedNodes.add(leaf.id);
      const key=frame.functionName+' '+name,counts=lines.get(key)??new Map();lines.set(key,counts);
      for(const {line,ticks} of leaf.positionTicks)counts.set(line,(counts.get(line)??0)+ticks);
     }
     const delta=profile.timeDeltas[i];
     phase.set(name,(phase.get(name)??0)+delta);
     if(delta>0&&delta<=maxInterval){
      const normal=retained.get(phase)??new Map();retained.set(phase,normal);
      normal.set(name,(normal.get(name)??0)+delta);
      samples.set(phase,(samples.get(phase)??0)+1);
     }else{
      const gaps=excluded.get(phase)??{count:0,ms:0};excluded.set(phase,gaps);
      gaps.count++;gaps.ms+=delta/1000;
     }
     break;
    }
   }
   return Object.fromEntries(Object.entries(phases).map(([name,times])=>{
    if(!times.size)throw Error('No CPU samples under '+name);
    const top=[...times].sort((a,b)=>b[1]-a[1]).slice(0,12);
    const normal=[...(retained.get(times)??[])].sort((a,b)=>b[1]-a[1]);
    return [name,{sampledMs:[...times.values()].reduce((sum,us)=>sum+us,0)/1000,
     intervalsUpToUs:maxInterval,retainedSamples:samples.get(times)??0,
     excludedIntervals:excluded.get(times)??{count:0,ms:0},
     filteredSelfMs:Object.fromEntries(normal.slice(0,12).map(([routine,us])=>[routine,us/1000])),
     topSelfMs:Object.fromEntries(top.map(([routine,us])=>[routine,us/1000])),
     hottestSourceLines:Object.fromEntries(top.flatMap(([routine])=>{
      const counts=lines.get(name+' '+routine);
      return counts?[[routine,[...counts].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([line,samples])=>({line,samples}))]]:[];
     }))}];
   }));
  }finally{session.disconnect();}
 };
}
