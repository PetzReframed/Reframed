// Oddballz's dialogs as classic Windows dialogs, by the dialog layout Petz 5
// shares (web/shared/browser-classic-dialog-layout.js). Every dialog with an
// original resource is laid out from its template (dialog-templates.js): the
// page's own elements (index.html) are the template's controls, each at its
// rectangle in dialog units, so the binders in app.js and what OK, Cancel and
// every control do are unchanged. A plan names, for one dialog, the page element
// of each template control: by control id (controls), by position in the
// template for the anonymous Statics (at), the wrapper a created group box
// belongs to (parents: it hides with that wrapper), rectangles that differ
// (rects), elements that keep their own size (natural), wrappers that make no
// box (flat) and port additions with a place in dialog units (extras).
// A template control with no page element is created as the template gives it:
// Statics and group boxes with their text, anything else disabled. A named element
// the page lacks is left out, as before. A group box whose controls are all left out is left out with them, and
// what stands below it in its column moves up into its place (withoutEmptyGroups).
// Port additions without a resource (the Help
// reader, the Cleanup Playpen question, the camera notice) are classic windows
// with their content in page order (classicFlowDialog).
import {layoutClassicDialog,classicFlowDialog} from '../shared/browser-classic-dialog-layout.js';
import {oddballzDialogTemplate} from './dialog-templates.js';

