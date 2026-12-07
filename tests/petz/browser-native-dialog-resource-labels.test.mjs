import {NATIVE_GENERAL_OPTIONS_DIALOG} from '../../web/petz/native-general-options.js';
import {NATIVE_PHOTO_DIALOG} from '../../web/petz/native-photo-dialog.js';
import {NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
import {NATIVE_PETZ_PROFILE_DIALOG,NATIVE_RETURN_PET_DIALOG,NATIVE_SPAY_DIALOG,NATIVE_SPAY_CONFIRM_DIALOG,NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {createBrowserNativeResourceLabels} from '../../web/petz/browser-native-resource-labels.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBrowserIntroDialogPlatform} from '../../web/petz/browser-intro-dialog-platform.js';
import {browserPhotoDialogLayout} from '../../web/petz/browser-photo-format-settings.js';
import {ADOPTION_NAMES} from './test-pets.js';
// The pet the dialogs name is the role adopted (tests/petz/test-pets.js); "<pet>" and the braces stay literal text.
const PET=ADOPTION_NAMES.adopted;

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
 const {browserGeneralOptionsLayout}=await import('../../web/petz/browser-general-options-extension.js');
 const f=fixture({templateOverride:({template})=>browserGeneralOptionsLayout(template),resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages:expandedMessages})})});
 // Mouse Holes Closed (1019) is hidden by the layout (it is a row of the Scene menu) and keeps its native text.
 assert.equal(f.node(1019).style.display,'none');assert.equal(f.node(1019).children.find(n=>n.className==='nd-text').textContent,'Mouse Holes Closed');
 assert.equal(f.node(1139).textContent,'Reset translated');
 const walk=n=>[n,...n.children.flatMap(walk)],groups=walk(f.dialog).filter(n=>n.getAttribute('role')==='group');
 assert.equal(groups[0].getAttribute('aria-label'),'Case translated');assert.notEqual(groups[0].style.display,'none');
 assert.equal(groups[1].getAttribute('aria-label'),'Sound Effects');assert.equal(groups[1].style.display,'none');
 assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);
});

const rows=[[1319,'Weather Effects'],[1320,'Day-Night Effects'],[1272,'Compressed Time'],[1273,'Real Time'],[1274,'Always Night'],[1275,'Off']];
const resolver=mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>key.startsWith('native.main.dialog.128.control.')&&rows.some(([id])=>key.endsWith('.'+id))?'Translated '+key.split('.').at(-1):'label'}});
const label=node=>node.children.find(c=>['nd-label','nd-text'].includes(c.className))??node;
const read=(f,id,size=128)=>{const b=new Uint8Array(size),n=f.api.hostServices.getDlgItemTextA(f.hwnd,id,b,b.length);return new TextDecoder().decode(b.subarray(0,n));};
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
 const plain=photoFixture();assert.equal(plain.dialog.getAttribute('aria-label'),'Petz Photo');for(const [id,label] of [[1052,'Take Another Photo'],[1053,'Take Next Petz Photo'],[1054,'Take Both Petz Photo'],[1267,'Postcards']])assert.equal(plain.node(id).textContent,label);plain.api.hostServices.destroyWindow(plain.hwnd);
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

