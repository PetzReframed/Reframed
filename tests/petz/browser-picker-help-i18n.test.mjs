import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserOpenFilePicker} from '../../web/petz/browser-open-file-picker.js';
// The chosen file holds three bytes, not a pet: a placeholder file name.
const PET_FILE='Chosen.pet';
import {createBrowserHelpViewer} from '../../web/shared/browser-help-viewer.js';
import {PETZ_HELP} from '../../web/petz/browser-help-content.js';
import {loadBrowserPictureJxl,browserPictureJxlPack,writeBrowserPictureJxlPackage} from '../../web/shared/browser-picture-jxl.js';
import {resolveObjectURL} from 'node:buffer';
import {readFileSync} from 'node:fs';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],addEventListener(){},timers:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  get classList(){return{add:()=>{}};},replaceChildren(...children){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...children);},get lastChild(){return this.children.at(-1);},querySelector(selector){return this.querySelectorAll(selector)[0]??null;},contains(e){return this===e||this.children.some(c=>c.contains(e));},scrollIntoView(){},append(...children){for(const child of children)this.appendChild(child);},insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag)||selector==='[aria-selected]'&&c.attributes['aria-selected']!==undefined||selector==='[data-help-label]'&&c.dataset.helpLabel!==undefined)out.push(c);visit(c);}};visit(this);return out;}});
 doc.defaultView.setTimeout=fn=>doc.timers.push(fn);doc.defaultView.getComputedStyle=e=>e.style;doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior,game:PETZ_HELP};
}

const find=(f,tag,text)=>f.container.querySelectorAll(tag).find(e=>text===undefined||e.textContent===text);
test('picker translates chrome while preserving native title/filter and exact file transport',async()=>{
 const f=dom(),i18n=createBrowserI18n({messages:{'filePicker.open':'Choose test','filePicker.cancel':'Abort test','filePicker.filter':'{patterns} / {label}'}}),picker=createBrowserOpenFilePicker({...f,i18n});
 const result=picker.open({kind:'open-file',title:'Native {title}',filter:'Pet <names>\0*.pet;*.dog\0\0',multiple:true});
 assert.equal(find(f,'h2').textContent,'Native {title}');assert.equal(find(f,'label').textContent,'*.pet;*.dog / Pet <names>');
 const input=find(f,'input');assert.equal(input.accept,'.pet,.dog');assert.equal(input.multiple,true);assert.equal(find(f,'h2').id,'native-open-file-title');
 input.files=[{name:PET_FILE,size:3,lastModified:42,arrayBuffer:async()=>Uint8Array.of(1,2,255).buffer}];input.fire('change');await settle();find(f,'button','Choose test').fire('click');
 assert.deepEqual(await result,[{name:PET_FILE,bytes:Uint8Array.of(1,2,255),mtime:42}]);assert.equal(f.doc.activeElement,f.prior);
 const cancelled=picker.open({kind:'open-file'});find(f,'button','Abort test').fire('click');assert.equal(await cancelled,null);assert.equal(f.doc.adoptedStyleSheets.length,2);assert.match(f.doc.adoptedStyleSheets[1].text,/dialog\[data-native-file-picker\]/);
});
test('picker default English, translated size failure and Escape keep cancellation behavior',async()=>{
 const f=dom(),picker=createBrowserOpenFilePicker({...f,i18n:createBrowserI18n({messages:{'filePicker.sizeLimit':'Limit {size} MB test'}})}),result=picker.open({kind:'open-file'});
 assert.equal(find(f,'h2').textContent,'Open');assert.equal(find(f,'p').textContent,'Choose a file from this computer.');
 const input=find(f,'input');input.files=[{name:'large.pet',size:17*1024*1024,arrayBuffer(){throw Error('must not read');}}];input.fire('change');await settle();
 assert.equal(find(f,'p').textContent,'Limit 16 MB test');assert.equal(find(f,'button','Open').disabled,true);find(f,'dialog').fire('cancel');assert.equal(await result,null);
 const plain=createBrowserOpenFilePicker(f).open({kind:'open-file'});assert.equal(find(f,'button','Cancel').textContent,'Cancel');find(f,'dialog').fire('cancel');await plain;
});
test('interactive Open shows Windows-1252 labels and returns ordered native filenames',async()=>{
 const f=dom(),picker=createBrowserOpenFilePicker(f),answer=picker.open({kind:'open-file',multiple:true});
 const input=find(f,'input'),status=find(f,'p'),open=find(f,'button','Open');
 const file=(name,n)=>({name,size:1,lastModified:n,arrayBuffer:async()=>Uint8Array.of(n).buffer});
 for(const name of ['x\x81.pet','../x.pet','x∕y.pet','..','猫.pet']){
  input.files=[file(name,1)];input.fire('change');await settle();assert.equal(open.disabled,true,name);
 }
 input.files=[file('D’Art.pet',1),file('€uro.pet',2)];input.fire('change');await settle();
 assert.equal(open.disabled,false);assert.equal(status.textContent,'D’Art.pet, €uro.pet');open.fire('click');
 assert.deepEqual(await answer,[{name:'D\x92Art.pet',bytes:Uint8Array.of(1),mtime:1},{name:'\x80uro.pet',bytes:Uint8Array.of(2),mtime:2}]);
});
function helpData(){return{title:'Authored <title> {title}',defaultTopic:0,fonts:[],topics:[{title:'Original topic',nonScroll:[],body:[],prev:null,next:null}],contents:[{level:1,text:'Original topic',topic:0}],keywords:[{text:'Authored keyword',topics:[0]}]};}
test('opening Help again retries a failed load and returns to the topics list',async()=>{
 const f=dom();let attempts=0;
 const viewer=createBrowserHelpViewer({...f,load:async()=>{
  if(++attempts===1)throw Error('temporarily offline');
  return helpData();
 }});
 const open={file:'Petz5.hlp',command:9};
 await viewer.request(open);
 assert.match(find(f,'p').textContent,/temporarily offline/);
 await viewer.request(open);
 assert.equal(attempts,2);
 assert.ok(find(f,'button','Contents'));
 assert.equal(viewer.diagnostics().topic,null);
 await viewer.request(open);
 assert.equal(attempts,2);
});

