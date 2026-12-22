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
// Every planned window has the port windows' size grip (browser-window-resize.js), laid out by the rule both games
// share (browser-classic-dialog-layout.js classicTemplateReflow): its bottom buttons stay at the bottom edge and its
// list boxes and multiline edits take the added height, with the controls the plan names as panes (grow, a scrolling
// text the template only frames). A message (a sentence with OK) keeps its size (resizable: false), as a Windows
// message box does.
// A template control with no page element is created as the template gives it:
// Statics and group boxes with their text, anything else disabled. A named element
// the page lacks is left out, as before. A group box whose controls are all left out is left out with them, and
// what stands below it in its column moves up into its place (withoutEmptyGroups).
// Port additions without a resource (the Cleanup Playpen question, the camera
// notice) are classic windows with their content in page order (classicFlowDialog).
import {layoutClassicDialog,classicFlowDialog} from '../shared/browser-classic-dialog-layout.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {oddballzDialogTemplate} from './dialog-templates.js';
import {BROWSER_PHOTO_DIALOG} from '../shared/browser-photo-options.js';
import {BROWSER_POSTCARD_DIALOG} from '../shared/browser-postcards.js';
import {browserPhotoPhoneColumn,browserPhotoPhoneWidth} from '../shared/browser-mobile-layout.js';

// The Photo dialog on a phone (the same phone layout as Petz 5's): in a browser window too narrow for
// the dialog at its own size it is one column, arranged by the code that arranges Petz 5's Petz Photo dialog there
// (shared/browser-mobile-layout.js browserPhotoPhoneColumn): the line, the photo's frame, the four buttons two to a
// row, Background and Toyz side by side, Transparent, Name tags and Gallery, each a 44-pixel target with 16-pixel
// text, the camera picture left out, the client area scrolled when the column is longer than the window. The panel
// stands under the menu bar, centred. One arranger for each dialog: it remembers what it changed and puts it back
// before each fit, so a window made wide again has the dialog as the layout left it.
const photoPhones=new WeakMap();
function photoPhone(dialog){
 if(photoPhones.has(dialog))return photoPhones.get(dialog);
 const kept=new Map(),style=(node,values)=>{let was=kept.get(node);if(!was)kept.set(node,was={});for(const [key,value] of Object.entries(values)){if(!(key in was))was[key]=node.style[key];node.style[key]=value;}};
 const arrange=(width,height,outer,client)=>{
  for(const [node,was] of kept)Object.assign(node.style,was);
  kept.clear();
  const find=selector=>dialog.querySelector(selector),photo=find('#odd-photo-preview');
  if(width-16>=outer.width||!photo)return false;
  const panel=browserPhotoPhoneWidth(width),port=name=>find(`[data-photo-control="${name}"]`),bar=dialog.ownerDocument.getElementById('oddballz-menubar')?.getBoundingClientRect?.(),top=(bar?.height>0?bar.bottom:0)+8;
  const needed=browserPhotoPhoneColumn(style,panel,{client,caption:find('.nd-caption'),close:find('.nd-close'),note:find('#odd-photo-message'),icon:find('#odd-photo-camera'),
   picture:{width:parseFloat(photo.style.width)||0,height:parseFloat(photo.style.height)||0,place(left,y){style(photo,{left:left+'px',top:y+'px'});}},
   buttons:['reshoot','next','all','postcards'].map(name=>find('#odd-photo-'+name)),background:port('background'),toys:port('toys'),transparent:port('transparent'),nameTags:port('nameTags'),gallery:port('gallery')});
  style(dialog,{position:'fixed',margin:'0',right:'auto',bottom:'auto',zIndex:'2',scale:'',left:Math.round((width-panel)/2)+'px',top:top+'px',width:panel+'px',height:Math.min(needed,Math.max(80,height-top-8))+'px',fontSize:'16px',lineHeight:'20px'});
  return true;
 };
 photoPhones.set(dialog,arrange);return arrange;
}

