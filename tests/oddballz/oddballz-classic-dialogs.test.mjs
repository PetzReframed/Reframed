// Oddballz's dialogs are classic Windows dialogs built by the dialog layout Petz 5 shares
// (web/shared/browser-classic-dialog-layout.js) from their original templates (web/oddballz/dialog-templates.js,
// classic-dialogs.js): frame, caption and close button, every control at its rectangle in dialog units, the default
// button, the keyboard, and the close button as the dialog's own cancel request. The page's elements stay the controls,
// so what OK, Cancel and each control write is tested where it was (oddballz-frame-buffer, oddballz-toy-options-page,
// oddballz-egg-info-page and the other binder tests), unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {classicDialogUnits,classicControlLook,classicControlRect,layoutClassicDialog,classicFlowDialog} from '../../web/shared/browser-classic-dialog-layout.js';
import {classicLabel} from '../../web/shared/browser-classic-dialog-style.js';
import {ODDBALLZ_DIALOG_IDS,oddballzDialogTemplate} from '../../web/oddballz/dialog-templates.js';
import {ODDBALLZ_DIALOG_PLANS,ODDBALLZ_FLOW_DIALOGS,layoutOddballzDialog,dressOddballzDialogs,redressOddballzDialog} from '../../web/oddballz/classic-dialogs.js';
import {ODDBALLZ_PHOTO_PLACES} from '../../web/oddballz/photo-page.js';

const root=new URL('../../',import.meta.url);
// A document double with the few DOM members the layout uses. A dialog answers querySelector with one remembered element
// for each selector, so every element a plan names "exists"; lists() gives the elements of a querySelectorAll.
function page(){
 const doc={adoptedStyleSheets:[],activeElement:null,ids:new Map(),createElement:tag=>element(tag),getElementById:id=>doc.ids.get(id)??null};
 function element(tag,lists={}){
  const names=new Set(),listeners=new Map(),found=new Map(),node={tagName:tag.toUpperCase(),ownerDocument:doc,parent:null,children:[],style:{},dataset:{},attributes:{},hidden:false,disabled:false,textContent:'',open:false,closed:0,clicks:0,
   classList:{add:(...list)=>list.forEach(name=>names.add(name)),remove:(...list)=>list.forEach(name=>names.delete(name)),contains:name=>names.has(name)},
   get className(){return [...names].join(' ');},set className(value){names.clear();for(const name of value.split(' ').filter(Boolean))names.add(name);},
   get childNodes(){return [...node.children];},get firstChild(){return node.children[0]??null;},
   append(...nodes){for(const child of nodes)node.appendChild(child);},
   appendChild(child){child.remove?.();child.parent=node;node.children.push(child);return child;},
   insertBefore(child,before){child.remove?.();child.parent=node;const at=node.children.indexOf(before);node.children.splice(at<0?node.children.length:at,0,child);return child;},
   remove(){const list=node.parent?.children;if(list)list.splice(list.indexOf(node),1);node.parent=null;},
   contains(other){for(let n=other;n;n=n.parent)if(n===node)return true;return false;},
   closest(){for(let n=node;n;n=n.parent)if(n.hidden)return n;return null;},
   setAttribute(name,value){node.attributes[name]=String(value);},
   addEventListener(type,listener){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(listener);},
   dispatchEvent(event){event.target??=node;for(const listener of listeners.get(event.type)??[])listener(event);return !event.defaultPrevented;},
   querySelector(selector){if(!found.has(selector))found.set(selector,element(selector==='form'?'form':selector.startsWith('label')||selector.endsWith('-row')?'label':'div'));return found.get(selector);},
   querySelectorAll(selector){return lists[selector]??[];},
   focus(){doc.activeElement=node;},click(){node.clicks++;},close(){node.open=false;node.closed++;}};
  return node;
 }
 class Event{constructor(type,{cancelable=false}={}){this.type=type;this.cancelable=cancelable;this.defaultPrevented=false;}preventDefault(){if(this.cancelable)this.defaultPrevented=true;}}
 doc.defaultView={CSSStyleSheet:class{replaceSync(text){this.text=text;}},Event,innerWidth:1280,innerHeight:900,addEventListener(){}};
 doc.documentElement=element('html');
 const dialog=(id,lists)=>{const node=element('dialog',lists);doc.ids.set(id,node);return node;};
 return{doc,element,dialog};
}
const key=(type,key,more={})=>({type,key,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...more});
const classes={Button:128,Edit:129,Static:130,ListBox:131,ScrollBar:132,ComboBox:133};

