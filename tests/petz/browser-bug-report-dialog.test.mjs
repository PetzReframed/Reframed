import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserBugReportDialog,browserBugReportSize} from '../../web/shared/browser-bug-report-dialog.js';
import {createBrowserCrashAttachments} from '../../web/petz/browser-crash-attachments.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserReportServer} from '../../web/shared/browser-report-server.js';
import {createBrowserReportSetting,REPORTS_KEY} from '../../web/shared/browser-online-options.js';
const events=()=>{const map=new Map();return{map,addEventListener(type,fn,options){if(!map.has(type))map.set(type,[]);map.get(type).push({fn,options});},removeEventListener(type,fn){const rows=map.get(type)??[],i=rows.findIndex(row=>row.fn===fn);if(i>=0)rows.splice(i,1);},fire(type,event={}){const e={type,target:this,defaultPrevented:false,stopped:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},...event};for(const {fn}of [...(map.get(type)??[])])fn(e);return e;},listening(type){return (map.get(type)??[]).length;}};};
function dom({width=1200,height=900,visual=null}={}){
 const view={...events(),innerWidth:width,innerHeight:height,visualViewport:visual,CSSStyleSheet:class{replaceSync(text){this.text=text;}},navigator:{clipboard:{written:[],async writeText(text){this.written.push(text);}}},AbortController,fetch:()=>assert.fail('nothing is sent without Send')};
 const doc={adoptedStyleSheets:[],defaultView:view,activeElement:null};
 doc.createElement=tag=>({...events(),tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],parent:null,className:'',textContent:'',value:'',checked:false,disabled:false,hidden:false,readOnly:false,open:false,scrollTop:0,isConnected:true,rect:{left:0,top:0,right:0,bottom:0,width:0,height:0},
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},removeAttribute(k){delete this.attributes[k];},append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}},appendChild(n){this.append(n);return n;},
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;this.removed=true;},contains(n){return n===this||this.children.some(c=>c.contains(n));},matches(selector){return selector.split(',').includes(this.tag);},
  querySelectorAll(){return [];},querySelector(){return null;},setPointerCapture(id){this.captured=id;},get offsetWidth(){return this.rect.width;},get offsetHeight(){return this.rect.height;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},showModal(){this.open=true;},close(){this.open=false;},getBoundingClientRect(){return this.rect;},getContext(){return{drawImage(){}};}});
 doc.body=doc.createElement('body');return doc;
}
const all=node=>[node,...node.children.flatMap(all)];
const t=(key,values)=>key+(values?JSON.stringify(values):'');
const i18n={t};
const tick=async(n=6)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const click=element=>Promise.all((element.map.get('click')??[]).map(({fn})=>fn({type:'click',target:element,stopPropagation(){},preventDefault(){}})));

test('bug report displays localized attachment limits and preserves literal storage failures',async()=>{
 const language=createBrowserI18n({messages:{'error.attachments.savedDataLimit':'Archive de {bytes} octets. Limite de {limit} octets.',
  'bugReport.savedDataUnavailable':'Pièce indisponible — {message}'}});
 for(const reason of [null,'IndexedDB: readonly volume']){
  const doc=dom(),configuration={enabled:true,savedDataEnabled:true,maxSavedDataBytes:2};
  const attachments=createBrowserCrashAttachments({document:doc,configuration,t:language.t,
   openStores:async()=>({}),exportBackup:async()=>{if(reason)throw Error(reason);return{file:new Blob(['zip'])};}});
  const report=createBrowserBugReportDialog({document:doc,i18n:language,configuration,attachments});
  const session=report.open(context()),saved=session.choices.savedData;
  await tick(15);
  assert.equal(saved.parent.children[1].textContent,'Pièce indisponible — '+(reason??'Archive de 3 octets. Limite de 2 octets.'));
  assert.equal(saved.disabled,true);assert.equal(saved.checked,false);
  report.close();
 }
});
const context=()=>({phase:'playing',runtime:'worker',snapshot:{scene:'Family Room',tick:500,state:'running'},environment:{userAgent:'Test browser',capabilities:'runtime=worker webAudio=1'},viewport:{width:1200,height:900},now:new Date('2026-11-12T10:00:00Z'),breadcrumbs:[{action:'command',command:61312}]});
const ZIP='UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==',PNG='iVBORw0KGgo=';
function files({available=true,measure=null}={}){const calls=[];let release;return{calls,capture(area){calls.push(['capture',area]);return{available,width:100,height:60};},preview(canvas,width,height){calls.push(['preview',width,height]);return true;},
 prepare(selection,{signal}={}){calls.push(['prepare',selection]);if(selection.savedData)return measure?Promise.reject(measure):new Promise((resolve,reject)=>{release=()=>resolve({savedData:ZIP});signal?.addEventListener('abort',()=>reject(signal.reason));});return Promise.resolve({screenshot:PNG});},dispose(){calls.push(['dispose']);},release:()=>release()};}
