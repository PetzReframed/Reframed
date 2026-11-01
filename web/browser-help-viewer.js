// Help > Help... and every other DoHelpThing (40a080) call reach WinHelpA,
// which the browser cannot run. This read-only viewer stands in for WinHelp:
// its own movable window inside the game container (the game keeps running,
// as it does beside WinHelp's process), showing the help converted at import
// time from the installation's Petz5.hlp and Petz5.cnt
// (petz/native_help_resources.py, served at /api/native-help).
// - HELP_FORCEFILE (9) opens the file if it is not open: the Help Topics panel
//   (the .cnt contents) over the default topic, as WinHelp 4 shows a help file
//   that has a contents file. HELP_CONTENTS (3) shows the default topic.
//   HELP_QUIT (2) closes the window.
// - Buttons: Help Topics (Contents and Index tabs), Back, << and >> (the
//   topic's browse sequence). Jumps open topics; JumpHtml macros open the
//   address in a new browser tab. Find (full-text search) and Print are not
//   offered.
// Paragraph spacing, indents and tab stops are in the file's units (taken as
// 10 twips: 96/144 px); a tab after a leading bullet picture reaches the first
// stop, and other tabs are a fixed gap.
// Port addition: portTopic(help), when given, returns one more topic (the
// deployment's own help page, browser-help-content.js). Each time the window
// opens it is reread and listed first in Contents and under its title in the
// Index; it has no browse sequence.
const UNIT=96/144,HELP_FILE='petz5.hlp';
export function createBrowserHelpViewer({container,load,portTopic=null}){
 const doc=container?.ownerDocument;if(!doc||typeof load!=='function')throw Error('Browser help viewer requires a game container and a help loader.');
 const el=(tag,style={},text)=>{const e=doc.createElement(tag);Object.assign(e.style,style);if(text!==undefined)e.textContent=text;return e;};
 let help=null,loading=null,root=null,history=[],current=null,body=null,header=null,topicsPanel=null,buttons={},titleText=null,original=null,portIndex=null;
 function build(){
  root=el('section',{position:'absolute',top:'40px',right:'24px',width:'560px',height:'600px',maxWidth:'calc(100% - 48px)',maxHeight:'calc(100% - 60px)',zIndex:'90',display:'flex',flexDirection:'column',background:'ButtonFace',color:'ButtonText',border:'2px solid ButtonShadow',boxShadow:'2px 2px 8px #0006',resize:'both',overflow:'hidden',font:'12px Tahoma, Arial, sans-serif'});
  root.dataset.helpViewer='true';root.setAttribute('role','dialog');root.setAttribute('aria-modal','false');
  const bar=el('div',{display:'flex',alignItems:'center',height:'24px',padding:'0 4px',background:'ActiveCaption',color:'CaptionText',fontWeight:'bold',cursor:'move',userSelect:'none',flex:'none'});
  titleText=el('span',{flex:'1'},'Petz 5 Help');
  const close=el('button',{height:'20px',width:'22px'},'×');close.type='button';close.setAttribute('aria-label','Close');close.addEventListener('click',quit);
  bar.append(titleText,close);dragging(bar);
  const tools=el('div',{display:'flex',gap:'4px',padding:'4px',flex:'none'});
  for(const [key,label,action] of [['topics','Help Topics',()=>showTopics('contents')],['back','Back',back],['previous','<<',()=>browse('prev')],['next','>>',()=>browse('next')]]){
   const b=el('button',{padding:'2px 10px'},label);b.type='button';b.addEventListener('click',action);buttons[key]=b;tools.appendChild(b);
  }
  header=el('div',{flex:'none',background:'#ffffc0',borderBottom:'1px solid ButtonShadow',padding:'4px 8px'});header.dataset.helpRegion='nonScroll';
  body=el('div',{flex:'1',overflow:'auto',background:'#fff',color:'#000',padding:'4px 8px'});body.dataset.helpRegion='body';
  const page=el('div',{position:'relative',flex:'1',display:'flex',flexDirection:'column',minHeight:'0'});
  topicsPanel=el('div',{position:'absolute',inset:'0',display:'none',flexDirection:'column',background:'ButtonFace',padding:'6px',gap:'6px'});topicsPanel.dataset.helpTopics='true';
  page.append(header,body,topicsPanel);root.append(bar,tools,page);container.appendChild(root);
 }
 function dragging(bar){
  let start=null;
  bar.addEventListener('pointerdown',e=>{if(e.target!==bar&&e.target!==titleText)return;start={x:e.clientX,y:e.clientY,left:root.offsetLeft,top:root.offsetTop};bar.setPointerCapture(e.pointerId);});
  bar.addEventListener('pointermove',e=>{if(!start)return;Object.assign(root.style,{right:'auto',left:`${start.left+e.clientX-start.x}px`,top:`${Math.max(0,start.top+e.clientY-start.y)}px`});});
  bar.addEventListener('pointerup',()=>{start=null;});
 }
 const font=i=>help.fonts[i]??help.fonts[0];
 function textStyle(node,index){const f=font(index);Object.assign(node.style,{fontFamily:`"${f.face}", Arial, sans-serif`,fontSize:`${f.size*96/72}px`,fontWeight:f.bold?'bold':'normal',fontStyle:f.italic?'italic':'normal',textDecoration:[f.underline&&'underline',f.strike&&'line-through'].filter(Boolean).join(' ')||'none',color:f.color});}
 function runs(list,paragraph,parent){
  let leading=0,atStart=true;
  for(const run of list){
   if(run.t==='text'){const s=el('span');s.textContent=run.text;textStyle(s,run.font);parent.appendChild(s);atStart=false;}
   else if(run.t==='break'){parent.appendChild(el('br'));atStart=true;leading=0;}
   else if(run.t==='image'){const b=help.bitmaps[run.bitmap],img=el('img',{verticalAlign:'middle'});img.src=`data:${b.mime};base64,${b.data}`;img.width=b.width;img.height=b.height;img.alt='';if(run.align!=='inline')img.style.float=run.align;parent.appendChild(img);if(atStart)leading+=b.width;}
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
  const t=help.topics[topic];root.setAttribute('aria-label',`${help.title}: ${t.title}`);root.dataset.helpTopic=String(topic);
  paragraphs(t.nonScroll,header);header.style.display=t.nonScroll.length?'':'none';paragraphs(t.body,body);
  body.scrollTop=0;if(anchor!==null)body.children[anchor]?.scrollIntoView({block:'start'});
  buttons.back.disabled=!history.length;buttons.previous.disabled=t.prev===null;buttons.next.disabled=t.next===null;
  topicsPanel.style.display='none';
 }
 function follow(link){
  if(link.kind==='macro'){const url=/^JumpHtml\(`([^']*)'\)$/.exec(link.macro)?.[1];if(url)doc.defaultView.open(url,'_blank','noopener');return;}
  show(link.topic,link.anchor);
 }
 function back(){if(!history.length)return;show(history.at(-1).topic,history.pop().anchor,false);}
 function browse(key){const next=help.topics[current.topic][key];if(next!==null)show(next);}
 // Help Topics: the Contents tab lists the .cnt books and topics; the Index tab the keywords.
 function showTopics(tab){
  topicsPanel.replaceChildren();topicsPanel.style.display='flex';
  const tabs=el('div',{display:'flex',gap:'4px'}),list=el('div',{flex:'1',overflow:'auto',background:'#fff',color:'#000',border:'1px solid ButtonShadow',padding:'4px'}),actions=el('div',{display:'flex',justifyContent:'flex-end',gap:'6px'});
  list.setAttribute('role','tree');
  for(const [key,label] of [['contents','Contents'],['index','Index']]){const b=el('button',{padding:'2px 12px',fontWeight:key===tab?'bold':'normal'},label);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(key===tab));b.addEventListener('click',()=>showTopics(key));tabs.appendChild(b);}
  let chosen=null;const display=el('button',{padding:'2px 14px'},'Display'),cancel=el('button',{padding:'2px 14px'},'Cancel');display.type=cancel.type='button';
  cancel.addEventListener('click',()=>{if(current)topicsPanel.style.display='none';else quit();});
  const choose=(row,action)=>{for(const r of list.querySelectorAll('[aria-selected]')){const on=r===row;r.setAttribute('aria-selected',String(on));r.style.background=on?'Highlight':'';r.style.color=on?'HighlightText':'';}chosen=action;};
  display.addEventListener('click',()=>chosen?.());
  if(tab==='contents'){
   let book=null;
   for(const row of help.contents){
    const item=el('div',{padding:'1px 4px',cursor:'default',whiteSpace:'nowrap'});item.setAttribute('role','treeitem');item.setAttribute('aria-selected','false');item.dataset.helpRow=row.text;
    if(row.topic===null){
     const children=el('div',{display:'none',paddingLeft:'18px'});children.setAttribute('role','group');item.textContent=`📕 ${row.text}`;item.setAttribute('aria-expanded','false');
     const toggle=()=>{const open=children.style.display==='none';children.style.display=open?'':'none';item.setAttribute('aria-expanded',String(open));item.textContent=`${open?'📖':'📕'} ${row.text}`;};
     item.addEventListener('click',()=>choose(item,toggle));item.addEventListener('dblclick',toggle);list.append(item,children);book=children;
    }else{
     item.textContent=`❔ ${row.text}`;const open=()=>show(row.topic,row.anchor);item.addEventListener('click',()=>choose(item,open));item.addEventListener('dblclick',open);(row.level>1&&book?book:list).appendChild(item);
    }
   }
  }else{
   const input=el('input',{width:'100%',boxSizing:'border-box'});input.setAttribute('aria-label','Type the first few letters of the word you are looking for');
   const words=el('div',{flex:'1',overflow:'auto'});words.setAttribute('role','listbox');
   const open=keyword=>{if(keyword.topics.length===1){show(keyword.topics[0]);return;}listFound(keyword);};
   for(const keyword of help.keywords){const item=el('div',{padding:'1px 4px',cursor:'default'},keyword.text);item.setAttribute('role','option');item.setAttribute('aria-selected','false');item.addEventListener('click',()=>choose(item,()=>open(keyword)));item.addEventListener('dblclick',()=>open(keyword));words.appendChild(item);}
   input.addEventListener('input',()=>{const wanted=input.value.toLowerCase(),index=help.keywords.findIndex(k=>k.text.toLowerCase().startsWith(wanted));if(index>=0){const item=words.children[index];choose(item,()=>open(help.keywords[index]));item.scrollIntoView({block:'nearest'});}});
   list.append(input,words);Object.assign(list.style,{display:'flex',flexDirection:'column',gap:'4px'});
  }
  actions.append(display,cancel);topicsPanel.append(tabs,list,actions);
 }
 // Topics Found: a keyword shared by several topics.
 function listFound(keyword){
  topicsPanel.replaceChildren();
  const list=el('div',{flex:'1',overflow:'auto',background:'#fff',color:'#000',border:'1px solid ButtonShadow',padding:'4px'});list.setAttribute('role','listbox');list.setAttribute('aria-label','Topics Found');
  for(const topic of keyword.topics){const item=el('div',{padding:'1px 4px',cursor:'default'},help.topics[topic].title);item.setAttribute('role','option');item.addEventListener('dblclick',()=>show(topic));item.addEventListener('click',()=>show(topic));list.appendChild(item);}
  const cancel=el('button',{padding:'2px 14px',alignSelf:'flex-end'},'Cancel');cancel.type='button';cancel.addEventListener('click',()=>showTopics('index'));
  topicsPanel.append(el('div',{fontWeight:'bold'},'Topics Found'),list,cancel);
 }
 function failure(message){if(!root)build();titleText.textContent='Petz 5 Help';root.setAttribute('aria-label','Petz 5 Help');header.style.display='none';topicsPanel.style.display='none';body.replaceChildren(el('p',{},message));for(const b of Object.values(buttons))b.disabled=true;}
 async function open(command){
  help??=await (loading??=Promise.resolve(load()));
  if(portTopic)await port();
  if(!root)build();
  for(const b of Object.values(buttons))b.disabled=false;
  titleText.textContent=help.title;
  if(command===3||!current){history=[];current=null;show(help.defaultTopic,null,false);}
  if(command===9&&root.dataset.helpOpen!=='true')showTopics('contents');
  root.dataset.helpOpen='true';root.style.display='flex';
 }
 async function port(){
  original??={contents:help.contents,keywords:help.keywords};portIndex??=help.topics.length;
  const topic=await portTopic(help),keywords=[...original.keywords],at=keywords.findIndex(k=>k.text.localeCompare(topic.title,'en',{sensitivity:'base'})>0);
  help.topics[portIndex]=topic;help.contents=[{level:1,text:topic.title,topic:portIndex,anchor:null,context:null},...original.contents];
  keywords.splice(at<0?keywords.length:at,0,{text:topic.title,topics:[portIndex]});help.keywords=keywords;
 }
 function quit(){if(root){root.style.display='none';root.dataset.helpOpen='false';}}
 // WinHelpA's request, as browser-windows-shell-platform.js delivers it.
 async function request({file,command}){
  if(command===2){quit();return;}
  const name=file.slice(file.lastIndexOf('\\')+1).toLowerCase();
  if(name!==HELP_FILE){failure(`Cannot find the ${file} file.`);root.style.display='flex';return;}
  if(root?.dataset.helpOpen==='true'&&command===9){root.style.display='flex';return;}
  try{await open(command);}catch(error){loading=null;failure(`Petz 5 Help could not be loaded (${error.message}). Import it with python -m petz.import_assets --help-only.`);root.style.display='flex';root.dataset.helpOpen='true';}
 }
 return{request,quit,diagnostics:()=>({open:root?.dataset.helpOpen==='true',topic:current?.topic??null,history:history.length})};
}
