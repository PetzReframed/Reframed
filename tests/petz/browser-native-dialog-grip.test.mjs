import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserIntroDialogPlatform} from '../../web/petz/browser-intro-dialog-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {classicTemplateReflow} from '../../web/shared/browser-classic-dialog-layout.js';
import {createBrowserPhotoFormatSettings,createBrowserPhotoFormatExtension,browserPhotoDialogLayout} from '../../web/petz/browser-photo-format-settings.js';

// The size grip of the original dialogs (browser-intro-dialog-platform.js resizable), on the actual dialog platform
// and window platform over a small DOM. A dialog laid out as About Current Area (dialog 190: a multiline Edit over OK,
// a line of text and the hidden Static the dialog paints its icon at) grows by a drag of its grip; its window
// rectangle, the moving controls' rectangles and its paint surface follow, and the dialog is painted again. A later
// move keeps the size, and a drag back gives the template's places back. Petz Photo (dialog 135) keeps the port's
// Gallery button in its bottom row; Postcards (dialog 225) keeps its column of buttons at the bottom edge.
const px=value=>Number.parseFloat(value)||0;
class Node{
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attrs={};this.events={};this.classList={add:()=>{},toggle:()=>{}};}
 appendChild(n){this.children.push(n);n.parentElement=this;return n;}
 append(...nodes){nodes.forEach(n=>this.appendChild(n));}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,f){(this.events[k]??=[]).push(f);}removeEventListener(k,f){this.events[k]=(this.events[k]??[]).filter(g=>g!==f);}
 fire(k,event={}){const e={target:this,prevented:false,preventDefault(){this.prevented=true;},stopPropagation(){},...event};for(const f of [...this.events[k]??[]])f(e);return e;}
 focus(){this.ownerDocument.activeElement=this;}contains(n){return n===this||this.children.some(c=>c.contains(n));}
 setPointerCapture(id){this.captured=id;}
 get isConnected(){return true;}
 // The layout the platforms write: a window placed by its left and top (and translate) and sized by its width and height.
 get offsetWidth(){return px(this.style.width);}get offsetHeight(){return px(this.style.height);}
 getBoundingClientRect(){const [x=0,y=0]=String(this.style.translate??'').split(' ').map(px),left=px(this.style.left)+x,top=px(this.style.top)+y;return{left,top,right:left+this.offsetWidth,bottom:top+this.offsetHeight,width:this.offsetWidth,height:this.offsetHeight};}
 querySelectorAll(selector){const name=/^\[data-([a-z-]+)\]$/.exec(selector)?.[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),out=[];const visit=n=>{for(const c of n.children){if(name&&c.dataset[name]!==undefined)out.push(c);visit(c);}};visit(this);return out;}
 querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
}
// DIALOG 190's layout: OK, the description Edit (ES_MULTILINE, ES_READONLY, WS_VSCROLL), the line of text and the
// hidden icon Static (SS_BLACKFRAME without WS_VISIBLE). WS_VISIBLE, WS_CAPTION, WS_SYSMENU, DS_CENTER, DS_SETFONT.
const AREA={id:190,entry:{address:0x40c140},title:'About Current Area',style:0x90c808c0,rect:[10,20,288,162],
 controls:[[1,'OK',128,0x50010001,[219,134,52,17]],[1212,'',129,0x50a01804,[5,8,278,114]],[1213,'Information about the %s Area.',130,0x50020000,[32,139,176,12]],[1214,'',130,0x40000007,[5,135,18,18]]]};
