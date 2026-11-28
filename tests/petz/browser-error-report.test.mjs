import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserErrorReport,sampleBrowserErrorContext,bindBrowserErrorReportUpload,cleanBrowserBugText,BROWSER_ERROR_REPORT_MAX_BYTES,BROWSER_REPORT_KINDS,BROWSER_BUG_REPORT_LIMITS} from '../../web/shared/browser-error-report.js';
const reason=(host='127.0.0.1:8000',line=42)=>({name:'Error',message:'Case pickup failed',stack:`Error: Case pickup failed\n    at pickup (http://${host}/native-case-phases.js:${line}:5)`});
test('reference codes identify message and failure site independently of local server port',()=>{const a=createBrowserErrorReport(reason()),b=createBrowserErrorReport(reason('127.0.0.1:49213'));assert.match(a.code,/^RF-[0-9A-F]{8}$/);assert.equal(a.code,b.code);assert.notEqual(a.code,createBrowserErrorReport(reason('127.0.0.1:8000',50)).code);assert.notEqual(a.code,createBrowserErrorReport({...reason(),message:'Different failure'}).code);});
test('copy report retains real error, native code and selected context without serializing storage',()=>{const e={...reason(),nativeCode:-1073741819},r=createBrowserErrorReport(e,{phase:'playing',runtime:'worker',snapshot:{scene:'Kitchen',tick:123,state:'failed',pets:['PRIVATE PET DATA'],options:{private:'hidden'}},viewport:{width:2540,height:1253},now:new Date('2026-10-29T12:00:00Z')});for(const text of['Native code: 0xC0000005','Scene: Kitchen','Tick: 123','Runtime: worker','Phase: playing','Browser viewport: 2540 x 1253','at pickup (/native-case-phases.js:42:5)',r.code])assert.ok(r.text.includes(text),text);assert.ok(!r.text.includes('PRIVATE'));assert.ok(!r.text.includes('hidden'));});
test('non-Error and startup failures still produce a usable report',()=>{for(const reason of['Worker could not load',null,undefined]){const r=createBrowserErrorReport(reason);assert.match(r.code,/^RF-/);assert.ok(r.text.includes(r.message));assert.ok(r.text.includes('Runtime: unknown'));}});
test('the last g_Case clear outside Case destruction is appended with its update, scene and stack',()=>{const r=createBrowserErrorReport(reason(),{snapshot:{scene:'Snow Scene',tick:6900,caseNull:{tick:6835,scene:'Snow Scene',stack:'Error: g_Case cleared\n    at unlink (native-reference-link.js:150:5)'}}});assert.ok(r.text.includes('g_Case cleared: tick 6835, scene Snow Scene'));assert.ok(r.text.includes('at unlink (native-reference-link.js:150:5)'));assert.equal(r.code,createBrowserErrorReport(reason()).code);assert.ok(!createBrowserErrorReport(reason(),{snapshot:{tick:1}}).text.includes('g_Case'));});