const UPLOADS={enabled:true,maxBytes:65536,maxRequestBytes:16777216,screenshotEnabled:true,savedDataEnabled:true,maxScreenshotBytes:2097152,maxSavedDataBytes:8388608};
const receipt=body=>'20261112T100000.000000Z-'+JSON.parse(body).code+'-'+'a'.repeat(24);

test('with uploads off: the three answers, Copy and Download, no Send or attachments, and a sentence on where to paste it',async()=>{
 const doc=dom(),downloads=[],api=createBrowserBugReportDialog({document:doc,i18n,attachments:files(),download:file=>downloads.push(file)});
 const anchor=doc.createElement('button');doc.body.append(anchor);anchor.focus();const s=api.open(context());
 assert.equal(s.dialog.open,true);assert.equal(s.dialog.className,'petz-crash-dialog petz-bug-dialog nd-window nd-frame3');assert.equal(s.dialog.attributes['aria-label'],'bugReport.title');assert.equal(doc.activeElement,s.happened);assert.ok(doc.body.children.includes(s.dialog));
 assert.equal(s.caption.className,'nd-caption nd-has-close');assert.equal(s.closer.className,'nd-close');
 assert.equal(all(s.dialog).find(n=>n.tag==='p')?.textContent,'bugReport.intro','the introduction comes first, above "What happened?"');
 assert.deepEqual(all(s.dialog).filter(n=>n.tag==='textarea').map(n=>n.dataset.bugAnswer??'report'),['happened','expected','steps','report']);
 assert.deepEqual([s.happened.maxLength,s.expected.maxLength,s.steps.maxLength],[2000,1000,2000]);assert.equal(s.happened.required,true);assert.equal(s.happened.attributes['aria-required'],'true');assert.equal(s.text.readOnly,true);
 assert.equal(s.send.hidden,true);assert.equal(all(s.dialog).filter(n=>n.tag==='input').length,0);assert.equal(s.note.textContent,'bugReport.uploadsOff');
 assert.deepEqual(all(s.dialog).filter(n=>n.tag==='button'&&n!==s.closer).map(n=>[n.textContent,n.className]),[['bugReport.copy','nd-push'],['error.download','nd-push'],['error.send','nd-push'],['bugReport.cancel','nd-push']]);
 assert.ok(s.text.value.startsWith('Petz Reframed bug report\nCode: BUG-'),s.text.value);
 const warning=all(s.happened.parent).find(n=>n.getAttribute('role')==='alert');
 assert.ok(warning);assert.equal(warning.textContent,'');assert.equal(s.happened.getAttribute('aria-describedby'),warning.id);
 assert.ok(s.details.parent.children.at(-1)===s.copy.parent);
 for(const value of ['','  \n\t ']){s.happened.value=value;s.happened.fire('input');await click(s.download);await click(s.copy);assert.equal(downloads.length,0);assert.deepEqual(doc.defaultView.navigator.clipboard.written,[]);assert.equal(warning.textContent,'bugReport.needHappened');assert.equal(s.status.textContent,'');assert.equal(s.happened.getAttribute('aria-invalid'),'true');assert.equal(doc.activeElement,s.happened);}
 s.happened.value=' ';s.happened.fire('input');assert.equal(warning.textContent,'bugReport.needHappened');
 s.happened.value='The dog walked through the wall';s.happened.fire('input');assert.equal(warning.textContent,'');assert.equal(s.happened.getAttribute('aria-invalid'),null);s.steps.value='1. Open the Case';s.steps.fire('input');
 assert.ok(s.text.value.includes('\nRoom: Family Room\n')&&s.text.value.includes('\nWhat happened:\n  The dog walked through the wall\n\nSteps to make it happen again:\n  1. Open the Case\n'),s.text.value);
 await click(s.copy);assert.deepEqual(doc.defaultView.navigator.clipboard.written,[s.text.value]);assert.equal(s.status.textContent,'error.copied');
 await click(s.download);assert.equal(downloads.length,1);assert.match(downloads[0].name,/^petz-bug-BUG-[0-9A-F]{8}\.log$/);assert.equal(new TextDecoder().decode(downloads[0].bytes),s.text.value);
 await click(s.send);assert.equal(s.status.textContent,'error.copied','a hidden Send does nothing');
 const escape=s.dialog.fire('cancel');assert.equal(escape.defaultPrevented,true);assert.equal(api.active,null);assert.equal(s.dialog.open,false);assert.equal(s.dialog.removed,true);assert.equal(doc.activeElement,anchor);
});