// DIALOG 135's layout: the four Take and Postcards buttons, Save and Cancel, the Background and Auto Save Photos boxes,
// the size line, the photo's frame and the camera picture's frame. WS_VISIBLE, WS_CAPTION, WS_SYSMENU, DS_SETFONT.
const PHOTO={id:135,entry:{address:0x417d50},title:'Petz Photo',style:0x90c800c0,rect:[9,20,375,191],
 controls:[[0x41c,'Take &Another Photo',128,0x50032f01,[66,27,116,15]],[0x41d,'Take &Other Petz Photo',128,0x50012f00,[66,53,116,15]],[0x41e,'Take &Both Petz Photo',128,0x50012f00,[66,79,116,15]],[0x4f3,'&Postcards',128,0x50012000,[66,106,116,15]],
  [1,'&Save',128,0x50010000,[210,158,65,18]],[2,'&Cancel',128,0x50010000,[287,158,66,17]],[0x41f,' &Include Background  In Photo',128,0x50010003,[15,143,140,16]],[0x41b,' &Auto Save Photos  (Turn this Off in General Options)',128,0x50010003,[15,160,181,21]],
  [0x455,'Text goes here',130,0x50020001,[75,4,177,20]],[0x456,'',130,0x50000007,[189,27,177,117]],[0x51e,'',130,0x50000007,[5,27,51,49]]]};
function templateBytes({title,style,rect,controls}){
 const a=[],word=n=>a.push(n&255,(n>>>8)&255),dword=n=>{word(n);word(n>>>16);},text=s=>{for(const c of s)word(c.charCodeAt(0));word(0);};
 dword(style);dword(0);word(controls.length);for(const n of rect)word(n);word(0);word(0);text(title);word(8);text('MS Sans Serif');
 for(const [id,label,kind,controlStyle,place]of controls){while(a.length%4)a.push(0);dword(controlStyle);dword(0);for(const n of [...place,id])word(n);word(65535);word(kind);text(label);word(0);}
 return Uint8Array.from(a);
}
function fixture({dialog=AREA,resizable=()=>true,templateOverride=()=>null,extension=()=>null}={}){
 const doc={adoptedStyleSheets:[],activeElement:null,defaultView:{CSSStyleSheet:class{replaceSync(){}},setTimeout:()=>0},createElement(tag){return new Node(this,tag);}};
 const container=doc.createElement('div');Object.assign(container.style,{left:'0px',top:'0px',width:'1024px',height:'768px'});
 const windows=createBrowserWindowPlatform({bytes(){}}),data=templateBytes(dialog),paints=[],asked=[];let next=1;
 const api=createBrowserIntroDialogPlatform({},{container,resourceServices:{findResource:()=>1,loadResource:()=>1,lockResource:()=>data,freeResource:()=>{}},messagePlatform:{createWindow:()=>next++,destroyWindow:()=>{}},surface:{bindWindow(){},unbindWindow(){}},windowPlatform:windows,
  viewport:()=>({left:0,top:0,right:1024,bottom:768}),resolveProcedure:()=>({procedure:(_h,m)=>{if(m===15)paints.push(m);return 0;}}),templateOverride,extension,resizable:query=>{asked.push(query);return resizable(query);}});
 const hwnd=api.hostServices.createDialogParamA({},dialog.id,null,dialog.entry,0),element=api.element(hwnd),control=id=>api.element(api.hostServices.getDlgItem(hwnd,id));
 const place=id=>{const s=control(id).style;return[s.left,s.top,s.width,s.height,s.display];};
 const client=()=>{const r={};windows.hostServices.getClientRect(hwnd,r);return[r.right,r.bottom];};
 const drag=(dx,dy,{button=0}={})=>{const grip=element.children.at(-1);grip.fire('pointerdown',{button,isPrimary:true,pointerId:1,clientX:600,clientY:500});grip.fire('pointermove',{pointerId:1,clientX:600+dx,clientY:500+dy});grip.fire('pointerup',{pointerId:1});};
 return{api,hwnd,element,control,place,client,drag,paints,asked,entry:dialog.entry,windows,canvas:element.querySelectorAll('[data-native-control-id]')[0].parentElement.children[0]};
}