// DIALOGEX 163's authored tuples, including its two distinct unsigned -1 IDs.
// Keep this source fixture asset-free; dynamic headings and edits stay native.
const namingControls=[[0xffffffff,'Petz Name:',130,0x50020002],[1102,'',129,0x50810000],[0xffffffff,'Your Name:',130,0x50020002],[1103,'',129,0x50810000],[1,'OK',128,0x50030001],[2,'Cancel',128,0x50010000],[1104,'Now that you have decided to adopt this %s, what name would you like it to have?',130,0x50020001],[1108,'Name Your %s %s',130,0x50020001]];
function namingTemplateBytes(controls=namingControls,bounds=[[24,63,48,9],[76,60,70,14],[25,85,47,9],[76,82,70,14],[16,108,50,14],[100,108,50,14],[5,32,161,19],[9,11,153,11]],rect=[158,175,171,132],{title='',style=0x800008c0,exStyle=0x200}={}){
 const a=[],word=n=>a.push(n&255,(n>>>8)&255),dword=n=>{word(n);word(n>>>16);},text=s=>{for(const c of s)word(c.charCodeAt(0));word(0);};
 word(1);word(65535);dword(0);dword(exStyle);dword(style);word(controls.length);for(const n of rect)word(n);word(0);word(0);text(title);word(8);word(0);a.push(0,1);text('MS Sans Serif');
 for(const [i,[id,title,kind,style]]of controls.entries()){while(a.length%4)a.push(0);dword(0);dword(0);dword(style);for(const n of bounds[i])word(n);dword(id);word(65535);word(kind);text(title);word(0);}
 return Uint8Array.from(a);
}
function namingFixture(messages={},options={}){
 return fixture({resourceData:namingTemplateBytes(),resourceId:163,entry:NATIVE_ADOPTION_DIALOGS.name,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages})}),...options});
}
const namingMessages={'native.main.dialog.163.control.1':'Accept <literal>','native.main.dialog.163.control.2':'Discard && return','native.main.dialog.163.label.petName':'Companion <name>:','native.main.dialog.163.label.ownerName':'Keeper && name:'};
const namingStatics=f=>{const walk=n=>[n,...n.children.flatMap(walk)];return walk(f.dialog).filter(n=>n.dataset.nativeControlId==='4294967295');};
test('native edits disregard hidden labels, headings and captions from another row',()=>{
 const controls=namingControls.map(row=>[...row]);
 controls[0][3]&=~0x10000000;
 controls[2][3]=(controls[2][3]&~31)|1;
 const f=namingFixture({}, {resourceData:namingTemplateBytes(controls)});
 assert.equal(f.node(1102).getAttribute('aria-labelledby'),null);
 assert.equal(f.node(1103).getAttribute('aria-labelledby'),null);
 f.api.hostServices.destroyWindow(f.hwnd);
 const moved=namingFixture({}, {resourceData:namingTemplateBytes(namingControls,[[24,40,48,9],[76,60,70,14],[25,85,47,9],[76,82,70,14],[16,108,50,14],[100,108,50,14],[5,32,161,19],[9,11,153,11]])});
 assert.equal(moved.node(1102).getAttribute('aria-labelledby'),null);
 assert.ok(moved.node(1103).getAttribute('aria-labelledby'));
 moved.api.hostServices.destroyWindow(moved.hwnd);
});
test('only native dialogs with a system menu expose their localized close button',()=>{
 const resourceData=templateBytes(),view=new DataView(resourceData.buffer);
 view.setUint32(0,view.getUint32(0,true)|0x80000,true);
 const f=fixture({resourceData,i18n:createBrowserI18n({messages:{'dialog.closeWindow':'Dismiss window'}})});
 const findClose=n=>n.className==='nd-close'?n:n.children.map(findClose).find(Boolean);
 assert.equal(findClose(f.dialog).getAttribute('aria-label'),'Dismiss window');
 const plain=fixture();assert.equal(findClose(plain.dialog),undefined);
 for(const item of [f,plain])item.api.hostServices.destroyWindow(item.hwnd);
});
test('native name edits refer to their visible translated captions in adoption and Rename',()=>{
 const adoption=namingFixture(namingMessages),rename=renamePledgeFixture(160,renameMessages);
 const seen=new Set();
 for(const f of [adoption,rename]){
  const labels=namingStatics(f).slice(-2);
  for(const [index,id] of [1102,1103].entries()){
   const ref=f.node(id).getAttribute('aria-labelledby');
   assert.ok(ref);assert.equal(labels[index].getAttribute('id'),ref);
   assert.ok(!seen.has(ref));seen.add(ref);
  }
  assert.deepEqual(f.data,f.before);
 }
 for(const f of [adoption,rename])f.api.hostServices.destroyWindow(f.hwnd);
});
test('Adoption naming labels preserve native input text, resource bytes and command IDs',async()=>{
 const plain=namingFixture();assert.deepEqual(namingStatics(plain).map(n=>n.textContent),['Petz Name:','Your Name:']);assert.equal(plain.node(1).textContent,'OK');assert.equal(plain.node(2).textContent,'Cancel');plain.api.hostServices.destroyWindow(plain.hwnd);
 const f=namingFixture(namingMessages,{initialize(api,h){for(const[id,text]of[[1102,`${PET} <pet>`],[1103,'Keeper {literal}'],[1104,'Now that you have decided to adopt this Tabby...'],[1108,'Name Your male Tabby']])api.hostServices.setDlgItemTextA(h,id,text);}});
 assert.deepEqual(namingStatics(f).map(n=>n.textContent),['Companion <name>:','Keeper & name:']);assert.equal(f.node(1).textContent,'Accept <literal>');assert.equal(f.node(2).textContent,'Discard & return');
 assert.equal(f.node(1102).value,`${PET} <pet>`);assert.equal(f.node(1103).value,'Keeper {literal}');assert.equal(f.node(1104).textContent,'Now that you have decided to adopt this Tabby...');assert.equal(f.node(1108).textContent,'Name Your male Tabby');
 assert.equal(read(f,1),'OK');assert.equal(read(f,2),'Cancel');assert.equal(read(f,0xffffffff),'Petz Name:');assert.deepEqual(f.data,f.before);
 f.node(1102).value='New <pet>';f.node(1102).fire('input');await Promise.resolve();assert.equal(read(f,1102),'New <pet>');assert.deepEqual(f.commands,[1102]);
 f.node(1102).focus();f.dialog.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,f.node(1103));f.dialog.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,f.node(1102));
 f.dialog.fire('keydown',{key:'Enter',target:f.node(1102)});await Promise.resolve();f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();f.node(1).fire('click');await Promise.resolve();f.node(2).fire('click');await Promise.resolve();assert.deepEqual(f.commands,[1102,1,2,1,2]);
 f.api.hostServices.setDlgItemTextA(f.hwnd,1,'OK');f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),0);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),1);assert.equal(f.node(1).textContent,'OK');
 f.api.hostServices.setDlgItemTextA(f.hwnd,0xffffffff,'Later && label');assert.equal(namingStatics(f)[0].textContent,'Later & label');assert.equal(namingStatics(f)[1].textContent,'Keeper & name:');assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
});
test('Adoption naming labels require exact dialog procedure and authored tuples, excluding dynamic text',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>namingMessages[key]??'General label'}}),base={module:mainModule,resourceType:5,id:163,entry:NATIVE_ADOPTION_DIALOGS.name,part:'authoredControl',controlId:0xffffffff,controlClass:130,controlStyle:0x50020002,original:'Petz Name:'};
 assert.equal(resolve(base),'Companion <name>:');assert.equal(resolve({...base,original:'Your Name:'}),'Keeper && name:');
 for(const change of[{module:{}},{resourceType:6},{id:161},{entry:{address:0x40ea70}},{entry:NATIVE_ADOPTION_DIALOGS.certificate},{controlId:65535},{controlClass:128},{controlStyle:0x50020001},{original:'Custom name:'},{part:'control'},{part:'initializedControl'},{part:'title'}])assert.equal(resolve({...base,...change}),null);
 for(const[controlId,original,controlClass,controlStyle]of namingControls.filter(([id])=>id!==0xffffffff))assert.equal(resolve({...base,controlId,original,controlClass,controlStyle}),null);
 const button={...base,part:'control',controlId:1,controlClass:128,controlStyle:0x50030001,original:'OK'};assert.equal(resolve(button),'Accept <literal>');for(const change of[{controlId:2},{controlClass:130},{controlStyle:0x50010001},{original:'Accept'},{part:'authoredControl'}])assert.equal(resolve({...button,...change}),null);
});