test('a clipboard the browser refuses opens Report details with the text selected',async()=>{
 const doc=dom();doc.defaultView.navigator.clipboard={writeText:async()=>{throw Error('denied');}};const s=createBrowserBugReportDialog({document:doc,i18n}).open(context());
 s.happened.value='x';s.happened.fire('input');await click(s.copy);assert.equal(s.details.open,true);assert.equal(s.text.selected,true);assert.equal(doc.activeElement,s.text);assert.equal(s.status.textContent,'error.copyManual');
});

test('with uploads on, the picture and the measured saved game ZIP are offered unticked, and Send posts them with the bug report once',async()=>{
 const doc=dom(),posts=[],attachments=files(),area={getBoundingClientRect:()=>({left:0,top:0,right:1024,bottom:742})};
 const api=createBrowserBugReportDialog({document:doc,i18n,configuration:UPLOADS,area,attachments,fetch:async(url,options)=>{posts.push({url,options,body:JSON.parse(options.body)});return{status:201,json:async()=>({id:receipt(options.body)})};},setTimeout:()=>1,clearTimeout:()=>{}});
 const s=api.open(context()),picture=s.choices.screenshot,saved=s.choices.savedData,size=saved.parent.children[1];
 assert.deepEqual(attachments.calls.slice(0,2),[['capture',area],['preview',160,120]],'the picture is taken as the dialog opens');
 assert.equal(picture.checked,false);assert.equal(picture.disabled,false);assert.equal(saved.checked,false);assert.equal(saved.disabled,true);assert.equal(size.textContent,'bugReport.measuringSavedData');
 assert.equal(all(s.dialog).find(n=>n.tag==='canvas').attributes['aria-label'],'bugReport.picture');assert.equal(s.send.hidden,false);assert.equal(s.note.textContent,'bugReport.sendNote');
 await tick();attachments.release();await tick();assert.equal(saved.disabled,false);assert.equal(size.textContent,t('bugReport.includeSavedData',{size:t('bugReport.sizeKb',{size:1})}));
 await click(s.send);assert.equal(posts.length,0);assert.ok(all(s.happened.parent).some(n=>n.textContent==='bugReport.needHappened'));
 s.happened.value='It froze';s.happened.fire('input');picture.checked=true;saved.checked=true;await click(s.send);
 assert.equal(posts.length,1);assert.equal(posts[0].url,'/api/crash-reports');assert.equal(posts[0].options.credentials,'omit');assert.match(posts[0].body.code,/^BUG-[0-9A-F]{8}$/);assert.deepEqual(posts[0].body.attachments,{screenshot:PNG,savedData:ZIP});assert.equal(posts[0].body.report,s.text.value);assert.ok(posts[0].body.report.includes('\nWhat happened:\n  It froze\n'));
 assert.deepEqual(attachments.calls.filter(c=>c[0]==='prepare').map(c=>c[1]),[{savedData:true},{screenshot:true}],'the measured ZIP is the one sent: no second export');
 assert.equal(s.status.textContent,t('bugReport.sent',{id:receipt(posts[0].options.body)}));assert.equal(s.send.disabled,true);
 for(const input of [s.happened,s.expected,s.steps])assert.equal(input.readOnly,true);assert.equal(picture.disabled,true);assert.equal(saved.disabled,true);
 // Sent: nothing is left to cancel, so Cancel goes; the caption's close box closes the dialog.
 assert.equal(s.cancel.hidden,true);assert.equal(s.cancel.textContent,'bugReport.cancel');assert.equal(s.closer.disabled,false);
 await click(s.send);assert.equal(posts.length,1,'a sent report is not sent again');await click(s.copy);assert.deepEqual(doc.defaultView.navigator.clipboard.written,[posts[0].body.report]);
 await click(s.closer);assert.equal(api.active,null);assert.deepEqual(attachments.calls.at(-1),['dispose']);
 const again=api.open(context());assert.equal(again.happened.value,'');assert.equal(again.send.disabled,false);assert.equal(again.choices.screenshot.checked,false);assert.ok(!again.cancel.hidden,'a new report has its Cancel');
});