test('report strips private paths, queries, authorization, controls and unapproved context',()=>{
 const r=createBrowserErrorReport({message:'Failed C:\\Users\\PrivateName\\Pigo.pet',stack:'Error\u0000\u001b\n at fail (https://user:password@example.test/native-case.js?token=secret:12:4)\nAuthorization: Bearer abcDEF123\n/home/private/.config',cause:{message:'My Secret Pet.pet',nativeCode:5}},{snapshot:{scene:'Private named playscene',tick:2,heap:{heapBytes:4,petName:'Secret'}},breadcrumbs:[{action:'pointer',x:10,y:20,text:'PETNAME'},{action:'text',text:'typed password'}]});
 for(const secret of ['PrivateName','Pigo.pet','password@example','token=secret','abcDEF123','/home/private','Secret','PETNAME','typed password','Private named'])assert.ok(!r.text.includes(secret),secret);
 assert.ok(r.text.includes('heap.heapBytes: 4'));assert.ok(r.text.includes('Action: pointer x=10 y=20'));assert.ok(r.text.includes('Cause native code: 5'));assert.ok(!/[\u0000\u001b]/.test(r.text));
});
test('UTF-8 report and upload envelope stay bounded with multibyte diagnostics',()=>{
 const giant=String.fromCodePoint(0x1f408).repeat(50000),r=createBrowserErrorReport({message:giant,stack:giant,cause:giant},{buildId:giant,environment:{userAgent:giant,platform:giant},loadingStage:giant,snapshot:{state:giant,caseNull:{stack:giant}}});
 assert.ok(new TextEncoder().encode(r.text).length<=BROWSER_ERROR_REPORT_MAX_BYTES);assert.ok(new TextEncoder().encode(JSON.stringify({code:r.code,report:r.text})).length<65536);assert.ok(r.text.endsWith('[report truncated]'));
});
test('diagnostic failures are isolated and last scene/tick survives current snapshot failure',()=>{
 const broken={get message(){throw Error('broken');},get stack(){throw Error('broken');},get cause(){throw Error('broken');}};
 const snapshot=sampleBrowserErrorContext({snapshot(){throw Error('heap gone');},rateCounters(){throw Error('loop gone');},presentation:()=>({frames:7,private:'ignored'})},{scene:'Kitchen',tick:42,heap:{heapAllocations:3}});
 const r=createBrowserErrorReport(broken,{snapshot,now:new Date(NaN)});for(const text of ['Tick: 42','Scene: Kitchen','heap.heapAllocations: 3','presentation.frames: 7'])assert.ok(r.text.includes(text));assert.ok(!r.text.includes('ignored'));assert.match(r.code,/^RF-/);
 const counters={heapBytes:9,get heapAllocations(){throw Error('counter failed');}};assert.deepEqual(sampleBrowserErrorContext({snapshot:()=>({heap:counters})}).heap,{heapBytes:9});
 assert.equal(sampleBrowserErrorContext({get reportSnapshot(){throw Error('unavailable');},snapshot:()=>({tick:17})}).tick,17);
 const lost=sampleBrowserErrorContext({reportSnapshot(){throw Error('heap gone');},presentation:()=>({frames:8})},snapshot);
 assert.deepEqual([lost.scene,lost.tick,lost.presentation.frames],['Kitchen',42,8]);
});
test('main runtime breadcrumb samples retain live report fields without scanning actors or collecting unrelated diagnostics',()=>{
 const source=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 const collection=source.slice(source.indexOf('const sceneName='),source.indexOf('const debugPause='));
 const reads={actors:0,autosave:0,intro:0},owner={diagnostics:()=>({count:3})};
 const room={},otherRoom={},car=area=>({execution:{field0:{module:{container:'Toyz/Red Toy Car.toy'}},field3b64:area}});
 const first=car(otherRoom),second=car(otherRoom),actors=[null,first,second];
 const manager={field14:{fieldc:{field32a:'Kitchen'}},field38:2,actorCount:actors.length,
  get actors(){reads.actors++;return actors;}};
 const context={state:'initialized',app:{fieldc:1},world:{global66a820:room,getShlGlobals:()=>({field368:9})},
  manager,petAutosaveController:{snapshot(){reads.autosave++;return {enabled:true};}},
  introDialogs:{diagnostics(){reads.intro++;return {windows:2};}},caseNullWatch:{last:{tick:7}},mixerGlobals:{field662060:8},
  audio:owner,watchPlatform:owner,messages:owner,clientInput:owner,loop:owner,heap:{stackDiagnostics:owner.diagnostics},surface:{displayDiagnostics:owner.diagnostics}};
 const application=Function(...Object.keys(context),collection+';return {snapshot,reportSnapshot:typeof reportSnapshot==="function"?reportSnapshot:undefined};')(...Object.values(context));
 const full=application.snapshot();
 assert.deepEqual([full.redToyCar,full.autosave,full.intro],[false,{enabled:true},{windows:2}]);
 assert.deepEqual(reads,{actors:1,autosave:1,intro:1});
 const legacy=sampleBrowserErrorContext({snapshot:()=>full});
 assert.deepEqual(sampleBrowserErrorContext(application),legacy);
 manager.field14.fieldc.field32a='Garden';context.caseNullWatch.last={tick:8};
 const next=sampleBrowserErrorContext(application,legacy);
 assert.deepEqual([next.tick,next.scene,next.caseNull],[9,'Garden',{tick:8}]);
 assert.deepEqual(reads,{actors:1,autosave:1,intro:1});
 function expectCar(visible,registryReads){
  const before=reads.actors;
  assert.equal(application.snapshot().redToyCar,visible);
  assert.equal(reads.actors-before,registryReads);
 }
 second.execution.field3b64=room;
 expectCar(true,1);
 first.execution.field3b64=room;
 actors.pop();manager.actorCount=actors.length;
 expectCar(true,1);
 context.world.global66a820=otherRoom;
 expectCar(false,1);
 first.execution.field3b64=otherRoom;
 expectCar(true,1);
 context.world.global66a820=null;
 expectCar(false,0);
 context.world.global66a820=room;
 actors.length=0;manager.actorCount=0;
 expectCar(false,0);
});
function uploadFixture(fetch,configuration={enabled:true,maxBytes:65536},options={}){
 const button={hidden:false,disabled:false,addEventListener(type,fn){this[type]=fn;}},status={},timers=new Map();let next=0;
 const report=createBrowserErrorReport(reason()),api=bindBrowserErrorReportUpload({button,status,t:(key,value)=>key+(value?.id?':'+value.id:''),configuration,getReport:()=>report,fetch,setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id),...options});return{button,status,timers,report,api};
}
test('Send is manual, single flight, sends exact contract, and success prevents another upload',async()=>{
 let finish,calls=0,request;const f=uploadFixture((url,options)=>{calls++;request={url,options};return new Promise(resolve=>finish=resolve);});
 assert.equal(calls,0);const pending=f.button.click();await Promise.resolve();await f.button.click();assert.equal(calls,1);assert.equal(f.button.disabled,true);
 assert.equal(request.url,'/api/crash-reports');assert.deepEqual(JSON.parse(request.options.body),{code:f.report.code,report:f.report.text});assert.equal(request.options.redirect,'error');
 finish({status:201,json:async()=>({id:'20261107T120000.123456Z-RF-1234ABCD-123abc'})});await pending;assert.equal(f.status.textContent,'error.sent:20261107T120000.123456Z-RF-1234ABCD-123abc');assert.equal(f.button.disabled,true);assert.equal(f.timers.size,0);await f.button.click();assert.equal(calls,1);
});
test('disabled deployment sends nothing and service failures require another explicit click',async()=>{
 let calls=0;const off=uploadFixture(()=>calls++,{});assert.equal(off.button.hidden,true);await off.button.click();assert.equal(calls,0);
 for(const [status,key]of [[429,'sendRateLimited'],[507,'sendFull'],[503,'sendBusy'],[400,'sendRejected'],[403,'sendRejected'],[413,'sendRejected']]){const f=uploadFixture(async()=>{calls++;return{status};});const before=calls;await f.button.click();assert.equal(calls,before+1);assert.equal(f.button.disabled,false);assert.equal(f.status.textContent,'error.'+key);await Promise.resolve();assert.equal(calls,before+1);}
});
test('timeout aborts without automatic retry; explicit retry can succeed',async()=>{
 let calls=0,signal;const f=uploadFixture(async(_url,options)=>{signal=options.signal;if(++calls===1)return new Promise(()=>{});return{status:201,json:async()=>({id:'retry'})};});
 const pending=f.button.click();await Promise.resolve();[...f.timers.values()][0]();await pending;assert.equal(signal.aborted,true);assert.equal(f.status.textContent,'error.sendTimeout');assert.equal(f.button.disabled,false);assert.equal(calls,1);await f.button.click();assert.equal(calls,2);assert.equal(f.button.disabled,true);
});
test('invalid success, network failure and oversized payload remain copyable and unsent',async()=>{
 for(const send of [async()=>({status:201,json:async()=>({id:'<script>'})}),async()=>{throw Error('network');}]){const f=uploadFixture(send);await f.button.click();assert.equal(f.button.disabled,false);assert.ok(f.report.text.startsWith('Petz 5 Reframed error report'));}
 let calls=0;const small=uploadFixture(()=>calls++,{enabled:true,maxBytes:10});await small.button.click();assert.equal(calls,0);assert.equal(small.status.textContent,'error.sendRejected');
});