test('every Oddballz dialog template is the extracted original resource',{skip:!existsSync(new URL('resources/oddballz/program/dialogs/',root))&&'requires the extracted Oddballz resources'},()=>{
 assert.deepEqual([...ODDBALLZ_DIALOG_IDS].sort((a,b)=>a-b),[602,606,611,613,614,615,616,618,2001,2002,2003,2004,2005]); // 10065 (Select Tunes) has no window in the port: the Pop Box's panel does its work
 for(const id of ODDBALLZ_DIALOG_IDS){
  const folder=new URL(id>=2001&&id<=2005?'resources/oddballz/startup/retail/dialogs/':'resources/oddballz/program/dialogs/',root);
  const file=readdirSync(folder).find(name=>name.startsWith(id+' ')||name===id+'.json');assert.ok(file,'resource of dialog '+id);
  const resource=JSON.parse(readFileSync(new URL(encodeURIComponent(file),folder),'utf8')),template=oddballzDialogTemplate(id);
  assert.deepEqual({title:template.title,x:template.x,y:template.y,width:template.width,height:template.height,style:template.style,font:[template.font.face,template.font.size]},
   {title:resource.caption,x:resource.x,y:resource.y,width:resource.width,height:resource.height,style:Number(resource.style),font:[resource.font.face,resource.font.size]},'header of dialog '+id);
  assert.deepEqual(template.controls.map(c=>[c.id,c.className.ordinal,c.title,c.x,c.y,c.width,c.height,c.style]),
   resource.controls.map(c=>[c.id,classes[c.class],c.text,c.x,c.y,c.width,c.height,Number(c.style)]),'controls of dialog '+id);
 }
});

test('dialog units, control looks and rectangles are the classic ones Petz 5 uses',()=>{
 const {doc}=page(),u=classicDialogUnits(doc,{face:'MS Sans Serif',size:8});
 assert.deepEqual([u.line,u.x(4),u.y(8),u.x(172),u.y(164)],[13,6,13,258,267]);
 assert.deepEqual(classicControlLook(128,0x50010001,0),{group:false,box:false,ownerDraw:false,sunken:false,scroll:false,className:'nd-push nd-default'});
 assert.equal(classicControlLook(128,0x50010003,0).className,'nd-check');assert.equal(classicControlLook(128,0x50010007,0).className,'nd-group');
 assert.deepEqual(classicControlLook(131,0x50A00809,0),{group:false,box:false,ownerDraw:false,sunken:true,scroll:true,className:'nd-list'});
 assert.equal(classicControlLook(129,0x50810000,0).sunken,true);assert.equal(classicControlLook(133,0x50010003,0).className,'nd-edit');
 // A combo box is one line and its edges high; a bordered list without LBS_NOINTEGRALHEIGHT shows whole 13-pixel rows.
 assert.equal(classicControlRect(u,133,{x:100,y:70,width:76,height:63,style:0x50010003},false).height,19);
 assert.deepEqual(classicControlRect(u,131,{x:14,y:35,width:95,height:75,style:0x50A00809},true),{x:21,y:57,width:143,height:121});
});

