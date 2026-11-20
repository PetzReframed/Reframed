const base=w=>w?.[Symbol.for('petz.native.scopedWorldTarget')]??w;
function safe(p,fn){try{return fn();}catch(e){p.error=String(e?.stack??e);}}
export function observe(world,kind,actor,forward){
 const p=globalThis.__feederDeparture;
 if(!p||p.world!==base(world))return forward();
 const selected=safe(p,()=>p.identify(actor,kind));
 if(!selected)return forward();
 let row;
 safe(p,()=>{if(p.rows.length>=32){p.overflow=true;return;}row={index:p.rows.length,kind,identity:selected,tick:p.tick(),before:p.snapshot(actor,kind),completed:false};p.rows.push(row);});
 const value=forward();
 safe(p,()=>{if(!row)return;if(kind==='delete'){p.retired.add(selected);row.after={retired:true};}else row.after=p.snapshot(actor,kind);row.completed=true;});
 return value;
}