// A window that learns another report server's settings after it opened (web/shared/browser-report-server.js) gives
// a function: Send stays hidden until refresh() finds settings that take reports, and then keeps to their limits.
test('Send follows settings learned after it was bound: hidden until refresh() finds them, then within their limits',async()=>{
 let settings=null,calls=0;const f=uploadFixture(async()=>{calls++;return{status:201,json:async()=>({id:'later'})};},()=>settings);
 assert.equal(f.button.hidden,true);await f.button.click();assert.equal(calls,0);
 settings={enabled:false};f.api.refresh();assert.equal(f.button.hidden,true);
 settings={enabled:true,maxBytes:10};f.api.refresh();assert.equal(f.button.hidden,false);
 await f.button.click();assert.equal(calls,0);assert.equal(f.status.textContent,'error.sendRejected','the learned text limit');
 settings={enabled:true,maxBytes:65536};await f.button.click();assert.equal(calls,1);assert.equal(f.status.textContent,'error.sent:later');
 settings=null;f.api.refresh();assert.equal(f.button.hidden,false,'a sent report keeps its window as it is');
});

test('lone UTF-16 surrogates become valid UTF-8 text without losing complete astral characters',()=>{
 const r=createBrowserErrorReport({message:'bad \uD800 pair \uDC00 and \uD83D\uDC08'});
 assert.ok(r.text.includes('bad \uFFFD pair \uFFFD and \uD83D\uDC08'));
 assert.equal(new TextDecoder('utf-8',{fatal:true}).decode(new TextEncoder().encode(r.text)),r.text);
});