test('each planned dialog is laid out by the shared code from its template',()=>{
 for(const plan of ODDBALLZ_DIALOG_PLANS){
  const {doc,dialog}=page(),node=dialog(plan.dialog),template=oddballzDialogTemplate(plan.id),layout=layoutOddballzDialog(doc,plan),u=layout.units,name='dialog '+plan.id;
  assert.equal(layout.dialog,node);assert.ok(node.classList.contains('nd-window')&&node.classList.contains('nd-frame3'),name);
  assert.equal(node.dataset.nativeDialogId,String(plan.id));
  // The 3-pixel frame, the 18-pixel caption and its line, then the client area of the template's size.
  assert.deepEqual([node.style.width,node.style.height],[u.x(template.width)+6+'px',u.y(template.height)+25+'px'],name);
  assert.deepEqual([layout.client.style.left,layout.client.style.top],['3px','22px'],name);
  assert.equal(node.children[0],layout.title);assert.ok(layout.title.classList.contains('nd-caption'),name);
  // WS_SYSMENU gives the caption its close button; the startup pages have none.
  const system=Boolean(template.style&0x80000);assert.equal(Boolean(layout.close),system,name);
  if(system){assert.equal(layout.close.className,'nd-close');assert.equal(layout.close.parent,layout.title);assert.equal(layout.title.classList.contains('nd-has-close'),true);}
  assert.equal(layout.caption,node.querySelector(plan.heading),name+' keeps the page title element as its caption');assert.equal(layout.caption.parent,layout.title);
  // Left out: a control the plan says the page does not show, and (no page content has arrived here) the texts and pictures of a page filled later.
  const later=Boolean(plan.paragraphs||plan.pages),chosen=(item,index)=>plan.at?.[index]??(item.id===65535?undefined:plan.controls?.[item.id]);
  // Left out with them: a group box all of whose controls are left out; what stands below it in its column is that
  // much higher (classic-dialogs.js withoutEmptyGroups). General Options: Sound Effects (102, y 91) and Camera
  // Options (104) are empty, and so is System Options (103: its box 10053 is not shown); nothing shown stands below them.
  // Toy Options: the Pop Box group (104) is empty; Robo Pogo's group and its two shown controls stand 63 units higher.
  const emptied={613:{groups:[102,103,104],risen:{}},606:{groups:[104],risen:{105:63,2008:63,3008:63}}}[plan.id];
  const expected=template.controls.filter((item,index)=>!(later&&item.className.ordinal===130&&item.title)&&chosen(item,index)!==false&&!emptied?.groups.includes(item.id));
  assert.equal(layout.controls.length,expected.length,name+' control count');
  for(const c of layout.controls){
   const item=template.controls[c.index],rect=plan.rects?.[c.id]??item,look=classicControlLook(c.kind,item.style,0),local=plan.rects?.[c.id]?{x:u.x(rect.x),y:u.y(rect.y),width:u.x(rect.width),height:u.y(rect.height)}:classicControlRect(u,c.kind,{...item,y:item.y-(emptied?.risen[c.id]??0)},look.sunken);
   assert.deepEqual([c.node.style.position,c.node.style.left,c.node.style.top,c.node.style.width,c.node.style.height],['absolute',local.x+'px',local.y+'px',local.width+'px',local.height+'px'],name+' control '+c.id);
   for(const part of look.className.split(' '))assert.ok(c.node.classList.contains(part),name+' control '+c.id+' is '+part);
   assert.equal(c.node.dataset.nativeControlId,String(item.id));
   const named=plan.at?.[c.index]??(item.id===65535?undefined:plan.controls?.[item.id]);
   if(named){assert.equal(c.adopted,true);assert.equal(c.node,node.querySelector(named),name+' control '+c.id+' is the page element');}
   else{
    // A control the page has no element for is created as the template gives it: its caption, and disabled unless it only shows text.
    assert.equal(c.adopted,false);const label=look.box||look.group?c.node.children[1]:c.node;
    assert.equal(label.textContent,c.kind===128||c.kind===130&&!(item.style&0x80)?classicLabel(item.title):item.title,name+' caption of '+c.id);
    assert.equal(c.node.disabled,c.kind!==130&&!look.group);assert.equal(c.node.style.display==='none',!(item.style&0x10000000));
   }
  }
  const first=template.controls.find(item=>item.className.ordinal===128&&(item.style&15)===1);
  assert.equal(layout.defaultId,first.id,name+' default button');assert.ok(layout.controls.find(c=>c.id===first.id).node.classList.contains('nd-default'));
 }
});