test('unticked attachments send the report alone; a saved game ZIP that cannot be made stays unavailable',async()=>{
 const doc=dom(),posts=[],attachments=files({measure:Error('The saved game ZIP exceeds the attachment size limit.')});
 const s=createBrowserBugReportDialog({document:doc,i18n,configuration:UPLOADS,attachments,fetch:async(url,options)=>{posts.push(JSON.parse(options.body));return{status:201,json:async()=>({id:receipt(options.body)})};},setTimeout:()=>1,clearTimeout:()=>{}}).open(context());
 await tick();assert.equal(s.choices.savedData.disabled,true);assert.equal(s.choices.savedData.parent.children[1].textContent,t('bugReport.savedDataUnavailable',{message:'The saved game ZIP exceeds the attachment size limit.'}));
 s.happened.value='Sound stopped';await click(s.send);assert.deepEqual(Object.keys(posts[0]),['code','report']);assert.equal(s.choices.savedData.disabled,true);
 const none=createBrowserBugReportDialog({document:dom(),i18n,configuration:{...UPLOADS,screenshotEnabled:false},attachments:files({available:false})}).open(context());assert.equal(none.choices.screenshot,undefined);
 const unavailable=createBrowserBugReportDialog({document:dom(),i18n,configuration:UPLOADS,attachments:files({available:false})}).open(context());assert.equal(unavailable.choices.screenshot,undefined,'no picture row without a picture');
});

// The page's report server (web/shared/browser-report-server.js) is asked as the dialog opens. Another server answers
// later: the note says it is being asked, then the boxes, the note and Send come with its settings, and its fetch sends.
test('with another report server, the boxes, the note and Send wait for its answer, and the report goes to it',async()=>{
 const doc=dom(),posts=[],attachments=files(),answers=[],area={getBoundingClientRect:()=>({left:0,top:0,right:1024,bottom:742})};
 const reports={lookup(take,say){say('asking');answers.push((configuration,said='')=>{take({configuration,fetch:async(url,options)=>{posts.push({url,body:JSON.parse(options.body)});return{status:201,json:async()=>({id:receipt(options.body)})};}});say(said);});}};
 const made=[],api=createBrowserBugReportDialog({document:doc,i18n,reports,area,attachments:settings=>{made.push(settings);return attachments;},fetch:()=>assert.fail('not the page\'s own fetch'),setTimeout:()=>1,clearTimeout:()=>{}});
 const s=api.open(context());
 assert.equal(s.note.textContent,'asking');assert.equal(s.send.hidden,true);assert.equal(all(s.dialog).filter(n=>n.tag==='input').length,0);assert.deepEqual([made,attachments.calls],[[],[]]);
 answers.shift()(UPLOADS);
 assert.deepEqual(made,[UPLOADS],'an owner made for that server\'s settings');assert.deepEqual(attachments.calls.slice(0,2),[['capture',area],['preview',160,120]]);
 assert.equal(s.note.textContent,'bugReport.sendNote');assert.equal(s.send.hidden,false);assert.equal(s.choices.screenshot.checked,false);assert.equal(s.choices.savedData.checked,false);
 await tick();attachments.release();await tick();
 s.happened.value='It froze';s.happened.fire('input');s.choices.screenshot.checked=true;await click(s.send);
 assert.equal(posts.length,1);assert.equal(posts[0].url,'/api/crash-reports');assert.deepEqual(posts[0].body.attachments,{screenshot:PNG});assert.equal(posts[0].body.report,s.text.value);
 await click(s.closer);assert.deepEqual(attachments.calls.at(-1),['dispose']);
 // A server that cannot be reached or takes no reports: no boxes and no Send, and the note says so.
 const other=api.open(context());answers.shift()(null,'not there');
 assert.equal(other.note.textContent,'not there');assert.equal(other.send.hidden,true);assert.equal(all(other.dialog).filter(n=>n.tag==='input').length,0);
 // A dialog closed before the answer takes nothing from it.
 api.close();const late=answers.length;api.open(context());api.close();answers.at(-1)(UPLOADS);assert.equal(answers.length,late+1);assert.equal(made.length,2);
});

