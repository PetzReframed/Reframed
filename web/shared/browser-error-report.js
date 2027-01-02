// Diagnostics collect selected runtime counters, never storage or pet contents.
export const BROWSER_ERROR_REPORT_MAX_BYTES=30000;
// Three kinds of report share this builder, the windows' Send and the server's store: a crash report, made when the game
// fails, a bug report (port addition), written by the player in Help > Report a Bug... while the game runs, and a
// recovered error report (port addition), made for an error the port caught while the game went on (the crash window's
// calm form, browser-recovered-error-report.js). Each has its own first line and code prefix, which the server checks
// and names the stored file by (server/shared/crash_reports.py) and the bug tracker bot reads.
// Both games make them (BROWSER_REPORT_GAMES; Oddballz's are a port addition): a kind has the same code prefix in both,
// and its first line names the game. BROWSER_REPORT_KINDS are Petz 5's.
const KINDS=Object.freeze({crash:['RF','error report'],bug:['BUG','bug report'],recovered:['ERR','recovered error report']});
const kindsOf=title=>Object.freeze(Object.fromEntries(Object.entries(KINDS).map(([kind,[prefix,name]])=>[kind,Object.freeze({prefix,title:title+' '+name})])));
// Each game: its kinds, the start of a downloaded report's file name (file) and a line of its own after the code (line).
// The bug tracker bot posts a report from its third line on, so an Oddballz report says its game there. Petz 5's reports
// have no such line, as no report had one before Oddballz sent reports: a report without it is Petz 5's.
export const BROWSER_REPORT_GAMES=Object.freeze({
 petz:Object.freeze({kinds:kindsOf('Petz Reframed'),file:'petz',line:null}),
 oddballz:Object.freeze({kinds:kindsOf('Oddballz Reframed'),file:'oddballz',line:'Game: Oddballz'}),
 babyz:Object.freeze({kinds:kindsOf('Babyz Reframed'),file:'babyz',line:'Game: Babyz'})});