test('General Options 613 has its original places, its page check boxes and the background picker in its frames',()=>{
 const {doc,dialog}=page(),node=dialog('odd-general-dialog',{get '#odd-general-background'(){return [node.querySelector('#odd-general-background')];}}),layout=layoutOddballzDialog(doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===613)),at=id=>layout.controls.find(c=>c.id===id);
 assert.deepEqual([node.style.width,node.style.height],['408px','327px']);assert.equal(layout.client,node.querySelector('form'));
 assert.deepEqual([at(1).node.style.left,at(1).node.style.top,at(1).node.style.width,at(1).node.style.height],['258px','267px','138px','24px']);
 assert.equal(at(1).node,node.querySelector('button[type=submit]'));assert.equal(at(2).node,node.querySelector('#odd-general-cancel'));
 // Each check box is the page's own row; the keyboard goes to its input.
 const grub=at(10056);assert.equal(grub.node,node.querySelector('#odd-general-grub-row'));assert.ok(grub.node.classList.contains('nd-check'));assert.equal(grub.focus,grub.node.querySelector('input,select,textarea'));
 assert.deepEqual([grub.node.style.left,grub.node.style.top,grub.node.style.width,grub.node.style.height],['12px','23px','108px','20px']);
 // The preview is the gray frame 10061 at its real size (76 by 60 units), the canvas pixel for pixel; the scroll bar and the centred name are below it.
 const preview=at(10061).node;assert.deepEqual([preview.style.left,preview.style.top,preview.width,preview.height,preview.style.outline],['270px','28px',114,98,'1px solid #808080']);
 assert.ok(at(10060).node.classList.contains('nd-scrollbar'));assert.equal(at(10062).node.style.textAlign,'center');
 // The Playpen Background group box is created inside the page's field set, so it hides with it.
 const group=at(10054);assert.equal(group.adopted,false);assert.equal(group.node.parent,node.querySelector('#odd-general-background'));assert.equal(group.node.children[1].textContent,'Playpen Background');
 assert.ok(node.querySelector('#odd-general-background').classList.contains('nd-flat'));
 // Play Sound Effects (in Sound Options), Auto Save Photos and Display Logo in Fullscreen Mode (the page's full
 // screen is the same playpen: no logo mode) are left out, and so are their group boxes, Sound Effects (102), Camera
 // Options (104) and System Options (103), which would stand empty; the buttons' column keeps the dialog's height.
 for(const id of [10064,10063,10053,102,103,104])assert.equal(at(id),undefined,String(id));
 const u=layout.units,top=id=>at(id).node.style.top,place=id=>{const item=oddballzDialogTemplate(613).controls.find(c=>c.id===id);return classicControlRect(u,128,item,classicControlLook(128,item.style,0).sunken).y+'px';};
 assert.equal(top(101),place(101),'the groups above stay');
 for(const id of [102,103,104,10053,10064])assert.ok(oddballzDialogTemplate(613).controls.some(c=>c.id===id),'the transcribed template keeps '+id);
});

test('Photo 614 shows no Save, Help or Auto Save Photos: Gallery has Cancel\'s place and the three boxes the row of Auto Save Photos once the page has made them',()=>{
 const {doc,dialog,element}=page(),node=dialog('odd-photo-dialog'),plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===614),made=new Map();
 // The page has no port control until the camera is bound (photo-page.js adds them): nothing stands in their places.
 node.querySelector=(base=>selector=>selector.startsWith('[data-photo-control')?made.get(selector)??null:base(selector))(node.querySelector);
 assert.equal(redressOddballzDialog(doc,614),null,'a dialog that was not dressed is left as it is');
 const before=layoutOddballzDialog(doc,plan);assert.deepEqual(before.controls.map(c=>c.id),[10009,10008,10007]);
 const toys=element('label'),gallery=element('button'),background=element('label'),transparent=element('label');
 for(const [name,made_] of [['toys',toys],['gallery',gallery],['background',background],['transparent',transparent]])made.set(`[data-photo-control="${name}"]`,made_);
 const after=redressOddballzDialog(doc,614),at=id=>after.controls.find(c=>c.id===id),u=after.units;
 assert.equal(after.title,before.title);assert.equal(node.children.filter(child=>child===before.title).length,1);
 // Template order: Reshoot, Gallery (Cancel's control), Toyz (Auto Save Photos' control); Save and Help (owner, 2026-11-21) are left out.
 assert.deepEqual(after.controls.map(c=>c.id),[10009,2,10063,10008,10007]);
 assert.equal(at(2).node,gallery);assert.ok(gallery.classList.contains('nd-push'));
 assert.deepEqual([gallery.style.left,gallery.style.top,gallery.style.width,gallery.style.height],[u.x(118)+'px',u.y(176)+'px',u.x(40)+'px',u.y(14)+'px']);
 assert.equal(at(10063).node,toys);assert.ok(toys.classList.contains('nd-check'));assert.equal(at(10063).focus,toys.querySelector('input,select,textarea'));
 // The three boxes share the row of Auto Save Photos, at the places photo-page.js builds them with, and look alike.
 const placed=node=>[node.style.left,node.style.top,node.style.width,node.style.height],units=([x,y,width,height])=>[u.x(x)+'px',u.y(y)+'px',u.x(width)+'px',u.y(height)+'px'];
 for(const [name,box] of [['background',background],['toys',toys],['transparent',transparent]]){assert.deepEqual(placed(box),units(ODDBALLZ_PHOTO_PLACES[name]),name);assert.ok(box.classList.contains('nd-check'),name);}
 assert.deepEqual(placed(gallery),units(ODDBALLZ_PHOTO_PLACES.gallery));
 assert.ok(oddballzDialogTemplate(614).controls.some(c=>c.id===10&&c.title==='Help'),'the transcribed template keeps Help');
 assert.equal(after.defaultId,10009);assert.equal(at(10009).node,node.querySelector('#odd-photo-reshoot'));
 // General Options has no Auto Save Photos box either; the transcribed templates still have both.
 const general=page();general.dialog('odd-general-dialog');
 assert.equal(layoutOddballzDialog(general.doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===613)).controls.some(c=>c.id===10063),false);
 for(const id of [613,614])assert.ok(oddballzDialogTemplate(id).controls.some(c=>c.id===10063),'template '+id);
});

