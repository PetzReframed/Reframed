import {NATIVE_GENERAL_OPTIONS_DIALOG} from '../web/native-general-options.js';
import {NATIVE_PHOTO_DIALOG} from '../web/native-photo-dialog.js';
import {createBrowserNativeResourceLabels} from '../web/browser-native-resource-labels.js';
import {createBrowserI18n} from '../web/browser-i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserIntroDialogPlatform} from '../web/browser-intro-dialog-platform.js';
import {browserPhotoDialogLayout} from '../web/browser-photo-format-settings.js';

// This is the actual native dialog platform over a small DOM, not a duplicate
// implementation of label replacement. Browser-native Space activation is
// deliberately reserved for the subsequent real-DOM keyboard acceptance.
class Node{
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attrs={};this.events={};this.classList={add:()=>{},toggle:()=>{}};}
 appendChild(n){this.children.push(n);n.parentElement=this;return n;}
 append(...nodes){nodes.forEach(n=>this.appendChild(n));}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,f){(this.events[k]??=[]).push(f);}removeEventListener(){}
 fire(k,event={}){for(const f of this.events[k]??[])f({target:this,preventDefault(){},...event});}
 focus(){this.ownerDocument.activeElement=this;}contains(n){return n===this||this.children.some(c=>c.contains(n));}
 get isConnected(){return true;}
}
function templateBytes(){
 const a=[],word=n=>a.push(n&255,(n>>>8)&255),dword=n=>{word(n);word(n>>>16);},text=s=>{for(const c of s)word(c.charCodeAt(0));word(0);},align=()=>{while(a.length%4)a.push(0);};
 dword(0x00c00040);dword(0);word(16);for(const n of [0,0,280,280])word(n);word(0);word(0);text('General Options');word(8);text('MS Sans Serif');
 for(const [id,title,kind,style]of [[1,'OK',128,0x50010001],[2,'Cancel',128,0x50010000],[9,'Help',128,0x50010000],[20,'Literal {pet}',129,0x50010000],[1,'Repeated ID static',130,0x50000000],[1019,'&Mouse Holes Closed',128,1342242819],[65535,'Supply Case',128,1342177287],[65535,'Sound Effects',128,1342177287],[1022,'Newspaper',130,1342177281],[1139,'&Reset',128,1342242816],[1319, 'W', 128, 1342177287],[1320, 'D', 128, 1342308359],[1272, 'Radio1', 128, 1342308361],[1273, 'Radio1', 128, 1342308361],[1274, 'Radio1', 128, 1342308361],[1275, 'Radio1', 128, 1342308361]]){align();dword(style);dword(0);for(const n of [2,id*3,90,15,id])word(n);word(65535);word(kind);text(title);word(0);}
 return Uint8Array.from(a);
}
function fixture({resourceLabelFactory,initialize=()=>0,asyncCommand=false,resourceData=templateBytes(),resourceId=128,entry=NATIVE_GENERAL_OPTIONS_DIALOG,...options}={}){
 const doc={adoptedStyleSheets:[],defaultView:{CSSStyleSheet:class{replaceSync(){}},setTimeout:()=>0},createElement(tag){return new Node(this,tag);}},container=doc.createElement('div'),data=resourceData,before=data.slice(),commands=[],module={};let next=1;
 if(resourceLabelFactory)options.resourceLabel=resourceLabelFactory(module);
 const api=createBrowserIntroDialogPlatform({}, {container,resourceServices:{findResource:()=>1,loadResource:()=>1,lockResource:()=>data,freeResource:()=>{}},messagePlatform:{createWindow:()=>next++,destroyWindow:()=>{}},surface:{bindWindow(){},unbindWindow(){}},windowPlatform:{bindWindow(){},unbindWindow(){},hostServices:{isWindowVisible:()=>false}},viewport:()=>({left:0,top:0,right:800,bottom:600}),resolveProcedure:()=>({procedure:(_h,m,wp)=>{if(m===0x110)return initialize(api,_h);if(m===0x111)commands.push(wp&65535);return 0;},...(asyncCommand?{procedureAsync:async(_h,m,wp)=>{commands.push(wp&65535);}}:{})}),...options});
 const hwnd=api.hostServices.createDialogParamA(module,resourceId,null,entry,0),node=id=>api.element(api.hostServices.getDlgItem(hwnd,id));
 return{api,hwnd,node,doc,commands,data,before,dialog:api.element(hwnd)};
}
test('initial display labels preserve resource bytes and native text, later native text wins',()=>{
 const f=fixture({resourceLabel:({part,controlId})=>part==='title'?'Translated title':part==='authoredControl'?null:({1:'Accept',2:'Cancel translated',9:'Tips && details'})[controlId]??null});
 assert.equal(f.dialog.getAttribute('aria-label'),'Translated title');assert.equal(f.node(1).textContent,'Accept');assert.equal(f.node(9).textContent,'Tips & details');assert.equal(f.node(20).value,'Literal {pet}');const walk=n=>[n,...n.children.flatMap(walk)],sameIdStatic=walk(f.dialog).find(n=>n.tagName==='DIV'&&n.dataset.nativeControlId==='1');assert.equal(sameIdStatic.textContent,'Repeated ID static');
 const out=new Uint8Array(32);assert.equal(f.api.hostServices.getDlgItemTextA(f.hwnd,1,out,32),2);assert.equal(new TextDecoder().decode(out.subarray(0,2)),'OK');assert.equal(f.api.hostServices.sendMessageA(f.api.hostServices.getDlgItem(f.hwnd,1),0xe,0,0),2);assert.deepEqual(f.data,f.before);
 f.api.hostServices.setDlgItemTextA(f.hwnd,1,'Later {literal}');assert.equal(f.node(1).textContent,'Later {literal}');f.api.hostServices.setWindowTextA(f.hwnd,'Later title');assert.equal(f.dialog.getAttribute('aria-label'),'Later title');f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
});
test('authored caption wins; translated buttons retain actual Enter Escape Tab and click IDs',async()=>{
 const f=fixture({resourceLabel:({part})=>part==='title'?'Translated title':'Translated button',captionOverride:()=>'{Authored title}'});assert.equal(f.dialog.getAttribute('aria-label'),'{Authored title}');assert.equal(f.node(1).textContent,'Translated button');
 f.node(20).focus();f.dialog.fire('keydown',{key:'Enter',target:f.node(20)});await Promise.resolve();assert.deepEqual(f.commands,[1]);
 f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();assert.deepEqual(f.commands,[1,2]);
 f.node(1).focus();f.dialog.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,f.node(2));f.dialog.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,f.node(1));
 assert.equal(f.node(9).tagName,'BUTTON');assert.equal(f.node(9).type,'button');f.node(9).fire('click');await Promise.resolve();assert.deepEqual(f.commands,[1,2,9]);f.api.hostServices.destroyWindow(f.hwnd);
});

