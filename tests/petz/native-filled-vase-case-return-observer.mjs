const base=w=>w?.[Symbol.for('petz.native.scopedWorldTarget')]??w;
const safe=(p,f)=>{try{return f();}catch(e){p.error=String(e?.stack??e);}};
export function observe(world,kind,actor,args,forward){
 const p=globalThis.__vaseReturn;if(!p||p.world!==base(world))return forward();
 const identity=safe(p,()=>p.identify(actor,kind));if(!identity)return forward();
 let row;safe(p,()=>{if(p.rows.length>=64){p.overflow=true;return;}row={index:p.rows.length,kind,identity,tick:p.tick(),argument:kind==='save'||kind==='remove'||kind==='delete'?args[1]:null,before:p.snapshot(identity),completed:false};p.rows.push(row);});
 const value=forward();
 safe(p,()=>{if(!row)return;if(kind==='delete'){p.retired.add(identity);row.after={retired:true};}else row.after=p.snapshot(identity);row.endIndex=p.rows.length;row.completed=true;});return value;
}

export function observeOption(world,name,forward){const p=globalThis.__vaseReturn;if(!p||p.world!==base(world)||!p.optionNames?.has(name))return forward();let row;safe(p,()=>{if(p.rows.length>=64){p.overflow=true;return;}row={index:p.rows.length,kind:'removeOption',name,tick:p.tick(),completed:false};p.rows.push(row);});const result=forward();safe(p,()=>{if(row){row.endIndex=p.rows.length;row.completed=true;}});return result;}