// The Photo dialog's controls, in the order of the keyboard: id, class, style, the control's place in the layout both
// games share (BROWSER_PHOTO_DIALOG.places) and the page's element. The ids are dialog 614's own where it has the
// control (Reshoot 10009, here Take Another Photo; the line 10008; the photo's frame 10007; Cancel 2, whose control
// Gallery is, and Auto Save Photos 10063, whose control Toyz is, as before), Petz 5's dialog 135 ids for what only that
// dialog has (1053, 1054, 1267, Background 1055, the camera picture's frame 1310; Transparent stands where its Auto
// Save Photos 1051 was), and none for Name tags, which neither original has.
const ODDBALLZ_PHOTO_PARTS=[[10009,128,0x50010001,'take','#odd-photo-reshoot'],[1053,128,0x50010000,'next','#odd-photo-next'],[1054,128,0x50010000,'all','#odd-photo-all'],[1267,128,0x50010000,'postcards','#odd-photo-postcards'],
 [1055,128,0x50010003,'background','[data-photo-control="background"]'],[10063,128,0x50010003,'toys','[data-photo-control="toys"]'],[1051,128,0x50010003,'transparent','[data-photo-control="transparent"]'],[65535,128,0x50010003,'nameTags','[data-photo-control="nameTags"]'],
 [2,128,0x50010000,'gallery','[data-photo-control="gallery"]'],[10008,130,0x50020001,'note','#odd-photo-message'],[10007,130,0x50000007,'photo','#odd-photo-preview'],[1310,130,0x50000007,'camera','#odd-photo-camera']];
const sharedTemplate=(parts,layout,more)=>({...oddballzDialogTemplate(614),...more,width:layout.width,height:layout.height,
 controls:parts.map(([id,ordinal,style,name])=>{const [x,y,width,height]=layout.places[name];return{id,className:{ordinal},title:'',x,y,width,height,style,exStyle:0};})});
// Dialog 614's caption, position, styles and font (the same as Petz 5's dialog 135) with the shared layout's size and places.
export function oddballzPhotoTemplate(){return sharedTemplate(ODDBALLZ_PHOTO_PARTS,BROWSER_PHOTO_DIALOG);}
// The Postcards window (port addition; Oddballz has no such dialog): the controls of Petz 5's dialog 225 under its ids, at
// the places of the shared layout (shared/browser-postcards.js BROWSER_POSTCARD_DIALOG), in the keyboard's order. The
// three choices, owner-drawn buttons there, are push buttons that hold their picture; the postcard's frame has no
// edge, so the postcard is shown pixel for pixel. Styles and font are dialog 614's (the same as 225's), the place 225's.
const ODDBALLZ_POSTCARD_PARTS=[[1311,130,0x50000007,'picture','#odd-postcard-picture'],[1303,128,0x50010000,'previous','#odd-postcard-previous'],[1305,128,0x50010000,'choice0','#odd-postcard-choice-0'],
 [1306,128,0x50010000,'choice1','#odd-postcard-choice-1'],[1307,128,0x50010000,'choice2','#odd-postcard-choice-2'],[1268,128,0x50010000,'next','#odd-postcard-next'],[1308,130,0x50000000,'card','#odd-postcard-card'],
 [1304,128,0x50010000,'browse','#odd-postcard-browse'],[4,128,0x50010001,'save','#odd-postcard-save'],[3,128,0x50010000,'cancel','#odd-postcard-cancel'],
 [1314,128,0x50010000,'up','#odd-postcard-up'],[1315,128,0x50010000,'right','#odd-postcard-right'],[1316,128,0x50010000,'left','#odd-postcard-left'],[1317,128,0x50010000,'down','#odd-postcard-down']];