test('real catalog resolver and actual platform use canonical General procedure and module together',()=>{
 const f=fixture({resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages:{'native.main.dialog.128.title':'Settings pilot','native.main.dialog.128.control.1':'Apply pilot'}})})});
 assert.equal(f.dialog.getAttribute('aria-label'),'Settings pilot');assert.equal(f.node(1).textContent,'Apply pilot');assert.equal(f.node(2).textContent,'Cancel');
 const out=new Uint8Array(8);assert.equal(f.api.hostServices.getDlgItemTextA(f.hwnd,1,out,8),2);assert.deepEqual([...out.slice(0,3)],[79,75,0]);assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);
});

test('label failure releases resource before creating any native window or modal owner',()=>{
 for(const resourceLabel of [()=>{throw Error('catalog fault');},()=>17]){
  const calls={released:0,created:0,modal:0},data=templateBytes();
  assert.throws(()=>fixture({resourceLabel,resourceServices:{findResource:()=>1,loadResource:()=>1,lockResource:()=>data,freeResource:()=>calls.released++},messagePlatform:{createWindow(){calls.created++;return 1;},enterModal(){calls.modal++;}}}),/catalog fault|resource display label/);
  assert.deepEqual(calls,{released:1,created:0,modal:0});
 }
});

const expandedMessages={'native.main.dialog.128.control.1019':'&Burrows closed','native.main.dialog.128.control.1139':'&Reset translated','native.main.dialog.128.label.supplyCase':'Case translated','native.main.dialog.128.label.soundEffects':'Audio translated'};
test('authored General checkbox/group/reset presentation preserves native state and later WM_SETTEXT',async()=>{
 const f=fixture({resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages:expandedMessages})})});
 const label=n=>n.children.find(c=>c.className==='nd-text')??n;
 assert.equal(label(f.node(1019)).textContent,'Burrows closed');
 const walk=n=>[n,...n.children.flatMap(walk)],groups=walk(f.dialog).filter(n=>n.getAttribute('role')==='group');
 assert.deepEqual(groups.map(n=>n.getAttribute('aria-label')),['Case translated','Audio translated','W','D']);
 assert.equal(f.node(1139).textContent,'Reset translated');assert.equal(f.node(1022).textContent,'Newspaper');
 const out=new Uint8Array(80),read=()=>{const n=f.api.hostServices.getDlgItemTextA(f.hwnd,1019,out,80);return new TextDecoder().decode(out.subarray(0,n));};
 assert.equal(read(),'&Mouse Holes Closed');f.api.hostServices.checkDlgButton(f.hwnd,1019,1);assert.equal(f.api.hostServices.isDlgButtonChecked(f.hwnd,1019),1);
 f.node(1019).fire('click');await Promise.resolve();assert.equal(f.api.hostServices.isDlgButtonChecked(f.hwnd,1019),0);assert.deepEqual(f.commands,[1019]);
 f.api.hostServices.setDlgItemTextA(f.hwnd,1019,'Later && {literal}');assert.equal(read(),'Later && {literal}');assert.equal(label(f.node(1019)).textContent,'Later & {literal}');
 f.api.hostServices.checkDlgButton(f.hwnd,1019,1);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1019),0);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1019),1);
 assert.equal(label(f.node(1019)).textContent,'Later & {literal}');f.node(1139).fire('click');await Promise.resolve();assert.deepEqual(f.commands,[1019,1139]);
 f.api.hostServices.setDlgItemTextA(f.hwnd,1022,'My photo && name.bmp');assert.equal(f.node(1022).textContent,'My photo & name.bmp');
 assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
});
test('authored label scope requires exact original tuple; initialization-only controls are excluded from static matching',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages:expandedMessages})}),base={module:mainModule,resourceType:5,id:128,entry:NATIVE_GENERAL_OPTIONS_DIALOG,part:'authoredControl',controlId:65535,controlClass:128,controlStyle:1342177287,original:'Supply Case'};
 assert.equal(resolve(base),'Case translated');
 for(const change of [{controlClass:130},{controlStyle:1342242823},{original:'Other'},{module:{}},{entry:{address:0x40b0b0}},{id:129}])assert.equal(resolve({...base,...change}),null);
 for(const controlId of [1022,1319,1320,1272,1273,1274,1275])assert.equal(resolve({...base,controlId}),null);
 assert.equal(resolve({...base,controlId:1,controlClass:130,original:'Repeated ID static'}),null);
});


