// Oddballz's dialogs are classic Windows dialogs built by the dialog layout Petz 5 shares
// (web/shared/browser-classic-dialog-layout.js) from their original templates (web/oddballz/dialog-templates.js,
// classic-dialogs.js): frame, caption and close button, every control at its rectangle in dialog units, the default
// button, the keyboard, and the close button as the dialog's own cancel request. The page's elements stay the controls,
// so what OK, Cancel and each control write is tested where it was (oddballz-frame-buffer, oddballz-toy-options-page,
// oddballz-egg-info-page and the other binder tests), unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {classicDialogUnits,classicControlLook,classicControlRect,layoutClassicDialog,classicFlowDialog,classicTemplateReflow} from '../../web/shared/browser-classic-dialog-layout.js';
import {classicLabel} from '../../web/shared/browser-classic-dialog-style.js';
import {ODDBALLZ_DIALOG_IDS,oddballzDialogTemplate} from '../../web/oddballz/dialog-templates.js';
import {ODDBALLZ_DIALOG_PLANS,ODDBALLZ_FLOW_DIALOGS,ODDBALLZ_GENERAL_PORT_CONTROLS,layoutOddballzDialog,dressOddballzDialogs,redressOddballzDialog} from '../../web/oddballz/classic-dialogs.js';
import {BROWSER_PHOTO_DIALOG} from '../../web/shared/browser-photo-options.js';
import {BROWSER_POSTCARD_DIALOG} from '../../web/shared/browser-postcards.js';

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
   addEventListener(type,listener){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(listener);},removeEventListener(type,listener){const list=listeners.get(type),at=list?list.indexOf(listener):-1;if(at>=0)list.splice(at,1);},
   dispatchEvent(event){event.target??=node;for(const listener of [...listeners.get(event.type)??[]])listener(event);return !event.defaultPrevented;},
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
  const {doc,dialog}=page(),node=dialog(plan.dialog),template=plan.template??oddballzDialogTemplate(plan.id),layout=layoutOddballzDialog(doc,plan),u=layout.units,name='dialog '+plan.id; // plan.template: the Photo dialog's, made from the layout Petz 5 shares
  assert.equal(layout.dialog,node);assert.ok(node.classList.contains('nd-window')&&node.classList.contains('nd-frame3'),name);
  assert.equal(node.dataset.nativeDialogId,String(plan.id));
  // A group box all of whose controls are left out (below) is left out too, and what stands below it in its column is
  // that much higher (classic-dialogs.js withoutEmptyGroups). General Options: Sound Effects (102, y 91) and Camera
  // Options (104) are empty, and so is System Options (103: its box 10053 is not shown). The port's Name Tags, Backups
  // Display, Game Speed and Creature Opacity groups, under the template's last control (183 to 329), rise 92 units into
  // their room (30 for Camera Options, 31 each for System Options and Sound Effects), to 91, 121, 151, 181 and 211. The window is 244 units high, the
  // template's margin of 7 under it kept. Toy Options: the Pop Box group (104) is empty; Robo Pogo's group and its two
  // shown controls stand 63 units higher, and its buttons keep the window's height.
  const port=Object.values(ODDBALLZ_GENERAL_PORT_CONTROLS);
  const emptied={613:{groups:[102,103,104],risen:Object.fromEntries(port.map(id=>[id,92])),height:244},606:{groups:[104],risen:{105:63,2008:63,3008:63}}}[plan.id];
  // The 3-pixel frame, the 18-pixel caption and its line, then the client area of the template's size, or of the
  // height the dialog has once its empty groups are left out.
  assert.deepEqual([node.style.width,node.style.height],[u.x(template.width)+6+'px',u.y(emptied?.height??template.height)+25+'px'],name);
  assert.deepEqual([layout.client.style.left,layout.client.style.top],['3px','22px'],name);
  assert.equal(node.children[0],layout.title);assert.ok(layout.title.classList.contains('nd-caption'),name);
  // WS_SYSMENU gives the caption its close button; the startup pages have none.
  const system=Boolean(template.style&0x80000);assert.equal(Boolean(layout.close),system,name);
  if(system){assert.equal(layout.close.className,'nd-close');assert.equal(layout.close.parent,layout.title);assert.equal(layout.title.classList.contains('nd-has-close'),true);}
  assert.equal(layout.caption,node.querySelector(plan.heading),name+' keeps the page title element as its caption');assert.equal(layout.caption.parent,layout.title);
  // Left out: a control the plan says the page does not show, and (no page content has arrived here) the texts and pictures of a page filled later.
  const later=Boolean(plan.paragraphs||plan.pages),chosen=(item,index)=>plan.at?.[index]??(item.id===65535?undefined:plan.controls?.[item.id]);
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
  const first=template.controls.find((item,index)=>item.className.ordinal===128&&(item.style&15)===1&&chosen(item,index)!==false);
  assert.equal(layout.defaultId,first?.id??0,name+' default button');if(first)assert.ok(layout.controls.find(c=>c.id===first.id).node.classList.contains('nd-default'));
 }
});

