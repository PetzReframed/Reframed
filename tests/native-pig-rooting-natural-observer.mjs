import {createSelectedEpisode} from './native-pig-rooting-episode-tracker.mjs';
import {createProbe,changedAnchor} from './native-pig-rooting-probe.mjs';
export function createNaturalProbe({actor,heap,shell,manager,goalId,validResident,now=()=>performance.now(),maxUpdates=6000,maxMilliseconds=300000,maxGenerations=32}){
 const initialOwner=heap.owner(actor),begin=now(),startTick=shell.field368,frames=[],generations=[];let worldFrame=null;
 const data={enabled:true,error:null,nativeFault:null,overflow:false,updates:0,startTick,endReason:null,capacity:null,generations,proof:null};
 const fail=error=>{data.error??=String(error);data.enabled=false;};
 const safe=f=>{try{return f();}catch(error){fail(error);return null;}};
 const exhaust=(reason,generation=null,retained=null,limit=null)=>{data.overflow=true;data.enabled=false;data.endReason='observation capacity exhausted';data.capacity??={reason,generation,retained,limit};};
 const inspect=()=>{for(const g of generations){if(g.lineage.data.error||g.probe.error)fail(g.lineage.data.error??g.probe.error);if(g.probe.nativeFault){data.nativeFault??=g.probe.nativeFault;data.enabled=false;}if(g.lineage.data.overflow)exhaust('lineage-events',g.id,g.lineage.data.events.length,2048);if(g.probe.overflow)exhaust('plan-rows',g.id,g.probe.rows.length,2048);}return !data.error&&!data.nativeFault&&!data.overflow;};
 const check=()=>{if(!inspect())return false;if(heap.owner(actor)!==initialOwner)throw Error('Original Pig allocation changed');if(!validResident())throw Error('Original Pig no longer valid resident');return true;};
 const active=()=>generations.filter(g=>!g.lineage.data.loss&&!g.lineage.data.error&&!g.lineage.data.overflow);
 const parentsComplete=g=>g.parents.every(row=>row.completed&&row.ended);
 const api={data,worldBegin(){if(!data.enabled)return null;if(worldFrame){fail('Overlapping world updates');return null;}return worldFrame={completed:false,ended:false};},worldEnd(row,completed){if(!row)return;row.completed=completed;row.ended=true;if(worldFrame!==row)fail('World update ancestry mismatch');worldFrame=null;if(!completed){data.nativeFault??='World update abandoned or failed';data.enabled=false;}},get error(){return data.error;},set error(value){fail(value);},
  enter(kind,gm,input){if(!data.enabled||gm!==manager)return null;return safe(()=>{if(!check())return null;const row={kind,completed:false,ended:false,children:active().map(g=>[g,g.lineage.enter(kind,gm,input)])};frames.push(row);return row;});},
  leave(row,completed){if(!row)return;safe(()=>{if(frames.pop()!==row)throw Error('Interleaved queue ancestry');row.completed=completed;row.ended=true;for(const[g,child]of row.children)g.lineage.leave(child,completed);if(!completed){data.nativeFault??='queue operation failed or abandoned';data.enabled=false;}});},
  copyBefore(gm,source,destination){if(!data.enabled||gm!==manager)return null;return safe(()=>active().map(g=>[g,g.lineage.copyBefore(gm,source,destination)]));},
  copyAfter(rows){if(rows)safe(()=>{for(const[g,row]of rows)g.lineage.copyAfter(row);});},
  clear(gm,index){if(data.enabled&&gm===manager)safe(()=>{for(const g of active())g.lineage.clear(gm,index);});},
  written(gm,input,index){if(!data.enabled||gm!==manager||input.field4!==goalId)return;safe(()=>{if(!check())return null;if(generations.length>=maxGenerations){exhaust('generations',null,generations.length,maxGenerations);return;}const lineage=createSelectedEpisode({manager,goalId});lineage.borrow(input);try{lineage.written(gm,input,index);}finally{lineage.release();}const probe=createProbe({actor,heap,shell});generations.push({id:generations.length+1,tick:shell.field368,parents:frames.slice(),lineage,probe,accepted:null,movement:null});});},
  fault(...args){const error=args.length>1?args[1]:args[0];data.nativeFault??=String(error);data.enabled=false;},
  begin(descriptor,a,plan){if(!data.enabled||a!==actor||descriptor.field0.rva!==0x8dbc)return null;return safe(()=>{if(!check())return null;const candidates=active().filter(g=>g.lineage.current());if(candidates.length>1)throw Error('Ambiguous current generation');const g=candidates[0];if(!g)return null;const row=g.probe.begin(descriptor,a,plan);if(!row){inspect();return null;}row.worldParent=worldFrame;return{g,row,phase:null};});},
  phase(handle,phase){if(handle)handle.phase=phase;},
  point(handle,...args){if(handle)handle.g.probe.point(handle.row,...args);},movement(handle,...args){if(handle)handle.g.probe.movement(handle.row,...args);},
  complete(handle){if(handle)safe(()=>{handle.g.probe.complete(handle.row);handle.row.actualPhase=handle.phase;});},
  end(handle){if(handle)handle.g.probe.end(handle.row);},
  tick(){if(!data.enabled)return;safe(()=>{if(!check())return null;data.updates=shell.field368-startTick;const elapsed=now()-begin;if(data.updates>maxUpdates||elapsed>maxMilliseconds){data.enabled=false;data.endReason='fixed observation bound';return;}for(const g of active()){
   if(!parentsComplete(g)||!g.lineage.current())continue;
   if(!g.accepted){const row=g.probe.accepted();if(row&&row.actualPhase===0&&row.worldParent?.completed&&row.worldParent.ended)g.accepted=row;}
   else if(!g.movement&&manager.field14[0].field40.field4===g.accepted.plan){const point=changedAnchor(g.accepted,actor.execution);if(point){g.movement={tick:shell.field368,point};data.proof={generation:g.id,phase0:g.accepted.id,movement:g.movement};data.enabled=false;data.endReason='same-generation phase0 and movement';}}
  }if(data.updates===maxUpdates){data.enabled=false;data.endReason??='fixed observation bound';}});},
  status(){inspect();return{enabled:data.enabled,error:data.error,nativeFault:data.nativeFault,overflow:data.overflow,capacity:data.capacity,updates:data.updates,startTick,endReason:data.endReason,proof:data.proof,generationCount:generations.length,retainedPlanRows:generations.reduce((n,g)=>n+g.probe.rows.length,0),retainedLineageEvents:generations.reduce((n,g)=>n+g.lineage.data.events.length,0)};},
  snapshot(){return {...api.status(),generations:generations.map(g=>({id:g.id,tick:g.tick,lineage:g.lineage.data,parents:g.parents.map(r=>({kind:r.kind,completed:r.completed,ended:r.ended})),rows:g.probe.rows,accepted:g.accepted,movement:g.movement}))};}
 };return api;
}
