import {classicPortPanel} from '../shared/browser-classic-dialog-style.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
// Editable Help and About (port addition). web/content/help-menu.json lists the
// Help menu rows. The page of the Help action (20020, help.md) becomes one
// extra topic of the original help window (browser-help-viewer.js), drawn like
// the converted Petz5.hlp topics; the page of the About action (20024,
// about.md) is a box above the original About Petz 5 dialog (dialog 129).
// Both pages are reread each time their window opens.
const PAGE=/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/,KEY=/^[a-z][a-z0-9_]*$/;
const NATIVE=new Set([20020,20021,20022,20024,20025]),HELP=20020,ABOUT=20024;
function external(value){if(typeof value!=='string'||!/^https?:\/\//i.test(value))return false;try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
// A row is a separator, a url, or a nativeCommand; a page goes with the Help or
// About action. A version 1 row with only a page (the former browser panel)
// keeps working when its command is 20020 or 20024: it becomes that action.
export function validateBrowserHelpMenu(value){
 if(!value||value.version!==1||!Array.isArray(value.items))throw TypeError('Help menu requires version 1 and an items array.');
 const keys=new Set(),commands=new Set(),pages=new Map();
 const items=value.items.map((item,index)=>{
  const fail=message=>{throw TypeError(`Help menu item ${index+1}: ${message}`);};
  if(!item||typeof item!=='object'||Array.isArray(item))fail('expected an object.');
  if(item.separator===true){if(Object.keys(item).length!==1)fail('separator cannot have an action.');return Object.freeze({separator:true});}
  if(Object.keys(item).some(k=>!['key','label','command','page','url','nativeCommand','action'].includes(k)))fail('unknown field.');
  if(typeof item.key!=='string'||!KEY.test(item.key)||keys.has(item.key))fail('key must be unique lowercase letters, digits and underscores.');
  if(typeof item.label!=='string'||!item.label.trim()||/[\u0000-\u001f\u007f]/.test(item.label))fail('label must be nonempty text.');
  if(!Number.isInteger(item.command)||(!NATIVE.has(item.command)&&(item.command<61300||item.command>61399))||commands.has(item.command))fail('command must be a unique native Help ID or an integer from 61300 to 61399.');
  const url=Object.hasOwn(item,'url'),page=Object.hasOwn(item,'page');
  if(Object.hasOwn(item,'action')){
   if(item.action==='licence'){
    if(item.key!=='licence'||item.command!==61311||!page||typeof item.page!=='string'||!PAGE.test(item.page)||url||Object.hasOwn(item,'nativeCommand'))fail('licence must use key licence, command 61311 and a safe Markdown page only.');
    keys.add(item.key);commands.add(item.command);return Object.freeze({...item});
   }
   // Report a Bug... (port addition): the page's bug report dialog (browser-bug-report-dialog.js).
   if(item.action==='bug-report'){
    if(item.key!=='report_a_bug'||item.command!==61312||url||page||Object.hasOwn(item,'nativeCommand'))fail('bug-report must use key report_a_bug and command 61312 without another action.');
    keys.add(item.key);commands.add(item.command);return Object.freeze({...item});
   }
   if(item.action!=='about-host'||item.command!==61310||url||page||Object.hasOwn(item,'nativeCommand'))fail('about-host must use command 61310 without another action.');
   keys.add(item.key);commands.add(item.command);return Object.freeze({...item});
  }
  if(url&&(page||Object.hasOwn(item,'nativeCommand')))fail('a url row cannot have a page or nativeCommand.');
  if(url&&!external(item.url))fail('url must be an absolute HTTP or HTTPS address without credentials.');
  const native=url?undefined:item.nativeCommand??(page&&(item.command===HELP||item.command===ABOUT)?item.command:undefined);
  if(!url&&native===undefined)fail(page?'page needs nativeCommand 20020 (Help) or 20024 (About); the separate page panel was removed.':'choose url or nativeCommand.');
  if(!url&&!NATIVE.has(native))fail('unsupported native Help command.');
  if(page){
   if(typeof item.page!=='string'||!PAGE.test(item.page))fail('page must be a lowercase Markdown basename such as help.md.');
   if(native!==HELP&&native!==ABOUT)fail('page is shown only by the Help (20020) and About (20024) actions.');
   if(pages.has(native)&&pages.get(native)!==item.page)fail(`only one page can join the ${native===HELP?'Help':'About'} window.`);
   pages.set(native,item.page);
  }
  keys.add(item.key);commands.add(item.command);return Object.freeze(url?{...item}:{...item,nativeCommand:native});
 });
 return Object.freeze({version:1,items:Object.freeze(items),helpPage:pages.get(HELP)??null,aboutPage:pages.get(ABOUT)??null});
}
export async function loadBrowserHelpMenu(fetchImpl=globalThis.fetch){
 const response=await fetchImpl('/content/help-menu.json',{cache:'no-store'});
 if(!response.ok)throw Error(`Help menu could not be loaded (HTTP ${response.status}).`);
 return validateBrowserHelpMenu(await response.json());
}
export async function loadBrowserHelpPage(page,fetchImpl=globalThis.fetch){
 if(!PAGE.test(page))throw TypeError('Help page must be a lowercase Markdown basename.');
 const response=await fetchImpl(`/content/${page}`,{cache:'no-store'});
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 return response.text();
}

// Deliberately small Markdown subset: headings, paragraphs, flat lists, fenced
// code, bold, emphasis, inline code and links to HTTP/HTTPS addresses. HTML is
// always literal text; a link to another page shows its text only.
function inlines(text){
 const out=[],pattern=/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)]+\))/g;let at=0;
 for(const match of text.matchAll(pattern)){
  if(match.index>at)out.push({t:'text',text:text.slice(at,match.index)});
  const token=match[0];
  if(token[0]==='`')out.push({t:'code',text:token.slice(1,-1)});
  else if(token.startsWith('**'))out.push({t:'strong',text:token.slice(2,-2)});
  else if(token[0]==='*')out.push({t:'em',text:token.slice(1,-1)});
  else{const [,label,url]=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);out.push(external(url)?{t:'link',text:label,url}:{t:'text',text:PAGE.test(url)?label:token});}
  at=match.index+token.length;
 }
 if(at<text.length)out.push({t:'text',text:text.slice(at)});
 return out;
}
// Optional front matter: a first line "---", "key: value" lines, then "---".
// Only title is read (the About window's caption); it is never shown as text.
function frontMatter(source){
 const lines=String(source).replace(/\r\n?/g,'\n').split('\n');if(lines[0]?.trim()!=='---')return{title:null,body:lines};
 const end=lines.findIndex((l,i)=>i>0&&l.trim()==='---');if(end<0)return{title:null,body:lines};
 const title=lines.slice(1,end).map(l=>/^title\s*:(.*)$/i.exec(l)?.[1].trim()).find(t=>t!==undefined);
 return{title:title||null,body:lines.slice(end+1)};
}
function blocks(source){
 const lines=frontMatter(source).body,out=[];let paragraph=[],number=0;
 const flush=()=>{if(paragraph.length){out.push({type:'paragraph',inlines:inlines(paragraph.join(' '))});paragraph=[];}};
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^```/.test(line)){flush();number=0;const code=[];while(++i<lines.length&&!/^```/.test(lines[i]))code.push(lines[i]);out.push({type:'code',text:code.join('\n')});continue;}
  if(!line.trim()){flush();number=0;continue;}
  const heading=/^(#{1,6})\s+(.+)$/.exec(line),entry=/^\s*(?:([-*])|\d+\.)\s+(.+)$/.exec(line);
  if(heading){flush();number=0;out.push({type:'heading',level:heading[1].length,inlines:inlines(heading[2])});}
  else if(entry){flush();const ordered=!entry[1];number=ordered?(out.at(-1)?.type==='item'&&out.at(-1).ordered?number+1:1):0;out.push({type:'item',ordered,number,inlines:inlines(entry[2])});}
  else{number=0;paragraph.push(line.trim());}
 }
 flush();return out;
}
const plain=list=>list.map(x=>x.text).join('');
// The page's first top-level heading is its title.
function titled(source){const all=blocks(source),at=all.findIndex(b=>b.type==='heading'&&b.level===1);return at<0?{title:null,rest:all}:{title:plain(all[at].inlines),rest:all.filter((_,i)=>i!==at)};}