const renameInstruction='What would you like the new name of your Petz to be?\r\n\r\nYou can also change the owner name if you like.';
const renameControls=[[0xffffffff,renameInstruction,130,0x50020001],[0xffffffff,'Petz Name:',130,0x50020002],[1102,'',129,0x50810000],[0xffffffff,'Your Name:',130,0x50020002],[1103,'',129,0x50810000],[2,'Cancel',128,0x50010000],[1,'OK',128,0x50010001],[1108,'Rename Your Pet %s %s',130,0x50020001]];
const pledgeControls=[[1204,'If you accept this Adoption Pledge, please press the Adopt button.',130,0x40020001],[1,'Adopt',128,0x50030001],[2,"Don't Adopt",128,0x50010000],[1125,'',130,0x40000007],[1118,'%sEvery day that I, %s, play with Petz 5:',130,0x40020000],[1119,'%s    - I promise to give %s, my %s, love and affection.',130,0x40020000],[1120,'%s    - I promise to feed and play with %s.',130,0x40020000],[1121,'%s    - I promise to pet %s and reward good behavior with treatz.',130,0x40020000],[1122,'%s    - I understand that if neglected or abused, %s will run away.',130,0x40020000],[1123,'%s the %s',130,0x40020001],[1124,'Adopted this %d%s day of %s, %d.',130,0x40020001],[1205,'',130,0x40000007]];
function renamePledgeFixture(id,messages={},options={}){
 const rename=id===160,controls=rename?renameControls:pledgeControls,bounds=rename?[[0,35,210,29],[49,77,38,10],[91,74,70,14],[48,101,39,9],[91,98,70,14],[122,126,50,14],[38,126,50,14],[0,15,210,10]]:[[11,213,353,12],[119,247,50,14],[203,247,50,14],[149,139,77,55],[7,49,359,10],[7,66,359,10],[7,82,359,10],[7,98,359,10],[7,114,359,10],[11,197,352,12],[11,229,353,12],[0,0,374,273]];
 return fixture({resourceData:namingTemplateBytes(controls,bounds,[158,175,rename?211:374,rename?154:273]),resourceId:id,entry:rename?NATIVE_ADOPTION_DIALOGS.name:NATIVE_ADOPTION_DIALOGS.certificate,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages})}),...options});
}
const renameMessages={'native.main.dialog.160.control.1':'Rename <literal>','native.main.dialog.160.control.2':'Keep && return','native.main.dialog.160.label.petName':'Pet label:','native.main.dialog.160.label.ownerName':'Owner label:','native.main.dialog.160.label.instructions':'Choose a new name.\r\n\r\nKeep <literal> text.'},pledgeMessages={'native.main.dialog.164.control.1':'Adopt <literal>','native.main.dialog.164.control.2':'Decline && return'};
test('Rename static labels preserve user text, formatted heading and native command identities',async()=>{
 const plain=renamePledgeFixture(160);assert.deepEqual(namingStatics(plain).map(n=>n.textContent),[renameInstruction,'Petz Name:','Your Name:']);assert.equal(plain.node(1).textContent,'OK');plain.api.hostServices.destroyWindow(plain.hwnd);
 const f=renamePledgeFixture(160,renameMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1102,`${PET} <pet>`);api.hostServices.setDlgItemTextA(h,1103,'Keeper {literal}');api.hostServices.setDlgItemTextA(h,1108,'Rename Your Pet male Tabby');}});
 assert.deepEqual(namingStatics(f).map(n=>n.textContent),[renameMessages['native.main.dialog.160.label.instructions'],'Pet label:','Owner label:']);assert.equal(f.node(1).textContent,'Rename <literal>');assert.equal(f.node(2).textContent,'Keep & return');assert.equal(f.node(1102).value,`${PET} <pet>`);assert.equal(f.node(1103).value,'Keeper {literal}');assert.equal(f.node(1108).textContent,'Rename Your Pet male Tabby');assert.equal(read(f,1),'OK');assert.equal(read(f,0xffffffff),renameInstruction);
 f.node(1103).value='New <owner>';f.node(1103).fire('input');await Promise.resolve();assert.equal(read(f,1103),'New <owner>');f.node(1102).focus();f.dialog.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,f.node(1103));f.dialog.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,f.node(1102));f.dialog.fire('keydown',{key:'Enter',target:f.node(1102)});await Promise.resolve();f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();assert.deepEqual(f.commands,[1103,1,2]);
 f.api.hostServices.setDlgItemTextA(f.hwnd,0xffffffff,renameInstruction);assert.equal(namingStatics(f)[0].textContent,renameInstruction);f.api.hostServices.setDlgItemTextA(f.hwnd,1,'OK');f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),0);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),1);assert.equal(f.node(1).textContent,'OK');assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
});
test('Pledge fixed buttons preserve native painted text, hidden controls and Adopt/Cancel commands',async()=>{
 const plain=renamePledgeFixture(164);assert.equal(plain.node(1).textContent,'Adopt');assert.equal(plain.node(2).textContent,"Don't Adopt");plain.api.hostServices.destroyWindow(plain.hwnd);
 const f=renamePledgeFixture(164,pledgeMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1118,'Every day that I, Keeper <name>, play with Petz 5:');api.hostServices.setDlgItemTextA(h,1123,`${PET} the Tabby`);api.hostServices.setDlgItemTextA(h,1124,'Adopted this 17th day of November, 2026.');}});
 assert.equal(f.node(1).textContent,'Adopt <literal>');assert.equal(f.node(2).textContent,'Decline & return');assert.equal(read(f,1),'Adopt');assert.equal(read(f,2),"Don't Adopt");assert.equal(read(f,1118),'Every day that I, Keeper <name>, play with Petz 5:');assert.equal(read(f,1123),`${PET} the Tabby`);assert.equal(read(f,1124),'Adopted this 17th day of November, 2026.');assert.equal(read(f,1204),pledgeControls[0][1]);for(const[id]of pledgeControls.filter(([id])=>id!==1&&id!==2))assert.equal(f.node(id).style.display,'none');
 f.node(1).focus();f.dialog.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,f.node(2));f.dialog.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,f.node(1));f.node(1).fire('click');await Promise.resolve();f.node(2).fire('click');await Promise.resolve();f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();assert.deepEqual(f.commands,[1,2,2]);
 f.api.hostServices.setDlgItemTextA(f.hwnd,1,'Adopt');f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),0);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),1);assert.equal(f.node(1).textContent,'Adopt');assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
});
test('Rename and Pledge resource labels reject cross-dialog tuples, dynamic content and cloned procedures',()=>{
 const mainModule={},messages={...renameMessages,...pledgeMessages},resolve=createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>messages[key]??'Other label'}});
 for(const[id,entry,controls]of[[160,NATIVE_ADOPTION_DIALOGS.name,renameControls],[164,NATIVE_ADOPTION_DIALOGS.certificate,pledgeControls]]){
  const base={module:mainModule,resourceType:5,id,entry,part:'control',controlId:1,controlClass:128,controlStyle:id===160?0x50010001:0x50030001,original:id===160?'OK':'Adopt'};assert.equal(resolve(base),messages[`native.main.dialog.${id}.control.1`]);
  for(const change of[{module:{}},{resourceType:4},{id:161},{entry:{...entry}},{entry:id===160?NATIVE_ADOPTION_DIALOGS.certificate:NATIVE_ADOPTION_DIALOGS.name},{controlClass:130},{controlStyle:0x50010000},{original:'Custom button'},{part:'authoredControl'},{part:'initializedControl'},{part:'title'}])assert.equal(resolve({...base,...change}),null);
  for(const[controlId,original,controlClass,controlStyle]of controls.filter(([id])=>id!==1&&id!==2&&(id!==0xffffffff)))assert.equal(resolve({...base,part:'authoredControl',controlId,original,controlClass,controlStyle}),null);
 }
 const instruction={module:mainModule,resourceType:5,id:160,entry:NATIVE_ADOPTION_DIALOGS.name,part:'authoredControl',controlId:0xffffffff,controlClass:130,controlStyle:0x50020001,original:renameInstruction};assert.equal(resolve(instruction),renameMessages['native.main.dialog.160.label.instructions']);for(const change of[{id:163},{controlId:65535},{controlClass:128},{controlStyle:0x50020002},{original:renameInstruction.replaceAll('\r\n','\n')},{part:'initializedControl'}])assert.equal(resolve({...instruction,...change}),null);
});