test('a dialog the game names resizable has the grip in its corner; any other has none',()=>{
 const f=fixture(),grip=f.element.children.at(-1);
 assert.deepEqual([grip.className,grip.dataset.windowGrip,grip.attrs['aria-hidden']],['nd-grip','true','true']);
 assert.equal(f.asked.length,1);assert.equal(f.asked[0].id,190);assert.equal(f.asked[0].entry,f.entry);
 const plain=fixture({resizable:()=>false});assert.equal(plain.element.children.some(c=>c.dataset.windowGrip),false);
 assert.equal(f.canvas.tagName,'CANVAS');
});

test('the grip grows the window rectangle; OK, the text and the icon Static keep their distance from the bottom edge and the Edit takes the added height',()=>{
 const f=fixture(),start=[f.element.style.left,f.element.style.top],opening=[f.element.offsetWidth,f.element.offsetHeight];
 // 288 by 162 dialog units: 432 by 263 pixels of client area, a 3-pixel frame and a 19-pixel caption.
 assert.deepEqual(opening,[438,288]);assert.deepEqual(f.client(),[432,263]);
 const before={ok:f.place(1),edit:f.place(1212),text:f.place(1213),icon:f.place(1214)};
 assert.deepEqual(before.ok,['329px','218px','78px','28px','']);assert.deepEqual(before.edit,['8px','13px','417px','185px','']);assert.equal(before.icon[4],'none');
 const painted=f.paints.length;
 f.drag(60,40);
 assert.deepEqual([f.element.offsetWidth,f.element.offsetHeight],[498,328]);assert.deepEqual([f.element.style.left,f.element.style.top],start,'the top-left corner stays');
 assert.deepEqual(f.client(),[492,303],'GetClientRect reads the new window rectangle');
 assert.deepEqual(f.place(1),['329px','258px','78px','28px',''],'OK: 40 lower, same column');
 assert.deepEqual(f.place(1213),['48px','266px','264px','20px',''],'the line of text moves with it');
 assert.deepEqual(f.place(1214).slice(0,2),['8px','259px'],'so does the hidden Static the icon is painted at');assert.equal(f.place(1214)[4],'none');
 assert.deepEqual(f.place(1212),['8px','13px','417px','225px',''],'the Edit takes the added height');
 assert.deepEqual(f.api.controlSize(f.hwnd,1212),{width:417,height:225},'its rectangle as the procedure reads it');
 // The client's paint surface is the client's new size and the dialog paints it again (WM_PAINT).
 assert.deepEqual([f.canvas.width,f.canvas.height,f.canvas.style.width,f.canvas.style.height],[492,303,'492px','303px']);assert.equal(f.paints.length,painted+1);
 // A move (the caption's SetWindowPos with SWP_NOSIZE) keeps the size.
 f.windows.hostServices.setWindowPos(f.hwnd,0,50,60,0,0,0x15);
 assert.deepEqual([f.element.style.left,f.element.style.top,f.element.offsetWidth,f.element.offsetHeight],['50px','60px',498,328]);
 // Back to the opening size and no further: every control at its template place again.
 f.drag(-500,-500);
 assert.deepEqual([f.element.offsetWidth,f.element.offsetHeight],opening);assert.deepEqual(f.client(),[432,263]);
 assert.deepEqual({ok:f.place(1),edit:f.place(1212),text:f.place(1213),icon:f.place(1214)},before);
 assert.deepEqual([f.canvas.width,f.canvas.height],[432,263]);assert.equal(f.paints.length,painted+2);
});

test('only the primary button resizes, and not while the dialog takes no input',()=>{
 const f=fixture();f.drag(60,40,{button:2});assert.deepEqual([f.element.offsetWidth,f.element.offsetHeight],[438,288]);
 // A dialog that is ending takes no press.
 const g=fixture();g.api.hostServices.destroyWindow(g.hwnd);g.drag(60,40);assert.deepEqual([g.element.offsetWidth,g.element.offsetHeight],[438,288]);
});

