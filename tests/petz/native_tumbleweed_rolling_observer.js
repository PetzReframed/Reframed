(R,C,G)=>{
 const {world,heap}=R.owners, rows=[],decisions=[],continued=[];
 const p=G.__tumbleProbe={rows,decisions,continuations:continued,error:null,overflow:false,owner:null,actor:null};
 const same=w=>(w?.[Symbol.for('petz.native.scopedWorldTarget')]??w)===world;
 function record(list,value){if(list.length>=6000){p.overflow=true;return;}list.push(value);}
 function safely(fn){try{fn();}catch(e){p.error??=String(e?.stack??e);}}
 function identify(a,w){if(!same(w)||a.execution.field0.module?.container!=='Toyz/Tumbleweedz.toy')return false;if(!p.actor){p.actor=a;p.owner=heap.owner(a);}return p.actor===a&&p.owner===heap.owner(a);}
 function fields(a){const s=a.execution;return{tick:R.snapshot().tick,token:heap.token(a),id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],physical:s.flag3669,direction:s.field3c68};}
 p.sample=(a,w)=>safely(()=>{if(identify(a,w))record(rows,fields(a));});
 p.decision=(a,w,r,s,percent,value)=>safely(()=>{if(identify(a,w))record(decisions,{...fields(a),rect:[r.field0,r.field4,r.field8,r.fieldc],viewport:[s.field2ac.left,s.field2b0,s.field2b4,s.field2b8],percent,value});});
 p.continued=(a,w)=>safely(()=>{if(identify(a,w))record(continued,fields(a));});
 p.completed=(a,w)=>safely(()=>{if(!same(w)||p.actor!==a)return;const last=continued.at(-1);if(last&&last.tick===R.snapshot().tick)last.completed=true;});
 G.__westTumbleGate={select:true,draws:[]};return true;
}