test('switched off in Online Options, the note says so and there is no Send and no box',async()=>{
 const reports=createBrowserReportServer({setting:createBrowserReportSetting({storage:{getItem:key=>key===REPORTS_KEY?'false':null}}),configuration:UPLOADS,fetch:()=>assert.fail('nothing is sent'),t});
 const doc=dom(),downloads=[],s=createBrowserBugReportDialog({document:doc,i18n,reports,attachments:files(),download:file=>downloads.push(file)}).open(context());
 assert.equal(s.note.textContent,'bugReport.reportsOff');assert.equal(s.send.hidden,true);assert.equal(all(s.dialog).filter(n=>n.tag==='input').length,0);
 s.happened.value='Stuck';s.happened.fire('input');await click(s.send);await click(s.download);assert.equal(downloads.length,1,'Download still works');
});

// A saved game ZIP that could not be made although its box is ticked: nothing is sent, and the status line says why in
// the dialog's words (bugReport.savedDataMissing inside error.attachmentFailed), else in the English catalog's.
test('a ticked saved game ZIP that could not be made stops the report in the dialog\'s words',async()=>{
 for(const [language,said] of [[createBrowserI18n(),'Could not attach the selected files: Saved game data is not available. Uncheck the unavailable attachment to send the report without it.'],
  [createBrowserI18n({messages:{'bugReport.savedDataMissing':'Pas de partie.','error.attachmentFailed':'Échec : {message}'}}),'Échec : Pas de partie.']]){
  const s=createBrowserBugReportDialog({document:dom(),i18n:language,configuration:UPLOADS,attachments:files({measure:Error('IndexedDB: readonly volume')}),fetch:()=>assert.fail('sent without its ZIP'),setTimeout:()=>1,clearTimeout:()=>{}}).open(context());
  await tick();s.choices.savedData.checked=true;s.happened.value='It froze';s.happened.fire('input');await click(s.send);await tick();
  assert.equal(s.status.textContent,said);
 }
});

test('Cancel, the close box and Escape close it except while it sends; a forced close always does, and stops measuring',async()=>{
 const doc=dom(),attachments=files();let finish;const api=createBrowserBugReportDialog({document:doc,i18n,configuration:UPLOADS,attachments,fetch:()=>new Promise(resolve=>finish=resolve),setTimeout:()=>1,clearTimeout:()=>{}});
 const anchor=doc.createElement('button');anchor.focus();const s=api.open(context());s.happened.value='Stuck';const sending=click(s.send);await tick();
 assert.equal(s.pending,true);assert.equal(s.cancel.disabled,true);assert.equal(s.closer.disabled,true);assert.equal(s.happened.readOnly,true);
 await click(s.cancel);await click(s.closer);s.dialog.fire('cancel');assert.equal(api.close(),false);assert.equal(api.active,s);assert.equal(s.dialog.open,true);
 finish({status:503});await sending;assert.equal(s.pending,false);assert.equal(s.status.textContent,'error.sendBusy');assert.equal(s.happened.readOnly,false);assert.equal(s.send.disabled,false);
 await click(s.closer);assert.equal(api.active,null);assert.equal(doc.activeElement,anchor);
 const t2=api.open(context());anchor.focus();const measuring=t2.measure;assert.equal(measuring.signal.aborted,false);assert.equal(api.close({force:true}),true);assert.equal(measuring.signal.aborted,true);assert.equal(t2.dialog.removed,true);
});