test('presentation FPS does not imply interpolation; only explicit configuration is reported',()=>{
 const r=createBrowserErrorReport(reason(),{fps:60,frameInterpolation:'off'});assert.ok(r.text.includes('Presentation FPS: 60'));assert.ok(r.text.includes('Configured interpolation: off'));assert.ok(!r.text.includes('Interpolation: true'));assert.ok(!createBrowserErrorReport(reason(),{fps:60}).text.includes('interpolation'));
});

test('chosen attachments prepare only on Send, retain exact payload, and share the single-flight boundary',async()=>{
 let release,preparations=0,calls=0,body;const pendingStates=[];
 const config={enabled:true,maxBytes:65536,maxRequestBytes:100000,screenshotEnabled:true,savedDataEnabled:true,maxScreenshotBytes:3,maxSavedDataBytes:2};
 const f=uploadFixture(async(_url,options)=>{calls++;body=JSON.parse(options.body);return{status:201,json:async()=>({id:'with-files'})};},config,{getAttachments:()=>{preparations++;return new Promise(resolve=>release=resolve);},onPending:value=>pendingStates.push(value)});
 assert.equal(preparations,0);const uploading=f.button.click();await Promise.resolve();await f.button.click();assert.equal(preparations,1);assert.equal(calls,0);assert.equal(f.button.disabled,true);
 release({screenshot:'AQID',savedData:'BAU='});await uploading;
 assert.deepEqual(body,{code:f.report.code,report:f.report.text,attachments:{screenshot:'AQID',savedData:'BAU='}});assert.equal(calls,1);assert.deepEqual(pendingStates,[true,false]);assert.equal(f.button.disabled,true);
});