test('General Options 613 has its original places, its page check boxes, the background picker in its frames and a default OK',()=>{
 const {doc,dialog}=page(),node=dialog('odd-general-dialog',{get '#odd-general-background'(){return [node.querySelector('#odd-general-background')];}}),layout=layoutOddballzDialog(doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===613)),at=id=>layout.controls.find(c=>c.id===id);
 // 268 by 244 units: the template's 186 and the port's five groups (150) less the groups left out (below), the margin
 // under the Creature Opacity group kept.
 assert.deepEqual([node.style.width,node.style.height],['408px',layout.units.y(244)+25+'px']);assert.equal(layout.client,node.querySelector('form'));
 assert.equal(at(1).node,node.querySelector('#odd-general-ok'));assert.equal(at(2).node,node.querySelector('#odd-general-cancel'));assert.equal(layout.defaultId,1);
 assert.deepEqual([1,2,10].map(id=>[at(id).node.style.left,at(id).node.style.top]),[['258px','206px'],['258px','237px'],['258px','267px']]);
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
 for(const id of [1,102,103,104,10053,10064])assert.ok(oddballzDialogTemplate(613).controls.some(c=>c.id===id),'the transcribed template keeps '+id);
 // The port's Name Tags, Backups and Display groups (Draw name tags on Oddballz, Backup reminders, Show FPS / TPS
 // overlay) stand where the left-out groups were: one-row groups of 26 units, 4 apart, under Help (49 to 87); each group
 // box is made inside its page field set, so it hides with it, and each box is the page's own row.
 const {nameTags,backupReminders,nameTagsGroup,backupsGroup,rateOverlay,displayGroup}=ODDBALLZ_GENERAL_PORT_CONTROLS,rect=id=>['left','top','width','height'].map(key=>at(id).node.style[key]);
 assert.deepEqual([nameTagsGroup,nameTags,backupsGroup,backupReminders,displayGroup,rateOverlay].map(rect),[[u.x(4),u.y(91),u.x(160),u.y(26)],[u.x(8),u.y(101),u.x(146),u.y(12)],[u.x(4),u.y(121),u.x(160),u.y(26)],[u.x(8),u.y(131),u.x(146),u.y(12)],[u.x(4),u.y(151),u.x(160),u.y(26)],[u.x(8),u.y(161),u.x(146),u.y(12)]].map(list=>list.map(n=>n+'px')));
 assert.deepEqual([at(nameTagsGroup).node.parent,at(backupsGroup).node.parent,at(displayGroup).node.parent],[node.querySelector('#odd-general-name-tags-group'),node.querySelector('#odd-general-backups-group'),node.querySelector('#odd-general-display-group')]);
 assert.deepEqual([at(nameTagsGroup).node.children[1].textContent,at(backupsGroup).node.children[1].textContent,at(displayGroup).node.children[1].textContent],['Name Tags','Backups','Display']);
 assert.deepEqual([at(nameTags).node,at(backupReminders).node,at(rateOverlay).node],[node.querySelector('#odd-general-name-tags-row'),node.querySelector('#odd-general-backup-reminders-row'),node.querySelector('#odd-general-fps-overlay-row')]);
 assert.ok(at(nameTags).node.classList.contains('nd-check'));
 assert.ok(at(ODDBALLZ_GENERAL_PORT_CONTROLS.speed).node.classList.contains('nd-scrollbar'));
 assert.equal(at(ODDBALLZ_GENERAL_PORT_CONTROLS.speedValue).node,node.querySelector('#odd-general-speed-value'));
 const {opacityGroup,opacity,opacityValue,opacityReset}=ODDBALLZ_GENERAL_PORT_CONTROLS;
 assert.equal(at(opacityGroup).node.children[1].textContent,'Creature Opacity (Reframed)');
 assert.ok(at(opacity).node.classList.contains('nd-scrollbar'));
 assert.equal(at(opacityValue).node,node.querySelector('#odd-general-opacity-value'));
 assert.equal(at(opacityReset).node,node.querySelector('#odd-general-opacity-reset'));
});