const toyRow=n=>({[2000+n]:`input[type=range][data-option="${100+n}"]`,[3000+n]:`#toy-label-${100+n}`,[1000+n]:`#toy-number-${100+n}`});
export const ODDBALLZ_DIALOG_PLANS=Object.freeze([
 // Auto Save Photos (10063) is not shown: every photo is kept as it is taken (photo-page.js), as in Petz 5.
 // Play Sound Effects (10064) is not shown either: it is in Sound Options (app.js bindOddballzSoundOptions). Their
 // group boxes, Camera Options (104) and Sound Effects (102), go with them (withoutEmptyGroups).
 // Display Logo in Fullscreen Mode (10053) is not shown, and its group System Options (103) goes with it: the box
 // belongs to the original's Fullscreen mode, where the playpen's window is gone and the Oddballz roam the desktop
 // with the logo in a corner. The page's full screen (the Shelf's window-size button, the menu bar's icon) is the
 // same playpen filling the screen, so the box has nothing to switch.
 {id:613,dialog:'odd-general-dialog',heading:'#odd-general-title',client:'form',
  controls:{1:'button[type=submit]',2:'#odd-general-cancel',10:'#odd-general-help',10056:'#odd-general-grub-row',10059:'#odd-general-popup-row',14:'#odd-general-feed-row',10058:'#odd-general-tips-row',10064:false,10063:false,10053:false,10060:'#odd-background-range',10062:'#odd-background-name',10061:'#odd-background-preview'},
  parents:{10054:'#odd-general-background'},flat:['#odd-general-background','form>div']},
 {id:606,dialog:'oddballz-toy-dialog',heading:'#oddballz-toy-title',client:'form',
  controls:{1:'button[type=submit]',2:'#toy-cancel',10:'#toy-help',10024:'#toy-defaults',10071:false,...toyRow(1),...toyRow(2),...toyRow(3),...toyRow(4),...toyRow(6),
   2007:false,3007:false,2008:'#toy-follow',3008:'label[for=toy-follow]',2000:'label:has([data-option="100"])',2005:'label:has([data-option="105"])'},
  parents:{100:'#toy-transformer',101:'#toy-seismo',102:'#toy-gravitron',103:'#toy-atomic',105:'#toy-robo-pogo'},flat:['fieldset','.toy-number','.toy-actions'],
  // The Pop Box's controls (Song Length 2007 with its label 3007, Choose Tunes 10071) are not shown: they are in the
  // box's own panel, which a click on the box opens (pop-box-jukebox.js; owner, 2026-11-22). Their group box (104)
  // goes with them and Robo Pogo's group moves up into its place (withoutEmptyGroups); the four buttons stay at the
  // bottom of the dialog, where a dialog has them (stay), and the dialog keeps its size.
  stay:[1,2,10024,10]},
 // Dialog 602: the description is drawn in the black frame 10012 and scrolled by the bar 10013 beside it; the page's
 // scrolling text has both rectangles. The illustration, the generated portrait and the failure note share frame 10000.
 {id:602,dialog:'egg-info-dialog',heading:'#egg-info-title',client:'form',
  controls:{1:'#egg-info-ok',2:'#egg-info-cancel',10:'#egg-info-help',10019:'#egg-info-notes',10000:'#egg-info-art',10020:'#egg-info-next',10011:'#egg-info-prev',10012:'#egg-info-description',10013:false,
   10016:'[data-i18n="oddballz.eggInfo.breed"]',10018:'[data-i18n="oddballz.eggInfo.name"]',10014:'#egg-info-name',10017:'[data-i18n="oddballz.eggInfo.age"]',10015:'#egg-info-age',10006:'#egg-info-breed'},
  at:{10:'[data-i18n="oddballz.eggInfo.notes"]'},rects:{10012:{x:4,y:149,width:108,height:74}},
  flat:['#egg-info-fields','#egg-info-identity','#egg-info-identity>*','.egg-info-text','.egg-info-text>label','.egg-info-actions'],
  extras:[{node:'#egg-info-portrait',x:71,y:8,width:118,height:108},{node:'#egg-info-art-error',x:71,y:8,width:118,height:108},{node:'#egg-info-status',x:4,y:8,width:62,height:108}]},
 {id:611,dialog:'oddballz-about-dialog',heading:'#oddballz-about-title',
  controls:{1:'#oddballz-about-ok',10023:'#oddballz-about-credits'},at:{2:'p[data-i18n="oddballz.about.site"]',4:'p[data-i18n="oddballz.about.version"]',5:'p:not([id]):not([data-i18n])'},
  extras:[{node:'#oddballz-about-status',x:9,y:12,width:230,height:12}]},
 // Dialog 615: the breed name is Static 10006 and the egg's picture is drawn inside the frame 10002 (app.js).
 {id:615,dialog:'new-egg-dialog',heading:'#new-egg-title',controls:{1:'#new-egg-ok',10:'#new-egg-help',10006:'#new-egg-breed',10002:'#new-egg-picture'},
  at:{2:'#new-egg-congratulations',3:'#new-egg-detected',4:'#new-egg-happy',5:'#new-egg-breed-label'},flat:['p:not([id])']},
 {id:616,dialog:'egg-name-dialog',heading:'#egg-name-title',client:'form',
  controls:{10014:'#egg-name-input',1:'#egg-name-ok',2:'#egg-name-cancel',10:'#egg-name-help',10003:'#egg-name-prompt',10004:'#egg-name-later',10005:'#egg-name-info'},
  extras:[{node:'#egg-name-status',x:22,y:84,width:205,height:9}]},
 // Dialog 614 as Petz 5 shows its Petz Photo dialog (every photo is kept as it is taken: photo-page.js): Save (1) and
 // Help (10; owner, 2026-11-21) are not shown, and the port's Gallery button and Background, Toyz and Transparent
 // boxes (Petz 5's controls, which photo-page.js adds once the camera is bound; redressOddballzDialog then lays the
 // dialog out again) are at Cancel's (2) place and in the row of Auto Save Photos (10063, whose control Toyz is; the
 // places are photo-page.js's ODDBALLZ_PHOTO_PLACES). Until they exist, and on a page without a camera, none is
 // shown. The close box closes.
 {id:614,dialog:'odd-photo-dialog',heading:'#odd-photo-title',
  controls:{10009:'#odd-photo-reshoot',1:false,2:'[data-photo-control="gallery"]',10:false,10063:'[data-photo-control="toys"]',10008:'#odd-photo-message',10007:'#odd-photo-preview'},flat:['.photo-actions'],
  rects:{10063:{x:92,y:194,width:40,height:12}},
  extras:[{node:'[data-photo-control="background"]',x:27,y:194,width:60,height:12},{node:'[data-photo-control="transparent"]',x:137,y:194,width:68,height:12}]},
 {id:618,dialog:'demo-egg-dialog',heading:'#demo-egg-title',controls:{1:'#demo-egg-ok',10:'#demo-egg-help'},at:{2:'#demo-egg-message'}},
 // How To Order (the startup program's dialog 2005, opened from the Help menu): app.js writes one paragraph for each
 // text Static, from the top down; each takes its Static's rectangle when they arrive.
 {id:2005,dialog:'oddballz-order-dialog',heading:'#oddballz-order-title',controls:{1:'#oddballz-order-ok'},paragraphs:'#oddballz-order-text',flat:['#oddballz-order-text'],
  extras:[{node:'p[data-i18n="oddballz.order.archive"]',x:6,y:21,width:209,height:9},{node:'#oddballz-order-status',x:13,y:33,width:194,height:32}]},
 // The startup walkthrough (pages 2001 to 2005 in one window): app.js writes the page's texts and pictures into the
 // body and names the page in data-page; each text takes the rectangle of the Static with that text and each picture
 // the place of its bitmap Static, at the bitmap's own size.
 {id:2001,dialog:'oddballz-startup-dialog',heading:'#oddballz-startup-title',pages:'#oddballz-startup-body',
  controls:{10020:'#oddballz-startup-next',10011:'#oddballz-startup-prev',1:'#oddballz-startup-done',10021:'#oddballz-startup-done',10:'#oddballz-startup-help',2005:'#oddballz-startup-order'},
  flat:['#oddballz-startup-body','.startup-actions'],
  extras:[{node:'#oddballz-startup-status',x:8,y:3,width:300,height:9},{node:'.startup-order-note',x:6,y:21,width:209,height:9}]},
]);
export const ODDBALLZ_FLOW_DIALOGS=Object.freeze([
 {dialog:'oddballz-help-dialog',heading:'#oddballz-help-title',buttons:['#oddballz-help-close','#oddballz-help-popup-close'],combos:['#oddballz-help-topic'],panes:['#oddballz-help-article'],width:608},
 {dialog:'oddballz-cleanup-dialog',heading:'#oddballz-cleanup-title',buttons:['#oddballz-cleanup-cancel','#oddballz-cleanup-yes']},
 {dialog:'odd-camera-notice',heading:'#odd-camera-notice-title',buttons:['#odd-camera-notice-ok']},
]);