// Help: the page as one more topic of the converted help file, with the fonts
// and paragraph metrics of its own topics: the title as the default topic's
// non-scrolling heading, paragraphs as its body text, subheadings as its bold
// subheadings, list entries as its bulleted steps (bullet picture, then a tab
// to the first stop), and links as its www.petz.com link (JumpHtml macro).
export function browserHelpPortTopic(source,help,page){
 const fonts=help.fonts,model=help.topics[help.defaultTopic],text=list=>list.flatMap(p=>p.runs).find(r=>r.t==='text');
 const titleParagraph=model.nonScroll.find(p=>text([p]))??model.body[0],bodyParagraph=model.body.find(p=>text([p]))??titleParagraph;
 const bulleted=help.topics.flatMap(t=>t.body).find(p=>p.runs[0]?.t==='image'&&p.runs.some(r=>r.t==='tab'));
 const metrics=p=>({align:p.align,spaceAbove:p.spaceAbove,spaceBelow:p.spaceBelow,leftIndent:p.leftIndent,rightIndent:p.rightIndent,firstIndent:p.firstIndent,tabs:[...p.tabs]});
 const heading=text(model.nonScroll)?.font??0,body=text(model.body)?.font??0;
 const variant=change=>{const want={...fonts[body],...change};let i=fonts.findIndex(f=>Object.keys(want).every(k=>f[k]===want[k]));if(i<0){i=fonts.length;fonts.push(want);}return i;};
 const fontOf={text:body,code:body,strong:variant({bold:true}),em:variant({italic:true})},link=variant({underline:true,color:'#0000ff'});
 const runs=(list,base=body)=>list.map(x=>x.t==='link'?{t:'link',kind:'macro',topic:null,macro:`JumpHtml(\`${x.url}')`,runs:[{t:'text',text:x.text,font:link}],anchor:null}:{t:'text',text:x.text,font:x.t==='text'&&base!==body?base:fontOf[x.t]});
 const paragraph=(p,list)=>({...metrics(p),runs:list});
 let {title,rest}=typeof source==='string'?titled(source):{title:null,rest:[{type:'paragraph',inlines:[{t:'text',text:`This page could not be loaded (${source?.message??source}).`}]}]};
 title??=page.replace(/\.md$/,'');
 const out=rest.map(b=>{
  if(b.type==='heading')return paragraph(titleParagraph,runs(b.inlines,fontOf.strong));
  if(b.type==='code')return paragraph(bodyParagraph,[{t:'text',text:b.text,font:body}]);
  if(b.type==='item'){
   const mark=b.ordered?{t:'text',text:`${b.number}.`,font:body}:bulleted?{...bulleted.runs[0]}:{t:'text',text:'•',font:body};
   return paragraph(bulleted??bodyParagraph,[mark,{t:'tab'},...runs(b.inlines)]);
  }
  return paragraph(bodyParagraph,runs(b.inlines));
 });
 return {title,offset:null,prev:null,next:null,nonScroll:[paragraph(titleParagraph,[{t:'text',text:title,font:heading}])],body:out};
}