test('real General layout override retains visible authored matches without showing hidden sound controls',async()=>{
 const {browserGeneralOptionsLayout}=await import('../web/browser-general-options-extension.js');
 const f=fixture({templateOverride:({template})=>browserGeneralOptionsLayout(template),resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages:expandedMessages})})});
 assert.equal(f.node(1019).children.find(n=>n.className==='nd-text').textContent,'Burrows closed');
 assert.equal(f.node(1139).textContent,'Reset translated');
 const walk=n=>[n,...n.children.flatMap(walk)],groups=walk(f.dialog).filter(n=>n.getAttribute('role')==='group');
 assert.equal(groups[0].getAttribute('aria-label'),'Case translated');assert.notEqual(groups[0].style.display,'none');
 assert.equal(groups[1].getAttribute('aria-label'),'Sound Effects');assert.equal(groups[1].style.display,'none');
 assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);
});

const rows=[[1319,'Weather Effects'],[1320,'Day-Night Effects'],[1272,'Compressed Time'],[1273,'Real Time'],[1274,'Always Night'],[1275,'Off']];
const resolver=mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>key.startsWith('native.main.dialog.128.control.')&&rows.some(([id])=>key.endsWith('.'+id))?'Translated '+key.split('.').at(-1):'label'}});
const label=node=>node.children.find(c=>['nd-label','nd-text'].includes(c.className))??node;
const read=(f,id)=>{const b=new Uint8Array(128),n=f.api.hostServices.getDlgItemTextA(f.hwnd,id,b,b.length);return new TextDecoder().decode(b.subarray(0,n));};
for(const asyncCommand of [false,true])test(`original INIT labels display-only with asyncCommand=${asyncCommand}`,()=>{
 const f=fixture({asyncCommand,resourceLabelFactory:resolver,initialize(api,h){for(const[id,text]of rows)api.hostServices.setDlgItemTextA(h,id,text);api.hostServices.checkDlgButton(h,1273,1);return 0;}});
 for(const[id,text]of rows){assert.equal(label(f.node(id)).textContent,'Translated '+id);assert.equal(read(f,id),text);}
 assert.equal(f.api.hostServices.isDlgButtonChecked(f.hwnd,1273),1);
 assert.equal(f.node(1319).getAttribute('aria-label'),'Translated 1319');
 assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
});
test('later identical or custom native text wins; flags and filenames do not translate',()=>{
 const f=fixture({resourceLabelFactory:resolver,initialize(api,h){for(const[id,text]of rows)api.hostServices.setDlgItemTextA(h,id,text);api.hostServices.setDlgItemTextA(h,1022,'Off');}});
 f.api.hostServices.setDlgItemTextA(f.hwnd,1275,'Off');assert.equal(label(f.node(1275)).textContent,'Off');
 f.api.hostServices.setDlgItemTextA(f.hwnd,1319,'Later && {literal}');assert.equal(label(f.node(1319)).textContent,'Later & {literal}');
 f.api.hostServices.checkDlgButton(f.hwnd,1275,1);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1275),0);assert.equal(label(f.node(1275)).textContent,'Off');
 assert.equal(f.node(1022).textContent,'Off');assert.equal(read(f,1022),'Off');assert.equal(f.node(1319).getAttribute('aria-label'),'Later & {literal}');
 f.api.hostServices.destroyWindow(f.hwnd);
});
test('unknown incoming INIT text stays native',()=>{
 const f=fixture({resourceLabelFactory:resolver,initialize(api,h){api.hostServices.setDlgItemTextA(h,1275,'Different Off');}});
 assert.equal(label(f.node(1275)).textContent,'Different Off');assert.equal(read(f,1275),'Different Off');f.api.hostServices.destroyWindow(f.hwnd);
});
test('INIT throw cleans native dialog owners and does not leak translation scope',()=>{
 const error=new Error('original init failure');let captured;
 assert.throws(()=>fixture({resourceLabelFactory:resolver,initialize(api,h){captured=api;api.hostServices.setDlgItemTextA(h,1319,'Weather Effects');throw error;}}),e=>e===error);
 assert.deepEqual(captured.diagnostics(),{dialogs:0,controls:0,paints:0});
 const f=fixture({resourceLabelFactory:resolver});f.api.hostServices.setDlgItemTextA(f.hwnd,1319,'Weather Effects');assert.equal(label(f.node(1319)).textContent,'Weather Effects');f.api.hostServices.destroyWindow(f.hwnd);
});
test('async INIT is still rejected by existing synchronous native contract',()=>{
 let captured;assert.throws(()=>fixture({resourceLabelFactory:resolver,initialize(api){captured=api;return Promise.resolve(0);}}),/synchronous initialization/);
 assert.deepEqual(captured.diagnostics(),{dialogs:0,controls:0,paints:0});
});
test('dynamic resolver requires exact module procedure class style authored and native text',()=>{
 const main={},resolve=resolver(main),base={module:main,resourceType:5,id:128,entry:NATIVE_GENERAL_OPTIONS_DIALOG,part:'initializedControl',controlId:1319,controlClass:128,controlStyle:1342177287,original:'W',nativeText:'Weather Effects'};
 assert.equal(resolve(base),'Translated 1319');
 for(const change of [{module:{}},{entry:{address:0x40b0b0}},{id:129},{controlClass:130},{controlStyle:0},{original:'Weather Effects'},{nativeText:'Off'},{controlId:1022}])assert.equal(resolve({...base,...change}),null);
});