// Main DIALOG183, 804 bytes, inventory SHA256 e8a92b3c...ccb20eb6. Reconstructed
// from the original template; tests read no installation or exported assets.
const profileControls=[
 [1,'OK',128,0x50010001,[193,229,40,14]],[2,'Cancel',128,0x50010000,[248,229,40,14]],[9,'Help',128,0x50010000,[303,229,40,14]],
 [1182,'',130,0x50000007,[39,18,77,55]],[1183,'%s the %s',130,0x50020001,[11,82,133,11]],
 [1184,'',129,0x50a11044,[20,116,152,127]],[1185,'',129,0x50a01804,[194,32,150,144]],
 [65535,'Petz Info:',130,0x50020000,[194,18,84,11]],[65535,'Your Comments:',130,0x50020000,[20,104,61,8]],
 [1186,'Pick A Pet',128,0x50000000,[127,39,45,12]],[1187,'Family Tree',128,0x50010000,[127,61,45,12]],[1188,'Do Not Press',128,0x40010000,[127,18,45,12]],
 [1315,'Rename',128,0x50010000,[193,185,50,14]],[1268,'Return',128,0x50010000,[244,185,50,14]],[1316,'Copy',128,0x50010000,[295,185,50,14]],[1317,'Spay/Neuter',128,0x50010000,[193,207,50,14]],[1318,'Restore Original Colors',128,0x50010000,[259,207,86,14]]
];
const profileButtons=profileControls.filter(([id,,kind])=>kind===128&&id!==1188);
function profileTemplateBytes(){
 const a=[],word=n=>a.push(n&255,(n>>>8)&255),dword=n=>{word(n);word(n>>>16);},text=s=>{for(const c of s)word(c.charCodeAt(0));word(0);};
 dword(0x80c808c0);dword(0);word(profileControls.length);for(const n of[0,0,355,254])word(n);word(0);word(0);text('Petz Profile');word(8);text('MS Sans Serif');
 for(const[id,title,kind,style,rect]of profileControls){while(a.length%4)a.push(0);dword(style);dword(0);for(const n of[...rect,id])word(n);word(65535);word(kind);text(title);word(0);}
 return Uint8Array.from(a);
}
const profileMessages={...Object.fromEntries(profileButtons.map(([id,title])=>[`native.main.dialog.183.control.${id}`,'Translated '+title])),
 'native.main.dialog.183.title':'Profile <literal>','native.main.dialog.183.label.info':'Details <literal>:','native.main.dialog.183.label.comments':'Comments && notes:'};
const profileFixture=(messages={},options={})=>fixture({resourceData:profileTemplateBytes(),resourceId:183,entry:NATIVE_PETZ_PROFILE_DIALOG,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages})}),...options});
const profileStatics=f=>{const walk=n=>[n,...n.children.flatMap(walk)];return walk(f.dialog).filter(n=>n.dataset.nativeControlId==='65535');};

test('Petz Profile fixed labels retain exact native template, editable comments, information and command IDs',async()=>{
 assert.equal(createHash('sha256').update(profileTemplateBytes()).digest('hex'),'e8a92b3c1bb098db37806bdb67e27d1dc4ac53a9fa8853df8cea4acdccb20eb6');
 const plain=profileFixture();assert.equal(plain.dialog.getAttribute('aria-label'),'Petz Profile');for(const[id,title]of profileButtons)assert.equal(plain.node(id).textContent,title);plain.api.hostServices.destroyWindow(plain.hwnd);
 const f=profileFixture(profileMessages,{initialize(api,h){for(const[id,text]of[[1183,`${PET} <pet> the Tabby`],[1184,'Keeper {comment}\r\nsecond line'],[1185,'Owner:\tKeeper <name>\r\nBreed:\tTabby']])api.hostServices.setDlgItemTextA(h,id,text);}});
 assert.equal(f.dialog.getAttribute('aria-label'),'Profile <literal>');assert.deepEqual(profileStatics(f).map(n=>n.textContent),['Details <literal>:','Comments & notes:']);
 assert.equal(f.node(1183).textContent,`${PET} <pet> the Tabby`);assert.equal(f.node(1184).value,'Keeper {comment}\r\nsecond line');assert.equal(f.node(1185).value,'Owner:\tKeeper <name>\r\nBreed:\tTabby');assert.equal(f.node(1184).readOnly,false);assert.equal(f.node(1185).readOnly,true);assert.equal(f.node(1188).style.display,'none');assert.equal(read(f,1188),'Do Not Press');
 for(const[id,title]of profileButtons){assert.equal(f.node(id).textContent,'Translated '+title);assert.equal(read(f,id),title);f.node(id).fire('click');await Promise.resolve();}assert.deepEqual(f.commands,profileButtons.map(([id])=>id));
 f.node(1184).value='New <comment>\r\nunchanged bytes';f.node(1184).fire('input');await Promise.resolve();assert.equal(read(f,1184),'New <comment>\r\nunchanged bytes');
 const beforeEnter=f.commands.length;f.node(1184).focus();f.dialog.fire('keydown',{key:'Enter',target:f.node(1184)});await Promise.resolve();assert.equal(f.commands.length,beforeEnter,'multiline comments consume Enter');
 f.node(1).focus();f.dialog.fire('keydown',{key:'Enter',target:f.node(1)});await Promise.resolve();assert.equal(f.commands.length,beforeEnter,'button Enter is left to browser default activation');
 // The small DOM does not synthesize the browser's Enter-to-click default.
 f.node(1).fire('click');await Promise.resolve();f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();assert.deepEqual(f.commands.slice(-3),[1184,1,2]);
 assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
});

test('Petz Profile native INIT and later WM_SETTEXT override translations even for identical authored text',()=>{
 const f=profileFixture(profileMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1186,'Pick A Pet');api.hostServices.setDlgItemTextA(h,1317,`Spay ${PET} <pet>`);}});
 assert.equal(f.node(1186).textContent,'Pick A Pet');assert.equal(f.node(1317).textContent,`Spay ${PET} <pet>`);assert.equal(read(f,1317),`Spay ${PET} <pet>`);assert.equal(f.node(1318).textContent,'Translated Restore Original Colors');
 for(const[id,title]of profileButtons){f.api.hostServices.setDlgItemTextA(f.hwnd,id,title);const control=f.api.hostServices.getDlgItem(f.hwnd,id);f.api.hostServices.enableWindow(control,0);f.api.hostServices.enableWindow(control,1);assert.equal(f.node(id).textContent,title);}
 f.api.hostServices.setDlgItemTextA(f.hwnd,65535,'Petz Info:');assert.equal(profileStatics(f)[0].textContent,'Petz Info:');assert.equal(profileStatics(f)[1].textContent,'Comments & notes:');
 f.api.hostServices.setWindowTextA(f.hwnd,'Petz Profile');assert.equal(f.dialog.getAttribute('aria-label'),'Petz Profile');assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);
});

