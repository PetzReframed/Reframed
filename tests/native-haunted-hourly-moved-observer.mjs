export const raw=w=>w[Symbol.for('petz.native.scopedWorldTarget')]??w;
export function observe(p,body){if(!p)return body();let row;try{if(p.rows.length>=5000)p.overflow=true;else{row={id:p.rows.length,before:p.snapshot(),complete:false};p.rows.push(row);}}catch(e){p.error=String(e?.stack??e);}
 try{const value=body();try{p.captureFirst();if(row){row.after=p.snapshot();row.complete=true;}}catch(e){p.error=String(e?.stack??e);}return value;}
 catch(e){p.nativeFault=String(e?.stack??e);throw e;}}
