// Passive equivalent of native-frame-point-virtuals +34 (48d490): signed RECT midpoint.
// +318 rooting origin delegates to this same +34; no extra native virtual is invoked.
export function anchor(s){const right=s.field148,left=s.field140,top=s.field144,bottom=s.field14c;if(![right,left,top,bottom].every(Number.isInteger))throw Error('Native position requires signed integer bounds');return[Math.trunc(((right+left)|0)/2)|0,Math.trunc(((bottom+top)|0)/2)|0];}
export function changedAnchor(row,s){const point=anchor(s);return row.anchor&&point.some((n,i)=>n!==row.anchor[i])?point:null;}
export function createProbe({actor,heap,shell}){
 const allocation=heap.owner(actor),p={rows:[],error:null,nativeFault:null,overflow:false,tracking:false,ambiguous:false};
 p.queue=gm=>{if(p.tracking&&gm.field10===actor)p.ambiguous=true;};
 p.begin=(d,a,plan)=>{if(a!==actor||d.field0.rva!==0x8dbc)return null;if(p.rows.length>=2048){p.overflow=true;return null;}if(heap.owner(a)!==allocation)throw Error('Pig allocation changed');const row={id:p.rows.length,tick:shell.field368,phase:plan.field38,status:plan.field34,mode:plan.field28,plan:plan.field4,points:[],completed:false,movement:null,ended:false};p.rows.push(row);return row;};
 p.point=(row,point,l,t,r,b,inside)=>{if(row)row.points.push({point:[point.field0,point.field4],viewport:[l,t,r,b],inside:Boolean(inside)});};
 p.movement=(row,x,y)=>{if(row)row.movement=[x,y];};
 p.complete=row=>{if(row){if(heap.owner(actor)!==allocation)throw Error('Pig allocation changed');row.anchor=anchor(actor.execution);row.rect=[actor.execution.field140,actor.execution.field144,actor.execution.field148,actor.execution.field14c];row.completed=true;}};
 p.fault=(row,error)=>{p.nativeFault=String(error);if(row)row.error=String(error);};
 p.end=row=>{if(row)row.ended=true;};
 p.accepted=()=>!p.error&&!p.nativeFault&&!p.overflow&&!p.ambiguous?p.rows.find(row=>row.completed&&row.ended&&row.phase===0&&row.points.length===2&&row.points.every(v=>v.inside)&&row.movement&&row.movement.every((n,i)=>n===row.points[0].point[i]))??null:null;
 return p;
}