test('Petz Profile labels require canonical module procedure and exact fixed control tuples',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>profileMessages[key]??'Other label'}}),base={module:mainModule,resourceType:5,id:183,entry:NATIVE_PETZ_PROFILE_DIALOG,part:'control',controlId:1,controlClass:128,controlStyle:0x50010001,original:'OK'};
 assert.equal(resolve(base),profileMessages['native.main.dialog.183.control.1']);
 for(const change of[{module:{}},{resourceType:4},{id:184},{entry:{...NATIVE_PETZ_PROFILE_DIALOG}},{entry:NATIVE_ADOPTION_DIALOGS.name},{controlId:2},{controlClass:130},{controlStyle:0x50010000},{original:'Custom button'},{part:'authoredControl'},{part:'initializedControl'}])assert.equal(resolve({...base,...change}),null);
 const title={...base,part:'title',original:'Petz Profile'};assert.equal(resolve(title),profileMessages['native.main.dialog.183.title']);assert.equal(resolve({...title,original:`${PET} Profile`}),null);
 for(const[controlId,original,controlClass,controlStyle]of profileControls){const part=controlClass===128?'control':'authoredControl',value=resolve({...base,controlId,original,controlClass,controlStyle,part});assert.equal(value!==null,profileButtons.some(([id])=>id===controlId)||controlId===65535);}
 const info={...base,part:'authoredControl',controlId:65535,controlClass:130,controlStyle:0x50020000,original:'Petz Info:'};assert.equal(resolve(info),profileMessages['native.main.dialog.183.label.info']);for(const change of[{controlId:0xffffffff},{controlStyle:0x50020001},{original:'Owner: Keeper'},{part:'initializedControl'}])assert.equal(resolve({...info,...change}),null);
});

const returnTemplates={
 161:{title:'Return a Petz',height:85,hash:'cebe977e883e3596c476b9aa4a6f9b72364479a63c536d5552cbbfbc6294f55c',bounds:[[31,58,50,14],[105,58,50,14],[41,17,104,8],[7,33,172,8]],controls:[[1,'YES',128,0x50010000],[2,'NO',128,0x50010001],[0xffffffff,'Are you Sure you want to return',130,0x50020001],[1107,'%s the %s?',130,0x50020001]]},
 162:{title:'Return a Petz Confirmation',height:89,hash:'7f73edb76602f7281d90511b3a0305e5df72d603ef58e73521ea65fb91519bfa',bounds:[[31,67,50,14],[105,67,50,14],[22,17,142,9],[7,45,172,8],[7,34,172,8]],controls:[[1,'YES',128,0x50010000],[2,'NO',128,0x50010001],[0xffffffff,'Are you absolutely sure?',130,0x50020001],[1107,'%s the %s anymore!',130,0x50020001],[0xffffffff,'You will not be able to play with',130,0x50020001]]}
};
const returnMessages=Object.fromEntries([161,162].flatMap(id=>[[`native.main.dialog.${id}.title`,'Return <literal> '+id],[`native.main.dialog.${id}.control.1`,'Yes <literal>'],[`native.main.dialog.${id}.control.2`,'No && keep'],[`native.main.dialog.${id}.label.question`,'Confirm <literal> '+id],...(id===162?[[`native.main.dialog.${id}.label.consequence`,'Future play <literal>']]:[])]));
function returnTemplateBytes(id){const t=returnTemplates[id];return namingTemplateBytes(t.controls,t.bounds,[0,0,186,t.height],{title:t.title,style:0x80c808c0,exStyle:0});}
const returnFixture=(id,messages={},options={})=>fixture({resourceData:returnTemplateBytes(id),resourceId:id,entry:NATIVE_RETURN_PET_DIALOG,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages})}),...options});

test('Return confirmations translate nine fixed labels while retaining exact resources, pet text and default NO',async()=>{
 for(const id of[161,162]){
  const t=returnTemplates[id];assert.equal(createHash('sha256').update(returnTemplateBytes(id)).digest('hex'),t.hash);
  const plain=returnFixture(id);assert.equal(plain.dialog.getAttribute('aria-label'),t.title);assert.equal(plain.node(1).textContent,'YES');assert.equal(plain.node(2).textContent,'NO');plain.api.hostServices.destroyWindow(plain.hwnd);
  const petText=id===161?`${PET} <pet> the Tabby?`:`${PET} <pet> the Tabby anymore!`,f=returnFixture(id,returnMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1107,petText);}});
  assert.equal(f.dialog.getAttribute('aria-label'),'Return <literal> '+id);assert.equal(f.node(1).textContent,'Yes <literal>');assert.equal(f.node(2).textContent,'No & keep');assert.deepEqual(namingStatics(f).map(n=>n.textContent),['Confirm <literal> '+id,...(id===162?['Future play <literal>']:[])]);
  assert.equal(f.node(1107).textContent,petText);assert.equal(read(f,1107),petText);assert.equal(read(f,1),'YES');assert.equal(read(f,2),'NO');assert.equal(read(f,0xffffffff),t.controls[2][1]);
  f.node(1).focus();f.dialog.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,f.node(2));f.dialog.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,f.node(1));
  f.dialog.fire('keydown',{key:'Enter'});await Promise.resolve();f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();f.node(1).fire('click');await Promise.resolve();f.node(2).fire('click');await Promise.resolve();assert.deepEqual(f.commands,[2,2,1,2],'NO remains the default and Escape route; commands retain native IDs');
  f.api.hostServices.setDlgItemTextA(f.hwnd,2,'NO');f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,2),0);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,2),1);assert.equal(f.node(2).textContent,'NO');
  f.api.hostServices.setDlgItemTextA(f.hwnd,0xffffffff,t.controls[2][1]);assert.equal(namingStatics(f)[0].textContent,t.controls[2][1]);if(id===162)assert.equal(namingStatics(f)[1].textContent,'Future play <literal>');
  f.api.hostServices.setWindowTextA(f.hwnd,t.title);assert.equal(f.dialog.getAttribute('aria-label'),t.title);assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
 }
});

