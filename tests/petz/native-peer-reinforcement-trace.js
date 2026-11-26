// Test-only observer. Never replaces a world callback or draws randomness.
// Instrumented HTTP modules call record; every failure is contained here and
// again at the injected callsite. Wall-clock workloads remain diagnostic only.
export function createPeerReinforcementTrace({runtime,ids,maxEvents=2000}={}){
 if(!Array.isArray(ids)||!ids.length)throw TypeError('The peer trace needs the IDs of the pets it follows.');
 const events=[],counts={},pending=new Map(),failureDetails=[];let sequence=0,dropped=0,failures=0;
 const nil=p=>p===null||p===0;
 const target=p=>nil(p)||p===undefined?null:({id:p.execution?.field3694&65535,species:p.execution?.field3692&65535});
 function live(){const r=runtime?.();return{r,heap:r?.owners?.heap,actors:r?.owners?.manager?.actors?.slice(0,r.owners.manager.actorCount)??[]};}
 function ownerOf(raw,offset){const {heap,actors}=live();if(!heap)return null;for(const actor of actors){const execution=actor?.execution;if(!execution)continue;const length=heap.bytes(actor).byteLength;if(length<0x3696||!ids.includes(execution.field3694&65535)||length<0x4b68)continue;const p=offset===20?execution.field3d44:execution.field4b64?.field5bb7c;if(p===raw)return actor;}return null;}
 function pool(raw){const {heap}=live();if(!heap)throw Error('trace heap unavailable');const header=heap.bytes(raw,0,0x48),d=new DataView(header.buffer,header.byteOffset,header.byteLength),n=d.getInt32(0x28,true);if(n<0||n>4096)throw Error('trace pool bound');const p=heap.readPointer(raw,0x24);if(n===0)return[];const b=heap.bytes(p,0,n*4),data=new DataView(b.buffer,b.byteOffset,b.byteLength);return Array.from({length:n},(_,i)=>data.getInt32(i*4,true));}
 function capture(kind,...args){let actor,detail={};
  if(kind.startsWith('notification')){actor=args[0];if(kind==='notification'||kind==='notification-passed')detail={first:target(args[1]),second:target(args[2]),optional:args[3],extra:args[4]};else if(kind==='notification-gate'||kind==='notification-rng')detail={value:args[1]};}
  else if(kind==='reinforcement'){actor=args[0];detail={sourceGoal:args[1].field4,first:target(args[1].field8.fieldc),second:target(args[1].field18.fieldc),positive:args[2],gated:args[3],banner:args[4]};}
  else if(kind==='reinforcement-eligible'){actor=args[0];detail={eligible:!!args[1],sourceGoal:args[2]};}
  else if(kind==='personality'){actor=ownerOf(args[0],20);detail={sourceGoal:args[1].field4,positive:args[2],gated:args[3]};}
  else if(kind.startsWith('matrix-')){const [raw,reference,category,value,error]=args;actor=ownerOf(raw,0);detail={target:target(reference.fieldc),category,value};const current=pool(raw);if(kind==='matrix-enter'){let stack=pending.get(raw);if(!stack){stack=[];pending.set(raw,stack);}stack.push(current);}else{const stack=pending.get(raw),before=stack?.pop();if(!stack?.length)pending.delete(raw);detail.changes=before?current.flatMap((v,i)=>v!==(before[i]??0)?[{index:i,previous:before[i]??0,value:v}]:[]):null;detail.completed=kind==='matrix-complete';if(error)detail.error=error.nativeCode??String(error.message??error);}}
  const identity=target(actor);if(!identity||!ids.includes(identity.id))return;const goal=actor.execution.field3d50?.field14?.[0],entry={sequence:++sequence,kind,owner:identity.id,goal:goal?.field4,plan:goal?.field44,phase:goal?.field78,...detail};
  counts[kind]=(counts[kind]??0)+1;const ownerKey=identity.id+':'+kind;counts[ownerKey]=(counts[ownerKey]??0)+1;
  if(kind==='notification-gate'&&(typeof entry.value==='number'||typeof entry.value==='boolean')){const gate=(Number(entry.value)&255)?'notificationGateRejected':'notificationGatePassed';counts[gate]=(counts[gate]??0)+1;}
  if(kind==='matrix-complete'&&entry.target&&ids.includes(entry.target.id)&&entry.target.id!==identity.id){counts.peerMatrixCalls=(counts.peerMatrixCalls??0)+1;if(entry.changes?.length)counts.peerMatrixNumericChanges=(counts.peerMatrixNumericChanges??0)+1;}
  if(events.length<maxEvents)events.push(entry);else dropped++;
 }
 return{record(kind,...args){try{capture(kind,...args);}catch(error){failures++;if(failureDetails.length<16){let message='unavailable';try{if(typeof error==='string')message=error;else if(typeof error?.message==='string')message=error.message;}catch{}failureDetails.push({kind:typeof kind==='string'?kind.slice(0,80):'unknown',message:message.slice(0,240)});}}},snapshot(){return{diagnosticOnly:true,wallClockTimingMayDiffer:true,counts:{...counts},events:events.map(e=>({...e})),dropped,failures,failureDetails:failureDetails.map(e=>({...e})),pendingMatrixCalls:[...pending.values()].reduce((n,a)=>n+a.length,0)};}};
}

export function installPeerReinforcementTrace(options){const previous=globalThis.__petzPeerTrace,trace=createPeerReinforcementTrace(options);globalThis.__petzPeerTrace=trace;return{snapshot:()=>trace.snapshot(),restore(){if(globalThis.__petzPeerTrace===trace){if(previous===undefined)delete globalThis.__petzPeerTrace;else globalThis.__petzPeerTrace=previous;}}};}
