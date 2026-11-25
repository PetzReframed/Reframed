import {createBrowserI18n} from '../shared/browser-i18n.js';
import {installClassicDialogStyle,classicDialogFont,CLASSIC_MESSAGE_FONT} from '../shared/browser-classic-dialog-style.js';
import {browserCaptionDrag} from '../shared/browser-caption-drag.js';
import {browserWindowGrip} from '../shared/browser-window-resize.js';
import {buildHelpWordList,helpWordListCurrent,findHelpTopics} from './browser-help-find.js';
// Help > Help... and every other DoHelpThing (40a080) call reach WinHelpA,
// which the browser cannot run. This read-only viewer stands in for WinHelp:
// its own movable windows inside the game container (the game keeps running,
// as it does beside WinHelp's process), showing the help converted at import
// time from the installation's Petz5.hlp and Petz5.cnt
// (server/petz/native_help_resources.py, served at /api/native-help).
// - HELP_FORCEFILE (9) opens the file if it is not open, otherwise does
//   nothing (WinHelpA documentation). Opening a help file that has a contents
//   file, WinHelp 4 shows the Help Topics dialog alone, on the tab last used
//   (Contents the first time); Cancel then ends the help. HELP_CONTENTS (3)
//   shows the default topic. HELP_QUIT (2) closes both windows.
// - The topic window has WinHelp 4's button bar: Help Topics (the tab last
//   used), Back, Options, << and >> (the topic's browse sequence). Options is
//   WinHelp 4's menu; only Print Topic... is offered. Jumps open topics;
//   JumpHtml macros open the address in a new browser tab. The Help Topics
//   dialog has the Contents, Index and Find tabs, Display (Open or Close for a
//   book), Print... (the selected topic, or every topic in a selected book) and
//   Cancel. Find builds its word list the first time it opens
//   (browser-help-find.js). Printing uses the browser's print with a print
//   stylesheet that shows only the printed topics, each as the topic window
//   shows it (non-scrolling region, then the text) without the window.
// - Both are classic Windows 2000 windows (browser-classic-dialog-style.js):
//   caption with its close button, 3D frame, push buttons, tab control, sunken
//   white lists in the dialog font; the topic window is resized by its size
//   grip, the port windows' shared one (browser-window-resize.js), down to
//   320 by 240 pixels (its button bar and a few lines), and both move by
//   their captions.
// Paragraph spacing, indents and tab stops are in the file's units (taken as
// 10 twips: 96/144 px); a tab after a leading bullet picture reaches the first
// stop, and other tabs are a fixed gap. Bitmaps are blob: URLs (the page's
// Content-Security-Policy allows no data: images).
// Port addition: portPages(help), when given, returns the port's own help pages
// as topics drawn in the file's styles (browser-help-content.js), in the order
// of their book; a page's name is what a port window's Help button opens (page).
// They are reread each time the window opens. Contents then has two open books,
// "Petz 5 Reframed" with a row for each page and "Petz 5 Original" with the
// file's own books and topics; the Index lists each page under its title, Find
// searches them, and << and >> browse them in their book's order, as the file's
// browse sequence does its topics.
const UNIT=96/144,HELP_FILE='petz5.hlp',FACE='#d4d0c8',SELECTED='#0a246a';
const RAISED_TAB='inset 1px 1px #fff,inset -1px 0 #404040,inset -2px 0 #808080',TAB_PANEL='inset 1px 1px #fff,inset -1px -1px #404040,inset -2px -2px #808080';
const MENU_EDGE='inset -1px -1px #404040,inset 1px 1px #d4d0c8,inset -2px -2px #808080,inset 2px 2px #fff',STATUS_EDGE='inset 1px 1px #808080,inset -1px -1px #fff';
// WinHelp 4's Options menu (submenus marked); only Print Topic... is offered.
const OPTIONS=[['helpViewer.annotate'],['helpViewer.copy'],['helpViewer.printTopic','print'],['helpViewer.font',null,true],['helpViewer.keepOnTop',null,true],['helpViewer.systemColors']];
// Print: only the printed topics, with the page's own content hidden while the
// help prints (an ordinary print of the page is unchanged).
const PRINT_CSS=`@media screen{[data-help-print]{display:none!important}}
@media print{html:not([data-help-printing]) [data-help-print]{display:none!important}
html[data-help-printing],html[data-help-printing] body{height:auto!important;min-height:0!important;overflow:visible!important;background:#fff!important}
html[data-help-printing] body>:not([data-help-print]){display:none!important}
[data-help-print]{display:block;color:#000;background:#fff}
[data-help-print-topic]+[data-help-print-topic]{break-before:page}}`;
const printStyled=new WeakSet();
// Contents icons (16x16): a closed book, an open book and a topic page with "?".
const ICONS={
 closed:'<rect x="3" y="1" width="10" height="13" fill="#800080" stroke="#000"/><rect x="4" y="2" width="2" height="11" fill="#c000c0"/><path d="M4 14.5h9.5V2" fill="none" stroke="#fff"/><path d="M5 15.5h9.5V3" fill="none" stroke="#000"/>',
 open:'<path d="M1 3l7 2 7-2v10l-7 2-7-2z" fill="#000080"/><path d="M2 3.5l6 1.5v9l-6-1.5z" fill="#fff" stroke="#000" stroke-width=".5"/><path d="M14 3.5l-6 1.5v9l6-1.5z" fill="#fff" stroke="#000" stroke-width=".5"/><path d="M3 6.5l3.5 1M3 8.5l3.5 1M9.5 7.5l3.5-1M9.5 9.5l3.5-1" stroke="#808080"/>',
 topic:'<path d="M3 1h7l3 3v11H3z" fill="#fff" stroke="#000"/><path d="M10 1v3h3" fill="#c0c0c0" stroke="#000"/><text x="8" y="13" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="10" fill="#0000ff">?</text>',
};
export function createBrowserHelpViewer({container,load,portPages=null,i18n=createBrowserI18n()}){
 const {t}=i18n;
 const doc=container?.ownerDocument;if(!doc||typeof load!=='function')throw Error('Browser help viewer requires a game container and a help loader.');
 const el=(tag,style={},text)=>{const e=doc.createElement(tag);Object.assign(e.style,style);if(text!==undefined)e.textContent=text;return e;};
 const dialogFont=classicDialogFont(null),urls=new Map();
 const blob=(key,bytes,type)=>{if(!urls.has(key))urls.set(key,URL.createObjectURL(new Blob([bytes],{type})));return urls.get(key);};
 const icon=name=>{const i=el('img',{flex:'none',width:'16px',height:'16px'});i.alt='';i.src=blob('icon:'+name,`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" shape-rendering="crispEdges">${ICONS[name]}</svg>`,'image/svg+xml');return i;};
 const push=(label,style={})=>{const b=el('button',{height:'23px',...style},label);b.type='button';b.className='nd-push';return b;};
 let help=null,loading=null,root=null,topicWindow=null,topicsDialog=null,history=[],current=null,body=null,header=null,topicsPanel=null,buttons={},titleText=null,topicsTitle=null,original=null,portIndex=null;
 let lastTab='contents',wordList=null,findText='',optionsMenu=null,requestId=0,failed=false;
 // The port window whose Help button asked last (page): while it is open, the help is shown above it.
 let above=null;
 // A classic window: frame, caption with close button, then the given parts.
 function classicWindow(style,label,onClose){
  const w=el('div',{position:'absolute',display:'none',flexDirection:'column',boxSizing:'border-box',padding:'3px',pointerEvents:'auto',font:dialogFont.css,letterSpacing:dialogFont.spacing,lineHeight:'13px',...style});
  w.className='nd-window nd-frame3';w.setAttribute('role','dialog');w.setAttribute('aria-modal','false');
  const caption=el('div',{position:'relative',flex:'none',cursor:'default',userSelect:'none'}),text=el('span'),close=el('button');caption.className='nd-caption nd-has-close';
  close.type='button';close.className='nd-close';close.tabIndex=-1;close.setAttribute('aria-label',label);close.addEventListener('click',onClose);caption.append(text,close);w.appendChild(caption);dragging(caption,w,close);
  return{window:w,text};
 }
 function build(){
  installClassicDialogStyle(doc);
  root=el('section',{position:'absolute',inset:'0',zIndex:'90',display:'none',pointerEvents:'none'});root.dataset.helpViewer='true';
  ({window:topicWindow,text:titleText}=classicWindow({top:'40px',right:'24px',width:'560px',height:'600px',maxWidth:'calc(100% - 48px)',maxHeight:'calc(100% - 60px)',overflow:'hidden'},t('helpViewer.close'),quit));
  titleText.textContent=t('helpViewer.title');
  const tools=el('div',{display:'flex',gap:'1px',padding:'2px 0 3px',flex:'none'});
  for(const [key,label,action] of [['topics',t('helpViewer.topics'),()=>showTopics(lastTab)],['back',t('helpViewer.back'),back],['options',t('helpViewer.options'),options],['previous',t('helpViewer.previous'),()=>browse('prev')],['next',t('helpViewer.next'),()=>browse('next')]]){
   const b=push(label,{padding:'0 8px',minWidth:key==='previous'||key==='next'?'32px':'54px'});b.addEventListener('click',action);buttons[key]=b;tools.appendChild(b);
  }
  optionsMenu=el('div',{position:'absolute',display:'none',zIndex:'2',padding:'3px',background:FACE,boxShadow:MENU_EDGE,font:CLASSIC_MESSAGE_FONT,letterSpacing:'normal'});optionsMenu.setAttribute('role','menu');optionsMenu.setAttribute('aria-label',t('helpViewer.options'));
  for(const [label,action,more] of OPTIONS){
   const item=el('div',{position:'relative',height:'17px',lineHeight:'17px',padding:'0 21px 0 19px',whiteSpace:'nowrap',color:action?'#000':'#808080',textShadow:action?'':'1px 1px #fff'},t(label));
   item.setAttribute('role','menuitem');if(!action)item.setAttribute('aria-disabled','true');
   if(more)item.appendChild(el('span',{position:'absolute',right:'6px',fontSize:'8px'},'▶'));
   if(action){
    const on=hot=>Object.assign(item.style,{background:hot?SELECTED:'',color:hot?'#fff':'#000'});
    item.addEventListener('mouseenter',()=>on(true));item.addEventListener('mouseleave',()=>on(false));
    item.addEventListener('click',()=>{on(false);optionsMenu.style.display='none';if(current)printTopics([current.topic]);});
   }
   optionsMenu.appendChild(item);
  }
  doc.addEventListener('pointerdown',e=>{if(optionsMenu.style.display!=='none'&&!optionsMenu.contains(e.target)&&!buttons.options.contains(e.target))optionsMenu.style.display='none';},true);
  header=el('div',{flex:'none',background:'#ffffc0',borderBottom:'1px solid #000',padding:'4px 8px'});header.dataset.helpRegion='nonScroll';
  body=el('div',{flex:'1',overflow:'auto',background:'#fff',color:'#000',padding:'4px 8px',minHeight:'0'});body.dataset.helpRegion='body';body.className='nd-scroll';
  const page=el('div',{flex:'1',display:'flex',flexDirection:'column',minHeight:'0',padding:'2px',background:'#fff',letterSpacing:'normal',lineHeight:'normal'});page.className='nd-sunken';
  page.append(header,body);topicWindow.append(tools,page,optionsMenu);
  browserWindowGrip(topicWindow,{area:()=>root,minimum:()=>({width:Math.min(320,topicWindow.offsetWidth),height:Math.min(240,topicWindow.offsetHeight)})});
  ({window:topicsDialog,text:topicsTitle}=classicWindow({top:'100px',right:'99px',width:'410px',height:'446px',maxWidth:'calc(100% - 24px)',maxHeight:'calc(100% - 24px)',zIndex:'1'},t('helpViewer.closeTopics'),cancelTopics));
  topicsDialog.dataset.helpTopics='true';
  topicsPanel=el('div',{flex:'1',display:'flex',flexDirection:'column',minHeight:'0',padding:'7px 7px 6px'});topicsDialog.appendChild(topicsPanel);
  root.append(topicWindow,topicsDialog);container.appendChild(root);
 }
 // The caption moves the window inside the game area (browser-caption-drag.js).
 function dragging(bar,target,close){
  let start=null;
  browserCaptionDrag(bar,{area:()=>root,parts:()=>[target],buttons:[close],begin:()=>{start={left:target.offsetLeft,top:target.offsetTop};},move:(dx,dy)=>{Object.assign(target.style,{right:'auto',left:`${start.left+dx}px`,top:`${start.top+dy}px`});}});
 }
 const font=i=>help.fonts[i]??help.fonts[0];
 function textStyle(node,index){const f=font(index);Object.assign(node.style,{fontFamily:`"${f.face}", Arial, sans-serif`,fontSize:`${f.size*96/72}px`,fontWeight:f.bold?'bold':'normal',fontStyle:f.italic?'italic':'normal',textDecoration:[f.underline&&'underline',f.strike&&'line-through'].filter(Boolean).join(' ')||'none',color:f.color});}
 function bitmap(b,i){
  const key='bitmap:'+i;
  return urls.get(key)??blob(key,b.bytes??Uint8Array.from(atob(b.data),c=>c.charCodeAt(0)),b.mime);
 }
 // A picture travels as a JPEG XL package ("jxl": tools/petz/bundle_jxl.py help_pictures). Its BMP is rebuilt in memory,
 // checked by the SHA-256 the package names, when the help is first opened (browser-picture-keep.js); one that does
 // not rebuild is named on the console and the help says it cannot be loaded.
 async function rebuildPictures(value){
  const packed=(Array.isArray(value?.bitmaps)?value.bitmaps:[]).filter(b=>typeof b?.jxl==='string');if(!packed.length)return value;
  const {browserPictureKeeper}=await import('../shared/browser-picture-keep.js'),keeper=browserPictureKeeper();
  const controller=new AbortController(),{signal}=controller;
  let next=0;
  async function decode(){
   while(!signal.aborted&&next<packed.length){
    const picture=packed[next++];
    try{
     const bytes=await keeper.unpack(Uint8Array.from(atob(picture.jxl),c=>c.charCodeAt(0)),{signal});
     if(!signal.aborted)picture.bytes=bytes;
    }catch(error){
     if(signal.aborted)return;
     controller.abort(error);
     console.error(`Help picture ${picture.name}: its JPEG XL package does not rebuild it.`,error);
     throw Error(`the help picture ${picture.name} cannot be shown (${error?.reason??error?.message??error})`,{cause:error});
    }
   }
  }
  await Promise.all(Array.from({length:Math.min(keeper.slots,packed.length)},decode));
  return value;
 }
 function runs(list,paragraph,parent){
  let leading=0,atStart=true;
  for(const run of list){
   if(run.t==='text'){const s=el('span');s.textContent=run.text;textStyle(s,run.font);parent.appendChild(s);atStart=false;}
   else if(run.t==='break'){parent.appendChild(el('br'));atStart=true;leading=0;}
   else if(run.t==='image'){const b=help.bitmaps[run.bitmap],img=el('img',{verticalAlign:'middle'});img.src=bitmap(b,run.bitmap);img.width=b.width;img.height=b.height;img.alt='';if(run.align!=='inline')img.style.float=run.align;parent.appendChild(img);if(atStart)leading+=b.width;}
   else if(run.t==='tab'){const stop=paragraph.tabs.find(t=>t>paragraph.leftIndent+paragraph.firstIndent);const width=atStart&&stop!==undefined?Math.max(4,(stop-paragraph.leftIndent-paragraph.firstIndent)*UNIT-leading):24;parent.appendChild(el('span',{display:'inline-block',width:`${width}px`}));atStart=false;}
   else if(run.t==='link'){const a=el('a',{color:'#008000',textDecoration:run.kind==='popup'?'underline dotted':'underline',cursor:'pointer'});a.href='#';a.dataset.helpLink=run.kind;runs(run.runs,paragraph,a);for(const s of a.querySelectorAll('span'))Object.assign(s.style,{color:'#008000',textDecoration:'inherit'});a.addEventListener('click',e=>{e.preventDefault();follow(run);});parent.appendChild(a);atStart=false;}
  }
 }
 function paragraphs(list,parent){
  parent.replaceChildren();
  for(const p of list){
   const node=el('p',{margin:`${p.spaceAbove*UNIT}px ${p.rightIndent*UNIT}px ${p.spaceBelow*UNIT}px ${p.leftIndent*UNIT}px`,textIndent:`${p.firstIndent*UNIT}px`,textAlign:p.align,minHeight:p.runs.length?'':'0.6em',whiteSpace:'pre-wrap'});
   runs(p.runs,p,node);parent.appendChild(node);
  }
 }
 function show(topic,anchor=null,remember=true){
  if(remember&&current)history.push(current);current={topic,anchor};
  const t=help.topics[topic];root.setAttribute('aria-label',`${help.title}: ${t.title}`);root.dataset.helpTopic=String(topic);topicWindow.setAttribute('aria-label',help.title);
  paragraphs(t.nonScroll,header);header.style.display=t.nonScroll.length?'':'none';paragraphs(t.body,body);
  buttons.back.disabled=!history.length;buttons.previous.disabled=t.prev===null;buttons.next.disabled=t.next===null;
  topicWindow.style.display='flex';topicsDialog.style.display='none';optionsMenu.style.display='none';
  // After the window is shown: a hidden window has nothing to scroll.
  body.scrollTop=0;if(anchor!==null)body.children[anchor]?.scrollIntoView({block:'start'});
 }
 function follow(link){
  if(link.kind==='macro'){const url=/^JumpHtml\(`([^']*)'\)$/.exec(link.macro)?.[1];if(url)doc.defaultView.open(url,'_blank','noopener');return;}
  show(link.topic,link.anchor);
 }
 function back(){if(!history.length)return;show(history.at(-1).topic,history.pop().anchor,false);}
 function browse(key){const next=help.topics[current.topic][key];if(next!==null)show(next);}
 function options(){const b=buttons.options,open=optionsMenu.style.display==='none';Object.assign(optionsMenu.style,{display:open?'block':'none',left:`${b.offsetLeft}px`,top:`${b.offsetTop+b.offsetHeight}px`});}
 // Print Topic... and Print...: the browser's print of only these topics, each
 // as its non-scrolling region and then its text (no window, no colours behind).
 function printTopics(list){
  const view=doc.defaultView;
  if(!printStyled.has(doc)){const sheet=new view.CSSStyleSheet();sheet.replaceSync(PRINT_CSS);doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];printStyled.add(doc);}
  let out=doc.body.querySelector(':scope>[data-help-print]');
  if(!out){out=el('section');out.dataset.helpPrint='true';doc.body.appendChild(out);}
  out.replaceChildren();
  for(const index of list){
   const topic=help.topics[index],node=el('article'),head=el('div'),text=el('div');node.dataset.helpPrintTopic=String(index);
   paragraphs(topic.nonScroll,head);paragraphs(topic.body,text);node.append(head,text);out.appendChild(node);
  }
  doc.documentElement.dataset.helpPrinting='true';
  view.addEventListener('afterprint',()=>{delete doc.documentElement.dataset.helpPrinting;},{once:true});
  view.print();
 }
 function cancelTopics(){if(current)topicsDialog.style.display='none';else quit();}
 // A sunken white list in the dialog: the Contents tree, the Index and Topics Found lists.
 const whiteList=role=>{const l=el('div',{flex:'1',minHeight:'0',overflow:'auto',padding:'2px'});l.className='nd-list nd-sunken nd-scroll';l.setAttribute('role',role);return l;};
 function actions(primary,print=null){
  const row=el('div',{display:'flex',justifyContent:'flex-end',gap:'6px',paddingTop:'8px',flex:'none'}),cancel=push(t('helpViewer.cancel'),{width:'75px'});
  primary.classList.add('nd-default');Object.assign(primary.style,{width:'75px'});cancel.addEventListener('click',cancelTopics);
  row.append(primary,...(print?[print]:[]),cancel);return row;
 }
 // Help Topics: the Contents tab lists the .cnt books and topics; the Index tab
 // the keywords; the Find tab searches the words of every topic.
 function showTopics(tab){
  lastTab=tab;topicsPanel.replaceChildren();topicsTitle.textContent=t('helpViewer.topicsTitle',{title:help.title});topicsDialog.setAttribute('aria-label',topicsTitle.textContent);topicsDialog.style.display='flex';
  const tabs=el('div',{display:'flex',alignItems:'flex-end',height:'20px',paddingLeft:'2px',flex:'none'}),panel=el('div',{flex:'1',minHeight:'0',display:'flex',flexDirection:'column',gap:'6px',padding:'10px 10px 9px',background:FACE,boxShadow:TAB_PANEL});
  tabs.setAttribute('role','tablist');panel.setAttribute('role','tabpanel');
  for(const [key,label] of [['contents',t('helpViewer.contents')],['index',t('helpViewer.index')],['find',t('helpViewer.find')]]){
   const on=key===tab,b=el('button',{position:'relative',zIndex:on?'1':'0',height:on?'20px':'18px',margin:on?'0 -2px -1px':'0',padding:'0 7px',border:'0',borderRadius:'2px 2px 0 0',background:FACE,color:'#000',font:'inherit',letterSpacing:'inherit',boxShadow:RAISED_TAB,cursor:'default'},label);
   b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(on));b.addEventListener('click',()=>showTopics(key));tabs.appendChild(b);
  }
  let chosen=null,printing=null;const primary=push(t('helpViewer.display')),print=push(t('helpViewer.print'),{width:'75px'});primary.addEventListener('click',()=>chosen?.());
  print.disabled=true;print.addEventListener('click',()=>printing&&printTopics(printing));
  // printed: the topics Print... prints for this row (none: greyed).
  const choose=(list,row,label,action,name,printed=null)=>{for(const r of list.querySelectorAll('[aria-selected]')){const on=r===row;r.setAttribute('aria-selected',String(on));const target=r.querySelector('[data-help-label]')??r;Object.assign(target.style,{background:on?SELECTED:'',color:on?'#fff':''});}chosen=action;primary.textContent=name;printing=printed?.length?printed:null;print.disabled=!printing;};
  if(tab==='contents'){
   const list=whiteList('tree');list.setAttribute('aria-label',t('helpViewer.contents'));
   const tree=el('div');list.appendChild(tree);const stack=[{level:0,parent:tree,topics:[]}]; //rows are not the list's own options (no whole-row selection)
   for(const row of help.contents){
    while(stack.length>1&&stack.at(-1).level>=row.level)stack.pop();
    const item=el('div',{display:'flex',alignItems:'center',gap:'3px',height:'18px',padding:'0 2px',whiteSpace:'nowrap',cursor:'default'}),label=el('span',{padding:'0 2px'},row.text);
    item.setAttribute('role','treeitem');item.setAttribute('aria-selected','false');item.dataset.helpRow=row.text;label.dataset.helpLabel='true';
    if(row.topic===null){
     const children=el('div',{display:row.open?'':'none',paddingLeft:'18px'});children.setAttribute('role','group');
     const mark=open=>{item.setAttribute('aria-expanded',String(open));item.replaceChildren(icon(open?'open':'closed'),label);};mark(Boolean(row.open));
     const toggle=()=>{const open=children.style.display==='none';children.style.display=open?'':'none';mark(open);primary.textContent=open?t('helpViewer.close'):t('helpViewer.open');};
     const topics=[];item.addEventListener('click',()=>choose(list,item,label,toggle,children.style.display==='none'?t('helpViewer.open'):t('helpViewer.close'),topics));item.addEventListener('dblclick',toggle);
     stack.at(-1).parent.append(item,children);stack.push({level:row.level,parent:children,topics});
    }else{
     item.append(icon('topic'),label);const open=()=>show(row.topic,row.anchor);for(const book of stack)book.topics.push(row.topic);
     item.addEventListener('click',()=>choose(list,item,label,open,t('helpViewer.display'),[row.topic]));item.addEventListener('dblclick',open);stack.at(-1).parent.appendChild(item);
    }
   }
   panel.append(el('div',{flex:'none'},t('helpViewer.contentsHint')),list);
  }else if(tab==='index'){
   const input=el('input',{flex:'none',height:'21px'});input.className='nd-edit nd-sunken';input.setAttribute('aria-label',t('helpViewer.indexInput'));
   const words=whiteList('listbox');words.setAttribute('aria-label',t('helpViewer.indexEntries'));
   const open=keyword=>{if(keyword.topics.length===1){show(keyword.topics[0]);return;}listFound(keyword);};
   for(const keyword of help.keywords){const item=el('div',{cursor:'default'},keyword.text);item.setAttribute('role','option');item.setAttribute('aria-selected','false');item.addEventListener('click',()=>choose(words,item,item,()=>open(keyword),t('helpViewer.display'),keyword.topics.length===1?keyword.topics:null));item.addEventListener('dblclick',()=>open(keyword));words.appendChild(item);}
   input.addEventListener('input',()=>{const wanted=input.value.toLowerCase(),index=help.keywords.findIndex(k=>k.text.toLowerCase().startsWith(wanted));if(index>=0){const item=words.children[index],keyword=help.keywords[index];choose(words,item,item,()=>open(keyword),t('helpViewer.display'),keyword.topics.length===1?keyword.topics:null);item.scrollIntoView({block:'nearest'});}});
   panel.append(el('div',{flex:'none'},t('helpViewer.indexStep1')),input,el('div',{flex:'none',paddingTop:'4px'},t('helpViewer.indexStep2')),words);
  }else if(wordList)find(panel,choose);
  else{
   // WinHelp creates the word list the first time Find is used ("Creating Word List").
   const building=el('div',{flex:'none'},t('helpViewer.buildingWords'));building.dataset.helpFindBuilding='true';panel.appendChild(building);
   doc.defaultView.setTimeout(()=>{wordList??=buildHelpWordList(help);if(building.isConnected&&topicsDialog.style.display!=='none')showTopics('find');},0);
  }
  topicsPanel.append(tabs,panel,actions(primary,print));
 }
 // The Find tab with WinHelp 4's default options (All words, Begin, Auto, Pause).
 function find(panel,choose){
  if(!helpWordListCurrent(wordList,help))wordList=buildHelpWordList(help);
  const label=(text,area)=>el('div',{gridArea:area,alignSelf:'end'},text),side=(text,area,action)=>{const b=push(text,{gridArea:area,width:'82px',alignSelf:'start'});if(action)b.addEventListener('click',action);else b.disabled=true;return b;};
  const grid=el('div',{flex:'1',minHeight:'0',display:'grid',gridTemplateColumns:'minmax(0,1fr) 82px',gridTemplateRows:'auto 23px auto minmax(0,1fr) auto minmax(0,1.6fr)',gridTemplateAreas:'"l1 ." "input clear" "l2 ." "words options" "l3 ." "topics more"',columnGap:'8px',rowGap:'4px'});
  const input=el('input',{gridArea:'input',height:'21px',alignSelf:'center',boxSizing:'border-box'});input.className='nd-edit nd-sunken';input.value=findText;input.setAttribute('aria-label',t('helpViewer.findInput'));
  const words=whiteList('listbox'),found=whiteList('listbox');words.setAttribute('aria-label',t('helpViewer.matchingWords'));words.setAttribute('aria-multiselectable','true');found.setAttribute('aria-label',t('helpViewer.foundList'));
  Object.assign(words.style,{gridArea:'words'});Object.assign(found.style,{gridArea:'topics'});
  const more=el('div',{gridArea:'more',display:'flex',flexDirection:'column',gap:'6px'}),count=el('div',{flex:'1',padding:'0 3px',boxShadow:STATUS_EDGE}),mode=el('div',{flex:'1',padding:'0 3px',boxShadow:STATUS_EDGE},t('helpViewer.findMode'));
  count.dataset.helpFindCount='true';
  const status=el('div',{flex:'none',display:'flex',gap:'2px',height:'16px',lineHeight:'16px',whiteSpace:'nowrap',overflow:'hidden'});status.append(count,mode);
  let picked=new Set();
  const mark=(row,on)=>{row.setAttribute('aria-selected',String(on));Object.assign(row.style,{background:on?SELECTED:'',color:on?'#fff':''});};
  // The topics found for the typed words and the picked matching words.
  const topics=result=>{
   found.replaceChildren();
   for(const topic of result.topics){
    const item=el('div',{cursor:'default',whiteSpace:'nowrap'},help.topics[topic].title);item.setAttribute('role','option');item.setAttribute('aria-selected','false');item.dataset.helpTopic=String(topic);
    item.addEventListener('click',()=>choose(found,item,item,()=>show(topic),t('helpViewer.display'),[topic]));item.addEventListener('dblclick',()=>show(topic));found.appendChild(item);
   }
   count.textContent=t('helpViewer.foundCount',{count:result.topics.length});choose(found,null,null,null,t('helpViewer.display'));
  };
  // Typed text: the matching words (all marked until some are picked) and their topics.
  const search=()=>{
   findText=input.value;picked=new Set();const result=findHelpTopics(wordList,help,findText),typed=findText.trim()!=='';words.replaceChildren();
   for(const index of result.matching){
    const item=el('div',{cursor:'default',whiteSpace:'nowrap'},wordList.words[index]);item.setAttribute('role','option');mark(item,typed);
    item.addEventListener('click',event=>{
     if(event.ctrlKey){if(!picked.delete(index))picked.add(index);}else picked=new Set([index]);
     for(const row of words.children)mark(row,picked.size?picked.has(Number(row.dataset.helpWord)):typed);
     topics(findHelpTopics(wordList,help,findText,picked));
    });
    item.dataset.helpWord=String(index);words.appendChild(item);
   }
   topics(result);
  };
  input.addEventListener('input',search);
  more.append(side(t('helpViewer.findSimilar'),'more'),side(t('helpViewer.findNow'),'more',search),side(t('helpViewer.rebuild'),'more'));
  grid.append(label(t('helpViewer.findStep1'),'l1'),input,side(t('helpViewer.clear'),'clear',()=>{input.value='';search();input.focus();}),
   label(t('helpViewer.findStep2'),'l2'),words,side(t('helpViewer.findOptions'),'options'),label(t('helpViewer.findStep3'),'l3'),found,more);
  panel.append(grid,status);search();doc.defaultView.setTimeout(()=>input.isConnected&&input.focus(),0);
 }
 // Topics Found: a keyword shared by several topics.
 function listFound(keyword){
  topicsPanel.replaceChildren();topicsTitle.textContent=t('helpViewer.foundTitle');topicsDialog.setAttribute('aria-label',t('helpViewer.foundTitle'));
  const list=whiteList('listbox');list.setAttribute('aria-label',t('helpViewer.foundTitle'));let chosen=null;
  const display=push(t('helpViewer.display'));display.addEventListener('click',()=>chosen!==null&&show(chosen));
  for(const topic of keyword.topics){const item=el('div',{cursor:'default'},help.topics[topic].title);item.setAttribute('role','option');item.setAttribute('aria-selected','false');item.addEventListener('dblclick',()=>show(topic));item.addEventListener('click',()=>{for(const r of list.children)r.setAttribute('aria-selected',String(r===item));chosen=topic;});list.appendChild(item);}
  const row=actions(display);row.lastChild.replaceWith(Object.assign(push(t('helpViewer.cancel'),{width:'75px'}),{onclick:()=>showTopics('index')}));
  topicsPanel.append(el('div',{flex:'none',paddingBottom:'6px'},t('helpViewer.foundHint')),list,row);
 }
 function failure(message){failed=true;if(!root)build();root.dataset.helpOpen='true';titleText.textContent=t('helpViewer.title');root.setAttribute('aria-label',t('helpViewer.title'));header.style.display='none';topicsDialog.style.display='none';topicWindow.style.display='flex';body.replaceChildren(el('p',{},message));for(const b of Object.values(buttons))b.disabled=true;}
 // The help loaded, the port's pages reread and the windows built; false when a later request or quit took over.
 async function ready(id){
  help??=await (loading??=Promise.resolve(load()).then(rebuildPictures).catch(error=>{loading=null;throw error;}));
  if(id!==requestId)return false;
  if(portPages){await port(id);if(id!==requestId)return false;}
  if(!root)build();
  for(const b of Object.values(buttons))b.disabled=false;
  titleText.textContent=help.title;return true;
 }
 async function open(command,id){
  if(!await ready(id))return;
  if(command===9&&(failed||root.dataset.helpOpen!=='true')){
   history=[];current=null;topicWindow.style.display='none';optionsMenu.style.display='none';root.setAttribute('aria-label',help.title);delete root.dataset.helpTopic;showTopics(lastTab);
  }else if(command===3||!current){history=[];current=null;show(help.defaultTopic,null,false);}
  failed=false;root.dataset.helpOpen='true';showRoot();
 }
 // The port's pages after the file's own topics, each reread page a new topic. Each one's << and >> go to the pages
 // before and after it in the book. A topic shown, or in Back's history, that a shorter list no longer has is let go.
 async function port(id){
  original??={contents:help.contents,keywords:help.keywords};portIndex??=help.topics.length;
  const pages=await portPages(help);
  if(id!==requestId)return;
  const keywords=[...original.keywords];help.topics.length=portIndex;
  pages.forEach((page,i)=>{
   const index=portIndex+i,at=keywords.findIndex(k=>k.text.localeCompare(page.title,'en',{sensitivity:'base'})>0);
   help.topics[index]={...page,prev:i?index-1:null,next:i<pages.length-1?index+1:null};keywords.splice(at<0?keywords.length:at,0,{text:page.title,topics:[index]});
  });
  history=history.filter(entry=>entry.topic<help.topics.length);if(current&&current.topic>=help.topics.length)current=null;
  help.contents=[{level:1,text:t('helpViewer.reframedBook'),topic:null,anchor:null,context:null,open:true},...pages.map((page,i)=>({level:2,text:page.title,topic:portIndex+i,anchor:null,context:null})),
   {level:1,text:t('helpViewer.originalBook'),topic:null,anchor:null,context:null,open:true},...original.contents.map(row=>({...row,level:row.level+1}))];
  help.keywords=keywords;
 }
 // A port window's Help button (browser-options-panels.js): the port's page of this name (the book's first page for a
 // name it does not have), above that window (over: its dialog). Opened while the help is open, the topic shown
 // before goes into Back's history.
 async function page(name,{over=null}={}){
  if(!portPages)return;
  const id=++requestId;above=over;
  try{
   if(!await ready(id))return;
   const found=help.topics.findIndex((topic,index)=>index>=portIndex&&topic.name===name),shown=root.dataset.helpOpen==='true'&&!failed;
   if(!shown){history=[];current=null;}
   failed=false;root.dataset.helpOpen='true';showRoot();show(found<0?(help.topics.length>portIndex?portIndex:help.defaultTopic):found,null,shown);
  }catch(error){if(id!==requestId)return;failure(t('helpViewer.loadError',{error:error.message}));showRoot();}
 }
 // Help is a separate window, including when requested from a native modal.
 // Re-evaluate on every show: a nested dialog may have opened since last time.
 // The port window whose Help button opened it counts too while it is open.
 function showRoot(){
  let z=90;
  for(const dialog of [...container.querySelectorAll('[data-native-dialog-id]'),...(above?.isConnected?[above]:[])]){
   let overlay=dialog;while(overlay.parentElement&&overlay.parentElement!==container)overlay=overlay.parentElement;
   const value=Number(doc.defaultView.getComputedStyle(overlay).zIndex);
   if(Number.isFinite(value))z=Math.max(z,value+1);
  }
  root.style.zIndex=String(z);root.style.display='block';
 }
 function quit(){requestId++;if(root){root.style.display='none';root.dataset.helpOpen='false';}}
 // WinHelpA's request, as browser-windows-shell-platform.js delivers it.
 async function request({file,command}){
  if(command===2){quit();return;}
  const name=file.slice(file.lastIndexOf('\\')+1).toLowerCase();
  if(name!==HELP_FILE){requestId++;failure(t('helpViewer.missingFile',{file}));showRoot();return;}
  if(root?.dataset.helpOpen==='true'&&!failed&&command===9){showRoot();return;}
  const id=++requestId;
  try{await open(command,id);}catch(error){if(id!==requestId)return;failure(t('helpViewer.loadError',{error:error.message}));showRoot();}
 }
 return{request,page,quit,diagnostics:()=>({open:root?.dataset.helpOpen==='true',topic:current?.topic??null,history:history.length})};
}
