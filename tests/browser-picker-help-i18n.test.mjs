import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserI18n} from '../web/browser-i18n.js';
import {createBrowserOpenFilePicker} from '../web/browser-open-file-picker.js';
import {createBrowserHelpViewer} from '../web/browser-help-viewer.js';
import {loadBrowserPictureJxl,browserPictureJxlPack,writeBrowserPictureJxlPackage} from '../web/browser-picture-jxl.js';
import {resolveObjectURL} from 'node:buffer';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],addEventListener(){},timers:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  get classList(){return{add:()=>{}};},replaceChildren(...children){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...children);},get lastChild(){return this.children.at(-1);},querySelector(selector){return this.querySelectorAll(selector)[0]??null;},contains(e){return this===e||this.children.some(c=>c.contains(e));},scrollIntoView(){},append(...children){for(const child of children)this.appendChild(child);},insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag)||selector==='[aria-selected]'&&c.attributes['aria-selected']!==undefined||selector==='[data-help-label]'&&c.dataset.helpLabel!==undefined)out.push(c);visit(c);}};visit(this);return out;}});
 doc.defaultView.setTimeout=fn=>doc.timers.push(fn);doc.defaultView.getComputedStyle=e=>e.style;doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}

const find=(f,tag,text)=>f.container.querySelectorAll(tag).find(e=>text===undefined||e.textContent===text);
test('picker translates chrome while preserving native title/filter and exact file transport',async()=>{
 const f=dom(),i18n=createBrowserI18n({messages:{'filePicker.open':'Choose test','filePicker.cancel':'Abort test','filePicker.filter':'{patterns} / {label}'}}),picker=createBrowserOpenFilePicker({...f,i18n});
 const result=picker.open({kind:'open-file',title:'Native {title}',filter:'Pet <names>\0*.pet;*.dog\0\0',multiple:true});
 assert.equal(find(f,'h2').textContent,'Native {title}');assert.equal(find(f,'label').textContent,'*.pet;*.dog / Pet <names>');
 const input=find(f,'input');assert.equal(input.accept,'.pet,.dog');assert.equal(input.multiple,true);assert.equal(find(f,'h2').id,'native-open-file-title');
 input.files=[{name:'Mimi.pet',size:3,lastModified:42,arrayBuffer:async()=>Uint8Array.of(1,2,255).buffer}];input.fire('change');await settle();find(f,'button','Choose test').fire('click');
 assert.deepEqual(await result,[{name:'Mimi.pet',bytes:Uint8Array.of(1,2,255),mtime:42}]);assert.equal(f.doc.activeElement,f.prior);
 const cancelled=picker.open({kind:'open-file'});find(f,'button','Abort test').fire('click');assert.equal(await cancelled,null);assert.equal(f.doc.adoptedStyleSheets.length,2);assert.match(f.doc.adoptedStyleSheets[1].text,/dialog\[data-native-file-picker\]/);
});
test('picker default English, translated size failure and Escape keep cancellation behavior',async()=>{
 const f=dom(),picker=createBrowserOpenFilePicker({...f,i18n:createBrowserI18n({messages:{'filePicker.sizeLimit':'Limit {size} MB test'}})}),result=picker.open({kind:'open-file'});
 assert.equal(find(f,'h2').textContent,'Open');assert.equal(find(f,'p').textContent,'Choose a file from this computer.');
 const input=find(f,'input');input.files=[{name:'large.pet',size:17*1024*1024,arrayBuffer(){throw Error('must not read');}}];input.fire('change');await settle();
 assert.equal(find(f,'p').textContent,'Limit 16 MB test');assert.equal(find(f,'button','Open').disabled,true);find(f,'dialog').fire('cancel');assert.equal(await result,null);
 const plain=createBrowserOpenFilePicker(f).open({kind:'open-file'});assert.equal(find(f,'button','Cancel').textContent,'Cancel');find(f,'dialog').fire('cancel');await plain;
});
function helpData(){return{title:'Authored <title> {title}',defaultTopic:0,fonts:[],topics:[{title:'Original topic',nonScroll:[],body:[],prev:null,next:null}],contents:[{level:1,text:'Original topic',topic:0}],keywords:[{text:'Authored keyword',topics:[0]}]};}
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
// A Help picture travels as a JPEG XL package (tools/bundle_jxl.py help_pictures): the viewer rebuilds its BMP in memory.
function helpBmp(){
 const width=5,height=3,stride=8,palette=[[0,0,0],[255,0,0],[0,128,255],[255,255,255]],out=new Uint8Array(54+16+stride*height),v=new DataView(out.buffer);
 out[0]=0x42;out[1]=0x4d;v.setUint32(2,out.length,true);v.setUint32(10,70,true);v.setUint32(14,40,true);v.setInt32(18,width,true);v.setInt32(22,height,true);v.setUint16(26,1,true);v.setUint16(28,8,true);v.setUint32(34,stride*height,true);v.setUint32(46,4,true);
 palette.forEach(([r,g,b],k)=>{out[54+k*4]=b;out[55+k*4]=g;out[56+k*4]=r;});
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)out[70+y*stride+x]=(x+y)%4;return out;
}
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