test('closing Help during a pending load keeps the window closed after success or failure',async()=>{
 for(const fail of [false,true]){
  const f=dom();let ready,failed,attempts=0;
  const viewer=createBrowserHelpViewer({...f,load:()=>{
   if(++attempts>1)return helpData();
   return new Promise((resolve,reject)=>{ready=resolve;failed=reject;});
  }});
  const open={file:'Petz5.hlp',command:9},first=viewer.request(open);
  await viewer.request({...open,command:2});
  if(fail)failed(Error('offline'));else ready(helpData());
  await first;
  assert.equal(viewer.diagnostics().open,false);
  assert.equal(find(f,'button','Contents'),undefined);
  await viewer.request(open);
  assert.equal(viewer.diagnostics().open,true);
  assert.ok(find(f,'button','Contents'));
  assert.equal(attempts,fail?2:1);
 }
});

test('a superseded read of the port\'s help pages cannot replace the latest pages',async()=>{
 const f=dom(),data=helpData(),reads=[];
 let firstRead;
 const started=new Promise(resolve=>{firstRead=resolve;});
 const viewer=createBrowserHelpViewer({...f,load:async()=>data,portPages:()=>new Promise(resolve=>{
  reads.push(resolve);firstRead();
 })});
 const menu={file:'Petz5.hlp',command:9},old=viewer.request(menu);
 await started;viewer.quit();
 const latest=viewer.request(menu);
 await settle();assert.equal(reads.length,2);
 const topic=title=>({name:'page',title,nonScroll:[],body:[],prev:null,next:null});
 reads[1]([topic('Latest help')]);await latest;
 reads[0]([topic('Closed help')]);await old;
 assert.equal(data.topics.at(-1).title,'Latest help');
 assert.ok(find(f,'span','Latest help'));
});

