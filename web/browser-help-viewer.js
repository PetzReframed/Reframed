import {installClassicDialogStyle,classicDialogFont} from './browser-classic-dialog-style.js';
// Help > Help... and every other DoHelpThing (40a080) call reach WinHelpA,
// which the browser cannot run. This read-only viewer stands in for WinHelp:
// its own movable windows inside the game container (the game keeps running,
// as it does beside WinHelp's process), showing the help converted at import
// time from the installation's Petz5.hlp and Petz5.cnt
// (petz/native_help_resources.py, served at /api/native-help).
// - HELP_FORCEFILE (9) opens the file if it is not open: the Help Topics
//   dialog (the .cnt contents) over the default topic, as WinHelp 4 shows a
//   help file that has a contents file. HELP_CONTENTS (3) shows the default
//   topic. HELP_QUIT (2) closes both windows.
// - The topic window has WinHelp 4's button bar: Help Topics, Back, << and >>
//   (the topic's browse sequence). Jumps open topics; JumpHtml macros open the
//   address in a new browser tab. The Help Topics dialog has the Contents and
//   Index tabs, Display (Open or Close for a book), a greyed Print... and
//   Cancel. Find (full-text search), Options and Print are not offered.
// - Both are classic Windows 2000 windows (browser-classic-dialog-style.js):
//   caption with its close button, 3D frame, push buttons, tab control, sunken
//   white lists in the dialog font; the topic window is resizable from its
//   corner, and both move by their captions.
// Paragraph spacing, indents and tab stops are in the file's units (taken as
// 10 twips: 96/144 px); a tab after a leading bullet picture reaches the first
// stop, and other tabs are a fixed gap. Bitmaps are blob: URLs (the page's
// Content-Security-Policy allows no data: images).
// Port addition: portTopic(help), when given, returns one more topic (the
// deployment's own help page, browser-help-content.js). Each time the window
// opens it is reread; Contents then has two open books, "Petz5 Reframed" with
// that topic and "Petz5 Original" with the file's own books and topics, and the
// Index lists it under its title. It has no browse sequence.
const UNIT=96/144,HELP_FILE='petz5.hlp',FACE='#d4d0c8',SELECTED='#0a246a';
const RAISED_TAB='inset 1px 1px #fff,inset -1px 0 #404040,inset -2px 0 #808080',TAB_PANEL='inset 1px 1px #fff,inset -1px -1px #404040,inset -2px -2px #808080';
// Contents icons (16x16): a closed book, an open book and a topic page with "?".
const ICONS={
 closed:'<rect x="3" y="1" width="10" height="13" fill="#800080" stroke="#000"/><rect x="4" y="2" width="2" height="11" fill="#c000c0"/><path d="M4 14.5h9.5V2" fill="none" stroke="#fff"/><path d="M5 15.5h9.5V3" fill="none" stroke="#000"/>',
 open:'<path d="M1 3l7 2 7-2v10l-7 2-7-2z" fill="#000080"/><path d="M2 3.5l6 1.5v9l-6-1.5z" fill="#fff" stroke="#000" stroke-width=".5"/><path d="M14 3.5l-6 1.5v9l6-1.5z" fill="#fff" stroke="#000" stroke-width=".5"/><path d="M3 6.5l3.5 1M3 8.5l3.5 1M9.5 7.5l3.5-1M9.5 9.5l3.5-1" stroke="#808080"/>',
 topic:'<path d="M3 1h7l3 3v11H3z" fill="#fff" stroke="#000"/><path d="M10 1v3h3" fill="#c0c0c0" stroke="#000"/><text x="8" y="13" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="10" fill="#0000ff">?</text>',
};
export function createBrowserHelpViewer({container,load,portTopic=null}){
 const doc=container?.ownerDocument;if(!doc||typeof load!=='function')throw Error('Browser help viewer requires a game container and a help loader.');
 const el=(tag,style={},text)=>{const e=doc.createElement(tag);Object.assign(e.style,style);if(text!==undefined)e.textContent=text;return e;};
 const dialogFont=classicDialogFont(null),urls=new Map();
 const blob=(key,bytes,type)=>{if(!urls.has(key))urls.set(key,URL.createObjectURL(new Blob([bytes],{type})));return urls.get(key);};
 const icon=name=>{const i=el('img',{flex:'none',width:'16px',height:'16px'});i.alt='';i.src=blob('icon:'+name,`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" shape-rendering="crispEdges">${ICONS[name]}</svg>`,'image/svg+xml');return i;};
 const push=(label,style={})=>{const b=el('button',{height:'23px',...style},label);b.type='button';b.className='nd-push';return b;};
 let help=null,loading=null,root=null,topicWindow=null,topicsDialog=null,history=[],current=null,body=null,header=null,topicsPanel=null,buttons={},titleText=null,topicsTitle=null,original=null,portIndex=null;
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
  ({window:topicWindow,text:titleText}=classicWindow({top:'40px',right:'24px',width:'560px',height:'600px',maxWidth:'calc(100% - 48px)',maxHeight:'calc(100% - 60px)',resize:'both',overflow:'hidden'},'Close',quit));
  titleText.textContent='Petz 5 Help';
  const tools=el('div',{display:'flex',gap:'1px',padding:'2px 0 3px',flex:'none'});
  for(const [key,label,action] of [['topics','Help Topics',()=>showTopics('contents')],['back','Back',back],['previous','<<',()=>browse('prev')],['next','>>',()=>browse('next')]]){
   const b=push(label,{padding:'0 8px',minWidth:key==='previous'||key==='next'?'32px':'54px'});b.addEventListener('click',action);buttons[key]=b;tools.appendChild(b);
  }
  header=el('div',{flex:'none',background:'#ffffc0',borderBottom:'1px solid #000',padding:'4px 8px'});header.dataset.helpRegion='nonScroll';
  body=el('div',{flex:'1',overflow:'auto',background:'#fff',color:'#000',padding:'4px 8px',minHeight:'0'});body.dataset.helpRegion='body';body.className='nd-scroll';
  const page=el('div',{flex:'1',display:'flex',flexDirection:'column',minHeight:'0',padding:'2px',background:'#fff',letterSpacing:'normal',lineHeight:'normal'});page.className='nd-sunken';
  page.append(header,body);topicWindow.append(tools,page);
  ({window:topicsDialog,text:topicsTitle}=classicWindow({top:'100px',right:'99px',width:'410px',height:'446px',maxWidth:'calc(100% - 24px)',maxHeight:'calc(100% - 24px)',zIndex:'1'},'Close Help Topics',cancelTopics));
  topicsDialog.dataset.helpTopics='true';
  topicsPanel=el('div',{flex:'1',display:'flex',flexDirection:'column',minHeight:'0',padding:'7px 7px 6px'});topicsDialog.appendChild(topicsPanel);
  root.append(topicWindow,topicsDialog);container.appendChild(root);
 }
 function dragging(bar,target,close){
  let start=null;
  bar.addEventListener('pointerdown',e=>{if(e.target===close)return;start={x:e.clientX,y:e.clientY,left:target.offsetLeft,top:target.offsetTop};bar.setPointerCapture(e.pointerId);});
  bar.addEventListener('pointermove',e=>{if(!start)return;Object.assign(target.style,{right:'auto',left:`${start.left+e.clientX-start.x}px`,top:`${Math.max(0,start.top+e.clientY-start.y)}px`});});
  bar.addEventListener('pointerup',()=>{start=null;});
 }
 const font=i=>help.fonts[i]??help.fonts[0];
 function textStyle(node,index){const f=font(index);Object.assign(node.style,{fontFamily:`"${f.face}", Arial, sans-serif`,fontSize:`${f.size*96/72}px`,fontWeight:f.bold?'bold':'normal',fontStyle:f.italic?'italic':'normal',textDecoration:[f.underline&&'underline',f.strike&&'line-through'].filter(Boolean).join(' ')||'none',color:f.color});}
 const bitmap=(b,i)=>blob('bitmap:'+i,Uint8Array.from(atob(b.data),c=>c.charCodeAt(0)),b.mime);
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
  body.scrollTop=0;if(anchor!==null)body.children[anchor]?.scrollIntoView({block:'start'});
  buttons.back.disabled=!history.length;buttons.previous.disabled=t.prev===null;buttons.next.disabled=t.next===null;
  topicWindow.style.display='flex';topicsDialog.style.display='none';
 }
 function follow(link){
  if(link.kind==='macro'){const url=/^JumpHtml\(`([^']*)'\)$/.exec(link.macro)?.[1];if(url)doc.defaultView.open(url,'_blank','noopener');return;}
  show(link.topic,link.anchor);
 }
 function back(){if(!history.length)return;show(history.at(-1).topic,history.pop().anchor,false);}
 function browse(key){const next=help.topics[current.topic][key];if(next!==null)show(next);}
 function cancelTopics(){if(current)topicsDialog.style.display='none';else quit();}
 // A sunken white list in the dialog: the Contents tree, the Index and Topics Found lists.
 const whiteList=role=>{const l=el('div',{flex:'1',minHeight:'0',overflow:'auto',padding:'2px'});l.className='nd-list nd-sunken nd-scroll';l.setAttribute('role',role);return l;};
 function actions(primary,extra=true){
  const row=el('div',{display:'flex',justifyContent:'flex-end',gap:'6px',paddingTop:'8px',flex:'none'}),print=push('Print...',{width:'75px'}),cancel=push('Cancel',{width:'75px'});
  primary.classList.add('nd-default');Object.assign(primary.style,{width:'75px'});print.disabled=true;cancel.addEventListener('click',cancelTopics);
  row.append(primary,...(extra?[print]:[]),cancel);return row;
 }
 // Help Topics: the Contents tab lists the .cnt books and topics; the Index tab the keywords.
 function showTopics(tab){
  topicsPanel.replaceChildren();topicsTitle.textContent=`Help Topics: ${help.title}`;topicsDialog.setAttribute('aria-label',topicsTitle.textContent);topicsDialog.style.display='flex';
  const tabs=el('div',{display:'flex',alignItems:'flex-end',height:'20px',paddingLeft:'2px',flex:'none'}),panel=el('div',{flex:'1',minHeight:'0',display:'flex',flexDirection:'column',gap:'6px',padding:'10px 10px 9px',background:FACE,boxShadow:TAB_PANEL});
  tabs.setAttribute('role','tablist');panel.setAttribute('role','tabpanel');
  for(const [key,label] of [['contents','Contents'],['index','Index']]){
   const on=key===tab,b=el('button',{position:'relative',zIndex:on?'1':'0',height:on?'20px':'18px',margin:on?'0 -2px -1px':'0',padding:'0 7px',border:'0',borderRadius:'2px 2px 0 0',background:FACE,color:'#000',font:'inherit',letterSpacing:'inherit',boxShadow:RAISED_TAB,cursor:'default'},label);
   b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(on));b.addEventListener('click',()=>showTopics(key));tabs.appendChild(b);
  }
  let chosen=null;const primary=push('Display');primary.addEventListener('click',()=>chosen?.());
  const choose=(list,row,label,action,name)=>{for(const r of list.querySelectorAll('[aria-selected]')){const on=r===row;r.setAttribute('aria-selected',String(on));const target=r.querySelector('[data-help-label]')??r;Object.assign(target.style,{background:on?SELECTED:'',color:on?'#fff':''});}chosen=action;primary.textContent=name;};
  if(tab==='contents'){
   const list=whiteList('tree');list.setAttribute('aria-label','Contents');
   const tree=el('div');list.appendChild(tree);const stack=[{level:0,parent:tree}]; //rows are not the list's own options (no whole-row selection)
   for(const row of help.contents){
    while(stack.length>1&&stack.at(-1).level>=row.level)stack.pop();
    const item=el('div',{display:'flex',alignItems:'center',gap:'3px',height:'18px',padding:'0 2px',whiteSpace:'nowrap',cursor:'default'}),label=el('span',{padding:'0 2px'},row.text);
    item.setAttribute('role','treeitem');item.setAttribute('aria-selected','false');item.dataset.helpRow=row.text;label.dataset.helpLabel='true';
    if(row.topic===null){
     const children=el('div',{display:row.open?'':'none',paddingLeft:'18px'});children.setAttribute('role','group');
     const mark=open=>{item.setAttribute('aria-expanded',String(open));item.replaceChildren(icon(open?'open':'closed'),label);};mark(Boolean(row.open));
     const toggle=()=>{const open=children.style.display==='none';children.style.display=open?'':'none';mark(open);primary.textContent=open?'Close':'Open';};
     item.addEventListener('click',()=>choose(list,item,label,toggle,children.style.display==='none'?'Open':'Close'));item.addEventListener('dblclick',toggle);
     stack.at(-1).parent.append(item,children);stack.push({level:row.level,parent:children});
    }else{
     item.append(icon('topic'),label);const open=()=>show(row.topic,row.anchor);
     item.addEventListener('click',()=>choose(list,item,label,open,'Display'));item.addEventListener('dblclick',open);stack.at(-1).parent.appendChild(item);
    }
   }
   panel.append(el('div',{flex:'none'},'Click a book, and then click Open. Or click another tab, such as Index.'),list);
  }else{
   const input=el('input',{flex:'none',height:'21px'});input.className='nd-edit nd-sunken';input.setAttribute('aria-label','Type the first few letters of the word you are looking for');
   const words=whiteList('listbox');words.setAttribute('aria-label','Index entries');
   const open=keyword=>{if(keyword.topics.length===1){show(keyword.topics[0]);return;}listFound(keyword);};
   for(const keyword of help.keywords){const item=el('div',{cursor:'default'},keyword.text);item.setAttribute('role','option');item.setAttribute('aria-selected','false');item.addEventListener('click',()=>choose(words,item,item,()=>open(keyword),'Display'));item.addEventListener('dblclick',()=>open(keyword));words.appendChild(item);}
   input.addEventListener('input',()=>{const wanted=input.value.toLowerCase(),index=help.keywords.findIndex(k=>k.text.toLowerCase().startsWith(wanted));if(index>=0){const item=words.children[index];choose(words,item,item,()=>open(help.keywords[index]),'Display');item.scrollIntoView({block:'nearest'});}});
   panel.append(el('div',{flex:'none'},'1  Type the first few letters of the word you\'re looking for.'),input,el('div',{flex:'none',paddingTop:'4px'},'2  Click the index entry you want, and then click Display.'),words);
  }
  topicsPanel.append(tabs,panel,actions(primary));
 }
 // Topics Found: a keyword shared by several topics.
 function listFound(keyword){
  topicsPanel.replaceChildren();topicsTitle.textContent='Topics Found';topicsDialog.setAttribute('aria-label','Topics Found');
  const list=whiteList('listbox');list.setAttribute('aria-label','Topics Found');let chosen=null;
  const display=push('Display');display.addEventListener('click',()=>chosen!==null&&show(chosen));
  for(const topic of keyword.topics){const item=el('div',{cursor:'default'},help.topics[topic].title);item.setAttribute('role','option');item.setAttribute('aria-selected','false');item.addEventListener('dblclick',()=>show(topic));item.addEventListener('click',()=>{for(const r of list.children)r.setAttribute('aria-selected',String(r===item));chosen=topic;});list.appendChild(item);}
  const row=actions(display,false);row.lastChild.replaceWith(Object.assign(push('Cancel',{width:'75px'}),{onclick:()=>showTopics('index')}));
  topicsPanel.append(el('div',{flex:'none',paddingBottom:'6px'},'Click a topic, then click Display.'),list,row);
 }
 function failure(message){if(!root)build();titleText.textContent='Petz 5 Help';root.setAttribute('aria-label','Petz 5 Help');header.style.display='none';topicsDialog.style.display='none';topicWindow.style.display='flex';body.replaceChildren(el('p',{},message));for(const b of Object.values(buttons))b.disabled=true;}
 async function open(command){
  help??=await (loading??=Promise.resolve(load()));
  if(portTopic)await port();
  if(!root)build();
  for(const b of Object.values(buttons))b.disabled=false;
  titleText.textContent=help.title;
  if(command===3||!current){history=[];current=null;show(help.defaultTopic,null,false);}
  if(command===9&&root.dataset.helpOpen!=='true')showTopics('contents');
  root.dataset.helpOpen='true';root.style.display='block';
 }
 async function port(){
  original??={contents:help.contents,keywords:help.keywords};portIndex??=help.topics.length;
  const topic=await portTopic(help),keywords=[...original.keywords],at=keywords.findIndex(k=>k.text.localeCompare(topic.title,'en',{sensitivity:'base'})>0);
  help.topics[portIndex]=topic;
  help.contents=[{level:1,text:'Petz5 Reframed',topic:null,anchor:null,context:null,open:true},{level:2,text:topic.title,topic:portIndex,anchor:null,context:null},
   {level:1,text:'Petz5 Original',topic:null,anchor:null,context:null,open:true},...original.contents.map(row=>({...row,level:row.level+1}))];
  keywords.splice(at<0?keywords.length:at,0,{text:topic.title,topics:[portIndex]});help.keywords=keywords;
 }
 function quit(){if(root){root.style.display='none';root.dataset.helpOpen='false';}}
 // WinHelpA's request, as browser-windows-shell-platform.js delivers it.
 async function request({file,command}){
  if(command===2){quit();return;}
  const name=file.slice(file.lastIndexOf('\\')+1).toLowerCase();
  if(name!==HELP_FILE){failure(`Cannot find the ${file} file.`);root.style.display='block';return;}
  if(root?.dataset.helpOpen==='true'&&command===9){root.style.display='block';return;}
  try{await open(command);}catch(error){loading=null;failure(`Petz 5 Help could not be loaded (${error.message}). Import it with python -m petz.import_assets --help-only.`);root.style.display='block';root.dataset.helpOpen='true';}
 }
 return{request,quit,diagnostics:()=>({open:root?.dataset.helpOpen==='true',topic:current?.topic??null,history:history.length})};
}