const photoControls=[[1052,'Take &Another Photo',0x50032f01],[1053,'Take &Other Petz Photo',0x50012f00],[1054,'Take &Both Petz Photo',0x50012f00],[1267,'&Postcards',0x50012000],[1,'&Save',0x50010000],[2,'&Cancel',0x50010000],[1051,' &Auto Save Photos  (Turn this Off in General Options)',0x50010003],[1055,' &Include Background  In Photo',0x50010003]];
function photoTemplateBytes(){
 const a=[],word=n=>a.push(n&255,(n>>>8)&255),dword=n=>{word(n);word(n>>>16);},text=s=>{for(const c of s)word(c.charCodeAt(0));word(0);};
 dword(0x90c800c0);dword(0);word(photoControls.length);for(const n of[9,20,375,191])word(n);word(0);word(0);text('Petz Photo');word(8);text('MS Sans Serif');
 for(const [id,title,style]of photoControls){while(a.length%4)a.push(0);dword(style);dword(0);for(const n of[15,27,116,15,id])word(n);word(65535);word(128);text(title);word(0);}
 return Uint8Array.from(a);
}
function photoFixture(messages={},options={}){
 const i18n=createBrowserI18n({messages});return fixture({resourceData:photoTemplateBytes(),resourceId:135,entry:NATIVE_PHOTO_DIALOG,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n}),templateOverride:({template})=>browserPhotoDialogLayout(template,i18n),...options});
}