test('Help injected chrome retains authored titles, Index, Find and native command transport',async()=>{
 const f=dom(),data=helpData(),i18n=createBrowserI18n({messages:{'helpViewer.topicsTitle':'Topics test: {title}','helpViewer.index':'Index test','helpViewer.find':'Find test','helpViewer.close':'Close test','helpViewer.foundCount':{one:'{count} result test',other:'{count} results test'}}});
 const viewer=createBrowserHelpViewer({...f,i18n,load:async()=>data});await viewer.request({file:'Petz5.hlp',command:9});
 assert.ok(find(f,'span','Topics test: Authored <title> {title}'));assert.ok(find(f,'span','Original topic'));
 find(f,'button','Index test').fire('click');assert.ok(find(f,'div','Authored keyword'));
 find(f,'button','Find test').fire('click');while(f.doc.timers.length)f.doc.timers.shift()();assert.ok(find(f,'div','1 result test'));
 await viewer.request({file:'Petz5.hlp',command:3});assert.equal(viewer.diagnostics().topic,0);assert.ok(f.container.querySelectorAll('button').some(e=>e.getAttribute('aria-label')==='Close test'));
 await viewer.request({file:'Petz5.hlp',command:2});assert.equal(viewer.diagnostics().open,false);assert.equal(data.topics[0].title,'Original topic');
});
test('Help default English and parameterized failure keep arbitrary error values literal',async()=>{
 const f=dom(),viewer=createBrowserHelpViewer({...f,load:async()=>helpData()});await viewer.request({file:'missing {file}.hlp',command:3});assert.equal(find(f,'p').textContent,'Cannot find the missing {file}.hlp file.');assert.ok(find(f,'button','Help Topics'));
 const g=dom(),failed=createBrowserHelpViewer({...g,i18n:createBrowserI18n({messages:{'helpViewer.loadError':'Load test: {error}'}}),load:async()=>{throw Error('<bad> {error}');}});await failed.request({file:'Petz5.hlp',command:3});assert.equal(find(g,'p').textContent,'Load test: <bad> {error}');
 for(const count of [0,1,2])assert.equal(createBrowserI18n().t('helpViewer.foundCount',{count}),`${count} Topic${count===1?'':'s'} Found`);
});
// A Help picture travels as a JPEG XL package (tools/petz/bundle_jxl.py help_pictures): the viewer rebuilds its BMP in memory.
function helpBmp(){
 const width=5,height=3,stride=8,palette=[[0,0,0],[255,0,0],[0,128,255],[255,255,255]],out=new Uint8Array(54+16+stride*height),v=new DataView(out.buffer);
 out[0]=0x42;out[1]=0x4d;v.setUint32(2,out.length,true);v.setUint32(10,70,true);v.setUint32(14,40,true);v.setInt32(18,width,true);v.setInt32(22,height,true);v.setUint16(26,1,true);v.setUint16(28,8,true);v.setUint32(34,stride*height,true);v.setUint32(46,4,true);
 palette.forEach(([r,g,b],k)=>{out[54+k*4]=b;out[55+k*4]=g;out[56+k*4]=r;});
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)out[70+y*stride+x]=(x+y)%4;return out;
}
test('reopening a Help topic reuses its bitmap URL without unpacking the original picture twice',async t=>{
 const data=helpData(),bmp=helpBmp(),bytes=Buffer.from(bmp).toString('base64');
 data.topics[0].body=[{spaceAbove:0,rightIndent:0,spaceBelow:0,leftIndent:0,firstIndent:0,align:'left',tabs:[],
  runs:[{t:'image',bitmap:0,align:'inline'},{t:'image',bitmap:0,align:'inline'}]}];
 data.bitmaps=[{name:'bm0',width:5,height:3,mime:'image/bmp',data:bytes}];
 const decode=globalThis.atob;let decodes=0;
 t.mock.method(globalThis,'atob',value=>{if(value===bytes)decodes++;return decode(value);});
 const f=dom(),viewer=createBrowserHelpViewer({...f,load:async()=>data}),contents={file:'Petz5.hlp',command:3};
 await viewer.request(contents);const url=find(f,'img').src;
 viewer.quit();await viewer.request(contents);
 assert.equal(find(f,'img').src,url);
 assert.deepEqual(new Uint8Array(await resolveObjectURL(url).arrayBuffer()),bmp);
 assert.equal(decodes,1);
});