test('Photo 614 is laid out as Petz 5\'s Petz Photo dialog, from the layout both games share: no Save, Cancel, Help or Auto Save Photos, and the port\'s boxes and Gallery once the page has made them',()=>{
 const {doc,dialog,element}=page(),node=dialog('odd-photo-dialog'),plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===614),made=new Map(),places=BROWSER_PHOTO_DIALOG.places;
 // The page has no port control until the camera is bound (photo-page.js adds them): nothing stands in their places.
 node.querySelector=(base=>selector=>selector.startsWith('[data-photo-control')?made.get(selector)??null:base(selector))(node.querySelector);
 assert.equal(redressOddballzDialog(doc,614),null,'a dialog that was not dressed is left as it is');
 // Take Another Photo (Reshoot's control), Take Next Oddballz Photo, Take All Oddballz Photo, Postcards, the line, the photo and the camera picture.
 const before=layoutOddballzDialog(doc,plan);assert.deepEqual(before.controls.map(c=>c.id),[10009,1053,1054,1267,10008,10007,1310]);
 // The window is as large as Petz 5's (375 by 191 units), with dialog 614's own caption, styles and font.
 assert.deepEqual([node.style.width,node.style.height],[before.units.x(375)+6+'px',before.units.y(191)+25+'px']);
 assert.deepEqual([plan.template.width,plan.template.height],[BROWSER_PHOTO_DIALOG.width,BROWSER_PHOTO_DIALOG.height]);
 {const original=oddballzDialogTemplate(614);assert.deepEqual([plan.template.title,plan.template.style,plan.template.font,plan.template.x,plan.template.y],[original.title,original.style,original.font,original.x,original.y]);}
 const box=()=>element('label'),gallery=element('button'),ported={background:box(),toys:box(),transparent:box(),nameTags:box(),gallery};
 for(const [name,made_] of Object.entries(ported))made.set(`[data-photo-control="${name}"]`,made_);
 const after=redressOddballzDialog(doc,614),at=id=>after.controls.find(c=>c.id===id),u=after.units;
 assert.equal(after.title,before.title);assert.equal(node.children.filter(child=>child===before.title).length,1);
 // The keyboard's order: the four buttons, the two rows of boxes, Gallery. Every control is the page's own element.
 assert.deepEqual(after.controls.map(c=>c.id),[10009,1053,1054,1267,1055,10063,1051,65535,2,10008,10007,1310]);
 assert.ok(after.controls.every(c=>c.adopted));
 // Each stands at its place in the shared layout, which is where Petz 5's dialog has it.
 const placed=node=>[node.style.left,node.style.top,node.style.width,node.style.height],units=([x,y,width,height])=>[u.x(x)+'px',u.y(y)+'px',u.x(width)+'px',u.y(height)+'px'];
 const names=['take','next','all','postcards','background','toys','transparent','nameTags','gallery','note','photo','camera'];
 names.forEach((name,index)=>assert.deepEqual(placed(after.controls[index].node),units(places[name]),name));
 assert.deepEqual(Object.keys(places).sort(),[...names].sort(),'no place of the shared layout is left unused');
 for(const [index,selector] of [[1,'#odd-photo-next'],[2,'#odd-photo-all'],[3,'#odd-photo-postcards'],[9,'#odd-photo-message'],[10,'#odd-photo-preview'],[11,'#odd-photo-camera']])assert.equal(after.controls[index].node,node.querySelector(selector),selector);
 for(const index of [0,1,2,3])assert.ok(after.controls[index].node.classList.contains('nd-push'));
 assert.equal(at(2).node,gallery);assert.ok(gallery.classList.contains('nd-push'));
 for(const [index,name] of [[4,'background'],[5,'toys'],[6,'transparent'],[7,'nameTags']]){const c=after.controls[index];assert.equal(c.node,ported[name],name);assert.ok(c.node.classList.contains('nd-check'),name);assert.equal(c.focus,c.node.querySelector('input,select,textarea'),name);}
 // The photo and the camera picture are shown whole inside their frames.
 for(const id of [10007,1310])assert.equal(at(id).node.style.objectFit,'contain',String(id));
 assert.ok(oddballzDialogTemplate(614).controls.some(c=>c.id===10&&c.title==='Help'),'the transcribed template keeps Help');
 assert.equal(after.defaultId,10009);assert.equal(at(10009).node,node.querySelector('#odd-photo-reshoot'));
 // General Options has no Auto Save Photos box either; the transcribed templates still have both.
 const general=page();general.dialog('odd-general-dialog');
 assert.equal(layoutOddballzDialog(general.doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===613)).controls.some(c=>c.id===10063),false);
 for(const id of [613,614])assert.ok(oddballzDialogTemplate(id).controls.some(c=>c.id===10063),'template '+id);
});