export function oddballzPostcardTemplate(){return sharedTemplate(ODDBALLZ_POSTCARD_PARTS,BROWSER_POSTCARD_DIALOG,{title:'Postcards',x:0,y:0});}
// The browser settings follow dialog 613's left column. Each group occupies 26 units with a 4-unit gap.
// withoutEmptyGroups moves them up into the space left by omitted original controls.
export const ODDBALLZ_GENERAL_PORT_CONTROLS=Object.freeze({nameTags:61609,backupReminders:61610,nameTagsGroup:61613,backupsGroup:61614,rateOverlay:61615,displayGroup:61616,speedGroup:61617,speed:61618,speedValue:61619,
 opacityGroup:61620,opacity:61621,opacityValue:61622,opacityReset:61623});
export function oddballzGeneralOptionsTemplate(t=createBrowserI18n().t){
 const template=oddballzDialogTemplate(613),top=Math.max(...template.controls.map(item=>item.y+item.height))+4,ids=ODDBALLZ_GENERAL_PORT_CONTROLS;
 const button=(id,title,x,y,width,height,style)=>({id,className:{ordinal:128},title,x,y,width,height,style,exStyle:0});
 return{...template,height:template.height+150,controls:[...template.controls.map(item=>{
  if(item.id===1)return {...item,y:127};
  if(item.id===10)return {...item,y:164};
  return item;
 }),
  button(ids.nameTagsGroup,t('general.nameTags.title'),4,top,160,26,0x50000007),button(ids.nameTags,'',8,top+10,146,12,0x50010003),
  button(ids.backupsGroup,t('general.backups.title'),4,top+30,160,26,0x50000007),button(ids.backupReminders,'',8,top+40,146,12,0x50010003),
  button(ids.displayGroup,t('general.display.title'),4,top+60,160,26,0x50000007),button(ids.rateOverlay,'',8,top+70,146,12,0x50010003),
  button(ids.speedGroup,t('menu.speed.title'),4,top+90,160,26,0x50000007),
  {id:ids.speed,className:{ordinal:132},title:'',x:8,y:top+100,width:80,height:12,style:0x50010000,exStyle:0},
  {id:ids.speedValue,className:{ordinal:130},title:'',x:92,y:top+100,width:68,height:12,style:0x50000000,exStyle:0},
  button(ids.opacityGroup,t('oddballz.general.opacity')+' '+t('dialog.reframed'),4,top+120,160,26,0x50000007),
  {id:ids.opacity,className:{ordinal:132},title:'',x:8,y:top+130,width:80,height:12,style:0x50010000,exStyle:0},
  {id:ids.opacityValue,className:{ordinal:130},title:'',x:92,y:top+130,width:26,height:12,style:0x50000000,exStyle:0},
  button(ids.opacityReset,t('online.reset'),120,top+129,40,14,0x50010000)]};
}