test('Help limits materialized picture packages to the available decoder slots',async t=>{
 const {browserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js');
 const keeper=browserPictureKeeper(),slots=keeper.slots;
 const data=helpData(),bmp=helpBmp(),reads=[];
 const total=slots+5;
 data.bitmaps=Array.from({length:total},(_,index)=>({name:'bm'+index,jxl:btoa(String.fromCharCode(index))}));
 let started;
 const first=new Promise(resolve=>{started=resolve;});
 const gates=[];
 t.mock.method(keeper,'unpack',bytes=>new Promise(resolve=>{
  reads.push(bytes[0]);gates.push(()=>resolve(bmp));
  if(reads.length===slots)started();
 }));
 const f=dom(),viewer=createBrowserHelpViewer({...f,load:async()=>data});
 const pending=viewer.request({file:'Petz5.hlp',command:9});
 await first;
 const initial=reads.length;
 while(gates.length){gates.shift()();await settle();}
 await pending;
 assert.equal(initial,slots,'packages materialized before any decoder finished');
 assert.deepEqual(reads,Array.from({length:total},(_,i)=>i));
 assert.ok(data.bitmaps.every(item=>item.bytes===bmp));
});

test('a failed Help picture cancels sibling decodes and leaves queued pictures unread',async t=>{
 const {browserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js');
 const keeper=browserPictureKeeper(),data=helpData(),started=[],late=[];
 data.bitmaps=Array.from({length:keeper.slots+3},(_,i)=>({name:'bm'+i,jxl:btoa(String.fromCharCode(i))}));
 let rejectFirst,allStarted;
 const active=new Promise(resolve=>{allStarted=resolve;});
 t.mock.method(keeper,'unpack',(bytes,{signal})=>new Promise((resolve,reject)=>{
  started.push(signal);
  if(started.length===keeper.slots)allStarted();
  if(bytes[0]===0)rejectFirst=reject;
  else late.push(()=>resolve(helpBmp()));
 }));
 const warnings=t.mock.method(console,'error',()=>{});
 const f=dom(),viewer=createBrowserHelpViewer({...f,load:async()=>data});
 const request=viewer.request({file:'Petz5.hlp',command:3});
 await active;assert.equal(typeof rejectFirst,'function');
 rejectFirst(Error('damaged data'));
 await request;
 assert.equal(started.length,keeper.slots);
 assert.ok(started.every(signal=>signal.aborted));
 late.forEach(finish=>finish());await settle();
 assert.ok(data.bitmaps.every(row=>row.bytes===undefined));
 assert.equal(warnings.mock.callCount(),1);
 assert.match(find(f,'p').textContent,/help picture bm0 cannot be shown/);
});

test('a Help picture sent as a JPEG XL package is rebuilt into its exact BMP when the Help opens; one that does not rebuild is reported',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const bmp=helpBmp(),pkg=writeBrowserPictureJxlPackage(browserPictureJxlPack(bmp)),data=helpData();
 data.topics[0].body=[{spaceAbove:0,rightIndent:0,spaceBelow:0,leftIndent:0,firstIndent:0,align:'left',tabs:[],runs:[{t:'image',bitmap:0,align:'inline'}]}];
 data.bitmaps=[{name:'bm0',width:5,height:3,mime:'image/bmp',jxl:Buffer.from(pkg).toString('base64')}];
 const f=dom(),viewer=createBrowserHelpViewer({...f,load:async()=>structuredClone(data)});await viewer.request({file:'Petz5.hlp',command:3});
 const img=find(f,'img'),blob=resolveObjectURL(img.src);assert.equal(blob.type,'image/bmp');assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),bmp);
 const damaged=structuredClone(data);damaged.bitmaps[0].jxl=Buffer.from(pkg.subarray(0,pkg.length-4)).toString('base64');
 const g=dom(),said=[],error=console.error;console.error=(...a)=>said.push(a.map(String).join(' '));
 try{await createBrowserHelpViewer({...g,load:async()=>damaged}).request({file:'Petz5.hlp',command:3});}finally{console.error=error;}
 assert.match(find(g,'p').textContent,/the help picture bm0 cannot be shown/);assert.equal(said.length,1);assert.match(said[0],/Help picture bm0/);assert.equal(find(g,'img'),undefined);
});

