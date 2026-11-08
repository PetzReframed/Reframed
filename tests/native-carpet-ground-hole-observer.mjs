const marker=Symbol.for('petz.native.scopedWorldTarget');
export function observe(world,kind,actor,args,original,scope=globalThis){
 const p=scope.__carpetHoleProof;let row=null,previous=null;
 if(p&&(p.world===world||p.world===world[marker]))try{
  const relevant=kind==='overlap'?actor===p.carpet:actor===p.hole&&args[0]===0x274&&p.active;
  if(relevant){if(p.rows.length>=64)p.overflow=true;else{row={kind,before:p.snapshot(actor),completed:false,parent:kind==='used'?p.active.index:null,index:p.rows.length};if(kind==='overlap')row.rectangle=['field0','field4','field8','fieldc'].map(k=>args[0][k]);else row.source=args[1];p.rows.push(row);if(kind==='overlap'){previous=p.active;p.active=row;}}}
 }catch(e){p.observerError=String(e?.stack??e);}
 try{const result=original(actor,...args);if(row)try{row.after=p.snapshot(actor);row.completed=true;}catch(e){p.observerError=String(e?.stack??e);}return result;}
 catch(e){if(row)row.nativeError=String(e?.stack??e);throw e;}
 finally{if(row&&kind==='overlap')p.active=previous;}
}