test('Return native INIT text wins over fixed labels even when the authored bytes are identical',()=>{
 for(const id of[161,162]){
  const f=returnFixture(id,returnMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1,'YES');api.hostServices.setDlgItemTextA(h,2,`Keep ${PET} <pet>`);api.hostServices.setDlgItemTextA(h,0xffffffff,returnTemplates[id].controls[2][1]);}});
  assert.equal(f.node(1).textContent,'YES');assert.equal(f.node(2).textContent,`Keep ${PET} <pet>`);assert.equal(read(f,2),`Keep ${PET} <pet>`);assert.equal(namingStatics(f)[0].textContent,returnTemplates[id].controls[2][1]);assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);
 }
});

test('Return labels require exact canonical dialog tuples and exclude formatted pet names',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>returnMessages[key]??'Other label'}});
 for(const id of[161,162]){
  const base={module:mainModule,resourceType:5,id,entry:NATIVE_RETURN_PET_DIALOG,part:'control',controlId:2,controlClass:128,controlStyle:0x50010001,original:'NO'};
  assert.equal(resolve(base),returnMessages[`native.main.dialog.${id}.control.2`]);
  for(const change of[{module:{}},{resourceType:4},{id:160},{entry:{...NATIVE_RETURN_PET_DIALOG}},{entry:NATIVE_ADOPTION_DIALOGS.name},{controlId:1},{controlClass:130},{controlStyle:0x50010000},{original:'Custom NO'},{part:'authoredControl'},{part:'initializedControl'}])assert.equal(resolve({...base,...change}),null);
  const t=returnTemplates[id],question={...base,part:'authoredControl',controlId:0xffffffff,controlClass:130,controlStyle:0x50020001,original:t.controls[2][1]};assert.equal(resolve(question),returnMessages[`native.main.dialog.${id}.label.question`]);
  for(const change of[{id:id===161?162:161},{controlId:65535},{controlClass:128},{controlStyle:0x50020000},{part:'initializedControl'},{original:`${PET} the Tabby`}])assert.equal(resolve({...question,...change}),null);
  assert.equal(resolve({...question,controlId:1107,original:t.controls[3][1]}),null);assert.equal(resolve({...base,part:'title',original:t.title}),returnMessages[`native.main.dialog.${id}.title`]);assert.equal(resolve({...base,part:'title',original:'Pet-specific title'}),null);
 }
});

const spayTemplates={
 184:{title:'Spay/Neuter Petz',rect:[0,0,180,186],entry:NATIVE_SPAY_DIALOG,hash:'b7f8998cf2760ec741caee9f752e3e118ae591fbc1141b7c471f52b4c01a8035',bounds:[[40,156,40,14],[99,156,40,14],[51,17,77,55],[22,86,135,22],[22,120,135,22]],controls:[[1,'Yes',128,0x50010001],[2,'No',128,0x50010000],[1189,'',130,0x50000007],[1190,'If you %s %s, %s will no longer be able to breed.',130,0x50020001],[1191,'Are you sure you want to %s %s?',130,0x50020001]]},
 185:{title:'Spay/Neuter Petz Confirmation',rect:[0,0,186,89],entry:NATIVE_SPAY_CONFIRM_DIALOG,hash:'e8bda30d6e377f490552c964af829da2daccd9c88ee718503256f740799d3546',bounds:[[103,67,55,14],[27,67,55,14],[27,17,131,22],[7,46,172,8]],controls:[[1,'Neuter',128,0x50010000],[2,"Don't Neuter",128,0x50010001],[1192,'Are you ABSOLUTELY SURE you want to %s %s?',130,0x50020001],[0xffffffff,'THIS CANNOT BE UNDONE!',130,0x50020001]]}
};
const spayMessages={'native.main.dialog.184.title':'First <literal> question','native.main.dialog.184.control.1':'Yes <literal>','native.main.dialog.184.control.2':'No && keep','native.main.dialog.185.title':'Second <literal> question','native.main.dialog.185.label.warning':'Cannot undo <literal>!'};
const spayTemplateBytes=id=>{const t=spayTemplates[id];return namingTemplateBytes(t.controls,t.bounds,t.rect,{title:t.title,style:0x80c808c0,exStyle:0});};
const spayFixture=(id,messages={},options={})=>fixture({resourceData:spayTemplateBytes(id),resourceId:id,entry:spayTemplates[id].entry,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages})}),...options});

test('Spay fixed labels preserve both original resources, formatted pet text and each native default command',async()=>{
 for(const id of[184,185])assert.equal(createHash('sha256').update(spayTemplateBytes(id)).digest('hex'),spayTemplates[id].hash);
 for(const id of[184,185]){
  const t=spayTemplates[id],plain=spayFixture(id);assert.equal(plain.dialog.getAttribute('aria-label'),t.title);for(const[controlId,title]of t.controls.slice(0,2))assert.equal(plain.node(controlId).textContent,title);plain.api.hostServices.destroyWindow(plain.hwnd);
  const formatted=id===184?[[1190,`If you neuter ${PET} <pet>, he will no longer be able to breed.`],[1191,`Are you sure you want to neuter ${PET} <pet>?`]]:[[1192,`Are you ABSOLUTELY SURE you want to neuter ${PET} <pet>?`]];
  const f=spayFixture(id,spayMessages,{initialize(api,h){for(const[controlId,text]of formatted)api.hostServices.setDlgItemTextA(h,controlId,text);}});
  assert.equal(f.dialog.getAttribute('aria-label'),spayMessages[`native.main.dialog.${id}.title`]);
  assert.deepEqual([f.node(1).textContent,f.node(2).textContent],id===184?['Yes <literal>','No & keep']:['Neuter',"Don't Neuter"]);
  if(id===185){assert.equal(f.node(0xffffffff).textContent,'Cannot undo <literal>!');assert.equal(read(f,0xffffffff),'THIS CANNOT BE UNDONE!');}else assert.equal(read(f,1189),'');
  for(const[controlId,text]of formatted){assert.equal(f.node(controlId).textContent,text);assert.equal(read(f,controlId),text);}for(const[controlId,text]of t.controls.slice(0,2))assert.equal(read(f,controlId),text);
  f.node(1).focus();f.dialog.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,f.node(2));f.dialog.focus();f.dialog.fire('keydown',{key:'Enter'});await Promise.resolve();f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();f.node(1).fire('click');await Promise.resolve();f.node(2).fire('click');await Promise.resolve();assert.deepEqual(f.commands,[id===184?1:2,2,1,2]);
  assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
 }
});

