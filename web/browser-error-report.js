// Port diagnostics: a repeatable reference code plus copyable runtime context.
// Only error/context fields are collected; pet contents and storage are not read.
export function createBrowserErrorReport(reason,{phase='unknown',runtime='unknown',snapshot=null,viewport=null,now=new Date()}={}){
 const message=String(reason?.message??reason??'Unknown error'),stack=String(reason?.stack??''),name=String(reason?.name??'Error');
 const firstFrame=stack.split('\n').find(line=>/^\s*at /.test(line))??'',location=firstFrame.replace(/https?:\/\/[^/\s)]+/g,'');
 let hash=2166136261;for(const character of name+'\n'+message+'\n'+location)hash=Math.imul(hash^character.charCodeAt(0),16777619)>>>0;
 const code='RF-'+hash.toString(16).padStart(8,'0').toUpperCase(),nativeCode=Number.isInteger(reason?.nativeCode)?'0x'+(reason.nativeCode>>>0).toString(16).padStart(8,'0').toUpperCase():null;
 const rows=['Petz5Reframed error report',`Code: ${code}`,`Time: ${now.toISOString()}`,`Error: ${name}: ${message}`,`Phase: ${phase}`,`Runtime: ${runtime}`];
 if(nativeCode)rows.push(`Native code: ${nativeCode}`);
 if(snapshot?.scene!=null)rows.push(`Scene: ${snapshot.scene}`);if(snapshot?.tick!=null)rows.push(`Tick: ${snapshot.tick}`);if(snapshot?.state!=null)rows.push(`Runtime state: ${snapshot.state}`);
 if(viewport)rows.push(`Browser viewport: ${viewport.width} x ${viewport.height}`);
 if(stack)rows.push('','Stack:',stack);
 // native-case-null-watch.js: the last g_Case clear outside Case destruction.
 const caseNull=snapshot?.caseNull;if(caseNull)rows.push('',`g_Case cleared: tick ${caseNull.tick??'?'}, scene ${caseNull.scene??'?'}`,String(caseNull.stack??''));
 return Object.freeze({code,message,text:rows.join('\n')});
}
