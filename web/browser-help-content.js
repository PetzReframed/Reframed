// Editable, page-owned Help content. Native Help/About remain separate actions.
const PAGE=/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/,KEY=/^[a-z][a-z0-9_]*$/;
const NATIVE=new Set([20020,20021,20022,20024,20025]);
function external(value){if(typeof value!=='string'||!/^https?:\/\//i.test(value))return false;try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
export function validateBrowserHelpMenu(value){
 if(!value||value.version!==1||!Array.isArray(value.items))throw TypeError('Help menu requires version 1 and an items array.');
 const keys=new Set(),commands=new Set();
 const items=value.items.map((item,index)=>{
  const fail=message=>{throw TypeError(`Help menu item ${index+1}: ${message}`);};
  if(!item||typeof item!=='object'||Array.isArray(item))fail('expected an object.');
  if(item.separator===true){if(Object.keys(item).length!==1)fail('separator cannot have an action.');return Object.freeze({separator:true});}
  if(Object.keys(item).some(k=>!['key','label','command','page','url','nativeCommand'].includes(k)))fail('unknown field.');
  if(typeof item.key!=='string'||!KEY.test(item.key)||keys.has(item.key))fail('key must be unique lowercase letters, digits and underscores.');
  if(typeof item.label!=='string'||!item.label.trim()||/[\u0000-\u001f\u007f]/.test(item.label))fail('label must be nonempty text.');
  if(!Number.isInteger(item.command)||(!NATIVE.has(item.command)&&(item.command<61300||item.command>61399))||commands.has(item.command))fail('command must be a unique native Help ID or an integer from 61300 to 61399.');
  if(['page','url','nativeCommand'].filter(k=>Object.hasOwn(item,k)).length!==1)fail('choose exactly one page, url or nativeCommand.');
  if(Object.hasOwn(item,'page')&&(typeof item.page!=='string'||!PAGE.test(item.page)))fail('page must be a lowercase Markdown basename such as help.md.');
  if(Object.hasOwn(item,'url')&&!external(item.url))fail('url must be an absolute HTTP or HTTPS address without credentials.');
  if(Object.hasOwn(item,'nativeCommand')&&!NATIVE.has(item.nativeCommand))fail('unsupported native Help command.');
  keys.add(item.key);commands.add(item.command);return Object.freeze({...item});
 });
 return Object.freeze({version:1,items:Object.freeze(items)});
}
export async function loadBrowserHelpMenu(fetchImpl=globalThis.fetch){
 const response=await fetchImpl('/content/help-menu.json',{cache:'no-store'});
 if(!response.ok)throw Error(`Help menu could not be loaded (HTTP ${response.status}).`);
 return validateBrowserHelpMenu(await response.json());
}

// Deliberately small Markdown subset: headings, paragraphs, flat lists, fenced
// code, emphasis, inline code and safe links. HTML is always literal text.
function renderMarkdown(doc,parent,source,navigate){
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function inline(target,text){
  const pattern=/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)]+\))/g;let at=0;
  for(const match of text.matchAll(pattern)){
   if(match.index>at)target.appendChild(node('span',text.slice(at,match.index)));
   const token=match[0];let e;
   if(token[0]==='`')e=node('code',token.slice(1,-1));
   else if(token.startsWith('**'))e=node('strong',token.slice(2,-2));
   else if(token[0]==='*')e=node('em',token.slice(1,-1));
   else{const [,label,url]=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);if(PAGE.test(url)||external(url)){e=node('a',label);e.href=PAGE.test(url)?`/content/${url}`:url;if(PAGE.test(url))e.addEventListener('click',event=>{event.preventDefault();void navigate(url,label);});else{e.target='_blank';e.rel='noopener noreferrer';}}else e=node('span',token);}
   target.appendChild(e);at=match.index+token.length;
  }
  if(at<text.length)target.appendChild(node('span',text.slice(at)));
 }
 const lines=String(source).replace(/\r\n?/g,'\n').split('\n');let paragraph=[],list=null;
 const flush=()=>{if(paragraph.length){const p=node('p');inline(p,paragraph.join(' '));parent.appendChild(p);paragraph=[];}};
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^```/.test(line)){flush();list=null;const code=[];while(++i<lines.length&&!/^```/.test(lines[i]))code.push(lines[i]);const pre=node('pre');pre.appendChild(node('code',code.join('\n')));Object.assign(pre.style,{whiteSpace:'pre-wrap',overflowWrap:'anywhere'});parent.appendChild(pre);continue;}
  if(!line.trim()){flush();list=null;continue;}
  const heading=/^(#{1,6})\s+(.+)$/.exec(line),entry=/^\s*(?:([-*])|\d+\.)\s+(.+)$/.exec(line);
  if(heading){flush();list=null;const h=node(`h${heading[1].length}`);inline(h,heading[2]);parent.appendChild(h);}
  else if(entry){flush();const tag=entry[1]?'ul':'ol';if(!list||list.tag!==tag){list={tag,element:node(tag)};parent.appendChild(list.element);}const li=node('li');inline(li,entry[2]);list.element.appendChild(li);}
  else{list=null;paragraph.push(line.trim());}
 }
 flush();
}