test('confirmation uses the matching spay or neuter captions and preserves its default refusal',async()=>{
 const copy={
  'native.main.dialog.185.control.1.neuter':'Confirm <neuter>',
  'native.main.dialog.185.control.2.neuter':'Decline <neuter>',
  'native.main.dialog.185.control.1.spay':'Confirm <spay>',
  'native.main.dialog.185.control.2.spay':'Decline <spay>',
 };
 for(const variant of ['neuter','spay']){
  const captions=variant==='spay'?['Spay',"Don't Spay"]:['Neuter',"Don't Neuter"];
  const f=spayFixture(185,copy,{initialize(api,h){
   if(variant==='spay')captions.forEach((text,i)=>api.hostServices.setDlgItemTextA(h,i+1,text));
  }});
  for(const id of [1,2]){
   assert.equal(f.node(id).textContent,copy[`native.main.dialog.185.control.${id}.${variant}`]);
   assert.equal(read(f,id),captions[id-1]);
  }
  f.dialog.focus();f.dialog.fire('keydown',{key:'Enter'});await Promise.resolve();
  f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();
  f.node(1).fire('click');await Promise.resolve();assert.deepEqual(f.commands,[2,2,1]);
  f.api.hostServices.setDlgItemTextA(f.hwnd,2,captions[1]);
  assert.equal(f.node(2).textContent,captions[1]);
  assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);
 }
});

test('Spay native INIT and later setters keep native text when custom captions are absent',()=>{
 const first=spayFixture(184,spayMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1,'Yes');api.hostServices.setDlgItemTextA(h,2,`Keep ${PET} <pet>`);}});
 assert.equal(first.node(1).textContent,'Yes');assert.equal(first.node(2).textContent,`Keep ${PET} <pet>`);assert.equal(read(first,2),`Keep ${PET} <pet>`);first.api.hostServices.setWindowTextA(first.hwnd,'Spay/Neuter Petz');assert.equal(first.dialog.getAttribute('aria-label'),'Spay/Neuter Petz');assert.deepEqual(first.data,first.before);first.api.hostServices.destroyWindow(first.hwnd);
 const second=spayFixture(185,spayMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1,'Spay');api.hostServices.setDlgItemTextA(h,2,"Don't Spay");api.hostServices.setDlgItemTextA(h,1192,'Are you ABSOLUTELY SURE you want to spay Suki <pet>?');}});
 for(const[id,text]of[[1,'Spay'],[2,"Don't Spay"],[1192,'Are you ABSOLUTELY SURE you want to spay Suki <pet>?']]){assert.equal(second.node(id).textContent,text);assert.equal(read(second,id),text);}
 second.api.hostServices.setDlgItemTextA(second.hwnd,0xffffffff,'THIS CANNOT BE UNDONE!');assert.equal(second.node(0xffffffff).textContent,'THIS CANNOT BE UNDONE!');second.api.hostServices.setWindowTextA(second.hwnd,'Spay/Neuter Petz Confirmation');assert.equal(second.dialog.getAttribute('aria-label'),'Spay/Neuter Petz Confirmation');assert.deepEqual(second.data,second.before);second.api.hostServices.destroyWindow(second.hwnd);
});

test('Spay labels reject cross-procedure tuples, native picture and mismatched confirmation text',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>spayMessages[key]??'Other label'}});
 for(const id of[184,185]){
  const t=spayTemplates[id],base={module:mainModule,resourceType:5,id,entry:t.entry,part:id===184?'control':'authoredControl',controlId:id===184?1:0xffffffff,controlClass:id===184?128:130,controlStyle:id===184?0x50010001:0x50020001,original:id===184?'Yes':'THIS CANNOT BE UNDONE!'};
  assert.equal(resolve(base),spayMessages[`native.main.dialog.${id}.${id===184?'control.1':'label.warning'}`]);
  for(const change of[{module:{}},{resourceType:4},{id:id===184?185:184},{entry:{...t.entry}},{entry:spayTemplates[id===184?185:184].entry},{controlId:65535},{controlClass:id===184?130:128},{controlStyle:0x50010000},{original:'Custom text'},{part:'initializedControl'},{part:id===184?'authoredControl':'control'}])assert.equal(resolve({...base,...change}),null);
  assert.equal(resolve({...base,part:'title',original:t.title}),spayMessages[`native.main.dialog.${id}.title`]);assert.equal(resolve({...base,part:'title',original:'Suki title'}),null);
  for(const[controlId,original,controlClass,controlStyle]of t.controls){if(controlId<=2||id===185&&controlId===0xffffffff)continue;assert.equal(resolve({...base,part:controlClass===128?'control':'authoredControl',controlId,original,controlClass,controlStyle}),null);}
  if(id===185)for(const[controlId,nativeText]of[[2,'Spay'],[1,"Don't Spay"],[1,PET],[2,'Not now']])assert.equal(resolve({...base,part:'initializedControl',controlId,controlClass:128,controlStyle:t.controls[controlId-1][3],original:t.controls[controlId-1][1],nativeText}),null);
 }
});

const importControls=[[1,'OK',128,0x50010001],[1131,'Petz 5 has imported a %s named "%s" from Petz II because you copied it into your Adopted Petz folder. Please select the gender of %s, your new %s and click the OK button.',130,0x50020000],[1132,'Please be aware that %s may look slightly different in the new world of Petz 5.',130,0x50020000],[1133,'Also make sure that you take proper care of %s because if abused or neglected, %s will run away.',130,0x50020000],[1206,'Male',128,0x50000009],[1207,'Female',128,0x50000009],[1208,"Don't Know",128,0x50000009]];
const importTemplateBytes=()=>namingTemplateBytes(importControls,[[109,123,50,14],[7,15,254,32],[7,68,254,16],[7,89,254,29],[48,50,50,10],[109,50,50,10],[170,50,50,10]],[0,0,268,147],{title:'Import Petz from Petz II',style:0x80c008c0,exStyle:0});
const importMessages={'native.main.dialog.167.title':'Import <literal>','native.main.dialog.167.control.1':'Accept <literal>'};
const importFixture=(messages={},options={})=>fixture({resourceData:importTemplateBytes(),resourceId:167,entry:NATIVE_IMPORT_CONFIRM_DIALOG,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages})}),...options});

