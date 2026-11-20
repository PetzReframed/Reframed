export function createProbe(actor,heap){
 const rows=[],owner=heap.owner(actor);let error=null,overflow=false,fault=null;
 const safe=f=>{try{return f();}catch(e){error??=String(e?.stack??e);return null;}};
 return{rows,get error(){return error;},get overflow(){return overflow;},get nativeFault(){return fault;},
 begin(a,p){return safe(()=>{if(a!==actor||p.field38!==13)return null;if(rows.length>=2400){overflow=true;return null;}if(heap.owner(a)!==owner)throw Error('Original pet owner changed');const row={index:rows.length,plan:p.field4,phase:p.field38,status:p.field34,target:heap.token(p.field14),state:a.stateMachine.field4,action:a.execution.field3030,frame:a.execution.field3084,complete:false};rows.push(row);return row;});},
 geometry(row,r,v,l,t,right,b){safe(()=>{if(row)Object.assign(row,{rect:[r.field0,r.field4,r.field8,r.fieldc],viewport:[v.left,v.top,v.right,v.bottom],intersection:[l,t,right,b]});});},
 complete(row,a,p){safe(()=>{if(row)Object.assign(row,{complete:true,afterPlan:p.field4,afterPhase:p.field38,afterStatus:p.field34,afterState:a.stateMachine.field4});});},
 fault(row,e){safe(()=>{fault=String(e?.stack??e);if(row)row.error=fault;});},
 accepted(plan,state,target){if(error||overflow||fault)return false;return rows.some(r=>r.complete&&r.intersection&&r.intersection[2]-r.intersection[0]>=30&&r.intersection[3]-r.intersection[1]>=30&&r.target===target&&r.plan===plan&&r.afterPlan===plan&&r.afterPhase===13&&r.state===state&&r.afterState===state);}
 };
}