test('on a phone the Photo dialog is one column arranged by the code that arranges Petz 5\'s: 44-pixel rows inside the screen, none over another; a wide window has the layout back',()=>{
 // One definition for both games: Petz 5's phone layout and Oddballz's dialog call the same arranger.
 const mobile=readFileSync(new URL('web/shared/browser-mobile-layout.js',root),'utf8'),own=readFileSync(new URL('web/oddballz/classic-dialogs.js',root),'utf8');
 assert.match(mobile,/function photoDialog\([^)]*\)\{[^]*?browserPhotoPhoneColumn\(style,panelWidth,/);assert.match(own,/browserPhotoPhoneColumn\(style,panel,/);
 assert.equal(mobile.split('export function browserPhotoPhoneColumn(').length,2);
 const {doc,dialog}=page(),node=dialog('odd-photo-dialog'),plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===614),layout=layoutOddballzDialog(doc,plan),view=doc.defaultView;
 const names=['take','next','all','postcards','background','toys','transparent','nameTags','gallery','note','photo','camera'],part=name=>layout.controls[names.indexOf(name)].node;
 const rect=name=>['left','top','width','height'].map(key=>parseFloat(part(name).style[key])),desktop=Object.fromEntries(names.map(name=>[name,rect(name)])),wide=[node.style.width,node.style.height];
 view.innerWidth=390;view.innerHeight=844;layout.fit();
 // The panel: 374 wide (the screen less 16), centred, 16-pixel text; its client area scrolls.
 assert.deepEqual([node.style.width,node.style.left,node.style.top,node.style.fontSize,node.style.scale,layout.client.style.overflowY],['374px','8px','8px','16px','','auto']);
 // The line, the photo's frame at its own size and centred, the buttons two to a row, Background and Toyz side by
 // side, then Transparent, Name tags and Gallery, a row each; the camera picture is left out.
 const photo=desktop.photo;
 assert.deepEqual(rect('note'),[8,8,346,44]);assert.deepEqual(rect('photo'),[8+(346-photo[2])/2,60,photo[2],photo[3]]);
 const y=60+photo[3]+8;
 assert.deepEqual([rect('take'),rect('next'),rect('all'),rect('postcards')],[[8,y,169,44],[185,y,169,44],[8,y+52,169,44],[185,y+52,169,44]]);
 assert.deepEqual([rect('background'),rect('toys'),rect('transparent'),rect('nameTags'),rect('gallery')],[[8,y+104,169,44],[185,y+104,169,44],[8,y+156,346,44],[8,y+208,346,44],[8,y+260,346,44]]);
 assert.equal(part('camera').style.display,'none');assert.equal(node.style.height,y+312+60+'px');
 for(const name of names.filter(name=>name!=='camera')){const [left,,width]=rect(name);assert.ok(left>=0&&left+width<=374-12,name+' inside the panel');assert.equal(part(name).style.fontSize??'16px','16px',name);}
 const shown=names.filter(name=>name!=='camera').map(rect);
 for(const [i,a] of shown.entries())for(const b of shown.slice(i+1))assert.ok(a[0]+a[2]<=b[0]||b[0]+b[2]<=a[0]||a[1]+a[3]<=b[1]||b[1]+b[3]<=a[1],'two rows overlap');
 // A window as wide as the dialog again: every control where the layout had it, the camera picture back.
 view.innerWidth=1280;view.innerHeight=900;layout.fit();
 for(const name of names)assert.deepEqual(rect(name),desktop[name],name);
 assert.deepEqual([node.style.width,node.style.height,part('camera').style.display,part('take').style.fontSize],[...wide,undefined,undefined]);
 // Laid out again on the phone (the page adds the port's controls after the first layout): the same column.
 view.innerWidth=390;const again=redressOddballzDialog(doc,614);assert.deepEqual(['left','top','width','height'].map(key=>parseFloat(again.controls[0].node.style[key])),[8,y,169,44]);
});

test('the Postcards window is laid out from the shared Postcards layout: Petz 5\'s dialog 225 controls, the postcard pixel for pixel',()=>{
 const {doc,dialog}=page(),node=dialog('odd-postcard-dialog'),plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===225),layout=layoutOddballzDialog(doc,plan),u=layout.units,places=BROWSER_POSTCARD_DIALOG.places;
 assert.deepEqual([plan.template.width,plan.template.height,plan.template.style,plan.template.font],[BROWSER_POSTCARD_DIALOG.width,BROWSER_POSTCARD_DIALOG.height,oddballzDialogTemplate(614).style,oddballzDialogTemplate(614).font]);
 assert.deepEqual([node.style.width,node.style.height],[u.x(406)+6+'px',u.y(287)+25+'px']);
 // Dialog 225's ids, in the keyboard's order; Save is the default button, as there.
 assert.deepEqual(layout.controls.map(c=>c.id),[1311,1303,1305,1306,1307,1268,1308,1304,4,3,1314,1315,1316,1317]);
 assert.equal(layout.defaultId,4);assert.ok(layout.controls.every(c=>c.adopted));
 const names=['picture','previous','choice0','choice1','choice2','next','card','browse','save','cancel','up','right','left','down'];
 assert.deepEqual(Object.keys(places).sort(),[...names].sort());
 names.forEach((name,index)=>{const [x,y,width,height]=places[name],s=layout.controls[index].node.style;assert.deepEqual([s.left,s.top,s.width,s.height],[u.x(x)+'px',u.y(y)+'px',u.x(width)+'px',u.y(height)+'px'],name);});
 // The postcard's frame is where Petz 5's WM_INITDIALOG puts it (15, 150) at 432 by 306 pixels, without an edge.
 const card=layout.controls[6].node;assert.deepEqual([card.style.left,card.style.top,card.style.width,card.style.height,card.style.border],['15px','150px','432px','306px',undefined]);
 assert.ok(u.y(places.card[1]+places.card[3])<=u.y(BROWSER_POSTCARD_DIALOG.height),'the postcard is whole inside the window');
 assert.equal(card,node.querySelector('#odd-postcard-card'));assert.equal(card.style.objectFit,'contain');
 for(const index of [2,3,4])assert.ok(layout.controls[index].node.classList.contains('nd-push'));
});