test('Import fixed title and OK preserve the original template, native formatted text and gender radios',async()=>{
 assert.equal(createHash('sha256').update(importTemplateBytes()).digest('hex'),'bd3df07f66123a7a0599fced0712d094d099d766309cfa086944918f9507eb63');
 const plain=importFixture();assert.equal(plain.dialog.getAttribute('aria-label'),'Import Petz from Petz II');assert.equal(plain.node(1).textContent,'OK');plain.api.hostServices.destroyWindow(plain.hwnd);
 const dynamic=[[1131,`Imported ${PET} <pet> from Petz II. Select the gender of ${PET} <pet>.`],[1132,`${PET} <pet> may look slightly different.`],[1133,`Take proper care of ${PET} <pet>.`]],f=importFixture(importMessages,{initialize(api,h){for(const[id,text]of dynamic)api.hostServices.setDlgItemTextA(h,id,text);}});
 assert.equal(f.dialog.getAttribute('aria-label'),'Import <literal>');assert.equal(f.node(1).textContent,'Accept <literal>');assert.equal(read(f,1),'OK');
 for(const[id,text]of dynamic){assert.equal(f.node(id).textContent,text);assert.equal(read(f,id),text);}for(const[id,text]of importControls.slice(4)){assert.equal(label(f.node(id)).textContent,text);assert.equal(read(f,id),text);assert.equal(f.api.hostServices.isDlgButtonChecked(f.hwnd,id),0);}
 f.api.hostServices.checkDlgButton(f.hwnd,1207,1);f.node(1206).fire('click');await Promise.resolve();assert.equal(f.api.hostServices.isDlgButtonChecked(f.hwnd,1206),1);assert.equal(f.api.hostServices.isDlgButtonChecked(f.hwnd,1207),0);
 f.dialog.focus();f.dialog.fire('keydown',{key:'Enter'});await Promise.resolve();f.node(1).fire('click');await Promise.resolve();f.dialog.fire('keydown',{key:'Escape'});await Promise.resolve();assert.deepEqual(f.commands,[1206,1,1,2]);
 f.api.hostServices.setDlgItemTextA(f.hwnd,1,'OK');f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),0);f.api.hostServices.enableWindow(f.api.hostServices.getDlgItem(f.hwnd,1),1);assert.equal(f.node(1).textContent,'OK');f.api.hostServices.setWindowTextA(f.hwnd,'Import Petz from Petz II');assert.equal(f.dialog.getAttribute('aria-label'),'Import Petz from Petz II');assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);assert.deepEqual(f.api.diagnostics(),{dialogs:0,controls:0,paints:0});
 const initialized=importFixture(importMessages,{initialize(api,h){api.hostServices.setDlgItemTextA(h,1,'OK');api.hostServices.setWindowTextA(h,'Native import title');}});assert.equal(initialized.node(1).textContent,'OK');assert.equal(initialized.dialog.getAttribute('aria-label'),'Native import title');initialized.api.hostServices.destroyWindow(initialized.hwnd);
});

const fileImportControls=[
 importControls[0],
 [1131,'Petz 5 has found a %s named "%s" on your computer.  Would you like to import %s? If yes, please select the gender of your new %s and click the OK button.',130,0x50020000],
 ...importControls.slice(2,4),[2,'Cancel',128,0x50010000],[9,'Help',128,0x50010000],...importControls.slice(4),
];
const fileImportTemplateBytes=()=>namingTemplateBytes(fileImportControls,[[33,123,50,14],[7,15,254,32],[7,68,254,16],[7,89,254,29],[110,123,50,14],[183,124,50,14],[48,50,50,10],[109,50,50,10],[170,50,50,10]],[0,0,268,147],{title:'Import Petz',style:0x80c008c0,exStyle:0});

test('both native import dialogs localize their gender choices while preserving native readback',async()=>{
 assert.equal(createHash('sha256').update(fileImportTemplateBytes()).digest('hex'),'b07c894f06752a97831c5b8675787122f53ed2c346c71fd5cea2ec9ceb8cfdfe');
 for(const [id,resourceData] of [[167,importTemplateBytes()],[171,fileImportTemplateBytes()]]){
  const controls=id===167?importControls:fileImportControls;
  const messages=Object.fromEntries(controls.filter(row=>row[2]===128).map(([key,text])=>[`native.main.dialog.${id}.control.${key}`,`Translated <${text}>`]));
  messages[`native.main.dialog.${id}.title`]='Translated title';
  const f=fixture({resourceData,resourceId:id,entry:NATIVE_IMPORT_CONFIRM_DIALOG,resourceLabelFactory:mainModule=>createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n({messages})})});
  assert.equal(f.dialog.getAttribute('aria-label'),'Translated title');
  for(const [key,text,kind] of controls){
   if(kind===128)assert.equal(label(f.node(key)).textContent,`Translated <${text}>`);
   assert.equal(read(f,key,text.length+1),text);
  }
  f.node(1208).fire('click');await Promise.resolve();
  assert.equal(f.api.hostServices.isDlgButtonChecked(f.hwnd,1208),1);
  assert.deepEqual(f.commands,[1208]);
  f.api.hostServices.setDlgItemTextA(f.hwnd,1208,'Native replacement');
  assert.equal(label(f.node(1208)).textContent,'Native replacement');
  assert.deepEqual(f.data,f.before);f.api.hostServices.destroyWindow(f.hwnd);
 }
});

test('Import label scope rejects other procedures and formatted message tuples',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:{t:key=>importMessages[key]??'Other label'}}),base={module:mainModule,resourceType:5,id:167,entry:NATIVE_IMPORT_CONFIRM_DIALOG,part:'control',controlId:1,controlClass:128,controlStyle:0x50010001,original:'OK'};
 assert.equal(resolve(base),importMessages['native.main.dialog.167.control.1']);for(const change of[{module:{}},{resourceType:4},{id:172},{entry:{...NATIVE_IMPORT_CONFIRM_DIALOG}},{entry:NATIVE_PETZ_PROFILE_DIALOG},{controlId:2},{controlClass:130},{controlStyle:0x50010000},{original:`Import ${PET}`},{part:'authoredControl'},{part:'initializedControl'}])assert.equal(resolve({...base,...change}),null);
 assert.equal(resolve({...base,part:'title',original:'Import Petz from Petz II'}),importMessages['native.main.dialog.167.title']);assert.equal(resolve({...base,part:'title',original:`${PET} title`}),null);
 for(const id of [167,171]){
  const radio={...base,id,part:'authoredControl',controlId:1206,controlStyle:0x50000009,original:'Male'};
  for(const change of [{controlId:1207},{controlClass:130},{controlStyle:0x50000003},{original:`${PET}`},{part:'control'},{part:'initializedControl'},{entry:NATIVE_PETZ_PROFILE_DIALOG}]){
   assert.equal(resolve({...radio,...change}),null);
  }
 }
 for(const[controlId,original,controlClass,controlStyle]of importControls.slice(1,4))for(const part of['control','authoredControl','initializedControl'])assert.equal(resolve({...base,controlId,original,controlClass,controlStyle,part}),null);
});