export function createBrowserHelpContentViewer({container,fetchImpl}){
 const doc=container?.ownerDocument;if(!doc||typeof fetchImpl!=='function')throw TypeError('Help content requires a DOM container and fetch.');
 let active=null,disposed=false;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return;active=null;p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 async function open(item){
  if(disposed)return;
  const checked=validateBrowserHelpMenu({version:1,items:[item]}).items[0];
  if(checked.url){doc.defaultView.open(checked.url,'_blank','noopener,noreferrer');return;}
  if(!checked.page)throw TypeError('The content viewer requires a page or URL action.');
  close();const previous=doc.activeElement,overlay=node('div'),dialog=node('section'),title=node('div',checked.label.replace(/&/g,'')),body=node('div','Loading…'),button=node('button','Close');
  overlay.dataset.browserHelpContent=checked.key;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title.textContent);dialog.setAttribute('aria-busy','true');dialog.tabIndex=-1;
  Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'#0003'});
  Object.assign(dialog.style,{width:'640px',maxWidth:'100%',maxHeight:'100%',boxSizing:'border-box',display:'flex',flexDirection:'column',border:'2px outset #d4d0c8',borderRadius:'0',background:'#d4d0c8',color:'#000',font:'13px Tahoma, sans-serif',boxShadow:'3px 3px 0 #0005'});
  Object.assign(title.style,{padding:'5px 8px',background:'#000080',color:'#fff',fontWeight:'bold',flex:'none'});
  Object.assign(body.style,{padding:'12px 16px',overflow:'auto',minHeight:'0',background:'#fff',color:'#000',overflowWrap:'anywhere'});
  button.type='button';Object.assign(button.style,{alignSelf:'flex-end',margin:'8px',padding:'4px 18px',border:'2px outset #d4d0c8',borderRadius:'0',background:'#d4d0c8',color:'#000',font:'inherit',flex:'none'});button.addEventListener('click',close);
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,event=>event.stopPropagation());
  overlay.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();close();}else if(event.key==='Tab'){const focusable=[...dialog.querySelectorAll('a,button')],first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){event.preventDefault();last.focus();}else if(!event.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){event.preventDefault();first.focus();}}});
  dialog.appendChild(title);dialog.appendChild(body);dialog.appendChild(button);overlay.appendChild(dialog);container.appendChild(overlay);const p={overlay,dialog,body,previous};active=p;button.focus();
  try{const response=await fetchImpl(`/content/${checked.page}`,{cache:'no-store'});if(!response.ok)throw Error(`HTTP ${response.status}`);const text=await response.text();if(active!==p)return;body.replaceChildren();renderMarkdown(doc,body,text,(page,label)=>open({...checked,page,label}));}
  catch(error){if(active===p){body.replaceChildren();const message=node('p',`This page could not be loaded (${error?.message??error}).`);message.setAttribute('role','alert');body.appendChild(message);}}
  finally{if(active===p)dialog.setAttribute('aria-busy','false');}
 }
 return{open,close,dispose(){close();disposed=true;}};
}
