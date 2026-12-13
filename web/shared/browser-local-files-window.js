// The Local Files window both games open from File > Local Files... (Oddballz uses the same window
// and system as Petz 5, shared code and no look-alike). This module is the whole window and nothing of a game: a small
// file explorer inside the game area. Left, the folders; right, the rows of the chosen folder, one line each (a check
// box column, Name, Type, Size and a status column), under a header. Above them Upload..., Download, Rename and
// Delete; below them the chosen folder's note, a status line (which a progress line replaces while something runs),
// the drop area, the list of what happened to each added file, the usage line, the game's own summary where it gives
// one, and, for a game that has one, the footer with Reload game. The caption's X and Escape close the window.
// What the window does by itself:
// - Upload... and files dropped anywhere on the window are read one at a time, at most LOCAL_FILES_AT_ONCE in one go,
//   each bounded by bounds.fileBytes, and handed to the game (addFile); a refusal becomes a line of the results list.
//   Files that would take the place of another are asked about once, afterwards (Replace / Skip).
// - One operation runs at a time (run): the controls are disabled, the progress line stands, and whatever happened the
//   game's lists are read again afterwards (refresh) and the window is drawn again.
// - Questions (delete, replace) and the rename box stay in this window, laid over the top of the lists.
// - Keys, with a row chosen: Up, Down, Home and End move, Delete deletes, F2 renames, Enter downloads, Space is the
//   row's check box; Left and Right go between the two lists; Escape leaves a question, then the rename box, then the
//   window; Tab stays inside the window.
// - The window keeps one size whatever is chosen or shown: the lists, the note (as tall as the longest note of any
//   folder), the status lines and the results list have fixed heights and scroll inside, the notice of a pending
//   reload shares the first line's place, and a question or the rename box lies over the lists. A name too long for
//   its column is cut with an ellipsis and shown whole as the row's tooltip.
// - Reload game: the game's restart, with the place the window shows (the folder, the chosen row, where both lists are
//   scrolled, the last results) so that open(place) shows it again as it was; while it cannot be pressed its reason
//   stands beside it.
// - File names are untrusted text: they are only ever set as text. Nothing is sent anywhere.
// Drawn as the other port panels (browser-classic-dialog-style.js) in the layer the options panels use
// (data-browser-options, which the phone layout reflows: browser-mobile-layout.js). The window does not stop a game:
// whether a press beside it reaches the game is the page's own (Petz 5's game area is covered; Oddballz's style sheet
// lets the press through to its playpen).
//
// What a game gives (createLocalFilesWindow's argument):
// - container, i18n, onError(reason).
// - folders: the rows of the folder list, in order, each {id, accepts or unsupported}. Its name is the text
//   localFiles.folder.<id>; its note is localFiles.note.<id> followed by "What files work?" and localFiles.works.<id>
//   for a folder that accepts files, and localFiles.unsupported.<unsupported> for one that does not.
// - bounds: {fileBytes, nameLength}, the largest file read and the longest name typed.
// - openStore(): answers the store the session works on, with close(); the window keeps it as p.store.
// - download({name, bytes}), or null for no downloads.
// - topTool(doc): an element of the game's own for the first line's right end (Petz 5: the game a download is made
//   for), or nothing. tool(doc): one for the toolbar's right end, opposite the four buttons (Petz 5: "Ignore errors").
//   summary(doc): one for the place below the usage line, which keeps one height by itself (Petz 5: what this browser
//   keeps of the site's data), or nothing.
// - reload: false for a game without Reload game. restart(place): its restart, or null (the button then says that the
//   game cannot be reloaded from here). running(): whether a game runs.
// - place(value): checks and bounds what a Reload game left, answering {folder, chosen, list, folders, results} or null.
// - refusal(error, t): the sentence for a refusal. introKey: the text of the first line.
// - session(api): called once per opened window, before it is first drawn; it may add its own fields to api.p. api:
//   {p, t, i18n, doc, view, node, size, megabytes, alive, chosen, run, refuse, message, result, refusedLine, render,
//   focusList, ask, status, progress}. p is the window's state: store, busy, rows, folder, chosen (a row's id),
//   question, renaming, results, adding, loaded, clicked. It answers the game's part:
//   - entries(folder): the rows, each {id, key (null: nothing can be done to it), name, size, status, waiting, current,
//     off, failed, ...}; refresh(): reads the game's lists again; count(folder row): the number beside a folder's name.
//   - texts(entry): [name, type, size, status] as shown; rowName(entry): the row's tooltip and data name (default
//     entry.name); decorate(button, entry); statusColumn(folder): the key of the last column's heading.
//   - check(entry): true or false for a ticked or unticked box, null for no box; pressed(entry, {boxed, twice}): the
//     row was clicked (boxed: on its box, twice: twice within half a second); space(entry): Space, true when taken.
//   - keyRefused(entry, key): Delete, F2 or Enter on a row; true when the game said why not.
//   - downloads(folder), renames(folder), deletes(folder): false where the folder has no such action.
//   - addBegin(), addFile(file, bytes, conflicts), addEnd(): the files of one Upload or drop. addFile stores the file
//     or pushes {found, key, mine, game} to conflicts; a throw is the file's refusal. keep(found, replace): stores a
//     conflict the player answered Replace to. replaceQuestion(question): its text (default: the two sentences).
//   - askDelete(): true when the game asks (or refuses) by itself; deleteQuestion(question): the text; remove(question):
//     deletes, answering the status text. rename(entry, typed, folder), read(entry): likewise ({name, bytes, done: the
//     game's own sentence for the finished download, or none}).
//   - opened(folder): the row chosen when a folder is opened (default none); pending(): changes wait for a reload;
//     usage(): the usage line.
import {classicPortPanel,classicPushButton,classicOptionsFooter} from './browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {createBrowserI18n} from './browser-i18n.js';
import {LocalFileError} from './browser-local-files-core.js';
const MiB=1024*1024,GiB=1024*MiB;
export const LOCAL_FILES_AT_ONCE=32,LOCAL_FILES_RESULTS_KEPT=16;
// A size as the window says it: KB below 1 MiB (at least 1 for a file, which is never empty), MB with one decimal below
// 1 GiB, and GB with one decimal from there, which no file comes near and a browser's quota does.
export const localFilesSize=(t,n)=>n<MiB?t('localFiles.size.kb',{size:n>0?Math.max(1,Math.round(n/1024)):0}):n<GiB?t('localFiles.size.mb',{size:(n/MiB).toFixed(1)}):t('localFiles.size.gb',{size:(n/GiB).toFixed(1)});
export function createLocalFilesWindow({container,folders:listed=[],bounds,openStore,download=null,tool=null,folderActions=[],topTool=null,summary=null,reload:reloads=true,restart=null,running=()=>true,place:reopened=()=>null,refusal,session,introKey='localFiles.intro',i18n=createBrowserI18n(),onError=()=>{}}={}){
 if(!container?.ownerDocument)throw TypeError('Local Files requires a DOM container.');
 const {t}=i18n,doc=container.ownerDocument,view=doc.defaultView;let active=null;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const megabytes=n=>(Math.max(0,n)/MiB).toFixed(1),size=n=>localFilesSize(t,n);
 function close(){const p=active;if(!p)return true;active=null;try{p.store?.close();}catch{}p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();return true;}
 // place: what a Reload game left, to open the window as it was; null for a plain open.
 async function open(place=null){
  close();const back=reopened(place);
  const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,t('localFiles.title'),close,t('dialog.closeWindow'));
  overlay.dataset.browserOptions='local-files';dialog.style.width='760px';
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('localFiles.title'));dialog.tabIndex=-1;
  const p={overlay,dialog,previous,store:null,busy:false,rows:[],folder:back&&listed.some(f=>f.id===back.folder)?back.folder:listed[0].id,chosen:null,question:null,renaming:null,results:back?.results??[],adding:false,next:null,loaded:false,drawn:0,ticking:null,clicked:null};
  let hooks=null;
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  const alive=()=>active===p,controls=[];
  const button=(label,action,allowed=()=>true)=>{const b=classicPushButton(doc,label);controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled&&alive())void action();});return b;};
  const row=(...children)=>{const r=node('div');Object.assign(r.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});r.append(...children);return r;};
  const chosen=()=>hooks.entries(p.folder).find(e=>e.id===p.chosen)??null;
  // Whether the chosen row has a file and its folder the action (downloads, renames, deletes).
  const can=what=>Boolean(chosen()?.key)&&hooks[what]?.(p.folder)!==false;
  // The toolbar.
  const fileInput=node('input');fileInput.type='file';fileInput.multiple=true;fileInput.hidden=true;fileInput.setAttribute('aria-label',t('localFiles.upload.label'));
  const uploadButton=button(t('localFiles.action.upload'),async()=>fileInput.click()),downloadButton=button(t('localFiles.action.download'),()=>save(),()=>typeof download==='function'&&can('downloads')),renameButton=button(t('localFiles.action.rename'),async()=>askRename(),()=>can('renames')),deleteButton=button(t('localFiles.action.delete'),async()=>askDelete(),()=>can('deletes'));
  fileInput.addEventListener('change',()=>{const files=[...(fileInput.files??[])];fileInput.value='';if(files.length&&alive())void add(files);});
  const toolbar=row(uploadButton,downloadButton,renameButton,deleteButton,fileInput);toolbar.dataset.localFilesToolbar='true';toolbar.style.margin='0 0 6px';
  const folderButtons=folderActions.map(action=>{
   const control=button(action.label,()=>action.open(control),()=>p.folder===action.folder&&(!action.allowed||action.allowed()));
   toolbar.append(control);return control;
  });
  const extra=tool?.(doc)??null;if(extra){extra.style.marginLeft='auto';toolbar.append(extra);} //a game's own control, at the toolbar's other end
  // Places that never change size. stack(): elements that share one place, which is as tall as the tallest of them;
  // show() leaves one of them visible. lines(): a fixed number of text lines, scrolling inside.
  const stack=(...children)=>{const s=node('div');Object.assign(s.style,{display:'grid'});for(const c of children){c.style.gridArea='1 / 1';c.style.minWidth='0';s.append(c);}return s;},show=(element,on)=>{element.style.visibility=on?'visible':'hidden';},lines=(element,count)=>Object.assign(element.style,{boxSizing:'content-box',height:count+'lh',overflowY:'auto',overflowWrap:'anywhere'});
  const banner=node('div'),bannerText=node('span',t('localFiles.pending'));banner.dataset.localFilesBanner='true';banner.setAttribute('role','status');Object.assign(banner.style,{display:'flex',alignItems:'center',gap:'6px',padding:'2px 6px',background:'#ffffe1',border:'1px solid #000'});bannerText.style.flex='1 1 auto';banner.append(bannerText);
  // The two panes: list boxes whose rows are buttons.
  const panes=node('div'),folders=node('div'),right=node('div'),header=node('div'),list=node('div');
  Object.assign(panes.style,{position:'relative',display:'flex',flexWrap:'wrap',gap:'6px',alignItems:'stretch'});Object.assign(right.style,{flex:'1000 1 300px',minWidth:'0',display:'flex',flexDirection:'column'});
  folders.className='nd-list nd-sunken nd-scroll';folders.setAttribute('role','listbox');folders.setAttribute('aria-label',t('localFiles.folders'));folders.dataset.localFilesFolders='true';Object.assign(folders.style,{flex:'1 0 140px',minWidth:'0',height:'201px',overflowY:'auto',display:'flex',flexDirection:'column',boxSizing:'border-box'});
  list.className='nd-list nd-sunken nd-scroll';list.setAttribute('role','listbox');list.dataset.localFilesList='true';Object.assign(list.style,{position:'relative',height:'201px',overflowY:'auto',display:'flex',flexDirection:'column',boxSizing:'border-box'});
  for(const box of [folders,list])for(const type of ['pointerdown','wheel','keydown','touchstart'])box.addEventListener(type,()=>{p.scrollTo=null;},{passive:true}); //the player moves a list: a reopened window stops putting it back
  const COLUMNS=[['name','1 1 190px'],['type','0 1 62px'],['size','0 0 50px'],['status','0 1 215px']],CHECK='0 0 17px',cell=(text,basis,name)=>{const c=node('span',text);c.dataset.column=name;Object.assign(c.style,{flex:basis,minWidth:'0',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',textAlign:name==='size'?'right':'left'});return c;};
  // The check box column, as wide in every folder; a click on a box selects its row and ticks it (the row's own click
  // runs next).
  const box=entry=>{const c=node('span');c.dataset.column='check';Object.assign(c.style,{flex:CHECK,display:'flex',alignItems:'center',minWidth:'0'});const on=hooks.check?.(entry)??null;if(on===null)return c;
   const mark=node('span');mark.className='nd-box';mark.style.margin='0';c.className='nd-check';c.setAttribute('aria-checked',String(on));c.dataset.localFilesCheck=String(on);c.append(mark);c.addEventListener('click',()=>{p.ticking=entry.id;});return c;};
  header.setAttribute('aria-hidden','true');header.dataset.localFilesHeader='true';Object.assign(header.style,{flex:'none',position:'sticky',top:'-2px',zIndex:'1',display:'flex',gap:'0 6px',padding:'1px 3px',background:'#d4d0c8',color:'#000',boxShadow:'inset -1px -1px #808080,inset 1px 1px #fff'});header.append(cell('',CHECK,'check'));for(const [name,basis]of COLUMNS)header.append(cell(t('localFiles.column.'+name),basis,name));
  right.append(list);panes.append(folders,right);
  // One note per folder in one place, as tall as the longest; the chosen folder's is the one shown. A folder that
  // takes files ends its note with a short "What files work?" line; the full rules are in the refusal sentences.
  const notes=new Map(listed.map(f=>{const n=node('p',f.accepts?t('localFiles.note.'+f.id):t('localFiles.unsupported.'+f.unsupported));Object.assign(n.style,{margin:'0',whiteSpace:'normal'});n.dataset.supported=String(Boolean(f.accepts));
   if(f.accepts){const works=node('span'),label=node('b',t('localFiles.works'));works.dataset.localFilesWorks='true';Object.assign(works.style,{display:'block',marginTop:'2px',color:'#404040'});label.style.color='#000';works.append(label,' '+t('localFiles.works.'+f.id));n.append(works);}return[f.id,n];})),noteArea=stack(...notes.values());noteArea.style.margin='4px 0 0';
  const option=(label,selected,choose,disclosure=false)=>{const b=node('button',label);b.type='button';if(!disclosure)b.setAttribute('role','option');b.setAttribute(disclosure?'aria-pressed':'aria-selected',String(selected));b.tabIndex=selected?0:-1;Object.assign(b.style,{flex:'none',font:'inherit',letterSpacing:'inherit',textAlign:'left',border:'0',borderRadius:'0',margin:'0',padding:'1px 3px',minHeight:'15px',background:selected?'#0a246a':'#fff',color:selected?'#fff':'#000',cursor:'default',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'});b.addEventListener('click',()=>{if(alive())choose();});return b;};
  const move=(box,e)=>{const rows=[...box.querySelectorAll(box===list?'[data-local-files-row]':'[role=option]')],at=rows.indexOf(doc.activeElement);if(!rows.length)return false;const to=e.key==='ArrowDown'?Math.min(rows.length-1,at+1):e.key==='ArrowUp'?Math.max(0,at-1):e.key==='Home'?0:e.key==='End'?rows.length-1:-1;if(to<0)return false;e.preventDefault();rows[to].focus();rows[to].click();return true;};
  folders.addEventListener('keydown',e=>{if(move(folders,e))return;if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();(list.querySelector('[aria-selected=true],[aria-pressed=true]')??list.querySelector('[data-local-files-row]'))?.focus();}});
  list.addEventListener('keydown',e=>{
   if(e.target?.closest?.('[data-local-files-details]'))return;
   if(move(list,e)||p.busy)return;const entry=chosen();
   if(e.key==='ArrowLeft'){e.preventDefault();folders.querySelector('[aria-selected=true]')?.focus();return;}
   if(e.key===' '&&e.target?.getAttribute?.('aria-expanded')!==null&&e.target?.dataset?.localFilesRow!==undefined){e.preventDefault();e.target.click();return;}
   if(e.key===' '&&entry&&hooks.space?.(entry)===true){e.preventDefault();return;}
   if(!entry||!['Delete','F2','Enter'].includes(e.key))return;e.preventDefault();
   if(hooks.keyRefused?.(entry,e.key)===true)return;
   if(!entry.key){message(t('localFiles.readonly'));return;}
   if(e.key==='Delete')askDelete();else if(e.key==='F2')askRename();else void save();
  });
  // A question (delete, replace) and the rename box: one at a time, laid over the top of the lists.
  const question=node('div'),questionText=node('span'),questionButtons=node('span');question.dataset.localFilesConfirm='true';question.setAttribute('role','alertdialog');question.setAttribute('aria-label',t('localFiles.title'));Object.assign(question.style,{display:'none',position:'absolute',left:'0',right:'0',top:'0',zIndex:'3',boxSizing:'border-box',maxHeight:'100%',overflowY:'auto',flexWrap:'wrap',alignItems:'center',gap:'6px',padding:'4px 6px',background:'#ffffe1',border:'1px solid #000',boxShadow:'1px 1px 0 #000'});Object.assign(questionText.style,{flex:'1 1 240px',whiteSpace:'pre-wrap',overflowWrap:'anywhere'});Object.assign(questionButtons.style,{display:'flex',gap:'6px',flexWrap:'wrap'});question.append(questionText,questionButtons);
  const renameRow=node('div'),renameLabel=node('span'),renameInput=node('input'),renameOk=button(t('localFiles.action.ok'),()=>rename()),renameCancel=button(t('localFiles.action.cancel'),async()=>{p.renaming=null;render();focusList();});renameRow.dataset.localFilesRename='true';Object.assign(renameRow.style,{display:'none',position:'absolute',left:'0',right:'0',top:'0',zIndex:'3',boxSizing:'border-box',maxHeight:'100%',overflowY:'auto',flexWrap:'wrap',alignItems:'center',gap:'6px',padding:'4px 6px',background:'#ffffe1',border:'1px solid #000',boxShadow:'1px 1px 0 #000'});
  renameInput.type='text';renameInput.className='nd-edit nd-sunken';renameInput.maxLength=bounds.nameLength;renameInput.spellcheck=false;Object.assign(renameInput.style,{flex:'1 1 160px',height:'21px',minWidth:'0'});Object.assign(renameLabel.style,{flex:'0 1 auto',overflowWrap:'anywhere'});renameRow.append(renameLabel,renameInput,renameOk,renameCancel);controls.push({element:renameInput,allowed:()=>true});
  renameInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!p.busy)void rename();}});
  const drop=node('div'),dropIdle=node('span',t('localFiles.drop')),dropOver=node('span',t('localFiles.dropActive')),progress=node('p'),status=node('p'),results=node('div'),usage=node('p');drop.dataset.localFilesDrop='true';drop.append(stack(dropIdle,dropOver));show(dropOver,false);Object.assign(drop.style,{margin:'6px 0 0',padding:'4px 6px',border:'1px dashed #808080'});
  progress.dataset.localFilesProgress='true';progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');Object.assign(progress.style,{margin:'0'});show(progress,false);
  status.dataset.localFilesStatus='true';status.setAttribute('role','status');Object.assign(status.style,{margin:'0',whiteSpace:'pre-wrap'});lines(status,2);lines(progress,2);
  const statusArea=stack(status,progress);statusArea.style.margin='6px 0 0';
  results.dataset.localFilesResults='true';results.setAttribute('role','log');results.setAttribute('aria-label',t('localFiles.results'));results.className='nd-scroll';Object.assign(results.style,{margin:'6px 0 0',padding:'2px 4px',background:'#fff',border:'1px solid #808080'});
  lines(results,4);usage.dataset.localFilesUsage='true';Object.assign(usage.style,{margin:'6px 0 0',color:'#404040'});lines(usage,2);
  const below=summary?.(doc)??null;if(below)below.dataset.localFilesSummary='true'; //the game's own place below the usage line
  // Reload game, at the left: always there in a game that has it; while it cannot be pressed, its reason stands
  // beside it. Both games have Close and Help at the right.
  const footer=node('div'),reloadButton=reloads?button(t('localFiles.action.reload'),()=>reload(),()=>reloadWhy()===''):null,reloadReason=node('span');reloadReason.dataset.localFilesReloadReason='true';
  if(reloadButton){reloadButton.dataset.localFilesReload='true';reloadReason.id='local-files-reload-reason';reloadButton.setAttribute('aria-describedby',reloadReason.id);}
  Object.assign(reloadReason.style,{flex:'1 1 auto',minWidth:'0',color:'#404040',overflowWrap:'anywhere'});if(reloadButton)footer.append(reloadButton,reloadReason);
  const intro=node('p',t(introKey));Object.assign(intro.style,{margin:'0',alignSelf:'center'});const top=stack(intro,banner);top.style.margin='0 0 6px';panes.append(question,renameRow);
  // A game's own control on the first line stands at its right end; the line's text takes the rest and wraps.
  const above=topTool?.(doc)??null;let first=top;if(above){first=row(top,above);first.dataset.localFilesTop='true';first.style.margin='0 0 6px';Object.assign(top.style,{margin:'0',flex:'1 1 200px'});above.style.marginLeft='auto';}
  // A taller window (its size grip, browser-window-resize.js) gives the two lists its room; the footer stays at the bottom.
  folders.dataset.windowGrow=list.dataset.windowGrow='true';
  body.append(first,toolbar,panes,noteArea,statusArea,drop,results,usage,...(below?[below]:[]),classicOptionsFooter(doc,t,{row:footer,keep:close,hint:'localFiles.help'}));
  overlay.addEventListener('keydown',e=>{e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();if(p.question&&!p.busy)answer(false);else if(p.renaming){p.renaming=null;render();focusList();}else close();return;}
   if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(x=>!x.disabled&&!x.hidden&&x.tabIndex!==-1&&x.offsetParent!==null&&view.getComputedStyle(x).visibility!=='hidden');if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  // Files dropped anywhere on the window are added; the page itself never opens a dropped file.
  let over=0;const dragging=e=>[...(e.dataTransfer?.types??[])].includes('Files');
  overlay.addEventListener('dragenter',e=>{if(!dragging(e))return;e.preventDefault();over++;show(dropIdle,false);show(dropOver,true);drop.style.background='#ffffe1';});
  overlay.addEventListener('dragover',e=>{if(!dragging(e))return;e.preventDefault();e.dataTransfer.dropEffect=p.busy?'none':'copy';});
  const calm=()=>{over=0;show(dropOver,false);show(dropIdle,true);drop.style.background='';};
  overlay.addEventListener('dragleave',e=>{if(dragging(e)&&--over<=0)calm();});
  overlay.addEventListener('drop',e=>{if(!dragging(e))return;e.preventDefault();calm();const files=[...(e.dataTransfer.files??[])];if(files.length&&alive()&&!p.busy)void add(files);});
  function enable(){for(const {element,allowed}of controls)element.disabled=p.busy||!allowed();dialog.setAttribute('aria-busy',String(p.busy));const focused=doc.activeElement;if(alive()&&(!focused||focused===doc.body||!focused.isConnected||focused.disabled&&dialog.contains(focused)))dialog.focus();}
  function message(text){status.textContent=text;status.style.color='';}
  // Why Reload game cannot be pressed now ('' when it can).
  function reloadWhy(){return typeof restart!=='function'?t('localFiles.reload.unavailable'):!running()?t('localFiles.reload.notRunning'):p.busy?t(p.adding?'localFiles.reload.adding':'localFiles.reload.busy'):p.question?t('localFiles.reload.question'):p.renaming?t('localFiles.reload.renaming'):'';}
  // Reload game: the game saves, closes and starts again (restart). What the window shows goes with it (the folder, the
  // chosen row, where both lists are scrolled, what happened to the files added last), so that it opens again as it was.
  async function reload(){
   if(!alive()||reloadWhy())return;
   const place={folder:p.folder,chosen:p.chosen,list:Math.round(list.scrollTop),folders:Math.round(folders.scrollTop),results:p.results.slice(-LOCAL_FILES_RESULTS_KEPT).map(({kind,name,text,code,folder,ready})=>({kind,name,text,code,folder,ready}))};
   p.busy=true;render();try{await restart(place);}catch(reason){try{onError(reason);}catch{}}finally{if(alive()){p.busy=false;render();}}
  }
  function refuse(reason){status.textContent=refusal(reason,t);status.style.color='#a00000';status.dataset.code=typeof reason?.code==='string'?reason.code:'other';if(!(reason instanceof LocalFileError))try{onError(reason);}catch{}}
  const focusList=()=>(list.querySelector('[aria-selected=true],[aria-pressed=true]')??list.querySelector('[data-local-files-row]')??dialog).focus({preventScroll:true});
  const pause=()=>new Promise(resolve=>view.setTimeout(resolve,0));
  const refresh=async()=>{await hooks.refresh();};
  // One operation at a time; whatever happens, the lists are read again afterwards.
  async function run(work){
   if(!alive()||p.busy||!p.store)return;p.busy=true;p.question=null;p.renaming=null;message('');delete status.dataset.code;progress.textContent=t('localFiles.progress.working');show(status,false);show(progress,true);render();let text='';
   try{text=await work()??'';}catch(reason){if(alive())refuse(reason);}
   finally{if(alive()){p.busy=false;show(progress,false);show(status,true);try{await refresh();}catch(reason){refuse(reason);}if(text)message(text);render();}}
  }
  function result(kind,name,text,fields={}){p.results.push({kind,name,text,...fields});if(p.results.length>64)p.results.shift();}
  const refusedLine=(name,reason)=>{result('refused',name,t('localFiles.result.refused',{name,reason:refusal(reason,t)}),{code:typeof reason?.code==='string'?reason.code:'other'});if(!(reason instanceof LocalFileError))try{onError(reason);}catch{}};
  async function add(files){
   p.adding=true;try{await run(async()=>{
    p.results=[];const taken=files.slice(0,LOCAL_FILES_AT_ONCE),conflicts=[];hooks.addBegin?.();
    for(const [index,file]of taken.entries()){
     if(!alive())return'';progress.textContent=t('localFiles.progress.reading',{name:file.name,index:index+1,total:taken.length});await pause();
     try{
      if(file.size>bounds.fileBytes)throw new LocalFileError('too-large',String(bounds.fileBytes/MiB));
      const given=new Uint8Array(await file.arrayBuffer());
      await hooks.addFile(file,given,conflicts);
     }catch(reason){refusedLine(file.name,reason);}
    }
    await hooks.addEnd?.();
    if(files.length>taken.length)result('refused','',t('localFiles.result.tooMany',{count:taken.length}),{code:'too-many'});
    if(conflicts.length)p.next={kind:'replace',conflicts};
    return'';
   });}finally{p.adding=false;}
   if(alive()&&p.next){p.question=p.next;p.next=null;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);questionButtons.querySelector('button')?.focus();}
   else if(alive()&&p.results.length&&body.scrollHeight>body.clientHeight)body.scrollTop=Math.max(0,results.offsetTop-body.offsetTop-8);
  }
  // Puts a question over the lists, with the keyboard on its first button.
  function ask(asked){p.question=asked;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);questionButtons.querySelector('button')?.focus();}
  function askDelete(){
   if(hooks.askDelete?.()===true)return;
   const entry=chosen();if(!entry?.key||p.busy)return;p.renaming=null;
   ask({kind:'delete',entry,pets:false});
  }
  function askRename(){const entry=chosen();if(!entry?.key||p.busy||hooks.renames?.(p.folder)===false)return;p.question=null;p.renaming=entry;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);renameInput.value=entry.name.replace(/\.[^.]+$/,'');renameInput.focus();renameInput.select();}
  function answer(yes){
   const q=p.question;if(!q||p.busy)return;p.question=null;
   if(q.kind==='delete'){if(!yes){render();focusList();return;}
    void run(async()=>hooks.remove(q)).then(()=>{if(alive())focusList();});return;}
   void run(async()=>{for(const c of q.conflicts){if(!yes){result('skipped',c.found.name,t('localFiles.result.skipped',{name:c.found.name}),{code:'skipped'});continue;}
    try{await hooks.keep(c.found,true);}catch(reason){result('refused',c.found.name,t('localFiles.result.refused',{name:c.found.name,reason:refusal(reason,t)}),{code:typeof reason?.code==='string'?reason.code:'other'});}}return'';}).then(()=>{if(alive())focusList();});
  }
  async function rename(){
   const entry=p.renaming;if(!entry)return;const typed=renameInput.value.trim(),folder=p.folder;
   await run(async()=>hooks.rename(entry,typed,folder));
   if(alive())focusList();
  }
  async function save(){const entry=chosen();if(!entry?.key||typeof download!=='function'||hooks.downloads?.(p.folder)===false)return;await run(async()=>{const file=await hooks.read(entry);if(!file)throw new LocalFileError('missing');download({name:file.name,bytes:file.bytes});return file.done??t('localFiles.done.downloaded',{name:file.name});});if(alive())focusList();}
  function render(){
   if(!alive())return;
   folderButtons.forEach((control,i)=>{control.hidden=p.folder!==folderActions[i].folder;});
   const focusFolders=folders.contains(doc.activeElement),focusFiles=list.contains(doc.activeElement),rows=hooks.entries(p.folder);
   if(!rows.some(e=>e.id===p.chosen))p.chosen=null;
   const listTop=p.scrollTo?.list??list.scrollTop,foldersTop=p.scrollTo?.folders??folders.scrollTop; //scrollTo: where a reopened window's lists were
   folders.replaceChildren();for(const f of listed){const mine=hooks.count?.(f)??0,b=option(t('localFiles.folder.'+f.id)+(mine?' ('+mine+')':''),f.id===p.folder,()=>{if(p.busy)return;p.folder=f.id;p.expanded=null;p.chosen=hooks.opened?.(f.id)??null;p.question=null;p.renaming=null;render();});b.dataset.localFilesFolder=f.id;folders.append(b);}
   // A folder with expandable controls is a group of buttons. A listbox can only contain options.
   const details=hooks.details?.(p.folder);
   list.setAttribute('role',details?'group':'listbox');
   list.replaceChildren(header);list.setAttribute('aria-label',t('localFiles.files',{folder:t('localFiles.folder.'+p.folder)}));header.querySelector('[data-column=status]').textContent=t(hooks.statusColumn?.(p.folder)??'localFiles.column.status');
   for(const entry of rows){
    const selected=entry.id===p.chosen,texts=hooks.texts(entry),name=hooks.rowName?.(entry)??entry.name;
    const b=option('',selected,()=>{const now=Date.now(),twice=p.clicked?.id===entry.id&&now-p.clicked.at<500;p.clicked={id:entry.id,at:now}; /*a click redraws the rows, so the browser reports no double click: two clicks on one row within half a second are one*/if(details&&!p.busy)p.expanded=p.expanded===entry.id?null:entry.id;p.chosen=entry.id;if(p.question?.kind==='delete')p.question=null;p.renaming=null;render();const boxed=p.ticking===entry.id;p.ticking=null;if(p.busy)return;hooks.pressed?.(entry,{boxed,twice});},Boolean(details));b.style.display='flex';b.style.gap='0 6px';b.title=name;b.setAttribute('aria-label',t('localFiles.row',{name:texts[0],type:texts[1],size:texts[2],status:texts[3]}));
    b.dataset.localFilesRow=name;b.dataset.status=entry.status;b.dataset.waiting=String(entry.waiting);b.dataset.current=String(entry.current===true);b.dataset.off=String(entry.off===true);hooks.decorate?.(b,entry);if(entry.off&&!selected)b.style.color='#808080';if(entry.failed)b.dataset.failed=entry.failed;b.append(box(entry));COLUMNS.forEach(([column,basis],i)=>b.append(cell(texts[i],basis,column)));list.append(b);
    const extra=details?.(entry,b,selected&&p.expanded===entry.id);
    if(extra){extra.dataset.localFilesDetails='true';list.append(extra);}
   }
   if(!rows.length){const empty=node('div',t(p.loaded?'localFiles.empty':'localFiles.loading'));empty.style.padding='2px 3px';empty.style.color='#808080';list.append(empty);}
   for(const [id,n]of notes){show(n,id===p.folder);if(id===p.folder)n.dataset.localFilesNote='true';else delete n.dataset.localFilesNote;}
   const waits=hooks.pending?.()===true;show(banner,waits);show(intro,!waits);if(reloadButton){const why=reloadWhy();reloadReason.textContent=why;reloadButton.title=why;}
   const q=p.question;question.style.display=q?'flex':'none';questionButtons.replaceChildren();
   for(let i=controls.length-1;i>=0;i--)if(!controls[i].element.isConnected&&controls[i].question)controls.splice(i,1);
   if(q){
    const offer=(label,yes)=>{const b=button(label,async()=>answer(yes));controls.at(-1).question=true;questionButtons.append(b);return b;};
    if(q.kind==='delete'){questionText.textContent=hooks.deleteQuestion?.(q)??t('localFiles.confirm.delete',{name:q.entry.name});offer(t('localFiles.action.delete'),true);offer(t('localFiles.action.cancel'),false);}
    else{const theirs=q.conflicts.filter(c=>c.game&&!c.mine).map(c=>c.found.name),mine=q.conflicts.filter(c=>c.mine||!c.game).map(c=>c.found.name);questionText.textContent=hooks.replaceQuestion?.(q)??[theirs.length?t('localFiles.confirm.replaceOriginal',{names:i18n.list(theirs)}):'',mine.length?t('localFiles.confirm.replaceOwn',{names:i18n.list(mine)}):''].filter(Boolean).join('\n');offer(t('localFiles.action.replace'),true);offer(t('localFiles.action.skip'),false);}
    question.dataset.kind=q.kind;
   }
   renameRow.style.display=p.renaming?'flex':'none';if(p.renaming){const label=t('localFiles.rename.label',{name:p.renaming.name});renameLabel.textContent=label;renameInput.setAttribute('aria-label',label);}
   results.replaceChildren();if(!p.results.length){results.textContent=t('localFiles.results.empty');results.style.color='#808080';}else results.style.color='';for(const r of p.results){const line=node('div',r.text);line.dataset.result=r.kind;line.dataset.name=r.name;if(r.code)line.dataset.code=r.code;if(r.folder)line.dataset.folder=r.folder;if(r.ready!==undefined)line.dataset.ready=String(r.ready);if(r.kind==='refused'||r.code==='pet-refused')line.style.color='#a00000';results.append(line);}
   usage.textContent=hooks.usage?.()??'';
   // The lists keep their place and show the chosen row; again two frames later, once a phone layout has resized the rows.
   // A reopened window's place (scrollTo) is applied again each frame until the list is tall enough to hold it: a phone
   // layout sizes the rows only once it has laid out the game area, which at a start can take longer.
   const put=()=>{folders.scrollTop=foldersTop;list.scrollTop=listTop;const shown=list.querySelector('[aria-selected=true],[aria-pressed=true]');if(shown){const top=shown.offsetTop-header.offsetHeight,bottom=shown.offsetTop+shown.offsetHeight+(list.querySelector('[data-local-files-details]')?.offsetHeight??0);if(top<list.scrollTop)list.scrollTop=top;else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=Math.min(top,bottom-list.clientHeight);}},drawn=++p.drawn;
   const again=()=>{if(!alive()||drawn!==p.drawn)return;put();if(p.scrollTo&&Math.abs(list.scrollTop-listTop)>1&&Date.now()<p.scrollTo.until)view.requestAnimationFrame(again);else p.scrollTo=null;};
   put();view.requestAnimationFrame(()=>view.requestAnimationFrame(again));
   if(focusFolders)folders.querySelector('[aria-selected=true]')?.focus({preventScroll:true});else if(focusFiles)focusList();
   const first=list.querySelector('[data-local-files-row]');if(first&&!p.chosen)first.tabIndex=0;
   enable();
  }
  hooks=session({p,t,i18n,doc,view,node,size,megabytes,alive,chosen,run,refuse,message,result,refusedLine,render,focusList,ask,status,progress});
  overlay.append(dialog);container.append(overlay);active=p;dialog.focus();render();
  try{p.store=await openStore();if(!alive()){p.store.close();return;}await refresh();p.loaded=true;}catch(reason){if(alive()){p.loaded=true;refuse(reason);status.textContent=t('localFiles.error.open',{message:refusal(reason,t)});for(const c of controls)c.allowed=()=>false;}}
  // Reopened after Reload game: the chosen row again, both lists where they were (for up to three seconds, until a phone
  // layout has resized the rows, or until the player touches a list), the focus on that row.
  // The game area is inert while the game is in a save or a task of its own (browser-native-save-boundary.js), as it is
  // for the first seconds of a start: a window opened then is refused the focus, and the boundary gives the focus back
  // to what had it before (the game's picture, or the window's frame). The window takes it once the game area answers
  // again: on the second frame that finds it so, after the boundary's own giving back.
  if(alive()){
   if(back){p.chosen=back.chosen;p.scrollTo={list:back.list,folders:back.folders,until:Date.now()+3000};}render();
   const aim=()=>{if(back?.chosen&&list.querySelector('[aria-selected=true],[aria-pressed=true]'))focusList();else folders.querySelector('[aria-selected=true]')?.focus();};
   const answering=answered=>{if(!alive())return;const inert=dialog.closest('[inert]')!==null;if(inert||!answered)view.requestAnimationFrame(()=>answering(!inert));else if(doc.activeElement===dialog||!dialog.contains(doc.activeElement))aim();};
   aim();if(dialog.closest('[inert]'))answering(false);
  }
 }
 return{open,close,get isOpen(){return active!==null;}};
}
