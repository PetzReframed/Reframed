// Keyboard of the browser popups: the Windows menu loop for TrackPopupMenu and the
// original 407cc0 window procedure 408510 (keyboard hook 408bb0) for the custom popup.
import test from 'node:test';import assert from 'node:assert/strict';import {createBrowserNativePopupPlatform} from '../../web/petz/browser-native-popup-platform.js';

class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.events={};this.scrollTop=0;}
 get offsetWidth(){return 180;}get offsetHeight(){return 8+this.children.length*20;}
 setAttribute(n,v){this[n]=v;}appendChild(x){this.children.push(x);x.parent=this;}remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
 addEventListener(n,f){this.events[n]=f;}removeEventListener(n,f){if(this.events[n]===f)delete this.events[n];}
 contains(x){return x===this||this.children.some(c=>c.contains?.(x));}querySelector(){return null;}focus(options){this.focused=options??true;}
 get textContent(){return this.text??this.children.map(c=>c.textContent??'').join('');}set textContent(v){this.text=v;}
 getBoundingClientRect(){return{width:6*(this.text??'').length};}getContext(){return{putImageData(){}};}
}
globalThis.ImageData??=class{constructor(data,width,height){Object.assign(this,{data,width,height});}}; // a grayed selected row draws its dither mask
const SEPARATOR={id:0,text:'',type:0x800,state:0,children:null};
const TRACK=[{id:100,text:'&Grayed',type:0,state:3,children:null},SEPARATOR,{id:101,text:'&Alpha',type:0,state:0,children:null},{id:102,text:'&Beta',type:0,state:0,children:null},{id:103,text:'&Bravo',type:0,state:0,children:null},SEPARATOR,{id:104,text:'Gamma',type:0,state:0,children:null},{id:105,text:'&Sub',type:0,state:0,children:'sub'}];
const SUB=[{id:201,text:'&One',type:0,state:0,children:null},{id:202,text:'Two',type:0,state:3,children:null}];
function setup({rows=TRACK,menus={sub:SUB}}={}){
 const doc=new Element('document');doc.createElement=t=>new Element(t);const container=new Element('container');container.ownerDocument=doc;container.clientWidth=1024;container.clientHeight=768;
 const shell={flag554:1,field540:'window'},sent=[],posted=[],finals=[];
 const world={getShlGlobals:()=>shell,postMessageA:(...a)=>posted.push(a),global6587ec:1,global6587ed:1,capture:null,getCapture(){return this.capture;},releaseCapture(){this.capture=null;}};
 const api=createBrowserNativePopupPlatform(world,{container,resources:{menuItems:m=>m==='menu'?rows:menus[m]},sendMessage:(...a)=>{sent.push(a);return 0;},sendFinalMessage:(...a)=>{finals.push(a);return 0;}});
 const press=(key,extra={})=>{const e={key,prevented:0,stopped:0,preventDefault(){this.prevented++;},stopPropagation(){this.stopped++;},...extra};doc.events.keydown(e);return e;};
 const panels=()=>container.children,lit=panel=>panel.children.map(c=>c.dataset.menuHighlight==='true').indexOf(true);
 return{api,doc,container,sent,posted,finals,press,panels,lit};
}
const track=options=>{const f=setup(options);assert.equal(f.api.hostServices.trackPopupMenu('menu',0,10,10,0,'window',0),1);return f;};
const custom=rows=>{const f=setup({rows});assert.equal(f.api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,10,10,0,'window',0),1);return f;};
const closed=f=>{assert.equal(f.api.diagnostics().open,false);assert.equal(f.container.children.length,0);assert.deepEqual(f.doc.events,{});};