test('keys and pointer events stop at the dialog; a key aimed elsewhere while it is open is stopped before the document',()=>{
 const doc=dom(),view=doc.defaultView,api=createBrowserBugReportDialog({document:doc,i18n}),s=api.open(context());
 for(const type of ['keydown','keyup','keypress','pointerdown','pointerup','pointermove','pointercancel','mousedown','mouseup','mousemove','click','dblclick','contextmenu','wheel'])assert.equal(s.dialog.fire(type).stopped,true,type);
 for(const type of ['keydown','keyup','keypress']){assert.equal(view.fire(type,{target:s.happened}).stopped,false,'a key in the dialog goes on to the field');assert.equal(view.fire(type,{target:doc.body}).stopped,true,type);assert.equal(view.map.get(type)[0].options,true,'caught before the document');}
 api.close();for(const type of ['keydown','keyup','keypress','resize'])assert.equal(view.listening(type),0,type);
});

test('the dialog stays inside the visible page above an on-screen keyboard and scrolls the field being typed in into view',()=>{
 const visual={...events(),width:390,height:400,offsetLeft:0,offsetTop:300},doc=dom({width:390,height:844,visual});
 const s=createBrowserBugReportDialog({document:doc,i18n,area:{getBoundingClientRect:()=>({left:0,top:0,right:390,bottom:300})}}).open(context());
 s.dialog.rect={left:12,top:312,right:378,bottom:688,width:366,height:376};s.happened.rect={left:20,top:650,right:370,bottom:740,width:350,height:90};s.dialog.scrollTop=0;s.happened.focus();
 visual.fire('resize');assert.equal(s.dialog.style.maxHeight,'376px');assert.equal(s.dialog.style.maxWidth,'366px');assert.equal(s.dialog.style.top,'312px');assert.equal(s.dialog.style.left,'12px');assert.equal(s.dialog.style.position,'fixed');assert.equal(s.dialog.scrollTop,64);
 s.happened.rect={left:20,top:290,right:370,bottom:380,width:350,height:90};s.dialog.fire('focusin',{target:s.happened});assert.equal(s.dialog.scrollTop,30);
 Object.assign(visual,{height:844,offsetTop:0});visual.fire('resize');assert.equal(s.dialog.style.maxHeight,'820px');
});

test('the size grip: "What happened?" takes the added height, and once the grip is pressed a new size no longer centres the dialog again',()=>{
 const visual={...events(),width:1200,height:900,offsetLeft:0,offsetTop:0},doc=dom({visual}),area={offsetWidth:1024,getBoundingClientRect:()=>({left:0,top:0,right:1024,bottom:742,width:1024,height:742})};
 const s=createBrowserBugReportDialog({document:doc,i18n,area}).open(context()),grip=s.dialog.children.at(-1);
 assert.deepEqual([grip.className,grip.dataset.windowGrip,grip.attributes['aria-hidden']],['nd-grip','true','true']);assert.equal(s.happened.dataset.windowGrow,'true');
 // Centred on the game area: a wider dialog is placed again, further left.
 s.dialog.rect={left:222,top:183,right:802,bottom:559,width:580,height:376};visual.fire('resize');assert.deepEqual([s.dialog.style.left,s.dialog.style.top],['222px','183px']);
 grip.fire('pointerdown',{button:2,isPrimary:true,pointerId:1,clientX:800,clientY:556});
 s.dialog.rect={...s.dialog.rect,width:680,right:902};visual.fire('resize');assert.deepEqual([s.dialog.style.left,s.dialog.style.top],['172px','183px'],'a right press resizes nothing');
 // A press of the grip with the primary button: the dialog keeps its top-left corner from then on.
 grip.fire('pointerdown',{button:0,isPrimary:true,pointerId:1,clientX:900,clientY:556});assert.equal(grip.captured,1);
 s.dialog.rect={...s.dialog.rect,width:780,right:1002};visual.fire('resize');assert.deepEqual([s.dialog.style.left,s.dialog.style.top],['172px','183px']);
 assert.equal(s.dialog.style.maxWidth,'1176px','it still never grows past the visible page');
});

test('the saved game ZIP size reads in whole kilobytes below a megabyte and megabytes above',()=>{
 const t=(key,values)=>key+':'+values.size;assert.equal(browserBugReportSize(1,t),'bugReport.sizeKb:1');assert.equal(browserBugReportSize(1024,t),'bugReport.sizeKb:1');assert.equal(browserBugReportSize(1025,t),'bugReport.sizeKb:2');assert.equal(browserBugReportSize(1572864,t),'bugReport.sizeMb:1.5');
});