test('unchecked selections send the original report-only envelope without attachment placeholders',async()=>{
 let body;const f=uploadFixture(async(_url,options)=>{body=JSON.parse(options.body);return{status:201,json:async()=>({id:'plain'})};},{enabled:true,maxBytes:65536},{getAttachments:async()=>({})});
 await f.button.click();assert.deepEqual(body,{code:f.report.code,report:f.report.text});
});

test('disabled, oversized and malformed selected attachments never reach the server',async()=>{
 for(const [config,attachments]of [
  [{screenshotEnabled:false},{screenshot:'AQID'}],
  [{screenshotEnabled:true,maxScreenshotBytes:2},{screenshot:'AQID'}],
  [{savedDataEnabled:true},{savedData:'data:application/zip;base64,AQID'}],
  [{savedDataEnabled:true},{savedData:'A==='}],
  [{savedDataEnabled:true},{other:'AQID'}],
 ]){
  let calls=0;const f=uploadFixture(()=>{calls++;},{enabled:true,maxBytes:65536,maxRequestBytes:100000,...config},{getAttachments:async()=>attachments});
  await f.button.click();assert.equal(calls,0);assert.equal(f.status.textContent,'error.attachmentFailed');assert.equal(f.button.disabled,false);assert.equal(f.timers.size,0);
 }
 let calls=0;const f=uploadFixture(()=>{calls++;},{enabled:true,maxBytes:65536,maxRequestBytes:20},{getAttachments:async()=>({})});await f.button.click();assert.equal(calls,0);assert.equal(f.status.textContent,'error.sendRejected');
});

test('attachment preparation failure leaves the report copyable and permits explicit report-only retry',async()=>{
 let chosen=true,calls=0,body;const f=uploadFixture(async(_url,options)=>{calls++;body=JSON.parse(options.body);return{status:201,json:async()=>({id:'retry-plain'})};},{enabled:true,maxBytes:65536},{getAttachments:async()=>{if(chosen)throw Error('Saved data exceeds the attachment limit.');return{};}});
 await f.button.click();assert.equal(calls,0);assert.equal(f.status.textContent,'error.attachmentFailed');assert.ok(f.report.text.startsWith('Petz 5 Reframed error report'));assert.equal(f.button.disabled,false);
 chosen=false;await f.button.click();assert.equal(calls,1);assert.ok(!Object.hasOwn(body,'attachments'));
});

test('preparation timeout aborts and a late attachment result cannot upload after report-only retry',async()=>{
 let release,signal,chosen=true,calls=0;const states=[];
 const f=uploadFixture(async()=>{calls++;return{status:201,json:async()=>({id:'plain-after-timeout'})};},{enabled:true,maxBytes:65536,screenshotEnabled:true},{getAttachments:({signal:s})=>{signal=s;return chosen?new Promise(resolve=>release=resolve):{};},onPending:value=>states.push(value)});
 const first=f.button.click();await Promise.resolve();[...f.timers.values()][0]();await first;assert.equal(signal.aborted,true);assert.equal(calls,0);assert.equal(f.status.textContent,'error.sendTimeout');
 chosen=false;await f.button.click();assert.equal(calls,1);release({screenshot:'AQID'});await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);assert.equal(f.status.textContent,'error.sent:plain-after-timeout');assert.deepEqual(states,[true,false,true,false]);
});