test('Petz Photo: the port\'s Gallery button keeps its distance from the bottom edge; the photo, the buttons and the boxes stay',()=>{
 const i18n={t:key=>key},extension=createBrowserPhotoFormatExtension({photoFormat:createBrowserPhotoFormatSettings(),i18n,gallery:()=>{}});
 const f=fixture({dialog:PHOTO,templateOverride:({template})=>browserPhotoDialogLayout(template,i18n),extension:({doc,units})=>extension(doc,{units})});
 const panel=f.element.querySelector('[data-port-photo-format]'),gallery=panel.children.find(c=>c.dataset.photoControl==='gallery'),toys=panel.children.find(c=>c.dataset.photoControl==='toys');
 const kept=[0x41c,0x4f3,0x41f,0x456,0x51e,0x455],before={kept:kept.map(f.place),gallery:[gallery.style.left,gallery.style.top],toys:[toys.style.left,toys.style.top],hidden:[1,2].map(f.place)};
 // Gallery stands where Cancel would (287, 158 dialog units); Save and Cancel are not shown.
 assert.deepEqual(before.gallery,['431px','257px']);assert.deepEqual(before.hidden.map(p=>p[4]),['none','none']);
 f.drag(40,40);
 assert.deepEqual([gallery.style.left,gallery.style.top],['431px','297px']);assert.deepEqual([toys.style.left,toys.style.top],before.toys);
 assert.deepEqual(kept.map(f.place),before.kept);
 // The hidden Save and Cancel move with the bottom edge too (nothing of the template stands below them).
 assert.deepEqual([1,2].map(id=>f.place(id)[1]),before.hidden.map(p=>px(p[1])+40+'px'));
 f.drag(-500,-500);assert.deepEqual([gallery.style.left,gallery.style.top],before.gallery);assert.deepEqual(kept.map(f.place),before.kept);
});

test('Postcards: the column of Browse, Save, Cancel and the arrows keeps its distance from the bottom edge; the choices and their arrows, the postcard and its picture stay',()=>{
 // Dialog 225's places in pixels, the postcard's frame where WM_INITDIALOG puts it (15, 150, 432 by 306); the three
 // choices are owner-drawn buttons (BS_OWNERDRAW), not push buttons.
 const u={x:n=>Math.round(n*1.5),y:n=>Math.round(n*1.625)},c=(id,kind,style,[x,y,width,height])=>({id,item:{className:{ordinal:kind},style},local:{x:u.x(x),y:u.y(y),width:u.x(width),height:u.y(height)}});
 const controls=[c(0x51f,130,0x50000007,[13,15,38,33]),c(0x517,128,0x50010f00,[60,15,14,72]),c(0x4f4,128,0x50010f00,[380,15,14,72]),{...c(0x51c,130,0x50000007,[13,95,258,165]),local:{x:15,y:150,width:432,height:306}},
  c(0x518,128,0x50010f00,[306,94,86,14]),c(4,128,0x50010f01,[306,122,86,14]),c(3,128,0x50010f00,[306,150,86,14]),c(0x519,128,0x5001808b,[79,15,93,72]),c(0x51a,128,0x5001808b,[180,15,93,72]),c(0x51b,128,0x5001808b,[279,15,93,72]),
  c(0x522,128,0x50010000,[334,175,26,14]),c(0x523,128,0x50010000,[347,189,26,14]),c(0x524,128,0x50010000,[321,189,26,14]),c(0x525,128,0x50010000,[334,203,26,14])];
 const reflow=classicTemplateReflow(controls,u.y(277));
 assert.deepEqual([reflow.bottom.map(x=>x.id),reflow.grow],[[0x518,4,3,0x522,0x523,0x524,0x525],[]]);
});

test('the game gives the grip to the dialogs a menu opens, and to Petz Photo and its Postcards',()=>{
 const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 assert.equal(application.match(/resizable:/g).length,1);
 assert.match(application,/resizable:\(\{entry\}\)=>\[NATIVE_GENERAL_OPTIONS_DIALOG,NATIVE_ABOUT_DIALOG,NATIVE_ABOUT_AREA_DIALOG,NATIVE_INTRO_DIALOG,NATIVE_PHOTO_DIALOG,NATIVE_POSTCARD_DIALOG\]\.includes\(entry\),/);
});