test('TrackPopupMenu opens with nothing highlighted and the panel holding the keyboard',()=>{
 const f=track(),p=f.panels()[0];assert.equal(f.lit(p),-1);assert.equal(p.tabIndex,-1);assert.deepEqual(p.focused,{preventScroll:true});
 const e=f.press('Enter');assert.equal(e.stopped,1);assert.equal(e.prevented,1);closed(f);
 assert.deepEqual(f.sent,[['window',0x117,'menu',0],['window',0x11f,0xffff0000,0]]);assert.deepEqual(f.posted,[],'Enter with no highlighted row chooses nothing');
});
test('TrackPopupMenu Up/Down wrap over every row but separators, Home/End go to the ends, Enter and Space choose',()=>{
 const f=track(),p=f.panels()[0];
 f.press('ArrowDown');assert.equal(f.lit(p),0,'a grayed row is highlighted');
 f.press('ArrowDown');assert.equal(f.lit(p),2,'the separator is skipped');
 f.press('ArrowUp');f.press('ArrowUp');assert.equal(f.lit(p),7,'Up from the first row wraps to the last');
 f.press('ArrowDown');assert.equal(f.lit(p),0,'Down from the last row wraps to the first');
 f.press('End');assert.equal(f.lit(p),7);f.press('Home');assert.equal(f.lit(p),0);
 const up=setup();up.api.hostServices.trackPopupMenu('menu',0,0,0,0,'window',0);up.press('ArrowUp');assert.equal(up.lit(up.panels()[0]),7,'Up with nothing highlighted goes to the last row');
 f.press('ArrowDown');f.press('ArrowDown');f.press('ArrowDown');assert.equal(f.lit(p),4);
 f.press('Enter');closed(f);assert.deepEqual(f.posted,[['window',0x111,103,0]]);assert.deepEqual(f.sent.at(-1),['window',0x11f,0xffff0000,0]);
 const s=track();s.press('End');s.press('ArrowUp');assert.equal(s.lit(s.panels()[0]),6);s.press(' ');closed(s);assert.deepEqual(s.posted,[['window',0x111,104,0]]);
});
test('TrackPopupMenu Enter on a highlighted grayed row ends the menu without a command',()=>{
 const f=track();f.press('ArrowDown');f.press('Enter');closed(f);assert.deepEqual(f.posted,[]);assert.deepEqual(f.sent.at(-1),['window',0x11f,0xffff0000,0]);
});
test('TrackPopupMenu submenus: Right, Enter and a mnemonic open them highlighted; Left and Escape close one level',()=>{
 const f=track(),p=f.panels()[0];f.press('End');f.press('ArrowRight');
 assert.deepEqual(f.sent.slice(-3),[['window',0x11f,(0x90<<16)|7,'menu'],['window',0x117,'sub',7],['window',0x11f,(0x80<<16)|f.sent.at(-1)[2]&0xffff,'sub']]); /*WM_MENUSELECT for the row (MF_HILITE|MF_POPUP, its position), WM_INITMENUPOPUP, then the submenu's first row*/const sub=f.panels()[1];assert.equal(sub.dataset.nativeSubmenuPanel,'true');assert.equal(f.lit(sub),0);assert.equal(f.lit(p),7);
 f.press('ArrowDown');assert.equal(f.lit(sub),1);f.press('ArrowDown');assert.equal(f.lit(sub),0,'Up/Down stay in the current submenu');
 f.press('ArrowLeft');assert.equal(f.panels().length,1);assert.equal(f.lit(p),7,'the submenu row stays highlighted');
 f.press('Enter');assert.equal(f.panels().length,2);f.press('Escape');assert.equal(f.panels().length,1);assert.equal(f.api.diagnostics().open,true);
 f.press('s');assert.equal(f.panels().length,2);assert.equal(f.lit(f.panels()[1]),0);
 f.press('ArrowRight');assert.equal(f.panels().length,2,'Right on a command row does nothing');
 f.press('ArrowDown');f.press('Enter');closed(f);assert.deepEqual(f.posted,[],'a grayed submenu row chooses nothing');
 const o=track();o.press('End');o.press('ArrowRight');o.press('o');closed(o);assert.deepEqual(o.posted,[['window',0x111,201,0]]);
 const g=track();g.press('ArrowLeft');assert.equal(g.api.diagnostics().open,true,'Left in the top menu does nothing');g.press('ArrowRight');assert.equal(g.panels().length,1);g.press('Escape');closed(g);assert.deepEqual(g.posted,[]);
});
test('TrackPopupMenu access keys: a unique one chooses, a shared one highlights the next, no match does nothing',()=>{
 const f=track(),p=f.panels()[0];
 f.press('b');assert.equal(f.lit(p),3);assert.equal(f.api.diagnostics().open,true);f.press('B');assert.equal(f.lit(p),4);f.press('b');assert.equal(f.lit(p),3,'shared access keys cycle');
 const g=f.press('g');assert.equal(f.api.diagnostics().open,false,'the grayed row is the only G (Gamma has no access key): the menu ends');assert.equal(g.prevented,1);assert.deepEqual(f.posted,[]);
 const a=track();a.press('a');closed(a);assert.deepEqual(a.posted,[['window',0x111,101,0]]);
 const z=track();const e=z.press('z');assert.equal(e.stopped,1);assert.equal(e.prevented,1);z.press('m');assert.equal(z.api.diagnostics().open,true);assert.equal(z.lit(z.panels()[0]),-1);
});
test('TrackPopupMenu takes every key; only browser shortcuts keep their default; Alt and F10 end the menu',()=>{
 const f=track();
 for(const [key,extra,prevented] of [['Tab',{},1],['Shift',{},1],['PageDown',{},1],['F5',{},0],['r',{ctrlKey:true},0],['c',{metaKey:true},0]]){const e=f.press(key,extra);assert.equal(e.stopped,1,key);assert.equal(e.prevented,prevented,key);}
 assert.equal(f.api.diagnostics().open,true);assert.equal(f.lit(f.panels()[0]),-1);
 for(const key of ['Alt','F10']){const g=track();g.press('ArrowDown');g.press('ArrowDown');const e=g.press(key);assert.equal(e.prevented,1);closed(g);assert.deepEqual(g.posted,[]);}
});
test('a menu whose only row is grayed (No Family History) takes the keys and ends without a command',()=>{
 const f=track({rows:[{id:28000,text:'No Family History',type:0,state:3,children:null}]}),p=f.panels()[0];
 for(const key of ['x','2','Tab']){const e=f.press(key);assert.equal(e.stopped,1);assert.equal(e.prevented,1);}
 f.press('ArrowDown');assert.equal(f.lit(p),0);f.press('ArrowDown');assert.equal(f.lit(p),0);f.press('Enter');closed(f);assert.deepEqual(f.posted,[]);
});
test('a keyboard highlight holds until the pointer moves; the pointer and keys share one highlight',()=>{
 const f=track(),p=f.panels()[0],rows=p.children;
 rows[3].events.pointerenter();assert.equal(f.lit(p),3);f.press('ArrowDown');assert.equal(f.lit(p),4,'keys move from the pointer highlight');
 rows[6].events.pointerenter();p.events.pointerleave?.();assert.equal(f.lit(p),4,'a row under a resting pointer does not take the highlight');
 p.events.pointermove({movementX:0,movementY:0,target:rows[6]});assert.equal(f.lit(p),4);
 p.events.pointermove({movementX:1,movementY:0,target:rows[6]});assert.equal(f.lit(p),6);assert.equal(p.events.pointermove,undefined);
 rows[2].events.pointerenter();assert.equal(f.lit(p),2);f.press('Enter');closed(f);assert.deepEqual(f.posted,[['window',0x111,101,0]]);
});