const toyRow=n=>({[2000+n]:`input[type=range][data-option="${100+n}"]`,[3000+n]:`#toy-label-${100+n}`,[1000+n]:`#toy-number-${100+n}`});
export const ODDBALLZ_DIALOG_PLANS=Object.freeze([
 // Auto Save Photos (10063) is not shown: every photo is kept as it is taken (photo-page.js), as in Petz 5.
 // Play Sound Effects (10064) is not shown either: it is in Sound Options (app.js bindOddballzSoundOptions). Their
 // group boxes, Camera Options (104) and Sound Effects (102), go with them (withoutEmptyGroups).
 // Display Logo in Fullscreen Mode (10053) is not shown, and its group System Options (103) goes with it: the box
 // belongs to the original's Fullscreen mode, where the playpen's window is gone and the Oddballz roam the desktop
 // with the logo in a corner. The page's full screen (the Shelf's window-size button, the menu bar's icon) is the
 // same playpen filling the screen, so the box has nothing to switch.
 // The right column uses the same OK, Cancel, Help order as the Petz options panels.
 {id:613,dialog:'odd-general-dialog',heading:'#odd-general-title',client:'form',template:oddballzGeneralOptionsTemplate(),
  controls:{1:'#odd-general-ok',2:'#odd-general-cancel',10:'#odd-general-help',10056:'#odd-general-grub-row',10059:'#odd-general-popup-row',14:'#odd-general-feed-row',10058:'#odd-general-tips-row',10064:false,10063:false,10053:false,10060:'#odd-background-range',10062:'#odd-background-name',10061:'#odd-background-preview',
   [ODDBALLZ_GENERAL_PORT_CONTROLS.nameTags]:'#odd-general-name-tags-row',[ODDBALLZ_GENERAL_PORT_CONTROLS.backupReminders]:'#odd-general-backup-reminders-row',[ODDBALLZ_GENERAL_PORT_CONTROLS.rateOverlay]:'#odd-general-fps-overlay-row',[ODDBALLZ_GENERAL_PORT_CONTROLS.speed]:'#odd-general-speed',[ODDBALLZ_GENERAL_PORT_CONTROLS.speedValue]:'#odd-general-speed-value',
   [ODDBALLZ_GENERAL_PORT_CONTROLS.opacity]:'#odd-general-opacity',[ODDBALLZ_GENERAL_PORT_CONTROLS.opacityValue]:'#odd-general-opacity-value',[ODDBALLZ_GENERAL_PORT_CONTROLS.opacityReset]:'#odd-general-opacity-reset'},
  parents:{10054:'#odd-general-background',[ODDBALLZ_GENERAL_PORT_CONTROLS.nameTagsGroup]:'#odd-general-name-tags-group',[ODDBALLZ_GENERAL_PORT_CONTROLS.backupsGroup]:'#odd-general-backups-group',[ODDBALLZ_GENERAL_PORT_CONTROLS.displayGroup]:'#odd-general-display-group',[ODDBALLZ_GENERAL_PORT_CONTROLS.speedGroup]:'#odd-general-speed-group',[ODDBALLZ_GENERAL_PORT_CONTROLS.opacityGroup]:'#odd-general-opacity-group'},
  flat:['#odd-general-background','#odd-general-name-tags-group','#odd-general-backups-group','#odd-general-display-group','#odd-general-speed-group','#odd-general-opacity-group','form>div']},
 {id:606,dialog:'oddballz-toy-dialog',heading:'#oddballz-toy-title',client:'form',
  controls:{1:'button[type=submit]',2:'#toy-cancel',10:'#toy-help',10024:'#toy-defaults',10071:false,...toyRow(1),...toyRow(2),...toyRow(3),...toyRow(4),...toyRow(6),
   2007:false,3007:false,2008:'#toy-follow',3008:'label[for=toy-follow]',2000:'label:has([data-option="100"])',2005:'label:has([data-option="105"])'},
  parents:{100:'#toy-transformer',101:'#toy-seismo',102:'#toy-gravitron',103:'#toy-atomic',105:'#toy-robo-pogo'},flat:['fieldset','.toy-number','.toy-actions'],
  // The Pop Box's controls (Song Length 2007 with its label 3007, Choose Tunes 10071) are not shown: they are in the
  // box's own panel, which a click on the box opens (pop-box-jukebox.js). Their group box (104)
  // goes with them and Robo Pogo's group moves up into its place (withoutEmptyGroups); the four buttons stay at the
  // bottom of the dialog, where a dialog has them (stay), and the dialog keeps its size.
  stay:[1,2,10024,10]},
 // Dialog 602: the description is drawn in the black frame 10012 and scrolled by the bar 10013 beside it; the page's
 // scrolling text has both rectangles, and it is a pane of the window as the notes beside it are (grow). The
 // illustration, the generated portrait and the failure note share frame 10000.
 {id:602,dialog:'egg-info-dialog',heading:'#egg-info-title',client:'form',grow:[10012],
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
 // Dialog 614 in the layout of Petz 5's Petz Photo dialog, which it matches: not the transcribed
 // template but one made from the layout both games share (oddballzPhotoTemplate), so every control stands where
 // Petz 5's does: the line at the top, the camera picture's frame at the left, the four buttons beside it, the photo
 // at the right, the two rows of boxes below the buttons and Gallery at the bottom right. Save, Cancel, Help
 // and Auto Save Photos are not in it (every photo is kept as it is taken: photo-page.js); the close
 // box closes. The Background, Toyz, Transparent and Name tags boxes and Gallery are Petz 5's controls, which
 // photo-page.js adds once the camera is bound (redressOddballzDialog then lays the dialog out again); until they
 // exist, and on a page without a camera, none is shown.
 {id:614,dialog:'odd-photo-dialog',heading:'#odd-photo-title',template:oddballzPhotoTemplate(),
  at:Object.fromEntries(ODDBALLZ_PHOTO_PARTS.map((part,index)=>[index,part[4]])),flat:['.photo-actions']},
 // The Postcards window, which the Photo dialog's Postcards button opens (photo-page.js): id 225 is Petz 5's dialog.
 {id:225,dialog:'odd-postcard-dialog',heading:'#odd-postcard-title',template:oddballzPostcardTemplate(),
  at:Object.fromEntries(ODDBALLZ_POSTCARD_PARTS.map((part,index)=>[index,part[4]])),flat:['.photo-actions']},
 // Dialog 618 is a message: a sentence with OK (and Help), so it keeps its size.
 {id:618,dialog:'demo-egg-dialog',heading:'#demo-egg-title',controls:{1:'#demo-egg-ok',10:'#demo-egg-help'},at:{2:'#demo-egg-message'},resizable:false},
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
 const find=selector=>dialog.querySelector(selector),original=made??plan.template??oddballzDialogTemplate(page),content=plan.paragraphs||plan.pages?pageContent(dialog,plan,original):null;
 const answer=(item,index)=>{
  if(content?.has(index))return content.get(index);
  const named=plan.at?.[index]??(item.id===65535?undefined:plan.controls?.[item.id]);
  if(named===false)return false;
  if(named===undefined){const parent=plan.parents?.[item.id];return parent?{parent:find(parent)??undefined}:null;}
  const node=find(named);if(!node)return false;
  const inner=node.tagName==='LABEL'?node.querySelector('input,select,textarea'):null,rows=item.className.ordinal===131&&node.tagName!=='PRE';
  return{node,rect:plan.rects?.[item.id],focus:rows?()=>node.querySelector('input:not(:disabled)'):inner??node,grow:plan.grow?.includes(item.id)};
 };
 const given=original.controls.map(answer),{template,out}=withoutEmptyGroups(original,given,plan.stay),adopt=(item,index)=>out[index]?false:given[index];
 const extras=(plan.extras??[]).map(extra=>({...extra,node:find(extra.node)})).filter(extra=>extra.node),flat=(plan.flat??[]).flatMap(selector=>[...dialog.querySelectorAll(selector)]);
 const stage=doc.getElementById('oddballz-stage'),first=!dialog.dataset.nativeDialogId;
 const layout=layoutClassicDialog(dialog,template,{id:page,heading:find(plan.heading),client:plan.client?find(plan.client):null,adopt,extras,flat,closeLabel,onClose:plan.id===606||plan.id===613?()=>find('form').requestSubmit():null,anchor:stage?()=>stage.getBoundingClientRect():null,phone:plan.id===614?photoPhone(dialog):null,resizable:plan.resizable!==false});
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
 if(plan.id===614||plan.id===225){
  // The photo and the camera picture, the postcard and the Postcards picture, each whole inside its frame.
  for(const id of [10007,1310,1308,1311]){const picture=control(id)?.node;if(picture)Object.assign(picture.style,{maxWidth:'none',maxHeight:'none',objectFit:'contain'});}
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
  for(const node of all(plan.grow))node.dataset.windowGrow='true';
  const flow=classicFlowDialog(dialog,{heading,closeLabel,buttons:all(plan.buttons),combos:all(plan.combos),panes:all(plan.panes),width:plan.width,resizable:plan.resizable===true});
  Object.assign(dialog.style,CLASSIC,{overflow:'hidden'});return flow;
 });
 return done;
}