for(const id of [606,613])test('The caption X submits the options form for dialog '+id,()=>{
 const plan=ODDBALLZ_DIALOG_PLANS.find(item=>item.id===id),{doc,dialog}=page(),node=dialog(plan.dialog);
 const layout=layoutOddballzDialog(doc,plan);
 let submits=0;node.querySelector('form').requestSubmit=()=>{submits++;};
 layout.close.dispatchEvent({type:'click'});assert.equal(submits,1);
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

test('General Options fits the visible phone viewport on opening before its window resize event',()=>{
 const {doc,dialog}=page(),node=dialog('odd-general-dialog'),view=doc.defaultView;
 const visual={width:390,height:844,scale:1,addEventListener(){}};
 Object.assign(view,{innerWidth:390,innerHeight:844,visualViewport:visual});
 const layout=layoutOddballzDialog(doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===613));
 assert.equal(Number(node.style.scale),374/layout.outer.width);
 Object.assign(visual,{width:320,height:240});
 node.dispatchEvent({type:'beforetoggle',newState:'open'});
 const scale=Number(node.style.scale);
 assert.equal(scale,224/layout.outer.height);
 assert.ok(parseFloat(node.style.top)+layout.outer.height*scale<=240);
 node.style.left='20px';node.dispatchEvent({type:'beforetoggle',newState:'open'});
 assert.equal(node.style.left,'20px','reopening at the same size keeps the player’s window position');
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
 assert.match(platform,/import \{classicDialogUnits,classicControlLook,classicControlElement,classicControlParts,classicControlRect,classicStaticLook,classicDialogCaption,classicTemplateReflow\} from '\.\.\/shared\/browser-classic-dialog-layout\.js';/);
 for(const name of ['classicDialogUnits(doc,template.font,fail)','classicControlLook(kind,item.style,item.exStyle)','classicControlElement(doc,kind,group,multiline)','classicControlParts(doc,node,box)','classicControlRect(u,kind,item,sunken)','classicStaticLook(node,item.style,sunken)','classicDialogCaption(title,caption,close,frame,','classicTemplateReflow(w.children,height)'])assert.ok(platform.includes(name),name);
 assert.doesNotMatch(oddballz,/from '[^']*\/petz\//);assert.doesNotMatch(shared,/from '[^']*\/(petz|oddballz)\//);
});

test('no dressed dialog keeps a group box whose controls were all left out',()=>{
 const isGroup=item=>item.className.ordinal===128&&(item.style&15)===7;
 const inside=(item,group)=>{const x=item.x+item.width/2,y=item.y+item.height/2;return x>=group.x&&x<group.x+group.width&&y>=group.y&&y<group.y+group.height;};
 let groups=0;
 for(const plan of ODDBALLZ_DIALOG_PLANS.filter(plan=>!plan.paragraphs&&!plan.pages)){
  const {doc,dialog}=page();dialog(plan.dialog);
  const layout=layoutOddballzDialog(doc,plan),shown=new Set(layout.controls.map(c=>c.index)),template=plan.template??oddballzDialogTemplate(plan.id);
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

// The size grip of the template windows (browser-window-resize.js, classicTemplateReflow). drag(layout, dx, dy) presses
// the grip of a laid-out window in the document double and moves the pointer by (dx, dy): the window and the page
// answer their sizes from their styles, the page being 1280 by 900 pixels.
function drag(layout,dx,dy){
 const node=layout.dialog,doc=node.ownerDocument,grip=node.children.at(-1),size=key=>Number.parseFloat(node.style[key])||0;
 Object.defineProperties(node,{offsetWidth:{configurable:true,get:()=>size('width')},offsetHeight:{configurable:true,get:()=>size('height')}});
 node.getBoundingClientRect=()=>({left:size('left'),top:size('top'),right:size('left')+size('width'),bottom:size('top')+size('height'),width:size('width'),height:size('height')});
 node.querySelector=(base=>selector=>selector.startsWith('[data-window-')?null:base(selector))(node.querySelector);
 Object.assign(doc.documentElement,{offsetWidth:1280,getBoundingClientRect:()=>({left:0,top:0,right:1280,bottom:900,width:1280,height:900})});
 grip.setPointerCapture=()=>{};
 const event=(type,more={})=>({type,button:0,isPrimary:true,pointerId:1,clientX:0,clientY:0,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...more});
 for(const e of [event('pointerdown'),event('pointermove',{clientX:dx,clientY:dy}),event('pointerup')])grip.dispatchEvent(e);
}
const tops=(layout,ids)=>ids.map(id=>layout.controls.find(c=>c.id===id).node.style.top);
const heights=(layout,ids)=>ids.map(id=>layout.controls.find(c=>c.id===id).node.style.height);
const lower=(list,by)=>list.map(value=>Number.parseFloat(value)+by+'px');

test('every planned window but the message has the size grip, made anew with each layout',()=>{
 for(const plan of ODDBALLZ_DIALOG_PLANS){
  const {doc,dialog}=page(),node=dialog(plan.dialog);layoutOddballzDialog(doc,plan);
  const grips=node.children.filter(child=>child.dataset.windowGrip==='true');
  assert.equal(grips.length,plan.id===618?0:1,'dialog '+plan.id);
  if(grips.length)assert.deepEqual([node.children.at(-1),grips[0].className,grips[0].attributes['aria-hidden']],[grips[0],'nd-grip','true'],'dialog '+plan.id);
 }
 assert.equal(ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===618).resizable,false,'Demo Egg Only is a message');
 // Laid out again (the next page of the walkthrough, the Photo dialog's boxes): one grip, a new one.
 const {doc,dialog}=page(),node=dialog('egg-name-dialog'),plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===616);
 layoutOddballzDialog(doc,plan);const first=node.children.at(-1);layoutOddballzDialog(doc,plan);
 assert.equal(node.children.filter(child=>child.dataset.windowGrip==='true').length,1);assert.notEqual(node.children.at(-1),first);
});

test('General Options 613 and Toy Options 606 grow with their buttons at the bottom edge and everything else in place',()=>{
 const general=page(),node=general.dialog('odd-general-dialog',{get '#odd-general-background'(){return [node.querySelector('#odd-general-background')];}});
 const options=layoutOddballzDialog(general.doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===613)),buttons=[1,2,10],kept=[10056,14,10059,10058,10060,10061,10062,100,101,10054,...Object.values(ODDBALLZ_GENERAL_PORT_CONTROLS)];
 const before={buttons:tops(options,buttons),left:buttons.map(id=>options.controls.find(c=>c.id===id).node.style.left),kept:tops(options,kept),size:[node.style.width,node.style.height]};
 drag(options,40,30);
 const [width,height]=before.size.map(value=>Number.parseFloat(value));assert.deepEqual([node.style.width,node.style.height],[width+40+'px',height+30+'px']);
 // The column of OK, Cancel and Help moves down with the bottom edge and keeps its place across; nothing else moves.
 assert.deepEqual(tops(options,buttons),lower(before.buttons,30));assert.deepEqual(buttons.map(id=>options.controls.find(c=>c.id===id).node.style.left),before.left);
 assert.deepEqual(tops(options,kept),before.kept);
 drag(options,-40,-30);assert.deepEqual(tops(options,buttons),before.buttons);assert.deepEqual([node.style.width,node.style.height],before.size);
 // Toy Options: the four buttons in its bottom right corner move together; the left column (Gravitron down to the
 // bottom) and the groups above the buttons stay.
 const toys=page();toys.dialog('oddballz-toy-dialog');
 const layout=layoutOddballzDialog(toys.doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===606)),moved=[1,2,10024,10],still=[102,2005,2004,103,105,2008];
 const was={moved:tops(layout,moved),still:tops(layout,still)};
 drag(layout,0,50);assert.deepEqual(tops(layout,moved),lower(was.moved,50));assert.deepEqual(tops(layout,still),was.still);
});