export const BROWSER_REPORT_KINDS=BROWSER_REPORT_GAMES.petz.kinds;
const EVERY_KIND=Object.values(BROWSER_REPORT_GAMES).flatMap(game=>Object.values(game.kinds));
// The most characters of each of the player's answers in a bug report.
export const BROWSER_BUG_REPORT_LIMITS=Object.freeze({happened:2000,expected:1000,steps:2000});
const read=(object,key)=>{try{return object?.[key];}catch{return undefined;}};
const attempt=callback=>{try{return callback();}catch{return undefined;}};
const scalar=value=>typeof value==='string'?value:typeof value==='number'||typeof value==='boolean'?String(value):'';
// The player's own words stay as written (paths and addresses are not cleaned out as in a log): line breaks become \n,
// control characters other than line breaks and tabs and direction overrides are removed, and the text is cut to limit
// characters.
export function cleanBrowserBugText(value,limit){return Array.from(scalar(value).slice(0,2*limit).replace(/\r\n?/g,'\n').replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g,part=>part.length===2?part:'�').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f‪-‮⁦-⁩]/g,'')).slice(0,limit).join('').trim();}
// The player's clock, which the game reads for day and night: date, hour and minute, and its offset from UTC.
function localTime(now){return attempt(()=>{if(!Number.isFinite(now.getTime()))return undefined;const pad=n=>String(n).padStart(2,'0'),offset=-now.getTimezoneOffset(),size=Math.abs(offset);return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())} (UTC${offset<0?'-':'+'}${pad(Math.trunc(size/60))}:${pad(size%60)})`;});}
export function sanitizeBrowserErrorText(value){
 return scalar(value).slice(0,60000).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g,part=>part.length===2?part:'\uFFFD').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'')
  .replace(/https?:\/\/[^\s)]+/gi,url=>{try{const u=new URL(url);return u.pathname.replace(/\/[^/]+\.(?:pet|cat|dog|baby)(?=[:/]|$)/gi,'/[pet file]');}catch{return '[URL]';}})
  .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_=.:-]+/gi,'[authorization redacted]')
  .replace(/\b(?:password|authorization|cookie|token|secret)\s*[:=]\s*[^\s,;]+/gi,'[credential redacted]')
  .replace(/(?:[A-Za-z]:[\\/]|\\\\)[^\r\n"<>|)]*/g,'[local path]')
  .replace(/\/(?:Users|home|tmp|private|mnt)\/[^\s)]*/gi,'[local path]')
  .replace(/^.*\.(?:pet|cat|dog|baby)\b.*$/gim,'[pet file detail redacted]')
  .replace(/\?[^\s)]*/g,'[query redacted]')
  .replace(/\/[^\s)]+/g,path=>/^\/[a-zA-Z0-9_.-]+\.js(?::\d+(?::\d+)?)?$/.test(path)?path:'[path]');
}
function bounded(text,limit){let bytes=0,out='';for(const c of text){const n=c.codePointAt(0),size=n<=127?1:n<=2047?2:n<=65535?3:4;if(bytes+size>limit)break;out+=c;bytes+=size;}return out;}
// Petz 5's own scenes, by the names the game gives them: its Area files without ".env" (the port's Area modules,
// web/petz/native-area-module-platform.js; tests/petz/browser-error-report.test.mjs holds this list to them). Any other
// scene is a player's playscene or a mod's: its name stays out of a report. Oddballz's reports name no scene.
const knownScenes=new Set(['Adoption Center','Arabia','AsianTemple','Back Yard','Beach','Circus','Editor','Family Room','Fantasy Castle','Haunted Mansion','Kitchen','Nursery','Salon','Snow Scene','South Seas','Wild West']);
const knownBabyzScenes=new Set(['Attic','Back Yard','Clothes Closet','Family Room','Kitchen','Nursery','Playroom']);
const sceneFor=(game,value)=>{
 if(typeof value!=='string')return value;
 const allowed=game==='babyz'?knownBabyzScenes:game==='petz'?knownScenes:null;
 return !allowed?.has(value)?'[custom scene]':value;
};
const groups=['heap','stack','audio','watchers','messages','input','loop','display','graphics','windows'];
// Keep only numeric/boolean counters from known diagnostic groups. Getters may
// themselves be the failing subsystem, so each member is sampled independently.
export function sampleBrowserErrorContext(application,last=null){
 const reportSnapshot=attempt(()=>application?.reportSnapshot);
 const snapshot=attempt(()=>typeof reportSnapshot==='function'?reportSnapshot.call(application):application?.snapshot()),result={};
 for(const key of ['scene','tick','state','phase','actors','scenes','mixers','caseNull']){const value=read(snapshot,key)??read(last,key);if(value!==undefined)result[key]=value;}
 for(const group of groups){const source=read(snapshot,group)??read(last,group);if(source){const counters={};for(const key of attempt(()=>Object.keys(source))??[]){const value=read(source,key);if(/^[a-zA-Z][a-zA-Z0-9]{0,48}$/.test(key)&&(typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)))counters[key]=value;}result[group]=counters;}}
 result.counters=attempt(()=>application?.rateCounters())??read(last,'counters');
 result.presentation=attempt(()=>application?.presentation?.())??read(last,'presentation');
 return result;
}
// kind 'bug' (bug {happened, expected, steps}, the player's answers) makes a bug report: no error, the player's words
// (indented) after the room and the player's clock, then the same content and cleaning as a crash report.
// kind 'recovered' makes a crash report's content for an error the game went on after: a Kind line that says so and,
// with caught (where the port caught it), a Caught line, before the Error line; its code is made as a crash's is.
// game: the game whose report it is (BROWSER_REPORT_GAMES), Petz 5 unless another is named.
export function createBrowserErrorReport(reason,{game='petz',kind='crash',bug=null,caught=null,phase='unknown',runtime='unknown',snapshot=null,viewport=null,now=new Date(),buildId=null,environment=null,elapsedMs=null,fps=null,frameInterpolation=null,loadingStage=null,breadcrumbs=[]}={}){
 if(!Object.hasOwn(BROWSER_REPORT_GAMES,game))throw TypeError('Unknown report game.');
 const {kinds,line}=BROWSER_REPORT_GAMES[game];
 if(!Object.hasOwn(kinds,kind))throw TypeError('Unknown report kind.');
 const own=kinds[kind],player=kind==='bug'?Object.fromEntries(Object.entries(BROWSER_BUG_REPORT_LIMITS).map(([key,limit])=>[key,cleanBrowserBugText(read(bug,key),limit)])):null;
 const clean=value=>bounded(sanitizeBrowserErrorText(value),6000),message=clean(read(reason,'message')??reason)||'Unknown error',stack=clean(read(reason,'stack')),name=clean(read(reason,'name'))||'Error';
 const firstFrame=stack.split('\n').find(line=>/^\s*at /.test(line))??'',time=attempt(()=>now.toISOString())??'unavailable';
 // A crash's code names the failure (its message and first stack line); a bug report's names the report (its time, update and browser).
 let hash=2166136261;for(const character of player?[time,read(snapshot,'tick'),read(environment,'userAgent')].map(scalar).join('\n'):name+'\n'+message+'\n'+firstFrame)hash=Math.imul(hash^character.charCodeAt(0),16777619)>>>0;
 const code=own.prefix+'-'+hash.toString(16).padStart(8,'0').toUpperCase(),native=read(reason,'nativeCode');
 const rows=[own.title,`Code: ${code}`,...(line?[line]:[]),`Time: ${time}`];
 if(player){
  rows.push('Kind: bug report written by the player; the game did not stop');
  const room=sceneFor(game,read(snapshot,'scene')),local=localTime(now);if(typeof room==='string'&&room)rows.push(`Room: ${clean(room)}`);if(local)rows.push(`Local time: ${local}`);
  for(const [key,heading]of [['happened','What happened'],['expected','What the player expected'],['steps','Steps to make it happen again']])if(player[key])rows.push('',heading+':',...player[key].split('\n').map(line=>'  '+line));
  rows.push('');
 }else{
  if(kind==='recovered'){rows.push('Kind: error the game recovered from; the game did not stop');const where=clean(caught);if(where)rows.push(`Caught: ${where}`);}
  rows.push(`Error: ${name}: ${message}`);
 }
 rows.push(`Phase: ${clean(phase)}`,`Runtime: ${clean(runtime)}`);
 const add=(label,value)=>{if(value!==undefined&&value!==null&&scalar(value)!=='')rows.push(`${label}: ${clean(value)}`);};
 if(Number.isInteger(native))add('Native code','0x'+(native>>>0).toString(16).padStart(8,'0').toUpperCase());
 add('Build',buildId);add('Elapsed ms',elapsedMs);add('Presentation FPS',fps);if(typeof frameInterpolation==='string')add('Configured interpolation',frameInterpolation);add('Loading stage',loadingStage);
 for(const key of ['scene','tick','state','phase','actors','scenes','mixers'])if(!player||key!=='scene')add(({scene:'Scene',tick:'Tick',state:'Runtime state'})[key]??key,key==='scene'?sceneFor(game,read(snapshot,key)):read(snapshot,key)); //a bug report names the room above
 if(viewport)add('Browser viewport',`${read(viewport,'width')} x ${read(viewport,'height')}`);
 // The user agent keeps its product versions (the general cleaning would take them for paths); it holds nothing private.
 {const agent=scalar(read(environment,'userAgent')).replace(/[^A-Za-z0-9 .,;:()_\/+-]/g,'').slice(0,400);if(agent)rows.push(`userAgent: ${agent}`);}
 for(const key of ['platform','pixelRatio','crossOriginIsolated','wasm','deviceMemory','capabilities','previousStart','storagePersisted'])add(key,read(environment,key));
 for(const group of [...groups,'counters','presentation']){const source=read(snapshot,group);for(const key of (attempt(()=>Object.keys(source))??[]).slice(0,40)){const value=read(source,key);if(/^[a-zA-Z][a-zA-Z0-9]{0,48}$/.test(key)&&(typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)))add(`${group}.${key}`,value);}}
 const cause=read(reason,'cause');if(cause!==undefined){add('Cause',read(cause,'message')??cause);const native=read(cause,'nativeCode');if(Number.isInteger(native))add('Cause native code',native);}
 if(Array.isArray(breadcrumbs))for(const item of breadcrumbs.slice(-24)){const action=read(item,'action');if(!['pointer','command','run','save','close','options','import','backup','restore'].includes(action))continue;let row=`Action: ${action}`;for(const key of ['ms','x','y','command']){const value=read(item,key);if(Number.isFinite(value))row+=` ${key}=${Math.trunc(value)}`;}rows.push(row);}
 if(stack)rows.push('','Stack:',stack);
 const caseNull=read(snapshot,'caseNull');if(caseNull)rows.push('',`g_Case cleared: tick ${clean(read(caseNull,'tick')??'?')}, scene ${clean(sceneFor(game,read(caseNull,'scene'))??'?')}`,clean(read(caseNull,'stack')));
 const text=bounded(rows.join('\n'),BROWSER_ERROR_REPORT_MAX_BYTES-24);
 return Object.freeze({kind,code,message:player?player.happened:message,text:text+(text.length<rows.join('\n').length?'\n[report truncated]':'')});
}
// Bound to a button, never called by failure handling. Failure permits another
// explicit click; success disables sending this report again. ready() may refuse a
// click first (a bug report without its required answer); sentMessage says the receipt.
// configuration is the server's (a runtime configuration's crashReports), or a function that gives the one known now:
// a window learns another server's as it opens (browser-report-server.js) and then calls refresh(), which offers Send
// where that server takes reports. A report of either game is taken: its code's prefix and its first line must be one
// kind's of one game, as the server checks.
export function bindBrowserErrorReportUpload({button,status,t,configuration,getReport,getAttachments=null,onPending=()=>{},ready=()=>true,sentMessage='error.sent',fetch:send,setTimeout:schedule=globalThis.setTimeout,clearTimeout:cancel=globalThis.clearTimeout,AbortController:Controller=globalThis.AbortController}){
 const current=typeof configuration==='function'?configuration:()=>configuration;
 button.hidden=current()?.enabled!==true;button.disabled=false;let pending=false,sent=false;
 async function upload(){
  const configuration=current();
  if(button.hidden||pending||sent||configuration?.enabled!==true||!ready())return;
  const report=getReport(),encoder=new TextEncoder(),textLimit=configuration.maxBytes??65536,requestLimit=configuration.maxRequestBytes??65536;
  const text=report?.text,kind=typeof text==='string'?EVERY_KIND.find(row=>new RegExp(`^${row.prefix}-[0-9A-F]{8}$`).test(report?.code??'')&&text.startsWith(row.title+'\n')):undefined;
  if(!kind||encoder.encode(text).length>textLimit){status.textContent=t('error.sendRejected');return;}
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
   if(result.status===201&&typeof result.id==='string'&&/^[A-Za-z0-9_.-]{1,128}$/.test(result.id)){sent=true;status.textContent=t(sentMessage,{id:result.id});}
   else status.textContent=t(({429:'error.sendRateLimited',507:'error.sendFull',503:'error.sendBusy'})[result.status]??'error.sendRejected');
  }catch(error){status.textContent=timeout?t('error.sendTimeout'):preparing?t('error.attachmentFailed',{message:String(error?.message??error)}):t('error.sendFailed');}
  finally{cancel(timer);pending=false;button.disabled=sent;onPending(false);}
 }
 button.addEventListener('click',upload);
 return Object.freeze({upload,refresh(){if(!pending&&!sent)button.hidden=current()?.enabled!==true;}});
}
