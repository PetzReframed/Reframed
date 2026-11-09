let selected=null,rows=[],fault=null;
export function arm(R){if(selected)throw Error('Already armed');const{world:w,heap:h}=R.owners,a=w.global66a820,t=a.fieldc98.fieldc;if(!t||t.execution.field3b64!==a)throw Error('First linked scene-owned theme required');selected={a,t,h,owner:h.owner(t)};return read();}
function snapshot(){const{a,t,h,owner}=selected;if(h.owner(t)!==owner)throw Error('Original theme allocation replaced');return{token:h.token(t),area:h.token(a),host:h.token(t.execution.field3b64),linked:a.fieldc98.fieldc===t,id:t.execution.field3694&65535};}
export function observe(area,original){if(!selected||selected.a!==area)return original();let row;try{row={before:snapshot(),completed:false};rows.push(row);}catch(e){fault=String(e);}try{const value=original();try{if(row){row.after=snapshot();row.completed=true;}}catch(e){fault=String(e);}return value;}catch(e){if(row)row.error=String(e);fault=String(e);throw e;}}
export function read(){return{rows:structuredClone(rows),fault};}