test('Egg Info 602, About 611 and Postcards 225: the panes take the added height and what stands below them moves',()=>{
 // Egg Info: the notes (a multiline edit) and the description (the page's scrolling text, a pane by its plan) side by side.
 const info=page();info.dialog('egg-info-dialog');
 const egg=layoutOddballzDialog(info.doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===602)),panes=[10019,10012],rows=[10011,1,10020,2,10],still=[10014,10000];
 assert.equal(egg.controls.find(c=>c.id===10012).grow,true);
 const was={panes:heights(egg,panes),paneTops:tops(egg,panes),rows:tops(egg,rows),still:tops(egg,still)};
 drag(egg,0,30);
 assert.deepEqual(heights(egg,panes),lower(was.panes,30));assert.deepEqual(tops(egg,panes),was.paneTops);
 assert.deepEqual(tops(egg,rows),lower(was.rows,30));assert.deepEqual(tops(egg,still),was.still);
 // About: the credits list grows; the web site, version and copyright lines and OK below it move.
 const about=page();about.dialog('oddballz-about-dialog');
 const box=layoutOddballzDialog(about.doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===611)),under=box.controls.filter(c=>c.id!==10023&&c.node.style.display!=='none');
 const list=box.controls.find(c=>c.id===10023).node,before=[list.style.top,list.style.height,under.map(c=>c.node.style.top)];
 drag(box,20,45);
 assert.deepEqual([list.style.top,list.style.height,under.map(c=>c.node.style.top)],[before[0],Number.parseFloat(before[1])+45+'px',lower(before[2],45)]);
 assert.deepEqual(under.map(c=>c.id),[1,65535,65535,65535],'OK and the three lines');
 // Postcards: the right column (Browse, Save, Cancel and the four arrows) stays at the bottom edge; the row of choices
 // and its arrows above the postcard, and the postcard, keep their places.
 const cards=page();cards.dialog('odd-postcard-dialog');
 const postcards=layoutOddballzDialog(cards.doc,ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===225)),column=[1304,4,3,1314,1315,1316,1317],above=[1303,1305,1306,1307,1268,1308,1311];
 const kept={column:tops(postcards,column),above:tops(postcards,above)};
 drag(postcards,0,25);assert.deepEqual(tops(postcards,column),lower(kept.column,25));assert.deepEqual(tops(postcards,above),kept.above);
});