// About: the About Petz 5 window (dialog 129) becomes two classic group boxes,
// "Petz 5 Reframed" with the page in a scrolling white box like the credits list
// box 0x437 below it, and "Petz 5 Original" around that list box. The window is
// placed by browser-intro-dialog-platform.js banner above the original client
// area: the boxes line up with list box 0x437 (5,8,278,114 dialog units: 8 and
// 13 pixels in, 417 wide, 173 tall as whole rows). The "Petz 5 Original" frame
// is drawn over the client's margins, never over a control. The caption is the
// page's front-matter title (browserAboutTitle). Links open a new browser tab.
export const BROWSER_ABOUT_TITLE='About Petz 5 Reframed';
export function browserAboutTitle(source){return (typeof source==='string'&&frontMatter(source).title)||BROWSER_ABOUT_TITLE;}
export function createBrowserAboutBox(doc,source,open=url=>doc.defaultView.open(url,'_blank','noopener,noreferrer'),{standalone=false,title='Petz 5 Reframed'}={}){
 const node=(tag,style=null,text)=>{const e=doc.createElement(tag);if(style)Object.assign(e.style,style);if(text!==undefined)e.textContent=text;return e;}; //a worker reaches each page object by a synchronous call
 const group=(title,style)=>{const g=node('div',style),frame=node('span',{pointerEvents:'none'}),label=node('span',null,title);g.className='nd-group';frame.className='nd-frame';label.className='nd-label';g.setAttribute('role','group');g.setAttribute('aria-label',title);g.append(frame,label);return g;};
 const rest=typeof source==='string'?blocks(source):null,links=[];
 const box=node('div',{padding:'6px 3px 8px',zIndex:'1'}),ours=group(title,{position:'relative',padding:'13px 4px 6px 5px'});
 const list=node('div',{position:'relative',height:'108px',overflowY:'scroll',boxSizing:'border-box',overflowWrap:'anywhere'}); //8 whole 13-pixel rows, as the list box below
 list.className='nd-list nd-sunken nd-scroll';box.dataset.portAbout='true';list.dataset.portAboutList='true';
 const write=(parent,inlines)=>{for(const x of inlines){
  if(x.t==='link'){
   const a=node('a',{color:'#0000ff',textDecoration:'underline',cursor:'pointer'},x.text);a.tabIndex=0;a.title=x.url;a.dataset.href=x.url;a.setAttribute('role','link');
   // No href (no default action, which a worker's listener could not cancel): a click, or Enter on the focused link, opens the tab (noopener, noreferrer).
   a.addEventListener('click',event=>{event.preventDefault();open(x.url);});a.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();open(x.url);}});
   links.push(a);parent.append(a);
  }else parent.append(node(x.t==='strong'?'b':x.t==='em'?'i':'span',null,x.text));
 }};
 if(rest===null){const message=node('div',{padding:'0 2px'},`This page could not be loaded (${source?.message??source}).`);message.setAttribute('role','alert');list.append(message);}
 else rest.forEach((b,i)=>{
  const line=node('div',{padding:'0 2px',marginTop:!i?'0':b.type==='item'&&rest[i-1].type==='item'?'1px':'5px'});
  if(b.type==='heading'){line.style.fontWeight='bold';write(line,b.inlines);}
  else if(b.type==='code'){line.style.whiteSpace='pre-wrap';line.textContent=b.text;}
  else if(b.type==='item'){Object.assign(line.style,{paddingLeft:'16px',textIndent:'-14px'});line.append(node('span',{display:'inline-block',width:'14px',textIndent:'0'},b.ordered?`${b.number}.`:'•'));write(line,b.inlines);}
  else write(line,b.inlines);
  list.append(line);
 });
 ours.append(list);box.append(ours);
 // "Petz 5 Original": from 2 pixels above the client to 4 below the list box, 3 pixels in from each side.
 if(!standalone)box.append(group('Petz 5 Original',{position:'absolute',left:'3px',right:'3px',top:'calc(100% - 2px)',height:'193px',pointerEvents:'none'}));
 // The Licence window (standalone): its one group box fills the window above OK, and only the list scrolls.
 if(standalone){const fill={display:'flex',flexDirection:'column',flex:'1 1 0',minHeight:'0'};Object.assign(box.style,fill);Object.assign(ours.style,fill);Object.assign(list.style,{flex:'1 1 0',minHeight:'0',height:'auto'});box.dataset.portAbout='licence';}
 return {node:box,list,focusable:links};
}