test('crash and bug reports begin with their own first line and code prefix',()=>{
 const crash=createBrowserErrorReport(reason());assert.equal(crash.kind,'crash');assert.ok(crash.text.startsWith('Petz 5 Reframed error report\nCode: '+crash.code+'\n'));assert.match(crash.code,/^RF-[0-9A-F]{8}$/);
 const bug=createBrowserErrorReport(null,{kind:'bug',bug:{happened:'x'},now:new Date('2026-11-12T10:00:00Z')});assert.equal(bug.kind,'bug');assert.match(bug.code,/^BUG-[0-9A-F]{8}$/);
 assert.ok(bug.text.startsWith('Petz 5 Reframed bug report\nCode: '+bug.code+'\nTime: 2026-11-12T10:00:00.000Z\nKind: bug report written by the player; the game did not stop\n'),bug.text);
 assert.deepEqual(JSON.parse(JSON.stringify(BROWSER_REPORT_KINDS)),{crash:{prefix:'RF',title:'Petz 5 Reframed error report'},bug:{prefix:'BUG',title:'Petz 5 Reframed bug report'},recovered:{prefix:'ERR',title:'Petz 5 Reframed recovered error report'}});
 for(const kind of ['toString','unknown',''])assert.throws(()=>createBrowserErrorReport(null,{kind}),/Unknown report kind/);
});
test('a recovered error report has its own first line, says the game went on and where the error was caught',async()=>{
 const failure=reason(),r=createBrowserErrorReport(failure,{kind:'recovered',caught:'Local Files window',phase:'playing',runtime:'worker',now:new Date('2000-01-01T00:00:00Z')});
 assert.equal(r.kind,'recovered');assert.match(r.code,/^ERR-[0-9A-F]{8}$/);
 assert.ok(r.text.startsWith(`Petz 5 Reframed recovered error report\nCode: ${r.code}\nTime: 2000-01-01T00:00:00.000Z\nKind: error the game recovered from; the game did not stop\nCaught: Local Files window\nError: `),r.text);
 assert.ok(r.text.includes('\nPhase: playing\nRuntime: worker\n'));assert.ok(r.text.includes('\nStack:\n'));
 // The code names the failure as a crash's does: the same error has the same digits whatever the kind.
 assert.equal(r.code.slice(4),createBrowserErrorReport(failure).code.slice(3));
 assert.ok(!createBrowserErrorReport(failure,{kind:'recovered'}).text.includes('\nCaught:'),'no Caught line without a place');
 // Send takes it: its prefix and first line agree, as the server checks.
 let body=null;const button={hidden:false,disabled:false,addEventListener(type,fn){this[type]=fn;}},status={};
 bindBrowserErrorReportUpload({button,status,t:key=>key,configuration:{enabled:true,maxBytes:65536},getReport:()=>r,fetch:async(_url,options)=>{body=JSON.parse(options.body);return{status:201,json:async()=>({id:'receipt-1'})};},setTimeout:()=>1,clearTimeout(){}});
 await button.click();assert.deepEqual(body,{code:r.code,report:r.text});assert.equal(status.textContent,'error.sent');
});
test('a bug report carries the crash content, the room, the player clock and the indented answers, without an error',()=>{
 const now=new Date('2026-11-12T21:05:00Z'),snapshot={scene:'Family Room',tick:900,state:'running',heap:{heapBytes:4}},environment={userAgent:'Mozilla/5.0 (Windows NT 10.0) Chrome/142.0.0.0',capabilities:'runtime=worker webAudio=1',deviceMemory:8,previousStart:'prepare'};
 const r=createBrowserErrorReport(null,{kind:'bug',bug:{happened:'The cat walked into the wall.\r\nThen it stopped.',expected:'',steps:'1. Open the Case\n2. Take the ball'},phase:'playing',runtime:'worker',snapshot,environment,viewport:{width:390,height:844},now,breadcrumbs:[{action:'command',command:61312}],fps:60});
 const pad=n=>String(n).padStart(2,'0'),offset=-now.getTimezoneOffset(),local=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())} (UTC${offset<0?'-':'+'}${pad(Math.trunc(Math.abs(offset)/60))}:${pad(Math.abs(offset)%60)})`;
 assert.ok(r.text.includes(`\nRoom: Family Room\nLocal time: ${local}\n\nWhat happened:\n  The cat walked into the wall.\n  Then it stopped.\n\nSteps to make it happen again:\n  1. Open the Case\n  2. Take the ball\n\nPhase: playing\nRuntime: worker\n`),r.text);
 for(const text of ['Tick: 900','Runtime state: running','heap.heapBytes: 4','Presentation FPS: 60','Browser viewport: 390 x 844','userAgent: Mozilla/5.0 (Windows NT 10.0) Chrome/142.0.0.0','capabilities: runtime=worker webAudio=1','deviceMemory: 8','previousStart: prepare','Action: command'])assert.ok(r.text.includes(text),text);
 for(const text of ['Error:','Stack:','Scene:','What the player expected','Unknown error'])assert.ok(!r.text.includes(text),text);
 assert.equal(r.message,'The cat walked into the wall.\nThen it stopped.');
 assert.equal(createBrowserErrorReport(null,{kind:'bug',bug:{happened:'other words'},snapshot,environment,now}).code,r.code,'the code names the report, not its words');
 assert.notEqual(createBrowserErrorReport(null,{kind:'bug',snapshot,environment,now:new Date(now.getTime()+1)}).code,r.code);
 assert.ok(createBrowserErrorReport(null,{kind:'bug',snapshot:{scene:'My secret playscene'}}).text.includes('\nRoom: [custom scene]\n'));
});
test('the player text keeps its words but loses control characters, direction overrides and length beyond its limit',()=>{
 assert.equal(cleanBrowserBugText('  C:\\Users\\Me\\pet.pet at https://example.test/?q=1 password: x \u0000\u001b[31m\u202eevil\u2066 \uD800 tab\tend\r\nnext\rline  ',2000),'C:\\Users\\Me\\pet.pet at https://example.test/?q=1 password: x [31mevil \uFFFD tab\tend\nnext\nline');
 assert.equal(cleanBrowserBugText('\uD83D\uDC08'.repeat(5),3),'\uD83D\uDC08'.repeat(3));assert.equal(cleanBrowserBugText('a'.repeat(9)+'\uD83D\uDC08',10),'a'.repeat(9)+'\uD83D\uDC08');for(const value of [null,undefined,{toString:()=>'object'}])assert.equal(cleanBrowserBugText(value,10),'');
 assert.deepEqual({...BROWSER_BUG_REPORT_LIMITS},{happened:2000,expected:1000,steps:2000});
 const r=createBrowserErrorReport(null,{kind:'bug',bug:{happened:'a'.repeat(5000),expected:'b'.repeat(5000),steps:'c'.repeat(5000)}});
 for(const [letter,limit]of [['a',2000],['b',1000],['c',2000]])assert.ok(r.text.includes('  '+letter.repeat(limit)+'\n')&&!r.text.includes(letter.repeat(limit+1)),letter);
 const huge=createBrowserErrorReport(null,{kind:'bug',bug:{happened:'\uD83D\uDC08'.repeat(9000),expected:'\uD83D\uDC08'.repeat(9000),steps:'\uD83D\uDC08'.repeat(9000)},environment:{userAgent:'x'.repeat(400)},snapshot:{heap:Object.fromEntries(Array.from({length:40},(_,i)=>['k'+i,i]))}});
 assert.ok(new TextEncoder().encode(huge.text).length<=BROWSER_ERROR_REPORT_MAX_BYTES);assert.ok(huge.text.includes('What happened:\n  \uD83D\uDC08'));assert.equal(new TextDecoder('utf-8',{fatal:true}).decode(new TextEncoder().encode(huge.text)),huge.text);
});
test('Send takes a bug report with its own first line and receipt message, and ready() can refuse the click first',async()=>{
 const setup=(report,ready=()=>true)=>{let calls=0,body;const button={hidden:false,disabled:false,addEventListener(type,fn){this[type]=fn;}},status={};bindBrowserErrorReportUpload({button,status,t:(key,value)=>key+(value?.id?':'+value.id:''),configuration:{enabled:true,maxBytes:65536},getReport:()=>report,ready,sentMessage:'bugReport.sent',fetch:async(_url,options)=>{calls++;body=JSON.parse(options.body);return{status:201,json:async()=>({id:'20261112T100000.000000Z-'+report.code+'-'+'a'.repeat(24)})};},setTimeout:()=>1,clearTimeout(){}});return{button,status,calls:()=>calls,body:()=>body};};
 const report=createBrowserErrorReport(null,{kind:'bug',bug:{happened:'It broke.'}});let ok=false;const f=setup(report,()=>ok);
 await f.button.click();assert.equal(f.calls(),0);assert.equal(f.status.textContent,undefined);assert.equal(f.button.disabled,false);
 ok=true;await f.button.click();assert.equal(f.calls(),1);assert.deepEqual(f.body(),{code:report.code,report:report.text});assert.equal(f.status.textContent,'bugReport.sent:20261112T100000.000000Z-'+report.code+'-'+'a'.repeat(24));assert.equal(f.button.disabled,true);
 for(const forged of [{code:'BUG-1234ABCD',text:'Petz 5 Reframed error report\nCode: BUG-1234ABCD\n'},{code:'RF-1234ABCD',text:'Petz 5 Reframed bug report\nCode: RF-1234ABCD\n'},{code:'XX-1234ABCD',text:'Petz 5 Reframed bug report\n'},{code:'BUG-1234abcd',text:'Petz 5 Reframed bug report\n'},{code:'RF-1234ABCD',text:'Petz5Reframed error report\nCode: RF-1234ABCD\n'}]){const g=setup(forged);await g.button.click();assert.equal(g.calls(),0,forged.text);assert.equal(g.status.textContent,'error.sendRejected');}
});
// The scene a report names is one of the game's own, by the game's name for it: its Area file without ".env". The port's
// list of those is the resource inventories its Area module platform runs (native-area-module-platform.js).
test('a report names every scene of the game by its name, and a playscene or a mod scene as [custom scene]',async()=>{
 const web=new URL('../../web/petz/',import.meta.url),platform=readFileSync(new URL('native-area-module-platform.js',web),'utf8'),names=[];
 for(const [,constant,file]of platform.matchAll(/import \{(NATIVE_[A-Z_]+_RESOURCE_INVENTORY)\} from '\.\/(native-[a-z-]+-resource-inventory\.js)';/g)){const {container}=(await import(new URL(file,web)))[constant][0];assert.match(container,/^Area\/[^\/]+\.env$/);names.push(container.slice(5,-4));}
 assert.ok(names.length>=16&&new Set(names).size===names.length,String(names));
 for(const name of ['Adoption Center','Family Room','Nursery','Arabia','AsianTemple','Fantasy Castle','Haunted Mansion','Editor'])assert.ok(names.includes(name),name);
 for(const name of names){
  const crash=createBrowserErrorReport(reason(),{snapshot:{scene:name,caseNull:{tick:1,scene:name,stack:''}}}).text;assert.ok(crash.includes(`\nScene: ${name}\n`)&&crash.includes(`g_Case cleared: tick 1, scene ${name}\n`),name);
  assert.ok(createBrowserErrorReport(null,{kind:'bug',snapshot:{scene:name}}).text.includes(`\nRoom: ${name}\n`),name);
 }
 for(const name of ['My secret playscene','Asian Temple','Playscene Editor','Living Room','Desert','nursery','Nursery 2','Kitchen.env']){
  const crash=createBrowserErrorReport(reason(),{snapshot:{scene:name,caseNull:{tick:1,scene:name,stack:''}}}).text;assert.ok(crash.includes('\nScene: [custom scene]\n')&&crash.includes('g_Case cleared: tick 1, scene [custom scene]\n')&&!crash.includes(name),name);
  const bug=createBrowserErrorReport(null,{kind:'bug',snapshot:{scene:name}}).text;assert.ok(bug.includes('\nRoom: [custom scene]\n')&&!bug.includes(name),name);
 }
});