test('the reflow: a button in a group box stays, controls beside the bottom row stay, what stands below a pane moves with the bottom edge',()=>{
 const c=(id,kind,style,[x,y,width,height],display='')=>({id,item:{className:{ordinal:kind},style},node:{style:{display}},local:{x,y,width,height}});
 // A group box with a button inside it (General Options' Reset), a check box beside the bottom row, OK and Cancel, and a
 // hidden Static below the client area under OK.
 const group=c(1,128,0x50000007,[4,280,170,40]),reset=c(2,128,0x50010000,[8,290,40,20]),ok=c(3,128,0x50010001,[200,330,70,24]),cancel=c(4,128,0x50010000,[280,330,70,24]),
  box=c(5,128,0x50010003,[8,330,150,16]),hidden=c(6,130,0x40000007,[200,370,70,20],'none');
 const plain=classicTemplateReflow([group,reset,ok,cancel,box,hidden],360);
 assert.deepEqual([plain.bottom.map(x=>x.id),plain.grow],[[3,4,6],[]]);
 // A list at the top left with a check box under it and a button under that: the list grows and both below it move;
 // the button row at the right moves too. A row with something staying below it stays (a button above the list).
 const list=c(7,131,0x50a00001,[8,40,200,100]),under=c(8,128,0x50010003,[8,150,150,16]),more=c(9,128,0x50010000,[8,170,60,24]),side=c(10,128,0x50010000,[300,200,70,24]),above=c(11,128,0x50010000,[8,8,60,24]);
 const panes=classicTemplateReflow([above,list,under,more,side],230);
 assert.deepEqual([panes.bottom.map(x=>x.id),panes.grow.map(x=>x.id)],[[8,9,10],[7]]);
 // A multiline edit is a pane; a single-line edit is not.
 assert.deepEqual(classicTemplateReflow([c(12,129,0x50a01804,[8,8,200,100]),c(13,129,0x50810000,[220,8,100,20])],200).grow.map(x=>x.id),[12]);
});