// 407cc0's custom popup (Pick A Pet rows 3000..3999).
const PETS=[{id:3004,text:'Cat',type:0,state:0,children:null},{id:3005,text:'Grayed',type:0,state:3,children:null},{id:3006,text:'Dog',type:0,state:0,children:null}];
test('407cc0 popup: nothing selected at WM_CREATE, so Enter ends it with the original cancellation',()=>{
 const f=custom(PETS),p=f.panels()[0];assert.equal(f.lit(p),-1);assert.equal(p.tabIndex,-1);
 const e=f.press('Enter');assert.equal(e.stopped,1);closed(f);assert.deepEqual(f.finals,[['window',0x861,0x84a50000,0]]);
});
test('407cc0 popup: VK_UP/VK_DOWN step over every row and wrap; WM_CHAR 0xd beeps on a grayed row and chooses another',()=>{
 const f=custom(PETS),p=f.panels()[0];
 f.press('ArrowUp');assert.equal(f.lit(p),2,'-1 steps up to the last row');f.press('ArrowDown');assert.equal(f.lit(p),0,'the last row steps down to the first');
 f.press('ArrowDown');assert.equal(f.lit(p),1,'a grayed row is selected');f.press('Enter');assert.equal(f.api.diagnostics().open,true);assert.deepEqual(f.finals,[]);
 f.press('ArrowUp');f.press('ArrowUp');assert.equal(f.lit(p),2);f.press('Enter');closed(f);assert.deepEqual(f.finals,[['window',0x111,3006,0]]);
 const d=custom(PETS);d.press('ArrowDown');assert.equal(d.lit(d.panels()[0]),0,'-1 steps down to the first row');
});
test('407cc0 popup: other keys are taken and ignored; VK_ESCAPE and VK_MENU cancel',()=>{
 const f=custom(PETS),p=f.panels()[0];f.press('ArrowDown');
 for(const key of ['Home','End',' ','ArrowRight','ArrowLeft','c','F10','Tab']){const e=f.press(key);assert.equal(e.stopped,1,key);assert.equal(e.prevented,key==='F10'?0:1,key);}
 assert.equal(f.lit(p),0);assert.equal(f.api.diagnostics().open,true);
 for(const key of ['Escape','Alt']){const g=custom(PETS);g.press('ArrowDown');g.press(key);closed(g);assert.deepEqual(g.finals,[['window',0x861,0x84a50000,0]]);}
});