test('the close button is the cancel request, Tab follows the template and Enter presses the default button',()=>{
 const {doc,dialog}=page(),node=dialog('egg-name-dialog'),layout=layoutOddballzDialog(doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===616));
 // Unanswered, the request closes the dialog (a dialog with no Cancel listener); a page listener that takes it keeps the decision.
 layout.close.dispatchEvent({type:'click'});assert.equal(node.closed,1);
 let cancels=0;node.addEventListener('cancel',event=>{cancels++;event.preventDefault();});
 layout.close.dispatchEvent({type:'click'});assert.deepEqual([cancels,node.closed],[1,1]);
 // Template order: the name Edit, OK, Cancel, Help, then Get Info (the last control); hidden or disabled controls are passed over.
 const order=[10014,1,2,10,10005].map(id=>layout.controls.find(c=>c.id===id).node);
 order[0].focus();node.dispatchEvent(key('keydown','Tab'));assert.equal(doc.activeElement,order[1]);
 order[2].hidden=true;order[3].disabled=true;node.dispatchEvent(key('keydown','Tab'));assert.equal(doc.activeElement,order[4]);
 node.dispatchEvent(key('keydown','Tab'));assert.equal(doc.activeElement,order[0]);
 const back=key('keydown','Tab',{shiftKey:true});node.dispatchEvent(back);assert.equal(doc.activeElement,order[4]);assert.equal(back.defaultPrevented,true);
 // Enter inside a form is the form's own submission; outside one it presses the default button once.
 const ok=order[1];node.dispatchEvent(key('keydown','Enter',{target:{tagName:'INPUT',form:{}}}));assert.equal(ok.clicks,0);
 node.dispatchEvent(key('keydown','Enter',{target:{tagName:'BUTTON'}}));assert.equal(ok.clicks,0);
 node.dispatchEvent(key('keydown','Enter',{target:{tagName:'DIV'}}));node.dispatchEvent(key('keydown','Enter',{target:{tagName:'DIV'},repeat:true}));assert.equal(ok.clicks,1);
});

test('a window keeps its template place from the playpen, and is shown whole on a small screen',()=>{
 const {doc,dialog}=page(),node=dialog('oddballz-toy-dialog');doc.ids.set('oddballz-stage',{getBoundingClientRect:()=>({left:100,top:60})});
 const layout=layoutOddballzDialog(doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===606));
 // Toy Options is at (20, 26) units from the playpen's corner: 30 and 42 pixels.
 assert.deepEqual([node.style.position,node.style.left,node.style.top,node.style.scale],['fixed','130px','102px','']);
 doc.defaultView.innerWidth=157;doc.defaultView.innerHeight=700;layout.fit();
 // 282 pixels wide in a 157-pixel window: half size, 8 pixels from the edge.
 assert.deepEqual([node.style.scale,node.style.left,node.style.transformOrigin],['0.5','8px','0 0']);
});

