export const raw=w=>w[Symbol.for('petz.native.scopedWorldTarget')]??w;
export function observe(p,world,actor,body){
 let row=null;
 const safe=f=>{try{return f();}catch(e){if(p)p.error=String(e?.stack??e);}};
 safe(()=>{if(!p||raw(p.world)!==raw(world)||p.actor!==actor)return;if(p.rows.length>=128){p.overflow=true;return;}row={before:p.snapshot(),complete:false};p.rows.push(row);});
 try{const value=body();safe(()=>{if(row){row.after=p.snapshot();row.complete=true;}});return value;}
 catch(e){safe(()=>{if(row)row.threw=true;});throw e;}
}
