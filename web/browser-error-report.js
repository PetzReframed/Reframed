// Diagnostics collect selected runtime counters, never storage or pet contents.
export const BROWSER_ERROR_REPORT_MAX_BYTES=30000;
const read=(object,key)=>{try{return object?.[key];}catch{return undefined;}};
const attempt=callback=>{try{return callback();}catch{return undefined;}};
const scalar=value=>typeof value==='string'?value:typeof value==='number'||typeof value==='boolean'?String(value):'';
export function sanitizeBrowserErrorText(value){
 return scalar(value).slice(0,60000).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g,part=>part.length===2?part:'\uFFFD').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'')
  .replace(/https?:\/\/[^\s)]+/gi,url=>{try{const u=new URL(url);return u.pathname.replace(/\/[^/]+\.(?:pet|cat|dog)(?=[:/]|$)/gi,'/[pet file]');}catch{return '[URL]';}})
  .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_=.:-]+/gi,'[authorization redacted]')
  .replace(/\b(?:password|authorization|cookie|token|secret)\s*[:=]\s*[^\s,;]+/gi,'[credential redacted]')
  .replace(/(?:[A-Za-z]:[\\/]|\\\\)[^\r\n"<>|)]*/g,'[local path]')
  .replace(/\/(?:Users|home|tmp|private|mnt)\/[^\s)]*/gi,'[local path]')
  .replace(/^.*\.(?:pet|cat|dog)\b.*$/gim,'[pet file detail redacted]')
  .replace(/\?[^\s)]*/g,'[query redacted]')
  .replace(/\/[^\s)]+/g,path=>/^\/[a-zA-Z0-9_.-]+\.js(?::\d+(?::\d+)?)?$/.test(path)?path:'[path]');
}
function bounded(text,limit){let bytes=0,out='';for(const c of text){const n=c.codePointAt(0),size=n<=127?1:n<=2047?2:n<=65535?3:4;if(bytes+size>limit)break;out+=c;bytes+=size;}return out;}
const knownScenes=new Set(['Kitchen','Family Room','Living Room','Back Yard','Backyard','Beach','Wild West','Desert','Snow Scene','South Seas','Circus','Temple','Arabian','Asian Temple','Salon','Toy Closet','Adoption Center','Playscene Editor']);
const scene=value=>typeof value==='string'&&!knownScenes.has(value)?'[custom scene]':value;
const groups=['heap','stack','audio','watchers','messages','input','loop','display','graphics','windows'];
// Keep only numeric/boolean counters from known diagnostic groups. Getters may
// themselves be the failing subsystem, so each member is sampled independently.
export function sampleBrowserErrorContext(application,last=null){
 const snapshot=attempt(()=>application?.snapshot()),result={};
 for(const key of ['scene','tick','state','phase','actors','scenes','mixers','caseNull']){const value=read(snapshot,key)??read(last,key);if(value!==undefined)result[key]=value;}
 for(const group of groups){const source=read(snapshot,group)??read(last,group);if(source){const counters={};for(const key of attempt(()=>Object.keys(source))??[]){const value=read(source,key);if(/^[a-zA-Z][a-zA-Z0-9]{0,48}$/.test(key)&&(typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)))counters[key]=value;}result[group]=counters;}}
 result.counters=attempt(()=>application?.rateCounters())??read(last,'counters');
 result.presentation=attempt(()=>application?.presentation?.())??read(last,'presentation');
 return result;
}
export function createBrowserErrorReport(reason,{phase='unknown',runtime='unknown',snapshot=null,viewport=null,now=new Date(),buildId=null,environment=null,elapsedMs=null,fps=null,frameInterpolation=null,loadingStage=null,breadcrumbs=[]}={}){
 const clean=value=>bounded(sanitizeBrowserErrorText(value),6000),message=clean(read(reason,'message')??reason)||'Unknown error',stack=clean(read(reason,'stack')),name=clean(read(reason,'name'))||'Error';
 const firstFrame=stack.split('\n').find(line=>/^\s*at /.test(line))??'';
 let hash=2166136261;for(const character of name+'\n'+message+'\n'+firstFrame)hash=Math.imul(hash^character.charCodeAt(0),16777619)>>>0;
 const code='RF-'+hash.toString(16).padStart(8,'0').toUpperCase(),native=read(reason,'nativeCode');
 const rows=['Petz5Reframed error report',`Code: ${code}`,`Time: ${attempt(()=>now.toISOString())??'unavailable'}`,`Error: ${name}: ${message}`,`Phase: ${clean(phase)}`,`Runtime: ${clean(runtime)}`];
 const add=(label,value)=>{if(value!==undefined&&value!==null&&scalar(value)!=='')rows.push(`${label}: ${clean(value)}`);};
 if(Number.isInteger(native))add('Native code','0x'+(native>>>0).toString(16).padStart(8,'0').toUpperCase());
 add('Build',buildId);add('Elapsed ms',elapsedMs);add('Presentation FPS',fps);if(typeof frameInterpolation==='string')add('Configured interpolation',frameInterpolation);add('Loading stage',loadingStage);
 for(const key of ['scene','tick','state','phase','actors','scenes','mixers'])add(({scene:'Scene',tick:'Tick',state:'Runtime state'})[key]??key,key==='scene'?scene(read(snapshot,key)):read(snapshot,key));
 if(viewport)add('Browser viewport',`${read(viewport,'width')} x ${read(viewport,'height')}`);
 for(const key of ['userAgent','platform','pixelRatio','crossOriginIsolated','wasm'])add(key,read(environment,key));
 for(const group of [...groups,'counters','presentation']){const source=read(snapshot,group);for(const key of (attempt(()=>Object.keys(source))??[]).slice(0,40)){const value=read(source,key);if(/^[a-zA-Z][a-zA-Z0-9]{0,48}$/.test(key)&&(typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)))add(`${group}.${key}`,value);}}
 const cause=read(reason,'cause');if(cause!==undefined){add('Cause',read(cause,'message')??cause);const native=read(cause,'nativeCode');if(Number.isInteger(native))add('Cause native code',native);}
 if(Array.isArray(breadcrumbs))for(const item of breadcrumbs.slice(-24)){const action=read(item,'action');if(!['pointer','command','run','save','close','options','import','backup','restore'].includes(action))continue;let row=`Action: ${action}`;for(const key of ['ms','x','y','command']){const value=read(item,key);if(Number.isFinite(value))row+=` ${key}=${Math.trunc(value)}`;}rows.push(row);}
 if(stack)rows.push('','Stack:',stack);
 const caseNull=read(snapshot,'caseNull');if(caseNull)rows.push('',`g_Case cleared: tick ${clean(read(caseNull,'tick')??'?')}, scene ${clean(scene(read(caseNull,'scene'))??'?')}`,clean(read(caseNull,'stack')));
 const text=bounded(rows.join('\n'),BROWSER_ERROR_REPORT_MAX_BYTES-24);
 return Object.freeze({code,message,text:text+(text.length<rows.join('\n').length?'\n[report truncated]':'')});
}
// Bound to a button, never called by failure handling. Failure permits another
// explicit click; success disables sending this report again.
export function bindBrowserErrorReportUpload({button,status,t,configuration,getReport,getAttachments=null,onPending=()=>{},fetch:send,setTimeout:schedule=globalThis.setTimeout,clearTimeout:cancel=globalThis.clearTimeout,AbortController:Controller=globalThis.AbortController}){
 button.hidden=configuration?.enabled!==true;button.disabled=false;let pending=false,sent=false;
 async function upload(){
  if(button.hidden||pending||sent)return;
  const report=getReport(),encoder=new TextEncoder(),textLimit=configuration.maxBytes??65536,requestLimit=configuration.maxRequestBytes??65536;
  if(!/^RF-[0-9A-F]{8}$/.test(report?.code??'')||typeof report?.text!=='string'||!report.text.startsWith('Petz5Reframed error report\n')||encoder.encode(report.text).length>textLimit){status.textContent=t('error.sendRejected');return;}
  pending=true;button.disabled=true;onPending(true);status.textContent=t('error.sending');let timer,timeout=false,preparing=Boolean(getAttachments);const controller=new Controller();
  try{
   const expired=new Promise((_,reject)=>{timer=schedule(()=>{timeout=true;controller.abort();reject(Error('timeout'));},15000);});
   const result=await Promise.race([Promise.resolve().then(async()=>{
    const payload={code:report.code,report:report.text};
    if(getAttachments){
     const attachments=await getAttachments({signal:controller.signal});
     if(!attachments||typeof attachments!=='object'||Array.isArray(attachments))throw Error('Invalid report attachments.');
     const selected={};
     for(const key of Object.keys(attachments)){
      const spec=({screenshot:['screenshotEnabled','maxScreenshotBytes',2097152],savedData:['savedDataEnabled','maxSavedDataBytes',8388608]})[key],value=attachments[key];
      if(!spec||configuration[spec[0]]!==true)throw Error('This report attachment is disabled.');
      const limit=configuration[spec[1]]??spec[2];
      if(typeof value!=='string'||!value.length||value.length>4*Math.ceil(limit/3)||value.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('A report attachment is invalid or too large.');
      const bytes=value.length/4*3-(value.endsWith('==')?2:value.endsWith('=')?1:0);
      if(bytes>limit)throw Error('A report attachment is too large.');
      selected[key]=value;
     }
     if(Object.keys(selected).length)payload.attachments=selected;
    }
    if(controller.signal.aborted)throw Error('Report preparation was cancelled.');
    const body=JSON.stringify(payload);
    if(encoder.encode(body).length>requestLimit)return{status:413};
    preparing=false;
    const response=await send('/api/crash-reports',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',body,signal:controller.signal});if(response.status!==201)return{status:response.status};const data=await response.json();return{status:201,id:data?.id};
   }),expired]);
   if(result.status===201&&typeof result.id==='string'&&/^[A-Za-z0-9_.-]{1,128}$/.test(result.id)){sent=true;status.textContent=t('error.sent',{id:result.id});}
   else status.textContent=t(({429:'error.sendRateLimited',507:'error.sendFull',503:'error.sendBusy'})[result.status]??'error.sendRejected');
  }catch(error){status.textContent=timeout?t('error.sendTimeout'):preparing?t('error.attachmentFailed',{message:String(error?.message??error)}):t('error.sendFailed');}
  finally{cancel(timer);pending=false;button.disabled=sent;onPending(false);}
 }
 button.addEventListener('click',upload);return Object.freeze({upload});
}