test('the startup pages and How To Order take their arriving texts and pictures in the same window',()=>{
 const {doc,dialog,element}=page(),texts=[],pictures=[],node=dialog('oddballz-startup-dialog'),plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.pages);
 const body=element('div',{get p(){return texts;},get img(){return pictures;}});node.querySelector=(base=>selector=>selector==='#oddballz-startup-body'?body:base(selector))(node.querySelector);
 const before=layoutOddballzDialog(doc,plan),title=before.title;assert.deepEqual(before.controls.map(c=>c.id),[10020,10021,10,2005]);
 const second=oddballzDialogTemplate(2002),text=element('p'),picture=element('img');text.textContent=second.controls[1].title;texts.push(text);pictures.push(picture);
 const after=layoutOddballzDialog(doc,plan,{page:2002});
 assert.equal(after.title,title);assert.equal(node.children.filter(child=>child===title).length,1);assert.equal(node.dataset.nativeDialogId,'2002');
 assert.deepEqual(after.controls.map(c=>c.id),[6000,65535,10020,10011,10021,10,2005]);
 assert.deepEqual([text.style.left,text.style.top,text.style.width],['15px','333px','477px']);
 // The picture stands at its bitmap Static's corner at its own size.
 assert.deepEqual([picture.style.left,picture.style.top,picture.style.width],['3px','8px',undefined]);
 assert.equal(after.defaultId,10020);
 const order=page(),lines=[],sheet=order.dialog('oddballz-order-dialog'),holder=order.element('div',{get p(){return lines;}});
 sheet.querySelector=(base=>selector=>selector==='#oddballz-order-text'?holder:base(selector))(sheet.querySelector);
 const orderPlan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.paragraphs),template=oddballzDialogTemplate(2005);
 assert.deepEqual(layoutOddballzDialog(order.doc,orderPlan).controls.map(c=>c.index),[0,3]); //OK and the empty frame until the texts arrive
 const statics=template.controls.filter(c=>c.className.ordinal===130&&c.title).sort((a,b)=>a.y-b.y);for(const item of statics)lines.push(order.element('p'));
 const filled=layoutOddballzDialog(order.doc,orderPlan);assert.equal(filled.controls.length,template.controls.length);
 statics.forEach((item,i)=>assert.equal(lines[i].style.top,filled.units.y(item.y)+'px'));
});

test('dialogs without a resource are classic windows with their page content in order',()=>{
 for(const plan of ODDBALLZ_FLOW_DIALOGS){
  const {doc,dialog,element}=page(),node=dialog(plan.dialog),content=[element('p'),element('button')];node.append(...content);
  const [flow]=dressOnly(doc,plan);
  assert.ok(node.classList.contains('nd-window')&&node.classList.contains('nd-frame3'));assert.equal(node.dataset.classicFlow,'true');
  assert.deepEqual(node.children,[flow.title,flow.body]);assert.deepEqual(flow.body.children,content);
  assert.equal(flow.caption,node.querySelector(plan.heading));assert.equal(flow.close.className,'nd-close');
  for(const selector of plan.buttons)assert.ok(node.querySelector(selector).classList.contains('nd-push'));
  flow.close.dispatchEvent({type:'click'});assert.equal(node.closed,1);
 }
 function dressOnly(doc,plan){
  const node=doc.getElementById(plan.dialog),all=list=>(list??[]).map(selector=>node.querySelector(selector));
  return[classicFlowDialog(node,{heading:node.querySelector(plan.heading),buttons:all(plan.buttons),combos:all(plan.combos),panes:all(plan.panes),width:plan.width})];
 }
});

test('the whole page is dressed once, and a document without constructed style sheets is left alone',()=>{
 const {doc,dialog}=page();for(const plan of [...ODDBALLZ_DIALOG_PLANS,...ODDBALLZ_FLOW_DIALOGS])dialog(plan.dialog);
 const done=dressOddballzDialogs(doc,name=>name==='dialog.closeWindow'?'Close window':name);
 assert.equal(done.length,ODDBALLZ_DIALOG_PLANS.length+ODDBALLZ_FLOW_DIALOGS.length);
 for(const plan of ODDBALLZ_DIALOG_PLANS){const node=doc.getElementById(plan.dialog);assert.deepEqual([node.style.background,node.style.border,node.style.colorScheme],['#d4d0c8','0','light']);}
 assert.equal(doc.getElementById('odd-general-dialog').children[0].children.at(-1).attributes['aria-label'],'Close window');
 assert.deepEqual(dressOddballzDialogs({getElementById(){throw Error('not a page');}}),[]);
 // A missing dialog element (a page without it) is passed over.
 const bare=page();assert.deepEqual(dressOddballzDialogs(bare.doc),[]);
});