// Port addition: the port's own help pages (web/content/help, portPages) are the Petz 5 Reframed book, each a topic
// with its title in the title band; << and >> browse them in the book's order. A port window's Help button
// (browser-options-panels.js) opens its page above that window.
test('a port window\'s Help opens its own page above that window; the pages are a book, Index entries and a browse sequence',async()=>{
 const f=dom(),data=helpData();
 data.fonts=[{face:'Arial',size:10,bold:false,italic:false,underline:false,strike:false,color:'#000000'}];
 const para=text=>({align:'left',spaceAbove:0,spaceBelow:0,leftIndent:0,rightIndent:0,firstIndent:0,tabs:[],runs:[{t:'text',text,font:0}]});
 let listed=['breed','editor','zebra'];
 const pages=()=>listed.map(name=>({name,title:name[0].toUpperCase()+name.slice(1)+' page',prev:null,next:null,nonScroll:[para(name+' title')],body:[para('About '+name)]}));
 const viewer=createBrowserHelpViewer({...f,load:async()=>data,portPages:async()=>pages()});
 // The asking window: a dialog in its layer over the game area, as an options panel is.
 const layer=f.doc.createElement('div'),panel=f.doc.createElement('section');layer.style.zIndex='10000';f.container.appendChild(layer);layer.appendChild(panel);
 const seek=(node,test)=>{for(const c of node.children){if(test(c))return c;const deeper=seek(c,test);if(deeper)return deeper;}return null;};
 const root=()=>seek(f.container,n=>n.dataset.helpViewer==='true'),region=name=>seek(root(),n=>n.dataset.helpRegion===name),words=n=>n.textContent+n.children.map(words).join('');
 await viewer.page('editor',{over:panel});
 assert.deepEqual(viewer.diagnostics(),{open:true,topic:2,history:0});assert.equal(root().style.zIndex,'10001','above the asking window');
 assert.deepEqual([region('nonScroll').style.display,words(region('nonScroll')),words(region('body'))],['','editor title','About editor'],'the title band, then the text');
 // The topic window is resized by the port windows' size grip (browser-window-resize.js), not by CSS resize.
 const grip=seek(root(),n=>n.dataset.windowGrip==='true');assert.ok(grip);assert.equal(grip.parentElement,region('body').parentElement.parentElement);assert.equal(grip.parentElement.style.resize,undefined);
 assert.deepEqual(data.contents.map(r=>[r.level,r.text,r.topic]),[[1,'Petz 5 Reframed',null],[2,'Breed page',1],[2,'Editor page',2],[2,'Zebra page',3],[1,'Petz 5 Original',null],[2,'Original topic',0]]);
 assert.deepEqual(data.keywords.map(k=>[k.text,k.topics]),[['Authored keyword',[0]],['Breed page',[1]],['Editor page',[2]],['Zebra page',[3]]]);
 assert.deepEqual(data.topics.slice(1).map(t=>[t.name,t.prev,t.next]),[['breed',null,2],['editor',1,3],['zebra',2,null]],'the book is their browse sequence');
 // << and >> browse the book, and Back returns.
 const button=text=>f.container.querySelectorAll('button').find(e=>e.textContent===text);
 button('>>').fire('click');assert.equal(viewer.diagnostics().topic,3);assert.equal(button('>>').disabled,true);
 button('<<').fire('click');button('<<').fire('click');assert.equal(viewer.diagnostics().topic,1);assert.equal(button('<<').disabled,true);
 button('Back').fire('click');assert.equal(viewer.diagnostics().topic,2);
 // Asked again while the help is open: the topic shown goes into Back's history. A name no page has shows the first.
 await viewer.page('breed');assert.equal(viewer.diagnostics().topic,1);const before=viewer.diagnostics().history;
 await viewer.page('missing');assert.deepEqual(viewer.diagnostics(),{open:true,topic:1,history:before+1});
 viewer.quit();await viewer.page('zebra');assert.deepEqual(viewer.diagnostics(),{open:true,topic:3,history:0},'a closed help starts a new history');
 // A shorter list on the next opening: the pages it no longer has leave the help, Back's history and the topic shown.
 listed=['breed'];await viewer.page('breed');assert.deepEqual(viewer.diagnostics(),{open:true,topic:1,history:0});
 assert.equal(data.topics.length,2);assert.deepEqual(data.contents.filter(r=>r.topic!==null).map(r=>r.text),['Breed page','Original topic']);
 // A viewer without port pages opens nothing.
 const g=dom();await createBrowserHelpViewer({...g,load:async()=>helpData()}).page('breed');assert.equal(seek(g.container,n=>n.dataset.helpViewer==='true'),null);
});