test('Photo native labels retain English fallback, hidden controls, native bytes and command IDs',async()=>{
 const plain=photoFixture();assert.equal(plain.dialog.getAttribute('aria-label'),'Petz Photo');for(const[id,title]of photoControls.slice(0,4))assert.equal(plain.node(id).textContent,title.replace('&',''));plain.api.hostServices.destroyWindow(plain.hwnd);
 const messages={'native.main.dialog.135.title':'Camera <literal>','native.main.dialog.135.control.1052':'&Again <literal>','native.main.dialog.135.control.1053':'Other translated','native.main.dialog.135.control.1054':'Both translated','native.main.dialog.135.control.1267':'Cards && more'},f=photoFixture(messages);
 assert.equal(f.dialog.getAttribute('aria-label'),'Camera <literal>');assert.equal(f.node(1052).textContent,'Again <literal>');assert.equal(f.node(1267).textContent,'Cards & more');
 for(const id of[1,2,1051])assert.equal(f.node(id).style.display,'none','hidden native action stays hidden');
 for(const[id,title]of photoControls.slice(0,4)){
  assert.equal(f.node(id).style.display,'');const out=new Uint8Array(80),n=f.api.hostServices.getDlgItemTextA(f.hwnd,id,out,80);assert.equal(new TextDecoder().decode(out.subarray(0,n)),title);
  f.node(id).fire('click');await Promise.resolve();
 }
 assert.deepEqual(f.commands,[1052,1053,1054,1267]);assert.deepEqual(f.data,f.before);
 f.api.hostServices.setDlgItemTextA(f.hwnd,1052,'Take &Another Photo');assert.equal(f.node(1052).textContent,'Take Another Photo','later WM_SETTEXT wins even for original text');
 f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1052),0);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1052),1);assert.equal(f.node(1052).textContent,'Take Another Photo');
 f.api.hostServices.setWindowTextA(f.hwnd,'Later title');assert.equal(f.dialog.getAttribute('aria-label'),'Later title');f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
 const caption=photoFixture(messages,{captionOverride:()=>'{authored caption}'});assert.equal(caption.dialog.getAttribute('aria-label'),'{authored caption}');caption.api.hostServices.destroyWindow(caption.hwnd);
});

test('Photo labels require exact module resource procedure and authored control tuple',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n()}),base={module:mainModule,resourceType:5,id:135,entry:NATIVE_PHOTO_DIALOG,part:'control',controlId:1052,controlClass:128,controlStyle:0x50032f01,original:'Take &Another Photo'};
 assert.equal(resolve(base),'Take &Another Photo');
 for(const change of[{module:{}},{resourceType:4},{id:128},{entry:{address:0x417d50}},{controlId:1053},{controlClass:130},{controlStyle:0x50012f00},{original:'Custom action'},{part:'initializedControl'},{part:'authoredControl'}])assert.equal(resolve({...base,...change}),null);
 for(const[id,original,controlStyle]of photoControls.slice(4))assert.equal(resolve({...base,controlId:id,original,controlStyle}),null);
 assert.equal(resolve({...base,part:'title',original:'Petz Photo'}),'Petz Photo');assert.equal(resolve({...base,part:'title',original:'Custom camera'}),null);
});