// Help > Licence... (port addition): a separate port-owned page in the About window's look; the original About
// keeps its native credits and ID. The window has About's size (438 by 429) and the box of createBrowserAboutBox
// (standalone): one group box, titled by the page's front matter, whose scrolling white box fills the window
// above OK; OK is where About has its OK (78 by 28, 25 pixels in from the right and 17 up from the bottom of the
// client). Small screens (a page narrower than 1056 pixels, docs petz/interface/touch-and-phone.md "Small-screen game layout"): the same
// window fits the game's area with 8-pixel margins, as About's fitted window does, with 14-pixel text and OK 44
// pixels tall, below the menu bar's 22-pixel row (the overlay's top padding), which it leaves uncovered.
// The page's Content-Security-Policy blocks <style> elements, so these rules are a constructed sheet.
const LICENCE_STYLE='[data-licence] .nd-window .nd-push{width:78px;height:28px}@media(max-width:1055.98px){[data-licence] [data-port-about-list]{font-size:14px;line-height:20px}[data-licence] .nd-window .nd-push{height:44px;font-size:14px}[data-licence] .nd-window select.nd-combo{height:44px;font-size:14px;background-position:right 2px center}[data-licence]{padding-top:30px!important}}';
async function appendModCredits(doc,list,links,t,installedMods,dialog,alive){
 const node=(tag,text)=>{const el=doc.createElement(tag);el.textContent=text;return el;};
 const failure=parent=>{const row=node('div',t('licence.modUnavailable'));row.setAttribute('role','alert');parent.append(row);};
 let service,packs;
 try{service=await installedMods();if(!alive())return;({packs}=await service.state());}
 catch{if(alive())failure(list);return;}
 if(!alive()||!packs.length)return;
 const heading=node('div',t('licence.installedMods'));heading.style.fontWeight='bold';heading.style.marginTop='5px';
 const picker=doc.createElement('select');picker.className='nd-combo';picker.setAttribute('aria-label',heading.textContent);picker.style.maxWidth='100%';
 const option=(select,value,label)=>{const row=node('option',label);row.value=value;select.append(row);};
 option(picker,'',t('licence.selectMod'));
 for(const pack of packs)option(picker,pack.key,pack.name+' ('+pack.key+')');
 list.append(heading,picker);links.push(picker);
 let selection=0,details,noticePicker;
 picker.addEventListener('change',async()=>{
  const request=++selection;
  dialog.pendingCredits?.abort();
  if(noticePicker){links.splice(links.indexOf(noticePicker),1);noticePicker=null;}
  details?.remove();if(!picker.value)return;
  details=node('div',t('licence.loading'));list.append(details);
  const current=()=>alive()&&selection===request;
  let credits;
  const read=new AbortController();dialog.pendingCredits=read;
  try{credits=await service.credits(picker.value,{signal:read.signal});}
  catch{if(current()){details.textContent='';failure(details);}return;}
  finally{if(dialog.pendingCredits===read)dialog.pendingCredits=null;}
  if(!current())return;
  details.textContent='';
  details.append(node('div',t('mods.details.by',{authors:credits.authors.join(', ')})),node('div',t('mods.details.license',{license:credits.license})));
  if(!credits.notices.length)return;
  noticePicker=doc.createElement('select');noticePicker.className='nd-combo';noticePicker.setAttribute('aria-label',t('licence.notice'));noticePicker.style.maxWidth='100%';
  option(noticePicker,'',t('licence.selectNotice'));
  for(const [index,notice] of credits.notices.entries())option(noticePicker,String(index),notice.path);
  const text=node('div','');text.style.whiteSpace='pre-wrap';
  noticePicker.addEventListener('change',()=>{if(current())text.textContent=noticePicker.value===''?'':credits.notices[Number(noticePicker.value)].text;});
  details.append(noticePicker,text);links.push(noticePicker);
 });
}
const licenceStyled=new WeakSet();
function installLicenceStyle(doc){if(licenceStyled.has(doc))return;const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync(LICENCE_STYLE);doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];licenceStyled.add(doc);}
export function createBrowserLicenceDialog({container,installedMods=null,i18n=createBrowserI18n(),fetch:fetchImpl=(...args)=>container.ownerDocument.defaultView.fetch(...args)}={}){
 const doc=container.ownerDocument,t=i18n.t;let active=null,revision=0;
 function close(){revision++;if(!active)return;const {overlay,previous,pendingCredits}=active;active=null;pendingCredits?.abort();overlay.remove();if(previous?.isConnected)previous.focus();}
 async function open(page='licence.md'){
  if(!PAGE.test(page))throw TypeError('Licence page must be a lowercase Markdown basename.');
  close();const current=revision,previous=doc.activeElement,overlay=doc.createElement('div'),{dialog,body}=classicPortPanel(doc,t('licence.title'),close,t('dialog.closeWindow'));installLicenceStyle(doc);
  overlay.dataset.licence='true';Object.assign(overlay.style,{position:'absolute',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'8px',boxSizing:'border-box'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('licence.title'));dialog.tabIndex=-1;Object.assign(dialog.style,{width:'438px',height:'429px'});
  Object.assign(body.style,{display:'flex',flexDirection:'column',overflow:'hidden',padding:'0'});
  const content=doc.createElement('div'),loading=doc.createElement('div'),footer=doc.createElement('div'),done=doc.createElement('button');done.type='button';done.className='nd-push nd-default';done.textContent=t('licence.ok');
  Object.assign(content.style,{display:'flex',flexDirection:'column',flex:'1 1 0',minHeight:'0'});loading.style.padding='8px 11px';loading.textContent=t('licence.loading');content.appendChild(loading);
  Object.assign(footer.style,{display:'flex',justifyContent:'flex-end',flex:'none',padding:'19px 25px 17px 0'});
  done.addEventListener('click',close);footer.appendChild(done);body.appendChild(content);body.appendChild(footer);
  let links=[];
  for(const type of ['pointerdown','pointerup','pointermove','click','dblclick','contextmenu','wheel','keyup'])overlay.addEventListener(type,event=>event.stopPropagation());
  overlay.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();close();}else if(event.key==='Tab'){event.preventDefault();const targets=[...links.filter(link=>link.isConnected),done],index=targets.indexOf(doc.activeElement),next=index<0?(event.shiftKey?targets.length-1:0):(index+(event.shiftKey?-1:1)+targets.length)%targets.length;targets[next].focus();}});
  overlay.appendChild(dialog);container.appendChild(overlay);active={overlay,previous};done.focus();
  let source;try{source=await loadBrowserHelpPage(page,fetchImpl);}catch(error){source=error;}
  if(current!==revision||active?.overlay!==overlay)return false;
  const title=typeof source==='string'?(frontMatter(source).title||t('licence.title')):t('licence.title');
  const rendered=createBrowserAboutBox(doc,source,undefined,{standalone:true,title});links=rendered.focusable;loading.remove();content.appendChild(rendered.node);
  if(installedMods)await appendModCredits(doc,rendered.list,links,t,installedMods,active,()=>revision===current);
  return revision===current;
 }
 return Object.freeze({open,close,dispose:close});
}