// The Editor's Add / Remove Sounds panel (browser-native-application.js editorSoundsExtension), exercised as written: it
// asks the page's file picker for .wav files and puts the new ones in the game's Playscene Editor folder.
const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
const soundsStart=application.indexOf('function editorSoundsExtension(doc){'),soundsEnd=application.indexOf(' return node;}',soundsStart)+' return node;}'.length;
assert.ok(soundsStart>0&&soundsEnd>soundsStart,'Editor sounds panel anchors');
function editorSounds(gameI18n,chosen,kept=true){
 const requests=[],mounted=[],failures=[],root=Uint8Array.from('C:\\Petz\0',c=>c.charCodeAt(0));
 const world={getShlGlobals:()=>({field38:1}),global66a800:0},heap={bytes:()=>root,readPointer:()=>0},fs={fileExists:path=>path.endsWith('\Shipped.wav'),mountFile:file=>mounted.push(file.path)};
 const make=new Function('gameI18n','onOpenFileRequest','world','heap','fs','uploadsKept','applicationFailure','createNativeEditorSounds',application.slice(soundsStart,soundsEnd)+';return editorSoundsExtension;');
 const extension=make(gameI18n,async intent=>{requests.push(intent);return chosen;},world,heap,fs,kept?{added(){}}:null,error=>failures.push(error),()=>assert.fail('no Editor is open'));
 const panel=extension(dom().doc),[button,status]=panel.children;return{button,status,requests,mounted,failures};
}
test('Editor sound files: the button, the picker request and the result line come from the catalog; names and the *.wav pattern stay',async()=>{
 const wav=name=>({name,mtime:5000,bytes:Uint8Array.from('RIFF\0\0\0\0WAVEfmt ',c=>c.charCodeAt(0))}),bad={name:'Bad.wav',mtime:0,bytes:Uint8Array.of(1,2)};
 let s=editorSounds(createBrowserI18n(),[wav('New {name}.wav'),wav('Shipped.wav'),bad]);
 assert.equal(s.button.textContent,'Add Sound Files...');s.button.fire('click');await settle();
 assert.deepEqual([s.requests[0].title,s.requests[0].filter,s.requests[0].owner],['Add Sound Files','Sound Files (*.wav)\0*.wav\0\0','editor-sounds']);
 assert.equal(s.status.textContent,'Added 1.');assert.deepEqual(s.mounted,['C:\\Petz\\Resource\\Playscene Editor\\New {name}.wav']);assert.deepEqual(s.failures,[]);
 s=editorSounds(createBrowserI18n(),[wav('One.wav'),wav('Two.wav')],false);s.button.fire('click');await settle();assert.equal(s.status.textContent,'Added 2 for this session.');
 s=editorSounds(createBrowserI18n(),[bad]);s.button.fire('click');await settle();assert.equal(s.status.textContent,'No new valid .wav file.');assert.deepEqual(s.mounted,[]);
 // Injected copy; the session line is not given, so it stays English.
 const i18n=createBrowserI18n({messages:{'editorSounds.add':'Add test','editorSounds.pickerTitle':'Title test','editorSounds.filter':'Filter test','editorSounds.added':{one:'One {count} test',other:'Many {count} test'},'editorSounds.none':'None test'}});
 s=editorSounds(i18n,[wav('A.wav')]);assert.equal(s.button.textContent,'Add test');s.button.fire('click');await settle();
 assert.deepEqual([s.requests[0].title,s.requests[0].filter],['Title test','Filter test\0*.wav\0\0']);assert.equal(s.status.textContent,'One 1 test');
 s=editorSounds(i18n,[wav('A.wav'),wav('B.wav')]);s.button.fire('click');await settle();assert.equal(s.status.textContent,'Many 2 test');
 s=editorSounds(i18n,[wav('A.wav'),wav('B.wav')],false);s.button.fire('click');await settle();assert.equal(s.status.textContent,'Added 2 for this session.');
 s=editorSounds(i18n,[bad]);s.button.fire('click');await settle();assert.equal(s.status.textContent,'None test');
 s=editorSounds(i18n,null);s.button.fire('click');await settle();assert.equal(s.status.textContent,'','Cancel leaves the line as it was');
});