// The page's style sheet may give a dialog its own colours and limits; the classic window's are fixed.
const CLASSIC={background:'#d4d0c8',color:'#000',border:'0',borderRadius:'0'};
// The texts and pictures app.js wrote for the shown page, each matched once to the template control it came from.
function pageContent(dialog,plan,template){
 const holder=dialog.querySelector(plan.paragraphs??plan.pages),found=new Map(),texts=[...holder.querySelectorAll('p')],pictures=[...holder.querySelectorAll('img')];
 const statics=template.controls.map((item,index)=>({item,index})).filter(({item})=>item.className.ordinal===130&&item.title);
 if(plan.paragraphs)[...statics].sort((a,b)=>a.item.y-b.item.y).forEach(({index},i)=>found.set(index,texts[i]?{node:texts[i]}:false));
 else{
  // Bitmap Statics 6000 to 6009 name a picture; on the Catz and Dogz page the left one is Dogz (app.js gives it that name).
  const art=statics.filter(({item})=>item.id>=6000&&item.id<6010).sort((a,b)=>a.item.x-b.item.x),ordered=pictures.length===2?[...pictures].sort((a,b)=>(b.alt==='Dogz')-(a.alt==='Dogz')):pictures;
  art.forEach(({index},i)=>found.set(index,ordered[i]?{node:ordered[i],size:false}:false));
  for(const {item,index} of statics){if(found.has(index))continue;const at=texts.findIndex(p=>p.textContent===item.title);found.set(index,at<0?false:{node:texts.splice(at,1)[0]});}
 }
 return found;
}
// The template as the dialog is dressed, after its left-out controls are known (given: adopt's answer for each
// control, false for one left out). A group box (button style 7) that had controls inside its rectangle and has
// none left is left out too. Every control below it that shares its columns then moves up by what the first of them
// that is shown needs to stand at the group's top, and the dialog is as much lower as its lowest shown control
// came up (the margin under it is kept). The transcribed template itself is not changed. stay: ids of controls that
// keep their place (a dialog's buttons at its bottom). A combo box counts as high as it stands closed (14 units):
// its template height is the open list's, which reaches below the dialog's last control.
function withoutEmptyGroups(template,given,stay=[]){
 const isGroup=item=>item.className.ordinal===128&&(item.style&15)===7,controls=template.controls.map(item=>({...item})),out=given.map(answer=>answer===false);
 const inside=(item,group)=>{const x=item.x+item.width/2,y=item.y+item.height/2;return x>=group.x&&x<group.x+group.width&&y>=group.y&&y<group.y+group.height;};
 let changed=false;
 // From the bottom up, so a group is judged and moved before the ones above it move it.
 for(const at of controls.map((_,i)=>i).filter(i=>isGroup(controls[i])&&!out[i]).sort((a,b)=>controls[b].y-controls[a].y)){
  const group=controls[at],members=controls.map((_,i)=>i).filter(i=>i!==at&&!isGroup(controls[i])&&inside(controls[i],group));
  if(!members.length||members.some(i=>!out[i]))continue;
  out[at]=true;changed=true;
  const below=controls.map((_,i)=>i).filter(i=>!stay.includes(controls[i].id)&&controls[i].y>=group.y+group.height&&controls[i].x<group.x+group.width&&controls[i].x+controls[i].width>group.x),shown=below.filter(i=>!out[i]);
  if(!shown.length)continue;
  const rise=Math.min(...shown.map(i=>controls[i].y))-group.y;
  for(const i of below)controls[i].y-=rise;
 }
 if(!changed)return{template,out};
 const bottom=list=>Math.max(...list.map(item=>item.y+(item.className.ordinal===133?14:item.height))),left=controls.filter((_,i)=>!out[i]);
 return{template:{...template,controls,height:left.length?Math.min(template.height,bottom(left)+template.height-bottom(template.controls)):template.height},out};
}
// template: a template made by the caller instead of the transcribed one (the Welcome page, welcome-page.js).
export function layoutOddballzDialog(doc,plan,{closeLabel='Close window',page=plan.id,template:made=null}={}){
 const dialog=doc.getElementById(plan.dialog);if(!dialog)return null;
 const find=selector=>dialog.querySelector(selector),original=made??oddballzDialogTemplate(page),content=plan.paragraphs||plan.pages?pageContent(dialog,plan,original):null;
 const answer=(item,index)=>{
  if(content?.has(index))return content.get(index);
  const named=plan.at?.[index]??(item.id===65535?undefined:plan.controls?.[item.id]);
  if(named===false)return false;
  if(named===undefined){const parent=plan.parents?.[item.id];return parent?{parent:find(parent)??undefined}:null;}
  const node=find(named);if(!node)return false;
  const inner=node.tagName==='LABEL'?node.querySelector('input,select,textarea'):null,rows=item.className.ordinal===131&&node.tagName!=='PRE';
  return{node,rect:plan.rects?.[item.id],focus:rows?()=>node.querySelector('input:not(:disabled)'):inner??node};
 };
 const given=original.controls.map(answer),{template,out}=withoutEmptyGroups(original,given,plan.stay),adopt=(item,index)=>out[index]?false:given[index];
 const extras=(plan.extras??[]).map(extra=>({...extra,node:find(extra.node)})).filter(extra=>extra.node),flat=(plan.flat??[]).flatMap(selector=>[...dialog.querySelectorAll(selector)]);
 const stage=doc.getElementById('oddballz-stage'),first=!dialog.dataset.nativeDialogId;
 const layout=layoutClassicDialog(dialog,template,{id:page,heading:find(plan.heading),client:plan.client?find(plan.client):null,adopt,extras,flat,closeLabel,anchor:stage?()=>stage.getBoundingClientRect():null});
 if(first)Object.assign(dialog.style,CLASSIC,{padding:'0',maxWidth:'none',maxHeight:'none',overflow:'hidden',colorScheme:'light'});
 const control=id=>layout.controls.find(c=>c.id===id&&c.adopted);
 if(plan.id===613){
  // 11b8:6651 paints the chosen background inside the gray frame 10061: a white fill two pixels in and the picture
  // centred there, unscaled (background-options.js draws it in the canvas's own pixels). The canvas takes the
  // control's real size and the frame is drawn over its edge, as the Static draws it.
  const preview=control(10061);
  if(preview){const {node,local}=preview;if(node.width!==local.width)node.width=local.width;if(node.height!==local.height)node.height=local.height;Object.assign(node.style,{border:'0',outline:'1px solid #808080',outlineOffset:'-1px'});}
 }
 if(plan.id===615){
  // 11b8:70b0 copies the egg's picture unscaled into the frame, two pixels in: the canvas takes the control's size.
  const picture=control(10002);
  if(picture){const {node,local}=picture;if(node.width!==local.width)node.width=local.width;if(node.height!==local.height)node.height=local.height;Object.assign(node.style,{border:'0',outline:'1px solid #000',outlineOffset:'-1px'});}
 }
 if(plan.id===602){
  const text=control(10012)?.node,portrait=find('#egg-info-portrait');
  if(text){text.classList.add('nd-scroll');Object.assign(text.style,{pointerEvents:'',overflowY:'auto',padding:'2px'});}
  if(portrait)portrait.style.border='1px solid #000';
 }
 if(plan.id===614){
  const photo=control(10007)?.node;if(photo)Object.assign(photo.style,{maxWidth:'none',maxHeight:'none',objectFit:'contain'});
  // The two boxes without a template control look as the one that has it (Toyz).
  for(const {node} of extras)node.classList.add('nd-check');
 }
 return layout;
}
// Lays one dressed dialog out again after the page gave it more controls (the Photo dialog's boxes and Gallery). A
// dialog that was not dressed is left as it is.
export function redressOddballzDialog(doc,id){
 const plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===id);
 if(!doc.getElementById?.(plan.dialog)?.dataset?.nativeDialogId)return null;
 try{return layoutOddballzDialog(doc,plan);}catch(error){globalThis.console?.warn('Oddballz dialog '+id+' keeps its layout.',error);return null;}
}
// Dresses every dialog of the page once. A page without constructed style sheets (a test double) is left as it is.
export function dressOddballzDialogs(doc,t=key=>key){
 const view=doc?.defaultView;if(!view?.CSSStyleSheet||!doc.adoptedStyleSheets||typeof doc.getElementById!=='function')return[];
 const translated=t('dialog.closeWindow'),closeLabel=translated&&translated!=='dialog.closeWindow'?translated:'Close window',done=[];
 const attempt=(name,work)=>{try{const result=work();if(result)done.push(result);}catch(error){globalThis.console?.warn('Oddballz dialog '+name+' keeps its plain layout.',error);}};
 for(const plan of ODDBALLZ_DIALOG_PLANS)attempt(plan.id,()=>{
  const layout=layoutOddballzDialog(doc,plan,{closeLabel});if(!layout)return null;
  const filled=plan.paragraphs??plan.pages,holder=filled?layout.dialog.querySelector(filled):null;
  // app.js fills these after the dialog opens: lay the arrived page out in the same window.
  if(holder&&view.MutationObserver)new view.MutationObserver(()=>attempt(plan.id,()=>{
   const page=plan.pages?Number(holder.dataset.page):plan.id;if(!page)return null;
   if(plan.pages)for(const group of holder.children)group.classList.add('nd-flat');
   layoutOddballzDialog(doc,plan,{closeLabel,page});return null;
  })).observe(holder,{childList:true,attributes:true,attributeFilter:['data-page']});
  return layout;
 });
 for(const plan of ODDBALLZ_FLOW_DIALOGS)attempt(plan.dialog,()=>{
  const dialog=doc.getElementById(plan.dialog);if(!dialog)return null;
  const all=list=>(list??[]).map(selector=>dialog.querySelector(selector)).filter(Boolean),heading=dialog.querySelector(plan.heading);
  const flow=classicFlowDialog(dialog,{heading,closeLabel,buttons:all(plan.buttons),combos:all(plan.combos),panes:all(plan.panes),width:plan.width});
  Object.assign(dialog.style,CLASSIC,{overflow:'hidden'});return flow;
 });
 return done;
}