test('Petz 5 builds its native dialogs with the same shared functions, and no game imports the other',()=>{
 const platform=readFileSync(new URL('web/petz/browser-intro-dialog-platform.js',root),'utf8'),oddballz=readFileSync(new URL('web/oddballz/classic-dialogs.js',root),'utf8'),shared=readFileSync(new URL('web/shared/browser-classic-dialog-layout.js',root),'utf8');
 assert.match(platform,/import \{classicDialogUnits,classicControlLook,classicControlElement,classicControlParts,classicControlRect,classicStaticLook,classicDialogCaption\} from '\.\.\/shared\/browser-classic-dialog-layout\.js';/);
 for(const name of ['classicDialogUnits(doc,template.font,fail)','classicControlLook(kind,item.style,item.exStyle)','classicControlElement(doc,kind,group,multiline)','classicControlParts(doc,node,box)','classicControlRect(u,kind,item,sunken)','classicStaticLook(node,item.style,sunken)','classicDialogCaption(title,caption,close,frame,'])assert.ok(platform.includes(name),name);
 assert.doesNotMatch(oddballz,/from '[^']*\/petz\//);assert.doesNotMatch(shared,/from '[^']*\/(petz|oddballz)\//);
});

test('no dressed dialog keeps a group box whose controls were all left out',()=>{
 const isGroup=item=>item.className.ordinal===128&&(item.style&15)===7;
 const inside=(item,group)=>{const x=item.x+item.width/2,y=item.y+item.height/2;return x>=group.x&&x<group.x+group.width&&y>=group.y&&y<group.y+group.height;};
 let groups=0;
 for(const plan of ODDBALLZ_DIALOG_PLANS.filter(plan=>!plan.paragraphs&&!plan.pages)){
  const {doc,dialog}=page();dialog(plan.dialog);
  const layout=layoutOddballzDialog(doc,plan),shown=new Set(layout.controls.map(c=>c.index)),template=oddballzDialogTemplate(plan.id);
  template.controls.forEach((group,at)=>{
   if(!isGroup(group)||!shown.has(at))return;
   const members=template.controls.map((item,i)=>i).filter(i=>i!==at&&!isGroup(template.controls[i])&&inside(template.controls[i],group));
   groups++;assert.ok(!members.length||members.some(i=>shown.has(i)),`dialog ${plan.id}: group "${group.title}" stands empty`);
  });
 }
 assert.ok(groups>=4,'General Options keeps the groups that have a control');
});

test('Toy Options 606 shows no Pop Box group: Robo Pogo takes its place, the buttons and the dialog\'s size stay',()=>{
 const {doc,dialog}=page(),node=dialog('oddballz-toy-dialog'),plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===606);
 const layout=layoutOddballzDialog(doc,plan),u=layout.units,top=id=>layout.controls.find(c=>c.id===id).node.style.top;
 for(const id of [104,2007,3007,10071])assert.equal(layout.controls.some(c=>c.id===id),false,'no control '+id);
 const template=oddballzDialogTemplate(606),was=id=>template.controls.find(c=>c.id===id);
 // The group box of Robo Pogo stands where the Pop Box's stood; its label and combo box keep their place inside it.
 assert.equal(top(105),u.y(was(104).y)+'px');
 for(const id of [3008,2008])assert.equal(top(id),u.y(was(id).y-(was(105).y-was(104).y))+'px','control '+id);
 // Atomic Ball above, and the whole left column, are where the template has them; the buttons stay at the bottom.
 for(const id of [103,102,2005,1,2,10024,10])assert.equal(top(id),u.y(was(id).y)+'px','control '+id);
 // The dialog is as high as the template's: its frame adds what it adds to Name Your Oddballz (the same window style).
 dialog('egg-name-dialog');const other=layoutOddballzDialog(doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===616));
 assert.equal(layout.outer.height-u.y(template.height),other.outer.height-other.units.y(oddballzDialogTemplate(616).height));
 for(const id of [104,2007,3007,10071])assert.ok(was(id),'the transcribed template keeps control '+id);
});
